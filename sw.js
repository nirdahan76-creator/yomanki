const CACHE = 'yomanki-v12';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'privacy.html', 'privacy-en.html'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== 'yomanki-config').map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(cc => cc.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});

/* לחיצה על התראה פותחת את הצ'ק-אין */
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = e.notification.data?.url || './?tab=checkin';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) { if ('focus' in c) { c.navigate?.(url).catch(() => {}); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});

/* אנדרואיד: בדיקה תקופתית ברקע — אם עברה שעת התזכורת ואין צ'ק-אין היום, שולחים התראה */
self.addEventListener('periodicsync', e => { if (e.tag === 'daily-checkin') e.waitUntil(maybeRemind()); });

const pad = n => String(n).padStart(2, '0');
async function maybeRemind() {
  const c = await caches.open('yomanki-config');
  const r = await c.match('reminder'); if (!r) return;
  const cfg = await r.json(); if (!cfg.on) return;
  const now = new Date();
  const key = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  if (cfg.lastNotified === key) return;
  const [h, m] = cfg.time.split(':').map(Number);
  if (now.getHours() * 60 + now.getMinutes() < h * 60 + m) return;
  if (await hasCheckin(key)) return;
  await self.registration.showNotification(cfg.title, { body: cfg.body, icon: 'icon.svg', badge: 'icon.svg', tag: 'daily-checkin', data: { url: cfg.url } });
  cfg.lastNotified = key;
  await c.put('reminder', new Response(JSON.stringify(cfg)));
}
function hasCheckin(key) {
  return new Promise(res => {
    const o = indexedDB.open('yomanki', 1);
    o.onsuccess = () => {
      try { const g = o.result.transaction('checkins').objectStore('checkins').get(key); g.onsuccess = () => res(!!g.result); g.onerror = () => res(false); }
      catch { res(false); }
    };
    o.onerror = () => res(false);
  });
}
