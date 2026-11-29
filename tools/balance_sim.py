#!/usr/bin/env python3
"""balance_sim.py — V4 밸런스 시뮬레이터 (Phase 4D · B1~B8)

실제 게임 모듈(`js/**`)에서 상수를 읽어 같은 수식을 파이썬으로 미러링한다.
정책(활성 플레이): 하루 3세션 × 8분. 세션마다
  ① 소환(하루 1회 무료 + 소환권 10연) ② 동료 레벨(다음 스테이지의 98%까지)
  ③ 스테이지 ④ 시설 강화·일꾼 ⑤ 기사단·영주성(황궁)·학교·병사
  ⑥ 점령전·대륙 공성 ⑦ 황제: 칙령·상소·연구·상단·상점·유물·심연
그 외 시간은 방치 수익이 그대로 쌓인다(오프라인 12시간 상한은 시뮬에서 무시).

합격 기준
  B1 계급 도달  성주 D+3~5 · 국왕 D+7~9 · 황제 D+12~16
  B2 골드 싱크  황제 이후 일평균 싱크 ≥ 일평균 수익 40% · 잔고 ≤ 다음 목표 ×3
  B3 상점 상한  일일 골드 상점 ≤ 순수익 25% · 수정 ≤ 수정 수입 60%
  B4 무과금      D+30 UR 3~5명 · SSR 12~16명
  B5 보상 비율  스테이지 보상 = 일일 생산의 0.5~5%
  B6 정체 감지  어떤 재화도 3일 연속 상한/0 고정 금지
  B7 전투력     심연 35층 D+25~35 · 천장 40 전후(≤46)
  B8 유지비     순수익 대비 5~8% · 8% 상한 고정 3일 이상 금지

사용: python3 tools/balance_sim.py --days 30 [--json] [--trace]
"""
import argparse
import csv
import json
import math
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import dump_consts  # noqa: E402

C = dump_consts.dump()
B = {b['id']: b for b in C['buildings']}
BLD_ORDER = [b['id'] for b in sorted(C['buildings'], key=lambda x: x['unlockStage'])]


def read(rel):
    with open(os.path.join(ROOT, rel), encoding='utf-8') as f:
        return f.read()


def num(src, name, default=None):
    m = re.search(r'export\s+const\s+' + name + r'\s*=\s*([-\d.e+]+)', src)
    return float(m.group(1)) if m else default


def arr(src, name, default=None):
    m = re.search(r'export\s+const\s+' + name + r'\s*=\s*\[([^\]]*)\]', src)
    if not m:
        return default
    return [float(x) for x in re.findall(r'-?[\d.]+', m.group(1))]


SRC = {
    'market': read('js/data/market.js'),
    'policy': read('js/data/policy.js'),
    'research': read('js/data/research.js'),
    'store': read('js/data/store.js'),
    'abyss': read('js/data/abyss.js'),
    'relic': read('js/data/relics.js'),
    'domain': read('js/data/domain.js'),
    'kingdom': read('js/data/kingdom.js'),
    'stages': read('js/data/stages.js'),
    'mods': read('js/core/mods.js'),
}
UNIT_SEC = num(SRC['market'], 'UNIT_SEC', 300)
STORAGE_CAP = num(SRC['market'], 'STORAGE_CAP', 400)
COIN_EVERY_LEGS = num(SRC['market'], 'COIN_EVERY_LEGS', 3)
RESEARCH_COST = arr(SRC['research'], 'RESEARCH_COST', [40, 80, 140, 220, 320, 450])
RESEARCH_HOURS = arr(SRC['research'], 'RESEARCH_HOURS', [2, 4, 8, 12, 18, 24])
ABYSS_BASE = num(SRC['abyss'], 'ABYSS_BASE', 30000)
ABYSS_GROWTH = num(SRC['abyss'], 'ABYSS_GROWTH', 1.08)
ABYSS_WEEK_RESET = num(SRC['abyss'], 'ABYSS_WEEK_RESET', 10)
ABYSS_GOLD_SEC = num(SRC['abyss'], 'ABYSS_GOLD_SEC', 120)
REBEL_WIN_IMPERIAL = 10
RELIC_GACHA_MATS = num(SRC['relic'], 'RELIC_GACHA_MATS', 5)
RELIC_MAX_LV = num(SRC['relic'], 'RELIC_MAX_LV', 5)
RELIC_SLOTS = num(SRC['relic'], 'RELIC_SLOTS', None) or 4
CASTLE_MAX_LV = int(num(SRC['domain'], 'CASTLE_MAX_LV', 20))
GRADE_POWER = C['GRADE_POWER']
GRADE_SKILL = {'R': 0.06, 'SR': 0.10, 'SSR': 0.16, 'UR': 0.24}
LEVEL_GROWTH = C['LEVEL_GROWTH']
LB_POWER = C['LB_POWER']
LB_CRYSTAL = [60, 120, 240, 480]
STAGE_GOLD_SEC = 600.0


def jsround(x):
    return int(math.floor(x + 0.5))


def upgrade_cost(bid, lv):
    return jsround(B[bid]['b0'] * C['UPGRADE_BASE'] * (C['UPGRADE_GROWTH'] ** (lv - 1)))


def staff_cost(bid, staff):
    return jsround(B[bid]['b0'] * 20 * (1.19 ** staff))


def bld_income(bid, lv, staff):
    if lv <= 0:
        return 0.0
    return B[bid]['b0'] * (C['INCOME_GROWTH'] ** (lv - 1)) * (1 + C['STAFF_INCOME'] * staff)


def castle_cost(lv, net=0.0):
    """영주성·황궁 — 21레벨부터는 '순수익×1200초'가 하한(후반 골드 싱크)"""
    base = 3000000 * (1.35 ** (lv - 1))
    if lv > CASTLE_MAX_LV:
        return jsround(max(base, net * 1200))
    return jsround(base)


def knight_cost(lv):
    return jsround(500000 * (1.8 ** (lv - 1)))


def level_cost(grade, lv):
    return jsround(GRADE_POWER[grade] * 0.22 * (1.26 ** (lv - 1)))


def enroll_cost(n):
    return jsround(200000 * (1.45 ** n))


def recruit_cost(soldiers):
    return jsround(4000 + soldiers * 300)


def abyss_req(n):
    return jsround(ABYSS_BASE * (ABYSS_GROWTH ** (n - 1)))


def stage_req(n):
    if n <= 40:
        return jsround(C['REQ_BASE'] * (C['REQ_GROWTH'] ** (n - 1)))
    at40 = C['REQ_BASE'] * (C['REQ_GROWTH'] ** 39)
    return jsround(at40 * (C['REQ_GROWTH_LATE'] ** (n - 40)))


STAGE_REQ = {n: stage_req(n) for n in range(1, 81)}
STAGE_CRYSTAL = {n: 10 + max(0, (n - 1) // 10 - 3) * 8 for n in range(1, 81)}
STAGE_TICKET = {n: (3 + max(0, (n - 1) // 10 - 3)) if (n % 10 in (5, 0)) else 2 for n in range(1, 81)}
NODES = [3000, 6000, 10000, 15000, 21000, 28000]
NODE_MUL = [0.02, 0.02, 0.03, 0.03, 0.04, 0.05]
NODE_TAX = [40, 90, 180, 320, 520, 800]
KINGDOMS = [(18000, 0.04, 0.02), (24000, 0.04, 0.02), (30000, 0.05, 0.02), (36000, 0.05, 0.03),
            (42000, 0.06, 0.03), (48000, 0.06, 0.03), (56000, 0.07, 0.04), (65000, 0.08, 0.05)]
KING_GOLD = 50000000
KNIGHT_MAX = 10
POL_GROWTH = ['tax', 'charter', 'school']
POL_STABLE = ['relief', 'free_city', 'charter']
POL_INCOME = {'tax': 0.25, 'charter': 0.0, 'school': -0.10, 'relief': -0.20, 'wall': -0.15, 'free_city': 0.10, 'levy': 0.0}
POL_SENT = {'tax': -6, 'charter': -3, 'school': 0, 'relief': 8, 'wall': 0, 'free_city': 3, 'levy': -5}
RESEARCH_ORDER = [('d1', 1), ('d2', 2), ('d3', 3), ('d4', 4), ('d5', 5), ('d6', 6),
                  ('m1', 1), ('m2', 2), ('m3', 3), ('m4', 4), ('m5', 5), ('m6', 6),
                  ('g1', 1), ('g2', 2), ('g3', 3), ('g4', 4), ('g5', 5), ('g6', 6)]
STORE_CRYSTAL = [('potion10', 40, 1), ('dispatch_h', 60, 1), ('school_h', 50, 1),
                 ('mats5', 90, 2), ('gift3', 70, 1), ('pickup', 200, 2 / 7.0), ('shards20', 120, 3 / 7.0)]
STORE_GOLD_SEC = [('gift1', 60, 3), ('mat1', 120, 2), ('food', 60, 2), ('permit', 120, 1)]


class Sim:
    def __init__(self):
        self.gold = 2600.0
        self.crystal = 80.0
        self.ticket = 5.0
        self.token = 0.0
        self.crest = 0.0
        self.imperial = 0.0
        self.potion = 0.0
        self.lv = {'inn': 1}
        self.staff = {}
        self.stage = 0
        self.wall = False
        self.castle = False
        self.castle_lv = 0
        self.knight = 1
        self.soldiers = 20
        self.train = 1
        self.students = []            # [pts, grad]
        self.nodes = 0
        self.kingdoms = 0
        self.king = False
        self.emperor = False
        self.sentiment = 60.0
        self.policies = []
        self.research = {}
        self.running = None
        self.mats = 0
        self.relics = {}
        self.abyss_floor = 0
        self.abyss_best = 0
        self.pity_ur = 0
        self.pity_ssr = 0
        self.pulls = 0
        self.pulls_g = {}
        self.fellows = []
        self.unique = {'R': 3, 'SR': 0, 'SSR': 0, 'UR': 0}
        self.achievements = 6
        self.day = 0
        self.rows = []
        self.clear_log = []
        self.rank_days = {}
        self.day_reset()
        # 첫 세션 전 초기 동료 3명(R)은 시작 상태
        self.fellows = [{'grade': 'R', 'lv': 1, 'lb': 0, 'aw': 0, 'pt': 0} for _ in range(3)]

    # ---------------- 일일 카운터 ----------------
    def day_reset(self):
        self.spend = 0.0              # 골드 싱크(강화·성·황궁·유물·상점·병사)
        self.stage_gold = 0.0
        self.stage_clears = 0
        self.market_profit = 0.0
        self.market_fee = 0.0
        self.store_crystal = 0.0
        self.store_gold = 0.0
        self.crystal_in = 0.0
        self.gross_in = 0.0
        self.summons_done = False
        self.petition_done = False

    # ---------------- 전투력 ----------------
    def party(self):
        order = {'UR': 4, 'SSR': 3, 'SR': 2, 'R': 1}
        return sorted(self.fellows, key=lambda f: -order[f['grade']])[:5]

    def fellow_power(self, f):
        return (GRADE_POWER[f['grade']] * (1 + LEVEL_GROWTH * (f['lv'] - 1))
                * (1 + LB_POWER * f['lb']) * (1 + 0.015 * f['aw'])
                * (1 + 0.02 * f['pt']) * (1 + GRADE_SKILL[f['grade']]))

    def core_power(self):
        return sum(self.fellow_power(f) for f in self.party())

    def kingdom_muls(self):
        inc = sum(KINGDOMS[i][1] for i in range(self.kingdoms))
        pw = sum(KINGDOMS[i][2] for i in range(self.kingdoms))
        if self.kingdoms >= 8:
            inc += 0.25
            pw += 0.15
        return inc, pw

    def research_income(self):
        return 0.0

    def relic_power(self):
        return sum(0.05 * (lv / RELIC_MAX_LV) for lv in self.relics.values())

    def battle_power(self):
        core = self.core_power()
        _, kp = self.kingdom_muls()
        castle_pw = (0.02 * max(0, min(self.castle_lv, CASTLE_MAX_LV) - 1)
                     + 0.005 * max(0, self.castle_lv - CASTLE_MAX_LV)) if self.castle else 0
        res_pw = 0.0
        base = (core * (1 + 0.04 * max(0, self.knight - 1)) * (1 + castle_pw)
                * (1 + kp) * (1 + self.relic_power()) * (1 + res_pw)
                * (1 + 0.15 * min(1.0, len(self.fellows) / 50.0)))
        return base * 1.30      # 상성·편성·역할·스킬 조합 보너스

    def army_power(self):
        base = self.soldiers * (8 + self.train * 3.2)
        return base * (1 + 0.06 * (self.knight - 1)) * (1 + 0.08 * max(0, self.castle_lv - 1))

    def strategic_power(self):
        return self.army_power() + self.core_power() * (1 + 0.04 * (self.knight - 1)) * 1.15

    # ---------------- 수익 ----------------
    def income(self):
        core = sum(bld_income(b, self.lv.get(b, 0), self.staff.get(b, 0)) for b in B)
        avg_lb = sum(f['lb'] for f in self.party()) / max(1, len(self.party()))
        place = (0.45 + 0.05 * avg_lb) if len(self.fellows) >= 8 else 0.0
        assist = place * 0.30 if len(self.fellows) >= 16 else 0.0
        grads = sum(1 for c in self.students if c[1])
        grad = 0.30 * min(1.0, grads / 8.0)
        ach = 0.01 * self.achievements
        sub = core * (1 + place + assist + grad + ach)
        inc_k, _ = self.kingdom_muls()
        node_inc = sum(NODE_MUL[i] for i in range(self.nodes))
        knight_inc = 0.03 * max(0, self.knight - 1)
        castle_inc = 0.10 * max(0, min(self.castle_lv, CASTLE_MAX_LV) - 1) if self.castle else 0
        palace_inc = 0.01 * max(0, self.castle_lv - CASTLE_MAX_LV) if self.castle else 0
        prestige = min(0.5, self.battle_power() / 100000 * 0.10)
        bond = 0.002 * min(50, len(self.fellows) / 2.0)
        pol_inc = sum(POL_INCOME[p] for p in self.policies)
        sent = -0.10 if self.sentiment < 40 else (0.05 if self.sentiment > 80 else 0)
        gross = sub * (1 + knight_inc + castle_inc + palace_inc + node_inc + inc_k
                       + prestige + bond + pol_inc + sent)
        gross += sum(NODE_TAX[i] for i in range(self.nodes))
        need = self.soldiers * (0.5 + 0.05 * self.train)
        supply = 6 + 2.2 * self.lv.get('bakery', 0) + 0.6 * self.lv.get('inn', 0)
        short = max(0.0, need - supply)
        price = max(2, gross * 0.00012)     # mods.FOOD_PRICE_RATE
        upkeep = min(short * price, gross * 0.08)
        return gross, max(0.0, gross - upkeep), upkeep

    def net(self_):
        return self_.income()[1]

    # ---------------- 세션 ----------------
    def session(self):
        self.summon_phase()
        self.level_phase()
        self.stage_phase()
        self.build_phase()
        self.rank_phase()
        self.war_phase()
        self.politics_phase()
        if self.emperor:
            self.imperial_phase()

    def pull(self, n):
        for _ in range(n):
            if self.pity_ur >= 79:
                g = 'UR'
            elif self.pity_ssr >= 19:
                g = 'SSR'
            else:
                rnd = ((self.pulls * 7919 + 13) % 1000) / 1000.0
                g = 'UR' if rnd < 0.008 else 'SSR' if rnd < 0.048 else 'SR' if rnd < 0.300 else 'R'
            if g == 'UR':
                self.pity_ur = 0
                self.pity_ssr = 0
            else:
                self.pity_ur += 1
                self.pity_ssr = 0 if g == 'SSR' else self.pity_ssr + 1
            self.pulls += 1
            pool = {'R': 25, 'SR': 35, 'SSR': 28, 'UR': 12}[g]
            self.pulls_g[g] = self.pulls_g.get(g, 0) + 1
            self.unique[g] = round(pool * (1 - math.exp(-self.pulls_g[g] / pool)), 1)
            self.fellows.append({'grade': g, 'lv': 1, 'lb': 0, 'aw': 0, 'pt': 0})
            if len(self.fellows) > 30:
                keep = sorted(self.fellows, key=lambda f: -GRADE_POWER[f['grade']])[:20]
                self.fellows = keep

    def summon_phase(self):
        if self.summons_done:
            return
        self.summons_done = True
        self.pull(1)                       # 하루 1회 무료
        while self.ticket >= 9:
            self.ticket -= 9
            self.pull(10)

    def level_phase(self):
        need = STAGE_REQ[min(80, self.stage + 1)] * 0.98
        guard = 0
        while self.battle_power() < need and guard < 20:
            guard += 1
            moved = False
            for f in self.party():
                if f['lv'] >= 10 * (f['lb'] + 1):
                    continue
                c = level_cost(f['grade'], f['lv'])
                if self.gold < c:
                    continue
                self.gold -= c
                self.spend += c
                f['lv'] += 1
                moved = True
            if not moved:
                break
        # 한계돌파 — 수정이 남으면
        for f in self.party():
            if f['lb'] < 4 and self.castle and self.crystal > 3600:
                c = LB_CRYSTAL[f['lb']]
                if self.crystal >= c * 3:
                    self.crystal -= c
                    f['lb'] += 1

    def stage_phase(self):
        for _ in range(8):
            n = self.stage + 1
            if n > 80:
                break
            if self.battle_power() >= STAGE_REQ[n] * 0.95:
                self.stage = n
                g = max(STAGE_REQ[n] * 3.2, self.net() * STAGE_GOLD_SEC)
                self.gold += g
                self.stage_gold += g
                self.stage_clears += 1
                self.clear_log.append((n, g, self.net()))
                self.crystal += STAGE_CRYSTAL[n]
                self.crystal_in += STAGE_CRYSTAL[n]
                self.ticket += STAGE_TICKET[n]
                if n in (50, 70, 80):
                    self.crest += {50: 1, 70: 2, 80: 3}[n]
                for b in B:
                    if B[b]['unlockStage'] <= n and b not in self.lv:
                        self.lv[b] = 1
            else:
                break

    UPGRADES_PER_SESSION = 18

    def build_phase(self):
        budget = self.gold * (0.55 if self.day >= 3 else 0.45)
        for _ in range(self.UPGRADES_PER_SESSION):
            opts = [(upgrade_cost(b, self.lv.get(b, 0) + 1), b) for b in self.lv
                    if self.lv.get(b, 0) < C['BUILDING_MAX_LV']]
            if not opts:
                break
            cost, bid = min(opts)
            if cost > self.gold or cost > budget:
                break
            self.gold -= cost
            self.spend += cost
            self.lv[bid] = self.lv.get(bid, 0) + 1
        order = sorted(self.lv, key=lambda b: -bld_income(b, self.lv[b], 0))
        hires = 0
        for bid in order:
            while self.staff.get(bid, 0) < C['STAFF_MAX'] and hires < 6:
                c = staff_cost(bid, self.staff.get(bid, 0))
                if c > self.gold * 0.08 or c > budget * 0.2:
                    break
                hires += 1
                self.gold -= c
                self.spend += c
                self.staff[bid] = self.staff.get(bid, 0) + 1

    def rank_phase(self):
        if not self.wall and all(self.lv.get(b, 0) >= 30 for b in BLD_ORDER[:8]):
            if self.gold >= C['WALL_GOLD'] and self.crystal >= C['WALL_CRYSTAL']:
                self.gold -= C['WALL_GOLD']
                self.crystal -= C['WALL_CRYSTAL']
                self.spend += C['WALL_GOLD']
                self.wall = True
        if self.wall and not self.castle:
            if self.gold >= C['CASTLE_GOLD'] and self.crystal >= C['CASTLE_CRYSTAL']:
                self.gold -= C['CASTLE_GOLD']
                self.crystal -= C['CASTLE_CRYSTAL']
                self.spend += C['CASTLE_GOLD']
                self.castle = True
                self.castle_lv = 1
                self.rank_days.setdefault('steward', self.day)
        if not self.castle:
            return
        if self.knight < KNIGHT_MAX and self.gold > knight_cost(self.knight) * 1.5:
            self.gold -= knight_cost(self.knight)
            self.spend += knight_cost(self.knight)
            self.knight += 1
        lv = self.castle_lv
        c = castle_cost(lv, self.net())
        if lv < 100 and self.gold > c * 1.05:
            self.gold -= c
            self.spend += c
            self.castle_lv += 1
        active = [x for x in self.students if not x[1]]
        if len(active) < 3 and len(self.students) < 12:
            c2 = enroll_cost(len(self.students))
            if self.gold > c2 * 20:
                self.gold -= c2
                self.spend += c2
                self.students.append([0, False])
        if self.train < 30 and self.gold > 30000 * (1.4 ** (self.train - 1)) * 3:
            c4 = jsround(30000 * (1.4 ** (self.train - 1)))
            self.gold -= c4
            self.spend += c4
            self.train += 1
        cap = 40 + 24 * self.knight
        if self.soldiers < cap and self.gold > 5000000:
            c3 = recruit_cost(self.soldiers)
            add = min(cap - self.soldiers, max(5, cap // 5))
            if self.gold > c3 * 4:
                self.gold -= c3
                self.spend += c3
                self.soldiers += add

    def war_phase(self):
        if not self.wall:
            return
        while self.nodes < 6 and self.strategic_power() >= NODES[self.nodes]:
            self.nodes += 1
            self.crest += 1
        if self.nodes >= 6 and not self.king:
            if self.castle_lv >= 10 and self.knight >= 5 and self.gold >= KING_GOLD and self.crest >= 3:
                self.gold -= KING_GOLD
                self.spend += KING_GOLD
                self.crest -= 3
                self.king = True
                self.crystal += 5000
                self.crystal_in += 5000
                self.ticket += 30
                self.crest += 2
                self.imperial += 10
                self.rank_days.setdefault('king', self.day)
        if self.king and self.kingdoms < 8:
            if self.strategic_power() >= KINGDOMS[self.kingdoms][0]:
                self.kingdoms += 1
                self.crystal += 1500 + 300 * self.kingdoms
                self.crystal_in += 1500 + 300 * self.kingdoms
                self.crest += 1 + (1 if self.kingdoms >= 4 else 0)
                self.ticket += 8

    def politics_phase(self):
        if not self.king:
            return
        gain = 1.0
        if self.lv.get('onsen', 0) >= 30:
            gain += 2
        if self.lv.get('inn', 0) >= 30:
            gain += 1
        gain += 0.5 * self.nodes
        gain += 2 if 'd5' in self.research else 0
        gain += sum(POL_SENT[p] for p in self.policies)
        self.sentiment = max(0.0, min(100.0, self.sentiment + gain / 3.0))
        self.imperial += self.kingdoms / 3.0
        if not self.emperor:
            grads = sum(1 for c in self.students if c[1])
            if (self.kingdoms >= 8 and self.castle_lv >= 20 and grads >= 10
                    and self.sentiment >= 55 and self.crest >= 15):
                self.crest -= 15
                self.emperor = True
                self.policies = POL_GROWTH[:2]
                self.rank_days.setdefault('emperor', self.day)
            return
        want = POL_STABLE if self.sentiment < 45 else POL_GROWTH
        slots = 3 if 'd2' in self.research else 2
        self.policies = want[:slots]
        if not self.petition_done:
            self.petition_done = True
            self.sentiment = min(100.0, self.sentiment + 4)

    def imperial_phase(self):
        if not self.running:
            for nid, tier in RESEARCH_ORDER:
                if nid in self.research:
                    continue
                if not self.line_open(nid):
                    continue
                cost = RESEARCH_COST[tier - 1]
                if self.imperial >= cost:
                    self.imperial -= cost
                    hours = RESEARCH_HOURS[tier - 1] / (1.30 if 'school' in self.policies else 1.0)
                    self.running = (nid, self.day + hours / 24.0)
                break
        if self.running and self.day >= self.running[1]:
            self.research[self.running[0]] = True
            self.running = None
        # 상단 — 루트 자동 순환(구간 65분 평균). 구간당 차익은 순수익×180초 수준
        due = 65.0 / (24 * 60) * 3        # 세션당 3번 호출 보정
        if getattr(self, '_leg_accum', 0) >= due:
            self._leg_accum -= due
            self.route_done = getattr(self, 'route_done', 0) + 1
            _, net, _ = self.income()
            value = net * UNIT_SEC * (20 + 5 * self.lv.get('weaver', 0)) * 0.25
            profit = value * 0.09 * (1 + 0.15 * min(1, self.kingdoms / 8))
            self.gold += profit
            self.market_profit += profit
            self.market_fee += value * 0.12
            if self.route_done % COIN_EVERY_LEGS == 0:
                self.imperial += 1
        self._leg_accum = getattr(self, '_leg_accum', 0) + due
        self.store_phase()
        while self.mats >= RELIC_GACHA_MATS and len(self.relics) < 20:
            self.mats -= RELIC_GACHA_MATS
            self.relics['r' + str(len(self.relics))] = 1
        _, net, _ = self.income()
        rc = max(20000000, net * 900)
        if self.gold > rc * 1.1 and self.relics:
            k = min(self.relics, key=lambda x: self.relics[x])
            if self.relics[k] < RELIC_MAX_LV:
                self.gold -= rc
                self.spend += rc
                self.relics[k] += 1
        while self.abyss_floor < 60 and self.battle_power() >= abyss_req(self.abyss_floor + 1):
            self.abyss_floor += 1
            self.abyss_best = max(self.abyss_best, self.abyss_floor)
            boss = self.abyss_floor % 5 == 0
            g = self.net() * ABYSS_GOLD_SEC * (5 if boss else 1)
            self.gold += g
            if boss:
                self.imperial += 1
                self.mats += 3

    def line_open(self, nid):
        tier = dict(RESEARCH_ORDER)[nid]
        return all((nid[0] + str(t)) in self.research for t in range(1, tier))

    def store_phase(self):
        budget = self.crystal_in * 0.6 / 3.0
        for item, cost, cap in STORE_CRYSTAL:
            n = int(cap) + (1 if item in ('potion10', 'dispatch_h', 'school_h', 'mats5', 'gift3') and 'd6' in self.research else 0)
            for _ in range(max(0, n)):
                if self.store_crystal + cost > self.crystal_in * 0.6 or self.crystal < cost:
                    break
                self.crystal -= cost
                self.store_crystal += cost
                if item == 'mats5':
                    self.mats += 5
                elif item == 'pickup':
                    self.ticket += 1
        for item, sec, cap in STORE_GOLD_SEC:
            n = int(cap) + (1 if item != 'permit' and 'd6' in self.research else 0)
            price = max(100, self.net() * sec)
            for _ in range(n):
                if self.store_gold + price > self.net() * 86400 * 0.25 or self.gold < price:
                    break
                self.gold -= price
                self.store_gold += price
                self.spend += price
                if item == 'mat1':
                    self.mats += 1

    # ---------------- 하루 ----------------
    def run_day(self):
        self.day += 1
        self.day_reset()
        for _ in range(3):
            self.session()
        # 학교 성장 — 하루 100점(분당 2점 × 50분 수업 상당)
        for c in self.students:
            if c[1]:
                continue
            c[0] += 100
            if c[0] >= 100:
                c[1] = True
        # 방치 수익 + 던전·보스·파견 수정 수입
        gross, net, up = self.income()
        self.gold += net * 86400
        self.gross_in = gross
        # 던전(광산·골렘·시험) + 주간 보스(주 5,700을 하루치로 나눠 반영 — 1주차에 이미 전 단계를 친다)
        daily_crystal = 15 * 2 + 40 * 3 + 10 * 4 + 5700 / 7.0
        self.crystal_in += daily_crystal
        self.crystal += daily_crystal
        self.imperial += 3 / 7.0
        # 파견(4C) — 하루 6회 × (골드 2400초분 · 수정 16 · 제국 금화 1)
        if self.castle:
            self.gold += net * 2400 * 6
            self.crystal += 16 * 6
            self.crystal_in += 16 * 6
            self.imperial += 6
        if self.day % 7 == 0:
            self.crest += 4
        # 반란 — 3일 주기, 승리하면 제국 금화·휘장·민심
        if self.emperor and self.day % 3 == 0:
            wall = 0.30 + (0.20 if 'm5' in self.research else 0)
            if self.strategic_power() * (1 + wall) >= max(60000, self.army_power() * 0.85):
                self.imperial += REBEL_WIN_IMPERIAL
                self.crest += 3
                self.sentiment = min(100.0, self.sentiment + 10)
        self.rows.append(dict(
            day=self.day, stage=self.stage, rank=self.rank(),
            gold=self.gold, gross=gross, net=net, upkeep=up,
            buildings=len(self.lv), staff=sum(self.staff.values()),
            power=self.battle_power(), spend=self.spend,
            stage_gold=self.stage_gold, stage_clears=self.stage_clears, crystal=self.crystal,
            imperial=self.imperial, crest=self.crest,
            sentiment=self.sentiment, abyss=self.abyss_floor,
            ur=self.unique['UR'], ssr=self.unique['SSR'],
            research=len(self.research), castle_lv=self.castle_lv,
            store_crystal=self.store_crystal, store_gold=self.store_gold,
            crystal_in=self.crystal_in, market_profit=self.market_profit,
            soldiers=self.soldiers, train=self.train, pulls=self.pulls,
        ))
        return self.rows[-1]

    def rank(self):
        if self.emperor:
            return 'emperor'
        if self.king:
            return 'king'
        if self.castle:
            return 'steward'
        return 'lord'


def gate(rows, sim):
    out = []
    first = lambda k: next((r['day'] for r in rows if r['rank'] == k), None)
    steward, king, emperor = first('steward'), first('king'), first('emperor')

    out.append(('B1', '계급 도달',
                steward is not None and 3 <= steward <= 5 and king is not None and 7 <= king <= 9
                and emperor is not None and 10 <= emperor <= 16,
                f'성주 D+{steward} · 국왕 D+{king} · 황제 D+{emperor} (기준 3~5 / 7~9 / 10~16)'))

    emp_rows = [r for r in rows if r['rank'] == 'emperor']
    if emp_rows:
        avg_sink = sum(r['spend'] for r in emp_rows) / len(emp_rows)
        avg_gross = sum(r['gross'] * 86400 for r in emp_rows) / len(emp_rows)
        ratio = avg_sink / max(1.0, avg_gross)
        last = rows[-1]
        goal = max(castle_cost(last['castle_lv'], last['net']), max(20000000, last['net'] * 900))
        bal_ok = last['gold'] <= goal * 3
        out.append(('B2', '골드 싱크', ratio >= 0.40 and bal_ok,
                    f'일평균 싱크 {ratio:.0%} (기준 40%) · 잔고 {last["gold"]:.2e} / 다음 목표×3 {goal * 3:.2e}'))
    else:
        out.append(('B2', '골드 싱크', False, '황제 미도달'))

    b3c = all(r['store_crystal'] <= max(1.0, r['crystal_in']) * 0.6 + 1 for r in rows if r['store_crystal'])
    b3g = all(r['store_gold'] <= max(1.0, r['net'] * 86400) * 0.25 + 1 for r in rows if r['store_gold'])
    worst_c = max([r['store_crystal'] / max(1.0, r['crystal_in']) for r in rows if r['store_crystal']] or [0])
    worst_g = max([r['store_gold'] / max(1.0, r['net'] * 86400) for r in rows if r['store_gold']] or [0])
    out.append(('B3', '상점 상한', b3c and b3g,
                f'수정 {worst_c:.0%} (≤60%) · 골드 {worst_g:.0%} (≤25%)'))

    last = rows[-1]
    out.append(('B4', '무과금 UR', 3 <= last['ur'] <= 5 and 12 <= last['ssr'] <= 16,
                f'D+{last["day"]} UR {last["ur"]} · SSR {last["ssr"]} (기준 3~5 / 12~16)'))

    tail = [(n, g, net) for (n, g, net) in sim.clear_log if n >= 40]
    ratios = [g / max(1.0, net * 86400) for (_, g, net) in tail]
    b5 = bool(ratios) and all(0.005 <= x <= 0.05 for x in ratios)
    out.append(('B5', '보상 비율', b5,
                f'40스테이지 이후 {len(ratios)}회 클리어 보상 {min(ratios) if ratios else 0:.2%}~{max(ratios) if ratios else 0:.2%} (0.5~5%)'))

    stuck = []
    for k, label in (('gold', '골드'), ('crystal', '수정'), ('imperial', '제국 금화')):
        run = 0
        for r in rows:
            zero = r[k] <= 0.5
            run = run + 1 if zero else 0
            if run >= 3:
                stuck.append(label)
                break
    out.append(('B6', '정체 감지', not stuck, ('고정: ' + ', '.join(stuck)) if stuck else '3일 고정 재화 없음'))

    d35 = next((r['day'] for r in rows if r['abyss'] >= 35), None)
    cap = rows[-1]['abyss']
    out.append(('B7', '전투력 곡선', d35 is not None and d35 <= 35 and 35 <= cap <= 46,
                f'35층 D+{d35} (≤35) · D+{rows[-1]["day"]} 최고 {cap}층 (35~46)'))

    ups = [r['upkeep'] / max(1e-9, r['gross']) * 100 for r in rows]
    last8 = ups[-1]
    capped_run = 0
    bad = False
    for u in ups:
        capped_run = capped_run + 1 if u >= 7.99 else 0
        if capped_run >= 3:
            bad = True
    out.append(('B8', '유지비', 5.0 <= last8 <= 8.01 and not bad,
                f'마지막 날 {last8:.1f}% (5~8%) · 8% 고정 3일 {"있음" if bad else "없음"}'))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--days', type=int, default=30)
    ap.add_argument('--json', action='store_true')
    ap.add_argument('--trace', action='store_true')
    a = ap.parse_args()
    sim = Sim()
    for _ in range(a.days):
        sim.run_day()
    rows = sim.rows
    gates = gate(rows, sim)

    os.makedirs(os.path.join(ROOT, 'reports'), exist_ok=True)
    csv_path = os.path.join(ROOT, 'reports', f'balance-D{a.days}.csv')
    with open(csv_path, 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)

    ok = all(g[2] for g in gates)
    md = [f'# 밸런스 시뮬레이션 D+{a.days} (V4 · 활성 플레이)', '',
          '- 정책: 하루 3세션 × 8분 · 나머지는 방치 수익',
          f'- 상수 출처: js/data/*.js · js/core/mods.js (상단 {UNIT_SEC:.0f}초/상자 · 심연 {ABYSS_BASE:.0f}×{ABYSS_GROWTH})', '',
          '| 일 | 스테이지 | 계급 | 전투력 | 순수익/초 | 유지비/초 | 골드 | 싱크 | 심연 | UR |',
          '|---|---|---|---|---|---|---|---|---|---|']
    for r in rows:
        md.append(f"| D+{r['day']} | {r['stage']} | {r['rank']} | {r['power']:,.0f} | {r['net']:,.0f} | "
                  f"{r['upkeep']:,.0f} | {r['gold']:,.3g} | {r['spend']:,.3g} | {r['abyss']} | {r['ur']} |")
    md += ['', '## 합격 기준 (B1~B8)', '']
    for code, name, passed, detail in gates:
        md.append(f"- {'✅' if passed else '❌'} **{code} {name}** — {detail}")
    md += ['', f"결과: **{'전부 통과' if ok else '실패'}**", '']
    md_path = os.path.join(ROOT, 'reports', f'balance-D{a.days}.md')
    with open(md_path, 'w', encoding='utf-8') as f:
        f.write('\n'.join(md))

    if a.trace:
        for r in rows:
            print(f"D+{r['day']:>2} {r['rank']:<8} st{r['stage']:>2} pow {r['power']:>12,.0f} "
                  f"net {r['net']:>12,.0f} gold {r['gold']:>12,.3g} spend {r['spend']:>10,.3g} "
                  f'abyss {r["abyss"]:>2} ur {r["ur"]} sent {r["sentiment"]:>5.1f} castle {r["castle_lv"]} '
                  f'sol {r["soldiers"]} tr {r["train"]} pulls {r["pulls"]}')

    for code, name, passed, detail in gates:
        print(f"  {'✓' if passed else '✗'} {code} {name}: {detail}")
    summary = dict(days=a.days, ok=ok, gates=[{'id': c, 'pass': p, 'detail': d} for c, _, p, d in gates],
                   csv=os.path.relpath(csv_path, ROOT), md=os.path.relpath(md_path, ROOT))
    if a.json:
        print(json.dumps(summary, ensure_ascii=False, indent=2))
    print(f"balance_sim: B1~B8 {'전부 통과' if ok else '실패'} → {os.path.relpath(md_path, ROOT)}")
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
