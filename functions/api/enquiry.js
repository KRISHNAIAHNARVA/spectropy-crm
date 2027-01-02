// Public enquiry forms. Anyone can send one (POST); Admins read all of them (GET), assign them and change
// their status (PUT). Other staff read and update only the ones assigned to them.
import { visibleState } from '../_state_access.js';
import { checkEnquiry, ENQUIRY_STATUSES, isEnquiryType } from '../../src/enquiry-forms.mjs';

const MAX_BODY = 20000, LIST_LIMIT = 500, PER_SENDER_HOUR = 10, TOTAL_HOUR = 300;
const PREFIX = { sales: 'SE', academic: 'AE', samples: 'SB' };
const failure = (error, status, extra) => Response.json({ error, ...extra }, { status });
const isAdmin = actor => actor?.id === 'u1' || actor?.role === 'Admin';

function reference(type) {
  const letters = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  return `${PREFIX[type]}-${Array.from(crypto.getRandomValues(new Uint8Array(6)), n => letters[n % 32]).join('')}`;
}
/* Only a keyed hash of the sender's network address is kept, to limit repeated sending. */
async function senderHash(request, env) {
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  const network = ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip;
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${env.SESSION_SECRET}|enquiry|${network}`));
  return Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('');
}

export async function onRequestPost({ request, env }) {
  const text = await request.text();
  if (text.length > MAX_BODY) return failure('The enquiry is too long.', 413);
  let body = null;
  try { body = JSON.parse(text); } catch { /* answered below */ }
  if (!isEnquiryType(body?.type) || typeof body.submissionId !== 'string' || !/^[\w-]{16,64}$/.test(body.submissionId))
    return failure('The enquiry could not be read. Reload the page and try again.', 400);
  // People never see the "website" box; automatic senders fill it in.
  if (body.website) return failure('The enquiry could not be sent.', 400);
  const { values, errors } = checkEnquiry(body.type, body.details);
  if (Object.keys(errors).length) return failure('Please check the marked answers.', 400, { errors });

  // A second try after a lost connection returns the first reference instead of a duplicate.
  const sent = () => env.DB.prepare('SELECT id FROM enquiries WHERE submission_id = ?').bind(body.submissionId).first();
  const earlier = await sent();
  if (earlier) return Response.json({ ok: true, reference: earlier.id });

  const sender = await senderHash(request, env), now = new Date();
  const recent = await env.DB.prepare(`SELECT COUNT(*) AS total, COALESCE(SUM(sender_hash = ?), 0) AS mine
    FROM enquiries WHERE created_at > ?`).bind(sender, new Date(now.getTime() - 3600000).toISOString()).first();
  if (recent.mine >= PER_SENDER_HOUR || recent.total >= TOTAL_HOUR)
    return failure('Too many enquiries were sent in the last hour. Please try again later.', 429);

  await env.DB.prepare(`INSERT INTO enquiries (id, submission_id, type, details, sender_hash, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (submission_id) DO NOTHING`)
    .bind(reference(body.type), body.submissionId, body.type, JSON.stringify(values), sender, now.toISOString(), now.toISOString()).run();
  return Response.json({ ok: true, reference: (await sent()).id });
}

/* Admins see every enquiry; other staff see only those assigned to them; school logins see none. */
export async function onRequestGet({ env, data }) {
  const actor = data?.actor;
  if (!actor || actor.role === 'School') return failure('This login cannot see enquiries', 403);
  const where = isAdmin(actor) ? '?1 = ?1' : 'assigned_to = ?1';
  const [rows, count] = await Promise.all([
    env.DB.prepare(`SELECT id, type, status, details, assigned_to AS assignedTo, created_at AS createdAt, updated_at AS updatedAt, updated_by AS updatedBy
      FROM enquiries WHERE ${where} ORDER BY created_at DESC LIMIT ?2`).bind(actor.id, LIST_LIMIT).all(),
    env.DB.prepare(`SELECT COUNT(*) AS total, COALESCE(SUM(status = 'New'), 0) AS fresh FROM enquiries WHERE ${where}`).bind(actor.id).first()
  ]);
  return Response.json({ newCount: count.fresh, total: count.total,
    enquiries: rows.results.map(row => ({ ...row, details: JSON.parse(row.details) })) });
}

/* { id, status } changes the status; { id, assignedTo } hands the enquiry to a person ('' takes it back). */
export async function onRequestPut({ request, env, data }) {
  const actor = data?.actor, admin = isAdmin(actor);
  if (!actor || actor.role === 'School') return failure('This login cannot change enquiries', 403);
  const body = await request.json().catch(() => null);
  if (typeof body?.id !== 'string') return failure('Choose an enquiry', 400);
  const now = new Date().toISOString();
  let result;
  if (body.assignedTo !== undefined) {
    if (!admin) return failure('Only Admins can assign enquiries', 403);
    if (typeof body.assignedTo !== 'string') return failure('Choose a person', 400);
    if (body.assignedTo) {
      const row = await env.DB.prepare('SELECT data FROM crm_state WHERE id = 1').first();
      const users = row ? visibleState(JSON.parse(row.data), actor).users : [];
      if (!users.some(user => user.id === body.assignedTo && user.active && user.role !== 'School'))
        return failure('Choose an active staff member', 400);
    }
    result = await env.DB.prepare('UPDATE enquiries SET assigned_to = ?, updated_at = ? WHERE id = ?')
      .bind(body.assignedTo, now, body.id).run();
  } else {
    if (!ENQUIRY_STATUSES.includes(body.status)) return failure('Choose a status', 400);
    result = await env.DB.prepare('UPDATE enquiries SET status = ?1, updated_at = ?2, updated_by = ?3 WHERE id = ?4 AND (?5 = 1 OR assigned_to = ?6)')
      .bind(body.status, now, actor.name || '', body.id, admin ? 1 : 0, actor.id).run();
  }
  return result.meta.changes ? Response.json({ ok: true }) : failure('Enquiry not found', 404);
}
