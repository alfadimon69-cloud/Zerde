// Service worker «Зерде» (команда MB, задача MB-2): приложение открывается без сети.
// Версия подставляется при сборке — новая версия = новый кэш, старый удаляется.
const VERSION = '__VERSION__';
const CACHE = 'zerde-' + VERSION;
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('zerde-') && k !== CACHE && k !== 'zerde-fonts').map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Страница: сначала сеть (чтобы получить обновление), без сети — из кэша
  if (req.mode === 'navigate') {
    // only a good response of the app's own page may replace the cached copy (an error page must not)
    const isApp = url.origin === self.location.origin && /\/(index\.html)?$/.test(url.pathname);
    e.respondWith(fetch(req).then(r => {
      if (isApp && r.ok && r.type === 'basic') { const copy = r.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); }
      return r;
    }).catch(() => caches.match('./index.html').then(r => r || caches.match('./'))));
    return;
  }
  // Шрифты Google: из кэша, в фоне обновляем
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open('zerde-fonts').then(c => c.match(req).then(hit => {
      const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    })));
    return;
  }
  // Свои файлы: из кэша, иначе из сети
  if (url.origin === self.location.origin) {
    e.respondWith(caches.match(req, { ignoreSearch: false }).then(hit => hit || fetch(req)));
  }
});
