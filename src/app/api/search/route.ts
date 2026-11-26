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
    let flattenedResults = results.flat();
    if (!config.SiteConfig.DisableYellowFilter) {
      flattenedResults = flattenedResults.filter((result) => {
        const typeName = result.type_name || '';
        return !yellowWords.some((word: string) => typeName.includes(word));
      });
    }

    // 结果动辄几百条，客户端会一次性加载几百张海报，首屏非常慢，
    // 因此默认只返回前 100 条（可用 limit 调整）
    const total = flattenedResults.length;
    const sliced = flattenedResults.slice(0, limit);

    return NextResponse.json(
      { results: sliced, total },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return NextResponse.json({ error: '搜索失败' }, { status: 500 });
  }
}
