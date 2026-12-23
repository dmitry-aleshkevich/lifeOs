# 24.12 (OPEN п. 163) · нажатия виджета на iPhone (документ phone-acts) доходят до LifeOS: сразу, при закрытом LifeOS и только один раз
import re
from pathlib import Path
from playwright.sync_api import sync_playwright
from paths import URL
CLOUD = re.search(r'CLOUD = """(.*?)"""', (Path(__file__).parent / 'test4_113.py').read_text('utf8'), re.S)[1]
with sync_playwright() as p:
    br = p.chromium.launch(); cx = br.new_context(viewport=dict(width=1400, height=900)); cx.set_default_timeout(8000); cx.add_init_script(CLOUD)
    cx.route("**/cdn.jsdelivr.net/**", lambda r: r.fulfill(body="", content_type="text/javascript")); errs = []
    cx.add_init_script("(()=>{const D=Date,x=new D();x.setHours(12,0,0,0);const o=x-D.now();window.Date=class extends D{constructor(...a){if(a.length)super(...a);else super(D.now()+o)}static now(){return D.now()+o}}})()")
    a = cx.new_page(); a.on("pageerror", lambda e: errs.append(str(e))); a.goto(URL + "/v4/build.html"); a.wait_for_selector('#viewSeg button'); a.wait_for_timeout(500); ev = a.evaluate
    # телефон — вторая страница: пишет в то же облако
    ph = cx.new_page(); ph.goto(URL + "/v4/version.json"); 
    put = lambda items: ph.evaluate("(l)=>__cloud.put('phone-acts',{schema:1,updatedAt:Date.now(),items:l.map(x=>({...x,at:Date.now()-(x.ago||0)}))})", items)
    ev("""()=>{S.morningOnly=false;S.day.phase='day';S.day.evening=false;CORE.show=false;S.planGen=dayISO();const T=(id,n,m,x)=>Object.assign(task({name:n,min:m}),{id,type:'дела',where:'today'},x||{});
      S.tasks=[T('a','Первое',40),T('b','Второе',30),T('c','Третье',20),T('d','Четвёртое',15)];F.on=false;saveF();save();render()}"""); a.wait_for_timeout(500)
    # «Сделано» на деле, которое не идёт; LifeOS отдаёт id обратно в bot-app.seen — функция узнаёт, что применено
    put([dict(id='p1', act='tick', item='a')]); a.wait_for_timeout(900); assert ev("()=>byId('a').done") is True
    a.wait_for_function("()=>[__cloud.get('bot-app'),__cloud.get('mac-view')].every(d=>d&&d.seen.includes('p1'))")   # bot-app уходит с задержкой
    # второй раз тот же документ ничего не меняет
    ev("()=>{reopen(byId('a'));save()}"); put([dict(id='p1', act='tick', item='a')]); a.wait_for_timeout(700); assert ev("()=>byId('a').done") is False
    # «Позже»: время из нажатия
    put([dict(id='p2', act='later', item='b', time='12:30', k='30', **{'from': '12:30'})]); a.wait_for_timeout(700); assert ev("()=>[byId('b').done,byId('b').at,byId('b').where]") == [False, '12:30', 'today']
    # идущее дело: «Сделано» закрывает его
    ev("()=>startT(byId('c'))"); a.wait_for_timeout(400); put([dict(id='p3', act='done', item='c')]); a.wait_for_timeout(700); assert ev("()=>[byId('c').done,!!(byId('c').tm&&byId('c').tm.run)]") == [True, False]
    # LifeOS был закрыт два часа: засчитано; чужие действия, чужие id и старьё не берём
    put([dict(id='p4', act='tick', item='d', ago=72e5)]); a.wait_for_timeout(700); assert ev("()=>byId('d').done") is True
    ev("()=>{['a','b','c','d'].forEach(i=>{const t=byId(i);if(t.done)reopen(t)});save()}"); n = ev("()=>[S.tasks.length,S.macSeen.length]")
    put([dict(id='p5', act='new', name='Лишнее'), dict(id='p6', act='out', item='a', to='del'), dict(id='z1', act='tick', item='a'), dict(id='p7', act='tick', item='a', ago=4 * 864e5)]); a.wait_for_timeout(700)
    assert ev("()=>[S.tasks.length,S.macSeen.length]") == n and ev("()=>byId('a').done") is False
    # нажатие лежало, пока LifeOS был закрыт: применяется при открытии
    ev("()=>save()"); a.wait_for_timeout(400); a.close(); put([dict(id='p8', act='tick', item='a', ago=6e5)])
    b = cx.new_page(); b.on("pageerror", lambda e: errs.append(str(e))); b.goto(URL + "/v4/build.html"); b.wait_for_selector('#viewSeg button'); b.wait_for_timeout(1200); assert b.evaluate("()=>byId('a').done") is True
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
