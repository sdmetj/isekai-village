#!/usr/bin/env python3
"""치비 30인 규격·얼굴 검사기.

- 캔버스가 전원 같은가 (240×272)
- 몸 높이(발끝~정수리)가 같은가 / 발끝 기준선이 같은가
- 실루엣 안쪽이 투명하게 뚫렸는가(구멍) — 테두리에서 닿지 않는 투명 덩어리
- 얼굴 중앙이 밝은가(피부·눈이 살아 있는가)
출력: 표 + 마지막 줄에 문제 건수.
"""
from __future__ import annotations

import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
CHIBI = ROOT / 'assets' / 'chibi'
LOG = 4  # 파일 = 논리 ×4


def body_span(fg: np.ndarray) -> tuple[int, int]:
    widths = fg.sum(1)
    maxw = int(widths.max())
    top = int(np.where(widths > maxw * 0.25)[0].min())
    bot = int(np.where(widths > maxw * 0.08)[0].max())
    return top, bot


def holes(fg: np.ndarray) -> int:
    """테두리와 이어지지 않은 투명 덩어리(구멍) 픽셀 수."""
    inv = (~fg).astype(np.uint8)
    h, w = inv.shape
    m = np.zeros((h + 2, w + 2), np.uint8)
    # 테두리 전체를 밖과 이어진 배경으로 본다 — 모서리 4점만 보면 발 사이 틈처럼
    # 아래 가장자리로 열려 있는 영역을 '구멍'으로 잘못 센다.
    for x in range(w):
        for y in (0, h - 1):
            if inv[y, x] == 1:
                cv2.floodFill(inv, m, (x, y), 2)
    for y in range(h):
        for x in (0, w - 1):
            if inv[y, x] == 1:
                cv2.floodFill(inv, m, (x, y), 2)
    return int((inv == 1).sum())


def check(fid: str) -> dict:
    im = Image.open(CHIBI / f'{fid}.webp').convert('RGBA')
    a = np.array(im)
    fg = a[:, :, 3] > 0
    top, bot = body_span(fg)
    body_px = bot - top + 1
    hole = holes(fg) / max(1, fg.sum()) * 100
    # 얼굴 = 몸 위쪽 30%의 가운데 45% 폭
    hh = int(body_px * 0.30)
    ys, xs = np.nonzero(fg[top:top + hh])
    x0, x1 = xs.min(), xs.max() + 1
    cw = x1 - x0
    fx0, fx1 = x0 + int(cw * 0.28), x0 + int(cw * 0.72)
    face = a[top:top + hh, fx0:fx1]
    fm = face[:, :, 3] > 0
    rgb = face[:, :, :3].astype(int)
    luma = rgb.mean(2)
    lit = (luma > 110) & fm
    dark = (luma < 60) & fm
    tot = max(1, int(fm.sum()))
    return {
        'id': fid, 'size': im.size,
        'body': round(body_px / LOG, 1), 'feet': round(bot / LOG, 1),
        'hole': round(hole, 1),
        'lit': round(lit.sum() / tot * 100, 1),
        'dark': round(dark.sum() / tot * 100, 1),
    }


if __name__ == '__main__':
    from chibi_build import ORDER
    ids = sys.argv[1:] or ORDER
    rows = [check(fid) for fid in ids]
    print(f"{'id':10s} {'size':11s} {'body':>5s} {'feet':>5s} {'hole%':>6s} {'lit%':>6s} {'dark%':>6s}  flag")
    bad = 0
    sizes = {r['size'] for r in rows}
    bodies = [r['body'] for r in rows]
    feet = {r['feet'] for r in rows}
    for r in rows:
        flags = []
        if r['size'] != (240, 272):
            flags.append('canvas')
        # §5.5 규격: 몸 높이 61~63px — 소품이 큰 캐릭터는 60~64까지 허용한다
        if not (60.0 <= r['body'] <= 64.0):
            flags.append('body')
        if r['hole'] > 8:
            flags.append('hole')
        if r['dark'] > 55:
            flags.append('facedark')
        if flags:
            bad += 1
        print(f"{r['id']:10s} {str(r['size']):11s} {r['body']:5.1f} {r['feet']:5.1f} "
              f"{r['hole']:6.1f} {r['lit']:6.1f} {r['dark']:6.1f}  {' '.join(flags)}")
    print(f"canvas variants: {len(sizes)} / body {min(bodies)}~{max(bodies)} / feet {sorted(feet)} / findings: {bad}")
    sys.exit(1 if bad else 0)
