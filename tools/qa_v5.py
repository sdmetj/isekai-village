#!/usr/bin/env python3
"""qa_v5.py — v5.0 완결판(대륙 통일 엔딩 · 뉴게임+ 계승) 실클릭 검증.

393×852 모바일 뷰포트 · 로컬 HTTP · 헤드리스 크롬.
  1) 80스테이지(황제) 실제 격파 → ending-modal.png
  2) 뉴게임+ 계승 확인 모달        → ngplus-confirm.png
  3) 2회차 진입 후 HUD·보너스      → cycle2-hud.png (+ cycle2-bonus.png)

사용: LD_LIBRARY_PATH=/workspace/.local/chromelibs python3 tools/qa_v5.py
결과: <workspace>/qa/asteria-v5/*.png · report.json
"""
import functools
import http.server
import json
import os
import socketserver
import sys
import threading
import time

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8934
OUT = os.path.abspath(os.path.join(ROOT, '..', 'qa', 'asteria-v5'))


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(('127.0.0.1', PORT), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


CLICK = """(sel) => {
  const el = document.querySelector(sel);
  if (!el) return false;
  el.click();
  return true;
}"""

CHEAT = """(key) => {
  const b = document.createElement('button');
  b.dataset.act = 'cheat'; b.dataset.key = key;
  document.body.appendChild(b); b.click(); b.remove();
  return true;
}"""

DISMISS = """() => {
  const btns = [...document.querySelectorAll('.modal-back button')].filter((x) => x.offsetParent !== null);
  const t = btns.find((x) => /계속|닫기|확인|건너뛰기/.test(x.textContent));
  if (t) { t.click(); return t.textContent.trim(); }
  const back = document.querySelector('.modal-back');
  if (back) { back.click(); return 'backdrop'; }
  return null;
}"""

# 엔딩 직전 상태 만들기 — 실제로 80스테이지를 깨야만 엔딩이 뜨는지 확인하려고
# 스테이지 79 + 황제 + 동료 전원 Lv50·한계4·각성5 + 유물로 세팅한다.
SETUP = """() => {
  const s = window.__state();
  s.progress.stage = 79;
  s.endgame.clears = 0;
  s.endgame.bestPower = 0;
  s.endgame.pending = false;
  const ids = Object.keys(s.fellows);
  for (const id of ids) {
    s.fellows[id].lv = 50;
    s.fellows[id].lb = 4;
    s.fellows[id].aw = 5;
    s.fellows[id].aff = 10;
    s.fellows[id].pt = 120;
  }
  s.v4.relics.owned = { c1: 5, c2: 3, s1: 4, h1: 5, r1: 2 };
  if (s.v4.abyss) { s.v4.abyss.best = 37; s.v4.abyss.floor = 27; }
  s.party = ['kanna', 'aria', 'lize', 'rosetta', 'nadia'].filter((id) => s.fellows[id]).slice(0, 5);
  if (s.party.length < 5) s.party = ids.slice(0, 5);
  // 이미 지나온 장면들은 본 것으로 (장면 큐가 엔딩을 가리지 않게)
  s.flags.seenIntro = true;
  s.flags.scenes = { intro: true, ch2: true, ch3: true, ch4: true, ch5: true, ch6: true, ch7a: true, ch7: true, ch8a: true };
  return { stage: s.progress.stage, party: s.party.length, fellows: ids.length };
}"""

READ = """() => {
  const s = window.__state();
  const q = (sel) => { const n = document.querySelector(sel); return n ? n.innerText.replace(/\\s+/g, ' ').trim() : null; };
  return {
    build: window.__build,
    cycle: s.cycle,
    stage: s.progress.stage,
    clears: s.endgame.clears,
    pending: s.endgame.pending,
    gold: Math.round(s.gold),
    crystal: Math.round(s.crystal),
    fellows: Object.keys(s.fellows).length,
    party: s.party.slice(),
    rank: s.domain.rank,
    buildings: Object.keys(s.buildings).length,
    relics: Object.keys((s.v4 && s.v4.relics && s.v4.relics.owned) || {}).length,
    hudCycle: q('.hud-cycle'),
    endCard: !!document.querySelector('.end-card'),
    endingTitle: q('.end-title'),
    endingCycle: q('.end-cycle'),
    endingStats: q('.end-stats'),
    endingEpilogue: q('.end-epilogue'),
    endPill: q('.end-pill'),
    scrollW: document.documentElement.scrollWidth,
    clientW: document.documentElement.clientWidth,
    errs: (window.__errors || []).slice(0, 8),
  };
}"""


def dismiss_all(pg, rounds=10):
    for _ in range(rounds):
        got = pg.evaluate(DISMISS)
        if not got:
            break
        pg.wait_for_timeout(450)


def main():
    os.makedirs(OUT, exist_ok=True)
    serve()
    time.sleep(0.4)
    report = {'shots': [], 'console': [], 'steps': {}}
    errors = []
    png = lambda name: os.path.join(OUT, name)
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, service_workers='block')
        pg = ctx.new_page()
        pg.on('console', lambda m: errors.append(f'{m.type}: {m.text}') if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
        pg.goto(f'http://127.0.0.1:{PORT}/index.html?t={int(time.time())}')
        pg.wait_for_timeout(2600)

        # 1) 이름 입력(첫 실행 모달) + 시작 장면
        pg.evaluate("""() => {
          const lord = document.querySelector('#in-lord');
          if (lord) {
            lord.value = '성윤';
            document.querySelector('#in-terr').value = '새벽빛 영지';
            document.querySelector('#name-ok').click();
          }
        }""")
        pg.wait_for_timeout(900)
        dismiss_all(pg)

        # 2) 황제 · 동료 100인 · 호감도 (치트는 시트를 다시 열므로 매번 닫는다)
        for key in ('emperor', 'fellows', 'aff'):
            pg.evaluate(CHEAT, key)
            pg.wait_for_timeout(650)
            pg.evaluate("() => { const s = document.querySelector('.sheet-back'); if (s) s.click(); }")
            pg.wait_for_timeout(450)
        report['steps']['setup'] = pg.evaluate(SETUP)
        dismiss_all(pg)
        pg.wait_for_timeout(300)

        # 3) 모험 탭 → 8장 → 80스테이지 도전 (실제 전투·실제 클리어)
        pg.evaluate(CLICK, '.tab[data-tab="adventure"]')
        pg.wait_for_timeout(900)
        pg.evaluate(CLICK, '.ch-pill[data-n="8"]')
        pg.wait_for_timeout(700)
        report['steps']['stage80_row'] = pg.evaluate("""() => {
          const btn = document.querySelector('[data-act="fight"][data-n="80"]');
          const row = btn ? btn.closest('.stage-row') : null;
          return row ? row.querySelector('.sr-meta').innerText.replace(/\\s+/g, ' ').trim() : null;
        }""")
        report['steps']['fight_clicked'] = pg.evaluate(CLICK, '[data-act="fight"][data-n="80"]')
        pg.wait_for_timeout(1200)
        pg.evaluate(CLICK, '#b-skip')
        pg.wait_for_timeout(900)
        report['steps']['battle_result'] = pg.evaluate("() => { const n = document.querySelector('#b-result .br-title'); return n ? n.textContent.trim() : null; }")
        pg.evaluate(CLICK, '#b-close')
        pg.wait_for_timeout(1300)   # 전투 닫힘 → showPendingScene(150ms) → 엔딩 모달
        state = pg.evaluate(READ)
        report['steps']['after_clear'] = state
        pg.screenshot(path=png('ending-modal.png'))
        report['shots'].append(png('ending-modal.png'))

        # 4) 엔딩 재열람 경로 — '계속 둘러보기' → 모험의 '통일 기록'
        pg.evaluate("() => { const b = [...document.querySelectorAll('.end-foot button')][0]; if (b) b.click(); }")
        pg.wait_for_timeout(700)
        report['steps']['pill_after_close'] = pg.evaluate(READ)
        pg.screenshot(path=png('adventure-record.png'))
        report['shots'].append(png('adventure-record.png'))
        pg.evaluate(CLICK, '.end-pill')
        pg.wait_for_timeout(800)
        report['steps']['reopen'] = pg.evaluate("() => ({ card: !!document.querySelector('.end-card'), title: (document.querySelector('.end-title') || {}).textContent })")

        # 5) 뉴게임+ 계승 확인
        pg.evaluate(CLICK, '[data-act="ngAsk"]')
        pg.wait_for_timeout(800)
        pg.screenshot(path=png('ngplus-confirm.png'))
        report['shots'].append(png('ngplus-confirm.png'))
        report['steps']['ng_confirm'] = pg.evaluate("""() => {
          const m = document.querySelector('.modal-ng');
          return m ? m.innerText.replace(/\\s+/g, ' ').trim().slice(0, 1200) : null;
        }""")

        # 6) 계승 시작 → 2회차
        pg.evaluate(CLICK, '[data-act="ngStart"]')
        pg.wait_for_timeout(1500)
        pg.evaluate(CLICK, '.tab[data-tab="adventure"]')
        pg.wait_for_timeout(1000)
        pg.screenshot(path=png('cycle2-hud.png'))
        report['shots'].append(png('cycle2-hud.png'))
        report['steps']['cycle2'] = pg.evaluate(READ)
        report['steps']['cycle2_stage_req'] = pg.evaluate("""() => {
          const rows = [...document.querySelectorAll('.stage-row .sr-meta')];
          return rows.slice(0, 2).map((n) => n.innerText.replace(/\\s+/g, ' ').trim());
        }""")

        # 7) HUD 배지 → 회차 안내(누적 보너스 수치)
        pg.evaluate(CLICK, '.hud-cycle')
        pg.wait_for_timeout(900)
        pg.screenshot(path=png('cycle2-bonus.png'))
        report['shots'].append(png('cycle2-bonus.png'))
        report['steps']['cycle_bonus'] = pg.evaluate("""() => {
          const m = document.querySelector('.modal-back .modal-body');
          return m ? m.innerText.replace(/\\s+/g, ' ').trim().slice(0, 700) : null;
        }""")

        report['console'] = errors[:20]
        b.close()

    ok = (not errors
          and report['steps'].get('after_clear', {}).get('clears') == 1
          and report['steps'].get('after_clear', {}).get('endCard') is True
          and report['steps'].get('reopen', {}).get('card') is True
          and report['steps'].get('cycle2', {}).get('cycle') == 2
          and report['steps'].get('cycle2', {}).get('stage') == 0
          and bool(report['steps'].get('cycle2', {}).get('hudCycle')))
    report['ok'] = bool(ok)
    with open(os.path.join(OUT, 'report.json'), 'w', encoding='utf-8') as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    print(json.dumps({k: report[k] for k in ('ok', 'console')}, ensure_ascii=False))
    for k in ('after_clear', 'reopen', 'cycle2', 'cycle2_stage_req', 'pill_after_close'):
        print('---', k, json.dumps(report['steps'].get(k), ensure_ascii=False)[:900])
    print('--- ng_confirm', (report['steps'].get('ng_confirm') or '')[:900])
    print('--- cycle_bonus', (report['steps'].get('cycle_bonus') or '')[:500])
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
