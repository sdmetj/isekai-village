// 부트 · HUD · 탭 · 설정 · 이름 · 스토리 · 루프
import { G, newState } from './core/state.js?v=4.0.0';
import { loadSaved, saveNow, refreshTimers, offlineReward, readJSONFile, exportJSON, clearSaved, pushBackup, maybeAutoBackup, importSummary, backupInfo } from './core/save.js?v=4.0.0';
import * as A from './core/actions.js?v=4.0.0';
import * as B from './core/balance.js?v=4.0.0';
import { setLang, lang, t, L, fillNames } from './data/i18n.js?v=4.0.0';
import { BUILDINGS } from './data/buildings.js?v=4.0.0';
import {
  fmt, fmtInt, fmtTime, icon, esc, setRefresher, refreshUI, toast, openModal, closeModal,
  confirmBox, overlayOpen, UIState, act, $, rankEmblem, bindActions,
} from './ui/common.js?v=4.0.0';
import { renderVillage, stopMapLife, openBuildingSheet, timePhase, takeWalkersRebuilt } from './ui/map.js?v=4.0.0';
import { renderAdventure } from './ui/adventure.js?v=4.0.0';
import { renderFellows } from './ui/fellows.js?v=4.0.0';
import { renderSummon } from './ui/summon.js?v=4.0.0';
import { isBattleOpen } from './ui/battle.js?v=4.0.0';
import { isWarOpen } from './ui/war.js?v=4.0.0';
import { openDomain, refreshDomainBody, checkSiegeAutoOpen } from './ui/domain.js?v=4.0.0';
import { imperialTick } from './core/imperial.js?v=4.0.0';
import { RANKS } from './data/domain.js?v=4.0.0';
import { RESEARCH_BY_ID } from './data/research.js?v=4.0.0';
import { KINGDOM_BY_ID } from './data/kingdom.js?v=4.0.0';
import { setMuted, setBgmVolume, setSfxVolume, playBgm, armAudio, isMuted, sfx, audioState } from './audio.js?v=4.0.0';

window.__build = '4.0.0';
window.__audioState = audioState;
// 디버그·QA용: 수익/전투/병력 집게 결과를 그대로 확인할 수 있게 노출한다
window.__mods = () => (G.s ? B.mods(G.s) : null);

const TABS = [
  { id: 'village', icon: 'castle' },
  { id: 'adventure', icon: 'sword' },
  { id: 'fellows', icon: 'heart' },
  { id: 'summon', icon: 'sparkle' },
];

/* ---------------- 부트 ---------------- */
function dropWalkers() {
  const w = document.getElementById('map-walkers');
  if (w) w.remove();
}

let booted = false;
let lastLang = null;
function boot() {
  if (booted) return;
  booted = true;
  // 마이그레이션 직전 자동 스냅샷 — v3 이하 저장본이면 반드시 백업을 남긴다
  let prevRaw = null;
  try { prevRaw = localStorage.getItem('isekai_territory_save_v2') || localStorage.getItem('isekai_village_save_v1'); } catch (e) { prevRaw = null; }
  let prevV = 0;
  try { prevV = prevRaw ? (JSON.parse(prevRaw).v || 0) : 0; } catch (e) { prevV = 0; }
  if (prevRaw && prevV < 4) pushBackup('migrate');
  else maybeAutoBackup();

  const saved = loadSaved();
  G.s = saved || newState();
  if (!G.s.lordName) G.s.lordName = '';
  setLang(G.s.lang);
  refreshTimers(G.s);

  const off = G.s.pendingOffline || offlineReward(G.s, A.income(), Date.now(), B.potionRate(G.s));
  if (off) G.s.pendingOffline = off;
  UIState.offline = G.s.pendingOffline || null;

  A.ensureUnlocks();
  A.checkFellowUnlocks();
  A.checkBondRewards();
  A.checkAchievements();
  imperialTick(G.s, Date.now());
  G.s.lastSeen = Date.now();

  setMuted(!!G.s.sound.muted);
  setBgmVolume(G.s.sound.bgm);
  setSfxVolume(G.s.sound.sfx);
  bindActions();

  act('tab', (d) => {
    if (UIState.tab === d.tab) return;
    sfx('page');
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

  if (tab === 'village' && takeWalkersRebuilt()) oldWalk = null;
  if (tab === 'village' && oldWalk && document.getElementById('map-walkers')) {
    const holder = document.getElementById('map-walkers');
    if (holder !== oldWalk) holder.replaceWith(oldWalk);
  }

  scr.scrollTop = top;
  renderTopbar();
  renderTabbar();
  drainEvents();
  playBgm(bgmKeyFor(tab));
  if (!isBattleOpen() && !isWarOpen() && !overlayOpen()) setTimeout(showPendingScene, 150);
}

let bgmPhase = null;
function bgmKeyFor(tab) {
  if (tab === 'adventure') return 'adventure';
  if (tab === 'village') {
    const p = timePhase();
    bgmPhase = p;
    if (p === 'night') return 'village_night';
    return G.s.domain.castle ? 'castle' : 'village';
  }
  return 'village';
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
        ${tier >= 3 ? `<span class="he-emp">${icon('crown')}</span>` : ''}
        <span class="he-lv">Lv ${territoryLevel()}</span>
      </button>
      <button class="hud-title" data-act="editName">
        <small>${esc(L(rank.title))}${st.lordName ? ' · ' + esc(st.lordName) : ''}</small>
        <b>${esc(st.territory || L({ ko: '새벽빛 영지', ja: '暁の領地' }))}</b>
      </button>
      <div class="hud-btns">
        <button class="hud-btn hud-shop" data-act="storeOpen" aria-label="${esc(L({ ko: '상점', ja: '商店' }))}">${icon('shop')}</button>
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
      <span class="res income" data-act="openIncome" role="button" tabindex="0"><i>${icon('clock')}</i><b data-res="income">${fmt(A.income())}</b><small>${t('common.perSec')}</small></span>
    </div>`;
}

function updateHUD() {
  const st = G.s;
  if (!st) return;
  const set = (k, v) => { document.querySelectorAll(`[data-res="${k}"]`).forEach((n) => { n.textContent = v; }); };
  set('gold', fmt(st.gold));
  set('crystal', fmt(st.crystal));
  set('ticket', fmt(st.ticket));
  set('token', fmt(st.token));
  set('crest', fmt(st.crest));
  set('potion', fmt(st.potion));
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
    else if (e.type === 'rankUp') {
      const idx = e.data && e.data.rank === 'emperor' ? 3 : e.data && e.data.rank === 'king' ? 2 : 1;
      toast(t('toast.rankUp', { rank: L(RANKS[idx].name) }), { icon: 'crown' });
    }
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
  if (!G.s || isBattleOpen() || isWarOpen() || overlayOpen()) return;
  const sc = A.sceneForProgress();
  if (!sc) return;
  A.markScene(sc.id);
  saveNow();
  const vars = {
    lord: G.s.lordName || L({ ko: '영주', ja: '領主' }),
    territory: G.s.territory || L({ ko: '새벽빛 영지', ja: '暁の領地' }),
  };
  const bodyText = fillNames(L(sc.body), vars);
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
        <div class="set-btns">
          <button class="btn btn-ghost sm" data-act="devLv30">${esc(L({ ko: '전 시설 Lv30', ja: '全施設Lv30' }))}</button>
          <button class="btn btn-ghost sm" data-act="devSteward">${esc(L({ ko: '성주 단계', ja: '城主段階' }))}</button>
          <button class="btn btn-ghost sm" data-act="devKing">${esc(L({ ko: '국왕 단계', ja: '国王段階' }))}</button>
        </div>
        <div class="set-btns">
          <button class="btn btn-ghost sm" data-act="devAscend">${esc(L({ ko: '각성 준비 (한계4·조각·금화)', ja: '覚醒準備（限界4・欠片・金貨）' }))}</button>
        </div>
      </div>
      <p class="fine">${esc(t('set.about'))} · v${esc(window.__build)}</p>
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
    input.value = '';
    if (!file) return;
    let parsed = null;
    try {
      parsed = await readJSONFile(file);
    } catch (e) {
      const msg = e && e.message === 'checksum' ? L({ ko: '파일이 손상되었습니다(체크섬 불일치). 기존 세이브는 그대로입니다.', ja: 'ファイルが壊れています（チェックサム不一致）。既存のセーブはそのままです。' }) : t('set.importFail');
      toast(msg, { kind: 'warn' });
      return;
    }
    const s = parsed.save;
    const sum = importSummary(s);
    const rankName = L({ ko: sum.rank, ja: sum.rank === '황제' ? '皇帝' : sum.rank === '국왕' ? '国王' : '領主' });
    const body = `${L({ ko: '이 세이브로 덮어쓸까요? 지금 세이브는 백업 슬롯에 먼저 보관합니다.', ja: 'このセーブで上書きしますか？今のセーブは先にバックアップ枠へ保管します。' })}

${L({ ko: '영지', ja: '領地' })}: ${sum.territory}${sum.lord ? ' · ' + sum.lord : ''}
${L({ ko: '계급', ja: '階級' })}: ${rankName}
${L({ ko: '동료', ja: '仲間' })}: ${sum.fellows}${L({ ko: '명', ja: '人' })}
${L({ ko: '스테이지', ja: 'ステージ' })}: ${sum.stage}
${L({ ko: '골드', ja: 'ゴールド' })}: ${fmt(sum.gold)}
${parsed.meta && parsed.meta.build ? `build: ${parsed.meta.build}` : ''}`;
    const ok = await confirmBox({
      title: L({ ko: '세이브 불러오기', ja: 'セーブ読み込み' }),
      body,
      ok: t('set.import'),
      cancel: t('common.cancel'),
    });
    if (!ok) return;
    pushBackup('import');       // 덮어쓰기 직전 스냅샷
    dropWalkers();
    G.s = s;
    setLang(s.lang);
    refreshTimers(G.s);
    A.ensureUnlocks();
    // 불러온 세이브도 부팅과 같은 조건 검사를 거친다 — 스테이지·인연으로 확정 획득하는
    // 동료가 다음 실행까지 비어 보이지 않게.
    A.checkFellowUnlocks();
    A.checkBondRewards();
    A.checkAchievements();
    G.s.pendingOffline = null;
    UIState.offline = null;
    saveNow();
    closeModal();
    toast(t('set.imported'), { icon: 'check' });
    renderAll();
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

act('devLv30', async () => {
  const ok = await confirmBox({ title: L({ ko: '테스트: 전 시설 Lv30', ja: 'テスト：全施設Lv30' }), body: L({ ko: '마을 8종을 전부 Lv30으로 올리고 골드·수정을 채웁니다. 성주 게이트 확인용이에요.', ja: '村8種をすべてLv30にし、ゴールド・水晶を補います。城主ゲートの確認用です。' }), ok: t('common.ok'), cancel: t('common.cancel') });
  if (!ok) return;
  A.devMaxBuildings();
  saveNow();
  closeModal();
  toast(L({ ko: '전 시설 Lv30', ja: '全施設Lv30' }), { icon: 'castle' });
  renderAll();
});

act('devSteward', async () => {
  const ok = await confirmBox({ title: L({ ko: '테스트: 성주 단계', ja: 'テスト：城主段階' }), body: L({ ko: '전 시설 Lv30 · 성벽 · 성 Lv10 · 기사단 Lv5 · 병사 120까지 맞춥니다.', ja: '全施設Lv30・城壁・城Lv10・騎士団Lv5・兵士120まで整えます。' }), ok: t('common.ok'), cancel: t('common.cancel') });
  if (!ok) return;
  A.devSteward();
  saveNow();
  closeModal();
  toast(L({ ko: '성주 단계 준비 완료', ja: '城主段階の準備完了' }), { icon: 'crown' });
  renderAll();
});

act('devKing', async () => {
  const ok = await confirmBox({ title: L({ ko: '테스트: 국왕 단계', ja: 'テスト：国王段階' }), body: L({ ko: '주변 영지 6곳 · 성 Lv10 · 기사단 Lv5를 채우고 국왕으로 즉위합니다. 대륙 전략전 테스트용이에요.', ja: '周辺領地6か所・城Lv10・騎士団Lv5を満たして国王に即位します。大陸戦略戦のテスト用です。' }), ok: t('common.ok'), cancel: t('common.cancel') });
  if (!ok) return;
  A.devKing();
  saveNow();
  closeModal();
  toast(L({ ko: '국왕 단계 준비 완료', ja: '国王段階の準備完了' }), { icon: 'crown' });
  renderAll();
});

act('devAscend', async () => {
  const ok = await confirmBox({ title: L({ ko: '테스트: 각성 준비', ja: 'テスト：覚醒準備' }), body: L({ ko: '동료 전원을 보유 상태로 만들고, 첫 동료를 한계돌파 4단계·조각 900·제국 금화 300으로 맞춥니다. 각성 확인용이에요.', ja: '仲間全員を所持状態にし、最初の仲間を限界突破4段階・欠片900・帝国金貨300にします。覚醒確認用です。' }), ok: t('common.ok'), cancel: t('common.cancel') });
  if (!ok) return;
  const r = A.devAscendReady();
  saveNow();
  closeModal();
  toast(r.ok ? L({ ko: '각성 준비 완료', ja: '覚醒準備完了' }) : L({ ko: '동료가 없어요', ja: '仲間がいません' }), { icon: 'star' });
  renderAll();
});

act('resetGame', async () => {
  const ok = await confirmBox({ title: t('set.reset'), body: t('set.resetBody'), ok: t('common.ok'), cancel: t('common.cancel') });
  if (!ok) return;
  clearSaved();
  dropWalkers();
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

let saveFailWarned = false;
function notifySaveFail() {
  if (saveFailWarned) return;
  saveFailWarned = true;
  const info = backupInfo();
  const ok = info.slots.filter((x) => x.ok).length;
  toast(L({ ko: `저장에 실패했습니다(용량 부족?). 백업 ${ok}개는 남아 있습니다.`, ja: `保存に失敗しました（容量不足？）。バックアップ${ok}件は残っています。` }), { kind: 'warn', icon: 'error', ms: 4200 });
}

/* ---------------- 루프 ---------------- */
let lastTick = Date.now();
let lastBgmCheck = 0;
let lastImperial = 0;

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

const campPhaseSeen = {};
function watchCampaigns() {
  if (!G.s) return;
  const now = Date.now();
  for (const c of G.s.domain.campaigns || []) {
    if (c.claimed) continue;
    const ph = now < c.arriveAt ? 'march' : now < c.endAt ? 'siege' : (c.win ? 'won' : 'lost');
    const prev = campPhaseSeen[c.id];
    const before = prev || 'none';
    if ((before === 'march' || before === 'siege') && (ph === 'won' || ph === 'lost')) {
      const k = KINGDOM_BY_ID[c.kingdom];
      if (k) toast(t('toast.campaignDone', { name: L(k.name) }), { icon: ph === 'won' ? 'crown' : 'shield' });
      refreshUI();
      refreshDomainBody();
      // 공성 종료 → 전략 전투 화면으로 즉시 진입
      if (!document.hidden) setTimeout(() => checkSiegeAutoOpen(), 220);
    }
    campPhaseSeen[c.id] = ph;
  }
}

function tick() {
  if (!G.s) return;
  const now = Date.now();
  let dt = (now - lastTick) / 1000;
  lastTick = now;
  if (dt < 0) dt = 0;
  dt = Math.min(dt, 12 * 3600);

  if (refreshTimers(G.s)) { /* 날짜가 바뀌었거나 아이가 자랐다 */ }
  watchCampaigns();
  if (now - lastImperial > 5000) {
    lastImperial = now;
    const ev = imperialTick(G.s, now);
    if (ev && ev.rebel && ev.rebel.pending) {
      toast(t('toast.rebel'), { kind: 'warn', icon: 'shield', ms: 4200 });
      sfx('error');
    }
    if (ev && ev.research) {
      const node = RESEARCH_BY_ID[ev.research];
      toast(t('toast.researchDone', { name: node ? L(node.name) : '' }), { icon: 'book' });
      saveNow();
      refreshUI();
    }
  }
  G.s.gold += A.income() * dt;
  A.syncUpkeep();

  // 약초점·마법상점이 만들어 내는 전투력 물약
  const potionRate = B.potionRate(G.s);
  if (potionRate > 0) {
    G.s.potionAcc = (G.s.potionAcc || 0) + potionRate * dt / 60;
    const made = Math.floor(G.s.potionAcc);
    if (made > 0) { G.s.potion += made; G.s.potionAcc -= made; }
  }
  updateHUD();
  if (UIState.tab === 'village' && now - (lastBgmCheck || 0) > 60000) {
    lastBgmCheck = now;
    const p = timePhase();
    if (p !== bgmPhase) {
      bgmPhase = p;
      playBgm(bgmKeyFor('village'));
    }
  }

  const rem = document.querySelectorAll('[data-remain]');
  if (rem.length) {
    rem.forEach((node) => {
      const left = Math.max(0, (Number(node.dataset.remain) - now) / 1000);
      node.textContent = t('adv.remain', { time: fmtTime(left) });
      if (left <= 0 && node.dataset.done !== '1') {
        node.dataset.done = '1';
        refreshUI();
        refreshDomainBody();
      }
    });
  }

  if (now - G.lastSave > 6000) {
    if (!saveNow()) notifySaveFail();
  }
}

document.addEventListener('DOMContentLoaded', () => { if (!booted) boot(); });
if (document.readyState !== 'loading') { if (!booted) boot(); }
