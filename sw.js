/* 《아스테리아 ASTERIA》 v5.0 — 서비스 워커
   온라인일 때는 네트워크 우선 → 배포 직후 최신 코드가 바로 반영됩니다.
   오프라인이면 설치 시점에 받아둔 캐시로 실행됩니다. */
const CACHE = 'asteria-v5.0';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/ui.css',
  './js/audio.js',
  './js/core/actions.js',
  './js/core/balance.js',
  './js/core/mods.js',
  './js/core/save.js',
  './js/core/state.js',
  './js/core/market.js',
  './js/core/research.js',
  './js/core/politics.js',
  './js/core/store.js',
  './js/core/relics.js',
  './js/core/abyss.js',
  './js/core/cycle.js',
  './js/core/imperial.js',
  './js/data/bonds.js',
  './js/data/dispatch.js',
  './js/data/policy.js',
  './js/data/market.js',
  './js/data/research.js',
  './js/data/relics.js',
  './js/data/store.js',
  './js/data/abyss.js',
  './js/data/episodes.js',
  './js/data/buildings.js',
  './js/data/domain.js',
  './js/data/dungeons.js',
  './js/data/fellows.js',
  './js/data/fellow_stories.js',
  './js/data/fellow_skills.js',
  './js/data/i18n.js',
  './js/data/kingdom.js',
  './js/data/map_plots.js',
  './js/data/quests.js',
  './js/data/stages.js',
  './js/main.js',
  './js/ui/adventure.js',
  './js/ui/battle.js',
  './js/ui/common.js',
  './js/ui/domain.js',
  './js/ui/empire.js',
  './js/ui/ending.js',
  './js/ui/fellows.js',
  './js/ui/map.js',
  './js/ui/sprites.js',
  './js/ui/summon.js',
  './js/ui/war.js',
  './assets/build/bakery.webp',
  './assets/build/barracks.webp',
  './assets/build/castle.webp',
  './assets/build/forge.webp',
  './assets/build/guild.webp',
  './assets/build/herbal.webp',
  './assets/build/inn.webp',
  './assets/build/knights.webp',
  './assets/build/magic.webp',
  './assets/build/onsen.webp',
  './assets/build/school.webp',
  './assets/build/wall.webp',
  './assets/build/weaver.webp',
  './assets/map/map_base.webp',
  './assets/map/map_pads_base.webp',
  './assets/map/map_pads_castle.webp',
  './assets/map/map_pads_wall.webp',
  './assets/map/map_castle.webp',
  './assets/map/map_wall.webp',
  './assets/map/continent.webp',
  './assets/mon/bat.webp',
  './assets/mon/dragon.webp',
  './assets/mon/ghost.webp',
  './assets/mon/goblin.webp',
  './assets/mon/golem.webp',
  './assets/mon/imp.webp',
  './assets/mon/mushroom.webp',
  './assets/mon/serpent.webp',
  './assets/mon/skeleton.webp',
  './assets/mon/slime.webp',
  './assets/mon/spider.webp',
  './assets/mon/treant.webp',
  './assets/mon/wisp.webp',
  './assets/mon/wolf.webp',
  './assets/mon/wraith.webp',
  './assets/unit/enemy_grunt.webp',
  './assets/unit/enemy_guard.webp',
  './assets/unit/infantry.webp',
  './assets/unit/knight.webp',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512-maskable.png',
  './icons/icon-512.png',
  './icons/icon.svg',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.allSettled(ASSETS.map((u) => c.add(u).catch((err) => { console.warn('[sw] precache 실패', u, err); throw err; }))))
      .then((results) => {
        const failed = results.filter((r) => r.status === 'rejected').length;
        if (failed) console.warn('[sw] precache 실패 ' + failed + '/' + ASSETS.length);
      })
      .catch(() => {})
      .then(() => self.skipWaiting())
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
