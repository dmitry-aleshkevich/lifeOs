# 4.0 (10.12) · OPEN п. 28: трёхстороннее слияние состояния с двух устройств (osMerge), чистая логика
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    M = lambda b, l, r: pg.evaluate("([b,l,r])=>osMerge(b,l,r)", [b, l, r])
    T = lambda i, **k: dict(dict(id=i, name=i, min=10), **k)
    base = dict(tasks=[T('a'), T('b'), T('c')], projects=[dict(id='p', name='П')], cfg=dict(x=1, y=1))
    # 1. оба добавили разные задачи — остаются обе, новая из облака встаёт после своего соседа
    r = M(base, dict(base, tasks=base['tasks'] + [T('L')]), dict(base, tasks=[T('a'), T('R'), T('b'), T('c')]))
    assert [t['id'] for t in r['tasks']] == ['a', 'R', 'b', 'c', 'L'], r['tasks']
    # 2. одну задачу: здесь поменяли имя, там длительность — оба изменения
    r = M(base, dict(base, tasks=[T('a', name='A2'), T('b'), T('c')]), dict(base, tasks=[T('a', min=30), T('b'), T('c')]))
    assert r['tasks'][0] == dict(id='a', name='A2', min=30)
    # 3. удалили там, здесь не трогали — удаляется; удалили там, здесь меняли — остаётся
    r = M(base, dict(base, tasks=[T('a'), T('b', name='B2'), T('c')]), dict(base, tasks=[T('c')]))
    assert [t['id'] for t in r['tasks']] == ['b', 'c'], r['tasks']
    # 4. удалили здесь, там не трогали — удаляется; удалили здесь, там меняли — остаётся
    r = M(base, dict(base, tasks=[T('a')]), dict(base, tasks=[T('a'), T('b'), T('c', done=True)]))
    assert [t['id'] for t in r['tasks']] == ['a', 'c'] and r['tasks'][1]['done'] is True, r['tasks']
    # 5. одно поле поменяли оба — побеждает это устройство
    r = M(base, dict(base, tasks=[T('a', name='Здесь'), T('b'), T('c')]), dict(base, tasks=[T('a', name='Там'), T('b'), T('c')]))
    assert r['tasks'][0]['name'] == 'Здесь'
    # 6. разные разделы: здесь задачи, там проекты и настройка — всё вместе
    r = M(base, dict(base, tasks=base['tasks'] + [T('L')], cfg=dict(x=2, y=1)), dict(base, projects=[dict(id='p', name='П'), dict(id='q', name='Q')], cfg=dict(x=1, y=5)))
    assert len(r['tasks']) == 4 and [x['id'] for x in r['projects']] == ['p', 'q'] and r['cfg'] == dict(x=2, y=5), r
    # 7. поле удалили здесь (снятый таймер), там не трогали — поле пропадает
    b2 = dict(tasks=[T('a', tm=dict(run=1))]); r = M(b2, dict(tasks=[T('a')]), b2)
    assert 'tm' not in r['tasks'][0]
    # 8. без базы (первый запуск) — объединение, ничего не теряется
    r = M(None, dict(tasks=[T('a'), T('L')]), dict(tasks=[T('a'), T('R')]))
    assert sorted(t['id'] for t in r['tasks']) == ['L', 'R', 'a']
    # 9. там все задачи удалили (пустой список), здесь одну меняли — она остаётся
    r = M(base, dict(base, tasks=[T('a', name='A2'), T('b'), T('c')]), dict(base, tasks=[]))
    assert [t['id'] for t in r['tasks']] == ['a'], r['tasks']
    # 10. облака нет — берём своё; одинаково — без изменений
    assert M(base, base, None) == base and M(base, base, base) == base
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
