// 공통 UI — DOM 헬퍼 · 모달/시트 · 토스트 · 액션 위임
import { t, L, fmt, fmtInt, fmtTime, lang } from '../data/i18n.js?v=4.0.0-rc1';
import { icon, asset, rankEmblem } from './sprites.js?v=4.0.0-rc1';
import { GRADE_META } from '../data/fellows.js?v=4.0.0-rc1';
import { ELEMENT_META } from '../data/buildings.js?v=4.0.0-rc1';
import { sfx } from '../audio.js?v=4.0.0-rc1';

export { t, L, fmt, fmtInt, fmtTime, icon, lang, rankEmblem };

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function el(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html.trim();
  return tpl.content.firstElementChild;
}

export function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ---------- 다시 그리기 ---------- */
let refresher = () => {};
export function setRefresher(fn) { refresher = fn; }
export function refreshUI() { refresher(); }

/** 짧은 진동 — 모바일에서 손맛만 더한다 (지원하지 않으면 조용히 넘어감) */
export function haptic(ms = 12) {
  try {
    if (navigator && typeof navigator.vibrate === 'function') navigator.vibrate(ms);
  } catch (e) { /* 무시 */ }
}

export const UIState = {
  tab: 'village',
  offline: null,
  advSeg: 'stage',
  chapter: null,
  felSort: 'grade',
  sheetBuilding: null,
  partyEdit: false,
  domainTab: 'rank',
  schoolTab: 'students',
  kingdomSheet: null,
  walkers: [],
};

/* ---------- 액션 위임 ---------- */
export const ACT = {};
export function act(name, fn) { ACT[name] = fn; }

export function bindActions() {
  document.addEventListener('click', (e) => {
    const target = e.target.closest('[data-act]');
    if (target) {
      if (target.hasAttribute('disabled') || target.classList.contains('is-disabled')) return;
      const fn = ACT[target.dataset.act];
      if (!fn) return;
      e.preventDefault();
      if (!target.dataset.silent) sfx('click');
      fn(target.dataset, target, e);
      return;
    }
    const closeEl = e.target.closest('[data-close]');
    if (closeEl) {
      const isBackdrop = closeEl.classList.contains('modal-back') || closeEl.classList.contains('sheet-back');
      if (isBackdrop && e.target !== closeEl) return;
      const kind = closeEl.dataset.close;
      if (kind === 'modal') closeModal();
      else if (kind === 'sheet') closeSheet();
      sfx('click');
    }
  }, { passive: false });
}

/* ---------- 토스트 ---------- */
let toastSeq = 0;
/** opts.html: 내부에서 만든 마크업(icon 등)만 넘긴다. 사용자 입력·번역문은 반드시 기본값(이스케이프)으로. */
export function toast(msg, opts = {}) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const node = el(`<div class="toast ${opts.kind || ''}">
    ${opts.icon ? `<span class="toast-ic">${icon(opts.icon)}</span>` : ''}
    <span class="toast-tx">${opts.html ? msg : esc(msg)}</span>
  </div>`);
  root.appendChild(node);
  requestAnimationFrame(() => node.classList.add('in'));
  setTimeout(() => {
    node.classList.remove('in');
    setTimeout(() => node.remove(), 280);
  }, opts.ms || 2200);
  while (root.children.length > 3) root.firstElementChild.remove();
}

/* ---------- 모달 ---------- */
let modalNode = null;
export function openModal(opts) {
  closeModal();
  const root = document.getElementById('modal-root');
  const node = el(`<div class="modal-back" data-close="modal">
    <div class="modal ${opts.cls || ''}" role="dialog" aria-modal="true">
      ${opts.bare ? '' : `<div class="modal-head">
        <div class="mh-text">
          <div class="modal-title">${opts.title || ''}</div>
          ${opts.sub ? `<div class="modal-sub">${opts.sub}</div>` : ''}
        </div>
        <button class="icon-btn" data-close="modal" aria-label="${t('common.close')}">${icon('x')}</button>
      </div>`}
      <div class="modal-body">${opts.body || ''}</div>
      ${opts.foot ? `<div class="modal-foot">${opts.foot}</div>` : ''}
    </div>
  </div>`);
  node.addEventListener('click', (e) => {
    if (e.target === node && opts.dismissible !== false) closeModal();
  });
  root.appendChild(node);
  requestAnimationFrame(() => node.classList.add('in'));
  modalNode = node;
  return node;
}

export function closeModal() {
  if (!modalNode) return;
  const n = modalNode;
  modalNode = null;
  n.classList.remove('in');
  setTimeout(() => n.remove(), 200);
}

export function modalOpen() { return !!modalNode; }

/* ---------- 바텀 시트 ---------- */
let sheetNode = null;
export function openSheet(html, cls = '') {
  closeSheet();
  const root = document.getElementById('sheet-root');
  const node = el(`<div class="sheet-back" data-close="sheet">
    <div class="sheet ${cls}" role="dialog" aria-modal="true">
      <div class="sheet-grip"></div>
      ${html}
    </div>
  </div>`);
  root.appendChild(node);
  requestAnimationFrame(() => node.classList.add('in'));
  sheetNode = node;
  return node;
}

export function closeSheet() {
  UIState.kingdomSheet = null;
  if (!sheetNode) return;
  const n = sheetNode;
  sheetNode = null;
  n.classList.remove('in');
  setTimeout(() => n.remove(), 200);
}

export function overlayOpen() { return !!modalNode || !!sheetNode; }

/* ---------- 확인창 ---------- */
export function confirmBox({ title, body, ok, cancel }) {
  return new Promise((resolve) => {
    const node = openModal({
      title: esc(title),
      cls: 'modal-sm',
      body: `<p class="confirm-body">${esc(body)}</p>`,
      foot: `<button class="btn btn-ghost" id="cf-no">${esc(cancel || t('common.cancel'))}</button>
             <button class="btn btn-primary" id="cf-ok">${esc(ok || t('common.ok'))}</button>`,
    });
    const done = (v) => { closeModal(); resolve(v); };
    node.querySelector('#cf-ok').addEventListener('click', () => done(true));
    node.querySelector('#cf-no').addEventListener('click', () => done(false));
    node.addEventListener('click', (e) => { if (e.target === node) resolve(false); });
  });
}

/* ---------- 조각 ---------- */
export function chip(name, value, cls = '') {
  return `<span class="chip ${cls}">${icon(name)}<b>${value}</b></span>`;
}

export function rewardChips(got) {
  return (got || []).map((r) => {
    if (r.t === 'fellow') return chip('heart', esc(r.name || ''));
    if (r.t === 'shards') return chip('star', '+' + r.n);
    if (r.t === 'building') return chip('home', esc(r.name || ''));
    if (r.t === 'soldiers') return chip('soldier', '+' + r.n);
    if (r.t === 'imperial') return chip('crown', '+' + fmt(r.n));
    if (['gold', 'crystal', 'ticket', 'token'].includes(r.t)) return chip(r.t, '+' + fmt(r.n));
    return '';
  }).join('');
}

export function bar(pct, cls = '') {
  const p = Math.max(0, Math.min(100, pct * 100));
  return `<div class="bar ${cls}"><i style="width:${p.toFixed(1)}%"></i></div>`;
}

/** 속성 칩 — 적 속성·편성 속성을 색점으로 표시 */
export function elemChip(el, label = '') {
  const m = el ? ELEMENT_META[el] : null;
  if (!m) return '';
  return `<span class="elem-chip" style="--ec:${m.color}"><i></i>${esc(label || L(m.name))}</span>`;
}

/* ---------- 기여도 분해 (전투·수익 공용) ----------
   rows: [{ k, pct?, amt, ... }] — amt의 합이 total이 되는 단일 출처(core/mods.js)를 그대로 받아 쓴다. */
export const CONTRIB_COLORS = {
  base: '#8fa6c8', soldiers: '#8fa6c8', vanguard: '#c9a05a',
  element: '#3fa3ad', formation: '#e8c07a', role: '#a894e8', skill: '#e8798f',
  facility: '#8fa6c8', placement: '#3fa3ad', assist: '#7ad0b0', grad: '#7a72d6', achieve: '#c9a05a',
  knight: '#e8c07a', castle: '#c9a05a', nodes: '#4f9e74', kingdom: '#7a72d6',
  prestige: '#e8798f', tax: '#9fe0b8', upkeep: '#df7189',
};
const PLAIN_KEYS = ['base', 'soldiers', 'vanguard', 'facility', 'tax'];

/** 누적 막대 — 각 항목이 전체에서 차지하는 몫 */
export function contribBar(rows, total) {
  const sum = Math.max(1, Math.round(total || 0));
  return `<div class="ct-bar">${(rows || [])
    .filter((r) => r.amt > 0)
    .map((r) => `<i style="width:${((r.amt / sum) * 100).toFixed(2)}%;background:${CONTRIB_COLORS[r.k] || '#8fa6c8'}"></i>`)
    .join('')}</div>`;
}

/** 항목별 행 — prefix는 i18n 접두사('dmg' 또는 'mods'), opts.minAmt보다 작은 항목은 숨긴다 */
export function contribRows(rows, prefix = 'dmg', opts = {}) {
  const minAmt = opts.minAmt || 0;
  const num = (n) => (Math.abs(n) < 10 ? fmt(n) : fmtInt(n));
  return (rows || [])
    .filter((r) => (r.amt || r.pct) && Math.abs(r.amt || 0) >= minAmt)
    .map((r) => {
      const pct = r.pct ? `<i class="ct-pct">${r.pct < 0.01 ? '+<1%' : `+${Math.round(r.pct * 100)}%`}</i>` : '';
      const plain = PLAIN_KEYS.includes(r.k);
      const val = (plain ? '' : r.amt >= 0 ? '+' : '') + num(r.amt);
      return `<div class="ct-row ${r.pct ? 'up' : ''}"><span>${esc(t(prefix + '.' + r.k))} ${pct}</span><b>${val}</b></div>`;
    })
    .join('');
}

/* ---------- 동료 이미지 ---------- */
export function portrait(def, cls = '') {
  const g = GRADE_META[def.grade] || GRADE_META.R;
  return `<div class="portrait ${cls}" style="--gc:${g.color};--gs:${g.soft}">
    <img src="${asset('assets/chars/' + def.id + '.webp')}" alt="${esc(L(def.name))}" draggable="false" loading="lazy" />
    <span class="portrait-frame"></span>
  </div>`;
}

export function gradeTag(grade) {
  const g = GRADE_META[grade] || GRADE_META.R;
  return `<span class="grade-tag" style="--gc:${g.color};--gs:${g.soft}">${grade}</span>`;
}

export function pageTitle(text, sub) {
  return `<div class="page-title"><span>${esc(text)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</div>`;
}
