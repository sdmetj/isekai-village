// 공통 UI — DOM 헬퍼 · 모달/시트 · 토스트 · 액션 위임
import { t, L, fmt, fmtInt, fmtTime, lang } from '../data/i18n.js?v=3.0.13';
import { icon, asset, rankEmblem } from './sprites.js?v=3.0.13';
import { GRADE_META } from '../data/fellows.js?v=3.0.13';
import { sfx } from '../audio.js?v=3.0.13';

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
    if (['gold', 'crystal', 'ticket', 'token'].includes(r.t)) return chip(r.t, '+' + fmt(r.n));
    return '';
  }).join('');
}

export function bar(pct, cls = '') {
  const p = Math.max(0, Math.min(100, pct * 100));
  return `<div class="bar ${cls}"><i style="width:${p.toFixed(1)}%"></i></div>`;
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
