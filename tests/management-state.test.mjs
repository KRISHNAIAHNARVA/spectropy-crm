import assert from 'node:assert/strict';
import test from 'node:test';
import {
  mergeUserState, validAdminVisibility, visibleState
} from '../functions/_state_access.js';
import { snapshotBundleQuote } from '../src/quotation-pricing.mjs';

const root = {
  id: 'u1', name: 'Admin', role: 'Admin', active: true, rate: 0, phone: '',
  perms: { team: true, catalog: true, allLeads: true, addLeads: true }
};
const staff = {
  id: 'u2', name: 'Sales Rep', role: 'Sales', active: true, rate: 2, phone: '',
  perms: { team: false, catalog: false, addLeads: true }
};
const lead = {
  id: 'l1', school: 'Sample School', stage: 'New', type: 'New',
  to: 'u2', by: 'u2', created: '2026-01-01', strength: 0
};
const renewal = (id, school) => ({
  ...lead, id, type: 'Existing', school, renewalPeriod: 'AY 2027-28',
  area: '', city: '', district: '', state: '', person: '', prole: '', phone: '',
  strength: 10, source: 'Existing customer renewal'
});
const stateWith = changes => ({
  v: 3, users: [root, staff], leads: [], fu: [], quotes: [], inv: [], pays: [],
  log: [], products: [{ id: 'p1', name: 'Programme', grades: '6-10', price: 100, active: true }],
  services: [{ id: 's1', name: 'Training', basis: 'school', cost: 50, on: true }],
  tiers: [], specials: [], sched: [], rel: [], releaseDay: 10, released: {},
  ...changes
});
const submit = (state, change) => {
  const incoming = structuredClone(state);
  change(incoming);
  return mergeUserState(state, incoming, root);
};

test('allows deleting an unlinked lead but blocks deletion when CRM history refers to it', () => {
  const unused = stateWith({ leads: [lead] });
  const deleted = submit(unused, incoming => { incoming.leads = []; });
  assert.equal(deleted.error, undefined);
  assert.equal(deleted.value.leads.length, 0);

  const linked = stateWith({ leads: [lead], fu: [{ id: 'f1', lead: 'l1' }] });
  assert.equal(submit(linked, incoming => { incoming.leads = []; }).status, 403);
});

test('allows lead edits while preventing duplicate existing-school cycles', () => {
  const first = renewal('l1', 'First School');
  const second = renewal('l2', 'Second School');
  const state = stateWith({ leads: [first] });
  const edit = submit(state, incoming => { incoming.leads[0].area = 'North'; });
  assert.equal(edit.value.leads[0].area, 'North');

  const duplicateState = stateWith({ leads: [first, second] });
  const duplicate = submit(duplicateState, incoming => {
    incoming.leads[0].school = 'Second School';
  });
  assert.equal(duplicate.status, 403);
});

test('allows an authorized manager to deactivate a lead without deleting its history', () => {
  const state = stateWith({ leads: [lead], fu: [{ id: 'f1', lead: 'l1' }] });
  const result = submit(state, incoming => { incoming.leads[0].active = false; });
  assert.equal(result.value.leads[0].active, false);

  const invalid = submit(state, incoming => { incoming.leads[0].active = 'inactive'; });
  assert.equal(invalid.status, 403);
});

test('limits selected Channel/Distributor visibility and their linked data to selected admins', () => {
  const admin = (id, name) => ({
    id, name, role: 'Admin', active: true, rate: 0, phone: '',
    perms: { team: true, allLeads: true, addLeads: true, quotes: true, invoices: true, reports: true }
  });
  const manager = admin('u2', 'Other Admin');
  const selected = admin('u3', 'Selected Admin');
  const channel = {
    id: 'u4', name: 'Orizon', role: 'Channel', active: true, rate: 10, phone: '',
    perms: { addLeads: true, quotes: true },
    adminVisibility: { mode: 'selected', adminIds: ['u3'] }
  };
  const distributor = {
    id: 'u5', name: 'Open Distributor', role: 'Distributor', active: true, rate: 12, phone: '',
    perms: { addLeads: true, quotes: true }
  };
  const hiddenLead = { ...lead, id: 'l-hidden', by: channel.id, to: channel.id };
  const visibleLead = { ...lead, id: 'l-visible', by: distributor.id, to: distributor.id };
  const state = stateWith({
    users: [root, manager, selected, channel, distributor],
    leads: [hiddenLead, visibleLead],
    fu: [{ id: 'f-hidden', lead: hiddenLead.id, by: channel.id }],
    quotes: [{ id: 'q-hidden', lead: hiddenLead.id }],
    inv: [{ id: 'i-hidden', lead: hiddenLead.id }],
    pays: [{ id: 'pay-hidden', inv: 'i-hidden' }],
    released: { [`${channel.id}|${hiddenLead.id}|won`]: '2026-01-01' },
    log: [{ u: channel.id, a: 'Created a partner lead' }]
  });

  const hiddenView = visibleState(state, manager);
  assert.deepEqual(hiddenView.leads.map(item => item.id), [visibleLead.id]);
  assert.deepEqual(hiddenView.users.map(item => item.id), [root.id, manager.id, selected.id, distributor.id]);
  assert.deepEqual(hiddenView.fu, []);
  assert.deepEqual(hiddenView.quotes, []);
  assert.deepEqual(hiddenView.inv, []);
  assert.deepEqual(hiddenView.pays, []);
  assert.deepEqual(hiddenView.released, {});
  assert.deepEqual(hiddenView.log, []);

  assert.ok(visibleState(state, selected).users.some(item => item.id === channel.id));
  assert.ok(visibleState(state, selected).leads.some(item => item.id === hiddenLead.id));
  assert.ok(visibleState(state, root).leads.some(item => item.id === hiddenLead.id));
});

test('preserves hidden partner records when another admin saves CRM state', () => {
  const manager = {
    ...root, id: 'u2', name: 'Other Admin', role: 'Admin',
    perms: { ...root.perms, team: true, allLeads: true, quotes: true, invoices: true }
  };
  const selected = {
    ...root, id: 'u3', name: 'Selected Admin', role: 'Admin',
    perms: { ...root.perms, team: true, allLeads: true }
  };
  const channel = {
    id: 'u4', name: 'Orizon', role: 'Channel', active: true, rate: 10, phone: '',
    perms: { addLeads: true },
    adminVisibility: { mode: 'selected', adminIds: ['u3'] }
  };
  const hiddenLead = { ...lead, id: 'l-hidden', by: channel.id, to: channel.id };
  const state = stateWith({
    users: [root, manager, selected, channel],
    leads: [hiddenLead],
    released: { [`${channel.id}|${hiddenLead.id}|won`]: '2026-01-01' }
  });
  const incoming = structuredClone(visibleState(state, manager));
  const result = mergeUserState(state, incoming, manager);

  assert.equal(result.error, undefined);
  assert.ok(result.value.users.some(item => item.id === channel.id));
  assert.ok(result.value.leads.some(item => item.id === hiddenLead.id));
  assert.ok(result.value.released[`${channel.id}|${hiddenLead.id}|won`]);
});

test('only the Super Admin can change Channel/Distributor visibility', () => {
  const manager = {
    ...root, id: 'u2', name: 'Other Admin', role: 'Admin',
    perms: { ...root.perms, team: true, allLeads: true }
  };
  const selected = {
    ...root, id: 'u3', name: 'Selected Admin', role: 'Admin',
    perms: { ...root.perms, team: true, allLeads: true }
  };
  const channel = {
    id: 'u4', name: 'Orizon', role: 'Channel', active: true, rate: 10, phone: '',
    perms: { addLeads: true }
  };
  const state = stateWith({ users: [root, manager, selected, channel] });
  const incoming = structuredClone(visibleState(state, manager));
  incoming.users.find(user => user.id === channel.id).adminVisibility = {
    mode: 'selected', adminIds: [selected.id]
  };

  assert.match(mergeUserState(state, incoming, manager).error, /Only the Super Admin/);
  assert.equal(validAdminVisibility({ mode: 'selected', adminIds: [selected.id] }, state.users), true);
  assert.equal(validAdminVisibility({ mode: 'selected', adminIds: ['u99'] }, state.users), false);
});

test('requires an accepted quotation before moving a lead to Won', () => {
  const state = stateWith({ leads: [lead] });
  const rejected = submit(state, incoming => { incoming.leads[0].stage = 'Won'; });
  assert.match(rejected.error, /Accept a quotation/);

  const acceptedQuote = {
    id: 'q1', lead: 'l1', ver: 1, date: '2026-01-01',
    rows: [{ p: 'p1', grade: '8', n: 10 }], svc: [], special: '', status: 'Draft'
  };
  const withAcceptedQuote = stateWith({ leads: [lead], quotes: [acceptedQuote] });
  const allowedIncoming = structuredClone(withAcceptedQuote);
  allowedIncoming.leads[0].stage = 'Won';
  allowedIncoming.quotes[0].status = 'Accepted';
  const quoteRoot = { ...root, perms: { ...root.perms, quotes: true } };
  const allowed = mergeUserState(withAcceptedQuote, allowedIncoming, quoteRoot);
  assert.equal(allowed.value.leads[0].stage, 'Won');
  assert.equal(allowed.value.quotes[0].status, 'Accepted');
});

test('allows deleting unused catalog items and blocks items referenced by quotations', () => {
  const unused = stateWith({});
  const deleted = submit(unused, incoming => {
    incoming.products = [];
    incoming.services = [];
  });
  assert.equal(deleted.error, undefined);
  assert.equal(deleted.value.products.length, 0);
  assert.equal(deleted.value.services.length, 0);

  const quoted = stateWith({
    quotes: [{ id: 'q1', lead: 'l1', rows: [{ p: 'p1' }], svc: ['s1'] }]
  });
  assert.equal(submit(quoted, incoming => { incoming.products = []; }).status, 403);
  assert.equal(submit(quoted, incoming => { incoming.services = []; }).status, 403);
});

test('allows deleting an unlinked non-admin user but preserves users with audit history', () => {
  const unused = stateWith({});
  const deleted = submit(unused, incoming => { incoming.users = [root]; });
  assert.equal(deleted.error, undefined);
  assert.deepEqual(deleted.value.users.map(user => user.id), ['u1']);

  const logged = stateWith({ log: [{ ts: '2026-01-01', u: 'u2', a: 'Updated a record' }] });
  assert.equal(submit(logged, incoming => { incoming.users = [root]; }).status, 403);
});

test('accepts edits to valid catalog details', () => {
  const state = stateWith({});
  const result = submit(state, incoming => {
    incoming.products[0].name = 'Updated programme';
    incoming.services[0].on = false;
  });
  assert.equal(result.value.products[0].name, 'Updated programme');
  assert.equal(result.value.services[0].on, false);
});

test('restricts subject groups and per-subject pricing to the Super Admin', () => {
  const state = stateWith({
    subjects: ['Physics', 'Chemistry'],
    subjectGroups: [{ id: 'PC', name: 'PC', subjects: ['Physics', 'Chemistry'] }],
    products: [{
      id: 'p1', name: 'Programme', grades: '6-10', price: 100, active: true,
      subjectPrices: { Physics: 40, Chemistry: 60 }
    }]
  });
  const catalogManager = { ...staff, perms: { ...staff.perms, catalog: true } };

  const changedGroups = visibleState(state, catalogManager);
  changedGroups.subjectGroups[0].subjects = ['Physics'];
  assert.equal(mergeUserState(state, changedGroups, catalogManager).status, 403);

  const changedPrice = visibleState(state, catalogManager);
  changedPrice.products[0].subjectPrices.Physics = 50;
  assert.equal(mergeUserState(state, changedPrice, catalogManager).status, 403);

  const rootUpdate = structuredClone(state);
  rootUpdate.products[0].subjectPrices.Physics = 50;
  assert.equal(mergeUserState(state, rootUpdate, root).error, undefined);
});

test('persists Super Admin subject and bundle settings in the merged server state', () => {
  const state = stateWith({});
  const incoming = structuredClone(state);
  incoming.subjects = ['Physics', 'Chemistry'];
  incoming.subjectGroups = [{ id: 'PC', name: 'PC', subjects: ['Physics', 'Chemistry'] }];

  const result = mergeUserState(state, incoming, root);
  assert.equal(result.error, undefined);
  assert.deepEqual(result.value.subjects, incoming.subjects);
  assert.deepEqual(result.value.subjectGroups, incoming.subjectGroups);
});

test('rejects discount rules that could create a negative quotation total', () => {
  const state = stateWith({ tiers: [{ min: 0, pct: 0 }], specials: [] });
  const invalid = structuredClone(state);
  invalid.tiers[0].pct = 101;
  assert.equal(submit(state, incoming => { incoming.tiers = invalid.tiers; }).status, 403);
});

test('accepts new bundle quotations only when all price and discount snapshots match the catalog', () => {
  const state = stateWith({
    subjects: ['Physics', 'Chemistry'],
    subjectGroups: [{ id: 'PC', name: 'PC', subjects: ['Physics', 'Chemistry'] }],
    products: [{
      id: 'p1', name: 'Programme', grades: '6-10', price: 100, active: true,
      subjectPrices: { Physics: 40, Chemistry: 60 }
    }],
    leads: [lead],
    tiers: [{ min: 0, pct: 0 }, { min: 10, pct: 5 }],
    specials: [{ id: 'd1', name: 'Offer', pct: 10, approval: false }]
  });
  const quote = {
    id: 'q1', lead: 'l1', ver: 1, date: '2026-01-01',
    ...snapshotBundleQuote({
      rows: [{ p: 'p1', group: 'PC', grade: '8', n: 10 }],
      svc: [{ id: 's1', visits: 2 }],
      special: 'd1'
    }, state),
    status: 'Draft'
  };
  const quoteActor = { ...staff, perms: { ...staff.perms, quotes: true } };
  const incoming = visibleState(state, quoteActor);
  incoming.quotes.push(quote);
  assert.equal(mergeUserState(state, incoming, quoteActor).error, undefined);

  incoming.quotes[0].rows[0].unitPrice += 1;
  assert.equal(mergeUserState(state, incoming, quoteActor).status, 403);
});

test('quotations can be edited or deleted only until they are approved or accepted', () => {
  const state = stateWith({
    subjects: ['Physics'], subjectGroups: [{ id: 'P', name: 'P', subjects: ['Physics'] }],
    products: [{ id: 'p1', name: 'Programme', grades: '6-10', price: 100, active: true, subjectPrices: { Physics: 40 } }],
    leads: [lead], tiers: [{ min: 0, pct: 0 }],
    specials: [{ id: 'd1', name: 'Offer', pct: 10, approval: true }]
  });
  const make = (n, special, status) => ({ id: 'q1', lead: 'l1', ver: 1, date: '2026-01-01',
    ...snapshotBundleQuote({ rows: [{ p: 'p1', group: 'P', grade: '8', n }], svc: [], special }, state), status });
  const actor = { ...staff, perms: { ...staff.perms, quotes: true } };
  const change = (status, edit, who = actor) => {
    const saved = { ...state, quotes: [make(10, status === 'Draft' ? '' : 'd1', status)] };
    const incoming = structuredClone(visibleState(saved, who));
    edit(incoming);
    return mergeUserState(saved, incoming, who);
  };
  const remove = incoming => { incoming.quotes = []; };
  for (const status of ['Draft', 'Pending approval']) {
    assert.deepEqual(change(status, remove).value.quotes, []);
    assert.equal(change(status, s => { s.quotes = [make(25, '', 'Draft')]; }).value.quotes[0].rows[0].n, 25);
    assert.equal(change(status, s => { s.quotes = [make(25, 'd1', 'Pending approval')]; }).value.quotes[0].status, 'Pending approval');
    /* An edit cannot approve itself, skip approval, use its own price or change the version. */
    assert.equal(change(status, s => { s.quotes = [make(25, 'd1', 'Approved')]; }).status, 403);
    assert.equal(change(status, s => { s.quotes = [make(25, 'd1', 'Draft')]; }).status, 403);
    assert.equal(change(status, s => { s.quotes = [make(25, '', 'Draft')]; s.quotes[0].rows[0].unitPrice = 1; }).status, 403);
    assert.equal(change(status, s => { s.quotes = [{ ...make(25, '', 'Draft'), ver: 9 }]; }).status, 403);
  }
  for (const status of ['Approved', 'Accepted', 'Superseded']) {
    assert.equal(change(status, remove).status, 403);
    assert.equal(change(status, s => { s.quotes = [make(25, '', 'Draft')]; }).status, 403);
    assert.equal(change(status, s => { s.quotes[0].status = 'Draft'; }).status, 403);
  }
  /* Approving needs the approval permission, not just quotation rights. */
  const approve = s => { s.quotes[0].status = 'Approved'; };
  assert.equal(change('Pending approval', approve).status, 403);
  const approver = { ...staff, perms: { ...staff.perms, quotes: true, approve: true } };
  assert.equal(change('Pending approval', approve, approver).value.quotes[0].status, 'Approved');
  const noQuotes = { ...staff, perms: { ...staff.perms, quotes: false } };
  /* Without quotation rights the list is not even visible, so nothing is lost. */
  assert.equal(change('Draft', remove, noQuotes).value.quotes.length, 1);
});
