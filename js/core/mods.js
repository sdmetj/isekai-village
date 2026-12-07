// 보너스 단일 집계 파이프라인 (v3.2 P0)
// 수익·전투력·병력의 모든 배율을 여기 한 곳에서 더하고, 항목별 기여도(breakdown)를 함께 낸다.
// UI(수익 분해·기여도 분해)와 전투 판정이 같은 데이터를 쓰므로 화면과 판정이 어긋나지 않는다.
// 새 시스템(정책·연구·인연·시장)은 이 파일의 리듀서에 항목을 한 줄 더하면 끝난다.
import { BUILDINGS, BUILDING_BY_ID, ELEMENT_META } from '../data/buildings.js?v=5.0';
import { FELLOW_BY_ID } from '../data/fellows.js?v=5.0';
import { NODES, GRAD_BONUS, gradIncomeBonus } from '../data/domain.js?v=5.0';
import {
  knightIncomeBonus, knightPowerBonus, knightArmyBonus,
  castleIncomeBonus, castlePowerBonus, castleArmyBonus, armyPower,
} from '../data/domain.js?v=5.0';
import { kingdomBonus } from '../data/kingdom.js?v=5.0';
import { BONDS, BOND_INCOME, BOND_POWER, bondStage } from '../data/bonds.js?v=5.0';
import { policyAgg, sentimentMods } from '../data/policy.js?v=5.0';
import { researchAgg } from '../data/research.js?v=5.0';
import { relicAgg } from '../data/relics.js?v=5.0';
import { cycleMods } from './cycle.js?v=5.0';

/* ---------- 기본 수치 ---------- */
export const GRADE_POWER = { R: 150, SR: 450, SSR: 1150, UR: 3200 };
/** 고유 스킬이 전투력에 얹는 비율 — 스킵해도 결과에 반영된다 */
export const GRADE_SKILL = { R: 0.06, SR: 0.10, SSR: 0.16, UR: 0.24 };
/** 전략전(점령전·국왕 공성)에서 출정 동료가 보태는 선봉 화력 비율 */
export const VANGUARD_RATE = 1.0;
export const ROLE_POWER = { manage: 0.8, battle: 1.25, balance: 1.0 };
export const ROLE_BONUS = { manage: 1.35, battle: 0.85, balance: 1.0 };
export const LB_SHARDS = [20, 40, 80, 120];
export const LB_CRYSTAL = [60, 120, 240, 480];
/* 각성(4B) — 한계돌파 4단계 이후 5단계. 조각 + 제국 금화 */
export const AW_MAX = 5;
export const AW_MAX_RESEARCH = 6;   // 연구 `마도 5`에서 상한 +1
export const AW_SHARDS = [120, 180, 260, 360, 480];
export const AW_IMPERIAL = [20, 30, 45, 60, 80];
export const AW_POWER = 0.015;      // 단계당 전투력 +1.5%
export const AW_SKILL = 0.04;       // 단계당 고유 스킬 위력 +4%
export const AW_PLACE = 0.02;       // 단계당 배치 보너스 +2%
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

/* ---------- 내정 조수 (4C-1) ----------
   건물마다 주임 1 + 조수 1. 조수는 주임 보너스의 30%를 보태고,
   주임과 속성이 다르면 +5%, 같으면 −3%(한 건물에 같은 속성만 몰리지 않게). */
export const ASSIST_RATE = 0.30;
export const ASSIST_DIFF = 1.05;
export const ASSIST_SAME = 0.97;

/* ---------- 호감도 (4C-4) ----------
   0~10. 3/5/7/10에서 전투력·배치 보너스가 +1/2/3/4% (단계 함수). */
export const AFF_MAX = 10;
export const AFF_STEPS = [[10, 0.04], [7, 0.03], [5, 0.02], [3, 0.01]];
export function affPct(level) {
  const lv = Math.max(0, Math.min(AFF_MAX, Math.floor(level || 0)));
  for (const [need, pct] of AFF_STEPS) if (lv >= need) return pct;
  return 0;
}

/* ---------- 상성 · 편성 (P0-2) ----------
   happy → diligent → wisdom → brave → free → happy 로 시계 방향.
   **가산만 한다** — 불리할 때 깎지 않으므로 기존 편성이 약해지지 않는다. */
export const ELEMENT_ORDER = ['happy', 'diligent', 'wisdom', 'brave', 'free'];
export const ELEMENT_BEATS = {
  happy: 'diligent', diligent: 'wisdom', wisdom: 'brave', brave: 'free', free: 'happy',
};
export const ADV_PER_MEMBER = 0.06;   // 유리 속성 1인당 +6%
export const ADV_CAP = 0.25;          // 상성 합계 상한
export const FORM_SAME3 = 0.10;       // 같은 속성 3인
export const FORM_SAME4 = 0.20;       // 같은 속성 4인
export const FORM_SAME5 = 0.25;       // 같은 속성 5인
export const FORM_3PLUS2 = 0.15;      // 3 + 2
export const ROLE_FRONT = 0.05;       // 전위(전투형) 있음
export const ROLE_BACK = 0.05;        // 후위(경영형) 있음
/** 스킬 피해를 전투력 단위로 환산하는 비율 (전투 1회에 스킬 1회분의 이만큼을 가산) */
export const SKILL_BATTLE_RATE = 0.10;

/* ---------- 병력 유지비 (P0-3) ---------- */
export const UPKEEP_CAP = 0.08;            // 수익의 8%를 넘지 않는다
export const UPKEEP_FOOD_PER_SOLDIER = 0.5; // 병사 1명이 먹는 식량(단위/초)
export const UPKEEP_FOOD_PER_TRAIN = 0.05;  // 훈련 단계당 추가
export const FOOD_BASE = 6;                 // 마을 공동 경작(기본 식량)
export const FOOD_BAKERY = 2.2;             // 제과점 레벨당 식량
export const FOOD_INN = 0.6;                // 여관 레벨당 식량
export const FOOD_PRICE_RATE = 0.00012;     // 식량 가격은 영지 물가(수익)를 따라 오른다 (B8: 유지비 5~8%대)
export const FOOD_PRICE_MIN = 2;

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- 황제 단계 (4D) — 정치·연구·유물·민심을 한 리듀서로 ----------
   새 시스템이 붙어도 이 함수의 항목만 늘리면 수익·전투·병력·유지비가 같이 움직인다. */
export function imperialMods(state) {
  const pol = policyAgg(state);
  const res = researchAgg(state);
  const rel = relicAgg(state);
  const v = (state && state.v4) || {};
  const sent = (v.policy && v.policy.sentiment != null) ? Number(v.policy.sentiment) : 60;
  const sm = sentimentMods(sent);
  const taxed = (v.policy && Number(v.policy.taxPenaltyUntil) > Date.now()) ? -0.5 : 0;
  const foodBuff = (v.store && Number(v.store.foodUntil) > Date.now()) ? 0.5 : 1;
  return {
    sentiment: sent,
    sentLevel: sm.level,
    sentIncome: sm.income,
    taxPenalty: taxed,
    income: pol.income + pol.prod + res.income + rel.income + sm.income + taxed,
    army: pol.army + res.army,
    power: res.power + rel.power,
    upkeep: Math.min(0.6, res.upkeep + rel.upkeep),
    foodMul: foodBuff,
    foodUse: pol.foodUse,
    market: pol.market + res.market + rel.market,
    dispatchReward: rel.dispatch,
    research: pol.research,
    rebel: pol.rebel + res.rebel,
    siege: pol.siege,
    sentimentGain: pol.sentiment + res.sentiment,
    staffCap: res.staffCap,
    dispatchSlots: res.dispatch,
    policySlots: res.policy,
    storeCap: res.storeCap,
    relicSlot: res.relicSlot,
    skill: res.skill,
    adv: res.adv,
    potion: res.potion,
    bond: res.bond,
    awaken: res.awaken,
    abyssFloor: res.abyssFloor,
    abyssReward: res.abyssReward,
    policy: pol,
    research: res,
    relic: rel,
  };
}

/** 일꾼 상한 — 기본 15, 연구 `내정 3`이 +2 */
export function staffCapOf(state) {
  return STAFF_MAX + researchAgg(state).staffCap;
}

/** 각성 상한 — 기본 5, 연구 `마도 5`가 +1 */
export function awMaxOf(state) {
  return Math.min(AW_MAX_RESEARCH, AW_MAX + researchAgg(state).awaken);
}

/* ---------- 동료 ---------- */
/** 영지 생산 — 약초점·마법상점이 분당 만들어 내는 전투력 물약 */
export function potionRate(state) {
  let lv = 0;
  const h = state.buildings.herbal;
  const m = state.buildings.magic;
  if (h && h.lv) lv += h.lv;
  if (m && m.lv) lv += m.lv;
  return lv * POTION_RATE * (1 + researchAgg(state).potion);
}

/** 동료 전투력 (고유 스킬 화력 · 각성 · 물약 · 호감도 포함) */
export function fellowPower(f, def) {
  if (!f || !def) return 0;
  const base = GRADE_POWER[def.grade] || 150;
  const lv = f.lv || 1;
  const skill = 1 + (GRADE_SKILL[def.grade] || 0);
  const aw = 1 + AW_POWER * (f.aw || 0);
  const aff = 1 + affPct(f.aff || 0);
  return Math.round(base * (1 + LEVEL_GROWTH * (lv - 1)) * (1 + LB_POWER * (f.lb || 0)) * aw * aff * (1 + POTION_POWER * (f.pt || 0)) * (ROLE_POWER[def.role] || 1) * skill);
}

/** 고유 스킬 1회분 위력 (동료 전투력 × 스킬 계수 × 각성 보정) */
export function skillPower(f, def) {
  if (!f || !def || !def.skill) return 0;
  return Math.round(fellowPower(f, def) * (def.skill.coef || 1) * (1 + AW_SKILL * (f.aw || 0)));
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

/** 시설 배치 보너스 */
export function placementBonusPct(f, def, buildingEl) {
  if (!f || !def) return 0;
  const lv = f.lv || 1;
  const raw = (0.24 + 0.012 * (lv - 1)) * (1 + 0.15 * (f.lb || 0)) * (1 + AW_PLACE * (f.aw || 0)) * (1 + POTION_PLACE * (f.pt || 0)) * (ROLE_BONUS[def.role] || 1) * (1 + affPct(f.aff || 0));
  const matched = def.el === buildingEl;
  return raw * (matched ? 1 : 0.3);
}

/** 내정 조수 보너스 — 주임 보너스의 30%, 주임과 속성이 다르면 +5% · 같으면 −3%.
   조수 자신의 성능이 아니라 주임의 배치 보너스를 증폭하므로, R/SR도 자리를 채우면 같은 값을 낸다. */
export function assistBonusOf(state, id) {
  const b = state.buildings ? state.buildings[id] : null;
  if (!b || !b.lv || !b.assist || !b.fellow) return 0;
  const def = BUILDING_BY_ID[id];
  const cf = state.fellows[b.fellow];
  const cdef = FELLOW_BY_ID[b.fellow];
  const adef = FELLOW_BY_ID[b.assist];
  if (!def || !cf || !cdef || !adef) return 0;
  const base = placementBonusPct(cf, cdef, def.el) * ASSIST_RATE;
  return base * (cdef.el === adef.el ? ASSIST_SAME : ASSIST_DIFF);
}

/* ---------- 학교 ---------- */
export function gradCountOf(state, buildingId) {
  let n = 0;
  for (const c of state.domain.students || []) {
    if (c.grad && c.assigned === buildingId) n += 1;
  }
  return n;
}

export function gradBonusOf(state, buildingId) {
  return gradCountOf(state, buildingId) * GRAD_BONUS;
}

/* ---------- 시설 수익 ---------- */
/** 시설 기본 수익 (동료 배치·졸업생 제외) */
export function buildingBaseIncome(state, id) {
  const def = BUILDING_BY_ID[id];
  const b = state.buildings[id];
  if (!def || !b || !b.lv) return 0;
  return def.b0 * Math.pow(INCOME_GROWTH, b.lv - 1) * (1 + STAFF_INCOME * (b.staff || 0));
}

export function buildingIncome(state, id) {
  const b = state.buildings[id];
  if (!b || !b.lv) return 0;
  const core = buildingBaseIncome(state, id);
  const f = b.fellow ? state.fellows[b.fellow] : null;
  const fdef = b.fellow ? FELLOW_BY_ID[b.fellow] : null;
  const bonus = f && fdef ? placementBonusPct(f, fdef, BUILDING_BY_ID[id].el) : 0;
  return core * (1 + bonus + assistBonusOf(state, id) + gradBonusOf(state, id));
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
  return Math.min(0.5, powerMods(state).base / 100000 * 0.10);
}

/**
 * 인연(§5.8-3) — 둘 다 Lv20을 넘긴 쌍만 계정 전체에 보탠다.
 * 한 명만 키우면 0이라, 100명 육성에 "짝을 같이 키우는" 이유가 생긴다.
 */
export function bondMods(state) {
  let pairs = 0;
  for (const b of BONDS) if (bondStage(state, b) >= 1) pairs += 1;
  const mul = 1 + researchAgg(state).bond;
  return { pairs, income: BOND_INCOME * pairs * mul, power: BOND_POWER * pairs * mul };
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
  const imp = imperialMods(state);
  return 1 + m.knight + m.castle + m.nodes + m.kingdom + m.prestige + bondMods(state).income
    + imp.policy.income + imp.policy.prod + imp.research.income + imp.relic.income + imp.sentIncome + imp.taxPenalty;
}

export function baseIncome(state) {
  let sum = 0;
  for (const def of BUILDINGS) sum += buildingIncome(state, def.id);
  return sum * achievementBonus(state);
}

/* ---------- 병력 유지비 ---------- */
/** 식량 생산 (단위/초) — 제과점이 주력, 여관이 보조 */
export function foodSupply(state) {
  const lv = (id) => (state.buildings[id] && state.buildings[id].lv) || 0;
  return FOOD_BASE + lv('bakery') * FOOD_BAKERY + lv('inn') * FOOD_INN;
}

/**
 * 병력 유지비 — 병사가 늘수록 식량을 먹고, 모자라면 그 부족분을 골드로 산다.
 * 안전장치 2개: ① 비용은 수익의 8%를 넘지 않는다 ② 골드가 1분치도 없으면
 * 병사는 줄이지 않고 훈련만 멈춘다(halt).
 */
export function upkeepInfo(state, gross) {
  const d = state.domain || {};
  const imp = imperialMods(state);
  const soldiers = Math.max(0, Math.floor(d.soldiers || 0));
  const train = Math.max(1, Math.floor(d.train || 1));
  const need = soldiers * (UPKEEP_FOOD_PER_SOLDIER + UPKEEP_FOOD_PER_TRAIN * train) * (1 + Math.max(-0.5, imp.foodUse));
  const supply = foodSupply(state);
  const short = Math.max(0, need - supply);
  const price = Math.max(FOOD_PRICE_MIN, Math.max(0, gross) * FOOD_PRICE_RATE);
  const raw = short * price * (1 - imp.upkeep) * imp.foodMul;
  const cap = Math.max(0, gross) * UPKEEP_CAP;
  const cost = Math.min(raw, cap);
  const feed = need > 0 ? Math.min(1, supply / need) : 1;
  // 지금 당장 낼 수 없으면(trip) 훈련이 멈추고, 한 번 멈추면 haltUntil(1분)까지 유지된다.
  const trip = short > 0 && (state.gold || 0) < raw * 60;
  const held = (state.domain.haltUntil || 0) > Date.now();
  const halt = trip || held;
  return { soldiers, train, need, supply, short, price, raw, cap, capped: raw > cap, cost, feed, halt, trip };
}

/* ---------- 수익 리듀서 (수익 분해의 단일 출처) ---------- */
export function incomeMods(state) {
  let core = 0;
  let place = 0;
  let assist = 0;
  let grad = 0;
  for (const def of BUILDINGS) {
    const c = buildingBaseIncome(state, def.id);
    if (!c) continue;
    const b = state.buildings[def.id] || {};
    const f = b.fellow ? state.fellows[b.fellow] : null;
    const fdef = b.fellow ? FELLOW_BY_ID[b.fellow] : null;
    const pb = f && fdef ? placementBonusPct(f, fdef, def.el) : 0;
    core += c;
    place += c * pb;
    assist += c * assistBonusOf(state, def.id);
    grad += c * gradBonusOf(state, def.id);
  }
  const achieve = (core + place + assist + grad) * (achievementBonus(state) - 1);
  const sub = core + place + assist + grad + achieve;
  const m = stewardMuls(state);
  const bond = bondMods(state);
  const tax = domainTax(state);
  const imp = imperialMods(state);
  const cyc = cycleMods(state);
  const polPct = imp.policy.income + imp.policy.prod;
  const rows = [
    { k: 'facility', amt: core, value: core },
    { k: 'placement', amt: place, value: place },
    { k: 'assist', amt: assist, value: assist },
    { k: 'grad', amt: grad, value: grad },
    { k: 'achieve', amt: achieve, value: achieve },
    { k: 'knight', pct: m.knight, amt: sub * m.knight, value: sub * m.knight },
    { k: 'castle', pct: m.castle, amt: sub * m.castle, value: sub * m.castle },
    { k: 'nodes', pct: m.nodes, amt: sub * m.nodes, value: sub * m.nodes },
    { k: 'kingdom', pct: m.kingdom, amt: sub * m.kingdom, value: sub * m.kingdom },
    { k: 'bond', pct: bond.income, amt: sub * bond.income, value: sub * bond.income },
    // v5.0 회차 계승 — 회차당 골드·수정 획득 +30%
    { k: 'cycle', pct: cyc.gold, amt: sub * cyc.gold, value: sub * cyc.gold },
    { k: 'prestige', pct: m.prestige, amt: sub * m.prestige, value: sub * m.prestige },
    { k: 'policy', pct: polPct, amt: sub * polPct, value: sub * polPct },
    { k: 'research', pct: imp.research.income, amt: sub * imp.research.income, value: sub * imp.research.income },
    { k: 'relic', pct: imp.relic.income, amt: sub * imp.relic.income, value: sub * imp.relic.income },
    { k: 'sentiment', pct: imp.sentIncome, amt: sub * imp.sentIncome, value: sub * imp.sentIncome },
    { k: 'penalty', pct: imp.taxPenalty, amt: sub * imp.taxPenalty, value: sub * imp.taxPenalty },
    { k: 'tax', amt: tax, value: tax },
  ];
  const gross = Math.max(0, rows.reduce((sum, r) => sum + r.amt, 0));
  const upkeep = upkeepInfo(state, gross);
  const net = gross - upkeep.cost;
  return {
    rows, gross, net, total: net, tax, sub, facilities: core, placement: place, assist, grad, achieve,
    muls: m, bond, imperial: imp, cycle: cyc, upkeep, upkeepRow: { k: 'upkeep', amt: -upkeep.cost, value: -upkeep.cost },
  };
}

export function totalIncome(state) {
  return incomeMods(state).net;
}

/* ---------- 전투력 ---------- */
/** 출정 편성의 동료 합계 (배율 전) */
export function teamCorePower(state) {
  let sum = 0;
  for (const id of state.party || []) {
    const f = state.fellows[id];
    const def = FELLOW_BY_ID[id];
    if (f && def) sum += fellowPower(f, def);
  }
  return sum;
}

/** 기본 전투력 = 편성 합계 × 기사단 × 영주성 × 대륙 × 인연 × (연구·유물) */
export function powerMods(state) {
  const d = state.domain || {};
  const core = teamCorePower(state);
  const kn = knightPowerBonus(d.knightLv || 1);
  const ca = d.castle ? castlePowerBonus(d.castleLv || 1) : 0;
  const kg = kingdomBonus(state).powerMul;
  const bd = bondMods(state).power;
  const imp = imperialMods(state);
  const cyc = cycleMods(state);
  const impMul = (1 + imp.power) * (1 + cyc.power);
  const r1 = Math.round(core);
  const r2 = Math.round(core * kn);
  const r3 = Math.round(core * (1 + kn) * ca);
  const r4 = Math.round(core * (1 + kn) * (1 + ca) * kg);
  const r5 = Math.round(core * (1 + kn) * (1 + ca) * (1 + kg) * bd);
  const mid = Math.round(core * (1 + kn) * (1 + ca) * (1 + kg) * (1 + bd) * (1 + imp.power));
  const base = Math.round(core * (1 + kn) * (1 + ca) * (1 + kg) * (1 + bd) * impMul);
  return {
    core, base, knight: kn, castle: ca, kingdom: kg, bond: bd, imperial: imp.power, cycle: cyc.power,
    rows: [
      { k: 'base', amt: r1, value: core },
      { k: 'knight', pct: kn, amt: r2, value: core * kn },
      { k: 'castle', pct: ca, amt: r3, value: core * (1 + kn) * ca },
      { k: 'kingdom', pct: kg, amt: r4, value: core * (1 + kn) * (1 + ca) * kg },
      { k: 'bond', pct: bd, amt: r5, value: core * (1 + kn) * (1 + ca) * (1 + kg) * bd },
      { k: 'imperial', pct: imp.power, amt: mid - r1 - r2 - r3 - r4 - r5, value: core * (1 + kn) * (1 + ca) * (1 + kg) * (1 + bd) * imp.power },
      { k: 'cycle', pct: cyc.power, amt: base - mid, value: mid * cyc.power },
    ],
  };
}

/** 기존 호환 — 배율이 들어간 기본 전투력 */
export function teamPower(state) {
  return powerMods(state).base;
}

/** 선봉 동료가 보태는 전략 화력 (조합 보너스 전) */
export function vanguardPower(state) {
  return Math.round(powerMods(state).base * VANGUARD_RATE);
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

/* ---------- 상성 · 편성 보너스 ---------- */
export function beats(a, b) {
  return !!a && !!b && ELEMENT_BEATS[a] === b;
}

export function elementOf(unit) {
  return unit ? unit.el || (unit.def && unit.def.el) || null : null;
}

/**
 * 조합 보너스 — 적 속성(enemyEl)이 있으면 상성이 붙는다.
 * 편성(같은 속성 조합)·역할(전위/후위)·스킬 화력은 적 속성과 무관하게 항상 계산한다.
 */
export function comboMods(state, enemyEl) {
  const party = (state.party || []).map((id) => FELLOW_BY_ID[id]).filter(Boolean);
  const el = enemyEl || null;
  const res = researchAgg(state);
  const adv = el ? party.filter((d) => beats(d.el, el)).length : 0;
  const elementPct = adv ? Math.min(ADV_CAP, adv * (ADV_PER_MEMBER + res.adv)) : 0;

  const counts = {};
  for (const d of party) counts[d.el] = (counts[d.el] || 0) + 1;
  const sizes = Object.values(counts).sort((a, b) => b - a);
  const maxSame = sizes[0] || 0;
  let formPct = 0;
  let formKind = '';
  if (party.length >= 5 && maxSame >= 5) { formPct = FORM_SAME5; formKind = 'same5'; }
  else if (party.length >= 5 && maxSame === 3 && (sizes[1] || 0) >= 2) { formPct = FORM_3PLUS2; formKind = 'threeTwo'; }
  else if (maxSame >= 4) { formPct = FORM_SAME4; formKind = 'same4'; }
  else if (maxSame >= 3) { formPct = FORM_SAME3; formKind = 'same3'; }

  const front = party.some((d) => d.role === 'battle');
  const back = party.some((d) => d.role === 'manage');
  const rolePct = (front ? ROLE_FRONT : 0) + (back ? ROLE_BACK : 0);

  const skills = partySkills(state);
  const skillDmg = skills.reduce((sum, c) => sum + (c.dmg || 0), 0) * (1 + res.skill);
  const pct = elementPct + formPct + rolePct;
  return {
    enemyEl: el, partySize: party.length, adv, elementPct, formPct, formKind, maxSame,
    rolePct, front, back, skillDmg, pct,
  };
}

/** 스테이지·던전·보스 — 아레나 판정용 유효 화력 */
export function battlePower(state, enemyEl) {
  const p = powerMods(state);
  const c = comboMods(state, enemyEl);
  const base = p.base;
  const element = Math.round(base * c.elementPct);
  const formation = Math.round(base * c.formPct);
  const role = Math.round(base * c.rolePct);
  const skill = Math.round(c.skillDmg * SKILL_BATTLE_RATE);
  const total = base + element + formation + role + skill;
  return {
    base, core: p.core, element, formation, role, skill, total,
    combo: c, enemyEl: c.enemyEl, powerRows: p.rows,
    rows: [
      { k: 'base', amt: base, value: base },
      { k: 'element', pct: c.elementPct, amt: element, value: base * c.elementPct, hits: c.adv },
      { k: 'formation', pct: c.formPct, amt: formation, value: base * c.formPct, kind: c.formKind },
      { k: 'role', pct: c.rolePct, amt: role, value: base * c.rolePct, front: c.front, back: c.back },
      { k: 'skill', amt: skill, value: c.skillDmg * SKILL_BATTLE_RATE },
    ],
  };
}

/* ---------- 병력 ---------- */
export function armyMods(state) {
  const d = state.domain || {};
  const imp = imperialMods(state);
  const soldier = Math.round(armyPower(state) * (1 + imp.army));
  const vanguard = Math.round(powerMods(state).base * VANGUARD_RATE);
  return {
    soldier, vanguard, total: soldier + vanguard,
    soldiers: Math.max(0, Math.floor(d.soldiers || 0)),
    train: Math.max(1, Math.floor(d.train || 1)),
    knightLv: Math.max(1, Math.floor(d.knightLv || 1)),
    castleLv: Math.max(0, Math.floor(d.castleLv || 0)),
  };
}

/** 점령전·대륙 공성 — 병사 화력 + 동료 선봉(조합 보너스 포함) */
export function strategicMods(state, enemyEl) {
  const a = armyMods(state);
  const c = comboMods(state, enemyEl);
  const element = Math.round(a.vanguard * c.elementPct);
  const formation = Math.round(a.vanguard * c.formPct);
  const role = Math.round(a.vanguard * c.rolePct);
  const skill = Math.round(c.skillDmg * SKILL_BATTLE_RATE);
  const total = a.soldier + a.vanguard + element + formation + role + skill;
  return {
    soldier: a.soldier, vanguard: a.vanguard, element, formation, role, skill,
    total, base: a.soldier + a.vanguard, combo: c, enemyEl: c.enemyEl, army: a,
    rows: [
      { k: 'soldiers', amt: a.soldier, value: a.soldier },
      { k: 'vanguard', amt: a.vanguard, value: a.vanguard },
      { k: 'element', pct: c.elementPct, amt: element, value: a.vanguard * c.elementPct, hits: c.adv },
      { k: 'formation', pct: c.formPct, amt: formation, value: a.vanguard * c.formPct, kind: c.formKind },
      { k: 'role', pct: c.rolePct, amt: role, value: a.vanguard * c.rolePct },
      { k: 'skill', amt: skill, value: c.skillDmg * SKILL_BATTLE_RATE },
    ],
  };
}

/** 정령의 시험 — 층마다 속성이 돌아간다 */
export function trialElement(floor) {
  const f = Math.max(1, Math.floor(floor || 1));
  return ELEMENT_ORDER[(f - 1) % ELEMENT_ORDER.length];
}

/** 주간 보스 속성 — 늑대 계열은 손끝, 용 계열은 용기 */
export function bossElement(sprite) {
  if (sprite === 'dragon') return 'brave';
  if (sprite === 'wolf') return 'diligent';
  return 'wisdom';
}

/* ---------- 통합 리듀서 ---------- */
export function mods(state) {
  const income = incomeMods(state);
  return {
    income,
    power: powerMods(state),
    army: armyMods(state),
    upkeep: income.upkeep,
  };
}

export { armyPower, knightIncomeBonus, castleIncomeBonus, castlePowerBonus, castleArmyBonus, knightPowerBonus, knightArmyBonus, gradIncomeBonus, ELEMENT_META };
