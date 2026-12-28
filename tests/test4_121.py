# 29.12 · «Не курю» на любом экране (features/smchip.js): серый значок ждёт кнопку, потом кольцо до ближайшей отметки, карточка сама и один раз, «скрыть на время», место на Mac и на телефоне
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;smokeAdd();(d=>{if(!d.log.some(x=>x.id==='q0'))d.log.push({id:'q0',k:'quit',ts:+new Date('2026-12-28T04:00')})})(smokeOf().d);UI.view='tasks';save();render()}"""
INFO = "()=>{const x=skcInfo(NOW());return x&&[x.k,x.t,x.title]}"
RECT = "(s)=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]}"
cross = lambda a, b: a and b and a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


def open_app(br, w, h, mobile, t="2026-12-28T01:10:00"):
    cx = br.new_context(viewport=dict(width=w, height=h), is_mobile=mobile, has_touch=mobile)
    pg = cx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time=t)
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
    ev("()=>{smokeAdd();save();render()}"); pg.clock.run_for(1200)
    assert ev(INFO) == ['wait', 'готов?', 'Готов бросить?'] and pg.inner_text('#skc .skc-v') == 'готов?' and not pg.locator('#skn').count()       # ждёт молча
    # одна кнопка в панели; нажал — значок ожил с этой минуты; отменил — снова ждёт
    pg.click('#skc'); pg.clock.run_for(500); assert pg.locator('#skpop .sk-btn').all_inner_texts() == ['Хочу бросить курить'] and 'Скрыть' in pg.inner_text('#skpop')
    pg.click('#skpop >> text=Хочу бросить курить'); pg.clock.run_for(1200); assert ev(INFO) == ['zero', '0 мин', 'Не курю · 0 мин'] and 'Ложись: ночь пройдёт сама' in pg.inner_text('#skpop'), pg.inner_text('#skpop')
    pg.click('#skpop >> text=Отменить последнюю отметку'); pg.clock.run_for(1200); assert ev(INFO)[0] == 'wait' and not pg.locator('#skn').count()
    pg.keyboard.press('Escape'); pg.clock.run_for(300)
    # место: под значками левой полосы, не на меню «Баг / Идея» внизу
    last = ev("()=>{const b=[...document.querySelectorAll('#viewSeg button')].filter(x=>x.offsetParent).pop().getBoundingClientRect();return b.bottom}")
    chip, fab = ev(RECT, '#skc'), ev(RECT, '.fab')
    assert chip[1] > last and chip[0] < 100 and not cross(chip, fab), (chip, fab, last)
    # начал в 04:00: утром карточка про жвачку — сама и один раз
    pg.clock.fast_forward(570 * 60000); pg.clock.run_for(1500); ev(SEED); pg.clock.run_for(1200)
    assert ev(INFO) == ['zero', '6 ч', 'Не курю · 6 ч 40 мин'] and pg.inner_text('#skc .skc-v') == '6 ч' and 'кислорода' in ev("()=>skc.title"), ev(INFO)
    pg.wait_for_timeout(900); assert ev("()=>parseFloat(getComputedStyle(document.querySelector('#skc .pr')).strokeDasharray)") == 83      # кольцо наполнено на долю пути
    assert pg.locator('#skn').is_visible() and pg.inner_text('#skn').split('\n')[0] == 'Начни утро со жвачки'
    ev("()=>{UI.view='home';render()}"); done = ev("()=>{const b=[...document.querySelectorAll('#view button')].find(x=>x.textContent.trim()==='Сделано');if(!b)return null;const r=b.getBoundingClientRect();return[r.left,r.top,r.right,r.bottom]}"); ev("()=>{UI.view='tasks';render()}")
    c = ev(RECT, '#skn'); assert c[3] <= 900 - 80 and c[1] > 600 and not cross(c, done) and not cross(c, ev(RECT, '.fab')), (c, done)      # внизу слева: «Сделано» и чат не закрывает
    pg.click('#skn >> text=Взял жвачку'); pg.clock.run_for(800)
    assert ev("()=>smokeOf().d.log.map(x=>x.k)") == ['quit', 'gum'] and not pg.locator('#skn').count()
    # через 1,5 часа — «Пора жвачку»; крестик — не отметка, второй раз та же карточка не приходит
    pg.clock.fast_forward(91 * 60000); pg.clock.run_for(1500)
    assert ev(INFO)[0] == 'gum' and pg.inner_text('#skn').split('\n')[0] == 'Пора жвачку'
    pg.click('#skn .skn-x'); pg.clock.run_for(600); pg.clock.fast_forward(6 * 60000); pg.clock.run_for(1500)
    # следом — отметка «8 часов» (12:00): сначала дело, потом поздравление; сама уходит через минуту
    assert pg.inner_text('#skn').split('\n')[:2] == ['8 часов без сигарет', 'Кислорода в крови больше'], pg.inner_text('#skn')
    pg.clock.run_for(61000)
    assert not pg.locator('#skn').count() and ev("()=>smokeOf().d.log.length") == 2 and ev(INFO)[0] == 'gum'
    # 16:00 — отметка пути: без кнопок, сама уходит через минуту
    pg.clock.fast_forward(225 * 60000); pg.clock.run_for(1500)
    assert pg.inner_text('#skn').split('\n')[:2] == ['12 часов без сигарет', 'Угарный газ в норме'] and pg.locator('#skn .lv-b').count() == 0, pg.inner_text('#skn')
    pg.clock.run_for(61000); assert not pg.locator('#skn').count()
    # на «Дне» панель видна целиком — про жвачку карточки нет: она уже в панели
    ev("()=>{UI.view='home';render()}"); pg.clock.fast_forward(6 * 60000); pg.clock.run_for(1500)
    assert ev("()=>{const r=document.querySelector('#view .sk-host').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight}") and not pg.locator('#skn').count()
    ev("()=>{UI.view='tasks';render()}"); pg.clock.run_for(1500); assert pg.locator('#skn').is_visible()
    ev("()=>{UI.view='home';render()}"); pg.clock.run_for(1500); assert not pg.locator('#skn').count()      # перешёл на «День» — карточка ушла
    # панель у значка: в экране, с «Скрыть»; в тягу — ничего лишнего
    pg.click('#skc'); pg.clock.run_for(500)
    pop = ev(RECT, '#skpop'); assert pop and pop[3] <= 900 and pop[1] >= 0 and 'Скрыть' in pg.inner_text('#skpop'), pop
    pg.click('#skpop >> text=Потянуло'); pg.clock.run_for(1200); assert 'Скрыть' not in pg.inner_text('#skpop') and ev(INFO)[0] == 'crave' and ev("()=>skc.dataset.k") == 'crave'
    pg.click('#skpop >> text=Закурил'); pg.clock.run_for(1200); assert ev("()=>smN(smokeOf(),dayISO())") == 1 and ev(INFO) == ['wait', 'готов?', 'Готов бросить?'] and 'Бывает' in pg.inner_text('#skpop'), ev(INFO)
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
    assert not errs, errs
    # ---------- телефон ----------
    pg, errs = open_app(br, 390, 844, True, "2026-12-28T10:40:00"); ev = pg.evaluate
    ev(SEED); pg.clock.run_for(1500)
    chip, bar, add = ev(RECT, '#skc'), ev(RECT, '#viewSeg'), ev(RECT, '#addfab')
    assert chip[3] <= bar[1] and chip[2] < add[0] and chip[0] >= 0, (chip, bar, add)     # над меню, левее «＋»
    assert pg.locator('#skc .skc-tx b').is_visible() and pg.inner_text('#skc .skc-tx b') == 'Не курю · 6 ч 40 мин'
    assert ev("()=>parseFloat(getComputedStyle(document.body).paddingBottom)") >= 142   # низ ленты не прячется под значком
    pg.click('#skc'); pg.clock.run_for(500)
    pop = ev(RECT, '#skpop'); assert pop[0] >= 0 and pop[2] <= 390 and pop[3] <= chip[1] + 1 and not pg.locator('#skn').count(), (pop, chip)
    assert ev("()=>new Set([...document.querySelectorAll('#skpop .sk-btn')].map(b=>Math.round(b.getBoundingClientRect().top))).size") == 1       # три кнопки в один ряд
    pg.click('#skpop .sk-btn >> text=Жвачка'); pg.clock.run_for(800)
    assert 'Жвачка до 11:1' in pg.inner_text('#skpop') and ev("()=>document.documentElement.scrollWidth") <= 390
    ev("()=>{skcClose();UI.view='prog';UI.progId='smoke';render()}"); pg.clock.run_for(500); assert ev("()=>document.documentElement.scrollWidth") <= 390
    print("ERRORS:", errs)
    assert not errs, errs
    br.close()
