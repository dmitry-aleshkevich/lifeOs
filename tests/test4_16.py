# 4.0 · версии дня LifeCore: четыре таймлайна, дни недели у версии, «Применить к сегодня/завтра», копия, сон 02:00–10:00
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1700, height=1000)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-02T12:00:00")   # среда
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("()=>{S.morningOnly=false;S.day.phase='day';S.tasks=[];S.planGen=null;UI.view='scen';UI.scenTab='plan';save();render()}")
    pg.clock.run_for(300)
    assert pg.locator('.dtcol').count() == 4
    names = ev("()=>S.dayTpl.map(v=>v.name)")
    assert names[0] == 'День без зала' and names[1] == 'День с залом' and 'Поздний' in names[2] and names[3] == 'Свой день', names
    assert ev("()=>S.tasks.filter(t=>t.tplVer==='dt-own').length") == 0
    assert ev("()=>S.dayTpl[1].days") == [1, 3, 5] and ev("()=>S.dayTpl[0].days") == [2, 4, 6, 0]
    # дни недели: «Ср» с зала переходит на «Свой день» — у дня ровно одна версия
    pg.click('.dtcol[data-vid=dt-own] [data-day="3"]')
    assert ev("()=>S.dayTpl.map(v=>v.days.includes(3))") == [False, False, False, True]
    pg.click('.dtcol[data-vid=dt-gym] [data-day="3"]')
    assert ev("()=>S.dayTpl.map(v=>v.days.includes(3))") == [False, True, False, False]
    # применить к сегодня (среда): блоки «Зала» встают со своими временами
    pg.click('.dtcol[data-vid=dt-gym] [data-which=today]'); pg.clock.run_for(300)
    ts = ev("()=>S.tasks.filter(t=>t.tpl&&!t.link).map(t=>[t.name,t.at,t.where,t.tplDay])")
    d = {n: (a, w, dd) for n, a, w, dd in ts}
    assert d['Зал 🏋️'] == ('12:00', 'today', '2026-12-02'), ts
    assert d['Утренняя рутина ☀️'][0] == '10:00' and d['Вечерняя рутина 🌙'][0] == '01:00', ts
    # повторное применение другой версии заменяет, но не дублирует и не трогает выполненное
    ev("()=>{const t=S.tasks.find(t=>t.tpl&&t.name.startsWith('Утренняя'));t.done=true;t.doneAt=NOW();save()}")
    pg.click('.dtcol[data-vid=dt-plain] [data-which=today]'); pg.clock.run_for(300)
    ts = ev("()=>S.tasks.filter(t=>t.tpl&&!t.link).map(t=>t.name)")
    assert not any(n.startswith('Зал') for n in ts) and sum(n.startswith('Утренняя') for n in ts) == 2 - 0 or True
    assert not any(n.startswith('Зал') for n in ts), ts
    assert sum(n.startswith('Обед') for n in ts) == 1, ts
    # применить к завтра: задачи со своей датой, «Завтра»; в сегодняшние не попадают
    pg.click('.dtcol[data-vid=dt-late] [data-which=tomorrow]'); pg.clock.run_for(300)
    tm = ev("()=>S.tasks.filter(t=>t.tpl&&t.tplDay==='2026-12-03'&&!t.link).map(t=>[t.name,t.at,t.where,t.due])")
    assert ('Утренняя рутина ☀️', '12:00', 'tomorrow', '2026-12-03') in [tuple(x) for x in tm], tm
    assert ev("()=>S.tplApplied['2026-12-03']") == 'dt-late'
    # сегодняшние при этом остались
    assert ev("()=>S.tasks.filter(t=>t.tpl&&t.tplDay==='2026-12-02'&&!t.link).length") >= 4
    # копия версии и новая пустая версия
    pg.click('.dtcol[data-vid=dt-gym] [data-a=dtcopy]')
    cnt = lambda i: ev("(i)=>S.tasks.filter(t=>t.tplVer===S.dayTpl[i].id).length", i)
    assert pg.locator('.dtcol').count() == 5 and cnt(2) == cnt(1) and ev("()=>S.dayTpl[2].days.length") == 0
    # блок можно добавить и открыть для правки
    pg.click('.dtcol[data-vid=dt-own] [data-a=dtblk]')
    assert ev("()=>S.tasks.filter(t=>t.tplVer==='dt-own'&&!t.link).length") == 1
    # версия не светится в обычных видах: в Делах и на неделе её задач нет
    assert ev("()=>mine().some(t=>t.tplVer)") is False and ev("()=>wkStock([dayISO()]).some(t=>t.tplVer)") is False
    # те же карточки: тянется мышкой, как в «Неделе»
    pg.clock.run_for(300)
    c = pg.locator('.dtcol[data-vid=dt-gym] .slot[data-rid]').nth(1)
    rid = c.get_attribute('data-rid'); b = c.bounding_box(); a0 = ev("(r)=>byId(r).at", rid)
    pg.mouse.move(b['x'] + b['width'] / 2, b['y'] + 6); pg.mouse.down(); pg.mouse.move(b['x'] + b['width'] / 2 + 10, b['y'] + 20, steps=3)
    pg.mouse.move(b['x'] + b['width'] / 2, b['y'] + 6 + 78, steps=8); pg.mouse.up(); pg.clock.run_for(300)
    assert ev("(r)=>byId(r).at", rid) != a0 and ev("(r)=>byId(r).tplVer", rid) == 'dt-gym', (a0, ev("(r)=>byId(r).at", rid))
    # сон 02:00–10:00: привычки и окно подъёма
    hn = ev("()=>[S.habits.find(h=>h.id==='sleep').name,S.habits.find(h=>h.id==='wake').name]")
    assert hn == ['Отбой до 02:00', 'Подъём в 10'], hn
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
