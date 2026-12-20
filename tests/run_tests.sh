#!/bin/bash
# runs the active Playwright suite; prints PASS/FAIL per test
# SKIP="test63.py"  — пропустить (известные падения); RETRY=1 — повторить упавший один раз (мигающие)
# JOBS=4 — сколько тестов идут одновременно (JOBS=1 — по одному, как раньше)
cd "$(dirname "$0")"; fail=0
PY="${PYTHON:-$HOME/.venvs/lifeos/bin/python}"; [ -x "$PY" ] || PY=python3
limit(){ if command -v timeout >/dev/null; then timeout "$@"; else perl -e 'alarm shift; exec @ARGV' "$@"; fi; }
RES=$(mktemp -d "${TMPDIR:-/tmp}/lores.XXXX")
one(){ f=$1
  case " $SKIP " in *" $f "*) echo "SKIP $f" > "$RES/$f"; return;; esac
  for try in $(seq 0 ${RETRY:-0}); do
    out=$(limit 120 "$PY" $f 2>&1); last=$(echo "$out" | tail -1)
    if echo "$last" | grep -q "ERRORS: \[\]\|^\[\]$"; then ok=1; break; else ok=0; fi
  done
  # на GitHub (CI=true) у упавшего теста — ещё 15 последних строк вывода: одной строки мало, чтобы понять разовый сбой
  if [ $ok = 1 ]; then echo "PASS $f" > "$RES/$f"; else { echo "FAIL $f :: $(echo "$out" | grep -m1 -E 'Error|assert' | cut -c1-120)"; if [ -n "$CI" ]; then echo "$out" | tail -15 | cut -c1-300 | sed 's/^/    | /'; fi; } > "$RES/$f"; fi
}
export -f one limit; export RES PY SKIP RETRY
printf '%s\n' test*.py | xargs -P "${JOBS:-4}" -I{} bash -c 'one {}'
for f in test*.py; do
  line=$(cat "$RES/$f" 2>/dev/null || echo "FAIL $f :: не запустился"); echo "$line"
  case "$line" in FAIL*) fail=1;; esac
done
rm -rf "$RES"
exit $fail
