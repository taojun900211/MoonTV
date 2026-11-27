import { Redis } from '@upstash/redis';
import { NextResponse } from 'next/server';

import { DoubanItem, DoubanResult } from '@/lib/types';
import { proxyPosterUrl } from '@/lib/utils';

export const runtime = 'edge';

// 按「类型 / 地区 / 年份」筛选电影、剧集、综艺。
//
// 现有的 /api/douban/categories 走豆瓣 rexxar 的 recent_hot，
// 那条接口只认 category + type（地区），没有类型和年份维度。
// 这里改用豆瓣「选影视」页背后的 new_search_subjects，
// 它支持 genres / countries / year_range / start。
// 注意：这个域名从海外机房回源偏慢（实测 5-20 秒），所以结果要落缓存。

interface NewSearchResponse {
  data?: Array<{
    id: string;
    title: string;
    rate?: string;
    cover?: string;
  }>;
}

// 该接口每页固定 20 条，不支持 limit

const TAG_MAP: Record<string, string> = {
  movie: '电影',
  tv: '电视剧',
  show: '综艺',
};

// 地区：页面上的选项 → 豆瓣 countries 取值
const REGION_MAP: Record<string, string> = {
  全部: '',
  华语: '中国大陆',
  欧美: '美国',
  大陆: '中国大陆',
  香港: '中国香港',
  台湾: '中国台湾',
  美国: '美国',
  英国: '英国',
  法国: '法国',
  德国: '德国',
  意大利: '意大利',
  西班牙: '西班牙',
  俄罗斯: '俄罗斯',
  加拿大: '加拿大',
  澳大利亚: '澳大利亚',
  韩国: '韩国',
  日本: '日本',
  泰国: '泰国',
  印度: '印度',
  国内: '中国大陆',
  国外: '',
};

// ---------- 地区：优先走标签接口 ----------
// 实测（2026-11，Cloudflare Pages 出口）new_search_subjects 的 countries
// 只认「中国大陆 / 中国台湾 / 美国 / 韩国 / 日本 / 泰国」，
// 传「中国香港 / 英国 / 法国 / 德国」会被静默忽略，直接 fallback 成全部热门，
// 于是页面上就出现「香港」里全是大陆片这种错位。
//
// 另一条老接口 /j/search_subjects 的 tag 参数对所有中文地区名都真过滤，
// 香港、台湾、美国、英国、法国、德国、意大利、西班牙、俄罗斯、
// 加拿大、澳大利亚、印度、韩国、日本、泰国、欧美、国内 都实测有效。
// 所以「地区」不在全部、且没叠加类型/年份时，改走 tag 接口。
const TAG_REGION: Record<string, Record<string, string>> = {
  movie: {
    华语: '华语',
    大陆: '国内',
    国内: '国内',
    欧美: '欧美',
    国外: '欧美',
    香港: '香港',
    台湾: '台湾',
    美国: '美国',
    英国: '英国',
    法国: '法国',
    德国: '德国',
    意大利: '意大利',
    西班牙: '西班牙',
    俄罗斯: '俄罗斯',
    加拿大: '加拿大',
    澳大利亚: '澳大利亚',
    韩国: '韩国',
    日本: '日本',
    泰国: '泰国',
    印度: '印度',
  },
  // 剧集只有部分地区有原生标签，台剧 / 泰剧 实测返回空，
  // 这两个地区留空 → 回落到 countries 的 new_search_subjects
  tv: {
    华语: '国产剧',
    大陆: '国产剧',
    国内: '国产剧',
    香港: '港剧',
    美国: '美剧',
    日本: '日剧',
    韩国: '韩剧',
    台湾: '',
    泰国: '',
    英国: '英剧',
    法国: '',
    德国: '',
    意大利: '',
    西班牙: '',
    俄罗斯: '',
    加拿大: '',
    澳大利亚: '',
    印度: '',
  },
  // 综艺走 type=tv + tag=综艺
  show: {
    全部: '综艺',
    华语: '综艺',
    大陆: '综艺',
    国内: '综艺',
  },
};

interface SearchSubjectsResponse {
  subjects?: Array<{
    id: string;
    title: string;
    rate?: string;
    cover?: string;
  }>;
}

// 年份：页面上的选项 → 豆瓣 year_range 取值
function toYearRange(year: string): string {
  if (!year || year === '全部') return '';
  if (/^\d{4}$/.test(year)) return `${year},${year}`;
  if (year === '2020年代') return '2020,2029';
  if (year === '2010年代') return '2010,2019';
  if (year === '2000年代') return '2000,2009';
  if (year === '90年代') return '1990,1999';
  if (year === '更早') return '1900,1989';
  return '';
}

// 分类 → 排序：热门=综合，最新=上映时间，豆瓣高分=评分
function toSort(category: string): string {
  if (category === '最新') return 'T';
  if (category === '豆瓣高分') return 'S';
  return 'U';
}

// ---------- 缓存 ----------
// 内存缓存（同一个 edge 实例内有效）
type MemoEntry = { at: number; list: DoubanItem[] };
const memo = new Map<string, MemoEntry>();
const MEMO_TTL_MS = 3 * 60 * 1000;
const MEMO_MAX = 300;

// Upstash 持久缓存（跨实例、跨冷启动）
const REDIS_TTL_SECONDS = 2 * 60 * 60;
const REDIS_KEY_PREFIX = 'douban:filter:';

let redisClient: Redis | null | undefined;
function getRedis(): Redis | null {
  if (redisClient !== undefined) return redisClient;
  try {
    const url = process.env.UPSTASH_URL;
    const token = process.env.UPSTASH_TOKEN;
    if (!url || !token) {
      redisClient = null;
      return null;
    }
    redisClient = new Redis({ url, token });
  } catch {
    redisClient = null;
  }
  return redisClient;
}

async function readCache(key: string): Promise<DoubanItem[] | null> {
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < MEMO_TTL_MS) return hit.list;

  const redis = getRedis();
  if (!redis) return null;
  try {
    const raw = await redis.get<string>(REDIS_KEY_PREFIX + key);
    if (!raw) return null;
    const list = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (Array.isArray(list)) {
      memo.set(key, { at: Date.now(), list: list as DoubanItem[] });
      return list as DoubanItem[];
    }
  } catch {
    // 缓存不可用不影响主流程
  }
  return null;
}

async function writeCache(key: string, list: DoubanItem[]): Promise<void> {
  if (memo.size >= MEMO_MAX) memo.clear();
  memo.set(key, { at: Date.now(), list });

  const redis = getRedis();
  if (!redis) return;
  try {
    await redis.set(REDIS_KEY_PREFIX + key, JSON.stringify(list), {
      ex: REDIS_TTL_SECONDS,
    });
  } catch {
    // 忽略缓存写失败
  }
}

const DOUBAN_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
  Referer: 'https://movie.douban.com/',
  Accept: 'application/json, text/plain, */*',
};

async function fetchJsonOnce(url: string, timeoutMs: number): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: DOUBAN_HEADERS,
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`HTTP error! Status: ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// 豆瓣对这个出口偶发超时/限流，单次失败就重试一次，
// 避免前端直接弹「获取豆瓣筛选数据失败」。
// 单次 11s，最多两次，控制在上游超时以内。
async function fetchJson(url: string): Promise<unknown> {
  try {
    return await fetchJsonOnce(url, 11000);
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return await fetchJsonOnce(url, 11000);
  }
}

// 标签接口：/j/search_subjects，tag 为中文地区名
async function fetchTagFeed(
  kind: string,
  tag: string,
  sort: string,
  start: number
): Promise<DoubanItem[]> {
  const params = new URLSearchParams();
  // 综艺在豆瓣挂在 tv 下，tag 用「综艺」
  params.set('type', kind === 'show' ? 'tv' : kind);
  params.set('tag', tag);
  // 这个接口只有 recommend / time 两种排序
  params.set('sort', sort === 'T' ? 'time' : 'recommend');
  params.set('page_limit', '20');
  params.set('page_start', String(start));

  const payload = (await fetchJson(
    `https://movie.douban.com/j/search_subjects?${params.toString()}`
  )) as SearchSubjectsResponse;

  return (payload.subjects || [])
    .filter((item) => item && item.id && item.title)
    .map((item) => ({
      id: String(item.id),
      title: item.title,
      poster: proxyPosterUrl(item.cover || ''),
      rate: item.rate && item.rate !== '0' ? String(item.rate) : '',
      year: '',
    }));
}

function clean(v: string | null): string {
  if (!v) return '';
  return v.replace(/[\r\n\t]/g, '').trim().slice(0, 24);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const kind = clean(searchParams.get('kind')) || 'movie';
  const category = clean(searchParams.get('category')) || '热门';
  const region = clean(searchParams.get('region')) || '全部';
  const genre = clean(searchParams.get('genre')) || '全部';
  const year = clean(searchParams.get('year')) || '全部';
  const start = parseInt(searchParams.get('start') || '0', 10);

  if (!Object.prototype.hasOwnProperty.call(TAG_MAP, kind)) {
    return NextResponse.json(
      { error: 'kind 参数必须是 movie、tv 或 show' },
      { status: 400 }
    );
  }

  if (!Number.isFinite(start) || start < 0) {
    return NextResponse.json(
      { error: 'start 参数必须是不小于 0 的整数' },
      { status: 400 }
    );
  }

  // 地区有原生标签、且没叠加类型/年份时，走标签接口（真过滤，不会 fallback）
  const tagRegion = (TAG_REGION[kind] || {})[region] || '';
  const useTagFeed = !!tagRegion && genre === '全部' && year === '全部';

  const params = new URLSearchParams();
  params.set('sort', toSort(category));
  params.set('range', '0,10');
  params.set('tags', TAG_MAP[kind]);
  params.set('start', String(start));
  if (genre !== '全部') params.set('genres', genre);
  const countries = REGION_MAP[region] ?? '';
  if (countries) params.set('countries', countries);
  const yearRange = toYearRange(year);
  if (yearRange) params.set('year_range', yearRange);

  const target = `https://movie.douban.com/j/new_search_subjects?${params.toString()}`;
  const cacheKey = useTagFeed
    ? `${kind}|tag|${tagRegion}|${category}|${start}`
    : `${kind}|${category}|${region}|${genre}|${year}|${start}`;

  try {
    let list = await readCache(cacheKey);

    if (!list || list.length === 0) {
      if (useTagFeed) {
        list = await fetchTagFeed(kind, tagRegion, toSort(category), start);
      } else {
        let payload = (await fetchJson(target)) as NewSearchResponse;
        let data = payload.data || [];

        // 豆瓣限流时会返回空数组而不是报错，这里再补一次
        if (data.length === 0) {
          await new Promise((resolve) => setTimeout(resolve, 600));
          payload = (await fetchJson(target)) as NewSearchResponse;
          data = payload.data || [];
        }

        list = data
          .filter((item) => item && item.id && item.title)
          .map((item) => ({
            id: String(item.id),
            title: item.title,
            poster: proxyPosterUrl(item.cover || ''),
            rate: item.rate && item.rate !== '0' ? String(item.rate) : '',
            // 这个接口不返回年份，选了具体年份时可以直接用，否则留空
            year: /^\d{4}$/.test(year) ? year : '',
          }));
      }

      // 空结果不写缓存：豆瓣偶发限流/超时会返回空数组，
      // 缓存下来会让整个组合 30 分钟内一直空白
      if (list.length > 0) {
        await writeCache(cacheKey, list);
      }
    }

    const response: DoubanResult = {
      code: 200,
      message: '获取成功',
      list,
    };

    return NextResponse.json(response, {
      headers: {
        // 结果依赖 query，边缘缓存只按 path 建键会串数据，必须禁止
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'CDN-Cache-Control': 'no-store',
        'Netlify-CDN-Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    // 兜底：进程内还留着这个组合的旧数据就先返回，
    // 比直接弹「获取豆瓣筛选数据失败」体验好得多
    const stale = memo.get(cacheKey);
    if (stale && stale.list.length > 0) {
      return NextResponse.json(
        { code: 200, message: '获取成功（缓存兜底）', list: stale.list } as DoubanResult,
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }
    return NextResponse.json(
      { error: '获取豆瓣筛选数据失败', details: (error as Error).message },
      { status: 504 }
    );
  }
}
