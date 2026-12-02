#!/usr/bin/env python3
"""shot.py — 로컬 서버 + 헤드리스 크롬으로 393×852 스크린샷/QA를 한 번에.

사용: LD_LIBRARY_PATH=/workspace/.local/chromelibs python3 tools/shot.py out.png [--url index.html] [--actions js]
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
PORT = 8931


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(('127.0.0.1', PORT), handler)
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else '/workspace/tmp/shot.png'
    url = 'index.html'
    actions = ''
    dismiss = False
    args = sys.argv[2:]
    i = 0
    while i < len(args):
        if args[i] == '--url':
            url = args[i + 1]; i += 2
        elif args[i] == '--actions':
            actions = args[i + 1]; i += 2
        elif args[i] == '--dismiss':
            dismiss = True; i += 1
        else:
            i += 1
    httpd = serve()
    time.sleep(0.4)
    errors = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, service_workers='block')
        pg = ctx.new_page()
        pg.on('console', lambda m: errors.append(f'{m.type}: {m.text}') if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
        pg.goto(f'http://127.0.0.1:{PORT}/{url}?t={int(time.time())}')
        pg.wait_for_timeout(3000)
        if actions:
            for act in actions.split(';;'):
                pg.evaluate(act)
                pg.wait_for_timeout(1200)
        if dismiss:
            for _ in range(10):
                clicked = pg.evaluate("""() => {
                    const btns = [...document.querySelectorAll('.modal-back button, .sheet-back button')].filter((b) => b.offsetParent !== null);
                    const b = btns.find((x) => /계속|닫기|확인|건너뛰기|시작/.test(x.textContent));
                    if (b) { b.click(); return b.textContent.trim(); }
                    return null;
                }""")
                if not clicked:
                    break
                pg.wait_for_timeout(450)
        metrics = pg.evaluate("""() => ({
            scrollW: document.documentElement.scrollWidth,
            clientW: document.documentElement.clientWidth,
            errs: (window.__errors||[]).slice(0,6),
            build: window.__build,
            tab: document.querySelector('.tab.on') ? document.querySelector('.tab.on').dataset.tab : null
        })""")
        pg.screenshot(path=out)
        print(json.dumps({'metrics': metrics, 'console': errors[:10]}, ensure_ascii=False))
        b.close()
    httpd.shutdown()


if __name__ == '__main__':
    main()
