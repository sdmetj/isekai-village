/* 《이세계 영지》 v3 — 서비스 워커
   온라인일 때는 네트워크 우선 → 배포 직후 최신 코드가 바로 반영됩니다.
   오프라인이면 설치 시점에 받아둔 캐시로 실행됩니다. */
const CACHE = 'isekai-territory-v4.0.0-alpha';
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
  './js/data/buildings.js',
  './js/data/domain.js',
  './js/data/dungeons.js',
  './js/data/fellows.js',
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
  './assets/chars/adel.webp',
  './assets/chars/aria.webp',
  './assets/chars/arin.webp',
  './assets/chars/astrea.webp',
  './assets/chars/bell.webp',
  './assets/chars/chloe.webp',
  './assets/chars/doti.webp',
  './assets/chars/eunha.webp',
  './assets/chars/greta.webp',
  './assets/chars/hina.webp',
  './assets/chars/iseul.webp',
  './assets/chars/kanna.webp',
  './assets/chars/kaya.webp',
  './assets/chars/lize.webp',
  './assets/chars/luna.webp',
  './assets/chars/mio.webp',
  './assets/chars/moka.webp',
  './assets/chars/nadia.webp',
  './assets/chars/noa.webp',
  './assets/chars/ria.webp',
  './assets/chars/rosetta.webp',
  './assets/chars/rowen.webp',
  './assets/chars/ruta.webp',
  './assets/chars/sela.webp',
  './assets/chars/sera.webp',
  './assets/chars/seraphine.webp',
  './assets/chars/solsol.webp',
  './assets/chars/tomi.webp',
  './assets/chars/yena.webp',
  './assets/chars/yuri.webp',
  './assets/chibi/adel.webp',
  './assets/chibi/aria.webp',
  './assets/chibi/arin.webp',
  './assets/chibi/astrea.webp',
  './assets/chibi/bell.webp',
  './assets/chibi/chloe.webp',
  './assets/chibi/doti.webp',
  './assets/chibi/eunha.webp',
  './assets/chibi/greta.webp',
  './assets/chibi/hina.webp',
  './assets/chibi/iseul.webp',
  './assets/chibi/kanna.webp',
  './assets/chibi/kaya.webp',
  './assets/chibi/lize.webp',
  './assets/chibi/luna.webp',
  './assets/chibi/mio.webp',
  './assets/chibi/moka.webp',
  './assets/chibi/nadia.webp',
  './assets/chibi/noa.webp',
  './assets/chibi/ria.webp',
  './assets/chibi/rosetta.webp',
  './assets/chibi/rowen.webp',
  './assets/chibi/ruta.webp',
  './assets/chibi/sela.webp',
  './assets/chibi/sera.webp',
  './assets/chibi/seraphine.webp',
  './assets/chibi/solsol.webp',
  './assets/chibi/tomi.webp',
  './assets/chibi/yena.webp',
  './assets/chibi/yuri.webp',
  './assets/map/map_base.webp',
  './assets/map/map_pads_base.webp',
  './assets/map/map_pads_castle.webp',
  './assets/map/map_pads_wall.webp',
  './assets/map/map_castle.webp',
  './assets/map/map_wall.webp',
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
