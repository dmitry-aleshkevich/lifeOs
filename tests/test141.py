# баг 30.11 (телефон): баннер не перекрывает название и выбор версии — ни развёрнутый, ни свёрнутый, ни «пустой»
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();const d=dayISO();
  S.tasks=[Object.assign(task({name:'Одеться',min:10,at:'17:00'}),{id:'dr',type:'дела',where:'today',due:d})];
  UI.view='tasks';UI.sys='дела';UI.env='list';save();render()}"""
HIT = """()=>{const w=document.getElementById('dnb');if(!w||getComputedStyle(w).display==='none')return [];const a=w.getBoundingClientRect();
  return ['.versw','h1','#viewSeg'].filter(s=>{const b=document.querySelector(s).getBoundingClientRect();return a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top})}"""
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=402, height=812), is_mobile=True, has_touch=True).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-02T17:13:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v2b/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev(SEED); pg.clock.run_for(2500)
    assert pg.locator('#dnb').is_visible() and ev(HIT) == [], ev(HIT)
    # свёрнутый — пилюля не на шапке
    pg.locator('#dnb .dx').click(); pg.clock.run_for(1500)
    assert pg.locator('#dnb.min').is_visible() and ev(HIT) == [], ev(HIT)
    pg.locator('#dnb').click(); pg.clock.run_for(1500)
    # показывать нечего (в работе нет задач) — баннера нет вовсе
    ev("()=>{UI.sys='работа';render()}"); pg.clock.run_for(1500)
    assert pg.locator('#dnb').is_hidden() and ev(HIT) == [], ev(HIT)
    assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
