/* страница открывается и без сети: сначала сеть, при сбое — сохранённая копия. Запросы к базе не трогаем */
const C = 'smoke-v1', CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0';
const FILES = ['./', 'core.js', 'app.js', 'panel.css', 'style.css', 'manifest.json', 'apple-touch-icon.png', CDN];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(C).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const u = e.request.url;
  if (e.request.method !== 'GET' || !(u.startsWith(self.registration.scope) || u === CDN)) return;
  e.respondWith((async () => {
    const c = await caches.open(C), stop = new AbortController(), t = setTimeout(() => stop.abort(), 4000);
    try {
      const r = await fetch(u, { signal: stop.signal, cache: 'no-cache' });
      if (r.ok) c.put(u, r.clone());
      return r;
    } catch (x) { return (await c.match(u, { ignoreSearch: true })) || Response.error(); } finally { clearTimeout(t); }
  })());
});
