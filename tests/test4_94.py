# 4.0 (12.12) · временные теги и секторы (части проекта) для планировщика (OPEN п. 78, INTEGRATION п. 6.2)
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport=dict(width=1400, height=900))
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-12T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    # проект «Покупки» с частями из чата, задачи в него, сектор и теги правкой
    ev("""()=>planApply({proposals:[{id:'a',src:'planner',day:'2026-12-12',at:1,
      projects:[{id:'a-p',name:'Покупки',type:'дела',parts:['Первая необходимость','Lazada']}],items:[
      {id:'a-1',name:'Шлем',min:20,day:'2026-12-12',project:'Покупки'},{id:'a-2',name:'Мыло',min:5,day:'2026-12-12',project:'Покупки'}]}]})""")
    pj = ev("()=>S.projects.find((p)=>p.name==='Покупки')")
    assert [x['name'] for x in pj['parts']] == ['Первая необходимость', 'Lazada'], pj
    ev("""()=>planApply({proposals:[{id:'b',src:'planner',at:2,items:[],ops:[
      {id:'b-1',op:'edit',task:'a-1',part:'Lazada',tags:['Байк']},{id:'b-2',op:'edit',task:'a-2',part:'Аптека'}]}]})""")
    v = ev("()=>plannerView(Date.now())")
    t1 = [t for t in v['tasks'] if t['id'] == 'a-1'][0]
    t2 = [t for t in v['tasks'] if t['id'] == 'a-2'][0]
    assert t1['part'] == 'Lazada' and t1['tags'] == ['Байк'], t1
    assert t2['part'] == 'Аптека', t2
    assert 'Байк' in v['tags'] and [x for x in v['projects'] if x['name'] == 'Покупки'][0]['parts'][-1] == 'Аптека'
    # проект без частей: первая — «Общее», остальные задачи не уезжают
    ev("""()=>{const t=byId('a-1');S.projects.push({id:'pz',name:'Байк',type:'дела',color:'blue'});
      S.tasks.push(Object.assign(task({id:'z1',name:'Цепь',min:10}),{type:'дела',where:'today',project:'pz'}),Object.assign(task({id:'z2',name:'Масло',min:10}),{type:'дела',where:'today',project:'pz'}));
      planApply({proposals:[{id:'c',src:'planner',at:3,items:[],ops:[{id:'c-1',op:'edit',task:'z1',part:'Запчасти'}]}]})}""")
    assert ev("()=>S.projects.find((p)=>p.id==='pz').parts.map((x)=>x.name)") == ['Общее', 'Запчасти']
    assert ev("()=>partOf(byId('z2'),projParts('pz'))") == ev("()=>projParts('pz')[0].id")
    # плашка тега на карточке, меню задачи, «Тег закончен»
    ev("()=>{UI.sys='дела';UI.view='tasks';render()}")
    pg.clock.run_for(300)
    assert ev("()=>[...document.querySelectorAll('.chip.tagc')].some((c)=>c.textContent==='#Байк')")
    assert any('#Байк' in str(x) for x in ev("()=>tagMenuItems(byId('a-2')).map((x)=>x[0]||x)"))
    ev("()=>{const g=tagFind('Байк');tagToggle(byId('a-2'),g)}")
    assert ev("()=>byId('a-2').tags.length") == 1
    ev("()=>{tagFind('байк').done=true;render()}")
    assert ev("()=>!document.querySelector('.chip.tagc')")
    assert ev("()=>plannerView(Date.now()).tags.length") == 0
    br.close()
print(errs)
