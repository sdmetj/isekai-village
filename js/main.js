// 부트 · 라우팅 · 상단바 · 탭 · 설정 · 스토리
import { G, newState, normalize } from './core/state.js';
import { loadSaved, saveNow, refreshTimers, offlineReward, readJSONFile, exportJSON, clearSaved } from './core/save.js';
import * as A from './core/actions.js';
import { setLang } from './data/i18n.js';
import {
  t, L, fmt, fmtInt, icon, $, el, bindActions, setRefresher, refreshUI, toast,
  openModal, closeModal, confirmBox, overlayOpen, UIState, wireArt, act, esc,
} from './ui/common.js';
import { renderVillage } from './ui/village.js';
import { renderAdventure } from './ui/adventure.js';
import { renderFellows } from './ui/fellows.js';
import { renderSummon } from './ui/summon.js';
import { isBattleOpen } from './ui/battle.js';

const TABS = [  { id: 'village', icon: 'home' },
  { id: 'adventure', icon: 'sword' },
  { id: 'fellows', icon: 'heart' },
  { id: 'summon', icon: 'star' },
];

/* ---------------- 부트 ---------------- */
let booted = false;
function boot() {
  if (booted) return;
  booted = true;
  const saved = loadSaved();
  G.s = saved || newState();
  setLang(G.s.lang);
  refreshTimers(G.s);

  const off = G.s.pendingOffline || offlineReward(G.s, A.income());
  if (off) G.s.pendingOffline = off;
  UIState.offline = G.s.pendingOffline || null;

  A.ensureUnlocks();
  A.checkAchievements();
  G.s.lastSeen = Date.now();

  bindActions();
  setRefresher(renderAll);
  renderAll();
  startLoop();
  saveNow();

  const splash = document.getElementById('splash');
  if (splash) setTimeout(() => splash.classList.add('hide'), 260);
  document.body.classList.remove('locked');

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

/* ---------------- 렌더 ---------------- */
function renderAll() {
  if (!G.s) return;
  const scr = document.getElementById('screen');
  const top = scr.scrollTop;
  const tab = UIState.tab;
  if (tab === 'village') renderVillage(scr);
  else if (tab === 'adventure') renderAdventure(scr);
  else if (tab === 'fellows') renderFellows(scr);
  else renderSummon(scr);
  scr.scrollTop = top;
  renderTopbar();
  renderTabbar();
  wireArt(document);
  drainEvents();
  if (!isBattleOpen() && !overlayOpen()) setTimeout(showPendingScene, 120);
}

function renderTopbar() {
  const bar = document.getElementById('topbar');
  if (!bar) return;
  const st = G.s;
  bar.innerHTML = `
    <div class="tb-top">
      <div class="tb-title"><span class="dot-live"></span>${esc(t('app.title'))}</div>
      <div class="tb-right">
        <button class="lang-btn" data-act="toggleLang">${st.lang === 'ja' ? '日本語' : '한국어'}</button>
        <button class="icon-btn" data-act="settings" aria-label="${esc(t('top.settings'))}">${icon('gear')}</button>
      </div>
    </div>
    <div class="tb-res">
      <span class="res gold">${icon('gold')}<b id="res-gold">${fmt(st.gold)}</b></span>
      <span class="res crystal">${icon('crystal')}<b id="res-crystal">${fmt(st.crystal)}</b></span>
      <span class="res ticket">${icon('ticket')}<b id="res-ticket">${fmt(st.ticket)}</b></span>
      <span class="res token">${icon('token')}<b id="res-token">${fmt(st.token)}</b></span>
      <span class="res">${icon('gold')}<b id="res-inc">${fmt(A.income())}</b><small>${t('common.perSec')}</small></span>
    </div>`;
}

function updateTopbar() {
  const st = G.s;
  const g = document.getElementById('res-gold');
  if (!g) { renderTopbar(); return; }
  g.textContent = fmt(st.gold);
  document.getElementById('res-crystal').textContent = fmt(st.crystal);
  document.getElementById('res-ticket').textContent = fmt(st.ticket);
  document.getElementById('res-token').textContent = fmt(st.token);
  document.getElementById('res-inc').textContent = fmt(A.income());
}

function renderTabbar() {
  const nav = document.getElementById('tabbar');
  if (!nav) return;
  nav.setAttribute('aria-label', t('nav.label'));
  document.title = t('app.title');
  nav.innerHTML = TABS.map((tb) => `
    <button class="tab ${UIState.tab === tb.id ? 'on' : ''}" data-act="tab" data-tab="${tb.id}">
      ${icon(tb.icon)}<span>${esc(t('tab.' + tb.id))}</span>
    </button>`).join('');
}

act('tab', (d) => {
  if (UIState.tab === d.tab) return;
  UIState.tab = d.tab;
  const scr = document.getElementById('screen');
  scr.scrollTop = 0;
  renderAll();
});

/* ---------------- 이벤트 → 토스트 ---------------- */
function drainEvents() {
  const evs = A.drainEvents();
  evs.slice(0, 3).forEach((e) => {
    if (e.type === 'achievement') toast(t('toast.newAchieve', { name: L(e.data.name) }), { icon: 'star' });
    else if (e.type === 'unlockBuilding') toast(t('toast.newBuilding', { name: L(e.data.name) }), { icon: 'cart' });
    else if (e.type === 'newFellow') toast(t('toast.newFellow', { name: L(e.data.name) }), { icon: 'heart' });
  });
}

/* ---------------- 스토리 ---------------- */
function showPendingScene() {
  if (!G.s || isBattleOpen() || overlayOpen()) return;
  const sc = A.sceneForProgress();
  if (!sc) return;
  A.markScene(sc.id);
  saveNow();
  openModal({
    title: '',
    cls: 'modal-story',
    body: `<div class="story-card">
      <div class="story-kicker">STORY</div>
      <div class="story-title">${esc(L(sc.title))}</div>
      <div class="story-body">${esc(L(sc.body))}</div>
      <div class="story-seal">${icon('star')}</div>
    </div>`,
    foot: `<button class="btn btn-primary wide" data-close="modal">${t('common.ok')}</button>`,
  });
}

/* ---------------- 설정 ---------------- */
function openSettings() {
  const st = G.s;
  openModal({
    title: t('set.title'),
    body: `
      <div class="settings">
        <div class="set-row">
          <span class="set-label">${t('set.lang')}</span>
          <div class="segbar slim" style="margin:0">
            <button class="seg ${st.lang === 'ko' ? 'on' : ''}" data-act="setLang" data-lang="ko">한국어</button>
            <button class="seg ${st.lang === 'ja' ? 'on' : ''}" data-act="setLang" data-lang="ja">日本語</button>
          </div>
        </div>
        <div class="set-label mt">${t('set.save')}</div>
        <p class="set-note">${esc(t('set.saveNote'))}</p>
        <div class="set-btns">
          <button class="btn btn-soft" data-act="export">${icon('book')} ${t('set.export')}</button>
          <button class="btn btn-soft" data-act="import">${icon('cart')} ${t('set.import')}</button>
        </div>
        <button class="btn btn-ghost wide" style="margin-top:7px" data-act="resetGame">${t('set.reset')}</button>
        <input type="file" id="importFile" accept="application/json,.json" hidden />
        <p class="fine">${esc(t('set.about'))}</p>
      </div>`,
    foot: `<button class="btn btn-ghost wide" data-close="modal">${t('common.close')}</button>`,
  });  const input = document.getElementById('importFile');
  if (input) {
    input.addEventListener('change', async () => {
      const file = input.files && input.files[0];
      if (!file) return;
      try {
        const s = await readJSONFile(file);
        G.s = s;
        setLang(s.lang);
        refreshTimers(G.s);
        A.ensureUnlocks();
        G.s.pendingOffline = null;
        UIState.offline = null;
        saveNow();
        closeModal();
        toast(t('set.imported'), { icon: 'check' });
        renderAll();
      } catch (e) {
        toast(t('set.importFail'), { kind: 'warn' });
      }
    });
  }
}

act('settings', openSettings);

act('setLang', (d) => {
  G.s.lang = d.lang === 'ja' ? 'ja' : 'ko';
  setLang(G.s.lang);
  saveNow();
  closeModal();
  renderAll();
});

act('toggleLang', () => {
  G.s.lang = G.s.lang === 'ja' ? 'ko' : 'ja';
  setLang(G.s.lang);
  saveNow();
  renderAll();
});

act('export', () => {
  exportJSON();
  toast(t('set.saved'), { icon: 'check' });
});

act('import', () => {
  const input = document.getElementById('importFile');
  if (input) input.click();
});

act('resetGame', async () => {
  const ok = await confirmBox({ title: t('set.reset'), body: t('set.resetBody'), ok: t('common.ok'), cancel: t('common.cancel') });
  if (!ok) { openSettings(); return; }
  clearSaved();
  G.s = newState();
  setLang(G.s.lang);
  A.ensureUnlocks();
  UIState.tab = 'village';
  UIState.offline = null;
  saveNow();
  closeModal();
  renderAll();
  toast(t('set.reset'), { icon: 'check' });
});

/* ---------------- 루프 ---------------- */
let lastTick = Date.now();

function startLoop() {
  setInterval(tick, 250);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      lastTick = Date.now();
      if (G.s) {
        refreshTimers(G.s);
        UIState.offline = G.s.pendingOffline || null;
        renderAll();
      }
    } else if (G.s) {
      saveNow();
    }
  });
  window.addEventListener('pagehide', () => { if (G.s) saveNow(); });
}

function tick() {
  if (!G.s) return;
  const now = Date.now();
  let dt = (now - lastTick) / 1000;
  lastTick = now;
  if (dt < 0) dt = 0;
  dt = Math.min(dt, 12 * 3600);

  if (refreshTimers(G.s)) renderAll();
  G.s.gold += A.income() * dt;
  updateTopbar();

  // 파견 카운트다운
  const rem = document.querySelectorAll('[data-remain]');
  if (rem.length) {
    rem.forEach((node) => {
      const left = Math.max(0, (Number(node.dataset.remain) - now) / 1000);
      node.textContent = t('adv.remain', { time: fmtTime(left) });
      if (left <= 0 && node.dataset.done !== '1') {
        node.dataset.done = '1';
        renderAll();
      }
    });
  }

  if (now - G.lastSave > 5000) saveNow();
}

document.addEventListener('DOMContentLoaded', () => { if (!booted) boot(); });
if (document.readyState !== 'loading') { if (!booted) boot(); }
