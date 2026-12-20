# 21.12 · «Курение» на любом экране (features/smchip.js): значок с кольцом, напоминание один раз на шаг, «скрыть на время», место на Mac и на телефоне
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;smokeAdd();const d=smD(smokeOf());
  for(let x='2026-12-17';x<'2026-12-23';x=addDays(x,1))d.ok[x]=1;UI.view='tasks';save();render()}"""
INFO = "()=>{const x=skcInfo(NOW());return x&&[x.k,x.t,x.title]}"
RECT = "(s)=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]}"
cross = lambda a, b: a and b and a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


def open_app(br, w, h, mobile):
    cx = br.new_context(viewport=dict(width=w, height=h), is_mobile=mobile, has_touch=mobile)
    pg = cx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-23T09:00:00")
    pg.add_init_script("localStorage.getItem('lifeos.v1')||localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800)
    return pg, errs


with sync_playwright() as p:
    br = p.chromium.launch()
    # ---------- Mac ----------
    pg, errs = open_app(br, 1440, 900, False); ev = pg.evaluate
    assert ev("()=>!!smokeOf()&&!!document.getElementById('skc')")         # программа заводится сама (smAuto) — значок есть
    ev("()=>{S.programs=S.programs.filter(p=>p.kind!=='smoke');save();render()}"); pg.clock.run_for(1200)
    assert ev("()=>!document.getElementById('skc')")                       # программы нет — значка нет
    ev(SEED); pg.clock.run_for(1200)
    assert ev(INFO)[0] == 'wake' and ev("()=>skc.dataset.k") == 'wake'
    ev("()=>smAct(smokeOf(),'wake')"); pg.clock.run_for(1200)
    assert ev(INFO) == ['wait', '30 мин', 'Сигарета через 30 мин'] and pg.inner_text('#skc .skc-v') == '30 мин'
    assert 'Сигарета через 30 мин' in ev("()=>skc.title")
    # место: под значками левой полосы, не на меню «Баг / Идея» внизу
    last = ev("()=>{const b=[...document.querySelectorAll('#viewSeg button')].filter(x=>x.offsetParent).pop().getBoundingClientRect();return b.bottom}")
    chip, fab = ev(RECT, '#skc'), ev(RECT, '.fab')
    assert chip[1] > last and chip[0] < 100 and not cross(chip, fab), (chip, fab, last)
    # подошло время: кружок «можно», карточка один раз
    pg.clock.fast_forward(30 * 60000); pg.clock.run_for(1500)
    assert ev(INFO)[0] == 'go' and pg.locator('#skn').is_visible() and 'Можно курить' in pg.inner_text('#skn')
    pg.click('#skn >> text=Покурил'); pg.clock.run_for(800)
    assert ev("()=>smN(smokeOf(),dayISO())") == 1 and not pg.locator('#skn').count() and ev(INFO)[0] == 'wait'
    pg.clock.run_for(3000); assert not pg.locator('#skn').count()        # тот же шаг второй раз не напоминает
    # закрыть карточку крестиком — не отметка
    pg.clock.fast_forward(80 * 60000); pg.clock.run_for(1500)
    assert pg.locator('#skn').is_visible(); pg.click('#skn .skn-x'); pg.clock.run_for(600)
    assert not pg.locator('#skn').count() and ev("()=>smN(smokeOf(),dayISO())") == 1 and ev(INFO)[0] == 'go'
    pg.clock.run_for(3000); assert not pg.locator('#skn').count()
    # на «Дне» панель курения видна целиком — карточки нет, но кружок «можно»
    ev("()=>{localStorage.removeItem('lifeos.v4.smsaid');UI.view='home';render()}"); pg.clock.run_for(1500)
    assert ev("()=>{const r=document.querySelector('#view .sk-host').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight}") and not pg.locator('#skn').count()
    assert ev("()=>skc.dataset.k") == 'go'
    # панель у значка: в экране, с «Скрыть»; кнопка панели работает
    pg.click('#skc'); pg.clock.run_for(500)
    pop = ev(RECT, '#skpop'); assert pop and pop[3] <= 900 and pop[1] >= 0 and 'Скрыть' in pg.inner_text('#skpop'), pop
    pg.click('#skpop >> text=Покурил'); pg.clock.run_for(800); assert ev("()=>smN(smokeOf(),dayISO())") == 2
    # скрыть на 1 час: значка нет нигде, в виджете — «Показать», окошко на Mac узнаёт из bot-smoke
    if not pg.locator('#skpop').count(): pg.click('#skc'); pg.clock.run_for(500)
    pg.click('#skpop >> text=на 1 ч'); pg.clock.run_for(800)
    assert not pg.locator('#skc').count() and ev("()=>S.smHide-NOW()") > 59 * 60000 and ev("()=>smBotDoc().hide") == ev("()=>S.smHide")
    assert ev("()=>document.body.classList.contains('skc-on')") is False
    assert pg.locator('.skc-back').is_visible() and 'Значок скрыт до' in pg.inner_text('.skc-back')
    pg.clock.fast_forward(61 * 60000); pg.clock.run_for(1500)
    assert pg.locator('#skc').count() and not pg.locator('.skc-back').count()          # час прошёл — снова виден
    # «до утра» — до 04:00 следующего дня; «Показать» возвращает сразу
    pg.click('#skc'); pg.clock.run_for(500); pg.click('#skpop >> text=до утра'); pg.clock.run_for(800)
    assert ev("()=>new Date(S.smHide).toISOString()") == ev("()=>{const d=new Date(NOW());d.setDate(d.getDate()+1);d.setHours(4,0,0,0);return d.toISOString()}")
    pg.click('.skc-back >> text=Показать'); pg.clock.run_for(800)
    assert ev("()=>S.smHide") == 0 and pg.locator('#skc').count()
    # замер (до плана): значок показывает счёт, напоминаний нет
    assert ev("()=>{const x=skcInfo(new Date('2026-12-21T12:00:00').getTime());return x.k}") == 'm'
    assert not errs, errs
    # ---------- телефон ----------
    pg, errs = open_app(br, 390, 844, True); ev = pg.evaluate
    ev(SEED); ev("()=>smAct(smokeOf(),'wake')"); pg.clock.run_for(1500)
    chip, bar, add = ev(RECT, '#skc'), ev(RECT, '#viewSeg'), ev(RECT, '#addfab')
    assert chip[3] <= bar[1] and chip[2] < add[0] and chip[0] >= 0, (chip, bar, add)     # над меню, левее «＋»
    assert pg.locator('#skc .skc-tx b').is_visible() and pg.inner_text('#skc .skc-tx b') == 'Сигарета через 30 мин'
    assert ev("()=>parseFloat(getComputedStyle(document.body).paddingBottom)") >= 142   # низ ленты не прячется под значком
    pg.click('#skc'); pg.clock.run_for(500)
    pop = ev(RECT, '#skpop'); assert pop[0] >= 0 and pop[2] <= 390 and pop[3] <= chip[1] + 1, (pop, chip)
    pg.click('#skpop >> text=Взял жвачку'); pg.clock.run_for(800)
    assert ev(INFO)[0] == 'chew' and ev("()=>skc.dataset.k") == 'chew'
    assert ev("()=>document.documentElement.scrollWidth") <= 390
    print("ERRORS:", errs)
    assert not errs, errs
    br.close()
