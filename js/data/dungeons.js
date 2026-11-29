// 던전 3종 · 주간 보스
export const DUNGEONS = [
  {
    id: 'mine', art: 'mine', perDay: 2,
    name: { ko: '마력 광산', ja: '魔力鉱山' },
    desc: { ko: '보유 동료 전원이 광산에 내려가 한 번에 캐냅니다. 시간대 제한 없음.', ja: '手持ちの仲間全員が鉱山に降りて一度に掘ります。時間帯の制限なし。' },
    rewardNote: { ko: '현재 수익 300초분 + 수정 15', ja: '現在の収入300秒分＋水晶15' },
  },
  {
    id: 'golem', art: 'golem', perDay: 3,
    name: { ko: '골렘 채굴', ja: 'ゴーレム採掘' },
    desc: { ko: '전투력 상위 5명을 2시간 파견합니다. 돌아오면 조각과 수정을 가져옵니다.', ja: '戦力上位5名を2時間派遣します。戻ると欠片と水晶を持ち帰ります。' },
    rewardNote: { ko: '수정 40 + 동료 조각 20 + 골드', ja: '水晶40＋仲間の欠片20＋ゴールド' },
  },
  {
    id: 'trial', art: 'trial', perDay: 0,
    name: { ko: '정령의 시험', ja: '精霊の試練' },
    desc: { ko: '끝없이 이어지는 탑. 층마다 수정 10, 5층마다 인연의 증표 1. 매주 월요일 초기화.', ja: '果てなく続く塔。階ごとに水晶10、5階ごとに縁の証1。毎週月曜リセット。' },
    rewardNote: { ko: '층당 수정 10 · 5층마다 증표 1', ja: '階ごと水晶10・5階ごと証1' },
  },
];

export const TRIAL_BASE = 1200;
export const TRIAL_GROWTH = 1.12;
export const BOSS_BASE_HP = 90000;
export const BOSS_GROWTH = 1.35;
export const BOSS_ATTEMPTS = 3;
export const GOLEM_HOURS = 2;

export function trialReq(floor) {
  return Math.round(TRIAL_BASE * Math.pow(TRIAL_GROWTH, Math.max(0, floor - 1)));
}

export function bossHp(week) {
  return Math.round(BOSS_BASE_HP * Math.pow(BOSS_GROWTH, Math.min(10, Math.max(0, week - 1))));
}

// v3: 누적 피해 마일스톤 6단계 — 5~10배 상향 + 휘장(crest)
export const BOSS_TIERS = [
  { pct: 0.10, reward: { crystal: 400 }, label: { ko: '10%', ja: '10%' } },
  { pct: 0.30, reward: { ticket: 6 }, label: { ko: '30%', ja: '30%' } },
  { pct: 0.50, reward: { crystal: 800, token: 3 }, label: { ko: '50%', ja: '50%' } },
  { pct: 0.70, reward: { ticket: 12, crest: 1, imperial: 1 }, label: { ko: '70%', ja: '70%' } },
  { pct: 0.85, reward: { token: 8, crystal: 1500 }, label: { ko: '85%', ja: '85%' } },
  { pct: 1.00, reward: { crest: 4, crystal: 3000, ticket: 20, imperial: 3 }, label: { ko: '100%', ja: '100%' } },
];

export const BOSS_NAMES = {
  1: { ko: '서리 이리의 왕', ja: '霜狼の王' },
  2: { ko: '잿빛 골렘', ja: '灰のゴーレム' },
  3: { ko: '밤의 임프 군주', ja: '夜のインプ君主' },
  4: { ko: '폐허의 해골 기사', ja: '廃墟の骸骨騎士' },
  5: { ko: '심연의 거미 여왕', ja: '深淵の蜘蛛女王' },
  6: { ko: '서리 용의 그림자', ja: '霜竜の影' },
  7: { ko: '국경의 수호자', ja: '国境の守護者' },
  8: { ko: '겨울의 왕', ja: '冬の王' },
  9: { ko: '대륙룡의 환영', ja: '大陸竜の幻影' },
  10: { ko: '왕관을 삼킨 자', ja: '王冠を呑み込んだ者' },
};
