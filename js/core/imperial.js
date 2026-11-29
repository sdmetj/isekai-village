// 황제 단계 통합 틱 (V4 Phase 4D) — 정치·시장·연구·상점·심연을 한 번에 굴린다.
// main.js 틱과 오프라인 정산이 같은 함수를 부르므로, 앱을 꺼 둔 시간도 같은 순서로 처리된다.
import { marketTick, marketInfo } from './market.js?v=4.0.0';
import { researchTick, researchInfo } from './research.js?v=4.0.0';
import { politicsTick, policyInfo, petitionInfo, rebelInfo, emperorStatus, sentimentOf } from './politics.js?v=4.0.0';
import { storeTick, storeInfo } from './store.js?v=4.0.0';
import { abyssWeekTick, abyssInfo } from './abyss.js?v=4.0.0';
import { relicInfo } from './relics.js?v=4.0.0';
import { researchAgg } from '../data/research.js?v=4.0.0';

export function imperialTick(s, now = Date.now()) {
  if (!s) return null;
  const ev = { market: null, research: null, rebel: null };
  try { storeTick(s, now); } catch (e) { /* 무시 */ }
  try { ev.research = researchTick(s, now); } catch (e) { /* 무시 */ }
  try { ev.market = marketTick(s, now); } catch (e) { /* 무시 */ }
  try { ev.rebel = politicsTick(s, now); } catch (e) { /* 무시 */ }
  try { abyssWeekTick(s); } catch (e) { /* 무시 */ }
  return ev;
}

/** 황제 탭 머리말 1줄 — 민심 · 제국 금화 · 연구 진행 */
export function imperialSummary(s) {
  if (!s) return null;
  const st = emperorStatus(s);
  const res = researchAgg(s);
  return {
    emperor: st.emperor,
    sentiment: Math.round(sentimentOf(s)),
    gain: st.gain,
    imperial: s.imperial || 0,
    crest: s.crest || 0,
    research: res.done,
    researchTotal: 18,
    ready: st.ready,
    checks: st.checks,
  };
}

export { marketInfo, researchInfo, policyInfo, petitionInfo, rebelInfo, storeInfo, abyssInfo, relicInfo, abyssWeekTick };
