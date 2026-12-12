#!/bin/bash
# все тесты на сборке LifeOS 4.0 (v4/build.html и v4/index.html); старые версии удалены 11.12 (тег old-versions)
# ONLY="test130.py test131.py" — только эти; остальное как в run_tests.sh (SKIP, RETRY)
cd "$(dirname "$0")"; ROOT="$(cd .. && pwd)"
python3 lint_names.py || exit 1
T=$(mktemp -d "${TMPDIR:-/tmp}/lo4.XXXX")
cp *.py run_tests.sh "$T"/
# Mac без скачанного Chromium для Playwright — берём установленный Google Chrome (tests/pwshim)
if [ "$(uname)" = Darwin ] && [ ! -d "$HOME/Library/Caches/ms-playwright" ]; then export PYTHONPATH="$ROOT/tests/pwshim${PYTHONPATH:+:$PYTHONPATH}"; fi
cd "$T"; export LO_ROOT="$ROOT"
if [ -n "$ONLY" ]; then mkdir only; cp paths.py run_tests.sh only/; for f in $ONLY; do cp "$f" only/; done; cd only; fi
./run_tests.sh; code=$?
rm -rf "$T"; exit $code
