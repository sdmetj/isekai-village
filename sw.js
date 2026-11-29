/* 《이세계 영지》 v2 — 서비스 워커
   온라인일 때는 네트워크 우선 → 배포 직후 최신 코드가 바로 반영됩니다.
   오프라인이면 설치 시점에 받아둔 캐시로 실행됩니다. */
const CACHE = 'isekai-territory-v2.1.10';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/ui.css',
  './js/main.js',
  './js/audio.js',
  './js/data/buildings.js',
  './js/data/fellows.js',
  './js/data/stages.js',
  './js/data/dungeons.js',
  './js/data/quests.js',
  './js/data/domain.js',
  './js/data/i18n.js',
  './js/core/state.js',
  './js/core/save.js',
  './js/core/balance.js',
  './js/core/actions.js',
  './js/ui/common.js',
  './js/ui/sprites.js',
  './js/ui/map.js',
  './js/ui/domain.js',
  './js/ui/adventure.js',
  './js/ui/battle.js',
  './js/ui/fellows.js',
  './js/ui/summon.js',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './assets/map/map_base.webp',
  './assets/map/map_wall.webp',
  './assets/map/map_castle.webp',
  './assets/build/inn.webp',
  './assets/build/forge.webp',
  './assets/build/herbal.webp',
  './assets/build/magic.webp',
  './assets/build/guild.webp',
  './assets/build/onsen.webp',
  './assets/build/bakery.webp',
  './assets/build/weaver.webp',
  './assets/build/wall.webp',
  './assets/build/castle.webp',
  './assets/build/knights.webp',
  './assets/build/school.webp',
  './assets/build/barracks.webp',
  './assets/chibi/ria.webp',
  './assets/chibi/tomi.webp',
  './assets/chibi/sera.webp',
  './assets/chibi/doti.webp',
  './assets/chibi/mio.webp',
  './assets/chibi/kaya.webp',
  './assets/chibi/luna.webp',
  './assets/chibi/bell.webp',
  './assets/chibi/greta.webp',
  './assets/chibi/arin.webp',
  './assets/chibi/noa.webp',
  './assets/chibi/seraphine.webp',
  './assets/chibi/rowen.webp',
  './assets/chibi/iseul.webp',
  './assets/chibi/adel.webp',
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
  './assets/chars/adel.webp',
  './assets/mon/slime.webp',
  './assets/mon/mushroom.webp',
  './assets/mon/wolf.webp',
  './assets/mon/goblin.webp',
  './assets/mon/bat.webp',
  './assets/mon/spider.webp',
  './assets/mon/skeleton.webp',
  './assets/mon/imp.webp',
  './assets/mon/ghost.webp',
  './assets/mon/golem.webp',
  './assets/mon/wisp.webp',
  './assets/mon/wraith.webp',
  './assets/mon/dragon.webp'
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
