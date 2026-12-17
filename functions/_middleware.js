// Every /api request (except login) must carry a valid session cookie.
const enc = new TextEncoder();
async function sign(secret, msg) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(msg));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/=+$/, '');
}
export async function makeToken(env) {
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 14; // 14 days
  return exp + '.' + (await sign(env.SESSION_SECRET, String(exp)));
}
async function valid(env, tok) {
  if (!tok) return false;
  const [exp, sig] = tok.split('.');
  return Number(exp) > Date.now() && sig === (await sign(env.SESSION_SECRET, exp));
}
export async function onRequest(ctx) {
  const url = new URL(ctx.request.url);
  if (!url.pathname.startsWith('/api/') || url.pathname === '/api/login') return ctx.next();
  const tok = (ctx.request.headers.get('Cookie') || '').match(/sp_session=([^;]+)/)?.[1];
  if (!(await valid(ctx.env, tok))) return Response.json({ error: 'login required' }, { status: 401 });
  return ctx.next();
}
