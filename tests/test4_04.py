# 4.0 · ПКМ: пустое место таймлайна, день календаря, шапка колонки канбана; клавиши N и Пробел
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=1440, height=900)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-02T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.cols=[{id:'c1',name:'Дача'}];
      S.projects=[{id:'pr',name:'Проект',color:'blue',type:'работа'}];
      S.tasks=[Object.assign(task({name:'Дело',min:20}),{id:'a',type:'дела',where:'today'}),Object.assign(task({name:'Монтаж',min:60}),{id:'w',type:'работа',project:'pr'})];
      UI.view='tasks';UI.sys='дела';UI.env='timeline';save();render()}""")
    tl = pg.locator('#view .tl').bounding_box()
    y = tl['y'] + (15 - 8) * ev("()=>+document.querySelector('#view .tl').dataset.px") + 2
    pg.mouse.click(tl['x'] + tl['width'] - 40, y, button='right')
    item = pg.locator('.pop button', has_text='Задача на 15:00')
    assert item.count() == 1, pg.inner_text('.pop') if pg.locator('.pop').count() else 'нет меню'
    item.click()
    pg.keyboard.type('Звонок'); pg.keyboard.press('Enter')
    assert ev("()=>S.tasks.some(t=>t.at==='15:00'&&t.due===dayISO())")
    ev("()=>{UI.env='calendar';render()}")
    pg.locator(".day[data-date='2026-12-05']").click(button='right', position=dict(x=40, y=60))
    pg.locator('.pop button', has_text='Задача на 05.12').click(); pg.keyboard.type('Дача'); pg.keyboard.press('Enter')
    assert ev("()=>S.tasks.some(t=>t.due==='2026-12-05')")
    ev("()=>{UI.env='kanban';render()}")
    pg.locator('.col[data-board=status][data-key="c:c1"] h3').click(button='right', position=dict(x=200, y=12))
    assert pg.locator('.pop button', has_text='Удалить колонку').count() == 1
    pg.locator('.pop button', has_text='Удалить колонку').click()
    assert ev("()=>S.cols.length") == 0
    ev("()=>{UI.sys='работа';render()}")
    pg.on("dialog", lambda d: d.accept("150 000"))
    pg.locator('.col[data-board=project][data-key=pr] h3').click(button='right', position=dict(x=220, y=12))
    pg.locator('.pop button', has_text='Цена').click()
    assert ev("()=>S.projects[0].price") == '150 000'
    # N — фокус в «Новая задача», Пробел — старт задачи под курсором
    ev("()=>{UI.sys='дела';UI.env='list';render()}")
    pg.mouse.click(700, 5); pg.keyboard.press('n')
    assert ev("()=>document.activeElement.closest('.qa')!==null")
    pg.mouse.click(700, 5)
    pg.locator('.card[data-cid=a] .nm').first.hover(); pg.keyboard.press(' ')
    assert ev("()=>!!(byId('a').tm&&byId('a').tm.run)")
    assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
