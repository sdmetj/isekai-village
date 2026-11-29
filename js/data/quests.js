// 일일 의뢰 5종 · 영지 업적
import { FELLOWS } from './fellows.js?v=4.0.0-rc1';
import { BONDS, bondStage } from './bonds.js?v=4.0.0-rc1';

const builtList = (s) => Object.values(s.buildings || {}).filter((b) => b && b.lv > 0);
const sumBuildingLv = (s) => builtList(s).reduce((a, b) => a + (b.lv || 0), 0);
const builtCount = (s) => builtList(s).length;
const minBuiltLv = (s) => (builtList(s).length >= 8 ? Math.min(...builtList(s).map((b) => b.lv)) : 0);
const owned = (s) => Object.keys(s.fellows || {}).length;
const bondsInked = (s) => BONDS.filter((b) => bondStage(s, b) >= 1).length;
const gradeOwned = (s, g) => Object.keys(s.fellows || {}).filter((id) => (FELLOWS.find((f) => f.id === id) || {}).grade === g).length;
const ssrOwned = (s) => gradeOwned(s, 'SSR');
const urOwned = (s) => gradeOwned(s, 'UR');
const totalLb = (s) => Object.values(s.fellows || {}).reduce((a, f) => a + (f.lb || 0), 0);
const maxLv = (s) => Object.values(s.fellows || {}).reduce((a, f) => Math.max(a, f.lv || 1), 0);
const nodesOwned = (s) => Object.values((s.domain || {}).nodes || {}).filter((n) => n && n.owned).length;
const grads = (s) => ((s.domain || {}).students || []).filter((c) => c.grad).length;
const castleLv = (s) => ((s.domain || {}).castleLv || 0);
const isKing = (s) => ((s.domain || {}).king ? 1 : 0);
const kingdoms = (s) => Object.keys((s.domain || {}).kingdoms || {}).length;
const dispatchDone = (s) => (((s.v4 || {}).dispatch || {}).done || 0);
const affMax = (s) => Object.values(s.fellows || {}).reduce((m, f) => Math.max(m, (f && f.aff) || 0), 0);
const affTotal = (s) => Object.values(s.fellows || {}).reduce((sum, f) => sum + ((f && f.aff) || 0), 0);

export const DAILY_QUESTS = [
  {
    id: 'clear', goal: 1,
    name: { ko: '스테이지 1회 클리어', ja: 'ステージを1回クリア' },
    reward: { crystal: 5, goldSec: 90 },
  },
  {
    id: 'dungeon', goal: 1,
    name: { ko: '던전 1회 다녀오기', ja: 'ダンジョンに1回行く' },
    reward: { crystal: 5, goldSec: 90 },
  },
  {
    id: 'summon', goal: 1,
    name: { ko: '동료 1명 맞이하기', ja: '仲間を1人迎える' },
    reward: { crystal: 5, goldSec: 90 },
  },
  {
    id: 'upgrade', goal: 3,
    name: { ko: '시설 강화 3회', ja: '施設の強化を3回' },
    reward: { crystal: 5, goldSec: 90 },
  },
  {
    id: 'level', goal: 1,
    name: { ko: '동료 레벨업 1회', ja: '仲間のレベルアップを1回' },
    reward: { crystal: 5, goldSec: 90 },
  },
  {
    id: 'conquest', goal: 1,
    name: { ko: '점령전 1회', ja: '占領戦を1回' },
    reward: { crystal: 10, potion: 1, goldSec: 120 },
  },
  {
    id: 'potion', goal: 3,
    name: { ko: '전투력 물약 3개 먹이기', ja: '戦力の薬を3個与える' },
    reward: { crystal: 8, potion: 1, goldSec: 90 },
  },
];

export const DAILY_BONUS = { ticket: 2, crystal: 30, potion: 3 };

export const ACHIEVEMENTS = [
  { id: 'a01', goal: 2, value: sumBuildingLv, reward: { ticket: 1 },
    name: { ko: '첫 삽', ja: '最初の一鍬' }, desc: { ko: '시설 총 레벨 2', ja: '施設の合計レベル2' } },
  { id: 'a02', goal: 5, value: (s) => (s.buildings.inn ? s.buildings.inn.lv : 0), reward: { crystal: 30 },
    name: { ko: '여관 단골', ja: '宿の常連' }, desc: { ko: '여관 Lv5', ja: '宿 Lv5' } },
  { id: 'a03', goal: 10, value: (s) => (s.buildings.inn ? s.buildings.inn.lv : 0), reward: { ticket: 1 },
    name: { ko: '불이 꺼지지 않는 집', ja: '灯りの消えない家' }, desc: { ko: '여관 Lv10', ja: '宿 Lv10' } },
  { id: 'a04', goal: 3, value: builtCount, reward: { ticket: 2 },
    name: { ko: '세 번째 간판', ja: '三つ目の看板' }, desc: { ko: '시설 3종 개업', ja: '施設3種を開業' } },
  { id: 'a05', goal: 8, value: builtCount, reward: { token: 1 },
    name: { ko: '여덟 개의 불빛', ja: '八つの灯り' }, desc: { ko: '시설 8종 개업', ja: '施設8種を開業' } },
  { id: 'a06', goal: 5, value: minBuiltLv, reward: { ticket: 2 },
    name: { ko: '영지의 뼈대', ja: '領地の骨組み' }, desc: { ko: '전 시설 Lv5', ja: '全施設 Lv5' } },
  { id: 'a07', goal: 10, value: minBuiltLv, reward: { crystal: 50 },
    name: { ko: '번성하는 거리', ja: '賑わう通り' }, desc: { ko: '전 시설 Lv10', ja: '全施設 Lv10' } },
  { id: 'a08', goal: 20, value: minBuiltLv, reward: { ticket: 3 },
    name: { ko: '융성하는 영지', ja: '栄える領地' }, desc: { ko: '전 시설 Lv20', ja: '全施設 Lv20' } },
  { id: 'a09', goal: 30, value: minBuiltLv, reward: { token: 1 },
    name: { ko: '영지의 정점', ja: '領地の頂点' }, desc: { ko: '전 시설 Lv30', ja: '全施設 Lv30' } },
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
  { id: 'a25', goal: 1, value: (s) => ((s.domain || {}).wall ? 1 : 0), reward: { ticket: 3 },
    name: { ko: '성문을 세우다', ja: '城門を建てる' }, desc: { ko: '성벽 건설', ja: '城壁の建設' } },
  { id: 'a26', goal: 1, value: (s) => ((s.domain || {}).castle ? 1 : 0), reward: { token: 2 },
    name: { ko: '성주', ja: '城主' }, desc: { ko: '영주성 건설', ja: '領主城の建設' } },
  { id: 'a27', goal: 5, value: (s) => ((s.domain || {}).knightLv || 1) - 1, reward: { crystal: 80 },
    name: { ko: '기사단 창설', ja: '騎士団の創設' }, desc: { ko: '기사단 훈련 Lv5', ja: '騎士団の訓練 Lv5' } },
  { id: 'a28', goal: 1, value: grads, reward: { ticket: 2 },
    name: { ko: '첫 졸업생', ja: '最初の卒業生' }, desc: { ko: '학교 졸업생 1명', ja: '学校の卒業生1人' } },
  { id: 'a29', goal: 3, value: nodesOwned, reward: { crystal: 100 },
    name: { ko: '영토 확장', ja: '領土拡張' }, desc: { ko: '주변 영지 3곳 점령', ja: '周辺領地3か所を占領' } },
  { id: 'a30', goal: 6, value: nodesOwned, reward: { token: 2 },
    name: { ko: '국경의 주인', ja: '国境の主' }, desc: { ko: '주변 영지 6곳 점령', ja: '周辺領地6か所を占領' } },
  { id: 'a31', goal: 20, value: owned, reward: { crystal: 300 },
    name: { ko: '스무 사람', ja: '二十人' }, desc: { ko: '동료 20명', ja: '仲間20人' } },
  { id: 'a32', goal: 30, value: owned, reward: { crest: 2, token: 3 },
    name: { ko: '서른 사람', ja: '三十人' }, desc: { ko: '동료 30명', ja: '仲間30人' } },
  { id: 'a32b', goal: 40, value: owned, reward: { crest: 3, token: 5, imperial: 10 },
    name: { ko: '마흔 사람', ja: '四十人' }, desc: { ko: '동료 40명 (도감 40인)', ja: '仲間40人（図鑑40人）' } },
  { id: 'a32c', goal: 70, value: owned, reward: { crest: 6, token: 10, imperial: 20 },
    name: { ko: '일흔 사람', ja: '七十人' }, desc: { ko: '동료 70명 (도감 70인)', ja: '仲間70人（図鑑70人）' } },
  { id: 'a33', goal: 1, value: urOwned, reward: { crest: 1, crystal: 500 },
    name: { ko: '전설과 함께', ja: '伝説と共に' }, desc: { ko: 'UR 동료 1명', ja: 'UR仲間1人' } },
  { id: 'a34', goal: 50, value: (s) => s.progress.stage, reward: { ticket: 4 },
    name: { ko: '항구 너머', ja: '港の向こう' }, desc: { ko: '스테이지 50 클리어', ja: 'ステージ50クリア' } },
  { id: 'a35', goal: 60, value: (s) => s.progress.stage, reward: { crystal: 400 },
    name: { ko: '수목원의 밤', ja: '樹苑の夜' }, desc: { ko: '스테이지 60 클리어', ja: 'ステージ60クリア' } },
  { id: 'a36', goal: 70, value: (s) => s.progress.stage, reward: { token: 2 },
    name: { ko: '왕관의 조각', ja: '王冠の欠片' }, desc: { ko: '스테이지 70 클리어', ja: 'ステージ70クリア' } },
  { id: 'a37', goal: 80, value: (s) => s.progress.stage, reward: { crest: 2, token: 3 },
    name: { ko: '대륙의 심장', ja: '大陸の心臓' }, desc: { ko: '스테이지 80 클리어', ja: 'ステージ80クリア' } },
  { id: 'a38', goal: 10, value: castleLv, reward: { crest: 1, crystal: 500 },
    name: { ko: '높아지는 첨탑', ja: '高くなる尖塔' }, desc: { ko: '영주성 Lv10', ja: '領主城 Lv10' } },
  { id: 'a39', goal: 1, value: isKing, reward: { crest: 3, crystal: 1000 },
    name: { ko: '국왕', ja: '国王' }, desc: { ko: '국왕 즉위', ja: '国王即位' } },
  { id: 'a40', goal: 1, value: kingdoms, reward: { crystal: 600 },
    name: { ko: '첫 공국', ja: '最初の公国' }, desc: { ko: '대륙 영토 1곳 점령', ja: '大陸領土1か所を占領' } },
  { id: 'a41', goal: 4, value: kingdoms, reward: { ticket: 10 },
    name: { ko: '대륙의 절반', ja: '大陸の半分' }, desc: { ko: '대륙 영토 4곳 점령', ja: '大陸領土4か所を占領' } },
  { id: 'a42', goal: 8, value: kingdoms, reward: { crest: 5, crystal: 3000 },
    name: { ko: '대륙 통일', ja: '大陸統一' }, desc: { ko: '대륙 영토 8곳 점령', ja: '大陸領土8か所を占領' } },
  { id: 'a43', goal: 1, value: (s) => (s.stats.potions || 0), reward: { potion: 3 },
    name: { ko: '첫 물약', ja: '最初の薬' }, desc: { ko: '전투력 물약 1개 사용', ja: '戦力の薬を1個使う' } },
  { id: 'a44', goal: 50, value: (s) => (s.stats.potions || 0), reward: { potion: 20, crystal: 400 },
    name: { ko: '물약 공장', ja: '薬の工場' }, desc: { ko: '전투력 물약 50개 사용', ja: '戦力の薬を50個使う' } },
  { id: 'a45', goal: 200, value: (s) => (s.stats.potions || 0), reward: { potion: 50, crest: 1 },
    name: { ko: '끝없는 성장', ja: '終わらない成長' }, desc: { ko: '전투력 물약 200개 사용', ja: '戦力の薬を200個使う' } },
  { id: 'a46', goal: 1, value: (s) => (s.stats.aw || 0), reward: { imperial: 10, crystal: 600 },
    name: { ko: '첫 각성', ja: '最初の覚醒' }, desc: { ko: '동료 각성 1단계', ja: '仲間の覚醒1段階' } },
  { id: 'a47', goal: 10, value: (s) => (s.stats.aw || 0), reward: { imperial: 20, crest: 2 },
    name: { ko: '별이 열 번', ja: '星十度' }, desc: { ko: '동료 각성 10단계', ja: '仲間の覚醒10段階' } },
  { id: 'a48', goal: 1, value: bondsInked, reward: { token: 2, crystal: 100 },
    name: { ko: '첫 인연', ja: '最初の絆' }, desc: { ko: '인연 각인 1쌍', ja: '絆の刻印1組' } },
  { id: 'a49', goal: 10, value: bondsInked, reward: { crest: 2, imperial: 10 },
    name: { ko: '이어진 사람들', ja: '繋がる人々' }, desc: { ko: '인연 각인 10쌍', ja: '絆の刻印10組' } },
  { id: 'a49b', goal: 25, value: bondsInked, reward: { token: 5, crest: 3 },
    name: { ko: '스물다섯 쌍', ja: '二十五組' }, desc: { ko: '인연 각인 25쌍', ja: '絆の刻印25組' } },
  { id: 'a49c', goal: 50, value: bondsInked, reward: { crest: 8, imperial: 40, crystal: 2000 },
    name: { ko: '백 명의 인연', ja: '百人の絆' }, desc: { ko: '인연 각인 50쌍 (인연 도감 완성)', ja: '絆の刻印50組（絆図鑑完成）' } },
  { id: 'a32d', goal: 100, value: owned, reward: { crest: 10, token: 15, imperial: 30 },
    name: { ko: '백 사람', ja: '百人' }, desc: { ko: '동료 100명 (도감 100인 완성)', ja: '仲間100人（図鑑100人完成）' } },
  // 4C — 파견 · 호감도
  { id: 'a50', goal: 1, value: dispatchDone, reward: { crystal: 200, imperial: 5 },
    name: { ko: '첫 파견', ja: '最初の派遣' }, desc: { ko: '파견 1회 완료', ja: '派遣1回完了' } },
  { id: 'a51', goal: 10, value: dispatchDone, reward: { crest: 2, imperial: 15, crystal: 800 },
    name: { ko: '돌아오는 길', ja: '戻る道' }, desc: { ko: '파견 10회 완료', ja: '派遣10回完了' } },
  { id: 'a52', goal: 5, value: affMax, reward: { crystal: 300, token: 2 },
    name: { ko: '가까워진 사이', ja: '近づいた仲' }, desc: { ko: '호감도 5인 동료 1명', ja: '好感度5の仲間1人' } },
  { id: 'a53', goal: 10, value: affMax, reward: { crest: 3, imperial: 20 },
    name: { ko: '마음을 다한 사람', ja: '心を尽くした人' }, desc: { ko: '호감도 10인 동료 1명', ja: '好感度10の仲間1人' } },
  { id: 'a54', goal: 100, value: affTotal, reward: { token: 5, crest: 2 },
    name: { ko: '백 번의 안부', ja: '百度の挨拶' }, desc: { ko: '호감도 합계 100', ja: '好感度の合計100' } },
];
