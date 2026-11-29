#!/usr/bin/env python3
"""이세계 영지 — 치비 30인 규격 통일 빌더.

원본(assets_raw/chibi_<id>.png)에서
  1) 가장자리 flood fill로만 배경을 지운다 (닫힌 흰 구멍 제거 금지 → 얼굴·피부·눈이 뚫리지 않음)
  2) 발끝·정수리 기준으로 '몸 높이'를 재서 30인 모두 같은 몸 높이(60)로 맞춘다
     (창·창끝 같은 얇은 소품은 정수리 측정에서 제외)
  3) 60×68 논리 캔버스 가로 중앙·발끝 기준선 정렬 + 발밑 도트 그림자
  4) 공용 팔레트 양자화 + 정수배(×4) NEAREST 확대 → 240×272 무손실 WebP

사용: python3 tools/chibi_build.py [id ...]
      python3 tools/chibi_build.py --sheet out.png
"""
from __future__ import annotations

import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT.parent / "assets_raw"
OUT = ROOT / "assets" / "chibi"
PALETTE_PATH = ROOT / "tools" / "pixel_palette.png"

CANVAS_W = 60           # 논리 캔버스 (×4 = 240)
CANVAS_H = 68           # 논리 캔버스 (×4 = 272)
BODY_H = 60             # 30인 공통 몸 높이
BASELINE = 65           # 발끝이 놓이는 행 (0-index)
FACTOR = 4

# 재생성본이 있는 동료 (v2 원본 우선)
V2 = {'chloe', 'hina', 'lize', 'nadia', 'rosetta', 'sela', 'solsol', 'yuri', 'astrea', 'ruta',
      'kaya', 'rowen', 'iseul', 'eunha', 'mio'}

ORDER = [
    'ria', 'tomi', 'sera', 'doti', 'mio', 'yena', 'solsol', 'hina', 'moka', 'ruta',
    'kaya', 'luna', 'bell', 'greta', 'arin', 'noa', 'eunha', 'chloe', 'yuri', 'nadia',
    'sela', 'seraphine', 'rowen', 'iseul', 'adel', 'rosetta', 'aria', 'lize', 'kanna', 'astrea',
] + [f'n{i:02d}' for i in range(1, 71)]   # 4B: 100명 전원

sys.path.insert(0, str(Path(__file__).resolve().parent))
from pixelize import load_palette, quantize, bleed_colors  # noqa: E402


def source_path(fid: str) -> Path:
    for cand in (RAW / f'chibi_{fid}_v4.png', RAW / f'chibi_{fid}_v3.png', RAW / f'chibi_{fid}_v2.png'):
        if cand.exists():
            return cand
    return RAW / f'chibi_{fid}.png'


def cutout(path: Path, tol: int = 26) -> np.ndarray:
    """가장자리에서 이어진 흰 배경만 투명으로. 닫힌 흰 영역(얼굴·피부·앞치마)은 그대로 둔다."""
    im = cv2.imread(str(path), cv2.IMREAD_UNCHANGED)
    if im is None:
        raise SystemExit(f'missing raw: {path}')
    if im.shape[2] == 4:
        rgb = im[:, :, :3][:, :, ::-1].copy()      # BGR → RGB
    else:
        rgb = im[:, :, ::-1].copy()
    b, g, r = rgb[:, :, 2].astype(int), rgb[:, :, 1].astype(int), rgb[:, :, 0].astype(int)
    mn = np.minimum(np.minimum(r, g), b)
    mx = np.maximum(np.maximum(r, g), b)
    near = ((mn >= 255 - tol) & ((mx - mn) <= tol)).astype(np.uint8)
    h, w = near.shape
    flood = near.copy()
    mask = np.zeros((h + 2, w + 2), np.uint8)
    for seed in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1),
                 (w // 2, 0), (w // 2, h - 1), (0, h // 2), (w - 1, h // 2)]:
        if flood[seed[1], seed[0]] == 1:
            cv2.floodFill(flood, mask, seed, 2)
    fg = flood != 2
    rgba = np.dstack([rgb, (fg * 255).astype(np.uint8)])
    return rgba


def body_span(fg: np.ndarray) -> tuple[int, int]:
    """소품을 뺀 '몸'의 위·아래 행. 정수리는 폭 25%, 발끝은 폭 8% 기준."""
    widths = fg.sum(1)
    maxw = int(widths.max())
    top = int(np.where(widths > maxw * 0.25)[0].min())
    bot = int(np.where(widths > maxw * 0.08)[0].max())
    return top, bot


def build(fid: str) -> dict:
    rgba = cutout(source_path(fid))
    fg = rgba[:, :, 3] > 0
    ys, xs = np.nonzero(fg)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    crop = rgba[y0:y1, x0:x1]
    fgc = crop[:, :, 3] > 0
    top, bot = body_span(fgc)
    body_h = bot - top + 1
    total_h = crop.shape[0]
    total_w = crop.shape[1]

    k = BODY_H / body_h
    k = min(k, (CANVAS_W - 2) / total_w)          # 가로가 캔버스를 넘지 않게
    k = min(k, (BASELINE + 1) / total_h)          # 정수리~발끝(소품 포함)이 위로 넘치지 않게
    w = max(1, round(total_w * k))
    h = max(1, round(total_h * k))

    im = Image.fromarray(crop, 'RGBA')
    im = bleed_colors(im)
    small = im.resize((w, h), Image.Resampling.BOX)
    rgb = quantize(small.convert('RGB'), load_palette())
    alpha = np.array(small.getchannel('A'))
    alpha = np.where(alpha >= 120, 255, 0).astype(np.uint8)
    logical = rgb.convert('RGBA')
    logical.putalpha(Image.fromarray(alpha, 'L'))
    spr = np.array(logical)

    # 발끝을 기준선에 맞춰 붙인다
    foot = round(bot * k)
    py = BASELINE - foot
    px = (CANVAS_W - w) // 2
    canvas = Image.new('RGBA', (CANVAS_W, CANVAS_H), (0, 0, 0, 0))
    canvas.alpha_composite(Image.fromarray(spr, 'RGBA'), (max(0, px), max(0, py)))

    # 발밑 그림자 (도트 타원) — 발이 없는 칸(다리 사이)에는 깔지 않는다:
    # 그림자가 다리 사이를 막으면 그 틈이 '구멍'으로 잡혀 chibi_check가 실패한다.
    a = np.array(canvas)
    cx = CANVAS_W / 2
    rx = max(4.0, min(w * 0.46, 20.0))
    ry = 1.6
    cy = BASELINE + 1.1
    fgm = a[:, :, 3] > 0
    feet = fgm[max(0, BASELINE - 8):BASELINE + 1].any(0)
    allowed = np.zeros(CANVAS_W, bool)
    for x in np.where(feet)[0]:
        allowed[max(0, x - 2):min(CANVAS_W, x + 3)] = True
    if not allowed.any():
        allowed[:] = True
    gg = ImageDraw.Draw(canvas)
    for yy in range(BASELINE + 1, CANVAS_H):
        t = (yy - cy) / ry
        if abs(t) > 1:
            continue
        half = rx * (1 - t * t) ** 0.5
        for xx in range(max(0, int(round(cx - half))), min(CANVAS_W, int(round(cx + half)) + 1)):
            if allowed[xx]:
                gg.point((xx, yy), fill=(26, 32, 28, 96))
    a2 = np.array(canvas)
    body = a2[:, :, 3] > 0
    sh = (a2[:, :, 3] > 0) & (a2[:, :, 3] < 255)
    a2[sh, 3] = 255
    # 그림자 아래 깔린 부분은 살짝 눌러 접지감
    yy, xx = np.mgrid[0:CANVAS_H, 0:CANVAS_W]
    d = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2
    press = body & (d <= 1.0)
    a2[press, :3] = (a2[press, :3].astype(np.float32) * 0.9).astype(np.uint8)
    canvas = Image.fromarray(a2, 'RGBA')

    big = canvas.resize((CANVAS_W * FACTOR, CANVAS_H * FACTOR), Image.Resampling.NEAREST)
    OUT.mkdir(parents=True, exist_ok=True)
    dst = OUT / f'{fid}.webp'
    big.save(dst, lossless=True, quality=100, method=6)
    return {'id': fid, 'body': [w, h], 'foot': py + foot, 'file': list(big.size), 'out': str(dst)}


def sheet(path: str) -> None:
    cols, rows = 6, 5
    cw, ch = CANVAS_W * FACTOR, CANVAS_H * FACTOR
    gap, pad, label_h = 12, 18, 20
    W = pad * 2 + cols * cw + (cols - 1) * gap
    H = pad * 2 + rows * (ch + label_h) + (rows - 1) * gap
    sheet_im = Image.new('RGB', (W, H), (22, 25, 33))
    d = ImageDraw.Draw(sheet_im)
    for i, fid in enumerate(ORDER):
        cx = i % cols
        cy = i // cols
        x = pad + cx * (cw + gap)
        y = pad + cy * (ch + label_h + gap)
        img = Image.open(OUT / f'{fid}.webp').convert('RGBA')
        sheet_im.paste(img, (x, y), img)
        d.text((x + 2, y + ch + 3), f'{fid} ({img.width}x{img.height})', fill=(232, 226, 210))
    sheet_im.save(path)


if __name__ == '__main__':
    args = sys.argv[1:]
    if args[:1] == ['--sheet']:
        sheet(args[1])
        print('sheet', args[1])
    else:
        ids = args or ORDER
        res = [build(fid) for fid in ids]
        for r in res:
            print('OK', r['id'], r['body'], r['out'])
