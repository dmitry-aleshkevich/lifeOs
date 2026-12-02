# 4.0 · значок опоздания, «завершённые» в Делах, окно-баннер с «×», фокус на весь экран
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.tasks=[];
  const t=(id,f,o)=>S.tasks.push(Object.assign(task(Object.assign({name:id},f)),Object.assign({id,type:'дела',where:'today',due:''},o||{})));
  t('Поздно',{min:20,at:'08:00'});t('Сделано',{min:10});t('Ещё',{min:15});
  S.tasks.find(x=>x.id==='Сделано').done=true;
  UI.view='tasks';UI.sys='дела';UI.env='list';save();render()}"""
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1500, height=1000)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-02T08:30:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}));localStorage.setItem('lifeos.v4.fs','on')")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev(SEED); pg.clock.run_for(300)
    # опоздание — значок ⚠ вместо слова, по нажатию меню; «Убрать метку» прячет
    late = pg.locator('.card[data-cid=Поздно] .cdn.late')
    assert late.count() == 1 and late.inner_text().startswith('⚠') and 'опоздание' not in late.inner_text()
    late.click(); pg.clock.run_for(100)
    assert pg.locator('.pop button', has_text='Убрать метку').count() == 1
    pg.click('.pop button:has-text("Убрать метку")'); pg.clock.run_for(100)
    assert pg.locator('.card[data-cid=Поздно] .cdn').count() == 0 and ev("()=>byId('Поздно').nolate") is True
    # завершённые: скрыть и показать
    assert pg.locator('.card[data-cid=Сделано]').count() == 1
    pg.click('#hdtog'); pg.clock.run_for(100)
    assert pg.locator('.card[data-cid=Сделано]').count() == 0 and pg.locator('.card[data-cid=Ещё]').count() == 1
    pg.click('#hdtog'); pg.clock.run_for(100)
    assert pg.locator('.card[data-cid=Сделано]').count() == 1
    # окно-баннер закрывается до завтра
    ev("()=>{byId('Поздно').nolate=false;byId('Поздно').at='08:20';render()}"); pg.clock.run_for(200)
    if pg.locator('#dnb:not([hidden])').count():
        pg.click('#dnb .dc'); pg.clock.run_for(100)
        assert pg.locator('#dnb:not([hidden])').count() == 0
    # фокус на весь экран: старт раскрывает, × закрывает, «Готово» завершает
    ev("()=>{startT(byId('Ещё'))}"); pg.clock.run_for(600)
    assert pg.locator('#fsf').count() == 1 and 'Ещё' in pg.locator('#fsf .fn').inner_text()
    pg.click('#fspause'); pg.clock.run_for(600)
    assert ev("()=>byId('Ещё').tm.run") is False
    pg.click('#fsf .fx'); pg.clock.run_for(600)
    assert pg.locator('#fsf').count() == 0
    ev("()=>{startT(byId('Ещё'))}"); pg.clock.run_for(600)
    pg.click('#fsdone'); pg.clock.run_for(600)
    assert pg.locator('#fsf').count() == 0 and ev("()=>byId('Ещё').done") is True
    # дата в канбане: выбрал день и кликнул мимо — день сохранён
    ev("()=>{S.tasks.push(Object.assign(task({name:'Дата'}),{id:'Дата',type:'дела',where:'backlog',due:''}));UI.env='kanban';render();UI.open='Дата';UI.dt='Дата';UI.dtd={id:'Дата',due:'2026-12-09',at:'',vm:'2026-12',chosen:true};render()}")
    pg.clock.run_for(200)
    pg.mouse.click(5, 700); pg.clock.run_for(300)
    assert ev("()=>byId('Дата').due") == '2026-12-09'
    assert errs == [], errs
    br.close()
print("ERRORS:", errs)
