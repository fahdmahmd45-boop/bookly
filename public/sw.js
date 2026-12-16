/* Booksle service worker: makes the home-screen app open at once.
   - The page itself: from the network first, so every launch gets the latest version; the saved copy is used when
     offline or when the network takes longer than 2.5s.
   - Files whose name carries a version (app.js?v=, /_next/static, /api/catalog?v=, covers, icons?v=, the shelf pictures
     /shelves/…?v=): saved once, served
     from the phone after that.
   - Everything else (sign-in, the reading partner, reviews, messages, other sites) always goes to the network. */
const V = 'booksle-v4'; // bump to drop everything saved by older versions
const PAGE = V + '-page', FILES = V + '-files', COVERS = V + '-covers';
const COVER_HOST = 'zreeujxmqdlelgqjgzhu.supabase.co', COVER_PATH = '/storage/v1/object/public/covers/', COVER_MAX = 600;
// profile photos get a new file name on every upload, so a saved copy never goes stale
const AVATAR_PATH = '/storage/v1/object/public/avatars/';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (!k.startsWith(V)) await caches.delete(k);
  await self.clients.claim();
})()));

const versioned = (u) =>
  u.pathname.startsWith('/_next/static/') || u.pathname.startsWith('/covers/') || u.pathname.startsWith('/vendor/') ||
  (/^\/(app|reveal|share|impw)\.js$/.test(u.pathname) && u.searchParams.has('v')) ||
  (u.pathname === '/api/catalog' && u.searchParams.has('v')) ||
  (u.pathname.startsWith('/shelves/') && u.searchParams.has('v')) ||
  (/^\/(icon\.svg|icon-\d+\.png|apple-icon\.png)$/.test(u.pathname) && u.searchParams.has('v'));

self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.host === COVER_HOST && (u.pathname.startsWith(COVER_PATH) || u.pathname.startsWith(AVATAR_PATH))) {
    e.respondWith((async () => {
      const c = await caches.open(COVERS);
      const hit = await c.match(r.url);
      if (hit) return hit;
      // ask in cors mode so the saved copy has its real size (an opaque one is counted as megabytes)
      let res;
      try { res = await fetch(r.url, { mode: 'cors', credentials: 'omit' }); } catch { return fetch(r); }
      if (res.ok) {
        await c.put(r.url, res.clone());
        const ks = await c.keys(); for (let i = 0; i < ks.length - COVER_MAX; i++) await c.delete(ks[i]);
      }
      return res;
    })());
    return;
  }
  if (u.origin !== location.origin) return;

  if (r.mode === 'navigate' && u.pathname === '/') {
    // network first, so a launch always gets the latest version; the saved copy answers when the phone is offline or
    // the server takes longer than 2.5s (and the fresh page still replaces it in the background)
    e.respondWith((async () => {
      const c = await caches.open(PAGE);
      const fresh = fetch(r, { cache: 'no-store' }).then((res) => { if (res.ok && res.type === 'basic') c.put('/', res.clone()); return res; });
      e.waitUntil(fresh.catch(() => {}));
      const saved = await c.match('/');
      if (!saved) return fresh;
      const slow = new Promise((ok) => setTimeout(() => ok(null), 2500));
      try { return (await Promise.race([fresh, slow])) || saved; } catch { return saved; }
    })());
    return;
  }

  if (versioned(u)) {
    e.respondWith((async () => {
      const c = await caches.open(FILES);
      const hit = await c.match(r);
      if (hit) return hit;
      const res = await fetch(r);
      if (res.ok) {
        // keep one saved version of the catalog (of each of its parts: ?part=more is the second file) and of each app
        // script, not one per update
        if (u.pathname === '/api/catalog' || u.pathname.startsWith('/shelves/') || /^\/(app|reveal|share|impw)\.js$/.test(u.pathname))
          for (const k of await c.keys()) { const o = new URL(k.url); if (o.pathname === u.pathname && o.searchParams.get('part') === u.searchParams.get('part')) await c.delete(k); }
        await c.put(r, res.clone());
      }
      return res;
    })());
  }
});

/* First run: the page lists what it already loaded, so the app works offline from the very next launch
   (otherwise only the second launch would be saved, since the first one happens before this worker is in charge). */
self.addEventListener('message', (e) => {
  const d = e.data || {};
  if (d.type !== 'precache' || !Array.isArray(d.urls)) return;
  e.waitUntil((async () => {
    const page = await caches.open(PAGE), files = await caches.open(FILES), covers = await caches.open(COVERS);
    try { const r = await fetch('/', { cache: 'no-cache' }); if (r.ok) await page.put('/', r); } catch { /* offline */ }
    for (const s of d.urls.slice(0, 120)) {
      try {
        const u = new URL(s, location.origin);
        const cov = u.host === COVER_HOST && u.pathname.startsWith(COVER_PATH);
        if (!cov && (u.origin !== location.origin || !versioned(u))) continue;
        const c = cov ? covers : files;
        if (await c.match(u.href)) continue;
        const r = await fetch(u.href, cov ? { mode: 'cors', credentials: 'omit' } : {});
        if (r.ok) await c.put(u.href, r);
      } catch { /* skip */ }
    }
  })());
});

/* Push: a message or follow request arrived. Tapping it opens the chat (or the requests) in the app. */
self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data ? e.data.json() : {}; } catch { m = { title: 'Booksle', body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(m.title || 'Booksle', {
    body: m.body || '', tag: m.tag, renotify: !!m.tag, icon: '/icon-192.png?v=2', badge: '/icon-192.png?v=2',
    lang: 'ar', dir: 'rtl', data: { url: m.url || '/' }
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', location.origin).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) if (new URL(w.url).origin === location.origin) { await w.focus(); return w.navigate ? w.navigate(url) : null; }
    return self.clients.openWindow(url);
  })());
});
