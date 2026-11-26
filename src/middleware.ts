/* eslint-disable no-console */
import { NextResponse } from 'next/server';

// 页面 HTML 必须每次回源：
// Netlify 的 Durable Cache 会把页面按 path 缓存很久（实测 TTL 接近一年），
// 而每次部署都会更换 _next/static 的 hash 文件名。旧 HTML 引用已删除的
// chunk 时浏览器加载不到脚本，整页白屏或提示“服务器内部错误”。
// 静态资源（_next/static）不受影响，仍按 hash 长缓存。
export function middleware() {
  const res = NextResponse.next();
  res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.headers.set('Netlify-CDN-Cache-Control', 'no-store');
  return res;
}

export const config = {
  // 图片代理保持自身的长缓存策略，不在此范围内
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|api/poster|api/image-proxy).*)',
  ],
};
