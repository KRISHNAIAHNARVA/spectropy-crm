import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateQuote, snapshotBundleQuote } from '../src/quotation-pricing.mjs';

const catalog = () => ({
  products: [{
    id: 'p1', name: 'SPARK', active: true,
    subjectPrices: { Physics: 60, Chemistry: 40, Mathematics: 100, Biology: 80 }
  }],
  subjectGroups: [{ id: 'PCM', name: 'PCM', subjects: ['Physics', 'Chemistry', 'Mathematics'] }],
  services: [{ id: 's1', name: 'School visit', cost: 500, on: true }],
  tiers: [{ min: 0, pct: 0 }, { min: 50, pct: 5 }],
  specials: [{ id: 'd1', name: 'Special offer', pct: 10, approval: false }]
});

test('calculates subject-group bundles, visit charges, and discounts from grade strength', () => {
  const data = catalog();
  const quote = snapshotBundleQuote({
    pricingVersion: 2,
    rows: [{ p: 'p1', group: 'PCM', grade: '11', n: 50 }],
    svc: [{ id: 's1', visits: 2 }],
    special: 'd1'
  }, data);
  const result = calculateQuote(quote, data);

  assert.equal(result.n, 50);
  assert.equal(result.programBase, 10000);
  assert.equal(result.serviceBase, 1000);
  assert.equal(result.d1, 550);
  assert.equal(result.d2, 1045);
  assert.equal(result.total, 9405);
  assert.equal(result.per, 188.1);
});

test('snapshots rates and discount rules so later catalog changes do not rewrite old quotes', () => {
  const data = catalog();
  const quote = snapshotBundleQuote({
    pricingVersion: 2,
    rows: [{ p: 'p1', group: 'PCM', grade: '11', n: 10 }],
    svc: [{ id: 's1', visits: 1 }],
    special: ''
  }, data);
  data.products[0].subjectPrices.Physics = 1000;
  data.services[0].cost = 3000;
  data.tiers[0].pct = 99;

  const result = calculateQuote(quote, data);
  assert.equal(result.programBase, 2000);
  assert.equal(result.serviceBase, 500);
  assert.equal(result.total, 2500);
});

test('keeps pricing of existing legacy quotations compatible', () => {
  const result = calculateQuote({
    rows: [{ p: 'old', grade: '8', n: 10 }],
    svc: ['books'],
    special: ''
  }, {
    products: [{ id: 'old', name: 'Old programme', price: 100 }],
    services: [{ id: 'books', name: 'Books', basis: 'student', cost: 20 }],
    tiers: [],
    specials: []
  });

  assert.equal(result.n, 10);
  assert.equal(result.total, 1200);
});
