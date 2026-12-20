import assert from 'node:assert/strict';
import test from 'node:test';
import {
  currentQuote, datePresetRange, describeFilters, emptyFilters, filterLeads, filterOptions, groupLeads,
  leadGrades, leadPrograms, pivotLeads, quotedStudents, summarize
} from '../src/lead-report.mjs';

const STAGES = ['New', 'Contacted', 'Meeting', 'Demo', 'Proposal', 'Negotiation', 'Won', 'Lost'];
const users = [{ id: 'u1', name: 'Admin', role: 'Admin' }, { id: 'u2', name: 'Ravi', role: 'Sales' }];
const products = [{ id: 'p1', name: 'CATALYST' }, { id: 'p3', name: 'APEX' }];
const leads = [
  { id: 'l1', school: 'Sri Vidya', state: 'Telangana', district: 'Hyderabad', stage: 'Won', to: 'u2', by: 'u1', created: '2026-11-01', strength: 800, source: 'Referral' },
  { id: 'l2', school: 'Greenfield', state: 'telangana ', district: 'Warangal', stage: 'Demo', to: 'u2', by: 'u2', created: '2026-12-10', strength: 600, programs: ['p3'], grades: ['9', '10'] },
  { id: 'l3', school: 'Little Scholars', state: 'Andhra Pradesh', district: 'Guntur', stage: 'Lost', to: 'u1', by: 'u1', created: '2026-12-15', strength: 400, active: false },
  { id: 'l4', school: 'Oakridge', state: '', stage: 'New', to: 'u1', by: 'u2', created: '2026-12-20', strength: 300, type: 'Existing' }
];
const quotes = [
  { id: 'q0', lead: 'l1', status: 'Superseded', rows: [{ p: 'p3', grade: '11', n: 50 }] },
  { id: 'q1', lead: 'l1', status: 'Accepted', rows: [{ p: 'p1', grade: '6', n: 100 }, { p: 'p1', grade: '7', n: 120 }, { p: 'p3', grade: '9', n: 80 }] },
  { id: 'q2', lead: 'l1', status: 'Pending approval', rows: [{ p: 'p1', grade: '8', n: 10 }] }
];
const ctx = {
  stages: STAGES, users, products, quotes, roleLabel: role => role,
  quotedValue: lead => ({ l1: 100000, l2: 50000 }[lead.id] || 0),
  wonValue: lead => lead.stage === 'Won' ? 100000 : 0,
  collected: lead => lead.id === 'l1' ? 40000 : 0
};

test('the accepted quotation describes a lead, else the latest one still in play', () => {
  assert.equal(currentQuote('l1', quotes).id, 'q1');
  assert.equal(currentQuote('l1', quotes.filter(q => q.id !== 'q1')).id, 'q2');
  assert.equal(currentQuote('l2', quotes), null);
});

test('programmes and grades come from the quotation, else from the interest fields', () => {
  assert.deepEqual(leadPrograms(leads[0], quotes), ['p1', 'p3']);
  assert.deepEqual(leadGrades(leads[0], quotes), ['6', '7', '9']);
  assert.deepEqual(leadPrograms(leads[1], quotes), ['p3']);
  assert.deepEqual(leadGrades(leads[1], quotes), ['9', '10']);
  assert.deepEqual(leadPrograms(leads[3], quotes), []);
  assert.deepEqual(quotedStudents(leads[0], quotes), { byProgram: { p1: 220, p3: 80 }, byGrade: { 6: 100, 7: 120, 9: 80 } });
});

test('grouping by stage keeps pipeline order and can include empty stages', () => {
  const groups = groupLeads(leads, 'stage', ctx, { ensure: STAGES });
  assert.deepEqual(groups.map(g => g.key), STAGES);
  assert.deepEqual(groups.find(g => g.key === 'Demo').leads.map(l => l.id), ['l2']);
});

test('free-text states group regardless of case and spacing, with unset values last', () => {
  const groups = groupLeads(leads, 'state', ctx);
  assert.deepEqual(groups.map(g => g.label), ['Andhra Pradesh', 'Telangana', 'State not set']);
  assert.equal(groups[1].leads.length, 2);
});

test('a lead quoted for several programmes or grades appears under each', () => {
  const programs = groupLeads(leads, 'program', ctx);
  assert.deepEqual(programs.map(g => [g.label, g.leads.map(l => l.id)]),
    [['APEX', ['l1', 'l2']], ['CATALYST', ['l1']], ['No programme yet', ['l3', 'l4']]]);
  const grades = groupLeads(leads, 'grade', ctx);
  assert.deepEqual(grades.map(g => g.label), ['Grade 6', 'Grade 7', 'Grade 9', 'Grade 10', 'No grade yet']);
});

test('owner groups are labelled with the team member name', () => {
  assert.deepEqual(groupLeads(leads, 'owner', ctx).map(g => [g.label, g.leads.length]), [['Admin', 2], ['Ravi', 2]]);
  assert.deepEqual(filterOptions(leads, 'owner', ctx).map(o => o.count), [2, 2]);
});

test('filters combine: status, dates, search and several dimensions at once', () => {
  const all = { ...emptyFilters(), status: 'all' };
  assert.equal(filterLeads(leads, all, ctx).length, 4);
  assert.deepEqual(filterLeads(leads, emptyFilters(), ctx).map(l => l.id), ['l1', 'l2', 'l4']);
  assert.deepEqual(filterLeads(leads, { ...all, state: ['telangana'], owner: ['u2'] }, ctx).map(l => l.id), ['l1', 'l2']);
  assert.deepEqual(filterLeads(leads, { ...all, program: ['p3'], grade: ['10'] }, ctx).map(l => l.id), ['l2']);
  assert.deepEqual(filterLeads(leads, { ...all, from: '2026-12-01', to: '2026-12-16' }, ctx).map(l => l.id), ['l2', 'l3']);
  assert.equal(filterLeads(leads, { ...all, from: '2026-12-01', to: '2026-12-16' }, ctx, { skipDates: true }).length, 4);
  assert.deepEqual(filterLeads(leads, { ...all, q: 'GUNTUR' }, ctx).map(l => l.id), ['l3']);
  assert.deepEqual(filterLeads(leads, { ...all, type: ['Existing'] }, ctx).map(l => l.id), ['l4']);
});

test('summary counts each lead once and separates win rate from conversion', () => {
  const s = summarize([...leads, leads[0]], ctx);
  assert.equal(s.count, 4);
  assert.equal(s.won, 1);
  assert.equal(s.lost, 1);
  assert.equal(s.open, 2);
  assert.equal(s.students, 2100);
  assert.equal(s.pipeline, 50000);
  assert.equal(s.wonValue, 100000);
  assert.equal(s.collected, 40000);
  assert.equal(s.winRate, 0.5);
  assert.equal(s.conversion, 0.25);
});

test('pivot totals do not double count leads spread over several columns', () => {
  const p = pivotLeads(leads, 'owner', 'program', 'count', ctx);
  assert.deepEqual(p.columns.map(c => c.label), ['APEX', 'CATALYST', 'No programme yet']);
  const ravi = p.rows.find(r => r.label === 'Ravi');
  assert.deepEqual(ravi.cells, [2, 1, 0]);
  assert.equal(ravi.total, 2);
  assert.equal(p.total, 4);
  assert.deepEqual(p.columns.map(c => c.total), [2, 1, 2]);
});

test('date presets include Indian financial years', () => {
  assert.deepEqual(datePresetRange('thisFy', '2026-12-21'), { from: '2026-04-01', to: '2026-12-21' });
  assert.deepEqual(datePresetRange('lastFy', '2026-02-10'), { from: '2024-04-01', to: '2025-03-31' });
  assert.deepEqual(datePresetRange('lastMonth', '2026-03-31'), { from: '2026-02-01', to: '2026-02-28' });
  assert.deepEqual(datePresetRange('30d', '2026-12-21'), { from: '2026-11-22', to: '2026-12-21' });
  assert.deepEqual(datePresetRange('all', '2026-12-21'), { from: '', to: '' });
});

test('active filters are described in words for exports', () => {
  const parts = describeFilters({ ...emptyFilters(), owner: ['u2'], state: ['telangana'], from: '2026-12-01' }, ctx, leads);
  assert.deepEqual(parts, [['Created', '2026-12-01 to today'], ['Lead status', 'Active only'],
    ['Sales staff & admin', 'Ravi'], ['State', 'Telangana']]);
});
