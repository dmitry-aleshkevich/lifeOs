# 4.0 · «Неделя»: семь колонок по часам, сток справа, перенос из стока на день и час, возврат в сток, длительность, «Спланировать сток»
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.tasks=[];
  const t=(id,f,o)=>S.tasks.push(Object.assign(task(Object.assign({name:id},f)),Object.assign({id,type:'дела',where:'',due:''},o||{})));
  t('Зал',{min:60,at:'10:00'},{due:'2026-12-02'});t('Созвон',{min:30,at:'11:00'},{type:'работа',status:'todo',due:'2026-12-03'});
  t('Вода',{min:10},{where:'today'});t('Почта',{min:20},{where:'today'});t('Ролик',{min:90},{type:'работа',status:'todo'});t('Байк',{min:5},{due:'2026-12-05'});
  t('Давно',{min:15},{where:'backlog'});
  UI.view='tasks';UI.sys='дела';UI.env='week';save();render()}"""
def drag(pg, a, b):
    pg.mouse.move(*a); pg.mouse.down(); pg.mouse.move(a[0] + 12, a[1] + 12, steps=3); pg.mouse.move(*b, steps=8); pg.mouse.up()
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1700, height=1000)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-02T08:30:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev(SEED); pg.clock.run_for(300)
    assert pg.locator('#envSeg [data-env=week]').count() == 1 and pg.locator('#envSeg [data-env=timeline]').count() == 0
    # семь колонок, понедельник 30.11 — воскресенье 6.12, сегодня подсвечено, правой колонки дня нет
    assert pg.locator('.wkc').count() == 7 and pg.locator('.wkday').count() == 7 and pg.locator('#rail').is_hidden()
    assert ev("()=>[...document.querySelectorAll('.wkc')].map(c=>c.dataset.date)[0]") == '2026-11-30' and pg.locator('.wkday.today').get_attribute('data-date') == '2026-12-02'
    assert pg.locator('.wkc[data-date="2026-12-02"] .slot[data-rid=Зал]').count() == 1
    assert 'off' in pg.get_attribute('.wkc[data-date="2026-12-03"] .slot[data-rid=Созвон]', 'class')   # рабочее в Делах серое
    assert 'Зал' in ev("()=>document.querySelector('.wkday.today small').textContent+''") or '1' in pg.locator('.wkday.today small').inner_text()
    # сток: без времени, с датой на этой неделе; бэклог скрыт
    st = ev("()=>[...document.querySelectorAll('.wkstore .card')].map(c=>c.dataset.cid)")
    assert set(st) == {'Вода', 'Почта', 'Байк'}, st   # в Делах — только Дела
    ev("()=>{UI.sys='работа';render()}"); assert set(ev("()=>[...document.querySelectorAll('.wkstore .card')].map(c=>c.dataset.cid)")) == {'Ролик'}
    ev("()=>{UI.sys='дела';render()}")
    assert ev("()=>[+document.querySelector('.wkbody').dataset.h0,+document.querySelector('.wkbody').dataset.h1]") == [9, 28]
    px0 = ev("()=>WK.px"); pg.click('#wkzi'); assert ev("()=>WK.px") > px0; pg.click('#wkzo')
    # подзадачи: под родителем в стоке, можно скрыть и раскрыть
    ev("()=>{S.tasks.push(Object.assign(task({name:'Шаг',min:5}),{id:'Шаг',type:'дела',where:'today',link:'Вода',rel:'post'}));render()}")
    assert ev("()=>[...document.querySelectorAll('.wkstore .card')].map(c=>c.dataset.cid)").index('Шаг') == ev("()=>[...document.querySelectorAll('.wkstore .card')].map(c=>c.dataset.cid)").index('Вода') + 2   # 4.0: между ними свой шаг оболочки
    pg.locator('.wkstore .card[data-cid=Вода] .ftog').click(); pg.clock.run_for(100)
    assert pg.locator('.wkstore .card[data-cid=Шаг]').count() == 0
    pg.locator('.wkstore .card[data-cid=Вода] .ftog').click(); pg.clock.run_for(100)
    assert pg.locator('.wkstore .card[data-cid=Шаг]').count() == 1
    ev("()=>{S.tasks=S.tasks.filter(x=>x.id!=='Шаг');render()}")
    pg.click('#wkall'); st = ev("()=>[...document.querySelectorAll('.wkstore .card')].map(c=>c.dataset.cid)"); assert 'Давно' in st
    pg.click('#wkall')
    # из стока на четверг ~12:00
    col = pg.locator('.wkc[data-date="2026-12-03"]').bounding_box(); body = ev("()=>({h0:+document.querySelector('.wkbody').dataset.h0,px:+document.querySelector('.wkbody').dataset.px})")
    y = col['y'] + (12 - body['h0']) * body['px'] + 3
    c = pg.locator('.wkstore .card[data-cid=Вода]').bounding_box()
    drag(pg, (c['x'] + 60, c['y'] + 14), (col['x'] + col['width'] / 2, y)); pg.clock.run_for(300)
    r = ev("()=>{const t=byId('Вода');return [t.at,t.due,t.where]}")
    assert r[0] in ('12:00', '11:45', '12:15') and r[1] == '2026-12-03', r
    assert pg.locator('.wkc[data-date="2026-12-03"] .slot[data-rid=Вода]').count() == 1 and pg.locator('.wkstore .card[data-cid=Вода]').count() == 0
    # рабочая задача: статус остаётся рабочим, ставится дата
    ev("()=>{UI.sys='работа';render()}")
    c = pg.locator('.wkstore .card[data-cid=Ролик]').bounding_box(); col = pg.locator('.wkc[data-date="2026-12-04"]').bounding_box()
    drag(pg, (c['x'] + 60, c['y'] + 14), (col['x'] + col['width'] / 2, col['y'] + (14 - body['h0']) * body['px']))
    assert ev("()=>{const t=byId('Ролик');return [t.due,t.status,!!t.at]}") == ['2026-12-04', 'todo', True]
    ev("()=>{UI.sys='дела';render()}")
    # блок переносится между днями; назад в сток — время снимается
    s = pg.locator('.slot[data-rid=Вода] .card').bounding_box(); col = pg.locator('.wkc[data-date="2026-12-01"]').bounding_box()
    drag(pg, (s['x'] + 30, s['y'] + 8), (col['x'] + col['width'] / 2, col['y'] + (15 - body['h0']) * body['px']))
    assert ev("()=>byId('Вода').due") == '2026-12-01'
    s = pg.locator('.slot[data-rid=Вода] .card').bounding_box(); stb = pg.locator('.wkstore').bounding_box()
    drag(pg, (s['x'] + 30, s['y'] + 8), (stb['x'] + 80, stb['y'] + 120))
    assert ev("()=>byId('Вода').at") == '' and pg.locator('.wkstore .card[data-cid=Вода]').count() == 1
    # длительность за нижний край
    h = pg.locator('.slot[data-rid=Зал] .rs').bounding_box()
    pg.mouse.move(h['x'] + h['width'] / 2, h['y'] + 4); pg.mouse.down(); pg.mouse.move(h['x'] + h['width'] / 2, h['y'] + 4 + body['px'], steps=5); pg.mouse.up()
    assert ev("()=>byId('Зал').min") == 120
    # «Спланировать сток»: задачи с длительностью встают в окна 09–19, Работа не на выходные, занятое не трогают
    ev("()=>{byId('Вода').at='';byId('Байк').due='2026-12-05'}"); pg.clock.run_for(200); pg.click('#wkplan'); pg.clock.run_for(300)
    plan = ev("()=>['Вода','Почта','Байк'].map(id=>{const t=byId(id);return [id,t.at,t.due]})")
    assert all(x[1] for x in plan), plan
    assert all(('09:00' <= x[1] <= '19:00') for x in plan), plan
    assert ev("()=>{const t=byId('Ролик');return ![0,6].includes(new Date(t.due+'T12:00').getDay())}")
    assert pg.locator('#note2').count() == 1
    # навигация по неделям, масштаб
    pg.click('#wknext'); assert ev("()=>document.querySelector('.wkc').dataset.date") == '2026-12-07'
    pg.click('#wktoday'); assert ev("()=>document.querySelector('.wkc').dataset.date") == '2026-11-30'
    assert ev("()=>document.documentElement.scrollWidth<=innerWidth+1")
    # Cmd+Z возвращает расстановку
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
