/* Live Tracker on the device: GPS capture, an offline-safe upload queue and Punch in / out.
   In the Android app, a foreground service keeps GPS running with the screen off or the app
   in the background (a "Tracking your field route" notification stays visible). In a web
   browser, GPS only runs while the page stays open. */
import { Capacitor, CapacitorHttp, registerPlugin } from '@capacitor/core';

const native = Capacitor.isNativePlatform();
const Background = native ? registerPlugin('BackgroundGeolocation') : null;
const QUEUE_KEY = 'spectropy.trackerQueue.v1', DEVICE_KEY = 'spectropy.deviceId';
const FLUSH_EVERY_MS = 45000, FLUSH_AT = 8, BATCH = 150;

const store = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ } }
};
export function deviceId() {
  let id = store.get(DEVICE_KEY, '');
  if (!id) { id = `${native ? 'android' : 'web'}-${crypto.randomUUID()}`; store.set(DEVICE_KEY, id); }
  return id;
}
const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

async function api(body) {
  const url = `${location.origin}/api/tracker`;
  if (native) {
    // Native HTTP keeps working when Android throttles the WebView in the background; it
    // sends the same sign-in cookie as the page.
    const r = await CapacitorHttp.post({ url, headers: { 'Content-Type': 'application/json' }, data: body });
    const data = typeof r.data === 'string' ? (() => { try { return JSON.parse(r.data); } catch { return {}; } })() : r.data || {};
    return { ok: r.status >= 200 && r.status < 300, status: r.status, data };
  }
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { ok: r.ok, status: r.status, data: await r.json().catch(() => ({})) };
}

export function createTracker({ onChange }) {
  const t = {
    native,
    status: 'idle',          // idle | starting | tracking | stopping
    session: null,           // the server session while punched in
    lastFix: null,           // newest GPS fix on this device
    message: '',
    queue: store.get(QUEUE_KEY, { session: null, points: [] })
  };
  let watcher = null, flushing = null, lastFlush = 0, timer = null, wakeLock = null;
  const changed = () => onChange?.(t);
  const saveQueue = () => store.set(QUEUE_KEY, t.queue);
  const say = message => { t.message = message; changed(); };

  function onFix(fix) {
    if (!fix || !Number.isFinite(fix.lat) || !Number.isFinite(fix.lon)) return;
    t.lastFix = fix;
    if (t.session && t.queue.session === t.session.id) {
      const prev = t.queue.points.at(-1);
      // Light thinning on the phone; the server applies the full distance filter.
      if (!(prev && Math.abs(prev.lat - fix.lat) < 2e-5 && Math.abs(prev.lon - fix.lon) < 2e-5 &&
            Date.parse(fix.ts) - Date.parse(prev.ts) < 20000)) {
        t.queue.points.push(fix);
        if (t.queue.points.length > 20000) t.queue.points.splice(0, t.queue.points.length - 20000);
        saveQueue();
      }
      if (t.queue.points.length >= FLUSH_AT || Date.now() - lastFlush > FLUSH_EVERY_MS) flush();
    }
    if (t.message.startsWith('Waiting for GPS')) t.message = '';
    changed();
  }

  async function startGps() {
    if (watcher != null) return;
    if (native) {
      try {
        const { LocalNotifications } = await import('@capacitor/local-notifications');
        const p = await LocalNotifications.checkPermissions();
        if (p.display !== 'granted') await LocalNotifications.requestPermissions();
      } catch { /* the tracking notification is optional for GPS to work */ }
      watcher = await Background.addWatcher({
        backgroundTitle: 'SPECTROPY Live Tracker',
        backgroundMessage: 'Tracking your field route until you punch out.',
        requestPermissions: true, stale: false, distanceFilter: 15
      }, (location, error) => {
        if (error) {
          if (error.code === 'NOT_AUTHORIZED') {
            say('Location permission is off. Allow location for SPECTROPY CRM in Settings, then punch in again.');
            if (window.confirm('SPECTROPY CRM needs location access to track your field route.\n\nOpen settings now?')) Background.openSettings();
          } else say(`GPS error: ${error.message || error.code}`);
          return;
        }
        onFix({ ts: new Date(location.time || Date.now()).toISOString(), lat: location.latitude, lon: location.longitude, accuracy: location.accuracy, speed: location.speed });
      });
      return;
    }
    if (!navigator.geolocation) { say('Location is not available in this browser.'); return; }
    watcher = navigator.geolocation.watchPosition(
      p => onFix({ ts: new Date(p.timestamp || Date.now()).toISOString(), lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy, speed: p.coords.speed }),
      e => say(e.code === 1 ? 'Location permission was denied. Allow location for this site to track your route.' : 'Waiting for GPS signal…'),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 });
    try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { wakeLock = null; }
  }
  async function stopGps() {
    if (watcher != null) {
      if (native) await Background.removeWatcher({ id: watcher }).catch(() => {});
      else navigator.geolocation.clearWatch(watcher);
    }
    watcher = null;
    try { await wakeLock?.release(); } catch { /* already released */ }
    wakeLock = null;
  }

  /** One fix for punch in / out (waits up to `ms`), or null. */
  function currentFix(ms = 15000) {
    if (t.lastFix && Date.now() - Date.parse(t.lastFix.ts) < 60000) return Promise.resolve(t.lastFix);
    if (native) return new Promise(resolve => {
      // The background watcher delivers fixes; wait for the first fresh one.
      const until = Date.now() + ms, tick = setInterval(() => {
        const fresh = t.lastFix && Date.now() - Date.parse(t.lastFix.ts) < 60000;
        if (fresh || Date.now() > until) { clearInterval(tick); resolve(fresh ? t.lastFix : null); }
      }, 400);
    });
    if (!navigator.geolocation) return Promise.resolve(null);
    return new Promise(resolve => navigator.geolocation.getCurrentPosition(
      p => resolve({ ts: new Date(p.timestamp || Date.now()).toISOString(), lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy, speed: p.coords.speed }),
      () => resolve(null), { enableHighAccuracy: true, maximumAge: 10000, timeout: ms }));
  }

  /** Uploads queued points, oldest first. Safe to call often. */
  function flush() {
    if (flushing) return flushing;
    flushing = (async () => {
      while (t.queue.session && t.queue.points.length) {
        const batch = t.queue.points.slice(0, BATCH);
        let r;
        try { r = await api({ action: 'points', session: t.queue.session, points: batch }); }
        catch { t.message = `Offline · ${t.queue.points.length} GPS points will upload when the connection returns`; break; }
        if (r.status === 409) { await new Promise(res => setTimeout(res, 800)); continue; }
        if (r.status === 401) { t.message = 'Signed out · sign in again to upload your route'; break; }
        if (r.status === 404 || r.status === 403) { t.queue = { session: null, points: [] }; saveQueue(); break; }
        if (!r.ok) { t.message = r.data.error || `Upload failed (HTTP ${r.status})`; break; }
        t.queue.points.splice(0, batch.length);
        saveQueue();
        if (t.session && r.data.session?.id === t.session.id) t.session = r.data.session;
        if (t.message.startsWith('Offline') || t.message.startsWith('Upload failed')) t.message = '';
      }
      lastFlush = Date.now();
    })().finally(() => { flushing = null; changed(); });
    return flushing;
  }

  function begin(session) {
    t.session = session;
    t.status = 'tracking';
    if (t.queue.session !== session.id) { t.queue = { session: session.id, points: [] }; saveQueue(); }
    clearInterval(timer);
    timer = setInterval(() => { if (t.queue.points.length) flush(); }, FLUSH_EVERY_MS);
    changed();
  }

  t.punchIn = async () => {
    if (t.status !== 'idle') return;
    t.status = 'starting'; say('Getting your location…');
    try {
      await startGps();
      const fix = await currentFix();
      const r = await api({ action: 'start', day: localDay(), device: deviceId(), source: native ? 'android' : 'web', points: fix ? [fix] : [] });
      if (!r.ok) throw new Error(r.data.error || `Could not punch in (HTTP ${r.status})`);
      begin(r.data.session);
      t.message = fix ? '' : 'Waiting for GPS signal… distance starts with the first location fix.';
    } catch (error) {
      t.status = 'idle'; await stopGps();
      t.message = error instanceof Error ? error.message : 'Could not punch in.';
    }
    changed();
    return t.session;
  };

  t.punchOut = async () => {
    if (!t.session || t.status === 'stopping') return;
    t.status = 'stopping'; say('Punching out…');
    try {
      const fix = await currentFix(8000);
      if (fix) onFix(fix);
      await flush();
      const pending = t.queue.session === t.session.id ? t.queue.points.slice(0, BATCH) : [];
      const r = await api({ action: 'stop', session: t.session.id, at: new Date().toISOString(), points: pending });
      if (!r.ok) throw new Error(r.data.error || `Could not punch out (HTTP ${r.status})`);
      t.queue.points.splice(0, pending.length); saveQueue();
      await stopGps(); clearInterval(timer);
      t.session = r.data.session; t.status = 'idle'; t.message = `Punched out · ${(Number(t.session.distanceM || 0) / 1000).toFixed(2)} km travelled`;
      t.session = null;
      if (t.queue.points.length) flush();
    } catch (error) {
      t.status = 'tracking';
      t.message = error instanceof Error ? `${error.message} · still tracking; try again` : 'Could not punch out. Try again.';
    }
    changed();
  };

  /** After the app opens: continue an open session that belongs to this device. */
  t.resume = async openSession => {
    if (t.queue.session && t.queue.points.length) flush();
    if (!openSession) {
      // Ended elsewhere (punched out on another device, or by a manager).
      if (t.status === 'tracking' || t.status === 'elsewhere') { await stopGps(); clearInterval(timer); t.status = 'idle'; t.session = null; changed(); }
      return;
    }
    if (t.status !== 'idle') { if (t.session?.id === openSession.id) t.session = { ...t.session, ...openSession }; return; }
    if (openSession.deviceId && openSession.deviceId !== deviceId()) { t.session = openSession; t.status = 'elsewhere'; changed(); return; }
    begin(openSession);
    try { await startGps(); } catch { say('Could not restart GPS. Punch out and punch in again.'); }
  };

  /** End a session that is running on another device (from this one). */
  t.endElsewhere = async () => {
    if (!t.session) return;
    const r = await api({ action: 'stop', session: t.session.id, at: new Date().toISOString() });
    if (r.ok) { t.session = null; t.status = 'idle'; t.message = 'Tracking on the other device was stopped.'; }
    else t.message = r.data.error || 'Could not stop tracking on the other device.';
    changed();
  };

  window.addEventListener('online', () => flush());
  document.addEventListener('visibilitychange', () => { if (t.queue.points.length) flush(); });
  return t;
}
