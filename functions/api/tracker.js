// Live Tracker API: Punch in / GPS points / Punch out for field staff, and session data for
// reports. Distances are always computed here from the accepted points (never trusted from
// the phone), using the same filter the app shows (src/field-tracker.mjs).
import { isDay, normalizePoint, processPoints } from '../../src/field-tracker.mjs';
import { canManageTeam, canSeeAllLeads, isScopedPartner, visibleState, withAccountProfiles } from '../_state_access.js';

const failure = (error, status) => Response.json({ error }, { status });
const MAX_POINTS = 200, MAX_RANGE_DAYS = 400, POINT_LIMIT = 6000, POINTS_PER_INSERT = 10;

const SESSION_COLUMNS = `id, user_id AS userId, day, started_at AS startedAt, ended_at AS endedAt,
  start_lat AS startLat, start_lon AS startLon, end_lat AS endLat, end_lon AS endLon,
  distance_m AS distanceM, point_count AS pointCount, last_ts AS lastTs, last_lat AS lastLat,
  last_lon AS lastLon, last_accuracy AS lastAccuracy, last_seen_at AS lastSeenAt,
  device_id AS deviceId, source, end_reason AS endReason`;

async function loadState(env) {
  const row = await env.DB.prepare('SELECT data FROM crm_state WHERE id = 1').first();
  if (!row) return null;
  const accounts = await env.DB.prepare('SELECT user_id, email, display_name, phone FROM user_accounts').all();
  return withAccountProfiles(JSON.parse(row.data), accounts.results);
}

/** People whose tracking the actor may see: managers see their team, everyone else only themselves. */
export function trackerScope(state, actor) {
  if (!actor || actor.role === 'School') return [];
  const users = state?.users || [];
  const self = users.find(user => user.id === actor.id) || actor;
  let list;
  if (isScopedPartner(actor)) list = users.filter(user => user.id === actor.id || user.partnerId === actor.id);
  else if (canManageTeam(actor) || canSeeAllLeads(actor)) list = visibleState(state, actor).users;
  else list = [self];
  if (!list.some(user => user.id === actor.id)) list = [self, ...list];
  return list.filter(user => user.role !== 'School')
    .map(user => ({ id: user.id, name: user.name || '', role: user.role, active: user.active !== false }));
}
export const canEndOthers = actor => canManageTeam(actor) || isScopedPartner(actor);

const getSession = (env, id) => env.DB.prepare(`SELECT ${SESSION_COLUMNS} FROM tracker_sessions WHERE id = ?`).bind(id).first();

function localDayIsPlausible(day) {
  const now = Date.now(), at = Date.parse(`${day}T12:00:00Z`);
  return Math.abs(at - now) < 1000 * 60 * 60 * 40;
}

export async function onRequestGet({ request, env, data }) {
  const url = new URL(request.url);
  const state = await loadState(env);
  const scope = trackerScope(state, data.actor);
  if (!scope.length) return failure('Live Tracker is not available for this login', 403);
  const allowed = new Set(scope.map(user => user.id));

  const sessionId = url.searchParams.get('session');
  if (sessionId) {
    const session = await getSession(env, sessionId);
    if (!session || !allowed.has(session.userId)) return failure('Session not found', 404);
    const points = await env.DB.prepare(`SELECT ts, lat, lon, accuracy, speed, segment_m AS segmentM, cum_m AS cumM
      FROM tracker_points WHERE session_id = ? ORDER BY ts LIMIT ?`).bind(sessionId, POINT_LIMIT).all();
    return Response.json({ session, points: points.results, truncated: points.results.length >= POINT_LIMIT });
  }

  const to = url.searchParams.get('to'), from = url.searchParams.get('from');
  if (!isDay(from) || !isDay(to) || from > to) return failure('Choose a valid date range', 400);
  if ((Date.parse(to) - Date.parse(from)) / 864e5 > MAX_RANGE_DAYS)
    return failure(`Choose a range of at most ${MAX_RANGE_DAYS} days`, 400);
  const [ranged, open] = await Promise.all([
    env.DB.prepare(`SELECT ${SESSION_COLUMNS} FROM tracker_sessions WHERE day BETWEEN ? AND ? ORDER BY started_at`).bind(from, to).all(),
    env.DB.prepare(`SELECT ${SESSION_COLUMNS} FROM tracker_sessions WHERE ended_at IS NULL ORDER BY started_at`).all()
  ]);
  const visible = rows => rows.filter(row => allowed.has(row.userId));
  return Response.json({
    users: scope,
    sessions: visible(ranged.results),
    open: visible(open.results),
    canEndOthers: canEndOthers(data.actor),
    serverTime: new Date().toISOString()
  });
}

/** Adds a batch of fixes to a session. Returns the updated session or a { error, status }. */
async function addPoints(env, session, rawPoints) {
  const now = Date.now(), endLimit = session.endedAt ? Date.parse(session.endedAt) + 1000 : now + 5 * 60000;
  const inWindow = rawPoints.map(normalizePoint).filter(point => point &&
    Date.parse(point.ts) >= Date.parse(session.startedAt) - 60000 && Date.parse(point.ts) <= endLimit);
  const last = session.lastTs ? { ts: session.lastTs, lat: session.lastLat, lon: session.lastLon, accuracy: session.lastAccuracy, cum: session.distanceM } : null;
  const result = processPoints(last, inWindow, { lastSeenTs: session.lastSeenAt });
  if (!result.lastSeen) return { session };

  const tail = result.accepted.at(-1);
  const next = {
    distanceM: Number(session.distanceM || 0) + result.added,
    pointCount: Number(session.pointCount || 0) + result.accepted.length,
    lastTs: tail ? tail.ts : session.lastTs,
    lastLat: tail ? tail.lat : session.lastLat,
    lastLon: tail ? tail.lon : session.lastLon,
    lastAccuracy: tail ? tail.accuracy : session.lastAccuracy,
    lastSeenAt: result.lastSeen.ts
  };
  const first = !session.pointCount && tail ? result.accepted[0] : null;
  const statements = [env.DB.prepare(`UPDATE tracker_sessions SET distance_m = ?, point_count = ?, last_ts = ?, last_lat = ?,
      last_lon = ?, last_accuracy = ?, last_seen_at = ?, start_lat = COALESCE(start_lat, ?), start_lon = COALESCE(start_lon, ?), updated_at = ?
      WHERE id = ? AND COALESCE(last_seen_at, '') = ?`)
    .bind(next.distanceM, next.pointCount, next.lastTs, next.lastLat, next.lastLon, next.lastAccuracy, next.lastSeenAt,
      first?.lat ?? null, first?.lon ?? null, new Date().toISOString(), session.id, session.lastSeenAt || '')];
  // Points are written only if the update above won the race (same last_seen_at as read).
  for (let i = 0; i < result.accepted.length; i += POINTS_PER_INSERT) {
    const chunk = result.accepted.slice(i, i + POINTS_PER_INSERT);
    statements.push(env.DB.prepare(`INSERT INTO tracker_points (session_id, user_id, ts, lat, lon, accuracy, speed, segment_m, cum_m)
      SELECT * FROM (VALUES ${chunk.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ')})
      WHERE EXISTS (SELECT 1 FROM tracker_sessions WHERE id = ? AND last_seen_at = ?)`)
      .bind(...chunk.flatMap(p => [session.id, session.userId, p.ts, p.lat, p.lon, p.accuracy, p.speed,
        Math.round(p.segment * 10) / 10, Math.round(p.cum * 10) / 10]), session.id, next.lastSeenAt));
  }
  const results = await env.DB.batch(statements);
  if (!results[0].meta.changes) return { error: 'Another upload for this session was in progress; retrying', status: 409 };
  return { session: { ...session, ...next, startLat: session.startLat ?? first?.lat ?? null, startLon: session.startLon ?? first?.lon ?? null } };
}

async function endSession(env, session, { at, reason }) {
  const endedAt = new Date(Math.max(Date.parse(session.startedAt), Math.min(Date.now(), at))).toISOString();
  await env.DB.prepare(`UPDATE tracker_sessions SET ended_at = ?, end_lat = last_lat, end_lon = last_lon, end_reason = ?, updated_at = ?
    WHERE id = ? AND ended_at IS NULL`).bind(endedAt, reason, new Date().toISOString(), session.id).run();
  return getSession(env, session.id);
}

export async function onRequestPost({ request, env, data }) {
  const actor = data.actor;
  if (!actor || actor.role === 'School') return failure('Live Tracker is not available for this login', 403);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return failure('Invalid tracker request', 400);
  const points = Array.isArray(body.points) ? body.points : [];
  if (points.length > MAX_POINTS) return failure(`Send at most ${MAX_POINTS} points at a time`, 413);

  if (body.action === 'start') {
    if (!isDay(body.day) || !localDayIsPlausible(body.day)) return failure('Your phone date looks wrong. Correct the date and time, then punch in again.', 400);
    const device = typeof body.device === 'string' ? body.device.slice(0, 80) : '';
    const source = body.source === 'android' ? 'android' : 'web';
    // A session left open (forgotten punch out) is closed at its last GPS fix.
    const stale = await env.DB.prepare(`SELECT ${SESSION_COLUMNS} FROM tracker_sessions WHERE user_id = ? AND ended_at IS NULL`).bind(actor.id).all();
    for (const old of stale.results)
      await endSession(env, old, { at: Date.parse(old.lastSeenAt || old.startedAt), reason: 'Closed automatically at the next punch in' });
    const now = new Date().toISOString(), id = `trk_${crypto.randomUUID()}`;
    await env.DB.prepare(`INSERT INTO tracker_sessions (id, user_id, day, started_at, device_id, source, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)`).bind(id, actor.id, body.day, now, device, source, now).run();
    let session = await getSession(env, id);
    if (points.length) {
      const added = await addPoints(env, session, points);
      if (added.session) session = added.session;
    }
    return Response.json({ session });
  }

  if (typeof body.session !== 'string' || !body.session) return failure('Session is missing', 400);
  let session = await getSession(env, body.session);
  if (!session) return failure('Tracking session not found', 404);
  const own = session.userId === actor.id;

  if (body.action === 'points') {
    if (!own) return failure('You can only send your own location', 403);
    const added = await addPoints(env, session, points);
    if (added.error) return failure(added.error, added.status);
    return Response.json({ session: added.session });
  }

  if (body.action === 'stop') {
    if (!own) {
      const state = await loadState(env);
      if (!canEndOthers(actor) || !trackerScope(state, actor).some(user => user.id === session.userId))
        return failure('You cannot end this tracking session', 403);
      if (session.endedAt) return Response.json({ session });
      session = await endSession(env, session, { at: Date.parse(session.lastSeenAt || session.startedAt), reason: `Ended by ${actor.name || 'manager'}` });
      return Response.json({ session });
    }
    if (points.length) {
      const added = await addPoints(env, session, points);
      if (added.error) return failure(added.error, added.status);
      session = added.session;
    }
    if (session.endedAt) return Response.json({ session });
    const at = Date.parse(body.at);
    session = await endSession(env, session, { at: Number.isFinite(at) ? at : Date.now(), reason: 'Punched out' });
    return Response.json({ session });
  }

  return failure('Unknown tracker action', 400);
}
