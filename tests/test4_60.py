# 4.0 (09.12) · канбан: тагл (свернуть) слева у проектов и статусов; статусы переставляются за шапку (в т.ч. «⚡ Минутка» влево)
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1440, height=900)).new_page()
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-09T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v4.wkstat','1');/* ряд статусов Работы: с 15.12 по умолчанию скрыт */localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.projects.push({id:'pr',name:'Сериал',color:'blue',type:'работа'});
      S.tasks.push(Object.assign(task({name:'А',min:30}),{id:'a',type:'работа',status:'doing'}));
      UI.sys='работа';UI.view='tasks';UI.env='kanban';UI.wkAll=true;save();render()}"""); pg.clock.run_for(400)
    keys = lambda: ev("()=>[...document.querySelectorAll('#view .col[data-board=status]')].map(c=>c.dataset.key)")
    assert keys() == ['todo', 'min', 'doing', 'wait', 'done']
    # тагл — первым в шапке, и у проекта, и у статуса
    for sel in ['.col[data-board=status][data-key=doing]', '.col[data-board=project][data-key=pr]']:
        assert ev("(s)=>{const h=document.querySelector('#view '+s+' h3');return [...h.children].find(x=>!x.classList.contains('grip')).classList.contains('kft')}", sel)
    # свернуть статус «Минутка» и развернуть
    pg.locator('#view .col[data-key=min] h3 .kft').first.click(); pg.clock.run_for(200)
    assert pg.locator('#view .col[data-key=min].kfold').count() == 1
    pg.locator('#view .col[data-key=min] h3 .kft').first.click(); pg.clock.run_for(200)
    assert pg.locator('#view .col[data-key=min].kfold').count() == 0
    # переставить: «Минутка» левее «В работу»
    ev("()=>kbOrderMove(['todo','min','doing','wait','done'],'min','todo')"); pg.clock.run_for(200)
    assert keys() == ['min', 'todo', 'doing', 'wait', 'done']
    pg.reload(); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800)
    ev("()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;UI.sys='работа';UI.view='tasks';UI.env='kanban';render()}"); pg.clock.run_for(300)
    assert keys() == ['min', 'todo', 'doing', 'wait', 'done'], (keys(), ev("()=>localStorage.getItem('lifeos.v4.kbord')"))   # порядок запомнен
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
