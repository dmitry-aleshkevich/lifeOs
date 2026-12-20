# 17.12 · «Курение 2.0»: «Хочу курить» с планом и кофе, жвачка 30 минут, срыв после нуля
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1440, height=900)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2027-01-02T11:00:00")
    pg.add_init_script("localStorage.getItem('lifeos.v1')||localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;save()}")
    ev("()=>{const d=smD(smokeOf());for(let x='2026-12-17';x<'2027-01-02';x=addDays(x,1))d.ok[x]=1;UI.view='prog';UI.progId='smoke';render()}"); pg.clock.run_for(300)
    w = pg.locator('.smc .sk-host'); tap = lambda t: (w.get_by_text(t, exact=True).click(), pg.clock.run_for(200))
    assert '1 день без сигарет' in w.inner_text(); tap('Проснулся'); pg.clock.fast_forward(1800 * 1000); pg.clock.run_for(1100)
    assert 'Без сигарет' in w.inner_text() and '1 день' in w.inner_text() and 'Пора взять жвачку' in w.inner_text()
    tap('Хочу курить'); assert w.locator('.sk-big').inner_text() in ('5:00', '4:59')
    tap('кофе'); t = w.inner_text(); assert 'Твой план: глоток воды' in t and 'через 15 минут после кофе' in t, t
    pg.clock.run_for(60000); assert w.locator('.sk-big').inner_text().startswith(('3:5', '4:0'))
    tap('Отпустило')
    assert ev("()=>smokeOf().d.ses.map(s=>[s.out,s.why])") == [['passed', 'кофе']] and ev("()=>smokeOf().d.ev.length") == 0
    tap('Хочу курить'); tap('кофе'); assert 'помогло 1 из 1' in w.inner_text()
    pg.clock.run_for(301000); assert w.locator('.sk-big').inner_text() == '0:00' and 'Пять минут прошли' in w.inner_text()
    tap('Ещё 5 минут'); assert w.locator('.sk-big').inner_text() in ('5:00', '4:59')
    tap('Взял жвачку'); assert 'Жуй медленно' in w.inner_text() and ev("()=>smokeOf().d.log.map(x=>x.k)") == ['wake', 'gum']
    tap('Закончил'); assert 'Жвачка в 13:' in w.inner_text(), w.inner_text()
    # срыв: причина, план, счёт не обнуляется
    tap('Сорвался'); assert 'Следующую не курим' in w.inner_text()
    tap('стресс'); assert 'Если снова стресс' in w.inner_text() and ev("()=>smokeOf().d.ev[0].why") == 'стресс'
    tap('Продолжаю'); assert '1 день' in w.inner_text()
    # закрытая тяга не теряет данные при Cmd+Z
    n = ev("()=>smokeOf().d.log.length"); ev("()=>{const j=undo.length;return j}"); assert n == 4
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
