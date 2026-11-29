// 게임 액션 — 상태 변경은 전부 여기를 지나간다.
import { BUILDINGS, BUILDING_BY_ID, CASTLE } from '../data/buildings.js?v=2.1.10';
import { FELLOWS, FELLOW_BY_ID } from '../data/fellows.js?v=2.1.10';
import { STAGE_BY_N, SCENES } from '../data/stages.js?v=2.1.10';
import { DAILY_QUESTS, DAILY_BONUS, ACHIEVEMENTS } from '../data/quests.js?v=2.1.10';
import {
  DUNGEONS, trialReq, bossHp, BOSS_TIERS, BOSS_NAMES, BOSS_ATTEMPTS, GOLEM_HOURS,
} from '../data/dungeons.js?v=2.1.10';
import {
  NODES, NODE_BY_ID, KNIGHT_MAX, knightCost, SCHOOL_MAX_STUDENTS, GRAD_POINTS,
  GROW_PER_MIN, enrollCost, CHILD_NAMES, soldierCap, recruitCost, trainCost,
  ARMY_MAX_TRAIN, knightPowerBonus, armyPower, STEWARD_REQ,
} from '../data/domain.js?v=2.1.10';
import * as B from './balance.js?v=2.1.10';
import { G, touch, dayKey } from './state.js?v=2.1.10';
import { refreshTimers } from './save.js?v=2.1.10';

export const S = () => G.s;
export const income = () => B.totalIncome(G.s);
export const power = () => B.teamPower(G.s);
export const topFellows = (s, n) => B.topFellows(s || G.s, n || 5);
export const ownedFellows = (s) => B.ownedFellows(s || G.s);

const SHARD_VALUE = { R: 10, SR: 20, SSR: 40 };

const events = [];
function emit(type, data) { events.push({ type, data }); }
export function drainEvents() { return events.splice(0); }

/* ---------- 재화 · 보상 ---------- */
export function grant(reward) {
  const s = S();
  const got = [];
  if (!reward) return got;
  if (reward.gold) { s.gold += reward.gold; got.push({ t: 'gold', n: reward.gold }); }
  if (reward.crystal) { s.crystal += reward.crystal; got.push({ t: 'crystal', n: reward.crystal }); }
  if (reward.ticket) { s.ticket += reward.ticket; got.push({ t: 'ticket', n: reward.ticket }); }
  if (reward.token) { s.token += reward.token; got.push({ t: 'token', n: reward.token }); }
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
  s.fellows[id] = { lv: 1, lb: 0, shards: 0 };
  if ((s.party || []).length < 5) s.party.push(id);
  emit('newFellow', def);
  touch();
  return { isNew: true };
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

export function exchangeFellow(id) {
  const s = S();
  const def = FELLOW_BY_ID[id];
  if (!def) return { ok: false, reason: 'bad' };
  if (s.token < 10) return { ok: false, reason: 'token' };
  s.token -= 10;
  if (s.fellows[id]) {
    s.fellows[id].shards += 40;
    touch();
    return { ok: true, shards: 40 };
  }
  s.fellows[id] = { lv: 1, lb: 0, shards: 0 };
  if ((s.party || []).length < 5) s.party.push(id);
  emit('newFellow', def);
  touch();
  checkAchievements();
  return { ok: true, isNew: true };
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

export function isInParty(id) {
  return (S().party || []).includes(id);
}

/* ---------- 소환 ---------- */
function rollGrade() {
  const s = S();
  if (s.pity >= 79) return 'SSR';
  const r = Math.random();
  if (r < 0.02) return 'SSR';
  if (r < 0.20) return 'SR';
  return 'R';
}

function pullOne() {
  const s = S();
  const grade = rollGrade();
  const pool = FELLOWS.filter((f) => f.grade === grade);
  const def = pool[Math.floor(Math.random() * pool.length)];
  if (grade === 'SSR') s.pity = 0; else s.pity += 1;
  s.stats.summons += 1;
  const r = grantFellow(def.id);
  questProgress('summon', 1);
  return { id: def.id, grade, isNew: r.isNew };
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
  touch();
  checkAchievements();
  return { ok: true, results, pity: s.pity };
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
  return { ...st, cleared, unlocked, current: n === s.progress.stage + 1 };
}

export function fightStage(n) {
  const st = STAGE_BY_N[n];
  if (!st) return { ok: false, reason: 'bad' };
  const s = S();
  if (n > s.progress.stage + 1) return { ok: false, reason: 'locked' };
  const my = power();
  const win = my >= st.req;
  return { ok: true, win, my, req: st.req, stage: st };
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
      gold: r.gold, crystal: r.crystal, ticket: r.ticket, token: r.token,
      fellow: r.fellow, soldiers: r.soldiers,
    }));
    ensureUnlocks();
    if (r.ending) s.flags.ending = true;
  } else {
    const gold = st.replayGold;
    s.gold += gold;
    got.push({ t: 'gold', n: gold });
  }
  s.stats.stageClears += 1;
  questProgress('clear', 1);
  touch();
  checkAchievements();
  return { first, got };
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
  grant({ gold, crystal: 15 });
  questProgress('dungeon', 1);
  touch();
  return { ok: true, gold, crystal: 15 };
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
  const gold = Math.floor(income() * 120);
  s.dungeon.golem.run = null;
  s.stats.dungeons += 1;
  const got = grant({ gold, crystal: 40 });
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
  if (power() < need) return { ok: false, reason: 'power', need };
  s.dungeon.trial.floor = next;
  s.dungeon.trial.best = Math.max(s.dungeon.trial.best || 0, next);
  s.stats.dungeons += 1;
  const got = [{ t: 'crystal', n: 10 }];
  s.crystal += 10;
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
  const idx = ((week - 1) % 8) + 1;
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
  const dmg = Math.round(power() * 1.5);
  s.boss.used += 1;
  s.boss.total += dmg;
  s.stats.bossAttacks = (s.stats.bossAttacks || 0) + 1;
  const got = [];
  BOSS_TIERS.forEach((tier, i) => {
    if (!s.boss.claimed.includes(i) && s.boss.total >= info.hp * tier.pct) {
      s.boss.claimed.push(i);
      got.push(...grant(tier.reward));
    }
  });
  touch();
  checkAchievements();
  return { ok: true, dmg, got, total: s.boss.total, hp: info.hp };
}

/* ---------- 일일 의뢰 ---------- */
export function questProgress(key, n = 1) {
  const s = S();
  refreshTimers(s);
  if (!s.quests.prog) s.quests.prog = { clear: 0, dungeon: 0, summon: 0, upgrade: 0, level: 0 };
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
  const got = grant({ crystal: q.reward.crystal, gold });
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
  touch();
  checkAchievements();
  emit('rankUp', { rank: 'steward' });
  return { ok: true };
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
  const cost = trainCost(s.domain.train);
  if (s.gold < cost) return { ok: false, reason: 'gold', cost };
  s.gold -= cost;
  s.domain.train += 1;
  touch();
  return { ok: true, lv: s.domain.train, cost };
}

export function army() {
  const s = S();
  return {
    power: armyPower(s),
    soldiers: s.domain.soldiers,
    cap: soldierCap(s.domain.knightLv),
    train: s.domain.train,
    recruit: recruitCost(s.domain.soldiers),
    trainCost: trainCost(s.domain.train),
  };
}

/* ---------- 점령전 ---------- */
export function nodeList() {
  const s = S();
  return NODES.map((n) => ({
    ...n,
    owned: !!s.domain.nodes[n.id].owned,
    tries: s.domain.nodes[n.id].tries || 0,
    ok: armyPower(s) >= n.req,
  }));
}

export function attackNode(id) {
  const s = S();
  const n = NODE_BY_ID[id];
  if (!n) return { ok: false };
  if (!s.domain.castle) return { ok: false, reason: 'locked' };
  if (s.domain.nodes[id].owned) return { ok: false, reason: 'owned' };
  const my = armyPower(s);
  s.domain.nodes[id].tries = (s.domain.nodes[id].tries || 0) + 1;
  if (my < n.req) { touch(); return { ok: true, win: false, my, req: n.req }; }
  s.domain.nodes[id].owned = true;
  s.stats.conquests = (s.stats.conquests || 0) + 1;
  s.domain.soldiers = Math.max(0, s.domain.soldiers - 3);
  const got = grant({ soldiers: n.loot, crystal: 20 });
  touch();
  checkAchievements();
  return { ok: true, win: true, my, req: n.req, got, tax: n.tax };
}

/* ---------- 학교 ---------- */
export function nonGradStudents() {
  return (S().domain.students || []).filter((c) => !c.grad);
}

export function enrollStudent() {
  const s = S();
  if (!s.domain.castle) return { ok: false, reason: 'locked' };
  if (nonGradStudents().length >= SCHOOL_MAX_STUDENTS) return { ok: false, reason: 'max' };
  if (s.domain.students.length >= 9) return { ok: false, reason: 'max' };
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
  return Math.round(500 * n);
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

/** 테스트용 — 8종 개업·전 시설 Lv5까지 (QA 확인용) */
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
  s.stats.offlineClaims += 1;
  const got = grant({ gold: Math.floor(rew.gold), ticket: rew.ticket, crystal: rew.crystal });
  checkAchievements();
  return got;
}
