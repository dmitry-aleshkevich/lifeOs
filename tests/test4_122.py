# 21.12 · «Курение» в окошке на Mac (mini/): карточка «Можно курить» / «Пора жвачку» один раз на шаг, «Покурил» доходит до LifeOS одним событием, «скрыто» молчит
import datetime, pathlib, re
from playwright.sync_api import sync_playwright
from paths import URL, ROOT
CLOUD = re.search(r'CLOUD = """(.*?)"""', pathlib.Path(__file__).with_name('test4_113.py').read_text('utf8'), re.S).group(1)
src = (ROOT / 'v4/src/features/smoke-core.js').read_text('utf8'); cp = (ROOT / 'mini/smoke-core.js').read_text('utf8')
assert cp.split('\n', 1)[1] == src and 'править там' in cp.split('\n')[0], 'запусти build_v4.py'
assert re.search(r'<script src="smoke-core\.js\?v=\w+"></script>\s*<script src="lane-core\.js', (ROOT / 'mini/index.html').read_text('utf8'))
with sync_playwright() as p:
    br = p.chromium.launch(); cx = br.new_context(viewport=dict(width=1400, height=900)); cx.set_default_timeout(6000); cx.add_init_script(CLOUD); errs = []
    cx.route("**/cdn.jsdelivr.net/**", lambda r: r.fulfill(body="", content_type="text/javascript")); cx.clock.install(time=datetime.datetime(2026, 12, 23, 9, 0))
    a = cx.new_page(); a.on("pageerror", lambda e: errs.append("app " + str(e))); a.goto(URL + "/v4/build.html"); a.wait_for_selector('#viewSeg button'); cx.clock.run_for(800); ev = a.evaluate
    ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.habits=[];smokeAdd();const d=smD(smokeOf());
      for(let x='2026-12-17';x<'2026-12-23';x=addDays(x,1))d.ok[x]=1;save();render();smAct(smokeOf(),'wake');smAct(smokeOf(),'smoke')}""")
    cx.clock.run_for(2500); m = a.context.new_page(); m.on("pageerror", lambda e: errs.append("mini " + str(e))); m.set_viewport_size(dict(width=320, height=460)); m.goto(URL + "/mini/index.html"); cx.clock.run_for(3000)
    go = lambda sec: (cx.clock.fast_forward(int(sec * 1000)), cx.clock.run_for(2500)); txt = lambda: re.sub(r'\n+', '|', m.locator('#notes').inner_text())
    card = m.locator('#notes section.note.smk'); fold = m.locator('#notes button.fold'); n = lambda: ev("()=>smN(smokeOf(),dayISO())")
    assert n() == 1 and m.evaluate("()=>!!(smoke&&smoke.v2)") and not card.count(), txt()      # данные пришли, до сигареты ещё 75 минут — молчим
    # 10:15 — можно: карточка на минуту, потом строка
    go(75 * 60 + 5); assert txt().startswith('Курение|×|Можно курить|Потом сигарета в 11:30|Покурил|Пропущу'), txt()
    go(62); assert card.count() == 0 and fold.filter(has_text='Можно курить').count() == 1, txt()
    fold.filter(has_text='Можно курить').click(); cx.clock.run_for(300); card.locator('button', has_text='Покурил').click(); cx.clock.run_for(300)
    assert 'Можно курить' not in txt(), txt()                                                     # отвечено — сразу ушло
    items = m.evaluate("()=>acts.filter(a=>a.act==='smoke')"); assert len(items) == 1 and [e['k'] for e in items[0]['ev']] == ['smoke'] and items[0]['ev'][0]['id'][0] == 'm', items
    cx.clock.run_for(3000); assert n() == 2, n()                                                    # LifeOS взял одно событие с временем нажатия
    assert ev("()=>smD(smokeOf()).ev.slice(-1)[0].ts") == items[0]['ev'][0]['at']
    cx.clock.run_for(4000); assert n() == 2 and 'Можно курить' not in txt()                        # второй раз не применяется, карточка не вернулась
    # следующий шаг — снова карточка; крестик — не отметка
    go(75 * 60); assert txt().startswith('Курение|×|Можно курить'), txt(); card.locator('.ic').click(); cx.clock.run_for(600)
    assert 'Можно курить' not in txt() and n() == 2; go(300); assert 'Можно курить' not in txt()
    go(75 * 60); assert 'Можно курить' not in txt()                                                # шаг тот же, пока не покурил: закрытое не возвращается
    # покурил в самом LifeOS — следующий шаг; «Пропущу» в окошке — событие skip, сигарет не прибавилось
    ev("()=>smAct(smokeOf(),'smoke')"); cx.clock.run_for(3000); assert n() == 3
    go(75 * 60 + 5); assert txt().startswith('Курение|×|Можно курить'), txt()
    card.locator('button', has_text='Пропущу').click(); cx.clock.run_for(4000)
    assert n() == 3 and ev("()=>smD(smokeOf()).log.slice(-1)[0].k") == 'skip'
    # значок курения скрыт в LifeOS — окошко тоже молчит, время вышло — снова говорит
    ev("()=>{S.smHide=NOW()+2*36e5;save();render()}"); cx.clock.run_for(3000)
    assert m.evaluate("()=>smoke.hide") > 0; go(75 * 60); assert 'Курение' not in txt(), txt()
    go(60 * 60); assert 'Курение' in txt(), txt()
    print("ERRORS:", errs)
    assert not errs, errs
    br.close()
