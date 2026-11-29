#!/usr/bin/env python3
"""make_pads.py — 발판 레이어(map_pads_{stage}.webp)를 생성한다.

배경 아트 위·건물 아래에 깔리는 960×1440 투명 레이어.
 · kind 'dirt'  : 배경의 기존 흙 빈터 위에 접지 그림자와 가장자리 음영만 얹는다(그림 유지)
 · kind 'stone' : 돌길 위에 새 석재 발판을 그린다(rim·이음선·이끼·접지 그림자)

그림자는 발판에 한 번만 베이크한다(CSS drop-shadow 제거). 2배로 그린 뒤 줄여
393px 화면에서도 계단이 보이지 않게 한다.

사용: python3 tools/make_pads.py [--check]
"""
import os
import random
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageChops

import mapdata

ROOT = mapdata.ROOT
SS = 2  # 슈퍼샘플
BG = {
    'base': 'assets/map/map_base.webp',
    'wall': 'assets/map/map_wall.webp',
    'castle': 'assets/map/map_castle.webp',
}


def ellipse(d, box, **kw):
    d.ellipse([int(v) for v in box], **kw)


def dirt_pad(layer, pad):
    """기존 흙 빈터: 흙은 그대로 두고 가장자리·접지를 어둡게."""
    x, y, w, h = [v * SS for v in pad['box']]
    cx, cy = x + w / 2, y + h / 2
    # 접지 그림자(발판 앞쪽 절반)
    sh = Image.new('RGBA', layer.size, (0, 0, 0, 0))
    ds = ImageDraw.Draw(sh)
    ellipse(ds, (cx - w * 0.46, cy - h * 0.10, cx + w * 0.46, cy + h * 0.52), fill=(26, 17, 8, 105))
    sh = sh.filter(ImageFilter.GaussianBlur(7 * SS))
    layer.alpha_composite(sh)
    # 가장자리 음영(안쪽으로 어두워지는 링)
    rim = Image.new('RGBA', layer.size, (0, 0, 0, 0))
    dr = ImageDraw.Draw(rim)
    ellipse(dr, (cx - w / 2, cy - h * 0.30, cx + w / 2, cy + h * 0.30), fill=(72, 48, 20, 70))
    inner = Image.new('RGBA', layer.size, (0, 0, 0, 0))
    di = ImageDraw.Draw(inner)
    ellipse(di, (cx - w / 2 + 5 * SS, cy - h * 0.30 + 4 * SS, cx + w / 2 - 5 * SS, cy + h * 0.30 - 2 * SS),
            fill=(255, 255, 255, 255))
    rim = ImageChops.subtract(rim, inner)
    rim = rim.filter(ImageFilter.GaussianBlur(3 * SS))
    layer.alpha_composite(rim)
    # 앞쪽 접점 하이라이트 (흙이 살짝 밝아지는 띠)
    hl = Image.new('RGBA', layer.size, (0, 0, 0, 0))
    dh = ImageDraw.Draw(hl)
    ellipse(dh, (cx - w * 0.34, cy + h * 0.10, cx + w * 0.34, cy + h * 0.34), fill=(255, 236, 190, 16))
    hl = hl.filter(ImageFilter.GaussianBlur(5 * SS))
    layer.alpha_composite(hl)


def _diamond(cx, cy, w, h, dy=0.0):
    """이소메트릭 마름모 꼭짓점 — 좌, 위, 우, 아래"""
    return [(cx - w / 2, cy + dy), (cx, cy - h / 2 + dy), (cx + w / 2, cy + dy), (cx, cy + h / 2 + dy)]


def _inset_diamond(cx, cy, w, h, m, dy=0.0):
    return _diamond(cx, cy, w - 2 * m, h - 2 * m * (h / w), dy)


def stone_pad(layer, pad, rnd):
    x, y, w, h = [v * SS for v in pad['box']]
    cx, cy = x + w / 2, y + h / 2
    wall_h = max(3 * SS, h * 0.13)   # 앞면 단차
    # ① 접지 그림자 — 마름모를 아래로 퍼뜨린다
    sh = Image.new('RGBA', layer.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).polygon(_diamond(cx, cy, w * 1.16, h * 1.12, wall_h * 1.1), fill=(16, 11, 6, 135))
    sh = sh.filter(ImageFilter.GaussianBlur(6 * SS))
    layer.alpha_composite(sh)
    d = ImageDraw.Draw(layer)
    # ② 앞면(단차) — 아래로 밀어 그린 뒤 윗면이 덮는다
    d.polygon(_diamond(cx, cy, w, h, wall_h), fill=(96, 79, 52, 255))
    # ③ 윗면
    d.polygon(_diamond(cx, cy, w, h), fill=(163, 141, 99, 255))
    # ④ 안쪽 판(조금 밝게)
    d.polygon(_inset_diamond(cx, cy, w, h, 3 * SS), fill=(178, 157, 115, 255))
    # ⑤ 이소메트릭 포장선 — 판 안쪽을 작은 마름모 격자로 나눈다
    gx0, gy0, gw, gh = cx, cy, w - 8 * SS, h - 8 * SS
    for k in (-0.5, 0.0, 0.5):
        # 수평 방향 대각선
        ax = gx0 + gw / 2 * k * 2 * 0.5
        d.line([(gx0 - gw / 2 * (1 - abs(k)), gy0 + gh / 2 * k), (gx0 + gw / 2 * (1 - abs(k)), gy0 + gh / 2 * k)],
               fill=(148, 126, 86, 130), width=max(1, SS))
    for k in (-0.5, 0.0, 0.5):
        bx = gx0 + gw / 2 * k * 2 * 0.5
        d.line([(bx, gy0 - gh / 2 * (1 - abs(k))), (bx, gy0 + gh / 2 * (1 - abs(k)))],
               fill=(148, 126, 86, 105), width=max(1, SS))
    # ⑥ 테두리
    d.polygon(_diamond(cx, cy, w, h), outline=(88, 70, 44, 235), width=max(1, SS + 1))
    # ⑦ 이끼·자갈 점
    for _ in range(int(w * 0.7)):
        u, v = rnd.uniform(-1, 1), rnd.uniform(-1, 1)
        if abs(u) + abs(v) > 0.94:
            continue
        px = cx + u * w / 2
        py = cy + v * h / 2
        c = rnd.choice([(108, 118, 66, 170), (93, 103, 56, 150), (196, 178, 138, 140), (146, 124, 84, 150)])
        d.point((px, py), fill=c)


def build(stage, pads, seed=7):
    layer = Image.new('RGBA', (960 * SS, 1440 * SS), (0, 0, 0, 0))
    rnd = random.Random(seed)
    for pad in pads:
        if pad['kind'] == 'dirt':
            dirt_pad(layer, pad)
        else:
            stone_pad(layer, pad, rnd)
    out = layer.resize((960, 1440), Image.LANCZOS)
    path = os.path.join(ROOT, f'assets/map/map_pads_{stage}.webp')
    out.save(path, 'WEBP', quality=88, method=6)
    return path


def preview(stage):
    bg = Image.open(os.path.join(ROOT, BG[stage])).convert('RGBA')
    pads = Image.open(os.path.join(ROOT, f'assets/map/map_pads_{stage}.webp')).convert('RGBA')
    comp = Image.alpha_composite(bg, pads)
    comp.convert('RGB').resize((600, 900), Image.LANCZOS).save(f'/workspace/downloads/preview_pads_{stage}.png')


def main():
    d = mapdata.load()
    for stage, pads in d['pads'].items():
        p = build(stage, pads)
        preview(stage)
        print('생성:', os.path.relpath(p, ROOT))
    return 0


if __name__ == '__main__':
    sys.exit(main())
