# 4.0 (08.12) · память «уже применено» не забывается, пока событие/пункт ещё лежит в документе бота:
# удалённая задача из плана не возвращается через 30 дней; перенос из бота не срабатывает второй раз через 9 дней
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport=dict(width=1400, height=900))
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-08T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    DOC = "{schema:1,proposals:[{id:'pl-a',src:'planner',day:'2026-12-08',at:Date.now(),items:[{id:'pl-a-1',name:'Зал',min:60,time:'17:00'}]}]}"
    ev("()=>planApply(" + DOC + ")")
    assert ev("()=>!!byId('pl-a-1')")
    ev("()=>{delTask(byId('pl-a-1'));save()}")
    pg.clock.set_system_time("2027-01-09T12:00:00")
    ev("()=>planApply(" + DOC + ")"); ev("()=>planApply(" + DOC + ")")   # второе чтение — после чистки памяти
    assert ev("()=>!byId('pl-a-1')"), "удалённая задача вернулась"
    # перенос из бота: применяется один раз, даже через 10 дней
    ev("""()=>{S.tasks.push(Object.assign(task({name:'Звонок',min:15,at:'10:00'}),{id:'k',type:'дела',where:'today'}));save()}""")
    MV = "{days:{[dayISO()]:[{item:'k',kind:'move',at:Date.now(),to:{day:addDays(dayISO(),1),time:'11:00'}}]}}"
    mv = ev("()=>{const d=" + MV + ";return JSON.stringify(d)}")
    ev("(j)=>checkinsApply(JSON.parse(j))", mv)
    assert ev("()=>byId('k').at") == '11:00'
    ev("()=>{const t=byId('k');t.at='15:00';dueSync(t,dayISO());save()}")
    pg.clock.set_system_time("2027-01-20T12:00:00")
    ev("(j)=>checkinsApply(JSON.parse(j))", mv); ev("(j)=>checkinsApply(JSON.parse(j))", mv)
    assert ev("()=>byId('k').at") == '15:00', "перенос из бота сработал второй раз"
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
