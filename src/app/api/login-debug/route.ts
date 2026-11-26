import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'edge';

// 临时诊断：复刻登录里的签名逻辑，把抛错信息带出来
async function generateSignature(data: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const keyData = encoder.encode(secret);
  const messageData = encoder.encode(data);
  const key = await crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, messageData);
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function POST(req: NextRequest) {
  const steps: Record<string, unknown> = {};
  try {
    steps.ua = req.headers.get('user-agent')?.slice(0, 40) ?? '';
    let body: unknown = null;
    try {
      body = await req.json();
    } catch (e) {
      steps.jsonError = (e as Error).message;
    }
    steps.bodyType = typeof body;
    const password = (body as { password?: string })?.password;
    steps.passLen = typeof password === 'string' ? password.length : -1;
    steps.envPassLen = (process.env.PASSWORD || '').length;

    try {
      steps.sig = (await generateSignature('taojun', process.env.PASSWORD || '')).slice(0, 8);
    } catch (e) {
      steps.sigError = (e as Error).message;
    }

    try {
      const res = NextResponse.json({ ok: true });
      res.cookies.set('probe', '1', { path: '/', httpOnly: false });
      steps.cookieOk = true;
      return NextResponse.json({ ...steps, done: true });
    } catch (e) {
      steps.cookieError = (e as Error).message;
    }
    return NextResponse.json({ ...steps, done: false });
  } catch (e) {
    return NextResponse.json({ steps, fatal: (e as Error).message });
  }
}
