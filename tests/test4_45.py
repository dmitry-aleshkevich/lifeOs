# 4.0 · канбан (08.12): «Готово» свёрнута по умолчанию; проекты сворачиваются тумблером и остаются на месте; состояние помнится
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.tasks=[];
  S.projects=[{id:'pa',name:'Альфа',type:'работа',color:'blue'},{id:'pb',name:'Бета',type:'работа',color:'green'}];
  const t=(id,o)=>S.tasks.push(Object.assign(task({name:id,min:30}),Object.assign({id,type:'работа',where:''},o)));
  t('Делаю',{status:'doing'});t('Сделал',{status:'done',done:true});t('А1',{project:'pa',status:''});t('Б1',{project:'pb',status:''});
  UI.view='tasks';UI.sys='работа';UI.env='kanban';save();render()}"""
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1500, height=1000)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-08T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v4.wkold','1');/* прежняя доска Работы: с 16.12 по умолчанию новая, её тест — test4_107 */localStorage.setItem('lifeos.v4.wkstat','1');/* ряд статусов Работы: с 15.12 по умолчанию скрыт */localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev(SEED); pg.clock.run_for(300)
    done = '.col[data-board=status][data-key=done]'
    assert pg.locator(done + '.kfold').count() == 1 and pg.locator(done + ' .card').count() == 0
    assert pg.locator(done).bounding_box()['width'] <= 60
    assert '1' in pg.locator(done + ' h3 .cnt').inner_text()
    # развернуть по клику на полосу
    pg.click(done); pg.clock.run_for(200)
    assert pg.locator(done + '.kfold').count() == 0 and pg.locator(done + ' .card[data-cid=Сделал]').count() == 1
    # свернуть проект «Альфа»: остаётся первым, задачи скрыты, «Бета» на месте
    order = lambda: ev("()=>[...document.querySelectorAll('.col[data-board=project]')].map(c=>c.dataset.key)")
    before = order()
    pg.click('.col[data-board=project][data-key=pa] h3 .kft', force=True); pg.clock.run_for(200)
    assert order() == before, (order(), before)
    assert pg.locator('.col[data-key=pa].kfold').count() == 1 and pg.locator('.card[data-cid=А1]').count() == 0
    assert pg.locator('.card[data-cid=Б1]').count() == 1
    # помнится после перезагрузки
    pg.reload(); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800)
    ev("()=>{UI.view='tasks';UI.sys='работа';UI.env='kanban';render()}"); pg.clock.run_for(300)
    assert pg.locator('.col[data-key=pa].kfold').count() == 1 and pg.locator(done + '.kfold').count() == 0
    # развернуть проект кнопкой
    pg.click('.col[data-key=pa] h3 .kft'); pg.clock.run_for(200)
    assert pg.locator('.card[data-cid=А1]').count() == 1
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
