// 계급 로드맵 · 성내 시설 수치 · 주변 영지(점령전) · 학교 아이들
// 성주까지는 실제 플레이로 도달한다. 국왕·황제는 로드맵만 열어 두고 조건을 보여준다.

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

// 성주 승급 조건: 마을 8종 개업 + 전 시설 Lv5 + 성벽 + 영주성
export const STEWARD_REQ = { buildings: 8, minLv: 5 };

// 국왕·황제는 로드맵 표시용 (아직 열지 않는다)
export const FUTURE_RANKS = [
  {
    id: 'king', req: {
      ko: ['성주 단계', '주변 영지 4곳 점령', '영주성 Lv10', '기사단 Lv5'],
      ja: ['城主段階', '周辺領地4か所を占領', '領主城 Lv10', '騎士団 Lv5'],
    },
    note: { ko: '국가 운영 · 국지전 · 대륙 정복', ja: '国家運営・局地戦・大陸征服' },
  },
  {
    id: 'emperor', req: {
      ko: ['국왕 단계', '주변 영지 6곳 점령', '학교 졸업생 3명', '영주성 Lv20'],
      ja: ['国王段階', '周辺領地6か所を占領', '学校の卒業生3人', '領主城 Lv20'],
    },
    note: { ko: '정치·정책 · 경제·시장 · 연구 발전', ja: '政治・政策・経済・市場・研究発展' },
  },
];

/* ---------- 기사단 ---------- */
export const KNIGHT_MAX = 10;
export function knightCost(lv) {
  return Math.round(1200 * Math.pow(1.55, lv - 1));
}
export function knightPowerBonus(lv) {
  return 0.04 * Math.max(0, lv - 1); // +4% / 단계
}
export function knightArmyBonus(lv) {
  return 0.06 * Math.max(0, lv - 1);
}

/* ---------- 병사 · 병영 ---------- */
export const ARMY_MAX_TRAIN = 20;
export function soldierCap(knightLv) {
  return 30 + 20 * Math.max(1, knightLv);
}
export function recruitCost(soldiers) {
  return Math.round(80 + soldiers * 5);
}
export function trainCost(train) {
  return Math.round(260 * Math.pow(1.35, train));
}
export function armyPower(state) {
  const d = state.domain;
  const base = d.soldiers * (8 + d.train * 3.2);
  return Math.round(base * (1 + knightArmyBonus(d.knightLv)));
}

/* ---------- 학교 ---------- */
export const SCHOOL_MAX_STUDENTS = 3;
export const GRAD_POINTS = 100;          // 졸업까지 필요한 성장도
export const GROW_PER_MIN = 2;           // 분당 성장 (방치로도 자란다)
export function enrollCost(count) {
  return Math.round(4000 * Math.pow(1.7, count));
}
export function gradIncomeBonus(lv) {
  return 0.12 + 0.03 * lv;               // 졸업생 1명이 맡은 시설에 +12~% 
}

export const CHILD_NAMES = [
  { ko: '리코', ja: 'リコ' }, { ko: '산', ja: 'サン' }, { ko: '유이', ja: 'ユイ' },
  { ko: '토르', ja: 'トール' }, { ko: '나나', ja: 'ナナ' }, { ko: '에밀', ja: 'エミル' },
  { ko: '하루', ja: 'ハル' }, { ko: '미나', ja: 'ミナ' }, { ko: '젠', ja: 'ゼン' },
  { ko: '소라', ja: 'ソラ' },
];

/* ---------- 주변 영지 (점령전) ---------- */
export const NODES = [
  {
    id: 'n1', x: 22, y: 18, req: 260,
    name: { ko: '동쪽 밀밭', ja: '東の麦畑' },
    desc: { ko: '버려진 밀밭. 지키는 이가 없어서 문이 열려 있다.', ja: '捨てられた麦畑。守る者がいなくて門が開いている。' },
    tax: 12, loot: 10,
  },
  {
    id: 'n2', x: 50, y: 12, req: 620,
    name: { ko: '북쪽 목책', ja: '北の柵' },
    desc: { ko: '도적이 세운 목책. 통행세를 받고 있었다.', ja: '盗賊が建てた柵。通行税を取っていた。' },
    tax: 28, loot: 15,
  },
  {
    id: 'n3', x: 78, y: 17, req: 1200,
    name: { ko: '서쪽 염전', ja: '西の塩田' },
    desc: { ko: '소금이 나오는 땅. 겨울엔 소금이 곧 돈이다.', ja: '塩が採れる土地。冬は塩がそのまま金になる。' },
    tax: 55, loot: 20,
  },
  {
    id: 'n4', x: 13, y: 40, req: 2100,
    name: { ko: '남쪽 나루', ja: '南の船着き場' },
    desc: { ko: '강 건너와 오가는 배가 서는 곳. 세금이 붙으면 커진다.', ja: '川向こうと行き来する船が着く場所。税がつけば大きくなる。' },
    tax: 95, loot: 25,
  },
  {
    id: 'n5', x: 87, y: 42, req: 3400,
    name: { ko: '폐광 입구', ja: '廃鉱の入口' },
    desc: { ko: '오래 닫힌 광산. 다시 열면 철이 나온다.', ja: '長く閉ざされた鉱山。開け直せば鉄が出る。' },
    tax: 150, loot: 30,
  },
  {
    id: 'n6', x: 50, y: 55, req: 5200,
    name: { ko: '옛 봉화대', ja: '古い烽火台' },
    desc: { ko: '국경을 굽어보는 자리. 여기를 잡으면 국경이 우리 쪽이 된다.', ja: '国境を見下ろす場所。ここを押さえれば国境はこちらのものだ。' },
    tax: 240, loot: 40,
  },
];

export const NODE_BY_ID = Object.fromEntries(NODES.map((n) => [n.id, n]));
