import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const pngSize = file => { const b = fs.readFileSync(file); return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`; };

test('the manifest icons exist in the stated sizes and both pages use it', () => {
  const manifest = JSON.parse(fs.readFileSync('public/manifest.webmanifest', 'utf8'));
  assert.equal(manifest.display, 'standalone');
  for (const icon of manifest.icons) assert.equal(pngSize(`public${icon.src}`), icon.sizes);
  assert.equal(pngSize('public/apple-touch-icon.png'), '180x180');
  for (const page of ['index.html', 'install.html']) {
    const html = fs.readFileSync(page, 'utf8');
    assert.match(html, /rel="manifest" href="\/manifest\.webmanifest"/);
    assert.match(html, /rel="apple-touch-icon"/);
  }
});

test('the service worker replaces only failed pages and never touches CRM data', async () => {
  const handlers = {}, self = { addEventListener: (name, fn) => { handlers[name] = fn; }, location: { origin: 'https://crm.test' } };
  let online = true;
  vm.runInNewContext(fs.readFileSync('public/sw.js', 'utf8'), { self, URL, Response,
    caches: { match: async key => `cached ${key}` }, fetch: async () => { if (online) return 'live'; throw new Error('offline'); } });
  const ask = (url, mode = 'navigate', method = 'GET') => { let answer = null;
    handlers.fetch({ request: { url: `https://crm.test${url}`, mode, method }, respondWith: value => { answer = value; } }); return answer; };
  assert.equal(await ask('/leads'), 'live');
  online = false;
  assert.equal(await ask('/leads'), 'cached /offline.html');
  for (const url of ['/api/state', '/guides/a.pdf', '/downloads/spectropy-crm.apk']) assert.equal(ask(url), null);
  assert.equal(ask('/assets/index.js', 'no-cors'), null);
  assert.equal(ask('/api/enquiry', 'cors', 'POST'), null);
});

test('the Android app and the live site share one offline page', () => {
  assert.equal(JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8')).server.errorPath, 'offline.html');
});
