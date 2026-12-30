# 23.12 (OPEN п. 163) · виджет на рабочем столе Mac: LifeOS, окошко /mini/ и страница desk.html вместе. Программу «LifeOS Фокус» между ними заменяет мостик
import os, re
from pathlib import Path
from playwright.sync_api import sync_playwright
from paths import URL
CLOUD = re.search(r'CLOUD = """(.*?)"""', (Path(__file__).parent / 'test4_113.py').read_text('utf8'), re.S)[1]
BRIDGE = """(()=>{const p=location.pathname;if(!p.includes('/mini/'))return;const bc=new BroadcastChannel('bridge'),desk=p.endsWith('desk.html');window.__out=[];
window.webkit={messageHandlers:{life:{postMessage:(m)=>{window.__out.push(m);if(desk){if(m.ready||m.act)bc.postMessage({up:m})}else if(!m.app){window.__desk=m.desk;bc.postMessage({down:m.desk})}}}}};
bc.onmessage=(e)=>{if(desk&&'down' in e.data)window.desk&&window.desk.set(e.data.down);if(!desk&&e.data.up){if(e.data.up.ready)bc.postMessage({down:window.__desk||null});else window.mini.desk(e.data.up.act,e.data.up.id)}}})()"""
with sync_playwright() as p:
    br = p.chromium.launch(); cx = br.new_context(viewport=dict(width=1400, height=900)); cx.set_default_timeout(8000); cx.add_init_script(CLOUD); cx.add_init_script(BRIDGE)
    cx.route("**/cdn.jsdelivr.net/**", lambda r: r.fulfill(body="", content_type="text/javascript")); errs = []
    # полдень: ночью и вечером лента другая
    cx.add_init_script("(()=>{const D=Date,x=new D();x.setHours(12,0,0,0);const o=x-D.now();window.Date=class extends D{constructor(...a){if(a.length)super(...a);else super(D.now()+o)}static now(){return D.now()+o}}})()")
    def page(name, path):
        g = cx.new_page(); g.on("pageerror", lambda e: errs.append(name + " " + str(e))); g.goto(URL + path); return g
    a = page('app', "/v4/build.html"); a.wait_for_selector('#viewSeg button'); a.wait_for_timeout(500); ev = a.evaluate
    ev("""()=>{S.morningOnly=false;S.day.phase='day';S.day.evening=false;CORE.show=false;S.planGen=dayISO();const T=(id,n,m,x)=>Object.assign(task({name:n,min:m}),{id,type:'дела',where:'today'},x||{});
      S.tasks=[T('a','Монтаж ролика',40),T('b','Покупки',30),T('c','Письмо',20),T('d','Обложка',15)];F.on=false;saveF();save();render()}""")
    m = page('mini', "/mini/index.html"); m.wait_for_timeout(600); k = page('desk', "/mini/desk.html"); k.set_viewport_size(dict(width=330, height=460)); k.wait_for_timeout(900)
    t = lambda s: k.locator(s).inner_text(); rows = lambda: [x.split('\n')[0] for x in k.locator('#rows .r').all_inner_texts()]
    # таймер не идёт: первое в ленте и два следующих
    k.locator('#desk').wait_for(state='visible', timeout=8000)
    assert t('#name') == 'Монтаж ролика' and t('#label').startswith('Сейчас по плану') and rows() == ['Покупки', 'Письмо'], [t('#desk')]
    assert [t('#b1'), t('#b2')] == ['Начать', 'Сделано'] and not k.locator('#time').is_visible()
    k.click('#b1'); k.wait_for_timeout(1200); assert ev("()=>byId('a').tm.run") is True and k.locator('#time').is_visible() and t('#time').startswith(('39:', '40:')), t('#desk')
    assert t('#label').startswith('Сейчас, до ') and [t('#b1'), t('#b2')] == ['Сделано', 'Пауза'] and rows()[0] == 'Покупки'
    if os.environ.get('SHOT'): k.screenshot(path=os.environ['SHOT'], omit_background=True)
    k.click('#b2'); k.wait_for_timeout(1000); assert ev("()=>byId('a').tm.run") is False and t('#label') == 'На паузе' and t('#b2') == 'Продолжить'
    k.click('#b2'); k.wait_for_timeout(1000); assert ev("()=>byId('a').tm.run") is True
    # время вышло — «Ещё 15 минут»
    ev("()=>{byId('a').tm.end=Date.now()-5000;byId('a').tm.rang=true;save()}"); k.wait_for_timeout(1000); assert t('#label') == 'Время вышло' and t('#b2') == 'Ещё 15 минут'
    k.click('#b2'); k.wait_for_timeout(1000); assert ev("()=>byId('a').tm.end>Date.now()+8e5") and t('#b2') == 'Пауза'
    # нажатие по делу, которое уже сменилось, ничего не трогает; на идущем — засчитывается
    m.evaluate("()=>mini.desk('done','b')"); k.wait_for_timeout(700); assert ev("()=>[byId('a').done,byId('b').done]") == [False, False]
    k.click('#b1'); k.wait_for_timeout(1200); assert ev("()=>byId('a').done") is True
    ev("()=>{S.tasks.forEach(t=>{if(t.tm)pauseT(t);t.tm=null});save();render()}"); k.wait_for_timeout(2500)
    n = t('#name'); assert n != 'Монтаж ролика' and t('#b2') == 'Сделано', t('#desk')
    k.click('#b2'); k.wait_for_timeout(1000); assert ev("(n)=>S.tasks.find(t=>t.name===n).done", n) is True and t('#name') != n
    assert ev("()=>S.macSeen.length") == len(set(ev("()=>S.macSeen")))
    # «Не курю»: ждёт — одна кнопка, нажатие доходит до LifeOS; потом строка со счётом; значок скрыт — ничего нет
    assert t('#smoke') == 'Хочу бросить курить' and not k.locator('#smName').is_visible() and ev("()=>smNow(smokeOf()).on") is False, t('#smoke')
    if os.environ.get('SHOT'): k.screenshot(path=os.environ['SHOT'].replace('.png', '-wait.png'), omit_background=True)
    k.click('#smGo'); k.wait_for_timeout(1500); assert ev("()=>smNow(smokeOf()).on") is True and t('#smName') == 'Не курю' and t('#smSide') == '0 мин' and not k.locator('#smGo').is_visible(), t('#smoke')
    m.evaluate("()=>{const t=Date.now();smoke={updatedAt:t,hide:0,v2:{ev:[],log:[{id:'q',k:'quit',ts:t-8*36e5}],ses:[],v3:1,v4:1}};paint()}"); k.wait_for_timeout(600); assert t('#smName') == 'Не курю' and t('#smSide').startswith('8 ч'), t('#smoke')
    m.evaluate("()=>{smoke.hide=Date.now()+36e5;paint()}"); k.wait_for_timeout(600); assert not k.locator('#smoke').is_visible()
    # дела кончились, вечер, LifeOS давно не открывали, вход
    st = lambda js: (m.evaluate("()=>{%s;const x=deskModel(null,laneNow(null));today=window.__t;return x}" % js))
    m.evaluate("()=>{window.__t=today}")
    r = st("today={...today,tasks:[],lane:{list:[],end:1260}}"); assert r['say'] == 'На сегодня дел нет' and not r['first'], r
    r = st("today={...today,phase:'closed'}"); assert r['say'] == 'День закрыт' and r['rows'] == [], r
    r = st("today={...today,day:plusDay(dayOf(now()),-3)}"); assert r['stale'] and 'Открой LifeOS' in r['say'], r
    k.evaluate("()=>desk.set(null)"); assert not k.locator('#desk').is_visible() and k.evaluate("()=>__out[__out.length-1].h") == 0
    m.evaluate("()=>localStorage.setItem('noauth','1')"); m.reload(); m.locator('#gate').wait_for(state='visible'); assert m.evaluate("()=>window.__desk") is None
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
