// 황제 시장 (V4 Phase 4D) — 특산품 8종 · 시세 · 상단 3루트
// 시세는 2시간 슬롯 + 국가 해시로 정해진다(결정론적) — 새로고침으로 값을 바꿀 수 없다.
// 상단은 루트를 한 번 지정하면 구간을 자동으로 반복 운행한다(core/market.js).

export const STORAGE_CAP = 400;        // 특산품 창고 상한(종류별)
export const PRICE_MS = 2 * 3600 * 1000;
export const PRICE_MIN = 0.6;
export const PRICE_MAX = 1.6;
export const BUY_MARKUP = 1.08;        // 매수 = 매도가 × 1.08
export const SELL_FEE = 0.04;          // 매도 수수료 4% → 같은 자리 왕복 ≈ -12%
export const COIN_EVERY_LEGS = 3;      // 완료 구간 3회마다 제국 금화 1
export const UNIT_SEC = 300;           // 특산품 1상자(시세 1.0) ≈ 현재 수익 300초

/** 국가별 특산품 — phase가 높을수록 고가(변동도 크다) */
export const GOODS = [
  { id: 'wheat', k: 'k1', phase: 0.80, name: { ko: '밀', ja: '麦' }, note: { ko: '곡창 — 물량이 많고 값이 낮다', ja: '穀倉 — 量が多く安い' } },
  { id: 'iron', k: 'k2', phase: 1.00, name: { ko: '철괴', ja: '鉄塊' }, note: { ko: '유물 재료와 연동되는 중간가', ja: '遺物素材と連動する中値' } },
  { id: 'pearl', k: 'k3', phase: 1.35, name: { ko: '진주', ja: '真珠' }, note: { ko: '고가 — 변동이 크다', ja: '高値 — 変動が大きい' } },
  { id: 'horse', k: 'k4', phase: 1.05, name: { ko: '군마', ja: '軍馬' }, note: { ko: '파견 시간 -10%', ja: '派遣時間-10%' } },
  { id: 'spice', k: 'k5', phase: 1.30, name: { ko: '향신료', ja: '香辛料' }, note: { ko: '상단 적재 +10%', ja: '隊商積載+10%' } },
  { id: 'parch', k: 'k6', phase: 0.95, name: { ko: '양피지', ja: '羊皮紙' }, note: { ko: '연구 가속 재료', ja: '研究加速の材料' } },
  { id: 'steel', k: 'k7', phase: 1.15, name: { ko: '정련강', ja: '精錬鋼' }, note: { ko: '유물 강화 재료', ja: '遺物強化の材料' } },
  { id: 'codex', k: 'k8', phase: 1.50, name: { ko: '고서', ja: '古書' }, note: { ko: '최고가 — 연구 게이트', ja: '最高値 — 研究の関門' } },
];

export const GOOD_BY_K = Object.fromEntries(GOODS.map((g) => [g.k, g]));
export const GOOD_BY_ID = Object.fromEntries(GOODS.map((g) => [g.id, g]));

/** 상단 3루트 — 구간 40~90분, 마지막 구간이 출발지로 돌아온다(순환) */
export const ROUTES = [
  {
    id: 'r1', icon: 'crown',
    name: { ko: '왕도 순환', ja: '王都循環' },
    desc: { ko: '칼리온의 밀을 리오넬에, 리오넬의 군마를 아스텔에. 가장 안정된 길.', ja: 'カリオンの麦をリオネルへ、リオネルの軍馬をアステルへ。最も安定した道。' },
    legs: [['k1', 'k4', 45], ['k4', 'k8', 60], ['k8', 'k1', 75]],
  },
  {
    id: 'r2', icon: 'globe',
    name: { ko: '남부 대운하', ja: '南部大運河' },
    desc: { ko: '진주·향신료·정련강. 값이 크게 흔들리지만 한 번 맞으면 크게 남는다.', ja: '真珠・香辛料・精錬鋼。値は大きく揺れるが、当たれば大きく残る。' },
    legs: [['k3', 'k5', 50], ['k5', 'k7', 65], ['k7', 'k3', 80]],
  },
  {
    id: 'r3', icon: 'hammer',
    name: { ko: '동부 산길', ja: '東部山道' },
    desc: { ko: '철괴·양피지·밀. 구간이 짧아 자주 돌아온다.', ja: '鉄塊・羊皮紙・麦。区間が短く頻繁に戻る。' },
    legs: [['k2', 'k6', 40], ['k6', 'k1', 55], ['k1', 'k2', 70]],
  },
];

export const ROUTE_BY_ID = Object.fromEntries(ROUTES.map((r) => [r.id, r]));

export function hash32(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** t 시점의 특산품 시세 — 0.6~1.6. 국가 해시 ±10%는 결정론적이다. */
export function priceAt(kingdomId, at) {
  const g = GOOD_BY_K[kingdomId];
  if (!g) return 1;
  const slot = Math.floor((Number(at) || 0) / PRICE_MS);
  const n = hash32(kingdomId + '|' + slot);
  const wob = ((n % 1001) / 1000 - 0.5) * 0.2;
  return Math.max(PRICE_MIN, Math.min(PRICE_MAX, g.phase * (1 + wob)));
}

/** 다음 시세 갱신까지 남은 ms */
export function priceRemain(at) {
  return PRICE_MS - ((Number(at) || 0) % PRICE_MS);
}

/** 생산량(시간당, 보유 국가 1곳당) — 직조공방 레벨이 물량을 늘린다 */
export function goodsRate(state) {
  const w = (state && state.buildings && state.buildings.weaver && state.buildings.weaver.lv) || 0;
  return 6 + w / 2;
}

/** 상단 적재량 — 20 + 직조공방 Lv, 연구 `내정 4`가 +25%.
    생산(시간당 6 + Lv/2)과 맞춰 한 구간에 마차가 절반쯤 차게 한다 —
    오프라인으로 쌓인 물량은 상한까지 한 번에 싣는다. */
export function loadCap(state, marketBonus) {
  const w = (state && state.buildings && state.buildings.weaver && state.buildings.weaver.lv) || 0;
  return Math.round((20 + w) * (1 + (marketBonus || 0)));
}

/** 상자 1개(시세 1.0)의 값 — 현재 수익 기준. 수익이 0이면 최소값. */
export function unitGold(netIncome) {
  return Math.max(30, (Number(netIncome) || 0) * UNIT_SEC);
}

/** 한 구간의 차익(상자당) — 매수 8% 할증 · 매도 4% 수수료를 뺀 값. 음수면 그 구간은 손해다. */
export function spreadPerBox(fromK, toK, at) {
  const pBuy = priceAt(fromK, at) * BUY_MARKUP;
  const pSell = priceAt(toK, at) * (1 - SELL_FEE);
  return pSell - pBuy;
}
