# 4.0 · правый таймлайн как настоящий: перенос из канбана и списка, перемещение, длительность, выделение (Ctrl-клик, рамка), Delete,
# раскрытие, «Убрать время», ПКМ по пустому, масштаб; широкие колонки канбана; кнопка «Свернуть/Показать»
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();FOLD.clear();const d=dayISO();
  S.projects=[{id:'yt',name:'Shorts',color:'blue',type:'работа'}];
  const add=(id,f,o)=>S.tasks.push(Object.assign(task(Object.assign({name:id},f)),{id},o));
  S.tasks=[];add('rec',{min:30},{type:'работа',where:'',project:'yt'});add('voice',{min:30},{type:'работа',where:'',project:'yt'});
  add('fix',{min:15},{type:'работа',where:'',project:'yt',link:'voice',rel:'post'});
  add('call',{min:30,at:'13:00'},{type:'дела',where:'today',due:d});add('mail',{min:30,at:'14:00'},{type:'дела',where:'today',due:d});
  UI.view='tasks';UI.sys='работа';UI.env='kanban';RAIL.kOpen=true;save();render()}"""
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=1440, height=1000)).new_page()
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-02T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v4.wkstat','1');/* ряд статусов Работы: с 15.12 по умолчанию скрыт */localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev(SEED)
    pg.clock.run_for(300)
    # колонки канбана не уже 300
    assert min(c['width'] for c in [pg.locator('.col[data-board=status]:not(.kfold)').nth(i).bounding_box() for i in range(3)]) >= 299
    # кнопка свернуть с подписью, работает в канбане
    tg = pg.locator('.col .card[data-cid=voice] .ftog')
    assert tg.get_attribute('aria-label').startswith('Скрыть') and __import__('re').fullmatch(r'\d+/\d+', tg.inner_text().strip())   # 13.12: на канбане рядом со стрелкой — «сделано/всего» шагов
    tg.click()
    assert pg.locator('#view .card[data-cid=fix]').count() == 0 and pg.locator('#view .card[data-cid=voice] .ftog').get_attribute('aria-label').startswith('Показать')
    pg.locator('#view .card[data-cid=voice] .ftog').click()
    px = lambda: ev("()=>+document.querySelector('#rail .tl').dataset.px")
    h0 = lambda: ev("()=>+document.querySelector('#rail .tl').dataset.h0")
    def y_of(hhmm):
        ev("()=>{const s=document.querySelector('#rail .rl-b');s.scrollTop=0}")
        ev("m=>{const s=document.querySelector('#rail .rl-b'),t=document.querySelector('#rail .tl');s.scrollTop=(m/60-(+t.dataset.h0))*(+t.dataset.px)-200}", hhmm)
        t = pg.locator('#rail .tl').bounding_box()
        return t['y'] + (hhmm / 60 - h0()) * px()
    def drag(frm, x, y):
        pg.mouse.move(frm['x'], frm['y']); pg.mouse.down(); pg.mouse.move(frm['x'] + 20, frm['y'] + 20, steps=4)
        pg.mouse.move(x, y, steps=12); pg.clock.run_for(100); pg.mouse.up(); pg.clock.run_for(200)
    center = lambda sel: (lambda r: dict(x=r['x'] + min(60, r['width'] / 2), y=r['y'] + min(10, r['height'] / 2)))(pg.locator(sel).first.bounding_box())
    rail = pg.locator('#rail').bounding_box()
    # из канбана на таймлайн: время и статус «В работу», на сегодня
    ty = y_of(16 * 60)
    drag(center('#view .card[data-cid=rec] .nm'), rail['x'] + 150, ty + 2)
    assert ev("()=>[byId('rec').at,byId('rec').due,byId('rec').status]") == ['16:00', '2026-12-02', 'todo'], ev("()=>JSON.stringify(byId('rec'))")
    assert pg.locator('#rail .card[data-cid=rec]').count() == 1
    # перемещение внутри таймлайна
    ty = y_of(17 * 60)
    f = pg.locator('#rail .card[data-cid=rec]').bounding_box()
    sc = ev("()=>document.querySelector('#rail .rl-b').scrollTop")
    f = pg.locator('#rail .card[data-cid=rec] .nm').bounding_box()
    t = pg.locator('#rail .tl').bounding_box()
    c = pg.locator('#rail .card[data-cid=rec]').bounding_box()
    drag(dict(x=f['x'] + 20, y=c['y'] + 6), rail['x'] + 150, t['y'] + (17 - h0()) * px() + 6)
    assert ev("()=>byId('rec').at") == '17:00', ev("()=>byId('rec').at")
    # длительность за нижний край
    y_of(17 * 60)
    h = pg.locator('#rail .slot[data-rid=rec] .rs').bounding_box()
    pg.mouse.move(h['x'] + 60, h['y'] + 4); pg.mouse.down(); pg.mouse.move(h['x'] + 60, h['y'] + 4 + px(), steps=6); pg.mouse.up(); pg.clock.run_for(200)
    assert ev("()=>byId('rec').min") == 90, ev("()=>byId('rec').min")
    # выделение: Ctrl-клик и рамка; Delete удаляет, Cmd/Ctrl+Z возвращает
    y_of(13 * 60)
    pg.locator('#rail .card[data-cid=call]').click(modifiers=['Control'], position=dict(x=100, y=8))
    assert ev("()=>SEL.has('call')") and 'sel' in pg.get_attribute('#rail .card[data-cid=call]', 'class')
    pg.keyboard.press('Escape')
    a = pg.locator('#rail .slot[data-rid=call]').bounding_box(); z = pg.locator('#rail .slot[data-rid=mail]').bounding_box()
    bx = pg.locator('#rail .rl-b').bounding_box()['x']
    pg.mouse.move(bx + 10, a['y'] - 12); pg.mouse.down(); pg.mouse.move(z['x'] + z['width'] - 20, z['y'] + z['height'] - 3, steps=10); pg.mouse.up(); pg.clock.run_for(200)
    assert ev("()=>[...SEL].sort()") == ['call', 'mail'], ev("()=>[...SEL]")
    pg.keyboard.press('Delete')
    assert ev("()=>!byId('call')&&!byId('mail')")
    pg.keyboard.press('Control+z'); pg.clock.run_for(200)
    assert ev("()=>!!byId('call')&&!!byId('mail')")
    ev("()=>{SEL.clear();render()}")
    # клик раскрывает задачу прямо в таймлайне, список не трогает
    y_of(13 * 60)
    pg.locator('#rail .card[data-cid=call]').click(position=dict(x=150, y=8))
    assert ev("()=>UI.ropen") == 'call' and pg.locator('#rail .card[data-cid=call] .panel').count() == 1 and ev("()=>UI.open||null") is None
    pg.mouse.click(300, 5); pg.clock.run_for(100)
    assert pg.locator('#rail .panel').count() == 0
    # в узкой колонке первый клик по названию раскрывает, второй — переименование
    y_of(13 * 60)
    pg.locator('#rail .card[data-cid=call] .nm').click()
    assert ev("()=>UI.ropen") == 'call'
    pg.locator('#rail .card[data-cid=call] .nm').click()
    assert ev("()=>UI.ropen") == 'call' and ev("()=>{const a=document.activeElement;return !!a&&!!a.closest('#rail')&&(a.isContentEditable||a.tagName==='INPUT'||a.tagName==='TEXTAREA')}")
    pg.keyboard.press('Escape'); pg.mouse.click(300, 5); pg.clock.run_for(100)
    # «Убрать время»
    y_of(14 * 60)
    c = pg.locator('#rail .card[data-cid=mail]').bounding_box()
    pg.mouse.move(c['x'] + 60, c['y'] + 6); pg.mouse.down(); pg.mouse.move(c['x'] + 60, c['y'] + 40, steps=4)
    off = pg.locator('#rail .rl-off'); assert off.is_visible()
    o = off.bounding_box(); pg.mouse.move(o['x'] + 80, o['y'] + o['height'] / 2, steps=8); pg.mouse.up(); pg.clock.run_for(200)
    assert ev("()=>byId('mail').at") == '' and pg.locator('#rail .card[data-cid=mail]').count() == 0
    # из списка тоже; ПКМ по пустому месту — «Задача на …»; масштаб Shift+колесо
    ev("()=>{UI.sys='дела';UI.env='list';render()}"); pg.clock.run_for(200)
    ty = y_of(15 * 60)
    drag(center('#view .card[data-cid=mail] .nm'), rail['x'] + 150, ty + 2)
    assert ev("()=>byId('mail').at") == '15:00', ev("()=>byId('mail').at")
    ty = y_of(19 * 60)
    pg.mouse.click(rail['x'] + 200, ty + 2, button='right')
    assert pg.locator('.pop button', has_text='Задача на 19:00').count() == 1
    pg.keyboard.press('Escape'); pg.mouse.click(300, 5)
    old = px(); bb = pg.locator('#rail .rl-b').bounding_box()
    pg.mouse.move(bb['x'] + 100, bb['y'] + 200); pg.keyboard.down('Shift'); pg.mouse.wheel(0, -120); pg.keyboard.up('Shift'); pg.clock.run_for(200)
    assert px() > old
    assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
