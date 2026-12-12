# 4.0 (12.12) · чат-планировщик создаёт проекты и кладёт в них задачи (INTEGRATION п. 6.1)
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport=dict(width=1400, height=900))
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-12T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    DOC = """{schema:1,proposals:[{id:'pl-p',src:'planner',day:'2026-12-12',at:Date.now(),
      projects:[{id:'pl-p-w',name:'Тест',type:'работа',price:'500000₽'},{id:'pl-p-d',name:'Покупки'}],
      items:[{id:'pl-p-1',name:'Смета',min:30,type:'работа',project:'тест'},
             {id:'pl-p-2',name:'Шампунь',min:5,day:'none',project:'Покупки'},
             {id:'pl-p-3',name:'Идея',min:0,day:'none',type:'работа',project:'pl-p-w'}]}]}"""
    ev("()=>planApply(" + DOC + ")"); ev("()=>planApply(" + DOC + ")")
    pj = ev("()=>S.projects.filter(p=>p.id.startsWith('pl-p')).map(p=>[p.name,p.type,p.price||''])")
    assert pj == [['Тест', 'работа', '500000₽'], ['Покупки', 'дела', '']], pj
    a = ev("()=>['pl-p-1','pl-p-2','pl-p-3'].map(i=>{const t=byId(i);return [t.project,t.where,t.status||'',t.due||'']})")
    assert a[0][0] == 'pl-p-w' and a[0][2] == 'todo' and a[0][3] == '2026-12-12', a
    assert a[1] == ['pl-p-d', 'backlog', a[1][2], ''], a
    assert a[2][0] == 'pl-p-w' and a[2][2] == '' and a[2][3] == '', a
    # тёзка не дублируется, удалённый проект не возвращается
    ev("()=>planApply({proposals:[{id:'x',src:'planner',day:dayISO(),at:Date.now(),items:[],projects:[{id:'x-1',name:'покупки'}]}]})")
    assert ev("()=>S.projects.filter(p=>p.name.toLowerCase()==='покупки').length") == 1
    ev("()=>{S.projects=S.projects.filter(p=>p.id!=='pl-p-d');save()}")
    ev("()=>planApply(" + DOC + ")")
    assert ev("()=>!S.projects.some(p=>p.id==='pl-p-d')")
    ev("()=>{UI.sys='работа';UI.view='tasks';UI.env='kanban';render()}"); pg.clock.run_for(300)
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
