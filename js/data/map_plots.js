// 지도 좌표계 (V4 Phase 4A)
// 화면 %가 아니라 '아트 픽셀(960×1440)'로 말한다. px→% 변환은 ui/map.js 한 곳에서만 한다.
//
// PADS  : 건물이 서는 땅 8개(단계별). box=[x0,y0,w,h], foot=[발판 앞끝 x, 발판 앞끝 y]
//         v4.2.0 — 새 디오라마 배경(빈 광장)에서는 배경에 빈터가 없으므로 8개 전부
//         'stone' 이다. 발판 레이어(make_pads.py)가 이 box 그대로 판석 터를 그리므로
//         그림과 좌표가 1:1로 맞물린다.
// SLOTS : 단계별 발판 배정(건물 8채 ↔ 발판 8개, 중복 없음)
// BUILDING_ART_W : 건물 그림의 아트 픽셀 폭 (발판 폭을 넘지 않게)
// ART   : 원본 캔버스 크기

export const MAP_ART = { w: 960, h: 1680 };

/** 세 단계 모두 같은 터를 쓴다 — 광장 배치가 같고, 단계 차이는 하늘·성벽·성으로 난다 */
export const PADS = {
  base: [
    { id: 'a', kind: 'stone', box: [165, 795, 210, 125], foot: [270, 912] },
    { id: 'b', kind: 'stone', box: [585, 795, 210, 125], foot: [690, 912] },
    { id: 'c', kind: 'stone', box: [150, 952, 200, 120], foot: [250, 1064] },
    { id: 'd', kind: 'stone', box: [610, 952, 200, 120], foot: [710, 1064] },
    { id: 'e', kind: 'stone', box: [150, 1140, 215, 140], foot: [257, 1272] },
    { id: 'f', kind: 'stone', box: [595, 1140, 215, 140], foot: [702, 1272] },
    { id: 'g', kind: 'stone', box: [230, 1340, 215, 150], foot: [337, 1482] },
    { id: 'h', kind: 'stone', box: [515, 1340, 215, 150], foot: [622, 1482] },
  ],
  wall: [
    { id: 'a', kind: 'stone', box: [165, 795, 210, 125], foot: [270, 912] },
    { id: 'b', kind: 'stone', box: [585, 795, 210, 125], foot: [690, 912] },
    { id: 'c', kind: 'stone', box: [150, 952, 200, 120], foot: [250, 1064] },
    { id: 'd', kind: 'stone', box: [610, 952, 200, 120], foot: [710, 1064] },
    { id: 'e', kind: 'stone', box: [150, 1140, 215, 140], foot: [257, 1272] },
    { id: 'f', kind: 'stone', box: [595, 1140, 215, 140], foot: [702, 1272] },
    { id: 'g', kind: 'stone', box: [230, 1340, 215, 150], foot: [337, 1482] },
    { id: 'h', kind: 'stone', box: [515, 1340, 215, 150], foot: [622, 1482] },
  ],
  castle: [
    { id: 'a', kind: 'stone', box: [165, 795, 210, 125], foot: [270, 912] },
    { id: 'b', kind: 'stone', box: [585, 795, 210, 125], foot: [690, 912] },
    { id: 'c', kind: 'stone', box: [150, 952, 200, 120], foot: [250, 1064] },
    { id: 'd', kind: 'stone', box: [610, 952, 200, 120], foot: [710, 1064] },
    { id: 'e', kind: 'stone', box: [150, 1140, 215, 140], foot: [257, 1272] },
    { id: 'f', kind: 'stone', box: [595, 1140, 215, 140], foot: [702, 1272] },
    { id: 'g', kind: 'stone', box: [230, 1340, 215, 150], foot: [337, 1482] },
    { id: 'h', kind: 'stone', box: [515, 1340, 215, 150], foot: [622, 1482] },
  ],
};

/** 단계별 건물 → 발판 배정 (8채 전부, 중복 없음) */
export const SLOTS = {
  base: { inn: 'a', forge: 'b', weaver: 'c', onsen: 'd', guild: 'e', herbal: 'f', magic: 'g', bakery: 'h' },
  wall: { inn: 'a', forge: 'b', weaver: 'c', onsen: 'd', guild: 'e', herbal: 'f', magic: 'g', bakery: 'h' },
  castle: { inn: 'a', forge: 'b', weaver: 'c', onsen: 'd', guild: 'e', herbal: 'f', magic: 'g', bakery: 'h' },
};

/** 건물 그림 폭(아트 픽셀). 발판 폭 × 1.05 를 넘으면 plot_check가 막는다. */
export const BUILDING_ART_W = {
  inn: 205, forge: 195, herbal: 175, magic: 185, guild: 205, onsen: 190, bakery: 200, weaver: 165,
};

/** 단계 판정 — 성벽/성 유무로 세 배경 중 하나 */
export function stageOf(state) {
  if (state.domain.castle) return 'castle';
  if (state.domain.wall) return 'wall';
  return 'base';
}

export function padsOf(stage) { return PADS[stage] || PADS.base; }
export function slotOf(stage, id) { return (SLOTS[stage] || SLOTS.base)[id]; }
export function padOf(stage, id) {
  const slot = slotOf(stage, id);
  return padsOf(stage).find((p) => p.id === slot) || null;
}
export function padById(stage, padId) { return padsOf(stage).find((p) => p.id === padId) || null; }

/** foot y → z-index (건물·빈터·산책 공용). 앞(아래)일수록 위에 그린다. */
export function zOfFoot(y) { return 100 + Math.round(y / 2); }
/** 화면 % y → z-index (산책하는 치비) */
export function zOfPctY(pctY) { return 100 + Math.round((pctY / 100) * MAP_ART.h / 2); }
