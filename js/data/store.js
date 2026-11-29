// 인게임 상점 (V4 Phase 4D) — 현질 0원. 수정 상점 + 골드 잡화점.
// 상한으로 밸런스를 지킨다: 골드 지출 ≤ 일일 순수익 25%, 수정 지출 ≤ 일일 수정 수입 60%(balance_sim이 검사).
// 골드 가격은 '현재 순수익 × N초' — 후반에도 의미 있는 값이 된다.

export const STORE_CRYSTAL = [
  {
    id: 'potion10', icon: 'potion', cost: 40, cap: 1, per: 'day',
    name: { ko: '전투력 물약 10개', ja: '戦力ポーション10個' },
    desc: { ko: '동료 기본 전투력 +2%/개 · 배치 수익 +1%/개', ja: '仲間の基本戦力+2%/個・配置収入+1%/個' },
    grant: { potion: 10 },
  },
  {
    id: 'dispatch_h', icon: 'users', cost: 60, cap: 1, per: 'day',
    name: { ko: '파견 가속권 (1시간)', ja: '派遣加速券（1時間）' },
    desc: { ko: '파견 중인 팀 전원의 귀환을 1시간 앞당긴다', ja: '派遣中の隊全員の帰還を1時間早める' },
    act: 'dispatch',
  },
  {
    id: 'school_h', icon: 'book', cost: 50, cap: 1, per: 'day',
    name: { ko: '학교 가속권 (2시간)', ja: '学校加速券（2時間）' },
    desc: { ko: '수강생 전원의 성장도 +2시간분', ja: '受講生全員の成長度+2時間分' },
    act: 'school',
  },
  {
    id: 'mats5', icon: 'hammer', cost: 90, cap: 2, per: 'day',
    name: { ko: '유물 재료 5개', ja: '遺物素材5個' },
    desc: { ko: '유물 감정·강화에 쓰인다', ja: '遺物の鑑定・強化に使う' },
    grant: { mats: 5 },
  },
  {
    id: 'gift3', icon: 'gift', cost: 70, cap: 1, per: 'day',
    name: { ko: '호감도 선물 3개', ja: '好感度の贈り物3個' },
    desc: { ko: '골드 없이 선물할 수 있는 교환권 3장', ja: 'ゴールドなしで贈れる交換券3枚' },
    grant: { gifts: 3 },
  },
  {
    id: 'pickup', icon: 'ticket', cost: 200, cap: 2, per: 'week',
    name: { ko: '픽업 소환권 1장', ja: 'ピックアップ召喚券1枚' },
    desc: { ko: '소환권 +1 (픽업 배너 포함)', ja: '召喚券+1（ピックアップ含む）' },
    grant: { ticket: 1 },
  },
  {
    id: 'shards20', icon: 'star', cost: 120, cap: 3, per: 'week',
    name: { ko: '지정 동료 조각 20', ja: '指定仲間の欠片20' },
    desc: { ko: '보유 동료 한 명을 골라 조각 20개', ja: '所持仲間一人を選んで欠片20個' },
    act: 'shards',
  },
];

// costSec: 현재 순수익 × N초
export const STORE_GOLD = [
  {
    id: 'gift1', icon: 'gift', costSec: 60, cap: 3, per: 'day',
    name: { ko: '호감도 선물 1개', ja: '好感度の贈り物1個' },
    desc: { ko: '선물 교환권 1장', ja: '贈り物交換券1枚' },
    grant: { gifts: 1 },
  },
  {
    id: 'mat1', icon: 'hammer', costSec: 120, cap: 2, per: 'day',
    name: { ko: '유물 재료 1개', ja: '遺物素材1個' },
    desc: { ko: '감정·강화 재료', ja: '鑑定・強化の素材' },
    grant: { mats: 1 },
  },
  {
    id: 'food', icon: 'soldier', costSec: 60, cap: 2, per: 'day',
    name: { ko: '식량 꾸러미', ja: '食料包み' },
    desc: { ko: '6시간 동안 병력 유지비 절반', ja: '6時間、兵力維持費が半分' },
    act: 'food',
  },
  {
    id: 'permit', icon: 'flag', costSec: 120, cap: 1, per: 'day',
    name: { ko: '파견 허가증', ja: '派遣許可証' },
    desc: { ko: '파견 중인 팀을 지금 모두 귀환시킨다', ja: '派遣中の隊を今すぐ全て帰還させる' },
    act: 'permit',
  },
];

export const STORE_ALL = STORE_CRYSTAL.concat(STORE_GOLD);
export const STORE_BY_ID = Object.fromEntries(STORE_ALL.map((i) => [i.id, i]));

/** 상점 상한 — 연구 `내정 6`이 일일 상한을 +1 */
export function capOf(item, extra) {
  return item.cap + (item.per === 'day' ? (extra || 0) : 0);
}

export const FOOD_BUFF_MS = 6 * 3600 * 1000;
