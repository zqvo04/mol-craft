const CACHE_NAME = 'mol-craft-shell-v9';
const APP_SHELL = [
  './', './index.html', './about.html', './offline.html', './manifest.webmanifest', './icons/mol-craft-icon.svg',
  './vendor/3Dmol-3.0.0.min.js', './src/boot.js', './src/theme.js', './src/config.js', './src/molecules.catalog.json',
  './src/app.js', './src/io.js', './src/uff.js', './src/model.js', './src/snap.js', './src/params.js',
  './src/presets.js', './src/geom.js', './src/share.js', './src/sketch2d.js', './src/catalog.js',
  './src/catalog.css', './src/learning.js', './src/menu-select.js',
  './src/stage-chem.js', './src/stage-engine.js', './src/stage-map.js', './src/stage-sources.js', './src/stage-ui.js', './src/stage-view.js', './src/stages.css',
  './src/stages/index.js', './src/stages/w01-shape.js', './src/stages/w02-alkanes.js',
  './src/stages/w03-alkenes.js', './src/stages/w04-aromatic.js', './src/stages/w05-stereo.js',
  './src/stages/w06-substitution.js', './src/stages/w07-alcohols.js', './src/stages/w08-carbonyl.js',
  './src/stages/w09-acids-amines.js', './src/stages/w10-spectroscopy.js', './src/stages/w11-life.js'
];

// 앱 모듈은 HTTP 캐시(max-age=600)에 남은 사본을 쓰지 않고 서버에 바뀌었는지 묻는다 — 옛 모듈과 새 모듈이 섞이면 앱이 시작하지 못한다.
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL.map((url) => new Request(url, { cache: 'no-cache' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  // 실패 응답(404·500)은 저장하지 않는다 — 저장하면 오프라인에서 그 오류가 되살아난다.
  const keep = (key, response) => {
    if (!response.ok) return response;
    const copy = response.clone();
    caches.open(CACHE_NAME).then((cache) => cache.put(key, copy));
    return response;
  };
  if (event.request.mode === 'navigate') {
    const isApp = /\/(index\.html)?$/.test(url.pathname); // 다른 문서가 앱 첫 화면 자리를 차지하지 않게 한다.
    event.respondWith(fetch(event.request, { cache: 'no-cache' }).then((response) => (isApp ? keep('./index.html', response) : response))
      .catch(() => caches.match(isApp ? './index.html' : event.request).then((response) => response || caches.match('./offline.html'))));
    return;
  }
  // HTML과 ES 모듈은 새 배포를 우선해 오래된 UI가 캐시에 고정되지 않게 한다.
  // 연결이 끊긴 경우에만 마지막으로 정상 응답한 셸을 사용한다.
  if (url.origin === self.location.origin && (url.pathname.endsWith('.html') || url.pathname.includes('/src/'))) {
    event.respondWith(fetch(event.request, { cache: 'no-cache' }).then((response) => keep(event.request, response))
      .catch(() => caches.match(event.request).then((response) => response || Response.error())));
    return;
  }
  event.respondWith(caches.match(event.request).then((cached) => cached || fetch(event.request)
    .then((response) => (url.origin === self.location.origin ? keep(event.request, response) : response))));
});
