# 4.0 (09.12) · «Бросить курить», срез 4: документ bot-smoke для бота, события из bot-smoke-log, перенос из Wanna smoke (INTEGRATION.md п. 0.13)
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1440, height=900)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-14T11:00:00")   # понедельник, этап 2, зал в 15:00
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.evaluate("()=>{S.programs=S.programs.filter(q=>q.kind!=='smoke');S.home.ws=hwList().filter(x=>x.kind!=='smoke');save();render()}")   # без автозапуска «Бросить курить» (10.12)
    pg.clock.run_for(800)
    ev = pg.evaluate
    assert ev("()=>!('bot-smoke' in botDocs())")             # без программы документа нет
    ev("()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;smokeAdd();save()}")
    d = ev("()=>botDocs()['bot-smoke']")
    assert d['schema'] == 1 and [x['day'] for x in d['days']] == ['2026-12-14', '2026-12-15']
    t = d['days'][0]
    assert t['stage']['k'] == 2 and t['stage']['cap'] is None and t['n'] == 0
    assert t['rules'] == 'До завтрака нельзя · с 23:00 до сна нельзя · 13:00–15:00 перед залом нельзя', t['rules']
    assert t['windows'] == [{'kind': 'sl', 'label': 'перед сном', 'from': 1380, 'to': None}, {'kind': 'gy', 'label': 'перед залом', 'from': 780, 'to': 900}]
    assert d['days'][1]['windows'] == [{'kind': 'sl', 'label': 'перед сном', 'from': 1380, 'to': None}]   # вторник без зала
    # события из бота: Покурил (до завтрака → нарушение), тяга отпустило, тяга покурил, тяга без ответа — пропускается
    ev("""()=>{const n=NOW();smLogApply({events:[{id:'b1',kind:'smoke',at:n-6e5,by:'bot'},{id:'b2',kind:'crave',at:n-5e5,endsAt:n-2e5,out:'passed',by:'bot'},
      {id:'b3',kind:'crave',at:n-1e5,endsAt:n+2e5,out:'smoked',by:'bot'},{id:'b4',kind:'crave',at:n,endsAt:n+3e5,out:null,by:'bot'}]})}""")
    assert ev("()=>smokeOf().d.ev.map(e=>[e.id,e.v])") == [['b1', 'bb'], ['b3-s', 'bb']]
    assert ev("()=>smokeOf().d.ses.map(s=>[s.id,s.out])") == [['b2', 'passed'], ['b3', 'smoked']]
    # повтор безопасен; ответ на b4 приходит позже
    ev("()=>smLogApply({events:[{id:'b1',kind:'smoke',at:NOW()-6e5},{id:'b4',kind:'crave',at:NOW(),endsAt:NOW()+3e5,out:'passed'}]})")
    assert ev("()=>smokeOf().d.ev.length") == 2 and ev("()=>smokeOf().d.ses.length") == 3
    assert ev("()=>botDocs()['bot-smoke'].days[0].n") == 2
    # перенос из Wanna smoke: дни и тяги, один раз; день с отметками LifeOS не перетирается
    ev("""()=>{window.lifeosWanna=async()=>[{id:'settings',data:{start:'2026-11-20'}},{id:'d2026-11-25',data:{p:[0,1,2,0],cigs:3}},{id:'d2026-11-26',data:{cigs:0}},
      {id:'d2026-12-14',data:{cigs:9}},{id:'ses1764000000000',data:{at:1764000000000,strength:4,why:'кофе',plan:'вода',outcome:'passed'}},{id:'ses1764000100000',data:{at:1764000100000,outcome:null}}]}""")
    ev("()=>smWanna()"); pg.clock.run_for(200)
    assert ev("()=>[smN(smokeOf(),'2026-11-25'),smN(smokeOf(),'2026-11-26'),smN(smokeOf(),'2026-12-14')]") == [3, 0, 2]
    assert ev("()=>smokeOf().d.ws.days") == 2 and ev("()=>smokeOf().d.ws.ses") == 1
    assert ev("()=>smokeOf().d.ses.find(s=>s.id==='ses1764000000000').why") == 'кофе'
    ev("()=>smWanna()"); pg.clock.run_for(200)
    assert ev("()=>smokeOf().d.ses.length") == 4
    ev("()=>{UI.view='prog';UI.progId='smoke';render()}"); pg.clock.run_for(200)
    assert 'Из Wanna smoke перенесено: дней 2, тяг 1' in pg.locator('#view').inner_text()
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
