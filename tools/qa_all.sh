#!/usr/bin/env bash
# qa_all.sh — 배포 전 정적 검사 전체 (0 findings 여야 배포)
# 사용: bash tools/qa_all.sh [--json]
set -u
cd "$(dirname "$0")/.." || exit 2
JSON=0
[ "${1:-}" = "--json" ] && JSON=1
FAIL=0
RUN=()

run() {
  local name="$1"; shift
  local out
  out="$("$@" 2>&1)"
  local code=$?
  if [ $code -ne 0 ]; then
    FAIL=1
    printf '✗ %s\n%s\n' "$name" "$out"
  else
    printf '✓ %s — %s\n' "$name" "$(printf '%s' "$out" | tail -1)"
  fi
  RUN+=("$name:$code")
}

run "scope_check"      python3 tools/scope_check.py js
run "import_check"     python3 tools/import_check.py js
run "icon_text_check"  python3 tools/icon_text_check.py js
run "i18n_check"       python3 tools/i18n_check.py
run "fellow_check"     python3 tools/fellow_check.py
run "bond_check"       python3 tools/bond_check.py
run "ld_check"         python3 tools/ld_check.py
run "chibi_check"      python3 tools/chibi_check.py
run "plot_probe --verify" python3 tools/plot_probe.py --verify
run "plot_check"       python3 tools/plot_check.py
run "balance_sim"      python3 tools/balance_sim.py --days 30
run "summon_sim"       python3 tools/summon_sim.py

if [ $JSON -eq 1 ]; then
  printf '{"ok": %s, "checks": [%s]}\n' \
    "$([ $FAIL -eq 0 ] && echo true || echo false)" \
    "$(printf '"%s",' "${RUN[@]}" | sed 's/,$//')"
fi
if [ $FAIL -ne 0 ]; then
  echo "--- qa_all: 실패 — 배포 중단"
  exit 1
fi
echo "--- qa_all: 전부 통과 (0 findings)"
