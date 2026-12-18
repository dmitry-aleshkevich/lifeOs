# 18.12 (OPEN п. 141) · «Жду» чек-листом: всё отмечено — задача сама возвращается в работу
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch(); pg = br.new_page(viewport=dict(width=1700, height=1100)); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.clock.install(time="2026-12-18T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800); ev = pg.evaluate
    ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.tasks=[
      Object.assign(task({name:'Лирик видео',min:20}),{id:'w',type:'работа',status:'wait',waitFor:'Материалы',check:[{text:'свой',done:false}]}),
      Object.assign(task({name:'Курьер',min:5}),{id:'k',type:'дела',where:'wait',due:'2026-12-20',waits:[{text:'Звонок',done:false}]})];
      UI.sys='работа';UI.view='tasks';UI.env='kanban';save();render()}"""); pg.clock.run_for(300)
    c = pg.locator('#view .card[data-cid=w]'); q = c.locator('.wtq')
    # старая строка — первый пункт
    assert q.inner_text() == 'Жду: Материалы'
    q.click(); pg.clock.run_for(100); assert c.locator('.wtr').count() == 1
    c.locator('.wti').fill('Текст песни'); pg.keyboard.press('Enter'); pg.clock.run_for(100)
    assert q.inner_text() == 'Жду 0 из 2' and ev("()=>document.activeElement.className") == 'wti' and ev("()=>byId('w').waitFor") is None
    # недописанный пункт не теряется, щелчок по галочке рядом срабатывает
    c.locator('.wti').fill('Мастер'); c.locator('.wtr input').nth(0).click(); pg.clock.run_for(400)
    assert q.inner_text() == 'Жду 1 из 3' and ev("()=>byId('w').status") == 'wait' and not ev("()=>UI.open||''")
    if __import__('os').environ.get('SHOT'): pg.screenshot(path=__import__('os').environ['SHOT'])
    c.locator('.wtr input').nth(1).click(); pg.clock.run_for(100); c.locator('.wtr input').nth(2).click(); pg.clock.run_for(100)
    assert ev("()=>[byId('w').status,byId('w').waits||null,byId('w').check.length]") == ['doing', None, 1]
    assert 'снова «В процессе»' in pg.locator('#note2').inner_text()
    # «Отменить» возвращает в «Жду» с прежними галочками
    pg.locator('#note2 button').click(); pg.clock.run_for(200)
    assert ev("()=>[byId('w').status,byId('w').waits.map((x)=>x.done)]") == ['wait', [True, True, False]]
    # щелчок мимо: введённое записано, список скрыт; подпись поля одна
    ev("()=>{byId('w').waits=[];UI.waitEdit=null;render()}"); pg.clock.run_for(100)
    q.click(); pg.clock.run_for(100); assert c.locator('.wti').get_attribute('placeholder') == 'Чего жду?'
    c.locator('.wti').fill('Текст'); pg.mouse.click(900, 1000); pg.clock.run_for(300)
    assert c.locator('.wti').count() == 0 and q.inner_text() == 'Жду: Текст'
    q.click(); pg.clock.run_for(100); assert q.inner_text() == 'Жду' and c.locator('.wti').get_attribute('placeholder') == 'Чего жду?'
    pg.mouse.click(900, 1000); pg.clock.run_for(300); assert c.locator('.wti').count() == 0 and ev("()=>byId('w').waits.length") == 1
    # Дела: в «Сегодня»
    ev("()=>{UI.sys='дела';UI.env='kanban';render()}"); pg.clock.run_for(200)
    k = pg.locator('#view .card[data-cid=k]'); k.locator('.wtq').click(); pg.clock.run_for(100); k.locator('.wtr input').click(); pg.clock.run_for(100)
    assert ev("()=>[byId('k').where,byId('k').due,byId('k').waits||null]") == ['today', '2026-12-18', None]
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
