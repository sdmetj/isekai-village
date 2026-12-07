// 뉴게임+ (회차 계승) — v5.0 완결판의 영구 성장 축
// 회차마다 전투력 +25% · 골드/수정 획득 +30%가 누적되고, 적 전투력도 같은 비율로 올라간다.
// 계승 데이터는 s.cycle · s.endgame 두 키에만 모은다(저장 스키마 추가형 — 기존 세이브는 1회차).
import { STAGE_BY_N } from '../data/stages.js?v=5.0';

/** 회차 1당 누적 배율 */
export const CYCLE_POWER = 0.25;   // 편성 전투력 +25%
export const CYCLE_GOLD = 0.30;    // 골드·수정 획득 +30%
export const CYCLE_ENEMY = 0.25;   // 스테이지 적 전투력 +25% (플레이어 보너스와 같은 폭)
export const MAX_CYCLE = 99;

/** 새 회차 초기 지원금 — 1회차(2600G·80수정)보다 쾌적하게 출발하는 선 */
export const SUPPORT = { gold: 25000, crystal: 250, ticket: 5, token: 2, crest: 1, potion: 10 };

export function cycleOf(s) {
  const c = Math.floor(Number(s && s.cycle) || 1);
  return Math.max(1, Math.min(MAX_CYCLE, c));
}

export function supportFor(cycle) {
  const step = Math.max(0, Math.floor(Number(cycle) || 1) - 1);
  return {
    gold: SUPPORT.gold * step,
    crystal: SUPPORT.crystal * step,
    ticket: SUPPORT.ticket * step,
    token: SUPPORT.token * step,
    crest: SUPPORT.crest * step,
    potion: SUPPORT.potion * step,
  };
}

/** 이번 세이브의 회차 배율 — mods.js(수익·전투력)와 UI가 같은 값을 쓴다 */
export function cycleMods(s) {
  const cycle = cycleOf(s);
  const step = cycle - 1;
  return {
    cycle,
    step,
    power: CYCLE_POWER * step,
    gold: CYCLE_GOLD * step,
    enemy: CYCLE_ENEMY * step,
    enemyMul: 1 + CYCLE_ENEMY * step,
    rewardMul: 1 + CYCLE_GOLD * step,
    support: supportFor(cycle),
  };
}

/** 스테이지 요구 전투력 — 회차가 오르면 같은 스테이지도 조금 더 버틴다 */
export function stageReqOf(s, stage) {
  const n = typeof stage === 'number' ? stage : (stage && stage.n);
  const st = typeof stage === 'object' && stage ? stage : STAGE_BY_N[n];
  if (!st) return 0;
  return Math.round(st.req * cycleMods(s).enemyMul);
}

/** 엔딩(대륙 통일)을 이미 본 세이브인가 — 기록 열람 버튼의 노출 조건 */
export function isEndgame(s) {
  if (!s) return false;
  if (s.progress && Number(s.progress.stage) >= 80) return true;
  return !!(s.endgame && Number(s.endgame.clears) > 0);
}
