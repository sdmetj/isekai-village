"""map_plots.js에서 PADS/SLOTS/BUILDING_ART_W를 읽는 공용 도우미.

JS 모듈을 Node 없이 읽기 위해, 이 파일의 데이터 블록은 JSON과 같은 모양
(작은따옴표·주석 없는 리터럴)으로 유지한다. 그래도 방어적으로 정규화한다.
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAP_PLOTS = os.path.join(ROOT, 'js', 'data', 'map_plots.js')


def _block(src, name):
    m = re.search(r'export\s+const\s+' + name + r'\s*=\s*', src)
    if not m:
        raise ValueError(f'{name} 블록을 찾지 못했습니다')
    i = m.end()
    depth = 0
    start = None
    for j in range(i, len(src)):
        c = src[j]
        if c == '{':
            depth += 1
            if start is None:
                start = j
        elif c == '}':
            depth -= 1
            if depth == 0 and start is not None:
                return src[start:j + 1]
    raise ValueError(f'{name} 블록이 닫히지 않았습니다')


def _to_json(text):
    t = text.replace("'", '"')
    t = re.sub(r'([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:', r'\1"\2":', t)
    t = re.sub(r',(\s*[}\]])', r'\1', t)
    return json.loads(t)


def load():
    with open(MAP_PLOTS, encoding='utf-8') as f:
        src = f.read()
    pads = _to_json(_block(src, 'PADS'))
    slots = _to_json(_block(src, 'SLOTS'))
    widths = _to_json(_block(src, 'BUILDING_ART_W'))
    art = _to_json(_block(src, 'MAP_ART'))
    return dict(pads=pads, slots=slots, widths=widths, art=art, src=src)


if __name__ == '__main__':
    d = load()
    for st, ps in d['pads'].items():
        print(st, len(ps), [p['id'] for p in ps])
    print(d['slots'])
    print(MAP_PLOTS)
