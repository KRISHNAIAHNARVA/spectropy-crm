import { makeToken } from '../_middleware.js';
export async function onRequestPost({ request, env }) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  if (!env.SUPERADMIN_EMAIL || !env.SUPERADMIN_PASSWORD || !env.SESSION_SECRET)
    return Response.json({ error: 'Sign-in is unavailable. Please contact support.' }, { status: 503 });
  if (email !== env.SUPERADMIN_EMAIL.trim().toLowerCase() || password !== env.SUPERADMIN_PASSWORD)
    return Response.json({ error: 'Incorrect email or password' }, { status: 401 });
  const tok = await makeToken(env);
  return Response.json({ ok: true }, {
    headers: { 'Set-Cookie': `sp_session=${tok}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=1209600` }
  });
}
export async function onRequestDelete() {
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': 'sp_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0' } });
}
