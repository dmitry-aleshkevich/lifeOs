# 4.0 · Главная: виджет «Привычки» — виды «сегодня» / «неделя» (кружки) / «год» переключателем в шапке (12.12, OPEN п. 61); круг «День» с ручками
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1500, height=1000)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-09T10:30:00")      # среда
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): этот тест про прежнюю Главную
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("""()=>{S.habits=[{id:'h1',name:'Вода'},{id:'h2',name:'Зал',days:[1,3,5]}];S.habitLog=S.habitLog||{};
      S.home={v47:true,ws:[{id:'a',kind:'hab',size:'S',cfg:null}]};UI.view='home';UI.homeEdit=false;save();render()}""")
    pg.clock.run_for(300)
    # 12.12: по умолчанию — «сегодня»: отметка кнопкой, без недели
    assert pg.locator('.hht').count() == 1 and pg.locator('.hht .hr-ck').count() == 2 and pg.locator('.hhab .hr-d').count() == 0
    assert pg.locator('.hhab .hvs-b').count() == 3 and pg.locator('.hhab .hvs-b.on[data-v=today]').count() == 1
    pg.locator('.hht .hr-ck').first.click(); pg.clock.run_for(200)
    assert ev("()=>habitHit(S.habits[0],dayISO())") and ev("()=>UI.view") == 'home'
    pg.locator('.hht .hr-ck.on').first.click(); pg.clock.run_for(200)
    assert not ev("()=>habitHit(S.habits[0],dayISO())")
    # «неделя»: строка на привычку, 7 кружков; сегодняшний кружок — кнопка отметки; размер плитки тот же
    box = pg.locator('.hhab').bounding_box()
    pg.click('.hhab .hvs-b[data-v=week]'); pg.clock.run_for(200)
    assert ev("()=>S.home.vw.hab") == 'week'
    assert pg.locator('.hhw7').count() == 1 and pg.locator('.hhw7 .hr-tap').count() == 2 and pg.locator('.hhw7 .hr-ck').count() == 0
    assert pg.locator('.hhw7 .hr-d').count() == 14 and pg.locator('.hhw7 .hr-wd.t').count() == 1
    b2 = pg.locator('.hhab').bounding_box()
    assert abs(box['width'] - b2['width']) < 1 and abs(box['height'] - b2['height']) < 1, (box, b2)
    ev("()=>{setHabit('h1','2026-12-07',true);render()}"); pg.clock.run_for(100)
    assert pg.locator('.hhw7 .hr-d.on').count() == 1
    assert pg.locator('.hhw7 .hr-d.on[data-hid=h1][data-day="2026-12-07"]').count() == 1
    pg.locator('.hhw7 .hr-tap').first.click(); pg.clock.run_for(200)
    assert ev("()=>habitHit(S.habits[0],dayISO())")
    assert pg.locator('.hhw7 .hr-tap.on').count() == 1 and ev("()=>UI.view") == 'home'
    # название не сжато в букву: в 2 клетках под него больше 100 px
    assert pg.evaluate("()=>document.querySelector('.hhw7 .hr-nm').getBoundingClientRect().width") > 100
    # «год»: сетка года, шапка «Привычки»
    pg.click('.hhab .hvs-b[data-v=year]'); pg.clock.run_for(200)
    assert pg.locator('.hyear .yc .yc-m').count() == 12 and 'Привычки' in pg.locator('.hyear .hb-h h3').inner_text()
    pg.click('.hyear .hvs-b[data-v=week]'); pg.clock.run_for(200)
    # 11.12 · круг «День»: ручки подъёма, вечера и отбоя; подъём тянется по кругу
    ev("""()=>{S.habits.push({id:'sleep',name:'Отбой до 02:00',auto:'sleep'},{id:'wake',name:'Подъём в 10',auto:'wake'});
      S.home.ws.push({id:'d',kind:'dial',size:'L',cfg:null});save();render()}"""); pg.clock.run_for(200)
    assert pg.locator('.hdial .hd-h').count() == 3
    assert ev("()=>wakeMin()") == 600
    hb = pg.locator('.hdial .hd-h[data-k=wake]').bounding_box(); sv = pg.locator('.hdial .hd-svg').bounding_box()
    cx, cy = sv['x'] + sv['width'] / 2, sv['y'] + sv['height'] / 2
    pg.mouse.move(hb['x'] + hb['width'] / 2, hb['y'] + hb['height'] / 2); pg.mouse.down()
    pg.mouse.move(cx, cy + 60, steps=4); pg.mouse.up(); pg.clock.run_for(200)   # прямо вниз — 12:00
    assert ev("()=>wakeMin()") == 720, ev("()=>S.habits.find(h=>h.id==='wake').name")
    assert ev("()=>S.habits.find(h=>h.id==='wake').name") == 'Подъём в 12'
    hb = pg.locator('.hdial .hd-h[data-k=bed]').bounding_box()
    pg.mouse.move(hb['x'] + hb['width'] / 2, hb['y'] + hb['height'] / 2); pg.mouse.down()
    pg.mouse.move(cx + 52, cy - 30, steps=4); pg.mouse.up(); pg.clock.run_for(200)   # 60° — 04:00
    assert ev("()=>S.habits.find(h=>h.id==='sleep').name") == 'Отбой до 04:00', ev("()=>S.habits.find(h=>h.id==='sleep').name")
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
