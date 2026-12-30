# 29.12 · «Не курю»: «Потянуло» — пять минут по одному указанию, жвачка, «Ещё 5 минут», срыв — и снова ждёт кнопку; закрытая тяга считается
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1440, height=900)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-30T11:00:00")
    pg.add_init_script("localStorage.getItem('lifeos.v1')||localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;smokeOf().d.log.push({id:'q0',k:'quit',ts:+new Date('2026-12-28T04:00')});save();UI.view='prog';UI.progId='smoke';render()}"); pg.clock.run_for(300)
    w = pg.locator('.smc .sk-host'); tap = lambda t: (w.get_by_text(t, exact=True).click(), pg.clock.run_for(200)); t = lambda: w.inner_text()
    assert '2 дня 7 ч' in t() and 'Начни утро со жвачки' in t() and 'Не выкурено 41 · +13 ч жизни' in t() and 'К курантам: 3 дня 20 ч без сигарет' in t(), t()
    tap('Потянуло'); assert w.locator('.sk-big').inner_text() in ('5:00', '4:59') and 'Жвачку в рот' in t() and 'моя задача не курить вообще больше' in t(), t()
    assert w.locator('.sk-chip').count() == 0 and w.locator('.sk-btn').all_inner_texts() == ['Отпустило', 'Жвачка', 'Закурил']       # в момент тяги ни одного вопроса
    pg.clock.run_for(70000); assert 'Встань и пройдись' in t() and w.locator('.sk-big').inner_text().startswith(('3:4', '3:5')), t()
    tap('Отпустило'); assert ev("()=>smokeOf().d.ses.map(s=>s.out)") == ['passed'] and ev("()=>smokeOf().d.ev.length") == 0 and 'тяга прошла 1 раз' in t(), t()
    # жвачка тягу не закрывает
    tap('Потянуло'); tap('Жвачка'); assert 'Пожуй жвачку ещё' in t() and w.locator('.sk-btn').all_inner_texts() == ['Отпустило', 'Закурил'] and ev("()=>smokeOf().d.log.map(x=>x.k)") == ['quit', 'gum'], t()
    pg.clock.run_for(301000); assert w.locator('.sk-big').inner_text() == '0:00' and 'Отпустило?' in t()
    tap('Ещё 5 минут'); assert w.locator('.sk-big').inner_text() in ('5:00', '4:59')
    # срыв из тяги: снова ждёт; сколько было — видно, причина — план
    tap('Закурил'); assert 'Бывает' in t() and 'Без сигарет было 2 дня 7 ч' in t() and w.locator('.sk-btn').all_inner_texts() == ['Хочу бросить курить'], t()
    tap('стресс'); assert 'Если снова стресс' in t() and ev("()=>[smokeOf().d.ev[0].why,smokeOf().d.ses.length]") == ['стресс', 2]
    pg.clock.fast_forward(7 * 3600 * 1000); ev("()=>render()"); pg.clock.run_for(1100)
    assert t().startswith('Готов?') and 'Лучший срок: 2 дня 7 ч' in t() and pg.locator('.sm-cols > .stat .sm-l.ok').count() == 5, t()
    # нажал снова: счёт с нуля, пройденное и «не выкурено» остались
    tap('Хочу бросить курить'); assert w.locator('.sk-big').inner_text().startswith('0:0') and 'Не выкурено 41' in t() and pg.locator('.sm-cols > .stat .sm-l.ok').count() == 5, t()
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
