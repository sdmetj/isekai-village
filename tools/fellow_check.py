#!/usr/bin/env python3
"""fellow_check.py — 동료 데이터 검사 (V4 4B, §5.2)

검사 항목
 ① id 중복 0 · ② 이름(ko/ja) 중복 0
 ③ 등급/속성/역할 분포가 로스터 표와 일치 (40명·70명 표 · 100명 목표 대비)
 ④ 대사 5줄 · KR/JP 같은 줄 수 · 한 줄 40자 이내
 ⑤ {lord} 호칭 줄이 언어별 1줄 이상
 ⑥ 스킬 type이 역할과 맞는가 (battle=nuke/sweep · manage=heal/buff/guard · balance=buff/debuff)
 ⑦ 계수·쿨 범위 — 신규(n*): §5.3 등급 범위 / 기존: 완만한 범위(경고만)
 ⑧ home이 실존 시설
 ⑨ 이름/칭호/스킬명/설명 ko·ja 쌍
 ⑩ §5.3 슬롯 표(n01~n40)의 등급·속성·역할·home·type·coef·cd 일치
 ⑪ 신규 n* 이름 규칙 — 2~3음절, 기존 로스터와 첫 글자 중복 금지(§5.4)

사용: python3 tools/fellow_check.py [--json] [--live 70]
종료 코드 1 = 배포 차단.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'js', 'data')

ELEMENTS = {'happy', 'diligent', 'wisdom', 'brave', 'free'}
ROLES = {'battle', 'manage', 'balance'}
GRADES = {'R', 'SR', 'SSR', 'UR'}
HOME_OK = {'inn', 'forge', 'herbal', 'magic', 'guild', 'onsen', 'bakery', 'weaver'}
ROLE_TYPES = {
    'battle': {'nuke', 'sweep', 'aoe'},
    'manage': {'heal', 'buff', 'guard'},
    'balance': {'buff', 'debuff', 'aoe'},
}
SUPPORT = {'buff', 'debuff', 'guard'}

# §5.1 100명 목표 — 4B-1(40명)·4B-2(70명) 시점의 중간값을 함께 본다
TARGET_100 = {'R': 25, 'SR': 35, 'SSR': 28, 'UR': 12}
TARGET_100_EL = {'happy': 21, 'diligent': 20, 'wisdom': 21, 'brave': 19, 'free': 19}
TARGET_100_ROLE = {'battle': 35, 'manage': 33, 'balance': 32}
# 4B-1 = 기존 30 + n01~n10 (전원 R)
LIVE_40 = {'R': 20, 'SR': 11, 'SSR': 8, 'UR': 1}
LIVE_40_EL = {'happy': 8, 'diligent': 6, 'wisdom': 11, 'brave': 7, 'free': 8}
LIVE_40_ROLE = {'manage': 15, 'battle': 13, 'balance': 12}
# 4B-2 = 기존 30 + n01~n40 (§5.3 1~40번: R15·SR24·SSR1)
LIVE_70 = {'R': 25, 'SR': 35, 'SSR': 9, 'UR': 1}
LIVE_70_EL = {'happy': 16, 'diligent': 13, 'wisdom': 14, 'brave': 13, 'free': 14}
LIVE_70_ROLE = {'battle': 25, 'manage': 24, 'balance': 21}
# 4B-3 = 100명 완성 (§5.1 목표 표와 같다)
LIVE_100 = dict(TARGET_100)
LIVE_100_EL = dict(TARGET_100_EL)
LIVE_100_ROLE = dict(TARGET_100_ROLE)

# §5.3 슬롯 표 1~40
SLOTS = {
    'n01': ('R', 'diligent', 'manage', 'forge', 'buff', 1.27, 9),
    'n02': ('R', 'happy', 'battle', 'inn', 'sweep', 1.27, 9),
    'n03': ('R', 'happy', 'balance', 'inn', 'buff', 1.35, 8),
    'n04': ('R', 'free', 'manage', 'onsen', 'buff', 1.35, 9),
    'n05': ('R', 'free', 'manage', 'onsen', 'heal', 1.35, 7),
    'n06': ('R', 'wisdom', 'balance', 'magic', 'buff', 1.2, 6),
    'n07': ('R', 'brave', 'battle', 'guild', 'sweep', 1.2, 9),
    'n08': ('R', 'wisdom', 'manage', 'herbal', 'buff', 1.27, 8),
    'n09': ('R', 'brave', 'balance', 'guild', 'debuff', 1.35, 6),
    'n10': ('R', 'wisdom', 'balance', 'magic', 'debuff', 1.27, 7),
    'n11': ('R', 'happy', 'balance', 'bakery', 'buff', 1.2, 6),
    'n12': ('R', 'diligent', 'battle', 'forge', 'nuke', 1.35, 8),
    'n13': ('R', 'brave', 'battle', 'guild', 'nuke', 1.2, 6),
    'n14': ('R', 'diligent', 'battle', 'forge', 'nuke', 1.2, 9),
    'n15': ('R', 'brave', 'manage', 'guild', 'buff', 1.2, 6),
    'n16': ('SR', 'happy', 'manage', 'bakery', 'buff', 1.55, 9),
    'n17': ('SR', 'brave', 'battle', 'guild', 'nuke', 1.48, 9),
    'n18': ('SR', 'diligent', 'balance', 'forge', 'debuff', 1.48, 7),
    'n19': ('SR', 'brave', 'balance', 'guild', 'buff', 1.4, 7),
    'n20': ('SR', 'happy', 'battle', 'bakery', 'nuke', 1.4, 6),
    'n21': ('SR', 'happy', 'battle', 'bakery', 'sweep', 1.55, 6),
    'n22': ('SR', 'brave', 'battle', 'guild', 'nuke', 1.48, 8),
    'n23': ('SR', 'wisdom', 'battle', 'herbal', 'nuke', 1.4, 7),
    'n24': ('SR', 'diligent', 'manage', 'weaver', 'heal', 1.4, 8),
    'n25': ('SR', 'brave', 'battle', 'guild', 'sweep', 1.4, 8),
    'n26': ('SR', 'wisdom', 'battle', 'magic', 'nuke', 1.4, 7),
    'n27': ('SR', 'happy', 'manage', 'bakery', 'buff', 1.48, 8),
    'n28': ('SR', 'diligent', 'balance', 'weaver', 'buff', 1.48, 7),
    'n29': ('SR', 'free', 'battle', 'onsen', 'nuke', 1.55, 6),
    'n30': ('SR', 'free', 'balance', 'onsen', 'buff', 1.4, 7),
    'n31': ('SR', 'happy', 'balance', 'inn', 'debuff', 1.4, 8),
    'n32': ('SR', 'free', 'balance', 'onsen', 'buff', 1.55, 6),
    'n33': ('SR', 'free', 'manage', 'onsen', 'buff', 1.55, 8),
    'n34': ('SR', 'diligent', 'balance', 'forge', 'buff', 1.48, 8),
    'n35': ('SR', 'free', 'balance', 'onsen', 'buff', 1.4, 7),
    'n36': ('SR', 'diligent', 'manage', 'forge', 'heal', 1.55, 9),
    'n37': ('SR', 'happy', 'manage', 'inn', 'heal', 1.48, 9),
    'n38': ('SR', 'wisdom', 'manage', 'magic', 'heal', 1.4, 9),
    'n39': ('SR', 'free', 'manage', 'onsen', 'buff', 1.55, 7),
    'n40': ('SSR', 'happy', 'battle', 'bakery', 'nuke', 1.6, 8),
    'n41': ('SSR', 'wisdom', 'balance', 'magic', 'debuff', 1.75, 7),
    'n42': ('SSR', 'free', 'manage', 'onsen', 'heal', 1.68, 6),
    'n43': ('SSR', 'diligent', 'balance', 'weaver', 'debuff', 1.75, 7),
    'n44': ('SSR', 'diligent', 'balance', 'forge', 'buff', 1.6, 9),
    'n45': ('SSR', 'free', 'manage', 'onsen', 'buff', 1.6, 7),
    'n46': ('SSR', 'brave', 'balance', 'guild', 'debuff', 1.75, 8),
    'n47': ('SSR', 'brave', 'manage', 'guild', 'heal', 1.75, 8),
    'n48': ('SSR', 'diligent', 'manage', 'forge', 'buff', 1.6, 8),
    'n49': ('SSR', 'diligent', 'battle', 'forge', 'nuke', 1.68, 8),
    'n50': ('SSR', 'wisdom', 'balance', 'herbal', 'buff', 1.75, 7),
    'n51': ('SSR', 'free', 'manage', 'onsen', 'buff', 1.6, 7),
    'n52': ('SSR', 'wisdom', 'manage', 'magic', 'heal', 1.6, 7),
    'n53': ('SSR', 'brave', 'battle', 'guild', 'sweep', 1.68, 8),
    'n54': ('SSR', 'happy', 'battle', 'bakery', 'nuke', 1.6, 9),
    'n55': ('SSR', 'diligent', 'battle', 'weaver', 'nuke', 1.6, 7),
    'n56': ('SSR', 'brave', 'battle', 'guild', 'nuke', 1.6, 6),
    'n57': ('SSR', 'happy', 'battle', 'inn', 'sweep', 1.68, 9),
    'n58': ('SSR', 'happy', 'balance', 'bakery', 'debuff', 1.6, 7),
    'n59': ('SSR', 'wisdom', 'balance', 'magic', 'debuff', 1.6, 9),
    'n60': ('UR', 'brave', 'battle', 'guild', 'sweep', 2.0, 7),
    'n61': ('UR', 'diligent', 'manage', 'weaver', 'buff', 1.85, 7),
    'n62': ('UR', 'wisdom', 'battle', 'herbal', 'sweep', 1.85, 7),
    'n63': ('UR', 'happy', 'battle', 'inn', 'sweep', 1.85, 8),
    'n64': ('UR', 'free', 'manage', 'onsen', 'buff', 2.0, 9),
    'n65': ('UR', 'diligent', 'manage', 'weaver', 'buff', 2.0, 8),
    'n66': ('UR', 'wisdom', 'battle', 'herbal', 'sweep', 1.93, 8),
    'n67': ('UR', 'wisdom', 'balance', 'herbal', 'debuff', 1.85, 7),
    'n68': ('UR', 'happy', 'balance', 'inn', 'buff', 2.0, 7),
    'n69': ('UR', 'brave', 'balance', 'guild', 'buff', 1.85, 6),
    'n70': ('UR', 'free', 'balance', 'onsen', 'buff', 1.93, 7),
}
# 지원형은 표의 상대값을 기존 모델 스케일로 옮긴다 (coef×0.1, debuff×0.15 — 소수 둘째 자리)
def slot_coef(stype: str, raw: float) -> float:
    if stype == 'buff':
        return round(raw * 0.1, 2)
    if stype == 'debuff':
        return round(raw * 0.15, 2)
    return raw


def read(path):
    with open(os.path.join(DATA, path), encoding='utf-8') as f:
        return f.read()


def parse_meta(src):
    out = []
    for m in re.finditer(r"\{\s*id: '(\w+)', grade: '(\w+)', el: '(\w+)', role: '(\w+)', home: '(\w+)',"
                         r"\s*name: \{ ko: '([^']*)', ja: '([^']*)' \},"
                         r"\s*title: \{ ko: '([^']*)', ja: '([^']*)' \},"
                         r"\s*unlock: \{[^}]*\},", src):
        out.append(dict(id=m.group(1), grade=m.group(2), el=m.group(3), role=m.group(4), home=m.group(5),
                        name_ko=m.group(6), name_ja=m.group(7), title_ko=m.group(8), title_ja=m.group(9)))
    return out


def parse_entries(src, var):
    """`var = { id: {...}, ... }` 안의 항목을 id → 본문 텍스트로"""
    i = src.index(var)
    body = src[i:]
    out, order = {}, []
    for m in re.finditer(r'^  (\w+): \{\n(.*?)^  \},$', body, re.S | re.M):
        out[m.group(1)] = m.group(2)
        order.append(m.group(1))
    return out, order


def lines_of(body, lang):
    m = re.search(r'\b' + lang + r': \[\n(.*?)\n    \],', body, re.S)
    if not m:
        return None
    return re.findall(r"^\s*'((?:[^'\\]|\\.)*)',", m.group(1), re.M)


def scalar(body, key):
    m = re.search(r"\b" + key + r": ([0-9.]+)", body)
    return float(m.group(1)) if m else None


def pair(body, key):
    m = re.search(r"\b" + key + r": \{ ko: '([^']*)', ja: '([^']*)' \}", body)
    return (m.group(1), m.group(2)) if m else (None, None)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--json', action='store_true')
    ap.add_argument('--live', type=int, default=100, help='지금 라이브 로스터 인원 (기본 100)')
    ap.add_argument('--verbose', action='store_true', help='기존 30명 경고를 항목별로 출력')
    a = ap.parse_args()

    meta_src = read('fellows.js')
    story_src = read('fellow_stories.js')
    skill_src = read('fellow_skills.js')
    metas = parse_meta(meta_src)
    stories, _ = parse_entries(story_src, 'FELLOW_STORIES')
    skills, _ = parse_entries(skill_src, 'FELLOW_SKILLS')

    F = []
    findings = []   # 배포 차단 (신규 n*, 구조·분포)
    warns = []      # 기존 30명 데이터 — v3.2 원문을 그대로 옮겼으므로 고치지 않고 경고만

    def bad(fid, msg):
        if fid in SLOTS or (fid.startswith('n') and fid[1:].isdigit()) or fid == '-':
            findings.append((fid, msg))
        else:
            warns.append((fid, msg))

    ids = [m['id'] for m in metas]
    for m in metas:
        fid = m['id']
        F.append(dict(m, story=stories.get(fid), skill_text=skills.get(fid)))
        if fid not in stories:
            bad(fid, '대사(fellow_stories) 없음')
        if fid not in skills:
            bad(fid, '스킬(fellow_skills) 없음')
    # ① id 중복
    for fid in {x for x in ids if ids.count(x) > 1}:
        bad(fid, 'id 중복')
    # ② 이름 중복
    for key, label in (('name_ko', '이름 ko'), ('name_ja', '이름 ja')):
        seen = {}
        for m in metas:
            k = m[key]
            if k in seen:
                bad(m['id'], f'{label} 중복: {k} ({seen[k]})')
            seen[k] = m['id']
    # ②-b §5.4 이름 규칙 — 신규 n*은 2~3음절, 기존 로스터와 첫 글자 중복 금지
    firsts = {}
    for m in metas:
        firsts.setdefault(m['name_ko'][0], []).append(m['id'])
    for m in metas:
        fid = m['id']
        if not (fid.startswith('n') and fid[1:].isdigit()):
            continue
        k = m['name_ko']
        if not (2 <= len(k) <= 3):
            bad(fid, f'이름 {k} {len(k)}음절 (2~3음절)')
        shared = [x for x in firsts.get(k[0], []) if x != fid]
        if shared:
            bad(fid, f'이름 첫 글자 중복: {k[0]} ({shared[0]})')
    # ③ 분포
    def dist(key):
        d = {}
        for m in metas:
            d[m[key]] = d.get(m[key], 0) + 1
        return d
    dg, de, dr = dist('grade'), dist('el'), dist('role')
    live = len(metas)
    if live == a.live:
        if a.live == 40:
            exp = [(dg, LIVE_40, '등급'), (de, LIVE_40_EL, '속성'), (dr, LIVE_40_ROLE, '역할')]
        elif a.live == 70:
            exp = [(dg, LIVE_70, '등급'), (de, LIVE_70_EL, '속성'), (dr, LIVE_70_ROLE, '역할')]
        else:
            exp = [(dg, LIVE_100, '등급'), (de, LIVE_100_EL, '속성'), (dr, LIVE_100_ROLE, '역할')]
        for got, want, label in exp:
            for k in set(got) | set(want):
                if got.get(k, 0) != want.get(k, 0):
                    bad('-', f'{label} 분포 {k}: {got.get(k, 0)} (기대 {want.get(k, 0)}) — {a.live}명 표')
    else:
        bad('-', f'로스터 {live}명 — --live {live} 표가 없다 (40·70·100만 정의)')

    for m in F:
        fid = m['id']
        # ⑧ 값 검증
        if m['grade'] not in GRADES:
            bad(fid, f'등급 이상: {m["grade"]}')
        if m['el'] not in ELEMENTS:
            bad(fid, f'속성 이상: {m["el"]}')
        if m['role'] not in ROLES:
            bad(fid, f'역할 이상: {m["role"]}')
        if m['home'] not in HOME_OK:
            bad(fid, f'home 시설 없음: {m["home"]}')
        # ⑨ 이름/칭호 쌍
        for k, label in (('name_ko', '이름 ko'), ('name_ja', '이름 ja'), ('title_ko', '칭호 ko'), ('title_ja', '칭호 ja')):
            if not m[k].strip():
                bad(fid, f'{label} 비어 있음')
        # ④⑤ 대사
        if m['story'] is not None:
            ko = lines_of(m['story'], 'ko') or []
            ja = lines_of(m['story'], 'ja') or []
            if len(ko) != 5:
                bad(fid, f'대사 ko {len(ko)}줄 (5줄 필요)')
            if len(ja) != 5:
                bad(fid, f'대사 ja {len(ja)}줄 (5줄 필요)')
            if len(ko) != len(ja):
                bad(fid, '대사 ko/ja 줄 수 불일치')
            for i, ln in enumerate(ko):
                if len(ln) > 40:
                    bad(fid, f'대사 ko {i + 1}줄 {len(ln)}자 (40자 이내)')
            if not any('{lord}' in x for x in ko):
                bad(fid, '{lord} 호칭 줄 없음 (ko)')
            if not any('{lord}' in x for x in ja):
                bad(fid, '{lord} 호칭 줄 없음 (ja)')
            for ln in ko + ja:
                if '{이름}' in ln or '{name}' in ln:
                    bad(fid, '{이름}/{name} 자리표시자 사용 금지')
        # ⑥⑦ 스킬
        s = m['skill_text']
        if s:
            mt = re.search(r"type: '(\w+)'", s)
            stype = mt.group(1) if mt else None
            coef = scalar(s, 'coef')
            cd = scalar(s, 'cd')
            if stype not in ROLE_TYPES.get(m['role'], set()):
                bad(fid, f'스킬 type {stype} ∉ 역할 {m["role"]}')
            if coef is None or cd is None:
                bad(fid, 'coef/cd 없음')
            else:
                if fid in SLOTS:
                    _, _, _, _, want_type, raw, want_cd = SLOTS[fid]
                    if stype != want_type:
                        bad(fid, f'type {stype} (표 {want_type})')
                    exp = slot_coef(want_type, raw)
                    if abs(coef - exp) > 0.001:
                        bad(fid, f'coef {coef} (표 환산 {exp})')
                    if int(cd) != want_cd:
                        bad(fid, f'cd {int(cd)} (표 {want_cd})')
                elif stype in SUPPORT:
                    if not (0.06 <= coef <= 0.40):
                        bad(fid, f'지원형 coef {coef} 범위 밖 (0.06~0.40)')
                else:
                    rng = {'R': (0.8, 1.6), 'SR': (1.1, 2.3), 'SSR': (1.5, 3.3), 'UR': (1.8, 3.4)}[m['grade']]
                    if not (rng[0] <= coef <= rng[1]):
                        bad(fid, f'coef {coef} 범위 밖 ({m["grade"]} {rng[0]}~{rng[1]})')
                if not (5 <= cd <= 14):
                    bad(fid, f'cd {int(cd)} 범위 밖 (5~14)')
                if stype in ('buff', 'debuff'):
                    b = scalar(s, 'buff')
                    if b is None:
                        bad(fid, f'{stype} 스킬에 buff 비율 없음')
                    elif not (0.05 <= b <= 0.4):
                        bad(fid, f'buff {b} 범위 밖 (0.05~0.4)')
            for key in ('name', 'desc'):
                ko, ja = pair(s, key)
                if not ko or not ja:
                    bad(fid, f'스킬 {key} ko/ja 쌍 누락')

    # ⑩ 표에 있는데 로스터에 없는 id
    for fid in SLOTS:
        if fid not in ids:
            bad(fid, '§5.3 표에 있는데 로스터에 없음')

    # 제목 40자·이름 3음절 안내(경고성)
    summary = {
        'ok': not findings,
        'warnings': len(warns),
        'roster': live,
        'grades': dg, 'elements': de, 'roles': dr,
        'findings': findings,
    }
    if a.json:
        print(json.dumps(summary, ensure_ascii=False, indent=2))
    if warns:
        print(f'⚠ 기존 30명 경고 {len(warns)}건 (v3.2 원문 유지 — 배포 차단 아님)')
        if a.verbose:
            for fid, msg in warns:
                print(f'  [{fid}] {msg}')
    if findings:
        print(f'✗ fellow_check: {len(findings)}건 (로스터 {live}명)')
        for fid, msg in findings:
            print(f'  [{fid}] {msg}')
        return 1
    print(f'✓ fellow_check: {live}명 · id/이름 유일 · 대사 5줄 ko/ja · {{lord}} 호칭 · '
          f'스킬 type·계수 범위 · home 실존 — 0 findings')
    return 0


if __name__ == '__main__':
    sys.exit(main())
