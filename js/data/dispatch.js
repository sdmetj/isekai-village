// 파견 (4C-2) — 접수소가 보내는 3팀. 여유 동료 3명이 태그(속성 1 + 역할 1)를 맞춰 나가고,
// 시간이 지나 돌아오면 골드·수정·물약·제국 금화·조각과 호감도를 들고 온다.
// 태그를 요구보다 넉넉히 채우면 15% 확률로 대성공(보상 2배) — R/SR도 태그로 자리를 얻는다.
import { ELEMENT_META } from './buildings.js?v=4.0.0-rc1';

export const DISPATCH_SLOTS = 3;
export const TEAM_SIZE = 3;
export const GREAT_RATE = 0.15;        // 태그 초과 충족 시 대성공 확률
export const GREAT_MUL = 2;            // 대성공 보상 배율
export const DISPATCH_AFFECTION = 1;   // 파견 동행 — 돌아온 팀원 전원 호감도 +1

/** 접수소 레벨에 따라 1 → 2 → 3팀 (4D 연구 `내정 1`이 한 칸 더 연다) */
export function teamCap(guildLv) {
  const lv = Math.max(0, Math.floor(guildLv || 0));
  if (!lv) return 0;
  if (lv >= 16) return 3;
  if (lv >= 8) return 2;
  return 1;
}

export const ROLE_TAGS = ['battle', 'manage', 'balance'];

export const TAG_LABEL = {
  happy: ELEMENT_META.happy.name,
  diligent: ELEMENT_META.diligent.name,
  wisdom: ELEMENT_META.wisdom.name,
  brave: ELEMENT_META.brave.name,
  free: ELEMENT_META.free.name,
  battle: { ko: '전투', ja: '戦闘' },
  manage: { ko: '경영', ja: '経営' },
  balance: { ko: '균형', ja: '均衡' },
};

const R = {
  h2: { goldSec: 1800, crystal: 8, potion: 1, imperial: 0, shards: 10 },
  h4: { goldSec: 3600, crystal: 16, potion: 2, imperial: 1, shards: 16 },
  h6: { goldSec: 5400, crystal: 26, potion: 3, imperial: 2, shards: 24 },
};

export const DISPATCH_MISSIONS = [
  {
    id: 'm_herb', hours: 2, reward: R.h2,
    tags: [{ t: 'wisdom', n: 2 }, { t: 'diligent', n: 1 }],
    name: { ko: '약초 채집', ja: '薬草採り' },
    desc: { ko: '산기슭까지 왕복. 잎이 상하지 않게 눌러 담아 와야 한다.', ja: '山の麓まで往復。葉を傷めずに押し込んで運ぶ。' },
  },
  {
    id: 'm_patrol', hours: 2, reward: R.h2,
    tags: [{ t: 'brave', n: 2 }, { t: 'free', n: 1 }],
    name: { ko: '마을 순찰', ja: '村の巡回' },
    desc: { ko: '성문에서 우물까지 한 바퀴. 별일 없으면 그게 제일 좋은 보고다.', ja: '城門から井戸まで一周。何事もなければ、それが一番いい報告だ。' },
  },
  {
    id: 'm_letter', hours: 2, reward: R.h2,
    tags: [{ t: 'happy', n: 1 }, { t: 'wisdom', n: 1 }, { t: 'balance', n: 1 }],
    name: { ko: '잃어버린 편지', ja: '失くした手紙' },
    desc: { ko: '이웃 마을로 가야 할 편지가 어딘가에서 멈춰 있다. 찾아서 전하면 된다.', ja: '隣村へ行くはずの手紙がどこかで止まっている。見つけて届ければいい。' },
  },
  {
    id: 'm_escort', hours: 4, reward: R.h4,
    tags: [{ t: 'battle', n: 2 }, { t: 'brave', n: 1 }],
    name: { ko: '국경 호위', ja: '国境の護衛' },
    desc: { ko: '짐수레 두 대를 국경 초소까지. 돌아올 때는 빈 수레라 조금 가볍다.', ja: '荷車二台を国境の番所まで。帰りは空の荷車で少し軽い。' },
  },
  {
    id: 'm_repair', hours: 4, reward: R.h4,
    tags: [{ t: 'diligent', n: 2 }, { t: 'manage', n: 1 }],
    name: { ko: '진열장 보수', ja: '陳列棚の手入れ' },
    desc: { ko: '상점 세 곳의 삐걱이는 경첩과 기울어진 선반. 하루면 충분하다.', ja: '店三軒の軋む蝶番と傾いた棚。一日あれば足りる。' },
  },
  {
    id: 'm_guest', hours: 4, reward: R.h4,
    tags: [{ t: 'happy', n: 2 }, { t: 'manage', n: 1 }],
    name: { ko: '손님맞이 원정', ja: '客迎えの遠征' },
    desc: { ko: '국경 너머 상인단을 마을까지 모셔 온다. 말 한 마디가 다음 계약이 된다.', ja: '国境の向こうの商人団を村まで案内する。一言が次の契約になる。' },
  },
  {
    id: 'm_ruin', hours: 6, reward: R.h6,
    tags: [{ t: 'wisdom', n: 1 }, { t: 'brave', n: 1 }, { t: 'diligent', n: 1 }],
    name: { ko: '폐허 조사', ja: '廃墟の調査' },
    desc: { ko: '옛 탑의 아래층. 무엇이 남았는지는 들어가 봐야 안다.', ja: '古い塔の下層。何が残っているかは入ってみないと分からない。' },
  },
  {
    id: 'm_relic', hours: 6, reward: R.h6,
    tags: [{ t: 'diligent', n: 1 }, { t: 'free', n: 1 }, { t: 'battle', n: 1 }],
    name: { ko: '유물 운송', ja: '遺物の輸送' },
    desc: { ko: '깨지면 곤란한 것. 길을 아는 사람과 지킬 줄 아는 사람이 함께 간다.', ja: '割れたら困るもの。道を知る者と守れる者が一緒に行く。' },
  },
  {
    id: 'm_rumor', hours: 6, reward: R.h6,
    tags: [{ t: 'brave', n: 2 }, { t: 'wisdom', n: 1 }],
    name: { ko: '성벽 바깥의 소문', ja: '城壁の外の噂' },
    desc: { ko: '요즘 국경 쪽에서 자주 들리는 이야기가 있다. 사실인지 확인해 온다.', ja: '近頃、国境の方でよく聞く話がある。本当かどうか確かめてくる。' },
  },
  {
    id: 'm_road', hours: 6, reward: R.h6,
    tags: [{ t: 'free', n: 2 }, { t: 'balance', n: 1 }],
    name: { ko: '먼 길의 동행', ja: '遠路の道連れ' },
    desc: { ko: '혼자 가기엔 먼 길. 굳이 셋이 가는 이유는 돌아올 때도 셋이기 위해서다.', ja: '一人で行くには遠い道。あえて三人で行くのは、帰るときも三人でいるためだ。' },
  },
];

export const MISSION_BY_ID = Object.fromEntries(DISPATCH_MISSIONS.map((m) => [m.id, m]));

/** 그날·그 칸·그 차례의 임무 — 새로고침으로 바꿀 수 없게 결정론적으로 고른다 */
export function missionFor(day, slot, seq = 0) {
  const src = `${day || ''}#${slot}#${seq}`;
  let h = 2166136261;
  for (let i = 0; i < src.length; i += 1) {
    h ^= src.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return DISPATCH_MISSIONS[(h >>> 0) % DISPATCH_MISSIONS.length];
}

/** 동료 한 명의 태그 — 속성 1 + 역할 1 */
export function tagsOf(def) {
  if (!def) return [];
  return [def.el, def.role].filter(Boolean);
}

/** 팀이 임무 태그를 얼마나 채웠는가 — have(겹쳐 센 수) · surplus(요구를 넘긴 수)
   surplus는 '요구 태그에 걸린 태그 수'에서 '채운 칸 수'를 뺀 값이다. 한 사람이 두 태그로
   두 칸을 동시에 채우거나, 남는 사람이 요구 태그를 하나 더 갖고 있으면 1 이상이 된다. */
export function tagMatch(defs, mission) {
  const reqs = mission.tags || [];
  const rows = reqs.map((req) => {
    const have = defs.filter((d) => tagsOf(d).includes(req.t)).length;
    return { t: req.t, need: req.n, have, ok: have >= req.n };
  });
  const filled = rows.reduce((sum, r) => sum + Math.min(r.have, r.need), 0);
  let hits = 0;
  for (const d of defs) hits += tagsOf(d).filter((t) => reqs.some((r) => r.t === t)).length;
  const surplus = Math.max(0, hits - filled);
  return { rows, ok: rows.every((r) => r.ok), surplus };
}
