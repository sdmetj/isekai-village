#!/usr/bin/env python3
"""make_pads.py — 발판 레이어(map_pads_{stage}.webp)를 생성한다.

배경 아트 위·건물 아래에 깔리는 960×1440 투명 레이어.
v4.2.0: 배경을 새 디오라마 아트(빈 광장)로 갈아 끼우면서, 8개 발판을 배경에
'이미 그려져 있던 흙 빈터'에 맞추는 대신 발판 레이어가 직접 **돌로 깐 건축 터**를
그린다. 좌표(map_plots.js PADS)와 그림이 1:1이라 건물이 땅에 딱 붙는다.

 · top face  : 큰 판석을 깐 사각 터(원근에 맞춰 앞면이 살짝 보인다)
 · curb      : 테두리 석재 테 + 위쪽 하이라이트
 · moss/flower: 모서리의 이끼·들꽃 — 광장 위 터라는 느낌
 · shadow    : 접지 그림자를 발판에 한 번만 베이크(CSS drop-shadow 없음)

2배로 그린 뒤 줄여 393px 화면에서도 계단이 보이지 않게 한다.

사용: python3 tools/make_pads.py [--check]
"""
import os
import random
import sys

from PIL import Image, ImageDraw, ImageFilter

import mapdata

ROOT = mapdata.ROOT
SS = 2  # 슈퍼샘플
ART_W, ART_H = 960, 1680
STAGES = ('base', 'wall', 'castle')

# 팔레트 — 배경의 밝은 크림色 돌길과 구분되게 한 톤 가라앉힌 회갈색 판석
STONE_BASE = (188, 178, 155)
STONE_TILE = [(201, 191, 169), (180, 170, 149), (191, 181, 159), (172, 162, 142)]
STONE_JOINT = (126, 114, 92)
STONE_TOP_EDGE = (248, 240, 218)
STONE_FRONT = (152, 140, 118)
STONE_FRONT_DARK = (118, 108, 88)
MOSS = [(96, 143, 78), (118, 162, 88), (82, 126, 68)]
FLOWER = [(232, 158, 186), (250, 244, 236), (236, 196, 120)]


def rr(d, box, r, fill):
    d.rounded_rectangle([int(v) for v in box], radius=int(r), fill=fill)


def draw_pad(layer, pad, rnd):
    x, y, w, h = pad['box']
    x, y, w, h = x * SS, y * SS, w * SS, h * SS
    cx = x + w / 2
    cap = h * 0.24              # 앞면(단차) 높이
    top_h = h - cap
    pad_r = min(w, top_h) * 0.09

    # ① 접지 그림자 — 터 둘레로 퍼지는 부드러운 어둠
    sh = Image.new('RGBA', layer.size, (0, 0, 0, 0))
    dsh = ImageDraw.Draw(sh)
    dsh.ellipse([cx - w * 0.54, y + top_h * 0.45, cx + w * 0.54, y + h + h * 0.10],
                fill=(24, 18, 10, 150))
    sh = sh.filter(ImageFilter.GaussianBlur(9 * SS))
    layer.alpha_composite(sh)

    # ② 앞면 — 아래로 갈수록 어두운 석재 단차
    front = Image.new('RGBA', layer.size, (0, 0, 0, 0))
    df = ImageDraw.Draw(front)
    rr(df, (x + w * 0.02, y + top_h - cap * 0.35, x + w * 0.98, y + h), pad_r,
       STONE_FRONT + (255,))
    rr(df, (x + w * 0.02, y + top_h - cap * 0.35, x + w * 0.98, y + h * 0.93), pad_r,
       STONE_FRONT_DARK + (110,))
    # 앞면 세로 이음선
    for i in range(1, 6):
        fx = x + w * (0.06 + i * 0.155)
        df.line([(fx, y + top_h), (fx, y + h - cap * 0.15)], fill=(70, 61, 46, 90),
                width=max(1, int(SS)))
    layer.alpha_composite(front)

    # ③ 윗면 — 판석 타일
    top = Image.new('RGBA', layer.size, (0, 0, 0, 0))
    dt = ImageDraw.Draw(top)
    rr(dt, (x, y, x + w, y + top_h + cap * 0.30), pad_r, STONE_BASE + (255,))
    cols = 4
    rows = 3
    tile_w = w / cols
    tile_h = top_h / rows
    for r in range(rows):
        for c in range(cols):
            tx = x + c * tile_w
            ty = y + r * tile_h
            col = STONE_TILE[rnd.randrange(len(STONE_TILE))]
            inset = 1.2 * SS
            dt.rounded_rectangle([tx + inset, ty + inset, tx + tile_w - inset, ty + tile_h - inset],
                                 radius=int(1.6 * SS), fill=col + (255,))
            # 판석 위 미세 하이라이트
            dt.line([(tx + 3 * SS, ty + 3 * SS), (tx + tile_w - 3 * SS, ty + 3 * SS)],
                    fill=(236, 226, 202, 60), width=max(1, int(SS)))
    # 이음선
    for r in range(1, rows):
        ty = y + r * tile_h
        dt.line([(x + 2, ty), (x + w - 2, ty)], fill=STONE_JOINT + (170,), width=max(1, int(SS * 1.2)))
    for c in range(1, cols):
        tx = x + c * tile_w
        dt.line([(tx, y + 2), (tx, y + top_h + cap * 0.2)], fill=STONE_JOINT + (120,), width=max(1, int(SS)))
    layer.alpha_composite(top)

    # ④ 테두리 — 석재 커브 + 위쪽 하이라이트
    rim = Image.new('RGBA', layer.size, (0, 0, 0, 0))
    dr = ImageDraw.Draw(rim)
    dr.rounded_rectangle([x, y, x + w, y + top_h + cap * 0.30], radius=int(pad_r),
                         outline=STONE_JOINT + (235,), width=int(2.6 * SS))
    dr.rounded_rectangle([x + 2 * SS, y + 2 * SS, x + w - 2 * SS, y + top_h + cap * 0.30 - 2 * SS],
                         radius=int(pad_r), outline=STONE_TOP_EDGE + (150,), width=max(1, int(SS)))
    layer.alpha_composite(rim)

    # ⑤ 가장자리 들꽃·이끼 — 딱딱한 사각형을 풀어 준다
    det = Image.new('RGBA', layer.size, (0, 0, 0, 0))
    dd = ImageDraw.Draw(det)
    for corner in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        bx = x + (0 if corner[0] < 0 else w)
        by = y + (0 if corner[1] < 0 else top_h)
        for _ in range(rnd.randint(3, 6)):
            px = bx + corner[0] * rnd.uniform(-4, 16) * SS
            py = by + corner[1] * rnd.uniform(-4, 12) * SS
            rad = rnd.uniform(3, 7) * SS
            c = MOSS[rnd.randrange(len(MOSS))]
            dd.ellipse([px - rad, py - rad * 0.75, px + rad, py + rad * 0.75], fill=c + (200,))
        for _ in range(rnd.randint(2, 4)):
            px = bx + corner[0] * rnd.uniform(2, 14) * SS
            py = by + corner[1] * rnd.uniform(2, 12) * SS
            rad = rnd.uniform(1.4, 2.4) * SS
            c = FLOWER[rnd.randrange(len(FLOWER))]
            dd.ellipse([px - rad, py - rad, px + rad, py + rad], fill=c + (235,))
    # 아래 앞면 앞쪽으로 흙빛 그라데이션
    g = Image.new('RGBA', layer.size, (0, 0, 0, 0))
    dg = ImageDraw.Draw(g)
    dg.rectangle([x + w * 0.05, y + h - 3 * SS, x + w * 0.95, y + h], fill=(96, 82, 56, 70))
    g = g.filter(ImageFilter.GaussianBlur(3 * SS))
    det.alpha_composite(g)
    layer.alpha_composite(det)


def build(stage):
    d = mapdata.load()
    src = os.path.join(ROOT, 'assets', 'map', f'map_{stage}.webp')
    if not os.path.exists(src):
        raise SystemExit(f'배경이 없습니다: {src}')
    layer = Image.new('RGBA', (ART_W * SS, ART_H * SS), (0, 0, 0, 0))
    rnd = random.Random(hash(stage) & 0xFFFF)
    for pad in d['pads'][stage]:
        draw_pad(layer, pad, rnd)
    layer = layer.resize((ART_W, ART_H), Image.LANCZOS)
    out = os.path.join(ROOT, 'assets', 'map', f'map_pads_{stage}.webp')
    layer.save(out, 'WEBP', quality=92, method=6)
    print(f'{stage}: {out}')


def coverage():
    """발판마다 레이어가 실제로 칠해졌는지 (QA용)"""
    import numpy as np
    d = mapdata.load()
    bad = []
    for st in STAGES:
        p = os.path.join(ROOT, 'assets', 'map', f'map_pads_{st}.webp')
        if not os.path.exists(p):
            bad.append((st, '-', '레이어 없음'))
            continue
        a = np.asarray(Image.open(p).convert('RGBA'))[:, :, 3]
        for pad in d['pads'][st]:
            x, y, w, h = pad['box']
            sub = a[y:y + h, x:x + w]
            cov = float((sub > 8).mean())
            if cov < 0.55:
                bad.append((st, pad['id'], f'{cov:.0%}'))
    if bad:
        print('✗ make_pads --check:', bad)
        return 1
    print('✓ make_pads --check: 발판 레이어가 전 발판을 덮음')
    return 0


def main():
    if '--check' in sys.argv:
        return coverage()
    for st in STAGES:
        build(st)
    return 0


if __name__ == '__main__':
    sys.exit(main())
