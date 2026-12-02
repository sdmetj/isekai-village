#!/usr/bin/env python3
"""plot_probe.py — 지도 배경에서 '흙 발판' 후보를 자동 검출한다.

배경 아트(960×1440)를 흙색(따뜻한 갈색, 고채도)으로 세그멘테이션하고,
면적이 충분한 연결 성분의 바운딩 박스를 뽑는다. 결과는 `data/map_plots.js`의
PADS 초안 형식으로 출력한다 — 손으로 찍은 좌표는 쓰지 않는다.

사용:
  python3 tools/plot_probe.py                  # 3종 배경 모두
  python3 tools/plot_probe.py --stage base     # 한 종만
  python3 tools/plot_probe.py --json out.json  # 기계용 출력
"""
import argparse
import json
import os
import sys
from collections import deque

from PIL import Image

ART = (960, 1680)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAPS = {
    'base': 'assets/map/map_base.webp',
    'wall': 'assets/map/map_wall.webp',
    'castle': 'assets/map/map_castle.webp',
}
# 흙: 따뜻한 갈색(R-B 큼, B 작음). 돌길(197,171,107)은 B>95 라 걸러진다.
SOIL = dict(rmin=140, rmax=250, gmin=85, gmax=175, bmax=95, rb=85, rg=18)


def is_soil(p):
    r, g, b = p[0], p[1], p[2]
    return (SOIL['rmin'] <= r <= SOIL['rmax'] and SOIL['gmin'] <= g <= SOIL['gmax']
            and b <= SOIL['bmax'] and (r - b) >= SOIL['rb'] and (r - g) >= SOIL['rg'])


def components(mask, w, h, min_area=900):
    seen = bytearray(w * h)
    out = []
    for y in range(h):
        for x in range(w):
            i = y * w + x
            if not mask[i] or seen[i]:
                continue
            q = deque([(x, y)])
            seen[i] = 1
            n = 0
            x0 = x1 = x
            y0 = y1 = y
            while q:
                cx, cy = q.popleft()
                n += 1
                if cx < x0: x0 = cx
                if cx > x1: x1 = cx
                if cy < y0: y0 = cy
                if cy > y1: y1 = cy
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = cx + dx, cy + dy
                    if nx < 0 or ny < 0 or nx >= w or ny >= h:
                        continue
                    j = ny * w + nx
                    if mask[j] and not seen[j]:
                        seen[j] = 1
                        q.append((nx, ny))
            out.append(dict(area=n, box=[x0, y0, x1 - x0 + 1, y1 - y0 + 1]))
    return out


def probe(path, min_area=4500, min_w=95, min_h=50):
    im = Image.open(path).convert('RGB')
    if im.size != ART:
        raise SystemExit(f'{path}: 캔버스가 {im.size} — {ART}이어야 합니다')
    w, h = im.size
    px = im.load()
    mask = bytearray(w * h)
    for y in range(h):
        row = y * w
        for x in range(w):
            if is_soil(px[x, y]):
                mask[row + x] = 1
    allc = components(mask, w, h, min_area=1200)
    comps = [c for c in allc if c['area'] >= min_area and c['box'][2] >= min_w and c['box'][3] >= min_h]
    # 작은 빈터(중앙 화단 등) 2차 검출 — 큰 발판에 50% 이상 먹힌 조각은 제외
    smalls = []
    for c in allc:
        if c in comps:
            continue
        x, y, cw, ch = c['box']
        if c['area'] < 2000 or cw < 60 or ch < 40:
            continue
        if c['area'] / float(cw * ch) < 0.42:
            continue
        eaten = False
        for b in comps:
            bx, by, bw, bh = b['box']
            ox = max(0, min(x + cw, bx + bw) - max(x, bx))
            oy = max(0, min(y + ch, by + bh) - max(y, by))
            if (ox * oy) / float(cw * ch) > 0.5:
                eaten = True
                break
        if not eaten:
            smalls.append(c)
    comps = comps + smalls
    # 큰 것부터
    comps.sort(key=lambda c: -c['area'])
    pads = []
    for c in comps:
        x, y, cw, ch = c['box']
        fill = c['area'] / float(cw * ch)
        if fill < 0.38:            # 길게 이어진 잔디/길 가장자리 조각 제외
            continue
        pads.append(dict(box=c['box'], foot=[x + cw // 2, y + ch], area=c['area'], fill=round(fill, 2)))
    return pads


def verify(min_cover=0.85):
    """map_plots.js의 dirt 발판이 probe가 찾은 흙 영역을 실제로 덮는지 확인."""
    import mapdata
    d = mapdata.load()
    bad = 0
    for st in MAPS:
        found = probe(os.path.join(ROOT, MAPS[st]))
        for pad in d['pads'][st]:
            if pad['kind'] != 'dirt':
                continue
            x, y, w, h = pad['box']
            best = 0.0
            for p in found:
                px, py, pw, ph = p['box']
                ox = max(0, min(x + w, px + pw) - max(x, px))
                oy = max(0, min(y + h, py + ph) - max(y, py))
                if pw * ph:
                    best = max(best, (ox * oy) / float(pw * ph))
            mark = '✓' if best >= min_cover else '✗'
            if best < min_cover:
                bad += 1
            print(f"  {mark} [{st}] {pad['id']} 덮음 {best:.0%}")
    if bad:
        print(f'✗ plot_probe --verify: {bad}개 발판이 probe 영역을 덮지 못함')
        return 1
    print('✓ plot_probe --verify: dirt 발판 전부 probe 흙 영역을 덮음 (≥{:.0%})'.format(min_cover))
    return 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--stage', choices=list(MAPS), action='append')
    ap.add_argument('--json')
    ap.add_argument('--verify', action='store_true')
    a = ap.parse_args()
    if a.verify:
        return verify()
    stages = a.stage or list(MAPS)
    res = {}
    for st in stages:
        pads = probe(os.path.join(ROOT, MAPS[st]))
        res[st] = pads
        print(f'— {st}: {len(pads)}개')
        for i, p in enumerate(pads):
            print(f"  {chr(97 + i)} box={p['box']} foot={p['foot']} area={p['area']} fill={p['fill']}")
    if a.json:
        with open(a.json, 'w', encoding='utf-8') as f:
            json.dump(res, f, ensure_ascii=False, indent=2)
        print(f'저장: {a.json}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
