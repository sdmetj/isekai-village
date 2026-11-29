// 황제 연구 (V4 Phase 4D) — 3계열 × 6노드, 제국 금화 + 시간
// 칸을 여는 노드를 앞에 두고(1·2·3번), 숫자 +%는 뒤에 둔다.
// 시간은 오프라인과 결합한다(앱을 꺼도 진행). core/research.js가 착수·완료를 맡는다.

export const RESEARCH_LINES = [
  { id: 'domestic', icon: 'home', name: { ko: '내정', ja: '内政' } },
  { id: 'military', icon: 'sword', name: { ko: '군사', ja: '軍事' } },
  { id: 'magic', icon: 'sparkle', name: { ko: '마도', ja: '魔道' } },
];

export const RESEARCH_COST = [40, 80, 140, 220, 320, 450];   // 제국 금화
export const RESEARCH_HOURS = [2, 4, 8, 12, 18, 24];         // 시간

/* 효과 키
   dispatch  파견 슬롯 +n        policy    정책 슬롯 +n
   staffCap  건물 일꾼 상한 +n   market    상단 적재 +%
   sentiment 민심 +n/일          storeCap  상점 상한 +n
   army      병력 +%             adv       상성 보너스 +%
   siege     공성 화력 +%        upkeep    유지비 -%
   rebel     반란 방어 +%        abyssFloor 심연 시작 층 +
   skill     스킬 위력 +%        potion    물약 효율 +%
   relicSlot 유물 슬롯 +n        bond      인연 효과 +%
   awaken    각성 상한 +n        abyssReward 심연 보상 +%    */
export const RESEARCH = [
  {
    id: 'd1', line: 'domestic', tier: 1, eff: { dispatch: 1 },
    name: { ko: '파견 편성', ja: '派遣編成' },
    desc: { ko: '접수소가 한 팀을 더 내보낸다. 파견 슬롯 +1.', ja: '受付所がもう一隊を送り出す。派遣枠+1。' },
  },
  {
    id: 'd2', line: 'domestic', tier: 2, eff: { policy: 1 },
    name: { ko: '어전 회의', ja: '御前会議' },
    desc: { ko: '칙령을 한 장 더 걸 수 있다. 정책 슬롯 +1.', ja: '勅令をもう一枚掛けられる。政策枠+1。' },
  },
  {
    id: 'd3', line: 'domestic', tier: 3, eff: { staffCap: 2 },
    name: { ko: '장인 등용', ja: '職人登用' },
    desc: { ko: '시설마다 일꾼을 두 명 더 둔다. 일꾼 상한 +2.', ja: '施設ごとに職人を二人増やす。職人上限+2。' },
  },
  {
    id: 'd4', line: 'domestic', tier: 4, eff: { market: 0.25 },
    name: { ko: '대형 마차', ja: '大型馬車' },
    desc: { ko: '상단 적재량 +25%.', ja: '隊商の積載量+25%。' },
  },
  {
    id: 'd5', line: 'domestic', tier: 5, eff: { sentiment: 2 },
    name: { ko: '민의 청취', ja: '民意聴取' },
    desc: { ko: '민심 +2/일.', ja: '民心+2/日。' },
  },
  {
    id: 'd6', line: 'domestic', tier: 6, eff: { storeCap: 1 },
    name: { ko: '상회 허가', ja: '商会許可' },
    desc: { ko: '상점의 일일 상한 +1.', ja: '商店の一日上限+1。' },
  },
  {
    id: 'm1', line: 'military', tier: 1, eff: { army: 0.10 },
    name: { ko: '훈련 교범', ja: '訓練教範' },
    desc: { ko: '병력 +10%.', ja: '兵力+10%。' },
  },
  {
    id: 'm2', line: 'military', tier: 2, eff: { adv: 0.03 },
    name: { ko: '상성 연구', ja: '相性研究' },
    desc: { ko: '상성 보너스 +3%.', ja: '相性ボーナス+3%。' },
  },
  {
    id: 'm3', line: 'military', tier: 3, eff: { siege: 0.15 },
    name: { ko: '공성 공학', ja: '攻城工学' },
    desc: { ko: '공성 화력 +15%.', ja: '攻城火力+15%。' },
  },
  {
    id: 'm4', line: 'military', tier: 4, eff: { upkeep: 0.20 },
    name: { ko: '군량 조달', ja: '兵糧調達' },
    desc: { ko: '병력 유지비 -20%.', ja: '兵力維持費-20%。' },
  },
  {
    id: 'm5', line: 'military', tier: 5, eff: { rebel: 0.20 },
    name: { ko: '치안 편성', ja: '治安編成' },
    desc: { ko: '반란 방어 +20%.', ja: '反乱防御+20%。' },
  },
  {
    id: 'm6', line: 'military', tier: 6, eff: { abyssFloor: 1 },
    name: { ko: '심연 정찰', ja: '深淵偵察' },
    desc: { ko: '심연 주간 재도전 시작 층 +1.', ja: '深淵の週次再挑戦の開始階+1。' },
  },
  {
    id: 'g1', line: 'magic', tier: 1, eff: { skill: 0.08 },
    name: { ko: '주문 각인', ja: '呪文刻印' },
    desc: { ko: '스킬 위력 +8%.', ja: 'スキル威力+8%。' },
  },
  {
    id: 'g2', line: 'magic', tier: 2, eff: { potion: 0.10 },
    name: { ko: '약학 개량', ja: '薬学改良' },
    desc: { ko: '물약 효율 +10%.', ja: 'ポーション効率+10%。' },
  },
  {
    id: 'g3', line: 'magic', tier: 3, eff: { relicSlot: 1 },
    name: { ko: '유물 감정', ja: '遺物鑑定' },
    desc: { ko: '유물 슬롯 +1.', ja: '遺物枠+1。' },
  },
  {
    id: 'g4', line: 'magic', tier: 4, eff: { bond: 0.20 },
    name: { ko: '인연 의식', ja: '縁の儀式' },
    desc: { ko: '인연 효과 +20%.', ja: '縁の効果+20%。' },
  },
  {
    id: 'g5', line: 'magic', tier: 5, eff: { awaken: 1 },
    name: { ko: '각성 비전', ja: '覚醒秘伝' },
    desc: { ko: '각성 상한 +1.', ja: '覚醒上限+1。' },
  },
  {
    id: 'g6', line: 'magic', tier: 6, eff: { abyssReward: 0.15 },
    name: { ko: '심연 공명', ja: '深淵共鳴' },
    desc: { ko: '심연 보상 +15%.', ja: '深淵報酬+15%。' },
  },
];

export const RESEARCH_BY_ID = Object.fromEntries(RESEARCH.map((r) => [r.id, r]));

/** 완료한 연구의 효과 합계 */
export function researchAgg(state) {
  const v = (state && state.v4) || {};
  const done = (v.research && v.research.nodes) || {};
  const out = {
    dispatch: 0, policy: 0, staffCap: 0, market: 0, sentiment: 0, storeCap: 0,
    army: 0, adv: 0, siege: 0, upkeep: 0, rebel: 0, abyssFloor: 0,
    skill: 0, potion: 0, relicSlot: 0, bond: 0, awaken: 0, abyssReward: 0,
    income: 0, power: 0, done: 0,
  };
  for (const node of RESEARCH) {
    if (!done[node.id]) continue;
    out.done += 1;
    for (const k of Object.keys(node.eff)) out[k] = (out[k] || 0) + node.eff[k];
  }
  return out;
}

/** 다음 노드 — 계열 안에서 앞 노드를 끝내야 다음이 열린다 */
export function lineNodes(line) {
  return RESEARCH.filter((r) => r.line === line).sort((a, b) => a.tier - b.tier);
}
