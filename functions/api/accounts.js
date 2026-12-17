import { emailValue, newTemporaryPassword } from '../_auth.js';
import { hashPassword, passwordIterations } from '../_password.js';
import {
  canManagePartnerTeam, canManageTeam, isPartnerSales, isScopedPartner, isSuperAdmin,
  validAdminVisibility, visibleState
} from '../_state_access.js';

const PERMISSIONS = ['addLeads', 'allLeads', 'assign', 'quotes', 'approve', 'invoices', 'reports', 'catalog', 'team'];
const defaults = {
  Admin: PERMISSIONS,
  Sales: ['addLeads', 'quotes', 'invoices'],
  Telecaller: ['addLeads'],
  Channel: ['addLeads', 'quotes'],
  Distributor: ['addLeads', 'quotes'],
  Freelancer: ['addLeads'],
  School: [],
  PartnerSales: ['addLeads', 'quotes', 'invoices', 'reports']
};
const roles = new Set(Object.keys(defaults));
const failure = (error, status) => Response.json({ error }, { status });
const getState = async env => env.DB.prepare('SELECT rev, data FROM crm_state WHERE id = 1').first();

export async function onRequestGet({ env, data }) {
  if (!canManageTeam(data.actor) && !canManagePartnerTeam(data.actor))
    return failure('You do not have permission to manage accounts', 403);
  const result = await env.DB.prepare(`SELECT user_id AS userId, email, must_change_password AS mustChangePassword
    FROM user_accounts ORDER BY display_name`).all();
  const state = await getState(env);
  const visible = state ? visibleState(JSON.parse(state.data), data.actor) : null;
  const visibleUserIds = new Set(visible?.users.map(user => user.id) || [data.actor.id]);
  const schools = (visible?.leads || [])
    .filter(lead => !lead.renewalOf)
    .map(({ id, school }) => ({ id, school }));
  return Response.json({
    accounts: result.results.filter(account => visibleUserIds.has(account.userId)),
    schools
  });
}

export async function onRequestPost({ request, env, data }) {
  if (!canManageTeam(data.actor) && !canManagePartnerTeam(data.actor))
    return failure('You do not have permission to manage accounts', 403);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return failure('Invalid account request', 400);
  if (body.action === 'reset') return resetAccount(body, env, data.actor);
  if (body.action !== 'create') return failure('Unknown account action', 400);
  return createAccount(body, env, data.actor);
}

async function createAccount(body, env, actor) {
  const email = emailValue(body.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
    return failure('Enter a valid email address', 400);
  const current = await getState(env);
  if (!current) return failure('CRM data is not initialized yet. Reload the CRM and try again.', 409);
  if (!Number.isInteger(body.rev) || body.rev !== current.rev)
    return failure('CRM data changed in another session. Reload and try again.', 409);

  const state = JSON.parse(current.data);
  let user;
  if (typeof body.userId === 'string') {
    user = state.users.find(item => item.id === body.userId);
    if (!user || user.id === 'u1') return failure('Select an eligible team member', 400);
    if (isScopedPartner(user) && !isSuperAdmin(actor))
      return failure('Only the Super Admin can set up Channel/Distributor logins', 403);
    if (isPartnerSales(user) && !isSuperAdmin(actor) &&
        (!canManagePartnerTeam(actor) || user.partnerId !== actor.id))
      return failure('You can only manage logins for your own sales staff', 403);
  } else {
    const details = body.user;
    if (!details || typeof details !== 'object') return failure('Team member details are required', 400);
    const name = typeof details.name === 'string' ? details.name.trim() : '';
    const role = details.role;
    const phone = typeof details.phone === 'string' ? details.phone.trim() : '';
    const rate = Number(details.rate);
    if (!name || name.length > 100 || !roles.has(role) || phone.length > 40 ||
        !Number.isFinite(rate) || rate < 0 || rate > 100)
      return failure('Enter valid team member details', 400);
    if (canManagePartnerTeam(actor) && role !== 'PartnerSales')
      return failure('Channel partners and Distributors can only add their own sales staff', 403);
    if (role === 'PartnerSales' && !canManagePartnerTeam(actor))
      return failure('Partner sales staff must be added by their Channel partner or Distributor', 403);
    if (role === 'Admin' && actor.id !== 'u1')
      return failure('Only the Super Admin can add another administrator', 403);
    if (isScopedPartner({ role }) && !isSuperAdmin(actor))
      return failure('Only the Super Admin can add Channel partners and Distributors', 403);
    const adminVisibility = isScopedPartner({ role })
      ? details.adminVisibility ?? { mode: 'all', adminIds: [] }
      : undefined;
    if (adminVisibility && !validAdminVisibility(adminVisibility, state.users))
      return failure('Choose valid Admins for Channel/Distributor visibility', 400);
    const lead = role === 'School' && typeof details.lead === 'string' ? details.lead : '';
    if (role === 'School' && !state.leads.some(item => item.id === lead && !item.renewalOf))
      return failure('Choose the school record for this login', 400);
    const permissions = Object.fromEntries(PERMISSIONS.map(key => [key, defaults[role].includes(key)]));
    user = {
      id: `u${crypto.randomUUID().replace(/-/g, '')}`, name, role, phone, rate,
      active: true, perms: permissions, ...(role === 'School' ? { lead } : {}),
      ...(role === 'PartnerSales' ? { partnerId: actor.id } : {}),
      ...(adminVisibility ? { adminVisibility } : {})
    };
    state.users.push(user);
  }

  if (!user.active) return failure('Enable this team member before creating a login', 400);
  const existing = await env.DB.prepare('SELECT user_id FROM user_accounts WHERE user_id = ? OR email = ?')
    .bind(user.id, email).first();
  if (existing) return failure(existing.user_id === user.id ? 'This team member already has a login' : 'That email is already in use', 409);

  user.email = email;
  const temporaryPassword = newTemporaryPassword();
  const credential = await hashPassword(temporaryPassword);
  const nextRev = current.rev + 1;
  const now = new Date().toISOString();
  const logEntry = {
    ts: now.slice(0, 16).replace('T', ' '),
    u: actor.id,
    a: `Created login for ${user.name}`
  };
  state.log.unshift(logEntry);
  const json = JSON.stringify(state);
  if (json.length > 900000) return failure('CRM data is too large to update', 413);
  try {
    const results = await env.DB.batch([
      env.DB.prepare(`INSERT INTO user_accounts
        (user_id, email, display_name, phone, password_salt, password_hash, password_iterations,
         must_change_password, created_at, updated_at)
        SELECT ?, ?, ?, ?, ?, ?, ?, 1, ?, ?
        WHERE EXISTS (SELECT 1 FROM crm_state WHERE id = 1 AND rev = ?)`)
        .bind(user.id, email, user.name, user.phone, credential.salt, credential.hash,
          passwordIterations, now, now, current.rev),
      env.DB.prepare(`UPDATE crm_state SET rev = ?, data = ?, updated_at = ?, updated_by = ?
        WHERE id = 1 AND rev = ?`).bind(nextRev, json, now, actor.name, current.rev)
    ]);
    if (!results[0].meta.changes || !results[1].meta.changes)
      return failure('CRM data changed in another session. Reload and try again.', 409);
  } catch (error) {
    if (String(error?.message || '').includes('UNIQUE constraint failed'))
      return failure('That email address is already in use', 409);
    throw error;
  }
  return Response.json({ user, rev: nextRev, temporaryPassword, logEntry });
}

async function resetAccount(body, env, actor) {
  if (typeof body.userId !== 'string' || body.userId === 'u1')
    return failure('Select an eligible team member', 400);
  const state = await getState(env);
  const user = state ? JSON.parse(state.data).users.find(item => item.id === body.userId) : null;
  if (!user) return failure('Team member not found', 404);
  if (!visibleState(JSON.parse(state.data), actor).users.some(item => item.id === user.id))
    return failure('Team member not found', 404);
  const account = await env.DB.prepare('SELECT user_id FROM user_accounts WHERE user_id = ?')
    .bind(user.id).first();
  if (!account) return failure('This team member does not have a login yet', 404);
  const temporaryPassword = newTemporaryPassword();
  const credential = await hashPassword(temporaryPassword);
  await env.DB.prepare(`UPDATE user_accounts SET password_salt = ?, password_hash = ?, password_iterations = ?,
    must_change_password = 1, updated_at = ? WHERE user_id = ?`)
    .bind(credential.salt, credential.hash, passwordIterations, new Date().toISOString(), user.id).run();
  return Response.json({ userId: user.id, email: user.email, temporaryPassword, resetBy: actor.id });
}
