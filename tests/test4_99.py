# 4.0 · 14.12 (OPEN п. 102) · вечер, шаг «Завтра»: карточки, меню, галочка, перетаскивание, «→ завтра», новая задача из окошка тройки
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';const d=dayISO();
  const T=(id,name,o)=>{const t=task({name,min:30},Object.assign({type:'дела',where:'today'},o||{}));t.id=id;S.tasks.push(t)};
  T('a','Пакеты в байк');T('b','Покрасить байк');T('c','Монтаж',{type:'работа',status:'todo',where:'',due:d});T('e','Уже на завтра',{where:'tomorrow'});T('f','Из бэклога',{where:'backlog'});
  UI.view='home';UI.eveView=true;UI.eveStep='tom';save();render()}"""
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1600, height=1100)).new_page()
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-14T21:30:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(500)
    ev = pg.evaluate; run = lambda: pg.clock.run_for(200)
    ev(SEED); run()
    pg.click('.ecl-fold'); run()
    assert ev("()=>localStorage.getItem('lifeos.v4.eclmiss')") == '1'
    card = lambda i: '.ecl .card[data-cid=%s]' % i
    pg.click(card('a') + ' .ecl-tom'); run(); assert ev("()=>byId('a').where") == 'tomorrow'
    pg.click(card('e') + ' .ck'); run(); assert ev("()=>byId('e').done")
    pg.click(card('a') + ' .txt .meta, ' + card('a'), button='right', position=dict(x=200, y=8)); run()
    t = pg.locator('.pop').inner_text(); assert 'Главное завтра' in t and 'Убрать из планов' in t, t
    pg.locator('.pop button', has_text='Убрать из планов').click(); run(); assert ev("()=>byId('a').where") == 'backlog'
    pg.drag_and_drop(card('b'), '.ecl-slot[data-slot="0"]'); run()
    assert ev("()=>byId('b').pick.star&&byId('b').pick.day") == '2026-12-15'
    pg.click('.ecl-slot[data-slot="1"]'); run()
    assert pg.locator('.ecl-opt[data-id=f]').count() == 1 and pg.locator('.ecl-opt[data-id=c]').count() == 1
    pg.fill('.ecl-pick input', 'Купить краску'); pg.press('.ecl-pick input', 'Enter'); run()
    assert ev("()=>S.tasks.find(t=>t.name==='Купить краску').pick.day") == '2026-12-15' and pg.locator('.ecl-pick').count() == 0
    pg.click('.ecl-slot[data-slot="2"]'); run(); pg.mouse.click(5, 600); run(); assert pg.locator('.ecl-pick').count() == 0
    br.close()
print("ERRORS:", errs)
