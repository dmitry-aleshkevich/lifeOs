# 4.0 · опоздание без значка (лента дня), «завершённые» в Делах, окно-баннер с «×», фокус на весь экран
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.tasks=[];
  const t=(id,f,o)=>S.tasks.push(Object.assign(task(Object.assign({name:id},f)),Object.assign({id,type:'дела',where:'today',due:''},o||{})));
  t('Поздно',{min:20,at:'08:00'});t('Сделано',{min:10});t('Ещё',{min:15});
  S.tasks.find(x=>x.id==='Сделано').done=true;
  t('Цепь',{min:5});t('Шаг1',{min:5},{link:'Цепь',rel:'post',where:''});t('Шаг2',{min:5},{link:'Цепь',rel:'post',where:''});
  S.tasks.find(x=>x.id==='Шаг1').done=true;
  UI.view='tasks';UI.sys='дела';UI.env='list';save();render()}"""
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1500, height=1000)).new_page()
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-02T08:30:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}));localStorage.setItem('lifeos.v4.fs','on')")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev(SEED); pg.clock.run_for(300)
    # опоздание (08.12): без «⚠» и меню — в ленте дня время просто оранжевое
    assert pg.locator('.cdn.late').count() == 0
    assert pg.locator('.frow:has(.card[data-cid=Поздно]) .ftime.past').inner_text() == '08:00'
    assert pg.locator('.fnow').count() == 1
    # завершённые: скрыть и показать
    assert pg.locator('.card[data-cid=Сделано]').count() == 1
    pg.click('#hdtog'); pg.clock.run_for(100)
    assert pg.locator('.card[data-cid=Сделано]').count() == 0 and pg.locator('.card[data-cid=Ещё]').count() == 1
    # 12.12: готовые шаги цепочки тоже прячутся
    assert pg.locator('.card[data-cid=Шаг1]').count() == 0 and pg.locator('.card[data-cid=Шаг2]').count() == 1
    pg.click('#hdtog'); pg.clock.run_for(100)
    assert pg.locator('.card[data-cid=Сделано]').count() == 1
    assert pg.locator('.card[data-cid=Шаг1]').count() == 1
    # окно-баннер закрывается до завтра
    ev("()=>{byId('Поздно').nolate=false;byId('Поздно').at='08:20';render()}"); pg.clock.run_for(200)
    if pg.locator('#dnb:not([hidden])').count():
        pg.click('#dnb .dc'); pg.clock.run_for(100)
        assert pg.locator('#dnb:not([hidden])').count() == 0
    # фокус на весь экран: старт раскрывает, × закрывает, «Готово» завершает (с 15.12, п. 122 — только у задачи из набора «Фокуса»)
    ev("()=>{F.on=true;F.ids={'дела':['Ещё']};F.day=dayISO();startT(byId('Ещё'))}"); pg.clock.run_for(600)
    assert pg.locator('#fsf').count() == 1 and 'Ещё' in pg.locator('#fsf .fn').inner_text()
    pg.click('#fspause'); pg.clock.run_for(600)
    assert ev("()=>byId('Ещё').tm.run") is False
    pg.click('#fsf .fx'); pg.clock.run_for(600)
    assert pg.locator('#fsf').count() == 0
    ev("()=>{startT(byId('Ещё'))}"); pg.clock.run_for(600)
    pg.click('#fsdone'); pg.clock.run_for(600)
    assert pg.locator('#fsf').count() == 0 and ev("()=>byId('Ещё').done") is True
    ev("()=>{F.on=false;saveF();render()}"); pg.clock.run_for(100)
    # дата в канбане: выбрал день и кликнул мимо — день сохранён
    ev("()=>{S.tasks.push(Object.assign(task({name:'Дата'}),{id:'Дата',type:'дела',where:'backlog',due:''}));UI.env='kanban';render();UI.open='Дата';UI.dt='Дата';UI.dtd={id:'Дата',due:'2026-12-09',at:'',vm:'2026-12',chosen:true};render()}")
    pg.clock.run_for(200)
    pg.mouse.click(5, 700); pg.clock.run_for(300)
    assert ev("()=>byId('Дата').due") == '2026-12-09'
    assert errs == [], errs
    br.close()
print("ERRORS:", errs)
