# 4.0 · баги 06.12: 1) отметка привычки в субботу не ставит полную галочку пятнице (только бледную «засчитано»);
# 2) второй быстрый клик в то же место после «готово» не закрывает соседнюю задачу, которая сдвинулась под курсор;
# 3) «Готово» на весь экран: следующая задача тоже открывается на весь экран
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();
  const m=(id,n)=>Object.assign(task({name:n,min:10}),{id,type:'дела',where:'today'});
  S.tasks=[m('a','Записать дела'),m('b','Убраться на кухне'),m('c','Третья')];
  S.habits=[{id:'g',name:'Зал',days:[1,3,5]}];S.habitLog={'2026-12-05':['g']};
  UI.view='tasks';UI.sys='дела';UI.env='list';HD.hide=true;save();render()}"""
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport=dict(width=1440, height=1000))
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-06T12:00:00")   # воскресенье
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}));localStorage.setItem('lifeos.v4.fs','on')")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800)
    ev = pg.evaluate
    ev(SEED); pg.clock.run_for(300)
    # 1. привычки: суббота — полная отметка, пятница — бледная «засчитано», серия считается
    ev("()=>{UI.view='habits';render()}"); pg.clock.run_for(200)
    fri = pg.locator('.hwrap[data-hid=g] .dot[data-d="2026-12-04"]'); sat = pg.locator('.hwrap[data-hid=g] .dot[data-d="2026-12-05"]')
    assert 'on' in sat.get_attribute('class').split() and 'on' not in fri.get_attribute('class').split()
    assert 'caught' in fri.get_attribute('class').split(), fri.get_attribute('class')
    # 2. двойной клик по галочке: соседняя задача не закрывается
    ev("()=>{UI.view='tasks';render()}"); pg.clock.run_for(200)
    b = pg.locator('#view .card[data-cid=a] .ck').bounding_box(); x, y = b['x'] + b['width'] / 2, b['y'] + b['height'] / 2
    pg.mouse.click(x, y); pg.clock.run_for(100); pg.mouse.click(x, y); pg.clock.run_for(100)
    done = lambda: ev("()=>S.tasks.filter(t=>t.done).map(t=>t.id).sort()")
    assert done() == ['a'], done()
    # нарочно, спустя секунду — можно
    pg.clock.run_for(1200); pg.locator('#view .card[data-cid=b] .ck').click(); pg.clock.run_for(200)
    assert done() == ['a', 'b'], done()
    # 3. на весь экран: «Готово» запускает следующую — она тоже на весь экран
    ev("()=>{S.tasks.forEach(t=>{t.done=false;t.doneAt=0});F.on=true;F.ids={'дела':['a','b','c']};save();render();startT(byId('a'))}"); pg.clock.run_for(600)
    assert pg.locator('#fsf').count() == 1 and 'Записать' in pg.inner_text('#fsf .fn')
    pg.click('#fsdone'); pg.clock.run_for(600)
    assert pg.locator('#fsf').count() == 1 and 'Убраться' in pg.inner_text('#fsf .fn'), pg.locator('#fsf').count()
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
