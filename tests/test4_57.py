# 4.0 (09.12) · «Бросить курить», срез 2: окна перед сном и залом (из расписания и булавки), потолок, «после зала одна», только якорные
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1440, height=900)).new_page()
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
        ev("(k)=>{const p=smokeOf(),d=smD(p);d.ev=[];d.adj={};d.bf={};d.ladder.forEach((s)=>{if(s.k===k){s.a='2026-01-01';s.b='2099-12-31'}else{s.a=s.b='2020-01-01'}});save()}", k)
    def at(t):
        pg.clock.set_system_time("2026-12-11T" + t + ":00"); pg.clock.run_for(100)
    def bad():
        return ev("()=>smBad(smokeOf(),dayISO(),NOW(),smStage(smokeOf(),dayISO()))")
    # этап 2: окна
    stage(2); at("10:00"); assert bad() == "bb"
    ev("()=>{smD(smokeOf()).bf[dayISO()]=NOW()}")
    at("11:00"); assert bad() == ""
    at("13:30"); assert bad() == "gy" and 'до 15:00' in ev("()=>smNow(smokeOf()).tx")
    at("15:30"); assert bad() == ""                       # зал начался, окно кончилось
    at("23:30"); assert bad() == "sl"                      # булавка 01:00 → окно с 23:00
    at("01:30"); 
    # этап 3: потолок
    stage(3); at("11:00"); ev("()=>{smD(smokeOf()).bf[dayISO()]=NOW()-36e5}")
    ev("()=>{const p=smokeOf();p.d.adj[dayISO()]=10}"); assert bad() == "cap"
    # этап 4: после зала одна
    stage(4); at("16:30"); ev("()=>{smD(smokeOf()).bf[dayISO()]=NOW()-36e5}"); assert bad() == ""
    ev("()=>smPress(smokeOf())"); at("17:00"); assert bad() == "gp"
    # этап 5: только якорные
    stage(5); at("10:00"); ev("()=>{smD(smokeOf()).bf[dayISO()]=NOW()}"); at("10:30"); assert bad() == ""
    at("12:00"); assert bad() == "an" and 'Только якорные' in ev("()=>smNow(smokeOf()).tx")
    at("16:30"); assert bad() == ""                        # после зала (16:00–18:00)
    # этап 7: ноль
    stage(7); at("12:00"); assert bad() == "cap"
    # страница программы показывает окна и не падает
    stage(2); ev("()=>{UI.view='prog';UI.progId='smoke';render()}"); pg.clock.run_for(200)
    t = pg.locator('#view').inner_text(); assert 'Окна сегодня' in t and 'перед залом' in t and 'NaN' not in t
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
