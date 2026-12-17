import { mergeUserState, visibleState, withAccountProfiles } from '../_state_access.js';

async function loadProfiles(env, state) {
  const result = await env.DB.prepare(`SELECT user_id, email, display_name, phone
    FROM user_accounts`).all();
  return withAccountProfiles(state, result.results);
}

export async function onRequestGet({ env, data }) {
  const row = await env.DB.prepare('SELECT rev, data FROM crm_state WHERE id = 1').first();
  if (!row) return Response.json({ rev: 0, data: null, userId: data.actor.id });
  const state = await loadProfiles(env, JSON.parse(row.data));
  return Response.json({ rev: row.rev, data: visibleState(state, data.actor), userId: data.actor.id });
}

export async function onRequestPut({ request, env, data }) {
  const body = await request.json().catch(() => null);
  if (!body || !body.data || typeof body.data !== 'object' || Array.isArray(body.data))
    return Response.json({ error: 'Invalid CRM data' }, { status: 400 });
  const now = new Date().toISOString();
  const row = await env.DB.prepare('SELECT rev, data FROM crm_state WHERE id = 1').first();

  if (!row) {
    if (data.actor.id !== 'u1' || (body.rev || 0) !== 0)
      return Response.json({ error: 'CRM data changed in another session. Reload and try again.' }, { status: 409 });
    const json = JSON.stringify(body.data);
    if (json.length > 900000) return Response.json({ error: 'data too large; time to move to Phase 2 tables' }, { status: 413 });
    const result = await env.DB.prepare(`INSERT OR IGNORE INTO crm_state
      (id, rev, data, updated_at, updated_by) VALUES (1, 1, ?, ?, ?)`)
      .bind(json, now, data.actor.name || '').run();
    if (!result.meta.changes) return Response.json({ error: 'conflict' }, { status: 409 });
    return Response.json({ ok: true, rev: 1 });
  }

  if (!Number.isInteger(body.rev) || body.rev !== row.rev)
    return Response.json({ error: 'conflict' }, { status: 409 });
  const storedState = await loadProfiles(env, JSON.parse(row.data));
  let merged;
  try {
    merged = mergeUserState(storedState, body.data, data.actor);
  } catch (error) {
    console.error('CRM save failed while merging changes', data.actor.id, error);
    return Response.json({ error: 'The server could not process this change. Your data was not modified; please report this error.' }, { status: 500 });
  }
  if (merged.error) return Response.json({ error: merged.error }, { status: merged.status });
  const json = JSON.stringify(merged.value);
  if (json.length > 900000) return Response.json({ error: 'data too large; time to move to Phase 2 tables' }, { status: 413 });
  const next = row.rev + 1;
  const oldUsers = new Map(storedState.users.map(user => [user.id, user]));
  const newUsers = new Map(merged.value.users.map(user => [user.id, user]));
  const removedIds = [...oldUsers.keys()].filter(id => !newUsers.has(id));
  const statements = [];
  if (removedIds.length) {
    const placeholders = removedIds.map(() => '?').join(', ');
    statements.push(env.DB.prepare(`DELETE FROM user_accounts WHERE user_id IN (${placeholders})
      AND EXISTS (SELECT 1 FROM crm_state WHERE id = 1 AND rev = ?)`)
      .bind(...removedIds, row.rev));
  }
  for (const [userId, user] of newUsers) {
    const previous = oldUsers.get(userId);
    if (previous && (previous.name !== user.name || previous.phone !== user.phone)) {
      statements.push(env.DB.prepare(`UPDATE user_accounts SET display_name = ?, phone = ?, updated_at = ?
        WHERE user_id = ? AND EXISTS (SELECT 1 FROM crm_state WHERE id = 1 AND rev = ?)`)
        .bind(user.name, user.phone, now, userId, row.rev));
    }
  }
  statements.push(env.DB.prepare(`UPDATE crm_state SET rev = ?, data = ?, updated_at = ?, updated_by = ?
    WHERE id = 1 AND rev = ?`).bind(next, json, now, data.actor.name || '', row.rev));
  const results = await env.DB.batch(statements);
  if (!results[results.length - 1].meta.changes)
    return Response.json({ error: 'CRM data changed in another session. Reload and try again.' }, { status: 409 });
  if (next % 50 === 0)
    await env.DB.prepare('INSERT OR REPLACE INTO backups (rev, data, saved_at) VALUES (?, ?, ?)')
      .bind(next, json, now).run();
  return Response.json({ ok: true, rev: next });
}
