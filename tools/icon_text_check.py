#!/usr/bin/env python3
"""아이콘 마크업이 텍스트로 노출되는 곳을 찾는 점검기.

toast()/confirmBox()/openModal() 제목처럼 esc()로 이스케이프되거나 textContent로
들어가는 자리에 icon()/chip()/<svg> 같은 HTML 문자열이 들어가면 화면에
`<svg viewBox=...` 코드가 그대로 보인다(v3.0.13에서 휘장 교환 토스트가 이 버그였다).

사용:  python3 tools/icon_text_check.py isekai-village/js
"""
import glob
import os
import re
import sys

HTML_HINTS = ('icon(', '<svg', 'chip(', 'rewardChips', 'rankEmblem(')
TEXT_APIS = ('toast', 'confirmBox')


def calls(src, name):
    """name( ... ) 호출의 (줄번호, 인자 문자열) 목록."""
    out = []
    for m in re.finditer(r'(?<![\w.])' + name + r'\s*\(', src):
        i = m.end()
        depth, j = 1, i
        while j < len(src) and depth > 0:
            c = src[j]
            if c == '(':
                depth += 1
            elif c == ')':
                depth -= 1
            j += 1
        out.append((src[:m.start()].count('\n') + 1, src[i:j - 1]))
    return out


def scan(paths):
    findings = []
    for root in paths:
        files = [root] if os.path.isfile(root) else glob.glob(
            os.path.join(root, '**', '*.js'), recursive=True)
        for f in sorted(files):
            src = open(f, encoding='utf-8').read()
            for api in TEXT_APIS:
                for line, arg in calls(src, api):
                    # opts.html 로 명시한 호출은 내부 마크업을 의도한 것이므로 통과
                    if re.search(r'\bhtml\s*:\s*true\b', arg):
                        continue
                    first = arg.lstrip()
                    # 첫 인자만 본다 (opts 객체의 icon: 'crown' 등은 정상)
                    if first.startswith('{'):
                        continue
                    if any(h in arg.split(',{')[0] for h in HTML_HINTS):
                        findings.append((f, line, api, ' '.join(arg.split())[:120]))
            for m in re.finditer(r'esc\(\s*(icon|chip|rankEmblem)\(', src):
                findings.append((f, src[:m.start()].count('\n') + 1,
                                 'esc()', src[m.start():m.start() + 80]))
    return findings


def main():
    paths = sys.argv[1:] or ['isekai-village/js']
    findings = scan(paths)
    for f, line, api, frag in findings:
        print(f'{f}:{line}: {api} → {frag}')
    print(f'--- {len(findings)} findings')
    return 1 if findings else 0


if __name__ == '__main__':
    sys.exit(main())
