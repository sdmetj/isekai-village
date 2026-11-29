// 시장 코어 (V4 Phase 4D) — 특산품 생산 · 시세 · 상단 자동 운행
// 상단은 '루트 지정 후 자동 반복'이다. 구간이 끝나면 그 자리에서 팔고 다음 구간을 시작한다.
// 앱을 꺼 두어도 시간이 지나면 도착·정산이 밀린 만큼 순서대로 처리된다(오프라인 정산).
import { KINGDOMS, KINGDOM_BY_ID } from '../data/kingdom.js?v=4.0.0';
import {
  GOODS, GOOD_BY_K, ROUTES, ROUTE_BY_ID, STORAGE_CAP, COIN_EVERY_LEGS,
  priceAt, goodsRate, loadCap, unitGold, spreadPerBox, BUY_MARKUP, SELL_FEE,
} from '../data/market.js?v=4.0.0';
import { policyAgg } from '../data/policy.js?v=4.0.0';
import { researchAgg } from '../data/research.js?v=4.0.0';
import * as B from './balance.js?v=4.0.0';
import { G, touch } from './state.js?v=4.0.0';

const S = () => G.s;
const MAX_LEGS = 400;   // 오프라인 정산 상한(12시간이면 최대 18구간)

export function ownedKingdoms(s) {
  const own = (s && s.domain && s.domain.kingdoms) || {};
  return KINGDOMS.filter((k) => own[k.id]).map((k) => k.id);
}

function mark(s) {
  if (!s.v4.market || typeof s.v4.market !== 'object') s.v4.market = { goods: {}, active: '', leg: null, lastTick: 0, done: 0, profit: 0 };
  return s.v4.market;
}

/** 보유 국가마다 특산품을 쌓는다(창고 상한 400) — 마지막 틱부터 지난 시간만큼 */
function produce(s, now) {
  const m = mark(s);
  const last = Number(m.lastTick) || now;
  const hours = Math.max(0, (now - last) / 3600000);
  m.lastTick = now;
  if (hours <= 0) return 0;
  const ids = ownedKingdoms(s);
  if (!ids.length) return 0;
  const rate = goodsRate(s) * (1 + policyAgg(s).prod);
  let added = 0;
  for (const k of ids) {
    const cur = Math.max(0, Number(m.goods[k]) || 0);
    const next = Math.min(STORAGE_CAP, cur + rate * hours);
    added += next - cur;
    m.goods[k] = next;
  }
  return added;
}

/** 다음 구간 시작 — 출발지 창고에서 적재한다(창고가 비면 빈 마차로 떠난다) */
function beginLeg(s, now, idx) {
  const m = mark(s);
  const route = ROUTE_BY_ID[m.active];
  if (!route) { m.leg = null; return null; }
  const i = Number.isFinite(idx) ? ((idx % route.legs.length) + route.legs.length) % route.legs.length
    : (m.leg ? (Number(m.leg.i) + 1) % route.legs.length : 0);
  const [from, to, mins] = route.legs[i];
  const cap = loadCap(s, researchAgg(s).market);
  const stock = Math.max(0, Number(m.goods[from]) || 0);
  const load = Math.floor(Math.min(cap, stock));
  // 실을 것이 없으면 출발하지 않고 창고가 차기를 기다린다(빈 마차로 왕복하지 않게)
  if (load <= 0) { m.leg = null; m.wait = true; return null; }
  m.wait = false;
  m.goods[from] = Math.max(0, stock - load);
  m.leg = { route: route.id, i, from, to, startAt: now, endAt: now + mins * 60000, load };
  return m.leg;
}

/** 도착한 구간을 정산하고 다음 구간으로 넘긴다 */
function settleLegs(s, now) {
  const m = mark(s);
  let guard = 0;
  while (m.leg && now >= m.leg.endAt && guard < MAX_LEGS) {
    guard += 1;
    const leg = m.leg;
    const unit = unitGold(B.totalIncome(s));
    const pBuy = priceAt(leg.from, leg.startAt) * BUY_MARKUP;
    const pSell = priceAt(leg.to, leg.endAt) * (1 - SELL_FEE);
    const spread = pSell - pBuy;
    const gross = leg.load * unit * Math.max(0, spread) * (1 + policyAgg(s).market);
    if (gross > 0) {
      s.gold += gross;
      m.profit += gross;
    }
    m.done = (Number(m.done) || 0) + 1;
    if (m.done % COIN_EVERY_LEGS === 0) s.imperial = (s.imperial || 0) + 1;
    m.leg = null;
    const route = ROUTE_BY_ID[m.active];
    const nextIdx = route && m.active === leg.route ? leg.i + 1 : 0;
    beginLeg(s, leg.endAt, nextIdx);
    if (!m.leg) break;
  }
  return guard;
}

/** 틱 — 생산과 상단 도착을 시간 순서대로 처리한다 */
export function marketTick(s, now) {
  if (!s) return { produced: 0, legs: 0 };
  const m = mark(s);
  const produced = produce(s, now);
  if (!m.active) { m.leg = null; return { produced, legs: 0 }; }
  // 화물 없이 떠난 옛 구간(수정 전 세이브)은 지금 정산하고, 다음 구간은 화물이 찰 때까지 기다린다
  if (m.leg && !(Number(m.leg.load) > 0)) m.leg.endAt = Math.min(Number(m.leg.endAt) || now, now);
  if (!m.leg) beginLeg(s, now);
  const legs = settleLegs(s, now);
  if (produced || legs || m.leg) touch();
  return { produced, legs };
}

/** 루트 지정 — 지금 구간이 끝난 뒤 새 루트로 갈아탄다(즉시 바꾸면 현재 적재는 그대로 정산) */
export function setRoute(routeId) {
  const s = S();
  if (!s.domain.king) return { ok: false, reason: 'locked' };   // 국왕(대륙 통일 전)부터 상단이 열린다
  const route = ROUTE_BY_ID[routeId];
  if (!route) return { ok: false, reason: 'bad' };
  const m = mark(s);
  const same = m.active === routeId;
  const wasEmpty = !m.leg;
  m.active = routeId;
  // 지금 구간은 그대로 정산하고, 끝나면 새 루트의 첫 구간으로 넘어간다
  if (wasEmpty) beginLeg(s, Date.now(), 0);
  touch();
  return { ok: true, route, same };
}

export function stopRoute() {
  const s = S();
  const m = mark(s);
  m.active = '';
  m.leg = null;
  touch();
  return { ok: true };
}

/** 특산품 판매(수동) — 지금 시세로 창고의 물량을 판다. 상단보다 단가가 낮다(수수료 8%). */
export function sellGood(kingdomId) {
  const s = S();
  const m = mark(s);
  const g = GOOD_BY_K[kingdomId];
  if (!g) return { ok: false, reason: 'bad' };
  const qty = Math.floor(Number(m.goods[kingdomId]) || 0);
  if (qty <= 0) return { ok: false, reason: 'empty' };
  const unit = unitGold(B.totalIncome(s));
  const gold = qty * unit * priceAt(kingdomId, Date.now()) * 0.92;
  m.goods[kingdomId] = 0;
  s.gold += gold;
  touch();
  return { ok: true, gold, qty };
}

export function marketInfo(s0) {
  const s = s0 || S();
  if (!s) return null;
  const m = mark(s);
  const now = Date.now();
  const route = m.active ? ROUTE_BY_ID[m.active] : null;
  const ids = ownedKingdoms(s);
  const unit = unitGold(B.totalIncome(s));
  const goods = GOODS.map((g) => ({
    ...g,
    owned: ids.indexOf(g.k) >= 0,
    stock: Math.floor(Number(m.goods[g.k]) || 0),
    price: priceAt(g.k, now),
    value: Math.floor(Number(m.goods[g.k]) || 0) * unit * priceAt(g.k, now) * 0.92,
  }));
  const wait = !!m.wait && !m.leg && !!m.active;
  const leg = m.leg ? {
    ...m.leg,
    remain: Math.max(0, m.leg.endAt - now),
    fromName: KINGDOM_BY_ID[m.leg.from] ? KINGDOM_BY_ID[m.leg.from].name : null,
    toName: KINGDOM_BY_ID[m.leg.to] ? KINGDOM_BY_ID[m.leg.to].name : null,
    spread: spreadPerBox(m.leg.from, m.leg.to, m.leg.startAt),
  } : null;
  return {
    goods, routes: ROUTES, route, leg,
    active: m.active, done: Number(m.done) || 0, profit: Number(m.profit) || 0, wait,
    unit, cap: loadCap(s, researchAgg(s).market), rate: goodsRate(s) * (1 + policyAgg(s).prod),
    owned: ids, storage: STORAGE_CAP,
  };
}
