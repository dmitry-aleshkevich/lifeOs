# 29.12 · «Не курю» в окошке на Mac (mini/): ждёт кнопку — молчит, потом карточка приходит сама и один раз (утренняя жвачка, «Пора жвачку», отметка пути), «Взял жвачку» доходит до LifeOS одним событием, «скрыто» молчит
import datetime, pathlib, re
from playwright.sync_api import sync_playwright
from paths import URL, ROOT
CLOUD = re.search(r'CLOUD = """(.*?)"""', pathlib.Path(__file__).with_name('test4_113.py').read_text('utf8'), re.S).group(1)
src = (ROOT / 'v4/src/features/smoke-core.js').read_text('utf8'); cp = (ROOT / 'mini/smoke-core.js').read_text('utf8')
assert cp.split('\n', 1)[1] == src and 'править там' in cp.split('\n')[0], 'запусти build_v4.py'
assert re.search(r'<script src="smoke-core\.js\?v=\w+"></script>\s*<script src="lane-core\.js', (ROOT / 'mini/index.html').read_text('utf8'))
with sync_playwright() as p:
    br = p.chromium.launch(); cx = br.new_context(viewport=dict(width=1400, height=900)); cx.set_default_timeout(6000); cx.add_init_script(CLOUD); errs = []
    cx.route("**/cdn.jsdelivr.net/**", lambda r: r.fulfill(body="", content_type="text/javascript")); cx.clock.install(time=datetime.datetime(2026, 12, 28, 1, 10))
    a = cx.new_page(); a.on("pageerror", lambda e: errs.append("app " + str(e))); a.goto(URL + "/v4/build.html"); a.wait_for_selector('#viewSeg button'); cx.clock.run_for(800); ev = a.evaluate
    DAY = "()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.habits=[];smokeAdd();save();render()}"
    ev(DAY)
    cx.clock.run_for(2500); m = a.context.new_page(); m.on("pageerror", lambda e: errs.append("mini " + str(e))); m.set_viewport_size(dict(width=320, height=460)); m.goto(URL + "/mini/index.html"); cx.clock.run_for(3000)
    GO = "()=>{(d=>{if(!d.log.some(x=>x.id==='q0'))d.log.push({id:'q0',k:'quit',ts:+new Date('2026-12-28T04:00')})})(smokeOf().d);save();render()}"
    go = lambda sec: (cx.clock.fast_forward(int(sec * 1000)), cx.clock.run_for(2500)); txt = lambda: re.sub(r'\n+', '|', m.locator('#notes').inner_text())
    card = m.locator('#notes section.note.smk'); fold = m.locator('#notes button.fold'); log = lambda: ev("()=>smD(smokeOf()).log.map(x=>x.k)"); on = lambda: ev("()=>smNow(smokeOf()).on")
    assert m.evaluate("()=>!!(smoke&&smoke.v2&&smoke.v2.v4)") and not card.count(), txt()          # ждёт кнопку — молчим, и через 9 часов тоже
    go(570 * 60); ev(DAY); cx.clock.run_for(2500); assert not card.count() and 'курю' not in txt() and not on(), txt()
    # нажал в 04:00. 10:40 — сама: первая жвачка, до кофе; карточка на минуту, потом строка
    ev(GO); cx.clock.run_for(3000)
    assert txt().startswith('Не курю|×|Начни утро со жвачки|до кофе и еды|Взял жвачку'), txt()
    go(62); assert card.count() == 0 and fold.filter(has_text='Начни утро').count() == 1, txt()
    fold.filter(has_text='Начни утро').click(); cx.clock.run_for(300); card.locator('button', has_text='Взял жвачку').click(); cx.clock.run_for(300)
    assert 'жвачка' not in txt(), txt()                                                            # отвечено — сразу ушло
    items = m.evaluate("()=>acts.filter(a=>a.act==='smoke')"); assert len(items) == 1 and [e['k'] for e in items[0]['ev']] == ['gum'] and items[0]['ev'][0]['id'][0] == 'm', items
    cx.clock.run_for(6000); assert log() == ['quit', 'gum'] and ev("()=>smD(smokeOf()).log[1].ts") == items[0]['ev'][0]['at']       # LifeOS взял одно событие с временем нажатия, второй раз не применил
    # через 1,5 часа — «Пора жвачку»; крестик — не отметка и не возвращается
    go(91 * 60); assert txt().startswith('Не курю|×|Пора жвачку'), txt(); card.locator('.ic').click(); cx.clock.run_for(600)
    assert 'Пора жвачку' not in txt() and log() == ['quit', 'gum']; go(300); assert 'Пора жвачку' not in txt()
    # 16:00 — отметка пути: ответа не ждёт, «Хорошо» закрывает, событий не шлёт; не закрыл — через 10 минут уходит сама
    go(225 * 60); assert txt().startswith('Не курю|×|12 часов без сигарет|Угарный газ в норме|Хорошо'), txt()
    go(660); assert '12 часов' not in txt() and len(m.evaluate("()=>acts.filter(a=>a.act==='smoke')")) <= 1, txt()
    # закурил в LifeOS — окошко не ругается и молчит, пока он снова не нажмёт кнопку; нажал в виджете на столе — LifeOS узнал, второе нажатие ничего не меняет
    ev("()=>smAct(smokeOf(),'smoke')"); cx.clock.run_for(4000); assert not card.count() and 'курю' not in txt() and m.evaluate("()=>deskSmoke(now())") == {'name': '', 'side': '', 'go': 'Хочу бросить курить'}, txt()
    go(40 * 60); assert 'курю' not in txt() and not on(), txt()
    m.evaluate("()=>{mini.desk('quit','smoke');mini.desk('quit','smoke')}"); cx.clock.run_for(6000); assert on() and log().count('quit') == 2 and m.evaluate("()=>deskSmoke(now())") == {'name': 'Не курю', 'side': '0 мин'}, log()
    # значок скрыт в LifeOS — окошко тоже молчит, время вышло — снова говорит
    ev("()=>{S.smHide=NOW()+2*36e5;save();render()}"); cx.clock.run_for(3000)
    assert m.evaluate("()=>smoke.hide") > 0; go(75 * 60); assert 'Не курю' not in txt(), txt()
    go(60 * 60); assert 'Не курю' in txt(), txt()
    print("ERRORS:", errs)
    assert not errs, errs
    br.close()
