// [소환] — 위시리스트 · 주간 순환 픽업 · 천장 분리(UR 80 / SSR 20) · 1회/10연 · 무료 · 증표 교환 · 도감
import { FELLOWS, FELLOW_BY_ID, GRADE_META, GRADE_ORDER } from '../data/fellows.js?v=4.0.0-beta3';
import { ELEMENT_META } from '../data/buildings.js?v=4.0.0-beta3';
import * as A from '../core/actions.js?v=4.0.0-beta3';
import { G } from '../core/state.js?v=4.0.0-beta3';
import {
  t, L, fmt, fmtInt, icon, act, esc, openModal, closeModal, toast, bar, refreshUI, gradeTag,
} from './common.js?v=4.0.0-beta3';
import { summonPortal, chibiImg } from './sprites.js?v=4.0.0-beta3';
import { sfx } from '../audio.js?v=4.0.0-beta3';

const s = () => G.s;
const SHARDS = { R: 10, SR: 20, SSR: 40, UR: 80 };
const GRADE_LABEL = { R: 'R', SR: 'SR', SSR: 'SSR', UR: 'UR' };

function wishRow(grade, id) {
  const def = id ? FELLOW_BY_ID[id] : null;
  const g = GRADE_META[grade];
  const owned = !!(def && s().fellows[def.id]);
  return `<div class="wish-slot ${def ? 'on' : ''}" style="--gc:${g.color};--gs:${g.soft}">
    <span class="ws-grade">${GRADE_LABEL[grade]}</span>
    ${def
      ? `<img class="ws-face" src="assets/chibi/${def.id}.webp" alt="" loading="lazy" />
         <span class="ws-name">${esc(L(def.name))}${owned ? `<small>${esc(t('sum.ownedShort'))}</small>` : ''}</span>`
      : `<span class="ws-name dim">${esc(t('sum.wishNone'))}</span>`}
  </div>`;
}

export function renderSummon(root) {
  const st = s();
  const owned = Object.keys(st.fellows).length;
  const freeReady = A.freeSummonReady();
  const pity = A.pityInfo(st);
  const wish = A.wishInfo(st);
  const pick = A.pickupFellow();
  const pickMeta = pick ? GRADE_META[pick.grade] : null;

  root.innerHTML = `
  <section class="view view-summon">
    <div class="pity-card">
      <div class="sp-top"><span>${esc(t('sum.pityUR', { n: pity.urLeft }))}</span><b>${pity.ur}/${A.PITY_UR}</b></div>
      ${bar(pity.ur / A.PITY_UR, 'pity')}
      <div class="sp-top ssr"><span>${esc(t('sum.pitySSR', { n: pity.ssrLeft }))}</span><b>${pity.ssr}/${A.PITY_SSR}</b></div>
      ${bar(pity.ssr / A.PITY_SSR, 'pity ssr')}
      <div class="sp-desc">${esc(t('sum.pityDesc'))}</div>
    </div>

    ${pick ? `
    <div class="pickup-card" style="--gc:${pickMeta.color};--gs:${pickMeta.soft}">
      <div class="pk-label">${icon('sparkle')} ${esc(t('sum.pickup'))}</div>
      <div class="pk-body">
        ${chibiImg(pick.id, 'pk-face')}
        <div class="pk-text">
          <div class="pk-name">${esc(L(pick.name))}<span class="pk-grade">${pick.grade}</span></div>
          <div class="pk-title">${esc(L(pick.title))}</div>
        </div>
      </div>
      <div class="pk-note">${esc(t('sum.pickupNote'))} · ${esc(t('sum.pickupCycle', { n: A.PICKUP_WEEKS }))}</div>
    </div>` : ''}

    <div class="wish-card">
      <div class="wish-head">
        <span class="wish-title">${icon('star')} ${esc(t('sum.wish'))}</span>
        <button class="btn btn-ghost sm" data-act="wish">${esc(t('sum.wishEdit'))}</button>
      </div>
      ${wishRow('UR', wish.ur)}
      ${wishRow('SSR', wish.ssr[0] || '')}
      ${wishRow('SSR', wish.ssr[1] || '')}
      <div class="wish-note">${esc(t('sum.wishNote'))}</div>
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
        ${icon('token')} ${esc(t('sum.exchange'))} <small>${st.token}</small>
      </button>
      <div class="dex-head"><span>${esc(t('sum.dex', { a: owned, b: FELLOWS.length }))}</span></div>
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
  const pity = A.pityInfo();
  const body = `
    <div class="sum-result">
      <div class="sr-flash ${best.grade}">${GRADE_ORDER[best.grade] >= 3 ? best.grade : best.grade === 'SR' ? 'SR' : ''}</div>
      <div class="pull-grid ${results.length > 1 ? 'ten' : 'one'}">
        ${results.map((r, i) => {
          const def = FELLOW_BY_ID[r.id];
          const g = GRADE_META[def.grade];
          return `<div class="pull-card ${r.grade}" style="--gc:${g.color};--gs:${g.soft};--i:${i}">
            <div class="pc-art"><img src="assets/chars/${def.id}.webp" alt="${esc(L(def.name))}" draggable="false" /></div>
            ${r.via ? `<span class="pc-via ${r.via}">${esc(r.via === 'wish' ? t('sum.viaWish') : t('sum.viaPickup'))}</span>` : ''}
            <div class="pc-name">${esc(L(def.name))}</div>
            <div class="pc-tag ${r.isNew ? 'new' : 'dup'}">${esc(r.isNew ? t('sum.new') : t('sum.dup', { n: SHARDS[def.grade] }))}</div>
            <span class="pc-grade">${def.grade}</span>
          </div>`;
        }).join('')}
      </div>
      <div class="pull-foot">
        <span>${esc(t('sum.pityUR', { n: pity.urLeft }))}</span>
        <span>${esc(t('sum.pitySSR', { n: pity.ssrLeft }))}</span>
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

/* ---------------- 위시리스트 ---------------- */
function wishListBody(grade) {
  const st = s();
  const w = A.wishInfo(st);
  const list = FELLOWS.filter((f) => f.grade === grade);
  const g = GRADE_META[grade];
  return `<div class="wish-pick-list" style="--gc:${g.color};--gs:${g.soft}">
    ${list.map((def) => {
      const on = grade === 'UR' ? w.ur === def.id : w.ssr.includes(def.id);
      const owned = !!st.fellows[def.id];
      return `<button class="wish-pick ${on ? 'on' : ''}" data-act="wishPick" data-grade="${grade}" data-id="${def.id}">
        ${chibiImg(def.id, 'wp-face')}
        <span class="wp-text">
          <b>${esc(L(def.name))}</b>
          <small>${esc(L(def.title))}${owned ? ` · ${t('sum.ownedShort')}` : ''}</small>
        </span>
        <span class="wp-mark">${on ? icon('check') : ''}</span>
      </button>`;
    }).join('')}
  </div>`;
}

act('wish', () => {
  const body = `
    <p class="wish-help">${esc(t('sum.wishBody'))}</p>
    <div class="sec-label">UR · 1</div>
    ${wishListBody('UR')}
    <div class="sec-label">SSR · 2</div>
    ${wishListBody('SSR')}
    <button class="btn btn-primary wide" data-close="modal">${esc(t('common.close'))}</button>`;
  openModal({ title: t('sum.wish'), sub: t('sum.wishFree'), body, cls: 'modal-tall' });
});

act('wishPick', (d) => {
  const r = A.setWish(d.grade, d.id);
  if (!r.ok) { sfx('error'); return; }
  sfx('click');
  refreshUI();
  // 모달을 다시 그려 선택 상태를 즉시 보여준다
  const body = `
    <p class="wish-help">${esc(t('sum.wishBody'))}</p>
    <div class="sec-label">UR · 1</div>
    ${wishListBody('UR')}
    <div class="sec-label">SSR · 2</div>
    ${wishListBody('SSR')}
    <button class="btn btn-primary wide" data-close="modal">${esc(t('common.close'))}</button>`;
  openModal({ title: t('sum.wish'), sub: t('sum.wishFree'), body, cls: 'modal-tall' });
});

/* ---------------- 증표 교환 (4B-3: 주간 로테이션 20명 · UR 30증표) ---------------- */
function exchangeRows() {
  const st = s();
  return A.exchangePool().list.map((def) => {
    const has = !!st.fellows[def.id];
    const g = GRADE_META[def.grade];
    const cost = A.exchangeCost(def.id);
    const can = st.token >= cost;
    return `<div class="ex-row ${def.grade === 'UR' ? 'ur' : ''}">
      <div class="ex-badge" style="--gc:${g.color}">${def.grade}</div>
      <div class="ex-name">${esc(L(def.name))}<small>${esc(L(def.title))}</small></div>
      <div class="ex-state">${has ? esc(t('sum.owned', { n: SHARDS[def.grade] })) : `${icon('token')} ${cost}`}</div>
      <button class="btn btn-soft sm ${can ? '' : 'is-disabled'}" data-act="exchangeDo" data-id="${def.id}">${esc(t('sum.exchangeBtn'))}</button>
    </div>`;
  }).join('');
}

function exchangeBody() {
  const pool = A.exchangePool();
  const days = Math.max(1, Math.ceil(pool.resetsIn / 86400000));
  return `
    <p class="exchange-note">${esc(t('sum.exchangeBody'))}</p>
    <div class="exchange-rot">${icon('token')} ${esc(t('sum.exchangeRot', { n: pool.size, d: days }))}</div>
    <div class="exchange-list" id="exList">${exchangeRows()}</div>`;
}

act('exchange', () => {
  openModal({ title: t('sum.exchange'), sub: `${s().token}`, body: exchangeBody(), cls: 'modal-tall' });
});

act('exchangeDo', (d) => {
  const r = A.exchangeFellow(d.id);
  if (!r.ok) {
    toast(r.reason === 'rotation' ? t('sum.exchangeGone') : t('toast.token'), { kind: 'warn', icon: 'token' });
    sfx('error');
    return;
  }
  const def = FELLOW_BY_ID[d.id];
  sfx('unlock');
  toast(`${L(def.name)} ${r.isNew ? t('sum.new') : t('sum.dup', { n: r.shards })}`, { icon: 'heart' });
  refreshUI();
  // 모달을 닫지 않고 목록만 다시 그린다 — 증표·보유 상태가 즉시 반영된다
  const box = document.getElementById('exList');
  if (box) box.innerHTML = exchangeRows();
});
