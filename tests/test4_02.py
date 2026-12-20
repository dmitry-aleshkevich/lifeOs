# 4.0 · оболочка: боковая панель с «Главной», правый таймлайн (чужая система серая, масштаб Shift+колесо, ПКМ), одна кнопка «баг/заметка/экспорт», переключатель версий
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();const d=dayISO();
  const add=(id,f,o)=>S.tasks.push(Object.assign(task(Object.assign({name:id},f)),{id,type:'дела',where:'today',due:d},o||{}));
  S.tasks=[];add('a',{min:30,at:'15:00'});add('b',{min:30,at:'15:10'});add('w',{min:60,at:'16:00'},{type:'работа',where:'',due:'',status:'todo'});
  UI.view='tasks';UI.sys='дела';UI.env='list';save();render()}"""
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=1440, height=900)).new_page()
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-02T14:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    pg.evaluate(SEED)
    ev = pg.evaluate
    # боковая панель: слева, сверху «Главная», у пунктов значки
    side = pg.locator('#viewSeg').bounding_box()
    assert side['x'] < 40 and side['width'] < 110 and side['height'] > 700, side
    assert pg.locator('#viewSeg button').first.inner_text() == 'Главная' and pg.locator('#viewSeg button:not(.tbmore) svg').count() == 7
    assert pg.locator('.versw').count() == 0
    # правый таймлайн: свои цветные, рабочие серые; пересечения — рядом
    assert pg.locator('#rail').is_visible()
    assert 'off' in pg.get_attribute('#rail .slot[data-rid=w]', 'class') and 'dela' in pg.get_attribute('#rail .slot[data-rid=a]', 'class')
    ra, rb = pg.locator('#rail .slot[data-rid=a]').bounding_box(), pg.locator('#rail .slot[data-rid=b]').bounding_box()
    assert ra['x'] + ra['width'] <= rb['x'] + 1, (ra, rb)
    ev("()=>{UI.sys='работа';UI.env='kanban';RAIL.kOpen=true;render()}")
    assert 'work' in pg.get_attribute('#rail .slot[data-rid=w]', 'class') and 'off' in pg.get_attribute('#rail .slot[data-rid=a]', 'class')
    # масштаб: Shift + колесо
    px = ev("()=>RAIL.px")
    bb = pg.locator('#rail .rl-b').bounding_box()
    pg.mouse.move(bb['x'] + 100, bb['y'] + 200)
    pg.keyboard.down('Shift'); pg.mouse.wheel(0, -120); pg.keyboard.up('Shift')
    assert ev("()=>RAIL.px") > px
    # ПКМ по задаче — меню задачи; клик раскрывает её прямо в таймлайне
    pg.locator('#rail .card[data-cid=a]').click(button='right', position=dict(x=40, y=8))
    assert pg.locator('.pop button', has_text='Главное сегодня').count() == 1
    pg.keyboard.press('Escape'); pg.mouse.click(700, 5)
    pg.locator('#rail .card[data-cid=a]').click(position=dict(x=60, y=8))
    assert ev("()=>UI.ropen") == 'a' and pg.locator('#rail .panel').count() == 1
    pg.mouse.click(700, 5)
    # колонка есть и на остальных экранах (test4_09)
    for env in ('timeline', 'calendar'):
        ev("e=>{UI.env=e;render()}", env)
        assert pg.locator('#rail').is_visible(), env
    ev("()=>{UI.view='habits';render()}")
    assert pg.locator('#rail').is_hidden()   # 15.12: лента дня — только на Главной, в Делах и Работе
    # одна кнопка: три спрятаны, при наведении видны; «Заметка» открывает окно внизу
    ev("()=>{UI.view='tasks';UI.env='list';render()}")
    op = lambda k: ev("k=>getComputedStyle(document.querySelector('#fab [data-kind='+k+']')).opacity", k)
    assert op('main') == '1' and op('note') == '0'
    pg.hover('#fab .fmain'); pg.wait_for_timeout(250)
    assert op('note') == '1' and op('bug') == '1' and op('exp') == '1'
    pg.click('#fab [data-kind=note]')
    assert pg.locator('.fbpop[data-kind=note]').is_visible()
    fb = pg.locator('.fbpop[data-kind=note]').bounding_box()
    assert fb['y'] + fb['height'] > 800, fb
    assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
