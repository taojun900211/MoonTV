import { NextResponse } from 'next/server';

import { getAvailableApiSites } from '@/lib/config';

export const runtime = 'edge';

// OrionTV 兼容接口
export async function GET() {
  try {
    const apiSites = await getAvailableApiSites();

    return NextResponse.json(apiSites, {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'Netlify-CDN-Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    return NextResponse.json({ error: '获取资源失败' }, { status: 500 });
  }
}
