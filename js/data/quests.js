// 일일 의뢰 5종 · 영지 업적 24종
import { FELLOWS } from './fellows.js';

const sumBuildingLv = (s) => Object.values(s.buildings).reduce((a, b) => a + (b && b.lv ? b.lv : 0), 0);
const builtCount = (s) => Object.values(s.buildings).filter((b) => b && b.lv > 0).length;
const minBuiltLv = (s) => {
  const list = Object.values(s.buildings).filter((b) => b && b.lv > 0);
  return list.length === 8 ? Math.min(...list.map((b) => b.lv)) : 0;
};
const owned = (s) => Object.keys(s.fellows || {}).length;
const ssrOwned = (s) => Object.keys(s.fellows || {}).filter((id) => (FELLOWS.find((f) => f.id === id) || {}).grade === 'SSR').length;
const totalLb = (s) => Object.values(s.fellows || {}).reduce((a, f) => a + (f.lb || 0), 0);
const maxLv = (s) => Object.values(s.fellows || {}).reduce((a, f) => Math.max(a, f.lv || 1), 0);

export const DAILY_QUESTS = [
  {
    id: 'clear', goal: 1, stat: 'placeholder',
    name: { ko: '스테이지 1회 클리어', ja: 'ステージを1回クリア' },
    reward: { crystal: 5, goldSec: 60 },
  },
  {
    id: 'dungeon', goal: 1,
    name: { ko: '던전 1회 이용', ja: 'ダンジョンを1回利用' },
    reward: { crystal: 5, goldSec: 60 },
  },
  {
    id: 'summon', goal: 1,
    name: { ko: '소환 1회', ja: '召喚を1回' },
    reward: { crystal: 5, goldSec: 60 },
  },
  {
    id: 'upgrade', goal: 3,
    name: { ko: '건물 업그레이드 3회', ja: '建物の強化を3回' },
    reward: { crystal: 5, goldSec: 60 },
  },
  {
    id: 'level', goal: 1,
    name: { ko: '동료 레벨업 1회', ja: '仲間のレベルアップを1回' },
    reward: { crystal: 5, goldSec: 60 },
  },
];

export const DAILY_BONUS = { ticket: 2, crystal: 30 };

export const ACHIEVEMENTS = [
  { id: 'a01', goal: 2, value: sumBuildingLv, reward: { ticket: 1 },
    name: { ko: '첫 삽', ja: '最初の一鍬' }, desc: { ko: '건물 총 레벨 2', ja: '建物の合計レベル2' } },
  { id: 'a02', goal: 5, value: (s) => (s.buildings.inn ? s.buildings.inn.lv : 0), reward: { crystal: 30 },
    name: { ko: '여관 단골', ja: '宿の常連' }, desc: { ko: '여관 Lv5', ja: '宿 Lv5' } },
  { id: 'a03', goal: 10, value: (s) => (s.buildings.inn ? s.buildings.inn.lv : 0), reward: { ticket: 1 },
    name: { ko: '불이 꺼지지 않는 집', ja: '灯りの消えない家' }, desc: { ko: '여관 Lv10', ja: '宿 Lv10' } },
  { id: 'a04', goal: 3, value: builtCount, reward: { ticket: 2 },
    name: { ko: '세 번째 간판', ja: '三つ目の看板' }, desc: { ko: '건물 3종 개업', ja: '建物3種を開業' } },
  { id: 'a05', goal: 8, value: builtCount, reward: { token: 1 },
    name: { ko: '여덟 개의 불빛', ja: '八つの灯り' }, desc: { ko: '건물 8종 개업', ja: '建物8種を開業' } },
  { id: 'a06', goal: 5, value: minBuiltLv, reward: { ticket: 2 },
    name: { ko: '마을의 뼈대', ja: '村の骨組み' }, desc: { ko: '전 건물 Lv5', ja: '全建物 Lv5' } },
  { id: 'a07', goal: 10, value: minBuiltLv, reward: { crystal: 50 },
    name: { ko: '번성하는 거리', ja: '賑わう通り' }, desc: { ko: '전 건물 Lv10', ja: '全建物 Lv10' } },
  { id: 'a08', goal: 20, value: minBuiltLv, reward: { ticket: 3 },
    name: { ko: '융성하는 마을', ja: '栄える村' }, desc: { ko: '전 건물 Lv20', ja: '全建物 Lv20' } },
  { id: 'a09', goal: 30, value: minBuiltLv, reward: { token: 1 },
    name: { ko: '마을의 정점', ja: '村の頂点' }, desc: { ko: '전 건물 Lv30', ja: '全建物 Lv30' } },
  { id: 'a10', goal: 5, value: owned, reward: { ticket: 1 },
    name: { ko: '다섯 사람', ja: '五人' }, desc: { ko: '동료 5명', ja: '仲間5人' } },
  { id: 'a11', goal: 10, value: owned, reward: { crystal: 60 },
    name: { ko: '열 사람', ja: '十人' }, desc: { ko: '동료 10명', ja: '仲間10人' } },
  { id: 'a12', goal: 15, value: owned, reward: { token: 1 },
    name: { ko: '열다섯 사람', ja: '十五人' }, desc: { ko: '동료 15명 (도감 완성)', ja: '仲間15人（図鑑完成）' } },
  { id: 'a13', goal: 1, value: ssrOwned, reward: { ticket: 2 },
    name: { ko: '첫 별', ja: '最初の星' }, desc: { ko: 'SSR 동료 1명', ja: 'SSR仲間1人' } },
  { id: 'a14', goal: 4, value: ssrOwned, reward: { token: 1 },
    name: { ko: '별이 넷', ja: '星四つ' }, desc: { ko: 'SSR 동료 4명', ja: 'SSR仲間4人' } },
  { id: 'a15', goal: 1, value: totalLb, reward: { crystal: 20 },
    name: { ko: '첫 한계', ja: '最初の限界' }, desc: { ko: '한계돌파 1회', ja: '限界突破1回' } },
  { id: 'a16', goal: 10, value: totalLb, reward: { ticket: 2 },
    name: { ko: '열 번의 한계', ja: '十度の限界' }, desc: { ko: '한계돌파 10회', ja: '限界突破10回' } },
  { id: 'a17', goal: 30, value: maxLv, reward: { crystal: 40 },
    name: { ko: '서른 고개', ja: '三十の峠' }, desc: { ko: '동료 1명 Lv30', ja: '仲間1人 Lv30' } },
  { id: 'a18', goal: 50, value: maxLv, reward: { token: 1 },
    name: { ko: '쉰 고개', ja: '五十の峠' }, desc: { ko: '동료 1명 Lv50', ja: '仲間1人 Lv50' } },
  { id: 'a19', goal: 10, value: (s) => s.progress.stage, reward: { ticket: 2 },
    name: { ko: '첫 걸음', ja: '最初の一歩' }, desc: { ko: '스테이지 10 클리어', ja: 'ステージ10クリア' } },
  { id: 'a20', goal: 20, value: (s) => s.progress.stage, reward: { ticket: 3 },
    name: { ko: '협곡 너머', ja: '峡谷の向こう' }, desc: { ko: '스테이지 20 클리어', ja: 'ステージ20クリア' } },
  { id: 'a21', goal: 30, value: (s) => s.progress.stage, reward: { crystal: 80 },
    name: { ko: '별빛 아래', ja: '星明かりの下' }, desc: { ko: '스테이지 30 클리어', ja: 'ステージ30クリア' } },
  { id: 'a22', goal: 40, value: (s) => s.progress.stage, reward: { token: 2 },
    name: { ko: '국경의 끝', ja: '国境の果て' }, desc: { ko: '스테이지 40 클리어', ja: 'ステージ40クリア' } },
  { id: 'a23', goal: 1, value: (s) => s.stats.summons, reward: { crystal: 10 },
    name: { ko: '첫 소환', ja: '最初の召喚' }, desc: { ko: '소환 1회', ja: '召喚1回' } },
  { id: 'a24', goal: 80, value: (s) => s.stats.summons, reward: { token: 1 },
    name: { ko: '80번의 약속', ja: '八十度の約束' }, desc: { ko: '소환 80회', ja: '召喚80回' } },
];
