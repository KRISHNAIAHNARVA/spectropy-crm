import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { mergeUserState, visibleState } from '../functions/_state_access.js';
import { onRequest } from '../functions/_middleware.js';
import { onRequestPost as login } from '../functions/api/login.js';
import { onRequestGet as getPhoto, onRequestPost as addPhoto } from '../functions/api/photo.js';
import { onRequestPost as signup } from '../functions/api/signup.js';

const root = { id: 'u1', name: 'Super Admin', role: 'Admin', active: true, rate: 0, phone: '', perms: { team: true, allLeads: true } };
const staff = id => ({ id, name: id, role: 'Sales', active: true, rate: 1, phone: '', perms: { addLeads: true } });
const school = { id: 'us', name: 'School', role: 'School', active: true, rate: 0, phone: '', lead: 'l1', perms: {} };
const visit = photo => ({ id: 'f1', lead: 'l1', by: 'a', type: 'Visit', due: '2026-12-28', note: 'Visit', done: false, out: '', ...(photo ? { photo } : {}) });
const baseState = () => ({ v: 3, users: [root, staff('a'), staff('b'), school],
  leads: [{ id: 'l1', school: 'S', stage: 'New', type: 'New', to: 'a', by: 'a', created: '2026-01-01', strength: 1 }],
  fu: [], log: [], products: [], services: [], tiers: [], specials: [], sched: [], rel: [], releaseDay: 10, released: {}, quotes: [], inv: [], pays: [] });

/* The real tables and SQL, behind the small part of the D1 interface that the API uses. */
function makeEnv(state = baseState()) {
  const db = new DatabaseSync(':memory:');
  for (const file of fs.readdirSync('migrations').sort()) db.exec(fs.readFileSync(`migrations/${file}`, 'utf8'));
  db.prepare("INSERT INTO crm_state VALUES (1, 1, ?, 'x', 'x')").run(JSON.stringify(state));
  const prepare = (sql, args = []) => ({
    bind: (...values) => prepare(sql, values),
    first: async () => db.prepare(sql).get(...args) ?? null,
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } })
  });
  return { SESSION_SECRET: 's', SUPERADMIN_EMAIL: 'root@example.com', db,
    DB: { prepare, batch: async list => { const out = []; for (const item of list) out.push(await item.run()); return out; } } };
}
const readState = env => { const row = env.db.prepare('SELECT rev, data FROM crm_state').get(); return { rev: row.rev, ...JSON.parse(row.data) }; };
const post = body => new Request('https://crm.test/api/x', { method: 'POST', body: JSON.stringify(body) });
const person = { name: 'New Person', email: 'new@example.com', password: 'a-long-password' };
const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';

test('the sign-in page can reach sign-up without a session', async () => {
  const response = await onRequest({ request: new Request('https://crm.test/api/signup', { method: 'POST' }), env: {}, next: async () => new Response('reached') });
  assert.equal(await response.text(), 'reached');
});

test('a new account cannot sign in until an administrator approves it', async () => {
  const env = makeEnv(), response = await signup({ request: post(person), env });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Set-Cookie'), null);
  const state = readState(env), user = state.users.at(-1);
  assert.equal(state.rev, 2);
  assert.deepEqual([user.role, user.active, user.pending, user.rate, user.perms.allLeads], ['Sales', false, true, 0, false]);

  const refused = await login({ request: post(person), env });
  assert.equal(refused.status, 403);
  assert.match((await refused.json()).error, /waiting for approval/);

  const { rev, ...stored } = state, incoming = visibleState(stored, root);
  const approved = incoming.users.find(item => item.id === user.id);
  approved.active = true; delete approved.pending;
  const merged = mergeUserState(stored, incoming, root);
  assert.equal(merged.error, undefined);
  env.db.prepare('UPDATE crm_state SET data = ?').run(JSON.stringify(merged.value));
  assert.equal((await login({ request: post(person), env })).status, 200);
});

test('sign-up refuses used and reserved addresses, weak passwords and a full waiting list', async () => {
  const env = makeEnv();
  assert.equal((await signup({ request: post({ ...person, password: 'short' }), env })).status, 400);
  assert.equal((await signup({ request: post({ ...person, email: 'ROOT@example.com' }), env })).status, 409);
  assert.equal((await signup({ request: post(person), env })).status, 200);
  assert.equal((await signup({ request: post(person), env })).status, 409);
  const full = baseState();
  for (let i = 0; i < 50; i++) full.users.push({ ...staff(`p${i}`), active: false, pending: true });
  assert.equal((await signup({ request: post(person), env: makeEnv(full) })).status, 429);
});

test('sign-up keeps a save that happens at the same moment', async () => {
  const env = makeEnv(), batch = env.DB.batch; let first = true;
  env.DB.batch = async list => {
    if (first) { first = false; const { rev, ...data } = readState(env); data.log.push({ a: 'other save' });
      env.db.prepare('UPDATE crm_state SET rev = 2, data = ?').run(JSON.stringify(data)); }
    return batch(list);
  };
  assert.equal((await signup({ request: post(person), env })).status, 200);
  const state = readState(env);
  assert.equal(state.rev, 3);
  assert.equal(state.log[0].a, 'other save');
  assert.equal(state.users.at(-1).name, 'New Person');
  assert.equal(env.db.prepare('SELECT count(*) AS n FROM user_accounts').get().n, 1);
});

test('a visit photo is stored apart and opens only for staff who see the visit', async () => {
  const env = makeEnv(), as = actor => ({ data: { actor }, env });
  const { id } = await (await addPhoto({ ...as(staff('a')), request: post({ photo: JPEG }) })).json();
  const read = actor => getPhoto({ ...as(actor), request: new Request(`https://crm.test/api/photo?id=${id}`) });
  assert.equal((await read(staff('a'))).status, 404, 'not before a visit uses it');
  const state = baseState(); state.fu = [visit(id)];
  env.db.prepare('UPDATE crm_state SET data = ?').run(JSON.stringify(state));
  const shown = await read(staff('a'));
  assert.equal(shown.headers.get('Content-Type'), 'image/jpeg');
  assert.deepEqual([...new Uint8Array(await shown.arrayBuffer())].slice(0, 3), [0xff, 0xd8, 0xff]);
  assert.equal((await read(root)).status, 200);
  assert.equal((await read(staff('b'))).status, 404);
  assert.equal((await read(school)).status, 404);
});

test('photo uploads must be small JPEG files from staff', async () => {
  const env = makeEnv(), send = (actor, photo) => addPhoto({ data: { actor }, env, request: post({ photo }) });
  assert.equal((await send(school, JPEG)).status, 403);
  assert.equal((await send(staff('a'), 'data:image/svg+xml;base64,PHN2Zz4=')).status, 400);
  assert.equal((await send(staff('a'), `data:image/jpeg;base64,/9j/${'A'.repeat(700004)}`)).status, 413);
});

test('the photo of a saved visit cannot be replaced', () => {
  const state = { ...baseState(), fu: [visit('ph_1')] }, next = structuredClone(visibleState(state, staff('a')));
  next.fu[0].done = true;
  assert.equal(mergeUserState(state, next, staff('a')).error, undefined);
  next.fu[0].photo = 'ph_2';
  assert.equal(mergeUserState(state, next, staff('a')).status, 403);
});
