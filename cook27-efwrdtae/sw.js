/* cook27 offline cache — app shell + 20 photos precache, runtime for fonts */
const VER = 'cook27-v1-e1b5a640';
const CACHE = VER + '-shell';
const RUNTIME = VER + '-rt';
const BASE = new URL('./', self.location.href).href;
const abs = u => new URL(u, BASE).href;
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./img/r01.jpg", "./img/r02.jpg", "./img/r03.jpg", "./img/r04.jpg", "./img/r05.jpg", "./img/r06.jpg", "./img/r07.jpg", "./img/r08.jpg", "./img/r09.jpg", "./img/r10.jpg", "./img/r11.jpg", "./img/r12.jpg", "./img/r13.jpg", "./img/r14.jpg", "./img/r15.jpg", "./img/r16.jpg", "./img/r17.jpg", "./img/r18.jpg", "./img/r19.jpg", "./img/r20.jpg", "./img/pwa-192.png", "./img/pwa-512.png"];
const EXT = ["https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css", "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(CORE.map(async u => {
      const url = abs(u);
      try { const r = await fetch(new Request(url, { cache: 'reload' })); if (r && r.ok) await c.put(url, r); } catch (err) {}
    }));
    await Promise.all(EXT.map(async u => {
      try { const r = await fetch(new Request(u, { mode: 'cors', credentials: 'omit' })); if (r && r.ok) await c.put(u, r); } catch (err) {}
    }));
    try { await self.skipWaiting(); } catch (err) {}
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.filter(k => k.indexOf('cook27-') === 0 && k !== CACHE && k !== RUNTIME).map(k => caches.delete(k)));
    } catch (err) {}
    try { await self.clients.claim(); } catch (err) {}
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = req.url;
  const same = url.indexOf(BASE) === 0;
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const c = await caches.open(CACHE); try { await c.put(abs('./index.html'), fresh.clone()); } catch (err) {}
        return fresh;
      } catch (err) {
        const c = await caches.open(CACHE);
        return (await c.match(abs('./index.html'))) || (await c.match(abs('./'))) || new Response('offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
      }
    })());
    return;
  }
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(req, { ignoreSearch: same });
    if (hit) return hit;
    const rt = await caches.open(RUNTIME);
    const hit2 = await rt.match(req);
    if (hit2) return hit2;
    try {
      const res = await fetch(req);
      if (res && (res.ok || res.type === 'opaque')) { try { await rt.put(req, res.clone()); } catch (err) {} }
      return res;
    } catch (err) {
      return new Response('', { status: 504 });
    }
  })());
});
