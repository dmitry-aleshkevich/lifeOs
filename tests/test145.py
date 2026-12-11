# два вопроса дня: ответ из бота (bot-daily) становится привычкой дня; без ответа день не считается (INTEGRATION.md п. 0.11)
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=1440, height=900)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-03T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(1000)
    ev = pg.evaluate
    ev("()=>{S.morningOnly=false;S.day.phase='day';UI.view='habits';save();render()}")
    n0 = ev("()=>S.habits.length")
    assert ev("()=>S.habits.some(h=>h.daily)") is False
    assert ev("()=>botDocs()['bot-pushcfg']") is None
    doc = {"schema": 1, "days": {"2026-12-01": {"cool": {"text": "Позвонить родителям", "at": 100}},
           "2026-12-03": {"cool": {"text": "Сходить на массаж", "at": 200}, "dumb": {"text": "Залипать в рилсы", "at": 201}}, "мусор": {}}}
    ev("d=>dailyApply(d)", doc); pg.clock.run_for(200)
    # две привычки сверху, остальные на месте; повторное чтение ничего не дублирует
    ev("d=>dailyApply(d)", doc)
    assert ev("()=>S.habits.slice(0,2).map(h=>[h.name,h.daily])") == [['Делать крутое', 'cool'], ['Не делать тупое', 'dumb']] and ev("()=>S.habits.length") == n0 + 2
    assert ev("()=>S.daily['2026-12-03'].dumb.text") == 'Залипать в рилсы'
    row = lambda k: pg.locator('.hwrap[data-hid=q-%s]' % k)
    assert 'сегодня: Сходить на массаж' in row('cool').inner_text()
    dot = lambda k, d: row(k).locator('.dot[data-d="%s"]' % d)
    assert dot('cool', '2026-12-01').get_attribute('title').endswith('Позвонить родителям') and dot('cool', '2026-12-01').is_enabled()
    assert dot('cool', '2026-12-02').is_disabled() and dot('dumb', '2026-12-01').is_disabled()   # не отвечал — отмечать нечего
    # серия: 1 и 3 декабря отмечены, 2-е без ответа её не рвёт
    dot('cool', '2026-12-01').click(); dot('cool', '2026-12-03').click()
    assert ev("()=>streakOf(S.habits[0])") == 2
    assert ev("()=>habitApplies(S.habits[0],'2026-12-02')") is False and ev("()=>habitApplies(S.habits[0],'2026-12-03')") is True
    # своё изменение новее — бот его не затирает; более новый ответ бота применяется
    ev("()=>{dailySet('2026-12-03','cool','Своё');save()}")
    ev("d=>dailyApply(d)", doc); assert ev("()=>S.daily['2026-12-03'].cool.text") == 'Своё'
    doc["days"]["2026-12-03"]["cool"] = {"text": "Новое из бота", "at": 10 ** 13}
    ev("d=>dailyApply(d)", doc); assert ev("()=>S.daily['2026-12-03'].cool.text") == 'Новое из бота' and ev("()=>habitDone('q-cool','2026-12-03')") is True
    # ответ убрали — отметка дня снимается
    ev("()=>{dailySet('2026-12-03','cool','');save();render()}")
    assert ev("()=>habitDone('q-cool','2026-12-03')") is False and 'ответа на сегодня нет' in row('cool').inner_text()
    # в редакторе эти две нельзя удалить и переименовать
    pg.click('#habedit')
    assert row('dumb').locator('input.hin').count() == 0 and row('dumb').locator('.danger').count() == 0 and row('dumb').locator('.hdays').count() == 0
    pg.click('#habedit')
    # время вопросов в редакторе пушей
    ev("()=>{UI.view='tasks';render();notifyOpen()}"); pg.click('#npop [data-tab=plan]')
    assert pg.locator('#npop input[type=time][data-k=two]').input_value() == '11:00'
    assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
# через облако: бот записал bot-daily — приложение подхватывает при возвращении в него
from paths import ROOT
FAKE = open(ROOT / "fake_sb.js", encoding="utf8").read()
BACK = "()=>{window.dispatchEvent(new Event('focus'));document.dispatchEvent(new Event('visibilitychange'))}"
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=1300, height=900)).new_page()
    errs = []
    pg.clock.install()
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("**/@supabase/supabase-js@2", lambda r: r.fulfill(body=FAKE, content_type="application/javascript"))
    pg.add_init_script("if(!localStorage.getItem('lifeos.v2b')&&!localStorage.getItem('lifeos.v1'))localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}));localStorage.setItem('__fakesess',JSON.stringify({user:{id:'u'}}))")
    pg.goto(URL + "/v4/index.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(2000)
    pg.evaluate("""()=>{window.__db['bot-daily']={schema:1,updatedAt:Date.now(),days:{[S.day.iso]:{cool:{text:'Из облака',at:Date.now()}}}};window.__save()}""")
    pg.evaluate(BACK)
    pg.clock.run_for(3000)
    assert pg.evaluate("()=>dailyText(S.day.iso,'cool')") == 'Из облака', pg.evaluate("()=>JSON.stringify(S.daily||null)")
    assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
