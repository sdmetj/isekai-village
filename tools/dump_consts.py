#!/usr/bin/env python3
"""dump_consts.py — 실제 게임 모듈에서 밸런스 상수를 JSON으로 덤프한다.

Node가 없는 환경에서도 돌도록 소스를 직접 읽는다(코드 드리프트 방지용 단일 출처).
dump_consts.mjs 는 Node가 있을 때 같은 결과를 내는 짝이다.

사용: python3 tools/dump_consts.py [--out reports/consts.json]
"""
import argparse
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'js', 'data')
CORE = os.path.join(ROOT, 'js', 'core')


def read(rel):
    with open(os.path.join(ROOT, rel), encoding='utf-8') as f:
        return f.read()


def num(src, name, default=None):
    m = re.search(r'export\s+const\s+' + name + r'\s*=\s*([-\d.e+]+)', src)
    return float(m.group(1)) if m else default


def dump():
    buildings_src = read('js/data/buildings.js')
    seg = buildings_src[buildings_src.index('export const BUILDINGS = ['):buildings_src.index('export const BUILDING_BY_ID')]
    buildings = []
    for m in re.finditer(r"id: '(\w+)', el: '(\w+)', b0: (\d+), unlockStage: (\d+), art: '(\w+)'", seg):
        buildings.append(dict(id=m.group(1), el=m.group(2), b0=int(m.group(3)), unlockStage=int(m.group(4))))
    m_wall = re.search(r"wall: \{[^}]*cost: \{ gold: (\d+), crystal: (\d+) \}", buildings_src)
    m_castle = re.search(r"castle: \{[^}]*cost: \{ gold: (\d+), crystal: (\d+) \}", buildings_src)
    mods = read('js/core/mods.js')
    stages = read('js/data/stages.js')
    domain = read('js/data/domain.js')
    out = dict(
        buildings=buildings,
        INCOME_GROWTH=num(mods, 'INCOME_GROWTH'),
        UPGRADE_BASE=num(mods, 'UPGRADE_BASE'),
        UPGRADE_GROWTH=num(mods, 'UPGRADE_GROWTH'),
        STAFF_INCOME=num(mods, 'STAFF_INCOME'),
        STAFF_MAX=num(mods, 'STAFF_MAX'),
        BUILDING_MAX_LV=num(mods, 'BUILDING_MAX_LV'),
        UPKEEP_CAP=num(mods, 'UPKEEP_CAP'),
        UPKEEP_FOOD_PER_SOLDIER=num(mods, 'UPKEEP_FOOD_PER_SOLDIER'),
        UPKEEP_FOOD_PER_TRAIN=num(mods, 'UPKEEP_FOOD_PER_TRAIN'),
        FOOD_BASE=num(mods, 'FOOD_BASE'),
        FOOD_BAKERY=num(mods, 'FOOD_BAKERY'),
        FOOD_INN=num(mods, 'FOOD_INN'),
        FOOD_PRICE_RATE=num(mods, 'FOOD_PRICE_RATE'),
        FOOD_PRICE_MIN=num(mods, 'FOOD_PRICE_MIN'),
        GRADE_POWER={k: int(v) for k, v in re.findall(r'(R|SR|SSR|UR): (\d+)', mods.split('export const GRADE_POWER')[1].split('};')[0])},
        LEVEL_GROWTH=num(mods, 'LEVEL_GROWTH'),
        LB_POWER=num(mods, 'LB_POWER'),
        REQ_BASE=num(stages, 'REQ_BASE'),
        REQ_GROWTH=num(stages, 'REQ_GROWTH'),
        REQ_GROWTH_LATE=num(stages, 'REQ_GROWTH_LATE'),
        STAGE_CLEAR_N=600,
        STEWARD_REQ=dict(buildings=8, minLv=30),
        WALL_GOLD=float(m_wall.group(1)) if m_wall else 3000000.0,
        WALL_CRYSTAL=float(m_wall.group(2)) if m_wall else 400.0,
        CASTLE_GOLD=float(m_castle.group(1)) if m_castle else 25000000.0,
        CASTLE_CRYSTAL=float(m_castle.group(2)) if m_castle else 2000.0,
    )
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=os.path.join(ROOT, 'reports', 'consts.json'))
    a = ap.parse_args()
    d = dump()
    os.makedirs(os.path.dirname(a.out), exist_ok=True)
    with open(a.out, 'w', encoding='utf-8') as f:
        json.dump(d, f, ensure_ascii=False, indent=2)
    print(f'상수 덤프: {os.path.relpath(a.out, ROOT)}  (건물 {len(d["buildings"])}종)')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
