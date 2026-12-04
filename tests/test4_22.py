# 4.0 · утренняя и вечерняя рутина — привычки, отмечаются сами, когда все пункты рутины сделаны
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport=dict(width=1500, height=1000))
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-02T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    names = ev("()=>S.habits.filter(h=>h.auto==='morning'||h.auto==='evening').map(h=>h.name)")
    assert sorted(names) == ['Вечерняя рутина', 'Утренняя рутина'], names
    ev("""()=>{S.tasks.push(Object.assign(task({name:'Душ'}),{id:'r1',type:'дела',routine:'morning',done:false}),Object.assign(task({name:'Зарядка'}),{id:'r2',type:'дела',routine:'morning',done:false}));save();render()}""")
    has = lambda: ev("()=>((S.habitLog[S.day.iso]||[]).includes('rt-morning'))")
    assert not has()
    ev("()=>{S.tasks.find(t=>t.id==='r1').done=true;render()}")
    assert not has()
    ev("()=>{S.tasks.find(t=>t.id==='r2').done=true;render()}")
    assert has(), "рутина сделана, привычка не отмечена"
    ev("()=>{S.tasks.find(t=>t.id==='r2').done=false;render()}")
    assert not has(), "отметка не снялась"
    assert not ev("()=>(S.habitLog[S.day.iso]||[]).includes('rt-evening')")
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
