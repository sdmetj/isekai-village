// [마을] — 건물 8종 · 방치 보상 · 의뢰/업적 진입
import { BUILDINGS, BUILDING_BY_ID, ELEMENT_META } from '../data/buildings.js';
import { FELLOW_BY_ID, GRADE_META } from '../data/fellows.js';
import * as B from '../core/balance.js';
import * as A from '../core/actions.js';
import { G } from '../core/state.js';
import {
  t, L, fmt, fmtInt, fmtTime, icon, openSheet, openModal, closeModal, toast, act,
  UIState, esc, bar, wireArt, refreshUI,
} from './common.js';
import { buildingSprite } from './sprites.js';

const s = () => G.s;

function tierOf(lv) { return lv >= 20 ? 2 : lv >= 10 ? 1 : 0; }

export function renderVillage(root) {
  const st = s();
  const inc = A.income();
  const qs = A.questList();
  const qDone = qs.filter((q) => q.done).length;
  const ach = A.achievementList();
  const aDone = ach.filter((a) => a.done).length;
  const achBonus = Math.round((B.achievementBonus(st) - 1) * 100);
  const off = UIState.offline;
  const questBonusReady = qs.every((q) => q.done) && !st.quests.bonusClaimed;

  root.innerHTML = `
  <section class="view view-village">
    ${off ? `
    <div class="offline-banner">
      <div class="off-ic">${icon('clock')}</div>
      <div class="off-body">
        <div class="off-title">${t('village.offline')}</div>
        <div class="off-sub">${t('village.offlineFor', { time: fmtTime(off.sec) })}</div>
        <div class="off-gain">${icon('gold')}<b>+${fmt(off.gold)}</b>${off.ticket ? `<span class="sep">·</span>${icon('ticket')}<b>+${off.ticket}</b>` : ''}${off.crystal ? `<span class="sep">·</span>${icon('crystal')}<b>+${off.crystal}</b>` : ''}</div>
      </div>
      <button class="btn btn-primary off-btn" data-act="claimOffline">${t('village.claim')}</button>
    </div>` : ''}

    <div class="v-head">
      <div>
        <div class="v-label">${t('top.income')}</div>
        <div class="v-income">${icon('gold')}<b>${fmt(inc)}</b><span>${t('common.perSec')}</span></div>
        ${achBonus ? `<div class="v-note">${t('village.incomeNote', { n: achBonus })}</div>` : ''}
      </div>
      <div class="v-chips">
        <button class="mini-chip ${questBonusReady ? 'dot' : ''}" data-act="openQuests">
          ${icon('book')}<span>${t('village.quests', { a: qDone, b: qs.length })}</span>
        </button>
        <button class="mini-chip" data-act="openAchievements">
          ${icon('star')}<span>${t('village.achievements', { a: aDone, b: ach.length })}</span>
        </button>
      </div>
    </div>

    <div class="v-scene">
      <div class="v-sky"></div>
      <div class="v-sun"></div>
      <div class="v-hill h1"></div>
      <div class="v-hill h2"></div>
      <div class="v-cloud c1"></div>
      <div class="v-cloud c2"></div>
      <div class="v-trees">
        <svg viewBox="0 0 40 48" aria-hidden="true"><ellipse cx="20" cy="45" rx="10" ry="2.5" fill="#4A4458" opacity="0.08"/><rect x="18" y="30" width="4" height="14" rx="1.5" fill="#C9A97E"/><circle cx="20" cy="22" r="12" fill="#9CCB8F"/><circle cx="14" cy="27" r="7" fill="#8CBF87"/><circle cx="26" cy="27" r="7" fill="#A8D89C"/></svg>
        <svg viewBox="0 0 40 48" aria-hidden="true"><ellipse cx="20" cy="45" rx="9" ry="2.2" fill="#4A4458" opacity="0.08"/><rect x="18" y="32" width="4" height="12" rx="1.5" fill="#C9A97E"/><path d="M20 6 L32 34 H8 Z" fill="#8CBF87"/><path d="M20 14 L28 32 H12 Z" fill="#A8D89C"/></svg>
      </div>
      <div class="v-grid">
        ${BUILDINGS.map((def) => {
          const b = st.buildings[def.id];
          const isBuilt = b && b.lv > 0;
          if (!isBuilt) {
            const n = def.unlockStage;
            const label = `${Math.floor((n - 1) / 10) + 1}-${((n - 1) % 10) + 1}`;
            return `<div class="btile locked">
              <div class="btile-art dim">${buildingSprite(def.sprite, 0)}</div>
              <div class="btile-lock">${icon('lock')}</div>
              <div class="btile-name">${esc(L(def.name))}</div>
              <div class="btile-lockhint">${t('village.locked', { stage: label })}</div>
            </div>`;
          }
          const income = B.buildingIncome(st, def.id);
          const f = b.fellow ? FELLOW_BY_ID[b.fellow] : null;
          return `<button class="btile" data-act="bld" data-id="${def.id}">
            <div class="btile-art">${buildingSprite(def.sprite, tierOf(b.lv))}</div>
            <div class="btile-name">${esc(L(def.name))}<span class="btile-lv">Lv ${b.lv}</span></div>
            <div class="btile-inc">${icon('gold')}<b>${fmt(income)}</b><span>${t('common.perSec')}</span></div>
            <div class="btile-sub">${t('village.staff', { n: b.staff || 0 })}${f ? ` · ${esc(L(f.name))}` : ''}</div>
          </button>`;
        }).join('')}
      </div>
      <div class="v-path"></div>
    </div>
    <div class="v-hint">${t('village.tapHint')}</div>
  </section>`;

  wireArt(root);
}

/* ---------- 건물 시트 ---------- */
export function openBuildingSheet(id) {
  const def = BUILDING_BY_ID[id];
  const st = s();
  const b = st.buildings[id];
  if (!def || !b || !b.lv) return;
  UIState.sheetBuilding = id;
  const em = ELEMENT_META[def.el];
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
  const gm = assigned ? (GRADE_META[assigned.grade] || GRADE_META.R) : GRADE_META.R;

  const body = `
    <div class="bld-sheet">
      <div class="bld-top">
        <div class="bld-art">${buildingSprite(def.sprite, tierOf(b.lv))}</div>
        <div class="bld-info">
          <div class="bld-title">${esc(L(def.name))} <span class="lv-tag">Lv ${b.lv}</span></div>
          <div class="el-tag" style="--ec:${em.color};--es:${em.soft}">${esc(L(em.name))}</div>
          <div class="bld-desc">${esc(L(def.desc))}</div>
        </div>
      </div>

      <div class="stat-grid">
        <div class="stat"><span>${t('bld.income')}</span><b>${fmt(inc)}${t('common.perSec')}</b></div>
        <div class="stat"><span>${t('bld.next')}</span><b>${maxed ? '—' : `${fmt(nextInc)}${t('common.perSec')}`}</b></div>
        <div class="stat"><span>${t('bld.staffBonus')}</span><b>+${Math.round(0.03 * (b.staff || 0) * 100)}%</b></div>
        <div class="stat"><span>${t('bld.bonus')}</span><b>${assigned ? `+${Math.round(bonus * 100)}%` : '—'}</b></div>
      </div>

      <button class="btn btn-primary wide ${st.gold < cost ? 'is-disabled' : ''}" data-act="upgrade" data-id="${id}" ${maxed ? 'disabled' : ''}>
        ${maxed ? t('bld.maxlv') : `${t('bld.upgrade')} · ${fmtInt(cost)} G`}
      </button>

      <div class="sec-row">
        <div class="sec-label">${t('bld.staff')} <b>${b.staff || 0}/${B.STAFF_MAX}</b></div>
        <button class="btn btn-soft sm ${staffCap || st.gold < staffCost ? 'is-disabled' : ''}" data-act="hire" data-id="${id}" ${staffCap ? 'disabled' : ''}>
          ${staffCap ? t('bld.staffMax') : `${t('bld.hire')} · ${fmtInt(staffCost)} G`}
        </button>
      </div>

      <div class="sec-label mt">${t('bld.fellow')}</div>
      <div class="assign-list">
        ${assigned ? `
          <div class="assign-row on">
            <div class="assign-mini" style="--gc:${gm.color}">${esc(L(assigned.name).slice(0, 1))}</div>
            <div class="assign-body">
              <div class="assign-name">${esc(L(assigned.name))} <span class="assign-lv">Lv ${assignedF.lv}</span></div>
              <div class="assign-meta ${match ? 'mt' : 'ms'}">${match ? t('bld.match') : t('bld.mismatch')} · +${Math.round(bonus * 100)}%</div>
            </div>
            <button class="btn btn-ghost sm" data-act="unassign" data-id="${id}">${t('bld.remove')}</button>
          </div>` : `<div class="assign-empty">${t('bld.fellowEmpty')}</div>`}
        ${Object.keys(st.fellows).map((fid) => {
          const fdef = FELLOW_BY_ID[fid];
          if (!fdef || fid === b.fellow) return '';
          const f = st.fellows[fid];
          const bn = B.placementBonusPct(f, fdef, def.el);
          const mt = fdef.el === def.el;
          return `<button class="assign-pick" data-act="assign" data-id="${id}" data-fid="${fid}">
            <span class="pick-dot" style="--ec:${ELEMENT_META[fdef.el].color}"></span>
            <span class="pick-name">${esc(L(fdef.name))}</span>
            <span class="pick-lv">Lv ${f.lv}</span>
            <span class="pick-bonus ${mt ? 'on' : ''}">+${Math.round(bn * 100)}%</span>
          </button>`;
        }).join('')}
      </div>
    </div>`;

  openSheet(body);
  wireArt(document.getElementById('sheet-root'));
}

act('claimOffline', () => {
  const off = UIState.offline;
  if (!off) return;
  A.applyOffline(off);
  UIState.offline = null;
  if (G.s) G.s.pendingOffline = null;
  toast(`${t('village.offline')} +${fmt(off.gold)}`, { icon: 'gold' });
  refreshUI();
});

act('bld', (d) => openBuildingSheet(d.id));

act('upgrade', (d) => {
  const r = A.upgradeBuilding(d.id);
  if (!r.ok) {
    if (r.reason === 'gold') toast(t('toast.gold'), { kind: 'warn', icon: 'gold' });
    else if (r.reason === 'max') toast(t('toast.max'), { kind: 'warn' });
    else toast(t('toast.locked'), { kind: 'warn' });
    return;
  }
  if (UIState.sheetBuilding === d.id) openBuildingSheet(d.id);
  refreshUI();
});

act('hire', (d) => {
  const r = A.hireStaff(d.id);
  if (!r.ok) {
    if (r.reason === 'gold') toast(t('toast.gold'), { kind: 'warn', icon: 'gold' });
    else if (r.reason === 'max') toast(t('toast.max'), { kind: 'warn' });
    return;
  }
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

/* ---------- 오늘의 의뢰 ---------- */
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
            ? `<span class="q-claimed">${t('adv.done')}</span>`
            : `<button class="btn btn-soft sm ${q.done ? '' : 'is-disabled'}" data-act="claimQuest" data-id="${q.id}">${t('village.claim')}</button>`}
        </div>`).join('')}
      <div class="q-bonus">
        <div>
          <div class="q-name">${t('adv.claimAll')}</div>
          <div class="q-sub">${icon('ticket')} 2 · ${icon('crystal')} 30</div>
        </div>
        ${st.quests.bonusClaimed
          ? `<span class="q-claimed">${t('adv.done')}</span>`
          : `<button class="btn btn-primary sm ${allDone ? '' : 'is-disabled'}" data-act="claimBonus">${t('village.claim')}</button>`}
      </div>
      <p class="fine">${t('set.about')}</p>
    </div>`;
  openModal({ title: t('adv.quests'), sub: `${list.filter((q) => q.done).length}/${list.length}`, body });
}

act('openQuests', () => showQuests());

act('claimQuest', (d) => {
  const r = A.claimQuest(d.id);
  if (!r.ok) { toast(t('toast.notDone'), { kind: 'warn' }); return; }
  const gold = r.got.find((g) => g.t === 'gold');
  toast(`${t('adv.reward')} ${gold ? '+' + fmt(gold.n) : ''}`, { icon: 'gold' });
  refreshUI();
  showQuests();
});

act('claimBonus', () => {
  const r = A.claimDailyBonus();
  if (!r.ok) { toast(t('toast.notDone'), { kind: 'warn' }); return; }
  toast(`${t('adv.reward')} · ${t('sum.ticket', { n: 2 })}`, { icon: 'ticket' });
  refreshUI();
  showQuests();
});

/* ---------- 영지 업적 ---------- */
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
  openModal({ title: t('adv.achievements'), sub: `${done}/${list.length}`, body });
}

act('openAchievements', () => showAchievements());
