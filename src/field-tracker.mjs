/* Field sales Live Tracker: distance maths, GPS noise filtering and day / week / month
   roll-ups. Shared by the API (functions/api/tracker.js) and the browser, so the distance
   a salesperson sees on the phone is the same one the server stores and reports. */

export const TRACK_RULES = Object.freeze({
  maxAccuracy: 100,   // metres: fixes less precise than this are ignored for distance
  minStep: 20,        // metres: smaller moves are treated as standing still (GPS drift)
  maxJitter: 50,      // metres: cap on the accuracy-based drift allowance
  maxSpeed: 55        // metres/second (~200 km/h): faster jumps are GPS glitches
});

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const isDay = value => typeof value === 'string' && DAY_RE.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

const rad = x => x * Math.PI / 180;
/** Great-circle distance in metres between two {lat, lon} points. */
export function haversineMeters(a, b) {
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const q = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371008.8 * Math.atan2(Math.sqrt(q), Math.sqrt(1 - q));
}

const num = value => typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;

/** Validates one raw GPS fix; returns a clean point or null. */
export function normalizePoint(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const lat = num(raw.lat), lon = num(raw.lon), time = Date.parse(raw.ts);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  if (!Number.isFinite(time)) return null;
  const accuracy = num(raw.accuracy), speed = num(raw.speed);
  return {
    ts: new Date(time).toISOString(),
    lat: Math.round(lat * 1e6) / 1e6,
    lon: Math.round(lon * 1e6) / 1e6,
    accuracy: Number.isFinite(accuracy) && accuracy >= 0 ? Math.round(accuracy * 10) / 10 : null,
    speed: Number.isFinite(speed) && speed >= 0 ? Math.round(speed * 100) / 100 : null
  };
}

/**
 * Decides whether a fix adds to the travelled distance.
 * `prev` is the last accepted point (or null at the start of a session).
 * Returns { ok, segment, reason }: segment is the distance in metres from prev.
 */
export function acceptPoint(prev, point, rules = TRACK_RULES) {
  if (point.accuracy != null && point.accuracy > rules.maxAccuracy) return { ok: false, segment: 0, reason: 'inaccurate' };
  if (!prev) return { ok: true, segment: 0, reason: 'start' };
  const dt = (Date.parse(point.ts) - Date.parse(prev.ts)) / 1000;
  if (dt <= 0) return { ok: false, segment: 0, reason: 'out-of-order' };
  const d = haversineMeters(prev, point);
  const jitter = Math.min(rules.maxJitter, ((point.accuracy ?? 0) + (prev.accuracy ?? 0)) / 2);
  if (d < Math.max(rules.minStep, jitter)) return { ok: false, segment: 0, reason: 'stationary' };
  if (d / dt > rules.maxSpeed) return { ok: false, segment: 0, reason: 'jump' };
  return { ok: true, segment: d, reason: 'moved' };
}

/**
 * Runs a batch of fixes (any order) through the filter, continuing from `last` (the last
 * accepted point, with its cumulative distance `cum`). Points not after `lastSeenTs` are
 * dropped as duplicates. Returns accepted points with segment/cum distances, the newest fix
 * seen (for "last seen" even while standing still) and the metres added.
 */
export function processPoints(last, rawPoints, { lastSeenTs = null, rules = TRACK_RULES } = {}) {
  const points = rawPoints.map(normalizePoint).filter(Boolean).sort((a, b) => a.ts.localeCompare(b.ts));
  const accepted = [];
  let prev = last ? { ...last } : null, cum = Number(last?.cum) || 0, added = 0, seen = null;
  for (const point of points) {
    if (lastSeenTs && point.ts <= lastSeenTs) continue;
    if (seen && point.ts <= seen.ts) continue;
    seen = point;
    const verdict = acceptPoint(prev, point, rules);
    if (!verdict.ok) continue;
    cum += verdict.segment;
    added += verdict.segment;
    prev = { ...point, segment: verdict.segment, cum };
    accepted.push(prev);
  }
  return { accepted, lastSeen: seen, added };
}

/* ---- periods ---- */
const utc = day => new Date(`${day}T00:00:00Z`);
const isoDay = date => date.toISOString().slice(0, 10);
export function addDays(day, n) { const d = utc(day); d.setUTCDate(d.getUTCDate() + n); return isoDay(d); }
/** Monday of the day's week (weeks run Monday to Sunday). */
export function weekStart(day) { const d = utc(day); return addDays(day, -((d.getUTCDay() + 6) % 7)); }
export const monthKey = day => day.slice(0, 7);
export function periodKey(day, period) {
  return period === 'week' ? weekStart(day) : period === 'month' ? monthKey(day) : day;
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = day => `${Number(day.slice(8, 10))} ${MONTHS[Number(day.slice(5, 7)) - 1]}`;
export function periodLabel(key, period) {
  if (period === 'month') return `${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`;
  if (period === 'week') { const end = addDays(key, 6); return `${short(key)} – ${short(end)} ${end.slice(0, 4)}`; }
  return `${short(key)} ${key.slice(0, 4)}`;
}
/** Every period key from `from` to `to` (inclusive), so charts show zero-distance gaps. */
export function periodKeys(from, to, period, limit = 800) {
  if (!isDay(from) || !isDay(to) || from > to) return [];
  const keys = [];
  if (period === 'month') {
    let [y, m] = from.slice(0, 7).split('-').map(Number);
    const last = to.slice(0, 7);
    while (keys.length < limit) {
      const key = `${y}-${String(m).padStart(2, '0')}`;
      keys.push(key);
      if (key >= last) break;
      if (++m > 12) { m = 1; y++; }
    }
    return keys;
  }
  const step = period === 'week' ? 7 : 1;
  for (let d = period === 'week' ? weekStart(from) : from; d <= to && keys.length < limit; d = addDays(d, step)) keys.push(d);
  return keys;
}

/** Duration of a session in milliseconds (an open session runs until `now`). */
export function sessionMs(session, now = Date.now()) {
  const start = Date.parse(session.startedAt), end = session.endedAt ? Date.parse(session.endedAt) : now;
  return Number.isFinite(start) && Number.isFinite(end) && end > start ? end - start : 0;
}

/**
 * Groups sessions into one row per period and person:
 * { key, user, days, sessions, meters, ms, points, firstIn, lastOut, open }.
 */
export function summarizeSessions(sessions, period = 'day', now = Date.now()) {
  const rows = new Map();
  for (const s of sessions) {
    if (!isDay(s.day)) continue;
    const key = periodKey(s.day, period), id = `${key}|${s.userId}`;
    const row = rows.get(id) || { key, user: s.userId, dayset: new Set(), sessions: 0, meters: 0, ms: 0, points: 0, firstIn: null, lastOut: null, open: false };
    row.dayset.add(s.day);
    row.sessions++;
    row.meters += Number(s.distanceM) || 0;
    row.ms += sessionMs(s, now);
    row.points += Number(s.pointCount) || 0;
    if (!row.firstIn || s.startedAt < row.firstIn) row.firstIn = s.startedAt;
    if (!s.endedAt) row.open = true;
    else if (!row.lastOut || s.endedAt > row.lastOut) row.lastOut = s.endedAt;
    rows.set(id, row);
  }
  return [...rows.values()].map(({ dayset, ...row }) => ({ ...row, days: dayset.size }))
    .sort((a, b) => b.key.localeCompare(a.key) || b.meters - a.meters);
}

/** Total kilometres per period key (all selected people together), zero-filled. */
export function distanceSeries(sessions, period, from, to) {
  const totals = new Map(periodKeys(from, to, period).map(key => [key, 0]));
  for (const s of sessions) {
    if (!isDay(s.day)) continue;
    const key = periodKey(s.day, period);
    if (totals.has(key)) totals.set(key, totals.get(key) + (Number(s.distanceM) || 0) / 1000);
  }
  return [...totals].map(([key, km]) => ({ key, km: Math.round(km * 100) / 100 }));
}

export function movingAverage(values, window = 3) {
  return values.map((_, i) => {
    const part = values.slice(Math.max(0, i - window + 1), i + 1);
    return part.reduce((a, b) => a + b, 0) / part.length;
  });
}

/**
 * Trend of a series: least-squares slope per period, the fitted line, and the change of the
 * latest complete period against the one before it.
 */
export function trend(values) {
  const n = values.length;
  if (!n) return { slope: 0, line: [], change: null, direction: 'flat' };
  const mx = (n - 1) / 2, my = values.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0;
  values.forEach((v, i) => { sxy += (i - mx) * (v - my); sxx += (i - mx) ** 2; });
  const slope = sxx ? sxy / sxx : 0, line = values.map((_, i) => my + slope * (i - mx));
  const last = values[n - 1], prev = n > 1 ? values[n - 2] : null;
  const change = prev == null ? null : prev === 0 ? (last === 0 ? 0 : null) : (last - prev) / prev;
  const direction = Math.abs(slope) < Math.max(0.05, my * 0.02) ? 'flat' : slope > 0 ? 'up' : 'down';
  return { slope, line, change, direction };
}

/** Google Maps link showing a route through up to 10 evenly spaced points. */
export function routeMapUrl(points) {
  if (!points.length) return '';
  const at = p => `${p.lat},${p.lon}`;
  if (points.length === 1) return `https://www.google.com/maps/search/?api=1&query=${at(points[0])}`;
  const inner = points.slice(1, -1), step = Math.max(1, Math.ceil(inner.length / 8));
  const waypoints = inner.filter((_, i) => i % step === 0).slice(0, 8).map(at).join('|');
  return `https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=${at(points[0])}&destination=${at(points.at(-1))}` +
    (waypoints ? `&waypoints=${encodeURIComponent(waypoints)}` : '');
}
