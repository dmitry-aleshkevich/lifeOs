# списки в меню «⋯» раскрываются при наведении; кнопка LifeCore общая для устройств (живёт в состоянии)
from playwright.sync_api import sync_playwright
from paths import URL
SEED = "localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))"
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=1100, height=800)).new_page()
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("if(!localStorage.getItem('lifeos.v2b'))" + SEED)
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.wait_for_timeout(300)
    pg.evaluate("()=>{S.morningOnly=false;S.day.phase='day';S.tasks=[Object.assign(task({name:'Дело',min:15,at:'18:00'}),{id:'a',type:'дела',where:'today'})];UI.view='tasks';UI.sys='дела';UI.env='list';save();render()}")
    item = lambda t: pg.locator('.pop button', has_text=t).first
    pg.locator('.card[data-cid=a]').first.hover()
    pg.locator('.card[data-cid=a] .more').first.click()
    assert pg.locator('.pop').count() == 1
    item('Перенести').hover()
    assert pg.locator('.pop').count() == 2 and item('На завтра').is_visible(), "список не выпал при наведении"
    a = pg.locator('.pop').nth(0).bounding_box()
    f = pg.locator('.pop.flyout').bounding_box()
    assert f['x'] >= a['x'] + a['width'] - 4 or f['x'] + f['width'] <= a['x'] + 4, (a, f)
    item('Длительность').hover()
    assert pg.locator('.pop').count() == 2 and item('45 мин').is_visible() and pg.locator('.pop button', has_text='На завтра').count() == 0
    item('45 мин').click()
    assert pg.evaluate("()=>byId('a').min") == 45 and pg.locator('.pop').count() == 0
    # наведение на обычный пункт закрывает выпавший список
    pg.locator('.card[data-cid=a]').first.hover()
    pg.locator('.card[data-cid=a] .more').first.click()
    item('Перенести').hover()
    item('Удалить').hover()
    pg.wait_for_timeout(500)
    assert pg.locator('.pop').count() == 1
    pg.mouse.click(5, 5)
    # LifeCore: выбор хранится в состоянии и переживает перезагрузку даже без локальной настройки
    assert pg.evaluate("()=>S.coreShow") is None
    pg.eval_on_selector('#more','e=>{if(e.hidden)document.getElementById("morebtn").click()}'); pg.click('#cbtn')
    v = pg.evaluate("()=>S.coreShow")
    assert v is False and pg.get_attribute('#cbtn', 'aria-pressed') == 'false'
    pg.evaluate("()=>localStorage.removeItem('lifeos.v2b.core')")
    pg.reload()
    pg.wait_for_selector('#viewSeg button')
    pg.wait_for_timeout(300)
    assert pg.evaluate("()=>CORE.show") is False
    # пришло с другого устройства
    pg.evaluate("()=>{S.coreShow=true;render()}")
    assert pg.get_attribute('#cbtn', 'aria-pressed') == 'true'
    # телефон: список по нажатию вместо меню
    m = b.new_context(viewport=dict(width=390, height=844), has_touch=True, is_mobile=True).new_page()
    m.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    m.on("pageerror", lambda e: errs.append(str(e)))
    m.add_init_script(SEED)
    m.goto(URL + "/v4/build.html")
    m.wait_for_selector('#viewSeg button')
    m.wait_for_timeout(300)
    m.evaluate("()=>{S.tasks=[Object.assign(task({name:'Дело',min:15}),{id:'a',type:'дела',where:'today'})];render();taskMenu(byId('a'),100,100)}")
    m.locator('.pop button', has_text='Перенести').tap()
    assert m.locator('.pop').count() == 1 and m.locator('.pop button', has_text='На завтра').is_visible()
    assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
