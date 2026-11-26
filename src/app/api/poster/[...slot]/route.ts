import { NextResponse } from 'next/server';

export const runtime = 'edge';

// 豆瓣海报代理（按路径区分缓存）
//
// 为什么不用 ?url= 形式：Netlify 的 Durable Cache 只按 path 作为缓存键，
// 查询参数不参与区分（响应头 Netlify-Vary 只认少数 Next 内部参数）。
// 于是 /api/image-proxy?url=A 和 ?url=B 会命中同一条缓存，
// 导致不同电影显示同一张封面。把目标地址放进路径，
// 每个图片就有独立缓存条目，既能长期缓存又不会串图。
//
// 形如：/api/poster/img3.doubanio.com/view/photo/s_ratio_poster/public/p2935488630.jpg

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

  const hostOk = /^[a-z0-9-]+\.doubanio\.com$/i.test(host);
  const pathOk =
    rest.length > 0 &&
    !rest.includes('..') &&
    /\.(jpg|jpeg|png|webp)$/i.test(rest);
  if (!hostOk || !pathOk) {
    return NextResponse.json({ error: 'Invalid poster path' }, { status: 400 });
  }

  const target = `https://${host}/${rest}`;

  try {
    const upstream = await fetch(target, {
      headers: {
        Referer: 'https://movie.douban.com/',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
      cache: 'no-store',
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: upstream.statusText || 'Upstream error' },
        { status: upstream.status }
      );
    }

    // 完整读成 Buffer 再返回，避免把上游流直接透传给边缘节点
    const buffer = await upstream.arrayBuffer();
    if (!buffer || buffer.byteLength === 0) {
      return NextResponse.json({ error: 'Empty image body' }, { status: 502 });
    }

    const headers = new Headers();
    headers.set('Content-Type', upstream.headers.get('content-type') || 'image/jpeg');
    headers.set('Content-Length', String(buffer.byteLength));
    headers.set('X-Content-Type-Options', 'nosniff');
    // 路径唯一，可以放心长缓存
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');

    return new Response(buffer, { status: 200, headers });
  } catch {
    return NextResponse.json({ error: 'Error fetching image' }, { status: 502 });
  }
}
