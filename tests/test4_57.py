# 29.12 · «Не курю»: виджет на «Дне» (ждёт кнопку, потом счёт идёт сам), неделя, страница программы (путь, когда начал, сколько было, планы «если потянет»), вечер
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1440, height=900)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-28T10:40:00")
    pg.add_init_script("localStorage.getItem('lifeos.v1')||localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;save()}")
    ev("()=>{S.home.vw={};UI.view='home';render()}"); pg.clock.run_for(300)
    w = pg.locator('.hsmoke')
    fits = lambda: ev("()=>{const b=document.querySelector('.hsmoke'),s=b.querySelector('.sk-host')||b;return b.scrollHeight<=b.clientHeight+1&&s.scrollHeight<=s.clientHeight+1}")
    big = lambda: w.locator('.sk-big').inner_text()
    # ждёт: ни счёта, ни подсказок, одна кнопка; вечер и круг дня про сигареты молчат
    none = "()=>[eclStats().some(x=>/курю|сигарет/.test(x[2])),smNow(smokeOf()).on,progStatus(smokeOf()),skcInfo(NOW()).k]"
    assert big() == 'Готов?' and w.locator('.sk-btn').all_inner_texts() == ['Хочу бросить курить'] and w.locator('.sk-bar, .sk-card').count() == 0 and fits(), w.inner_text()
    assert ev(none) == [False, False, 'ждёт кнопку', 'wait']
    # нажал — счёт с этой минуты; случайно — отмена
    w.get_by_text('Хочу бросить курить').click(); pg.clock.run_for(200)
    assert big().startswith('0:0') and 'первый день' in w.inner_text() and 'Пройдись, потом жвачка' in w.inner_text() and w.locator('.sk-btn').all_inner_texts() == ['Потянуло', 'Жвачка', 'Закурил'] and fits(), w.inner_text()
    w.get_by_text('Отменить последнюю отметку').click(); pg.clock.run_for(200); assert big() == 'Готов?'
    # нажал в 04:00 — к 10:40 всё идёт само
    ev("()=>{smokeOf().d.log.push({id:'q0',k:'quit',ts:+new Date('2026-12-28T04:00')});save();render()}"); pg.clock.run_for(200)
    assert big().startswith('6:40:') and 'Начни утро со жвачки' in w.inner_text() and 'В 12:00: кислорода в крови больше' in w.inner_text() and fits(), w.inner_text()
    ev("()=>{document.querySelector('.hsmoke .sk-btn').dataset.same='1'}"); a = big()
    pg.clock.run_for(3000); assert ev("()=>document.querySelector('.hsmoke .sk-btn').dataset.same") == '1' and big() != a       # часы идут, кнопки не пересоздаются
    w.get_by_text('Жвачка', exact=True).click(); pg.clock.run_for(200); assert 'Жвачка до 11:1' in w.inner_text() and fits(), w.inner_text()
    w.get_by_text('Отменить последнюю отметку').click(); pg.clock.run_for(200); assert ev("()=>smokeOf().d.log.map(x=>x.k)") == ['quit']
    # закурил — без наказаний: снова ждёт кнопку, причина по желанию; отмена возвращает прежний счёт
    w.get_by_text('Закурил', exact=True).click(); pg.clock.run_for(200)
    assert big() == 'Бывает' and 'Без сигарет было 6 ч 40 мин' in w.inner_text() and w.locator('.sk-btn').all_inner_texts() == ['Хочу бросить курить'] and w.locator('.sk-chip').count() == 6 and fits(), w.inner_text()
    w.get_by_text('кофе', exact=True).click(); pg.clock.run_for(200); assert 'Если снова кофе' in w.inner_text() and fits()
    w.get_by_text('Отменить последнюю отметку').click(); pg.clock.run_for(200); assert big().startswith('6:4') and ev("()=>smN(smokeOf(),dayISO())") == 0
    # неделя: до нажатия — прочерки, сегодня чистый
    ev("()=>{S.home.vw.smoke='week';render()}"); pg.clock.run_for(200)
    assert w.locator('.smw-d').count() == 7 and w.locator('.smw-d.good').count() == 1 and w.locator('.smw-d.good.today').count() == 1 and w.locator('.smw-t', has_text='–').count() == 6 and 'без сигарет' in w.inner_text() and fits()
    # страница программы: путь, текущая отметка выделена, пройденная — с галочкой
    ev("()=>{UI.view='prog';UI.progId='smoke';render()}"); pg.clock.run_for(300)
    way = pg.locator('.sm-cols > .stat .sm-l'); v = lambda: pg.inner_text('#view')
    assert way.count() == 13 and way.nth(0).get_attribute('class') == 'sm-l ok' and way.nth(1).get_attribute('class') == 'sm-l now' and 'в 12:00' in way.nth(1).inner_text()
    pg.once("dialog", lambda d: d.accept("30")); pg.get_by_text('Раньше в день: 20').click(); pg.clock.run_for(200); assert 'Раньше в день: 30' in v()
    # когда начал — можно поправить; будущее и непонятное не берёт
    said = lambda x, t: (pg.once("dialog", lambda d: d.accept(x)), pg.get_by_text(t).click(), pg.clock.run_for(200))
    said("28.12 09:00", 'Начал: 28 декабря, 04:00'); assert 'Начал: 28 декабря, 09:00' in v() and pg.locator('.smc .sk-big').inner_text().startswith('1:4')
    said("30.12 09:00", 'Начал: 28 декабря, 09:00'); said("вчера", 'Начал: 28 декабря, 09:00'); said("28.12 04:00", 'Начал: 28 декабря, 09:00'); assert 'Начал: 28 декабря, 04:00' in v()
    pg.once("dialog", lambda d: d.accept("выйти без куртки")); pg.locator('button.sm-l', has_text='стресс').click(); pg.clock.run_for(200); assert ev("()=>smokeOf().d.plans['стресс']") == 'выйти без куртки'
    # назавтра: поправил вчера числом — срок кончился там, программа ждёт кнопку, а пройденное на пути остаётся пройденным
    pg.clock.fast_forward(26 * 3600 * 1000); pg.clock.run_for(1200); ev("()=>{S.morningOnly=false;S.day.phase='day';UI.view='prog';UI.progId='smoke';render()}"); pg.clock.run_for(300)
    assert way.nth(3).get_attribute('class') == 'sm-l ok', v()[:400]
    pg.once("dialog", lambda d: d.accept("2")); pg.locator('.sm-week button.smw-d', has_text='28').click(); pg.clock.run_for(200)
    assert ev("()=>{const s=skNow(smD(smokeOf()),NOW());return[smN(smokeOf(),'2026-12-28'),s.on,skRun(s.best)]}") == [2, False, '17 ч 59 мин'] and way.nth(2).get_attribute('class') == 'sm-l ok' and way.nth(3).get_attribute('class') == 'sm-l', way.nth(3).inner_text()
    assert 'ждёт кнопку' in v() and pg.locator('.sm-left .smw-d.good, .sm-left .smw-d.go').count() == 0 and ev(none)[0] is False
    # начал раньше, чем открыл LifeOS (нажал в виджете на iPhone): время — задним числом; день нажатия — флажок
    said("28.12 21:00", 'Уже не курю: указать время'); assert 'Уже не курю' in v()      # раньше последней сигареты — нельзя
    said("28.12 22:00", 'Уже не курю: указать время'); assert 'Уже не курю' in v()
    said("28.12 22:05", 'Уже не курю: указать время'); assert 'Начал: 28 декабря, 22:05' in v() and way.nth(3).get_attribute('class') == 'sm-l now' and pg.locator('.sm-left .smw-d.good.today').count() == 1, v()[:600]
    # список программ, вечер и круг дня живы
    ev("()=>{UI.progId=null;render()}"); assert 'Не курю' in v() and 'Бросить курить' not in v()
    assert ev("()=>{const s=smNow(smokeOf());return[s.n,s.on]}") == [0, True] and ev("()=>eclStats().find(x=>x[2]==='не курю')[1]") == '14 ч'
    ev("()=>smPress(smokeOf())"); assert ev("()=>smNow(smokeOf()).on") is False and ev("()=>smN(smokeOf(),dayISO())") == 1 and ev("()=>eclStats().find(x=>x[2]==='сигарет')[1]") == '1'
    ev("()=>smMinus(smokeOf())"); assert ev("()=>[smN(smokeOf(),dayISO()),smNow(smokeOf()).on]") == [0, True]
    # вечер, шаг «Отметить день»: счёт идёт — строка есть; ждёт кнопку и сигарет не отмечал — не спрашивает
    row = "()=>{const b=el('div');eclMark(b);const r=b.querySelector('.ecl-sm');return r&&r.innerText.replace(/\\s+/g,' ')}"
    assert 'Сегодня без сигарет' in ev(row), ev(row)
    ev("()=>{smokeOf().d.log=[];save()}"); assert ev(row) is None and ev(none)[0] is False
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
