// 정치 코어 (V4 Phase 4D) — 민심 · 칙령 · 상소 · 반란 · 황제 즉위
// 민심은 국왕 단계부터 보인다(온천·여관·점령지). 황제가 되면 칙령이 여기에 더해진다.
import {
  POLICIES, POLICY_BY_ID, POLICY_SLOTS_BASE, POLICY_SLOTS_MAX, POLICY_SWAP_CREST,
  SENTIMENT, sentimentMods, petitionsForDay, PETITION_BY_ID, policyAgg,
} from '../data/policy.js?v=4.0.0';
import { RESEARCH_BY_ID, researchAgg } from '../data/research.js?v=4.0.0';
import {
  KINGDOMS, CONTINENT_BONUS,
} from '../data/kingdom.js?v=4.0.0';
import { NODES } from '../data/domain.js?v=4.0.0';
import { SCHOOL_TOTAL } from '../data/domain.js?v=4.0.0';
import {
  REBEL_PERIOD_MS, REBEL_CRIT_SENTIMENT, REBEL_WALL, REBEL_WIN, REBEL_LOSE_MS,
  REBEL_AUTO_MS, rebelPower,
} from '../data/abyss.js?v=4.0.0';
import * as B from './balance.js?v=4.0.0';
import { G, touch, dayKey } from './state.js?v=4.0.0';

const S = () => G.s;
export const EMPEROR_SENTIMENT = 55;
export const EMPEROR_CREST = 15;

function pol(s) {
  if (!s.v4.policy || typeof s.v4.policy !== 'object') s.v4.policy = { slots: [], sentiment: SENTIMENT.START, petitionsDay: '', petitionsDone: [] };
  const p = s.v4.policy;
  if (!Array.isArray(p.slots)) p.slots = [];
  if (!Array.isArray(p.petitionsDone)) p.petitionsDone = [];
  if (!p.bonus || typeof p.bonus !== 'object') p.bonus = { market: 0, army: 0 };
  return p;
}

export function sentimentOf(s = S()) {
  const p = pol(s);
  return Math.max(SENTIMENT.MIN, Math.min(SENTIMENT.MAX, Number(p.sentiment) || 0));
}

/** 민심 일일 상승량 — 국왕 단계부터. 온천 Lv30 +2 · 여관 Lv30 +1 · 점령지 1곳당 +0.5 · 기본 +1 */
export function sentimentGain(s = S()) {
  if (!s || !s.domain.king) return 0;
  const lv = (id) => (s.buildings[id] && s.buildings[id].lv) || 0;
  let g = 1;
  if (lv('onsen') >= 30) g += 2;
  if (lv('inn') >= 30) g += 1;
  let nodes = 0;
  for (const n of NODES) if (s.domain.nodes[n.id] && s.domain.nodes[n.id].owned) nodes += 1;
  g += nodes * 0.5;
  g += researchAgg(s).sentiment;
  g += policyAgg(s).sentiment;
  g += (pol(s).bonus && pol(s).bonus.sentiment) || 0;
  return g;
}

/** 민심을 지난 틱부터 흐른 만큼 민심을 옮긴다(오프라인도 같은 식) */
function sentimentTick(s, now) {
  const p = pol(s);
  if (!Number(p.tickAt)) { p.tickAt = now; return; }
  const last = Number(p.tickAt);
  const days = Math.max(0, (now - last) / 86400000);
  p.tickAt = now;
  if (days <= 0) return;
  const g = sentimentGain(s);
  if (!g) return;
  p.sentiment = Math.max(SENTIMENT.MIN, Math.min(SENTIMENT.MAX, (Number(p.sentiment) || 0) + g * days));
}

/* ---------------- 칙령 ---------------- */
export function policySlots(s = S()) {
  return Math.min(POLICY_SLOTS_MAX, POLICY_SLOTS_BASE + researchAgg(s).policy);
}

export function policySwapFreeToday(s = S()) {
  const p = pol(s);
  return p.lastSwap !== dayKey();
}

/** 칙령 채택 — 빈 칸이면 넣고, 같은 칙령을 다시 누르면 뺀다 */
export function adoptPolicy(id, slot) {
  const s = S();
  if (s.domain.rank !== 'emperor') return { ok: false, reason: 'locked' };
  const def = POLICY_BY_ID[id];
  if (!def) return { ok: false, reason: 'bad' };
  const p = pol(s);
  const max = policySlots(s);
  const idx = Number.isInteger(slot) ? slot : p.slots.indexOf(id);
  if (idx >= 0 && p.slots[idx] === id) {
    p.slots.splice(idx, 1);
    touch();
    return { ok: true, removed: true, slots: p.slots };
  }
  if (p.slots.indexOf(id) >= 0) return { ok: false, reason: 'dup' };
  if (p.slots.length >= max) {
    if (!Number.isInteger(slot) || slot < 0 || slot >= max) return { ok: false, reason: 'full' };
    // 교체 — 하루 1회 무료, 이후 20 휘장
    if (!policySwapFreeToday(s)) {
      if ((s.crest || 0) < POLICY_SWAP_CREST) return { ok: false, reason: 'crest', need: POLICY_SWAP_CREST };
      s.crest -= POLICY_SWAP_CREST;
    }
    p.slots[slot] = id;
    p.lastSwap = dayKey();
    touch();
    return { ok: true, swapped: true, slots: p.slots };
  }
  if (Number.isInteger(slot) && slot >= 0 && slot < max) p.slots[slot] = id;
  else p.slots.push(id);
  p.slots = p.slots.filter((x, i, arr) => x && arr.indexOf(x) === i);
  touch();
  return { ok: true, slots: p.slots };
}

export function policyInfo(s0 = S()) {
  const s = s0;
  const p = pol(s);
  const max = policySlots(s);
  const agg = policyAgg(s);
  return {
    slots: p.slots.slice(0, max),
    max,
    list: POLICIES,
    agg,
    free: policySwapFreeToday(s),
    swapCrest: POLICY_SWAP_CREST,
    sentiment: sentimentOf(s),
    gain: sentimentGain(s),
    sentMods: sentimentMods(sentimentOf(s)),
  };
}

/* ---------------- 상소 ---------------- */
export function ensurePetitions(s = S()) {
  const p = pol(s);
  const dk = dayKey();
  if (p.petitionsDay === dk && Array.isArray(p.list)) return p.list;
  p.petitionsDay = dk;
  p.petitionsDone = [];
  p.list = petitionsForDay(dk);
  return p.list;
}

export function petitionInfo(s0 = S()) {
  const s = s0;
  const p = pol(s);
  const ids = ensurePetitions(s);
  return ids.map((id) => {
    const def = PETITION_BY_ID[id];
    if (!def) return null;
    return { ...def, done: p.petitionsDone.indexOf(id) >= 0 };
  }).filter(Boolean);
}

function randomOwnedFellow(s) {
  const ids = Object.keys(s.fellows || {});
  if (!ids.length) return null;
  return ids[Math.floor(Math.random() * ids.length)];
}

export function resolvePetition(id, choiceId) {
  const s = S();
  if (s.domain.rank !== 'emperor') return { ok: false, reason: 'locked' };
  const p = pol(s);
  ensurePetitions(s);
  if (p.petitionsDone.indexOf(id) >= 0) return { ok: false, reason: 'done' };
  const def = PETITION_BY_ID[id];
  if (!def || !p.list || p.list.indexOf(id) < 0) return { ok: false, reason: 'bad' };
  const ch = def.choices.filter((c) => c.id === choiceId)[0];
  if (!ch) return { ok: false, reason: 'bad' };
  const e = ch.eff || {};
  const inc = B.totalIncome(s);
  const got = [];
  if (e.gold) {
    const amount = Math.round(inc * 600 * e.gold);
    if (amount >= 0) { s.gold += amount; got.push({ t: 'gold', n: amount }); }
    else {
      const pay = Math.min(s.gold, -amount);
      s.gold -= pay;
      got.push({ t: 'gold', n: -pay });
    }
  }
  if (e.crystal) { s.crystal += e.crystal; got.push({ t: 'crystal', n: e.crystal }); }
  if (e.crest) { s.crest += e.crest; got.push({ t: 'crest', n: e.crest }); }
  if (e.imperial) { s.imperial = (s.imperial || 0) + e.imperial; got.push({ t: 'imperial', n: e.imperial }); }
  if (e.soldiers) { s.domain.soldiers += e.soldiers; got.push({ t: 'soldiers', n: e.soldiers }); }
  if (e.staff) {
    // 빈 일꾼 자리 하나를 무료로 채운다(가장 수익이 큰 시설부터)
    const cands = Object.keys(s.buildings || {})
      .filter((b) => s.buildings[b] && s.buildings[b].lv && (s.buildings[b].staff || 0) < 15)
      .sort((a, b) => B.buildingIncome(s, b) - B.buildingIncome(s, a));
    if (cands.length) { s.buildings[cands[0]].staff = (s.buildings[cands[0]].staff || 0) + 1; got.push({ t: 'staff', n: 1 }); }
  }
  if (e.sentiment) p.sentiment = Math.max(0, Math.min(100, (Number(p.sentiment) || 0) + e.sentiment));
  if (e.market) p.bonus.market = (p.bonus.market || 0) + e.market;
  if (e.army) p.bonus.army = (p.bonus.army || 0) + e.army;
  p.petitionsDone.push(id);
  touch();
  return { ok: true, got, sentiment: p.sentiment };
}

/* ---------------- 황제 즉위 ---------------- */
export function graduateCount(s = S()) {
  return (s.domain.students || []).filter((c) => c.grad).length;
}

export function emperorStatus(s0 = S()) {
  const s = s0;
  let kingdoms = 0;
  for (const k of KINGDOMS) if (s.domain.kingdoms && s.domain.kingdoms[k.id]) kingdoms += 1;
  const checks = [
    { key: 'continent', ok: kingdoms >= KINGDOMS.length, now: kingdoms, need: KINGDOMS.length },
    { key: 'castleLv', ok: (s.domain.castleLv || 0) >= 20, now: s.domain.castleLv || 0, need: 20 },
    { key: 'grads', ok: graduateCount(s) >= 10, now: graduateCount(s), need: 10 },
    { key: 'sentiment', ok: sentimentOf(s) >= EMPEROR_SENTIMENT, now: Math.round(sentimentOf(s)), need: EMPEROR_SENTIMENT },
    { key: 'crest', ok: (s.crest || 0) >= EMPEROR_CREST, now: s.crest || 0, need: EMPEROR_CREST },
  ];
  return {
    checks,
    ready: s.domain.king && checks.every((c) => c.ok),
    emperor: s.domain.rank === 'emperor',
    sentiment: sentimentOf(s),
    gain: sentimentGain(s),
    imperial: s.imperial || 0,
  };
}

export function promoteEmperor() {
  const s = S();
  if (s.domain.rank === 'emperor') return { ok: false, reason: 'done' };
  if (!s.domain.king) return { ok: false, reason: 'locked' };
  const st = emperorStatus(s);
  for (const c of st.checks) if (!c.ok) return { ok: false, reason: c.key, need: c.need, now: c.now };
  s.crest -= EMPEROR_CREST;
  s.domain.rank = 'emperor';
  pol(s).sentiment = Math.max(sentimentOf(s), EMPEROR_SENTIMENT);
  pol(s).tickAt = Date.now();
  touch();
  return { ok: true };
}

/* ---------------- 반란 ---------------- */
function rebelBox(s) {
  if (!s.v4.rebel || typeof s.v4.rebel !== 'object') s.v4.rebel = { nextAt: 0, lastAt: 0, wins: 0, losses: 0, pending: null };
  return s.v4.rebel;
}

export function rebelDefense(s = S()) {
  const army = B.strategicMods(s).total;
  const wall = (s.domain.wall ? REBEL_WALL : 0) + policyAgg(s).rebel + researchAgg(s).rebel;
  return { army, wall: Math.max(0, wall), def: Math.round(army * (1 + Math.max(0, wall))) };
}

function spawnRebel(s, now) {
  const r = rebelBox(s);
  const army = B.armyMods(s).total;
  const day = s.stats && s.stats.kings ? 30 : 20;
  const power = rebelPower(army * (1 + policyAgg(s).army), day);
  const def = rebelDefense(s).def;
  r.pending = { id: 'rb' + now.toString(36), at: now, power, def, win: def >= power, done: false };
  r.lastAt = now;
  r.nextAt = now + REBEL_PERIOD_MS;
  touch();
  return r.pending;
}

export function rebelTick(s, now) {
  if (!s.domain.king) return null;
  const r = rebelBox(s);
  let ev = null;
  // 첫 국왕 세션에서는 3일 뒤부터 — 즉위하자마자 반란이 오지 않게
  if (!Number(r.nextAt)) { r.nextAt = now + REBEL_PERIOD_MS; r.lastAt = now; return null; }
  if (!r.pending && (now >= Number(r.nextAt) || sentimentOf(s) < REBEL_CRIT_SENTIMENT)) {
    if (now - (Number(r.lastAt) || 0) > 3600000) ev = spawnRebel(s, now);
  }
  // 24시간 안에 직접 방어하지 않으면 자동 결산 — 영토는 잃지 않는다
  if (r.pending && !r.pending.done && now - r.pending.at > REBEL_AUTO_MS) {
    applyRebel(s, true);
    ev = { auto: true };
  }
  return ev;
}

/** 반란 결과를 적용한다 — 승리: 제국 금화 10 · 휘장 3 · 민심 +10 / 패배: 세금 50% × 3일 */
export function applyRebel(s, auto) {
  const r = rebelBox(s);
  const pend = r.pending;
  if (!pend || pend.done) return null;
  pend.done = true;
  const p = pol(s);
  const out = { win: !!pend.win, auto: !!auto };
  if (pend.win) {
    s.imperial = (s.imperial || 0) + REBEL_WIN.imperial;
    s.crest = (s.crest || 0) + REBEL_WIN.crest;
    p.sentiment = Math.min(100, (Number(p.sentiment) || 0) + REBEL_WIN.sentiment);
    r.wins = (r.wins || 0) + 1;
  } else {
    p.taxPenaltyUntil = Date.now() + REBEL_LOSE_MS;
    r.losses = (r.losses || 0) + 1;
  }
  r.pending = null;
  r.lastAt = Date.now();
  r.nextAt = Date.now() + REBEL_PERIOD_MS;
  touch();
  return out;
}

export function rebelInfo(s0 = S()) {
  const s = s0;
  const r = rebelBox(s);
  const def = rebelDefense(s);
  return {
    pending: r.pending,
    remain: r.pending ? Math.max(0, REBEL_AUTO_MS - (Date.now() - r.pending.at)) : 0,
    nextIn: Math.max(0, (Number(r.nextAt) || 0) - Date.now()),
    wins: r.wins || 0,
    losses: r.losses || 0,
    def: def.def,
    wall: def.wall,
  };
}

/* ---------------- 통합 틱 ---------------- */
/** 정치 틱 — 민심·상소·반란·하루 제국 금화. main tick과 오프라인 정산이 같이 부른다. */
export function politicsTick(s, now) {
  if (!s) return null;
  const p = pol(s);
  sentimentTick(s, now);
  ensurePetitions(s);
  // 점령 국가당 하루 제국 금화 1 — 즉위 전에도 모인다(순환 의존 금지)
  const dk = dayKey(new Date(now));
  if (p.day !== dk) {
    p.day = dk;
    let owned = 0;
    for (const k of KINGDOMS) if (s.domain.kingdoms && s.domain.kingdoms[k.id]) owned += 1;
    if (owned > 0) { s.imperial = (s.imperial || 0) + owned; touch(); }
  }
  const ev = rebelTick(s, now);
  return ev;
}

export { CONTINENT_BONUS, SCHOOL_TOTAL, sentimentMods, POLICY_SLOTS_MAX, SENTIMENT };
