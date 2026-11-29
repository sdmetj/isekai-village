// 수치 모델 — 비용·계급 판정만 남긴 호환 계층 (v3.2)
// 모든 보너스 계산은 core/mods.js 한 곳으로 옮겼고, 이 파일은 예전 import 경로를 그대로 쓸 수 있게
// mods.js를 다시 내보낸다. 새 계산을 넣을 때는 mods.js에만 추가한다.
import { BUILDINGS, CASTLE } from '../data/buildings.js?v=4.0.0-beta3';
import { STAGE_BY_N } from '../data/stages.js?v=4.0.0-beta3';
import { NODES, STEWARD_REQ, KING_REQ, RANKS } from '../data/domain.js?v=4.0.0-beta3';
import { GRADE_POWER, UPGRADE_BASE, UPGRADE_GROWTH } from './mods.js?v=4.0.0-beta3';

export * from './mods.js?v=4.0.0-beta3';

export function buildingSheet(state) {
  return BUILDINGS.map((def) => {
    const b = state.buildings[def.id] || { lv: 0, staff: 0, fellow: null };
    return { def, ...b, built: b.lv > 0 };
  });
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
