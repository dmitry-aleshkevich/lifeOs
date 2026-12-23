# LifeOS 4.0: v4/src/manifest.txt (порядок файлов) -> v4/build.html (без облака, для тестов) и v4/index.html (с облаком, для сайта)
import pathlib
R = pathlib.Path(__file__).parent
d = R / 'v4' / 'src'
part, files = None, {'css': [], 'lib': [], 'js': []}
for line in (d / 'manifest.txt').read_text('utf8').splitlines():
    line = line.strip()
    if not line or line.startswith('#'):
        continue
    if line.startswith('['):
        part = line.strip('[]')
        continue
    files[part].append(d / line)
missing = [str(f) for fs in files.values() for f in fs if not f.exists()]
assert not missing, missing
listed = {f.resolve() for f in files['js']}
extra = [str(f.relative_to(d)) for f in d.rglob('*.js') if f.resolve() not in listed and f.parent.name != 'lib']
assert not extra, 'файлы не в manifest.txt: %s' % extra
rd = lambda p: p.read_text('utf8')
s = rd(d / 'shell.html')
s = s.replace('/*@CSS*/', ''.join(rd(f) for f in files['css'])).replace('/*@LIB*/', ''.join(rd(f) for f in files['lib'])).replace('/*@JS*/', ''.join(rd(f) for f in files['js']))
(R / 'v4' / 'build.html').write_text(s, 'utf8')
# страница «Курение» для телефона (/smoke/): расчёт и вид панели — те же, что в приложении
(R / 'smoke' / 'core.js').write_text('/* собрано build_v4.py из v4/src/features/smoke-core.js — править там */\n' + rd(d / 'features' / 'smoke-core.js'), 'utf8')
(R / 'smoke' / 'panel.css').write_text('/* собрано build_v4.py из v4/src/css/smoke.css — править там */\n' + rd(d / 'css' / 'smoke.css'), 'utf8')
# лента дня для окошка на Mac (/mini/): тот же расчёт, что в приложении
(R / 'mini' / 'lane-core.js').write_text('/* собрано build_v4.py из v4/src/features/lane-core.js — править там */\n' + rd(d / 'features' / 'lane-core.js'), 'utf8')
# 21.12: курение в окошке на Mac — тот же расчёт, что в приложении и на телефоне
(R / 'mini' / 'smoke-core.js').write_text('/* собрано build_v4.py из v4/src/features/smoke-core.js — править там */\n' + rd(d / 'features' / 'smoke-core.js'), 'utf8')
import hashlib, json, re
# номер версии у файлов окошка: страница и расчёт всегда приходят с сайта парой, а не один новый, другой из кэша
mini = R / 'mini'; mv = hashlib.sha1(''.join(rd(mini / f) for f in ('style.css', 'lane-core.js', 'smoke-core.js', 'clock.js', 'app.js', 'desk.css', 'desk.js')).encode('utf8')).hexdigest()[:8]
for page, files in (('index.html', 5), ('desk.html', 3)):
    html, n = re.subn(r'(href|src)="(style\.css|lane-core\.js|smoke-core\.js|clock\.js|app\.js|desk\.css|desk\.js)(?:\?v=\w+)?"', lambda x: '%s="%s?v=%s"' % (x[1], x[2], mv), rd(mini / page))
    assert n == files, (page, n)
    (mini / page).write_text(html, 'utf8')
build = hashlib.sha1((s + rd(d / 'cloud.html')).encode('utf8')).hexdigest()[:10]   # версия сборки: вкладка со старой версией не пишет и перезагружается (v4/src/cloud.html)
cloud = '<script>window.LIFEOS_BUILD=%s</script>\n' % json.dumps(build) + rd(d / 'cloud.html')
assert s.count('</head>') == 1 and s.count('<title>') == 1
out = s.replace('</head>', cloud + '\n</head>').replace('<title>', '<link rel="manifest" href="../manifest.json"><link rel="apple-touch-icon" href="../apple-touch-icon.png"><link rel="icon" href="../icon-512.png"><meta name="apple-mobile-web-app-title" content="LifeOS"><title>', 1)
(R / 'v4' / 'index.html').write_text(out, 'utf8')
(R / 'v4' / 'version.json').write_text(json.dumps({'build': build}) + '\n', 'utf8')
print('built v4', len(s), len(out), build)
