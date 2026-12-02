#!/usr/bin/env python3
"""extend_maps.py — 영지 배경(960×1440)을 세로로 늘려 풀스크린(960×1680)으로 만든다.

휴대폰(393×852 = 0.46)에서 2:3 그림을 'contain'하면 위아래가 크게 남는다.
그래서 위(140px)는 하늘, 아래(100px)는 돌바닥을 **거울 반사 + 블러**로 이어 붙여
화면비에 맞는 960×1680 캔버스로 만든다. 좌표계는 map_plots.js의 MAP_ART/PADS가
따르며, 기존 발판 y는 +TOP 만큼 내려간다.
"""
import os

import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets', 'map')
W, H = 960, 1440
TOP, BOTTOM = 140, 100


def band(im, side, size):
    """가장자리 띠를 거울 반사해 이어 붙일 조각을 만든다 (바깥으로 갈수록 흐릿)."""
    if side == 'top':
        strip = im.crop((0, 0, W, size)).transpose(Image.FLIP_TOP_BOTTOM)
        fade = np.linspace(1.0, 0.0, size)[:, None, None]
    else:
        strip = im.crop((0, H - size, W, H)).transpose(Image.FLIP_TOP_BOTTOM)
        fade = np.linspace(0.0, 1.0, size)[:, None, None]
    blurred = strip.filter(ImageFilter.GaussianBlur(9))
    a = np.asarray(strip).astype(np.float32)
    b = np.asarray(blurred).astype(np.float32)
    out = a * fade + b * (1 - fade)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


def extend(stage):
    p = os.path.join(SRC, f'map_{stage}.webp')
    im = Image.open(p).convert('RGB')
    assert im.size == (W, H), im.size
    canvas = Image.new('RGB', (W, H + TOP + BOTTOM))
    canvas.paste(band(im, 'top', TOP), (0, 0))
    canvas.paste(im, (0, TOP))
    canvas.paste(band(im, 'bottom', BOTTOM), (0, TOP + H))
    canvas.save(p, 'WEBP', quality=88, method=6)
    print(stage, canvas.size, os.path.getsize(p) // 1024, 'KB')


if __name__ == '__main__':
    for st in ('base', 'wall', 'castle'):
        extend(st)
