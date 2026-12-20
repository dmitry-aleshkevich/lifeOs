# 4.0 (12.12) · ассистент создаёт проект (п. 58), поздравление за серию привычки (п. 57), виды виджетов (п. 64)
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport=dict(width=1400, height=900))
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-12T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): этот тест про прежнюю Главную
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    # п. 58: новый проект и задача в нём; превью пишет имя проекта
    txt = ev("""()=>{AI_PREV=[{op:'project',ref:'new1',name:'Модный кот',type:'работа'},{op:'create',name:'Сценарий',project:'new1',type:'работа'}];
      return AI_PREV.map(aiOpText)}""")
    assert 'Модный кот' in txt[0] and 'Модный кот' in txt[1], txt
    n0 = ev("()=>(S.projects||[]).length")
    ev("()=>aiApply(AI_PREV)")
    pj = ev("()=>S.projects.find((p)=>p.name==='Модный кот')")
    assert pj and pj['type'] == 'работа', pj
    t = ev("()=>S.tasks.find((t)=>t.name==='Сценарий')")
    assert t['project'] == pj['id'] and t['type'] == 'работа', t
    # тёзку не дублирует
    ev("()=>aiApply([{op:'project',ref:'x',name:'Модный кот',type:'работа'},{op:'create',name:'Второе',project:'x'}])")
    assert ev("()=>S.projects.filter((p)=>p.name==='Модный кот').length") == 1
    assert ev("()=>S.tasks.find((t)=>t.name==='Второе').project") == pj['id']
    assert ev("()=>S.projects.length") == n0 + 1
    # п. 57: третий день подряд → плашка «Серия»; сняли отметку — ушла
    ev("""()=>{S.habits=[{id:'hz',name:'Зарядка'}];['2026-12-10','2026-12-11'].forEach((d)=>setHabit('hz',d,true));
      setHabit('hz','2026-12-12',true);UI.view='home';save();render()}""")
    assert ev("()=>!!(S.habitCheer||{})['hz:2026-12-12']"), ev("()=>S.habitCheer")
    assert ev("()=>(S.habitCheer['hz:2026-12-12']||{}).n") == 3
    assert 'подряд' in ev("()=>document.body.innerText")
    ev("()=>{setHabit('hz','2026-12-12',false);render()}")
    assert not ev("()=>!!(S.habitCheer||{})['hz:2026-12-12']")
    # п. 64: Тройка — дела / работа
    ev("()=>{const t=byId(S.tasks.find((x)=>x.name==='Сценарий').id);setPick(t,'star',true,dayISO());hbSet('pk')('работа')}")
    assert ev("()=>document.querySelector('.hpick').dataset.v") == 'работа'
    assert ev("()=>document.querySelector('.hpick .hvs-b.on').dataset.v") == 'работа'
    ev("()=>{hbSet('pk')('all')}")
    # Финансы: траты и график (с замером)
    ev("""()=>{FIN_DOC={day:'2026-12-12',totalUsd:1000,planned:[{day:'2026-12-14',name:'Аренда',amount:300}],subs:[],income:[],
      pocket:[{day:'2026-12-10',vnd:200000},{day:'2026-12-11',vnd:150000},{day:'2026-12-12',vnd:180000}]};
      if(!hwList().some((w)=>w.kind==='fin'))S.home.ws.push({id:'wf',kind:'fin',size:'XL',cfg:null});hbSet('fin')('spend')}""")
    assert 'Аренда' in ev("()=>document.querySelector('.hfin-sp').innerText")
    ev("()=>hbSet('fin')('chart')")
    assert ev("()=>!!document.querySelector('.hfin-ch .fin-ch')")
    ev("()=>hbSet('fin')('home')")
    assert ev("()=>!!document.querySelector('.hfin .hvs')")
    br.close()
print(errs)
