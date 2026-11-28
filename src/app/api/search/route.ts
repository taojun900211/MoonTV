import { NextResponse } from 'next/server';

import { getConfig } from '@/lib/config';
import { searchFromApi } from '@/lib/downstream';
import { yellowWords } from '@/lib/yellow';

export const runtime = 'edge';

// 搜索依赖 q（以及 limit），而 Netlify 边缘缓存只按 path 建键，
// 若允许共享缓存，不同关键词会拿到同一批结果，所以这里禁止缓存。
const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
  'CDN-Cache-Control': 'no-store',
  'Netlify-CDN-Cache-Control': 'no-store',
};

type SearchItem = Awaited<ReturnType<typeof searchFromApi>>[number];

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get('q');

  const rawLimit = parseInt(searchParams.get('limit') || '100', 10);
  const limit =
    Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 300) : 100;

  if (!query) {
    return NextResponse.json({ results: [] }, { headers: NO_STORE_HEADERS });
  }

  const config = await getConfig();
  const apiSites = config.SourceConfig.filter((site) => !site.disabled);
  const searchPromises = apiSites.map((site) => searchFromApi(site, query));

  try {
    const results = await Promise.all(searchPromises);

    const perSite = results.map((list) =>
      (list || []).filter((result) => {
        if (config.SiteConfig.DisableYellowFilter) return true;
        const typeName = result.type_name || '';
        return !yellowWords.some((word: string) => typeName.includes(word));
      })
    );

    // 每个源内部按相关度返回，若直接把所有结果首尾相接，排在前面的两三个源
    // 就会占满 limit，其余源一条都进不了结果列表（用户在详情页也就"换不了源"）。
    // 因此这里按「源轮询」交错合并：第一轮每个源出第 1 条，第二轮出第 2 条……
    const seen = new Set<string>();
    const interleaved: SearchItem[] = [];
    const maxLen = perSite.reduce((max, list) => Math.max(max, list.length), 0);
    for (let i = 0; i < maxLen; i += 1) {
      for (const list of perSite) {
        const item = list[i];
        if (!item) continue;
        const dedupeKey = `${item.source}::${item.id}`;
        if (seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);
        interleaved.push(item);
      }
    }

    // 标题与关键词完全一致的结果排最前，避免被同名的长尾短剧挤到后面
    const keyword = query.trim().toLowerCase();
    const isExact = (title?: string) =>
      (title || '').trim().toLowerCase() === keyword;
    const ordered = [
      ...interleaved.filter((item) => isExact(item.title)),
      ...interleaved.filter((item) => !isExact(item.title)),
    ];

    // 结果动辄几百条，客户端会一次性加载几百张海报，首屏非常慢，
    // 因此默认只返回前 100 条（可用 limit 调整）
    const total = ordered.length;
    const sliced = ordered.slice(0, limit);

    return NextResponse.json(
      { results: sliced, total },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return NextResponse.json({ error: '搜索失败' }, { status: 500 });
  }
}
