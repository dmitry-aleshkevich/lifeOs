# 4.0 · таймлайн дня справа есть на всех экранах и прячется переключателем; выбор общий и помнится
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();const d=dayISO();
  S.tasks=[Object.assign(task({name:'a',min:30,at:'15:00'}),{id:'a',type:'дела',where:'today',due:d})];UI.view='tasks';UI.sys='дела';UI.env='list';save();render()}"""
VIEWS = [("tasks", e) for e in ("list", "kanban", "timeline", "calendar")] + [(v, "list") for v in ("home", "scen", "habits", "stats", "map")]
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=1440, height=900)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-02T14:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): этот тест про прежнюю Главную
    pg.add_init_script("if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))}")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev(SEED); pg.clock.run_for(300)
    go = lambda v, e: (ev("a=>{UI.view=a[0];UI.env=a[1];render()}", [v, e]), pg.clock.run_for(200))
    box = lambda s: pg.locator(s).bounding_box()
    clear = lambda: ev("()=>{const r=document.getElementById('rail').getBoundingClientRect(),v=document.getElementById('view').getBoundingClientRect();return v.right<=r.left+1}")
    ev("()=>{RAIL.kOpen=true}")   # на канбане таймлайн по умолчанию свёрнут — открываем для проверки
    for v, e in VIEWS:
        go(v, e)
        if v in ('tasks', 'home'): assert pg.locator('#rail .tl').is_visible() and clear(), (v, e)
        else: assert pg.locator('#rail').is_hidden(), (v, e)   # 15.12: на остальных экранах ленты нет
    ev("()=>{RAIL.kOpen=false}")
    go('tasks', 'list')
    wide = box('#view')['width']
    pg.locator('#rail .rl-shut').click(); pg.clock.run_for(200)
    assert box('#rail')['width'] <= 48 and pg.locator('#rail .tl').count() == 0 and pg.locator('#rail .rl-open').is_visible()
    assert box('#view')['width'] > wide + 200 and clear()
    for v, e in VIEWS:
        go(v, e)
        if v not in ('tasks', 'home'): assert pg.locator('#rail').is_hidden(), (v, e); continue
        assert pg.locator('#rail .rl-open').is_visible() and pg.locator('#rail .tl').count() == 0 and clear(), (v, e)
    # перетаскивание над узкой полоской ничего не ломает
    go('tasks', 'list')
    n = box('#view .card[data-cid=a] .nm'); r = box('#rail')
    pg.mouse.move(n['x'] + 5, n['y'] + 8); pg.mouse.down(); pg.mouse.move(n['x'] + 30, n['y'] + 30, steps=4); pg.mouse.move(r['x'] + 20, r['y'] + 400, steps=8); pg.mouse.up(); pg.clock.run_for(200)
    assert ev("()=>byId('a').at") == '15:00'
    # после перезагрузки остаётся скрытым, раскрывается кнопкой
    pg.reload(); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800)
    ev("()=>{S.morningOnly=false;S.day.phase='day';UI.view='tasks';render()}"); pg.clock.run_for(200)
    assert pg.locator('#rail .rl-open').is_visible()
    pg.locator('#rail .rl-open').click(); pg.clock.run_for(200)
    assert pg.locator('#rail .tl').is_visible() and box('#rail')['width'] >= 290
    # на телефоне колонки нет
    pg.set_viewport_size(dict(width=402, height=812)); pg.clock.run_for(200)
    assert pg.locator('#rail').is_hidden() and ev("()=>document.documentElement.scrollWidth<=innerWidth")
    assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
