# 4.0 · пред- и подзадачи: стрелки между карточками, «+» на стрелке вставляет шаг ровно туда, значок ▴/▾ в задаче сворачивает, на стрелку можно бросить задачу
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=1300, height=1300)).new_page()
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.wait_for_timeout(300)
    ev = pg.evaluate
    ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();FOLD.clear();
      const add=(id,o)=>S.tasks.push(Object.assign(task({name:id,min:10}),{id,type:'дела',where:'today'},o||{}));
      S.tasks=[];add('pre1',{link:'P',rel:'pre'});add('P');add('post1',{link:'P',rel:'post'});add('free');
      UI.view='tasks';UI.sys='дела';UI.env='list';save();render()}""")
    order = lambda: ev("()=>[...document.querySelectorAll('#view .card[data-cid], #view .sgap')].map(e=>e.dataset.cid||'↓')")
    # 4.0: подзадачи — оболочка: задача сверху, шаги идут под ней (бывшая «до» — первый шаг, свои минуты — средний)
    o0 = order(); assert o0[0] == 'P' and o0[2] == 'pre1' and o0[6] == 'post1' and ev("()=>byId('P').box") == 1, o0
    # кружки пустые, у задачи нет кнопок на границах, подписи «N подзадач» нет
    assert pg.locator('.card[data-cid=pre1] .ck').first.inner_text() == '' and pg.locator('.card[data-cid=P] > .plus').count() == 0
    assert 'подзадач' not in pg.inner_text('.card[data-cid=P]')
    # «+» на стрелке между P и post1 → новый шаг встаёт между ними
    g = pg.locator('#view .sgap').nth(2)
    g.hover(); assert g.locator('.sg-p').is_visible() and g.locator('.sg-a').is_hidden()
    g.click(); pg.wait_for_timeout(60); pg.keyboard.type('Между'); pg.keyboard.press('Enter'); pg.wait_for_timeout(60); pg.keyboard.press('Escape')
    ids = ev("()=>S.tasks.filter(t=>t.link==='P').map(t=>[t.name,t.rel])")
    assert ['Между', 'post'] in ids and order()[:9][0] == 'P' and order()[:9][6] == order()[6] and order()[8] == 'post1', (ids, order())
    assert ev("id=>byId(id).name", order()[6]) == 'Между'
    # «+» на верхней стрелке → шаг «до» сразу после pre1
    pg.locator('#view .sgap').first.click(); pg.wait_for_timeout(60); pg.keyboard.type('Тоже до'); pg.keyboard.press('Enter'); pg.wait_for_timeout(60); pg.keyboard.press('Escape')
    assert ev("()=>S.tasks.filter(t=>t.link==='P').map(t=>t.name)")[:2] == ['Тоже до', 'pre1']   # встал первым шагом
    # свернуть и раскрыть значком в задаче
    pg.locator('.card[data-cid=P] .ftog').click()
    assert pg.locator('.card[data-cid=pre1]').count() == 0 and pg.locator('#view .sgap').count() == 0 and 'stack' in pg.get_attribute('.card[data-cid=P]', 'class')
    pg.locator('.card[data-cid=P] .ftog').click()
    assert pg.locator('.card[data-cid=pre1]').count() == 1
    # перетащить отдельную задачу на стрелку — она становится шагом в этом месте
    pg.mouse.move(5, 5); pg.locator('#view .sgap').first.scroll_into_view_if_needed(); pg.wait_for_timeout(100)
    assert pg.evaluate("()=>document.querySelector('.card[data-cid=free]').getBoundingClientRect().bottom<innerHeight"), 'карточка вне экрана'
    s = pg.locator('.card[data-cid=free] .nm').bounding_box()
    pg.mouse.move(s['x'] + 10, s['y'] + 8); pg.mouse.down(); pg.mouse.move(s['x'] + 30, s['y'] - 20, steps=5); pg.wait_for_timeout(150)
    t = pg.locator('#view .sgap').last.bounding_box()   # место стрелки — уже во время перетаскивания
    pg.mouse.move(t['x'] + t['width'] / 2, t['y'] + t['height'] / 2, steps=12); pg.wait_for_timeout(150); pg.mouse.up(); pg.wait_for_timeout(200)
    assert ev("()=>[byId('free').link,byId('free').rel]") == ['P', 'post'], ev("()=>JSON.stringify(byId('free'))")
    assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
