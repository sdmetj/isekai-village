// 상점 코어 (V4 Phase 4D) — 수정 상점 + 골드 잡화점
// 상한은 하루/주 단위로 리셋된다. 골드 가격은 '현재 순수익 × N초'로 후반에도 의미가 있다.
import { STORE_ALL, STORE_BY_ID, capOf, FOOD_BUFF_MS } from '../data/store.js?v=4.1.0';
import { GROW_PER_MIN, GRAD_POINTS } from '../data/domain.js?v=4.1.0';
import { researchAgg } from '../data/research.js?v=4.1.0';
import * as B from './balance.js?v=4.1.0';
import { G, touch, dayKey, weekKey } from './state.js?v=4.1.0';

const S = () => G.s;

function box(s) {
  if (!s.v4.store || typeof s.v4.store !== 'object') s.v4.store = { day: '', week: '', bought: {}, gifts: 0, foodUntil: 0 };
  const b = s.v4.store;
  if (!b.bought || typeof b.bought !== 'object') b.bought = {};
  return b;
}

/** 하루/주 상한 리셋 */
export function storeTick(s, now = Date.now()) {
  const b = box(s);
  const dk = dayKey(new Date(now));
  const wk = weekKey(new Date(now));
  if (b.day !== dk) {
    b.day = dk;
    for (const k of Object.keys(b.bought)) if (k.indexOf('d:') === 0) delete b.bought[k];
  }
  if (b.week !== wk) {
    b.week = wk;
    for (const k of Object.keys(b.bought)) if (k.indexOf('w:') === 0) delete b.bought[k];
  }
  return b;
}

function boughtKey(b, item) {
  return (item.per === 'week' ? 'w:' : 'd:') + item.id;
}

export function storePrice(item, s = S()) {
  if (item.costSec) return Math.round(Math.max(100, B.totalIncome(s) * item.costSec));
  return item.cost || 0;
}

export function storeInfo(s0 = S()) {
  const s = s0;
  const b = storeTick(s);
  const extra = researchAgg(s).storeCap;
  const items = STORE_ALL.map((item) => {
    const cap = capOf(item, extra);
    const used = Number(b.bought[boughtKey(b, item)]) || 0;
    const price = storePrice(item, s);
    return { ...item, cap, used, left: Math.max(0, cap - used), price, giftLeft: b.gifts || 0 };
  });
  return { crystal: items.filter((i) => !i.costSec), gold: items.filter((i) => i.costSec), gifts: b.gifts || 0 };
}

/** 구매 — cap 0이면 상한 초과, 재화가 모자라면 이유를 돌려준다 */
export function buyStore(id, target) {
  const s = S();
  const item = STORE_BY_ID[id];
  if (!item) return { ok: false, reason: 'bad' };
  const b = storeTick(s);
  const cap = capOf(item, researchAgg(s).storeCap);
  const key = boughtKey(b, item);
  if ((Number(b.bought[key]) || 0) >= cap) return { ok: false, reason: 'limit' };
  const price = storePrice(item, s);
  if (item.costSec) {
    if (s.gold < price) return { ok: false, reason: 'gold', need: price };
    s.gold -= price;
  } else {
    if (s.crystal < price) return { ok: false, reason: 'crystal', need: price };
    s.crystal -= price;
  }
  const got = [];
  const g = item.grant || {};
  if (g.potion) { s.potion += g.potion; s.stats.potions = (s.stats.potions || 0) + g.potion; got.push({ t: 'potion', n: g.potion }); }
  if (g.mats) { s.v4.relics.mats = (s.v4.relics.mats || 0) + g.mats; got.push({ t: 'mats', n: g.mats }); }
  if (g.gifts) { b.gifts = (b.gifts || 0) + g.gifts; got.push({ t: 'gifts', n: g.gifts }); }
  if (g.ticket) { s.ticket += g.ticket; got.push({ t: 'ticket', n: g.ticket }); }
  if (item.act === 'dispatch') {
    const now = Date.now();
    let n = 0;
    for (const team of s.v4.dispatch.teams || []) {
      if (team && team.endAt > now) { team.endAt = Math.max(now, team.endAt - 3600000); n += 1; }
    }
    got.push({ t: 'dispatch', n });
  }
  if (item.act === 'school') {
    let n = 0;
    for (const c of s.domain.students || []) {
      if (c.grad) continue;
      c.pts = Math.min(GRAD_POINTS, (c.pts || 0) + 120 * GROW_PER_MIN);
      c.lastGrow = Date.now();
      n += 1;
    }
    got.push({ t: 'school', n });
  }
  if (item.act === 'food') {
    b.foodUntil = Date.now() + FOOD_BUFF_MS;
    got.push({ t: 'food', n: FOOD_BUFF_MS });
  }
  if (item.act === 'permit') {
    const now = Date.now();
    let n = 0;
    for (const team of s.v4.dispatch.teams || []) {
      if (team && team.endAt > now) { team.endAt = now; n += 1; }
    }
    got.push({ t: 'permit', n });
  }
  if (item.act === 'shards') {
    const f = target ? s.fellows[target] : null;
    if (!f) return { ok: false, reason: 'target' };
    f.shards = (f.shards || 0) + 20;
    got.push({ t: 'shards', n: 20, id: target });
  }
  b.bought[key] = (Number(b.bought[key]) || 0) + 1;
  s.stats.storeBuys = (s.stats.storeBuys || 0) + 1;
  s.stats.storeSpendGold = (s.stats.storeSpendGold || 0) + (item.costSec ? price : 0);
  s.stats.storeSpendCrystal = (s.stats.storeSpendCrystal || 0) + (item.costSec ? 0 : price);
  touch();
  return { ok: true, item, price, got, left: cap - b.bought[key] };
}

/** 선물 교환권 — 있으면 골드 대신 쓴다(actions.giftFellow가 확인) */
export function useGift(s) {
  const b = box(s);
  if ((b.gifts || 0) <= 0) return false;
  b.gifts -= 1;
  touch();
  return true;
}

export function giftCredits(s = S()) {
  return box(s).gifts || 0;
}

export function foodBuffActive(s = S()) {
  return (box(s).foodUntil || 0) > Date.now();
}
