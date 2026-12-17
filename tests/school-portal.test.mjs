import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeUserState, visibleState } from '../functions/_state_access.js';

const root = { id: 'u1', name: 'Super Admin', role: 'Admin', active: true, rate: 0, phone: '', perms: { team: true } };
const school = { id: 'us', name: 'Sri Vidya School', role: 'School', active: true, rate: 0, phone: '', lead: 'l1', perms: {} };
const lead = id => ({ id, school: id, stage: 'Won', type: 'New', to: 'u1', by: 'u1', created: '2026-01-01', strength: 1 });
const state = () => ({
  v: 3, users: [root, school], leads: [lead('l1'), lead('l2')], fu: [], log: [], products: [], services: [],
  tiers: [], specials: [], sched: [], rel: [], releaseDay: 10, released: {},
  quotes: [{ id: 'q1', lead: 'l1', status: 'Accepted' }, { id: 'q2', lead: 'l1', status: 'Pending approval' },
    { id: 'q3', lead: 'l2', status: 'Accepted' }],
  inv: [{ id: 'i1', lead: 'l1', amt: 100 }, { id: 'i2', lead: 'l2', amt: 100 }],
  pays: [{ inv: 'i1', amt: 40 }, { inv: 'i2', amt: 10 }]
});

test('a school login sees its own quotations, invoices and payments only', () => {
  const view = visibleState(state(), school);
  assert.deepEqual(view.quotes.map(item => item.id), ['q1']);
  assert.deepEqual(view.inv.map(item => item.id), ['i1']);
  assert.deepEqual(view.pays.map(item => item.inv), ['i1']);
});

test('a school login cannot change its quotations or invoices', () => {
  const current = state();
  const unchanged = structuredClone(visibleState(current, school));
  assert.equal(mergeUserState(current, unchanged, school).error, undefined);
  const edited = structuredClone(unchanged);
  edited.quotes[0].status = 'Superseded';
  assert.equal(mergeUserState(current, edited, school).status, 403);
  const paid = structuredClone(unchanged);
  paid.pays.push({ inv: 'i1', amt: 60 });
  assert.equal(mergeUserState(current, paid, school).status, 403);
});
