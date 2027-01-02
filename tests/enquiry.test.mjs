import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { onRequest } from '../functions/_middleware.js';
import { onRequestGet as list, onRequestPost as send, onRequestPut as change } from '../functions/api/enquiry.js';
import { checkEnquiry, ENQUIRY_FORMS, enquiryRows } from '../src/enquiry-forms.mjs';

function makeEnv() {
  const db = new DatabaseSync(':memory:');
  for (const file of fs.readdirSync('migrations').sort()) db.exec(fs.readFileSync(`migrations/${file}`, 'utf8'));
  const user = (id, role, active = true) => ({ id, name: id, role, active, perms: {} });
  db.prepare("INSERT INTO crm_state VALUES (1, 1, ?, 'x', 'x')").run(JSON.stringify({ users: [user('a1', 'Admin'), user('s1', 'Sales'), user('t1', 'Telecaller'), user('off', 'Sales', false), user('sch', 'School')],
    leads: [], fu: [], quotes: [], inv: [], pays: [], released: {}, log: [] }));
  const prepare = (sql, args = []) => ({
    bind: (...values) => prepare(sql, values),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } })
  });
  return { SESSION_SECRET: 's', DB: { prepare } };
}
const contact = { person: 'Mrs. Lakshmi', role: 'Principal', phone: '98480 11223', school: 'Sri Vidya School', area: 'Kukatpally', city: 'Hyderabad', state: 'Telangana' };
const details = {
  sales: { ...contact, programs: ['CATALYST'], strength: '450' },
  academic: { ...contact, topic: 'Teacher training', message: 'Do you train physics teachers?' },
  samples: { ...contact, subjects: ['Physics'], grades: ['8', '9'], sets: '2', address: '12 Main Road', pincode: '500001' }
};
const admin = { id: 'a1', role: 'Admin', name: 'Asha' };
const request = (body, ip = '1.1.1.1', method = 'POST') => new Request('https://crm.test/api/enquiry', { method, headers: { 'CF-Connecting-IP': ip }, body: JSON.stringify(body) });
const enquiry = (type, extra) => ({ type, submissionId: crypto.randomUUID(), details: details[type], ...extra });
const all = async (env, actor = admin) => (await list({ env, data: { actor } })).json();

test('each form reaches every Admin with all its details', async () => {
  const env = makeEnv();
  for (const type of Object.keys(ENQUIRY_FORMS)) assert.equal((await send({ request: request(enquiry(type)), env })).status, 200);
  for (const actor of [admin, { id: 'a2', role: 'Admin', perms: {} }, { id: 'u1', role: 'Admin' }]) {
    const body = await all(env, actor);
    assert.equal(body.newCount, 3);
    for (const item of body.enquiries) assert.deepEqual(item.details, details[item.type]);
  }
});

test('only sending is public; reading and changing need a staff login', async () => {
  const env = makeEnv(), next = async () => new Response('reached');
  assert.equal(await (await onRequest({ request: request({}), env, next })).text(), 'reached');
  assert.equal((await onRequest({ request: new Request('https://crm.test/api/enquiry'), env, next })).status, 401);
  assert.equal((await onRequest({ request: request({}, '1', 'PUT'), env, next })).status, 401);
  const data = { actor: { id: 'sch', role: 'School' } };
  assert.equal((await list({ env, data })).status, 403);
  assert.equal((await change({ env, data, request: request({ id: 'x', status: 'Closed' }, '1', 'PUT') })).status, 403);
});

test('an assigned enquiry is seen and updated only by that person and the Admins', async () => {
  const env = makeEnv(), { reference: id } = await (await send({ request: request(enquiry('sales')), env })).json();
  const sales = { id: 's1', role: 'Sales', name: 'Ravi', perms: { team: true, allLeads: true } }, caller = { id: 't1', role: 'Telecaller', name: 'Priya' };
  const put = async (actor, body) => (await change({ env, data: { actor }, request: request({ id, ...body }, '1', 'PUT') })).status;
  assert.equal((await all(env, sales)).total, 0);
  assert.equal(await put(sales, { status: 'Closed' }), 404);
  assert.equal(await put(sales, { assignedTo: 's1' }), 403);
  for (const assignedTo of ['off', 'sch', 'nobody', 5, null]) assert.equal(await put(admin, { assignedTo }), 400);
  assert.equal(await put(admin, { assignedTo: 's1' }), 200);
  const seen = await all(env, sales);
  assert.deepEqual([seen.newCount, seen.enquiries[0].details], [1, details.sales]);
  assert.equal((await all(env, caller)).total, 0);
  assert.equal(await put(sales, { status: 'In progress' }), 200);
  const row = (await all(env)).enquiries[0];
  assert.deepEqual([row.assignedTo, row.status, row.updatedBy], ['s1', 'In progress', 'Ravi']);
  assert.equal(await put(admin, { assignedTo: '' }), 200);
  assert.equal((await all(env, sales)).total, 0);
});

test('name, contact number, school and area are required on every form', () => {
  for (const type of Object.keys(ENQUIRY_FORMS)) for (const name of ['person', 'phone', 'school', 'area'])
    assert.deepEqual(Object.keys(checkEnquiry(type, { ...details[type], [name]: ' ' }).errors), [name], `${type}: ${name}`);
});

test('a repeated send gives the same reference and no duplicate', async () => {
  const env = makeEnv(), body = enquiry('sales');
  const first = await (await send({ request: request(body), env })).json(), again = await (await send({ request: request(body), env })).json();
  assert.match(first.reference, /^SE-[2-9A-Z]{6}$/);
  assert.equal(again.reference, first.reference);
  assert.equal((await all(env)).total, 1);
});

test('an Admin changes the status and the count of new enquiries follows', async () => {
  const env = makeEnv(), { reference } = await (await send({ request: request(enquiry('samples')), env })).json();
  const put = body => change({ env, data: { actor: admin }, request: request(body, '1', 'PUT') });
  assert.equal((await put({ id: reference, status: 'Lost' })).status, 400);
  assert.equal((await put({ id: 'SB-NONE', status: 'Closed' })).status, 404);
  assert.equal((await put({ id: reference, status: 'In progress' })).status, 200);
  const body = await all(env);
  assert.deepEqual([body.newCount, body.enquiries[0].status, body.enquiries[0].updatedBy], [0, 'In progress', 'Asha']);
});

test('wrong answers, automatic senders and floods are refused', async () => {
  const env = makeEnv(), status = async (body, ip) => (await send({ request: request(body, ip), env })).status;
  const bad = await send({ request: request(enquiry('samples', { details: { ...details.samples, phone: '123', pincode: '12' } })), env });
  assert.equal(bad.status, 400);
  assert.deepEqual(Object.keys((await bad.json()).errors).sort(), ['phone', 'pincode']);
  assert.equal(await status(enquiry('sales', { type: 'constructor' })), 400);
  assert.equal(await status(null), 400);
  assert.equal(await status(enquiry('sales', { website: 'x' })), 400);
  assert.equal(await status(enquiry('sales', { details: { ...details.sales, message: 'x'.repeat(30000) } })), 413);
  for (let i = 0; i < 10; i++) assert.equal(await status(enquiry('sales')), 200);
  assert.equal(await status(enquiry('sales')), 429);
  assert.equal(await status(enquiry('sales'), '2.2.2.2'), 200);
});

test('answers outside the form are dropped and dates must exist', () => {
  const { values, errors } = checkEnquiry('samples', { ...details.samples, needBy: '2027-02-30', status: 'Closed', grades: ['9', '99', '8'] });
  assert.equal(values.status, undefined);
  assert.deepEqual(values.grades, ['8', '9']);
  assert.deepEqual(Object.keys(errors), ['needBy']);
  assert.deepEqual(enquiryRows('samples', values)[1], ['Grades', '8, 9']);
});
