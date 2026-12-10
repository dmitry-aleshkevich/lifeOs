# 4.0 (10.12) · «Бросить курить»: правила дня галочками (до завтрака, зал, потолок, сон): автогалочки, ✗ при нарушении, ручная отметка, виджет, страница, bot-smoke.checks
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1440, height=1000)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-11T09:00:00")   # пятница — зал в 15:00
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;smokeAdd();save()}")
    def stage(k):
        ev("(k)=>{const p=smokeOf(),d=smD(p);d.ev=[];d.adj={};d.bf={};d.ck={};d.ladder.forEach((s)=>{if(s.k===k){s.a='2026-01-01';s.b='2099-12-31'}else{s.a=s.b='2020-01-01'}});save()}", k)
    def at(t):
        pg.clock.set_system_time("2026-12-11T" + t + ":00"); pg.clock.run_for(100)
    st = lambda: ev("()=>Object.fromEntries(smChecks(smokeOf()).map(r=>[r.k,r.state]))")
    # этап 2 (до завтрака, зал, сон): утро — «до завтрака» идёт, остальное ждёт
    stage(2); at("09:30")
    assert st() == dict(bb='now', gy='wait', sl='wait'), st()
    # отметили завтрак — галочка, и окно «после»
    ev("()=>smBreakfast(smokeOf())"); assert st()['bb'] == 'ok'
    # зал в 15:00 → окно 13:00–15:00: до — ждёт, внутри — идёт, после — выдержано
    at("12:00"); assert st()['gy'] == 'wait'
    at("13:30"); assert st()['gy'] == 'now'
    at("15:10"); assert st()['gy'] == 'ok'
    # сон: идёт с 23:00 (булавка 01:00), выдержан только когда день закрыт
    at("23:30"); assert st()['sl'] == 'now'
    # сигарета внутри окна → ✗ и красный день
    stage(2); at("10:00"); ev("()=>smPress(smokeOf())")
    assert st()['bb'] == 'bad' and ev("()=>smCleanDay(smokeOf(),dayISO())") is False
    ev("()=>smBreakfast(smokeOf())"); assert st()['bb'] == 'bad'     # завтрак не отменяет нарушение
    # ручная отметка: «Зал» заранее; повторное нажатие снимает; «завтрак» — тоже тумблер
    stage(2); at("09:30")
    ev("()=>smCheckTap(smokeOf(),'gy')"); assert st()['gy'] == 'ok' and ev("()=>smChecks(smokeOf()).find(r=>r.k==='gy').man") is True
    ev("()=>smCheckTap(smokeOf(),'gy')"); assert st()['gy'] == 'wait'
    ev("()=>smCheckTap(smokeOf(),'bb')"); assert st()['bb'] == 'ok' and ev("()=>!!smD(smokeOf()).bf[dayISO()]")
    ev("()=>smCheckTap(smokeOf(),'bb')"); assert st()['bb'] == 'now'
    # потолок и «ноль»
    stage(3); at("11:00"); ev("()=>{smD(smokeOf()).bf[dayISO()]=NOW()-36e5;smD(smokeOf()).adj[dayISO()]=4}")
    assert st()['cap'] == 'now' and ev("()=>smChecks(smokeOf()).find(r=>r.k==='cap').detail") == '4 из 10'
    ev("()=>{smD(smokeOf()).adj[dayISO()]=11}"); assert st()['cap'] == 'bad'
    stage(7); at("12:00"); assert st() == dict(zero='now'), st()
    ev("()=>{smD(smokeOf()).adj[dayISO()]=1}"); assert st()['zero'] == 'bad'
    # без этапа (до старта) — пусто, ничего не падает
    ev("(d)=>{smD(smokeOf()).ladder.forEach(s=>{s.a='2030-01-01';s.b='2030-01-02'})}", 0); assert ev("()=>smChecks(smokeOf()).length") == 0
    # виджет и страница: значки, нажатие по значку, список; в bot-smoke — checks
    stage(2); at("09:30"); ev("()=>{UI.view='home';render()}"); pg.clock.run_for(300)
    chips = pg.locator('.hsmoke .smck-i')
    assert chips.count() == 3 and 'Завтрак' in chips.nth(0).inner_text() and 'now' in chips.nth(0).get_attribute('class')
    chips.nth(0).click(); pg.clock.run_for(200)
    assert 'ok' in pg.locator('.hsmoke .smck-i').nth(0).get_attribute('class') and ev("()=>!!smD(smokeOf()).bf[dayISO()]")
    # счётчик в виджете: «Покурил» → +1, «−» → убирает последнюю
    ev("()=>{smD(smokeOf()).ev=[];smD(smokeOf()).adj={};smPress(smokeOf())}"); pg.clock.run_for(200)
    assert ev("()=>smN(smokeOf(),dayISO())") == 1 and '1' in pg.locator('.hsmoke .smcnt b').inner_text()
    pg.locator('.hsmoke .smcnt-m').click(); pg.clock.run_for(200)
    assert ev("()=>smN(smokeOf(),dayISO())") == 0
    stage(3); ev("()=>{smD(smokeOf()).bf[dayISO()]=NOW()-36e5;smD(smokeOf()).adj[dayISO()]=4;render()}"); pg.clock.run_for(200)
    assert pg.locator('.hsmoke .smcnt').inner_text().replace('\n',' ').endswith('4 из 10 ещё 6'), pg.locator('.hsmoke .smcnt').inner_text()
    assert ev("()=>{const b=document.querySelector('.hsmoke');return b.scrollHeight<=b.clientHeight+1}")
    stage(2); at("09:30"); ev("()=>smBreakfast(smokeOf())")
    ev("()=>{UI.view='prog';UI.progId='smoke';render()}"); pg.clock.run_for(300)
    t = pg.locator('#view').inner_text()
    assert 'Правила на сегодня · выдержано 1 из 3' in t and 'позавтракал в' in t and 'NaN' not in t, t
    assert pg.locator('#view .smcr').count() == 3
    pg.locator('#view .smcr', has_text='Перед залом').click(); pg.clock.run_for(200)
    assert 'выдержано 2 из 3' in pg.locator('#view').inner_text() and 'отмечено вручную' in pg.locator('#view').inner_text()
    chk = ev("()=>botDocs()['bot-smoke'].days[0].checks")
    assert [c['k'] for c in chk] == ['bb', 'gy', 'sl'] and [c['state'] for c in chk] == ['ok', 'ok', 'wait'], chk
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
