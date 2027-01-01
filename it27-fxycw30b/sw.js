/* it27 field offline cache — app shell precache + runtime cache (tiles/images LRU)
   배포마다 VER만 교체하면 새 캐시로 갈아탄다. */
const VER = 'it27-v3-fullsheet-11e17f42';
const SHELL = VER + '-shell';
const IMGC = VER + '-img';
const TILEC = VER + '-tiles';
const MAX_IMG = 120, MAX_TILE = 100;
const BASE = new URL('./', self.location.href).href;
const SCOPE_PATH = new URL('./', self.location.href).pathname;
const abs = u => new URL(u, BASE).href;
const INDEX_KEY = abs('./index.html');
const SHELL_HOSTS = ['unpkg.com', 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];
const CORE_SHELL = [
  './', './index.html', './manifest.webmanifest',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css',
  'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap'
];
const CORE_IMG = ['./img/icn.jpg', './img/valdorcia.jpg', './img/duomo_fi.jpg', './img/bologna.jpg', './img/roccascalegna.jpg', './img/polignano.jpg', './img/positano.jpg', './img/napoli.jpg', './img/colosseo.jpg', './img/pietreta.jpg', './img/via_romana.jpg', './img/greenhill.jpg', './img/palombaro.jpg', './img/monopoli_mia.jpg', './img/pontone.jpg', './img/wanda.jpg', './img/giuliana.jpg', './img/thumb/f_acquacotta.jpg', './img/thumb/f_amarone.jpg', './img/thumb/f_aperol.jpg', './img/thumb/f_arrosticini.jpg', './img/thumb/f_balsamico.jpg', './img/thumb/f_bistecca.jpg', './img/thumb/f_brunello.jpg', './img/thumb/f_bufala.jpg', './img/thumb/f_burrata.jpg', './img/thumb/f_cacio.jpg', './img/thumb/f_cappellacci.jpg', './img/thumb/f_carbonara.jpg', './img/thumb/f_chianti.jpg', './img/thumb/f_cruschi.jpg', './img/thumb/f_fritto.jpg', './img/thumb/f_gelato.jpg', './img/thumb/f_gnocco.jpg', './img/thumb/f_lambrusco.jpg', './img/thumb/f_lampredotto.jpg', './img/thumb/f_limoncello.jpg', './img/thumb/f_negroamaro.jpg', './img/thumb/f_orecchiette.jpg', './img/thumb/f_orvieto_wine.jpg', './img/thumb/f_pane_matera.jpg', './img/thumb/f_panforte.jpg', './img/thumb/f_pasticciotto.jpg', './img/thumb/f_pecorino.jpg', './img/thumb/f_pici.jpg', './img/thumb/f_pizza.jpg', './img/thumb/f_primitivo.jpg', './img/thumb/f_prosciutto.jpg', './img/thumb/f_puccia.jpg', './img/thumb/f_scalatielli.jpg', './img/thumb/f_sfogliatella.jpg', './img/thumb/f_taralli.jpg', './img/thumb/f_torta_testo.jpg', './img/thumb/f_tortellini.jpg', './img/thumb/f_truffle.jpg', './img/thumb/f_umbricelli.jpg', './img/thumb/f_vernaccia.jpg'];
const CORE_COOK = ['./cook/cook.css', './cook/cook-data.js', './cook/cook-module.js',
  './cook/img/r01.jpg', './cook/img/r02.jpg', './cook/img/r03.jpg', './cook/img/r04.jpg', './cook/img/r05.jpg', './cook/img/r06.jpg', './cook/img/r07.jpg', './cook/img/r08.jpg', './cook/img/r09.jpg', './cook/img/r10.jpg', './cook/img/r11.jpg', './cook/img/r12.jpg', './cook/img/r13.jpg', './cook/img/r14.jpg', './cook/img/r15.jpg', './cook/img/r16.jpg', './cook/img/r17.jpg', './cook/img/r18.jpg', './cook/img/r19.jpg', './cook/img/r20.jpg'];
const CORE = CORE_SHELL.concat(CORE_IMG).concat(CORE_COOK);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    try { await precache(); } catch (e) {}
    try { await self.skipWaiting(); } catch (e) {}
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.filter(k => k.indexOf('it27-') === 0 && k !== SHELL && k !== IMGC && k !== TILEC).map(k => caches.delete(k)));
    } catch (e) {}
    try { await self.clients.claim(); } catch (e) {}
  })());
});

async function pool(items, n, fn){
  let i = 0;
  const run = async () => { while (i < items.length){ const k = i++; try { await fn(items[k]); } catch (e) {} } };
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, run));
}
async function fetchFor(url, same){
  if (same){ try { return await fetch(new Request(url, { cache: 'reload' })); } catch (e) { return null; } }
  try { const r = await fetch(new Request(url, { mode: 'cors', credentials: 'omit' })); if (r && r.ok) return r; } catch (e) {}
  try { return await fetch(new Request(url, { mode: 'no-cors', credentials: 'omit' })); } catch (e) { return null; }
}
async function precache(){
  const c = await caches.open(SHELL);
  const list = CORE.map(u => ({ url: /^https?:/.test(u) ? u : abs(u), same: !/^https?:/.test(u) }));
  await pool(list, 6, async it => {
    try { if (await c.match(it.url)) return; } catch (e) {}
    const res = await fetchFor(it.url, it.same);
    if (res && (res.ok || res.type === 'opaque' || res.status === 0)){ try { await c.put(it.url, res); } catch (e) {} }
  });
}
async function trim(cache, max){
  try { const keys = await cache.keys(); if (keys.length > max){ for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]); } } catch (e) {}
}
function blankImg(){
  const b = new Uint8Array([71,73,70,56,57,97,1,0,1,0,128,0,0,0,0,0,255,255,255,33,249,4,1,0,0,0,0,44,0,0,0,0,1,0,1,0,0,2,2,68,1,0,59]);
  return new Response(b, { status: 200, headers: { 'Content-Type': 'image/gif', 'Cache-Control': 'no-store' } });
}
async function ytThumb(req){
  try { return await fetch(req); } catch (e) { return blankImg(); }
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url; try { url = new URL(req.url); } catch (e) { return; }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return;
  const same = url.origin === self.location.origin;
  if (same && url.pathname.indexOf(SCOPE_PATH) !== 0) return;          /* it27 폴더 밖은 그대로 둔다 */
  if (req.mode === 'navigate'){ event.respondWith(shellSWR(req)); return; }
  if (same){
    if (url.pathname === SCOPE_PATH + 'sw.js') return;
    if (url.pathname.indexOf(SCOPE_PATH + 'img/') === 0){ event.respondWith(imgCacheFirst(req)); return; }
    event.respondWith(shellSWR(req)); return;
  }
  if (url.hostname === 'server.arcgisonline.com' && url.pathname.indexOf('/tile/') >= 0){ event.respondWith(tileCacheFirst(req)); return; }
  if (SHELL_HOSTS.indexOf(url.hostname) >= 0){ event.respondWith(shellSWR(req)); return; }
  if (url.hostname === 'i.ytimg.com'){ event.respondWith(ytThumb(req)); return; }   /* YouTube 썸네일: 네트워크 우선, 오프라인엔 빈 이미지 */
  /* 그 밖의 외부 API 는 네트워크 그대로 */
});

async function shellSWR(req){
  const c = await caches.open(SHELL);
  let hit = null;
  try { hit = await c.match(req, { ignoreSearch: true }); } catch (e) {}
  const isNav = req.mode === 'navigate';
  const netP = fetch(req).then(async res => {
    try { if (res && res.ok) await c.put(isNav ? INDEX_KEY : req, res.clone()); } catch (e) {}
    return res;
  }).catch(() => null);
  if (hit) return hit;                      /* stale-while-revalidate: 캐시 즉시 응답 + 뒤에서 갱신 */
  const net = await netP;
  if (net) return net;
  if (isNav){ try { const idx = await c.match(INDEX_KEY); if (idx) return idx; } catch (e) {} }
  return new Response('', { status: 504, statusText: 'offline' });
}

async function imgCacheFirst(req){
  try { const sh = await caches.open(SHELL); const hit = await sh.match(req); if (hit) return hit; } catch (e) {}
  let cc = null, hit = null;
  try { cc = await caches.open(IMGC); hit = await cc.match(req); } catch (e) {}
  if (hit){
    try { const copy = hit.clone(); cc.delete(req).then(() => cc.put(req, copy)).then(() => trim(cc, MAX_IMG)).catch(() => {}); } catch (e) {}
    return hit;
  }
  try {
    const res = await fetch(req);
    if (res && res.ok && cc){ try { cc.put(req, res.clone()).then(() => trim(cc, MAX_IMG)).catch(() => {}); } catch (e) {} }
    return res;
  } catch (e) { return blankImg(); }
}

async function tileCacheFirst(req){
  let cc = null, hit = null;
  try { cc = await caches.open(TILEC); hit = await cc.match(req); } catch (e) {}
  if (hit){
    try { const copy = hit.clone(); cc.delete(req).then(() => cc.put(req, copy)).then(() => trim(cc, MAX_TILE)).catch(() => {}); } catch (e) {}
    return hit;
  }
  try {
    const res = await fetch(req);
    if (res && res.ok && cc){ try { cc.put(req, res.clone()).then(() => trim(cc, MAX_TILE)).catch(() => {}); } catch (e) {} }
    return res;
  } catch (e) { return blankImg(); }
}
