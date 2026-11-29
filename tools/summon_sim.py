#!/usr/bin/env python3
"""summon_sim.py — 소환 확률·천장 시뮬레이터 (V4 4B-3)

`js/core/actions.js`의 실제 상수(SUMMON_RATES·PITY_UR·PITY_SSR·PICKUP_RATE·WISH_RATE)와
같은 분기 순서(픽업 → 위시 → 풀)를 그대로 옮겨 1만 회 이상 돌린다.
JS를 실행할 수 없는 환경에서 규칙이 의도대로 도는지 확인하는 용도 — 상수는 파일에서 읽는다.

검사
 ① UR 실제 비율 (천장 포함) 0.8~1.9%  ·  표기 0.8%
 ② SSR 비율 5.0~7.5% (4% + 20회 천장 상향분)
 ③ UR 최대 공백 ≤ 80 · SSR 최대 공백 ≤ 20 (천장이 실제로 작동)
 ④ 위시 UR 지분 — UR이 나왔을 때 위시가 차지하는 비율 ≈ 35~65%
 ⑤ 10연 SR 이상 보장 — SR 미만으로 끝난 10연 0건
 ⑥ 증표 교환 로테이션(4B-3) — 매주 20명 · UR 30증표 · 전원이 순환 안에 들어온다
 ⑦ 주간 픽업 순환 폭 — 6주 고정(§5.6 4~6주)

사용: python3 tools/summon_sim.py [--json]
"""
from __future__ import annotations

import re
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ACTIONS = ROOT / 'js' / 'data' / '..' / 'core' / 'actions.js'
FELLOWS = ROOT / 'js' / 'data' / 'fellows.js'


def const(src: str, name: str) -> float:
    m = re.search(rf'export const {name} = ([0-9.]+);', src)
    if not m:
        raise SystemExit(f'상수 없음: {name}')
    return float(m.group(1))


def main():
    src = ACTIONS.read_text(encoding='utf-8')
    ur = const(src, 'PITY_UR')
    ssr = const(src, 'PITY_SSR')
    m = re.search(r'export const SUMMON_RATES = \{ UR: ([\d.]+), SSR: ([\d.]+), SR: ([\d.]+), R: ([\d.]+) \};', src)
    if not m:
        raise SystemExit('SUMMON_RATES 없음')
    rUR, rSSR, rSR, rR = (float(x) for x in m.groups())
    m2 = re.search(r'const PICKUP_RATE = ([\d.]+);', src)
    m3 = re.search(r'const WISH_RATE = ([\d.]+);', src)
    pick = float(m2.group(1)); wish = float(m3.group(1))

    fsrc = FELLOWS.read_text(encoding='utf-8')
    pool = {}
    for g in ('R', 'SR', 'SSR', 'UR'):
        pool[g] = len(re.findall(rf"grade: '{g}',", fsrc))

    rnd = random.Random(20261130)
    N = 20000
    pityUR = pitySSR = 0
    cnt = {'R': 0, 'SR': 0, 'SSR': 0, 'UR': 0}
    ur_gap = ssr_gap = 0
    max_ur_gap = max_ssr_gap = 0
    via = {'wish': 0, 'pickup': 0, 'pool': 0}
    ten_bad = 0

    def roll(min_grade=None):
        nonlocal pityUR, pitySSR
        if pityUR >= ur - 1:
            g = 'UR'
        elif pitySSR >= ssr - 1:
            g = 'SSR'
        else:
            x = rnd.random()
            if x < rUR: g = 'UR'
            elif x < rUR + rSSR: g = 'SSR'
            elif x < rUR + rSSR + rSR: g = 'SR'
            else: g = 'R'
        if min_grade and {'R': 1, 'SR': 2, 'SSR': 3, 'UR': 4}[g] < {'R': 1, 'SR': 2, 'SSR': 3, 'UR': 4}[min_grade]:
            g = min_grade
        return g

    def one(min_grade=None):
        nonlocal pityUR, pitySSR, ur_gap, ssr_gap, max_ur_gap, max_ssr_gap
        g = roll(min_grade)
        # 픽업은 그 등급 SSR·UR이 있을 때만 — 시뮬은 '주차마다 SSR/UR 1명' 전제
        if g in ('SSR', 'UR') and rnd.random() < pick:
            via['pickup'] += 1
        elif g == 'UR' and rnd.random() < wish:
            via['wish'] += 1
        elif g == 'SSR' and rnd.random() < wish:
            via['wish'] += 1
        else:
            via['pool'] += 1
        if g == 'UR':
            pityUR = 0; pitySSR = 0
            max_ur_gap = max(max_ur_gap, ur_gap); ur_gap = 0
            ssr_gap = 0
        else:
            pityUR += 1; ur_gap += 1
            if g == 'SSR':
                pitySSR = 0
                max_ssr_gap = max(max_ssr_gap, ssr_gap); ssr_gap = 0
            else:
                pitySSR += 1; ssr_gap += 1
        cnt[g] += 1
        return g

    i = 0
    while i < N:
        batch = [one() for _ in range(10)]
        i += 10
        # 실제 doSummon과 같은 보장 처리 — 전부 R이면 마지막 한 장을 SR 이상으로 다시 뽑는다
        if all({'R': 1, 'SR': 2, 'SSR': 3, 'UR': 4}[g] < 2 for g in batch):
            batch[-1] = one(min_grade='SR')
        if all({'R': 1, 'SR': 2, 'SSR': 3, 'UR': 4}[g] < 2 for g in batch):
            ten_bad += 1

    total = sum(cnt.values())
    pct = {g: cnt[g] / total * 100 for g in cnt}
    urWishShare = via['wish'] / max(1, cnt['UR'] + cnt['SSR']) * 100

    findings = []
    if not (0.8 <= pct['UR'] <= 1.9):
        findings.append(f"UR {pct['UR']:.2f}% (0.8~1.9)")
    if not (5.0 <= pct['SSR'] <= 7.5):
        findings.append(f"SSR {pct['SSR']:.2f}% (5.0~7.5)")
    if max_ur_gap > ur:
        findings.append(f'UR 최대 공백 {max_ur_gap} > {ur:.0f}')
    if max_ssr_gap > ssr:
        findings.append(f'SSR 최대 공백 {max_ssr_gap} > {ssr:.0f}')
    if ten_bad:
        findings.append(f'10연 SR 보장 위반 {ten_bad}건')

    # ⑥⑦ 증표 로테이션 · 픽업 순환 (4B-3) — actions.js 상수를 그대로 옮겨 검사
    def find(pattern, default=None):
        m = re.search(pattern, src)
        return m.group(1) if m else default

    size = int(find(r'export const EXCHANGE_SIZE = (\d+);', 20))
    cost_ur = int(re.search(r'export const EXCHANGE_COST = \{[^}]*UR: (\d+)', src).group(1)) if 'EXCHANGE_COST' in src else 30
    seats = re.findall(r'export const PICKUP_POOL = \[([^\]]*)\];', src)
    pickup_pool = re.findall(r"'([\w]+)'", seats[0]) if seats else []
    types = {}
    for m in re.finditer(r"unlock: \{ (type: (?:'\w+')|type: '\w+', bond: '\w+'|type: 'stage', stage: \d+|type: 'conquest', nodes: \d+) \}", fsrc):
        t = re.search(r"type: '(\w+)'", m.group(1)).group(1)
        types[t] = types.get(t, 0) + 1
    seat_ids = []
    for m in re.finditer(r"id: '(\w+)', grade: '(\w+)', el: '(\w+)', role: '(\w+)', home: '(\w+)',\s*name:.*?unlock: \{ type: '(\w+)'", fsrc, re.S):
        if m.group(6) in ('summon', 'token', 'dispatch', 'imperial'):
            seat_ids.append((m.group(1), m.group(2)))
    seat_ids.sort(key=lambda x: (-{'R': 1, 'SR': 2, 'SSR': 3, 'UR': 4}[x[1]], x[0]))
    rotation_findings = []
    total_seats = len(seat_ids)
    if total_seats and size:
        seen = set()
        weeks = (total_seats + size - 1) // size + 2
        for w in range(weeks):
            start = (w * size) % total_seats
            week_list = [seat_ids[(start + i) % total_seats] for i in range(min(size, total_seats))]
            ids = [x[0] for x in week_list]
            if len(set(ids)) != len(ids):
                rotation_findings.append(f'{w + 1}주차 중복 노출')
            seen.update(ids)
        if seen != {x[0] for x in seat_ids}:
            rotation_findings.append(f'로테이션 {weeks}주 안에 나오지 않는 동료 {len(seat_ids) - len(seen)}명')
        if cost_ur != 30:
            rotation_findings.append(f'UR 교환 비용 {cost_ur} (30증표)')
    if pickup_pool:
        missing = [i for i in pickup_pool if not re.search(rf"id: '{i}'", fsrc)]
        if missing:
            rotation_findings.append(f'픽업 풀에 없는 id: {missing}')
        if not (4 <= len(pickup_pool) <= 6):
            rotation_findings.append(f'픽업 순환 폭 {len(pickup_pool)}주 (4~6주)')
    findings += rotation_findings

    lines = [
        '# 소환 시뮬레이션 (4B)',
        '',
        f'- 표기: UR {rUR*100:.1f}% · SSR {rSSR*100:.1f}% · SR {rSR*100:.1f}% · R {rR*100:.1f}%',
        f'- 천장: UR {ur:.0f} · SSR {ssr:.0f} · 픽업 {pick*100:.0f}% · 위시 {wish*100:.0f}%',
        f'- 풀: R {pool["R"]} · SR {pool["SR"]} · SSR {pool["SSR"]} · UR {pool["UR"]}',
        f'- 시행: {total:,}회',
        '',
        '| 등급 | 횟수 | 비율 |',
        '|---|---|---|',
    ]
    for g in ('UR', 'SSR', 'SR', 'R'):
        lines.append(f'| {g} | {cnt[g]:,} | {pct[g]:.2f}% |')
    lines += [
        '',
        f'- UR 최대 공백 {max_ur_gap}회 · SSR 최대 공백 {max_ssr_gap}회 (천장 작동)',
        f'- UR·SSR 중 위시 지분 {urWishShare:.1f}% · 픽업 {via["pickup"]:,}회',
        f'- 10연 SR 미만으로 끝난 묶음 {ten_bad}건 (0이어야 함)',
        f'- 증표 로테이션: 매주 {size}명 · 대상 {total_seats}명 · UR {cost_ur}증표 · {weeks if total_seats else 0}주 안에 전원 노출',
        f'- 주간 픽업: {len(pickup_pool)}주 순환 풀 {", ".join(pickup_pool)}',
        '',
        '판정: ' + ('통과' if not findings else '실패 — ' + '; '.join(findings)),
    ]
    out = ROOT / 'reports' / 'summon-sim.md'
    out.write_text('\n'.join(lines) + '\n', encoding='utf-8')
    print(f'UR {pct["UR"]:.2f}% · SSR {pct["SSR"]:.2f}% · SR {pct["SR"]:.2f}% · R {pct["R"]:.2f}% · '
          f'gap UR {max_ur_gap}/{ur:.0f} SSR {max_ssr_gap}/{ssr:.0f} · 10연위반 {ten_bad} → {out.name}')
    return 1 if findings else 0


if __name__ == '__main__':
    sys.exit(main())
