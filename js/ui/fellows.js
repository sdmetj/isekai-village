// [동료] — 도감(필터·페이지) · 인연 · 상세 · 육성 · 배치 · 편성
import { FELLOWS, FELLOW_BY_ID, GRADE_META } from '../data/fellows.js?v=4.0.0-rc1';
import { BOND_LEVELS, BOND_REWARD, BOND_INCOME, BOND_POWER, BOND_BY_ID } from '../data/bonds.js?v=4.0.0-rc1';
import { BUILDING_BY_ID, ELEMENT_META } from '../data/buildings.js?v=4.0.0-rc1';
import * as B from '../core/balance.js?v=4.0.0-rc1';
import * as A from '../core/actions.js?v=4.0.0-rc1';
import { G } from '../core/state.js?v=4.0.0-rc1';
import {
  t, L, fmt, fmtInt, icon, act, esc, UIState, openModal, closeModal, toast, bar, refreshUI, portrait, gradeTag, confirmBox, haptic,
} from './common.js?v=4.0.0-rc1';
import { chibiImg } from './sprites.js?v=4.0.0-rc1';
import { fillNames } from '../data/i18n.js?v=4.0.0-rc1';
import { sfx } from '../audio.js?v=4.0.0-rc1';

const s = () => G.s;
const PAGE_SIZE = 24;

/* ---------- 도감 필터 (4B) — 속성 · 등급 · 역할 · 미보유 · 검색 ---------- */
const FILTER_DEFAULTS = { el: 'all', grade: 'all', role: 'all', own: 'all' };
function sortList(list) {
  const mode = UIState.felSort || 'grade';
  const ownedRank = (x) => (x.f ? 1 : 0);
  return list.slice().sort((a, b) => {
    if (ownedRank(a) !== ownedRank(b)) return ownedRank(b) - ownedRank(a);
    if (mode === 'level') return (b.f ? b.f.lv : 0) - (a.f ? a.f.lv : 0);
    if (mode === 'power') return (b.power || 0) - (a.power || 0);
    if (mode === 'aw') return ((b.f && b.f.aw) || 0) - ((a.f && a.f.aw) || 0) || (b.power || 0) - (a.power || 0);
    if (mode === 'aff') return ((b.f && b.f.aff) || 0) - ((a.f && a.f.aff) || 0) || (b.power || 0) - (a.power || 0);
    const go = { R: 1, SR: 2, SSR: 3, UR: 4 };
    if (go[a.def.grade] !== go[b.def.grade]) return go[b.def.grade] - go[a.def.grade];
    return (b.f ? b.f.lv : 0) - (a.f ? a.f.lv : 0);
  });
}
function fstate() {
  UIState.felEl = UIState.felEl || FILTER_DEFAULTS.el;
  UIState.felGrade = UIState.felGrade || FILTER_DEFAULTS.grade;
  UIState.felRole = UIState.felRole || FILTER_DEFAULTS.role;
  UIState.felOwn = UIState.felOwn || FILTER_DEFAULTS.own;
  if (UIState.felQuery == null) UIState.felQuery = '';
  return UIState;
}

function matches(def, f) {
  const st = fstate();
  if (st.felEl !== 'all' && def.el !== st.felEl) return false;
  if (st.felGrade !== 'all' && def.grade !== st.felGrade) return false;
  if (st.felRole !== 'all' && def.role !== st.felRole) return false;
  if (st.felOwn === 'missing' && f) return false;
  if (st.felOwn === 'owned' && !f) return false;
  const q = String(st.felQuery || '').trim().toLowerCase();
  if (q) {
    const hay = `${L(def.name)} ${L(def.title)} ${def.id}`.toLowerCase();
    if (!hay.includes(q)) return false;
  }
  return true;
}

function segBtn(kind, value, label, on) {
  return `<button class="seg ${on ? 'on' : ''}" data-act="felFilter" data-k="${kind}" data-v="${value}">${esc(label)}</button>`;
}

function filterBar() {
  const st = fstate();
  const els = ['happy', 'diligent', 'wisdom', 'brave', 'free'];
  const grades = ['R', 'SR', 'SSR', 'UR'];
  const roles = ['manage', 'battle', 'balance'];
  return `
    <div class="fel-filters">
      <input class="fel-search" type="search" value="${esc(st.felQuery)}" placeholder="${esc(t('fel.search'))}" data-input="felQuery" aria-label="${esc(t('fel.search'))}" />
      <div class="segbar slim wrap">
        ${segBtn('el', 'all', t('fel.filterAll'), st.felEl === 'all')}
        ${els.map((k) => segBtn('el', k, L(ELEMENT_META[k].name), st.felEl === k)).join('')}
      </div>
      <div class="segbar slim wrap">
        ${segBtn('grade', 'all', t('fel.filterAll'), st.felGrade === 'all')}
        ${grades.map((k) => segBtn('grade', k, k, st.felGrade === k)).join('')}
      </div>
      <div class="segbar slim wrap">
        ${segBtn('role', 'all', t('fel.filterAll'), st.felRole === 'all')}
        ${roles.map((k) => segBtn('role', k, t('role.' + k), st.felRole === k)).join('')}
        ${segBtn('own', st.felOwn === 'missing' ? 'all' : 'missing', t('fel.onlyMissing'), st.felOwn === 'missing')}
      </div>
    </div>`;
}

function filteredList() {
  const st = s();
  return sortList(FELLOWS.map((def) => {
    const f = st.fellows[def.id];
    return { def, f, power: f ? B.fellowPower(f, def) : 0 };
  })).filter(({ def, f }) => matches(def, f));
}

function cardHtml({ def, f, power }) {
  const g = GRADE_META[def.grade];
  const on = !!f;
  const inParty = A.isInParty(def.id);
  return `<button class="fcard ${on ? '' : 'unowned'}" data-act="fellow" data-id="${def.id}" style="--gc:${g.color};--gs:${g.soft}">
    <div class="fcard-art">
      ${on ? `<img src="assets/chars/${def.id}.webp" alt="${esc(L(def.name))}" loading="lazy" draggable="false" />`
        : `<img class="fcard-ghost" src="assets/chars/${def.id}.webp" alt="" loading="lazy" draggable="false" />
           <span class="fcard-lockbadge">${icon('lock')}</span>`}
      <span class="fcard-grade">${def.grade}</span>
      ${on && f.aw ? `<span class="fcard-aw">★${f.aw}</span>` : ''}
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
}

function gridHtml() {
  const all = filteredList();
  if (!all.length) return `<div class="fel-empty">${esc(t('fel.noMatch'))}</div>`;
  const pages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, UIState.felPage || 1));
  UIState.felPage = page;
  const list = all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const pager = pages > 1
    ? `<div class="fel-pager">
        <button class="btn btn-ghost sm" data-act="felPage" data-p="prev" ${page <= 1 ? 'disabled' : ''}>${esc(t('fel.prev'))}</button>
        <span class="fel-pagenum">${page} / ${pages}</span>
        <button class="btn btn-ghost sm" data-act="felPage" data-p="next" ${page >= pages ? 'disabled' : ''}>${esc(t('fel.next'))}</button>
      </div>`
    : '';
  return list.map(cardHtml).join('') + pager;
}

/** 검색·필터는 그리드만 다시 그린다 — 입력 중 포커스를 잃지 않는다 */
export function renderFellowGrid() {
  const box = document.getElementById('felGrid');
  if (box) box.innerHTML = gridHtml();
}

export function renderFellows(root) {
  const st = s();
  fstate();
  const owned = Object.keys(st.fellows).length;
  const mode = UIState.felSort || 'grade';
  const tab = UIState.felTab === 'bond' ? 'bond' : 'dex';

  root.innerHTML = `
  <section class="view view-fel">
    <div class="fel-head">
      <div class="fel-count-box">
        <span class="fc-label">${esc(t('fel.count', { a: owned, b: FELLOWS.length }))}</span>
        <span class="fc-bar">${bar(owned / FELLOWS.length, 'thin')}</span>
      </div>
      <div class="fel-power">${icon('power')}<b>${fmtInt(A.power())}</b></div>
      <div class="fel-potion">${icon('potion')}<b>${fmt(st.potion)}</b></div>
    </div>
    <div class="segbar slim fel-tabs">
      <button class="seg ${tab === 'dex' ? 'on' : ''}" data-act="felTab" data-tab="dex">${esc(t('fel.tabDex'))}</button>
      <button class="seg ${tab === 'bond' ? 'on' : ''}" data-act="felTab" data-tab="bond">${esc(t('fel.tabBond'))}</button>
    </div>
    ${tab === 'bond' ? bondViewHtml() : `
    ${owned >= FELLOWS.length ? `<div class="dex-complete">${icon('crown')} ${esc(t('fel.dexDone', { n: FELLOWS.length }))} <small>${esc(t('fel.dexDoneSub'))}</small></div>` : ''}
    ${trainCardHtml()}
    <div class="segbar slim wrap">
      <button class="seg ${mode === 'grade' ? 'on' : ''}" data-act="felSort" data-mode="grade">${esc(t('fel.sortGrade'))}</button>
      <button class="seg ${mode === 'level' ? 'on' : ''}" data-act="felSort" data-mode="level">${esc(t('fel.sortLevel'))}</button>
      <button class="seg ${mode === 'power' ? 'on' : ''}" data-act="felSort" data-mode="power">${esc(t('fel.sortPower'))}</button>
      <button class="seg ${mode === 'aff' ? 'on' : ''}" data-act="felSort" data-mode="aff">${esc(t('fel.sortAff'))}</button>
    </div>
    ${filterBar()}
    <div class="fel-grid" id="felGrid">${gridHtml()}</div>`}
  </section>`;
}

/* ---------------- 훈련소 (4C-5) ---------------- */
function trainCardHtml() {
  const tr = A.trainInfo();
  if (!tr.open) return '';
  const done = tr.behind === 0;
  return `<div class="train-card ${done ? 'done' : ''}">
    <div class="tc-head">
      <span class="tc-title">${icon('users')} ${esc(t('train.title'))}</span>
      <b class="tc-lv">${esc(t('train.syncLv', { n: tr.syncLv }))}</b>
    </div>
    <div class="tc-note">${esc(done ? t('train.all') : t('train.behind', { n: tr.behind }))}</div>
    ${done ? '' : `<button class="btn btn-primary sm wide" data-act="trainSync">${icon('arrow')} ${esc(t('train.sync'))}</button>`}
    <div class="tc-sub">${esc(t('train.note'))}</div>
  </div>`;
}

/* ---------------- 인연 (4B-2) ---------------- */
function bondStageDots(stage) {
  return [1, 2, 3].map((i) => `<span class="bond-dot ${stage >= i ? 'on' : ''}"></span>`).join('');
}

function bondViewHtml() {
  const info = A.bondInfo();
  const cards = info.list.map((b) => {
    const a = FELLOW_BY_ID[b.a];
    const c = FELLOW_BY_ID[b.b];
    return `<button class="bond-card ${b.stage >= 1 ? 'inked' : ''} ${b.owned ? '' : 'locked'}" data-act="bond" data-id="${b.id}">
      <span class="bond-art">
        <img src="assets/chibi/${b.a}.webp" alt="" loading="lazy" draggable="false" class="${b.owned ? '' : 'ghost'}" />
        <img src="assets/chibi/${b.b}.webp" alt="" loading="lazy" draggable="false" class="${b.owned ? '' : 'ghost'}" />
      </span>
      <span class="bond-names">${esc(L(a.name))} · ${esc(L(c.name))}</span>
      <span class="bond-dots">${bondStageDots(b.stage)}</span>
      <span class="bond-sub">${b.owned ? esc(t('bond.here', { n: b.lv })) : esc(t('bond.locked'))}</span>
    </button>`;
  }).join('');
  return `
    <div class="bond-head">
      <div class="bond-sum">
        <b>${esc(t('bond.count', { a: info.inked, b: info.total }))}</b>
        <span>${esc(t('bond.fx', { a: (info.income * 100).toFixed(1), b: (info.power * 100).toFixed(1) }))}</span>
      </div>
      <div class="bond-tip">${esc(t('bond.tip'))}</div>
    </div>
    ${info.inked >= info.total ? `<div class="dex-complete">${icon('heart')} ${esc(t('bond.done', { n: info.total }))} <small>${esc(t('bond.doneSub'))}</small></div>` : ''}
    <div class="bond-grid">${cards}</div>`;
}

function openBond(id) {
  const info = A.bondInfo();
  const b = info.list.find((x) => x.id === id);
  if (!b) return;
  const a = FELLOW_BY_ID[b.a];
  const c = FELLOW_BY_ID[b.b];
  const st = s();
  const lvOf = (fid) => (st.fellows[fid] ? st.fellows[fid].lv : 0);
  const rows = BOND_LEVELS.map((need, i) => {
    const stage = i + 1;
    const on = b.stage >= stage;
    let reward;
    if (stage === 1) {
      reward = t('bond.fx', { a: (BOND_INCOME * 100).toFixed(1), b: (BOND_POWER * 100).toFixed(1) });
    } else if (stage === 2) {
      reward = t('bond.rewardShards', { n: (BOND_REWARD[2] || {}).shards || 0 });
    } else {
      const r = BOND_REWARD[3] || {};
      reward = t('bond.rewardOnce', { a: r.token || 0, b: r.crystal || 0 });
      if (b.prize && FELLOW_BY_ID[b.prize]) {
        const pn = L(FELLOW_BY_ID[b.prize].name);
        reward += ' · ' + t('bond.prize', { name: st.fellows[b.prize] ? `${pn} (${t('bond.prizeGot')})` : pn });
      }
    }
    return `<div class="bd-row ${on ? 'on' : ''}">
      <span class="bd-check">${on ? icon('check') : ''}</span>
      <span class="bd-label">${esc(t('bond.stage', { n: stage }))} · ${esc(t('bond.need', { n: need }))}</span>
      <span class="bd-rw">${esc(reward)}</span>
    </div>`;
  }).join('');
  const body = `
    <div class="bd">
      <div class="bd-hero">
        <div class="bd-face"><img src="assets/chars/${b.a}.webp" alt="" draggable="false" /><small>${esc(L(a.name))} · Lv ${lvOf(b.a) || '-'}</small></div>
        <div class="bd-face"><img src="assets/chars/${b.b}.webp" alt="" draggable="false" /><small>${esc(L(c.name))} · Lv ${lvOf(b.b) || '-'}</small></div>
      </div>
      <div class="bd-line">${esc(L(b.line))}</div>
      <div class="bd-stages">${rows}</div>
      <div class="bd-tip">${esc(t('bond.tip'))}</div>
      <button class="btn btn-ghost wide" data-close="modal" style="margin-bottom:12px">${esc(t('common.close'))}</button>
    </div>`;
  openModal({ title: '', body, cls: 'modal-fellow', bare: true });
}

/* ---------------- 호감도 (4C-4) ---------------- */
function heartRow(level) {
  return Array.from({ length: 10 }, (_, i) => `<span class="aff-heart ${i < level ? 'on' : ''}">${icon('heart')}</span>`).join('');
}

function affBlock(id, f, def) {
  const info = A.affInfo(id);
  if (!info) return '';
  const giftable = info.level < info.max && info.giftsLeft > 0;
  const eps = info.episodes || [];
  const epRows = eps.map((ep, i) => {
    const locked = !ep.unlocked;
    return `<button class="aff-ep ${locked ? 'locked' : ''} ${ep.read ? 'read' : ''}" data-act="episode" data-id="${id}" data-lv="${ep.lv}" ${locked ? 'disabled' : ''}>
      <span class="ae-no">${i + 1}</span>
      <span class="ae-tx">
        <b>${esc(L(ep.title))}</b>
        <small>${locked ? esc(t('aff.epLock', { n: ep.lv })) : ep.read ? esc(t('aff.epDone')) : esc(t('aff.epRead'))}</small>
      </span>
      <span class="ae-go">${locked ? icon('lock') : icon('chevron')}</span>
    </button>`;
  }).join('');

  return `<div class="fd-aff">
    <div class="fa-head">
      <span class="fa-title">${icon('heart')} ${esc(t('aff.title'))}</span>
      <b class="fa-lv">${esc(t('aff.level', { n: info.level }))}</b>
    </div>
    <div class="fa-hearts">${heartRow(info.level)}</div>
    <div class="fa-fx">
      <span class="fa-bonus">${esc(t('aff.bonus', { n: (info.pct * 100).toFixed(0) }))}</span>
      ${info.next ? `<span class="fa-next">${esc(t('aff.next', { n: info.next, p: (info.nextPct * 100).toFixed(0) }))}</span>` : `<span class="fa-next max">${esc(t('aff.max'))}</span>`}
    </div>
    <div class="fa-gift">
      <button class="btn btn-soft sm ${giftable && s().gold >= info.giftCost ? '' : 'is-disabled'}" data-act="gift" data-id="${id}" ${giftable ? '' : 'disabled'}>
        ${icon('gift')} ${esc(t('aff.gift'))}
        <small>${info.level >= info.max ? esc(t('aff.max')) : info.giftsLeft > 0 ? `${fmtInt(info.giftCost)} G · ${esc(t('aff.giftLeft', { n: info.giftsLeft }))}` : esc(t('aff.giftNow'))}</small>
      </button>
    </div>
    <div class="fa-howto">${esc(t('aff.howto'))}</div>
    ${eps.length ? `<div class="fa-eps-label">${esc(t('aff.episode'))}</div><div class="fa-eps">${epRows}</div>` : ''}
  </div>`;
}

/** 에피소드 읽기 — 처음이면 보상, 이후에는 다시 읽기 */
export function openEpisode(id, lv) {
  const def = FELLOW_BY_ID[id];
  const st = s();
  if (!def) return;
  const r = A.readEpisode(id, lv);
  if (!r.ok) {
    toast(t('aff.epLock', { n: r.need || lv }), { kind: 'warn', icon: 'lock' });
    sfx('error');
    return;
  }
  const ep = r.ep;
  const vars = { lord: st.lordName || L({ ko: '영주', ja: '領主' }), territory: st.territory || '' };
  const rw = ep.reward || {};
  const rwTx = [
    rw.crystal ? `<span>${icon('crystal')}+${rw.crystal}</span>` : '',
    rw.imperial ? `<span>${icon('crown')}+${rw.imperial}</span>` : '',
    rw.ticket ? `<span>${icon('ticket')}+${rw.ticket}</span>` : '',
  ].filter(Boolean).join('');
  const body = `<div class="ep">
    <div class="ep-head">
      <span class="ep-badge">${def.grade}</span>
      <div class="ep-title">${esc(L(ep.title))}</div>
      <div class="ep-sub">${esc(L(def.name))} · ${esc(L(def.title))}</div>
    </div>
    <div class="ep-scene">
      ${ep.scene.map((p) => `<p>${esc(fillNames(L(p), vars))}</p>`).join('')}
    </div>
    ${r.first && rwTx ? `<div class="ep-rw"><b>${esc(t('aff.epReward'))}</b>${rwTx}</div>` : ''}
    <button class="btn btn-ghost wide" data-close="modal">${esc(t('aff.epClose'))}</button>
  </div>`;
  openModal({ title: '', body, cls: 'modal-fellow', bare: true });
  sfx(r.first ? 'unlock' : 'open');
  if (r.first) toast(t('aff.epFirst'), { icon: 'book' });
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
  const asc = ownedNow ? A.ascendCost(f) : null;
  const shardGoal = !ownedNow ? 0 : (f.lb < 4 ? lbShards : (asc ? asc.shards : 0));
  const canAw = !!(ownedNow && asc && f.lb >= 4 && f.shards >= asc.shards && st.imperial >= asc.imperial);
  const lines = (def.lines && (def.lines[G.s.lang === 'ja' ? 'ja' : 'ko'] || def.lines.ko)) || [];
  const lordName = st.lordName || L({ ko: '영주', ja: '領主' });

  const u = def.unlock || {};
  const bondOf = u.type === 'bond' ? BOND_BY_ID[u.bond] : null;
  const howto = u.type === 'start'
    ? t('fel.start')
    : u.type === 'stage'
      ? t('fel.stage', { stage: `${Math.floor((u.stage - 1) / 10) + 1}-${((u.stage - 1) % 10) + 1}` })
      : u.type === 'summon'
        ? L({ ko: '소환에서 만날 수 있어요', ja: '召喚で出会えます' })
        : u.type === 'token'
          ? t('fel.token')
          : u.type === 'bond' && bondOf
            ? t('fel.bondHow', { a: L(FELLOW_BY_ID[bondOf.a].name), b: L(FELLOW_BY_ID[bondOf.b].name) })
            : u.type === 'dispatch' || u.type === 'imperial'
              ? t('fel.seat')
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
        <div class="fsk-name">${esc(L(def.skill.name))}${ownedNow && (f.aw || 0) >= 3 ? ` <span class="fsk-aw">${['', 'Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅴ'][Math.min(5, f.aw)]}</span>` : ''}</div>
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

      ${affBlock(id, f, def)}

      <div class="fd-lbrow">
        <div class="fd-lb">${[0, 1, 2, 3].map((i) => `<span class="lbstar ${i < f.lb ? 'on' : ''}">★</span>`).join('')}
          <span class="fd-lbnum">${esc(t('fel.lbShort', { n: f.lb }))}</span>
        </div>
        <div class="fd-assign-txt">${assignedB ? esc(t('fel.assignedTo', { b: L(assignedB.name) })) : esc(t('fel.notAssigned'))}</div>
      </div>

      <div class="fd-aw ${(f.aw || 0) > 0 ? 'on' : ''}">
        <div class="fd-aw-top">
          <span class="fd-aw-label">${icon('star')} ${esc(t('fel.aw'))}</span>
          <b class="fd-aw-num">${f.aw || 0}/5</b>
        </div>
        <div class="fd-aw-stars">${[1, 2, 3, 4, 5].map((i) => `<span class="awstar ${i <= (f.aw || 0) ? 'on' : ''}">★</span>`).join('')}</div>
        <div class="fd-aw-fx">${esc(t('fel.awEffect', {
          a: Math.round(B.AW_SKILL * 100 * (f.aw || 0)),
          b: Math.round(B.AW_PLACE * 100 * (f.aw || 0)),
          c: Math.round(B.AW_POWER * 100 * (f.aw || 0)),
        }))}</div>
        ${f.lb < 4
          ? `<div class="fd-hint">${esc(t('fel.awNeedLb'))}</div>`
          : (f.aw || 0) >= B.AW_MAX
            ? `<div class="max-note">${esc(t('fel.awMax'))}</div>`
            : `<div class="fd-aw-cost">
                <span>${icon('star')}${f.shards}/${asc ? asc.shards : 0}</span>
                <span class="crys">${icon('crown')}${st.imperial}/${asc ? asc.imperial : 0}</span>
              </div>
              <button class="btn btn-soft wide ${canAw ? '' : 'is-disabled'}" data-act="awup" data-id="${id}" ${canAw ? '' : 'disabled'}>
                ${esc(t('fel.awBtn'))}<small>${esc(t('fel.awStep', { n: (f.aw || 0) + 1 }))}</small>
              </button>`}
      </div>

      <div class="fd-shards">
        <div class="fd-shard-top"><span>${esc(t('fel.shards', { a: f.shards, b: shardGoal }))}</span>
        <span class="crys">${shardGoal ? `${icon(f.lb < 4 ? 'crystal' : 'crown')}${f.lb < 4 ? lbCrystal : asc.imperial}` : ''}</span></div>
        ${shardGoal ? bar(Math.min(1, f.shards / shardGoal)) : `<div class="max-note">${esc(t('common.max'))}</div>`}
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
act('felTab', (d) => {
  UIState.felTab = d.tab === 'bond' ? 'bond' : 'dex';
  UIState.felPage = 1;
  sfx('page');
  refreshUI();
});
act('felPage', (d) => {
  const pages = Math.max(1, Math.ceil(filteredList().length / PAGE_SIZE));
  const cur = UIState.felPage || 1;
  UIState.felPage = d.p === 'prev' ? Math.max(1, cur - 1) : Math.min(pages, cur + 1);
  sfx('page');
  renderFellowGrid();
});
act('bond', (d) => { sfx('open'); openBond(d.id); });
act('episode', (d) => { openEpisode(d.id, Number(d.lv)); });
act('gift', (d) => {
  const def = FELLOW_BY_ID[d.id];
  const r = A.giftFellow(d.id);
  if (!r.ok) {
    const map = { max: 'aff.giftFull', limit: 'aff.giftMax', gold: 'toast.gold' };
    toast(t(map[r.reason] || 'toast.locked'), { kind: 'warn', icon: r.reason === 'gold' ? 'gold' : 'heart' });
    sfx('error');
    return;
  }
  sfx('level');
  toast(t('aff.giftDone', { name: def ? L(def.name) : '', n: r.aff }), { icon: 'heart' });
  openFellow(d.id);
  refreshUI();
});
act('trainSync', () => {
  const r = A.syncTraining();
  if (!r.ok) { toast(t('train.locked'), { kind: 'warn', icon: 'lock' }); sfx('error'); return; }
  if (!r.raised) { toast(t('train.none'), { icon: 'users' }); sfx('click'); return; }
  sfx('unlock');
  toast(t('train.done', { n: r.raised }), { icon: 'users' });
  refreshUI();
});
act('felSort', (d) => { UIState.felSort = d.mode; UIState.felPage = 1; refreshUI(); });
act('felFilter', (d) => {
  const map = { el: 'felEl', grade: 'felGrade', role: 'felRole', own: 'felOwn' };
  const key = map[d.k];
  if (!key) return;
  UIState[key] = d.v;
  UIState.felPage = 1;
  sfx('click');
  renderFellowGrid();
  document.querySelectorAll('.fel-filters .seg').forEach((b) => {
    const on = (b.dataset.k === d.k && b.dataset.v === d.v);
    b.classList.toggle('on', on);
  });
});

// 검색 — 입력 중에는 그리드만 갈아 끼워 포커스를 지킨다
document.addEventListener('input', (e) => {
  const el = e.target.closest('[data-input="felQuery"]');
  if (!el) return;
  UIState.felQuery = el.value;
  UIState.felPage = 1;
  renderFellowGrid();
});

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

act('awup', (d) => {
  const r = A.ascendFellow(d.id);
  if (!r.ok) {
    const map = { shards: 'toast.shards', imperial: 'toast.imperial', needLb: 'toast.awNeedLb', max: 'toast.max' };
    toast(t(map[r.reason] || 'toast.locked'), { kind: 'warn' });
    sfx('error');
    return;
  }
  sfx('unlock');
  toast(t('toast.awUp', { n: r.aw }), { icon: 'star' });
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
