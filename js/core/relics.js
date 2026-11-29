// 유물 코어 (V4 Phase 4D) — 감정(재료 5) · 강화(골드+재료) · 장착 · 분해
import {
  RELICS, RELIC_BY_ID, RELIC_SLOTS, RELIC_MAX_LV, RELIC_GACHA_MATS, relicUpgradeCost, relicRefund, relicAgg,
} from '../data/relics.js?v=4.0.0';
import { researchAgg } from '../data/research.js?v=4.0.0';
import * as B from './balance.js?v=4.0.0';
import { G, touch } from './state.js?v=4.0.0';

const S = () => G.s;

function box(s) {
  if (!s.v4.relics || typeof s.v4.relics !== 'object') s.v4.relics = { slots: { crown: null, seal: null, chalice: null, ring: null }, owned: {}, mats: 0 };
  const r = s.v4.relics;
  if (!r.slots || typeof r.slots !== 'object') r.slots = { crown: null, seal: null, chalice: null, ring: null };
  if (!r.owned || typeof r.owned !== 'object') r.owned = {};
  return r;
}

/** 슬롯이 열렸는가 — 반지 자리는 연구 `마도 3`이 연다 */
export function slotOpen(s, slot) {
  const def = RELIC_SLOTS.filter((x) => x.id === slot)[0];
  if (!def) return false;
  if (!def.locked) return true;
  const nodes = (s.v4 && s.v4.research && s.v4.research.nodes) || {};
  return !!nodes[def.locked];
}

export function relicInfo(s0 = S()) {
  const s = s0;
  const r = box(s);
  const agg = relicAgg(s);
  const slots = RELIC_SLOTS.map((def) => {
    const id = r.slots[def.id] || null;
    return {
      ...def,
      open: slotOpen(s, def.id),
      relic: id ? RELIC_BY_ID[id] : null,
      lv: id ? (Number(r.owned[id]) || 0) : 0,
    };
  });
  const owned = RELICS.map((def) => ({ ...def, lv: Number(r.owned[def.id]) || 0 }))
    .filter((x) => x.lv > 0)
    .sort((a, b) => b.lv - a.lv);
  return { slots, owned, mats: r.mats || 0, gachaMats: RELIC_GACHA_MATS, maxLv: RELIC_MAX_LV, agg };
}

/** 감정 — 재료 5개로 미보유 유물 1종(무작위). 전부 모았으면 재료를 돌려준다. */
export function relicGacha() {
  const s = S();
  if (!s.domain.rank || s.domain.rank !== 'emperor') return { ok: false, reason: 'locked' };
  const r = box(s);
  if ((r.mats || 0) < RELIC_GACHA_MATS) return { ok: false, reason: 'mats', need: RELIC_GACHA_MATS };
  const pool = RELICS.filter((x) => !r.owned[x.id]);
  if (!pool.length) return { ok: false, reason: 'all' };
  r.mats -= RELIC_GACHA_MATS;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  r.owned[pick.id] = 1;
  // 빈 슬롯이 있으면 바로 장착한다
  if (slotOpen(s, pick.slot) && !r.slots[pick.slot]) r.slots[pick.slot] = pick.id;
  touch();
  return { ok: true, relic: pick };
}

/** 강화 — 골드 max(2,000,000, 순수익×900초) + 재료 (1+레벨) */
export function relicUpgrade(id) {
  const s = S();
  const r = box(s);
  const lv = Number(r.owned[id]) || 0;
  const def = RELIC_BY_ID[id];
  if (!def || !lv) return { ok: false, reason: 'none' };
  if (lv >= RELIC_MAX_LV) return { ok: false, reason: 'max' };
  const cost = relicUpgradeCost(lv, B.totalIncome(s));
  if (s.gold < cost.gold) return { ok: false, reason: 'gold', need: cost.gold };
  if ((r.mats || 0) < cost.mats) return { ok: false, reason: 'mats', need: cost.mats };
  s.gold -= cost.gold;
  r.mats -= cost.mats;
  r.owned[id] = lv + 1;
  touch();
  return { ok: true, lv: lv + 1, cost };
}

export function relicEquip(slot, id) {
  const s = S();
  const r = box(s);
  const def = RELIC_BY_ID[id];
  if (!def) {
    r.slots[slot] = null;
    touch();
    return { ok: true, removed: true };
  }
  if (!r.owned[id]) return { ok: false, reason: 'none' };
  if (def.slot !== slot) return { ok: false, reason: 'slot' };
  if (!slotOpen(s, slot)) return { ok: false, reason: 'locked' };
  // 같은 유물이 다른 슬롯에 있으면 비운다
  for (const k of Object.keys(r.slots)) if (r.slots[k] === id && k !== slot) r.slots[k] = null;
  r.slots[slot] = id;
  touch();
  return { ok: true };
}

/** 분해 — 재료 70% 환급, 장착 중이면 해제 */
export function relicSalvage(id) {
  const s = S();
  const r = box(s);
  const lv = Number(r.owned[id]) || 0;
  if (!lv) return { ok: false, reason: 'none' };
  const mats = relicRefund(lv);
  for (const k of Object.keys(r.slots)) if (r.slots[k] === id) r.slots[k] = null;
  delete r.owned[id];
  r.mats = (r.mats || 0) + mats;
  touch();
  return { ok: true, mats };
}

export function relicMats(s = S()) {
  return box(s).mats || 0;
}

export function addRelicMats(s, n) {
  const r = box(s);
  r.mats = (r.mats || 0) + Math.max(0, Math.floor(n || 0));
  touch();
  return r.mats;
}

export { RELIC_SLOTS };
