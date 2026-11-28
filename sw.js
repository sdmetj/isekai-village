/* 이세계 마을 — 서비스 워커 (오프라인 플레이)
   온라인일 때는 항상 네트워크 우선 → 배포 직후에도 최신 코드가 바로 반영됩니다.
   오프라인이면 설치 시점에 받아둔 캐시로 실행됩니다. */
const CACHE = 'isekai-village-v3';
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
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;

  e.respondWith(
    fetch(req, { cache: 'no-store' })
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then((r) => {
          if (r) return r;
          if (req.mode === 'navigate') return caches.match('./index.html');
          return null;
        })
      )
  );
});
