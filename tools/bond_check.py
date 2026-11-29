#!/usr/bin/env python3
"""bond_check.py — 인연(§5.8-3) 데이터 검사

검사
 ① 동료 전원이 정확히 한 쌍에 속한다 (중복·누락·모르는 id 0)
 ② 쌍 수 = 로스터 ÷ 2 (홀수 로스터면 실패)
 ③ id 중복 0 · 자기 자신과의 쌍 0
 ④ 쌍마다 한 줄(line ko/ja) 존재

사용: python3 tools/bond_check.py [--json]
종료 코드 1 = 배포 차단.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FELLOWS = os.path.join(ROOT, 'js', 'data', 'fellows.js')
BONDS = os.path.join(ROOT, 'js', 'data', 'bonds.js')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--json', action='store_true')
    a = ap.parse_args()

    roster = re.findall(r"id: '(\w+)', grade: '", open(FELLOWS, encoding='utf-8').read())
    src = open(BONDS, encoding='utf-8').read()
    pairs = re.findall(r"\{ id: '(b\d+)', a: '(\w+)', b: '(\w+)', (?:prize: '(\w+)', )?line: \{ ko: '([^']*)', ja: '([^']*)' \} \}", src)

    findings = []
    seen = {}
    for bid, x, y, prize, ko, ja in pairs:
        if x == y:
            findings.append(f'{bid}: 자기 자신과의 쌍 ({x})')
        for fid in (x, y):
            if fid not in roster:
                findings.append(f'{bid}: 로스터에 없는 id {fid}')
            if fid in seen:
                findings.append(f'{bid}: {fid} 중복 (이미 {seen[fid]})')
            seen[fid] = bid
        if not ko.strip() or not ja.strip():
            findings.append(f'{bid}: 한 줄 ko/ja 누락')
        if prize:
            if prize not in roster:
                findings.append(f'{bid}: prize {prize}가 로스터에 없음')
            seen.setdefault('prize:' + prize, bid)
    for fid in roster:
        if fid not in seen:
            findings.append(f'{fid}: 어떤 인연에도 속하지 않음')
    if len(roster) % 2:
        findings.append(f'로스터 {len(roster)}명(홀수) — 두 명씩 묶을 수 없음')
    if len(pairs) != len(roster) // 2:
        findings.append(f'쌍 {len(pairs)}개 (로스터 {len(roster)}명 → {len(roster) // 2}쌍 필요)')

    out = {'ok': not findings, 'roster': len(roster), 'pairs': len(pairs), 'findings': findings}
    if a.json:
        print(json.dumps(out, ensure_ascii=False, indent=2))
    if findings:
        print(f'✗ bond_check: {len(findings)}건')
        for f in findings:
            print('  ' + f)
        return 1
    print(f'✓ bond_check: {len(roster)}명 → {len(pairs)}쌍 · 전원 정확히 1쌍 · 한 줄 ko/ja')
    return 0


if __name__ == '__main__':
    sys.exit(main())
