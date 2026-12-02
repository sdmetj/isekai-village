// 심연 코어 (V4 Phase 4D 엔드게임) — 대륙 통일 후 무한 층
// 층 요구 전투력 30,000 × 1.08^(n-1). 5층마다 보스. 주간 리셋은 최고층 −10(잃는 공포 없이 래더 유지).
import {
  ABYSS_BASE, ABYSS_GROWTH, ABYSS_BOSS_EVERY, ABYSS_WEEK_RESET, ABYSS_FLOOR_MAX,
  abyssReq, abyssElement, abyssIsBoss, abyssName, abyssReward,
} from '../data/abyss.js?v=4.2.0';
import { researchAgg } from '../data/research.js?v=4.2.0';
import * as B from './balance.js?v=4.2.0';
import { G, touch, weekKey } from './state.js?v=4.2.0';
import { addRelicMats } from './relics.js?v=4.2.0';

const S = () => G.s;

function box(s) {
  if (!s.v4.abyss || typeof s.v4.abyss !== 'object') s.v4.abyss = { floor: 0, best: 0, week: '' };
  return s.v4.abyss;
}

export function abyssOpen(s = S()) {
  let n = 0;
  for (const k of Object.keys((s.domain && s.domain.kingdoms) || {})) if (s.domain.kingdoms[k]) n += 1;
  return n >= 8;
}

/** 주간 리셋 — 최고층 -10 에서 다시 시작. 최고 기록은 남는다. */
export function abyssWeekTick(s = S()) {
  const a = box(s);
  const wk = weekKey();
  if (a.week === wk) return false;
  const best = Number(a.best) || 0;
  a.week = wk;
  // 이번 주는 최고층 −10 에서 다시 시작한다(기록은 남는다)
  a.floor = Math.max(0, best - ABYSS_WEEK_RESET);
  // 연구 `군사 6` — 재도전 시작 층 +1
  a.floor = Math.max(0, a.floor + researchAgg(s).abyssFloor);
  touch();
  return true;
}

export function abyssInfo(s0 = S()) {
  const s = s0;
  const a = box(s);
  const next = (Number(a.floor) || 0) + 1;
  const bp = B.battlePower(s, abyssElement(next));
  const open = abyssOpen(s);
  return {
    open,
    floor: Number(a.floor) || 0,
    best: Number(a.best) || 0,
    next,
    req: abyssReq(next),
    my: bp.total,
    element: abyssElement(next),
    boss: abyssIsBoss(next),
    name: abyssName(next),
    can: bp.total >= abyssReq(next),
    max: ABYSS_FLOOR_MAX,
    reward: abyssReward(next, researchAgg(s).abyssReward),
  };
}

/** 도전 — 전투력이 요구에 닿으면 다음 층으로. 실패해도 잃는 것은 없다. */
export function abyssAttempt() {
  const s = S();
  if (!abyssOpen(s)) return { ok: false, reason: 'locked' };
  abyssWeekTick(s);
  const info = abyssInfo(s);
  if (info.floor >= ABYSS_FLOOR_MAX) return { ok: false, reason: 'max' };
  if (info.my < info.req) return { ok: false, reason: 'power', my: info.my, req: info.req };
  const a = box(s);
  const floor = info.next;
  a.floor = floor;
  a.best = Math.max(Number(a.best) || 0, floor);
  const rw = abyssReward(floor, researchAgg(s).abyssReward);
  const gold = Math.round(B.totalIncome(s) * rw.goldSec);
  s.gold += gold;
  if (rw.imperial) s.imperial = (s.imperial || 0) + rw.imperial;
  if (rw.mats) addRelicMats(s, rw.mats);
  s.stats.abyss = (s.stats.abyss || 0) + 1;
  touch();
  return { ok: true, floor, boss: abyssIsBoss(floor), gold, imperial: rw.imperial, mats: rw.mats, element: abyssElement(floor) };
}

export { ABYSS_BASE, ABYSS_GROWTH, ABYSS_BOSS_EVERY, abyssReq, abyssElement };
