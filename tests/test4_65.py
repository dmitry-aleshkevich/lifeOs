# 29.12 · «Не курю» на телефоне (/smoke/): вход, ждёт кнопку, старт, отметка, без сети — хранится и уходит позже, свой документ smoke-phone, копия расчёта совпадает с исходником
import json
from playwright.sync_api import sync_playwright
from paths import URL, ROOT
src = (ROOT / 'v4/src/features/smoke-core.js').read_text('utf8'); assert (ROOT / 'smoke/core.js').read_text('utf8').endswith(src), 'запусти build_v4.py'
css = (ROOT / 'v4/src/css/smoke.css').read_text('utf8'); assert (ROOT / 'smoke/panel.css').read_text('utf8').endswith(css), 'запусти build_v4.py'
fake = (ROOT / 'fake_sb.js').read_text('utf8')
with sync_playwright() as p:
    br = p.chromium.launch()
    cx = br.new_context(viewport=dict(width=390, height=844), has_touch=True)
    cx.route("**/cdn.jsdelivr.net/**", lambda r: r.fulfill(body=fake, content_type="text/javascript"))
    pg = cx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-29T10:40:00")
    # документ ещё от прошлой версии (v3, ноль 1 января): телефон ждёт кнопку
    db = {"bot-smoke": {"schema": 1, "v2": {"v3": 1, "quit": "2027-01-01", "base": 0, "plans": {"кофе": "мой план"}, "ev": [{"id": "a1", "ts": 1, "day": "2026-12-17"}], "adj": {"2026-12-17": 19}, "ok": {}, "ses": [], "log": [], "seen": {}}}}
    pg.add_init_script("localStorage.getItem('__fakedb')||localStorage.setItem('__fakedb',%s)" % json.dumps(json.dumps(db)))
    pg.goto(URL + "/smoke/index.html"); pg.clock.run_for(500)
    ev = pg.evaluate; t = lambda: pg.inner_text('#panel')
    assert pg.title() == 'Не курю' and json.loads((ROOT / 'smoke/manifest.json').read_text('utf8'))['short_name'] == 'Не курю'
    pg.fill('#email', 'a@b.c'); pg.fill('#password', 'x'); pg.click('#login button'); pg.clock.run_for(800)
    assert pg.locator('#gate').is_hidden() and t().startswith('Готов?') and pg.locator('#panel .sk-btn').all_inner_texts() == ['Хочу бросить курить'] and ev("()=>document.documentElement.scrollWidth<=innerWidth"), t()
    tap = lambda x: (pg.locator('#panel').get_by_text(x, exact=True).click(), pg.clock.run_for(900))
    phone = lambda: ev("()=>(JSON.parse(localStorage.__fakedb)['smoke-phone']||{events:[]}).events.map(e=>e.k)")
    tap('Хочу бросить курить'); assert 'Пройдись, потом жвачка' in t() and pg.locator('#panel .sk-big').inner_text().startswith('0:0') and phone() == ['quit'], (phone(), t())
    # три кнопки в один ряд, ничего не вылезает
    assert ev("()=>new Set([...document.querySelectorAll('#panel .sk-btn')].map(b=>Math.round(b.getBoundingClientRect().top))).size") == 1 and ev("()=>document.documentElement.scrollWidth<=innerWidth")
    tap('Жвачка'); assert 'Жвачка до 11:1' in t() and phone() == ['quit', 'gum'], (phone(), t())
    assert ev("()=>Object.keys(window.__db)") == ['bot-smoke', 'smoke-phone']      # чужие документы не пишет
    # без сети: хранится в телефоне, переживает перезапуск, потом уходит
    ev("()=>Object.defineProperty(navigator,'onLine',{get:()=>!window.__offline,configurable:true})"); ev("()=>{window.__offline=1}")
    tap('Закурил'); assert phone() == ['quit', 'gum'] and 'сохранены в телефоне' in pg.inner_text('#status') and 'Бывает' in t(), (phone(), pg.inner_text('#status'))
    pg.reload(); pg.clock.run_for(900)
    assert 'Бывает' in t() and phone() == ['quit', 'gum', 'smoke'] and ev("()=>document.documentElement.scrollWidth<=innerWidth")
    tap('кофе'); assert 'Если снова кофе: мой план' in t() and phone()[-1] == 'why'
    # снова бросил; тяга
    tap('Хочу бросить курить'); assert phone()[-1] == 'quit' and 'первый день' in t(), t()
    tap('Потянуло'); assert 'Жвачку в рот' in t() and pg.locator('#panel .sk-big').inner_text() in ('5:00', '4:59'); tap('Отпустило'); assert phone()[-1] == 'crave'
    tap('Отменить последнюю отметку'); assert phone()[-1] == 'del' and 'Бывает' in t(), t()
    # LifeOS взял события и убрал сигарету у себя — телефон не возвращает её и считает от нажатия, которое прислал LifeOS
    ev("()=>{const b=window.__db['bot-smoke'].v2;window.__db['smoke-phone'].events.forEach(e=>b.seen[e.id]=e.at);b.log=[{id:'a9',k:'quit',ts:+new Date('2026-12-28T21:35')}];window.__save();return sync()}"); pg.clock.run_for(1200)
    assert ev("()=>skN(d,'2026-12-29')") == 0 and t().startswith('Не курю') and '13:0' in t(), t()
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
