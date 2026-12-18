# 4.0 · «Жду»: на карточке со статусом «Жду» — окошко «чьего жду»
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1500, height=1000)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-02T10:30:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.tasks=[];
      S.tasks.push(Object.assign(task({name:'Забронировать'}),{id:'w',type:'работа',where:'today',status:'wait'}));
      S.tasks.push(Object.assign(task({name:'Другая'}),{id:'o',type:'работа',where:'today',status:'todo'}));
      UI.view='tasks';UI.sys='работа';UI.env='kanban';save();render()}""")
    pg.clock.run_for(300)
    # только на карточке в «Жду»
    assert pg.locator('.card[data-cid=w] .waitb').count() == 1 and pg.locator('.card[data-cid=o] .waitb').count() == 0
    assert 'Чего жду' in pg.locator('.card[data-cid=w] .wtq').inner_text()
    pg.click('.card[data-cid=w] .wtq'); pg.clock.run_for(100)
    pg.fill('.card[data-cid=w] .wti', 'Иван из бухгалтерии'); pg.keyboard.press('Enter'); pg.clock.run_for(100)
    assert ev("()=>byId('w').waits[0].text") == 'Иван из бухгалтерии'
    assert 'Иван из бухгалтерии' in pg.locator('.card[data-cid=w] .wtr').inner_text()
    # клик по окошку не открывает карточку и не меняет статус
    assert ev("()=>byId('w').status") == 'wait'
    # удаление последнего пункта статус не меняет
    pg.hover('.card[data-cid=w] .wtr'); pg.click('.card[data-cid=w] .wtr .clx'); pg.clock.run_for(100)
    assert ev("()=>byId('w').waits") is None and ev("()=>byId('w').status") == 'wait' and pg.locator('.card[data-cid=w] .wtr').count() == 0
    pg.click('.card[data-cid=w] .wtq'); pg.clock.run_for(100)
    assert 'Чего жду' in pg.locator('.card[data-cid=w] .wtq').inner_text()
    # Escape не сохраняет
    pg.click('.card[data-cid=w] .wtq'); pg.fill('.card[data-cid=w] .wti', 'мусор'); pg.keyboard.press('Escape'); pg.clock.run_for(100)
    assert ev("()=>byId('w').waits") is None
    # Дела: колонка «Жду»
    ev("()=>{S.tasks.push(Object.assign(task({name:'Курьер'}),{id:'k',type:'дела',where:'wait'}));UI.sys='дела';UI.env='kanban';render()}"); pg.clock.run_for(200)
    assert pg.locator('.card[data-cid=k] .waitb').count() == 1
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
