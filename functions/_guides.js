// User guides (PDF) and training slides (PowerPoint). Each login may download only the files for its own role. The files sit in
// public/guides, and _middleware.js serves them only through a short-lived signed link, which
// also works in the phone's browser when the Android app hands the download over.
const LINK_MS = 5 * 60 * 1000;
const FORMATS = { web: 'Guide-Web.pdf', mobile: 'Guide-Mobile.pdf', training: 'Training-Mobile.pptx' };
const ROLE_GUIDES = {
  Admin: 'Admin', Channel: 'Channel-Partner', Distributor: 'Channel-Partner',
  Sales: 'Sales-Staff', Telecaller: 'Sales-Staff', PartnerSales: 'Sales-Staff', Freelancer: 'Sales-Staff',
  School: 'Customer-School'
};
const enc = new TextEncoder();

export function guideFile(actor, format) {
  const guide = actor?.id === 'u1' ? 'Super-Admin' : Object.hasOwn(ROLE_GUIDES, actor?.role || '') ? ROLE_GUIDES[actor.role] : '';
  return guide && Object.hasOwn(FORMATS, format) ? `SPECTROPY-CRM-${guide}-${FORMATS[format]}` : '';
}

const hex = bytes => Array.from(new Uint8Array(bytes), value => value.toString(16).padStart(2, '0')).join('');
const unhex = text => Uint8Array.from(text.match(/../g), pair => parseInt(pair, 16));
const linkKey = secret => crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
// The "guide:" prefix has no dots, so a link signature can never pass as a session token.
const payload = (file, expires) => enc.encode(`guide:${expires}:${file.replaceAll('.', '_')}`);

export async function guideLink(env, file, now = Date.now()) {
  const expires = now + LINK_MS;
  const signature = hex(await crypto.subtle.sign('HMAC', await linkKey(env.SESSION_SECRET), payload(file, expires)));
  return `/guides/${file}?expires=${expires}&signature=${signature}`;
}

// True when the folder appears anywhere in the address, however it is written: encoded, with
// "..", doubled slashes or other case. The file server decodes such addresses too.
export function isGuidePath(pathname) {
  let path = pathname;
  try {
    for (let i = 0; i < 5; i++) {
      const decoded = decodeURIComponent(path);
      if (decoded === path) break;
      path = decoded;
    }
  } catch { /* keep what was decoded */ }
  return /[\\/]guides(?:[\\/]|$)/i.test(path);
}

export async function serveGuide(ctx, url) {
  const file = url.pathname.match(/^\/guides\/([\w-]+\.(?:pdf|pptx))$/)?.[1];
  const expires = url.searchParams.get('expires') || '', signature = url.searchParams.get('signature') || '';
  const valid = file && /^\d{13}$/.test(expires) && Number(expires) > Date.now() && /^[0-9a-f]{64}$/.test(signature) &&
    await crypto.subtle.verify('HMAC', await linkKey(ctx.env.SESSION_SECRET), unhex(signature), payload(file, expires));
  if (!valid) return new Response('This download link has expired. Open the CRM and choose the user guide again.',
    { status: 403, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
  const asset = await ctx.next();
  const headers = new Headers(asset.headers);
  headers.set('Cache-Control', 'private, no-store');
  if (asset.ok) headers.set('Content-Disposition', `attachment; filename="${file}"`);
  return new Response(asset.body, { status: asset.status, headers });
}
