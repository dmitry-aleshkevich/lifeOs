# 4.0 (12.12) · чат-планировщик: витрина planner-view и правки задач по id с отменой (OPEN п. 75, INTEGRATION п. 6.2)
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
    ev("""()=>planApply({proposals:[{id:'a',src:'planner',day:'2026-12-12',at:1,
      projects:[{id:'a-p',name:'Модный код',type:'работа'}],items:[
      {id:'a-1',name:'Клинап',min:30,day:'none',type:'работа',project:'Модный код'},
      {id:'a-2',name:'Зал',min:90,time:'17:00'},{id:'a-3',name:'Почта',min:10},{id:'a-4',name:'Мусор',min:5,day:'2026-12-20'}]}]})""")
    v = ev("()=>plannerView(Date.now())")
    ids = [t['id'] for t in v['tasks']]
    assert all(i in ids for i in ['a-1', 'a-2', 'a-3', 'a-4']), ids
    t1 = [t for t in v['tasks'] if t['id'] == 'a-1'][0]
    assert t1['day'] == '' and t1['project'] == 'a-p', t1
    assert [t for t in v['tasks'] if t['id'] == 'a-4'][0]['day'] == '2026-12-20'
    assert 'routines' in v and 'days' in v and any(p['name'] == 'Модный код' for p in v['projects'])
    assert 'planner-view' in ev("()=>Object.keys(botDocs())")
    ev("""()=>planApply({proposals:[{id:'b',src:'planner',day:'2026-12-12',at:2,items:[],ops:[
      {id:'b-1',op:'edit',task:'a-1',day:'2026-12-13',time:'10:00',prio:'hi',name:'Клинап кода',min:45},
      {id:'b-2',op:'edit',task:'a-2',day:'2026-12-14'},
      {id:'b-3',op:'done',task:'a-3',spent:12},
      {id:'b-4',op:'delete',task:'a-4'},
      {id:'b-5',op:'check',task:'a-2',add:['вода','полотенце']},
      {id:'b-6',op:'edit',task:'a-2',main:false,note:'ноги'}]}]})""")
    a1 = ev("()=>{const t=byId('a-1');return [t.name,t.due,t.at,t.prio,t.min,t.status]}")
    assert a1 == ['Клинап кода', '2026-12-13', '10:00', 'hi', 45, 'todo'], a1
    assert ev("()=>[byId('a-2').due,byId('a-2').where,byId('a-2').check.length,byId('a-2').desc]") == ['2026-12-14', 'backlog', 2, 'ноги']
    assert ev("()=>[byId('a-3').done,byId('a-3').spent]") == [True, 720000]
    assert ev("()=>!byId('a-4')")
    n = ev("()=>S.tasks.length")
    # повтор документа — без повторных правок
    ev("()=>{byId('a-1').name='Руками';planApply({proposals:[{id:'b',src:'planner',at:2,items:[],ops:[{id:'b-1',op:'edit',task:'a-1',name:'Клинап кода'}]}]})}")
    assert ev("()=>byId('a-1').name") == 'Руками'
    # отмена из чата: всё предложение b возвращается
    ev("()=>planApply({proposals:[{id:'c',src:'planner',at:3,items:[],ops:[{id:'c-1',op:'revert',ref:'b'}]}]})")
    assert ev("()=>[byId('a-1').due||'',byId('a-1').prio||'',byId('a-3').done,!!byId('a-4'),(byId('a-2').check||[]).length]") == ['', '', False, True, 0]
    # отмена в LifeOS: Cmd+Z
    ev("""()=>planApply({proposals:[{id:'d',src:'planner',at:4,items:[],ops:[{id:'d-1',op:'delete',task:'a-2'}]}]})""")
    assert ev("()=>!byId('a-2')"); ev("()=>undoNow()"); assert ev("()=>!!byId('a-2')")
    # через 30 дней память об операции не стирается, пока она в документе: правка не повторяется
    ev("()=>{S.planSeen['b-1']=Date.now()-31*864e5;planApply({proposals:[{id:'b',src:'planner',at:2,items:[],ops:[{id:'b-1',op:'edit',task:'a-1',name:'Снова'}]}]})}")
    assert ev("()=>byId('a-1').name") != 'Снова'
    # история рутин при смене дня
    ev("()=>pvRoutineRecord('2026-12-11')"); assert ev("()=>!!S.days['2026-12-11'].rt")
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
