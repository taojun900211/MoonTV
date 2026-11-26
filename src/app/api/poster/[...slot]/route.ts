import { NextResponse } from 'next/server';

export const runtime = 'edge';

// 海报代理（按路径区分缓存）
//
// 为什么不用 ?url= 形式：Netlify 的 Durable Cache 只用 path 作为缓存键，
// 查询参数不参与区分（响应头 Netlify-Vary 只认少数 Next 内部参数）。
// 于是 /api/image-proxy?url=A 和 ?url=B 会命中同一条缓存，
// 导致不同影片显示同一张封面，并且每次都回源、首屏极慢。
// 把目标地址放进路径，每个图片有独立缓存条目，既能长期缓存又不会串图。
//
// 形如：/api/poster/img3.doubanio.com/view/photo/s_ratio_poster/public/p2935488630.jpg
//      /api/poster/img.dytt-tupian.com/upload/vod/20250505-1/xxxx.jpg

const HOST_RE = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i;
const IMG_EXT_RE = /\.(jpg|jpeg|png|webp|gif|avif|bmp)$/i;

// 1x1 透明 GIF。上游超时/挂掉/返回非图片时用它兜底：
// 客户端拿到的是一张合法图片，只会看到空白位，而不是把
// “服务器内部错误 / Internal Server Error” 这样的文本渲染出来。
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
        // 不能固化失败结果，下次访问还要重新尝试拿真图
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'Netlify-CDN-Cache-Control': 'no-store',
      },
    }
  );
}

export async function GET(
  _request: Request,
  ctx: { params: { slot: string[] } }
) {
  const slot = ctx.params?.slot || [];
  if (slot.length < 2) {
    return NextResponse.json({ error: 'Invalid poster path' }, { status: 400 });
  }

  const host = slot[0];
  const rest = slot.slice(1).join('/');

  const badHost =
    !HOST_RE.test(host) ||
    host.includes(':') ||
    /^(localhost|127\.|10\.|192\.168\.|169\.254\.|\[)/i.test(host);
  const badPath =
    rest.length === 0 ||
    rest.includes('..') ||
    rest.startsWith('/') ||
    !IMG_EXT_RE.test(rest);

  if (badHost || badPath) {
    return NextResponse.json({ error: 'Invalid poster path' }, { status: 400 });
  }

  // slot 已被 Next 解码，逐段重新编码后再拼目标地址
  const encodedPath = rest
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const target = `https://${host}/${encodedPath}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const upstream = await fetch(target, {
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

    if (!upstream.ok) {
      return placeholder();
    }

    const contentType = upstream.headers.get('content-type') || '';
    if (contentType && !contentType.startsWith('image/')) {
      return placeholder();
    }

    // 完整读成 Buffer 再返回，避免把上游流直接透传给边缘节点
    const buffer = await upstream.arrayBuffer();
    if (!buffer || buffer.byteLength === 0) {
      return placeholder();
    }

    const headers = new Headers();
    headers.set('Content-Type', contentType || 'image/jpeg');
    headers.set('Content-Length', String(buffer.byteLength));
    headers.set('X-Content-Type-Options', 'nosniff');
    // 路径唯一，可以放心长缓存
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');

    return new Response(buffer, { status: 200, headers });
  } catch {
    clearTimeout(timer);
    return placeholder();
  }
}
