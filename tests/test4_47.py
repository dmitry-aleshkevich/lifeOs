# 4.0 (08.12) · телефон: нижняя панель (Главная, Дела, Работа, Привычки, «Ещё»), «Ещё» — Сценарии/Итоги/Карта/баг; «＋» открывает «Новую задачу»
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=390, height=844), has_touch=True, is_mobile=True).new_page()
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-07T17:30:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.tasks=[];UI.view='home';save();render()}"); pg.clock.run_for(300)
    vis = ev("()=>[...document.querySelectorAll('#viewSeg button')].filter(b=>b.getBoundingClientRect().width>0).map(b=>b.dataset.k)")
    assert vis == ['home', 'дела', 'работа', 'habits', 'more'], vis
    assert ev("()=>innerHeight-document.getElementById('viewSeg').getBoundingClientRect().bottom") < 1
    assert pg.locator('.fab').is_hidden() and pg.locator('#addfab').is_visible()
    # «Ещё» → Итоги
    pg.tap('#viewSeg .tbmore'); pg.clock.run_for(200)
    items = pg.locator('.pop button').all_inner_texts()
    assert all(any(x in t for t in items) for x in ('Сценарии', 'Итоги', 'Карта', 'Баг')), items
    pg.locator('.pop button', has_text='Итоги').tap(); pg.clock.run_for(300)
    assert ev("()=>UI.view") == 'stats' and pg.locator('#viewSeg .tbmore[aria-pressed=true]').count() == 1
    # «＋» с любого экрана: Дела · Список, поле в фокусе, Enter добавляет задачу
    pg.tap('#addfab'); pg.clock.run_for(300)
    assert ev("()=>[UI.view,UI.sys,UI.env]") == ['tasks', 'дела', 'list']
    assert ev("()=>document.activeElement&&document.activeElement.closest('.qa[data-pos=top]')!==null")
    pg.keyboard.type('Купить хлеб'); pg.keyboard.press('Enter'); pg.clock.run_for(300)
    assert ev("()=>S.tasks.some(t=>t.name.startsWith('Купить хлеб')&&t.where==='today')")
    # поле «Новая задача» без «＋» на телефоне скрыто
    ev("()=>{document.activeElement.blur()}"); pg.clock.run_for(400)
    assert pg.locator('.qa[data-pos=top]').is_hidden()
    assert errs == [], errs
    # компьютер: как раньше
    pd = br.new_context(viewport=dict(width=1440, height=900)).new_page()
    pd.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    pd.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pd.goto(URL + "/v4/build.html"); pd.wait_for_selector('#viewSeg button'); pd.wait_for_timeout(500)
    assert pd.locator('#addfab').is_hidden() and pd.locator('.fab').is_visible()
    # 10.12: на Mac «⋯» с Сценариями и Картой, сами вкладки скрыты
    vis = pd.evaluate("()=>[...document.querySelectorAll('#viewSeg button')].filter(b=>b.getBoundingClientRect().width>0).map(b=>b.dataset.k)")
    assert vis == ['home', 'дела', 'работа', 'wb', 'habits', 'stats', 'more'], vis   # 25.12: рядом с «Работой» — «Работа бета»
    pd.click('#viewSeg .tbmore'); pd.wait_for_timeout(100)
    assert pd.locator('.pop button').all_inner_texts() == ['Сценарии', 'Карта', 'Восстановить из копии'], pd.locator('.pop button').all_inner_texts()
    pd.locator('.pop button', has_text='Карта').click(); pd.wait_for_timeout(200)
    assert pd.evaluate("()=>UI.view") == 'map'
    print("ERRORS:", errs)
    br.close()
