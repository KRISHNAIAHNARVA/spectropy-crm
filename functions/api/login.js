import { emailValue, findOrBootstrapSuperAdmin } from '../_auth.js';
import { verifyPassword } from '../_password.js';
import { makeUserToken } from '../_middleware.js';

export async function onRequestPost({ request, env }) {
  const body = await request.json().catch(() => null);
  const email = emailValue(body?.email);
  const password = typeof body?.password === 'string' ? body.password : '';
  if (!env.SESSION_SECRET)
    return Response.json({ error: 'Sign-in is unavailable. Please contact support.' }, { status: 503 });

  const account = await findOrBootstrapSuperAdmin(env, email, password);
  if (!account || !(await verifyPassword(password, account.password_salt, account.password_hash, account.password_iterations)))
    return Response.json({ error: 'Incorrect email or password' }, { status: 401 });
  const state = await env.DB.prepare('SELECT data FROM crm_state WHERE id = 1').first();
  const user = state ? JSON.parse(state.data).users?.find(item => item.id === account.user_id) : null;
  if (account.user_id !== 'u1' && (!user || !user.active))
    return Response.json({ error: user?.pending ? 'Your account is waiting for approval. Ask your SPECTROPY administrator to approve it.'
      : 'This account is inactive or unavailable' }, { status: 403 });
  const tok = await makeUserToken(env, account.user_id);
  return Response.json({ ok: true, mustChangePassword: !!account.must_change_password }, {
    headers: { 'Set-Cookie': `sp_session=${tok}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=1209600` }
  });
}
export async function onRequestDelete() {
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': 'sp_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0' } });
}
