# 18.12 (OPEN п. 143) · окошко фокуса на Mac: LifeOS и страница /mini/ вместе, облако подменено общим хранилищем браузера
import os
from playwright.sync_api import sync_playwright
from paths import URL
CLOUD = """(()=>{const bc=new BroadcastChannel('fake'),subs={},K='fake:';bc.onmessage=(e)=>(subs[e.data]||[]).forEach(f=>f());
const get=(id)=>{const r=localStorage.getItem(K+id);return r?JSON.parse(r):null},put=(id,d)=>{localStorage.setItem(K+id,JSON.stringify(d));bc.postMessage(id)};
const on=(id,f)=>(subs[id]=subs[id]||[]).push(f);window.__cloud={get,put};
if(location.pathname.includes('/v4/')){const doc=(id)=>({set:async(d)=>put(id,d),onSnapshot:(cb)=>{const f=()=>{const d=get(id);cb({exists:!!d,data:()=>d})};on(id,f);setTimeout(f,0);return()=>{}}});
  window.claude={use:async(n)=>n==='db'?{collection:()=>({doc,onSnapshot:()=>()=>{}})}:null};
  if(!localStorage.getItem('lifeos.v1'))localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))}
else window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:localStorage.getItem('noauth')?null:{user:{id:'u'}}}}),signInWithPassword:async()=>{localStorage.removeItem('noauth');return{error:null}}},
  channel(){const c={on:(a,o,cb)=>{const id=o.filter.split('eq.')[1];on(id,()=>cb({new:{id,data:get(id)}}));return c},subscribe:()=>c};return c},
  from:()=>({select:()=>({in:async(_,ids)=>({data:ids.map(id=>({id,data:get(id)})).filter(r=>r.data)})}),upsert:async(r)=>{put(r.id,r.data);return{}}})})}})()"""
with sync_playwright() as p:
    br = p.chromium.launch(); cx = br.new_context(viewport=dict(width=1400, height=900)); cx.add_init_script(CLOUD)
    cx.route("**/cdn.jsdelivr.net/**", lambda r: r.fulfill(body="", content_type="text/javascript")); errs = []
    a = cx.new_page(); a.on("pageerror", lambda e: errs.append("app " + str(e))); a.goto(URL + "/v4/build.html"); a.wait_for_selector('#viewSeg button'); a.wait_for_timeout(500)
    a.evaluate("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();const T=(id,n,m,x)=>Object.assign(task({name:n,min:m}),{id,type:'дела',where:'today'},x||{});
      S.tasks=[T('a','Монтаж',60),T('b','Обложка',30),T('c','Покупки',40),T('d','Вне фокуса',5)];F.on=true;F.preset='n3';UI.sys='дела';focusCompute('дела');save();render()}""")
    m = cx.new_page(); m.on("pageerror", lambda e: errs.append("mini " + str(e))); m.set_viewport_size(dict(width=320, height=260)); m.goto(URL + "/mini/index.html"); m.wait_for_timeout(600)
    ev = a.evaluate; card = m.locator('#card'); cloud = lambda k: ev("(k)=>__cloud.get(k)", k)
    assert not card.is_visible()
    # задача вне набора Фокуса окошко не открывает
    ev("()=>startT(byId('d'))"); m.wait_for_timeout(600); assert not card.is_visible()
    ev("()=>startT(byId('a'))"); card.wait_for(state='visible', timeout=3000)
    assert m.locator('#name').inner_text() == 'Монтаж' and m.locator('#time').inner_text().startswith(('59:', '60:'))
    assert [x.split('\n') for x in m.locator('#next .line').all_inner_texts()] == [['Обложка', '30 мин'], ['Покупки', '40 мин']]
    # кнопки — по наведению
    assert not m.locator('#done').is_visible(); m.evaluate("()=>mini.hover(true)"); assert m.locator('#done').is_visible()
    if os.environ.get('SHOT'): m.screenshot(path=os.environ['SHOT'])
    m.click('#pause'); assert m.locator('#pause').inner_text() == '▶ Продолжить'; m.wait_for_timeout(700)
    assert ev("()=>[byId('a').tm.run,S.macSeen.length]") == [False, 1] and card.is_visible()
    assert len(cloud('mac-view')['seen']) == 1 and cloud('mac-view')['cur']['pausedAt'] > 0
    m.click('#pause'); m.wait_for_timeout(700); assert ev("()=>byId('a').tm.run") is True
    # «Готово»: следующая видна сразу и запущена в LifeOS
    m.click('#done'); assert m.locator('#name').inner_text() == 'Обложка'; m.wait_for_timeout(700)
    assert ev("()=>[byId('a').done,!!byId('b').tm&&byId('b').tm.run,byId('c').tm]") == [True, True, None] and m.locator('#name').inner_text() == 'Обложка'
    # свернуть двойным щелчком, скрыть крестиком до следующего запуска
    m.dblclick('#name'); assert m.evaluate("()=>document.querySelector('#card').className.includes('small')"); m.dblclick('#name')
    m.click('#hide'); assert not card.is_visible(); ev("()=>complete(byId('b'))"); m.wait_for_timeout(800); assert card.is_visible() and m.locator('#name').inner_text() == 'Покупки'
    # время вышло
    ev("()=>{byId('c').tm.end=Date.now()-200000;byId('c').tm.rang=true;save()}"); m.wait_for_timeout(700); assert m.locator('#time').inner_text().startswith('+3:2') and 'over' in card.get_attribute('class')
    # одно нажатие применяется один раз, даже если документ пришёл снова
    n = ev("()=>S.macSeen.length"); ev("()=>{const d=__cloud.get('mac-acts');macActsApply(d);macActsApply(d)}"); assert ev("()=>S.macSeen.length") == n and not ev("()=>byId('c').done")
    # последняя: итог, через 5 секунд скрылось
    m.click('#done'); m.locator('#fin').wait_for(state='visible', timeout=3000); assert 'Фокус закончен' in m.locator('#fin').inner_text() and '3 задачи' in m.locator('#fin').inner_text()
    m.locator('#fin').wait_for(state='hidden', timeout=7000)
    # опоздавшие нажатия: «Готово» засчитано, следующая не запущена; пауза — тем временем, когда нажали
    r = ev("""()=>{['a','b','c'].forEach(i=>{const t=byId(i);t.done=false;t.doneAt=0;t.tm=null;t.acc=0});startT(byId('a'));const t=byId('a'),n=Date.now();t.tm.seg=n-6e5;t.tm.end=n+30e5;t.tm.at=n-6e5;
      macActsApply({items:[{id:'l1',at:n-3e5,act:'pause',item:'a'}]});const x=[t.tm.run,Math.round(t.tm.left/6e4),Math.round(t.acc/6e4)];
      macActsApply({items:[{id:'l2',at:n-2e5,act:'done',item:'a'}]});return x.concat(t.done,byId('b').tm)}"""); assert r == [False, 55, 5, True, None], r
    # утро: следующие — пункты утра
    ev("()=>{const t=(id,n)=>Object.assign(task({name:n,min:5}),{id,type:'дела',routine:'morning',where:'today'});S.tasks.push(t('m1','Душ'),t('m2','Чай'));S.day.phase='morning';F.on=false;saveF();startT(byId('m1'))}"); m.wait_for_timeout(700)
    assert m.locator('#name').inner_text() == 'Душ' and m.locator('#next').inner_text().startswith('Чай') and cloud('mac-view')['mode'] == 'morning'
    # другой браузер, где фокус не идёт, «ничего нет» поверх не пишет
    assert ev("()=>read('lifeos.v4.macview')") == 1
    # вход
    m.evaluate("()=>localStorage.setItem('noauth','1')"); m.reload(); m.locator('#gate').wait_for(state='visible'); m.fill('#email', 'a@b.c'); m.fill('#password', 'x'); m.click('#gate button'); card.wait_for(state='visible', timeout=4000)
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
