// 유물 (V4 Phase 4D) — 4슬롯(왕관·인장·성배·반지) · 20종 × 5레벨
// 영지 공용 장비다(동료 개별 장비가 아니다 — 100명 장비 부담을 피한다).
// 네 번째 '반지' 자리는 연구 `마도 3 (유물 감정)`이 연다.
// 획득: 유물 재료 5개로 감정(미보유 중 1종) · 강화: 골드 + 재료. 분해 시 70% 환급.

export const RELIC_SLOTS = [
  { id: 'crown', icon: 'crown', name: { ko: '왕관', ja: '王冠' } },
  { id: 'seal', icon: 'scroll', name: { ko: '인장', ja: '印章' } },
  { id: 'chalice', icon: 'potion', name: { ko: '성배', ja: '聖杯' } },
  { id: 'ring', icon: 'star', name: { ko: '반지', ja: '指輪' }, locked: 'g3' },
];

export const RELIC_MAX_LV = 5;
export const RELIC_GACHA_MATS = 5;

/* eff는 5레벨 기준 최대값. 실제 값 = eff × 레벨/5.
   income 수익 % · power 전투 % · army 병력 % · upkeep 유지비 -
   dispatch 파견 보상 % · market 상단 이익 %                          */
export const RELICS = [
  { id: 'c1', slot: 'crown', eff: { income: 0.06 }, name: { ko: '새벽의 관', ja: '暁の冠' }, desc: { ko: '해가 뜨기 전의 빛을 담았다고 한다.', ja: '日が昇る前の光を宿すという。' } },
  { id: 'c2', slot: 'crown', eff: { power: 0.05 }, name: { ko: '전장의 관', ja: '戦場の冠' }, desc: { ko: '깨진 쇠를 녹여 다시 세운 왕관.', ja: '砕けた鉄を溶かして立て直した冠。' } },
  { id: 'c3', slot: 'crown', eff: { income: 0.03, power: 0.02 }, name: { ko: '균형의 관', ja: '均衡の冠' }, desc: { ko: '금과 철이 같은 무게로 앉아 있다.', ja: '金と鉄が同じ重さで座っている。' } },
  { id: 'c4', slot: 'crown', eff: { army: 0.10 }, name: { ko: '군단의 왕관', ja: '軍団の王冠' }, desc: { ko: '병사들이 이 관을 보면 발을 맞춘다.', ja: '兵士たちはこの冠を見ると足を揃える。' } },
  { id: 'c5', slot: 'crown', eff: { market: 0.06 }, name: { ko: '상인의 관', ja: '商人の冠' }, desc: { ko: '길 위에서 왕관을 얻은 자의 것.', ja: '道の上で冠を得た者のもの。' } },

  { id: 's1', slot: 'seal', eff: { income: 0.05 }, name: { ko: '세리의 인장', ja: '税吏の印章' }, desc: { ko: '찍히는 순간 금고가 무거워진다.', ja: '押された瞬間、金庫が重くなる。' } },
  { id: 's2', slot: 'seal', eff: { dispatch: 0.05 }, name: { ko: '파견의 인장', ja: '派遣の印章' }, desc: { ko: '먼 곳으로 보내는 문에 찍는 도장.', ja: '遠くへ送る門に押す印。' } },
  { id: 's3', slot: 'seal', eff: { market: 0.03, income: 0.02 }, name: { ko: '통행의 인장', ja: '通行の印章' }, desc: { ko: '이 도장이 있으면 다리 값을 받지 않는다.', ja: 'この印があれば橋銭を取られない。' } },
  { id: 's4', slot: 'seal', eff: { power: 0.04 }, name: { ko: '맹세의 인장', ja: '誓いの印章' }, desc: { ko: '기사단이 무릎을 꿇을 때 쓰는 도장.', ja: '騎士団が膝を折る時に使う印。' } },
  { id: 's5', slot: 'seal', eff: { upkeep: 0.03, army: 0.05 }, name: { ko: '군량의 인장', ja: '兵糧の印章' }, desc: { ko: '창고 문에 찍혀 있다.', ja: '倉の扉に押されている。' } },

  { id: 'h1', slot: 'chalice', eff: { income: 0.06 }, name: { ko: '황금 성배', ja: '黄金の聖杯' }, desc: { ko: '물을 부으면 금빛이 돈다.', ja: '水を注ぐと金色が巡る。' } },
  { id: 'h2', slot: 'chalice', eff: { power: 0.05 }, name: { ko: '피의 성배', ja: '血の聖杯' }, desc: { ko: '전장에서만 빛난다.', ja: '戦場でだけ輝く。' } },
  { id: 'h3', slot: 'chalice', eff: { upkeep: 0.03, income: 0.03 }, name: { ko: '검약의 성배', ja: '倹約の聖杯' }, desc: { ko: '비어 있어도 값이 나간다.', ja: '空でも値がつく。' } },
  { id: 'h4', slot: 'chalice', eff: { dispatch: 0.05 }, name: { ko: '길의 성배', ja: '道の聖杯' }, desc: { ko: '길 위에서 마시면 목이 마르지 않는다.', ja: '道の上で飲むと喉が渇かない。' } },
  { id: 'h5', slot: 'chalice', eff: { army: 0.08, power: 0.02 }, name: { ko: '맹세의 성배', ja: '誓いの聖杯' }, desc: { ko: '기사단 입단식에 쓰인다.', ja: '騎士団の入団式に使われる。' } },

  { id: 'r1', slot: 'ring', eff: { income: 0.04, market: 0.03 }, name: { ko: '상단의 반지', ja: '隊商の指輪' }, desc: { ko: '대상단의 우두머리가 끼던 은가락지.', ja: '隊商の長が嵌めていた銀の指輪。' } },
  { id: 'r2', slot: 'ring', eff: { power: 0.03, army: 0.05 }, name: { ko: '지휘의 반지', ja: '指揮の指輪' }, desc: { ko: '손짓 하나로 대형이 바뀐다.', ja: '手振りひとつで隊形が変わる。' } },
  { id: 'r3', slot: 'ring', eff: { upkeep: 0.03, dispatch: 0.03 }, name: { ko: '절약의 반지', ja: '節約の指輪' }, desc: { ko: '안쪽에 작은 글씨로 셈이 새겨져 있다.', ja: '内側に小さな字で計算が刻まれている。' } },
  { id: 'r4', slot: 'ring', eff: { income: 0.03, power: 0.02 }, name: { ko: '왕가의 반지', ja: '王家の指輪' }, desc: { ko: '아스텔의 옛 왕가 문양.', ja: 'アステルの旧王家の文様。' } },
  { id: 'r5', slot: 'ring', eff: { market: 0.04, dispatch: 0.02 }, name: { ko: '항로의 반지', ja: '航路の指輪' }, desc: { ko: '셀레스테 항구에서 건져 올렸다.', ja: 'セレステ港から引き上げられた。' } },
];

export const RELIC_BY_ID = Object.fromEntries(RELICS.map((r) => [r.id, r]));

/** 장착한 유물의 효과 합계(레벨 반영) */
export function relicAgg(state) {
  const v = (state && state.v4) || {};
  const rel = v.relics || {};
  const slots = rel.slots || {};
  const owned = rel.owned || {};
  const out = { income: 0, power: 0, army: 0, upkeep: 0, dispatch: 0, market: 0, n: 0 };
  for (const id of Object.keys(slots)) {
    const rid = slots[id];
    const def = RELIC_BY_ID[rid];
    const lv = Math.min(RELIC_MAX_LV, Math.max(0, Number(owned[rid]) || 0));
    if (!def || !lv || def.slot !== id) continue;
    out.n += 1;
    const k = lv / RELIC_MAX_LV;
    for (const e of Object.keys(def.eff)) out[e] = (out[e] || 0) + def.eff[e] * k;
  }
  return out;
}

/** 강화 비용 — 골드 max(2,000,000, 순수익×900초) + 재료 (1 + 현재 레벨) */
export function relicUpgradeCost(lv, netIncome) {
  return {
    gold: Math.round(Math.max(2000000, (Number(netIncome) || 0) * 900)),
    mats: 1 + (Number(lv) || 1),
  };
}

/** 분해 환급 — 투자한 재료의 70% */
export function relicRefund(lv) {
  let mats = 0;
  for (let i = 1; i < (Number(lv) || 1); i += 1) mats += 1 + i;
  return Math.floor(mats * 0.7);
}
