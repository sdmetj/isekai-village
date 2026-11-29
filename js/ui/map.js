// [영지] — 애니메 일러스트 맵 · 발판·foot 좌표계 · SD 동료 산책 · 낮/밤 · 말풍선
import { BUILDINGS, BUILDING_BY_ID } from '../data/buildings.js?v=4.0.0-rc1';
import { FELLOW_BY_ID } from '../data/fellows.js?v=4.0.0-rc1';
import * as B from '../core/balance.js?v=4.0.0-rc1';
import * as A from '../core/actions.js?v=4.0.0-rc1';
import { G } from '../core/state.js?v=4.0.0-rc1';
import { t, L, fmt, fmtInt, fmtTime, icon, act, ACT, esc, UIState, openModal, closeModal, toast, bar, refreshUI, openSheet, closeSheet } from './common.js?v=4.0.0-rc1';
import { fillNames } from '../data/i18n.js?v=4.0.0-rc1';
import { asset, buildingImg, chibiImg, rankEmblem } from './sprites.js?v=4.0.0-rc1';
import { sfx } from '../audio.js?v=4.0.0-rc1';
import {
  MAP_ART, BUILDING_ART_W, padOf, stageOf, zOfFoot, zOfPctY,
} from '../data/map_plots.js?v=4.0.0-rc1';

const s = () => G.s;

/* 아트 픽셀 → 캔버스 % (변환은 이 파일 한 곳에서만 한다) */
const ax = (v) => `${+(v / MAP_ART.w * 100).toFixed(3)}%`;
const ay = (v) => `${+(v / MAP_ART.h * 100).toFixed(3)}%`;
const aw = (v) => `${+(v / MAP_ART.w * 100).toFixed(3)}%`;
const ah = (v) => `${+(v / MAP_ART.h * 100).toFixed(3)}%`;

const WAYPOINTS = [
  { x: 50, y: 63 }, { x: 39, y: 58 }, { x: 61, y: 58 }, { x: 45, y: 69 },
  { x: 55, y: 69 }, { x: 33, y: 64 }, { x: 67, y: 64 }, { x: 50, y: 79 },
  { x: 31, y: 74 }, { x: 69, y: 74 }, { x: 50, y: 86 }, { x: 39, y: 83 },
  { x: 61, y: 83 }, { x: 33, y: 52 }, { x: 67, y: 52 },
  // 생활 동선 — 분수·성문·노점 앞
  { x: 44, y: 56 }, { x: 56, y: 56 }, { x: 50, y: 44 }, { x: 46, y: 60 }, { x: 54, y: 60 },
];

let bubbleTimer = null;
let walkerRebuilt = false;   // 이번 렌더에서 산책 인원을 새로 뽑았는가(보존본 교체 방지)
let walkTimer = null;
let phaseTimer = null;

export function stopMapLife() {
  if (bubbleTimer) { clearInterval(bubbleTimer); bubbleTimer = null; }
  if (walkTimer) { clearInterval(walkTimer); walkTimer = null; }
  if (phaseTimer) { clearInterval(phaseTimer); phaseTimer = null; }
}

function mapBgName() {
  return `map_${stageOf(s())}`;
}

/** 기기 시계 기준 낮/노을/밤 — 게임플레이 영향 0, 순수 분위기 */
export function timePhase(d = new Date()) {
  const h = d.getHours() + d.getMinutes() / 60;
  if (h >= 6 && h < 11) return 'morning';
  if (h >= 11 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'dusk';
  return 'night';
}

export function residentCount(st) {
  let staff = 0;
  for (const b of Object.values(st.buildings)) staff += b.staff || 0;
  return 18 + staff * 3 + Object.keys(st.fellows).length * 2 + B.builtCount(st) * 6;
}

export function renderVillage(root, preservedWalkers) {
  const st = s();
  const inc = A.income();
  const qs = A.questList();
  const qDone = qs.filter((q) => q.done).length;
  const ach = A.achievementList();
  const aDone = ach.filter((a) => a.done).length;
  const off = UIState.offline;
  const wall = A.wallStatus();
  const stage = stageOf(st);
  const bgSrc = asset(`assets/map/${mapBgName()}.webp`);
  const padsSrc = asset(`assets/map/map_pads_${stage}.webp`);
  const gateTop = stage === 'base' ? 30 : stage === 'wall' ? 40 : 42;

  root.innerHTML = `
  <section class="view view-map">
    <div class="map-stage" data-phase="${timePhase()}">
      <div class="map-canvas" id="map-canvas" data-stage="${stage}" style="background-image:url('${bgSrc}')">
        <div class="map-pads" style="background-image:url('${padsSrc}')"></div>
        <div class="map-buildings">
          ${BUILDINGS.map((def) => {
            const b = st.buildings[def.id];
            const built = b && b.lv > 0;
            const pad = padOf(stage, def.id);
            if (!pad) return '';
            const [fx, fy] = pad.foot;
            const [px, py, pw, ph] = pad.box;
            const z = zOfFoot(fy);
            const w = BUILDING_ART_W[def.id] || 190;
            if (!built) {
              const n = def.unlockStage;
              const label = `${Math.floor((n - 1) / 10) + 1}-${((n - 1) % 10) + 1}`;
              return `<button class="map-plot" style="left:${ax(px + pw / 2)};top:${ay(py + ph / 2)};width:${aw(pw * 0.7)};height:${ah(ph * 0.78)};z-index:${z}" data-act="plot" data-id="${def.id}" aria-label="${esc(L(def.name))}">
                <span class="plot-mark">${icon('lock')}</span>
                <span class="plot-hint">${label}</span>
                <span class="plot-name">${esc(L(def.name))}</span>
              </button>`;
            }
            return `<button class="map-bld" style="left:${ax(fx)};top:${ay(fy)};width:${aw(w)};z-index:${z}" data-act="bld" data-id="${def.id}" aria-label="${esc(L(def.name))} Lv ${b.lv}">
              ${buildingImg(def.art, 'mb-img')}
              <span class="mb-glow" aria-hidden="true"><i></i><i></i></span>
              <span class="mb-plate"><b>${esc(L(def.name))}</b><i>Lv ${b.lv}</i></span>
              ${b.fellow ? `<span class="mb-face">${chibiImg(b.fellow, 'mb-chibi')}</span>` : ''}
              ${b.assist ? `<span class="mb-face assist">${chibiImg(b.assist, 'mb-chibi')}</span>` : ''}
            </button>`;
          }).join('')}
          ${wall.built ? `
          <button class="map-gate" data-act="openDomain" data-tab="rank" style="top:${gateTop}%">
            <span class="gate-sign">${esc(t('village.gate'))}</span>
            <span class="gate-icon">${icon('shield')}</span>
          </button>` : ''}
        </div>
        <div class="map-walkers" id="map-walkers"></div>
        <div class="map-shade" aria-hidden="true"></div>
        <div class="map-air" aria-hidden="true">
          <i class="petal p1"></i><i class="petal p2"></i><i class="petal p3"></i><i class="petal p4"></i>
        </div>
      </div>

      <div class="map-stats">
        <span class="ms-chip">${icon('users')}<b>${fmt(residentCount(st))}</b><small>${L({ ko: '사람', ja: '人' })}</small></span>
        <span class="ms-chip income" data-act="openIncome" role="button" tabindex="0" aria-label="${esc(t('mods.title'))}">${icon('gold')}<b data-res="income">${fmt(inc)}</b><small>${t('common.perSec')}</small></span>
        <span class="ms-chip">${icon('soldier')}<b data-res="soldier">${fmt(st.domain.soldiers)}</b><small>${t('top.soldiers')}</small></span>
        <span class="ms-chip potion">${icon('potion')}<b data-res="potion">${fmt(st.potion)}</b><small>${L({ ko: '물약', ja: '薬' })}</small></span>
        <button class="ms-info" data-act="openDomain">${icon('flag')}<span>${esc(t('top.info'))}</span></button>
      </div>

      ${off ? `
      <div class="offline-card" data-open="0">
        <button class="oc-main" data-act="toggleOffline" data-silent="1" aria-expanded="false">
          ${icon('clock')}<b>${esc(t('village.offlineFor', { time: fmtTime(off.sec) }))}</b>
          <span class="oc-gain-mini">${icon('gold')}+${fmt(off.gold)}</span>
          <span class="oc-caret">${icon('chevron')}</span>
        </button>
        <div class="oc-body">
          <div class="oc-gain">${icon('gold')}<b>+${fmt(off.gold)}</b>${off.ticket ? `${icon('ticket')}<b>+${off.ticket}</b>` : ''}${off.crystal ? `${icon('crystal')}<b>+${off.crystal}</b>` : ''}${off.potions ? `${icon('potion')}<b>+${off.potions}</b>` : ''}</div>
          <button class="btn btn-primary sm" data-act="claimOffline">${esc(t('village.claim'))}</button>
        </div>
      </div>` : ''}

      ${!wall.built && wall.reqOk ? `
      <button class="wall-cta" data-act="openDomain" data-tab="rank">
        ${icon('castle')}<span>${esc(t('village.buildWall'))}</span>
      </button>` : ''}

      ${B.canKing(st) ? `
      <button class="wall-cta king-cta" data-act="openDomain" data-tab="rank">
        ${icon('crown')}<span>${esc(L({ ko: '국왕 즉위', ja: '国王即位' }))}</span>
      </button>` : ''}

      <div class="map-side">
        ${st.domain.king ? `<button class="side-btn" data-act="openDomain" data-tab="kingdom">
          ${icon('globe')}<b>${A.kingdomBonusNow().count}/8</b>
        </button>` : ''}
        <button class="side-btn ${qs.every((q) => q.done) && !st.quests.bonusClaimed ? 'dot' : ''}" data-act="openQuests">
          ${icon('scroll')}<b>${qDone}/${qs.length}</b>
        </button>
        <button class="side-btn" data-act="openAchievements">
          ${icon('star')}<b>${aDone}/${ach.length}</b>
        </button>
      </div>
      <div class="map-hint" ${off ? 'style="display:none"' : ''}>${esc(t('village.tapHint'))}</div>
    </div>
  </section>`;

  startWalkers(preservedWalkers);
  fitMapCanvas();
  requestAnimationFrame(fitMapCanvas);
  setTimeout(fitMapCanvas, 80);
  setTimeout(fitMapCanvas, 350);
  startPhaseWatch();
  if (!fitBound) {
    fitBound = true;
    window.addEventListener('resize', fitMapCanvas);
    window.addEventListener('orientationchange', () => setTimeout(fitMapCanvas, 120));
    if (window.ResizeObserver) {
      const stageEl = document.querySelector('.map-stage');
      if (stageEl) new ResizeObserver(() => fitMapCanvas()).observe(stageEl);
    }
  }
}

/** 시간대가 바뀌면 data-phase만 갈아 끼운다(전체 다시 그리지 않음) */
function startPhaseWatch() {
  if (phaseTimer) clearInterval(phaseTimer);
  phaseTimer = setInterval(() => {
    const el = document.querySelector('.map-stage');
    if (!el) return;
    const p = timePhase();
    if (el.dataset.phase !== p) el.dataset.phase = p;
  }, 60 * 1000);
}

let fitBound = false;

/** 맵 그림(960:1440 = 2:3)을 비율 그대로 화면 안에 맞춘다 — % 좌표가 아트 픽셀과 1:1 */
export function fitMapCanvas() {
  const stage = document.querySelector('.map-stage');
  const canvas = document.getElementById('map-canvas');
  if (!stage || !canvas) return;
  const W = stage.clientWidth;
  const H = stage.clientHeight;
  if (!W || !H) return;
  const k = Math.min(W / MAP_ART.w, H / MAP_ART.h);
  const w = k * MAP_ART.w;
  const h = k * MAP_ART.h;
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  canvas.style.left = (W - w) / 2 + 'px';
  canvas.style.top = (H - h) / 2 + 'px';
}

/* ---------------- 산책하는 동료들 ---------------- */
function ownedList() {
  const st = s();
  return Object.keys(st.fellows).map((id) => ({ id, def: FELLOW_BY_ID[id], f: st.fellows[id] })).filter((x) => x.def);
}

/** 광장에 동시에 나오는 치비 수 — 계급별 4/5/6/8 (§3.6) */
export function walkerTarget(st = s()) {
  const tier = B.rankTier(st);
  return [4, 5, 6, 8][Math.max(0, Math.min(3, tier))];
}

function walkerZ(node) {
  const y = parseFloat(node.style.top) || 50;
  return zOfPctY(y);
}

export function takeWalkersRebuilt() {
  const v = walkerRebuilt;
  walkerRebuilt = false;
  return v;
}

function startWalkers(preserved) {
  stopMapLife();
  let holder = document.getElementById('map-walkers');
  if (!holder) return;
  let fresh = true;
  const pool = ownedList();
  if (!pool.length) return;
  // 계급이 올라 인원이 달라지면 산책 인원을 새로 뽑는다
  const want = Math.min(walkerTarget(), pool.length);
  const kept = preserved ? preserved.querySelectorAll('.walker').length : 0;
  if (preserved && kept && kept === want) {
    holder.replaceWith(preserved);
    holder = preserved;
    fresh = false;
  }

  if (fresh) {
    walkerRebuilt = true;
    const shuffled = pool.slice().sort(() => Math.random() - 0.5);
    const picked = shuffled.slice(0, Math.min(want, shuffled.length));
    holder.innerHTML = picked.map(({ id, def }) => `
      <div class="walker" data-fid="${id}">
        <span class="w-bubble" data-bubble></span>
        <span class="w-body">${chibiImg(id)}</span>
        <span class="w-tag">${esc(L(def.name))}</span>
      </div>`).join('');
  }

  const nodes = Array.from(holder.querySelectorAll('.walker'));
  if (fresh) {
    const starts = [
      { x: 50, y: 63 }, { x: 33, y: 64 }, { x: 67, y: 64 }, { x: 50, y: 79 },
      { x: 31, y: 74 }, { x: 69, y: 74 }, { x: 39, y: 58 }, { x: 61, y: 58 },
    ];
    nodes.forEach((node, i) => {
      const start = starts[i % starts.length];
      node.style.left = start.x + '%';
      node.style.top = start.y + '%';
      node.style.zIndex = String(zOfPctY(start.y));
      node.style.opacity = '0';
      setTimeout(() => { node.style.opacity = '1'; }, 80 + i * 120);
    });
  }

  const posOf = (n) => ({ x: parseFloat(n.style.left) || 50, y: parseFloat(n.style.top) || 70 });

  const move = (node) => {
    if (node.dataset.greet === '1') return;
    const others = nodes.filter((n) => n !== node && n.isConnected).map(posOf);
    let wp = null;
    for (let i = 0; i < 8; i++) {
      const cand = WAYPOINTS[Math.floor(Math.random() * WAYPOINTS.length)];
      const clash = others.some((o) => Math.abs(o.x - cand.x) < 11 && Math.abs(o.y - cand.y) < 7);
      if (!clash) { wp = cand; break; }
    }
    if (!wp) wp = WAYPOINTS[Math.floor(Math.random() * WAYPOINTS.length)];
    const curX = parseFloat(node.style.left) || 50;
    const dur = 3800 + Math.random() * 3200;
    node.style.transitionDuration = (dur / 1000).toFixed(2) + 's';
    node.style.left = wp.x + '%';
    node.style.top = wp.y + '%';
    node.style.zIndex = String(zOfPctY(wp.y));   // foot y 기준 z정렬
    node.classList.toggle('flip', wp.x < curX);
    node.classList.add('walking');
    setTimeout(() => node.classList.remove('walking'), dur * 0.85);
  };

  /* 마주침 인사 — 두 치비가 가까워지면 1.6초 멈추고 서로를 본다 */
  const bubbleLine = (n) => {
    const def = FELLOW_BY_ID[n.dataset.fid];
    if (!def) return '';
    const lines = def.lines[G.s.lang === 'ja' ? 'ja' : 'ko'] || def.lines.ko;
    const raw = lines[Math.floor(Math.random() * lines.length)] || '';
    return fillNames(raw, { lord: G.s.lordName || L({ ko: '영주', ja: '領主' }), territory: G.s.territory || '' });
  };
  const greetCheck = () => {
    if (document.hidden) return;
    const live = nodes.filter((n) => n.isConnected && n.dataset.greet !== '1');
    for (let i = 0; i < live.length; i++) {
      for (let j = i + 1; j < live.length; j++) {
        const a = live[i], b = live[j];
        const pa = posOf(a), pb = posOf(b);
        if (Math.abs(pa.x - pb.x) < 7 && Math.abs(pa.y - pb.y) < 5) {
          pairGreet(a, b);
          return;
        }
      }
    }
  };
  const pairGreet = (a, b) => {
    [a, b].forEach((n) => {
      n.dataset.greet = '1';
      n.classList.remove('walking');
      n.classList.add('greeting');
      n.style.transitionDuration = '0.4s';
    });
    const ax0 = parseFloat(a.style.left) || 50;
    const bx0 = parseFloat(b.style.left) || 50;
    a.classList.toggle('flip', bx0 < ax0);
    b.classList.toggle('flip', ax0 < bx0);
    const sayOne = (n, delay) => setTimeout(() => {
      if (!n.isConnected) return;
      const bub = n.querySelector('[data-bubble]');
      if (!bub) return;
      bub.textContent = bubbleLine(n);
      bub.classList.add('on');
      n.classList.add('talking');
      setTimeout(() => { bub.classList.remove('on'); n.classList.remove('talking'); }, 2000);
    }, delay);
    sayOne(a, 120);
    sayOne(b, 1700);
    setTimeout(() => {
      [a, b].forEach((n) => {
        n.dataset.greet = '0';
        n.classList.remove('greeting');
      });
    }, 3200);
  };

  nodes.forEach((n) => { setTimeout(() => move(n), 400 + Math.random() * 1600); });
  walkTimer = setInterval(() => {
    if (document.hidden) return;
    greetCheck();
    const live = nodes.filter((n) => n.isConnected);
    const node = live[Math.floor(Math.random() * live.length)];
    if (node) move(node);
  }, 2600);

  // 말풍선
  const say = () => {
    if (document.hidden) return;
    const live = nodes.filter((n) => n.isConnected);
    if (!live.length) return;
    const node = live[Math.floor(Math.random() * live.length)];
    const bubble = node.querySelector('[data-bubble]');
    if (!bubble) return;
    nodes.forEach((n) => {
      const bb = n.querySelector('[data-bubble]');
      if (bb && bb !== bubble) { bb.classList.remove('on'); bb.textContent = ''; }
      n.classList.remove('talking');
    });
    bubble.textContent = bubbleLine(node);
    bubble.classList.add('on');
    node.classList.add('talking');
    setTimeout(() => { bubble.classList.remove('on'); node.classList.remove('talking'); }, 4200);
  };
  setTimeout(say, 1800);
  bubbleTimer = setInterval(say, 7000);

  if (fresh) {
    holder.addEventListener('click', (e) => {
      const node = e.target.closest('.walker');
      if (!node) return;
      const id = node.dataset.fid;
      if (id && ACT.fellow) ACT.fellow({ id });
    });
  }
}

/* ---------------- 건물 시트 ---------------- */
export function openBuildingSheet(id) {
  const def = BUILDING_BY_ID[id];
  const st = s();
  const b = st.buildings[id];
  if (!def || !b || !b.lv) return;
  UIState.sheetBuilding = id;
  const inc = B.buildingIncome(st, id);
  const maxed = b.lv >= B.BUILDING_MAX_LV;
  const cost = maxed ? 0 : B.buildingUpgradeCost(def, b.lv);
  let nextInc = inc;
  if (!maxed) {
    const save = b.lv;
    b.lv = save + 1;
    nextInc = B.buildingIncome(st, id);
    b.lv = save;
  }
  const staffCap = (b.staff || 0) >= B.STAFF_MAX;
  const staffCost = staffCap ? 0 : B.staffCost(def, b.staff || 0);
  const assigned = b.fellow ? FELLOW_BY_ID[b.fellow] : null;
  const assignedF = b.fellow ? st.fellows[b.fellow] : null;
  const bonus = assigned && assignedF ? B.placementBonusPct(assignedF, assigned, def.el) : 0;
  const match = assigned && assigned.el === def.el;
  const gradB = B.gradBonusOf(st, id);
  const grads = (st.domain.students || []).filter((c) => c.grad && c.assigned === id);
  const assistOpen = A.assistOpen(st);
  const assist = A.assistInfo(id);
  const assistCands = assistOpen ? A.assistCandidates(id) : [];
  // 주임 후보는 배치 보너스 높은 순 12명만 — 100명 전원을 늘어놓지 않는다
  const allChief = Object.keys(st.fellows)
    .map((fid) => FELLOW_BY_ID[fid])
    .filter((fd) => fd && fd.id !== b.fellow)
    .map((fd) => ({ fdef: fd, f: st.fellows[fd.id], bn: B.placementBonusPct(st.fellows[fd.id], fd, def.el) }))
    .sort((x, y) => y.bn - x.bn);
  const allChiefCount = allChief.length;
  const chiefCands = allChief.slice(0, 12);

  const body = `
    <div class="bld-sheet">
      <div class="bld-hero">
        <div class="bh-art">${buildingImg(def.art)}</div>
        <div class="bh-info">
          <div class="bh-name">${esc(L(def.name))}</div>
          <div class="bh-tags"><span class="lvl-chip">Lv ${b.lv}</span><span class="el-chip" style="--ec:${B.ELEMENT_META[def.el].color}">${esc(L(B.ELEMENT_META[def.el].name))}</span></div>
          <p class="bh-desc">${esc(L(def.desc))}</p>
        </div>
      </div>

      ${(id === 'herbal' || id === 'magic') ? `<div class="potion-note">${icon('potion')} ${esc(L({ ko: '전투력 물약', ja: '戦力の薬' }))} +${(B.potionRate(st)).toFixed(2)}${esc(L({ ko: '/분', ja: '/分' }))}</div>` : ''}
      <div class="stat-grid">
        <div class="stat"><span>${t('bld.income')}</span><b>${fmt(inc)}${t('common.perSec')}</b></div>
        <div class="stat"><span>${t('bld.next')}</span><b>${maxed ? '—' : `${fmt(nextInc)}${t('common.perSec')}`}</b></div>
        <div class="stat"><span>${t('bld.staffBonus')}</span><b>+${Math.round(0.035 * (b.staff || 0) * 100)}%</b></div>
        <div class="stat"><span>${t('bld.bonus')}</span><b>${assigned ? `+${Math.round(bonus * 100)}%` : '—'}</b></div>
      </div>

      <button class="btn btn-primary wide btn-lg ${st.gold < cost ? 'is-disabled' : ''}" data-act="upgrade" data-id="${id}" ${maxed ? 'disabled' : ''}>
        ${maxed ? esc(t('bld.maxlv')) : `<span>${esc(t('bld.upgrade'))} · Lv ${b.lv + 1}</span><small>${icon('gold')}${fmt(Math.ceil(cost))}</small>`}
      </button>
      <button class="btn btn-soft wide" data-act="upgrade10" data-id="${id}" ${maxed ? 'disabled' : ''}>
        ${esc(L({ ko: '10번 한꺼번에', ja: '10回まとめて' }))}
        <small>${maxed ? '—' : `${icon('gold')}${fmt(Math.ceil([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].reduce((sum, k) => sum + (b.lv + k - 1 < B.BUILDING_MAX_LV ? B.buildingUpgradeCost(def, b.lv + k - 1) : 0), 0)))}`}</small>
      </button>

      <div class="sec-row">
        <div class="sec-label">${t('bld.staff')} <b>${b.staff || 0}/${B.STAFF_MAX}</b></div>
        <button class="btn btn-soft sm ${staffCap || st.gold < staffCost ? 'is-disabled' : ''}" data-act="hire" data-id="${id}" ${staffCap ? 'disabled' : ''}>
          ${staffCap ? esc(t('village.staffMax')) : `${esc(t('bld.hire'))} · ${fmtInt(staffCost)} G`}
        </button>
      </div>

      <div class="sec-label mt">${t('bld.fellow')}</div>
      <div class="assign-list">
        ${assigned ? `
          <div class="assign-row on">
            <span class="assign-mini">${chibiImg(assigned.id)}</span>
            <div class="assign-body">
              <div class="assign-name">${esc(L(assigned.name))} <span class="assign-lv">Lv ${assignedF.lv}</span></div>
              <div class="assign-meta ${match ? 'mt' : 'ms'}">${match ? esc(t('bld.match')) : esc(t('bld.mismatch'))} · +${Math.round(bonus * 100)}%</div>
            </div>
            <button class="btn btn-ghost sm" data-act="unassign" data-id="${id}">${esc(t('bld.remove'))}</button>
          </div>` : `<div class="assign-empty">${esc(t('bld.fellowEmpty'))}</div>`}

      </div>

      <div class="sec-label mt">${esc(t('bld.assist'))} ${assist ? `<b>+${Math.round(assist.pct * 100)}%</b>` : ''}</div>
      ${assistOpen ? `
        ${assist && assist.def ? `
        <div class="assign-row on assist">
          <span class="assign-mini">${chibiImg(assist.def.id)}</span>
          <div class="assign-body">
            <div class="assign-name">${esc(L(assist.def.name))} <span class="assign-lv">Lv ${assist.f.lv}</span></div>
            <div class="assign-meta ${assist.diff ? 'mt' : assist.same ? 'ms' : ''}">${esc(assist.diff ? t('bld.assistDiff') : assist.same ? t('bld.assistSame') : t('bld.assistNote'))} · +${Math.round(assist.pct * 100)}%</div>
          </div>
          <button class="btn btn-ghost sm" data-act="unassist" data-id="${id}">${esc(t('bld.remove'))}</button>
        </div>` : `<div class="assign-empty">${esc(t('bld.assistEmpty'))}</div>`}
        <div class="assist-picks">
          ${assistCands.filter((c) => c.free && (!assist.def || c.def.id !== assist.def.id)).slice(0, 12).map((c) => `
            <button class="assign-pick" data-act="assist" data-id="${id}" data-fid="${c.def.id}">
              <span class="pick-dot" style="--ec:${B.ELEMENT_META[c.def.el].color}"></span>
              <span class="pick-name">${esc(L(c.def.name))}</span>
              <span class="pick-lv">Lv ${c.f.lv}</span>
              <span class="pick-bonus ${c.same ? '' : 'on'}">+${Math.round(c.pct * 100)}%</span>
            </button>`).join('')}
        </div>
        <div class="fac-note">${esc(t('bld.assistNote'))}</div>`
        : `<div class="fac-note">${icon('lock')} ${esc(t('bld.assistLock'))}</div>`}

      <div class="sec-label mt">${esc(t('bld.chiefCands'))} <small>${esc(L({ ko: '보너스 높은 순', ja: 'ボーナスの高い順' }))}</small></div>
      <div class="assign-list">
        ${chiefCands.map(({ fdef, f, bn }) => {
          const mt = fdef.el === def.el;
          return `<button class="assign-pick" data-act="assign" data-id="${id}" data-fid="${fdef.id}">
            <span class="pick-dot" style="--ec:${B.ELEMENT_META[fdef.el].color}"></span>
            <span class="pick-name">${esc(L(fdef.name))}</span>
            <span class="pick-lv">Lv ${f.lv}</span>
            <span class="pick-bonus ${mt ? 'on' : ''}">+${Math.round(bn * 100)}%</span>
          </button>`;
        }).join('')}
        ${allChiefCount > chiefCands.length
          ? `<div class="assign-more">${esc(L({ ko: `보너스 높은 ${chiefCands.length}명만 보여요 (전체 ${allChiefCount}명)`, ja: `ボーナスの高い${chiefCands.length}人だけ表示（全${allChiefCount}人）` }))}</div>`
          : ''}
      </div>

      ${gradB > 0 ? `<div class="grad-note">${icon('book')} ${esc(t('bld.gradBonus'))} +${Math.round(gradB * 100)}%${grads.map((c) => ` · ${esc(c.name ? L(c.name) : '')}`).join('')}</div>` : ''}
      <div class="sheet-close"><button class="btn btn-ghost wide" data-close="sheet">${esc(t('common.close'))}</button></div>
    </div>`;

  openSheet(body);
}

/* ---------------- 오늘의 의뢰 · 업적 ---------------- */
export function showQuests() {
  const list = A.questList();
  const allDone = list.every((q) => q.done);
  const st = s();
  const body = `
    <div class="q-list">
      ${list.map((q) => `
        <div class="q-row ${q.done ? 'done' : ''}">
          <div class="q-check">${q.done ? icon('check') : ''}</div>
          <div class="q-body">
            <div class="q-name">${esc(L(q.name))}</div>
            <div class="q-prog">${bar(q.value / q.goal)}<span>${q.value}/${q.goal}</span></div>
          </div>
          ${q.claimed
            ? `<span class="q-claimed">${esc(t('adv.done'))}</span>`
            : `<button class="btn btn-soft sm ${q.done ? '' : 'is-disabled'}" data-act="claimQuest" data-id="${q.id}">${esc(t('village.claim'))}</button>`}
        </div>`).join('')}
      <div class="q-bonus">
        <div>
          <div class="q-name">${esc(t('adv.claimAll'))}</div>
          <div class="q-sub">${icon('ticket')} 2 · ${icon('crystal')} 30</div>
        </div>
        ${st.quests.bonusClaimed
          ? `<span class="q-claimed">${esc(t('adv.done'))}</span>`
          : `<button class="btn btn-primary sm ${allDone ? '' : 'is-disabled'}" data-act="claimBonus">${esc(t('village.claim'))}</button>`}
      </div>
    </div>`;
  openModal({ title: t('adv.quests'), sub: `${list.filter((q) => q.done).length}/${list.length}`, body });
}

export function showAchievements() {
  const list = A.achievementList();
  const done = list.filter((a) => a.done).length;
  const body = `<div class="ach-list">
    ${list.map((a) => `
      <div class="ach-row ${a.done ? 'done' : ''}">
        <div class="ach-mark">${a.done ? icon('check') : ''}</div>
        <div class="ach-body">
          <div class="ach-name">${esc(L(a.name))}</div>
          <div class="ach-desc">${esc(L(a.desc))}</div>
          ${a.done ? '' : `<div class="ach-prog">${bar(a.value / a.goal)}<span>${fmt(a.value)}/${fmt(a.goal)}</span></div>`}
        </div>
        <div class="ach-rw">${['gold', 'crystal', 'ticket', 'token'].filter((k) => a.reward[k]).map((k) => `${icon(k)}<b>${a.reward[k]}</b>`).join('')}</div>
      </div>`).join('')}
  </div>`;
  openModal({ title: t('adv.achievements'), sub: `${done}/${list.length}`, body, cls: 'modal-tall' });
}

/* ---------------- 액션 ---------------- */
act('toggleOffline', (d, elm) => {
  const card = elm && elm.closest('.offline-card');
  if (!card) return;
  const open = card.dataset.open === '1';
  card.dataset.open = open ? '0' : '1';
  const btn = card.querySelector('.oc-main');
  if (btn) btn.setAttribute('aria-expanded', String(!open));
  sfx('click');
});

act('claimOffline', () => {
  const off = UIState.offline;
  if (!off) return;
  A.applyOffline(off);
  UIState.offline = null;
  if (G.s) G.s.pendingOffline = null;
  sfx('coin');
  toast(`${t('village.offline')} +${fmt(off.gold)}`, { icon: 'gold' });
  refreshUI();
});

act('bld', (d) => openBuildingSheet(d.id));

act('plot', (d) => {
  const def = BUILDING_BY_ID[d.id];
  if (!def) return;
  const n = def.unlockStage;
  const label = `${Math.floor((n - 1) / 10) + 1}-${((n - 1) % 10) + 1}`;
  toast(`${L(def.name)} · ${t('village.locked', { stage: label })}`, { kind: 'warn', icon: 'lock' });
});

act('upgrade', (d) => {
  const r = A.upgradeBuilding(d.id, 1);
  if (!r.ok) {
    toast(r.reason === 'gold' ? t('toast.gold') : t('toast.max'), { kind: 'warn', icon: r.reason === 'gold' ? 'gold' : 'check' });
    sfx('error');
    return;
  }
  sfx('build');
  if (UIState.sheetBuilding === d.id) openBuildingSheet(d.id);
  refreshUI();
});

act('upgrade10', (d) => {
  const r = A.upgradeBuilding(d.id, 10);
  if (!r.ok) {
    toast(r.reason === 'gold' ? t('toast.gold') : t('toast.max'), { kind: 'warn', icon: 'gold' });
    sfx('error');
    return;
  }
  sfx('build');
  if (UIState.sheetBuilding === d.id) openBuildingSheet(d.id);
  refreshUI();
});

act('hire', (d) => {
  const r = A.hireStaff(d.id);
  if (!r.ok) {
    toast(r.reason === 'gold' ? t('toast.gold') : t('toast.max'), { kind: 'warn', icon: 'gold' });
    sfx('error');
    return;
  }
  sfx('level');
  if (UIState.sheetBuilding === d.id) openBuildingSheet(d.id);
  refreshUI();
});

act('assign', (d) => {
  A.assignFellow(d.id, d.fid);
  openBuildingSheet(d.id);
  refreshUI();
});

act('unassign', (d) => {
  A.assignFellow(d.id, null);
  openBuildingSheet(d.id);
  refreshUI();
});

act('assist', (d) => {
  const r = A.assignAssist(d.id, d.fid);
  if (!r.ok) {
    toast(t(r.reason === 'busy' ? 'bld.assistBusy' : 'toast.locked'), { kind: 'warn', icon: 'users' });
    sfx('error');
    return;
  }
  sfx('click');
  openBuildingSheet(d.id);
  refreshUI();
});

act('unassist', (d) => {
  A.assignAssist(d.id, null);
  sfx('click');
  openBuildingSheet(d.id);
  refreshUI();
});

act('openQuests', () => showQuests());
act('openAchievements', () => showAchievements());

act('claimQuest', (d) => {
  const r = A.claimQuest(d.id);
  if (!r.ok) { toast(t('toast.notDone'), { kind: 'warn' }); return; }
  sfx('coin');
  toast(t('adv.reward'), { icon: 'gold' });
  refreshUI();
  showQuests();
});

act('claimBonus', () => {
  const r = A.claimDailyBonus();
  if (!r.ok) { toast(t('toast.notDone'), { kind: 'warn' }); return; }
  sfx('level');
  toast(t('adv.reward'), { icon: 'ticket' });
  refreshUI();
  showQuests();
});
