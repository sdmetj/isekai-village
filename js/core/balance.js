// 수치 모델 — 설계서 2.4 / 2.6 / 2.7
import { BUILDINGS, BUILDING_BY_ID } from '../data/buildings.js';
import { FELLOW_BY_ID } from '../data/fellows.js';
import { STAGE_BY_N } from '../data/stages.js';

export const GRADE_POWER = { R: 150, SR: 450, SSR: 1200 };
export const ROLE_POWER = { manage: 0.8, battle: 1.25, balance: 1.0 };
export const ROLE_BONUS = { manage: 1.4, battle: 0.8, balance: 1.0 };
export const LB_SHARDS = [20, 40, 80, 120];
export const LB_CRYSTAL = [60, 120, 240, 480];
export const LEVEL_GROWTH = 0.09;
export const LB_POWER = 0.30;
export const STAFF_MAX = 20;
export const BUILDING_MAX_LV = 30;

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** 동료 전투력 */
export function fellowPower(f, def) {
  if (!f || !def) return 0;
  const base = GRADE_POWER[def.grade] || 150;
  const lv = f.lv || 1;
  return Math.round(base * (1 + LEVEL_GROWTH * (lv - 1)) * (1 + LB_POWER * (f.lb || 0)) * (ROLE_POWER[def.role] || 1));
}

/** 건물 배치 보너스 (0.25 + 0.015*(lv-1)) * (1+0.15*lb) * 역할계수 */
export function placementBonusPct(f, def, buildingEl) {
  if (!f || !def) return 0;
  const lv = f.lv || 1;
  const raw = (0.25 + 0.015 * (lv - 1)) * (1 + 0.15 * (f.lb || 0)) * (ROLE_BONUS[def.role] || 1);
  const matched = def.el === buildingEl;
  return raw * (matched ? 1 : 0.3);
}

export function buildingSheet(state) {
  return BUILDINGS.map((def) => {
    const b = state.buildings[def.id] || { lv: 0, staff: 0, fellow: null };
    return { def, ...b, built: b.lv > 0 };
  });
}

export function buildingIncome(state, id) {
  const def = BUILDING_BY_ID[id];
  const b = state.buildings[id];
  if (!def || !b || !b.lv) return 0;
  const f = b.fellow ? state.fellows[b.fellow] : null;
  const fdef = b.fellow ? FELLOW_BY_ID[b.fellow] : null;
  const bonus = f ? placementBonusPct(f, fdef, def.el) : 0;
  return def.b0 * Math.pow(1.2, b.lv - 1) * (1 + 0.03 * (b.staff || 0)) * (1 + bonus);
}

export function achievementBonus(state) {
  const n = Object.keys(state.achieve || {}).length;
  return 1 + 0.01 * n;
}

export function totalIncome(state) {
  let sum = 0;
  for (const def of BUILDINGS) sum += buildingIncome(state, def.id);
  return sum * achievementBonus(state);
}

export function buildingUpgradeCost(def, lv) {
  // lv -> lv+1
  return Math.round(def.b0 * 30 * Math.pow(1.6, lv - 1));
}

export function staffCost(def, staff) {
  return Math.round(def.b0 * 8 * Math.pow(1.15, staff));
}

export function levelUpCost(def, lv) {
  return Math.round(GRADE_POWER[def.grade] * 0.25 * Math.pow(1.28, lv - 1));
}

export function maxLevelOf(lb) {
  return 10 * ((lb || 0) + 1);
}

/** lv1 -> lv 까지 쓴 골드 합계 (무료 리셋 환불액) */
export function investedGold(def, lv) {
  let sum = 0;
  for (let i = 1; i < lv; i++) sum += levelUpCost(def, i);
  return sum;
}

export function teamPower(state) {
  const list = ownedFellows(state)
    .map(({ f, def }) => ({ f, def, p: fellowPower(f, def) }))
    .sort((a, b) => b.p - a.p);
  return list.slice(0, 5).reduce((s, x) => s + x.p, 0);
}

export function topFellows(state, n = 5) {
  return ownedFellows(state)
    .map(({ f, def }) => ({ f, def, p: fellowPower(f, def) }))
    .sort((a, b) => b.p - a.p)
    .slice(0, n);
}

export function ownedFellows(state) {
  return Object.keys(state.fellows || {})
    .map((id) => ({ f: state.fellows[id], def: FELLOW_BY_ID[id] }))
    .filter((x) => x.def);
}

export function stageReq(n) {
  const s = STAGE_BY_N[n];
  return s ? s.req : 0;
}
