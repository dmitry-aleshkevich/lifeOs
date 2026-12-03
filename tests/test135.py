# блоки дня (Обед с Готовкой и Посудой): правка шаблона и новый день не плодят дубли и «сирот»
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=1300, height=900)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-11-30T12:00:00")   # понедельник
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v2b/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(2000)
    pg.evaluate("()=>{S.tasks=[];S.plan=planDefault();S.planGen='';planSync();save();render()}")
    rows = lambda: pg.evaluate("()=>S.tasks.filter(t=>t.tpl==='p-dinner').map(t=>[t.name.split(' ')[0],t.tplDay,!!t.done,!t.link?'root':(byId(t.link)?'kid':'orphan')])")
    assert len(rows()) == 4   # 4.0: Ужин + шаги Готовка, Ужин (своё время), Посуда
    # готовку сделали, потом поправили шаблон
    pg.evaluate("()=>{markDone(S.tasks.find(t=>t.tpl==='p-dinner'&&t.link&&t.name.startsWith('Готовка')));planSync(true);render()}")
    r = rows()
    assert sorted(x[0] for x in r) == sorted(["Готовка", "Ужин", "Основное", "Посуда"]), r
    assert all(x[3] != "orphan" for x in r), r
    # нетронутый блок обновляется по шаблону
    pg.evaluate("()=>{S.plan.find(b=>b.id==='p-lunch-b').name='Ланч';planSync(true)}")
    assert pg.evaluate("()=>S.tasks.filter(t=>t.tpl==='p-lunch-b'&&!t.link).map(t=>t.name)") == ["Ланч"]
    # новый день: вчерашний сделанный пункт остаётся сам по себе, без ссылки на удалённый блок
    pg.clock.set_system_time("2026-12-01T12:00:00")
    pg.evaluate("()=>render()")
    r = rows()
    assert all(x[3] != "orphan" for x in r), r
    assert len([x for x in r if x[1] == "2026-12-01"]) == 4 and [x for x in r if x[1] == "2026-11-30"] == [["Готовка", "2026-11-30", True, "root"]], r
    assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
