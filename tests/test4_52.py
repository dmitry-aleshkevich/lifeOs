# 4.0 (08.12) · таймлайн справа: штриховка ночи после отбоя, булавка 🌙 начала вечера тянется (только сегодня),
# меню «сделать обычным» / «вернуть»; баннер вечера и пуш «🌙 Вечер» идут за булавкой
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1440, height=900)).new_page()
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-08T22:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.notify={evening:{on:true,time:'00:45'}};
      UI.sys='дела';UI.view='tasks';UI.env='list';save();render()}"""); pg.clock.run_for(400)
    night = pg.locator('#rail .rl-night')
    assert night.count() == 1 and 'с 02:00' in night.inner_text()
    pin = pg.locator('#rail .rl-pin:not(.ghost)')
    assert '01:00' in pin.inner_text() and pin.locator('svg').count() == 1   # 11.12: 🌙 01:00 без слова «вечер» and pg.locator('#rail .rl-pin.ghost').count() == 0
    assert ev("()=>eveRel()") == 240
    # тянем вверх на 30 мин
    k = float(ev("()=>RAIL.px")) / 60
    pin.scroll_into_view_if_needed()
    b = pin.locator('i').bounding_box()
    x, y = b['x'] + b['width'] / 2, b['y'] + b['height'] / 2
    pg.mouse.move(x, y); pg.mouse.down(); pg.mouse.move(x, y - 10); pg.mouse.move(x, y - 30 * k, steps=5); pg.mouse.up()
    pg.clock.run_for(300)
    assert ev("()=>S.eve.day") == {"d": "2026-12-08", "m": 210}, ev("()=>S.eve")
    assert '00:30' in pg.locator('#rail .rl-pin:not(.ghost)').inner_text()
    assert pg.locator('#rail .rl-pin.ghost').count() == 1
    # пуш «Вечер» сегодня на 30 мин раньше, обычное время не тронуто
    assert ev("()=>onceOf('evening','2026-12-08')") == {"key": "evening", "day": "2026-12-08", "time": "00:15"}, ev("()=>S.pushOnce")
    assert ev("()=>notifyCfg().evening.time") == '00:45'
    # баннер: до рутины от 22:00 до 00:30 = 2:30
    assert ev("()=>evData('day',[]).routMs") == 210 * 60000
    # меню по нажатию: сделать обычным
    pin = pg.locator('#rail .rl-pin:not(.ghost)')
    pin.locator('i').click(); pg.clock.run_for(200)
    pg.get_by_text('Сделать 00:30 обычным временем').click(); pg.clock.run_for(300)
    assert ev("()=>S.eve") == {"def": 210}, ev("()=>S.eve")
    assert ev("()=>notifyCfg().evening.time") == '00:15' and ev("()=>onceOf('evening','2026-12-08')") is None
    assert pg.locator('#rail .rl-pin.ghost').count() == 0
    # завтра булавка стоит на обычном 00:30
    assert ev("()=>{S.eve.day={d:'2026-12-07',m:120};return eveRel()}") == 210
    # вернуть 01:00
    pg.locator('#rail .rl-pin:not(.ghost) i').click(); pg.clock.run_for(200)
    pg.get_by_text('Вернуть 01:00').click(); pg.clock.run_for(300)
    assert ev("()=>S.eve") is None and ev("()=>notifyCfg().evening.time") == '00:45'
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
