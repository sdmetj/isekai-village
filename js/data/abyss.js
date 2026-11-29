// 엔드게임 — 무한 심연 + 반란 (V4 Phase 4D)
// 심연: 층 요구 전투력 30,000 × 1.08^(n-1). 5속성·구성이 층마다 회전해 조합을 계속 바꾸게 한다.
// 5층마다 보스, 보상 = 골드(순수익×120초) + 제국 금화 1 + 유물 재료. 주간 리셋은 최고층 -10(잃는 공포 없음).
// 반란: 3일 주기 또는 민심 25 미만. 패배해도 영토를 잃지 않는다(세금 50% × 3일).

export const ABYSS_BASE = 30000;
export const ABYSS_GROWTH = 1.08;
export const ABYSS_BOSS_EVERY = 5;
export const ABYSS_WEEK_RESET = 10;
export const ABYSS_GOLD_SEC = 120;
export const ABYSS_FLOOR_MAX = 60;

export const ABYSS_ELEMENTS = ['happy', 'diligent', 'wisdom', 'brave', 'free'];

export const ABYSS_NAMES = [
  { ko: '꺼진 등불의 회랑', ja: '消えた灯の回廊' },
  { ko: '소금기 밴 계단', ja: '塩気の階段' },
  { ko: '잊힌 맹세의 방', ja: '忘れられた誓いの間' },
  { ko: '거꾸로 선 탑', ja: '逆さの塔' },
  { ko: '심연의 심장', ja: '深淵の心臓' },
];

export function abyssReq(floor) {
  const n = Math.max(1, Math.floor(floor || 1));
  return Math.round(ABYSS_BASE * Math.pow(ABYSS_GROWTH, n - 1));
}

export function abyssElement(floor) {
  const n = Math.max(1, Math.floor(floor || 1));
  return ABYSS_ELEMENTS[(n - 1) % ABYSS_ELEMENTS.length];
}

export function abyssIsBoss(floor) {
  return Math.max(1, Math.floor(floor || 1)) % ABYSS_BOSS_EVERY === 0;
}

export function abyssName(floor) {
  const n = Math.max(1, Math.floor(floor || 1));
  const idx = Math.floor((n - 1) / ABYSS_BOSS_EVERY) % ABYSS_NAMES.length;
  return ABYSS_NAMES[idx];
}

/** 층 보상 — 5층(보스)마다 제국 금화·재료, 매 층 소량의 재료 */
export function abyssReward(floor, rewardBonus) {
  const n = Math.max(1, Math.floor(floor || 1));
  const boss = abyssIsBoss(n);
  const mul = 1 + (rewardBonus || 0);
  return {
    goldSec: boss ? ABYSS_GOLD_SEC * 5 : ABYSS_GOLD_SEC,
    imperial: boss ? 1 : 0,
    mats: Math.floor((boss ? 3 : 1) * mul),
  };
}

/* ---------------- 반란 ---------------- */
export const REBEL_PERIOD_MS = 3 * 86400 * 1000;   // 3일 주기
export const REBEL_CRIT_SENTIMENT = 25;            // 이 아래면 주기와 무관하게 발생
export const REBEL_WALL = 0.30;                    // 성벽 보수(칙령) 위에 기본 성벽 보정
export const REBEL_WIN = { imperial: 10, crest: 3, sentiment: 10 };
export const REBEL_LOSE_MS = 3 * 86400 * 1000;     // 세금 50% × 3일
export const REBEL_AUTO_MS = 24 * 3600 * 1000;     // 24시간 안에 직접 방어하지 않으면 자동 결산

export function rebelPower(armyTotal, day) {
  const base = Math.max(60000, (Number(armyTotal) || 0) * 0.85);
  return Math.round(base * (1 + Math.min(0.5, Math.max(0, Number(day) || 0) * 0.01)));
}
