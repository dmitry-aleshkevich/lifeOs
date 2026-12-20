# 4.0 · виджет «Календарь» (S): месяц, сегодня, точки трат и подписок, нажатие → Итоги
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1500, height=1000)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-09T10:30:00")
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): этот тест про прежнюю Главную
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    # существующая раскладка без календаря: он добавляется один раз, рядом с «Сейчас»; убранный — не возвращается
    ev("()=>{S.home={v47:true,ws:[{id:'n',kind:'now',size:'S',cfg:null},{id:'k',kind:'pkd',size:'M',cfg:null}]};UI.view='home';render()}"); pg.clock.run_for(200)
    assert ev("()=>S.home.ws.map(w=>w.kind).join()") == 'now,cal,pk'   # 10.12: pkd → одна «Тройка дня» and pg.locator('.hcal').count() == 1
    ev("()=>{S.home.ws=S.home.ws.filter(w=>w.kind!=='cal');render()}"); pg.clock.run_for(100)
    assert pg.locator('.hcal').count() == 0
    ev("""()=>{FIN_DOC={day:'2026-12-01',planned:[{day:'2026-12-10',name:'Квартира',amount:'$520'}],subs:[{day:'2026-12-12',name:'Spotify',amount:'$10'},{day:'2026-12-10',name:'iCloud',amount:'$3'}],income:[],accounts:[],pocket:[]};
      S.home={calAdded:true,ws:[{id:'c1',kind:'cal',size:'S',cfg:null}]};UI.view='home';UI.homeEdit=false;save();render()}""")
    pg.clock.run_for(300)
    w = pg.locator('.hcal')
    assert w.count() == 1 and 'Декабрь' in w.locator('.hb-h').inner_text()
    assert w.locator('.hc-d').count() == 31 and w.locator('.hc-d.t').inner_text() == '9'
    assert w.locator('.hc-d.p').count() == 1 and w.locator('.hc-d.s').count() == 2
    assert w.locator('.hc-d.p.s').count() == 1            # 10 декабря: и трата, и подписка
    # 1 декабря 2026 — вторник: одна пустая клетка перед первым числом
    assert w.locator('.hc-e').count() == 1
    # 12.12: в панели «Виджеты на Главной» календарь включается
    ev("()=>{S.home={calAdded:true,ws:[]};render()}"); pg.clock.run_for(100)
    pg.click('.hw-edit'); pg.clock.run_for(100)
    pg.click('.hbpop .hb-tg[data-kind=cal]'); pg.clock.run_for(100)
    assert pg.locator('.hcal').count() == 1
    pg.keyboard.press('Escape'); pg.mouse.click(5, 5); pg.clock.run_for(100)
    # нажатие открывает Итоги
    pg.click('.hcal'); pg.clock.run_for(200)
    assert ev("()=>UI.view") == 'stats' and pg.locator('.fin-mo').count() == 1
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
