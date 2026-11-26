import { NextResponse } from 'next/server';

export const runtime = 'edge';

// 临时诊断接口：只返回布尔/长度，不回显任何明文
export async function GET() {
  const u = process.env.USERNAME;
  const p = process.env.PASSWORD;
  return NextResponse.json({
    route: 'env-check',
    storage: process.env.NEXT_PUBLIC_STORAGE_TYPE ?? null,
    hasUser: !!u,
    userLen: u ? u.length : 0,
    userIsTaojun: u === 'taojun',
    hasPass: !!p,
    passLen: p ? p.length : 0,
    passIsExpected: p === 'taojun162355',
    hasUpstashUrl: !!process.env.UPSTASH_URL,
    hasUpstashToken: !!process.env.UPSTASH_TOKEN,
    hasRedisRestUrl: !!process.env.UPSTASH_REDIS_REST_URL,
    nodeVer: process.env.NODE_VERSION ?? null,
  });
}
