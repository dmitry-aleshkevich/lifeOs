# оболочка: время шагов (бывших пред- и пост-задач) считается подряд от начала оболочки
import json
from playwright.sync_api import sync_playwright
from paths import URL
V1={"tasks":[{"id":"a","name":"Дело","where":"today"}],"routines":{"morning":[],"evening":[]}}
with sync_playwright() as p:
    b=p.chromium.launch()
    pg=b.new_context(viewport=dict(width=1200,height=900)).new_page();errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto(URL+"/archive/v2/index.html");pg.evaluate("v=>{localStorage.clear();localStorage.setItem('lifeos.v1',v)}",json.dumps(V1));pg.reload();pg.wait_for_selector('#sysSeg button')
    pg.goto(URL+"/v2b/build.html");pg.wait_for_selector('#viewSeg button');pg.wait_for_timeout(300)
    g=lambda i:pg.evaluate("i=>byId(i).at",i)
    pg.evaluate("""()=>{S.tasks=[];const m=(id,n,min,o)=>Object.assign(task({name:n,min},{type:'дела',where:'today',ord:S.tasks.length}),{id},o||{});
      S.tasks.push(m('c','Готовка',20,{link:'o',rel:'pre'}),m('o','Обед',30,{at:'15:00'}),m('d','Посуда',10,{link:'o',rel:'post'}));save();render()}""")
    # 4.0: «до»/«после» стали шагами оболочки: Готовка, Обед (своё время задачи), Посуда идут подряд от начала оболочки
    ks=lambda:pg.evaluate("()=>S.tasks.filter(t=>t.link==='o').map(t=>[t.name,t.at||''])")
    assert g('o')=="14:40" and ks()==[['Готовка','14:40'],['Основное','15:00'],['Посуда','15:30']],(g('o'),ks())
    assert pg.evaluate("()=>byId('o').min")==60 and pg.evaluate("()=>byId('o').box")==1   # длительность — сумма шагов
    pg.evaluate("()=>{byId('o').at='16:00';save()}")
    assert [x[1] for x in ks()]==["16:00","16:20","16:50"]   # шаги поехали вместе
    pg.evaluate("()=>{const d=S.tasks.find(t=>t.name==='Посуда');d.at='17:00';delete d.aa;byId('o').at='15:00';save()}")
    assert [x[1] for x in ks()]==["15:00","15:20","17:00"]   # своё время шага не трогается
    pg.evaluate("()=>{byId('o').at='';save()}")
    assert ks()[0][1]=="" and ks()[2][1]=="17:00"
    assert errs==[],errs
    print("ERRORS:",errs)
