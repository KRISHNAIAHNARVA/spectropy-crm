// Self sign-up. The account starts switched off: an administrator approves it on the Team page
// (Active) before the person can sign in, because this address is open to anyone.
import { emailValue } from '../_auth.js';
import { hashPassword, passwordIterations } from '../_password.js';

const MAX_WAITING = 50, TRIES = 4;
const failure = (error, status) => Response.json({ error }, { status });
const PERMS = { addLeads: true, allLeads: false, assign: false, quotes: true, approve: false, invoices: true, reports: false, catalog: false, team: false };

export async function onRequestPost({ request, env }) {
  const body = await request.json().catch(() => null), email = emailValue(body?.email);
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return failure('Enter a valid email address.', 400);
  if (!name || name.length > 100) return failure('Enter your name.', 400);
  if (password.length < 12 || password.length > 128) return failure('Password must have 12 to 128 characters.', 400);
  // The Super Admin address is reserved, also before its first sign-in.
  if (email === emailValue(env.SUPERADMIN_EMAIL) ||
      await env.DB.prepare('SELECT user_id FROM user_accounts WHERE email = ?').bind(email).first())
    return failure('An account with this email already exists.', 409);

  const id = `u${crypto.randomUUID().replaceAll('-', '')}`;
  let credential;
  for (let attempt = 0; attempt < TRIES; attempt++) {
    const row = await env.DB.prepare('SELECT rev, data FROM crm_state WHERE id = 1').first();
    if (!row) return failure('The CRM is not ready yet. Contact your administrator.', 409);
    const state = JSON.parse(row.data);
    if (state.users.filter(user => user.pending && !user.active).length >= MAX_WAITING)
      return failure('Too many accounts are waiting for approval. Contact your administrator.', 429);
    state.users.push({ id, name, role: 'Sales', phone: '', rate: 0, active: false, pending: true, perms: { ...PERMS } });
    const json = JSON.stringify(state);
    if (json.length > 900000) return failure('The account could not be created. Contact your administrator.', 413);
    credential ??= await hashPassword(password);
    const now = new Date().toISOString();
    try {
      // Both writes depend on the version read above, so a save by someone else is never overwritten.
      const results = await env.DB.batch([
        env.DB.prepare(`INSERT INTO user_accounts
          (user_id, email, display_name, phone, password_salt, password_hash, password_iterations, must_change_password, created_at, updated_at)
          SELECT ?, ?, ?, '', ?, ?, ?, 0, ?, ? WHERE EXISTS (SELECT 1 FROM crm_state WHERE id = 1 AND rev = ?)`)
          .bind(id, email, name, credential.salt, credential.hash, passwordIterations, now, now, row.rev),
        env.DB.prepare('UPDATE crm_state SET rev = ?, data = ?, updated_at = ?, updated_by = ? WHERE id = 1 AND rev = ?')
          .bind(row.rev + 1, json, now, name, row.rev)
      ]);
      if (results[0].meta.changes && results[1].meta.changes) return Response.json({ ok: true, pending: true });
    } catch (error) {
      if (String(error?.message || '').includes('UNIQUE constraint failed'))
        return failure('An account with this email already exists.', 409);
      throw error;
    }
  }
  return failure('The CRM is busy. Please try again.', 409);
}
