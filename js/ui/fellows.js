// [동료] — 15인 도감 · 상세 · 육성 · 배치 · 편성
import { FELLOWS, FELLOW_BY_ID, GRADE_META } from '../data/fellows.js?v=4.0.0-alpha';
import { BUILDING_BY_ID, ELEMENT_META } from '../data/buildings.js?v=4.0.0-alpha';
import * as B from '../core/balance.js?v=4.0.0-alpha';
import * as A from '../core/actions.js?v=4.0.0-alpha';
import { G } from '../core/state.js?v=4.0.0-alpha';
import {
  t, L, fmt, fmtInt, icon, act, esc, UIState, openModal, closeModal, toast, bar, refreshUI, portrait, gradeTag, confirmBox, haptic,
} from './common.js?v=4.0.0-alpha';
import { chibiImg } from './sprites.js?v=4.0.0-alpha';
import { fillNames } from '../data/i18n.js?v=4.0.0-alpha';
import { sfx } from '../audio.js?v=4.0.0-alpha';

const s = () => G.s;

function sortList(list) {
  const mode = UIState.felSort || 'grade';
  const ownedRank = (x) => (x.f ? 1 : 0);
  return list.slice().sort((a, b) => {
    if (ownedRank(a) !== ownedRank(b)) return ownedRank(b) - ownedRank(a);
    if (mode === 'level') return (b.f ? b.f.lv : 0) - (a.f ? a.f.lv : 0);
    if (mode === 'power') return (b.power || 0) - (a.power || 0);
    const go = { R: 1, SR: 2, SSR: 3, UR: 4 };
    if (go[a.def.grade] !== go[b.def.grade]) return go[b.def.grade] - go[a.def.grade];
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
  <section class="view view-fel">
    <div class="fel-head">
      <div class="fel-count-box">
        <span class="fc-label">${esc(t('fel.count', { a: owned }))}</span>
        <span class="fc-bar">${bar(owned / FELLOWS.length, 'thin')}</span>
      </div>
      <div class="fel-power">${icon('power')}<b>${fmtInt(A.power())}</b></div>
      <div class="fel-potion">${icon('potion')}<b>${fmt(st.potion)}</b></div>
    </div>
    ${owned >= FELLOWS.length ? `<div class="dex-complete">${icon('crown')} ${esc(L({ ko: '도감 완성 · 서른 사람', ja: '図鑑完成・三十人' }))} <small>${esc(L({ ko: '모든 동료가 영지에 있어요', ja: '全員が領地にいます' }))}</small></div>` : ''}
    <div class="segbar slim">
      <button class="seg ${mode === 'grade' ? 'on' : ''}" data-act="felSort" data-mode="grade">${esc(t('fel.sortGrade'))}</button>
      <button class="seg ${mode === 'level' ? 'on' : ''}" data-act="felSort" data-mode="level">${esc(t('fel.sortLevel'))}</button>
      <button class="seg ${mode === 'power' ? 'on' : ''}" data-act="felSort" data-mode="power">${esc(t('fel.sortPower'))}</button>
    </div>
    <div class="fel-grid">
      ${list.map(({ def, f, power }) => {
        const g = GRADE_META[def.grade];
        const on = !!f;
        const inParty = A.isInParty(def.id);
        return `<button class="fcard ${on ? '' : 'unowned'}" data-act="fellow" data-id="${def.id}" style="--gc:${g.color};--gs:${g.soft}">
          <div class="fcard-art">
            ${on ? `<img src="assets/chars/${def.id}.webp" alt="${esc(L(def.name))}" loading="lazy" draggable="false" />`
              : `<img class="fcard-ghost" src="assets/chars/${def.id}.webp" alt="" loading="lazy" draggable="false" />
                 <span class="fcard-lockbadge">${icon('lock')}</span>`}
            <span class="fcard-grade">${def.grade}</span>
            ${inParty && on ? `<span class="fcard-party">${icon('sword')}</span>` : ''}
          </div>
          <div class="fcard-body">
            <div class="fcard-name">${esc(L(def.name))}</div>
            ${on
              ? `<div class="fcard-meta"><span>Lv ${f.lv}</span><span>${icon('power')}${fmt(power)}</span></div>`
              : `<div class="fcard-meta dim">${esc(t('fel.notOwned'))}</div>`}
          </div>
          <span class="el-dot" style="--ec:${ELEMENT_META[def.el].color}"></span>
        </button>`;
      }).join('')}
    </div>
  </section>`;
}

/* ---------------- 상세 ---------------- */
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
  const lv10 = ownedNow ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].reduce((sum, k) => sum + (f.lv + k < cap ? B.levelUpCost(def, f.lv + k) : 0), 0) : 0;
  const lbShards = ownedNow && f.lb < 4 ? B.LB_SHARDS[f.lb] : 0;
  const lbCrystal = ownedNow && f.lb < 4 ? B.LB_CRYSTAL[f.lb] : 0;
  const canLv = ownedNow && f.lv < cap;
  const inParty = ownedNow && A.isInParty(id);
  const lines = (def.lines && (def.lines[G.s.lang === 'ja' ? 'ja' : 'ko'] || def.lines.ko)) || [];
  const lordName = st.lordName || L({ ko: '영주', ja: '領主' });

  const u = def.unlock || {};
  const howto = u.type === 'start'
    ? t('fel.start')
    : u.type === 'stage'
      ? t('fel.stage', { stage: `${Math.floor((u.stage - 1) / 10) + 1}-${((u.stage - 1) % 10) + 1}` })
      : u.type === 'summon'
        ? L({ ko: '소환에서 만날 수 있어요', ja: '召喚で出会えます' })
        : u.type === 'token'
          ? t('fel.token')
          : u.type === 'conquest'
            ? L({ ko: '주변 영지 6곳을 모두 점령하면 찾아와요', ja: '周辺領地6か所をすべて占領すると来ます' })
            : L({ ko: '국왕으로 즉위하면 찾아와요', ja: '国王に即位すると来ます' });

  const body = `
    <div class="fdetail" style="--gc:${g.color};--gs:${g.soft}">
      <div class="fd-hero grade-${def.grade}">
        <img class="fd-img" src="assets/chars/${def.id}.webp" alt="${esc(L(def.name))}" draggable="false" />
        <div class="fd-fade"></div>
        <div class="fd-hero-tags">
          ${gradeTag(def.grade)}
          <span class="el-tag" style="--ec:${em.color};--es:${em.soft}">${esc(L(em.name))}</span>
          <span class="role-tag">${esc(t('role.' + def.role))}</span>
        </div>
        <div class="fd-namebox">
          <div class="fd-name">${esc(L(def.name))}</div>
          <div class="fd-title">${esc(L(def.title))}</div>
        </div>
      </div>

      ${def.skill ? `
      <div class="fd-skill grade-${def.grade}">
        <div class="fsk-top">
          <span class="fsk-label">${icon('sparkle')} ${esc(t('skill.label'))}</span>
          <span class="fsk-grade">${def.grade}</span>
          <span class="fsk-type">${esc(t('skill.type.' + def.skill.type))}</span>
        </div>
        <div class="fsk-name">${esc(L(def.skill.name))}</div>
        <div class="fsk-desc">${esc(L(def.skill.desc))}</div>
        <div class="fsk-meta">
          <span>${esc(t('skill.coef', { n: Math.round(def.skill.coef * 100) }))}</span>
          <span>${esc(t('skill.cd', { n: def.skill.cd }))}</span>
          <span>${esc(t('skill.battle'))}</span>
        </div>
      </div>` : ''}

      ${ownedNow ? `
      <div class="fd-stats">
        <div class="fd-stat"><span>${esc(t('fel.power'))}</span><b>${icon('power')}${fmtInt(power)}</b></div>
        <div class="fd-stat"><span>${esc(t('fel.placement'))}</span><b>${assignedB ? `+${Math.round(bonusPct * 100)}%` : '—'}</b></div>
        <div class="fd-stat"><span>${esc(t('fel.skill'))}</span><b>${esc(t('role.' + def.role))}</b></div>
      </div>

      <div class="fd-potion">
        <div class="fp-head">
          <span class="fp-title">${icon('potion')} ${esc(t('fel.potion'))}</span>
          <b class="fp-own">${esc(t('fel.potionOwn', { n: st.potion }))}</b>
        </div>
        <div class="fp-rows">
          <span>${esc(t('fel.potionTrain', { n: f.pt || 0 }))}</span>
          <span class="fp-up">${esc(t('fel.potionPower', { n: Math.round(B.POTION_POWER * 100 * (f.pt || 0)) }))}</span>
          <span class="fp-up soft">${esc(t('fel.potionPlace', { n: Math.round(B.POTION_PLACE * 100 * (f.pt || 0)) }))}</span>
        </div>
        <div class="fp-btns">
          <button class="btn btn-soft sm ${st.potion > 0 ? '' : 'is-disabled'}" data-act="potionFeed" data-id="${id}" data-n="1" ${st.potion > 0 ? '' : 'disabled'}>+1</button>
          <button class="btn btn-soft sm ${st.potion > 0 ? '' : 'is-disabled'}" data-act="potionFeed" data-id="${id}" data-n="10" ${st.potion > 0 ? '' : 'disabled'}>+10</button>
        </div>
        <div class="fp-hint">${esc(t('fel.potionHint'))}</div>
      </div>

      <div class="fd-lbrow">
        <div class="fd-lb">${[0, 1, 2, 3].map((i) => `<span class="lbstar ${i < f.lb ? 'on' : ''}">★</span>`).join('')}
          <span class="fd-lbnum">${esc(t('fel.lbShort', { n: f.lb }))}</span>
        </div>
        <div class="fd-assign-txt">${assignedB ? esc(t('fel.assignedTo', { b: L(assignedB.name) })) : esc(t('fel.notAssigned'))}</div>
      </div>

      <div class="fd-shards">
        <div class="fd-shard-top"><span>${esc(t('fel.shards', { a: f.shards, b: f.lb < 4 ? lbShards : 0 }))}</span>
        <span class="crys">${icon('crystal')}${f.lb < 4 ? lbCrystal : 0}</span></div>
        ${f.lb < 4 ? bar(f.shards / lbShards) : `<div class="max-note">${esc(t('common.max'))}</div>`}
      </div>

      <div class="fd-actions">
        <button class="btn btn-primary ${canLv && st.gold >= lvCost ? '' : 'is-disabled'}" data-act="lvup" data-id="${id}" ${!canLv ? 'disabled' : ''}>
          ${esc(t('fel.levelUp'))}<small>${canLv ? `Lv ${f.lv + 1} · ${fmtInt(lvCost)} G` : `${t('common.max')} Lv ${cap}`}</small>
        </button>
        <button class="btn btn-soft ${canLv ? '' : 'is-disabled'}" data-act="lvup10" data-id="${id}" ${!canLv ? 'disabled' : ''}>
          ${esc(L({ ko: '10레벨', ja: '10レベル' }))}<small>${fmtInt(lv10)} G</small>
        </button>
      </div>
      <div class="fd-actions">
        <button class="btn btn-soft ${f.lb < 4 && f.lv >= cap && f.shards >= lbShards && st.crystal >= lbCrystal ? '' : 'is-disabled'}" data-act="lbup" data-id="${id}" ${f.lb >= 4 ? 'disabled' : ''}>
          ${f.lb >= 4 ? `${esc(t('fel.lb'))} ${esc(t('common.max'))}` : esc(t('fel.lb'))}<small>${f.lb < 4 ? `${icon('star')}${lbShards} · ${icon('crystal')}${lbCrystal}` : ''}</small>
        </button>
        <button class="btn ${inParty ? 'btn-accent' : 'btn-ghost'}" data-act="felParty" data-id="${id}">
          ${icon('sword')} ${inParty ? esc(t('fel.partyNow')) : esc(t('adv.party'))}
        </button>
      </div>
      ${f.lv >= cap && f.lb < 4 ? `<div class="fd-hint">${esc(t('fel.cap'))}</div>` : ''}

      <div class="fd-assign">
        <div class="sec-label">${esc(t('bld.fellow'))}</div>
        <div class="bld-chips">
          ${Object.keys(st.buildings).map((bid) => {
            const bdef = BUILDING_BY_ID[bid];
            if (!bdef) return '';
            const b = st.buildings[bid];
            const open = b && b.lv > 0;
            const on = assignedBuilding === bid;
            return `<button class="bld-chip ${on ? 'on' : ''} ${open ? '' : 'off'}" data-act="felAssign" data-id="${id}" data-bid="${bid}" ${open ? '' : 'disabled'}>
              ${esc(L(bdef.name))}${bdef.el === def.el ? `<span class="mt-dot" style="--ec:${ELEMENT_META[bdef.el].color}"></span>` : ''}
            </button>`;
          }).join('')}
        </div>
        ${assignedBuilding ? `<button class="btn btn-ghost sm wide" data-act="felAssign" data-id="${id}" data-bid="">${esc(t('fel.unassign'))}</button>` : ''}
      </div>

      <button class="btn btn-ghost sm wide fd-reset" data-act="felReset" data-id="${id}">${esc(t('fel.reset'))}</button>
      ` : `
      <div class="fd-locked">
        <div class="lock-big">${icon('lock')}</div>
        <p>${esc(howto)}</p>
      </div>`}

      <div class="fd-lines">
        <div class="sec-label">${esc(t('fel.lines'))}</div>
        ${lines.map((ln) => `<div class="bubble"><span class="bubble-ini">${esc(L(def.name).slice(0, 1))}</span>${esc(fillNames(ln, { lord: lordName, territory: st.territory || '' }))}</div>`).join('')}
      </div>

      <div class="fd-howto"><span class="sec-label">${esc(t('fel.howto'))}</span> ${esc(howto)}</div>
      <button class="btn btn-ghost wide" data-close="modal" style="margin-bottom:16px">${esc(t('common.close'))}</button>
    </div>`;

  openModal({ title: '', body, cls: 'modal-fellow', bare: true });
}

act('fellow', (d) => { sfx('open'); openFellow(d.id); });
act('felSort', (d) => { UIState.felSort = d.mode; refreshUI(); });

act('potionFeed', (d) => {
  const n = Number(d.n) || 1;
  const def = FELLOW_BY_ID[d.id];
  const r = A.feedPotion(d.id, n);
  if (!r.ok) {
    toast(t(r.reason === 'potion' ? 'toast.potion' : 'toast.locked'), { kind: 'warn', icon: 'potion' });
    sfx('error');
    return;
  }
  sfx('potion');
  haptic(14);
  toast(t('toast.potionFed', { name: def ? L(def.name) : '', p: fmtInt(r.power), n: r.n }), { icon: 'potion' });
  openFellow(d.id);
  refreshUI();
  const box = document.querySelector('.fd-stat b');
  if (box) { box.classList.add('pop'); setTimeout(() => box.classList.remove('pop'), 700); }
  const fp = document.querySelector('.fd-potion .fp-own');
  if (fp) { fp.classList.add('pop'); setTimeout(() => fp.classList.remove('pop'), 700); }
});

act('lvup', (d) => {
  const r = A.levelUpFellow(d.id, 1);
  if (!r.ok) {
    toast(r.reason === 'gold' ? t('toast.gold') : t('toast.cap'), { kind: 'warn', icon: 'gold' });
    sfx('error');
    return;
  }
  sfx('level');
  openFellow(d.id);
  refreshUI();
});

act('lvup10', (d) => {
  const r = A.levelUpFellow(d.id, 10);
  if (!r.ok) {
    toast(r.reason === 'gold' ? t('toast.gold') : t('toast.cap'), { kind: 'warn', icon: 'gold' });
    sfx('error');
    return;
  }
  sfx('level');
  openFellow(d.id);
  refreshUI();
});

act('lbup', (d) => {
  const r = A.limitBreakFellow(d.id);
  if (!r.ok) {
    const map = { shards: 'toast.shards', crystal: 'toast.crystal', needLevel: 'toast.needLevel', max: 'toast.max' };
    toast(t(map[r.reason] || 'toast.locked'), { kind: 'warn' });
    sfx('error');
    return;
  }
  sfx('win');
  toast(`${t('fel.lb')} ${r.lb}`, { icon: 'star' });
  openFellow(d.id);
  refreshUI();
});

act('felReset', async (d) => {
  const f = s().fellows[d.id];
  const def = FELLOW_BY_ID[d.id];
  if (!f || !def) return;
  const refund = B.investedGold(def, f.lv);
  const ok = await confirmBox({ title: t('fel.reset'), body: `${t('fel.resetBody')}\n+${fmtInt(refund)} G`, ok: t('common.ok'), cancel: t('common.cancel') });
  if (!ok) return;
  const r = A.resetFellow(d.id);
  if (r.ok) toast(`+${fmt(r.refund)}`, { icon: 'gold' });
  openFellow(d.id);
  refreshUI();
});

act('felAssign', (d) => {
  const st = s();
  if (!d.bid) {
    const cur = Object.keys(st.buildings).find((bid) => st.buildings[bid].fellow === d.id);
    if (cur) A.assignFellow(cur, null);
  } else {
    A.assignFellow(d.bid, d.id);
  }
  sfx('click');
  openFellow(d.id);
  refreshUI();
});

act('felParty', (d) => {
  const r = A.togglePartyMember(d.id);
  if (!r.ok) { toast(t('adv.partyMax'), { kind: 'warn', icon: 'users' }); sfx('error'); return; }
  sfx('click');
  toast(r.added ? t('adv.partyCount', { n: s().party.length }) : t('adv.partyCount', { n: s().party.length }), { icon: 'sword' });
  openFellow(d.id);
  refreshUI();
});
