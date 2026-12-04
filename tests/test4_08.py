# 4.0 · карточка канбана: значки (календарь серый/цветной, чек-лист, описание, пуш), подробности в выпадашке по наведению
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();CKS.clear();const d=dayISO();
  S.projects=[{id:'yt',name:'Shorts',color:'blue',type:'работа'}];S.tasks=[];
  const add=(id,f,o)=>S.tasks.push(Object.assign(task(Object.assign({name:id},f)),{id,type:'работа',where:'',project:'yt'},o||{}));
  add('free',{min:30});add('full',{min:45,at:'15:00',desc:'Крупные планы часов, свет слева',check:[{text:'раз',done:true},{text:'два',done:false}]},{status:'todo',due:d,push:{before:10}});
  add('done',{min:5},{status:'done',done:true,doneAt:Date.now()});
  UI.view='tasks';UI.sys='работа';UI.env='kanban';UI.open=null;UI.dt=null;save();render()}"""
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=1440, height=900)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-02T12:02:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev(SEED); pg.clock.run_for(300)
    card = lambda i: pg.locator('#view .card[data-cid=%s]' % i)
    ind = lambda i, k: card(i).locator('.ind-%s' % k)
    # в покое: у пустой — только серый календарь; у полной — цветной календарь, чек-лист и пуш; превью описания (2 строки) без «ещё», «1/2» на карточке нет
    assert ind('free', 'cal').count() == 1 and 'set' not in ind('free', 'cal').get_attribute('class') and card('free').locator('.ind').count() == 1
    assert 'set' in ind('full', 'cal').get_attribute('class') and card('full').locator('.ind').count() == 3
    assert card('full').locator('.desc.kdesc').count() == 1 and card('full').locator('.cktag').count() == 0 and 'Крупные' in card('full').inner_text()
    col = lambda i: ev("i=>getComputedStyle(document.querySelector('#view .card[data-cid='+i+'] .ind-cal')).color", i)
    assert col('free') != col('full')
    assert card('done').locator('.ind-cal').count() == 0 and pg.locator('.tmore').count() == 0
    # наведение на значки — выпадашка; карточки не двигаются
    y0 = card('free').bounding_box()
    ind('full', 'cal').hover(); pg.clock.run_for(400)
    pop = pg.locator('.tmore')
    t = pop.inner_text()
    assert pop.count() == 1 and 'Перенести' in t and '15:00' in t and '1 из 2' in t and 'Крупные планы' in t and 'за 10 мин' in t and 'На сейчас' not in t, t
    assert card('free').bounding_box() == y0
    r, c = pop.bounding_box(), card('full').bounding_box()
    assert r['y'] >= c['y'] + c['height'] - 1 or r['y'] + r['height'] <= c['y'] + 1, (r, c)
    # курсор переходит в выпадашку — она остаётся; уходит прочь — закрывается
    pg.mouse.move(r['x'] + 40, r['y'] + 20, steps=6); pg.clock.run_for(600); assert pop.count() == 1
    pg.mouse.move(700, 5, steps=6); pg.clock.run_for(600); assert pg.locator('.tmore').count() == 0
    # «Перенести» открывает выбор даты и времени
    ind('full', 'cal').hover(); pg.clock.run_for(400)
    pg.locator('.tmore button', has_text='Перенести').click(); pg.clock.run_for(300)
    assert ev("()=>[UI.open,UI.dt]") == ['full', 'full'] and pg.locator('#view .dtbox').count() == 1 and pg.locator('.tmore').count() == 0
    ev("()=>{UI.open=null;UI.dt=null;render()}")
    # без даты: «На сейчас» ставит сегодня и ближайшие 5 минут, задача уходит «В работу»; Ctrl+Z возвращает
    pg.mouse.move(700, 5); ind('free', 'cal').hover(); pg.clock.run_for(400)
    t = pg.locator('.tmore').inner_text(); assert 'Без даты' in t and 'На сейчас' in t and 'Выбрать' in t and 'Перенести' not in t, t
    pg.locator('.tmore button', has_text='На сейчас').click(); pg.clock.run_for(300)
    assert ev("()=>[byId('free').at,byId('free').due,byId('free').status]") == ['12:05', '2026-12-02', 'todo'], ev("()=>JSON.stringify(byId('free'))")
    assert 'set' in ind('free', 'cal').get_attribute('class')
    pg.keyboard.press('Control+z'); pg.clock.run_for(200); assert ev("()=>!byId('free').at&&!byId('free').due")
    # «Выбрать» открывает тот же выбор
    pg.mouse.move(700, 5); ind('free', 'cal').hover(); pg.clock.run_for(400)
    pg.locator('.tmore button', has_text='Выбрать').click(); pg.clock.run_for(300)
    assert ev("()=>UI.dt") == 'free'
    ev("()=>{UI.open=null;UI.dt=null;render()}")
    # значок чек-листа показывает пункты под карточкой, как раньше «1/2»
    ind('full', 'check').click(); pg.clock.run_for(200)
    assert card('full').locator('.cklist .ckrow').count() == 2
    # в списке всё по-прежнему
    ev("()=>{UI.env='list';render()}"); pg.clock.run_for(200)
    assert pg.locator('#view .ind').count() == 0 and card('full').locator('.desc').count() == 1
    assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
