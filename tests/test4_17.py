# 4.0 · подзадачи-оболочка: длительность = сумма шагов, шаги подряд от начала, запуск оболочки включает шаги по очереди, на таймлайне один блок
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1700, height=1000)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-02T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.tasks=[];
      const add=(id,f,o)=>S.tasks.push(Object.assign(task(Object.assign({name:id},f)),Object.assign({id,type:'дела',where:'today',due:'2026-12-02'},o||{})));
      add('Обед',{min:30,at:'13:00'});add('Готовка',{min:15},{link:'Обед',rel:'post'});add('Посуда',{min:10},{link:'Обед',rel:'post'});add('Один',{min:20,at:'18:00'});
      UI.view='tasks';UI.sys='дела';UI.env='week';save();render()}""")
    pg.clock.run_for(300)
    P = lambda: ev("()=>{const p=byId('Обед');return [p.min,p.box,S.tasks.filter(t=>t.link==='Обед').map(t=>[t.name,t.min,t.at||''])]}")
    m, box, ks = P()
    # свои 30 минут стали средним шагом; длительность оболочки — сумма: 30 + 15 + 10
    assert box == 1 and m == 55 and [k[0] for k in ks] == ['Основное', 'Готовка', 'Посуда'] and [k[1] for k in ks] == [30, 15, 10], (m, ks)
    assert [k[2] for k in ks] == ['13:00', '13:30', '13:45'], ks   # шаги подряд от начала оболочки
    # одна ячейка на неделе, шаги — полоски внутри; отдельными блоками шаги не рисуются
    assert pg.locator('.wkc[data-date="2026-12-02"] .slot[data-rid=Обед]').count() == 1 and pg.locator('.wkc .slot .kseg').count() == 3
    assert pg.locator('.wkc .slot[data-rid=Готовка]').count() == 0
    # добавили шаг — длительность пересчиталась
    ev("()=>{S.tasks.push(Object.assign(task({name:'Чай',min:5}),{id:'Чай',type:'дела',where:'today',due:'2026-12-02',link:'Обед',rel:'post'}));save();render()}")
    assert P()[0] == 60
    # запуск оболочки включает первый шаг; закрытие шага запускает следующий; последний закрывает оболочку
    ev("()=>startT(byId('Обед'))"); assert ev("()=>S.tasks.filter(t=>t.tm&&t.tm.run).map(t=>t.name)") == ['Основное']
    ev("()=>complete(S.tasks.find(t=>t.tm&&t.tm.run))"); assert ev("()=>S.tasks.filter(t=>t.tm&&t.tm.run).map(t=>t.name)") == ['Готовка']
    ev("()=>complete(byId('Готовка'))"); assert ev("()=>S.tasks.filter(t=>t.tm&&t.tm.run).map(t=>t.name)") == ['Посуда']
    ev("()=>complete(byId('Посуда'))")
    assert ev("()=>byId('Обед').done") is False and ev("()=>S.tasks.filter(t=>t.tm&&t.tm.run).map(t=>t.name)") == ['Чай']
    ev("()=>{S.tasks.filter(t=>t.link==='Обед'&&!t.done).forEach(t=>complete(t))}")
    assert ev("()=>byId('Обед').done") is True
    # без подзадач обычная задача: «Один» остаётся со своей длительностью
    assert ev("()=>[byId('Один').min,!!byId('Один').box]") == [20, False]
    # старые данные: предзадача без единого сохранения превращается в шаг уже при открытии (render), и это сохраняется
    ev("()=>{S.tasks.push(Object.assign(task({name:'Дом',min:20}),{id:'Дом',type:'работа',status:'todo'}),Object.assign(task({name:'Макеты',min:5}),{id:'Макеты',type:'работа',status:'todo',link:'Дом',rel:'pre'}));render()}")
    assert ev("()=>[byId('Дом').box,byId('Макеты').rel,byId('Дом').min]") == [1, 'post', 25]
    pg.reload(); pg.wait_for_selector('#viewSeg button')
    assert ev("()=>S.tasks.some(t=>t.rel==='pre')") is False
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
