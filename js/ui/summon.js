// [소환] — 천장 카운터 · 단차/10연 · 증표 교환 · 도감
import { FELLOWS, FELLOW_BY_ID, GRADE_META, GRADE_ORDER } from '../data/fellows.js';
import { ELEMENT_META } from '../data/buildings.js';
import * as A from '../core/actions.js';
import { G } from '../core/state.js';
import {
  t, L, fmt, fmtInt, icon, openModal, closeModal, toast, act,
  esc, bar, fellowArtHTML, wireArt, refreshUI,
} from './common.js';
import { summonPortal } from './sprites.js';

const s = () => G.s;

const SHARDS = { R: 10, SR: 20, SSR: 40 };

export function renderSummon(root) {
  const st = s();
  const owned = Object.keys(st.fellows).length;
  const freeReady = A.freeSummonReady();
  const pityLeft = 80 - st.pity;
  root.innerHTML = `
  <section class="view view-summon">
    <div class="sum-pity">
      <div class="sp-top"><span>${t('sum.pity', { n: pityLeft })}</span><b>${st.pity}/80</b></div>
      ${bar(st.pity / 80, 'pity')}
      <div class="sp-desc">${t('sum.pityDesc')}</div>
    </div>

    <div class="sum-stage">
      <div class="sum-portal">${summonPortal()}</div>
      <div class="sum-glow"></div>
    </div>

    <div class="sum-actions">
      <button class="btn btn-primary wide big" data-act="sum10">
        ${t('sum.ten')}
        <small>${icon('ticket')} ${A.summonCountFor(10)} · ${icon('crystal')} 900</small>
      </button>
      <div class="sum-row">
        <button class="btn btn-soft" data-act="sum1">${t('sum.once')}<small>${icon('ticket')} 1 · ${icon('crystal')} 100</small></button>
        <button class="btn ${freeReady ? 'btn-accent' : 'btn-ghost'} ${freeReady ? '' : 'is-disabled'}" data-act="sumFree">
          ${freeReady ? t('sum.free') : t('sum.freeUsed')}<small>${t('sum.freeNote')}</small>
        </button>
      </div>
      <div class="sum-rate">${t('sum.rate')}</div>
    </div>

    <div class="sum-foot">
      <button class="btn btn-soft wide" data-act="exchange">
        ${icon('token')} ${t('sum.exchange')} <small>${st.token}/10</small>
      </button>
      <div class="dex-head"><span>${t('sum.dex', { a: owned })}</span></div>
      <div class="dex-grid">
        ${FELLOWS.slice().sort((a, b) => GRADE_ORDER[b.grade] - GRADE_ORDER[a.grade]).map((def) => {
          const has = !!st.fellows[def.id];
          return `<div class="dex-cell ${has ? '' : 'off'}" style="--gc:${GRADE_META[def.grade].color}">
            <span>${esc(L(def.name).slice(0, 1))}</span>
            <small>${def.grade}</small>
          </div>`;
        }).join('')}
      </div>
    </div>
  </section>`;
  wireArt(root);
}

function resultModal(results) {
  const best = results.reduce((a, r) => (GRADE_ORDER[r.grade] > GRADE_ORDER[a.grade] ? r : a), results[0]);
  const body = `
    <div class="sum-result">
      <div class="sr-title">${GRADE_ORDER[best.grade] === 3 ? 'SSR' : best.grade === 'SR' ? 'SR' : ''}</div>
      <div class="pull-grid ${results.length > 1 ? 'ten' : 'one'}">
        ${results.map((r, i) => {
          const def = FELLOW_BY_ID[r.id];
          const g = GRADE_META[def.grade];
          return `<div class="pull-card ${r.grade}" style="--gc:${g.color};--gs:${g.soft};--i:${i}">
            <div class="pc-art">${fellowArtHTML(def)}</div>
            <div class="pc-name">${esc(L(def.name))}</div>
            <div class="pc-tag ${r.isNew ? 'new' : 'dup'}">${r.isNew ? t('sum.new') : t('sum.dup', { n: SHARDS[def.grade] })}</div>
          </div>`;
        }).join('')}
      </div>
      <div class="pull-foot">
        <span>${t('sum.ticket', { n: s().ticket })}</span>
        <span>${t('sum.pity', { n: 80 - s().pity })}</span>
      </div>
      <div class="br-actions">
        <button class="btn btn-ghost" data-close="modal">${t('common.close')}</button>
        <button class="btn btn-primary" id="again">${t('sum.again')}</button>
      </div>
    </div>`;
  const node = openModal({ title: '', body, cls: 'modal-summon' });
  wireArt(node);
  const again = node.querySelector('#again');
  if (again) again.addEventListener('click', () => {
    const count = results.length;
    closeModal();
    doPull(count);
  });
}

function doPull(count) {
  const st = s();
  const useCrystal = st.ticket < A.summonCountFor(count);
  const r = A.doSummon(count, useCrystal);
  if (!r.ok) {
    toast(r.reason === 'ticket' ? t('toast.ticket') : t('toast.crystal'), { kind: 'warn', icon: r.reason === 'ticket' ? 'ticket' : 'crystal' });
    refreshUI();
    return;
  }
  refreshUI();
  resultModal(r.results);
}

act('sum1', () => doPull(1));
act('sum10', () => doPull(10));

act('sumFree', () => {
  const r = A.doFreeSummon();
  if (!r.ok) { toast(t('sum.freeUsed'), { kind: 'warn' }); return; }
  toast(t('toast.freeDone'), { icon: 'star' });
  refreshUI();
  resultModal(r.results);
});

/* ---------- 증표 교환 ---------- */
act('exchange', () => {
  const st = s();
  const body = `
    <p class="exchange-note">${esc(t('sum.exchangeBody'))}</p>
    <div class="exchange-list">
      ${FELLOWS.slice().sort((a, b) => GRADE_ORDER[b.grade] - GRADE_ORDER[a.grade]).map((def) => {
        const has = !!st.fellows[def.id];
        const g = GRADE_META[def.grade];
        const can = st.token >= 10;
        return `<div class="ex-row">
          <div class="ex-badge" style="--gc:${g.color}">${def.grade}</div>
          <div class="ex-name">${esc(L(def.name))}<small>${esc(L(def.title))}</small></div>
          <div class="ex-state">${has ? t('sum.owned') : `${icon('token')} 10`}</div>
          <button class="btn btn-soft sm ${can ? '' : 'is-disabled'}" data-act="exchangeDo" data-id="${def.id}">${t('sum.exchangeBtn')}</button>
        </div>`;
      }).join('')}
    </div>`;
  openModal({ title: t('sum.exchange'), sub: `${icon('token')} ${st.token}/10`, body });
});

act('exchangeDo', (d) => {
  const r = A.exchangeFellow(d.id);
  if (!r.ok) { toast(t('toast.token'), { kind: 'warn', icon: 'token' }); return; }
  const def = FELLOW_BY_ID[d.id];
  toast(`${L(def.name)} ${r.isNew ? t('sum.new') : t('sum.dup', { n: 40 })}`, { icon: 'heart' });
  closeModal();
  refreshUI();
});
