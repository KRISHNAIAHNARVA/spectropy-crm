import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeUserState } from '../functions/_state_access.js';

const root = { id: 'u1', name: 'Super Admin', role: 'Admin', active: true, rate: 0, phone: '',
  perms: { team: true, catalog: true, allLeads: true, addLeads: true, quotes: true, invoices: true } };
const lead = { id: 'l1', school: 'Neo School', stage: 'Won', type: 'New', to: 'u1', by: 'u1', created: '2026-01-01', strength: 10 };
const state = () => ({
  v: 3, users: [root], leads: [lead], fu: [], quotes: [], log: [], products: [], services: [],
  tiers: [], specials: [], sched: [], rel: [], releaseDay: 10, released: {},
  inv: [{ id: 'i-old', lead: 'l1', no: 'SP-INV-101', label: 'First', amt: 1000, due: '2026-02-01' }],
  pays: []
});

test('saving newly generated invoices and payments keeps existing ones (no server crash)', () => {
  const current = state(), incoming = structuredClone(current);
  incoming.inv.push({ id: 'i-new', lead: 'l1', no: 'SP-INV-102', label: 'Second', amt: 500, due: '2026-03-01' });
  incoming.pays.push({ inv: 'i-new', amt: 200, date: '2026-03-02', mode: 'UPI', ref: '' });
  const result = mergeUserState(current, incoming, root);
  assert.equal(result.error, undefined);
  assert.deepEqual(result.value.inv.map(item => item.id), ['i-old', 'i-new']);
  assert.equal(result.value.pays.length, 1);
});
