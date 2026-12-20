# 4.0 (11.12, OPEN п. 47) · меню-полоска выезжает по наведению; канбан: задача открывается панелью справа без затемнения,
# доска живая (клик по другой карточке переключает, по пустому месту — не закрывает), Esc закрывает; чек-лист сворачивается; «Материалы»
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1440, height=900)).new_page()
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-14T13:20:00")
    pg.add_init_script("localStorage.setItem('lifeos.v4.wkstat','1');/* ряд статусов Работы: с 15.12 по умолчанию скрыт */localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    # меню: 64 px, по наведению — шире и с подписями
    w0 = pg.locator('#bar1').bounding_box()['width']
    assert 60 <= w0 <= 70, w0
    pg.mouse.move(30, 300); pg.wait_for_timeout(500)
    assert pg.locator('#bar1').bounding_box()['width'] > 200
    pg.mouse.move(900, 500); pg.wait_for_timeout(500)
    assert pg.locator('#bar1').bounding_box()['width'] < 70
    ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.projects=[{id:'apk',name:'АПК',color:'yellow',type:'работа'}];
      S.tasks=[Object.assign(task({name:'Монтаж',min:90}),{id:'a',type:'работа',project:'apk',status:'doing',check:[{text:'Звук',done:true},{text:'Цвет',done:false}]}),
               Object.assign(task({name:'Сценарий',min:60}),{id:'b',type:'работа',project:'apk'})];
      UI.view='tasks';UI.sys='работа';UI.env='kanban';save();render()}"""); pg.clock.run_for(300)
    # край карточки — цвет проекта
    assert 'pc-yellow' in ev("()=>document.querySelector('.kb .card[data-cid=a]').style.getPropertyValue('--pjc')")
    pg.locator('.kb .card[data-cid=a]').first.click(position=dict(x=40, y=60)); pg.clock.run_for(300)
    assert pg.locator('#peek').count() == 1 and pg.locator('#peek .pe-ti').inner_text() == 'Монтаж'
    assert ev("()=>document.body.classList.contains('tpeek')") and pg.locator('.kb .card.open').count() == 0
    assert 'В процессе' in pg.locator('#peek .pe-ch').inner_text() and 'АПК' in pg.locator('#peek .pe-ch').inner_text()
    assert '1/2' in pg.locator('#peek .pe-clh').inner_text()   # 11.12: «Чек-лист 1 из 2» → иконка и 1/2
    # описание пишется в задачу
    pg.locator('#peek .pdesc').fill('без музыки'); assert ev("()=>byId('a').desc") == 'без музыки'
    # чек-лист сворачивается
    pg.locator('#peek .pe-clh').click(); pg.clock.run_for(200)
    assert pg.locator('#peek .cl').is_hidden()
    pg.locator('#peek .pe-clh').click(); pg.clock.run_for(200)
    assert pg.locator('#peek .cl').is_visible()
    # материалы: ссылка становится кнопкой
    pg.locator('#peek .pe-mat').fill('ТЗ https://example.com/tz'); pg.locator('#peek .pe-mat').blur(); pg.clock.run_for(200)
    assert ev("()=>byId('a').mat").startswith('ТЗ') and pg.locator('#peek .pe-a').inner_text().endswith('example.com')
    # клик по пустому месту доски не закрывает; по другой карточке — переключает
    pg.mouse.click(500, 820); pg.clock.run_for(200)
    assert ev("()=>UI.open") == 'a'
    bb = pg.locator('.kb .card[data-cid=b]').first.bounding_box()
    pg.mouse.click(bb['x'] + 40, bb['y'] + 30); pg.clock.run_for(300)
    assert pg.locator('#peek .pe-ti').inner_text() == 'Сценарий'
    # Esc — закрыть
    pg.keyboard.press('Escape'); pg.clock.run_for(200)
    assert pg.locator('#peek').count() == 0 and ev("()=>UI.open") is None
    # в списке — как раньше, раскрытие на месте
    ev("()=>{UI.env='list';UI.open='a';render()}"); pg.clock.run_for(200)
    assert pg.locator('#peek').count() == 0 and pg.locator('#view .card.open').count() == 1
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
