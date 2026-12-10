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
    # вчера: всё засчитано само; нажатие — «сорвался», ещё раз — снять; позавчера не трогаем
    y = ev("()=>addDays(dayISO(),-1)")
    ev("(y)=>smCheckTap(smokeOf(),'sl',y)", y); assert ev("(y)=>smChecks(smokeOf(),y).find(r=>r.k==='sl').state", y) == 'bad'
    ev("(y)=>smCheckTap(smokeOf(),'sl',y)", y); assert ev("(y)=>smChecks(smokeOf(),y).find(r=>r.k==='sl').state", y) == 'ok'
    ev("()=>smCheckTap(smokeOf(),'sl',addDays(dayISO(),-2))"); assert ev("()=>Object.keys(smD(smokeOf()).ck||{}).length") <= 1
    # потолок и «ноль»
    stage(3); at("11:00"); ev("()=>{smD(smokeOf()).bf[dayISO()]=NOW()-36e5;smD(smokeOf()).adj[dayISO()]=4}")
    assert st()['cap'] == 'now' and ev("()=>smChecks(smokeOf()).find(r=>r.k==='cap').detail") == '4 из 10'
    ev("()=>{smD(smokeOf()).adj[dayISO()]=11}"); assert st()['cap'] == 'bad'
    stage(7); at("12:00"); assert st() == dict(zero='now'), st()
    ev("()=>{smD(smokeOf()).adj[dayISO()]=1}"); assert st()['zero'] == 'bad'
    # без этапа (до старта) — пусто, ничего не падает
    ev("(d)=>{smD(smokeOf()).ladder.forEach(s=>{s.a='2030-01-01';s.b='2030-01-02'})}", 0); assert ev("()=>smChecks(smokeOf()).length") == 0
    # виджет L: кольцо, кружки правил, неделя, счётчик − N из M +
    stage(2); at("09:30"); ev("()=>{const w=hwList().find(x=>x.kind==='smoke');w.size='L';UI.view='home';render()}"); pg.clock.run_for(300)
    assert pg.locator('.hsmoke .smring').count() == 8 and pg.locator('.hsmoke .sm-li').count() == 3
    pg.locator('.hsmoke .sm-li').nth(0).click(); pg.clock.run_for(200)
    assert 'ok' in pg.locator('.hsmoke .sm-li').nth(0).get_attribute('class')
    pg.locator('.hsmoke .smstp-b.pl').click(); pg.clock.run_for(200)
    assert ev("()=>smN(smokeOf(),dayISO())") == 1 and pg.locator('.hsmoke .smstp b').inner_text().startswith('1')
    pg.locator('.hsmoke .smstp-b').first.click(); pg.clock.run_for(200); assert ev("()=>smN(smokeOf(),dayISO())") == 0
    assert ev("()=>{const b=document.querySelector('.hsmoke');return b.scrollHeight<=b.clientHeight+1}")
    stage(3); ev("()=>{smD(smokeOf()).bf[dayISO()]=NOW()-36e5;smD(smokeOf()).adj[dayISO()]=4;render()}"); pg.clock.run_for(200)
    assert pg.locator('.hsmoke .smstp b').inner_text().replace('\n',' ').startswith('4 из 10')
    ev("()=>{hwList().find(x=>x.kind==='smoke').size='M';render()}"); pg.clock.run_for(200)
    assert ev("()=>{const b=document.querySelector('.hsmoke');return b.scrollHeight<=b.clientHeight+1}")
    # страница: кольцо дня, правила, «По дням» — список и календарь
    stage(2); at("09:30"); ev("()=>smBreakfast(smokeOf())")
    ev("()=>{UI.view='prog';UI.progId='smoke';render()}"); pg.clock.run_for(300)
    t = pg.locator('#view').inner_text()
    assert 'Сегодня · этап 2' in t and 'позавтракал в' in t and 'Эта неделя' in t and 'NaN' not in t, t
    assert pg.locator('#view .pgc.smc .smcr').count() == 3 and pg.locator('#view .smwk .hrow').count() == 5   # шапка, 3 правила, сигареты
    pg.locator('#view .pgc.smc .smcr', has_text='Перед залом').click(); pg.clock.run_for(200)
    assert 'вручную' in pg.locator('#view .pgc.smc').inner_text()
    sl = pg.locator('#view .smwk .hrow', has_text='Перед сном').locator('.dot.td')
    sl.click(); pg.clock.run_for(200)
    assert 'on' in pg.locator('#view .smwk .hrow', has_text='Перед сном').locator('.dot.td').get_attribute('class')
    assert pg.locator('#view .smwk .hrow', has_text='Сигарет').count() == 1
    pg.once("dialog", lambda d: d.accept("7"))
    pg.locator('#view .smwk .smwk-c.today').click(); pg.clock.run_for(200)
    assert ev("()=>smN(smokeOf(),dayISO())") == 7
    ev("()=>{window.claude=window.claude||{};delete S.creaHab;routineHabits()}")
    assert ev("()=>S.habits.filter(h=>h.name==='Креатин'&&h.at==='23:00').length") == 1
    chk = ev("()=>botDocs()['bot-smoke'].days[0].checks")
    assert [c['k'] for c in chk] == ['bb', 'gy', 'sl'] and all(c['state'] == 'ok' for c in chk), chk
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
