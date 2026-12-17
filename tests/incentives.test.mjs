import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateIncentiveTranches, normalizedReleaseShares } from '../src/incentives.mjs';

const rules = [
  { name: 'Won', cond: 'won', share: 20 },
  { name: '50% collected', cond: 'c50', share: 40 },
  { name: 'Paid in full', cond: 'c100', share: 40 },
  { name: 'Delivered', cond: 'delivered', share: 10 }
];

test('normalizes payout weights and queues eligible tranches without exceeding total incentive', () => {
  const tranches = calculateIncentiveTranches({
    contractValue: 100000,
    rate: 5,
    collected: 50000,
    delivered: false,
    userId: 'u1',
    leadId: 'l1',
    rules,
    releaseDate: '2026-12-30'
  });

  assert.equal(Number(normalizedReleaseShares(rules).reduce((sum, share) => sum + share, 0).toFixed(8)), 100);
  assert.equal(Number(tranches.reduce((sum, tranche) => sum + tranche.amt, 0).toFixed(8)), 5000);
  assert.deepEqual(tranches.map(tranche => tranche.ok), [true, true, false, false]);
  assert.deepEqual(tranches.map(tranche => tranche.scheduleDate), [
    '2026-12-30', '2026-12-30', null, null
  ]);
});

test('does not queue a payout when its tranche was already released', () => {
  const tranches = calculateIncentiveTranches({
    contractValue: 10000,
    rate: 2,
    collected: 0,
    delivered: false,
    userId: 'u1',
    leadId: 'l1',
    rules,
    released: { 'u1|l1|0': '2026-12-01' },
    releaseDate: '2026-12-30'
  });

  assert.equal(tranches[0].rel, '2026-12-01');
  assert.equal(tranches[0].scheduleDate, null);
});

test('requires a contract value and a positive incentive rate', () => {
  const input = {
    collected: 0, delivered: false, userId: 'u1', leadId: 'l1', rules,
    releaseDate: '2026-12-30'
  };
  assert.deepEqual(calculateIncentiveTranches({ ...input, contractValue: 0, rate: 5 }), []);
  assert.deepEqual(calculateIncentiveTranches({ ...input, contractValue: 10000, rate: 0 }), []);
});
