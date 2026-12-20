# «План дня» из бота (bot-plan-proposals): принятые пункты становятся задачами в «Сегодня», каждый один раз
from playwright.sync_api import sync_playwright
from paths import ROOT, URL
FAKE = open(ROOT / "fake_sb.js", encoding="utf8").read()
BACK = "()=>{window.dispatchEvent(new Event('focus'));document.dispatchEvent(new Event('visibilitychange'))}"
SEND = """([id,items,ago])=>{const at=Date.now()-ago,d=window.__db['bot-plan-proposals']||{schema:1,proposals:[]};
  d.proposals.push({id,day:S.day.iso,at,items});d.updatedAt=at;window.__db['bot-plan-proposals']=d;window.__save()}"""
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=1300, height=900)).new_page()
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.clock.install()
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("**/@supabase/supabase-js@*", lambda r: r.fulfill(body=FAKE, content_type="application/javascript"))
    pg.add_init_script("if(!localStorage.getItem('lifeos.v2b')&&!localStorage.getItem('lifeos.v1'))localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}));localStorage.setItem('__fakesess',JSON.stringify({user:{id:'u'}}))")
    pg.goto(URL + "/v4/index.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(2000)
    pg.evaluate("()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.tasks=[Object.assign(task({name:'Старая',min:5}),{type:'дела',where:'today',ord:0})];UI.view='tasks';UI.sys='дела';UI.env='list';save();render()}")
    pg.clock.run_for(3000)
    items = [{"id": "p-1-1", "name": "Ролик про часы", "min": 60, "time": "", "main": True},
             {"id": "p-1-2", "name": "Позвонить маме", "min": 15, "time": "18:00"}]
    pg.evaluate(SEND, ["p-1", items, 0])
    pg.evaluate(BACK)
    pg.clock.run_for(3000)
    got = lambda: pg.evaluate("()=>S.tasks.filter(t=>t.type==='дела'&&!t.routine&&!t.tpl).map(t=>[t.id,t.name,t.min,t.at,t.where,!!t.push])")
    rows = got()
    assert [r[1] for r in rows] == ["Ролик про часы", "Позвонить маме", "Старая"], rows
    assert rows[0] == ["p-1-1", "Ролик про часы", 60, "", "today", False] and rows[1][3] == "18:00", rows
    # на экране тот же порядок, и бот видит их в bot-plan
    names = pg.eval_on_selector_all('#view .card[data-cid] .nm', "a=>a.map(x=>x.textContent)")
    # лента дня (08.12): сначала со временем, потом без времени в своём порядке
    order = [n for n in names if n in ("Ролик про часы", "Позвонить маме", "Старая")]
    assert order == ["Позвонить маме", "Ролик про часы", "Старая"], names
    assert [t["name"] for t in pg.evaluate("()=>S.tasks.filter(t=>t.where==='today'&&!t.routine).sort((a,b)=>(a.ord||0)-(b.ord||0))")][:3] == ["Ролик про часы", "Позвонить маме", "Старая"]
    # повторное чтение и перезагрузка не дублируют; удалённая задача не возвращается
    pg.evaluate(BACK)
    pg.clock.run_for(3000)
    assert len(got()) == 3
    pg.evaluate("()=>delTask(byId('p-1-2'))")
    pg.clock.run_for(3000)
    pg.evaluate(BACK)
    pg.clock.run_for(3000)
    pg.reload()
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(3000)
    assert [r[0] for r in got()][:1] == ["p-1-1"] and len(got()) == 2, got()
    # второй план: добавляется сверху, одинаковые названия не сливаются; пока приложение было закрыто — тоже берётся
    pg.evaluate(SEND, ["p-2", [{"id": "p-2-1", "name": "Ролик про часы", "min": 15, "time": "", "main": True}], 86400000])
    pg.reload()
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(3000)
    assert [r[0] for r in got()][:2] == ["p-2-1", "p-1-1"] and len(got()) == 3, got()
    # настройки: время плана дня уходит боту
    pg.evaluate("()=>{S.morningOnly=false;UI.view='tasks';render()}")
    pg.eval_on_selector('#more','e=>{if(e.hidden)document.getElementById("morebtn").click()}'); pg.click('#nbtn')
    pg.click('#npop [data-tab=plan]')
    ti = pg.locator('#npop input[type=time][data-k=plan]')
    assert ti.input_value() == "11:30"
    ti.fill('12:30')
    ti.dispatch_event('change')
    pg.clock.run_for(3000)
    assert pg.evaluate("()=>window.__db['bot-pushcfg'].plan") == {"on": True, "time": "12:30"}
    assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
