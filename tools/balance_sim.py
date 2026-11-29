#!/usr/bin/env python3
"""balance_sim.py — 밸런스 시뮬레이터 v0 (현행 v3.2 모델 미러)

실제 게임 상수를 tools/dump_consts.py 로 읽어, 같은 수식을 파이썬으로 미러링한다.
Node가 생기면 tools/dump_consts.mjs → JS 결과와 골든 20케이스 대조로 확장한다(v4.0 DoD).

정책(활성 플레이): 하루 3세션 × 8분
  ① 가장 싼 시설 업그레이드(해금·Lv30 한도)
  ② 일꾼 고용(남는 골드가 있을 때, 수익 상위 시설부터)
  ③ 전투력이 요구의 95%면 다음 스테이지 도전
  ④ 성주 조건(8시설 Lv30)을 채우면 성벽 → 성 → 성 업그레이드
그 외 시간은 방치 수익이 그대로 쌓인다(오프라인 12시간 상한은 시뮬에서 무시).

출력: reports/balance-D30.csv, reports/balance-D30.md
합격 기준: B1 계급 도달일 · B2 골드 싱크 비율 · B5 스테이지 보상 비율 · B8 유지비 비율.
(B3 상점·B4 무과금 UR·B6 정체·B7 심연은 4C/4D에서 채운다 — 리포트에 '미적용'으로 남긴다.)

사용: python3 tools/balance_sim.py --days 30 [--policy active] [--json]
"""
import argparse
import csv
import json
import math
import os
import sys

import dump_consts

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C = dump_consts.dump()
B = {b['id']: b for b in C['buildings']}


def jsround(x):
    """JS Math.round 와 같은 반올림(0.5는 위로). Python round는 짝수 반올림이라 다르다."""
    return int(math.floor(x + 0.5))


def upgrade_cost(bid, lv):
    return jsround(B[bid]['b0'] * C['UPGRADE_BASE'] * (C['UPGRADE_GROWTH'] ** (lv - 1)))


def staff_cost(bid, staff):
    return jsround(B[bid]['b0'] * 20 * (1.19 ** staff))


def bld_income(bid, lv, staff):
    if lv <= 0:
        return 0.0
    return B[bid]['b0'] * (C['INCOME_GROWTH'] ** (lv - 1)) * (1 + C['STAFF_INCOME'] * staff)


def req_power(n):
    if n <= 40:
        return jsround(C['REQ_BASE'] * (C['REQ_GROWTH'] ** (n - 1)))
    at40 = C['REQ_BASE'] * (C['REQ_GROWTH'] ** 39)
    return jsround(at40 * (C['REQ_GROWTH_LATE'] ** (n - 40)))


def stage_gold(n):
    return jsround(req_power(n) * 3.2)


def food_supply(lv):
    return C['FOOD_BASE'] + lv.get('bakery', 0) * C['FOOD_BAKERY'] + lv.get('inn', 0) * C['FOOD_INN']


def upkeep(gross, lv, soldiers=20, train=1):
    need = soldiers * (C['UPKEEP_FOOD_PER_SOLDIER'] + C['UPKEEP_FOOD_PER_TRAIN'] * train)
    short = max(0.0, need - food_supply(lv))
    price = max(C['FOOD_PRICE_MIN'], gross * C['FOOD_PRICE_RATE'])
    return min(short * price, gross * C['UPKEEP_CAP'])


def party_grades(day):
    """무과금 소환 기대값의 거친 근사 — 시작 R 3명 + 하루 1회 소환 수준"""
    g = ['R', 'R', 'R']
    if day >= 3:
        g.append('SR')
    if day >= 8:
        g.append('SSR')
    if day >= 16:
        g.append('SR')
    if day >= 22:
        g.append('UR')
    order = {'UR': 4, 'SSR': 3, 'SR': 2, 'R': 1}
    g.sort(key=lambda x: -order[x])
    return g[:5]


def party_power(day):
    """동료 레벨은 하루에 약 1.2 오른다고 가정(활성 플레이 근사) — 편성 5명의 합"""
    lv = min(50, 1 + int(day * 1.2))
    total = 0
    for g in party_grades(day):
        total += C['GRADE_POWER'][g] * (1 + C['LEVEL_GROWTH'] * (lv - 1))
    return jsround(total)


class Sim:
    def __init__(self):
        self.day = 0
        self.gold = 2600.0
        self.crystal = 80.0
        self.lv = {'inn': 1}
        self.staff = {'inn': 0}
        self.stage = 0
        self.wall = False
        self.castle = 0
        self.rows = []
        self.stage_gold_total = 0.0
        self.upgrade_gold_total = 0.0

    def income(self):
        core = sum(bld_income(b, self.lv.get(b, 0), self.staff.get(b, 0)) for b in B)
        gross = core
        up = upkeep(gross, self.lv)
        return gross, gross - up, up

    def unlocked(self):
        return [b for b in B if B[b]['unlockStage'] <= self.stage]

    def session(self):
        # ① 업그레이드 — 가장 싼 것부터, 골드의 40%까지만 쓴다(다음 세션 대비)
        for _ in range(10):
            opts = [(upgrade_cost(b, self.lv.get(b, 0) + 1), b) for b in self.unlocked() if self.lv.get(b, 0) < C['BUILDING_MAX_LV']]
            if not opts:
                break
            cost, bid = min(opts)
            budget = max(0.0, self.gold * 0.4) if self.day < 3 else max(0.0, self.gold * 0.55)
            if cost > self.gold or cost > budget + 1:
                # 아주 싼 업그레이드라면 예산을 조금 넘겨도 진행
                if cost > self.gold or cost > budget * 3:
                    break
            self.gold -= cost
            self.upgrade_gold_total += cost
            self.lv[bid] = self.lv.get(bid, 0) + 1
        # ② 일꾼 — 수익 기여가 큰 시설부터
        order = sorted(self.unlocked(), key=lambda b: -bld_income(b, self.lv.get(b, 0), 0))
        hired = 0
        for bid in order:
            while hired < 4 and self.staff.get(bid, 0) < C['STAFF_MAX']:
                c = staff_cost(bid, self.staff.get(bid, 0))
                if c > self.gold * 0.25:
                    break
                self.gold -= c
                self.upgrade_gold_total += c
                self.staff[bid] = self.staff.get(bid, 0) + 1
                hired += 1
        # ③ 스테이지
        for _ in range(5):
            n = self.stage + 1
            if n > 80:
                break
            if party_power(self.day) >= req_power(n) * 0.95:
                self.stage = n
                g = stage_gold(n)
                self.gold += g
                self.stage_gold_total += g
                self.crystal += 10 + max(0, (n - 1) // 10 - 3) * 8
                if B.get('forge', {}).get('unlockStage', 99) <= n and 'forge' not in self.lv:
                    self.lv['forge'] = 1
                for bid in B:
                    if B[bid]['unlockStage'] <= n and bid not in self.lv:
                        self.lv[bid] = 1
            else:
                break
        # ④ 성주 조건 → 성벽/성
        if not self.wall and len([b for b in self.lv if self.lv[b] >= 30]) >= 8:
            if self.gold >= C['WALL_GOLD'] and self.crystal >= C['WALL_CRYSTAL']:
                self.gold -= C['WALL_GOLD']
                self.crystal -= C['WALL_CRYSTAL']
                self.upgrade_gold_total += C['WALL_GOLD']
                self.wall = True
        if self.wall and self.castle == 0 and self.gold >= C['CASTLE_GOLD'] and self.crystal >= C['CASTLE_CRYSTAL']:
            self.gold -= C['CASTLE_GOLD']
            self.crystal -= C['CASTLE_CRYSTAL']
            self.upgrade_gold_total += C['CASTLE_GOLD']
            self.castle = 1

    def run(self, days):
        for d in range(1, days + 1):
            self.day = d
            gross0, net0, _ = self.income()
            for _ in range(3):          # 세션 3회
                self.session()
            # 하루 수익 정산(세션 이후의 수익을 하루치로 근사)
            gross, net, up = self.income()
            self.gold += net * 86400
            rank = 'lord'
            if self.wall:
                rank = 'steward'
            if self.castle:
                rank = 'steward+'
            self.rows.append(dict(
                day=d, stage=self.stage, rank=rank, gold=self.gold,
                gross=gross, net=net, upkeep=up,
                buildings=len([b for b in self.lv if self.lv[b] > 0]),
                staff=sum(self.staff.values()),
                power=party_power(d),
                upgrade_spend=self.upgrade_gold_total,
                stage_gold=self.stage_gold_total,
            ))
            self.upgrade_gold_total = 0.0
        return self.rows


def golden_tests():
    """골든 20케이스 — 수식 회귀 잠금(JS 수식과 같은 값)."""
    cases = []
    for bid in ['inn', 'forge', 'herbal', 'magic', 'guild', 'onsen', 'bakery', 'weaver']:
        cases.append(('lv1', bid, round(bld_income(bid, 1, 0), 4), float(B[bid]['b0'])))
    cases += [
        ('inn_lv2', 'inn', round(bld_income('inn', 2, 0), 4), round(10 * C['INCOME_GROWTH'], 4)),
        ('inn_lv10', 'inn', round(bld_income('inn', 10, 0), 4), round(10 * C['INCOME_GROWTH'] ** 9, 4)),
        ('inn_staff5', 'inn', round(bld_income('inn', 1, 5), 4), round(10 * (1 + 0.035 * 5), 4)),
        ('bakery_staff15', 'bakery', round(bld_income('bakery', 1, 15), 4), round(150 * (1 + 0.035 * 15), 4)),
        ('upcost_inn1', 'cost', upgrade_cost('inn', 1), jsround(10 * 65)),
        ('upcost_inn5', 'cost', upgrade_cost('inn', 5), jsround(10 * 65 * 1.35 ** 4)),
        ('upcost_weaver10', 'cost', upgrade_cost('weaver', 10), jsround(230 * 65 * 1.35 ** 9)),
        ('staffcost_inn0', 'cost', staff_cost('inn', 0), 200),
        ('staffcost_inn3', 'cost', staff_cost('inn', 3), jsround(10 * 20 * 1.19 ** 3)),
        ('req1', 'req', req_power(1), 280),
        ('req10', 'req', req_power(10), jsround(280 * 1.13 ** 9)),
        ('req40', 'req', req_power(40), jsround(280 * 1.13 ** 39)),
        ('req80', 'req', req_power(80), jsround(280 * 1.13 ** 39 * 1.06 ** 40)),
        ('stage_gold1', 'stage', stage_gold(1), jsround(280 * 3.2)),
    ]
    ok = 0
    for name, bid, got, want in cases:
        if abs(got - want) > max(0.01, abs(want) * 1e-9):
            print(f'  ✗ 골든 실패 {name}: {got} != {want}')
        else:
            ok += 1
    print(f'  골든 {ok}/{len(cases)} 통과')
    return ok == len(cases)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--days', type=int, default=30)
    ap.add_argument('--policy', default='active')
    ap.add_argument('--json', action='store_true')
    a = ap.parse_args()

    print('골든 테스트(수식 회귀):')
    golden_ok = golden_tests()

    sim = Sim()
    rows = sim.run(a.days)
    os.makedirs(os.path.join(ROOT, 'reports'), exist_ok=True)
    csv_path = os.path.join(ROOT, 'reports', f'balance-D{a.days}.csv')
    with open(csv_path, 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)

    # 합격 기준(계산 가능한 것만)
    first = lambda pred: next((r['day'] for r in rows if pred(r)), None)
    steward_day = first(lambda r: r['rank'] != 'lord')
    b1 = steward_day
    sink = (rows[-1]['upgrade_spend'] / max(1.0, rows[-1]['net'] * 86400)) if rows[-1]['net'] else 0
    b2 = sink >= 0.4
    b5 = all((r['stage_gold'] / max(1.0, r['net'] * 86400)) <= 0.05 for r in rows[-5:] if r['stage_gold'] > 0) if rows[-1]['stage_gold'] else True
    b8 = rows[-1]['upkeep'] / max(1e-9, rows[-1]['gross'])

    md = [f'# 밸런스 시뮬레이션 D+{a.days} (v0 · 현행 v3.2 모델)', '',
          f'- 정책: {a.policy} (하루 3세션 × 8분, 나머지는 방치 수익)',
          f'- 상수 출처: tools/dump_consts.py (실제 모듈에서 덤프)',
          f'- 골든 테스트: {"통과" if golden_ok else "실패"}', '',
          '| 일 | 스테이지 | 계급 | 전투력 | 순수익/초 | 유지비/초 | 골드 |',
          '|---|---|---|---|---|---|---|']
    for r in rows:
        md.append(f"| D+{r['day']} | {r['stage']} | {r['rank']} | {r['power']:,} | {r['net']:,.0f} | {r['upkeep']:,.0f} | {r['gold']:,.0f} |")
    md += ['', '## 합격 기준', '',
           f"- B1 계급 도달: 성주 D+{b1 if b1 else '미달'} — 초안 기준 D+3~5 (판정: {'통과' if b1 and b1 <= 5 else '밖'})",
           f"- B2 골드 싱크: 마지막 날 지출/일수익 {sink:.0%} — 기준 ≥40% ({'통과' if b2 else '미달'})",
           f"- B5 스테이지 보상 비율: 최근 5일 ≤ 5% ({'통과' if b5 else '미달'})",
           f"- B8 유지비 비율: 마지막 날 {b8:.1%} — 기준 5~8% ({'통과' if 0.05 <= b8 <= 0.08 else '밖'})",
           '- B3(상점 상한)·B4(무과금 UR)·B6(정체)·B7(심연)은 4C·4D에서 채운다 — v0 미적용', '']
    md_path = os.path.join(ROOT, 'reports', f'balance-D{a.days}.md')
    with open(md_path, 'w', encoding='utf-8') as f:
        f.write('\n'.join(md))

    summary = dict(days=a.days, golden=golden_ok, steward_day=b1, sink_ratio=round(sink, 3),
                   b2=b2, b5=b5, upkeep_ratio=round(b8, 4), csv=os.path.relpath(csv_path, ROOT),
                   md=os.path.relpath(md_path, ROOT))
    if a.json:
        print(json.dumps(summary, ensure_ascii=False, indent=2))
    else:
        print(f"성주 D+{b1} · 싱크 {sink:.0%} · 유지비 {b8:.1%} → {summary['md']}")
    return 0 if golden_ok else 1


if __name__ == '__main__':
    sys.exit(main())
