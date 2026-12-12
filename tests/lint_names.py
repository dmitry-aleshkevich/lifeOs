# Проверка склеенного JS без запуска: синтаксис и повторы имён верхнего уровня.
# Все файлы — одно пространство имён: повтор function X молча подменяет первую (так ломался smStreak).
# Разбор как модуля ES (строгий режим) делает повтор function/const/let ошибкой разбора. Нужен node.
import pathlib, subprocess, sys, tempfile, shutil

R = pathlib.Path(__file__).resolve().parent.parent
d = R / 'v4' / 'src'
part, files = None, []
for line in (d / 'manifest.txt').read_text('utf8').splitlines():
    line = line.strip()
    if not line or line.startswith('#'):
        continue
    if line.startswith('['):
        part = line.strip('[]')
        continue
    if part == 'js':
        files.append(d / line)

if not shutil.which('node'):
    print('lint_names: node не найден — проверка пропущена')
    sys.exit(0)

src, starts, n = [], [], 1
for f in files:
    text = f.read_text('utf8')
    if not text.endswith('\n'):
        text += '\n'
    starts.append((n, str(f.relative_to(d))))
    n += text.count('\n')
    src.append(text)

with tempfile.TemporaryDirectory() as t:
    out = pathlib.Path(t) / 'all.mjs'
    out.write_text(''.join(src), 'utf8')
    r = subprocess.run(['node', '--check', str(out)], capture_output=True, text=True)

if r.returncode:
    lines = r.stderr.strip().splitlines()
    at = next((l for l in lines if 'all.mjs:' in l), '')
    try:
        ln = int(at.rsplit(':', 1)[1])
        first, name = [x for x in starts if x[0] <= ln][-1]
        print('lint_names: %s, строка %d' % (name, ln - first + 1))
    except (ValueError, IndexError):
        pass
    print('\n'.join(lines[:8]))
    sys.exit(1)
print('lint_names: %d файлов, повторов и ошибок разбора нет' % len(files))
