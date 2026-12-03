# v4.2.1 — 모험 탭 터치 불량 수정 (2026-12-03)

실기기(아이폰 393×852) 제보: **모험 탭에서 "던전"과 그 옆 탭이 눌리지 않는다.**

## 원인

v4.2.0의 슬림 HUD는 화면 위에 떠 있는 절대 배치 오버레이다.

```css
.topbar { position: absolute; inset: 0 0 auto 0; pointer-events: none; }
.hud-bar { pointer-events: auto; }   /* ← 띠 전체가 터치를 받았다 */
.view   { padding: 62px 10px calc(96px + var(--safe-b)); }  /* ← safe-t 미반영 */
```

`.hud-bar`가 **폭 전체·높이 36px의 빈 영역까지** 클릭을 먹고 있었고, 콘텐츠 상단
여백은 `safe-area-inset-top`을 더하지 않았다. 그래서

* 일반 Safari 탭(`--safe-t: 0px`)에서는 HUD 띠(6~42px)와 세그먼트 줄(62~104px)이 겹치지 않아 정상.
* 홈화면 앱(standalone)처럼 `--safe-t: 47~59px`가 되는 순간 HUD 띠가 53~89px로 내려와
  세그먼트 줄(62~104px)을 덮었다.

393×852 hit-test 실측(수정 전, `--safe-t: 47px`):

| 세그먼트 | 실제로 눌린 것 |
|---|---|
| 스테이지 | `button.hud-lv`(내정 서랍) |
| **던전** | `div.hud-bar` — 액션 없음 = **아무 반응 없음** |
| 주간 보스 | `button.res.gold`(수익 상세 시트) |
| 심연 | `span.res.crystal` |

즉 "던전은 죽어 있고, 그 옆은 엉뚱한 창이 열린다"는 제보와 정확히 일치한다.

## 수정

* `css/ui.css`
  * `.hud-bar`, `.hud-res` → `pointer-events: none`, 실제 칩·버튼(`> *`)만 `auto`.
    → HUD의 보이지 않는 빈 영역이 더 이상 터치를 먹지 않는다.
  * `.view` 상단 여백 `calc(62px + var(--safe-t))` → 노치 기기에서 콘텐츠 첫 줄이 HUD 아래에서 시작.
  * `.view-adv .segbar .seg` 최소 높이 32 → **36px**(손끝 탭 여유).
* 모듈·CSS `?v=4.2.1`, 서비스워커 캐시 `asteria-v4.2.1`.

## 검증

신규 도구 `tools/touch_check.py` (393×852, `--safe-t 0,47,59`, 실터치 탭 포함):

* 수정 전 라이브 v4.2.0 · safe-t 47px → 문제 **11건**(위 표의 던전/주간 보스/스테이지 탭 실패).
* 수정 후 로컬·라이브 v4.2.1 → 문제 **0건 · 콘솔 에러 0건**.
  * 모험 4세그먼트 · 던전 카드 4버튼 · 동료/소환/영지 탭(스크롤 4단) · 내정 서랍 · 영지 운영 모달 전부 hit-test 통과.
  * 실제 탭 결과: 던전 전환 → 광산 "다녀오기" 탭 → 골드 2,675 → 5,450, 토스트 `보상 +2,761`.
* `bash tools/qa_all.sh` — 12개 검사 전부 통과(0 findings).
