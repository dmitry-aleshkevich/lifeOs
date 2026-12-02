#!/bin/bash
# те же тесты, но на сборке LifeOS 4.0: v2b/build.html -> v4/build.html, корневой index.html -> v4/index.html
# ONLY="test130.py test131.py" — только эти; остальное как в run_tests.sh (SKIP, RETRY)
cd "$(dirname "$0")"; ROOT="$(cd .. && pwd)"; T=$(mktemp -d "${TMPDIR:-/tmp}/lo4.XXXX")
SEDI=(-i); sed --version >/dev/null 2>&1 || SEDI=(-i '')   # GNU sed (GitHub) и BSD sed (Mac)
cp *.py run_tests.sh "$T"/
for f in "$T"/test*.py "$T"/smoke_iphone.py; do
  sed "${SEDI[@]}" -e 's#/v2b/build.html#/v4/build.html#g' -e 's#URL+"/index.html"#URL+"/v4/index.html"#g' -e 's#URL + "/index.html"#URL + "/v4/index.html"#g' "$f"
done
sed "${SEDI[@]}" -e 's/опоздание /⚠ /g' "$T"/test109.py   # в 4.0 «опоздание» — значок ⚠
# в 4.0 одиночный вид «Таймлайн» заменён видом «Неделя» (test4_13): тесты старого вида на 4.0 не гоняем
SKIP="$SKIP test97.py test112.py test115.py"; export SKIP
cd "$T"; export LO_ROOT="$ROOT"
if [ -n "$ONLY" ]; then mkdir only; cp paths.py run_tests.sh only/; for f in $ONLY; do cp "$f" only/; done; cd only; fi
./run_tests.sh; code=$?
rm -rf "$T"; exit $code
