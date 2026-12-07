# 4.0 · чат-планировщик: bot-plan-proposals с src:"planner" (INTEGRATION.md п. 6.1) — день, Работа/Дела, пуш, важное только main; повторно не создаётся; старый «План дня» бота как был
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport=dict(width=1400, height=900))
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-07T16:50:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    DOC = """{schema:1,updatedAt:1,proposals:[
      {id:'pl-1',src:'planner',day:'2026-12-07',at:Date.now(),items:[
        {id:'pl-1-1',name:'Зал',min:90,time:'17:00'},
        {id:'pl-1-2',name:'Забрать Чин',min:45,time:'22:30',push:15},
        {id:'pl-1-3',name:'Концепция сериала',min:120,time:'23:45',main:true,note:'одним куском'},
        {id:'pl-1-4',name:'Врач',min:60,time:'10:00',day:'2026-12-08'},
        {id:'pl-1-5',name:'Собрать ТЗ',min:60,time:'',type:'работа'}]},
      {id:'p-old',day:'2026-12-07',at:Date.now()-1000,items:[{id:'p-old-1',name:'Старое из бота',min:15,time:''}]}]}"""
    pg.evaluate("()=>planApply(" + DOC + ")")
    t = lambda i: pg.evaluate("(i)=>{const t=byId(i);return t&&{where:t.where,due:t.due||'',at:t.at,min:t.min,type:t.type,status:t.status||'',push:t.push||null,pick:t.pick||null,desc:t.desc}}", i)
    a = t('pl-1-1'); assert a['where'] == 'today' and a['at'] == '17:00' and a['min'] == 90 and a['pick'] is None and a['push'] is None, a
    b = t('pl-1-2'); assert b['push'] == {'before': 15} and b['at'] == '22:30', b
    c = t('pl-1-3'); assert c['pick'] and c['pick']['star'] and c['desc'] == 'одним куском', c
    d = t('pl-1-4'); assert d['where'] == 'tomorrow' and d['due'] == '2026-12-08' and d['at'] == '10:00', d
    e = t('pl-1-5'); assert e['type'] == 'работа' and e['status'] == 'todo' and e['due'] == '2026-12-07', e
    o = t('p-old-1'); assert o['where'] == 'today' and o['pick'] is not None, o   # «План дня» бота: как раньше — важное
    n = pg.evaluate("()=>S.tasks.length")
    pg.evaluate("()=>planApply(" + DOC + ")")                                       # повтор — без дублей
    assert pg.evaluate("()=>S.tasks.length") == n
    pg.evaluate("()=>{S.tasks=S.tasks.filter(x=>x.id!=='pl-1-1');save()}")
    pg.evaluate("()=>planApply(" + DOC + ")")                                       # удалённая не возвращается
    assert pg.evaluate("()=>!byId('pl-1-1')")
    assert errs == [], errs
    br.close()

# один раз: план из чата, принятый старой версией (всё важное), чинится — важное остаётся только у main
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-07T18:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800)
    pg.evaluate("""()=>{const d='2026-12-07';['a','b','c'].forEach((k)=>S.tasks.push(task({id:'pl-x-'+k,name:k,min:30,at:'19:00'},{type:'дела',where:'today',pick:{day:d,star:k==='c',at:1}})));
      S.planSeen={'pl-x-a':1,'pl-x-b':1,'pl-x-c':1};S.tasks.push(task({id:'mine',name:'моё',min:10},{type:'дела',where:'today',pick:{day:d,star:false,at:1}}));delete S.plPickFix;save()}""")
    DOC2 = "{proposals:[{id:'pl-x',src:'planner',day:'2026-12-07',at:1,items:[{id:'pl-x-a',name:'a',min:30},{id:'pl-x-b',name:'b',min:30},{id:'pl-x-c',name:'c',min:30,main:true}]}]}"
    pg.evaluate("()=>planApply(" + DOC2 + ")")
    picks = pg.evaluate("()=>S.tasks.filter(t=>t.pick).map(t=>t.id).sort()")
    assert picks == ['mine', 'pl-x-c'], picks
    pg.evaluate("()=>{byId('pl-x-a').pick={day:'2026-12-07',star:false,at:2};save()}")   # сам отметил потом — второй раз не снимается
    pg.evaluate("()=>planApply(" + DOC2 + ")")
    assert pg.evaluate("()=>!!byId('pl-x-a').pick")
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
