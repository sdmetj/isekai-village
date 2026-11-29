// 지도 좌표계 (V4 Phase 4A)
// 화면 %가 아니라 '아트 픽셀(960×1440)'로 말한다. px→% 변환은 ui/map.js 한 곳에서만 한다.
//
// PADS  : 건물이 서는 땅 8개(단계별). box=[x0,y0,w,h], foot=[발판 앞끝 x, 발판 앞끝 y]
//         kind 'dirt' = 배경 아트의 기존 흙 빈터(plot_probe.py가 검출한 영역을 덮는다)
//         kind 'stone' = 돌길 위에 새로 까는 석재 발판(발판 레이어가 그린다)
// SLOTS : 단계별 발판 배정(건물 8채 ↔ 발판 8개, 중복 없음)
// BUILDING_ART_W : 건물 그림의 아트 픽셀 폭 (발판 폭을 넘지 않게)
// ART   : 원본 캔버스 크기

export const MAP_ART = { w: 960, h: 1440 };

export const PADS = {
  base: [
    { id: 'a', kind: 'dirt', box: [55, 552, 205, 148], foot: [157, 700] },
    { id: 'b', kind: 'dirt', box: [718, 548, 205, 142], foot: [820, 690] },
    { id: 'c', kind: 'dirt', box: [315, 480, 165, 95], foot: [397, 575] },
    { id: 'd', kind: 'dirt', box: [60, 938, 278, 222], foot: [199, 1160] },
    { id: 'e', kind: 'dirt', box: [643, 918, 292, 217], foot: [789, 1135] },
    { id: 'f', kind: 'stone', box: [30, 718, 195, 100], foot: [127, 818] },
    { id: 'g', kind: 'stone', box: [675, 712, 195, 100], foot: [772, 812] },
    { id: 'h', kind: 'stone', box: [385, 900, 200, 105], foot: [485, 1005] },
  ],
  wall: [
    { id: 'a', kind: 'stone', box: [45, 470, 220, 170], foot: [155, 640] },
    { id: 'b', kind: 'stone', box: [690, 460, 240, 170], foot: [810, 630] },
    { id: 'c', kind: 'stone', box: [385, 1180, 175, 105], foot: [472, 1285] },
    { id: 'd', kind: 'dirt', box: [45, 915, 290, 225], foot: [190, 1140] },
    { id: 'e', kind: 'dirt', box: [640, 895, 300, 225], foot: [790, 1120] },
    { id: 'f', kind: 'stone', box: [30, 700, 195, 100], foot: [127, 800] },
    { id: 'g', kind: 'stone', box: [680, 690, 195, 100], foot: [777, 790] },
    { id: 'h', kind: 'stone', box: [385, 860, 200, 105], foot: [485, 965] },
  ],
  castle: [
    { id: 'a', kind: 'dirt', box: [50, 690, 240, 150], foot: [170, 840] },
    { id: 'b', kind: 'dirt', box: [700, 705, 235, 140], foot: [817, 845] },
    { id: 'c', kind: 'stone', box: [350, 700, 175, 105], foot: [437, 805] },
    { id: 'd', kind: 'dirt', box: [45, 1050, 290, 210], foot: [190, 1260] },
    { id: 'e', kind: 'dirt', box: [640, 1040, 300, 220], foot: [790, 1260] },
    { id: 'f', kind: 'stone', box: [30, 860, 195, 100], foot: [127, 960] },
    { id: 'g', kind: 'stone', box: [680, 855, 195, 100], foot: [777, 955] },
    { id: 'h', kind: 'stone', box: [385, 1050, 200, 105], foot: [485, 1155] },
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
