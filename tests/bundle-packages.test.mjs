import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateQuote, snapshotBundleQuote } from '../src/quotation-pricing.mjs';
import { mergeUserState } from '../functions/_state_access.js';

const products = [
  { id: 'spark', name: 'SPARK', active: true, grades: '', price: 0, subjectPrices: { Physics: 100, Chemistry: 100 } }
];
const video = { id: 'video', name: 'Video Lectures', basis: 'programStudent', cost: 0, on: true, programRates: { spark: 50 } };
const audit = { id: 'audit', name: 'Academic audit', basis: 'visit', cost: 5000, on: true };
const starter = { id: 'kstarter', name: 'Starter Pack', description: 'Everything for a first year', p: 'spark', group: 'PC',
  services: [{ id: 'video' }, { id: 'audit', visits: 2 }], price: 450, on: true };
const catalog = () => ({
  products: structuredClone(products), services: [structuredClone(video), structuredClone(audit)],
  subjectGroups: [{ id: 'PC', name: 'PC', subjects: ['Physics', 'Chemistry'] }],
  packages: [structuredClone(starter)],
  tiers: [{ min: 0, pct: 0 }, { min: 100, pct: 10 }], specials: []
});
const draft = (svc = []) => ({
  pricingVersion: 2,
  rows: [
    { pkg: 'kstarter', p: '', group: '', grade: '9', n: 60 },
    { p: 'spark', group: 'PC', grade: '10', n: 40 }
  ],
  svc, special: ''
});

test('a bundle package row is charged its one all-inclusive price per student', () => {
  const data = catalog();
  const quote = snapshotBundleQuote(draft(), data);
  const result = calculateQuote(quote, data);
  assert.equal(result.packageBase, 60 * 450);
  assert.equal(result.programBase, 60 * 450 + 40 * 200);
  assert.equal(result.n, 100);
  // strength discount applies to the whole quotation, packages included
  assert.equal(result.total, (60 * 450 + 40 * 200) * 0.9);
  assert.match(result.lines[0][0], /Starter Pack package — SPARK · PC \(Physics, Chemistry\) · incl\. Video Lectures, Academic audit \(2 visits\) · Grade 9/);
});

test('draft quotations price package rows from the catalogue before saving', () => {
  assert.equal(calculateQuote(draft(), catalog()).packageBase, 60 * 450);
});

test('saved quotations keep the package as it was quoted', () => {
  const data = catalog();
  const quote = snapshotBundleQuote(draft(), data);
  data.packages[0].price = 999;
  data.packages[0].name = 'Renamed';
  const result = calculateQuote(quote, data);
  assert.equal(result.packageBase, 60 * 450);
  assert.match(result.lines[0][0], /^Starter Pack package/);
});

test('programme-priced services are not charged again on package rows', () => {
  const data = catalog();
  const quote = snapshotBundleQuote(draft([{ id: 'video' }]), data);
  assert.equal(calculateQuote(quote, data).serviceBase, 40 * 50);
});

test('inactive packages cannot be quoted', () => {
  const data = catalog();
  data.packages[0].on = false;
  assert.throws(() => snapshotBundleQuote(draft(), data), /active bundle package/);
});

const root = { id: 'u1', name: 'Super Admin', role: 'Admin', active: true, rate: 0, phone: '',
  perms: { team: true, catalog: true, allLeads: true, addLeads: true, quotes: true } };
const catalogAdmin = { ...root, id: 'u2', name: 'Catalog Admin' };
const lead = { id: 'l1', school: 'School', stage: 'New', type: 'New', to: 'u1', by: 'u1', created: '2026-01-01', strength: 0 };
const state = () => ({
  v: 3, users: [root, catalogAdmin], leads: [lead], fu: [], quotes: [], inv: [], pays: [], log: [],
  ...catalog(), sched: [], rel: [], releaseDay: 10, released: {}, subjects: ['Physics', 'Chemistry']
});
const save = (actor, change, current = state()) => {
  const incoming = structuredClone(current);
  change(incoming);
  return mergeUserState(current, incoming, actor);
};
const quoteFor = s => ({ id: 'q1', lead: 'l1', ver: 1, date: '2026-02-01', status: 'Draft',
  ...snapshotBundleQuote(draft(), s) });

test('only the Super Admin can add or change bundle packages', () => {
  const pkg = { ...structuredClone(starter), id: 'knew', name: 'Plus Pack' };
  assert.equal(save(root, s => { s.packages.push(pkg); }).error, undefined);
  assert.equal(save(catalogAdmin, s => { s.packages.push(pkg); }).status, 403);
  assert.equal(save(root, s => { s.packages[0].price = 500; }).error, undefined);
  assert.equal(save(catalogAdmin, s => { s.packages[0].price = 500; }).status, 403);
});

test('the server rejects packages that point at unknown items or have bad prices', () => {
  assert.equal(save(root, s => { s.packages[0].p = 'missing'; }).status, 403);
  assert.equal(save(root, s => { s.packages[0].services.push({ id: 'missing' }); }).status, 403);
  assert.equal(save(root, s => { s.packages[0].price = -1; }).status, 403);
  assert.equal(save(root, s => { s.packages[0].services[1].visits = 0; }).status, 403);
  assert.equal(save(root, s => { s.subjectGroups = [{ id: 'P', name: 'P', subjects: ['Physics'] }]; }).status, 403);
});

test('programmes, services and packages used by a package or quotation cannot be deleted', () => {
  assert.equal(save(root, s => { s.services = s.services.filter(item => item.id !== 'audit'); }).status, 403);
  assert.equal(save(root, s => { s.products = []; }).status, 403);
  assert.equal(save(root, s => { s.packages = []; }).error, undefined);
  const withQuote = state();
  withQuote.quotes.push(quoteFor(withQuote));
  assert.equal(save(root, s => { s.packages = []; }, withQuote).status, 403);
});

test('the server accepts a correct package quotation and rejects an altered price', () => {
  assert.equal(save(root, s => { s.quotes.push(quoteFor(s)); }).error, undefined);
  assert.equal(save(root, s => {
    const quote = quoteFor(s);
    quote.rows[0].unitPrice = 1;
    s.quotes.push(quote);
  }).status, 403);
  assert.equal(save(root, s => {
    const quote = quoteFor(s);
    quote.rows[0].services = [];
    s.quotes.push(quote);
  }).status, 403);
});
