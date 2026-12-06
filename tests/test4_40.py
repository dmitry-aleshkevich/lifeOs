# 4.0 · Главная: виджет «Привычки» размером M и больше — неделя (привычка × день)
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1500, height=1000)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-09T10:30:00")      # среда
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("""()=>{S.habits=[{id:'h1',name:'Вода'},{id:'h2',name:'Зал',days:[1,3,5]}];S.habitLog=S.habitLog||{};
      S.home={ws:[{id:'a',kind:'hab',size:'S',cfg:null}]};UI.view='home';UI.homeEdit=false;save();render()}""")
    pg.clock.run_for(300)
    # S — только сегодня
    assert pg.locator('.hhw').count() == 0 and pg.locator('.hhab .hb').count() == 2
    ev("()=>{S.home.ws[0].size='M';save();render()}"); pg.clock.run_for(200)
    assert pg.locator('.hhw').count() == 1
    assert pg.locator('.hhw .hw-d').count() == 7 and pg.locator('.hhw .hw-d.t').inner_text() == 'ср'
    assert pg.locator('.hhw .hw-c').count() == 14
    # «Зал» по пн, ср, пт: остальные дни — прочерк
    assert pg.locator('.hhw .hw-c.na').count() == 4 + 0
    # будущие дни приглушены: чт, пт, сб, вс у «Воды» + чт, пт... (пт «Зал» применима, но будущая)
    assert pg.locator('.hhw .hw-c.fut').count() >= 4
    # отмеченная привычка видна галочкой; пропущенный прошедший день — «off»
    ev("()=>{setHabit('h1','2026-12-07',true);render()}"); pg.clock.run_for(100)
    assert pg.locator('.hhw .hw-c.on[data-hid=h1][data-day="2026-12-07"]').count() == 1
    assert pg.locator('.hhw .hw-c.off[data-hid=h1][data-day="2026-12-08"]').count() == 1
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
