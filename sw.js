const CACHE = 'wp-v86';
const FILES = ['./', 'index.html', 'js/world.js', 'js/search.js', 'js/rooms.js', 'js/art.js', 'js/builder.js', 'js/goods.js', 'js/herding.js', 'js/planting.js', 'js/beekeeping.js', 'js/fishing.js', 'js/clothing.js', 'js/healing.js', 'js/candles.js', 'js/tuning.js', 'js/hygiene.js', 'js/mood.js', 'js/dyeing.js', 'js/laundry.js', 'js/warehouse.js', 'js/stock.js', 'js/citizens.js', 'js/weather.js', 'js/crops.js', 'js/ground.js', 'js/population.js', 'js/game.js', 'manifest.json', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// network first (so updates arrive), cache as fallback (offline)
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
