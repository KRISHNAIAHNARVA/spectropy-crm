import { hashPassword, verifyPassword } from './_password.js';

const emailValue = value => typeof value === 'string' ? value.trim().toLowerCase() : '';

export async function findOrBootstrapSuperAdmin(env, email, password) {
  let account = await env.DB.prepare('SELECT * FROM user_accounts WHERE email = ?').bind(email).first();
  if (account) return account;

  const legacy = await env.DB.prepare('SELECT * FROM superadmin_profile WHERE id = 1').first();
  let credential, bootstrapEmail, displayName, phone, avatar;
  if (legacy && emailValue(legacy.email) === email &&
      await verifyPassword(password, legacy.password_salt, legacy.password_hash, legacy.password_iterations)) {
    credential = { salt: legacy.password_salt, hash: legacy.password_hash, iterations: legacy.password_iterations };
    bootstrapEmail = email;
    displayName = legacy.display_name;
    phone = legacy.phone;
    avatar = legacy.avatar_data_url;
  } else {
    bootstrapEmail = emailValue(env.SUPERADMIN_EMAIL);
    if (!bootstrapEmail || email !== bootstrapEmail || !env.SUPERADMIN_PASSWORD || password !== env.SUPERADMIN_PASSWORD)
      return null;
    credential = await hashPassword(password);
    const state = await env.DB.prepare('SELECT data FROM crm_state WHERE id = 1').first();
    const user = state ? JSON.parse(state.data).users?.find(item => item.id === 'u1') : null;
    displayName = user?.name || 'SPECTROPY User';
    phone = user?.phone || '';
    avatar = '';
  }

  const now = new Date().toISOString();
  await env.DB.prepare(`INSERT OR IGNORE INTO user_accounts
    (user_id, email, display_name, phone, avatar_data_url, password_salt, password_hash,
     password_iterations, must_change_password, created_at, updated_at)
    VALUES ('u1', ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`)
    .bind(bootstrapEmail, displayName, phone, avatar, credential.salt, credential.hash,
      credential.iterations, now, now).run();
  account = await env.DB.prepare('SELECT * FROM user_accounts WHERE email = ?').bind(email).first();
  return account;
}

export function newTemporaryPassword() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  const randomPart = Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
  return `${randomPart}Aa1!`;
}

export { emailValue };
