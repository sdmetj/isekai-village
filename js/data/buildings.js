// 영지 시설 — 마을 8종 + 성(성벽·영주성) + 성내 시설
// 수익 공식은 core/balance.js 참고.

export const ELEMENTS = ['happy', 'diligent', 'wisdom', 'brave', 'free'];

export const ELEMENT_META = {
  happy:    { key: 'happy',    color: '#E8798F', soft: '#FDE7ED', name: { ko: '온기', ja: 'ぬくもり' } },
  diligent: { key: 'diligent', color: '#4F9E74', soft: '#E3F3E9', name: { ko: '손끝', ja: '手仕事' } },
  wisdom:   { key: 'wisdom',   color: '#7A72D6', soft: '#EDEBFC', name: { ko: '지혜', ja: '知恵' } },
  brave:    { key: 'brave',    color: '#D8894A', soft: '#FCEEDF', name: { ko: '용기', ja: '勇気' } },
  free:     { key: 'free',     color: '#3FA3AD', soft: '#E0F3F5', name: { ko: '바람', ja: '風' } },
};

// pos: 영지 맵 위 위치(%) — x 중심, y 바닥선, s 크기 배율
export const BUILDINGS = [
  {
    id: 'inn', el: 'happy', b0: 10, unlockStage: 0, art: 'inn', pos: { x: 20, y: 41.5, s: 1 },
    name: { ko: '여관', ja: '宿屋' },
    desc: {
      ko: '마을에 처음 불을 밝힌 집. 오늘도 누군가의 하루가 여기서 끝나고, 또 시작된다.',
      ja: '村で最初に灯りをともした家。今日も誰かの一日がここで終わり、また始まる。',
    },
  },
  {
    id: 'forge', el: 'diligent', b0: 16, unlockStage: 3, art: 'forge', pos: { x: 80, y: 41.5, s: 1 },
    name: { ko: '대장간', ja: '鍛冶屋' },
    desc: {
      ko: '쇠가 울리면 마을이 단단해진다. 낫도, 못도, 기사의 검도 여기서 나온다.',
      ja: '鉄が鳴れば村は強くなる。鎌も釘も、騎士の剣もここで生まれる。',
    },
  },
  {
    id: 'herbal', el: 'wisdom', b0: 26, unlockStage: 6, art: 'herbal', pos: { x: 51, y: 35, s: 0.86 }, posWalled: { x: 34, y: 56, s: 0.8 },
    name: { ko: '약초점', ja: '薬草店' },
    desc: {
      ko: '말린 잎 냄새가 골목 끝까지 퍼진다. 아픈 사람이 제일 먼저 찾는 문.',
      ja: '乾いた葉の香りが路地の端まで届く。具合の悪い人が最初に叩く扉。',
    },
  },
  {
    id: 'magic', el: 'wisdom', b0: 42, unlockStage: 9, art: 'magic', pos: { x: 16, y: 91, s: 0.94 },
    name: { ko: '마법 상점', ja: '魔法商店' },
    desc: {
      ko: '값이 붙은 마법서와, 값을 매길 수 없는 것들이 같이 진열돼 있다.',
      ja: '値段のついた魔導書と、値段のつかないものが並んでいる。',
    },
  },
  {
    id: 'guild', el: 'brave', b0: 65, unlockStage: 12, art: 'guild', pos: { x: 80, y: 70, s: 0.98 },
    name: { ko: '모험가 접수소', ja: '冒険者受付所' },
    desc: {
      ko: '오늘의 의뢰가 붙는 나무판. 마을에서 하루가 제일 빨리 지나가는 곳.',
      ja: '今日の依頼が貼られる木の板。村で一番一日が早く過ぎる場所。',
    },
  },
  {
    id: 'onsen', el: 'free', b0: 100, unlockStage: 15, art: 'onsen', pos: { x: 18, y: 73, s: 0.98 },
    name: { ko: '온천', ja: '温泉' },
    desc: {
      ko: '국경 너머 상인도 일부러 들르는 곳. 김만 쐬어도 내일이 조금 가벼워진다.',
      ja: '国境の向こうの商人もわざわざ寄る場所。湯気を浴びるだけで明日が少し軽くなる。',
    },
  },
  {
    id: 'bakery', el: 'happy', b0: 150, unlockStage: 18, art: 'bakery', pos: { x: 70, y: 91, s: 0.96 },
    name: { ko: '제과점', ja: '菓子パン屋' },
    desc: {
      ko: '아침마다 버터 냄새로 마을을 깨우는 집. 줄이 길어도 아무도 안 화낸다.',
      ja: '毎朝バターの香りで村を起こす家。行列が長くても誰も怒らない。',
    },
  },
  {
    // v2.2.1: 잠금 배지가 대장간 지붕에 겹치지 않게 y 26 → 22.5
    id: 'weaver', el: 'diligent', b0: 230, unlockStage: 21, art: 'weaver', pos: { x: 71, y: 22.5, s: 0.74 }, posWalled: { x: 72, y: 57, s: 0.74 },
    name: { ko: '직조 공방', ja: '織物工房' },
    desc: {
      ko: '국경의 겨울을 버티게 해주는 두꺼운 천을 짠다. 이불 한 장이 목숨 한 개다.',
      ja: '国境の冬を越えさせる厚い布を織る。布団一枚が命一つ分だ。',
    },
  },
];

export const BUILDING_BY_ID = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]));

/** 성 단계 시설 — 맵에는 성문 하나로 표시되고, 성내 화면에서 다룬다. */
export const CASTLE = {
  wall: {
    id: 'wall', art: 'wall', cost: { gold: 3000000, crystal: 400 },
    name: { ko: '성벽', ja: '城壁' },
    desc: {
      ko: '흙길을 돌로 두르고 성문을 세운다. 이제 이 마을은 지도에 이름을 남긴다.',
      ja: '土の道を石で囲み、城門を立てる。これでこの村は地図に名を残す。',
    },
    req: { buildings: 8, minLv: 30 },
  },
  castle: {
    id: 'castle', art: 'castle', cost: { gold: 25000000, crystal: 3000 },
    name: { ko: '영주성', ja: '領主城' },
    desc: {
      ko: '성벽 안쪽에 영주성의 첨탑이 올라간다. 영주에서 성주로. 부르는 이름이 달라진다.',
      ja: '城壁の内側に領主城の尖塔が上がる。領主から城主へ。呼ばれ方が変わる。',
    },
    req: { wall: true },
  },
  knights: {
    id: 'knights', art: 'knights',
    name: { ko: '기사단', ja: '騎士団' },
    desc: {
      ko: '성문을 지킬 기사를 모아 훈련한다. 기사단이 강해지면 전투도 병사도 함께 강해진다.',
      ja: '城門を守る騎士を集めて鍛える。騎士団が強くなれば戦いも兵士も強くなる。',
    },
  },
  school: {
    id: 'school', art: 'school',
    name: { ko: '학교', ja: '学校' },
    desc: {
      ko: '마을 아이들이 글과 셈을 배운다. 자라서 돌아오면 시설 곳곳에서 일하게 된다.',
      ja: '村の子どもたちが読み書きと算数を学ぶ。育って戻れば施設のあちこちで働く。',
    },
  },
  barracks: {
    id: 'barracks', art: 'barracks',
    name: { ko: '병영', ja: '兵営' },
    desc: {
      ko: '병사를 모아 훈련하는 막사. 이웃 영지를 넘볼 힘은 여기서 나온다.',
      ja: '兵士を集めて鍛える兵舎。隣の領地を狙う力はここから出る。',
    },
  },
};

export const CASTLE_ART = Object.fromEntries(Object.values(CASTLE).map((c) => [c.id, c.art]));
