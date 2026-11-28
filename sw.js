/* 이세계 마을 — 서비스 워커 (오프라인 플레이) */
const CACHE = 'isekai-village-v1';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/ui.css',
  './js/main.js',
  './js/data/buildings.js',
  './js/data/fellows.js',
  './js/data/stages.js',
  './js/data/dungeons.js',
  './js/data/quests.js',
  './js/data/i18n.js',
  './js/core/state.js',
  './js/core/save.js',
  './js/core/balance.js',
  './js/core/actions.js',
  './js/ui/common.js',
  './js/ui/sprites.js',
  './js/ui/village.js',
  './js/ui/adventure.js',
  './js/ui/battle.js',
  './js/ui/fellows.js',
  './js/ui/summon.js',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './assets/chars/ria.webp',
  './assets/chars/tomi.webp',
  './assets/chars/sera.webp',
  './assets/chars/doti.webp',
  './assets/chars/mio.webp',
  './assets/chars/kaya.webp',
  './assets/chars/luna.webp',
  './assets/chars/bell.webp',
  './assets/chars/greta.webp',
  './assets/chars/arin.webp',
  './assets/chars/noa.webp',
  './assets/chars/seraphine.webp',
  './assets/chars/rowen.webp',
  './assets/chars/iseul.webp',
  './assets/chars/adel.webp'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS)).catch(() => {}).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;

  // 화면(HTML)은 네트워크 우선 → 배포 직후에도 최신 화면
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
    );
    return;
  }

  // 그 외 자산은 캐시 우선 + 백그라운드 갱신
  e.respondWith(
    caches.match(req).then((cached) => {
      if (cached) {
        fetch(req).then((res) => {
          if (res && res.ok) caches.open(CACHE).then((c) => c.put(req, res));
        }).catch(() => {});
        return cached;
      }
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => cached);
    })
  );
});
