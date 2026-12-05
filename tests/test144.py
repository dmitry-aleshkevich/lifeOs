# редактор пушей (🔔): ближайшие с разовыми изменениями и ночным временем, расписание, свои напоминания; формат для ботов — п. 0.10
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=1200, height=900)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-11-30T21:50:00")   # понедельник
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v2b/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(1000)
    ev = pg.evaluate
    ev("""()=>{S.morningOnly=false;S.day.phase='day';S.tasks=[Object.assign(task({name:'Созвон',min:15,at:'12:00'}),{id:'s',type:'дела',where:'tomorrow',due:'2026-12-01',push:{before:10}})];save();render()}""")
    cfg = lambda: ev("()=>botDocs()['bot-pushcfg']||null")
    assert cfg() is None
    ev("()=>{S.notify={morning:{time:'09:00'},two:{time:'10:30'},plan:{time:'11:00'},evening:{time:'21:45'},finance:{time:'23:00'},subs:{time:'10:00'}};render()}")   # сценарий теста — прежнее расписание
    pg.eval_on_selector('#more','e=>{if(e.hidden)document.getElementById("morebtn").click()}'); pg.click('#nbtn')
    rows = lambda day: pg.locator('#npop .pw-row[data-day="%s"]' % day).evaluate_all("l=>l.map(r=>[r.dataset.key,r.querySelector('.pw-t').textContent])")
    # сегодня после 21:50: прошедший вечер (его ещё можно перенести) и замер; завтра — по порядку, с пушем задачи
    assert rows('2026-11-30') == [['evening', '21:45'], ['finance', '23:00']], rows('2026-11-30')
    assert 'можно перенести' in pg.inner_text('#npop .pw-row[data-key=evening][data-day="2026-11-30"]')
    assert rows('2026-12-01') == [['morning', '09:00'], ['subs', '10:00'], ['two', '10:30'], ['plan', '11:00'], ['t:s', '11:50'], ['evening', '21:45'], ['finance', '23:00']], rows('2026-12-01')
    # подъём завтра в 10
    pg.click('#npop .pw-row[data-key=morning][data-day="2026-12-01"]')
    assert pg.locator('#npop .pw-edit [data-scope=once].on').count() == 1
    pg.fill('#npop .pw-edit input[type=time]', '10:00'); pg.locator('#npop .pw-edit .pw-btn', has_text='Сохранить').click()
    assert cfg()['once'] == [dict(key='morning', day='2026-12-01', time='10:00')] and cfg()['morning'] == dict(on=True, time='09:00'), cfg()
    assert ['morning', '10:00'] in rows('2026-12-01') and 'только на этот день' in pg.inner_text('#npop .pw-row[data-key=morning]')
    # вечер сегодня в 2 ночи
    pg.click('#npop .pw-row[data-key=evening][data-day="2026-11-30"]')
    assert pg.locator('#npop .pw-edit [data-scope=once]').inner_text() == 'Только сегодня' and pg.locator('#npop .pw-edit .pw-btn', has_text='Пропустить').count() == 0
    pg.fill('#npop .pw-edit input[type=time]', '02:00'); pg.locator('#npop .pw-edit .pw-btn', has_text='Сохранить').click()
    assert dict(key='evening', day='2026-11-30', time='02:00') in cfg()['once']
    assert rows('2026-11-30') == [['finance', '23:00'], ['evening', '02:00']], rows('2026-11-30')
    assert 'только сегодня' in pg.inner_text('#npop .pw-row[data-key=evening][data-day="2026-11-30"]')
    # проверки времени: чужие часы и прошедшее
    pg.click('#npop .pw-row[data-key=finance][data-day="2026-11-30"]')
    pg.fill('#npop .pw-edit input[type=time]', '11:00'); pg.locator('#npop .pw-edit .pw-btn', has_text='Сохранить').click()
    assert 'от 12:00 до 03:00' in pg.inner_text('#npop .pw-err')
    pg.fill('#npop .pw-edit input[type=time]', '20:00'); pg.locator('#npop .pw-edit .pw-btn', has_text='Сохранить').click()
    assert 'уже прошло' in pg.inner_text('#npop .pw-err')
    # пропустить и вернуть
    pg.locator('#npop .pw-edit .pw-btn', has_text='Пропустить').click()
    assert dict(key='finance', day='2026-11-30', off=True) in cfg()['once'] and 'пропущено' in pg.inner_text('#npop .pw-row[data-key=finance][data-day="2026-11-30"]')
    pg.click('#npop .pw-row[data-key=finance][data-day="2026-11-30"]'); pg.locator('#npop .pw-edit .pw-btn', has_text='Вернуть').click()
    assert all(x['key'] != 'finance' for x in cfg()['once'])
    # «Всегда» меняет расписание
    pg.click('#npop .pw-row[data-key=plan][data-day="2026-12-01"]'); pg.fill('#npop .pw-edit input[type=time]', '12:30')
    pg.click('#npop .pw-edit [data-scope=always]'); pg.locator('#npop .pw-edit .pw-btn', has_text='Сохранить').click()
    assert cfg()['plan'] == dict(on=True, time='12:30') and all(x['key'] != 'plan' for x in cfg()['once'])
    # расписание: вечер можно после полуночи
    pg.click('#npop [data-tab=plan]')
    pg.fill('#npop input[type=time][data-k=evening]', '01:30'); pg.locator('#npop input[type=time][data-k=evening]').dispatch_event('change')
    assert cfg()['evening']['time'] == '01:30'
    # свои: пустое не добавляется; смета завтра в 10:25
    pg.click('#npop [data-tab=mine]')
    pg.click('#npop .pw-add'); assert 'Напиши текст' in pg.inner_text('#npop .pw-err')
    pg.fill('#npop .pw-text', 'Отправить смету'); pg.fill('#npop .pw-form input[type=time]', '10:25'); pg.click('#npop .pw-add')
    c = cfg()['custom']
    assert len(c) == 1 and {k: c[0][k] for k in ('text', 'time', 'repeat', 'day', 'days', 'on')} == dict(text='Отправить смету', time='10:25', repeat='once', day='2026-12-01', days=[], on=True), c
    # по дням недели
    pg.fill('#npop .pw-text', 'Ролик'); pg.fill('#npop .pw-form input[type=time]', '19:00'); pg.click('#npop [data-rep=days]')
    pg.click('#npop .pw-add'); assert 'дни недели' in pg.inner_text('#npop .pw-err')
    for n in (1, 3, 5):
        pg.click('#npop [data-wd="%d"]' % n)
    assert pg.input_value('#npop .pw-text') == 'Ролик'   # набранное не теряется при перерисовке
    pg.click('#npop .pw-add')
    assert cfg()['custom'][1]['days'] == [1, 3, 5] and 'пн · ср · пт' in pg.inner_text('#npop')
    # изменить, выключить, удалить (с подтверждением)
    pg.locator('#npop .pw-mine .pw-open', has_text='Отправить смету').click(); pg.fill('#npop .pw-form input[type=time]', '10:40'); pg.click('#npop .pw-add')
    assert [x['time'] for x in cfg()['custom']] == ['10:40', '19:00']
    pg.locator('#npop .pw-mine', has_text='Ролик').locator('.pw-sw').click(); assert cfg()['custom'][1]['on'] is False
    d = pg.locator('#npop .pw-mine', has_text='Ролик').locator('.pw-del'); d.click(); assert d.inner_text() == 'Точно?' and len(cfg()['custom']) == 2
    d.click(); assert len(cfg()['custom']) == 1
    # в «Ближайших» своё напоминание стоит по времени; клик по пушу задачи открывает задачу
    pg.click('#npop [data-tab=soon]'); r = rows('2026-12-01')
    assert [x[1] for x in r] == sorted([x[1] for x in r if x[1] >= '04:00']) + [x[1] for x in r if x[1] < '04:00'] and any(x[1] == '10:40' for x in r), r
    pg.click('#npop .pw-row[data-key="t:s"]'); assert pg.locator('#npop').count() == 0 and ev("()=>UI.open") == 's'
    # переживает перезагрузку; старые разовые изменения боту не уходят
    ev("()=>{S.pushOnce.push({key:'morning',day:'2026-11-01',time:'05:00'});save()}")
    assert all(x['day'] >= '2026-11-29' for x in cfg()['once'])
    assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
# телефон: окно помещается, дни недели в один ряд, значки расписания не растянуты
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=375, height=700), is_mobile=True, has_touch=True).new_page()
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v2b/build.html"); pg.wait_for_selector('#viewSeg button'); pg.wait_for_timeout(400)
    pg.evaluate("()=>{S.morningOnly=false;S.day.phase='day';render();notifyOpen()}")
    fit = lambda: pg.evaluate("()=>{const p=document.getElementById('npop'),r=p.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&p.scrollWidth<=p.clientWidth}")
    assert fit()
    pg.click('#npop [data-tab=plan]'); assert fit() and pg.locator('#npop .npr .pw-ic').first.bounding_box()['width'] <= 22
    pg.click('#npop [data-tab=mine]'); pg.click('#npop [data-rep=days]')
    assert fit() and len({round(pg.locator('#npop [data-wd="%d"]' % n).bounding_box()['y']) for n in range(1, 8)}) == 1
    print("ERRORS:", [])
    b.close()
