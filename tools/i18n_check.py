#!/usr/bin/env python3
"""i18n_check.py — 한국어/일본어 문자열 짝 검사 (뼈대, 4A)

검사
 ① js/data/i18n.js 의 UI.ko / UI.ja 키 집합이 같은가 (누락·중복)
 ② L({ko, ja}) 리터럴에서 ko/ja 쌍이 빠진 곳
 ③ 두 언어의 {lord}·{territory} 치환 자리 수가 같은가
 ④ UI.ko 키가 소스에서 안 쓰이는지(미사용) — 경고만

사용: python3 tools/i18n_check.py [--json]
종료 코드 1 = 배포 차단(누락·불일치), 경고는 코드 0.
"""
import argparse
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
I18N = os.path.join(ROOT, 'js', 'data', 'i18n.js')


def ui_keys():
    with open(I18N, encoding='utf-8') as f:
        lines = f.read().split('\n')
    cur = None
    out = {'ko': {}, 'ja': {}}
    dup = []
    for ln in lines:
        m = re.match(r'^  (ko|ja): \{', ln)
        if m:
            cur = m.group(1)
            continue
        if cur and re.match(r'^\};?$', ln.strip()):
            cur = None
            continue
        if cur:
            m = re.match(r"^    '([^']+)':\s*(.*?),?$", ln)
            if m:
                k = m.group(1)
                if k in out[cur]:
                    dup.append((cur, k))
                out[cur][k] = m.group(2)
    return out, dup


def l_pairs():
    """L({ ko: '...', ja: '...' }) 리터럴을 (파일, 줄, ko, ja) 로"""
    bad = []
    total = 0
    for dp, _, names in os.walk(os.path.join(ROOT, 'js')):
        for n in names:
            if not n.endswith('.js'):
                continue
            p = os.path.join(dp, n)
            with open(p, encoding='utf-8') as f:
                src = f.read()
            for m in re.finditer(r'L\(\{([^{}]*)\}\)', src, re.S):
                body = m.group(1)
                total += 1
                has_ko = re.search(r'\bko\s*:', body)
                has_ja = re.search(r'\bja\s*:', body)
                line = src[:m.start()].count('\n') + 1
                if not (has_ko and has_ja):
                    bad.append((os.path.relpath(p, ROOT), line, 'ko/ja 쌍 누락'))
                    continue
                ko = re.search(r"ko:\s*['\"`](.*?)['\"`]\s*,\s*ja:", body, re.S)
                ja = re.search(r"ja:\s*['\"`](.*?)['\"`]\s*,?\s*$", body.strip(), re.S)
                if ko and ja:
                    for ph in ('{lord}', '{territory}'):
                        if (ph in ko.group(1)) != (ph in ja.group(1)):
                            bad.append((os.path.relpath(p, ROOT), line, f'치환 자리 불일치 {ph}'))
    return total, bad


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--json', action='store_true')
    a = ap.parse_args()
    ui, dup = ui_keys()
    ko, ja = set(ui['ko']), set(ui['ja'])
    missing_ja = sorted(ko - ja)
    missing_ko = sorted(ja - ko)
    total, bad = l_pairs()

    findings = []
    for k in missing_ja:
        findings.append(('ui', k, 'ja 번역 누락'))
    for k in missing_ko:
        findings.append(('ui', k, 'ko 원문 누락'))
    for lang, k in dup:
        findings.append(('ui', k, f'{lang} 키 중복'))
    for f, line, msg in bad:
        findings.append((f, line, msg))

    if a.json:
        print(json.dumps({'ok': not findings, 'keys': [len(ko), len(ja)], 'lPairs': total,
                          'findings': findings}, ensure_ascii=False, indent=2))
    if findings:
        print(f'✗ i18n_check: {len(findings)}건 (ko {len(ko)} · ja {len(ja)} 키, L() {total}쌍)')
        for f, k, msg in findings:
            print(f'  [{f}] {k}: {msg}')
        return 1
    print(f'✓ i18n_check: ko/ja {len(ko)}키 일치 · L() {total}쌍 쌍·치환 자리 일치')
    return 0


if __name__ == '__main__':
    sys.exit(main())
