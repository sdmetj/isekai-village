// [소환] — 천장 카운터 · 1회/10연 · 무료 · 증표 교환 · 도감
import { FELLOWS, FELLOW_BY_ID, GRADE_META, GRADE_ORDER } from '../data/fellows.js?v=4.0.0-alpha';
import { ELEMENT_META } from '../data/buildings.js?v=4.0.0-alpha';
import * as A from '../core/actions.js?v=4.0.0-alpha';
import { G } from '../core/state.js?v=4.0.0-alpha';
import {
  t, L, fmt, fmtInt, icon, act, esc, openModal, closeModal, toast, bar, refreshUI, gradeTag,
} from './common.js?v=4.0.0-alpha';
import { summonPortal } from './sprites.js?v=4.0.0-alpha';
import { sfx } from '../audio.js?v=4.0.0-alpha';

const s = () => G.s;
const SHARDS = { R: 10, SR: 20, SSR: 40, UR: 80 };

export function renderSummon(root) {
  const st = s();
  const owned = Object.keys(st.fellows).length;
  const freeReady = A.freeSummonReady();
  const pityLeft = 80 - st.pity;
  root.innerHTML = `
  <section class="view view-summon">
    <div class="pity-card">
      <div class="sp-top"><span>${esc(t('sum.pity', { n: pityLeft }))}</span><b>${st.pity}/80</b></div>
      ${bar(st.pity / 80, 'pity')}
      <div class="sp-desc">${esc(t('sum.pityDesc'))}</div>
    </div>

    <div class="sum-stage">
      <div class="sum-halo"></div>
      <div class="sum-portal">${summonPortal()}</div>
      <div class="sum-glow"></div>
    </div>

    <div class="sum-actions">
      <button class="btn btn-primary wide btn-lg" data-act="sum10">
        ${esc(t('sum.ten'))}
        <small>${icon('ticket')} ${A.summonCountFor(10)} · ${icon('crystal')} 900</small>
      </button>
      <div class="sum-row">
        <button class="btn btn-soft" data-act="sum1">${esc(t('sum.once'))}<small>${icon('ticket')} 1 · ${icon('crystal')} 100</small></button>
        <button class="btn ${freeReady ? 'btn-accent' : 'btn-ghost'} ${freeReady ? '' : 'is-disabled'}" data-act="sumFree">
          ${esc(freeReady ? t('sum.free') : t('sum.freeUsed'))}<small>${esc(t('sum.freeNote'))}</small>
        </button>
      </div>
      <div class="sum-rate">${esc(t('sum.rate'))}</div>
    </div>

    <div class="sum-foot">
      <button class="btn btn-soft wide" data-act="exchange">
        ${icon('token')} ${esc(t('sum.exchange'))} <small>${st.token}/10</small>
      </button>
      <div class="dex-head"><span>${esc(t('sum.dex', { a: owned }))}</span></div>
      <div class="dex-grid">
        ${FELLOWS.slice().sort((a, b) => GRADE_ORDER[b.grade] - GRADE_ORDER[a.grade]).map((def) => {
          const has = !!st.fellows[def.id];
          return `<div class="dex-cell ${has ? '' : 'off'}" style="--gc:${GRADE_META[def.grade].color}">
            ${has ? `<img src="assets/chars/${def.id}.webp" alt="" loading="lazy" />`
              : `<img class="dex-ghost" src="assets/chars/${def.id}.webp" alt="" loading="lazy" /><span class="dex-q">?</span>`}
            <small>${def.grade}</small>
          </div>`;
        }).join('')}
      </div>
    </div>
  </section>`;
}

function resultModal(results) {
  const best = results.reduce((a, r) => (GRADE_ORDER[r.grade] > GRADE_ORDER[a.grade] ? r : a), results[0]);
  // 등급별 팡파르 — UR은 금백 컷인 전용 음색(V4 4A-4)
  setTimeout(() => {
    if (best.grade === 'UR') sfx('gacha_ur');
    else if (best.grade === 'SSR') sfx('unlock');
  }, 240);
  const body = `
    <div class="sum-result">
      <div class="sr-flash ${best.grade}">${GRADE_ORDER[best.grade] >= 3 ? best.grade : best.grade === 'SR' ? 'SR' : ''}</div>
      <div class="pull-grid ${results.length > 1 ? 'ten' : 'one'}">
        ${results.map((r, i) => {
          const def = FELLOW_BY_ID[r.id];
          const g = GRADE_META[def.grade];
          return `<div class="pull-card ${r.grade}" style="--gc:${g.color};--gs:${g.soft};--i:${i}">
            <div class="pc-art"><img src="assets/chars/${def.id}.webp" alt="${esc(L(def.name))}" draggable="false" /></div>
            <div class="pc-name">${esc(L(def.name))}</div>
            <div class="pc-tag ${r.isNew ? 'new' : 'dup'}">${esc(r.isNew ? t('sum.new') : t('sum.dup', { n: SHARDS[def.grade] }))}</div>
            <span class="pc-grade">${def.grade}</span>
          </div>`;
        }).join('')}
      </div>
      <div class="pull-foot">
        <span>${esc(t('sum.pity', { n: 80 - s().pity }))}</span>
      </div>
      <div class="br-actions">
        <button class="btn btn-ghost" data-close="modal">${esc(t('common.close'))}</button>
        <button class="btn btn-primary" id="again">${esc(t('sum.again'))}</button>
      </div>
    </div>`;
  const node = openModal({ title: '', body, cls: 'modal-summon', bare: true });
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
    sfx('error');
    refreshUI();
    return;
  }
  sfx('gacha');
  refreshUI();
  resultModal(r.results);
}

act('sum1', () => doPull(1));
act('sum10', () => doPull(10));

act('sumFree', () => {
  const r = A.doFreeSummon();
  if (!r.ok) { toast(t('sum.freeUsed'), { kind: 'warn' }); sfx('error'); return; }
  sfx('gacha');
  refreshUI();
  resultModal(r.results);
});

act('exchange', () => {
  const st = s();
  const body = `
    <p class="exchange-note">${esc(t('sum.exchangeBody'))}</p>
    <div class="exchange-list">
      ${FELLOWS.filter((f) => f.grade !== 'UR').slice().sort((a, b) => GRADE_ORDER[b.grade] - GRADE_ORDER[a.grade]).map((def) => {
        const has = !!st.fellows[def.id];
        const g = GRADE_META[def.grade];
        const can = st.token >= 10;
        return `<div class="ex-row">
          <div class="ex-badge" style="--gc:${g.color}">${def.grade}</div>
          <div class="ex-name">${esc(L(def.name))}<small>${esc(L(def.title))}</small></div>
          <div class="ex-state">${has ? esc(t('sum.owned')) : `${icon('token')} 10`}</div>
          <button class="btn btn-soft sm ${can ? '' : 'is-disabled'}" data-act="exchangeDo" data-id="${def.id}">${esc(t('sum.exchangeBtn'))}</button>
        </div>`;
      }).join('')}
    </div>`;
  openModal({ title: t('sum.exchange'), sub: `${st.token}/10`, body, cls: 'modal-tall' });
});

act('exchangeDo', (d) => {
  const r = A.exchangeFellow(d.id);
  if (!r.ok) { toast(t('toast.token'), { kind: 'warn', icon: 'token' }); sfx('error'); return; }
  const def = FELLOW_BY_ID[d.id];
  sfx('unlock');
  toast(`${L(def.name)} ${r.isNew ? t('sum.new') : t('sum.dup', { n: 40 })}`, { icon: 'heart' });
  closeModal();
  refreshUI();
});
