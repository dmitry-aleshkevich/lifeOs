# 4.0 · «📋 Сводка»: факты дня текстом для чата — зависшие, сроки, нагрузка по проектам, важное, привычки
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    ctx = br.new_context(viewport=dict(width=1500, height=1000), permissions=["clipboard-read", "clipboard-write"])
    pg = ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-02T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.tasks=[];S.projects.push({id:'mc',name:'Minecraft',color:'gray',type:'работа'});
      const add=(id,f,o)=>S.tasks.push(Object.assign(task(Object.assign({name:id},f)),Object.assign({id,type:'дела',where:'today',due:''},o||{})));
      add('Блог',{min:60});add('Дом',{min:120},{type:'работа',status:'todo',project:'mc',where:''});add('Город',{min:90},{type:'работа',status:'todo',project:'mc',where:''});
      add('Налоги',{min:30},{due:'2026-12-01'});
      S.tasks.find(t=>t.id==='Блог').since='2026-11-28';save();render()}""")
    pg.clock.run_for(300)
    pg.eval_on_selector('#more','e=>{if(e.hidden)document.getElementById("morebtn").click()}'); pg.click('#bfbtn'); pg.clock.run_for(200)
    txt = pg.evaluate("()=>briefingText()")
    assert 'СЕГОДНЯ В ПЛАНЕ' in txt and 'Блог (60 мин)' in txt, txt
    assert 'ЗАВИСШИЕ' in txt and 'Блог (60 мин) — 4 дн.' in txt, txt
    assert 'просрочено' in txt and 'Налоги' in txt
    assert 'Minecraft [работа]: 2 задач, 210 мин' in txt, txt
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
