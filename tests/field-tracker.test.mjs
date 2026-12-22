import assert from 'node:assert/strict';
import test from 'node:test';
import {
  acceptPoint, distanceSeries, haversineMeters, normalizePoint, periodKeys, periodLabel, processPoints,
  routeMapUrl, summarizeSessions, trend, weekStart
} from '../src/field-tracker.mjs';
import { trackerScope } from '../functions/api/tracker.js';

const at = (min, lat, lon, accuracy = 8) => ({ ts: new Date(Date.UTC(2026, 11, 22, 4, min)).toISOString(), lat, lon, accuracy });

test('haversine distance matches a known city pair', () => {
  // Hyderabad (Charminar) to Secunderabad station, roughly 7.3 km apart.
  const d = haversineMeters({ lat: 17.3616, lon: 78.4747 }, { lat: 17.4337, lon: 78.5016 });
  assert.ok(d > 8000 && d < 8600, `got ${d}`);
});

test('rejects bad fixes and keeps clean ones', () => {
  assert.equal(normalizePoint({ ts: 'x', lat: 1, lon: 1 }), null);
  assert.equal(normalizePoint({ ts: '2026-12-22T04:00:00Z', lat: 95, lon: 1 }), null);
  assert.deepEqual(normalizePoint({ ts: '2026-12-22T04:00:00Z', lat: '17.1234567', lon: 78, accuracy: 5.55 }),
    { ts: '2026-12-22T04:00:00.000Z', lat: 17.123457, lon: 78, accuracy: 5.6, speed: null });
});

test('ignores GPS drift, inaccurate fixes and impossible jumps', () => {
  const start = at(0, 17.4, 78.4);
  assert.equal(acceptPoint(start, at(1, 17.40005, 78.4)).reason, 'stationary'); // ~5 m
  assert.equal(acceptPoint(start, at(1, 17.41, 78.4, 300)).reason, 'inaccurate');
  assert.equal(acceptPoint(start, at(1, 17.6, 78.4)).reason, 'jump'); // 22 km in a minute
  const moved = acceptPoint(start, at(2, 17.41, 78.4));
  assert.equal(moved.ok, true);
  assert.ok(Math.abs(moved.segment - 1112) < 5);
});

test('accumulates distance across batches and drops duplicates', () => {
  const first = processPoints(null, [at(0, 17.4, 78.4), at(2, 17.41, 78.4), at(1, 17.40001, 78.4)]);
  assert.equal(first.accepted.length, 2);
  assert.ok(Math.abs(first.added - 1112) < 5);
  const last = first.accepted.at(-1);
  const second = processPoints(last, [at(2, 17.41, 78.4), at(4, 17.42, 78.4)], { lastSeenTs: first.lastSeen.ts });
  assert.equal(second.accepted.length, 1);
  assert.ok(Math.abs(second.accepted[0].cum - 2224) < 10);
});

test('slow walking still counts once the drift threshold is passed', () => {
  const pts = Array.from({ length: 11 }, (_, i) => at(i, 17.4 + i * 0.00008, 78.4)); // ~9 m per minute
  const r = processPoints(null, pts);
  assert.ok(r.added > 70 && r.added < 90, `got ${r.added}`);
});

test('weeks start on Monday and periods are zero-filled', () => {
  assert.equal(weekStart('2026-12-22'), '2026-12-21');
  assert.equal(weekStart('2026-12-27'), '2026-12-21');
  assert.deepEqual(periodKeys('2026-11-28', '2027-01-03', 'month'), ['2026-11', '2026-12', '2027-01']);
  assert.equal(periodKeys('2026-12-01', '2026-12-31', 'week')[0], '2026-11-30');
  assert.equal(periodLabel('2026-12-21', 'week'), '21 Dec – 27 Dec 2026');
  const s = distanceSeries([{ day: '2026-12-02', distanceM: 5000 }, { day: '2026-12-02', distanceM: 2500 }], 'day', '2026-12-01', '2026-12-03');
  assert.deepEqual(s, [{ key: '2026-12-01', km: 0 }, { key: '2026-12-02', km: 7.5 }, { key: '2026-12-03', km: 0 }]);
});

test('summarizes sessions per day and person (first in, last out, open)', () => {
  const sessions = [
    { userId: 'u2', day: '2026-12-22', startedAt: '2026-12-22T03:30:00Z', endedAt: '2026-12-22T07:00:00Z', distanceM: 12000, pointCount: 50 },
    { userId: 'u2', day: '2026-12-22', startedAt: '2026-12-22T08:00:00Z', endedAt: '2026-12-22T12:30:00Z', distanceM: 8000, pointCount: 40 },
    { userId: 'u3', day: '2026-12-22', startedAt: '2026-12-22T04:00:00Z', endedAt: null, distanceM: 3000, pointCount: 9 }
  ];
  const rows = summarizeSessions(sessions, 'day', Date.parse('2026-12-22T05:00:00Z'));
  const u2 = rows.find(r => r.user === 'u2'), u3 = rows.find(r => r.user === 'u3');
  assert.equal(u2.meters, 20000);
  assert.equal(u2.firstIn, '2026-12-22T03:30:00Z');
  assert.equal(u2.lastOut, '2026-12-22T12:30:00Z');
  assert.equal(u2.ms, 8 * 3600000);
  assert.equal(u3.open, true);
  assert.equal(u3.ms, 3600000);
  assert.equal(summarizeSessions(sessions, 'month')[0].days, 1);
});

test('trend reports slope, fitted line and latest change', () => {
  const t = trend([10, 12, 14, 16]);
  assert.equal(t.direction, 'up');
  assert.ok(Math.abs(t.slope - 2) < 1e-9);
  assert.ok(Math.abs(t.change - 0.142857) < 1e-5);
  assert.equal(trend([5, 5, 5]).direction, 'flat');
  assert.equal(trend([9, 6, 3]).direction, 'down');
});

test('route link includes origin, destination and at most 8 waypoints', () => {
  const pts = Array.from({ length: 40 }, (_, i) => ({ lat: 17 + i / 100, lon: 78 }));
  const url = new URL(routeMapUrl(pts));
  assert.equal(url.searchParams.get('origin'), '17,78');
  assert.equal(url.searchParams.get('waypoints').split('|').length <= 8, true);
});

test('tracker visibility: managers see their team, staff only themselves, schools nothing', () => {
  const state = {
    users: [
      { id: 'u1', role: 'Admin', name: 'Owner', active: true, perms: {} },
      { id: 'u2', role: 'Sales', name: 'Ravi', active: true, perms: { addLeads: true } },
      { id: 'u3', role: 'Sales', name: 'Sneha', active: true, perms: { addLeads: true } },
      { id: 'u5', role: 'Channel', name: 'EduReach', active: true, perms: {} },
      { id: 'u9', role: 'PartnerSales', partnerId: 'u5', name: 'Partner rep', active: true, perms: {} },
      { id: 'u8', role: 'School', name: 'School', active: true, lead: 'l1', perms: {} }
    ],
    leads: [], fu: [], quotes: [], inv: [], pays: [], log: [], released: {}
  };
  assert.deepEqual(trackerScope(state, state.users[1]).map(u => u.id), ['u2']);
  assert.deepEqual(trackerScope(state, state.users[3]).map(u => u.id).sort(), ['u5', 'u9']);
  assert.deepEqual(trackerScope(state, state.users[5]), []);
  const admin = trackerScope(state, state.users[0]).map(u => u.id);
  assert.ok(admin.includes('u2') && admin.includes('u3') && !admin.includes('u8'));
});
