// 동료 메타 — 이름·등급·속성·역할·소속 시설·해금 경로
// lines는 fellow_stories.js, skill은 fellow_skills.js에서 합쳐 FELLOWS를 만든다(기존 import 경로 유지).
import { FELLOW_STORIES } from './fellow_stories.js?v=4.0.0-beta1';
import { FELLOW_SKILLS } from './fellow_skills.js?v=4.0.0-beta1';

export const FELLOW_META = [
  {
    id: 'ria', grade: 'R', el: 'happy', role: 'manage', home: 'inn',
    name: { ko: '리아', ja: 'リア' },
    title: { ko: '여관 접객 담당', ja: '宿の接客係' },
    unlock: { type: 'start' },
  },
  {
    id: 'tomi', grade: 'R', el: 'diligent', role: 'manage', home: 'forge',
    name: { ko: '토미', ja: 'トミ' },
    title: { ko: '견습 대장장이', ja: '見習い鍛冶' },
    unlock: { type: 'start' },
  },
  {
    id: 'sera', grade: 'R', el: 'wisdom', role: 'manage', home: 'herbal',
    name: { ko: '세라', ja: 'セラ' },
    title: { ko: '약초 수집가', ja: '薬草の収集家' },
    unlock: { type: 'start' },
  },
  {
    id: 'doti', grade: 'R', el: 'brave', role: 'battle', home: 'guild',
    name: { ko: '도티', ja: 'ドティ' },
    title: { ko: '접수소 서기', ja: '受付所の書記' },
    unlock: { type: 'stage', stage: 4 },
  },
  {
    id: 'mio', grade: 'R', el: 'free', role: 'manage', home: 'onsen',
    name: { ko: '미오', ja: 'ミオ' },
    title: { ko: '온천 관리인', ja: '温泉の番台' },
    unlock: { type: 'stage', stage: 10 },
  },
  {
    id: 'kaya', grade: 'SR', el: 'brave', role: 'battle', home: 'guild',
    name: { ko: '카야', ja: 'カヤ' },
    title: { ko: '은퇴한 3류 기사', ja: '引退した三流騎士' },
    unlock: { type: 'stage', stage: 12 },
  },
  {
    id: 'luna', grade: 'SR', el: 'wisdom', role: 'balance', home: 'magic',
    name: { ko: '루나', ja: 'ルナ' },
    title: { ko: '마법 상점 주인', ja: '魔法商店の店主' },
    unlock: { type: 'stage', stage: 16 },
  },
  {
    id: 'bell', grade: 'SR', el: 'happy', role: 'manage', home: 'bakery',
    name: { ko: '벨', ja: 'ベル' },
    title: { ko: '제빵사', ja: 'パン職人' },
    unlock: { type: 'stage', stage: 20 },
  },
  {
    id: 'greta', grade: 'SR', el: 'diligent', role: 'manage', home: 'weaver',
    name: { ko: '그레타', ja: 'グレタ' },
    title: { ko: '직물 장인', ja: '織物職人' },
    unlock: { type: 'stage', stage: 22 },
  },
  {
    id: 'arin', grade: 'SR', el: 'free', role: 'battle', home: 'onsen',
    name: { ko: '아린', ja: 'アリン' },
    title: { ko: '떠돌이 무용수', ja: '流浪の踊り子' },
    unlock: { type: 'stage', stage: 25 },
  },
  {
    id: 'noa', grade: 'SR', el: 'wisdom', role: 'balance', home: 'herbal',
    name: { ko: '노아', ja: 'ノア' },
    title: { ko: '약제사', ja: '調剤師' },
    unlock: { type: 'stage', stage: 26 },
  },
  {
    id: 'seraphine', grade: 'SSR', el: 'wisdom', role: 'battle', home: 'magic',
    name: { ko: '세라핀', ja: 'セラフィン' },
    title: { ko: '대마법사', ja: '大魔導士' },
    unlock: { type: 'stage', stage: 30 },
  },
  {
    id: 'rowen', grade: 'SSR', el: 'diligent', role: 'balance', home: 'forge',
    name: { ko: '로웬', ja: 'ロウェン' },
    title: { ko: '전설의 대장장이', ja: '伝説の鍛冶師' },
    unlock: { type: 'stage', stage: 34 },
  },
  {
    id: 'iseul', grade: 'SSR', el: 'free', role: 'battle', home: 'onsen',
    name: { ko: '이슬', ja: 'イスル' },
    title: { ko: '정령술사', ja: '精霊術士' },
    unlock: { type: 'stage', stage: 36 },
  },
  {
    id: 'adel', grade: 'SSR', el: 'happy', role: 'manage', home: 'inn',
    name: { ko: '아델', ja: 'アデル' },
    title: { ko: '여관 주인', ja: '宿の主' },
    unlock: { type: 'stage', stage: 40 },
  },
  {
    id: 'yena', grade: 'R', el: 'free', role: 'balance', home: 'guild',
    name: { ko: '예나', ja: 'イェナ' },
    title: { ko: '마을 전령', ja: '村の飛脚' },
    unlock: { type: 'stage', stage: 44 },
  },
  {
    id: 'solsol', grade: 'R', el: 'happy', role: 'manage', home: 'bakery',
    name: { ko: '솔솔', ja: 'ソルソル' },
    title: { ko: '제과점 견습', ja: '菓子パン屋の見習い' },
    unlock: { type: 'stage', stage: 48 },
  },
  {
    id: 'hina', grade: 'R', el: 'free', role: 'manage', home: 'onsen',
    name: { ko: '히나', ja: 'ヒナ' },
    title: { ko: '온천 세신', ja: '温泉の湯守見習い' },
    unlock: { type: 'summon' },
  },
  {
    id: 'moka', grade: 'R', el: 'diligent', role: 'manage', home: 'weaver',
    name: { ko: '모카', ja: 'モカ' },
    title: { ko: '목동', ja: '羊飼い' },
    unlock: { type: 'stage', stage: 52 },
  },
  {
    id: 'ruta', grade: 'R', el: 'wisdom', role: 'battle', home: 'magic',
    name: { ko: '루타', ja: 'ルタ' },
    title: { ko: '폐허 탐색꾼', ja: '廃墟の探索者' },
    unlock: { type: 'token' },
  },
  {
    id: 'eunha', grade: 'SR', el: 'brave', role: 'battle', home: 'guild',
    name: { ko: '은하', ja: 'ウンハ' },
    title: { ko: '밤의 궁수', ja: '夜の弓手' },
    unlock: { type: 'stage', stage: 56 },
  },
  {
    id: 'chloe', grade: 'SR', el: 'wisdom', role: 'balance', home: 'magic',
    name: { ko: '클로에', ja: 'クロエ' },
    title: { ko: '마법 상점 점원', ja: '魔法商店の店員' },
    unlock: { type: 'stage', stage: 60 },
  },
  {
    id: 'yuri', grade: 'SR', el: 'diligent', role: 'manage', home: 'forge',
    name: { ko: '유리', ja: 'ユリ' },
    title: { ko: '유리 세공 장인', ja: 'ガラス細工の職人' },
    unlock: { type: 'stage', stage: 64 },
  },
  {
    id: 'nadia', grade: 'SR', el: 'wisdom', role: 'balance', home: 'inn',
    name: { ko: '나디아', ja: 'ナディア' },
    title: { ko: '상단 회계사', ja: '商会の会計士' },
    unlock: { type: 'stage', stage: 68 },
  },
  {
    id: 'sela', grade: 'SR', el: 'brave', role: 'battle', home: 'guild',
    name: { ko: '셀라', ja: 'セーラ' },
    title: { ko: '국경 순찰대', ja: '国境の巡察隊' },
    unlock: { type: 'conquest', nodes: 6 },
  },
  {
    id: 'rosetta', grade: 'SSR', el: 'brave', role: 'battle', home: 'guild',
    name: { ko: '로제타', ja: 'ロゼッタ' },
    title: { ko: '성기사', ja: '聖騎士' },
    unlock: { type: 'stage', stage: 72 },
  },
  {
    id: 'aria', grade: 'SSR', el: 'happy', role: 'balance', home: 'inn',
    name: { ko: '아리아', ja: 'アリア' },
    title: { ko: '궁정 음유시인', ja: '宮廷の吟遊詩人' },
    unlock: { type: 'stage', stage: 76 },
  },
  {
    id: 'lize', grade: 'SSR', el: 'wisdom', role: 'battle', home: 'magic',
    name: { ko: '리제', ja: 'リゼ' },
    title: { ko: '마탑 연구원', ja: '魔塔の研究員' },
    unlock: { type: 'stage', stage: 78 },
  },
  {
    id: 'kanna', grade: 'SSR', el: 'free', role: 'battle', home: 'onsen',
    name: { ko: '칸나', ja: 'カンナ' },
    title: { ko: '동방 검객', ja: '東方の剣客' },
    unlock: { type: 'stage', stage: 80 },
  },
  {
    id: 'astrea', grade: 'UR', el: 'happy', role: 'balance', home: 'inn',
    name: { ko: '아스트레아', ja: 'アストレア' },
    title: { ko: '대륙의 성녀', ja: '大陸の聖女' },
    unlock: { type: 'king' },
  },
  {
    id: 'n01', grade: 'R', el: 'diligent', role: 'manage', home: 'forge',
    name: { ko: '가온', ja: 'ガオン' },
    title: { ko: '시계 수리공', ja: '時計職人' },
    unlock: { type: 'stage', stage: 5 },
  },
  {
    id: 'n02', grade: 'R', el: 'happy', role: 'battle', home: 'inn',
    name: { ko: '마리', ja: 'マリ' },
    title: { ko: '여관 문지기', ja: '宿の門番' },
    unlock: { type: 'summon' },
  },
  {
    id: 'n03', grade: 'R', el: 'happy', role: 'balance', home: 'inn',
    name: { ko: '다인', ja: 'ダイン' },
    title: { ko: '여관 이야기꾼', ja: '宿の語り部' },
    unlock: { type: 'stage', stage: 9 },
  },
  {
    id: 'n04', grade: 'R', el: 'free', role: 'manage', home: 'onsen',
    name: { ko: '해나', ja: 'ヘナ' },
    title: { ko: '온천의 악사', ja: '湯宿の楽師' },
    unlock: { type: 'summon' },
  },
  {
    id: 'n05', grade: 'R', el: 'free', role: 'manage', home: 'onsen',
    name: { ko: '여울', ja: 'ヨウル' },
    title: { ko: '탕의 물길지기', ja: '湯の水路番' },
    unlock: { type: 'summon' },
  },
  {
    id: 'n06', grade: 'R', el: 'wisdom', role: 'balance', home: 'magic',
    name: { ko: '시온', ja: 'シオン' },
    title: { ko: '마탑 점성술사', ja: '魔塔の星読み' },
    unlock: { type: 'stage', stage: 13 },
  },
  {
    id: 'n07', grade: 'R', el: 'brave', role: 'battle', home: 'guild',
    name: { ko: '타냐', ja: 'ターニャ' },
    title: { ko: '접수소 결투가', ja: '受付所の決闘者' },
    unlock: { type: 'summon' },
  },
  {
    id: 'n08', grade: 'R', el: 'wisdom', role: 'manage', home: 'herbal',
    name: { ko: '소이', ja: 'ソイ' },
    title: { ko: '약초 감정사', ja: '薬草の鑑定人' },
    unlock: { type: 'summon' },
  },
  {
    id: 'n09', grade: 'R', el: 'brave', role: 'balance', home: 'guild',
    name: { ko: '하람', ja: 'ハラム' },
    title: { ko: '용병단 협상가', ja: '傭兵団の交渉役' },
    unlock: { type: 'stage', stage: 17 },
  },
  {
    id: 'n10', grade: 'R', el: 'wisdom', role: 'balance', home: 'magic',
    name: { ko: '서린', ja: 'ソリン' },
    title: { ko: '룬 해독가', ja: 'ルーン解読師' },
    unlock: { type: 'summon' },
  },

];

export const FELLOWS = FELLOW_META.map((m) => ({
  ...m,
  lines: FELLOW_STORIES[m.id],
  skill: FELLOW_SKILLS[m.id],
}));

export const FELLOW_BY_ID = Object.fromEntries(FELLOWS.map((f) => [f.id, f]));
export const GRADE_ORDER = { R: 1, SR: 2, SSR: 3, UR: 4 };
export const GRADE_META = {
  R:   { color: '#5D9FC4', soft: '#E6F2F9', label: 'R' },
  SR:  { color: '#A273D8', soft: '#F0E7FB', label: 'SR' },
  SSR: { color: '#D9A441', soft: '#FBF0D8', label: 'SSR' },
  UR:  { color: '#D2556B', soft: '#FBE6EA', label: 'UR' },
};
