// 계급 로드맵 · 성내 시설 수치 · 주변 영지(점령전) · 학교 아이들
// 영주 → (전 시설 Lv30) 성주 → (영지 6 + 성 Lv10 + 기사단 Lv5) 국왕 → (로드맵) 황제

export const RANKS = [
  {
    id: 'lord', name: { ko: '영주', ja: '領主' }, title: { ko: '영주', ja: '領主さま' },
    desc: {
      ko: '이름 없는 땅에 불 하나를 밝힌 사람. 마을이 곧 영지다.',
      ja: '名もなき土地に灯りをひとつともした人。村がすなわち領地だ。',
    },
  },
  {
    id: 'steward', name: { ko: '성주', ja: '城主' }, title: { ko: '성주', ja: '城主さま' },
    desc: {
      ko: '성벽을 세우고 성을 올린 자. 이제 마을이 아니라 영지를 다스린다.',
      ja: '城壁を築き城を建てた者。もう村ではなく領地を治める。',
    },
  },
  {
    id: 'king', name: { ko: '국왕', ja: '国王' }, title: { ko: '국왕', ja: '国王陛下' },
    desc: {
      ko: '여러 영지를 아우르는 자. 세금과 군대가 나라의 크기가 된다.',
      ja: '複数の領地を束ねる者。税金と軍が国の大きさになる。',
    },
  },
  {
    id: 'emperor', name: { ko: '황제', ja: '皇帝' }, title: { ko: '황제', ja: '皇帝陛下' },
    desc: {
      ko: '정책과 시장과 연구를 손에 쥔 자. 대륙의 방식이 이 사람의 결정을 따른다.',
      ja: '政策と市場と研究を握る者。大陸の在り方がこの人の決定に従う。',
    },
  },
];

export const RANK_BY_ID = Object.fromEntries(RANKS.map((r, i) => [r.id, { ...r, tier: i }]));

// 성주 승급 조건: 마을 8종 전부 최대 레벨(Lv30) + 성벽 + 영주성
export const STEWARD_REQ = { buildings: 8, minLv: 30 };

// 국왕 승급 조건: 주변 영지 6곳 전부 점령 + 영주성 Lv10 + 기사단 Lv5
export const KING_REQ = { nodes: 6, castleLv: 10, knightLv: 5 };

// 황제는 로드맵 표시용 (v4에서 연다)
export const FUTURE_RANKS = [
  {
    id: 'emperor', req: {
      ko: ['국왕 단계', '대륙 8개 영토 점령', '영주성 Lv20', '학교 졸업생 10명'],
      ja: ['国王段階', '大陸8領土を占領', '領主城 Lv20', '学校の卒業生10人'],
    },
    note: { ko: '정치·정책 · 경제·시장 · 연구 발전', ja: '政治・政策・経済・市場・研究発展' },
  },
];

/* ---------- 영주성 · 황궁 레벨 ----------
   20레벨까지가 '영주성'(황제 즉위 조건). 그 위는 '황궁'으로 계속 올린다.
   황궁 비용은 순수익×20000초(약 5.5시간 생산분)로 후반 골드 싱크를 만든다 —
   돈이 목적 없이 쌓이지 않고, 오를수록 조금씩 비싸진다(레벨당 +2%). */
export const CASTLE_MAX_LV = 20;
export const PALACE_MAX_LV = 100;
export function castleCost(lv, net) {
  if (lv <= CASTLE_MAX_LV) return Math.round(3000000 * Math.pow(1.35, lv - 1));
  const floorCost = 3000000 * Math.pow(1.35, CASTLE_MAX_LV - 1);
  const byIncome = Math.max(0, Number(net) || 0) * 20000 * (1 + 0.02 * (lv - CASTLE_MAX_LV));
  return Math.round(Math.max(floorCost, byIncome));
}
export function castleIncomeBonus(lv) {
  const n = Math.max(0, (lv || 1) - 1);
  return 0.10 * Math.min(n, CASTLE_MAX_LV - 1) + 0.01 * Math.max(0, n - (CASTLE_MAX_LV - 1));
}
export function castlePowerBonus(lv) {
  const n = Math.max(0, (lv || 1) - 1);
  return 0.02 * Math.min(n, CASTLE_MAX_LV - 1) + 0.005 * Math.max(0, n - (CASTLE_MAX_LV - 1));
}
export function castleArmyBonus(lv) {
  const n = Math.max(0, (lv || 1) - 1);
  return 0.08 * Math.min(n, CASTLE_MAX_LV - 1) + 0.01 * Math.max(0, n - (CASTLE_MAX_LV - 1));
}

/* ---------- 기사단 ---------- */
export const KNIGHT_MAX = 10;
export function knightCost(lv) {
  return Math.round(500000 * Math.pow(1.8, lv - 1));
}
export function knightPowerBonus(lv) {
  return 0.04 * Math.max(0, lv - 1); // +4% / 단계
}
export function knightArmyBonus(lv) {
  return 0.06 * Math.max(0, lv - 1);
}
/** 성주부터: 기사단이 영지 전체 수익에 % 배율 */
export function knightIncomeBonus(lv) {
  return 0.03 * Math.max(0, lv - 1); // +3% / 단계
}

/* ---------- 병사 · 병영 ---------- */
export const ARMY_MAX_TRAIN = 30;
export function soldierCap(knightLv) {
  return 40 + 24 * Math.max(1, knightLv);
}
export function recruitCost(soldiers) {
  return Math.round(4000 + soldiers * 300);
}
export function trainCost(train) {
  return Math.round(30000 * Math.pow(1.4, train - 1));
}
export function armyPower(state) {
  const d = state.domain;
  const base = d.soldiers * (8 + d.train * 3.2);
  const castle = 1 + castleArmyBonus(d.castleLv || 1);
  return Math.round(base * (1 + knightArmyBonus(d.knightLv)) * castle);
}

/* ---------- 학교 ---------- */
export const SCHOOL_MAX_STUDENTS = 3;   // 동시에 다니는 학생
export const SCHOOL_TOTAL = 12;         // 학교 정원 (졸업생 포함)
export const GRAD_POINTS = 100;          // 졸업까지 필요한 성장도
export const GROW_PER_MIN = 2;           // 분당 성장 (방치로도 자란다)
export function enrollCost(count) {
  return Math.round(200000 * Math.pow(1.45, count));
}
/** 졸업생 1명이 맡은 시설에 붙는 % 배율 (성주 경제의 핵심) */
export const GRAD_BONUS = 0.30;
export function gradIncomeBonus(n = 1) {
  return GRAD_BONUS * n;
}

export const CHILD_NAMES = [
  { ko: '리코', ja: 'リコ' }, { ko: '산', ja: 'サン' }, { ko: '유이', ja: 'ユイ' },
  { ko: '토르', ja: 'トール' }, { ko: '나나', ja: 'ナナ' }, { ko: '에밀', ja: 'エミル' },
  { ko: '하루', ja: 'ハル' }, { ko: '미나', ja: 'ミナ' }, { ko: '젠', ja: 'ゼン' },
  { ko: '소라', ja: 'ソラ' }, { ko: '베가', ja: 'ベガ' }, { ko: '린네', ja: 'リンネ' },
];

/* ---------- 주변 영지 (점령전) ---------- */
export const NODES = [
  {
    id: 'n1', el: 'diligent', x: 22, y: 18, req: 3000, mul: 0.02,
    name: { ko: '동쪽 밀밭', ja: '東の麦畑' },
    desc: { ko: '버려진 밀밭. 지키는 이가 없어서 문이 열려 있다.', ja: '捨てられた麦畑。守る者がいなくて門が開いている。' },
    tax: 40, loot: 10,
  },
  {
    id: 'n2', el: 'brave', x: 50, y: 12, req: 6000, mul: 0.02,
    name: { ko: '북쪽 목책', ja: '北の柵' },
    desc: { ko: '도적이 세운 목책. 통행세를 받고 있었다.', ja: '盗賊が建てた柵。通行税を取っていた。' },
    tax: 90, loot: 15,
  },
  {
    id: 'n3', el: 'free', x: 78, y: 17, req: 10000, mul: 0.03,
    name: { ko: '서쪽 염전', ja: '西の塩田' },
    desc: { ko: '소금이 나오는 땅. 겨울엔 소금이 곧 돈이다.', ja: '塩が採れる土地。冬は塩がそのまま金になる。' },
    tax: 180, loot: 20,
  },
  {
    id: 'n4', el: 'free', x: 13, y: 40, req: 15000, mul: 0.03,
    name: { ko: '남쪽 나루', ja: '南の船着き場' },
    desc: { ko: '강 건너와 오가는 배가 서는 곳. 세금이 붙으면 커진다.', ja: '川向こうと行き来する船が着く場所。税がつけば大きくなる。' },
    tax: 320, loot: 25,
  },
  {
    id: 'n5', el: 'brave', x: 87, y: 42, req: 21000, mul: 0.04,
    name: { ko: '폐광 입구', ja: '廃鉱の入口' },
    desc: { ko: '오래 닫힌 광산. 다시 열면 철이 나온다.', ja: '長く閉ざされた鉱山。開け直せば鉄が出る。' },
    tax: 520, loot: 30,
  },
  {
    id: 'n6', el: 'wisdom', x: 50, y: 55, req: 28000, mul: 0.05,
    name: { ko: '옛 봉화대', ja: '古い烽火台' },
    desc: { ko: '국경을 굽어보는 자리. 여기를 잡으면 국경이 우리 쪽이 된다.', ja: '国境を見下ろす場所。ここを押さえれば国境はこちらのものだ。' },
    tax: 800, loot: 40,
  },
];

export const NODE_BY_ID = Object.fromEntries(NODES.map((n) => [n.id, n]));
