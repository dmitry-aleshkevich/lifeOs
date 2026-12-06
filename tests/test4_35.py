# 4.0 · вечерний баннер: тонкая полоса → тон по времени и запасу → шкала вечера по клику → рутина и отбой
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """(min)=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.tasks=[];
  if(min)S.tasks.push(Object.assign(task({name:'Дело',min}),{id:'x',type:'дела',where:'today'}));
  S.tasks.push(Object.assign(task({name:'Зубы'}),{id:'r',type:'дела',where:'today',routine:'evening'}));
  DNB.open=false;DNB.min=false;DNB.off=false;UI.view='tasks';UI.sys='дела';UI.env='list';save();render()}"""
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1500, height=1000)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-09T15:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    def at(t, d="2026-12-09"):
        pg.clock.set_system_time(d + "T" + t + ":00"); pg.clock.run_for(1500)
    def cls():
        return ev("()=>document.getElementById('dnb').className")
    ev(SEED, 30)
    # днём баннера нет
    at("15:00"); assert pg.locator('#dnb:not([hidden])').count() == 0
    # 21:00: до рутины 4 часа — спокойно, тонкая полоса без текста
    at("21:00")
    c = cls(); assert 't-calm' in c and 'thin' in c, c
    assert ev("()=>document.getElementById('dnb').offsetHeight") <= 14
    # клик раскрывает шкалу вечера, ещё клик — убирает
    pg.click('#dnb'); pg.clock.run_for(100)
    assert 'thin' not in cls() and pg.locator('#dnb .dtr').count() == 1 and pg.locator('#dnb .dtr .nd').count() == 1
    pg.click('#dnb'); pg.clock.run_for(100)
    assert 'thin' in cls()
    # 22:30, дел на 90 минут: до рутины 2,5 часа, запас есть — «внимание»
    ev(SEED, 90); at("22:30")
    c = cls(); assert 't-note' in c and 'thin' not in c, c
    assert 'запас 1 ч' in pg.locator('#dnb .ds').inner_text()
    # умный запас: дела на 160 минут не влезают — красный раньше срока
    ev(SEED, 160); at("22:30")
    assert 't-hot' in cls() and 'не хватает' in pg.locator('#dnb .ds').inner_text()
    pg.click('#dnb'); pg.clock.run_for(100)
    assert pg.locator('#dnb .dtr .nd.ov').count() == 1
    # 23:45 без дел: до рутины 75 минут — оранжевый
    ev(SEED, 0); at("23:45")
    assert 't-warm' in cls(), cls()
    # 00:40 — меньше получаса: красный
    at("00:40", "2026-12-10"); assert 't-hot' in cls()
    # с 01:00 — рутина, счёт до отбоя, фиолетовый, кнопка «Начать вечер»
    at("01:10", "2026-12-10")
    assert 't-go' in cls() and 'До отбоя' in pg.locator('#dnb .re .dl').inner_text() and pg.locator('#evb').count() == 1
    # после отбоя
    at("02:20", "2026-12-10")
    assert 'Отбой был в 02:00' in pg.locator('#dnb .re .dl').inner_text()
    # отбой берётся из привычки: «Отбой до 01:00» → рутина с 00:00
    ev("()=>{S.habits.find(h=>h.id==='sleep').name='Отбой до 01:00';save()}")
    at("00:10", "2026-12-10"); assert 't-go' in cls(), cls()
    ev("()=>{S.habits.find(h=>h.id==='sleep').name='Отбой до 02:00';save()}")
    # «Начать вечер» запускает вечернюю рутину
    at("01:10", "2026-12-10"); pg.click('#evb'); pg.clock.run_for(200)
    assert ev("()=>S.day.phase") == "evening"
    # телефон: только полоса, без шкалы
    pg.set_viewport_size(dict(width=390, height=800))
    ev(SEED, 30); at("21:00")
    assert 'thin' in cls() and ev("()=>document.getElementById('dnb').offsetHeight") <= 14
    ev(SEED, 30); at("23:45")
    pg.evaluate("()=>{DNB.open=true;paintDnb()}")
    assert not pg.locator('#dnb .dsc').is_visible()
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
