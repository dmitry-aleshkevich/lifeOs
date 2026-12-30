# 18.12 (OPEN п. 143) · окошко фокуса на Mac: LifeOS и страница /mini/ вместе, облако подменено общим хранилищем браузера
import os
from playwright.sync_api import sync_playwright
from paths import URL
CLOUD = """(()=>{const bc=new BroadcastChannel('fake'),subs={},mem={},K='fake:';bc.onmessage=(e)=>{mem[e.data[0]]=e.data[1];(subs[e.data[0]]||[]).forEach(f=>f())};   /* документ едет в самом сообщении: localStorage в соседнюю страницу доходит позже сигнала */
const get=(id)=>{const r=mem[id]||localStorage.getItem(K+id);return r?JSON.parse(r):null},put=(id,d)=>{const r=JSON.stringify(d);mem[id]=r;localStorage.setItem(K+id,r);bc.postMessage([id,r])};
const on=(id,f)=>(subs[id]=subs[id]||[]).push(f);window.__cloud={get,put};
if(location.pathname.includes('/v4/')){const doc=(id)=>({set:async(d)=>put(id,d),onSnapshot:(cb)=>{const f=()=>{const d=get(id);cb({exists:!!d,data:()=>d})};on(id,f);setTimeout(f,0);return()=>{}}});
  window.claude={use:async(n)=>n==='db'?{collection:()=>({doc,onSnapshot:()=>()=>{}})}:null};
  if(!localStorage.getItem('lifeos.v1'))localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))}
else window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:localStorage.getItem('noauth')?null:{user:{id:'u'}}}}),signInWithPassword:async()=>{localStorage.removeItem('noauth');return{error:null}}},
  channel(){const c={on:(a,o,cb)=>{const id=o.filter.split('eq.')[1];on(id,()=>cb({new:{id,data:get(id)}}));return c},subscribe:()=>c};return c},
  from:()=>({select:()=>({in:async(_,ids)=>({data:ids.map(id=>({id,data:get(id)})).filter(r=>r.data)})}),upsert:async(r)=>{put(r.id,r.data);return{}}})})}})()"""
with sync_playwright() as p:
    br = p.chromium.launch(); cx = br.new_context(viewport=dict(width=1400, height=900)); cx.set_default_timeout(8000); cx.add_init_script(CLOUD)
    cx.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь окошко Фокуса с прежней Главной; с лентой дня — test4_115
    cx.route("**/cdn.jsdelivr.net/**", lambda r: r.fulfill(body="", content_type="text/javascript")); errs = []
    a = cx.new_page(); a.on("pageerror", lambda e: errs.append("app " + str(e))); a.goto(URL + "/v4/build.html"); a.wait_for_selector('#viewSeg button'); a.wait_for_timeout(500)
    a.evaluate("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.programs=S.programs.filter(p=>p.kind!=='smoke');const T=(id,n,m,x)=>Object.assign(task({name:n,min:m}),{id,type:'дела',where:'today'},x||{});
      S.tasks=[T('a','Монтаж',60),T('b','Обложка',30),T('c','Покупки',40),T('d','Вне фокуса',5)];F.on=true;F.preset='n3';UI.sys='дела';focusCompute('дела');save();render()}""")
    m = cx.new_page(); m.on("pageerror", lambda e: errs.append("mini " + str(e))); m.set_viewport_size(dict(width=320, height=260)); m.goto(URL + "/mini/index.html"); m.wait_for_timeout(600)
    ev = a.evaluate; card = m.locator('#card'); cloud = lambda k: ev("(k)=>__cloud.get(k)", k)
    assert not card.is_visible()
    # задача вне набора Фокуса окошко не открывает
    ev("()=>startT(byId('d'))"); m.wait_for_timeout(600); assert not card.is_visible()
    ev("()=>startT(byId('a'))"); card.wait_for(state='visible', timeout=3000)
    assert m.locator('#name').inner_text() == 'Монтаж' and m.locator('#time').inner_text().startswith(('59:', '60:'))
    assert [x.split('\n') for x in m.locator('#next .tx').all_inner_texts()] == [['Обложка', '30 мин'], ['Покупки', '40 мин']]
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
    # 19.12, первый набор: весь список, +5/+15, другая задача, шаги, быстрая запись
    ev("""()=>{S.tasks=S.tasks.filter(t=>!t.routine);S.day.phase='day';F.on=true;['a','b','c'].forEach(i=>{const t=byId(i);t.done=false;t.doneAt=0;t.tm=null;t.acc=0});F.ids['дела']=['a','b','c'];
      byId('a').check=[{text:'Склейка',done:false},{text:'Звук',done:false}];saveF();startT(byId('a'))}"""); m.wait_for_timeout(700); m.evaluate("()=>mini.hover(true)")
    e0 = ev("()=>byId('a').tm.end"); m.click('#add5'); m.click('#add15'); m.wait_for_timeout(700); assert abs(ev("()=>byId('a').tm.end") - e0 - 12e5) < 1500
    assert m.locator('#steps .item').count() == 2; m.click('#steps .item:nth-child(2) .dot'); assert 'done' in m.locator('#steps .item:nth-child(2)').get_attribute('class'); m.wait_for_timeout(700)
    assert ev("()=>byId('a').check.map(c=>c.done)") == [False, True]
    m.click('#size'); assert m.locator('#next .item').count() == 2 and m.locator('#end').is_visible()
    m.click('#next .item:nth-child(2) .dot'); m.wait_for_timeout(700)   # кружок — только отметка, таймер идёт дальше
    assert ev("()=>[byId('c').done,byId('a').tm.run,!!byId('b').tm]") == [True, True, False]
    m.click('#next .item:nth-child(2) .dot'); m.wait_for_timeout(700); assert ev("()=>byId('c').done") is False
    m.click('#next .item:nth-child(2) .tx'); assert m.locator('#name').inner_text() == 'Покупки'; m.wait_for_timeout(700)
    assert ev("()=>[byId('a').tm.run,byId('c').tm.run]") == [False, True] and m.locator('#name').inner_text() == 'Покупки'
    m.click('#size'); n = ev("()=>S.tasks.length")
    m.evaluate("()=>mini.note()"); m.fill('#noteText', 'черновик'); m.keyboard.press('Escape'); assert card.is_visible(); m.click('#write'); assert m.input_value('#noteText') == 'черновик'
    m.fill('#noteText', 'позвонить маме 10 мин завтра в 9'); m.keyboard.press('Enter'); assert 'Записал' in m.locator('#noteHint').inner_text(); m.wait_for_timeout(700)
    r = ev("()=>{const t=S.tasks[S.tasks.length-1];return [S.tasks.length,t.name,t.at,t.min,t.where,t.due===dayOf(NOW()+864e5),byId('c').tm.run]}"); assert r == [n + 1, 'позвонить маме', '09:00', 10, 'tomorrow', True, True], r
    card.wait_for(state='visible', timeout=3000)
    # запись сделана вчера при закрытом LifeOS: «завтра» — это сегодня, и второй раз она не создаётся; таймер опоздавшим нажатием не запускается
    r = ev("""()=>{const at=Date.now()-864e5,d={items:[{id:'n1',at,act:'new',name:'завтра купить хлеб'},{id:'s1',at,act:'start',item:'b'},{id:'x1',at:Date.now(),act:'new',name:'  '}]},k=S.tasks.length;macActsApply(d);const was=S.macSeen.slice();S.macSeen=[];macActsApply(d);S.macSeen=was;
      const t=byId('mac-n1');return [S.tasks.length-k,t.name,t.where,t.due===dayISO(),byId('b').tm,window.__off||0]}"""); assert r == [1, 'купить хлеб', 'today', True, None, 0], r
    ev("()=>{const t=(id,n)=>Object.assign(task({name:n,min:5}),{id,type:'дела',routine:'morning',where:'today'});S.tasks.push(t('m3','Душ'),t('m4','Чай'),t('m5','Зарядка'));S.day.phase='morning';F.on=false;saveF();startT(byId('m3'))}"); m.wait_for_timeout(700)
    # утром кружок у другой задачи тоже не сбивает идущую
    m.click('#size'); m.click('#next .item:nth-child(2) .dot'); m.wait_for_timeout(700); assert ev("()=>[byId('m5').done,byId('m3').tm.run,byId('m4').tm]") == [True, True, None]; m.click('#size')
    # 20.12 (п. 147): уведомления. Время вышло — свёрнутое окошко раскрывается одно
    m.evaluate("()=>mini.hover(false)"); ev("()=>{S.tasks=S.tasks.filter(t=>!t.routine);S.day.phase='day';F.on=true;['a','b','c'].forEach(i=>{const t=byId(i);t.done=false;t.tm=null;t.acc=0});F.ids['дела']=['a','b'];saveF();startT(byId('a'))}"); m.wait_for_timeout(700)
    cls = lambda: card.get_attribute('class') or ''
    m.dblclick('#name'); assert 'small' in cls(); ev("()=>{byId('a').tm.end=Date.now()-3000;byId('a').tm.rang=true;save()}"); m.wait_for_timeout(700)
    assert 'small' not in cls() and m.locator('#up').is_visible() and m.locator('#upNext').inner_text() == 'Дальше: Обложка, 30 мин' and m.locator('#extra #done').is_visible() and not m.locator('#next').is_visible()
    m.dblclick('#name'); assert 'small' in cls(); m.wait_for_timeout(700); assert 'small' in cls(); m.dblclick('#name')
    m.click('#add15'); m.wait_for_timeout(700); assert not m.locator('#up').is_visible() and ev("()=>byId('a').tm.end>Date.now()+8e5")
    # дело через 9 минут: «Напомнить в …» прячет до начала, потом «Начать» ставит текущую на паузу, хотя дела нет в наборе
    hm = "(ms)=>{const d=new Date(Date.now()+ms);return pad2(d.getHours())+':'+pad2(d.getMinutes())}"
    ev("()=>{const t=byId('d');t.name='Созвон';t.min=20;t.at=(%s)(54e4);save()}" % hm); n1 = m.locator('#notes section.note'); n1.wait_for(state='visible', timeout=8000)
    assert 'Через' in n1.inner_text() and 'Созвон' in n1.inner_text() and 'Сейчас идёт «Монтаж»' in n1.inner_text() and card.is_visible()
    if os.environ.get('SHOT'): m.screenshot(path=os.environ['SHOT'])
    m.evaluate("()=>{const r=Date.now.bind(Date);window.__o=0;Date.now=()=>r()+window.__o}")
    m.evaluate("()=>{window.__o=65e3}"); f = m.locator('#notes button.fold'); f.wait_for(state='visible', timeout=3000); f.click(); assert n1.is_visible()
    n1.locator('button', has_text='Напомнить в').click(); assert m.locator('#notes').inner_text() == ''
    m.evaluate("()=>{window.__o=56e4}"); n1.wait_for(state='visible', timeout=3000); assert 'Начало в' in n1.inner_text(); m.evaluate("()=>{window.__o=0}")
    m.evaluate("()=>{memo={day:dayOf(now())};paint()}"); n1.locator('.ok').click(); assert m.locator('#name').inner_text() == 'Созвон' and not n1.is_visible(); m.wait_for_timeout(800)
    assert ev("()=>[byId('a').tm.run,byId('d').tm.run]") == [False, True] and m.locator('#name').inner_text() == 'Созвон' and cloud('mac-view')['cur']['id'] == 'd'
    ev("()=>complete(byId('d'))"); m.wait_for_timeout(800); assert ev("()=>byId('a').tm.run") is True and m.locator('#name').inner_text() == 'Монтаж'
    # крестик прячет: до начала дела, после начала — на час (п. 149, подробно — test4_115)
    ev("()=>{const t=byId('c');t.at=(%s)(3e5);t.fix=true;save()}" % hm); n1.wait_for(state='visible', timeout=8000); n1.locator('.ic').click(); m.wait_for_timeout(1200); assert not n1.is_visible()
    # вечер: ждёт конца фокуса, потом «Начать вечер» открывает «Закрыть день»
    assert ev("()=>{const e=macEve();return [e.on,e.at===eveHm(eveRel()),e.min>=7]}") == [True, True, True]; m.wait_for_timeout(2500)
    eve = "()=>{const d=__cloud.get('bot-app');d.updatedAt=Date.now();d.eve={on:true,at:(%s)(-6e4),usual:'21:00',n:2,min:40};__cloud.put('bot-app',d)}" % hm
    ev(eve); m.wait_for_timeout(700); assert 'вечер' not in m.locator('#notes').inner_text()
    ev("()=>{pauseT(byId('a'));save()}"); m.wait_for_timeout(2500)
    for _ in range(5):   # LifeOS сам пишет bot-app и может перекрыть подложенный вечер — подкладываем снова
        ev(eve); m.wait_for_timeout(400)
        if n1.is_visible(): break
    assert 'Пора начинать вечер' in n1.inner_text() and '2 дела, примерно 40 мин' in n1.inner_text()
    n1.locator('.ok').click(); m.wait_for_timeout(800); assert ev("()=>[S.day.phase,!!S.day.close,macEve().on]") == ['evening', True, False] and not n1.is_visible()
    # LifeOS сегодня не открывали: вчерашнее «Завтра» — это сегодня, вчерашнее «Сегодня» не напоминает
    r = m.evaluate("()=>{const k=today;today={...k,day:plusDay(dayOf(now()),-1),eve:{on:false,at:'01:00',usual:'21:15',n:3,min:9},tasks:[{id:'q',name:'Врач',type:'дела',where:'tomorrow'},{id:'w',name:'Старое',type:'дела',where:'today'}]};const x=todays();today=k;return [x.tasks.map(t=>t.name),x.eve.at,x.eve.on]}"); assert r == [['Врач'], '21:15', True], r
    ev("()=>{S.day.phase='morning';S.day.evening=false;S.day.close=null;byId('a').tm=null;S.tasks.push(Object.assign(task({name:'Душ',min:5}),{id:'m9',type:'дела',routine:'morning',where:'today'}));F.on=false;saveF();startT(byId('m9'))}"); m.wait_for_timeout(700)
    # другой браузер, где фокус не идёт, «ничего нет» поверх не пишет
    assert ev("()=>read('lifeos.v4.macview')") == 1
    # вход
    m.evaluate("()=>localStorage.setItem('noauth','1')"); m.reload(); m.locator('#gate').wait_for(state='visible'); m.fill('#email', 'a@b.c'); m.fill('#password', 'x'); m.click('#gate button'); card.wait_for(state='visible', timeout=4000)
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
