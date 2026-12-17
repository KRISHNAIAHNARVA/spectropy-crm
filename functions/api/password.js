import { hashPassword, passwordIterations, verifyPassword } from '../_password.js';

export async function onRequestPost({ request, env, data }) {
  const body = await request.json().catch(() => null);
  const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';
  const confirmPassword = typeof body?.confirmPassword === 'string' ? body.confirmPassword : '';
  if (newPassword.length < 12 || newPassword.length > 128)
    return Response.json({ error: 'New password must be at least 12 characters' }, { status: 400 });
  if (newPassword !== confirmPassword)
    return Response.json({ error: 'The new passwords do not match' }, { status: 400 });
  if (newPassword === currentPassword)
    return Response.json({ error: 'Choose a different password' }, { status: 400 });
  const account = await env.DB.prepare('SELECT * FROM user_accounts WHERE user_id = ?')
    .bind(data.account.user_id).first();
  if (!account || !(await verifyPassword(currentPassword, account.password_salt, account.password_hash, account.password_iterations)))
    return Response.json({ error: 'Current password is incorrect' }, { status: 403 });
  const credential = await hashPassword(newPassword);
  await env.DB.prepare(`UPDATE user_accounts SET password_salt = ?, password_hash = ?,
    password_iterations = ?, must_change_password = 0, updated_at = ? WHERE user_id = ?`)
    .bind(credential.salt, credential.hash, passwordIterations, new Date().toISOString(), data.account.user_id).run();
  return Response.json({ ok: true });
}
