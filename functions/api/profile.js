import { hashPassword, passwordIterations, verifyPassword } from '../_password.js';

const emailValue = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
const publicProfile = (row, actor) => ({
  userId: row.user_id,
  email: row.email,
  name: row.display_name,
  phone: row.phone,
  avatarDataUrl: row.avatar_data_url,
  role: actor.role,
  permissions: actor.perms || {},
  mustChangePassword: !!row.must_change_password
});

export async function onRequestGet({ env, data }) {
  const row = await env.DB.prepare('SELECT * FROM user_accounts WHERE user_id = ?')
    .bind(data.account.user_id).first();
  if (!row) return Response.json({ error: 'Profile is unavailable' }, { status: 404 });
  return Response.json(publicProfile(row, data.actor));
}

export async function onRequestPut({ request, env, data }) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return Response.json({ error: 'Invalid profile data' }, { status: 400 });
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = emailValue(body.email);
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const avatar = typeof body.avatarDataUrl === 'string' ? body.avatarDataUrl : '';
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

  if (!name || name.length > 100) return Response.json({ error: 'Name must be between 1 and 100 characters' }, { status: 400 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
    return Response.json({ error: 'Enter a valid email address' }, { status: 400 });
  if (phone.length > 40) return Response.json({ error: 'Contact number is too long' }, { status: 400 });
  if (avatar && (avatar.length > 220000 || !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(avatar)))
    return Response.json({ error: 'Choose a JPEG, PNG, or WebP profile image under 160 KB' }, { status: 400 });
  if (newPassword && (newPassword.length < 12 || newPassword.length > 128))
    return Response.json({ error: 'New password must be at least 12 characters' }, { status: 400 });

  const previous = await env.DB.prepare('SELECT * FROM user_accounts WHERE user_id = ?')
    .bind(data.account.user_id).first();
  if (!previous) return Response.json({ error: 'Profile is unavailable' }, { status: 404 });
  const sensitiveChange = email !== previous.email.toLowerCase() || !!newPassword;
  if (sensitiveChange && !(await verifyPassword(currentPassword, previous.password_salt, previous.password_hash, previous.password_iterations)))
    return Response.json({ error: 'Enter your current password to change email or password' }, { status: 403 });
  if (newPassword && newPassword === currentPassword)
    return Response.json({ error: 'Choose a different password' }, { status: 400 });

  const credential = newPassword ? await hashPassword(newPassword) : null;
  const now = new Date().toISOString();
  try {
    if (credential) {
      await env.DB.prepare(`UPDATE user_accounts SET email = ?, display_name = ?, phone = ?, avatar_data_url = ?,
        password_salt = ?, password_hash = ?, password_iterations = ?, updated_at = ? WHERE user_id = ?`)
        .bind(email, name, phone, avatar, credential.salt, credential.hash, passwordIterations, now, data.account.user_id).run();
    } else {
      await env.DB.prepare(`UPDATE user_accounts SET email = ?, display_name = ?, phone = ?, avatar_data_url = ?, updated_at = ?
        WHERE user_id = ?`)
        .bind(email, name, phone, avatar, now, data.account.user_id).run();
    }
  } catch (error) {
    if (String(error?.message || '').includes('UNIQUE constraint failed'))
      return Response.json({ error: 'That email address is already in use' }, { status: 409 });
    throw error;
  }
  return Response.json(publicProfile({
    user_id: data.account.user_id, email, display_name: name, phone,
    avatar_data_url: avatar, must_change_password: 0
  }, data.actor));
}
