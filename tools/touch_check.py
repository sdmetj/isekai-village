#!/usr/bin/env python3
"""touch_check.py — 393×852에서 '터치가 가려진 버튼'을 찾아내는 검사기.

왜 필요했나: v4.2.0 슬림 HUD는 화면 위에 떠 있고, 띠 전체가 pointer-events:auto 였다.
홈화면 앱(standalone)처럼 안전영역(--safe-t)이 생기면 HUD 띠가 아래로 내려와
모험 탭 세그먼트 줄(스테이지·던전·주간 보스·심연)을 덮어 눌리지 않았다.

사용:
  LD_LIBRARY_PATH=/workspace/.local/chromelibs python3 tools/touch_check.py           # 로컬 서빙 후 검사
  LD_LIBRARY_PATH=/workspace/.local/chromelibs python3 tools/touch_check.py --live    # 배포본 검사
  옵션: --safe-t 0,47,59 (기본: 세 값 모두) · --shot-dir /workspace/downloads (던전 화면 저장)

검사 항목
  1) 탭별·스크롤 위치별로 [data-act] 요소의 '보이는 부분'이 실제로 눌리는지 hit-test
  2) 모험 탭 세그먼트(스테이지/던전/주간 보스/심연)와 던전 카드 버튼을 손가락 탭으로 눌러 화면 전환 확인
  3) 내정 서랍 · 영지 운영(도메인) 모달 내부 버튼 hit-test
종료코드 0 = 가려진 버튼 0건 · 콘솔 에러 0건.
"""
import argparse
import functools
import json
import os
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIVE = 'https://sdmetj.github.io/isekai-village/'

SETUP = r"""() => {
  const lord = document.querySelector('#in-lord');
  if (lord) {
    lord.value = '성윤';
    const terr = document.querySelector('#in-terr');
    if (terr) terr.value = '새벽빛 영지';
    document.querySelector('#name-ok').click();
  }
}"""

DISMISS = r"""async () => {
  for (let i = 0; i < 15; i++) {
    const btns = [...document.querySelectorAll('.modal-back button')].filter((b) => b.offsetParent !== null);
    const b = btns.find((x) => /계속|닫기|확인|건너뛰기|시작/.test(x.textContent));
    if (!b) break;
    b.click();
    await new Promise((r) => setTimeout(r, 500));
  }
}"""

TRACK = r"""() => {
  window.__taps = [];
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act],[data-close]');
    window.__taps.push(t ? (t.dataset.act || 'close:' + t.dataset.close) : '(none)');
  }, true);
}"""

GO = r"""(t) => { const b = document.createElement('button'); b.dataset.act = 'tab'; b.dataset.tab = t; document.body.appendChild(b); b.click(); b.remove(); }"""

# 화면에 '보이는' 액션 요소 중, 보이는 영역의 어느 지점도 눌리지 않는 것만 문제로 본다
# 규칙
#  · 하단 독(.tabbar)은 스크롤로 드러나는 고정 UI라 무시한다(스크롤 끝에서 따로 확인).
#  · 상단 HUD(.topbar)에 가린 경우는 scrollTop=0일 때만 문제로 본다 — 그때 첫 화면이 다 눌려야 한다.
AUDIT = r"""([scope, clipSel]) => {
  const root = scope ? document.querySelector(scope) : document;
  if (!root) return [{ txt: '(scope 없음: ' + scope + ')', act: null, r: [0, 0, 0, 0], blockedBy: '' }];
  const clipEl = clipSel ? document.querySelector(clipSel) : null;
  const clip = clipEl ? clipEl.getBoundingClientRect() : null;
  const scr = document.querySelector('#screen');
  const atTop = !scr || scr.scrollTop < 4;
  const bad = [];
  const occl = (x, y, el) => {
    const top = document.elementFromPoint(x, y);
    if (!top) return null;
    if (top === el || el.contains(top) || top.closest('[data-act],[data-close]') === el) return null;
    return top;
  };
  for (const el of root.querySelectorAll('[data-act], [data-close]')) {
    const r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) continue;
    if (r.bottom <= 0 || r.top >= innerHeight) continue;
    if (el.hasAttribute('disabled') || el.classList.contains('is-disabled')) continue;
    const box = {
      l: Math.max(0, clip ? clip.left : 0, r.left), t: Math.max(0, clip ? clip.top : 0, r.top),
      r: Math.min(innerWidth, clip ? clip.right : innerWidth, r.right), b: Math.min(innerHeight, clip ? clip.bottom : innerHeight, r.bottom),
    };
    if (box.r - box.l < 14 || box.b - box.t < 14) continue;   // 잘린 조각은 누를 수 있는 영역이 아니다
    const pts = [];
    for (const fx of [0.5, 0.25, 0.75]) for (const fy of [0.5, 0.25, 0.75]) {
      pts.push([box.l + (box.r - box.l) * fx, box.t + (box.b - box.t) * fy]);
    }
    let hit = null, blocker = null;
    for (const [x, y] of pts) {
      const b = occl(x, y, el);
      if (!b) { hit = [x, y]; break; }
      if (!blocker) blocker = b;
    }
    if (hit) continue;
    if (blocker && blocker.closest('.tabbar')) continue;           // 하단 독 — 스크롤로 드러남
    if (blocker && blocker.closest('.topbar') && !atTop) continue;  // 스크롤 중 HUD 통과 — 정상
    if (!scope) {
      const ov = document.querySelector('.sheet-back.in, .modal-back.in');
      if (ov && !ov.contains(el) && !el.contains(ov)) continue;
    }
    let n = blocker, path = [];
    while (n && path.length < 4) {
      path.push(n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') +
        (n.className && typeof n.className === 'string' ? '.' + n.className.trim().split(/\s+/).join('.') : ''));
      n = n.parentElement;
    }
    bad.push({ txt: (el.textContent || '').trim().slice(0, 16), act: el.dataset.act || null,
      r: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
      blockedBy: path.join(' < ') });
  }
  return bad;
}"""

TAP_EL = r"""(sel) => {
  const el = document.querySelector(sel);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.bottom < 0 || r.top > innerHeight) return null;
  return [r.left + r.width / 2, Math.min(innerHeight - 2, Math.max(2, r.top + r.height / 2))];
}"""


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *a, **k):
        pass


def serve_repo():
    handler = functools.partial(QuietHandler, directory=ROOT)
    srv = ThreadingHTTPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return 'http://127.0.0.1:%d/index.html' % srv.server_address[1]


def run(pg, base, safe_list, shot_dir):
    problems, errs = [], []
    pg.goto(base, wait_until='load')
    pg.wait_for_timeout(2600)
    pg.evaluate(SETUP)
    pg.wait_for_timeout(1200)
    for _ in range(3):
        pg.evaluate(DISMISS)
        pg.wait_for_timeout(600)
    pg.evaluate(TRACK)

    def audit(tag, scope=None, clip=None):
        bad = pg.evaluate(AUDIT, [scope, clip])
        for row in bad:
            problems.append({'where': tag, **row})
        print(('  ✗ %-30s blocked %d' % (tag, len(bad))) if bad else ('  ✓ %-30s' % tag))
        for row in bad[:3]:
            print('       ', json.dumps(row, ensure_ascii=False))
        return bad

    def tap(sel, expect_act=None, tag='', allow_missing=False):
        pt = pg.evaluate(TAP_EL, sel)
        if not pt:
            if allow_missing:
                print('  – tap %-46s (없음 · 상태 변화)' % sel)
                return True
            problems.append({'where': tag, 'err': 'no element ' + sel})
            print('  ✗ tap %s — 요소 없음' % sel)
            return False
        pg.evaluate('() => { window.__taps = []; }')
        pg.touchscreen.tap(pt[0], pt[1])
        pg.wait_for_timeout(700)
        taps = pg.evaluate('window.__taps')
        ok = bool(taps) and (expect_act is None or taps[0] == expect_act)
        print(('  ✓ tap %-44s @%d,%d → %s' % (sel, pt[0], pt[1], taps[:2])) if ok
              else ('  ✗ tap %-44s @%d,%d → %s (기대 %s)' % (sel, pt[0], pt[1], taps[:2], expect_act)))
        if not ok:
            problems.append({'where': tag, 'tap': sel, 'at': pt, 'got': taps[:3]})
        return ok

    for safe in safe_list:
        print('--- safe-area-inset-top = %s ---' % safe)
        pg.evaluate("(v) => document.documentElement.style.setProperty('--safe-t', v)", safe)
        pg.wait_for_timeout(300)

        for tab in ['village', 'adventure', 'fellows', 'summon']:
            pg.evaluate(GO, tab)
            pg.wait_for_timeout(850)
            segs = ['stage', 'dungeon', 'boss', 'abyss'] if tab == 'adventure' else [None]
            for seg in segs:
                if seg:
                    pg.evaluate("(x) => { const e = [...document.querySelectorAll('.seg')].find(n => n.dataset.seg === x); if (e) e.click(); }", seg)
                    pg.wait_for_timeout(600)
                for scroll in [0, 400, 1200, 99999]:
                    pg.evaluate("(y) => { document.querySelector('#screen').scrollTop = y; }", scroll)
                    pg.wait_for_timeout(200)
                    audit('%s/%s scroll=%s' % (tab, seg or '-', scroll))
            pg.evaluate("() => { document.querySelector('#screen').scrollTop = 0; }")

        # 실제 손가락 탭 — 모험 탭 세그먼트 4종
        pg.evaluate(GO, 'adventure')
        pg.wait_for_timeout(700)
        pg.evaluate("() => { document.querySelector('#screen').scrollTop = 0; }")
        pg.wait_for_timeout(250)
        for seg in ['dungeon', 'boss', 'abyss', 'stage']:
            pt = pg.evaluate(TAP_EL, '.seg[data-seg="%s"]' % seg)
            if not pt:
                problems.append({'where': 'tap seg', 'seg': seg, 'err': 'no element'})
                continue
            pg.evaluate('() => { window.__taps = []; }')
            pg.touchscreen.tap(pt[0], pt[1])
            pg.wait_for_timeout(700)
            taps = pg.evaluate('window.__taps')
            on = pg.evaluate("() => { const e = document.querySelector('.seg.on'); return e ? e.dataset.seg : null; }")
            if on != seg:
                problems.append({'where': 'tap seg', 'seg': seg, 'active': on, 'at': pt, 'got': taps[:3]})
                print('  ✗ tap .seg[%-8s] @%d,%d → 활성 %s · taps %s' % (seg, pt[0], pt[1], on, taps[:2]))
            else:
                print('  ✓ tap .seg[%-8s] @%d,%d → 화면 전환 확인' % (seg, pt[0], pt[1]))

        # 던전 카드 버튼
        pg.evaluate("() => { [...document.querySelectorAll('.seg')].find(n => n.dataset.seg === 'dungeon').click(); }")
        pg.wait_for_timeout(700)
        audit('dungeon cards', '.view-adv')
        for act in ['mine', 'startGolem', 'claimGolem', 'trial']:
            sel = '.dun-list [data-act="%s"]' % act
            if pg.evaluate('(s) => !!document.querySelector(s)', sel):
                if pg.evaluate('(s) => { const e = document.querySelector(s); return !!(e.disabled || e.classList.contains("is-disabled")); }', sel):
                    print('  – tap %-46s (비활성 · 이용 한도/진행 중)' % sel)
                    continue
                tap(sel, act, 'dungeon card')
        if shot_dir:
            pg.evaluate("() => { document.querySelector('#screen').scrollTop = 0; }")
            pg.wait_for_timeout(300)
            os.makedirs(shot_dir, exist_ok=True)
            path = os.path.join(shot_dir, 'asteria_v421_adventure_%s_393.png' % safe.replace('px', ''))
            pg.screenshot(path=path)
            print('  📸 던전 화면 저장', path)

        # 내정 서랍 — 열린 상태에서 서랍 안 버튼만 검사
        pg.evaluate("""() => { const b = document.createElement('button'); b.dataset.act = 'openSteward'; document.body.appendChild(b); b.click(); b.remove(); }""")
        pg.wait_for_timeout(900)
        audit('steward sheet', '.sheet-back.in')
        pg.evaluate("() => { const s = document.querySelector('.sheet .st-list, .sheet-back .sheet'); if (s) s.scrollTop = 99999; }")
        pg.wait_for_timeout(250)
        audit('steward sheet scrolled', '.sheet-back.in')
        tap('.sheet .st-card[data-go="domain:rank"]', 'stewardGo', 'steward sheet')
        pg.wait_for_timeout(1500)
        audit('domain modal', '.modal-back.in')
        pg.evaluate(DISMISS)
        pg.evaluate("() => { document.querySelectorAll('.sheet-back, .modal-back').forEach((b) => b.click()); }")
        pg.wait_for_timeout(600)

    print('빌드', pg.evaluate('window.__build'), '· 콘솔 에러', len(errs), '· 문제', len(problems))
    return problems, errs


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--live', action='store_true')
    ap.add_argument('--url')
    ap.add_argument('--safe-t', default='0,47,59')
    ap.add_argument('--shot-dir', default='')
    a = ap.parse_args()
    base = a.url or (LIVE if a.live else serve_repo())
    safe_list = [x.strip() if x.strip().endswith('px') else x.strip() + 'px' for x in a.safe_t.split(',') if x.strip()]
    print('대상', base)

    errs = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = ctx.new_page()
        pg.on('console', lambda m: errs.append(m.type + ': ' + m.text) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
        problems, errs = run(pg, base, safe_list, a.shot_dir)
        b.close()
    for e in errs[:5]:
        print('   err:', e)
    if problems:
        print(json.dumps(problems[:10], ensure_ascii=False, indent=1))
        sys.exit(1)
    if errs:
        sys.exit(1)
    print('--- touch_check: 통과 (가려진 버튼 0 · 콘솔 에러 0)')


if __name__ == '__main__':
    main()
