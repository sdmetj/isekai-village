// [영지] — 애니메 일러스트 맵 · 건물 배치 · SD 동료 산책 · 말풍선
import { BUILDINGS, BUILDING_BY_ID } from '../data/buildings.js?v=3.2.0';
import { FELLOW_BY_ID } from '../data/fellows.js?v=3.2.0';
import * as B from '../core/balance.js?v=3.2.0';
import * as A from '../core/actions.js?v=3.2.0';
import { G } from '../core/state.js?v=3.2.0';
import { t, L, fmt, fmtInt, fmtTime, icon, act, ACT, esc, UIState, openModal, closeModal, toast, bar, refreshUI, openSheet, closeSheet, confirmBox } from './common.js?v=3.2.0';
import { fillNames } from '../data/i18n.js?v=3.2.0';
import { asset, buildingImg, chibiImg, rankEmblem } from './sprites.js?v=3.2.0';
import { sfx } from '../audio.js?v=3.2.0';

const s = () => G.s;

const WAYPOINTS = [
  { x: 50, y: 63 }, { x: 39, y: 58 }, { x: 61, y: 58 }, { x: 45, y: 69 },
  { x: 55, y: 69 }, { x: 33, y: 64 }, { x: 67, y: 64 }, { x: 50, y: 79 },
  { x: 31, y: 74 }, { x: 69, y: 74 }, { x: 50, y: 86 }, { x: 39, y: 83 },
  { x: 61, y: 83 }, { x: 33, y: 52 }, { x: 67, y: 52 },
];

let bubbleTimer = null;
let walkTimer = null;

export function stopMapLife() {
  if (bubbleTimer) { clearInterval(bubbleTimer); bubbleTimer = null; }
  if (walkTimer) { clearInterval(walkTimer); walkTimer = null; }
}

function mapBgName() {
  const st = s();
  if (st.domain.castle) return 'map_castle';
  if (st.domain.wall) return 'map_wall';
  return 'map_base';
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
  const bg = mapBgName();
  const bgSrc = bg === 'map_base' ? asset('assets/map/map_base.webp')
    : bg === 'map_wall' ? asset('assets/map/map_wall.webp')
      : asset('assets/map/map_castle.webp');

  root.innerHTML = `
  <section class="view view-map">
    <div class="map-stage" style="--map:url('${bgSrc}')">
      <div class="map-canvas" id="map-canvas" style="background-image:url('${bgSrc}')">
        <div class="map-tint"></div>
        <div class="map-buildings">
          ${BUILDINGS.map((def) => {
            const b = st.buildings[def.id];
            const built = b && b.lv > 0;
            const spot = (st.domain.wall && def.posWalled) ? def.posWalled : def.pos;
            const x = spot.x, y = spot.y, sc = spot.s || 1;
            if (!built) {
              const n = def.unlockStage;
              const label = `${Math.floor((n - 1) / 10) + 1}-${((n - 1) % 10) + 1}`;
              return `<button class="map-plot" style="left:${x}%;top:${y}%;--s:${sc}" data-act="plot" data-id="${def.id}" aria-label="${esc(L(def.name))}">
                <span class="plot-mark">${icon('lock')}</span>
                <span class="plot-hint">${label}</span>
                <span class="plot-name">${esc(L(def.name))}</span>
              </button>`;
            }
            const income = B.buildingIncome(st, def.id);
            return `<button class="map-bld" style="left:${x}%;top:${y}%;--s:${sc}" data-act="bld" data-id="${def.id}" aria-label="${esc(L(def.name))} Lv ${b.lv}">
              ${buildingImg(def.art, 'mb-img')}
              <span class="mb-plate"><b>${esc(L(def.name))}</b><i>Lv ${b.lv}</i></span>
              ${b.fellow ? `<span class="mb-face">${chibiImg(b.fellow, 'mb-chibi')}</span>` : ''}
            </button>`;
          }).join('')}
          ${wall.built ? `
          <button class="map-gate" data-act="openDomain" data-tab="rank">
            <span class="gate-sign">${esc(t('village.gate'))}</span>
            <span class="gate-icon">${icon('shield')}</span>
          </button>` : ''}
        </div>
        <div class="map-walkers" id="map-walkers"></div>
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
      <div class="offline-card">
        <div class="oc-main">${icon('clock')}<b>${esc(t('village.offlineFor', { time: fmtTime(off.sec) }))}</b></div>
        <div class="oc-gain">${icon('gold')}<b>+${fmt(off.gold)}</b>${off.ticket ? `${icon('ticket')}<b>+${off.ticket}</b>` : ''}${off.crystal ? `${icon('crystal')}<b>+${off.crystal}</b>` : ''}${off.potions ? `${icon('potion')}<b>+${off.potions}</b>` : ''}</div>
        <button class="btn btn-primary sm" data-act="claimOffline">${esc(t('village.claim'))}</button>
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
  if (!fitBound) {
    fitBound = true;
    window.addEventListener('resize', fitMapCanvas);
    window.addEventListener('orientationchange', () => setTimeout(fitMapCanvas, 120));
    if (window.ResizeObserver) {
      const stage = document.querySelector('.map-stage');
      if (stage) new ResizeObserver(() => fitMapCanvas()).observe(stage);
    }
  }
}

let fitBound = false;

/** 맵 그림(2:3)을 잘리지 않게 화면 안에 맞춘다 — 건물 좌표가 그림과 1:1로 붙는다 */
export function fitMapCanvas() {
  const stage = document.querySelector('.map-stage');
  const canvas = document.getElementById('map-canvas');
  if (!stage || !canvas) return;
  const W = stage.clientWidth;
  const H = stage.clientHeight;
  if (!W || !H) return;
  const k = Math.min(W / 2, H / 3) * 1.03;
  const w = k * 2;
  const h = k * 3;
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

function startWalkers(preserved) {
  stopMapLife();
  let holder = document.getElementById('map-walkers');
  if (!holder) return;
  let fresh = true;
  if (preserved && preserved.querySelectorAll('.walker').length) {
    holder.replaceWith(preserved);
    holder = preserved;
    fresh = false;
  }
  const pool = ownedList();
  if (!pool.length) return;

  if (fresh) {
    // 처음 그릴 때만 새로 만든다 (다시 그려도 걷던 자리를 지킨다)
    const shuffled = pool.slice().sort(() => Math.random() - 0.5);
    const picked = shuffled.slice(0, Math.min(4, shuffled.length));
    holder.innerHTML = picked.map(({ id, def }) => `
      <div class="walker" data-fid="${id}">
        <span class="w-bubble" data-bubble></span>
        <span class="w-body">${chibiImg(id)}</span>
        <span class="w-tag">${esc(L(def.name))}</span>
      </div>`).join('');
  }

  const nodes = Array.from(holder.querySelectorAll('.walker'));
  if (fresh) {
    const starts = [{ x: 50, y: 63 }, { x: 33, y: 64 }, { x: 67, y: 64 }, { x: 50, y: 79 }];
    nodes.forEach((node, i) => {
      const start = starts[i % starts.length];
      node.style.left = start.x + '%';
      node.style.top = start.y + '%';
      node.style.opacity = '0';
      setTimeout(() => { node.style.opacity = '1'; }, 80 + i * 120);
    });
  }

  const move = (node) => {
    const others = nodes.filter((n) => n !== node && n.isConnected).map((n) => ({
      x: parseFloat(n.style.left) || 50, y: parseFloat(n.style.top) || 70,
    }));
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
    node.classList.toggle('flip', wp.x < curX);
    node.classList.add('walking');
    setTimeout(() => node.classList.remove('walking'), dur * 0.85);
  };

  nodes.forEach((n) => { setTimeout(() => move(n), 400 + Math.random() * 1600); });
  walkTimer = setInterval(() => {
    if (document.hidden) return;
    const node = nodes.filter((n) => n.isConnected)[Math.floor(Math.random() * nodes.length)];
    if (node) move(node);
  }, 2600);

  // 말풍선
  const say = () => {
    if (document.hidden) return;
    const live = nodes.filter((n) => n.isConnected);
    if (!live.length) return;
    const node = live[Math.floor(Math.random() * live.length)];
    const def = FELLOW_BY_ID[node.dataset.fid];
    const f = s().fellows[node.dataset.fid];
    if (!def || !f) return;
    const lines = def.lines[G.s.lang === 'ja' ? 'ja' : 'ko'] || def.lines.ko;
    let line = lines[Math.floor(Math.random() * lines.length)];
    line = fillNames(line, { lord: G.s.lordName || L({ ko: '영주', ja: '領主' }), territory: G.s.territory || '' });
    const bubble = node.querySelector('[data-bubble]');
    if (!bubble) return;
    nodes.forEach((n) => {
      const bb = n.querySelector('[data-bubble]');
      if (bb && bb !== bubble) { bb.classList.remove('on'); bb.textContent = ''; }
      n.classList.remove('talking');
    });
    bubble.textContent = line;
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
        ${Object.keys(st.fellows).map((fid) => {
          const fdef = FELLOW_BY_ID[fid];
          if (!fdef || fid === b.fellow) return '';
          const f = st.fellows[fid];
          const bn = B.placementBonusPct(f, fdef, def.el);
          const mt = fdef.el === def.el;
          return `<button class="assign-pick" data-act="assign" data-id="${id}" data-fid="${fid}">
            <span class="pick-dot" style="--ec:${B.ELEMENT_META[fdef.el].color}"></span>
            <span class="pick-name">${esc(L(fdef.name))}</span>
            <span class="pick-lv">Lv ${f.lv}</span>
            <span class="pick-bonus ${mt ? 'on' : ''}">+${Math.round(bn * 100)}%</span>
          </button>`;
        }).join('')}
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
