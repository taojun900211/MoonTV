import { NextResponse } from 'next/server';

export const runtime = 'edge';

// 兜底图片代理：旧版 ?url= 形式。主流路径已改走 /api/poster/... 的路径式代理，
// 这里只在仍有历史地址时被命中。
//
// 注意：必须把上游图片完整读成 Buffer 再返回，并关闭 CDN 缓存。
// 之前直接回传 ReadableStream + s-maxage 半年，导致边缘缓存把不同 URL 的
// 响应串在一起（多部电影显示成同一张封面）。
//
// 上游失败时返回透明占位图而不是错误 JSON：
// 客户端若拿到 5xx/JSON，会把“服务器内部错误”当文字画在封面上。

// 1x1 透明 GIF
const PLACEHOLDER_GIF =
  'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

function placeholder() {
  return new Response(
    Uint8Array.from(atob(PLACEHOLDER_GIF), (c) => c.charCodeAt(0)),
    {
      status: 200,
      headers: {
        'Content-Type': 'image/gif',
        'Content-Length': '43',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'Netlify-CDN-Cache-Control': 'no-store',
      },
    }
  );
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const imageUrl = searchParams.get('url');

  if (!imageUrl) {
    return NextResponse.json({ error: 'Missing image URL' }, { status: 400 });
  }

  let target: URL;
  try {
    target = new URL(imageUrl);
  } catch {
    return NextResponse.json({ error: 'Invalid image URL' }, { status: 400 });
  }

  if (target.protocol !== 'http:' && target.protocol !== 'https:') {
    return NextResponse.json({ error: 'Invalid image URL' }, { status: 400 });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const imageResponse = await fetch(target.toString(), {
      headers: {
        Referer: 'https://movie.douban.com/',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
      cache: 'no-store',
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!imageResponse.ok) {
      return placeholder();
    }

    const contentType = imageResponse.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) {
      return placeholder();
    }

    // 完整读取，避免流在边缘节点被复用后串内容
    const buffer = await imageResponse.arrayBuffer();

    if (!buffer || buffer.byteLength === 0) {
      return placeholder();
    }

    const headers = new Headers();
    headers.set('Content-Type', contentType);
    headers.set('Content-Length', String(buffer.byteLength));
    headers.set('X-Content-Type-Options', 'nosniff');
    // Netlify 边缘缓存只按 path 建键，查询参数不参与区分，
    // ?url= 形式会把不同图片存成同一条缓存，必须禁止共享缓存
    headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    headers.set('Netlify-CDN-Cache-Control', 'no-store');

    return new Response(buffer, {
      status: 200,
      headers,
    });
  } catch {
    clearTimeout(timer);
    return placeholder();
  }
}
