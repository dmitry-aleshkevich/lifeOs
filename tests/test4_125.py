# 22.12 (OPEN п. 160): у «успеть до» таймер считает до срока — в LifeOS и в окошке на Mac
import datetime, os, pathlib, re
from playwright.sync_api import sync_playwright
from paths import URL
CLOUD = re.search(r'CLOUD = """(.*?)"""', pathlib.Path(__file__).with_name('test4_113.py').read_text('utf8'), re.S).group(1)
SHOT = os.environ.get('SHOT124')
with sync_playwright() as p:
    br = p.chromium.launch(); errs = []
    def start(at, w=1400, h=900):
        cx = br.new_context(viewport=dict(width=w, height=h)); cx.set_default_timeout(6000); cx.add_init_script(CLOUD)
        cx.route("**/cdn.jsdelivr.net/**", lambda r: r.fulfill(body="", content_type="text/javascript")); cx.clock.install(time=at)
        a = cx.new_page(); a.on("pageerror", lambda e: errs.append(str(e))); a.goto(URL + "/v4/build.html"); a.wait_for_selector('#viewSeg button', state='attached'); cx.clock.run_for(800)
        a.evaluate("()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.tasks=[];S.habits=[];UI.view='home';save();render()}")
        def go(sec):
            left = sec
            while left > 0:
                a.evaluate("()=>{LN_T=0;lnTouch()}"); s = min(left, 1200); cx.clock.fast_forward(int(s * 1000)); left -= s
            cx.clock.run_for(1200)
        return cx, a, a.evaluate, go
    # ---------- отсчёт до срока ----------
    cx, a, ev, go = start(datetime.datetime(2026, 12, 22, 23, 20)); now = a.locator('.ln-now'); big = lambda: a.locator('.ln-now .hn-t').inner_text()
    ev("()=>{eveSet('day',240);save();render()}")
    for t in ["Монтаж 40 мин до 1 ночи", "Экспорт 30 мин до 2 ночи"]: a.fill('.ln-add-in', t); a.press('.ln-add-in', 'Enter'); cx.clock.run_for(300)
    mm = lambda s: sum(int(x) * k for x, k in zip(reversed(s.lstrip('+').split(':')), (1, 60, 3600)))
    a.click('.ln-now .hero-play'); cx.clock.run_for(700)
    assert big().startswith('1:39:') and 'осталось до 01:00' in now.inner_text() and not a.locator('.ln-now .ln-add').count(), now.inner_text()
    assert ev("()=>lnEnd()") == 1560                                                    # день тянется до ночного срока, хотя вечер в 01:00
    assert ev("()=>{const r=lnCalc().rows.filter(r=>r.x);return r[1].x.t.name+(r[1].from<1500)}") == 'Экспортtrue'   # лента — по минутам дела, не до часа ночи
    if SHOT: a.screenshot(path=SHOT + '-1.png')
    m = cx.new_page(); m.on("pageerror", lambda e: errs.append("mini " + str(e))); m.set_viewport_size(dict(width=320, height=460)); m.goto(URL + "/mini/index.html"); cx.clock.run_for(3500)
    assert abs(mm(m.locator('#time').inner_text()) - mm(big())) <= 8 and m.locator('#time').inner_text().startswith('1:39:'), m.locator('#card').inner_text()
    # минуты дела кончились (40) — звонка нет, отсчёт идёт дальше; пауза срок не держит
    rings = lambda: ev("()=>window.__rings||0"); r0 = rings(); go(50 * 60); assert rings() == r0 and big().startswith('49:') or big().startswith('48:'), (rings(), big())
    assert 'дольше плана' not in now.inner_text() and not m.evaluate("()=>document.getElementById('card').classList.contains('over')")
    a.click('.ln-now .hero-play'); go(300); assert mm(big()) < 45 * 60, big()
    a.click('.ln-now .hero-play'); cx.clock.run_for(600); assert mm(big()) < 45 * 60
    # последние 15 минут — мягкий цвет
    assert not ev("()=>document.querySelector('.ln-now').classList.contains('soon')"); go(mm(big()) - 12 * 60); assert ev("()=>document.querySelector('.ln-now').classList.contains('soon')"), big()
    if SHOT: a.screenshot(path=SHOT + '-2.png'); m.screenshot(path=SHOT + '-m2.png')
    # срок вышел: один звонок, три ответа, следующее дело с его сроком
    go(mm(big()) + 5); tx = now.inner_text(); assert rings() == r0 + 1, rings()
    assert 'Время вышло' in tx and 'Дальше «Экспорт», до 02:00' in tx and [x.strip() for x in a.locator('.ln-now .lv-acts .lv-b').all_inner_texts()] == ['Сделано', 'Ещё 15 мин', 'К следующей'], tx
    cx.clock.run_for(2500); assert 'over' in m.locator('#card').get_attribute('class') and m.locator('#add15').is_visible()
    if SHOT: a.screenshot(path=SHOT + '-3.png'); m.screenshot(path=SHOT + '-m3.png')
    # «+15 мин» в окошке сдвигает срок в LifeOS; через 15 минут звонит ещё раз
    m.click('#add15'); cx.clock.run_for(4000); assert ev("()=>S.tasks[0].till") == '01:15' and 13 * 60 < mm(big()) <= 15 * 60, big()
    go(15 * 60); assert rings() == r0 + 2 and 'Время вышло' in now.inner_text()
    a.click('.ln-now .more15'); cx.clock.run_for(600); assert ev("()=>S.tasks[0].till") == '01:30', ev("()=>S.tasks[0].till")
    go(15 * 60); a.click('.ln-now .nextup'); cx.clock.run_for(800)
    assert 'Экспорт' in now.locator('h2').inner_text() and mm(big()) < 30 * 60 and 'осталось до 02:00' in now.inner_text(), now.inner_text()
    assert ev("()=>{const t=S.tasks[0];return [t.name,t.done,!!t.till,t.tm.run]}") == ['Монтаж', False, False, False] and 'Монтаж' in a.locator('.ln-lane').inner_text()           # не пропало
    cx.close()
    # запустил, когда срок прошёл, и дело без срока — обычный таймер
    cx, a, ev, go = start(datetime.datetime(2026, 12, 22, 19, 0))
    ev("()=>{const t=task({name:'Поздно',min:30},{type:'дела',where:'today'});t.till='18:00';const u=task({name:'Просто',min:20},{type:'дела',where:'today'});S.tasks=[t,u];startT(t);save();render()}")
    assert ev("()=>[dueOf(S.tasks[0]),Math.round(showLeft(S.tasks[0])/6e4)]") == [0, 30]
    ev("()=>{startT(S.tasks[1]);render()}"); assert ev("()=>dueOf(S.tasks[1])") == 0 and a.locator('.ln-now .ln-add').count() == 1
    # таймер забыли на ночь: после 04:00 это уже не «22 часа до срока»
    ev("()=>{const t=S.tasks[1];t.till='22:00';save();render()}"); dbg = "()=>S.tasks.map(t=>[t.name,t.till,dueOf(t),t.tm&&[t.tm.run,dayOf(t.tm.seg)],dayISO()])"
    assert ev("()=>dueOf(S.tasks.find(t=>t.name==='Просто'))>0"), ev(dbg); cx.clock.fast_forward(11 * 3600 * 1000); cx.clock.run_for(900); assert ev("()=>dueOf(S.tasks.find(t=>t.name==='Просто'))") == 0, ev(dbg)
    cx.close()
    # телефон: кнопки в один ряд, ничего не вылезло
    cx, a, ev, go = start(datetime.datetime(2026, 12, 22, 17, 0), 390, 844)
    ev("()=>{const f=(n,l)=>{const t=task({name:n,min:20},{type:'дела',where:'today'});t.till=l;return t};S.tasks=[f('Монтаж','17:10'),f('Экспорт','18:00')];startT(S.tasks[0]);save();render()}"); go(605)
    b = a.evaluate("()=>[...document.querySelectorAll('.ln-now .lv-acts .lv-b')].map(x=>{const r=x.getBoundingClientRect();return [Math.round(r.top),r.right,x.querySelector('span')&&x.querySelector('span').scrollWidth-x.querySelector('span').clientWidth]})")
    assert 'Ещё 15 мин' in a.locator('.ln-now').inner_text() and 'Время вышло' in a.locator('.ln-now').inner_text()
    assert len(b) == 3 and len({x[0] for x in b}) == 1 and b[2][1] <= 380 and all(x[2] <= 0 for x in b) and ev("()=>document.documentElement.scrollWidth<=innerWidth"), b
    if SHOT: a.screenshot(path=SHOT + '-p3.png')
    print("ERRORS:", errs)
    assert not errs, errs
    br.close()
