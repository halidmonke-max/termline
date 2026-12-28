/* Offline shell. Network first so updates show at once; the cache answers when there is no connection.
   Only this app's own files are cached. Requests to Claude (/api/) are never touched. */
const CACHE = 'termline-v80';
const SHELL = ['./', 'index.html', 'css/app.css', 'css/tools.css', 'manifest.webmanifest', 'icon.svg',
  'fonts/atkinson-latin.woff2', 'fonts/atkinson-ext.woff2', 'fonts/corben-400-latin.woff2', 'fonts/corben-400-ext.woff2', 'fonts/corben-700-latin.woff2', 'fonts/corben-700-ext.woff2',
  'js/logic.js', 'js/study.js', 'js/thesaurus.js', 'js/core.js', 'js/ai.js', 'js/claude.js', 'js/solve-maths.js', 'js/solve-science.js', 'js/solve-words.js', 'js/bank/physics.js', 'js/bank/chemistry.js', 'js/bank/biology.js', 'js/kapibits.js', 'js/quizcraft.js', 'js/ownai.js', 'js/quizplay.js', 'js/tutor.js', 'js/files.js', 'js/scan.js', 'vendor/tesseract/tesseract.min.js', 'vendor/tesseract/worker.min.js', 'vendor/tesseract/tesseract-core-simd-lstm.wasm.js', 'vendor/tesseract/tesseract-core-lstm.wasm.js', 'vendor/tesseract/eng.traineddata.gz', 'js/map.js', 'js/window.js', 'js/kapi-art.js', 'js/iso.js', 'js/walk.js', 'img/kapi/f/idle_01.png', 'img/kapi/f/walk_04.png', 'img/kapi/f/capy_back_01.png', 'img/kapi/f/capy_sleep_01.png', 'img/kapi/f/cat_idle_01.png', 'img/kapi/f/cat_walk_04.png', 'img/kapi/f/cat_back_01.png', 'img/kapi/f/cat_sleep_01.png', 'img/kapi/f/bunny_idle_01.png', 'img/kapi/f/bunny_walk_04.png', 'img/kapi/f/bunny_back_01.png', 'img/kapi/f/bunny_sleep_01.png', 'img/kapi/f/frog_idle_01.png', 'img/kapi/f/frog_walk_04.png', 'img/kapi/f/frog_back_01.png', 'img/kapi/f/frog_sleep_01.png', 'img/kapi/f/panda_idle_01.png', 'img/kapi/f/panda_walk_04.png', 'img/kapi/f/panda_back_01.png', 'img/kapi/f/panda_sleep_01.png', 'img/kapi/f/duck_idle_01.png', 'img/kapi/f/duck_walk_04.png', 'img/kapi/f/duck_back_01.png', 'img/kapi/f/duck_sleep_01.png', 'js/sheet.js', 'js/fx.js', 'js/supporter.js', 'js/tutorial.js', 'js/accounts.js', 'js/brainsetup.js', 'js/brain.js', 'js/brain-worker.js', 'js/walk.js', 'js/capy.js', 'js/studyscene.js', 'js/world.js', 'js/music.js', 'js/safe.js', 'js/pay.js', 'img/icon-192.png', 'img/icon-512.png', 'img/icon-512-maskable.png', 'js/train.js', 'js/notecraft.js', 'js/notes.js',
  'js/rooms/home.js', 'js/rooms/study.js', 'js/rooms/solve.js', 'js/rooms/line.js', 'js/rooms/focus.js', 'js/rooms/cards.js', 'js/rooms/sources.js', 'js/rooms/exam.js', 'js/rooms/words.js', 'js/rooms/ranks.js', 'js/together.js', 'js/rooms/together.js', 'js/rooms/shop.js', 'js/rooms/log.js', 'js/boot.js'];

// cache: 'reload' skips the HTTP cache, so the shell is never a mix of old and new files
// each file once: one name listed twice makes addAll refuse the whole list, and then nothing works offline
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then(c => c.addAll([...new Set(SHELL)].map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  // Network first, but give up after 3 s so a weak connection still opens the app from the cache.
  const real = fetch(e.request, { cache: 'no-cache' });
  const net = new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('slow')), 3000);
    real.then(res => { clearTimeout(t); resolve(res); }, err => { clearTimeout(t); reject(err); });
  });
  e.respondWith(net.then(res => {
    if (res.ok && res.status === 200) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {})); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html').then(p => p || real) : real.catch(() => Response.error())) /* no copy yet: keep waiting for the network */)));
});
