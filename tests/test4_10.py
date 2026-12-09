# 4.0 · два вопроса дня на Главной: пустые поля, ответ на месте, кружок отметки, правка, скрыть до завтра
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in ((1440, 900), (375, 700)):
        pg = b.new_context(viewport=dict(width=w, height=h)).new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.clock.install(time="2026-12-03T12:00:00")
        pg.add_init_script("if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))}")
        pg.goto(URL + "/v4/build.html")
        pg.wait_for_selector('#viewSeg button')
        pg.clock.run_for(800)
        ev = pg.evaluate
        ev("()=>{['Умыться'].forEach(n=>S.tasks.push(Object.assign(task({name:n,min:2}),{type:'дела',routine:'morning',where:'today'})));S.morningOnly=true;S.day.phase='morning';UI.view='tasks';save();render()}"); pg.clock.run_for(300)   # 10.12: вопросы — утром
        card = lambda k: pg.locator('.qd-c[data-q=%s]' % k)
        inp = lambda k: card(k).locator('input.qd-in')
        assert card('cool').is_visible() and card('dumb').is_visible() and 'лучшее' in inp('cool').get_attribute('placeholder') + card('cool').inner_text()
        assert card('cool').locator('.qd-ck').count() == 0
        # набранное переживает перерисовку; Enter сохраняет
        inp('cool').click(); pg.keyboard.type('Сходить на'); ev("()=>render()"); assert inp('cool').input_value() == 'Сходить на'
        inp('cool').click(); pg.keyboard.press('End'); pg.keyboard.type(' массаж'); pg.keyboard.press('Enter'); pg.clock.run_for(200)
        assert ev("()=>dailyText(dayISO(),'cool')") == 'Сходить на массаж' and 'Сходить на массаж' in card('cool').inner_text()
        # клик мимо тоже сохраняет
        inp('dumb').click(); pg.keyboard.type('Залипать в рилсы'); pg.mouse.click(2, 300); pg.clock.run_for(300)
        assert ev("()=>dailyText(dayISO(),'dumb')") == 'Залипать в рилсы'
        # кружок слева отмечает и снимает; это та же отметка, что в привычках
        card('dumb').locator('.qd-ck').click(); pg.clock.run_for(100)
        assert ev("()=>habitDone('q-dumb',dayISO())") is True and 'done' in card('dumb').get_attribute('class')
        card('dumb').locator('.qd-ck').click(); assert ev("()=>habitDone('q-dumb',dayISO())") is False
        card('dumb').locator('.qd-ck').click()
        # правка по клику на текст; Esc отменяет
        card('cool').locator('.qd-t b').click(); pg.keyboard.press('End'); pg.keyboard.type(' и погулять'); pg.keyboard.press('Enter'); pg.clock.run_for(200)
        assert ev("()=>dailyText(dayISO(),'cool')") == 'Сходить на массаж и погулять'
        card('cool').locator('.qd-t b').click(); pg.keyboard.type('чушь'); pg.keyboard.press('Escape'); pg.clock.run_for(200)
        assert ev("()=>dailyText(dayISO(),'cool')") == 'Сходить на массаж и погулять'
        box = lambda k: card(k).bounding_box()
        assert ev("()=>document.documentElement.scrollWidth<=innerWidth"), w
        # крестик убирает баннер, привычка и отметка остаются; назавтра баннеры снова пустые
        card('dumb').locator('.qd-x').click(); pg.clock.run_for(100)
        assert card('dumb').count() == 0 and card('cool').count() == 1 and ev("()=>habitDone('q-dumb',dayISO())") is True
        ev("()=>render()"); assert card('dumb').count() == 0
        card('cool').locator('.qd-x').click(); assert pg.locator('.qd').count() == 0
        pg.clock.set_system_time("2026-12-04T09:00:00"); ev("()=>{S.day.phase='morning';S.morningOnly=true;render()}"); pg.clock.run_for(1500)
        assert inp('cool').count() == 1 and inp('dumb').count() == 1
        assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
