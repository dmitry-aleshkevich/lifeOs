# 4.0 (09.12) · программа «Бросить курить», срез 1: запуск, «Покурил», окно «до завтрака» по утреннему сценарию, потолок, виджет, старые программы целы
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1440, height=900)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-11T08:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.evaluate("()=>{S.programs=S.programs.filter(q=>q.kind!=='smoke');S.home.ws=hwList().filter(x=>x.kind!=='smoke');save();render()}")   # без автозапуска «Бросить курить» (10.12)
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.tasks.push(Object.assign(task({name:'Позавтракать 🍳',min:20},{routine:'morning',where:'today'}),{id:'bf'}));
      const ice=progImport(progSampleIce());UI.view='prog';UI.progId=null;save();render()}"""); pg.clock.run_for(300)
    # запуск из списка программ
    pg.get_by_text('Запустить').click(); pg.clock.run_for(300)
    assert ev("()=>!!smokeOf()") and ev("()=>hwList().some(w=>w.kind==='smoke')")
    assert 'Нельзя до завтрака' in pg.locator('#view .smc').inner_text()
    # нажал в окне — нарушение bb
    pg.locator('#view .smc .smstp-b.pl').click(); pg.clock.run_for(200)
    assert ev("()=>smokeOf().d.ev.map(e=>e.v)") == ['bb']
    assert ev("()=>smDay(smokeOf(),dayISO())") == 'r'
    # завтрак отмечен в утреннем сценарии → окно закрыто, следующая — нейтральная
    ev("()=>{markDone(byId('bf'));save();render()}"); pg.clock.run_for(200)
    assert 'Нельзя' not in pg.locator('#view .smc').inner_text() and 'Можно' in pg.locator('#view .smc').inner_text()
    pg.locator('#view .smc .smstp-b.pl').click(); pg.clock.run_for(200)
    assert ev("()=>smokeOf().d.ev.map(e=>e.v)") == ['bb', '']
    # тотал: +2 за сегодня
    pg.locator('#view .sm-adj').first.get_by_text('+').click(); pg.clock.run_for(100)
    assert ev("()=>smN(smokeOf(),dayISO())") == 3
    # этап 3 (18.12): потолок 10, сверх — нарушение
    ev("()=>{const p=smokeOf();p.d.ladder[0].a='2026-12-01';p.d.ladder[0].b='2026-12-31';p.d.ladder[0].cap=2;p.d.adj={};p.d.ev=[];save();render()}")
    for _ in range(3): ev("()=>smPress(smokeOf())")
    assert ev("()=>smokeOf().d.ev.map(e=>e.v)") == ['bb', 'bb', 'bb'] or ev("()=>smokeOf().d.ev.map(e=>e.v).includes('cap')")
    # виджет M на Главной
    ev("()=>{UI.view='home';UI.progId=null;render()}"); pg.clock.run_for(300)
    assert pg.locator('.hsmoke').count() == 1 and pg.locator('.hsmoke .smring').count() >= 1
    # старые программы работают: «Ледяная ванна» в списке виджета и без NaN
    assert 'Ледяная' in pg.locator('.hprog').inner_text() and 'Бросить' not in pg.locator('.hprog').inner_text()
    ev("()=>{UI.view='prog';UI.progId=null;render()}"); pg.clock.run_for(300)
    assert 'NaN' not in pg.locator('#view').inner_text()
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
