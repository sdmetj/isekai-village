#!/usr/bin/env python3
"""ld_check.py — 동료 LD 일러스트 규격 검사 (V4 4B, §5.5)

검사
 ① 파일이 있는가 (로스터 전원)
 ② 캔버스 1152×768 (3:2)
 ③ 용량 ≤ 90KB
 ④ 얼굴이 상단 45% 안 — 위쪽 띠의 피부색 비율 ≥ 0.8%
 ⑤ 인물 1명 — 화면 전체 피부 비율 0.8~40% (군중·빈 화면 배제)
 ⑥ 배경이 있는가 (테두리 영역의 색 분산)

사용: python3 tools/ld_check.py [--json] [--new]
  --new  n* 동료만 본다(4B 배치 검사)
"""
from __future__ import annotations

import argparse
import glob
import json
import os
import re
import sys

import cv2
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHARS = os.path.join(ROOT, 'assets', 'chars')
DATA = os.path.join(ROOT, 'js', 'data', 'fellows.js')

W, H = 1152, 768
MAX_BYTES = 90 * 1024


def roster():
    src = open(DATA, encoding='utf-8').read()
    return re.findall(r"id: '(\w+)'", src)


def skin_mask(rgb: np.ndarray) -> np.ndarray:
    r = rgb[:, :, 0].astype(int)
    g = rgb[:, :, 1].astype(int)
    b = rgb[:, :, 2].astype(int)
    mx = np.maximum(np.maximum(r, g), b)
    mn = np.minimum(np.minimum(r, g), b)
    return (r > 150) & (r > g + 12) & (g > b) & ((mx - mn) > 18) & (r < 252)


def check(fid: str) -> list[str]:
    p = os.path.join(CHARS, f'{fid}.webp')
    out = []
    if not os.path.exists(p):
        return [f'{fid}: 파일 없음']
    size = os.path.getsize(p)
    if size > MAX_BYTES:
        out.append(f'{fid}: {size // 1024}KB > 90KB')
    im = Image.open(p).convert('RGB')
    if im.size != (W, H):
        out.append(f'{fid}: 캔버스 {im.size[0]}×{im.size[1]} (1152×768)')
        im = im.resize((W, H))
    a = np.asarray(im)
    sk = skin_mask(a)
    frac = sk.mean()
    upper = sk[: int(H * 0.45)].mean()
    if not (0.008 <= frac <= 0.40):
        out.append(f'{fid}: 피부 면적 {frac * 100:.1f}% (0.8~40%)')
    if upper < 0.008:
        out.append(f'{fid}: 상단 45%에 얼굴이 없음 (피부 {upper * 100:.2f}%)')
    # 배경 — 위·아래 띠의 색 분산이 거의 0이면 단색 배경
    band = np.concatenate([a[0:60].reshape(-1, 3), a[-60:].reshape(-1, 3)])
    if float(band.std(0).mean()) < 4.0:
        out.append(f'{fid}: 배경이 단색 (std {band.std(0).mean():.1f})')
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--json', action='store_true')
    ap.add_argument('--new', action='store_true')
    ap.add_argument('--verbose', action='store_true')
    a = ap.parse_args()
    ids = roster()
    if a.new:
        ids = [i for i in ids if i.startswith('n') and i[1:].isdigit()]
    findings, warns = [], []
    strict = set(i for i in ids if i.startswith('n') and i[1:].isdigit())
    for fid in ids:
        for f in check(fid):
            (findings if fid in strict else warns).append(f)
    if a.json:
        print(json.dumps({'ok': not findings, 'count': len(ids), 'warnings': len(warns), 'findings': findings}, ensure_ascii=False, indent=2))
    if warns:
        print(f'⚠ 기존 30장 경고 {len(warns)}건 (v3.2 원본 유지 — 배포 차단 아님)')
        if a.verbose:
            for w in warns:
                print('  ' + w)
    if findings:
        print(f'✗ ld_check: {len(findings)}건 ({len(ids)}장)')
        for f in findings:
            print('  ' + f)
        return 1
    print(f'✓ ld_check: {len(ids)}장 — 1152×768 · ≤90KB · 얼굴 상단 45% · 인물 1명 · 배경 있음')
    return 0


if __name__ == '__main__':
    sys.exit(main())
