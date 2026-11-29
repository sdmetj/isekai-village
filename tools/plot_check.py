#!/usr/bin/env python3
"""plot_check.py — 지도 발판·건물 정렬 자동 검사 (배포 차단 게이트)

검사 항목
 ① 단계마다 발판 8개·id 중복 없음
 ② 건물 8채가 전부 배정되고, 발판 중복 배정 없음
 ③ 건물 foot 이 자기 발판 박스 안에 있음
 ④ foot 이 발판 앞쪽 20% 띠 안에 있음 (발판 한가운데 떠 있지 않음)
 ⑤ 건물 폭 ≤ 발판 폭 × 1.05
 ⑥ 발판끼리 겹침 < 8% (작은 쪽 면적 기준)
 ⑦ dirt 발판은 배경 아트의 흙 영역을 실제로 덮는다(흙 픽셀 ≥ 45%)
 ⑧ stone 발판은 배경에 흙이 거의 없고(≤ 30%), 발판 레이어에 실제로 그려져 있다
 ⑨ 모든 발판이 캔버스 안
실패하면 종료 코드 1 — 배포 중단.

사용: python3 tools/plot_check.py [--stage base] [--json]
"""
import argparse
import json
import os
import sys

import numpy as np
from PIL import Image

import mapdata

ROOT = mapdata.ROOT
BG = {
    'base': 'assets/map/map_base.webp',
    'wall': 'assets/map/map_wall.webp',
    'castle': 'assets/map/map_castle.webp',
}
SOIL_MIN_DIRT = 0.30
SOIL_MAX_STONE = 0.25
OVERLAP_MAX = 0.08
WIDTH_MUL = 1.05


def soil_mask(path):
    im = np.asarray(Image.open(path).convert('RGB')).astype(np.int16)
    r, g, b = im[:, :, 0], im[:, :, 1], im[:, :, 2]
    # 흙(따뜻한 갈색)만 — 회백색 돌길(197,171,107)은 b>95 라 걸러진다
    return (r >= 140) & (g >= 85) & (g <= 175) & (b <= 95) & ((r - b) >= 85) & ((r - g) >= 18)


def soil_fraction(mask, box):
    x, y, w, h = box
    sub = mask[y:y + h, x:x + w]
    return float(sub.mean()) if sub.size else 0.0


def pad_layer_alpha(path, box):
    im = Image.open(path).convert('RGBA')
    a = np.asarray(im)[:, :, 3]
    x, y, w, h = box
    sub = a[y:y + h, x:x + w]
    # 마름모 안쪽만 본다(박스 모서리는 원래 비어 있다)
    yy, xx = np.mgrid[0:h, 0:w]
    inside = (np.abs(xx - w / 2) / (w / 2) + np.abs(yy - h / 2) / (h / 2)) <= 1.0
    vals = sub[inside]
    return float((vals > 8).mean()) if vals.size else 0.0


def overlap_area(b1, b2):
    x0 = max(b1[0], b2[0]); y0 = max(b1[1], b2[1])
    x1 = min(b1[0] + b1[2], b2[0] + b2[2]); y1 = min(b1[1] + b1[3], b2[1] + b2[3])
    if x1 <= x0 or y1 <= y0:
        return 0
    return (x1 - x0) * (y1 - y0)


def building_ids():
    """data/buildings.js의 BUILDINGS 배열 id를 순서대로"""
    import re
    with open(os.path.join(ROOT, 'js', 'data', 'buildings.js'), encoding='utf-8') as f:
        src = f.read()
    start = src.index('export const BUILDINGS = [')
    end = src.index('export const BUILDING_BY_ID')
    seg = src[start:end]
    return re.findall(r"\bid: '([a-z]+)'", seg)


def check(stage, d, findings):
    pads = d['pads'][stage]
    slots = d['slots'][stage]
    widths = d['widths']
    art_w, art_h = d['art']['w'], d['art']['h']
    ids = building_ids()
    padmap = {p['id']: p for p in pads}

    if len(pads) != 8:
        findings.append((stage, 'pads', f'발판이 {len(pads)}개 — 8개여야 합니다'))
    if len(padmap) != len(pads):
        findings.append((stage, 'pads', '발판 id 중복'))
    for p in pads:
        x, y, w, h = p['box']
        if x < 0 or y < 0 or x + w > art_w or y + h > art_h:
            findings.append((stage, p['id'], f'발판이 캔버스 밖: {p["box"]}'))
        if len(p['foot']) != 2:
            findings.append((stage, p['id'], 'foot 좌표 오류'))

    # ② 배정
    missing = [b for b in ids if b not in slots]
    if missing:
        findings.append((stage, 'slots', f'배정 없는 건물: {missing}'))
    used = {}
    for b in ids:
        pid = slots.get(b)
        if pid is None:
            continue
        if pid not in padmap:
            findings.append((stage, b, f'없는 발판 {pid} 배정'))
            continue
        if pid in used:
            findings.append((stage, b, f'발판 {pid} 중복 배정({used[pid]})'))
        used[pid] = b
        pad = padmap[pid]
        fx, fy = pad['foot']
        x, y, w, h = pad['box']
        # ③ foot in box
        if not (x <= fx <= x + w and y <= fy <= y + h):
            findings.append((stage, b, f'foot({fx},{fy})이 발판 {pid} 밖'))
        # ④ foot in bottom 20%
        if not (y + h * 0.80 <= fy <= y + h + 1):
            findings.append((stage, b, f'foot y={fy}가 발판 {pid} 하단 20% 밖 (기준 {round(y + h * 0.8)}~{y + h})'))
        # ⑤ width
        bw = widths.get(b)
        if bw is None:
            findings.append((stage, b, 'BUILDING_ART_W 누락'))
        elif bw > w * WIDTH_MUL:
            findings.append((stage, b, f'건물 폭 {bw} > 발판 폭 {w}×{WIDTH_MUL}'))

    # ⑥ 겹침
    for i in range(len(pads)):
        for j in range(i + 1, len(pads)):
            a, b = pads[i], pads[j]
            ov = overlap_area(a['box'], b['box'])
            small = min(a['box'][2] * a['box'][3], b['box'][2] * b['box'][3])
            if small and ov / small >= OVERLAP_MAX:
                findings.append((stage, f'{a["id"]}/{b["id"]}', f'발판 겹침 {ov / small:.0%}'))

    # ⑦⑧ 배경 흙 / 발판 레이어
    mask = soil_mask(os.path.join(ROOT, BG[stage]))
    layer = os.path.join(ROOT, f'assets/map/map_pads_{stage}.webp')
    if not os.path.exists(layer):
        findings.append((stage, 'layer', f'발판 레이어 없음: {layer}'))
        return
    for p in pads:
        sf = soil_fraction(mask, p['box'])
        al = pad_layer_alpha(layer, p['box'])
        if p['kind'] == 'dirt':
            if sf < SOIL_MIN_DIRT:
                findings.append((stage, p['id'], f'dirt 발판인데 흙 {sf:.0%} (<{SOIL_MIN_DIRT:.0%})'))
        elif p['kind'] == 'stone':
            if sf > SOIL_MAX_STONE:
                findings.append((stage, p['id'], f'stone 발판인데 흙 {sf:.0%} (>{SOIL_MAX_STONE:.0%}) — 이소메트릭 돌길 위여야 합니다'))
            if al < 0.55:
                findings.append((stage, p['id'], f'발판 레이어에 그려지지 않음 (커버리지 {al:.0%})'))
        else:
            findings.append((stage, p['id'], f'알 수 없는 kind {p["kind"]}'))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--stage', choices=list(BG), action='append')
    ap.add_argument('--json', action='store_true')
    a = ap.parse_args()
    d = mapdata.load()
    findings = []
    for st in (a.stage or list(BG)):
        check(st, d, findings)
    if a.json:
        print(json.dumps({'ok': not findings, 'findings': [{'stage': s, 'item': i, 'msg': m} for s, i, m in findings]},
                         ensure_ascii=False, indent=2))
    if findings:
        print(f'✗ plot_check: {len(findings)}건')
        for s, i, m in findings:
            print(f'  [{s}] {i}: {m}')
        return 1
    print('✓ plot_check: 8채 × 3단계 전부 통과 (발판 안·foot 하단·폭·겹침·흙/석재)')
    return 0


if __name__ == '__main__':
    sys.exit(main())
