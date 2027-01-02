import { isGuidePath, serveGuide } from './_guides.js';

// Every /api request (except login, sign-up and sending an enquiry) must carry a valid session cookie.
const enc = new TextEncoder();
async function sign(secret, msg) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(msg));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/=+$/, '');
}
export async function makeUserToken(env, userId, expiration = Date.now() + 1000 * 60 * 60 * 24 * 14) {
  const payload = `${expiration}.${userId}`;
  return `${payload}.${await sign(env.SESSION_SECRET, payload)}`;
}
async function tokenUser(env, tok) {
  if (!tok) return false;
  const parts = tok.split('.');
  if (parts.length === 2) {
    const [exp, sig] = parts;
    if (Number(exp) > Date.now() && sig === (await sign(env.SESSION_SECRET, exp))) return 'u1';
    return false;
  }
  if (parts.length !== 3) return false;
  const [exp, userId, sig] = parts, payload = `${exp}.${userId}`;
  if (!/^[\w-]{1,80}$/.test(userId) || Number(exp) <= Date.now() ||
      sig !== (await sign(env.SESSION_SECRET, payload))) return false;
  return userId;
}
export async function onRequest(ctx) {
  const url = new URL(ctx.request.url);
  if (isGuidePath(url.pathname)) return serveGuide(ctx, url);
  if (!url.pathname.startsWith('/api/') || url.pathname === '/api/login' || url.pathname === '/api/signup' ||
      (url.pathname === '/api/enquiry' && ctx.request.method === 'POST')) return ctx.next();
  const tok = (ctx.request.headers.get('Cookie') || '').match(/sp_session=([^;]+)/)?.[1];
  const userId = await tokenUser(ctx.env, tok);
  if (!userId) return Response.json({ error: 'login required' }, { status: 401 });
  const account = await ctx.env.DB.prepare(`SELECT user_id, email, display_name, phone, must_change_password
    FROM user_accounts WHERE user_id = ?`)
    .bind(userId).first();
  if (!account) return Response.json({ error: 'login required' }, { status: 401 });
  const state = await ctx.env.DB.prepare('SELECT data FROM crm_state WHERE id = 1').first();
  const user = state ? JSON.parse(state.data).users?.find(item => item.id === userId) : null;
  if ((!user && userId !== 'u1') || (user && !user.active))
    return Response.json({ error: 'This account is inactive or unavailable' }, { status: 403 });
  if (account.must_change_password && url.pathname !== '/api/password')
    return Response.json({ error: 'Change your temporary password to continue' }, { status: 428 });
  ctx.data = ctx.data || {};
  ctx.data.account = account;
  ctx.data.actor = user
    ? { ...user, name: account.display_name, phone: account.phone, email: account.email }
    : { id: 'u1', name: account.display_name, role: 'Admin', active: true, perms: {} };
  return ctx.next();
}
