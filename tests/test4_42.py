# 4.0 · баг: вечер · выбор версии («Минимум») заменяет невыполненные пункты, а не добавляет ещё один набор; выполненные остаются
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.tasks=[];scenInit();S.v51=1;   /* версии вечера заданы тестом */
  const sc=S.scen.find(s=>s.kind==='evening');sc.versions=[{id:'std',name:'Стандарт'},{id:'min',name:'Минимум'}];
  const add=(sv,name,min)=>S.tasks.push(task({name,min},{type:'сценарий',sc:sc.id,sv,where:'',ord:S.tasks.length}));
  add('std','Записать дела на завтра',5);add('std','Убраться на кухне',10);add('std','Зубы',3);add('std','Душ',10);
  add('min','Записать дела на завтра',5);add('min','Зубы',3);
  S.day.phase='evening';S.day.evening=true;save();render()}"""
COUNT = "()=>S.tasks.filter(t=>t.routine==='evening'&&!t.done).map(t=>t.name)"
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1500, height=1000)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-02T22:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev(SEED); pg.clock.run_for(300)
    pg.click('.scchips [data-ver=std]'); pg.clock.run_for(200)
    assert sorted(ev(COUNT)) == sorted(['Записать дела на завтра', 'Убраться на кухне', 'Зубы', 'Душ']), ev(COUNT)
    # две отмечены (как в баге: «Записать дела», «Убраться на кухне»)
    ev("()=>{S.tasks.filter(t=>t.routine==='evening'&&['Записать дела на завтра','Убраться на кухне'].includes(t.name)).forEach(t=>complete(t))}"); pg.clock.run_for(200)
    # «Минимум» три раза подряд: невыполненные заменяются, дубли выполненных не добавляются
    for i in range(3):
        pg.click('.scchips [data-ver=min]'); pg.clock.run_for(200)
        assert sorted(ev(COUNT)) == ['Зубы'], (i, ev(COUNT))
    assert ev("()=>S.tasks.filter(t=>t.routine==='evening'&&t.done).length") == 2
    assert ev("()=>S.tasks.filter(t=>t.routine==='evening').length") == 3
    assert ev("()=>S.day.scen.evening") == 'min'
    # обратно на «Стандарт»: невыполненный набор Минимума заменяется стандартным (без дублей выполненных)
    pg.click('.scchips [data-ver=std]'); pg.clock.run_for(200)
    assert sorted(ev(COUNT)) == ['Душ', 'Зубы'], ev(COUNT)
    # «Добавить в вечер» из редактора сценариев остаётся добавлением
    n = ev("()=>S.tasks.filter(t=>t.routine==='evening').length")
    ev("()=>{const sc=S.scen.find(s=>s.kind==='evening');scenApply(sc,sc.versions[1])}"); pg.clock.run_for(100)
    assert ev("()=>S.tasks.filter(t=>t.routine==='evening').length") == n + 2
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
