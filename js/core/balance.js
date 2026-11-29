// 수치 모델 — 마을 수익 · 동료 전투력 · 성(城) 조건
import { BUILDINGS, BUILDING_BY_ID, CASTLE, ELEMENT_META } from '../data/buildings.js?v=2.1.10';
import { FELLOW_BY_ID } from '../data/fellows.js?v=2.1.10';
import { STAGE_BY_N } from '../data/stages.js?v=2.1.10';
import { NODES, STEWARD_REQ, RANKS, gradIncomeBonus, knightPowerBonus, armyPower } from '../data/domain.js?v=2.1.10';

export const GRADE_POWER = { R: 150, SR: 450, SSR: 1150 };
export const ROLE_POWER = { manage: 0.8, battle: 1.25, balance: 1.0 };
export const ROLE_BONUS = { manage: 1.35, battle: 0.85, balance: 1.0 };
export const LB_SHARDS = [20, 40, 80, 120];
export const LB_CRYSTAL = [60, 120, 240, 480];
export const LEVEL_GROWTH = 0.085;
export const LB_POWER = 0.30;
export const STAFF_MAX = 15;
export const BUILDING_MAX_LV = 30;
export const INCOME_GROWTH = 1.16;
export const UPGRADE_BASE = 55;
export const UPGRADE_GROWTH = 1.30;

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** 동료 전투력 */
export function fellowPower(f, def) {
  if (!f || !def) return 0;
  const base = GRADE_POWER[def.grade] || 150;
  const lv = f.lv || 1;
  return Math.round(base * (1 + LEVEL_GROWTH * (lv - 1)) * (1 + LB_POWER * (f.lb || 0)) * (ROLE_POWER[def.role] || 1));
}

/** 시설 배치 보너스 */
export function placementBonusPct(f, def, buildingEl) {
  if (!f || !def) return 0;
  const lv = f.lv || 1;
  const raw = (0.24 + 0.012 * (lv - 1)) * (1 + 0.15 * (f.lb || 0)) * (ROLE_BONUS[def.role] || 1);
  const matched = def.el === buildingEl;
  return raw * (matched ? 1 : 0.3);
}

/** 학교 졸업생이 맡은 시설 보너스 */
export function gradBonusOf(state, buildingId) {
  let sum = 0;
  for (const c of state.domain.students || []) {
    if (c.grad && c.assigned === buildingId) sum += gradIncomeBonus(1);
  }
  return sum;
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
  const grad = gradBonusOf(state, id);
  return def.b0 * Math.pow(INCOME_GROWTH, b.lv - 1) * (1 + 0.035 * (b.staff || 0)) * (1 + bonus + grad);
}

export function achievementBonus(state) {
  const n = Object.keys(state.achieve || {}).length;
  return 1 + 0.01 * n;
}

export function domainTax(state) {
  let sum = 0;
  for (const n of NODES) {
    const node = state.domain.nodes[n.id];
    if (node && node.owned) sum += n.tax;
  }
  return sum;
}

export function totalIncome(state) {
  let sum = 0;
  for (const def of BUILDINGS) sum += buildingIncome(state, def.id);
  return sum * achievementBonus(state) + domainTax(state);
}

export function buildingUpgradeCost(def, lv) {
  return Math.round(def.b0 * UPGRADE_BASE * Math.pow(UPGRADE_GROWTH, lv - 1));
}

export function staffCost(def, staff) {
  return Math.round(def.b0 * 14 * Math.pow(1.19, staff));
}

export function levelUpCost(def, lv) {
  return Math.round(GRADE_POWER[def.grade] * 0.22 * Math.pow(1.26, lv - 1));
}

export function maxLevelOf(lb) {
  return 10 * ((lb || 0) + 1);
}

/** lv1 → lv 까지 쓴 골드 합계 (환불액) */
export function investedGold(def, lv) {
  let sum = 0;
  for (let i = 1; i < lv; i++) sum += levelUpCost(def, i);
  return sum;
}

/** 출정 편성 전투력 */
export function teamPower(state) {
  let sum = 0;
  for (const id of state.party || []) {
    const f = state.fellows[id];
    const def = FELLOW_BY_ID[id];
    if (f && def) sum += fellowPower(f, def);
  }
  return Math.round(sum * (1 + knightPowerBonus(state.domain.knightLv)));
}

export function topFellows(state, n = 5) {
  return Object.keys(state.fellows || {})
    .map((id) => ({ f: state.fellows[id], def: FELLOW_BY_ID[id], p: fellowPower(state.fellows[id], FELLOW_BY_ID[id]) }))
    .filter((x) => x.def)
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

/* ---------- 성(城) ---------- */
export function builtCount(state) {
  return Object.values(state.buildings).filter((b) => b && b.lv > 0).length;
}

export function minBuiltLv(state) {
  const list = Object.values(state.buildings).filter((b) => b && b.lv > 0);
  return list.length >= 8 ? Math.min(...list.map((b) => b.lv)) : 0;
}

/** 성벽 건설 조건 */
export function wallReq(state) {
  const buildings = builtCount(state);
  const minLv = minBuiltLv(state);
  return {
    buildings: { now: buildings, need: STEWARD_REQ.buildings, ok: buildings >= STEWARD_REQ.buildings },
    minLv: { now: minLv, need: STEWARD_REQ.minLv, ok: minLv >= STEWARD_REQ.minLv },
    gold: { now: state.gold, need: CASTLE.wall.cost.gold, ok: state.gold >= CASTLE.wall.cost.gold },
    crystal: { now: state.crystal, need: CASTLE.wall.cost.crystal, ok: state.crystal >= CASTLE.wall.cost.crystal },
  };
}

export function wallReady(state) {
  const r = wallReq(state);
  return r.buildings.ok && r.minLv.ok;
}

export function rankTier(state) {
  if (state.domain.castle) return 1;
  return 0;
}

export function rankOf(state) {
  return RANKS[rankTier(state)];
}

/** 승급 조건 체크리스트 (성주까지) */
export function promoteChecks(state) {
  const d = state.domain;
  return [
    { key: 'buildings', ok: builtCount(state) >= STEWARD_REQ.buildings, now: builtCount(state), need: STEWARD_REQ.buildings },
    { key: 'minLv', ok: minBuiltLv(state) >= STEWARD_REQ.minLv, now: minBuiltLv(state), need: STEWARD_REQ.minLv },
    { key: 'wall', ok: !!d.wall },
    { key: 'castle', ok: !!d.castle },
  ];
}

export function canPromote(state) {
  return !state.domain.castle && promoteChecks(state).every((c) => c.ok);
}

export { armyPower, ELEMENT_META };
