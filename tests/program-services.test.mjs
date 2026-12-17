import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateQuote, snapshotBundleQuote } from '../src/quotation-pricing.mjs';
import { mergeUserState } from '../functions/_state_access.js';

const products = [
  { id: 'spark', name: 'SPARK', active: true, grades: '', price: 0, subjectPrices: { Physics: 100, Chemistry: 100 } },
  { id: 'catalyst', name: 'CATALYST', active: true, grades: '', price: 0, subjectPrices: { Physics: 200, Chemistry: 200 } },
  { id: 'maestro', name: 'MAESTRO', active: true, grades: '', price: 0, subjectPrices: { Physics: 300, Chemistry: 300 } }
];
const video = { id: 'video', name: 'Video Lectures', basis: 'programStudent', cost: 0, on: true,
  programRates: { spark: 50, catalyst: 80, maestro: null } };
const digital = { id: 'digital', name: 'Digital Teaching Content', basis: 'programGrade', cost: 0, on: true,
  programRates: { spark: 10000, catalyst: 15000, maestro: null } };
const catalog = () => ({
  products: structuredClone(products), services: [structuredClone(video), structuredClone(digital)],
  subjectGroups: [{ id: 'PC', name: 'PC', subjects: ['Physics', 'Chemistry'] }],
  tiers: [{ min: 0, pct: 0 }], specials: []
});
const draft = svc => ({
  pricingVersion: 2,
  rows: [
    { p: 'spark', group: 'PC', grade: '8', n: 40 },
    { p: 'spark', group: 'PC', grade: '9', n: 60 },
    { p: 'catalyst', group: 'PC', grade: '9', n: 30 },
    { p: 'maestro', group: 'PC', grade: '10', n: 20 }
  ],
  svc, special: ''
});

test('Video Lectures charge each programme price per student of that programme', () => {
  const data = catalog();
  const quote = snapshotBundleQuote(draft([{ id: 'video' }]), data);
  // SPARK 100 × 50 + CATALYST 30 × 80; MAESTRO is not offered
  assert.equal(calculateQuote(quote, data).serviceBase, 5000 + 2400);
});

test('Digital Teaching Content charges each programme price once per grade', () => {
  const data = catalog();
  const quote = snapshotBundleQuote(draft([{ id: 'digital' }]), data);
  // SPARK grades 8 and 9 + CATALYST grade 9
  assert.equal(calculateQuote(quote, data).serviceBase, 2 * 10000 + 15000);
  assert.equal(quote.svc[0].charges.length, 3);
});

test('saved quotes keep their service prices after the catalog changes', () => {
  const data = catalog();
  const quote = snapshotBundleQuote(draft([{ id: 'video' }, { id: 'digital' }]), data);
  data.services[0].programRates.spark = 999;
  data.services[1].programRates.spark = 999;
  assert.equal(calculateQuote(quote, data).serviceBase, 7400 + 35000);
});

test('a programme service with no price for the quoted programmes cannot be quoted', () => {
  const data = catalog();
  const only = { ...draft([{ id: 'video' }]), rows: [{ p: 'maestro', group: 'PC', grade: '10', n: 20 }] };
  assert.throws(() => snapshotBundleQuote(only, data), /no price for the programmes/);
});

const root = { id: 'u1', name: 'Super Admin', role: 'Admin', active: true, rate: 0, phone: '',
  perms: { team: true, catalog: true, allLeads: true, addLeads: true, quotes: true } };
const catalogAdmin = { ...root, id: 'u2', name: 'Catalog Admin' };
const lead = { id: 'l1', school: 'School', stage: 'New', type: 'New', to: 'u1', by: 'u1', created: '2026-01-01', strength: 0 };
const state = () => ({
  v: 3, users: [root, catalogAdmin], leads: [lead], fu: [], quotes: [], inv: [], pays: [], log: [],
  ...catalog(), sched: [], rel: [], releaseDay: 10, released: {}, subjects: ['Physics', 'Chemistry']
});
const save = (actor, change) => {
  const current = state(), incoming = structuredClone(current);
  change(incoming);
  return mergeUserState(current, incoming, actor);
};

test('only the Super Admin can add programme-priced services or change their prices', () => {
  const service = { id: 'new', name: 'Video Lectures 2', basis: 'programStudent', cost: 0, on: true, programRates: { spark: 40 } };
  assert.equal(save(root, s => { s.services.push(service); }).error, undefined);
  assert.equal(save(catalogAdmin, s => { s.services.push(service); }).status, 403);
  assert.equal(save(root, s => { s.services[0].programRates.spark = 60; }).error, undefined);
  assert.equal(save(catalogAdmin, s => { s.services[0].programRates.spark = 60; }).status, 403);
  assert.equal(save(catalogAdmin, s => { s.services[0].name = 'Video Lessons'; }).error, undefined);
  assert.equal(save(root, s => { s.services[0].programRates.spark = -1; }).status, 403);
});

test('the server accepts correct programme service charges and rejects altered ones', () => {
  const quoteFor = s => ({ id: 'q1', lead: 'l1', ver: 1, date: '2026-02-01', status: 'Draft',
    ...snapshotBundleQuote(draft([{ id: 'video' }, { id: 'digital' }]), s) });
  assert.equal(save(root, s => { s.quotes.push(quoteFor(s)); }).error, undefined);
  assert.equal(save(root, s => {
    const quote = quoteFor(s);
    quote.svc[0].charges[0].rate = 1;
    s.quotes.push(quote);
  }).status, 403);
});
