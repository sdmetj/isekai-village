// 부트 · HUD · 탭 · 설정 · 이름 · 스토리 · 루프
import { G, newState } from './core/state.js?v=2.1.10';
import { loadSaved, saveNow, refreshTimers, offlineReward, readJSONFile, exportJSON, clearSaved } from './core/save.js?v=2.1.10';
import * as A from './core/actions.js?v=2.1.10';
import * as B from './core/balance.js?v=2.1.10';
import { setLang, lang, t, L } from './data/i18n.js?v=2.1.10';
import { BUILDINGS } from './data/buildings.js?v=2.1.10';
import {
  fmt, fmtInt, fmtTime, icon, esc, setRefresher, refreshUI, toast, openModal, closeModal,
  confirmBox, overlayOpen, UIState, act, $, rankEmblem, bindActions,
} from './ui/common.js?v=2.1.10';
import { renderVillage, stopMapLife, openBuildingSheet } from './ui/map.js?v=2.1.10';
import { renderAdventure } from './ui/adventure.js?v=2.1.10';
import { renderFellows } from './ui/fellows.js?v=2.1.10';
import { renderSummon } from './ui/summon.js?v=2.1.10';
import { isBattleOpen } from './ui/battle.js?v=2.1.10';
import { openDomain } from './ui/domain.js?v=2.1.10';
import { RANKS } from './data/domain.js?v=2.1.10';
import { setMuted, setBgmVolume, setSfxVolume, playBgm, armAudio, isMuted, sfx, audioState } from './audio.js?v=2.1.10';

window.__build = '2.1.10';
window.__audioState = audioState;

const TABS = [
  { id: 'village', icon: 'castle' },
  { id: 'adventure', icon: 'sword' },
  { id: 'fellows', icon: 'heart' },
  { id: 'summon', icon: 'sparkle' },
];

/* ---------------- 부트 ---------------- */
let booted = false;
let lastLang = null;
function boot() {
  if (booted) return;
  booted = true;
  const saved = loadSaved();
  G.s = saved || newState();
  if (!G.s.lordName) G.s.lordName = '';
  setLang(G.s.lang);
  refreshTimers(G.s);

  const off = G.s.pendingOffline || offlineReward(G.s, A.income());
  if (off) G.s.pendingOffline = off;
  UIState.offline = G.s.pendingOffline || null;

  A.ensureUnlocks();
  A.checkAchievements();
  G.s.lastSeen = Date.now();

  setMuted(!!G.s.sound.muted);
  setBgmVolume(G.s.sound.bgm);
  setSfxVolume(G.s.sound.sfx);
  bindActions();

  act('tab', (d) => {
    if (UIState.tab === d.tab) return;
    UIState.tab = d.tab;
    UIState.partyEdit = false;
    const scr = document.getElementById('screen');
    if (scr) scr.scrollTop = 0;
    renderAll();
  });

  act('settings', () => openSettings());
  act('toggleSound', () => {
    G.s.sound.muted = !G.s.sound.muted;
    setMuted(G.s.sound.muted);
    if (!G.s.sound.muted) sfx('click');
    saveNow();
    renderTopbar();
  });
  act('toggleLang', () => {
    G.s.lang = G.s.lang === 'ja' ? 'ko' : 'ja';
    setLang(G.s.lang);
    saveNow();
    renderAll();
  });
  act('editName', () => openNameModal(false));

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) setTimeout(showPendingScene, 450);
    const tab = e.target.closest('[data-tab]:not([data-act])');
    if (tab) {
      UIState.tab = tab.dataset.tab;
      renderAll();
    }
  });

  setRefresher(renderAll);
  renderAll();
  startLoop();
  saveNow();

  armAudio(() => (UIState.tab === 'adventure' ? 'adventure' : G.s.domain.castle && UIState.tab === 'village' ? 'castle' : 'village'));

  const splash = document.getElementById('splash');
  if (splash) setTimeout(() => { splash.classList.add('hide'); setTimeout(() => splash.remove(), 600); }, 300);
  document.body.classList.remove('locked');

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  if (!G.s.flags.named || !G.s.lordName) setTimeout(() => openNameModal(true), 420);
}

/* ---------------- 렌더 ---------------- */
function renderAll() {
  if (!G.s) return;
  const scr = document.getElementById('screen');
  if (!scr) return;
  const top = scr.scrollTop;
  const tab = UIState.tab;

  // 산책하는 동료들은 다시 그려도 그대로 이어지게 보존한다 (언어가 바뀌면 새로)
  const langChanged = lastLang !== G.s.lang;
  let oldWalk = document.getElementById('map-walkers');
  if (oldWalk) {
    oldWalk.remove();
    if (langChanged) oldWalk = null;
  }
  lastLang = G.s.lang;

  if (tab === 'village') renderVillage(scr, oldWalk);
  else if (tab === 'adventure') { stopMapLife(); renderAdventure(scr); }
  else if (tab === 'fellows') { stopMapLife(); renderFellows(scr); }
  else { stopMapLife(); renderSummon(scr); }

  if (tab === 'village' && oldWalk && document.getElementById('map-walkers')) {
    const holder = document.getElementById('map-walkers');
    if (holder !== oldWalk) holder.replaceWith(oldWalk);
  }

  scr.scrollTop = top;
  renderTopbar();
  renderTabbar();
  drainEvents();
  const bgm = tab === 'adventure' ? 'adventure' : (G.s.domain.castle && tab === 'village') ? 'castle' : 'village';
  playBgm(bgm);
  if (!isBattleOpen() && !overlayOpen()) setTimeout(showPendingScene, 150);
}

function territoryLevel() {
  let sum = 0;
  for (const b of Object.values(G.s.buildings)) sum += (b.lv || 0) + (b.staff || 0);
  return 1 + Math.floor(sum / 6);
}

function renderTopbar() {
  const bar = document.getElementById('topbar');
  if (!bar || !G.s) return;
  const st = G.s;
  const tier = B.rankTier(st);
  const rank = B.rankOf(st);
  bar.innerHTML = `
    <div class="hud-main">
      <button class="hud-emblem" data-act="openDomain" aria-label="${esc(t('dom.title'))}">
        ${rankEmblem(tier)}
        <span class="he-lv">Lv ${territoryLevel()}</span>
      </button>
      <button class="hud-title" data-act="editName">
        <small>${esc(L(rank.title))}${st.lordName ? ' · ' + esc(st.lordName) : ''}</small>
        <b>${esc(st.territory || L({ ko: '새벽빛 영지', ja: '暁の領地' }))}</b>
      </button>
      <div class="hud-btns">
        <button class="hud-btn" data-act="toggleSound" aria-label="${esc(t('top.sound'))}">${icon(st.sound.muted ? 'mute' : 'sound')}</button>
        <button class="hud-btn lang" data-act="toggleLang">${st.lang === 'ja' ? 'JP' : 'KR'}</button>
        <button class="hud-btn" data-act="settings" aria-label="${esc(t('top.settings'))}">${icon('gear')}</button>
      </div>
    </div>
    <div class="hud-res">
      <span class="res gold"><i>${icon('gold')}</i><b data-res="gold">${fmt(st.gold)}</b></span>
      <span class="res crystal"><i>${icon('crystal')}</i><b data-res="crystal">${fmt(st.crystal)}</b></span>
      <span class="res ticket"><i>${icon('ticket')}</i><b data-res="ticket">${fmt(st.ticket)}</b></span>
      <span class="res token"><i>${icon('token')}</i><b data-res="token">${fmt(st.token)}</b></span>
      <span class="res soldier"><i>${icon('soldier')}</i><b data-res="soldier">${fmt(st.domain.soldiers)}</b></span>
      <span class="res income"><i>${icon('clock')}</i><b data-res="income">${fmt(A.income())}</b><small>${t('common.perSec')}</small></span>
    </div>`;
}

function updateHUD() {
  const st = G.s;
  if (!st) return;
  const set = (k, v) => { const n = document.querySelector(`[data-res="${k}"]`); if (n) n.textContent = v; };
  set('gold', fmt(st.gold));
  set('crystal', fmt(st.crystal));
  set('ticket', fmt(st.ticket));
  set('token', fmt(st.token));
  set('soldier', fmt(st.domain.soldiers));
  set('income', fmt(A.income()));
}

function renderTabbar() {
  const nav = document.getElementById('tabbar');
  if (!nav || !G.s) return;
  nav.setAttribute('aria-label', t('nav.label'));
  document.title = `${L({ ko: '이세계 영지', ja: '異世界領地' })} · ${G.s.territory || ''}`;
  nav.innerHTML = TABS.map((tb) => `
    <button class="tab ${UIState.tab === tb.id ? 'on' : ''}" data-act="tab" data-tab="${tb.id}">
      <span class="tab-ic">${icon(tb.icon)}</span>
      <span class="tab-lb">${esc(t('tab.' + tb.id))}</span>
      ${tb.id === 'summon' && A.freeSummonReady() ? '<span class="tab-dot"></span>' : ''}
      ${tb.id === 'village' && A.questList().every((q) => q.done) && !G.s.quests.bonusClaimed ? '<span class="tab-dot"></span>' : ''}
    </button>`).join('');
}

/* ---------------- 이벤트 → 토스트 ---------------- */
function drainEvents() {
  const evs = A.drainEvents();
  evs.slice(0, 3).forEach((e) => {
    if (e.type === 'achievement') toast(t('toast.newAchieve', { name: L(e.data.name) }), { icon: 'star' });
    else if (e.type === 'unlockBuilding') toast(t('toast.newBuilding', { name: L(e.data.name) }), { icon: 'home' });
    else if (e.type === 'newFellow') toast(t('toast.newFellow', { name: L(e.data.name) }), { icon: 'heart' });
    else if (e.type === 'rankUp') toast(t('toast.rankUp', { rank: L(RANKS[1].name) }), { icon: 'crown' });
    else if (e.type === 'graduated') toast(t('toast.graduated'), { icon: 'book' });
  });
  if (G.s && G.s.domain.newGrad) {
    toast(t('toast.graduated'), { icon: 'book' });
    G.s.domain.newGrad = 0;
  }
}

/* ---------------- 이름 ---------------- */
function openNameModal(first) {
  const st = G.s;
  const body = `
    <div class="name-form">
      ${first ? `<p class="name-lead">${esc(t('start.body'))}</p>` : ''}
      <label class="field">
        <span>${esc(t('start.lord'))}</span>
        <input id="in-lord" maxlength="16" value="${esc(st.lordName || '')}" placeholder="${esc(L({ ko: '영주', ja: '領主' }))}" />
      </label>
      <label class="field">
        <span>${esc(t('start.territory'))}</span>
        <input id="in-terr" maxlength="18" value="${esc(st.territory || '')}" placeholder="${esc(L({ ko: '새벽빛 영지', ja: '暁の領地' }))}" />
      </label>
      <p class="fine">${esc(t('set.nameNote'))}</p>
    </div>`;
  const node = openModal({
    title: first ? t('start.title') : t('set.save'),
    body,
    cls: 'modal-name',
    dismissible: !first,
    foot: `<button class="btn btn-primary wide" id="name-ok">${esc(first ? t('start.go') : t('set.save'))}</button>`,
  });
  const ok = node.querySelector('#name-ok');
  const commit = () => {
    const lord = node.querySelector('#in-lord').value.trim();
    const terr = node.querySelector('#in-terr').value.trim();
    if (!lord && first) { node.querySelector('#in-lord').focus(); return; }
    A.setName(lord || L({ ko: '영주', ja: '領主' }), terr || L({ ko: '새벽빛 영지', ja: '暁の領地' }));
    saveNow();
    closeModal();
    sfx('level');
    renderAll();
    if (first) setTimeout(showPendingScene, 320);
    else toast(t('set.nameSaved'), { icon: 'check' });
  };
  ok.addEventListener('click', commit);
  node.querySelectorAll('input').forEach((inp) => {
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') commit(); });
  });
  setTimeout(() => { const i = node.querySelector('#in-lord'); if (i) i.focus(); }, 200);
}

/* ---------------- 스토리 ---------------- */
function showPendingScene() {
  if (!G.s || isBattleOpen() || overlayOpen()) return;
  const sc = A.sceneForProgress();
  if (!sc) return;
  A.markScene(sc.id);
  saveNow();
  const vars = {
    lord: G.s.lordName || L({ ko: '영주', ja: '領主' }),
    territory: G.s.territory || L({ ko: '새벽빛 영지', ja: '暁の領地' }),
  };
  const bodyText = L(sc.body).replace(/\{lord\}/g, vars.lord).replace(/\{territory\}/g, vars.territory);
  openModal({
    title: '',
    cls: 'modal-story',
    bare: true,
    body: `<div class="story-card">
      <div class="story-kicker">${esc(t('story.kicker'))}</div>
      <div class="story-title">${esc(L(sc.title))}</div>
      <div class="story-rule"></div>
      <div class="story-body">${bodyText.split('\n').map((ln) => `<p>${esc(ln)}</p>`).join('')}</div>
      <button class="btn btn-primary wide" data-close="modal">${esc(t('story.next'))}</button>
    </div>`,
  });
  sfx('open');
}

/* ---------------- 설정 ---------------- */
function openSettings() {
  const st = G.s;
  const body = `
    <div class="settings">
      <div class="set-block">
        <div class="set-name-row">
          <label class="field slim"><span>${esc(t('set.name'))}</span><input id="set-lord" maxlength="16" value="${esc(st.lordName || '')}" /></label>
          <label class="field slim"><span>${esc(t('set.territory'))}</span><input id="set-terr" maxlength="18" value="${esc(st.territory || '')}" /></label>
        </div>
        <button class="btn btn-soft sm" id="set-name-save">${esc(t('set.save'))}</button>
      </div>

      <div class="set-block">
        <div class="set-label">${esc(t('set.lang'))}</div>
        <div class="segbar slim">
          <button class="seg ${st.lang === 'ko' ? 'on' : ''}" data-act="setLang" data-language="ko">한국어</button>
          <button class="seg ${st.lang === 'ja' ? 'on' : ''}" data-act="setLang" data-language="ja">日本語</button>
        </div>
      </div>

      <div class="set-block">
        <div class="set-label">${esc(t('set.sound'))}</div>
        <div class="set-row">
          <span>${esc(t('set.mute'))}</span>
          <button class="switch ${st.sound.muted ? 'on' : ''}" data-act="setMute" aria-label="${esc(t('set.mute'))}"><i></i></button>
        </div>
        <div class="set-row">
          <span>${esc(t('set.bgm'))}</span>
          <input type="range" min="0" max="100" value="${Math.round(st.sound.bgm * 100)}" id="bgm-range" />
        </div>
        <div class="set-row">
          <span>${esc(t('set.sfx'))}</span>
          <input type="range" min="0" max="100" value="${Math.round(st.sound.sfx * 100)}" id="sfx-range" />
        </div>
      </div>

      <div class="set-block">
        <div class="set-label">${esc(t('set.data'))}</div>
        <p class="set-note">${esc(t('set.saveNote'))}</p>
        <div class="set-btns">
          <button class="btn btn-soft" data-act="export">${icon('book')} ${esc(t('set.export'))}</button>
          <button class="btn btn-soft" data-act="import">${icon('scroll')} ${esc(t('set.import'))}</button>
        </div>
        <button class="btn btn-ghost wide" data-act="resetGame">${esc(t('set.reset'))}</button>
        <input type="file" id="importFile" accept="application/json,.json" hidden />
      </div>

      <div class="set-block">
        <div class="set-label">${esc(t('set.test'))}</div>
        <p class="set-note">${esc(t('set.testNote'))}</p>
        <div class="set-btns">
          <button class="btn btn-ghost sm" data-act="devBoost">${esc(t('set.test'))}</button>
          <button class="btn btn-ghost sm" data-act="devAll">${esc(t('set.test2'))}</button>
        </div>
      </div>
      <p class="fine">${esc(t('set.about'))} · v2.0</p>
    </div>`;
  const node = openModal({ title: t('set.title'), body, cls: 'modal-tall' });

  node.querySelector('#set-name-save').addEventListener('click', () => {
    A.setName(node.querySelector('#set-lord').value, node.querySelector('#set-terr').value);
    saveNow();
    toast(t('set.nameSaved'), { icon: 'check' });
    renderAll();
  });
  const bgm = node.querySelector('#bgm-range');
  bgm.addEventListener('input', () => {
    G.s.sound.bgm = Number(bgm.value) / 100;
    setBgmVolume(G.s.sound.bgm);
    saveNow();
  });
  const sfxR = node.querySelector('#sfx-range');
  sfxR.addEventListener('change', () => sfx('click'));
  sfxR.addEventListener('input', () => {
    G.s.sound.sfx = Number(sfxR.value) / 100;
    setSfxVolume(G.s.sound.sfx);
    saveNow();
  });
  const input = node.querySelector('#importFile');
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

act('setLang', (d) => {
  const target = d.language || d.lang;
  G.s.lang = target === 'ja' ? 'ja' : 'ko';
  setLang(G.s.lang);
  saveNow();
  closeModal();
  renderAll();
});

act('setMute', () => {
  G.s.sound.muted = !G.s.sound.muted;
  setMuted(G.s.sound.muted);
  saveNow();
  openSettings();
});

act('export', () => {
  exportJSON();
  toast(t('set.saved'), { icon: 'check' });
});

act('import', () => {
  const input = document.getElementById('importFile');
  if (input) input.click();
});

act('devBoost', () => {
  G.s.gold += 1500000;
  G.s.crystal += 2500;
  G.s.ticket += 120;
  G.s.token += 20;
  saveNow();
  toast('+1.5M G · +2500 수정 · +120 소환권', { icon: 'gift' });
  renderAll();
});

act('devAll', async () => {
  const ok = await confirmBox({ title: t('set.test2'), body: L({ ko: '시설 8종을 Lv5로 열고 스테이지 21까지 진행합니다. 테스트용이고 되돌릴 수 없어요.', ja: '施設8種をLv5で開き、ステージ21まで進めます。テスト用で元に戻せません。' }), ok: t('common.ok'), cancel: t('common.cancel') });
  if (!ok) return;
  A.devOpenAll();
  saveNow();
  closeModal();
  toast(t('set.test2'), { icon: 'gift' });
  renderAll();
});

act('resetGame', async () => {
  const ok = await confirmBox({ title: t('set.reset'), body: t('set.resetBody'), ok: t('common.ok'), cancel: t('common.cancel') });
  if (!ok) return;
  clearSaved();
  G.s = newState();
  setLang(G.s.lang);
  A.ensureUnlocks();
  UIState.tab = 'village';
  UIState.offline = null;
  saveNow();
  closeModal();
  renderAll();
  openNameModal(true);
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

  if (refreshTimers(G.s)) { /* 날짜가 바뀌었거나 아이가 자랐다 */ }
  G.s.gold += A.income() * dt;
  updateHUD();

  const rem = document.querySelectorAll('[data-remain]');
  if (rem.length) {
    rem.forEach((node) => {
      const left = Math.max(0, (Number(node.dataset.remain) - now) / 1000);
      node.textContent = t('adv.remain', { time: fmtTime(left) });
      if (left <= 0 && node.dataset.done !== '1') {
        node.dataset.done = '1';
        refreshUI();
      }
    });
  }

  if (now - G.lastSave > 6000) saveNow();
}

document.addEventListener('DOMContentLoaded', () => { if (!booted) boot(); });
if (document.readyState !== 'loading') { if (!booted) boot(); }
