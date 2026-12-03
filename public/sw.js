/* Booksle service worker: makes the home-screen app open at once.
   - The page itself: served from the phone straight away, then refreshed in the background (stale-while-revalidate),
     so a new version shows on the next open. With nothing saved yet it waits for the network.
   - Files whose name carries a version (app.js?v=, /_next/static, /api/catalog?v=, covers, icons?v=): saved once, served
     from the phone after that.
   - Everything else (sign-in, the reading partner, reviews, messages, other sites) always goes to the network. */
const V = 'booksle-v3'; // bump to drop everything saved by older versions
const PAGE = V + '-page', FILES = V + '-files';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (!k.startsWith(V)) await caches.delete(k);
  await self.clients.claim();
})()));

const versioned = (u) =>
  u.pathname.startsWith('/_next/static/') || u.pathname.startsWith('/covers/') || u.pathname.startsWith('/vendor/') ||
  (/^\/(app|reveal|share)\.js$/.test(u.pathname) && u.searchParams.has('v')) ||
  (u.pathname === '/api/catalog' && u.searchParams.has('v')) ||
  (/^\/(icon\.svg|icon-\d+\.png|apple-icon\.png)$/.test(u.pathname) && u.searchParams.has('v'));

self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;

  if (r.mode === 'navigate' && u.pathname === '/') {
    e.respondWith((async () => {
      const c = await caches.open(PAGE);
      const saved = await c.match('/');
      const fresh = fetch(r).then((res) => { if (res.ok && res.type === 'basic') c.put('/', res.clone()); return res; });
      if (saved) { e.waitUntil(fresh.catch(() => {})); return saved; }
      return fresh;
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
        // keep one saved version of the catalog and of each app script, not one per update
        if (u.pathname === '/api/catalog' || /^\/(app|reveal|share)\.js$/.test(u.pathname))
          for (const k of await c.keys()) if (new URL(k.url).pathname === u.pathname) await c.delete(k);
        await c.put(r, res.clone());
      }
      return res;
    })());
  }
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
