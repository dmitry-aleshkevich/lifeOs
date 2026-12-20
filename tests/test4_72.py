# 4.0 (12.12) · важность задачи: высокая / обычная / низкая (OPEN п. 77), меню, вид карточки, планировщик и bot-app
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport=dict(width=1400, height=900))
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-12T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("""()=>planApply({proposals:[{id:'pr',src:'planner',day:'2026-12-12',at:Date.now(),items:[
      {id:'pr-1',name:'Важная',min:30,prio:'hi'},{id:'pr-2',name:'Неважная',min:10,prio:'lo'},{id:'pr-3',name:'Обычная',min:10,prio:'xx'}]}]})""")
    assert ev("()=>['pr-1','pr-2','pr-3'].map(i=>byId(i).prio||'')") == ['hi', 'lo', '']
    ev("()=>{UI.sys='дела';UI.view='tasks';UI.env='list';render()}"); pg.clock.run_for(300)
    assert pg.locator('.card.prio-hi[data-cid="pr-1"]').count() == 1
    assert pg.locator('.card.prio-lo[data-cid="pr-2"]').count() == 1
    ev("()=>setPrio(byId('pr-3'),'hi')"); assert ev("()=>byId('pr-3').prio") == 'hi'
    ev("()=>setPrio(byId('pr-3'),'')"); assert ev("()=>'prio' in byId('pr-3')") is False
    ev("()=>undoNow()"); assert ev("()=>byId('pr-3').prio") == 'hi'
    app = ev("()=>botApp(Date.now(),dayISO()).tasks.filter(t=>t.id.startsWith('pr-')).map(t=>t.prio)")
    assert sorted(app) == ['', 'hi', 'hi'] or sorted(app) == ['hi', 'hi', 'lo'], app
    # меню задачи: пункт «Важность»
    c = pg.locator('.card[data-cid="pr-1"]'); c.click(button="right"); pg.clock.run_for(200)
    assert pg.get_by_text("Важность: высокая").count() >= 1
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
