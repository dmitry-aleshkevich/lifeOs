# 4.0 · шаги: первый шаг делает задачу оболочкой без среднего шага; шаг со своим временем живёт на таймлайне сам; удаление оболочки
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1700, height=1000)).new_page()
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-02T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.tasks=[];
      S.tasks.push(Object.assign(task({name:'Ролик',min:30,at:'13:00'}),{id:'Ролик',type:'дела',where:'today',due:'2026-12-02'}));
      UI.view='tasks';UI.sys='дела';UI.env='week';save();render()}""")
    pg.clock.run_for(300)
    ev("()=>{addSub(byId('Ролик'),'post','Сценарий 20м',0,false);addSub(S.tasks.find(t=>t.link==='Ролик'),'post','Монтаж 40м',0,false);addSub(S.tasks.filter(t=>t.link==='Ролик').pop(),'post','Выпуск 15м',0,false)}")
    st = lambda: ev("()=>S.tasks.filter(t=>t.link==='Ролик').map(t=>[t.name,t.min])")
    # свои 30 минут не превращаются в шаг: оболочка = сумма трёх шагов
    assert st() == [['Сценарий', 20], ['Монтаж', 40], ['Выпуск', 15]] and ev("()=>[byId('Ролик').min,byId('Ролик').box]") == [75, 1], st()
    # шаг со своим временем и днём: отдельный блок «Пт 16:00», блок родителя — только оставшиеся шаги
    ev("()=>{const k=S.tasks.find(t=>t.name==='Монтаж');k.at='16:00';delete k.aa;k.due='2026-12-04';save();render()}"); pg.clock.run_for(300)
    assert ev("()=>[byId('Ролик').min,blockMin(byId('Ролик'))]") == [75, 35]
    assert pg.locator('.wkc[data-date="2026-12-04"] .slot[data-rid]').count() == 1 and pg.locator('.wkc[data-date="2026-12-02"] .slot[data-rid=Ролик] .kseg').count() == 2
    assert 'Ролик' in pg.locator('.wkc[data-date="2026-12-04"] .slot .kpar').inner_text()
    # «＋ Шаг» в конце списка и один плюс на шаге
    ev("()=>{UI.env='list';render()}"); pg.clock.run_for(300)
    assert pg.locator('#view .sgend').count() >= 1 and pg.locator('#view .card[data-sub] > .plus').count() == 0
    # удаление: оболочку можно убрать вместе с шагами или оставить шаги задачами
    ev("()=>delTask(byId('Ролик'),{keep:1})"); 
    assert ev("()=>[S.tasks.some(t=>t.id==='Ролик'),S.tasks.filter(t=>t.link).length,S.tasks.length]") == [False, 0, 3]
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
