#!/usr/bin/env python3
"""live_shot.py — 배포된 라이브 사이트를 393×852로 열어 대표 화면을 찍는다.

사용: LD_LIBRARY_PATH=/workspace/.local/chromelibs python3 tools/live_shot.py
결과: /workspace/downloads/asteria_v42_{home,map,castle}_393.png
"""
import os
import time

from playwright.sync_api import sync_playwright

BASE = 'https://sdmetj.github.io/isekai-village/'
OUT = '/workspace/downloads'

SETUP = """() => {
  const lord = document.querySelector('#in-lord');
  if (lord) {
    lord.value = '성윤';
    const terr = document.querySelector('#in-terr');
    if (terr) terr.value = '새벽빛 영지';
    document.querySelector('#name-ok').click();
  }
}"""

CHEAT = """(key) => {
  const b = document.createElement('button');
  b.dataset.act = 'cheat'; b.dataset.key = key;
  document.body.appendChild(b); b.click(); b.remove();
}"""

CLOSE = """() => { const s = document.querySelector('.sheet-back'); if (s) s.click(); }"""

DAY = """() => {
  const s = document.querySelector('.map-stage');
  if (s) s.dataset.phase = 'day';
  document.querySelectorAll('.w-bubble.on').forEach((b) => b.classList.remove('on'));
}"""

CLEAR_BUBBLES = """() => {
  document.querySelectorAll('.w-bubble.on').forEach((b) => b.classList.remove('on'));
}"""

DISMISS = """async () => {
  let n = 0;
  for (let i = 0; i < 15; i++) {
    const btns = [...document.querySelectorAll('.modal-back button')].filter((b) => b.offsetParent !== null);
    const b = btns.find((x) => /계속|닫기|확인|건너뛰기|시작/.test(x.textContent));
    if (!b) break;
    b.click();
    n += 1;
    await new Promise((r) => setTimeout(r, 480));
  }
  return n;
}"""


def main():
    os.makedirs(OUT, exist_ok=True)
    errors = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2)
        pg = ctx.new_page()
        pg.on('console', lambda m: errors.append(f'{m.type}: {m.text}') if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
        pg.goto(BASE, wait_until='load')
        pg.wait_for_timeout(2500)
        pg.evaluate(SETUP)
        pg.wait_for_timeout(1200)
        pg.evaluate(DISMISS)
        pg.wait_for_timeout(1200)
        pg.evaluate(DISMISS)
        pg.wait_for_timeout(600)

        # 성주 · 국왕
        pg.evaluate(CHEAT, 'steward')
        pg.wait_for_timeout(800)
        pg.evaluate(CLOSE)
        pg.wait_for_timeout(700)
        pg.evaluate(CHEAT, 'king')
        pg.wait_for_timeout(900)
        pg.evaluate(CLOSE)
        pg.wait_for_timeout(700)
        pg.evaluate(DISMISS)
        pg.wait_for_timeout(800)

        # 집·골드 조금 채워 라벨을 자연스럽게
        pg.evaluate(CHEAT, 'gold')
        pg.wait_for_timeout(700)
        pg.evaluate(CLOSE)
        pg.wait_for_timeout(500)
        for _ in range(3):
            pg.evaluate(DISMISS)
            pg.wait_for_timeout(700)
        pg.evaluate(DAY)
        pg.wait_for_timeout(2400)
        pg.evaluate(CLEAR_BUBBLES)
        pg.wait_for_timeout(120)
        pg.screenshot(path=f'{OUT}/asteria_v42_home_393.png')

        # 내정 서랍
        pg.evaluate("""() => { const b = document.createElement('button'); b.dataset.act = 'openSteward'; document.body.appendChild(b); b.click(); b.remove(); }""")
        pg.wait_for_timeout(1200)
        pg.screenshot(path=f'{OUT}/asteria_v42_castle_393.png')
        pg.evaluate(CLOSE)
        pg.wait_for_timeout(600)

        # 대륙 정벌
        pg.evaluate("""() => { const b = document.createElement('button'); b.dataset.act = 'openDomain'; b.dataset.tab = 'kingdom'; document.body.appendChild(b); b.click(); b.remove(); }""")
        pg.wait_for_timeout(1200)
        pg.screenshot(path=f'{OUT}/asteria_v42_map_393.png')

        metrics = pg.evaluate("""() => ({
            sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
            build: window.__build, errs: (window.__errors || []).slice(0, 5)
        })""")
        print({'metrics': metrics, 'console': errors[:10]})
        b.close()


if __name__ == '__main__':
    main()
