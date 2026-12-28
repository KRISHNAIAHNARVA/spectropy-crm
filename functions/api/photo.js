// Visit selfies. The phone makes the photo smaller before it uploads; the follow-up stores only the id.
import { visibleState } from '../_state_access.js';

const MAX_BASE64 = 700000; // about 500 KB as a file
const failure = (error, status) => Response.json({ error }, { status });

export async function onRequestPost({ request, env, data }) {
  if (data.actor.role === 'School') return failure('This login cannot add visit photos', 403);
  const body = await request.json().catch(() => null);
  const base64 = typeof body?.photo === 'string' ? body.photo.match(/^data:image\/jpeg;base64,(\/9j\/[A-Za-z0-9+/]+={0,2})$/)?.[1] : '';
  if (!base64) return failure('Send the photo as a JPEG image', 400);
  if (base64.length > MAX_BASE64) return failure('The photo is too large', 413);
  const id = `ph_${crypto.randomUUID()}`;
  await env.DB.prepare('INSERT INTO visit_photos (id, user_id, data, created_at) VALUES (?, ?, ?, ?)')
    .bind(id, data.actor.id, base64, new Date().toISOString()).run();
  return Response.json({ id });
}

/** A photo opens only for staff who can see a follow-up that uses it. */
export async function onRequestGet({ request, env, data }) {
  const id = new URL(request.url).searchParams.get('id') || '';
  const state = await env.DB.prepare('SELECT data FROM crm_state WHERE id = 1').first();
  const allowed = id && state && data.actor.role !== 'School' &&
    visibleState(JSON.parse(state.data), data.actor).fu.some(item => item.photo === id);
  const row = allowed ? await env.DB.prepare('SELECT data FROM visit_photos WHERE id = ?').bind(id).first() : null;
  if (!row) return failure('Photo not found', 404);
  return new Response(Uint8Array.from(atob(row.data), char => char.charCodeAt(0)), {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' }
  });
}
