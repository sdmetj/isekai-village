// 수치 모델 — 마을 수익 · 동료 전투력 · 성/왕국 배율
import { BUILDINGS, BUILDING_BY_ID, CASTLE, ELEMENT_META } from '../data/buildings.js?v=3.1.1';
import { FELLOW_BY_ID } from '../data/fellows.js?v=3.1.1';
import { STAGE_BY_N } from '../data/stages.js?v=3.1.1';
import {
  NODES, STEWARD_REQ, KING_REQ, RANKS, GRAD_BONUS, gradIncomeBonus, knightPowerBonus,
  knightIncomeBonus, castleIncomeBonus, castlePowerBonus, castleArmyBonus, armyPower,
} from '../data/domain.js?v=3.1.1';
import { kingdomBonus } from '../data/kingdom.js?v=3.1.1';

export const GRADE_POWER = { R: 150, SR: 450, SSR: 1150, UR: 3200 };
/** 고유 스킬이 전투력에 얹는 비율 — 스킵해도 결과에 반영된다 */
export const GRADE_SKILL = { R: 0.06, SR: 0.10, SSR: 0.16, UR: 0.24 };
/** 전략전(점령전·국왕 공성)에서 출정 동료가 보태는 선봉 화력 비율 */
export const VANGUARD_RATE = 1.0;
export const ROLE_POWER = { manage: 0.8, battle: 1.25, balance: 1.0 };
export const ROLE_BONUS = { manage: 1.35, battle: 0.85, balance: 1.0 };
export const LB_SHARDS = [20, 40, 80, 120];
export const LB_CRYSTAL = [60, 120, 240, 480];
export const LEVEL_GROWTH = 0.09;
export const LB_POWER = 0.30;
export const STAFF_MAX = 15;
export const BUILDING_MAX_LV = 30;
export const INCOME_GROWTH = 1.135;
export const UPGRADE_BASE = 65;
export const UPGRADE_GROWTH = 1.35;
export const STAFF_INCOME = 0.035;
export const POTION_POWER = 0.02;   // 물약 1개 = 동료 기본 전투력 +2%
export const POTION_PLACE = 0.01;   // 물약 1개 = 배치 수익 보너스 +1%
export const POTION_RATE = 0.02;    // 약초점·마법상점 레벨당 분당 물약

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** 영지 생산 — 약초점·마법상점이 분당 만들어 내는 전투력 물약 */
export function potionRate(state) {
  let lv = 0;
  const h = state.buildings.herbal;
  const m = state.buildings.magic;
  if (h && h.lv) lv += h.lv;
  if (m && m.lv) lv += m.lv;
  return lv * POTION_RATE;
}

/** 동료 전투력 (고유 스킬 화력 포함) */
export function fellowPower(f, def) {
  if (!f || !def) return 0;
  const base = GRADE_POWER[def.grade] || 150;
  const lv = f.lv || 1;
  const skill = 1 + (GRADE_SKILL[def.grade] || 0);
  return Math.round(base * (1 + LEVEL_GROWTH * (lv - 1)) * (1 + LB_POWER * (f.lb || 0)) * (1 + POTION_POWER * (f.pt || 0)) * (ROLE_POWER[def.role] || 1) * skill);
}

/** 고유 스킬 1회분 위력 (동료 전투력 × 스킬 계수) */
export function skillPower(f, def) {
  if (!f || !def || !def.skill) return 0;
  return Math.round(fellowPower(f, def) * (def.skill.coef || 1));
}

/** 출정 편성의 동료 + 고유 스킬 목록 (전략전·아레나 공용) */
export function partySkills(state) {
  return (state.party || []).map((id) => {
    const f = state.fellows[id];
    const def = FELLOW_BY_ID[id];
    if (!f || !def || !def.skill) return null;
    return { id, def, f, power: fellowPower(f, def), skill: def.skill, dmg: skillPower(f, def) };
  }).filter(Boolean);
}

/** 선봉 동료가 보태는 전략 화력 */
export function vanguardPower(state) {
  return Math.round(teamPower(state) * VANGUARD_RATE);
}

/** 시설 배치 보너스 */
export function placementBonusPct(f, def, buildingEl) {
  if (!f || !def) return 0;
  const lv = f.lv || 1;
  const raw = (0.24 + 0.012 * (lv - 1)) * (1 + 0.15 * (f.lb || 0)) * (1 + POTION_PLACE * (f.pt || 0)) * (ROLE_BONUS[def.role] || 1);
  const matched = def.el === buildingEl;
  return raw * (matched ? 1 : 0.3);
}

/** 학교 졸업생이 맡은 시설 보너스 (성주 경제의 % 배율) */
export function gradBonusOf(state, buildingId) {
  let n = 0;
  for (const c of state.domain.students || []) {
    if (c.grad && c.assigned === buildingId) n += 1;
  }
  return n * GRAD_BONUS;
}

export function gradCountOf(state, buildingId) {
  let n = 0;
  for (const c of state.domain.students || []) {
    if (c.grad && c.assigned === buildingId) n += 1;
  }
  return n;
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
  return def.b0 * Math.pow(INCOME_GROWTH, b.lv - 1) * (1 + STAFF_INCOME * (b.staff || 0)) * (1 + bonus + grad);
}

export function achievementBonus(state) {
  const n = Object.keys(state.achieve || {}).length;
  return 1 + 0.01 * n;
}

/** 점령한 주변 영지가 주는 전체 수익 % 배율 */
export function nodeIncomeMul(state) {
  let mul = 0;
  for (const n of NODES) {
    const node = state.domain.nodes[n.id];
    if (node && node.owned) mul += n.mul;
  }
  return mul;
}

export function domainTax(state) {
  let sum = 0;
  for (const n of NODES) {
    const node = state.domain.nodes[n.id];
    if (node && node.owned) sum += n.tax;
  }
  return sum;
}

/** 동료 위신 — 출정 전투력이 높을수록 영지 수익이 오른다 (전투력 → 경제) */
export function powerIncomeBonus(state) {
  return Math.min(0.5, teamPower(state) / 100000 * 0.10);
}

/** 성주 이후의 % 배율 묶음 */
export function stewardMuls(state) {
  const d = state.domain;
  const kb = kingdomBonus(state);
  return {
    knight: knightIncomeBonus(d.knightLv),
    castle: d.castle ? castleIncomeBonus(d.castleLv || 1) : 0,
    nodes: nodeIncomeMul(state),
    kingdom: kb.incomeMul,
    kingdomCount: kb.count,
    prestige: powerIncomeBonus(state),
  };
}

export function incomeMul(state) {
  const m = stewardMuls(state);
  return 1 + m.knight + m.castle + m.nodes + m.kingdom + m.prestige;
}

export function baseIncome(state) {
  let sum = 0;
  for (const def of BUILDINGS) sum += buildingIncome(state, def.id);
  return sum * achievementBonus(state);
}

export function totalIncome(state) {
  return baseIncome(state) * incomeMul(state) + domainTax(state);
}

export function buildingUpgradeCost(def, lv) {
  return Math.round(def.b0 * UPGRADE_BASE * Math.pow(UPGRADE_GROWTH, lv - 1));
}

export function staffCost(def, staff) {
  return Math.round(def.b0 * 20 * Math.pow(1.19, staff));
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
  const d = state.domain;
  const kb = kingdomBonus(state);
  return Math.round(sum
    * (1 + knightPowerBonus(d.knightLv))
    * (1 + (d.castle ? castlePowerBonus(d.castleLv || 1) : 0))
    * (1 + kb.powerMul));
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

/** 성문(성벽) 건설 조건 — 8종 전부 Lv30 */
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
  if (state.domain.king) return state.domain.rank === 'emperor' ? 3 : 2;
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

/** 국왕 승급 조건 체크리스트 */
export function kingChecks(state) {
  const d = state.domain;
  let owned = 0;
  for (const n of NODES) if (d.nodes[n.id] && d.nodes[n.id].owned) owned += 1;
  return [
    { key: 'nodes', ok: owned >= KING_REQ.nodes, now: owned, need: KING_REQ.nodes },
    { key: 'castleLv', ok: (d.castleLv || 0) >= KING_REQ.castleLv, now: d.castleLv || 0, need: KING_REQ.castleLv },
    { key: 'knightLv', ok: (d.knightLv || 1) >= KING_REQ.knightLv, now: d.knightLv || 1, need: KING_REQ.knightLv },
  ];
}

export function canKing(state) {
  return !!state.domain.castle && !state.domain.king && kingChecks(state).every((c) => c.ok);
}

export { armyPower, ELEMENT_META, gradIncomeBonus, castleArmyBonus, knightIncomeBonus };
