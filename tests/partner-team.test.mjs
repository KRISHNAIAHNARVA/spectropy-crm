import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeUserState, visibleState } from '../functions/_state_access.js';

const perms = keys => Object.fromEntries(keys.map(key => [key, true]));
const root = { id: 'u1', name: 'Super Admin', role: 'Admin', active: true, rate: 0, phone: '',
  perms: perms(['team', 'catalog', 'allLeads', 'addLeads', 'assign', 'quotes', 'invoices', 'reports']) };
const allowedAdmin = { ...root, id: 'u2', name: 'Allowed Admin' };
const otherAdmin = { ...root, id: 'u3', name: 'Other Admin' };
const internalSales = { id: 'u4', name: 'Internal Sales', role: 'Sales', active: true, rate: 2, phone: '',
  perms: perms(['addLeads', 'allLeads', 'quotes', 'invoices', 'reports']) };
const channel = { id: 'u5', name: 'Orizon', role: 'Channel', active: true, rate: 10, phone: '',
  perms: perms(['addLeads', 'quotes']), adminVisibility: { mode: 'selected', adminIds: ['u2'] } };
const rep = { id: 'u6', name: 'Channel Rep', role: 'PartnerSales', partnerId: 'u5', active: true,
  rate: 2, phone: '', perms: perms(['addLeads', 'quotes', 'invoices', 'reports']) };
const rep2 = { ...rep, id: 'u7', name: 'Second Rep' };
const lead = (id, by, to = by) => ({ id, school: `School ${id}`, stage: 'New', type: 'New',
  by, to, created: '2026-01-01', strength: 0 });
const state = () => ({
  v: 3, users: [root, allowedAdmin, otherAdmin, internalSales, channel, rep, rep2],
  leads: [lead('l-rep', rep.id), lead('l-rep2', rep2.id), lead('l-int', internalSales.id)],
  fu: [], quotes: [], inv: [], pays: [], products: [], services: [], tiers: [], specials: [],
  sched: [], rel: [], releaseDay: 10, released: {},
  log: [{ u: rep.id, a: 'rep work' }, { u: internalSales.id, a: 'internal work' }]
});
const ids = list => list.map(item => item.id).sort();
const save = (actor, change) => {
  const current = state();
  const incoming = structuredClone(visibleState(current, actor));
  change(incoming);
  return mergeUserState(current, incoming, actor);
};

test('a Channel partner sees its whole sales team like an admin, and nothing else', () => {
  const view = visibleState(state(), channel);
  assert.deepEqual(ids(view.leads), ['l-rep', 'l-rep2']);
  assert.deepEqual(ids(view.users), [channel.id, rep.id, rep2.id]);
  assert.deepEqual(view.log.map(item => item.u), [rep.id]);
});

test('partner sales staff see only their own leads', () => {
  const view = visibleState(state(), rep);
  assert.deepEqual(ids(view.leads), ['l-rep']);
  assert.deepEqual(ids(view.users), [channel.id, rep.id]);
});

test('only the Super Admin and allowed Admins see partner staff data', () => {
  for (const actor of [root, allowedAdmin]) {
    const view = visibleState(state(), actor);
    assert.ok(view.leads.some(item => item.id === 'l-rep'), actor.name);
    assert.ok(view.users.some(item => item.id === rep.id), actor.name);
  }
  for (const actor of [otherAdmin, internalSales]) {
    const view = visibleState(state(), actor);
    assert.deepEqual(ids(view.leads), ['l-int'], actor.name);
    assert.ok(!view.users.some(item => [channel.id, rep.id, rep2.id].includes(item.id)), actor.name);
    assert.ok(!view.log.some(item => item.u === rep.id), actor.name);
  }
});

test('hidden partner data survives saves by users who cannot see it', () => {
  for (const actor of [otherAdmin, internalSales]) {
    const result = save(actor, () => {});
    assert.equal(result.error, undefined, actor.name);
    assert.deepEqual(ids(result.value.leads), ['l-int', 'l-rep', 'l-rep2']);
    assert.equal(result.value.users.length, 7);
  }
});

test('a partner can manage its staff but not their roles or its own commission', () => {
  const ok = save(channel, incoming => {
    const staff = incoming.users.find(user => user.id === rep.id);
    staff.rate = 3; staff.active = false;
  });
  assert.equal(ok.error, undefined);
  assert.equal(ok.value.users.find(user => user.id === rep.id).rate, 3);

  assert.equal(save(channel, incoming => {
    incoming.users.find(user => user.id === rep.id).role = 'Sales';
  }).status, 403);
  assert.equal(save(channel, incoming => {
    incoming.users.find(user => user.id === rep.id).perms.allLeads = true;
  }).status, 403);
  assert.match(save(channel, incoming => {
    incoming.users.find(user => user.id === channel.id).rate = 50;
  }).error, /commission rate/);
});

test('a partner can reassign leads only within its own team', () => {
  assert.equal(save(channel, incoming => {
    incoming.leads.find(item => item.id === 'l-rep').to = rep2.id;
  }).error, undefined);
  assert.equal(save(channel, incoming => {
    incoming.leads.find(item => item.id === 'l-rep').to = internalSales.id;
  }).status, 403);
  assert.equal(save(channel, incoming => {
    incoming.leads.push({ ...lead('l-new', channel.id), to: internalSales.id });
  }).status, 403);
  assert.equal(save(channel, incoming => {
    incoming.leads.push(lead('l-new', channel.id, rep.id));
  }).error, undefined);
});

test('a partner can mark staff payouts paid but not its own commission', () => {
  assert.equal(save(channel, incoming => {
    incoming.released[`${rep.id}|l-rep|0`] = '2026-02-10';
  }).error, undefined);
  assert.equal(save(channel, incoming => {
    incoming.released[`${channel.id}|l-rep|0`] = '2026-02-10';
  }).status, 403);
});
