# 🏘️ 이세계 마을 (Isekai Village)

여관 하나에서 시작하는 **세로형 수집·경영 방치 RPG**. 돈은 쓰지 않고, 시간만 씁니다.

👉 **https://sdmetj.github.io/isekai-village/**

> 벤치마크 《이세계 판타지 라이프》에서 검증된 톱니(마을 수익 → 동료 → 스테이지 → 새 건물·동료)만 남기고,
> 중국식 과금의 독소 5종(확률 벽 · 시간 독점 · 비교/서열 · 편의 과금 · 인지 과부하)을 전부 잘라낸 v1 MVP입니다.
> 설계서: 저장소 밖 `/workspace/이세계_마을_방치RPG_설계서.md`

## 이번 빌드 (v1 MVP)

| 영역 | 구현 |
|---|---|
| 탭 | **마을 / 모험 / 동료 / 소환** 4개 고정 |
| 마을 | 건물 **8종** · Lv30 · 직원 20명 · 동료 1명 배치 · **실시간 초당 골드** · **12시간 방치 보상** |
| 모험 | **4챕터 40스테이지(보스 8)** · 3초 자동전투 + 즉시 스킵 · 던전 3종(광산/골렘/시험) · 주간 보스 |
| 동료 | **15명 (R5·SR6·SSR4)** · 레벨 50 · 한계돌파 4단 · **무료 100% 리셋** · 대사 3줄 |
| 소환 | 단차/10연 · **80회 천장 상시 표시** · 중복 자동 조각(R10/SR20/SSR40) · **증표 10개 = 원하는 동료 확정** |
| 언어 | **한국어 / 日本語** 토글 (전 UI·대사·스테이지명) |
| 저장 | `localStorage` 자동 저장 + JSON 내보내기/불러오기 |
| 배포 | GitHub Pages **PWA** (홈 화면에 추가 → 오프라인 실행) |

### 과금 독소 제거 5원칙

1. **확정 획득 우선** — 15명 전원에게 스테이지·증표·업적으로 무과금 확정 경로. 가챠는 '가속'일 뿐 '관문'이 아님.
2. **시간 독점 제거** — 시간대 이벤트 없음. 모든 콘텐츠는 일일 횟수제, 아무 때나. 오프라인 상한 12시간.
3. **성장 손실 0** — 리셋 무료·100% 환불, 모든 동료가 배치/전투에서 유효.
4. **화면 하나로** — 5탭 안팎의 소음 없이 4탭, 레드닷은 "받을 것"에만.
5. **상점이 없다** — 자동전투·스킵·10연을 처음부터 전부 무료.

## 수치 모델

```
건물 수익      = b₀ × 1.20^(Lv−1) × (1 + 0.03×직원수) × (1 + 배치 보너스)
업그레이드 비용 = round(b₀ × 30 × 1.60^(Lv−1))
동료 전투력    = 등급기본 × (1 + 0.09×(Lv−1)) × (1 + 0.30×한계돌파) × 역할계수
배치 보너스    = (0.25 + 0.015×(Lv−1)) × (1 + 0.15×한계돌파) × 역할계수
                 (건물 속성 일치 100% / 불일치 30%)
스테이지 요구  = 280 × 1.15^(n−1)
천장           = 80회 내 SSR 확정
```

## 구조

```
isekai-village/
├─ index.html
├─ manifest.webmanifest · sw.js
├─ css/ui.css
├─ icons/ (PWA 아이콘)
├─ assets/chars/  ← 동료 15인 LD 일러스트 (1152px WebP)
│   ria tomi sera doti mio kaya luna bell greta arin noa seraphine rowen iseul adel
└─ js/
    ├─ main.js               부트 · 라우팅 · 상단바 · 설정
    ├─ data/  buildings.js fellows.js stages.js dungeons.js quests.js i18n.js
    ├─ core/  state.js save.js balance.js actions.js
    └─ ui/    common.js sprites.js village.js adventure.js battle.js fellows.js summon.js
```

- **이미지 넣는 법**: `assets/chars/{id}.webp` (또는 `.png`) 를 넣으면 자동 표시. 파일이 없으면 등급 컬러 실루엣+이니셜 카드로 폴백합니다.
- **건물·몬스터·아이콘**은 `js/ui/sprites.js` 의 미니 SVG로 직접 그렸습니다 (도트 톤, `image-rendering` 없이도 선명).

## 아트

- 동료 15인: 공식 화풍 프리픽스(`visual novel art, 2D Japanese anime coloring, colored lineart, key frame style … blue shadow and warm yellow light rim`)로 통일 생성.
- 마을/전투/아이콘: 파스텔 라이트 팔레트의 미니 SVG (갈색·금테 레트로 배제).

## 개발 메모

- 저장 키: `isekai_village_save_v1` (스키마 v1, `normalize()` 로 마이그레이션)
- 일일 리셋: 로컬 자정 / 주간 리셋: 월요일 (정령의 시험 층 · 주간 보스)
- 밸런스: `js/core/balance.js` 한 곳에서 조정

## 크레딧

기획·디렉팅: 김성윤 · 개발·아트 파이프라인: 희네(피클) · 2026-11
