# 4.0 (10.12) · канбан дел: Минутка, Сегодня, Фокус, Завтра, Жду, Готово; проекты Дом, Рост, Нужно делать, Склад (миграция один раз)
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1440, height=1000)).new_page()
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-10T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;
      S.projects=[{id:'dom',name:'дом',color:'blue',type:'дела',hidden:true},{id:'old',name:'Разное',color:'gray',type:'дела'},{id:'w',name:'Клиент',color:'blue',type:'работа'}];
      S.cols=[{id:'c1',name:'Дача'}];
      const mk=(id,o)=>S.tasks.push(Object.assign(task({name:id,min:10}),{id,type:'дела'},o));
      mk('a',{where:'backlog'});mk('b',{where:'backlog',col:'c1'});mk('c',{where:'backlog',project:'dom'});mk('t',{where:'today'});mk('f',{where:'today',focus:true});
      window.claude={};delete S.kb6;routineHabits();UI.view='tasks';UI.sys='дела';UI.env='kanban';render()}""")
    pg.clock.run_for(300)
    keys = ev("()=>[...document.querySelectorAll('#view .col[data-board=status]')].map(c=>c.dataset.key)")
    assert keys == ['min', 'today', 'focus', 'tomorrow', 'wait', 'done'], keys
    pr = ev("()=>S.projects.filter(p=>p.type==='дела'&&!p.hidden).map(p=>p.name)")
    assert sorted(pr) == sorted(['дом', 'Рост', 'Нужно делать', 'Склад']), pr
    assert ev("()=>S.projects.find(p=>p.id==='old').hidden") is True and ev("()=>!S.projects.find(p=>p.id==='w').hidden")
    nd = ev("()=>S.projects.find(p=>p.name==='Нужно делать').id")
    assert ev("()=>[byId('a').project,byId('b').project,byId('c').project,S.cols.length,'col' in byId('b')]") == [nd, nd, 'dom', 0, False]
    col = lambda k: ev("(k)=>[...document.querySelectorAll('#view .col[data-board=\"'+k[0]+'\"][data-key=\"'+k[1]+'\"] .card')].length", k)
    tdy = ev("()=>[...document.querySelectorAll('#view .col[data-board=status][data-key=today] .card')].map(c=>c.innerText).join('|')"); assert 'f' not in tdy.split('|')
    assert col(['status', 'focus']) == 1 and col(['project', nd]) == 2
    # фокус — это тоже «Сегодня»: задача остаётся в сегодняшних
    assert ev("()=>byId('f').where") == 'today'
    errs == [] or print(errs)
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
