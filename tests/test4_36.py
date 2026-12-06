# 4.0 · баг: «Готово» на весь экран после овертайма — следующая задача (из утра) закрывается своей кнопкой, а не прежней
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1500, height=1000)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-02T10:30:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}));localStorage.setItem('lifeos.v4.fs','on')")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("""()=>{S.morningOnly=true;S.day.phase='morning';CORE.show=false;S.planGen=dayISO();S.tasks=[];
      ['a','b'].forEach((id,i)=>S.tasks.push(Object.assign(task({name:id==='a'?'Раздуплиться':'Зубы',min:1}),{id,type:'дела',where:'today',routine:'morning'})));
      UI.view='tasks';UI.sys='дела';UI.env='kanban';save();render()}""")
    pg.clock.run_for(300)
    ev("()=>startT(byId('a'))"); pg.clock.run_for(600)
    assert pg.locator('#fsf .fn').inner_text() == 'Раздуплиться'
    pg.clock.run_for(75000)   # овертайм
    assert pg.locator('#fsf.over').count() == 1
    pg.click('#fsdone'); pg.clock.run_for(300)
    assert ev("()=>byId('a').done") and pg.locator('#fsf .fn').inner_text() == 'Зубы'
    n = ev("()=>S.log?S.log.length:0")
    pg.click('#fsdone'); pg.clock.run_for(300)       # раньше кнопка снова закрывала «Раздуплиться»
    assert ev("()=>byId('b').done"), "вторая задача не закрылась"
    assert pg.locator('#fsf').count() == 0
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
