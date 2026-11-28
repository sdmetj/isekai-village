// 마을 건물 8종 · 속성 정의
// 수익 공식은 core/balance.js 참고.

export const ELEMENTS = ['happy', 'diligent', 'wisdom', 'brave', 'free'];

export const ELEMENT_META = {
  happy:    { key: 'happy',    color: '#F0879F', soft: '#FDE7ED', name: { ko: '행복', ja: '幸福' } },
  diligent: { key: 'diligent', color: '#6FB58C', soft: '#E3F3E9', name: { ko: '근면', ja: '勤勉' } },
  wisdom:   { key: 'wisdom',   color: '#8A88E0', soft: '#EDEBFC', name: { ko: '지식', ja: '知識' } },
  brave:    { key: 'brave',    color: '#E39A5C', soft: '#FCEEDF', name: { ko: '도전', ja: '挑戦' } },
  free:     { key: 'free',     color: '#57B7C0', soft: '#E0F3F5', name: { ko: '자유', ja: '自由' } },
};

// unlockStage: 이 스테이지를 처음 클리어하면 개업 (0 = 처음부터)
export const BUILDINGS = [
  {
    id: 'inn', el: 'happy', b0: 1, unlockStage: 0, sprite: 'inn',
    name: { ko: '여관', ja: '宿屋' },
    desc: { ko: '마을의 심장. 불이 꺼지지 않는 한 손님이 끊이지 않는다.', ja: '村の心臓。灯りが消えない限り客は絶えない。' },
  },
  {
    id: 'forge', el: 'diligent', b0: 2.5, unlockStage: 5, sprite: 'forge',
    name: { ko: '대장간', ja: '鍛冶屋' },
    desc: { ko: '쇠가 울리는 만큼 마을이 단단해진다.', ja: '鉄が鳴るほど村は強くなる。' },
  },
  {
    id: 'herbal', el: 'wisdom', b0: 6, unlockStage: 10, sprite: 'herbal',
    name: { ko: '약초점', ja: '薬草店' },
    desc: { ko: '말린 잎 냄새가 골목까지 퍼지는 작은 가게.', ja: '乾いた葉の香りが路地まで届く小さな店。' },
  },
  {
    id: 'magic', el: 'wisdom', b0: 14, unlockStage: 15, sprite: 'magic',
    name: { ko: '마법 상점', ja: '魔法商店' },
    desc: { ko: '값이 붙은 마법서와, 값을 매길 수 없는 것들.', ja: '値段のついた魔導書と、値段のつかないもの。' },
  },
  {
    id: 'guild', el: 'brave', b0: 30, unlockStage: 20, sprite: 'guild',
    name: { ko: '모험가 접수소', ja: '冒険者受付所' },
    desc: { ko: '오늘의 의뢰가 붙는 나무판. 마을에서 제일 붐비는 곳.', ja: '今日の依頼が貼られる木の板。村で一番賑わう場所。' },
  },
  {
    id: 'onsen', el: 'free', b0: 65, unlockStage: 25, sprite: 'onsen',
    name: { ko: '온천', ja: '温泉' },
    desc: { ko: '국경 너머 상인도 일부러 들르는 김이 서린 쉼터.', ja: '国境の向こうの商人もわざわざ寄る湯けむりの休処。' },
  },
  {
    id: 'bakery', el: 'happy', b0: 140, unlockStage: 30, sprite: 'bakery',
    name: { ko: '제과점', ja: '菓子パン屋' },
    desc: { ko: '아침마다 버터 냄새로 마을을 깨우는 집.', ja: '毎朝バターの香りで村を起こす家。' },
  },
  {
    id: 'weaver', el: 'diligent', b0: 300, unlockStage: 35, sprite: 'weaver',
    name: { ko: '방직 공방', ja: '織物工房' },
    desc: { ko: '국경의 겨울을 버티게 해주는 두꺼운 천을 짠다.', ja: '国境の冬を越えさせる厚い布を織る。' },
  },
];

export const BUILDING_BY_ID = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]));
