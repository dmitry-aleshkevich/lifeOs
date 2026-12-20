# 4.0 · 12.12 (OPEN п. 61): доска — «Мои дни» (Дела: тройка важных, Работа: 3 выполненные задачи в день), виды «30 дней»,
# календарь «Платежи», «Сейчас» без таймера — следующая задача с запуском, «Тройка дня» — «Сделано сегодня»
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1500, height=1000)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-10T14:00:00")      # четверг
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): этот тест про прежнюю Главную
    pg.add_init_script("localStorage.setItem('lifeos.v4.homelay',JSON.stringify('old'));/* прежняя Главная: с 15.12 по умолчанию новая */localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    # работа: сегодня 3 сделано, вчера 2, позавчера 3 (одна задача удалена — день помнит из записи)
    ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;
      const at=(d,h)=>fromISO(d).getTime()+h*36e5,mk=(id,name,type,o)=>Object.assign(task({name,min:30}),{id,type,where:'today'},o||{});
      const t0=dayISO(),y=addDays(t0,-1),y2=addDays(t0,-2);
      S.tasks=[mk('w1','Р1','работа',{done:true,doneAt:at(t0,10)}),mk('w2','Р2','работа',{done:true,doneAt:at(t0,11)}),mk('w3','Р3','работа',{done:true,doneAt:at(t0,12)}),
        mk('w4','Р4','работа',{done:true,doneAt:at(y,12)}),mk('w5','Р5','работа',{done:true,doneAt:at(y,13)}),
        mk('w6','Р6','работа',{done:true,doneAt:at(y2,12)}),mk('lc','Ядро','работа',{done:true,doneAt:at(t0,9),tpl:true}),
        mk('g','Зал','дела',{at:'19:00',min:60}),mk('c','Позвонить врачу','дела')];
      S.days=S.days||{};S.days[y2]=Object.assign(S.days[y2]||{},{wdone:3});
      setPick(byId('c'),'star',true);
      S.home={calAdded:true,v47:true,ws:[{id:'n',kind:'now',size:'S',cfg:null},{id:'p',kind:'pk',size:'M',cfg:null},{id:'d',kind:'days',size:'M',cfg:null},{id:'c',kind:'cal',size:'S',cfg:null}]};
      UI.view='home';save();render()}""")
    pg.clock.run_for(300)
    assert ev("()=>workDone(dayISO())") == 3                  # LifeCore не считается
    assert ev("()=>workWeek().slice(-3).map(d=>d.done).join()") == '3,2,3', ev("()=>workWeek().map(d=>d.done)")
    assert ev("()=>workStreak()") == 1                        # вчера 2 из 3 — серия рвётся
    wk = pg.locator('.hmydays .wk.work')
    assert wk.locator('.dc.today i.on').count() == 3 and wk.locator('.dc.today.great').count() == 1
    assert wk.locator('.dc').nth(5).locator('i.on').count() == 2
    assert '1' in wk.locator('.wkh .n').inner_text()
    # дела — по-прежнему тройка важных
    assert pg.locator('.hmydays .wk:not(.work) .dc.today i.on').count() == 0
    # история дня: сделанные рабочие задачи пишутся в S.days
    ev("()=>{save()}"); assert ev("()=>S.days[dayISO()].wdone") == 3
    # вид «30 дней»
    pg.click('.hmydays .hvs-b[data-v=month]'); pg.clock.run_for(200)
    assert pg.locator('.hdm .wk.work .dm-r i').count() == 30 and pg.locator('.hdm .wk.work .dm-r i.n3').count() == 2
    pg.click('.hmydays .hvs-b[data-v=week]'); pg.clock.run_for(200)
    assert pg.locator('.hdm').count() == 0
    # «Сейчас» без таймера: следующая задача крупно и запуск
    nw = pg.locator('.hnow')
    assert 'Зал' in nw.locator('.hn-big').inner_text() and nw.locator('.mins').count() == 1
    nw.locator('.mins').click(); pg.clock.run_for(300)
    assert ev("()=>!!(byId('g').tm&&byId('g').tm.run)")
    # таймер идёт — время в «Сейчас» тикает без перерисовки; час и больше — как в круге: «1:00:00» (12.12, п. 74)
    assert pg.locator('.hnow .hn-t').inner_text() == '1:00:00', pg.locator('.hnow .hn-t').inner_text()
    pg.clock.run_for(65000)
    assert pg.locator('.hnow .hn-t').inner_text() == '58:55', pg.locator('.hnow .hn-t').inner_text()
    # «Тройка дня»: внизу «Сделано сегодня»
    assert 'Сделано сегодня · 3' in pg.inner_text('.hpick .pk-done')
    # календарь: вид «Платежи» из bot-finance
    ev("""()=>{FIN_DOC={day:'2026-12-01',planned:[{day:'2026-12-14',name:'Квартира',amount:'$520'}],subs:[{day:'2026-12-12',name:'Spotify',amount:'$10'}],income:[{day:'2026-12-15',name:'ЗП',amount:'$900'}],accounts:[],pocket:[]};render()}""")
    pg.clock.run_for(200)
    pg.click('.hcal .hvs-b[data-v=pay]'); pg.clock.run_for(200)
    t = pg.inner_text('.hpay')
    assert 'Spotify' in t and 'Квартира' in t and '$520' in t and 'ЗП' not in t and 'NaN' not in t, t
    assert ev("()=>S.home.vw.cal") == 'pay'
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
