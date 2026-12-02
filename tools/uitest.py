#!/usr/bin/env python3
"""uitest.py — 393×852 에서 주요 화면을 눌러 보며 콘솔 에러·가로 넘침을 수집한다."""
import functools
import http.server
import json
import socketserver
import threading
import time

from playwright.sync_api import sync_playwright

ROOT = '/workspace/isekai-village'
PORT = 8937


def main():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(('127.0.0.1', PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    time.sleep(0.4)
    errors = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, service_workers='block')
        pg = ctx.new_page()
        pg.on('console', lambda m: errors.append(f'{m.type}: {m.text}') if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
        pg.goto(f'http://127.0.0.1:{PORT}/index.html')
        pg.wait_for_timeout(2200)

        def click(sel, wait=700):
            try:
                pg.click(sel, timeout=2500)
                pg.wait_for_timeout(wait)
                return True
            except Exception as e:
                errors.append(f'click {sel}: {type(e).__name__}')
                return False

        def dismiss():
            for _ in range(6):
                hit = pg.evaluate("""() => {
                  const btns=[...document.querySelectorAll('.modal-back button, .sheet-back button')].filter(b=>b.offsetParent!==null);
                  const b=btns.find(x=>/계속|닫기|확인|건너뛰기|시작/.test(x.textContent));
                  if(b){b.click();return true;} return false;}""")
                if not hit:
                    break
                pg.wait_for_timeout(350)

        # 이름 정하기
        pg.fill('#in-lord', '성윤')
        pg.fill('#in-terr', '새벽빛 영지')
        click('#name-ok', 900)
        dismiss()

        report = {}

        def snapshot(name):
            dismiss()
            m = pg.evaluate("""() => ({
                sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
                bodySW: document.body.scrollWidth, errs: (window.__errors||[]).slice(0,4)
            })""")
            report[name] = m

        snapshot('village_base')

        # 영지 → 건물 시트
        click('.map-bld', 800)
        snapshot('building_sheet')
        click('.sheet-back', 500)

        # 수익 시트 (HUD 골드)
        click('.hud-res .res.gold', 700)
        snapshot('income_sheet')
        click('.sheet-back', 400)

        # 내정
        click('.estate-pill', 800)
        snapshot('steward')
        # 상점
        click('[data-act="stewardGo"][data-go="store"]', 900)
        snapshot('store')
        click('.sheet-back', 400)

        # 성주·국왕
        pg.evaluate("""() => { const b=document.createElement('button'); b.dataset.act='cheat'; b.dataset.key='steward'; document.body.appendChild(b); b.click(); b.remove(); }""")
        pg.wait_for_timeout(900)
        dismiss()
        pg.evaluate("""() => { const b=document.createElement('button'); b.dataset.act='cheat'; b.dataset.key='king'; document.body.appendChild(b); b.click(); b.remove(); }""")
        pg.wait_for_timeout(900)
        dismiss()
        snapshot('village_castle')

        # 대륙
        pg.evaluate("""() => { const b=document.createElement('button'); b.dataset.act='openDomain'; b.dataset.tab='kingdom'; document.body.appendChild(b); b.click(); b.remove(); }""")
        pg.wait_for_timeout(900)
        snapshot('kingdom')
        # 노드 하나
        click('.knode', 700)
        snapshot('kingdom_node')
        pg.evaluate("document.querySelectorAll('[data-close]').forEach(x=>x.click())")
        pg.wait_for_timeout(500)

        # 탭 전환
        for tab in ('adventure', 'fellows', 'summon', 'village'):
            pg.evaluate(f"""() => {{ const b=document.createElement('button'); b.dataset.act='tab'; b.dataset.tab='{tab}'; document.body.appendChild(b); b.click(); b.remove(); }}""")
            pg.wait_for_timeout(900)
            snapshot('tab_' + tab)

        print(json.dumps({'report': report, 'console': errors[:15]}, ensure_ascii=False, indent=1))
        b.close()
    httpd.shutdown()


if __name__ == '__main__':
    main()
