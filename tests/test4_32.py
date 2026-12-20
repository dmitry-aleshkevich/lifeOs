# 4.0 · привычка со временем: в свой день — задача в «Сегодня» (один раз, не переносится); отметка задачи ↔ отметка привычки; редактор
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport=dict(width=1440, height=1000))
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-07T09:00:00")   # понедельник
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800)
    ev = pg.evaluate
    ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.tasks=[];
      S.habits=[{id:'g',name:'Зал',days:[1,3,5]},{id:'w',name:'Вода'}];UI.view='habits';save();render()}"""); pg.clock.run_for(200)
    # редактор: время и длительность
    pg.click('#habedit'); pg.clock.run_for(100)
    pg.locator('.hwrap[data-hid=g] .hat').fill('7:30'); pg.locator('.hwrap[data-hid=g] .hat').press('Enter'); pg.clock.run_for(200)
    pg.locator('.hwrap[data-hid=g] .hmin').fill('60'); pg.locator('.hwrap[data-hid=g] .hmin').press('Enter'); pg.clock.run_for(200)
    assert ev("()=>[S.habits[0].at,S.habits[0].min]") == ['07:30', 60], ev("()=>S.habits[0]")
    pg.click('#habedit'); pg.clock.run_for(100)
    # в понедельник — задача «Зал» в «Сегодня» на 07:30, 60 мин; «Вода» без времени — задачи нет
    ev("()=>{UI.view='tasks';UI.sys='дела';UI.env='list';render()}"); pg.clock.run_for(200)
    hab = lambda: ev("()=>S.tasks.filter(t=>t.habit).map(t=>[t.name,t.at,t.min,t.where,!!t.done])")
    assert hab() == [['Зал', '07:30', 60, 'today', False]], hab()
    assert pg.locator('#view .card:has-text("Зал")').count() == 1
    # отметка задачи отмечает привычку; снятие — снимает
    pg.locator('#view .card:has-text("Зал") .ck').click(); pg.clock.run_for(1000)
    assert ev("()=>habitDone('g',dayISO())") is True
    pg.locator('#view .card:has-text("Зал") .ck').click(); pg.clock.run_for(1000)
    assert ev("()=>habitDone('g',dayISO())") is False
    # отметка привычки на экране привычек отмечает задачу
    ev("()=>{setHabit('g',dayISO(),true);save();render()}")
    assert hab()[0][4] is True
    ev("()=>{setHabit('g',dayISO(),false);save();render()}")
    # удалённая руками в этот день не возвращается
    ev("()=>{S.tasks=S.tasks.filter(t=>!t.habit);save();render()}"); pg.clock.run_for(200)
    assert hab() == [], hab()
    # вторник: не день зала — задачи нет, вчерашняя несделанная не переносится; среда — новая
    ev("()=>{S.habMade=null;S.tasks.push(Object.assign(task({name:'Зал',min:60}),{id:'hab-g-2026-12-07',type:'дела',where:'today',at:'07:30',habit:'g',hday:'2026-12-07'}));save()}")
    pg.clock.fast_forward(24 * 3600 * 1000); ev("()=>{S.day.phase='day';S.morningOnly=false;render()}"); pg.clock.run_for(300)
    assert hab() == [], hab()
    pg.clock.fast_forward(24 * 3600 * 1000); ev("()=>{S.day.phase='day';S.morningOnly=false;render()}"); pg.clock.run_for(300)
    assert [h[0] for h in hab()] == ['Зал'] and ev("()=>S.tasks.find(t=>t.habit).hday") == '2026-12-09', hab()
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
