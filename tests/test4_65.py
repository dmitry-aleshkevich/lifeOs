# 17.12 · «Курение» на телефоне (/smoke/): вход, отметка, без сети — хранится и уходит позже, свой документ smoke-phone, копия расчёта совпадает с исходником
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
    pg.clock.install(time="2026-12-26T08:00:00")
    db = {"bot-smoke": {"schema": 1, "v2": {"quit": "2026-12-26", "base": 0, "plans": {"кофе": "мой план"}, "ev": [{"id": "a1", "ts": 1, "day": "2026-12-17"}], "adj": {"2026-12-17": 19}, "ok": {"2026-12-%d" % i: 1 for i in range(18, 26)}, "ses": [], "log": [], "seen": {}}}}
    pg.add_init_script("localStorage.getItem('__fakedb')||localStorage.setItem('__fakedb',%s)" % json.dumps(json.dumps(db)))
    pg.goto(URL + "/smoke/index.html"); pg.clock.run_for(500)
    ev = pg.evaluate
    pg.fill('#email', 'a@b.c'); pg.fill('#password', 'x'); pg.click('#login button'); pg.clock.run_for(800)
    assert pg.locator('#gate').is_hidden() and 'Доброе утро' in pg.inner_text('#panel'), pg.inner_text('#panel')
    tap = lambda t: (pg.locator('#panel').get_by_text(t, exact=True).click(), pg.clock.run_for(900))
    phone = lambda: ev("()=>(JSON.parse(localStorage.__fakedb)['smoke-phone']||{events:[]}).events.map(e=>e.k)")
    tap('Проснулся'); assert 'Сигарета в 08:30' in pg.inner_text('#panel') and phone() == ['wake'], phone()
    tap('Покурил'); assert 'сначала жвачка в' in pg.inner_text('#panel') and phone() == ['wake', 'smoke'], (phone(), pg.inner_text('#panel'))
    assert ev("()=>Object.keys(window.__db)") == ['bot-smoke', 'smoke-phone']      # чужие документы не пишет
    # без сети: хранится в телефоне, переживает перезапуск, потом уходит
    ev("()=>Object.defineProperty(navigator,'onLine',{get:()=>!window.__offline,configurable:true})"); ev("()=>{window.__offline=1}")
    tap('Взял жвачку'); assert phone() == ['wake', 'smoke'] and 'сохранены в телефоне' in pg.inner_text('#status'), (phone(), pg.inner_text('#status'))
    pg.reload(); pg.clock.run_for(900)
    assert 'Жуй медленно' in pg.inner_text('#panel') and phone() == ['wake', 'smoke', 'gum']
    tap('Закончил'); tap('Хочу раньше'); tap('кофе'); assert 'мой план' in pg.inner_text('#panel')
    assert ev("()=>document.documentElement.scrollWidth<=innerWidth")
    tap('Отпустило')
    tap('Отменить последнюю отметку'); assert phone()[-1] == 'del'
    # LifeOS взял события и убрал сигарету у себя — телефон не возвращает её
    ev("()=>{const b=window.__db['bot-smoke'].v2;window.__db['smoke-phone'].events.forEach(e=>b.seen[e.id]=e.at);window.__save();return sync()}"); pg.clock.run_for(300)
    assert ev("()=>skN(d,'2026-12-26')") == 0 and 'Доброе утро' in pg.inner_text('#panel')
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
