# 4.0 (09.12) · части проекта: ⋯ → «Разделить на 3»; без частей — без линий; линия сворачивает часть, двойной клик — переименовать;
# перенос задачи под линию — в эту часть; удалить часть — задачи в соседнюю; «Убрать разделение»
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1440, height=900)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-09T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v4.wkold','1');/* прежняя доска Работы: с 16.12 по умолчанию новая, её тест — test4_107 */localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.projects.push({id:'pr',name:'Сериал',color:'blue',type:'работа'});
      ['Концепция','Синопсис','Локации'].forEach((n,i)=>S.tasks.push(Object.assign(task({name:n,min:30}),{id:'s'+i,type:'работа',status:'',project:'pr'})));
      UI.sys='работа';UI.view='tasks';UI.env='kanban';save();render()}"""); pg.clock.run_for(400)
    col = '#view .col[data-board=project][data-key=pr]'
    assert pg.locator(col + ' .part').count() == 0
    pg.locator(col + ' h3 .kpm').click(); pg.clock.run_for(200)
    pg.get_by_text('⫶ Разделить на 3 этапа').click(); pg.clock.run_for(300)
    assert pg.locator(col + ' .part').count() == 3 and pg.locator(col + ' .part .pn').first.inner_text() == 'Этап 1'
    pids = ev("()=>S.projects.find(p=>p.id==='pr').parts.map(x=>x.id)")
    # свернуть первую часть
    pg.locator(col + ' .part .pn').first.click(); pg.clock.run_for(400)
    assert pg.locator(col + ' .card').count() == 0
    pg.locator(col + ' .part .pn').first.click(); pg.clock.run_for(400)
    assert pg.locator(col + ' .card').count() == 3
    # переименовать
    pg.locator(col + ' .part .pn').nth(1).dblclick(); pg.keyboard.press('ControlOrMeta+a'); pg.keyboard.type('Съёмка'); pg.keyboard.press('Enter'); pg.clock.run_for(200)
    assert ev("()=>S.projects.find(p=>p.id==='pr').parts[1].name") == 'Съёмка'
    # перенос в часть: drop логика по координате
    y = pg.locator(col + ' .part').nth(2).bounding_box()['y'] + 20
    ev("""(y)=>{const t=byId('s0'),c=document.querySelector('#view .col[data-board=project][data-key=pr]');dropKanban({tgt:{col:c},y},t,null,false);save();render()}""", y)
    pg.clock.run_for(200)
    assert ev("()=>byId('s0').part") == pids[2]
    # удалить третью часть — задача в соседнюю
    pg.locator(col + ' .kstage').nth(2).locator('.kstm').click(); pg.clock.run_for(200)
    pg.get_by_text('Удалить этап (задачи — в соседний)').click(); pg.clock.run_for(300)
    assert ev("()=>byId('s0').part") == pids[1] and pg.locator(col + ' .part').count() == 2
    pg.locator(col + ' h3 .kpm').click(); pg.clock.run_for(200)
    pg.get_by_text('Убрать этапы').click(); pg.clock.run_for(300)
    assert pg.locator(col + ' .part').count() == 0 and ev("()=>byId('s0').part") is None
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
