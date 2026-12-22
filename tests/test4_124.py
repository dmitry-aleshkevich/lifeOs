# 22.12 (OPEN п. 159): привычка со временем встаёт в дела за час до него
import datetime, pathlib, re
from playwright.sync_api import sync_playwright
from paths import URL
CLOUD = re.search(r'CLOUD = """(.*?)"""', pathlib.Path(__file__).with_name('test4_113.py').read_text('utf8'), re.S).group(1)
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
    # ---------- привычки ----------
    cx, a, ev, go = start(datetime.datetime(2026, 12, 22, 12, 40))
    ev("()=>{S.habits=[{id:'kr',name:'Креатин',at:'14:00',min:1},{id:'gym',name:'Зал',at:'18:00',min:90},{id:'rd',name:'Читать'}];save();render()}")
    lane = lambda: a.locator('.ln-lane').inner_text(); names = lambda: ev("()=>S.tasks.filter(t=>t.habit).map(t=>t.name+(t.done?'+':''))")
    assert names() == [] and 'Креатин' not in lane()
    assert ev("()=>plannerView(1).habits") == [dict(name='Креатин', at='14:00', min=1), dict(name='Зал', at='18:00', min=90)]     # планировщик знает о них заранее
    go(19 * 60); assert names() == [], names()                                          # 12:59
    go(100); assert names() == ['Креатин'] and 'Креатин' in lane(), (names(), lane())   # 13:00 — встал сам, без нажатий
    assert [h['name'] for h in ev("()=>plannerView(1).habits")] == ['Зал']
    # «Позже» двигает только сегодня, «Сделано» отмечает привычку
    ev("()=>lvLater(S.tasks.find(t=>t.habit==='kr'),'16:00',{})"); assert ev("()=>[S.tasks.find(t=>t.habit==='kr').at,S.habits[0].at]") == ['16:00', '14:00']
    ev("()=>complete(S.tasks.find(t=>t.habit==='kr'))"); assert ev("()=>habitDone('kr',dayISO())")
    # отметил зал в «Привычках» заранее — в 17:00 дело не появляется; снял отметку — появляется
    ev("()=>{setHabit('gym',dayISO(),true);save();render()}"); go(4 * 3600 + 600); assert names() == ['Креатин+'], names()
    ev("()=>{setHabit('gym',dayISO(),false);save();render()}"); assert names() == ['Креатин+', 'Зал'], names()
    # время привычки сдвинули на вечер — дело ушло и вернётся за час; «Пропустить сегодня» — не вернётся
    ev("()=>{S.habits[1].at='20:00';habTaskSync(S.habits[1]);save();render()}"); assert names() == ['Креатин+'], names()
    go(110 * 60); assert names() == ['Креатин+', 'Зал'], names()
    ev("()=>lvOut(S.tasks.find(t=>t.habit==='gym'),'del')"); go(1200); assert names() == ['Креатин+'], names()
    # ночная привычка (00:30) — в 23:30; завтра всё заново, старое не висит и вопроса «Вчера осталось» о привычке нет
    ev("()=>{S.habits.push({id:'nt',name:'Магний',at:'00:30',min:1});save();render()}"); assert 'Магний' not in names()
    go(ev("()=>(1410-planNow())*60") + 30); assert 'Магний' in names(), names()
    cx.close()
    cx, a, ev, go = start(datetime.datetime(2026, 12, 22, 14, 0))
    ev("()=>{S.habits=[{id:'kr',name:'Креатин',at:'14:00',min:1}];save();render()}"); assert ev("()=>S.tasks.length") == 1
    cx.clock.fast_forward(16 * 3600 * 1000); cx.clock.run_for(1500)                     # 06:00 завтра
    assert ev("()=>dayISO()") == '2026-12-23' and ev("()=>S.tasks.filter(t=>t.habit).length") == 0 and ev("()=>((S.day.ask||{}).rows||[]).length") == 0
    cx.close()
    print("ERRORS:", errs)
    assert not errs, errs
    br.close()
