// 게임 액션 — 상태 변경은 전부 여기를 지나간다.
import { BUILDINGS, BUILDING_BY_ID, CASTLE } from '../data/buildings.js?v=5.0';
import { FELLOWS, FELLOW_BY_ID } from '../data/fellows.js?v=5.0';
import {
  BONDS, BOND_BY_ID, bondStage, BOND_INCOME, BOND_POWER, BOND_REWARD,
} from '../data/bonds.js?v=5.0';
import { STAGE_BY_N, SCENES } from '../data/stages.js?v=5.0';
import { DAILY_QUESTS, DAILY_BONUS, ACHIEVEMENTS } from '../data/quests.js?v=5.0';
import {
  DUNGEONS, trialReq, bossHp, BOSS_TIERS, BOSS_NAMES, BOSS_ATTEMPTS, GOLEM_HOURS,
} from '../data/dungeons.js?v=5.0';
import {
  NODES, NODE_BY_ID, KNIGHT_MAX, knightCost, SCHOOL_MAX_STUDENTS, SCHOOL_TOTAL, GRAD_POINTS,
  GROW_PER_MIN, enrollCost, CHILD_NAMES, soldierCap, recruitCost, trainCost,
  ARMY_MAX_TRAIN, STEWARD_REQ, KING_REQ,
  CASTLE_MAX_LV, PALACE_MAX_LV, castleCost, castleIncomeBonus,
} from '../data/domain.js?v=5.0';
import {
  KINGDOMS, KINGDOM_BY_ID, campaignPhase, campaignRemain, marchMs, siegeMs, kingdomBonus,
} from '../data/kingdom.js?v=5.0';
import {
  DISPATCH_SLOTS, TEAM_SIZE, GREAT_RATE, GREAT_MUL, DISPATCH_AFFECTION,
  MISSION_BY_ID, missionFor, tagMatch, teamCap, tagsOf,
} from '../data/dispatch.js?v=5.0';
import { EPISODES, EPISODE_BY_ID } from '../data/episodes.js?v=5.0';
import { RELIC_BY_ID } from '../data/relics.js?v=5.0';
import * as B from './balance.js?v=5.0';
import * as M from './mods.js?v=5.0';
import * as P from './politics.js?v=5.0';
import * as IMP from './imperial.js?v=5.0';
import { useGift, giftCredits } from './store.js?v=5.0';
import { G, touch, dayKey, newState } from './state.js?v=5.0';
import { refreshTimers, saveNow, pushBackup } from './save.js?v=5.0';
import { cycleMods, cycleOf, stageReqOf, supportFor, MAX_CYCLE } from './cycle.js?v=5.0';

export const S = () => G.s;
export const income = () => B.totalIncome(G.s);

/** 후반 보상 공식 — 골드 = max(고정값, 현재 순수익 × N초). "왜 이 숫자인지"가 화면에 보인다.
    v5.0: 고정값에는 회차 보상 배율(회차당 +30%)을 곱한다. 수익 쪽은 incomeMods가 이미 배율을 포함하므로
    두 번 곱하지 않는다. */
export function rewardGold(sec, fixed) {
  const mul = cycleMods(G.s).rewardMul;
  return Math.max(Math.round((fixed || 0) * mul), Math.round(income() * (sec || 0)));
}
export const power = () => B.teamPower(G.s);
export const topFellows = (s, n) => B.topFellows(s || G.s, n || 5);
export const partySkills = (s) => B.partySkills(s || G.s);
export const vanguard = (s) => B.vanguardPower(s || G.s);
/** 전략전 화력 = 병사 화력 + 출정 동료 선봉 화력 (+ 상성·편성·역할·스킬) */
export const strategicPower = (s) => M.strategicMods(s || G.s).total;
export const ownedFellows = (s) => B.ownedFellows(s || G.s);

const SHARD_VALUE = { R: 10, SR: 20, SSR: 40, UR: 80 };

const events = [];
function emit(type, data) { events.push({ type, data }); }
export function drainEvents() { return events.splice(0); }

/* ---------- 재화 · 보상 ---------- */
export function grant(reward) {
  const s = S();
  const got = [];
  if (!reward) return got;
  if (reward.gold) { s.gold += reward.gold; got.push({ t: 'gold', n: reward.gold }); }
  if (reward.crystal) {
    // v5.0 회차 계승 — 수정(주 재화)은 회차당 +30%
    const crystal = Math.round(reward.crystal * cycleMods(s).rewardMul);
    s.crystal += crystal;
    got.push({ t: 'crystal', n: crystal });
  }
  if (reward.ticket) { s.ticket += reward.ticket; got.push({ t: 'ticket', n: reward.ticket }); }
  if (reward.token) { s.token += reward.token; got.push({ t: 'token', n: reward.token }); }
  if (reward.crest) { s.crest += reward.crest; got.push({ t: 'crest', n: reward.crest }); }
  if (reward.imperial) { s.imperial = (s.imperial || 0) + reward.imperial; got.push({ t: 'imperial', n: reward.imperial }); }
  if (reward.potion) { s.potion += reward.potion; s.stats.potions = (s.stats.potions || 0) + reward.potion; got.push({ t: 'potion', n: reward.potion }); }
  if (reward.soldiers) {
    const cap = soldierCap(s.domain.knightLv);
    const add = Math.min(reward.soldiers, Math.max(0, cap - s.domain.soldiers));
    s.domain.soldiers += add;
    got.push({ t: 'soldiers', n: add });
  }
  if (reward.fellow) {
    const r = grantFellow(reward.fellow);
    got.push({ t: 'fellow', id: reward.fellow, isNew: r.isNew });
  }
  if (reward.building) {
    const def = BUILDING_BY_ID[reward.building];
    if (def && !s.buildings[def.id]) s.buildings[def.id] = { lv: 1, staff: 0, fellow: null };
    got.push({ t: 'building', id: reward.building });
  }
  touch();
  return got;
}

export function grantFellow(id) {
  const s = S();
  const def = FELLOW_BY_ID[id];
  if (!def) return { isNew: false };
  if (s.fellows[id]) {
    s.fellows[id].shards += SHARD_VALUE[def.grade] || 10;
    touch();
    return { isNew: false, shards: SHARD_VALUE[def.grade] || 10 };
  }
  s.fellows[id] = { lv: 1, lb: 0, aw: 0, shards: 0 };
  if ((s.party || []).length < 5) s.party.push(id);
  emit('newFellow', def);
  touch();
  return { isNew: true };
}

/** 조건을 채운 동료를 자동으로 맞이한다 (스테이지·점령전·국왕) */
export function checkFellowUnlocks() {
  const s = S();
  const got = [];
  let owned = 0;
  for (const n of NODES) if (s.domain.nodes[n.id] && s.domain.nodes[n.id].owned) owned += 1;
  for (const def of FELLOWS) {
    if (s.fellows[def.id]) continue;
    const u = def.unlock || {};
    let ok = false;
    if (u.type === 'stage') ok = s.progress.stage >= u.stage;
    else if (u.type === 'conquest') ok = owned >= (u.nodes || 6);
    else if (u.type === 'king') ok = !!s.domain.king;
    else if (u.type === 'bond') {
      const b = BOND_BY_ID[u.bond];
      ok = !!b && bondStage(s, b) >= 3;
    } else if (u.type === 'dispatch') {
      // 파견(4C-2): 누적 완료 횟수가 조건 — n53(1회)·n56(3회)이 접수소에서 합류한다.
      ok = (s.v4.dispatch.done || 0) >= (u.n || 1);
    } else if (u.type === 'imperial') {
      // 황제(4D): 즉위하면 황실의 문이 열리며 n48·n59가 합류한다.
      ok = !!s.domain && s.domain.rank === 'emperor';
    }
    if (ok) {
      grantFellow(def.id);
      got.push(def);
    }
  }
  return got;
}

/* ---------- 병력 유지비 ---------- */
/** 유지비를 낼 수 없으면 훈련을 1분 멈춘다 (병사는 줄지 않는다) — 틱마다 호출 */
export function syncUpkeep() {
  const s = S();
  const up = M.upkeepInfo(s, M.incomeMods(s).gross);
  if (!up.trip) return false;
  const now = Date.now();
  const until = Math.max(s.domain.haltUntil || 0, now + 60000);
  if (until > (s.domain.haltUntil || 0)) {
    s.domain.haltUntil = until;
    touch();
    return true;
  }
  return false;
}

/* ---------- 시설 ---------- */
export function ensureUnlocks() {
  const s = S();
  const newly = [];
  for (const def of BUILDINGS) {
    if (s.progress.stage >= def.unlockStage && !s.buildings[def.id]) {
      s.buildings[def.id] = { lv: 1, staff: 0, fellow: null };
      newly.push(def);
      emit('unlockBuilding', def);
    }
  }
  return newly;
}

export function upgradeBuilding(id, times = 1) {
  const s = S();
  const def = BUILDING_BY_ID[id];
  const b = s.buildings[id];
  if (!def || !b || !b.lv) return { ok: false, reason: 'locked' };
  let done = 0;
  let spent = 0;
  for (let i = 0; i < times; i++) {
    if (b.lv >= B.BUILDING_MAX_LV) break;
    const cost = B.buildingUpgradeCost(def, b.lv);
    if (s.gold < cost) { if (!done) return { ok: false, reason: 'gold', cost }; break; }
    s.gold -= cost;
    spent += cost;
    b.lv += 1;
    done += 1;
  }
  if (!done) return { ok: false, reason: s.gold < B.buildingUpgradeCost(def, b.lv) ? 'gold' : 'max' };
  s.stats.upgrades += done;
  questProgress('upgrade', done);
  touch();
  checkAchievements();
  return { ok: true, cost: spent, lv: b.lv, count: done };
}

export function hireStaff(id) {
  const s = S();
  const def = BUILDING_BY_ID[id];
  const b = s.buildings[id];
  if (!def || !b || !b.lv) return { ok: false, reason: 'locked' };
  if ((b.staff || 0) >= B.STAFF_MAX) return { ok: false, reason: 'max' };
  const cost = B.staffCost(def, b.staff || 0);
  if (s.gold < cost) return { ok: false, reason: 'gold', cost };
  s.gold -= cost;
  b.staff = (b.staff || 0) + 1;
  touch();
  return { ok: true, cost, staff: b.staff };
}

export function assignFellow(buildingId, fellowId) {
  const s = S();
  const b = s.buildings[buildingId];
  if (!b || !b.lv) return { ok: false, reason: 'locked' };
  if (fellowId && !s.fellows[fellowId]) return { ok: false, reason: 'notOwned' };
  if (fellowId) {
    for (const id of Object.keys(s.buildings)) {
      if (s.buildings[id].fellow === fellowId) s.buildings[id].fellow = null;
      // 조수로 앉아 있던 사람이 주임이 되면 조수 자리는 비운다(한 사람이 두 자리를 쓰지 않게)
      if (s.buildings[id].assist === fellowId) s.buildings[id].assist = null;
    }
  }
  b.fellow = fellowId || null;
  touch();
  return { ok: true };
}

/* ---------- 동료 ---------- */
export function levelUpFellow(id, times = 1) {
  const s = S();
  const f = s.fellows[id];
  const def = FELLOW_BY_ID[id];
  if (!f || !def) return { ok: false, reason: 'notOwned' };
  const cap = B.maxLevelOf(f.lb);
  let done = 0;
  let spent = 0;
  for (let i = 0; i < times; i++) {
    if (f.lv >= cap) break;
    const cost = B.levelUpCost(def, f.lv);
    if (s.gold < cost) { if (!done) return { ok: false, reason: 'gold', cost }; break; }
    s.gold -= cost;
    spent += cost;
    f.lv += 1;
    done += 1;
  }
  if (!done) return { ok: false, reason: 'cap', cap };
  questProgress('level', 1);
  checkBondRewards();
  touch();
  checkAchievements();
  return { ok: true, cost: spent, lv: f.lv, count: done };
}

export function limitBreakFellow(id) {
  const s = S();
  const f = s.fellows[id];
  const def = FELLOW_BY_ID[id];
  if (!f || !def) return { ok: false, reason: 'notOwned' };
  if (f.lb >= 4) return { ok: false, reason: 'max' };
  const cap = B.maxLevelOf(f.lb);
  if (f.lv < cap) return { ok: false, reason: 'needLevel', cap };
  const shards = B.LB_SHARDS[f.lb];
  const crystal = B.LB_CRYSTAL[f.lb];
  if (f.shards < shards) return { ok: false, reason: 'shards', need: shards };
  if (s.crystal < crystal) return { ok: false, reason: 'crystal', need: crystal };
  f.shards -= shards;
  s.crystal -= crystal;
  f.lb += 1;
  s.stats.lb += 1;
  touch();
  checkAchievements();
  return { ok: true, lb: f.lb, cap: B.maxLevelOf(f.lb) };
}

/* 각성(4B) — 한계돌파 4단계 이후 5단계. 조각 + 제국 금화, 단계당 스킬 위력 +4%·배치 +2%·전투력 +1.5% */
export function ascendFellow(id) {
  const s = S();
  const f = s.fellows[id];
  const def = FELLOW_BY_ID[id];
  if (!f || !def) return { ok: false, reason: 'notOwned' };
  if ((f.lb || 0) < 4) return { ok: false, reason: 'needLb', need: 4 };
  const aw = f.aw || 0;
  if (aw >= B.AW_MAX) return { ok: false, reason: 'max' };
  const shards = B.AW_SHARDS[aw];
  const imperial = B.AW_IMPERIAL[aw];
  if (f.shards < shards) return { ok: false, reason: 'shards', need: shards };
  if ((s.imperial || 0) < imperial) return { ok: false, reason: 'imperial', need: imperial };
  f.shards -= shards;
  s.imperial -= imperial;
  f.aw = aw + 1;
  s.stats.aw = (s.stats.aw || 0) + 1;
  touch();
  checkAchievements();
  return { ok: true, aw: f.aw, power: B.fellowPower(f, def) };
}

export function ascendCost(f) {
  const aw = (f && f.aw) || 0;
  if (aw >= B.AW_MAX) return null;
  return { shards: B.AW_SHARDS[aw], imperial: B.AW_IMPERIAL[aw] };
}

export function resetFellow(id) {
  const s = S();
  const f = s.fellows[id];
  const def = FELLOW_BY_ID[id];
  if (!f || !def) return { ok: false, reason: 'notOwned' };
  const refund = B.investedGold(def, f.lv);
  s.gold += refund;
  f.lv = 1;
  touch();
  return { ok: true, refund };
}

/** 전투력 물약 먹이기 — 영구 기본 전투력 +2%/개 (배치 수익에도 +1%) */
export function feedPotion(id, times = 1) {
  const s = S();
  const f = s.fellows[id];
  const def = FELLOW_BY_ID[id];
  if (!f || !def) return { ok: false, reason: 'notOwned' };
  if (s.potion <= 0) return { ok: false, reason: 'potion' };
  const n = Math.min(Math.max(1, Math.floor(times)), s.potion);
  s.potion -= n;
  f.pt = (f.pt || 0) + n;
  s.stats.potions = (s.stats.potions || 0) + n;
  questProgress('potion', n);
  touch();
  checkAchievements();
  return { ok: true, n, pt: f.pt, power: B.fellowPower(f, def) };
}

export function potionInfo() {
  const s = S();
  return {
    count: s.potion,
    rate: B.potionRate(s),
    acc: s.potionAcc || 0,
  };
}

/* 증표 교환 (4B-3, §5.6) — 전원 상시 노출 대신 매주 20명만 문을 연다.
   UR은 30증표. 로테이션은 'summon·token(그리고 아직 열리지 않은 파견·황제 자리)' 인원을
   등급 내림차순으로 세워 두고 주마다 20칸씩 밀어 보여 준다. */
export const EXCHANGE_SIZE = 20;
export const EXCHANGE_COST = { R: 10, SR: 10, SSR: 10, UR: 30 };
const EXCHANGE_EPOCH = Date.UTC(2026, 0, 5);   // 픽업과 같은 월요일 기준
const EXCHANGE_SEATS = new Set(['summon', 'token', 'dispatch', 'imperial']);

export function exchangeCost(id) {
  return EXCHANGE_COST[gradeOf(id)] || 10;
}

export function exchangePool(now = Date.now()) {
  const all = FELLOWS.filter((f) => EXCHANGE_SEATS.has((f.unlock || {}).type))
    .slice()
    .sort((a, b) => (GO[b.grade] - GO[a.grade]) || a.id.localeCompare(b.id));
  const weekStart = EXCHANGE_EPOCH + Math.floor((now - EXCHANGE_EPOCH) / (7 * 86400000)) * 7 * 86400000;
  const week = Math.floor((now - EXCHANGE_EPOCH) / (7 * 86400000));
  const n = Math.min(EXCHANGE_SIZE, all.length);
  const start = all.length ? ((week * n) % all.length + all.length) % all.length : 0;
  const list = all.length ? Array.from({ length: n }, (_, i) => all[(start + i) % all.length]) : [];
  return {
    list, total: all.length, size: n, start,
    resetsIn: weekStart + 7 * 86400000 - now,
    weekLabel: week + 1,
  };
}

export function exchangeFellow(id) {
  const s = S();
  const def = FELLOW_BY_ID[id];
  if (!def) return { ok: false, reason: 'bad' };
  if (!exchangePool().list.some((f) => f.id === id)) return { ok: false, reason: 'rotation' };
  const cost = exchangeCost(id);
  if (s.token < cost) return { ok: false, reason: 'token', need: cost };
  s.token -= cost;
  if (s.fellows[id]) {
    const shards = SHARD_VALUE[def.grade] || 10;
    s.fellows[id].shards += shards;
    touch();
    return { ok: true, shards, cost };
  }
  s.fellows[id] = { lv: 1, lb: 0, aw: 0, shards: 0 };
  if ((s.party || []).length < 5) s.party.push(id);
  emit('newFellow', def);
  touch();
  checkAchievements();
  return { ok: true, isNew: true, cost };
}

/* ---------- 출정 편성 ---------- */
export function setParty(ids) {
  const s = S();
  const seen = new Set();
  const list = [];
  for (const id of ids || []) {
    if (!s.fellows[id] || seen.has(id)) continue;
    seen.add(id);
    list.push(id);
    if (list.length >= 5) break;
  }
  s.party = list;
  touch();
  return { ok: true, party: s.party };
}

export function togglePartyMember(id) {
  const s = S();
  if (!s.fellows[id]) return { ok: false, reason: 'notOwned' };
  const i = s.party.indexOf(id);
  if (i >= 0) {
    s.party.splice(i, 1);
    touch();
    return { ok: true, added: false };
  }
  if (s.party.length >= 5) return { ok: false, reason: 'full' };
  s.party.push(id);
  touch();
  return { ok: true, added: true };
}

export function autoParty() {
  const s = S();
  s.party = B.topFellows(s, 5).map((x) => x.def.id);
  touch();
  return { ok: true, party: s.party };
}

/** 적 속성에 맞춘 추천 편성 — 상성·편성·역할을 함께 보고 유효 화력이 가장 높은 조합을 고른다 */
export function autoPartyFor(enemyEl) {
  const s = S();
  const owned = Object.keys(s.fellows)
    .map((id) => ({ id, def: FELLOW_BY_ID[id], f: s.fellows[id] }))
    .filter((x) => x.def);
  if (!owned.length) return { ok: false, reason: 'empty' };

  const before = M.battlePower(s, enemyEl).total;
  const evalIds = (ids) => M.battlePower({ ...s, party: ids }, enemyEl).total;
  const byPower = owned.slice().sort((a, b) => B.fellowPower(b.f, b.def) - B.fellowPower(a.f, a.def));
  const byEl = {};
  for (const el of M.ELEMENT_ORDER) byEl[el] = byPower.filter((x) => x.def.el === el);

  const cands = [];
  const push = (list) => {
    const ids = list.slice(0, 5).map((x) => x.id);
    if (ids.length) cands.push(ids);
  };
  push(byPower.slice(0, 5));
  // 같은 속성 5인
  for (const el of M.ELEMENT_ORDER) push(byEl[el].slice(0, 5));
  // 3 + 2
  for (const a of M.ELEMENT_ORDER) {
    for (const b of M.ELEMENT_ORDER) {
      if (a === b) continue;
      const list = byEl[a].slice(0, 3).concat(byEl[b].slice(0, 2));
      if (list.length >= 3) push(list);
    }
  }
  // 상성 인원 우선 5인
  const advFirst = byPower.slice().sort((a, b) => {
    const av = M.beats(a.def.el, enemyEl) ? 1 : 0;
    const bv = M.beats(b.def.el, enemyEl) ? 1 : 0;
    if (av !== bv) return bv - av;
    return B.fellowPower(b.f, b.def) - B.fellowPower(a.f, a.def);
  });
  push(advFirst);
  // 전위·후위 각 1명 보장
  const front = advFirst.filter((x) => x.def.role === 'battle');
  const back = advFirst.filter((x) => x.def.role === 'manage');
  if (front.length && back.length) push([front[0], back[0]].concat(advFirst.filter((x) => x !== front[0] && x !== back[0])));

  let best = s.party || [];
  let bestP = evalIds(best);
  for (const ids of cands) {
    const p = evalIds(ids);
    if (p > bestP) { bestP = p; best = ids; }
  }
  if (best !== s.party) {
    s.party = best.slice(0, 5);
    touch();
  }
  return { ok: true, party: s.party, before, after: bestP, gained: bestP - before };
}

/** 지금 편성의 조합 보너스 (적 속성 기준) */
export function partySynergy(enemyEl) {
  return M.comboMods(S(), enemyEl || null);
}

/** 대상별 유효 화력 + 기여도 분해 (UI 공용) */
export function combatInfo(kind, id) {
  const s = S();
  if (kind === 'stage') {
    const st = STAGE_BY_N[Number(id)];
    if (!st) return null;
    return { kind, target: st.n, el: st.el, req: st.req, ...M.battlePower(s, st.el) };
  }
  if (kind === 'trial') {
    const floor = s.dungeon.trial.floor + 1;
    const el = M.trialElement(floor);
    return { kind, target: floor, el, req: trialReq(floor), ...M.battlePower(s, el) };
  }
  if (kind === 'boss') {
    const info = bossInfo();
    const el = M.bossElement(info.sprite);
    return { kind, target: info.week, el, req: info.hp, ...M.battlePower(s, el) };
  }
  if (kind === 'node') {
    const n = NODE_BY_ID[id];
    if (!n) return null;
    return { kind, target: id, el: n.el, req: n.req, ...M.strategicMods(s, n.el) };
  }
  if (kind === 'kingdom') {
    const k = KINGDOM_BY_ID[id];
    if (!k) return null;
    return { kind, target: id, el: k.el, req: k.req, ...M.strategicMods(s, k.el) };
  }
  return null;
}

export function isInParty(id) {
  return (S().party || []).includes(id);
}

/* ---------- 인연 (4B-2, §5.8-3) — 두 사람이 함께 자라야 각인된다 ---------- */
/** 인연 도감용 — 35쌍의 단계·보유·수령 상태 */
export function bondInfo(s = S()) {
  const marks = (s.v4 && s.v4.bonds && s.v4.bonds.marks) || {};
  const list = BONDS.map((b) => {
    const fa = s.fellows[b.a];
    const fb = s.fellows[b.b];
    const stage = bondStage(s, b);
    return {
      ...b, stage, owned: !!(fa && fb),
      lvA: fa ? fa.lv || 1 : 0, lvB: fb ? fb.lv || 1 : 0,
      lv: (fa && fb) ? Math.min(fa.lv || 1, fb.lv || 1) : 0,
      rewarded: marks[b.id] || 0,
    };
  });
  const inked = list.filter((x) => x.stage >= 1).length;
  return {
    list, inked, total: BONDS.length,
    income: BOND_INCOME * inked, power: BOND_POWER * inked,
  };
}

/** 2·3단계 보상 — 레벨이 닿은 순간 한 번만 지급한다(멱등) */
export function checkBondRewards() {
  const s = S();
  if (!s || !s.v4 || !s.v4.bonds) return [];
  const marks = s.v4.bonds.marks || (s.v4.bonds.marks = {});
  const affMarks = s.v4.bonds.affMarks || (s.v4.bonds.affMarks = {});
  const got = [];
  for (const b of BONDS) {
    const stage = bondStage(s, b);
    const done = marks[b.id] || 0;
    // 4C: 인연이 처음 각인되면 두 사람의 호감도가 +2 오른다
    if (stage >= 1 && !affMarks[b.id]) {
      affMarks[b.id] = 1;
      for (const id of [b.a, b.b]) {
        const f = s.fellows[id];
        if (f && (f.aff || 0) < M.AFF_MAX) f.aff = (f.aff || 0) + 2;
      }
      got.push({ id: b.id, stage: 1, affection: 2 });
    }
    for (let lv = 2; lv <= stage; lv++) {
      if (lv <= done) continue;
      const rw = BOND_REWARD[lv];
      if (!rw) continue;
      if (rw.shards) {
        s.fellows[b.a].shards += rw.shards;
        s.fellows[b.b].shards += rw.shards;
      }
      if (rw.token) s.token += rw.token;
      if (rw.crystal) s.crystal += rw.crystal;
      // 4B-3: 인연 3단계에서 그 두 사람의 스승·지휘관이 찾아온다(§5.6 확정 획득 경로)
      if (lv >= 3 && b.prize && !s.fellows[b.prize] && FELLOW_BY_ID[b.prize]) {
        grantFellow(b.prize);
        got.push({ id: b.id, stage: lv, fellow: b.prize });
      }
      marks[b.id] = lv;
      got.push({ id: b.id, stage: lv, reward: rw });
    }
  }
  if (got.length) {
    touch();
    checkAchievements();
  }
  return got;
}

/* ---------- 소환 (4B) — 위시리스트 · 주간 순환 픽업 · 천장 분리 ---------- */
export const SUMMON_RATES = { UR: 0.008, SSR: 0.04, SR: 0.252, R: 0.7 };
export const PITY_UR = 80;
export const PITY_SSR = 20;
const PICKUP_RATE = 0.30;   // 같은 등급이 나왔을 때 픽업 동료일 확률
const WISH_RATE = 0.50;     // 같은 등급이 나왔을 때 위시 동료일 확률
const GO = { R: 1, SR: 2, SSR: 3, UR: 4 };
const gradeOf = (id) => (FELLOW_BY_ID[id] || {}).grade;

/** 주간 픽업 — 순환 폭을 6주로 고정한다(§5.6: 4~6주 뒤 같은 배너가 다시 돌아온다).
    100명이 되면 SSR·UR만 40명이라 40주짜리 순환이 되어 '이번 주의 얼굴'이 사라지기 때문.
    새 배치가 들어오면 이 6명만 갈아 끼운다. */
export const PICKUP_POOL = ['n70', 'n66', 'n64', 'n60', 'n57', 'n54'];
export const PICKUP_WEEKS = PICKUP_POOL.length;
export function pickupFellow(now = Date.now()) {
  const cycle = PICKUP_POOL.map((id) => FELLOW_BY_ID[id]).filter(Boolean);
  if (!cycle.length) return null;
  const weeks = Math.floor((now - Date.UTC(2026, 0, 5)) / (7 * 86400000));
  const idx = ((weeks % cycle.length) + cycle.length) % cycle.length;
  return cycle[idx];
}

/** 위시리스트 정리 — 등급이 맞지 않거나 사라진 id는 버린다(멱등) */
export function wishInfo(s = S()) {
  const w = (s && s.wish && typeof s.wish === 'object') ? s.wish : {};
  const ur = gradeOf(w.ur) === 'UR' ? w.ur : '';
  const ssr = (Array.isArray(w.ssr) ? w.ssr : []).filter((id, i, arr) => gradeOf(id) === 'SSR' && arr.indexOf(id) === i).slice(0, 2);
  return { ur, ssr };
}

/** 위시 지정 — 같은 값을 다시 누르면 해제. 언제든 무료다. */
export function setWish(grade, id) {
  const s = S();
  const w = wishInfo(s);
  if (grade === 'UR') {
    if (id && gradeOf(id) !== 'UR') return { ok: false, reason: 'grade' };
    w.ur = w.ur === id ? '' : (id || '');
  } else if (grade === 'SSR') {
    if (id && gradeOf(id) !== 'SSR') return { ok: false, reason: 'grade' };
    const i = w.ssr.indexOf(id);
    if (!id) w.ssr = [];
    else if (i >= 0) w.ssr.splice(i, 1);
    else {
      w.ssr.push(id);
      if (w.ssr.length > 2) w.ssr.shift();
    }
  } else {
    return { ok: false, reason: 'grade' };
  }
  s.wish = w;
  touch();
  return { ok: true, wish: w };
}

export function pityInfo(s = S()) {
  return {
    ur: s.pityUR || 0, ssr: s.pitySSR || 0,
    urLeft: Math.max(0, PITY_UR - (s.pityUR || 0)),
    ssrLeft: Math.max(0, PITY_SSR - (s.pitySSR || 0)),
  };
}

/** 등급 추첨 — 천장 두 개를 따로 본다. minGrade는 10연 SR 보장용 */
function rollGrade(minGrade) {
  const s = S();
  let g;
  if ((s.pityUR || 0) >= PITY_UR - 1) g = 'UR';
  else if ((s.pitySSR || 0) >= PITY_SSR - 1) g = 'SSR';
  else {
    const r = Math.random();
    if (r < SUMMON_RATES.UR) g = 'UR';
    else if (r < SUMMON_RATES.UR + SUMMON_RATES.SSR) g = 'SSR';
    else if (r < SUMMON_RATES.UR + SUMMON_RATES.SSR + SUMMON_RATES.SR) g = 'SR';
    else g = 'R';
  }
  if (minGrade && GO[g] < GO[minGrade]) g = minGrade;
  return g;
}

/** 등급별 소환 풀 — 획득 경로(unlock: 국왕·점령전 등)는 소환 결과를 막지 않는다. */
function summonPool(grade) {
  return FELLOWS.filter((f) => f.grade === grade);
}

function pickDef(grade) {
  const pick = pickupFellow();
  if (pick && pick.grade === grade && Math.random() < PICKUP_RATE) return { def: pick, via: 'pickup' };
  const w = wishInfo();
  if (grade === 'UR' && w.ur && Math.random() < WISH_RATE) return { def: FELLOW_BY_ID[w.ur], via: 'wish' };
  if (grade === 'SSR' && w.ssr.length && Math.random() < WISH_RATE) {
    return { def: FELLOW_BY_ID[w.ssr[Math.floor(Math.random() * w.ssr.length)]], via: 'wish' };
  }
  let pool = summonPool(grade);
  // 안전 폴백 — 어떤 경우에도 빈 풀에서 뽑지 않는다
  if (!pool.length) pool = summonPool('SSR');
  if (!pool.length) pool = FELLOWS;
  return { def: pool[Math.floor(Math.random() * pool.length)], via: '' };
}

function pullOne(minGrade) {
  const s = S();
  const grade = rollGrade(minGrade);
  const { def, via } = pickDef(grade);
  const g = def.grade;
  // 천장 카운터 — UR은 UR에서만, SSR은 SSR·UR에서 리셋
  if (g === 'UR') { s.pityUR = 0; s.pitySSR = 0; }
  else {
    s.pityUR = (s.pityUR || 0) + 1;
    s.pitySSR = g === 'SSR' ? 0 : (s.pitySSR || 0) + 1;
  }
  s.stats.summons += 1;
  const r = grantFellow(def.id);
  questProgress('summon', 1);
  return { id: def.id, grade: g, isNew: r.isNew, via };
}

export function summonCountFor(count) {
  return count >= 10 ? 9 : 1;
}

export function doSummon(count, useCrystal) {
  const s = S();
  const ticketCost = summonCountFor(count);
  const crystalCost = count >= 10 ? 900 : 100;
  if (useCrystal) {
    if (s.crystal < crystalCost) return { ok: false, reason: 'crystal', need: crystalCost };
    s.crystal -= crystalCost;
  } else {
    if (s.ticket < ticketCost) return { ok: false, reason: 'ticket', need: ticketCost };
    s.ticket -= ticketCost;
  }
  const results = [];
  for (let i = 0; i < count; i++) results.push(pullOne());
  // 10연은 SR 이상 1장 보장 — 전부 R이면 마지막 한 장을 다시 뽑는다
  if (count >= 10 && results.every((r) => GO[r.grade] < GO.SR)) {
    results[results.length - 1] = pullOne('SR');
  }
  touch();
  checkAchievements();
  return { ok: true, results, pity: pityInfo(s) };
}

export function freeSummonReady() {
  return S().flags.freeDay !== dayKey();
}

export function doFreeSummon() {
  const s = S();
  if (!freeSummonReady()) return { ok: false, reason: 'used' };
  s.flags.freeDay = dayKey();
  const r = pullOne();
  touch();
  checkAchievements();
  return { ok: true, results: [r] };
}

/* ---------- 모험 ---------- */
export function stageState(n) {
  const s = S();
  const st = STAGE_BY_N[n];
  if (!st) return null;
  const cleared = s.progress.stage >= n;
  const unlocked = n <= s.progress.stage + 1;
  // 회차 계승(v5.0) — 표시·판정 모두 같은 스테이지 요구 전투력을 쓴다
  const req = stageReqOf(s, st);
  return { ...st, req, baseReq: st.req, cleared, unlocked, current: n === s.progress.stage + 1 };
}

export function fightStage(n) {
  const st = STAGE_BY_N[n];
  if (!st) return { ok: false, reason: 'bad' };
  const s = S();
  if (n > s.progress.stage + 1) return { ok: false, reason: 'locked' };
  const cb = M.battlePower(s, st.el);
  const req = stageReqOf(s, st);
  const win = cb.total >= req;
  return { ok: true, win, my: cb.total, req, baseReq: st.req, stage: st, breakdown: cb };
}

export function clearStage(n) {
  const s = S();
  const st = STAGE_BY_N[n];
  if (!st) return null;
  const first = s.progress.stage < n;
  const got = [];
  if (first) {
    s.progress.stage = n;
    const r = st.reward;
    got.push(...grant({
      gold: rewardGold(st.boss ? 1200 : 600, r.gold), crystal: r.crystal, ticket: r.ticket, token: r.token, crest: r.crest,
      imperial: st.boss ? 2 : 0,
      potion: st.boss ? 3 : 1,
      fellow: r.fellow, soldiers: r.soldiers,
    }));
    ensureUnlocks();
    if (r.ending || n === 80) markEndingClear();
  } else {
    const gold = rewardGold(60, st.replayGold);
    s.gold += gold;
    got.push({ t: 'gold', n: gold });
  }
  s.stats.stageClears += 1;
  // 엔딩 통계용 최고 전투력 — 실제 편성 전투력에서만 갱신한다
  const peak = Math.round(B.teamPower(s));
  if (peak > (s.endgame.bestPower || 0)) s.endgame.bestPower = peak;
  questProgress('clear', 1);
  checkFellowUnlocks();
  touch();
  checkAchievements();
  return { first, got };
}

/* ---------- v5.0 완결 — 대륙 통일 엔딩 · 뉴게임+ ---------- */
/** 80스테이지(황제) 첫 격파 — 통일 기록을 남기고 엔딩 모달을 예약한다 */
function markEndingClear() {
  const s = S();
  if (!s.endgame) s.endgame = { clears: 0, lastCycle: 0, lastAt: 0, bestPower: 0, pending: false };
  s.endgame.clears = Math.floor(Number(s.endgame.clears) || 0) + 1;
  s.endgame.lastCycle = cycleOf(s);
  s.endgame.lastAt = Date.now();
  s.endgame.pending = true;
  s.flags.ending = true;
  // 80스테이지 장면('대륙의 심장')은 엔딩 모달이 대신한다 — 같은 글을 두 번 띄우지 않게 본 것으로 표시
  s.flags.scenes = s.flags.scenes || {};
  s.flags.scenes.ending = true;
}

/** 엔딩 모달을 띄울 차례인가 — main의 장면 큐가 가장 먼저 확인한다 */
export function endingPending() {
  const s = S();
  return !!(s && s.endgame && s.endgame.pending);
}

/** 한 번 띄우면 예약을 지운다(두 번 뜨지 않게) */
export function takeEndingPending() {
  const s = S();
  if (!s || !s.endgame || !s.endgame.pending) return false;
  s.endgame.pending = false;
  touch();
  return true;
}

/** 뉴게임+ 가능 여부 — 대륙 통일(80스테이지)을 한 번이라도 마친 세이브 */
export function canNewGamePlus() {
  const s = S();
  const cleared = !!(s && s.progress && Number(s.progress.stage) >= 80);
  return { ok: cleared && cycleOf(s) < MAX_CYCLE, cleared, cycle: cycleOf(s), max: MAX_CYCLE };
}

/**
 * 뉴게임+ 시작 — 계승: 회차 · 동료 도감(보유 기록) · 유물 도감 · 업적 · 호감도 외 육성 기록은 새 출발.
 * 초기화: 스테이지·영지 건물·성/국왕/황제·재화·동료 육성(레벨·한계·각성·조각)·파견·인연·정치·시장·연구·상점·심연·일일 의뢰.
 * 되돌릴 수 없는 작업이므로 직전 세이브를 백업 슬롯에 먼저 넣는다.
 */
export function startNewGamePlus() {
  const s = S();
  const gate = canNewGamePlus();
  if (!gate.ok) return { ok: false, reason: gate.cleared ? 'max' : 'locked' };
  pushBackup('ngplus');

  const keep = {
    cycle: gate.cycle + 1,
    fellows: s.fellows || {},
    relics: ((s.v4 && s.v4.relics && s.v4.relics.owned) || {}),
    achieve: s.achieve || {},
    stats: s.stats || {},
    endgame: s.endgame || {},
    wish: s.wish || { ur: '', ssr: [] },
    lordName: s.lordName,
    territory: s.territory,
    lang: s.lang,
    sound: s.sound,
    createdAt: s.createdAt,
  };

  const fresh = newState();
  Object.keys(s).forEach((k) => { delete s[k]; });
  Object.assign(s, fresh);

  s.cycle = keep.cycle;
  s.lang = keep.lang === 'ja' ? 'ja' : 'ko';
  s.lordName = keep.lordName || '';
  s.territory = keep.territory || '';
  s.sound = Object.assign({}, s.sound, keep.sound || {});
  s.createdAt = Number(keep.createdAt) || Date.now();
  s.wish = Object.assign({ ur: '', ssr: [] }, keep.wish);
  s.flags.named = true;
  s.flags.seenIntro = true;      // 시작 연출은 한 번만. 장·계급 이야기는 새 회차에서 다시 열린다.
  s.flags.scenes = {};
  s.flags.ending = false;

  // 동료 도감 계승 — 보유 기록은 남기고 육성은 Lv1부터
  s.fellows = {};
  for (const id of Object.keys(keep.fellows)) {
    if (!FELLOW_BY_ID[id]) continue;
    s.fellows[id] = { lv: 1, lb: 0, aw: 0, shards: 0, pt: 0, aff: 0 };
  }
  const top = Object.keys(s.fellows)
    .map((id) => ({ id, p: M.fellowPower(s.fellows[id], FELLOW_BY_ID[id]) }))
    .sort((a, b) => b.p - a.p)
    .slice(0, 5)
    .map((x) => x.id);
  s.party = top.length ? top : s.party;

  // 유물 도감 계승 — 보유 기록만 남기고 레벨 1·장착 해제(재위 때 다시 끼운다)
  s.v4.relics.owned = {};
  for (const id of Object.keys(keep.relics)) {
    if (RELIC_BY_ID[id]) s.v4.relics.owned[id] = 1;
  }
  s.v4.relics.slots = { crown: null, seal: null, chalice: null, ring: null };

  s.achieve = Object.assign({}, keep.achieve);
  s.stats = Object.assign({}, s.stats, keep.stats);
  s.endgame = Object.assign({ clears: 0, lastCycle: 0, lastAt: 0, bestPower: 0, pending: false }, keep.endgame, { pending: false });

  // 새 회차 초기 지원금
  const sup = supportFor(s.cycle);
  s.gold = sup.gold;
  s.crystal = sup.crystal;
  s.ticket = sup.ticket;
  s.token = sup.token;
  s.crest = sup.crest;
  s.potion = sup.potion;
  s.pendingOffline = null;
  s.lastSeen = Date.now();

  ensureUnlocks();
  checkFellowUnlocks();
  checkAchievements();
  touch();
  saveNow();
  return { ok: true, cycle: s.cycle, support: sup };
}

export function sceneForProgress() {
  const s = S();
  const seen = s.flags.scenes || {};
  const done = (id) => !!seen[id];
  if (!s.flags.seenIntro && !done('intro')) return SCENES[0];
  for (const sc of SCENES) {
    if (sc.kind === 'stage' && !done(sc.id) && s.progress.stage >= sc.at) return sc;
  }
  if (s.domain.wall && !done('wall')) return SCENES.find((x) => x.id === 'wall');
  if (s.domain.castle && !done('castle')) return SCENES.find((x) => x.id === 'castle');
  if (s.stats.conquests > 0 && !done('conquest')) return SCENES.find((x) => x.id === 'conquest');
  if (s.domain.king && !done('king')) return SCENES.find((x) => x.id === 'king');
  return null;
}

export function markScene(id) {
  const s = S();
  s.flags.scenes = s.flags.scenes || {};
  s.flags.scenes[id] = true;
  if (id === 'intro') s.flags.seenIntro = true;
  touch();
}

/* ---------- 던전 ---------- */
export function dungeonInfo(id) {
  const s = S();
  refreshTimers(s);
  const d = DUNGEONS.find((x) => x.id === id);
  if (id === 'mine') {
    return { ...d, used: s.dungeon.mine.used, left: Math.max(0, 2 - s.dungeon.mine.used) };
  }
  if (id === 'golem') {
    const run = s.dungeon.golem.run;
    return {
      ...d,
      used: s.dungeon.golem.used,
      left: Math.max(0, 3 - s.dungeon.golem.used),
      run: run ? { ...run, remain: Math.max(0, run.end - Date.now()) } : null,
    };
  }
  return {
    ...d,
    floor: s.dungeon.trial.floor,
    best: s.dungeon.trial.best,
    next: trialReq(s.dungeon.trial.floor + 1),
  };
}

export function doMine() {
  const s = S();
  refreshTimers(s);
  if (s.dungeon.mine.used >= 2) return { ok: false, reason: 'limit' };
  const gold = Math.floor(income() * 300);
  s.dungeon.mine.used += 1;
  s.stats.dungeons += 1;
  grant({ gold, crystal: 15, potion: 1 });
  questProgress('dungeon', 1);
  touch();
  return { ok: true, gold, crystal: 15, potion: 1 };
}

export function startGolem() {
  const s = S();
  refreshTimers(s);
  if (s.dungeon.golem.run) return { ok: false, reason: 'running' };
  if (s.dungeon.golem.used >= 3) return { ok: false, reason: 'limit' };
  const now = Date.now();
  s.dungeon.golem.used += 1;
  s.dungeon.golem.run = { start: now, end: now + GOLEM_HOURS * 3600 * 1000 };
  touch();
  return { ok: true };
}

export function claimGolem() {
  const s = S();
  const run = s.dungeon.golem.run;
  if (!run) return { ok: false, reason: 'none' };
  if (Date.now() < run.end) return { ok: false, reason: 'wait', remain: run.end - Date.now() };
  const ownedIds = Object.keys(s.fellows);
  const target = ownedIds.length ? ownedIds[Math.floor(Math.random() * ownedIds.length)] : null;
  const gold = rewardGold(900, 0);
  s.dungeon.golem.run = null;
  s.stats.dungeons += 1;
  const got = grant({ gold, crystal: 40, potion: 3 });
  if (target) {
    s.fellows[target].shards += 20;
    got.push({ t: 'shards', id: target, n: 20 });
  }
  questProgress('dungeon', 1);
  touch();
  return { ok: true, got, target };
}

export function doTrial() {
  const s = S();
  refreshTimers(s);
  const next = s.dungeon.trial.floor + 1;
  const need = trialReq(next);
  const el = M.trialElement(next);
  const cb = M.battlePower(s, el);
  if (cb.total < need) return { ok: false, reason: 'power', need, my: cb.total, breakdown: cb };
  s.dungeon.trial.floor = next;
  s.dungeon.trial.best = Math.max(s.dungeon.trial.best || 0, next);
  s.stats.dungeons += 1;
  const got = [{ t: 'crystal', n: 10 }, { t: 'potion', n: 1 }];
  s.crystal += 10;
  s.potion += 1;
  s.stats.potions = (s.stats.potions || 0) + 1;
  if (next % 5 === 0) { s.token += 1; got.push({ t: 'token', n: 1 }); }
  questProgress('dungeon', 1);
  touch();
  checkAchievements();
  return { ok: true, floor: next, got };
}

export function bossInfo() {
  const s = S();
  refreshTimers(s);
  const week = Math.floor((Date.now() - s.createdAt) / (7 * 86400000)) + 1;
  const hp = bossHp(week);
  const dmg = s.boss.total;
  const idx = ((week - 1) % 10) + 1;
  return {
    week,
    name: BOSS_NAMES[idx] || BOSS_NAMES[1],
    sprite: idx >= 5 ? 'dragon' : 'wolf',
    hp,
    dmg,
    pct: Math.min(1, dmg / hp),
    left: Math.max(0, BOSS_ATTEMPTS - s.boss.used),
    used: s.boss.used,
    claimed: s.boss.claimed || [],
    tiers: BOSS_TIERS,
  };
}

export function attackBoss() {
  const s = S();
  refreshTimers(s);
  const info = bossInfo();
  if (info.left <= 0) return { ok: false, reason: 'limit' };
  const el = M.bossElement(info.sprite);
  const cb = M.battlePower(s, el);
  const dmg = Math.round(cb.total * 1.5);
  s.boss.used += 1;
  s.boss.total += dmg;
  s.stats.bossAttacks = (s.stats.bossAttacks || 0) + 1;
  const got = [];
  BOSS_TIERS.forEach((tier, i) => {
    if (!s.boss.claimed.includes(i) && s.boss.total >= info.hp * tier.pct) {
      s.boss.claimed.push(i);
      got.push(...grant(tier.reward));
      if (tier.pct >= 1) {
        const gold = rewardGold(3600, 0);
        s.gold += gold;
        got.push({ t: 'gold', n: gold });
      }
    }
  });
  touch();
  checkAchievements();
  return { ok: true, dmg, got, total: s.boss.total, hp: info.hp, breakdown: cb };
}

/* ---------- 일일 의뢰 ---------- */
export function questProgress(key, n = 1) {
  const s = S();
  refreshTimers(s);
  if (!s.quests.prog) s.quests.prog = { clear: 0, dungeon: 0, summon: 0, upgrade: 0, level: 0, conquest: 0, potion: 0 };
  s.quests.prog[key] = (s.quests.prog[key] || 0) + n;
}

export function questList() {
  const s = S();
  refreshTimers(s);
  const claimed = s.quests.claimedIds || [];
  return DAILY_QUESTS.map((q) => {
    const v = Math.min(q.goal, s.quests.prog[q.id] || 0);
    return { ...q, value: v, done: v >= q.goal, claimed: claimed.includes(q.id) };
  });
}

export function claimQuest(id) {
  const s = S();
  const q = DAILY_QUESTS.find((x) => x.id === id);
  if (!q) return { ok: false };
  s.quests.claimedIds = s.quests.claimedIds || [];
  if (s.quests.claimedIds.includes(id)) return { ok: false, reason: 'claimed' };
  if ((s.quests.prog[id] || 0) < q.goal) return { ok: false, reason: 'notDone' };
  s.quests.claimedIds.push(id);
  const gold = Math.max(200, Math.floor(income() * (q.reward.goldSec || 60)));
  const got = grant({ crystal: q.reward.crystal, potion: q.reward.potion || 0, gold });
  touch();
  return { ok: true, got };
}

export function claimDailyBonus() {
  const s = S();
  if (s.quests.bonusClaimed) return { ok: false, reason: 'claimed' };
  const list = questList();
  if (!list.every((q) => q.done)) return { ok: false, reason: 'notDone' };
  s.quests.bonusClaimed = true;
  const got = grant(DAILY_BONUS);
  touch();
  return { ok: true, got };
}

/* ---------- 업적 ---------- */
export function checkAchievements() {
  const s = S();
  const newly = [];
  for (const a of ACHIEVEMENTS) {
    if (s.achieve[a.id]) continue;
    if (a.value(s) >= a.goal) {
      s.achieve[a.id] = true;
      grant(a.reward);
      newly.push(a);
      emit('achievement', a);
    }
  }
  return newly;
}

export function achievementList() {
  const s = S();
  return ACHIEVEMENTS.map((a) => ({
    ...a,
    value: Math.min(a.goal, a.value(s)),
    done: !!s.achieve[a.id],
  }));
}

/* ---------- 성(城) ---------- */
export function wallStatus() {
  const s = S();
  const req = B.wallReq(s);
  return {
    built: !!s.domain.wall,
    reqOk: req.buildings.ok && req.minLv.ok,
    checks: req,
  };
}

export function buildWall() {
  const s = S();
  if (s.domain.wall) return { ok: false, reason: 'built' };
  const req = B.wallReq(s);
  if (!req.buildings.ok) return { ok: false, reason: 'buildings', need: STEWARD_REQ.buildings };
  if (!req.minLv.ok) return { ok: false, reason: 'minLv', need: STEWARD_REQ.minLv };
  if (s.gold < CASTLE.wall.cost.gold) return { ok: false, reason: 'gold' };
  if (s.crystal < CASTLE.wall.cost.crystal) return { ok: false, reason: 'crystal' };
  s.gold -= CASTLE.wall.cost.gold;
  s.crystal -= CASTLE.wall.cost.crystal;
  s.domain.wall = true;
  touch();
  checkAchievements();
  return { ok: true };
}

export function buildCastle() {
  const s = S();
  if (s.domain.castle) return { ok: false, reason: 'built' };
  if (!s.domain.wall) return { ok: false, reason: 'wall' };
  if (s.gold < CASTLE.castle.cost.gold) return { ok: false, reason: 'gold' };
  if (s.crystal < CASTLE.castle.cost.crystal) return { ok: false, reason: 'crystal' };
  s.gold -= CASTLE.castle.cost.gold;
  s.crystal -= CASTLE.castle.cost.crystal;
  s.domain.castle = true;
  s.domain.castleLv = 1;
  touch();
  checkAchievements();
  emit('rankUp', { rank: 'steward' });
  return { ok: true };
}

export function castleUpgradeInfo() {
  const s = S();
  const lv = s.domain.castleLv || 0;
  const maxed = lv >= PALACE_MAX_LV;
  const net = income();
  return {
    lv,
    maxed,
    palace: lv >= CASTLE_MAX_LV,
    cost: maxed ? 0 : castleCost(lv, net),
    income: castleIncomeBonus(lv),
    nextIncome: maxed ? castleIncomeBonus(lv) : castleIncomeBonus(lv + 1),
  };
}

export function upgradeCastle() {
  const s = S();
  if (!s.domain.castle) return { ok: false, reason: 'locked' };
  const lv = s.domain.castleLv || 1;
  if (lv >= PALACE_MAX_LV) return { ok: false, reason: 'max' };
  const cost = castleCost(lv, income());
  if (s.gold < cost) return { ok: false, reason: 'gold', cost };
  s.gold -= cost;
  s.domain.castleLv = lv + 1;
  touch();
  checkAchievements();
  return { ok: true, lv: s.domain.castleLv, cost };
}

/* ---------- 국왕 ---------- */
export function kingStatus() {
  const s = S();
  return {
    isKing: !!s.domain.king,
    checks: B.kingChecks(s),
    ready: B.canKing(s),
    goldNeed: 50000000,
    crestNeed: 3,
  };
}

export function promoteKing() {
  const s = S();
  if (s.domain.king) return { ok: false, reason: 'done' };
  if (!s.domain.castle) return { ok: false, reason: 'locked' };
  const st = kingStatus();
  for (const c of st.checks) if (!c.ok) return { ok: false, reason: c.key, need: c.need };
  if (s.gold < st.goldNeed) return { ok: false, reason: 'gold' };
  if (s.crest < st.crestNeed) return { ok: false, reason: 'crest' };
  s.gold -= st.goldNeed;
  s.crest -= st.crestNeed;
  s.domain.king = true;
  s.stats.kings = (s.stats.kings || 0) + 1;
  const got = grant({ crystal: 5000, ticket: 30, crest: 2, imperial: 10 });
  checkFellowUnlocks();
  touch();
  checkAchievements();
  emit('rankUp', { rank: 'king' });
  return { ok: true, got };
}

export function crestExchange() {
  const s = S();
  if (s.crest < 1) return { ok: false, reason: 'crest' };
  s.crest -= 1;
  const got = grant({ crystal: 300, ticket: 2 });
  touch();
  return { ok: true, got };
}

/* ---------- 대륙 (국왕 실시간 전략전) ---------- */
export function kingdomList() {
  const s = S();
  const now = Date.now();
  const owned = s.domain.kingdoms || {};
  const camps = s.domain.campaigns || [];
  return KINGDOMS.map((k) => {
    const camp = camps.find((c) => c.kingdom === k.id && !c.claimed) || null;
    const mine = camps.filter((c) => c.kingdom === k.id);
    const sm = M.strategicMods(s, k.el);
    return {
      ...k,
      owned: !!owned[k.id],
      ownedAt: owned[k.id] || null,
      last: mine.length ? mine[mine.length - 1] : null,
      campaign: camp,
      phase: camp ? campaignPhase(camp, now) : 'none',
      remain: camp ? campaignRemain(camp, now) : 0,
      my: sm.total,
      combo: sm.combo,
      ok: sm.total >= k.req,
    };
  });
}

export function activeCampaign() {
  const s = S();
  return (s.domain.campaigns || []).find((c) => !c.claimed) || null;
}

export function sendCampaign(id) {
  const s = S();
  const k = KINGDOM_BY_ID[id];
  if (!k) return { ok: false, reason: 'bad' };
  if (!s.domain.king) return { ok: false, reason: 'locked' };
  if (s.domain.kingdoms && s.domain.kingdoms[id]) return { ok: false, reason: 'owned' };
  const busy = activeCampaign();
  if (busy) return { ok: false, reason: 'busy' };
  const sm = M.strategicMods(s, k.el);
  const my = sm.total;
  const now = Date.now();
  const camp = {
    id: 'c' + (s.domain.campSeq || 1),
    kingdom: id,
    startAt: now,
    arriveAt: now + marchMs(k),
    endAt: now + marchMs(k) + siegeMs(k),
    power: my,
    el: k.el,
    win: my >= k.req,
    claimed: false,
  };
  s.domain.campSeq = (s.domain.campSeq || 1) + 1;
  s.domain.campaigns.push(camp);
  s.stats.wars = (s.stats.wars || 0) + 1;
  touch();
  return { ok: true, campaign: camp, win: camp.win, breakdown: sm };
}

export function claimCampaign(id) {
  const s = S();
  const camp = (s.domain.campaigns || []).find((c) => c.id === id);
  if (!camp) return { ok: false, reason: 'none' };
  if (camp.claimed) return { ok: false, reason: 'claimed' };
  if (Date.now() < camp.endAt) return { ok: false, reason: 'wait', remain: camp.endAt - Date.now() };
  const k = KINGDOM_BY_ID[camp.kingdom];
  if (!k) return { ok: false, reason: 'bad' };
  camp.claimed = true;
  const got = [];
  if (camp.win) {
    s.domain.kingdoms[k.id] = Date.now();
    got.push(...grant(k.reward));
    s.stats.conquests = (s.stats.conquests || 0) + 1;
    questProgress('conquest', 1);
    checkFellowUnlocks();
    checkAchievements();
  }
  touch();
  return { ok: true, win: camp.win, got, kingdom: k };
}

export function kingdomBonusNow() {
  return kingdomBonus(S());
}

/* ---------- 기사단 ---------- */
export function trainKnights() {
  const s = S();
  if (!s.domain.castle) return { ok: false, reason: 'locked' };
  if (s.domain.knightLv >= KNIGHT_MAX) return { ok: false, reason: 'max' };
  const cost = knightCost(s.domain.knightLv);
  if (s.gold < cost) return { ok: false, reason: 'gold', cost };
  s.gold -= cost;
  s.domain.knightLv += 1;
  touch();
  checkAchievements();
  return { ok: true, lv: s.domain.knightLv, cost };
}

/* ---------- 병사 ---------- */
export function recruitSoldiers() {
  const s = S();
  if (!s.domain.castle) return { ok: false, reason: 'locked' };
  const cap = soldierCap(s.domain.knightLv);
  if (s.domain.soldiers >= cap) return { ok: false, reason: 'max' };
  const cost = recruitCost(s.domain.soldiers);
  if (s.gold < cost) return { ok: false, reason: 'gold', cost };
  s.gold -= cost;
  const add = Math.min(10, cap - s.domain.soldiers);
  s.domain.soldiers += add;
  touch();
  return { ok: true, add, cost };
}

export function trainSoldiers() {
  const s = S();
  if (!s.domain.castle) return { ok: false, reason: 'locked' };
  if (s.domain.train >= ARMY_MAX_TRAIN) return { ok: false, reason: 'max' };
  // 유지비를 댈 수 없으면 병사는 줄이지않고 훈련만 멈춘다 (안전장치)
  const up = M.upkeepInfo(s, M.incomeMods(s).gross);
  if (up.halt) return { ok: false, reason: 'halt', upkeep: up };
  const cost = trainCost(s.domain.train);
  if (s.gold < cost) return { ok: false, reason: 'gold', cost };
  s.gold -= cost;
  s.domain.train += 1;
  touch();
  return { ok: true, lv: s.domain.train, cost };
}

export function army() {
  const s = S();
  const am = M.armyMods(s);
  const combo = M.comboMods(s);
  return {
    power: M.strategicMods(s).total,
    soldierPower: am.soldier,
    vanguard: am.vanguard,
    soldiers: s.domain.soldiers,
    cap: soldierCap(s.domain.knightLv),
    train: s.domain.train,
    recruit: recruitCost(s.domain.soldiers),
    trainCost: trainCost(s.domain.train),
    maxTrain: ARMY_MAX_TRAIN,
    upkeep: M.upkeepInfo(s, M.incomeMods(s).gross),
    combo,
  };
}

/* ---------- 점령전 ---------- */
export function nodeList() {
  const s = S();
  return NODES.map((n) => {
    const sm = M.strategicMods(s, n.el);
    return {
      ...n,
      owned: !!s.domain.nodes[n.id].owned,
      tries: s.domain.nodes[n.id].tries || 0,
      my: sm.total,
      combo: sm.combo,
      ok: sm.total >= n.req,
    };
  });
}

/** 전투 연출용 미리보기 (실제 판정은 attackNode) */
export function nodePreview(id) {
  const s = S();
  const n = NODE_BY_ID[id];
  if (!n) return null;
  const sm = M.strategicMods(s, n.el);
  return {
    node: n,
    my: sm.total,
    req: n.req,
    win: sm.total >= n.req,
    soldiers: s.domain.soldiers,
    enemy: Math.max(6, Math.round(n.req / 900)),
    breakdown: sm,
  };
}

export function attackNode(id) {
  const s = S();
  const n = NODE_BY_ID[id];
  if (!n) return { ok: false };
  if (!s.domain.castle) return { ok: false, reason: 'locked' };
  if (s.domain.nodes[id].owned) return { ok: false, reason: 'owned' };
  const sm = M.strategicMods(s, n.el);
  const my = sm.total;
  s.domain.nodes[id].tries = (s.domain.nodes[id].tries || 0) + 1;
  if (my < n.req) { touch(); return { ok: true, win: false, my, req: n.req, breakdown: sm }; }
  s.domain.nodes[id].owned = true;
  s.stats.conquests = (s.stats.conquests || 0) + 1;
  s.domain.soldiers = Math.max(0, s.domain.soldiers - 3);
  const got = grant({ soldiers: n.loot, crystal: 20, potion: 2 });
  questProgress('conquest', 1);
  checkFellowUnlocks();
  touch();
  checkAchievements();
  return { ok: true, win: true, my, req: n.req, got, tax: n.tax, breakdown: sm };
}

/* ---------- 학교 ---------- */
export function nonGradStudents() {
  return (S().domain.students || []).filter((c) => !c.grad);
}

export function gradStudents() {
  return (S().domain.students || []).filter((c) => c.grad);
}

export function enrollStudent() {
  const s = S();
  if (!s.domain.castle) return { ok: false, reason: 'locked' };
  if (nonGradStudents().length >= SCHOOL_MAX_STUDENTS) return { ok: false, reason: 'max' };
  if (s.domain.students.length >= SCHOOL_TOTAL) return { ok: false, reason: 'full' };
  const cost = enrollCost(s.domain.students.length);
  if (s.gold < cost) return { ok: false, reason: 'gold', cost };
  s.gold -= cost;
  const used = new Set(s.domain.students.map((c) => c.name));
  const pool = CHILD_NAMES.filter((n) => !used.has(n.ko));
  const pick = (pool.length ? pool : CHILD_NAMES)[Math.floor(Math.random() * (pool.length ? pool.length : CHILD_NAMES.length))];
  const stu = {
    id: 'c' + Date.now().toString(36) + Math.floor(Math.random() * 99),
    name: pick,
    pts: 0,
    grad: false,
    assigned: null,
    lastGrow: Date.now(),
  };
  s.domain.students.push(stu);
  touch();
  return { ok: true, student: stu, cost };
}

export function growStudents(now = Date.now()) {
  const s = S();
  let changed = false;
  for (const c of s.domain.students || []) {
    if (c.grad) continue;
    const mins = Math.max(0, (now - (c.lastGrow || now)) / 60000);
    if (mins <= 0) continue;
    c.lastGrow = now;
    c.pts = Math.min(GRAD_POINTS, c.pts + mins * GROW_PER_MIN);
    changed = true;
    if (c.pts >= GRAD_POINTS) {
      c.grad = true;
      emit('graduated', c);
    }
  }
  return changed;
}

export function assignStudent(id, buildingId) {
  const s = S();
  const c = (s.domain.students || []).find((x) => x.id === id);
  if (!c || !c.grad) return { ok: false, reason: 'notGrad' };
  if (buildingId && !(s.buildings[buildingId] && s.buildings[buildingId].lv)) return { ok: false, reason: 'locked' };
  c.assigned = buildingId || null;
  touch();
  return { ok: true, building: c.assigned };
}

/** 수업 — 골드를 내고 학생들을 한 번에 가르친다 */
export function classCost() {
  const n = Math.max(1, nonGradStudents().length);
  return Math.round(5000 * n);
}

export function holdClass() {
  const s = S();
  if (!s.domain.castle) return { ok: false, reason: 'locked' };
  const kids = nonGradStudents();
  if (!kids.length) return { ok: false, reason: 'empty' };
  const cost = classCost();
  if (s.gold < cost) return { ok: false, reason: 'gold', cost };
  s.gold -= cost;
  let grad = 0;
  for (const c of kids) {
    c.pts = Math.min(GRAD_POINTS, (c.pts || 0) + 14);
    c.lastGrow = Date.now();
    if (c.pts >= GRAD_POINTS && !c.grad) { c.grad = true; grad += 1; }
  }
  touch();
  return { ok: true, cost, gained: 14, graduated: grad, kids: kids.length };
}

export function graduateCount() {
  return (S().domain.students || []).filter((c) => c.grad).length;
}


/* ================= 4C-1 · 내정 조수 (건물마다 한 칸) ================= */
/** 이 동료가 지금 어디에 쓰이고 있는가 — 파견은 '여유 동료'만 보낸다 */
export function fellowDuty(id, s = S()) {
  if ((s.party || []).includes(id)) return { kind: 'party' };
  for (const bid of Object.keys(s.buildings || {})) {
    const b = s.buildings[bid];
    if (b && b.fellow === id) return { kind: 'chief', building: bid };
  }
  for (const bid of Object.keys(s.buildings || {})) {
    const b = s.buildings[bid];
    if (b && b.assist === id) return { kind: 'assist', building: bid };
  }
  for (const t of (s.v4.dispatch.teams || [])) {
    if (t && !t.claimed && (t.members || []).includes(id)) return { kind: 'dispatch' };
  }
  return null;
}

export function assistOpen(s = S()) {
  return !!(s.domain && s.domain.castle);
}

export function assistInfo(buildingId) {
  const s = S();
  const b = s.buildings[buildingId];
  const def = BUILDING_BY_ID[buildingId];
  if (!b || !b.lv || !def) return null;
  const fdef = b.assist ? FELLOW_BY_ID[b.assist] : null;
  const chief = b.fellow ? FELLOW_BY_ID[b.fellow] : null;
  return {
    assigned: !!b.assist,
    def: fdef,
    f: b.assist ? s.fellows[b.assist] : null,
    pct: M.assistBonusOf(s, buildingId),
    hasChief: !!chief,
    same: !!(chief && fdef && chief.el === fdef.el),
    diff: !!(chief && fdef && chief.el !== fdef.el),
  };
}

/** 조수 후보 — 주임·다른 건물·파견·편성에 없는 사람 */
export function assistCandidates(buildingId) {
  const s = S();
  const b = s.buildings[buildingId];
  const def = BUILDING_BY_ID[buildingId];
  if (!b || !b.lv || !def) return [];
  return B.ownedFellows(s)
    .filter(({ def: fd }) => fd && fd.id !== b.fellow)
    .map(({ def: fd, f }) => {
      const duty = fellowDuty(fd.id, s);
      const mine = duty && duty.kind === 'assist' && duty.building === buildingId;
      return {
        def: fd, f,
        free: !duty || mine,
        same: !!b.fellow && FELLOW_BY_ID[b.fellow] && FELLOW_BY_ID[b.fellow].el === fd.el,
        // 조수 값은 주임 보너스에서 나온다 — 주임이 없으면 0
        pct: (b.fellow && s.fellows[b.fellow] && FELLOW_BY_ID[b.fellow])
          ? M.placementBonusPct(s.fellows[b.fellow], FELLOW_BY_ID[b.fellow], def.el) * M.ASSIST_RATE
            * (FELLOW_BY_ID[b.fellow].el === fd.el ? M.ASSIST_SAME : M.ASSIST_DIFF)
          : 0,
      };
    })
    .sort((a, c) => (a.free === c.free ? c.pct - a.pct : (a.free ? -1 : 1)));
}

export function assignAssist(buildingId, fellowId) {
  const s = S();
  const b = s.buildings[buildingId];
  if (!b || !b.lv) return { ok: false, reason: 'locked' };
  if (!assistOpen(s)) return { ok: false, reason: 'needCastle' };
  if (fellowId && !s.fellows[fellowId]) return { ok: false, reason: 'notOwned' };
  if (fellowId && b.fellow === fellowId) return { ok: false, reason: 'chief' };
  if (fellowId) {
    const duty = fellowDuty(fellowId, s);
    const mine = duty && duty.kind === 'assist' && duty.building === buildingId;
    if (duty && !mine) return { ok: false, reason: 'busy', duty: duty.kind };
    for (const bid of Object.keys(s.buildings)) {
      const other = s.buildings[bid];
      if (other && other.assist === fellowId) other.assist = null;
    }
  }
  b.assist = fellowId || null;
  touch();
  return { ok: true, pct: M.assistBonusOf(s, buildingId) };
}

/* ================= 4C-2 · 파견 3팀 ================= */
const EMPTY_TEAM = null;

export function dispatchCap(s = S()) {
  const g = s.buildings ? s.buildings.guild : null;
  return teamCap(g && g.lv ? g.lv : 0);
}

/** 오늘 각 칸에 걸린 임무 — 새로고침으로 바꿀 수 없게 결정론적 */
export function dispatchMissions(s = S()) {
  const dk = dayKey();
  const seq = s.v4.dispatch.seq || 0;
  return Array.from({ length: DISPATCH_SLOTS }, (_, i) => missionFor(dk, i, seq));
}

export function dispatchInfo() {
  const s = S();
  refreshTimers(s);
  const cap = dispatchCap(s);
  const now = Date.now();
  const missions = dispatchMissions(s);
  const teams = (s.v4.dispatch.teams || []).slice(0, DISPATCH_SLOTS);
  const slots = Array.from({ length: DISPATCH_SLOTS }, (_, i) => {
    const t = teams[i] || EMPTY_TEAM;
    const mission = t ? (MISSION_BY_ID[t.mission] || null) : missions[i];
    if (!t) {
      return { i, open: i < cap, idle: true, mission, members: [], ready: false, remain: 0 };
    }
    const members = (t.members || []).map((id) => ({ id, def: FELLOW_BY_ID[id], f: s.fellows[id] })).filter((x) => x.def);
    return {
      i, open: true, idle: false, mission, members,
      startAt: t.startAt, endAt: t.endAt, remain: Math.max(0, t.endAt - now),
      ready: now >= t.endAt, great: !!t.great,
      tag: mission ? tagMatch(members.map((m) => m.def), mission) : null,
    };
  });
  const guild = s.buildings.guild;
  return {
    open: cap > 0,
    cap,
    guildLv: guild && guild.lv ? guild.lv : 0,
    nextCapLv: cap >= 3 ? 0 : (cap === 2 ? 16 : 8),
    slots,
    done: s.v4.dispatch.done || 0,
    ready: slots.filter((x) => !x.idle && x.ready).length,
  };
}

/** 파견에 보낼 수 있는 여유 동료 — 편성·건물 주임·조수·다른 팀에 없는 사람 */
export function dispatchFreeFellows() {
  const s = S();
  return B.ownedFellows(s)
    .filter(({ def }) => def && !fellowDuty(def.id, s))
    .sort((a, c) => B.fellowPower(c.f, c.def) - B.fellowPower(a.f, a.def))
    .map(({ def, f }) => ({ def, f, power: B.fellowPower(f, def) }));
}

export function dispatchTeamMatch(missionId, members) {
  const s = S();
  const mission = MISSION_BY_ID[missionId];
  if (!mission) return null;
  const defs = (members || []).map((id) => FELLOW_BY_ID[id]).filter(Boolean);
  return { mission, defs, tag: tagMatch(defs, mission) };
}

export function startDispatch(slot, missionId, members) {
  const s = S();
  refreshTimers(s);
  const cap = dispatchCap(s);
  if (!cap) return { ok: false, reason: 'locked' };
  const i = Math.max(0, Math.min(DISPATCH_SLOTS - 1, Math.floor(slot)));
  if (i >= cap) return { ok: false, reason: 'cap' };
  const teams = s.v4.dispatch.teams || (s.v4.dispatch.teams = [null, null, null]);
  if (teams[i]) return { ok: false, reason: 'busy' };
  const offer = dispatchMissions(s)[i];
  const mission = MISSION_BY_ID[missionId] || offer;
  if (!offer || offer.id !== mission.id) return { ok: false, reason: 'mission' };
  const list = Array.from(new Set((members || []).filter((id) => typeof id === 'string')));
  if (list.length !== TEAM_SIZE) return { ok: false, reason: 'size', need: TEAM_SIZE };
  for (const id of list) {
    if (!s.fellows[id] || !FELLOW_BY_ID[id]) return { ok: false, reason: 'notOwned' };
    if (fellowDuty(id, s)) return { ok: false, reason: 'busy', id };
  }
  const defs = list.map((id) => FELLOW_BY_ID[id]);
  const tag = tagMatch(defs, mission);
  if (!tag.ok) return { ok: false, reason: 'tags', tag };
  const now = Date.now();
  teams[i] = {
    mission: mission.id,
    members: list,
    startAt: now,
    endAt: now + mission.hours * 3600 * 1000,
    claimed: false,
    great: false,
  };
  touch();
  return { ok: true, mission, members: list, endAt: teams[i].endAt };
}

export function claimDispatch(slot) {
  const s = S();
  refreshTimers(s);
  const i = Math.max(0, Math.min(DISPATCH_SLOTS - 1, Math.floor(slot)));
  const teams = s.v4.dispatch.teams || [];
  const t = teams[i];
  if (!t) return { ok: false, reason: 'none' };
  if (Date.now() < t.endAt) return { ok: false, reason: 'wait', remain: t.endAt - Date.now() };
  const mission = MISSION_BY_ID[t.mission];
  if (!mission) { teams[i] = null; touch(); return { ok: false, reason: 'none' }; }
  const defs = (t.members || []).map((id) => FELLOW_BY_ID[id]).filter(Boolean);
  const tag = tagMatch(defs, mission);
  const great = tag.surplus > 0 && Math.random() < GREAT_RATE;
  const mul = great ? GREAT_MUL : 1;
  const rw = mission.reward || {};
  const gold = Math.floor(income() * (rw.goldSec || 1800) * mul);
  const got = grant({
    gold,
    crystal: Math.round((rw.crystal || 0) * mul),
    potion: Math.round((rw.potion || 0) * mul),
    imperial: Math.round((rw.imperial || 0) * mul),
  });
  const shards = Math.round((rw.shards || 0) * mul);
  for (const id of t.members) {
    if (s.fellows[id]) {
      s.fellows[id].shards += shards;
      got.push({ t: 'shards', id, n: shards });
    }
  }
  const aff = [];
  for (const id of t.members) {
    const before = (s.fellows[id] || {}).aff || 0;
    if (before < M.AFF_MAX) { s.fellows[id].aff = before + DISPATCH_AFFECTION; aff.push(id); }
  }
  s.v4.dispatch.done = (s.v4.dispatch.done || 0) + 1;
  s.v4.dispatch.seq = (s.v4.dispatch.seq || 0) + 1;
  teams[i] = null;
  touch();
  const joined = checkFellowUnlocks();
  checkAchievements();
  return { ok: true, great, gold, shards, mission, fellows: defs, aff, joined };
}

/* ================= 4C-4 · 호감도 · 선물 · 에피소드 ================= */
export const GIFT_DAILY = 3;
export const EPISODES_PER_FELLOW = 2;

function affRec(s, id) {
  const box = s.v4.affection || (s.v4.affection = {});
  const r = box[id] || (box[id] = { day: '', n: 0, ep: {} });
  if (!r.ep || typeof r.ep !== 'object') r.ep = {};
  return r;
}

export function giftCost() {
  return Math.max(800, Math.floor(income() * 45));
}

export function giftLeft(id, now = new Date()) {
  const s = S();
  const r = affRec(s, id);
  const dk = dayKey(now);
  return r.day === dk ? Math.max(0, GIFT_DAILY - (r.n || 0)) : GIFT_DAILY;
}

export function giftFellow(id) {
  const s = S();
  const f = s.fellows[id];
  const def = FELLOW_BY_ID[id];
  if (!f || !def) return { ok: false, reason: 'notOwned' };
  const aff = Math.min(M.AFF_MAX, f.aff || 0);
  if (aff >= M.AFF_MAX) return { ok: false, reason: 'max' };
  const dk = dayKey();
  const r = affRec(s, id);
  if (r.day !== dk) { r.day = dk; r.n = 0; }
  if ((r.n || 0) >= GIFT_DAILY) return { ok: false, reason: 'limit' };
  const cost = giftCredits(s) > 0 ? 0 : giftCost();
  if (cost && s.gold < cost) return { ok: false, reason: 'gold', cost };
  if (cost) s.gold -= cost; else useGift(s);
  r.n = (r.n || 0) + 1;
  f.aff = aff + 1;
  touch();
  checkAchievements();
  return { ok: true, aff: f.aff, cost, left: GIFT_DAILY - r.n, pct: M.affPct(f.aff) };
}

export function epList(id) {
  const s = S();
  const f = s.fellows[id];
  const r = affRec(s, id);
  const eps = EPISODES[id] || [];
  return eps.map((ep) => ({
    ...ep,
    unlocked: !!f && (f.aff || 0) >= ep.lv,
    read: !!r.ep[ep.lv],
  }));
}

export function affInfo(id) {
  const s = S();
  const f = s.fellows[id];
  if (!f) return null;
  const aff = Math.min(M.AFF_MAX, f.aff || 0);
  const next = M.AFF_STEPS.map(([need]) => need).filter((n) => n > aff).sort((a, b) => a - b)[0] || 0;
  return {
    level: aff, max: M.AFF_MAX, pct: M.affPct(aff), next,
    nextPct: next ? M.affPct(next) : M.affPct(M.AFF_MAX),
    giftsLeft: giftLeft(id), giftCost: giftCost(), giftMax: GIFT_DAILY,
    episodes: epList(id),
  };
}

export function readEpisode(id, lv) {
  const s = S();
  const f = s.fellows[id];
  const ep = EPISODE_BY_ID[`${id}:${lv}`];
  if (!f || !ep) return { ok: false, reason: 'none' };
  if ((f.aff || 0) < ep.lv) return { ok: false, reason: 'locked', need: ep.lv };
  const r = affRec(s, id);
  const first = !r.ep[ep.lv];
  if (first) {
    r.ep[ep.lv] = true;
    const rw = ep.reward || {};
    grant({ crystal: rw.crystal || 0, imperial: rw.imperial || 0, ticket: rw.ticket || 0 });
    touch();
    checkAchievements();
  }
  return { ok: true, first, ep };
}

/* ================= 4C-5 · 훈련소 (레벨 공유) ================= */
/** 보유 동료 레벨 상위 5명의 '최저 레벨'이 동기화 레벨 */
export function trainInfo(s = S()) {
  const list = Object.keys(s.fellows || {}).map((id) => s.fellows[id].lv || 1).sort((a, b) => b - a);
  const syncLv = list.length >= 5 ? list[4] : (list.length ? list[list.length - 1] : 1);
  let behind = 0;
  for (const id of Object.keys(s.fellows || {})) {
    const f = s.fellows[id];
    if ((f.lv || 1) < Math.min(syncLv, B.maxLevelOf(f.lb))) behind += 1;
  }
  return {
    open: !!(s.domain && s.domain.castle),
    syncLv,
    count: list.length,
    behind,
    top: B.topFellows(s, 5).map((x) => ({ def: x.def, lv: x.f.lv })),
  };
}

export function syncTraining() {
  const s = S();
  if (!(s.domain && s.domain.castle)) return { ok: false, reason: 'locked' };
  const info = trainInfo(s);
  let raised = 0;
  for (const id of Object.keys(s.fellows || {})) {
    const f = s.fellows[id];
    const target = Math.min(info.syncLv, B.maxLevelOf(f.lb));
    if ((f.lv || 1) < target) { f.lv = target; raised += 1; }
  }
  if (raised) {
    touch();
    checkBondRewards();
    checkAchievements();
  }
  return { ok: true, raised, syncLv: info.syncLv };
}

/* ---------- 테스트용 ---------- */
export function devOpenAll() {
  const s = S();
  s.progress.stage = Math.max(s.progress.stage, 21);
  for (const def of BUILDINGS) {
    const b = s.buildings[def.id] || (s.buildings[def.id] = { lv: 0, staff: 0, fellow: null });
    if (b.lv < 5) b.lv = 5;
  }
  s.gold += 300000;
  s.crystal += 300;
  touch();
  ensureUnlocks();
  checkAchievements();
  return { ok: true };
}

/** 테스트: 8종 전 시설 Lv30 (성주 게이트 확인용) */
export function devMaxBuildings() {
  const s = S();
  s.progress.stage = Math.max(s.progress.stage, 21);
  for (const def of BUILDINGS) {
    const b = s.buildings[def.id] || (s.buildings[def.id] = { lv: 0, staff: 0, fellow: null });
    b.lv = 30;
  }
  s.gold += 100000000;
  s.crystal += 20000;
  s.ticket += 200;
  touch();
  ensureUnlocks();
  checkAchievements();
  return { ok: true };
}

/** 테스트: 성주 단계(성벽·성·기사단·병영·학교)까지 */
export function devSteward() {
  const s = S();
  devMaxBuildings();
  s.domain.wall = true;
  s.domain.castle = true;
  s.domain.castleLv = Math.max(10, s.domain.castleLv || 1);
  s.domain.knightLv = Math.max(5, s.domain.knightLv || 1);
  s.domain.soldiers = Math.max(120, s.domain.soldiers);
  s.domain.train = Math.max(12, s.domain.train);
  s.crystal += 8000;
  s.crest += 5;
  s.potion += 60;
  touch();
  checkAchievements();
  return { ok: true };
}

/** 테스트: 국왕 즉위 직전/직후 상태 */
/** 테스트: 보유 동료 상위 1명(없으면 첫 동료)을 한계돌파 4단계·조각 충분 상태로 — 각성 확인용 */
export function devAscendReady(id) {
  const s = S();
  const target = id || Object.keys(s.fellows)[0];
  if (!target) return { ok: false, reason: 'none' };
  for (const f of FELLOWS) if (!s.fellows[f.id]) s.fellows[f.id] = { lv: 1, lb: 0, aw: 0, shards: 0 };
  const f = s.fellows[target];
  f.lv = 50;
  f.lb = 4;
  f.shards = 900;
  s.imperial = Math.max(s.imperial || 0, 300);
  touch();
  checkAchievements();
  return { ok: true, id: target };
}

export function devKing() {
  const s = S();
  devSteward();
  for (const n of NODES) s.domain.nodes[n.id].owned = true;
  s.domain.castleLv = Math.max(KING_REQ.castleLv, s.domain.castleLv);
  s.domain.knightLv = Math.max(KING_REQ.knightLv, s.domain.knightLv);
  s.domain.king = true;
  s.domain.knightLv = Math.max(8, s.domain.knightLv);
  s.domain.soldiers = soldierCap(s.domain.knightLv);
  s.domain.train = Math.max(18, s.domain.train);
  s.gold += 500000000;
  s.crystal += 60000;
  s.ticket += 500;
  s.crest += 20;
  s.imperial = Math.max(s.imperial || 0, 200);
  s.potion += 400;
  s.progress.stage = Math.max(s.progress.stage, 80);
  ensureUnlocks();
  checkFellowUnlocks();
  touch();
  checkAchievements();
  return { ok: true };
}

/* ---------- 테스트 치트 시트 ----------
   계급·대륙전·자원을 바로 점프시켜 확인한다. 실제 세이브에 즉시 반영되고 되돌릴 수 없다. */
export function cheat(key) {
  const s = S();
  const now = Date.now();
  switch (key) {
    // 마을 8종 Lv30 + 성벽·영주성 → 성주 단계
    case 'steward': {
      devMaxBuildings();
      s.domain.wall = true;
      s.domain.castle = true;
      s.domain.castleLv = Math.max(1, s.domain.castleLv || 1);
      ensureUnlocks();
      touch();
      checkAchievements();
      emit('rankUp', { rank: 'steward' });
      return { ok: true };
    }
    // 성주 조건 + 주변 영지 6곳 + 성 Lv10 + 기사단 Lv5 → 국왕 즉위
    case 'king': {
      if (!s.domain.castle || !s.domain.wall) cheat('steward');
      for (const n of NODES) {
        if (!s.domain.nodes[n.id]) s.domain.nodes[n.id] = { owned: false, tries: 0 };
        s.domain.nodes[n.id].owned = true;
      }
      s.domain.castleLv = Math.max(KING_REQ.castleLv, s.domain.castleLv || 1);
      s.domain.knightLv = Math.max(KING_REQ.knightLv, s.domain.knightLv || 1);
      s.gold = Math.max(s.gold, 60000000);
      s.crest = Math.max(s.crest, 3);
      touch();
      if (s.domain.king) return { ok: true, already: true };
      const r = promoteKing();
      return r.ok ? { ok: true } : { ok: false, reason: r.reason };
    }
    // 대륙 8영토 + 영주성 Lv20 + 졸업생 10명 + 황제 칭호 (전용 시스템은 v4)
    // 대륙 8영토 + 영주성 Lv20 + 졸업생 10명 + 민심 55 + 휘장 15 → 황제 즉위(4D)
    case 'emperor': {
      if (!s.domain.king) {
        const kr = cheat('king');
        if (!kr.ok) return kr;
      }
      for (const k of KINGDOMS) if (!s.domain.kingdoms[k.id]) s.domain.kingdoms[k.id] = now;
      // 미리보기 중에 행군·공성 중인 캠페인이 있으면 정리한다 — 점령과 공성이 겹쳐 보이지 않게
      for (const c of s.domain.campaigns || []) {
        if (c.claimed) continue;
        c.claimed = true;
        if (c.endAt > now) c.endAt = now - 1000;
      }
      s.domain.castleLv = Math.max(CASTLE_MAX_LV, s.domain.castleLv || 1);
      s.domain.students = s.domain.students || [];
      let grads = s.domain.students.filter((c) => c.grad).length;
      for (let i = 0; grads < 10 && s.domain.students.length < SCHOOL_TOTAL; i += 1, grads += 1) {
        s.domain.students.push({
          id: 'g' + now.toString(36) + i,
          name: CHILD_NAMES[i % CHILD_NAMES.length],
          pts: GRAD_POINTS,
          grad: true,
          assigned: null,
          lastGrow: now,
        });
      }
      s.crest = Math.max(s.crest || 0, 20);
      s.v4.policy.sentiment = Math.max(Number(s.v4.policy.sentiment) || 0, 62);
      s.v4.policy.tickAt = now;
      const r = P.promoteEmperor();
      ensureUnlocks();
      checkFellowUnlocks();
      touch();
      checkAchievements();
      if (r.ok) emit('rankUp', { rank: 'emperor' });
      return r.ok ? { ok: true } : { ok: false, reason: r.reason };
    }
    // 민심 30 — 반란 임계 직전 상태
    case 'sentiment30': {
      if (!s.v4.policy) s.v4.policy = {};
      s.v4.policy.sentiment = 30;
      s.v4.policy.tickAt = now;
      touch();
      return { ok: true, sentiment: 30 };
    }
    // 반란 발생 — 주기·민심과 무관하게 지금 띄운다(방어 화면 확인용)
    case 'rebel': {
      if (!s.domain.king) return { ok: false, reason: 'locked' };
      s.v4.rebel = Object.assign({ nextAt: 0, lastAt: 0, wins: 0, losses: 0, pending: null }, s.v4.rebel || {});
      s.v4.rebel.lastAt = now - 2 * 3600 * 1000;
      s.v4.rebel.nextAt = now - 1000;
      s.v4.rebel.pending = null;
      const ev = P.rebelTick(s, now);
      touch();
      return { ok: !!s.v4.rebel.pending, pending: s.v4.rebel.pending, ev };
    }
    // 심연 20층 열기 (대륙 통일 필요)
    case 'abyss20': {
      for (const k of KINGDOMS) if (!s.domain.kingdoms[k.id]) s.domain.kingdoms[k.id] = now;
      s.domain.king = true;
      s.v4.abyss = Object.assign({ floor: 0, best: 0, week: '' }, s.v4.abyss || {});
      s.v4.abyss.floor = 19;
      s.v4.abyss.best = Math.max(20, Number(s.v4.abyss.best) || 0);
      touch();
      return { ok: true, floor: 19 };
    }
    // 유물 전부 5레벨 (유물 화면 확인용)
    case 'relic5': {
      s.v4.relics.mats = (s.v4.relics.mats || 0) + 40;
      for (const rid of Object.keys(s.v4.relics.owned)) s.v4.relics.owned[rid] = 5;
      touch();
      return { ok: true, owned: Object.keys(s.v4.relics.owned).length };
    }
    // 상점 상한 리셋
    case 'storeReset': {
      s.v4.store.day = '';
      s.v4.store.week = '';
      s.v4.store.bought = {};
      touch();
      return { ok: true };
    }
    // 행군 중인 캠페인을 지금 도착시켜 '공성 중'으로
    case 'arrive': {
      const c = (s.domain.campaigns || []).find((x) => !x.claimed);
      if (!c) return { ok: false, reason: 'none' };
      c.arriveAt = now - 1000;
      if (c.endAt <= now + 2000) c.endAt = now + 60000;
      touch();
      return { ok: true, kingdom: c.kingdom };
    }
    // 공성 중인 캠페인을 지금 끝내 결전·결과로
    case 'siegeDone': {
      const c = (s.domain.campaigns || []).find((x) => !x.claimed);
      if (!c) return { ok: false, reason: 'none' };
      c.endAt = now - 1000;
      if (c.arriveAt >= c.endAt) c.arriveAt = c.endAt - 60000;
      touch();
      return { ok: true, kingdom: c.kingdom, win: !!c.win };
    }
    case 'gold': s.gold += 1000000000; touch(); return { ok: true, amount: 1000000000 };
    // 유지비 과부하: 병사를 크게 늘리고 골드를 비워 훈련 정지(1분) 상태를 만든다
    case 'halt': {
      s.domain.soldiers = Math.max(600, s.domain.soldiers || 0);
      s.domain.haltUntil = 0;
      s.gold = 0;
      syncUpkeep();
      touch();
      return { ok: true, halt: s.domain.haltUntil > Date.now() };
    }
    case 'crystal': s.crystal += 10000; touch(); return { ok: true, amount: 10000 };
    case 'ticket': s.ticket += 100; touch(); return { ok: true, amount: 100 };
    case 'soldiers': s.domain.soldiers += 50000; touch(); return { ok: true, amount: 50000 };
    case 'potion': s.potion += 500; touch(); return { ok: true, amount: 500 };
    case 'imperial': s.imperial = (s.imperial || 0) + 200; touch(); return { ok: true, amount: 200 };
    // 파견 중인 팀을 지금 귀환시킨다 (확인용)
    case 'dispatch': {
      let n = 0;
      for (const t of s.v4.dispatch.teams || []) {
        if (t && t.endAt > now) { t.endAt = now - 1000; n += 1; }
      }
      touch();
      return { ok: n > 0, teams: n };
    }
    // 보유 동료 전원의 호감도를 최대로 (에피소드 확인용)
    case 'aff': {
      for (const id of Object.keys(s.fellows)) s.fellows[id].aff = M.AFF_MAX;
      touch();
      checkBondRewards();
      checkAchievements();
      return { ok: true, total: Object.keys(s.fellows).length };
    }
    case 'fellows': {
      const before = Object.keys(s.fellows).length;
      for (const f of FELLOWS) grantFellow(f.id);
      touch();
      checkAchievements();
      const after = Object.keys(s.fellows).length;
      return { ok: true, total: after, added: after - before };
    }
    default:
      return { ok: false, reason: 'bad' };
  }
}

/* ---------- 이름 ---------- */
export function setName(lordName, territory) {
  const s = S();
  if (lordName != null) s.lordName = String(lordName).trim().slice(0, 16);
  if (territory != null) s.territory = String(territory).trim().slice(0, 18);
  s.flags.named = true;
  touch();
}

/* ---------- 방치 ---------- */
export function applyOffline(rew) {
  const s = S();
  if (!rew) return [];
  // 밀린 상단 도착·연구 완료·민심·반란을 같은 순서로 정산한다(첫 실행 제외)
  IMP.imperialTick(s, Date.now());
  s.stats.offlineClaims += 1;
  const got = grant({ gold: Math.floor(rew.gold), ticket: rew.ticket, crystal: rew.crystal, potion: rew.potions || 0 });
  checkAchievements();
  return got;
}

/* ================= 4D · 황제 단계 공개 API =================
   UI는 상태를 바꿀 때 이 파일을 지나간다(치트·오프라인 정산과 같은 검사를 쓰기 위해). */
export const emperorStatus = () => P.emperorStatus();
export const promoteEmperor = () => P.promoteEmperor();
export const imperialTick = () => IMP.imperialTick(S(), Date.now());
export function emperorSummary() {
  return IMP.imperialSummary(S());
}
