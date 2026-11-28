// 공통 UI — DOM 헬퍼 · 모달/시트 · 토스트 · 아이콘 조합
import { t, L, fmt, fmtInt, fmtTime, lang, isJa } from '../data/i18n.js';
import { icon, fellowSilhouette } from './sprites.js';
import { GRADE_META } from '../data/fellows.js';

export { t, L, fmt, fmtInt, fmtTime, icon, lang, isJa };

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

/* ---------- 화면 다시 그리기 ---------- */
let refresher = () => {};
export function setRefresher(fn) { refresher = fn; }
export function refreshUI() { refresher(); }

/* ---------- 화면 상태 ---------- */
export const UIState = {
  tab: 'village',
  offline: null,
  advSeg: 'stage',
  chapter: null,
  felSort: 'grade',
  sheetBuilding: null,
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
      fn(target.dataset, target, e);
      return;
    }
    const closeEl = e.target.closest('[data-close]');
    if (closeEl) {
      // 배경(백드롭)은 자기 자신을 눌렀을 때만 닫는다 (내부 클릭으로 닫히지 않게)
      const isBackdrop = closeEl.classList.contains('modal-back') || closeEl.classList.contains('sheet-back');
      if (isBackdrop && e.target !== closeEl) return;
      const kind = closeEl.dataset.close;
      if (kind === 'modal') closeModal();
      else if (kind === 'sheet') closeSheet();
    }
  });
}

/* ---------- 토스트 ---------- */
let toastSeq = 0;
export function toast(msg, opts = {}) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const id = 'ts' + (++toastSeq);
  const node = el(`<div class="toast ${opts.kind || ''}" id="${id}">
    ${opts.icon ? `<span class="toast-ic">${icon(opts.icon)}</span>` : ''}
    <span class="toast-tx">${esc(msg)}</span>
  </div>`);
  root.appendChild(node);
  requestAnimationFrame(() => node.classList.add('in'));
  setTimeout(() => {
    node.classList.remove('in');
    setTimeout(() => node.remove(), 260);
  }, opts.ms || 2400);
  while (root.children.length > 3) root.firstElementChild.remove();
}

/* ---------- 모달 ---------- */
let modalNode = null;
export function openModal(opts) {
  closeModal();
  const root = document.getElementById('modal-root');
  const node = el(`<div class="modal-back" data-close="modal">
    <div class="modal ${opts.cls || ''}" role="dialog" aria-modal="true">
      <div class="modal-head">
        <div>
          <div class="modal-title">${opts.title || ''}</div>
          ${opts.sub ? `<div class="modal-sub">${opts.sub}</div>` : ''}
        </div>
        <button class="icon-btn" data-close="modal" aria-label="${t('common.close')}">${icon('x')}</button>
      </div>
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
  wireArt(node);
  return node;
}

export function closeModal() {
  if (!modalNode) return;
  const n = modalNode;
  modalNode = null;
  n.classList.remove('in');
  setTimeout(() => n.remove(), 180);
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
  node.addEventListener('click', (e) => { if (e.target === node) closeSheet(); });
  root.appendChild(node);
  requestAnimationFrame(() => node.classList.add('in'));
  sheetNode = node;
  wireArt(node);
  return node;
}

export function closeSheet() {
  if (!sheetNode) return;
  const n = sheetNode;
  sheetNode = null;
  n.classList.remove('in');
  setTimeout(() => n.remove(), 180);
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
      dismissible: true,
    });
    const done = (v) => { closeModal(); resolve(v); };
    node.querySelector('#cf-ok').addEventListener('click', () => done(true));
    node.querySelector('#cf-no').addEventListener('click', () => done(false));
    node.addEventListener('click', (e) => { if (e.target === node) resolve(false); });
  });
}

/* ---------- 조각 ---------- */
export function icoChip(name, value, cls = '') {
  return `<span class="chip ${cls}">${icon(name)}<b>${value}</b></span>`;
}

export function rewardChips(got) {
  return (got || []).map((r) => {
    if (r.t === 'fellow') {
      const nm = r.name || '';
      return `<span class="chip chip-got">${icon('heart')}<b>${esc(nm)}</b></span>`;
    }
    if (r.t === 'shards') return `<span class="chip chip-got">${icon('star')}<b>+${r.n}</b></span>`;
    if (r.t === 'building') return `<span class="chip chip-got">${icon('cart')}<b>${esc(r.name || '')}</b></span>`;
    const known = ['gold', 'crystal', 'ticket', 'token'].includes(r.t);
    if (!known) return '';
    return `<span class="chip chip-got">${icon(r.t)}<b>+${fmt(r.n)}</b></span>`;
  }).join('');
}

export function bar(pct, cls = '') {
  const p = Math.max(0, Math.min(100, pct * 100));
  return `<div class="bar ${cls}"><i style="width:${p.toFixed(1)}%"></i></div>`;
}

/* ---------- 동료 아트 ---------- */
export function fellowArtHTML(def, opts = {}) {
  const g = GRADE_META[def.grade] || GRADE_META.R;
  const name = L(def.name);
  return `<div class="fart ${opts.cls || ''}" style="--gc:${g.color};--gs:${g.soft}">
    <div class="fart-sil">${fellowSilhouette(def.grade)}</div>
    <div class="fart-ini">${esc(name.slice(0, 1))}</div>
    <div class="fart-glow"></div>
    <img class="fart-img" data-art="${def.id}" alt="${esc(name)}" />
    <div class="fart-badge">${def.grade}</div>
  </div>`;
}

const artCache = new Map();

function probe(url) {
  return fetch(url, { method: 'HEAD', cache: 'no-store' })
    .then((r) => (r.ok ? url : null))
    .catch(() => null);
}

export function probeArt(id) {
  if (artCache.has(id)) return artCache.get(id);
  const base = new URL('assets/chars/', location.href);
  const p = probe(new URL(id + '.webp', base).href)
    .then((r) => r || probe(new URL(id + '.png', base).href));
  artCache.set(id, p);
  return p;
}

export function wireArt(root = document) {
  const imgs = $$('img[data-art]', root);
  imgs.forEach((img) => {
    if (img.dataset.wired) return;
    img.dataset.wired = '1';
    probeArt(img.dataset.art).then((src) => {
      if (!src) return;
      img.addEventListener('load', () => img.classList.add('ok'));
      img.src = src;
    });
  });
}

export function gradeColor(grade) {
  return (GRADE_META[grade] || GRADE_META.R).color;
}
