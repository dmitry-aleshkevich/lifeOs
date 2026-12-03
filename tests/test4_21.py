# 4.0 · итог дня из бота: done/doneAt в bot-daily становится отметкой привычки, старый итог не затирает новый
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport=dict(width=1500, height=1000))
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-02T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("""()=>dailyApply({days:{'2026-12-02':{cool:{text:'зал',at:1000,done:true,doneAt:2000},dumb:{text:'ютуб',at:1100,done:false,doneAt:2100}}}})""")
    r = ev("()=>({c:(S.habitLog['2026-12-02']||[]).includes('q-cool'),d:(S.habitLog['2026-12-02']||[]).includes('q-dumb')})")
    assert r['c'] and not r['d'], r
    ev("""()=>dailyApply({days:{'2026-12-02':{cool:{text:'зал',at:1000,done:false,doneAt:1500}}}})""")
    assert ev("()=>(S.habitLog['2026-12-02']||[]).includes('q-cool')"), "старый итог затёр новый"
    ev("""()=>dailyApply({days:{'2026-12-02':{cool:{text:'зал',at:1000,done:false,doneAt:3000}}}})""")
    assert not ev("()=>(S.habitLog['2026-12-02']||[]).includes('q-cool')"), "новый итог не применился"
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
