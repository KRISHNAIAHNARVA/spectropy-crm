import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { guideFile, guideLink, isGuidePath } from '../functions/_guides.js';
import { onRequest } from '../functions/_middleware.js';
import { onRequestGet } from '../functions/api/guide.js';

const env = { SESSION_SECRET: 'test-secret' };
const pdf = () => new Response('pdf', { headers: { 'Content-Type': 'application/pdf' } });
const open = path => onRequest({ request: new Request(`https://crm.test${path}`), env, next: async () => pdf() });
const roles = { Admin: 'Admin', Channel: 'Channel-Partner', Distributor: 'Channel-Partner', Sales: 'Sales-Staff',
  Telecaller: 'Sales-Staff', PartnerSales: 'Sales-Staff', Freelancer: 'Sales-Staff', School: 'Customer-School' };

test('each login gets the guides for its own role, and every file exists', () => {
  assert.equal(guideFile({ id: 'u1', role: 'Admin' }, 'web'), 'SPECTROPY-CRM-Super-Admin-Guide-Web.pdf');
  for (const [role, name] of Object.entries(roles))
    assert.equal(guideFile({ id: 'x', role }, 'mobile'), `SPECTROPY-CRM-${name}-Guide-Mobile.pdf`);
  for (const actor of [{ id: 'u1' }, ...Object.keys(roles).map(role => ({ id: 'x', role }))])
    for (const format of ['web', 'mobile'])
      assert.equal(fs.readFileSync(`public/guides/${guideFile(actor, format)}`).subarray(0, 5).toString(), '%PDF-');
  assert.equal(guideFile({ id: 'u1', role: 'Admin' }, 'training'), 'SPECTROPY-CRM-Super-Admin-Training-Mobile.pptx');
  for (const [role, name] of Object.entries(roles)) {
    const file = guideFile({ id: 'x', role }, 'training');
    assert.equal(file, `SPECTROPY-CRM-${name}-Training-Mobile.pptx`);
    assert.equal(fs.readFileSync(`public/guides/${file}`).subarray(0, 2).toString(), 'PK');
  }
  assert.equal(guideFile({ id: 'x', role: 'constructor' }, 'web'), '');
  assert.equal(guideFile({ id: 'x', role: 'Sales' }, '../web'), '');
});

test('the API ignores any role in the request', async () => {
  const request = new Request('https://crm.test/api/guide?format=web&role=Admin&file=SPECTROPY-CRM-Super-Admin-Guide-Web.pdf');
  const body = await (await onRequestGet({ request, env, data: { actor: { id: 'x', role: 'School' } } })).json();
  assert.match(body.url, /^\/guides\/SPECTROPY-CRM-Customer-School-Guide-Web\.pdf\?/);
  const bad = await onRequestGet({ request: new Request('https://crm.test/api/guide'), env, data: { actor: { id: 'x', role: 'School' } } });
  assert.equal(bad.status, 404);
  assert.equal((await open('/api/guide?format=web')).status, 401);
});

for (const format of ['web', 'training']) test(`a signed ${format} link downloads its own file only, until it expires`, async () => {
  const file = guideFile({ id: 'x', role: 'School' }, format), link = await guideLink(env, file);
  const good = await open(link);
  assert.equal(good.status, 200);
  assert.equal(good.headers.get('Content-Disposition'), `attachment; filename="${file}"`);
  assert.equal((await open(link.replace('Customer-School', 'Super-Admin'))).status, 403);
  assert.equal((await open(link.replace(/expires=\d/, 'expires=9'))).status, 403);
  assert.equal((await open(await guideLink(env, file, Date.now() - 6 * 60 * 1000))).status, 403);
  assert.equal((await open(await guideLink({ SESSION_SECRET: 'other' }, file))).status, 403);
});

test('guides cannot be opened without a link, however the address is written', async () => {
  for (const path of ['/guides', '/guides/', '/guides/x.pdf', '/%67uides/x.pdf', '//guides/x.pdf', '/%2567uides/x.pdf', '/GUIDES/x.pdf', '/%2Fguides/x.pdf', '/guides%2Fx.pdf',
    '/x/..%2fguides/x.pdf', '/x%2f..%2fguides/x.pdf', '/%2e%2fguides/x.pdf', '/.%2fguides/x.pdf', '/%2e%2e%2fguides/x.pdf', '/x%5c..%5cguides/x.pdf'])
    assert.equal(isGuidePath(path), true, path);
  assert.equal((await open('/%67uides/SPECTROPY-CRM-Super-Admin-Guide-Web.pdf')).status, 403);
  assert.equal(isGuidePath('/dashboard'), false);
  assert.equal((await open('/dashboard')).status, 200);
});

test('a guide link signature is not a session', async () => {
  const link = new URL(await guideLink(env, 'a.pdf'), 'https://crm.test'), signature = link.searchParams.get('signature');
  const request = new Request('https://crm.test/api/state', { headers: { Cookie: `sp_session=${link.searchParams.get('expires')}.${signature}` } });
  assert.equal((await onRequest({ request, env, next: async () => pdf() })).status, 401);
});
