# 17.12 · «Курение 2.0»: виджет на Главной (часы идут сами, кнопки), неделя, страница программы (план, дата, планы «если потянет»)
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1440, height=900)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-23T08:00:00")
    pg.add_init_script("localStorage.getItem('lifeos.v1')||localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;save()}")
    ev("()=>{const d=smD(smokeOf());for(let x='2026-12-17';x<'2026-12-23';x=addDays(x,1))d.ok[x]=1;S.home.vw={};UI.view='home';render()}"); pg.clock.run_for(300)
    w = pg.locator('.hsmoke')
    fits = lambda: ev("()=>{const b=document.querySelector('.hsmoke'),s=b.querySelector('.sk-host')||b;return b.scrollHeight<=b.clientHeight+1&&s.scrollHeight<=s.clientHeight+1}")
    assert 'Доброе утро' in w.inner_text() and fits()
    w.get_by_text('Проснулся', exact=True).click(); pg.clock.run_for(200); assert 'До сигареты' in w.inner_text() and fits()
    pg.clock.fast_forward(1800 * 1000); ev("()=>render()"); assert 'Пора' in w.inner_text() and w.locator('.sk-path i').count() == 13 and fits(), w.inner_text()
    w.get_by_text('Покурил', exact=True).click(); pg.clock.run_for(200)
    assert 'До сигареты' in w.inner_text() and ev("()=>smN(smokeOf(),dayISO())") == 1 and fits()
    ev("()=>{document.querySelector('.hsmoke .sk-btn').dataset.same='1'}")
    pg.clock.run_for(3000)
    assert ev("()=>document.querySelector('.hsmoke .sk-btn').dataset.same") == '1'      # кнопки не пересоздаются каждую секунду
    pg.clock.run_for(58000)
    assert w.locator('.sk-big').inner_text().startswith(('1:13:', '1:14:0')), w.locator('.sk-big').inner_text()
    # отменить последнюю отметку; Cmd+Z возвращает
    w.get_by_text('Отменить последнюю отметку').click(); pg.clock.run_for(200)
    assert ev("()=>smN(smokeOf(),dayISO())") == 0
    # давно не было отметок — вопрос, «Больше» спрашивает число
    pg.clock.fast_forward(5 * 3600 * 1000); ev("()=>render()")
    assert 'Сколько было' in w.inner_text() and fits(), w.inner_text()
    pg.once("dialog", lambda d: d.accept("6")); w.get_by_text('Больше', exact=True).click(); pg.clock.run_for(200)
    assert ev("()=>smN(smokeOf(),dayISO())") == 6
    # неделя
    ev("()=>{S.home.vw.smoke='week';render()}"); pg.clock.run_for(200)
    assert w.locator('.smw-d').count() == 7 and fits()
    # страница программы
    ev("()=>{UI.view='prog';UI.progId='smoke';render()}"); pg.clock.run_for(300)
    t = pg.inner_text('#view')
    assert 'первый день без сигарет — 1 января' in t and '7 сигарет и 6 жвачек' in t and pg.locator('.smc .sk-list > span').count() > 3, t
    pg.once("dialog", lambda d: d.accept("30")); pg.get_by_text('В день: 20').click(); pg.clock.run_for(200)
    assert 'В день: 30' in pg.inner_text('#view')
    pg.once("dialog", lambda d: d.accept("2027-01-03")); pg.get_by_text('Дата нуля').click(); pg.clock.run_for(200)
    assert 'с 3 января' in pg.inner_text('#view')
    pg.once("dialog", lambda d: d.accept("2028-01-01")); pg.get_by_text('Дата нуля').click(); pg.clock.run_for(200)
    assert ev("()=>smokeOf().d.quit") == '2027-01-03'
    pg.once("dialog", lambda d: d.accept("выйти без куртки")); pg.locator('button.sm-l', has_text='стресс').click(); pg.clock.run_for(200)
    assert ev("()=>smokeOf().d.plans['стресс']") == 'выйти без куртки'
    # итог вчера — нажатием на день
    pg.once("dialog", lambda d: d.accept("17")); pg.locator('.sm-week button.smw-d', has_text='22').click(); pg.clock.run_for(200)
    assert ev("()=>smN(smokeOf(),'2026-12-22')") == 17
    # список программ и вечер живы
    ev("()=>{UI.progId=null;render()}"); assert 'Бросить курить' in pg.inner_text('#view')
    assert ev("()=>smNow(smokeOf()).cap") is None
    ev("()=>smPress(smokeOf())"); assert ev("()=>smN(smokeOf(),dayISO())") == 7
    ev("()=>smMinus(smokeOf())"); assert ev("()=>smN(smokeOf(),dayISO())") == 6
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
