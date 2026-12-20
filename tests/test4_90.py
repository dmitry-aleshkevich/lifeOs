# Mini App в Telegram (OPEN п. 56, INTEGRATION п. 0.16): приложение пишет витрину bot-app (дела, фокус, таймер);
# из bot-checkins применяет фокус с телефона и перенос «на завтра» без времени; из bot-ops — «Применить» агента, один раз
from playwright.sync_api import sync_playwright
from paths import ROOT, URL
FAKE=open(ROOT/"fake_sb.js",encoding="utf8").read()
BACK="()=>{window.dispatchEvent(new Event('focus'));document.dispatchEvent(new Event('visibilitychange'))}"
with sync_playwright() as p:
    b=p.chromium.launch()
    pg=b.new_context(viewport=dict(width=1300,height=900)).new_page();errs=[]
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    pg.clock.install()
    pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.route("**/@supabase/supabase-js@*",lambda r:r.fulfill(body=FAKE,content_type="application/javascript"))
    pg.add_init_script("if(!localStorage.getItem('lifeos.v2b')&&!localStorage.getItem('lifeos.v1'))localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}));localStorage.setItem('__fakesess',JSON.stringify({user:{id:'u'}}))")
    pg.goto(URL+"/v4/index.html");pg.wait_for_selector('#viewSeg button');pg.clock.run_for(2000)
    ids=pg.evaluate("""()=>{['Ролик','Корм','Почта'].forEach((n,i)=>S.tasks.push(Object.assign(task({name:n,min:10+i}),{type:'дела',where:'today'})));
      S.tasks.push(Object.assign(task({name:'Отчёт',min:30}),{type:'работа',status:'todo'}));save();render();
      return ['Ролик','Корм','Почта','Отчёт'].map(n=>S.tasks.find(t=>t.name===n).id)}""")
    pg.clock.run_for(3000)
    a,c,m,w=ids
    app=pg.evaluate("()=>window.__db['bot-app']")
    assert app and app["schema"]==1,"нет витрины bot-app"
    names=[t["name"] for t in app["tasks"]]
    assert all(n in names for n in ['Ролик','Корм','Почта','Отчёт']),names
    assert app["focus"]["on"]==False and app["run"] is None
    # фокус и таймер на Mac попадают в витрину
    pg.evaluate("()=>{F.on=true;F.preset='n5';focusCompute('дела');render()}")
    pg.evaluate("i=>{startT(byId(i));render()}",a);pg.clock.run_for(3000)
    app=pg.evaluate("()=>window.__db['bot-app']")
    assert app["focus"]["on"]==True and all(x in app["focus"]["ids"]["дела"] for x in [a,c,m]),(app["focus"],ids)
    assert app["run"]["id"]==a and app["run"]["endsAt"]>0
    # телефон: «Готово» по Ролику, следующей пошёл Корм, Почта — на завтра, фокус переставлен
    pg.evaluate("""([a,c,m])=>{const now=Date.now();window.__db['bot-checkins']={schema:1,
      days:{[S.day.iso]:[{item:a,kind:'task',done:true,at:now,by:'bot'},{item:m,kind:'move',to:{day:dayOf(now+864e5)},done:false,at:now,by:'bot'}]},
      taskRuns:{[c]:{at:now+1,startedAt:now,endsAt:now+11*60000,pausedAt:0}},
      focus:{at:now,on:true,preset:'n3',ids:{'дела':[c,a]}}};window.__save()}""",[a,c,m])
    pg.evaluate(BACK);pg.clock.run_for(3000)
    st=pg.evaluate("([a,c,m])=>({a:byId(a).done,crun:!!(byId(c).tm&&byId(c).tm.run),mw:byId(m).where,mat:byId(m).at,f:F.ids['дела']})",[a,c,m])
    assert st["a"]==True and st["crun"]==True,st
    assert st["mw"]=="tomorrow" and st["mat"]=="",st
    assert st["f"]==[c,a],st
    app=pg.evaluate("()=>window.__db['bot-app']")
    assert app["run"]["id"]==c and app["focus"]["ids"]["дела"]==[c,a]
    # таймер рутины в витрину не попадает (в телефоне висел таймер без имени)
    rid=pg.evaluate("()=>{const t=Object.assign(task({name:'Утро-пункт',min:5}),{type:'дела',routine:'morning'});S.tasks.push(t);startT(t);render();return t.id}")
    pg.clock.run_for(3000)
    app=pg.evaluate("()=>window.__db['bot-app']")
    assert app["run"] is None or app["run"]["id"]!=rid,app["run"]
    # агент в телефоне: «Применить» → bot-ops, применяется один раз
    pg.evaluate("()=>{window.__db['bot-ops']={schema:1,items:[{id:'o1',at:Date.now(),ops:[{op:'create',name:'Купить батарейки',min:5}]}]};window.__save()}")
    pg.evaluate(BACK);pg.clock.run_for(3000)
    pg.evaluate(BACK);pg.clock.run_for(3000)
    assert pg.evaluate("()=>S.tasks.filter(t=>t.name==='Купить батарейки').length")==1
    pg.reload();pg.wait_for_selector('#viewSeg button');pg.clock.run_for(3000)
    assert pg.evaluate("()=>S.tasks.filter(t=>t.name==='Купить батарейки').length")==1,("применилось повторно после перезагрузки",pg.evaluate("()=>[S.tasks.filter(t=>t.name==='Купить батарейки').map(t=>t.id),S.opsSeen]"))
    # «в проект …» без дня — внутрь проекта (Работа без статуса, Дела в «Дела»); с днём — как раньше
    pg.evaluate("""()=>{S.projects.push({id:'pw',name:'Модный код',type:'работа'},{id:'pd',name:'Дом',type:'дела'});save();
      window.__db['bot-ops']={schema:1,items:[{id:'o2',at:Date.now(),ops:[{op:'create',name:'Клинап',min:20,project:'pw',type:'работа'},
        {op:'create',name:'Полка',min:15,project:'pd',type:'дела'},{op:'create',name:'Созвон',project:'pw',type:'работа',day:dayISO()}]}]};window.__save()}""")
    pg.evaluate(BACK);pg.clock.run_for(3000)
    st=pg.evaluate("()=>['Клинап','Полка','Созвон'].map(n=>{const t=S.tasks.find(x=>x.name===n);return t&&[t.project,t.status||'',t.where||'']})")
    assert st[0]==['pw','',''] and st[1]==['pd','','backlog'] and st[2][0]=='pw' and st[2][1]=='todo',st
    app=pg.evaluate("()=>window.__db['bot-app']")
    assert any(p['name']=='Дом' for p in app['projects']),app.get('projects')
    assert errs==[],errs
    print("ERRORS:",errs)
    b.close()
