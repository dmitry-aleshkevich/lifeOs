# зависшая задача: 3 дня в «Сегодня» или «В работу» → предложение «маленький шаг» (предзадача на 10 минут); LifeCore не опоздание и не в счётчике
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=1200, height=900)).new_page()
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): новый день открывает экран «День» — здесь проверяются «Дела»
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-11-30T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v4.wkstat','1');/* ряд статусов Работы: с 15.12 по умолчанию скрыт */if(!localStorage.getItem('lifeos.v2b'))localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(1000)
    pg.evaluate("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=true;S.planGen=dayISO();
      S.tasks=[Object.assign(task({name:'Почта',min:20}),{id:'a',type:'дела',where:'today'}),
        Object.assign(task({name:'Потом',min:20}),{id:'later',type:'дела',where:'backlog'}),
        Object.assign(task({name:'Монтаж',min:60}),{id:'w',type:'работа',status:'todo'})];UI.view='tasks';UI.sys='дела';UI.env='list';save();render()}""")
    assert pg.evaluate("()=>[byId('a').since,byId('w').since,byId('later').since||'']") == ["2026-11-30", "2026-11-30", ""]
    def day(d):
        pg.clock.set_system_time(d + "T12:00:00")
        pg.evaluate("()=>{S.planGen=dayISO();render()}")
    day("2026-12-02")
    assert pg.locator('.stq').count() == 0
    day("2026-12-03")
    box = pg.locator('.card[data-cid=a] .stq')
    assert box.count() == 1 and "Висит 3 дня" in box.get_attribute('title') and pg.locator('.card[data-cid=later] .stq').count() == 0
    box.click()
    assert pg.evaluate("()=>UI.open||''") == "", "клик по подсказке не раскрывает карточку"
    inp = pg.locator('.card[data-cid=a] .sti')
    inp.press_sequentially("Ответить на одно письмо")
    pg.evaluate("()=>render()")
    assert pg.locator('.card[data-cid=a] .sti').input_value() == "Ответить на одно письмо"
    pg.locator('.card[data-cid=a] .sti').press("Enter")
    kid = pg.evaluate("()=>S.tasks.filter(t=>t.link==='a').map(t=>[t.name,t.min,t.rel,t.where])")
    assert kid == [["Ответить на одно письмо", 10, "post", "today"], ["Основное", 20, "post", "today"]] and pg.locator('.stq').count() == 0 and pg.locator('.subqa').count() == 0, kid
    # шаг сделан, а задача всё висит — через 3 дня предложим снова
    pg.evaluate("()=>{markDone(S.tasks.find(t=>t.link==='a'));save();render()}")
    day("2026-12-05")
    assert pg.locator('.stq').count() == 0
    day("2026-12-06")
    assert pg.locator('.card[data-cid=a] .stq').count() == 1
    # «Не сейчас» прячет на 3 дня и переживает перезагрузку
    pg.locator('.card[data-cid=a] .stq').click()
    pg.locator('.card[data-cid=a] .stf button', has_text="Не сейчас").click()
    assert pg.locator('.stq').count() == 0 and pg.evaluate("()=>byId('a').snooze") == "2026-12-09"
    day("2026-12-09")
    assert pg.locator('.card[data-cid=a] .stq').count() == 1
    # ушла из «Сегодня» — счёт с начала
    pg.evaluate("()=>{byId('a').where='backlog';save();byId('a').where='today';save();render()}")
    assert pg.locator('.stq').count() == 0 and pg.evaluate("()=>byId('a').since") == "2026-12-09"
    # работа: канбан
    pg.evaluate("()=>{UI.sys='работа';UI.env='kanban';render()}")
    assert pg.locator('.col[data-key=todo] .card[data-cid=w] .stq').count() == 1
    pg.evaluate("()=>{byId('w').status='wait';save();render()}")
    assert pg.locator('.stq').count() == 0
    # LifeCore: ни опоздания в плашке, ни в «осталось дел»
    pg.clock.set_system_time("2026-12-09T22:00:00")
    d = pg.evaluate("""()=>{UI.sys='дела';UI.env='list';const k=dayISO();
      S.tasks=[Object.assign(task({name:'Ужин',min:30,at:'21:30'}),{id:'c',type:'дела',where:'today',due:k,tpl:'p-dinner',tplDay:k})];
      S.tasks.push(Object.assign(task({name:'Пункт'}),{id:'r',type:'дела',where:'today',routine:'evening'}));S.day.phase='day';S.planGen=k;save();render();
      const x=dnbData();return [x.nx?x.nx.t.name:null,x.ev&&x.ev.sub]}""")
    assert d[0] is None and "ещё" not in (d[1] or ""), d
    assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
