# 4.0 (09.12) · «Бросить курить», срез 3: «Хочу курить» (5 мин, вопросы, подсказка, итоги), вопрос «Сколько сегодня?» вечером;
# + баг из отзыва: задача Работы с подзадачей, перенесённая в проект и обратно в «В работу», — с кнопкой «старт» и без «через N мин»
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1440, height=900)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-11T11:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v4.wkold','1');/* прежняя доска Работы: с 16.12 по умолчанию новая, её тест — test4_107 */localStorage.setItem('lifeos.v4.wkstat','1');/* ряд статусов Работы: с 15.12 по умолчанию скрыт */localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;smokeAdd();smD(smokeOf()).bf[dayISO()]=NOW();UI.view='prog';UI.progId='smoke';save();render()}"); pg.clock.run_for(300)
    # тяга → «Отпустило»
    pg.get_by_text('Хочу курить').click(); pg.clock.run_for(200)
    assert pg.locator('.smx').count() == 1 and pg.locator('.smx-t').inner_text() == '5:00'
    pg.locator('.smx-q').nth(0).get_by_text('3', exact=True).click(); pg.locator('.smx-q').nth(2).get_by_text('вода').click()
    pg.clock.run_for(60000); assert pg.locator('.smx-t').inner_text() == '4:00'
    pg.get_by_text('Отпустило').click(); pg.clock.run_for(200)
    assert pg.locator('.smx').count() == 0
    assert ev("()=>smokeOf().d.ses.map(s=>[s.out,s.strength,s.plan])") == [['passed', 3, 'вода']] and ev("()=>smokeOf().d.ev.length") == 0
    # вторая: подсказка из прошлого; «Ещё 5 минут»; «Покурил» → +1
    pg.get_by_text('Хочу курить').click(); pg.clock.run_for(200)
    assert 'Раньше помогало: вода' in pg.locator('.smx-h').inner_text()
    pg.clock.run_for(300000); assert pg.locator('.smx-t').inner_text() == '0:00' and 'Пять минут прошли' in pg.locator('.smx-h').inner_text()
    pg.get_by_text('Ещё 5 минут').click(); pg.clock.run_for(200); assert pg.locator('.smx-t').inner_text() == '5:00'
    pg.locator('.smx').get_by_text('Покурил', exact=True).click(); pg.clock.run_for(200)
    assert ev("()=>smokeOf().d.ses.map(s=>s.out)") == ['passed', 'smoked'] and ev("()=>smokeOf().d.ev.length") == 1
    assert 'Тяги: 2' in pg.locator('#view').inner_text()
    # вечером без итога — вопрос «Сколько сегодня?»
    ev("()=>{const d=smD(smokeOf());d.ev=[];d.q=0;UI.view='tasks';UI.progId=null;render()}")
    pg.clock.set_system_time("2026-12-11T22:00:00"); pg.clock.run_for(31000)
    assert pg.locator('#smq').count() == 1
    pg.locator('#smq').get_by_text('+', exact=True).click(); pg.locator('#smq').get_by_text('+', exact=True).click()
    pg.locator('#smq').get_by_text('Записать').click(); pg.clock.run_for(300)
    assert ev("()=>smN(smokeOf(),dayISO())") == 2 and pg.locator('#smq').count() == 0
    # баг из отзыва: подзадача + перенос в проект и обратно
    pg.clock.set_system_time("2026-12-11T12:00:00"); pg.clock.run_for(100)
    ev("""()=>{S.projects.push({id:'p-x',name:'Проект',color:'blue',type:'работа'});
      S.tasks.push(Object.assign(task({name:'Скинуть предпросмотр графики'}),{id:'t1',type:'работа',status:'todo',where:'today'}));
      S.tasks.push(Object.assign(task({name:'Подумать над заставкой'}),{id:'k1',type:'работа',parent:'t1'}));
      UI.sys='работа';UI.view='tasks';UI.env='kanban';save();render()}"""); pg.clock.run_for(300)
    ev("()=>{dropKanban({tgt:{col:document.querySelector('#view .col[data-board=project][data-key=p-x]')},y:0},byId('t1'),null,false);save();render()}"); pg.clock.run_for(200)
    ev("()=>{dropKanban({tgt:{col:document.querySelector('#view .col[data-board=status][data-key=todo]')},y:0},byId('t1'),null,false);save();render()}"); pg.clock.run_for(200)
    c = pg.locator('#view .card', has_text='Скинуть').first
    assert c.locator('.kp').count() == 1 and c.locator('.cdn').count() == 0
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
