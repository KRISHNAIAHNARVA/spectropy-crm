// GET  /api/state  -> { rev, data }
// PUT  /api/state  body { rev, data, by } -> saves only if rev matches (else 409 so the app reloads fresh data)
export async function onRequestGet({ env }) {
  const row = await env.DB.prepare('SELECT rev, data FROM crm_state WHERE id = 1').first();
  return Response.json(row ? { rev: row.rev, data: JSON.parse(row.data) } : { rev: 0, data: null });
}
export async function onRequestPut({ request, env }) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body.data !== 'object') return Response.json({ error: 'bad body' }, { status: 400 });
  const now = new Date().toISOString(), next = (body.rev || 0) + 1, json = JSON.stringify(body.data);
  if (json.length > 900000) return Response.json({ error: 'data too large; time to move to Phase 2 tables' }, { status: 413 });
  let res;
  if (!body.rev) {
    res = await env.DB.prepare('INSERT OR IGNORE INTO crm_state (id, rev, data, updated_at, updated_by) VALUES (1, 1, ?, ?, ?)')
      .bind(json, now, body.by || '').run();
  } else {
    res = await env.DB.prepare('UPDATE crm_state SET rev = ?, data = ?, updated_at = ?, updated_by = ? WHERE id = 1 AND rev = ?')
      .bind(next, json, now, body.by || '', body.rev).run();
  }
  if (!res.meta.changes) return Response.json({ error: 'conflict' }, { status: 409 });
  const saved = body.rev ? next : 1;
  if (saved % 50 === 0) await env.DB.prepare('INSERT OR REPLACE INTO backups (rev, data, saved_at) VALUES (?, ?, ?)').bind(saved, json, now).run();
  return Response.json({ ok: true, rev: saved });
}
