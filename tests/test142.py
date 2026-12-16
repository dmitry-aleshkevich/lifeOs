# «10 минут», «1 час 30 минут» в названии ставят длительность — и в строке «Новая задача», и в «+ Задача» канбана
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.projects=[{id:'yt',name:'Shorts',color:'blue',type:'работа'}];S.tasks=[];
  UI.view='tasks';UI.sys='работа';UI.env='kanban';save();render()}"""
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=1440, height=900)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-02T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v4.wkold','1');/* прежняя доска Работы: с 16.12 по умолчанию новая, её тест — test4_107 */localStorage.setItem('lifeos.v4.wkstat','1');/* ряд статусов Работы: с 15.12 по умолчанию скрыт */localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev(SEED); pg.clock.run_for(300)
    q = lambda s: ev("s=>{const q=parseQuick(s);return [q.name,q.min,q.at]}", s)
    for txt, want in [("смотреть в стену 10 минут", ["смотреть в стену", 10, ""]), ("Планка 5 мин", ["Планка", 5, ""]), ("Разминка 1 минуту", ["Разминка", 1, ""]),
                      ("Монтаж 2 часа", ["Монтаж", 120, ""]), ("Монтаж 1 час 30 минут", ["Монтаж", 90, ""]), ("Монтаж 1ч 30м", ["Монтаж", 90, ""]),
                      ("Созвон 45мин.", ["Созвон .", 45, ""]), ("Зал 18:00 40 минут", ["Зал", 40, "18:00"]), ("Позвонить в 10 часов", ["Позвонить в 10 часов", 0, ""]),
                      ("Купить 2 маски", ["Купить 2 маски", 0, ""]), ("Отчёт за 3 месяца", ["Отчёт за 3 месяца", 0, ""])]:
        got = q(txt)
        if txt == "Созвон 45мин.":
            assert got[1] == 45, got
        else:
            assert got == want, (txt, got)
    # «+ Задача» в канбане разбирает так же
    pg.locator('#view .col[data-key=todo] button.add').first.click(); pg.keyboard.type('смотреть в стену 10 минут'); pg.keyboard.press('Enter'); pg.clock.run_for(200)
    pg.keyboard.press('Escape'); pg.clock.run_for(200)
    assert ev("()=>S.tasks.map(t=>[t.name,t.min])") == [['смотреть в стену', 10]], ev("()=>JSON.stringify(S.tasks)")
    # переименование готовой задачи ничего не вырезает
    pg.locator('#view .card .nm').first.click(); pg.keyboard.type('Смотреть 20 минут'); pg.keyboard.press('Enter'); pg.clock.run_for(200)
    assert ev("()=>S.tasks.map(t=>[t.name,t.min])") == [['Смотреть 20 минут', 10]]
    assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
