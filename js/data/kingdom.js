// 국왕 단계 — 대륙 지도(8개 공국/왕국) · 실시간 행군·공성
// 캠페인은 Date.now() 타임스탬프로만 굴러간다. 앱을 꺼 두어도 시간이 지나면 도착·공성 종료가 반영된다.

export const KINGDOMS = [
  {
    id: 'k1', el: 'happy', x: 22, y: 71, marchMin: 3, siegeMin: 7,
    req: 18000, taxMul: 0.04, powerMul: 0.02,
    name: { ko: '칼리온 공국', ja: 'カリオン公国' },
    trait: { ko: '곡창 지대', ja: '穀倉地帯' },
    desc: {
      ko: '국경 너머 첫 공국. 성문은 낮고, 밀 창고는 높다.',
      ja: '国境の向こうの最初の公国。城門は低く、麦の倉は高い。',
    },
    reward: { crystal: 1500, ticket: 8, crest: 1, potion: 5 },
  },
  {
    id: 'k2', el: 'diligent', x: 34, y: 13, marchMin: 5, siegeMin: 10,
    req: 24000, taxMul: 0.04, powerMul: 0.02,
    name: { ko: '베른 변경백령', ja: 'ベルン辺境伯領' },
    trait: { ko: '철광 산지', ja: '鉄鉱の産地' },
    desc: {
      ko: '산비탈에 박힌 성. 사방이 철로 둘러싸여 있다.',
      ja: '山腹に埋め込まれた城。四方を鉄で囲まれている。',
    },
    reward: { crystal: 1800, ticket: 9, crest: 1, potion: 6 },
  },
  {
    id: 'k3', el: 'free', x: 13, y: 30, marchMin: 7, siegeMin: 12,
    req: 30000, taxMul: 0.05, powerMul: 0.02,
    name: { ko: '셀레스테 항국', ja: 'セレステ港国' },
    trait: { ko: '해상 교역', ja: '海上交易' },
    desc: {
      ko: '바다를 등지고 앉은 나라. 세금의 절반이 배에서 나온다.',
      ja: '海を背にして座る国。税の半分は船から出る。',
    },
    reward: { crystal: 2200, ticket: 10, crest: 1, potion: 7 },
  },
  {
    id: 'k4', el: 'brave', x: 60, y: 11, marchMin: 9, siegeMin: 14,
    req: 36000, taxMul: 0.05, powerMul: 0.03,
    name: { ko: '리오넬 왕국', ja: 'リオネル王国' },
    trait: { ko: '기사 왕국', ja: '騎士の王国' },
    desc: {
      ko: '기사단의 본거지. 성문 위에 깃발이 열둘 꽂혀 있다.',
      ja: '騎士団の本拠地。城門の上に旗が十二本立っている。',
    },
    reward: { crystal: 2600, ticket: 11, crest: 2, potion: 8 },
  },
  {
    id: 'k5', el: 'free', x: 66, y: 80, marchMin: 12, siegeMin: 16,
    req: 42000, taxMul: 0.06, powerMul: 0.03,
    name: { ko: '타르시아 술탄국', ja: 'タルシア・スルタン国' },
    trait: { ko: '사막 대상단', ja: '砂漠の隊商' },
    desc: {
      ko: '모래 위에 세운 성. 밤에만 성문을 연다.',
      ja: '砂の上に建てた城。夜にだけ城門を開ける。',
    },
    reward: { crystal: 3000, ticket: 12, crest: 2, potion: 9 },
  },
  {
    id: 'k6', el: 'wisdom', x: 85, y: 45, marchMin: 15, siegeMin: 18,
    req: 48000, taxMul: 0.06, powerMul: 0.03,
    name: { ko: '할브룬 대공국', ja: 'ハルブルン大公国' },
    trait: { ko: '법과 서기', ja: '法と書記' },
    desc: {
      ko: '문서와 계약으로 버티는 나라. 성보다 서고가 두껍다.',
      ja: '文書と契約で持ちこたえる国。城より書庫が厚い。',
    },
    reward: { crystal: 3400, ticket: 13, crest: 2, potion: 10 },
  },
  {
    id: 'k7', el: 'brave', x: 85, y: 14, marchMin: 20, siegeMin: 22,
    req: 56000, taxMul: 0.07, powerMul: 0.04,
    name: { ko: '이그니스 화염국', ja: 'イグニス火炎国' },
    trait: { ko: '용광로', ja: '溶鉱炉' },
    desc: {
      ko: '성벽이 아니라 화산이 성벽이다. 병사들이 재를 밟고 선다.',
      ja: '城壁ではなく火山が城壁。兵士は灰を踏んで立つ。',
    },
    reward: { crystal: 3800, ticket: 14, crest: 3, potion: 11 },
  },
  {
    id: 'k8', el: 'wisdom', x: 48, y: 46, marchMin: 25, siegeMin: 25,
    req: 65000, taxMul: 0.08, powerMul: 0.05,
    name: { ko: '아스텔 제국', ja: 'アステル帝国' },
    trait: { ko: '옛 왕좌', ja: '古き玉座' },
    desc: {
      ko: '왕이 사라진 뒤로도 성문이 닫히지 않는 곳. 대륙의 심장으로 가는 마지막 문.',
      ja: '王が消えた後も城門が閉じない場所。大陸の心臓へ行く最後の門。',
    },
    reward: { crystal: 4500, ticket: 16, crest: 4, potion: 12 },
  },
];

export const KINGDOM_BY_ID = Object.fromEntries(KINGDOMS.map((k) => [k.id, k]));

/** 대륙 전체를 손에 넣었을 때의 완성 보너스 */
export const CONTINENT_BONUS = { incomeMul: 0.25, powerMul: 0.15 };

export function marchMs(k) {
  return k.marchMin * 60000;
}
export function siegeMs(k) {
  return k.siegeMin * 60000;
}

/** 캠페인 진행 단계 — now 기준 */
export function campaignPhase(c, now = Date.now()) {
  if (!c) return 'none';
  if (now < c.arriveAt) return 'march';
  if (now < c.endAt) return 'siege';
  return c.win ? 'won' : 'lost';
}

export function campaignRemain(c, now = Date.now()) {
  if (!c) return 0;
  if (now < c.arriveAt) return c.arriveAt - now;
  if (now < c.endAt) return c.endAt - now;
  return 0;
}

/** 점령한 영토의 누적 배율 */
export function kingdomBonus(state) {
  let incomeMul = 0;
  let powerMul = 0;
  const owned = (state.domain && state.domain.kingdoms) || {};
  let count = 0;
  for (const k of KINGDOMS) {
    if (owned[k.id]) {
      count += 1;
      incomeMul += k.taxMul;
      powerMul += k.powerMul;
    }
  }
  if (count >= KINGDOMS.length) {
    incomeMul += CONTINENT_BONUS.incomeMul;
    powerMul += CONTINENT_BONUS.powerMul;
  }
  return { count, incomeMul, powerMul };
}
