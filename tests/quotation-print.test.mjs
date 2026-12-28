import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeUserState, visibleState } from '../functions/_state_access.js';
import { calculateQuote } from '../src/quotation-pricing.mjs';
import { groupItems, quotationHtml, quotationNumber, rupeesInWords, validUntil } from '../src/quotation-print.mjs';

const catalog = { products: [], services: [{ id: 's1', name: 'Training', basis: 'visit', cost: 500, on: true }], tiers: [{ min: 0, pct: 10 }], specials: [], subjectGroups: [], packages: [] };
const row = (grade, n, unitPrice = 1000) => ({ p: 'p1', group: 'PCM', grade, n, programName: 'CATALYST', groupName: 'PCM', subjects: ['Physics'], subjectPrices: { Physics: unitPrice }, unitPrice });
const quote = { id: 'qabc123def456', lead: 'l1', ver: 2, date: '2026-12-28', pricingVersion: 2, status: 'Draft', rows: [row('7', 20), row('6', 10), row('8', 5, 1200)], svc: [{ id: 's1', name: 'Training', visits: 2, rate: 500 }] };
const calc = calculateQuote(quote, catalog);
const data = { quote, calc, lead: { school: 'A <b>School</b>', person: 'Ms. Rao' }, staff: { name: 'Ravi', phone: '98480 10001' }, logo: '/logo.png' };

test('structured items add up to the same total as the text lines', () => {
  assert.equal(calc.items.length, calc.lines.length);
  calc.items.forEach((item, i) => assert.equal(item.value, calc.lines[i][2]));
  assert.equal(calc.items.reduce((sum, item) => sum + item.value, 0), calc.base);
});

test('grades with the same programme and price share a line; other prices do not', () => {
  const groups = groupItems(calc.items);
  assert.equal(groups.length, 3);
  assert.deepEqual(groups[0].grades, [['6', 10], ['7', 20]]);
  assert.equal(groups[0].value, 30000);
});

test('amounts in words, numbers and dates', () => {
  assert.equal(rupeesInWords(2722510), 'Rupees Twenty Seven Lakh Twenty Two Thousand Five Hundred Ten Only');
  assert.equal(rupeesInWords(10000000), 'Rupees One Crore Only');
  assert.equal(rupeesInWords(0), 'Rupees Zero Only');
  assert.equal(quotationNumber(quote), 'SP-Q-DEF456-V2');
  assert.equal(validUntil('2026-12-28', 30), '27 January 2027');
  assert.equal(validUntil('2026-12-28', 0), '');
});

test('the page shows escaped customer and staff details and marks quotations that are not final', () => {
  const html = quotationHtml(data);
  assert.ok(html.includes('A &lt;b&gt;School&lt;/b&gt;') && !html.includes('A <b>School'));
  assert.ok(html.includes('Ravi') && html.includes('98480 10001'));
  assert.ok(!html.includes('class="mark"') && !html.includes('GSTIN'));
  assert.ok(quotationHtml({ ...data, quote: { ...quote, status: 'Pending approval' } }).includes('class="mark"'));
  assert.ok(!quotationHtml({ ...data, preview: true }).includes('printQuote'));
});

test('only the Super Admin can change company details, and everyone sees them', () => {
  const root = { id: 'u1', name: 'Admin', role: 'Admin', active: true, rate: 0, phone: '', perms: { team: true, catalog: true, allLeads: true } };
  const staff = { ...root, id: 'u2', name: 'Rep', role: 'Sales', perms: {} };
  const state = { v: 3, users: [root, staff], leads: [], fu: [], quotes: [], inv: [], pays: [], log: [], products: [], services: [], tiers: [], specials: [], sched: [], rel: [], releaseDay: 10, released: {} };
  const save = (actor, company) => mergeUserState(state, { ...structuredClone(visibleState(state, actor)), company }, actor);
  const saved = save(root, { address: 'Hyderabad', validDays: 30 });
  assert.equal(saved.error, undefined);
  assert.equal(saved.value.company.address, 'Hyderabad');
  assert.equal(visibleState(saved.value, staff).company.address, 'Hyderabad');
  assert.equal(save(staff, { address: 'Other' }).status, 403);
  assert.equal(save(root, { address: 'x'.repeat(300) }).status, 403);
  assert.equal(save(root, { validDays: 1.5 }).status, 403);
});
