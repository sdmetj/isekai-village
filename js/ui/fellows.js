// [동료] — 15인 도감 · 상세 · 육성 · 배치
import { FELLOWS, FELLOW_BY_ID, GRADE_META, GRADE_ORDER } from '../data/fellows.js';
import { BUILDINGS, BUILDING_BY_ID, ELEMENT_META } from '../data/buildings.js';
import * as B from '../core/balance.js';
import * as A from '../core/actions.js';
import { G } from '../core/state.js';
import {
  t, L, fmt, fmtInt, icon, openModal, closeModal, toast, act,
  UIState, esc, bar, fellowArtHTML, wireArt, refreshUI, lang,
} from './common.js';
import { STAGE_BY_N } from '../data/stages.js';

const s = () => G.s;

function sortList(list) {
  const mode = UIState.felSort || 'grade';
  const ownedRank = (x) => (x.f ? 1 : 0);
  return list.slice().sort((a, b) => {
    if (ownedRank(a) !== ownedRank(b)) return ownedRank(b) - ownedRank(a);
    if (mode === 'level') return (b.f ? b.f.lv : 0) - (a.f ? a.f.lv : 0);
    if (mode === 'power') return (b.power || 0) - (a.power || 0);
    if (GRADE_ORDER[a.def.grade] !== GRADE_ORDER[b.def.grade]) return GRADE_ORDER[b.def.grade] - GRADE_ORDER[a.def.grade];
    return (b.f ? b.f.lv : 0) - (a.f ? a.f.lv : 0);
  });
}

export function renderFellows(root) {
  const st = s();
  const list = sortList(FELLOWS.map((def) => {
    const f = st.fellows[def.id];
    return { def, f, power: f ? B.fellowPower(f, def) : 0 };
  }));
  const owned = Object.keys(st.fellows).length;
  const mode = UIState.felSort || 'grade';

  root.innerHTML = `
  <section class="view view-fellows">
    <div class="fel-head">
      <div>
        <div class="pc-label">${t('adv.myPower')}</div>
        <div class="pc-value">${icon('power')}<b>${fmtInt(A.power())}</b></div>
      </div>
      <div class="fel-count">${t('fel.count', { a: owned })}</div>
    </div>
    <div class="segbar slim">
      <button class="seg ${mode === 'grade' ? 'on' : ''}" data-act="felSort" data-mode="grade">${t('fel.sortGrade')}</button>
      <button class="seg ${mode === 'level' ? 'on' : ''}" data-act="felSort" data-mode="level">${t('fel.sortLevel')}</button>
      <button class="seg ${mode === 'power' ? 'on' : ''}" data-act="felSort" data-mode="power">${t('fel.sortPower')}</button>
    </div>
    <div class="fel-grid">
      ${list.map(({ def, f, power }) => {
        const g = GRADE_META[def.grade];
        const ownedNow = !!f;
        return `<button class="fcard ${ownedNow ? '' : 'unowned'}" data-act="fellow" data-id="${def.id}" style="--gc:${g.color};--gs:${g.soft}">
          <div class="fcard-art">${fellowArtHTML(def)}</div>
          <div class="fcard-body">
            <div class="fcard-name">${esc(L(def.name))}</div>
            ${ownedNow
              ? `<div class="fcard-lv">${t('fel.level', { n: f.lv })}${f.lb ? ` · ${t('fel.lbShort', { n: f.lb })}` : ''}</div>
                 <div class="fcard-power">${icon('power')}${fmt(power)}</div>`
              : `<div class="fcard-lock">${icon('lock')} ${t('fel.notOwned')}</div>`}
          </div>
          <span class="el-dot" style="--ec:${ELEMENT_META[def.el].color}"></span>
        </button>`;
      }).join('')}
    </div>
  </section>`;
  wireArt(root);
}

/* ---------- 상세 ---------- */
export function openFellow(id) {
  const def = FELLOW_BY_ID[id];
  const st = s();
  const f = st.fellows[id];
  if (!def) return;
  const g = GRADE_META[def.grade];
  const em = ELEMENT_META[def.el];
  const ownedNow = !!f;
  const power = ownedNow ? B.fellowPower(f, def) : 0;
  const cap = ownedNow ? B.maxLevelOf(f.lb) : 0;
  const assignedBuilding = Object.keys(st.buildings).find((bid) => st.buildings[bid].fellow === id);
  const assignedB = assignedBuilding ? BUILDING_BY_ID[assignedBuilding] : null;
  const bonusPct = ownedNow && assignedB ? B.placementBonusPct(f, def, assignedB.el) : 0;
  const lvCost = ownedNow ? B.levelUpCost(def, f.lv) : 0;
  const lbShards = ownedNow && f.lb < 4 ? B.LB_SHARDS[f.lb] : 0;
  const lbCrystal = ownedNow && f.lb < 4 ? B.LB_CRYSTAL[f.lb] : 0;
  const canLv = ownedNow && f.lv < cap;
  const lineList = (def.lines && (def.lines[lang()] || def.lines.ko)) || [];

  const howto = def.unlock.type === 'start'
    ? t('fel.start')
    : `${t('fel.stage', { stage: `${Math.floor((def.unlock.stage - 1) / 10) + 1}-${((def.unlock.stage - 1) % 10) + 1}` })} · ${t('fel.token')}`;

  const body = `
    <div class="fdetail">
      <div class="fd-hero ${ownedNow ? '' : 'lock'}">
        ${fellowArtHTML(def, { cls: 'big' })}
        <div class="fd-hero-tags">
          <span class="grade-tag" style="--gc:${g.color}">${def.grade}</span>
          <span class="el-tag" style="--ec:${em.color};--es:${em.soft}">${esc(L(em.name))}</span>
          <span class="role-tag">${esc(t('role.' + def.role))}</span>
        </div>
      </div>
      <div class="fd-name">${esc(L(def.name))}</div>
      <div class="fd-title">${esc(L(def.title))}</div>

      ${ownedNow ? `
      <div class="fd-stats">
        <div class="fd-stat"><span>${t('fel.power')}</span><b>${icon('power')}${fmtInt(power)}</b></div>
        <div class="fd-stat"><span>${t('fel.placement')}</span><b>${assignedB ? `+${Math.round(bonusPct * 100)}%` : '—'}</b></div>
        <div class="fd-stat"><span>${t('fel.skill')}</span><b>${t('role.' + def.role)}</b></div>
      </div>

      <div class="fd-lbrow">
        <div class="fd-lb">${[0, 1, 2, 3].map((i) => `<span class="lbstar ${i < f.lb ? 'on' : ''}">★</span>`).join('')}
          <span class="fd-lbnum">${t('fel.lbShort', { n: f.lb })}</span>
        </div>
        <div class="fd-assign-txt">${assignedB ? t('fel.assignedTo', { b: esc(L(assignedB.name)) }) : t('fel.notAssigned')}</div>
      </div>

      <div class="fd-shards">
        <div class="fd-shard-top"><span>${t('fel.shards', { a: f.shards, b: f.lb < 4 ? lbShards : 0 })}</span>
        <span class="crys">${icon('crystal')}${f.lb < 4 ? lbCrystal : 0}</span></div>
        ${f.lb < 4 ? bar(f.shards / lbShards) : `<div class="max-note">${t('common.max')}</div>`}
      </div>

      <div class="fd-actions">
        <button class="btn btn-primary ${canLv && st.gold >= lvCost ? '' : 'is-disabled'}" data-act="lvup" data-id="${id}" ${!canLv ? 'disabled' : ''}>
          ${t('fel.levelUp')}<small>${canLv ? `${t('common.lv', { n: f.lv + 1 })} · ${fmtInt(lvCost)} G` : `${t('common.max')} Lv ${cap}`}</small>
        </button>
        <button class="btn btn-soft ${f.lb < 4 && f.lv >= cap && f.shards >= lbShards && st.crystal >= lbCrystal ? '' : 'is-disabled'}" data-act="lbup" data-id="${id}" ${f.lb >= 4 ? 'disabled' : ''}>
          ${f.lb >= 4 ? `${t('fel.lb')} ${t('common.max')}` : t('fel.lb')}<small>${f.lb < 4 ? `${icon('star')}${lbShards} · ${icon('crystal')}${lbCrystal}` : ''}</small>
        </button>
      </div>
      ${f.lv >= cap && f.lb < 4 ? `<div class="fd-hint">${t('fel.cap')}</div>` : ''}

      <div class="fd-assign">
        <div class="sec-label">${t('bld.fellow')}</div>
        <div class="bld-chips">
          ${BUILDINGS.map((bdef) => {
            const b = st.buildings[bdef.id];
            const open = b && b.lv > 0;
            const on = assignedBuilding === bdef.id;
            return `<button class="bld-chip ${on ? 'on' : ''} ${open ? '' : 'off'}" data-act="felAssign" data-id="${id}" data-bid="${bdef.id}" ${open ? '' : 'disabled'}>
              ${esc(L(bdef.name))}${bdef.el === def.el ? `<span class="mt-dot" style="--ec:${ELEMENT_META[bdef.el].color}"></span>` : ''}
            </button>`;
          }).join('')}
        </div>
        ${assignedBuilding ? `<button class="btn btn-ghost sm wide" data-act="felAssign" data-id="${id}" data-bid="">${t('fel.unassign')}</button>` : ''}
      </div>

      <button class="btn btn-ghost sm wide fd-reset" data-act="felReset" data-id="${id}">${t('fel.reset')}</button>
      ` : `
      <div class="fd-locked">
        <div class="lock-big">${icon('lock')}</div>
        <p>${esc(howto)}</p>
      </div>`}

      <div class="fd-lines">
        <div class="sec-label">${t('fel.lines')}</div>
        ${lineList.map((ln) => `<div class="bubble"><span class="bubble-ini">${esc(L(def.name).slice(0, 1))}</span>${esc(ln)}</div>`).join('')}
      </div>

      <div class="fd-howto"><span class="sec-label">${t('fel.howto')}</span> ${esc(howto)}</div>
    </div>`;

  openModal({ title: '', body, cls: 'modal-fellow' });
  wireArt(document.getElementById('modal-root'));
}

act('fellow', (d) => openFellow(d.id));
act('felSort', (d) => { UIState.felSort = d.mode; refreshUI(); });

act('lvup', (d) => {
  const r = A.levelUpFellow(d.id);
  if (!r.ok) {
    if (r.reason === 'gold') toast(t('toast.gold'), { kind: 'warn', icon: 'gold' });
    else toast(t('toast.cap'), { kind: 'warn' });
    refreshUI();
    return;
  }
  openFellow(d.id);
  refreshUI();
});

act('lbup', (d) => {
  const r = A.limitBreakFellow(d.id);
  if (!r.ok) {
    const map = { shards: 'toast.shards', crystal: 'toast.crystal', needLevel: 'toast.needLevel', max: 'toast.max' };
    toast(t(map[r.reason] || 'toast.locked'), { kind: 'warn' });
    refreshUI();
    return;
  }
  toast(`${t('fel.lb')} ${r.lb}`, { icon: 'star' });
  openFellow(d.id);
  refreshUI();
});

act('felReset', async (d) => {
  const f = s().fellows[d.id];
  const def = FELLOW_BY_ID[d.id];
  if (!f || !def) return;
  const refund = B.investedGold(def, f.lv);
  const ok = await confirmReset(refund);
  if (!ok) return;
  const r = A.resetFellow(d.id);
  if (r.ok) toast(`${t('fel.reset')} · +${fmt(r.refund)}`, { icon: 'gold' });
  openFellow(d.id);
  refreshUI();
});

let resetResolver = null;
function confirmReset(refund) {
  return new Promise((resolve) => {
    resetResolver = resolve;
    openModal({
      title: t('fel.reset'),
      cls: 'modal-sm',
      body: `<p class="confirm-body">${esc(t('fel.resetBody'))}</p><p class="confirm-strong">+${fmtInt(refund)} G</p>`,
      foot: `<button class="btn btn-ghost" id="rs-no">${t('common.cancel')}</button>
             <button class="btn btn-primary" id="rs-ok">${t('common.ok')}</button>`,
    });
    const node = document.getElementById('modal-root');
    node.querySelector('#rs-ok').addEventListener('click', () => { closeModal(); if (resetResolver) resetResolver(true); });
    node.querySelector('#rs-no').addEventListener('click', () => { closeModal(); if (resetResolver) resetResolver(false); });
  });
}

act('felAssign', (d) => {
  const st = s();
  if (!d.bid) {
    const cur = Object.keys(st.buildings).find((bid) => st.buildings[bid].fellow === d.id);
    if (cur) A.assignFellow(cur, null);
  } else {
    A.assignFellow(d.bid, d.id);
  }
  openFellow(d.id);
  refreshUI();
});
