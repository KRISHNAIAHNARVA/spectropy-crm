import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeUserState } from '../functions/_state_access.js';

const actor = { id: 'u2', name: 'Sales Rep', role: 'Sales', perms: { addLeads: true } };
const renewal = (id, period = 'AY 2027-28', changes = {}) => ({
  id, type: 'Existing', renewalPeriod: period,
  school: 'Sunrise School', area: 'South Delhi', city: 'Delhi', district: 'New Delhi',
  state: 'Delhi', person: 'Ms Rao', prole: 'Principal',
  phone: '+919876543210', strength: 100, source: 'Existing customer renewal',
  stage: 'New', to: actor.id, by: actor.id, created: '2026-02-01', ...changes
});
const stateWith = leads => ({
  v: 3, users: [actor], leads, fu: [], quotes: [], inv: [], pays: [], log: [],
  products: [], services: [], tiers: [], specials: [], sched: [], rel: [],
  releaseDay: 10, released: {}
});
const submit = (state, lead) => {
  const incoming = structuredClone(state);
  incoming.leads.push(lead);
  return mergeUserState(state, incoming, actor);
};

test('allows an Existing school opportunity without any prior CRM record', () => {
  const state = stateWith([]);
  const result = submit(state, renewal('l2', 'AY 2027-28', {
    area: 'Central Delhi', strength: 120, phone: '+919000000000'
  }));
  assert.equal(result.error, undefined);
  assert.equal(result.value.leads.at(-1).renewalOf, undefined);
  assert.equal(result.value.leads.at(-1).area, 'Central Delhi');
  assert.equal(result.value.leads.at(-1).strength, 120);
});

test('allows existing-school leads while duplicate cycles are rejected by school name', () => {
  const openNewLead = {
    id: 'l1', type: 'New', school: 'Sunrise School', stage: 'Proposal',
    to: actor.id, by: actor.id, created: '2026-01-01'
  };
  assert.equal(submit(stateWith([openNewLead]), renewal('l2')).error, undefined);
  const existingRenewal = renewal('l2');
  const duplicate = renewal('l3', ' ay   2027-28 ', { school: ' sunrise   school ' });
  assert.equal(submit(stateWith([openNewLead, existingRenewal]), duplicate).status, 403);
});

test('does not allow a forged CRM parent link on an Existing opportunity', () => {
  assert.equal(submit(stateWith([]), renewal('l2', 'AY 2027-28', { renewalOf: 'unknown' })).status, 403);
});

test('does not allow changing the cycle after creation', () => {
  const existing = renewal('l2');
  const state = stateWith([existing]);
  const incoming = structuredClone(state);
  incoming.leads.find(lead => lead.id === existing.id).renewalPeriod = 'AY 2028-29';
  assert.equal(mergeUserState(state, incoming, actor).status, 403);
});

test('accepts programmes and grades of interest as short lists and rejects anything else', () => {
  const state = stateWith([]);
  assert.equal(submit(state, renewal('l2', 'AY 2027-28', { programs: ['p1', 'p3'], grades: ['9', '10'] })).error, undefined);
  assert.equal(submit(state, renewal('l2', 'AY 2027-28', { programs: 'p1' })).status, 403);
  assert.equal(submit(state, renewal('l2', 'AY 2027-28', { grades: [9] })).status, 403);
  assert.equal(submit(state, renewal('l2', 'AY 2027-28', { grades: Array.from({ length: 13 }, (_, i) => String(i)) })).status, 403);
});
