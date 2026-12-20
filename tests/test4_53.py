# 4.0 (08.12) · канбан Работы: фокус включается и здесь (вне фокуса — бледно, на месте);
# задача долго в колонке — мягкая красная метка «висит N дн ✕», ✕ убирает до смены колонки, в «Проекты» — выключить совсем
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1440, height=900)).new_page()
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-08T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;
      const mk=(id,st,since,min)=>S.tasks.push(Object.assign(task({name:'W '+id,min}),{id,type:'работа',status:st,since}));
      mk('a','doing','2026-11-28',30);mk('b','todo','2026-12-01',30);mk('c','todo','2026-11-20',30);mk('d','wait',undefined,20);
      UI.sys='работа';UI.view='tasks';UI.env='kanban';save();render()}"""); pg.clock.run_for(400)
    # метки: a в процессе 10 дн (>=7), b в ToDo 7 дн (<14), c в ToDo 18 дн, d только что
    assert ev("()=>[...document.querySelectorAll('#view .card.kold')].map(c=>c.dataset.cid).sort()") == ['a', 'c']
    assert 'Висит 10 дней' in pg.locator('#view .card[data-cid=a] .stq').get_attribute('title')
    pg.locator('#view .card[data-cid=a] .stq').click(); pg.clock.run_for(200)
    pg.locator('#view .card[data-cid=a] .oldtag').click(); pg.clock.run_for(300)
    assert pg.locator('#view .card[data-cid=a].kold').count() == 0 and ev("()=>byId('a').kbOff") == '2026-11-28'
    # смена колонки — счёт заново, ✕ забыт
    ev("()=>{byId('a').status='wait';save();render()}"); pg.clock.run_for(200)
    assert ev("()=>[byId('a').kbSt,byId('a').kbAt,byId('a').kbOff]") == ['wait', '2026-12-08', None]
    # выключить метки совсем
    pg.locator('#pbtn').click(); pg.locator('#ppop .pold input').uncheck(); pg.clock.run_for(300)
    assert ev("()=>S.kbOldOff") is True and pg.locator('#view .card.kold').count() == 0
    pg.locator('#ppop .pold input').check(); pg.clock.run_for(300)
    assert pg.locator('#view .card[data-cid=c].kold').count() == 1
    pg.keyboard.press('Escape')
    # фокус на канбане
    fb = pg.locator('#fbtn')
    assert fb.is_visible()
    ev("()=>{F.preset='n3';}")
    fb.click(); pg.clock.run_for(300)
    ids = ev("()=>F.ids['работа']")
    assert ids == ['b', 'c'], ids   # очередь Работы: «В процессе» и «В работу» (a и d в «Жду»)
    dim = ev("()=>[...document.querySelectorAll('#view .kb .card.fdim')].map(c=>c.dataset.cid)")
    assert sorted(dim) == ['a', 'd'], dim
    fb.click(); pg.clock.run_for(300)
    assert pg.locator('#view .card.fdim').count() == 0
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
