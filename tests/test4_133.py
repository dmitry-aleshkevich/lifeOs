# 26.12 (OPEN п. 177) · iPhone зовёт сам: лист «Уведомления», подписка этого устройства, витрина push-cfg, журнал push-log,
# нажатие на уведомление и сам v4/sw.js. Уведомления браузера и облако подменены: настоящих сообщений тест не шлёт
# 26.12 (п. 178, «Не пришло»): телефон ведёт сам — лист открывается по ссылке #push и один раз сам со значка, во вкладке Safari три шага до значка,
# со значка одна кнопка «Включить уведомления», на Mac QR-код и след телефона (S.push.seen)
import datetime
from playwright.sync_api import sync_playwright
from paths import URL, ROOT
CLOUD = """(()=>{if(location.protocol==='about:')return;const subs={},K='fake:',get=(id)=>{const r=localStorage.getItem(K+id);return r?JSON.parse(r):null},put=(id,d)=>{localStorage.setItem(K+id,JSON.stringify(d));(subs[id]||[]).forEach(f=>f())};
 window.__cloud={get,put};const doc=(id)=>({set:async(d)=>put(id,d),onSnapshot:(cb)=>{const f=()=>{const d=get(id);cb({exists:!!d,data:()=>d})};(subs[id]=subs[id]||[]).push(f);setTimeout(f,0);return()=>{}}});
 window.claude={use:async(n)=>n==='db'?{collection:()=>({doc,onSnapshot:()=>()=>{}})}:null};
 if(!localStorage.getItem('lifeos.v1'))localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))})()"""
PUSH = """(()=>{const st=window.__push={sub:null,regs:0,subs:0,unsubs:0,asked:0,tested:[],stack:''};
 const mk=()=>({endpoint:'https://web.push.apple.com/e'+st.subs,toJSON(){return{endpoint:this.endpoint,keys:{p256dh:'P'+st.subs,auth:'A'+st.subs}}},async unsubscribe(){st.sub=null;st.unsubs++;return true}});
 const reg={pushManager:{async getSubscription(){return st.sub},async subscribe(o){if(st.nosub)throw new Error('no');st.subs++;st.opts={uvo:o.userVisibleOnly,key:[...o.applicationServerKey]};st.sub=mk();return st.sub}}};
 const sw={async register(u){st.regs++;st.url=u;return reg},ready:Promise.resolve(reg),async getRegistration(){return reg},addEventListener(n,f){if(n==='message')st.onmsg=f}};
 Object.defineProperty(Navigator.prototype,'serviceWorker',{get(){return sw},configurable:true});window.PushManager=function(){};
 window.Notification={permission:'default',requestPermission(){st.asked++;st.stack=new Error().stack;window.Notification.permission=st.deny?'denied':'granted';return Promise.resolve(window.Notification.permission)}};
 window.lifeosPush={async key(){st.keys=(st.keys||0)+1;if(st.nokey)throw new Error('x');return st.key||'BKEY'},async test(s){st.tested.push(s);return st.badtest?{ok:false,status:403,why:'{"reason":"BadJwtToken"}'}:{ok:true}}}})()"""
SAFARI = "delete window.PushManager;window.lifeosPush={async key(){return 'BKEY'},async test(){return {ok:true}}}"   # вкладка Safari на iPhone: уведомлений сайтам там нет
ALONE = "Object.defineProperty(Navigator.prototype,'standalone',{get(){return true},configurable:true})"            # открыто со значка на экране «Домой»
IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Mobile/15E148 Safari/604.1'
# компьютер в тестах — всегда Mac, где бы тесты ни шли (на GitHub это Linux): от этого зависит имя устройства в листе («на этом Mac»)
MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15'
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.tasks=[];S.habits=[];S.projects=[{id:'p1',name:'Ролик',color:'blue',type:'работа'}];delete S.blocksOff;delete S.push;S.day.line=null;S.day.ask=null;S.dayTpl=[];S.macSeen=[];
 const T=(id,n,at,mn,x)=>{const t=Object.assign(task({name:n,min:mn,at:at||''}),{id,type:'дела',where:'today'},x||{});S.tasks.push(t);return t},W={type:'работа',where:'',status:'todo',project:'p1'};
 T('cut','Смонтировать ролик','',120,W);T('thumb','Обложка','',40,W);T('call','Созвон с Ильёй','16:30',30,W);T('mail','Письма','',20);
 S.blocks=[{id:'work',name:'Работа',col:'work',days:[1,2,3,4,5],at:'',take:'работа',items:[]},{id:'clean',name:'Уборка',col:'home',days:[1],at:'',take:'',items:[{id:'k',name:'Кухня',min:5},{id:'r',name:'Комната',min:10},{id:'o',name:'Одежда',min:5}]},
 {id:'gym',name:'Зал',col:'body',days:[1],at:'18:00',take:'',min:60,items:[]}];['bkRest','bkFin','bkSp','bkExp','bkSh','open'].forEach(k=>{UI[k]=null});UI.view='home';F.on=false;localStorage.removeItem('lifeos.v4.push');save();saveF();render()}"""
WHY_PERM = 'Уведомления запрещены. Разреши их: «Настройки» → «Уведомления» → LifeOS, потом включи здесь снова.'
WHY_KEY = 'Отправитель ещё не запущен: нужна одна команда на Mac, она в чате LifeOS.'
WHY_TEST = 'Подписка оформлена, но проверочное уведомление не ушло. Напиши об этом в чат LifeOS. Ответ службы: 403 reason:BadJwtToken.'
with sync_playwright() as p:
    br = p.chromium.launch(); errs = []
    def page(phone=True, alone=True, push=PUSH, seed=True, hash_=''):
        cx = br.new_context(viewport=dict(width=390, height=844), is_mobile=True, has_touch=True, user_agent=IPHONE) if phone else br.new_context(viewport=dict(width=1280, height=800), user_agent=MAC)
        pg = cx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" and not m.text.startswith('Error: no') else None)   # 'no' — нарочный отказ подписки ниже
        for s in [CLOUD, push] + ([ALONE] if alone else []): pg.add_init_script(s)
        pg.clock.install(time=datetime.datetime(2026, 12, 21, 13, 10)); pg.goto(URL + "/v4/build.html" + hash_); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800); pg.set_default_timeout(6000)
        if seed: pg.evaluate(SEED); pg.clock.run_for(1200)
        return pg
    def tools(pg):
        ev = pg.evaluate; w = lambda ms=400: pg.clock.run_for(ms); sh = pg.locator('.bk-sh')
        rows = lambda: ev("()=>[...document.querySelectorAll('.bk-sh .pu-r')].map(r=>[r.querySelector('b').textContent,(r.querySelector('small')||{}).textContent||'',(r.querySelector('.pu-sw')||{getAttribute:()=>null}).getAttribute('aria-checked'),(r.querySelector('small')||{}).className||''])")
        def bell():
            ev("()=>{UI.bkSh=null;render()}"); w(); pg.locator('.bk-hb').tap() if pg.viewport_size['width'] < 600 else pg.locator('.bk-hb').click(); w(); pg.locator('.bk-bell').click(); w()
            ev("()=>Promise.all([...document.querySelectorAll('.bk-sh')].flatMap(e=>e.getAnimations()).map(a=>a.finished.catch(()=>0))).then(()=>0)")
        return ev, w, sh, rows, bell
    cfg = "()=>__cloud.get('push-cfg')"

    # ---------- iPhone, LifeOS открыт со значка ----------
    pg = page(); ev, w, sh, rows, bell = tools(pg)
    # колокольчик — в «Моих блоках», в один ряд с остальными кнопками; пока ничего не включали, настроек и витрины нет
    pg.locator('.bk-hb').tap(); w(); t = ev("()=>[...document.querySelectorAll('.bk-sh .bk-foot > *')].map(b=>Math.round(b.getBoundingClientRect().top+b.getBoundingClientRect().height/2))"); assert len(t) == 3 and max(t) - min(t) <= 1, t
    # узкий телефон (и широкий шрифт, как на GitHub): низ листа — всё равно одна строка, сжимается только подпись «Выключить блоки»
    foot = "()=>{const s=document.querySelector('.bk-sh'),f=[...s.querySelectorAll('.bk-foot > *')].map(b=>b.getBoundingClientRect());return [f.map(r=>Math.round(r.top+r.height/2)),Math.round(f[1].width),f[2].right<=s.getBoundingClientRect().right-15,f[2].width>=70,document.documentElement.scrollWidth<=innerWidth]}"
    pg.set_viewport_size(dict(width=340, height=844)); pg.add_style_tag(content='.bk-sh *{letter-spacing:.05em!important}'); w(); t = ev(foot); assert max(t[0]) - min(t[0]) <= 1 and t[1:] == [44, True, True, True], t
    ev("()=>document.head.lastElementChild.remove()"); pg.set_viewport_size(dict(width=390, height=844)); w(); t = ev(foot); assert max(t[0]) - min(t[0]) <= 1 and t[1:] == [44, True, True, True], t
    r = ev("()=>{const b=document.querySelector('.bk-bell').getBoundingClientRect();return [Math.round(b.width),Math.round(b.height),document.querySelector('.bk-bell').getAttribute('aria-label')]}"); assert r[0] == 44 and r[1] >= 44 and r[2] == 'Уведомления на телефон', r
    bell(); assert sh.locator('h3').inner_text() == 'Уведомления' and ev("()=>document.documentElement.scrollWidth<=innerWidth")
    assert rows() == [['Звать на этом iPhone', 'выключено', 'false', ''], ['Блоку пора', 'и один повтор через 20 минут', 'true', ''], ['Созвон через 10 минут', 'дела со временем «ровно»', 'true', ''], ['Утром: день собран', 'в ', 'true', '']], rows()
    assert sh.locator('.pu-time').input_value() == '10:00' and sh.locator('.bk-foot').count() == 0
    # открыли лист на телефоне — в общих настройках остаётся след (по нему Mac скажет, что осталось); подписок ещё нет
    r = ev("()=>[Object.keys(S.push).sort(),S.push.seen.ua,S.push.seen.app,S.push.seen.can,S.push.seen.perm,'err' in S.push.seen,NOW()-S.push.seen.at<5000]"); assert r == [['morn', 'on', 'seen'], 'iPhone', True, True, 'default', False, True], r
    # ещё не включено — под списком одна большая кнопка, во всю ширину листа, в одну строку и на узком телефоне с широким шрифтом
    go = "()=>{const s=document.querySelector('.bk-sh'),b=s.querySelector('.bk-go'),r=b.getBoundingClientRect(),q=s.getBoundingClientRect();return [b.textContent,Math.round(r.height),Math.round(r.left-q.left)===Math.round(q.right-r.right),r.width>=q.width-50,b.scrollWidth<=b.clientWidth,b.disabled,document.documentElement.scrollWidth<=innerWidth]}"
    assert ev(go) == ['Включить уведомления', 52, True, True, True, False, True], ev(go)
    pg.set_viewport_size(dict(width=340, height=844)); pg.add_style_tag(content='.bk-sh *{letter-spacing:.05em!important}'); w(); assert ev(go) == ['Включить уведомления', 52, True, True, True, False, True], ev(go)
    ev("()=>document.head.lastElementChild.remove()"); pg.set_viewport_size(dict(width=390, height=844)); w()
    assert 'Ночью и после начала вечера телефон молчит' in sh.inner_text()
    r = ev("()=>{const b=document.querySelector('.pu-sw'),a=getComputedStyle(b,'::before'),h=b.getBoundingClientRect();return [h.width,h.height,parseFloat(a.top),parseFloat(a.bottom)]}"); assert r == [52, 32, -8, -8], r   # нажимается зона 48 px
    # включаем: разрешение спрашивается прямо из нажатия (иначе iPhone его не покажет), подписка с ключом отправителя, запись в общих настройках, проверочное уведомление
    sh.locator('.pu-sw').first.tap(); w()
    st = ev("()=>({asked:__push.asked,stack:__push.stack,regs:__push.regs,url:__push.url,subs:__push.subs,opts:__push.opts,tested:__push.tested,want:[...atob('BKEY')].map(c=>c.charCodeAt(0))})")
    assert st['asked'] == 1 and 'wpEnable' in st['stack'] and 'HTMLButtonElement' in st['stack'] and 'async' not in st['stack'], st['stack']
    assert st['url'] == 'sw.js' and st['subs'] == 1 and st['opts'] == dict(uvo=True, key=st['want']) and st['tested'] == [dict(ep='https://web.push.apple.com/e1', p256dh='P1', auth='A1')], st
    P = ev("()=>S.push"); me = ev("()=>JSON.parse(localStorage.getItem('lifeos.v4.push'))"); s1 = P['subs'][0]
    assert P['on'] == dict(block=True, fix=True, morn=True) and P['morn'] == '10:00' and len(P['subs']) == 1 and [s1['ep'], s1['p256dh'], s1['auth'], s1['ua']] == ['https://web.push.apple.com/e1', 'P1', 'A1', 'iPhone'], P
    assert me == dict(id=s1['id'], ep=s1['ep'], key='BKEY', re=0), me
    assert 'seen' not in P and sh.locator('.bk-go').count() == 0, P   # включено: след больше не нужен, большой кнопки нет
    assert rows()[0] == ['Звать на этом iPhone', 'Проверочное уведомление отправлено', 'true', 'good'] and sh.locator('.bk-foot .lv-b').inner_text() == 'Проверить', rows()
    # витрина push-cfg: пояс, переключатели, подписка без лишнего, шаблоны блоков (пустая «Работа» берёт рабочие дела, уборка — три дела по списку, зал — один час в 18:00)
    w(2500); c = ev(cfg); tz = ev("()=>Intl.DateTimeFormat().resolvedOptions().timeZone")
    assert [c['schema'], c['tz'], c['on'], c['morn'], c['subs']] == [1, tz, dict(block=True, fix=True, morn=True), '10:00', [dict(id=s1['id'], ep=s1['ep'], p256dh='P1', auth='A1')]], c
    assert c['blocks'] == [dict(id='work', name='Работа', days=[1, 2, 3, 4, 5], at='', n=0, min=0, take='работа'), dict(id='clean', name='Уборка', days=[1], at='', n=3, min=20, take='', parts=[5, 10, 5]), dict(id='gym', name='Зал', days=[1], at='18:00', n=1, min=60, take='')], c['blocks']
    # «Проверить» шлёт ещё одно; не ушло — говорим прямо
    sh.locator('.bk-foot .lv-b').tap(); w(); assert ev("()=>__push.tested.length") == 2 and rows()[0][1] == 'Проверочное уведомление отправлено'
    ev("()=>{__push.badtest=1}"); sh.locator('.bk-foot .lv-b').tap(); w(); assert rows()[0] == ['Звать на этом iPhone', WHY_TEST, 'true', 'bad'] and ev("()=>__push.tested.length") == 3, rows()[0]; ev("()=>{__push.badtest=0}")
    assert ev("()=>S.push.seen.err") == 'проверочное уведомление не ушло. Ответ службы: 403 reason:BadJwtToken', ev("()=>S.push.seen")   # что ответила служба, видно и с Mac, и из чата
    sh.locator('.bk-foot .lv-b').tap(); w(); assert rows()[0][1] == 'Проверочное уведомление отправлено' and ev("()=>['seen' in S.push,__push.tested.length]") == [False, 4]
    # переключатели и время утра — в общие настройки и в витрину
    sh.locator('.pu-sw').nth(1).tap(); w(); sh.locator('.pu-time').fill('09:30'); sh.locator('.pu-time').dispatch_event('change'); w(2500); c = ev(cfg)
    assert ev("()=>[S.push.on.block,S.push.morn]") == [False, '09:30'] and c['on'] == dict(block=False, fix=True, morn=True) and c['morn'] == '09:30' and rows()[1][2] == 'false' and sh.locator('.pu-time').input_value() == '09:30', c
    sh.locator('.pu-sw').nth(1).tap(); w(); assert ev("()=>S.push.on.block") is True
    # журнал отправителя: «последний раз звал» — в листе
    ev("()=>__cloud.put('push-log',{schema:1,updatedAt:NOW(),day:dayISO(),head:null,first:'',calls:{},morn:0,fix:{},sent:[{at:NOW()-36e5,k:'morn',id:'a',title:'Сегодня 3 блока'},{at:NOW()-18e5,k:'time',id:'b',title:'Пора: Уборка'}],dead:[]})"); w()
    assert sh.locator('.pu-last').inner_text() == 'Последний раз звал сегодня в 12:40: «Пора: Уборка».', sh.locator('.pu-last').inner_text()
    # запись о подписке пропала из общих настроек (слияние правок, копия), а подписка на устройстве жива — запись возвращается, с тем же id
    ev("()=>{S.push.subs=[];save();return wpCheck()}"); w(); r = ev("()=>S.push.subs"); assert len(r) == 1 and [r[0]['id'], r[0]['ep'], r[0]['p256dh'], r[0]['auth']] == [s1['id'], s1['ep'], 'P1', 'A1'] and ev("()=>__push.subs") == 1, r
    # отправитель записал подписку в «недействительные» (iPhone её отозвал): разрешение есть — оформляем заново молча, под новым id
    ev("([id])=>__cloud.put('push-log',{schema:1,updatedAt:NOW(),day:dayISO(),head:null,first:'',calls:{},morn:0,fix:{},sent:[],dead:[id]})", [s1['id']]); w()
    r = ev("()=>[S.push.subs.map(x=>[x.id,x.ep,x.p256dh]),__push.subs,__push.unsubs,JSON.parse(localStorage.getItem('lifeos.v4.push')),!!document.getElementById('note2')]"); id2 = r[0][0][0]
    assert len(r[0]) == 1 and id2 != s1['id'] and r[0][0][1:] == ['https://web.push.apple.com/e2', 'P2'] and r[1:3] == [2, 1] and r[3]['id'] == id2 and r[3]['re'] > 0 and r[4] is False and rows()[0][2] == 'true', r
    # снова умерла в тот же день — второй раз молча не чиним: выключаем и говорим, где включить
    ev("([id])=>__cloud.put('push-log',{schema:1,updatedAt:NOW(),day:dayISO(),head:null,first:'',calls:{},morn:0,fix:{},sent:[],dead:[id]})", [id2]); w()
    r = ev("()=>[S.push.subs,localStorage.getItem('lifeos.v4.push'),document.getElementById('note2').textContent,__push.subs]")
    assert r[0] == [] and r[1] is None and 'Уведомления на этом iPhone выключились. Включи заново: «Блоки» → колокольчик' in r[2] and r[3] == 2 and rows()[0][:3] == ['Звать на этом iPhone', 'выключено', 'false'], (r, rows())
    w(2500); assert ev(cfg)['subs'] == []
    # включили заново и выключили сами: подписка снята, записи нет ни в настройках, ни на устройстве
    sh.locator('.pu-sw').first.tap(); w(); assert ev("()=>[S.push.subs.length,__push.asked,__push.subs]") == [1, 1, 3] and rows()[0][2] == 'true'   # разрешение уже есть — второй раз не спрашиваем
    sh.locator('.pu-sw').first.tap(); w(); assert ev("()=>[S.push.subs,localStorage.getItem('lifeos.v4.push'),__push.unsubs,__push.sub]") == [[], None, 3, None] and rows()[0][:3] == ['Звать на этом iPhone', 'выключено', 'false'] and sh.locator('.bk-foot').count() == 0
    # в разрешении отказано / отправитель ещё не запущен (нет ключа) / подписка не оформилась — причина словами, записи нет
    ev("()=>{Notification.permission='default';__push.deny=1}"); sh.locator('.pu-sw').first.tap(); w(); assert rows()[0] == ['Звать на этом iPhone', WHY_PERM, 'false', 'bad'] and ev("()=>[S.push.subs,__push.subs]") == [[], 3], rows()[0]
    assert ev("()=>[S.push.seen.err,S.push.seen.perm]") == ['разрешение не дано', 'denied'], ev("()=>S.push.seen")
    # запрещено в настройках iPhone — лист говорит об этом сразу, как его открыли, а не после нажатия
    ev("()=>{UI.bkSh=null;render()}"); w(); ev("()=>wpOpen()"); w(); assert rows()[0] == ['Звать на этом iPhone', WHY_PERM, 'false', 'bad'], rows()[0]
    ev("()=>{Notification.permission='granted';__push.deny=0;__push.nokey=1}"); sh.locator('.bk-go').tap(); w(); assert rows()[0] == ['Звать на этом iPhone', WHY_KEY, 'false', 'bad'] and ev("()=>[S.push.subs,__push.subs,S.push.seen.err]") == [[], 3, 'отправитель не отвечает'], rows()[0]
    # подписка не оформилась — причина словами iPhone и в листе, и в следе: по ней видно, что чинить
    ev("()=>{__push.nokey=0;__push.nosub=1}"); sh.locator('.pu-sw').first.tap(); w(); assert rows()[0] == ['Звать на этом iPhone', 'Не получилось оформить подписку. Попробуй ещё раз. Причина: Error: no.', 'false', 'bad'] and ev("()=>S.push.subs") == [], rows()[0]
    assert ev("()=>S.push.seen.err") == 'подписка не оформилась. Причина: Error: no', ev("()=>S.push.seen")
    ev("()=>{__push.nosub=0}"); sh.locator('.pu-sw').first.tap(); w(); assert rows()[0][2] == 'true' and ev("()=>[S.push.subs.length,'seen' in S.push]") == [1, False]
    # раз в сутки сверяем ключ отправителя: тот же — ничего не трогаем и до завтра не спрашиваем; сменился — подписка оформляется заново на новый ключ
    a = ev("()=>[S.push.subs[0].id,__push.subs,__push.keys]"); ev("()=>wpCheck()"); w(); ev("()=>wpCheck()"); w(); b = ev("()=>[S.push.subs[0].id,__push.subs,__push.keys,JSON.parse(localStorage.getItem('lifeos.v4.push')).kc>0]")
    assert b == [a[0], a[1], a[2] + 1, True], (a, b)
    pg.clock.fast_forward(25 * 3600 * 1000); ev("()=>{__push.key='BKEX'}"); ev("()=>wpCheck()"); w(); c = ev("()=>[S.push.subs.length,S.push.subs[0].id,__push.subs,JSON.parse(localStorage.getItem('lifeos.v4.push')).key,__push.opts.key,[...atob('BKEX')].map(c=>c.charCodeAt(0)),!!document.getElementById('note2')]")
    assert c[0] == 1 and c[1] != a[0] and c[2] == a[1] + 1 and c[3] == 'BKEX' and c[4] == c[5] and rows()[0][2] == 'true', c
    # нажали на уведомление, LifeOS открыт на другом экране: показывает «День»
    ev("()=>{UI.bkSh=null;UI.view='habits';render()}"); w(); ev("()=>__push.onmsg({data:{lifeos:'now'}})"); w(); assert ev("()=>[UI.view,document.querySelectorAll('.ln-now').length]") == ['home', 1]
    # LifeOS был закрыт: уведомление открывает его с меткой #now — сразу «День», метка убирается
    ev("()=>{UI.view='habits';render()}"); w(); pg.goto('about:blank'); pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800); assert ev("()=>UI.view") == 'habits'
    pg.goto('about:blank'); pg.goto(URL + "/v4/build.html#now"); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800); assert ev("()=>[UI.view,location.hash]") == ['home', ''], ev("()=>[UI.view,location.hash]")
    # с двух устройств разом: на Mac поменяли переключатель, телефон в это время подписался — после слияния есть и то, и другое
    m = ev("""()=>{const on={block:true,fix:true,morn:true},b={tasks:[]},l={tasks:[],push:{on:Object.assign({},on,{block:false}),morn:'10:00'}},r={tasks:[],push:{on,morn:'10:00',subs:[{id:'d1',ep:'e',p256dh:'p',auth:'a',at:1,ua:'iPhone'}]}};
      return [osMerge(b,l,r).push,osMerge(b,r,l).push]}""")
    assert m[0] == dict(on=dict(block=False, fix=True, morn=True), morn='10:00', subs=[dict(id='d1', ep='e', p256dh='p', auth='a', at=1, ua='iPhone')]) and m[1]['subs'] == m[0]['subs'], m   # подписка не теряется, с какой стороны ни сливай
    m = ev("""()=>{const on={block:true,fix:true,morn:true},b={tasks:[],push:{on,morn:'10:00'}},l={tasks:[],push:{on,morn:'09:00'}},r={tasks:[],push:{on,morn:'10:00',seen:{at:5,ua:'iPhone',app:false,can:false,perm:''}}};return osMerge(b,l,r).push}""")
    assert m == dict(on=dict(block=True, fix=True, morn=True), morn='09:00', seen=dict(at=5, ua='iPhone', app=False, can=False, perm='')), m   # след телефона и правка с Mac живут вместе

    # ---------- iPhone, вкладка Safari: включить здесь нельзя — на экране одно: три шага до значка; настроек и кнопки нет ----------
    pg = page(alone=False, push=SAFARI); ev, w, sh, rows, bell = tools(pg); assert sh.count() == 0; bell(); r = rows()
    assert len(r) == 1 and r[0][0] == 'Звать на этом iPhone' and r[0][2] is None and r[0][1].startswith('iPhone пускает уведомления только из значка на экране «Домой». Один раз:'), r
    li = sh.locator('.pu-steps li').all_inner_texts(); assert len(li) == 3 and li[0].startswith('Нажми «Поделиться»') and 'На экран „Домой“' in li[1] and li[2] == 'Открой LifeOS с нового значка и войди: он сам предложит включить.', li
    assert sh.locator('.bk-go').count() == 0 and sh.locator('.pu-sw').count() == 0 and ev("()=>[S.push.seen.app,S.push.seen.can,(S.push.subs||[]).length,localStorage.getItem('lifeos.v4.pushAsk')]") == [False, False, 0, None] and ev("()=>document.documentElement.scrollWidth<=innerWidth")
    pg.set_viewport_size(dict(width=340, height=700)); pg.add_style_tag(content='.bk-sh *{letter-spacing:.05em!important}'); w()
    r = ev("()=>{const s=document.querySelector('.bk-sh'),q=s.getBoundingClientRect(),l=[...s.querySelectorAll('.pu-steps li')].map(x=>x.getBoundingClientRect());return [l.every(x=>x.right<=q.right-10&&x.left>=q.left+10),q.bottom<=innerHeight+1,q.top>=0,document.documentElement.scrollWidth<=innerWidth]}"); assert r == [True, True, True, True], r
    # ссылка …/v4/#push (QR-код с Mac): лист открывается сам, метка из адреса убирается; при следующем открытии сам уже не выскакивает
    pg = page(alone=False, push=SAFARI, seed=False, hash_='#push'); ev, w, sh, rows, bell = tools(pg)
    assert sh.locator('h3').inner_text() == 'Уведомления' and sh.locator('.pu-steps li').count() == 3 and ev("()=>[location.hash,sessionStorage.getItem('lifeos.v4.pushGo'),UI.view]") == ['', None, 'home'], ev("()=>[location.hash,UI.view]")
    pg.goto('about:blank'); pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800); assert sh.count() == 0
    # метка переживает вход в облако и перезагрузку на новую версию: её держит вкладка, а не адрес
    ev("()=>sessionStorage.setItem('lifeos.v4.pushGo','1')"); pg.reload(); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800); assert sh.locator('h3').inner_text() == 'Уведомления' and ev("()=>sessionStorage.getItem('lifeos.v4.pushGo')") is None
    # открыто со значка, а уведомлений iPhone всё равно не даёт (старый значок) — сказано, что значок надо поставить заново; сам лист не выскакивает
    pg = page(alone=True, push=SAFARI, seed=False); ev, w, sh, rows, bell = tools(pg); assert sh.count() == 0 and ev("()=>localStorage.getItem('lifeos.v4.pushAsk')") is None
    pg.evaluate(SEED); w(1200); bell(); r = rows(); assert len(r) == 1 and r[0][2] is None and r[0][1].startswith('iPhone не даёт этому значку уведомления') and 'Дела лежат в облаке' in r[0][1] and ev("()=>[S.push.seen.app,S.push.seen.can]") == [True, False], r

    # ---------- iPhone, LifeOS первый раз открыт со значка: лист «Уведомления» выходит сам, включается одной кнопкой ----------
    pg = page(seed=False); ev, w, sh, rows, bell = tools(pg)
    assert sh.locator('h3').inner_text() == 'Уведомления' and sh.locator('.bk-go').inner_text() == 'Включить уведомления' and rows()[0][:3] == ['Звать на этом iPhone', 'выключено', 'false'] and ev("()=>localStorage.getItem('lifeos.v4.pushAsk')!=null"), sh.inner_text()
    sh.locator('.bk-go').tap(); w(900); st = ev("()=>({asked:__push.asked,stack:__push.stack,subs:__push.subs,tested:__push.tested.length})")
    assert st['asked'] == 1 and 'wpEnable' in st['stack'] and 'HTMLButtonElement' in st['stack'] and 'async' not in st['stack'] and st['subs'] == 1 and st['tested'] == 1, st   # разрешение — прямо из нажатия
    assert rows()[0] == ['Звать на этом iPhone', 'Проверочное уведомление отправлено', 'true', 'good'] and sh.locator('.bk-go').count() == 0 and sh.locator('.bk-foot .lv-b').inner_text() == 'Проверить' and ev("()=>[S.push.subs.length,'seen' in S.push]") == [1, False], rows()
    pg.goto('about:blank'); pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800); assert sh.count() == 0   # включено — сам больше не выходит
    # закрыл лист, не включив, — второй раз сам не выскакивает: дальше через «Блоки» → колокольчик
    pg = page(seed=False); ev, w, sh, rows, bell = tools(pg); assert sh.locator('h3').inner_text() == 'Уведомления'; sh.locator('.bk-x').tap(); w(); assert sh.count() == 0
    pg.goto('about:blank'); pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800); assert sh.count() == 0 and ev("()=>[(S.push.subs||[]).length,S.push.seen.app,S.push.seen.can]") == [0, True, True]
    # нашёл колокольчик сам раньше, чем лист вышел бы сам, — тоже считается: потом сам не выходит
    pg = page(alone=False, push=PUSH, seed=False); ev, w, sh, rows, bell = tools(pg); assert sh.count() == 0   # вкладка: сам не выходит

    # ---------- iPhone, блоки ещё не включены (26.12: так было у Дмитрия — «Блоки» открывают знакомство, колокольчика там не было) ----------
    pg = page(); ev, w, sh, rows, bell = tools(pg); ev("()=>{delete S.blocks;delete S.blocksOff;save();render()}"); w(1200); assert ev("()=>bkOn()") is False
    row = "()=>{const s=document.querySelector('.bk-sh'),f=[...s.querySelectorAll('.bk-row > *')].map(b=>b.getBoundingClientRect()),g=s.querySelector('.bk-go');return [f.map(r=>Math.round(r.top+r.height/2)),f.map(r=>Math.round(r.height)),Math.round(f[1].width),g.scrollWidth<=g.clientWidth,f[1].right<=s.getBoundingClientRect().right-15,document.documentElement.scrollWidth<=innerWidth]}"
    pg.locator('.bk-hb').tap(); w(); assert sh.locator('h3').inner_text() == 'День из блоков' and sh.locator('.bk-row > *').count() == 2, sh.inner_text()
    t = ev(row); assert max(t[0]) - min(t[0]) <= 1 and t[1:] == [[52, 52], 52, True, True, True], t
    pg.set_viewport_size(dict(width=340, height=844)); pg.add_style_tag(content='.bk-sh *{letter-spacing:.05em!important}'); w(); t = ev(row); assert max(t[0]) - min(t[0]) <= 1 and t[1:3] == [[52, 52], 52] and t[4:] == [True, True], t
    ev("()=>document.head.lastElementChild.remove()"); pg.set_viewport_size(dict(width=390, height=844)); w()
    sh.locator('.bk-bell').tap(); w(); r = rows(); assert r[0][:3] == ['Звать на этом iPhone', 'выключено', 'false'] and len(r) == 4, r
    sh.locator('.pu-sw').first.tap(); w(900); assert rows()[0] == ['Звать на этом iPhone', 'Проверочное уведомление отправлено', 'true', 'good'] and ev("()=>[S.push.subs.length,bkOn()]") == [1, False], rows()
    w(2500); assert ev(cfg)['blocks'] == [] and len(ev(cfg)['subs']) == 1, ev(cfg)   # блоков нет — функция зовёт на дела из ленты
    # тот же лист — из «⋯» на «Дне»
    ev("()=>{UI.bkSh=null;render()}"); w(); pg.locator('.ln-more').tap(); w(); pg.locator('.pop button', has_text='Уведомления на телефон').tap(); w(); assert rows()[0][:3] == ['Звать на этом iPhone', 'включено', 'true'], rows()

    # ---------- Mac: телефон подключается на телефоне, здесь — только что и когда ----------
    pg = page(phone=False, alone=False); ev, w, sh, rows, bell = tools(pg)
    pg.locator('.ln-more').click(); w(); pg.locator('.pop button', has_text='Уведомления на телефон').click(); w(); r = rows()
    assert r[0][0] == 'Телефон ещё не подключён' and r[0][2] is None and r[0][1] == 'Наведи камеру iPhone на код: LifeOS откроется в Safari и сам подскажет, что нажать. На Mac зовёт окошко «LifeOS Фокус».' and len(r) == 4, r
    # QR-код ведёт на LifeOS с меткой #push: тот же рисунок, что даёт библиотека для этого адреса; на Mac ни кнопки, ни следа, ни вопроса
    q = ev("""()=>{const g=document.querySelector('.bk-sh .pu-qr svg'),b=g.getBoundingClientRect(),c=qrcode(0,'M');c.addData(WP_URL);c.make();const n=c.getModuleCount();let d=0;for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(c.isDark(y,x))d++;
      const row=document.querySelector('.bk-sh .pu-r').getBoundingClientRect();return [WP_URL,Math.round(b.width),Math.round(b.height),g.getAttribute('aria-label'),g.getAttribute('viewBox'),(g.querySelector('path').getAttribute('d').match(/M/g)||[]).length===d,n,b.right<=row.right+1&&b.left>=row.left]}""")
    assert q == ['https://dmitry-aleshkevich.github.io/lifeOs/v4/#push', 148, 148, 'QR-код: открыть LifeOS на телефоне', '0 0 37 37', True, 33, True], q
    assert sh.locator('.bk-go').count() == 0 and ev("()=>[S.push===undefined,localStorage.getItem('lifeos.v4.pushAsk')]") == [True, None]
    # след телефона: Mac говорит, что тот уже сделал и что осталось
    seen = lambda o: (ev("(o)=>{S.push={on:{block:true,fix:true,morn:true},morn:'10:00',seen:Object.assign({at:NOW()-18e5,ua:'iPhone',app:true,can:true,perm:'default'},o)};save();bkPaint(true)}", o), w(), rows()[0][1])[2]
    t = seen(dict(app=False, can=False, perm='')); assert t == 'Телефон открывал LifeOS в Safari сегодня в 12:40. Осталось там же: «Поделиться» → «На экран „Домой“», потом открыть LifeOS со значка. На Mac зовёт окошко «LifeOS Фокус».', t
    t = seen(dict()); assert t.startswith('Телефон открывал LifeOS со значка сегодня в 12:40, уведомления ещё не включены: нажми там «Включить уведомления».'), t
    t = seen(dict(can=False)); assert t.startswith('Телефон открывал LifeOS со значка сегодня в 12:40, но этот значок не даёт уведомления: удали его и поставь заново из Safari.'), t
    t = seen(dict(perm='denied', err='разрешение не дано')); assert t.startswith('На телефоне уведомления для LifeOS запрещены. Разреши их там: «Настройки» → «Уведомления» → LifeOS'), t
    t = seen(dict(err='подписка не оформилась. Причина: NotAllowedError: x', at=ev("()=>NOW()-864e5-18e5"))); assert t.startswith('Телефон пробовал включить уведомления вчера в 12:40 — не вышло: подписка не оформилась. Причина: NotAllowedError: x. Напиши об этом в чат LifeOS.'), t
    assert sh.locator('.pu-qr svg').count() == 1 and ev("()=>document.documentElement.scrollWidth<=innerWidth"); ev("()=>{delete S.push;save();bkPaint(true)}"); w()
    sh.locator('.pu-sw').nth(1).click(); w(2500); assert ev("()=>[S.push.on.fix,'subs' in S.push]") == [False, False] and ev(cfg)['on'] == dict(block=True, fix=False, morn=True) and ev(cfg)['subs'] == [], ev("()=>S.push")
    ev("()=>{S.push.subs=[{id:'dx',ep:'https://web.push.apple.com/zz',p256dh:'P',auth:'A',at:NOW(),ua:'iPhone'}];save();bkPaint(true)}"); w(); r = rows()
    assert r[0][:2] == ['Телефон подключён', 'iPhone — с 21.12. На Mac зовёт окошко «LifeOS Фокус».'] and r[0][2] is None and ev("()=>__push.asked") == 0 and sh.locator('.pu-qr').count() == 0, r
    # LifeOS на Mac стоит программой в Dock (у Дмитрия так): там тоже нет переключателя «Звать на этом Mac» — тот же вид, с QR-кодом; сам лист не выходит
    pg3 = page(phone=False, alone=True, seed=False); assert pg3.locator('.bk-sh').count() == 0 and pg3.evaluate("()=>[wpApp(),wpCan(),localStorage.getItem('lifeos.v4.pushAsk')]") == [True, True, None]
    pg3.evaluate(SEED); pg3.clock.run_for(1200); pg3.locator('.ln-more').click(); pg3.clock.run_for(400); pg3.locator('.pop button', has_text='Уведомления на телефон').click(); pg3.clock.run_for(400)
    r3 = pg3.evaluate("()=>[[...document.querySelectorAll('.bk-sh .pu-r b')].map(b=>b.textContent),document.querySelectorAll('.bk-sh .pu-qr svg').length,document.querySelectorAll('.bk-sh .bk-go').length,document.querySelectorAll('.bk-sh .pu-sw').length,S.push===undefined]")
    assert r3 == [['Телефон ещё не подключён', 'Блоку пора', 'Созвон через 10 минут', 'Утром: день собран'], 1, 0, 3, True], r3
    # этот Mac когда-то подписали — переключатель есть, чтобы выключить; телефон в списке отдельно
    pg3.evaluate("()=>{S.push={on:{block:true,fix:true,morn:true},morn:'10:00',subs:[{id:'dm',ep:'https://web.push.apple.com/m',p256dh:'P',auth:'A',at:NOW(),ua:'Mac'},{id:'dp',ep:'https://web.push.apple.com/p',p256dh:'P',auth:'A',at:NOW(),ua:'iPhone'}]};localStorage.setItem('lifeos.v4.push',JSON.stringify({id:'dm',ep:'https://web.push.apple.com/m',key:'BKEY',re:0}));save();bkPaint(true)}"); pg3.clock.run_for(400)
    r3 = pg3.evaluate("()=>[...document.querySelectorAll('.bk-sh .pu-r')].slice(0,2).map(r=>[r.querySelector('b').textContent,r.querySelector('small').textContent,(r.querySelector('.pu-sw')||{getAttribute:()=>null}).getAttribute('aria-checked')])")
    assert r3 == [['Телефон подключён', 'iPhone — с 21.12. На Mac зовёт окошко «LifeOS Фокус».', None], ['Звать на этом Mac', 'включено', 'true']], r3; pg3.close()
    # ссылка #push на Mac тоже открывает лист (и ничего не записывает)
    pg2 = page(phone=False, alone=False, seed=False, hash_='#push'); assert pg2.locator('.bk-sh h3').inner_text() == 'Уведомления' and pg2.evaluate("()=>[location.hash,S.push===undefined]") == ['', True]; pg2.close()

    # ---------- v4/sw.js: любое пришедшее сообщение показывает уведомление; нажатие открывает LifeOS на «Дне» ----------
    r = ev("""async(src)=>{const L={},shown=[],opened=[],posted=[];let wins=[],closed=0;const S0='https://site.example/lifeOs/v4/';
      const self={addEventListener:(n,f)=>{L[n]=f},skipWaiting(){},registration:{scope:S0,showNotification:async(t,o)=>{shown.push([t,o.body,o.tag,o.data.url])}},clients:{claim:async()=>0,matchAll:async()=>wins,openWindow:async(u)=>{opened.push(u)}}};
      new Function('self',src)(self);const run=async(n,e)=>{let p=null;L[n](Object.assign({waitUntil:(x)=>{p=x}},e));await p};
      await run('push',{data:{json:()=>({title:'Пора: Уборка',body:'5 дел, 40 минут. Закончишь в 18:40.',tag:'lifeos-time-x',url:'./#now'})}});
      await run('push',{data:{json:()=>{throw new Error('x')},text:()=>'просто текст'}});await run('push',{data:null});
      const click=(url)=>run('notificationclick',{notification:{close:()=>{closed++},data:url===undefined?undefined:{url}}});
      await click('./#now');await click('https://evil.example/');await click(undefined);
      wins=[{url:'https://other.example/'},{url:S0+'?x=1',postMessage:(m)=>posted.push(m),focus:async()=>{posted.push('focus')}}];await click('./#now');
      return {shown,opened,posted,closed,names:Object.keys(L).sort()}}""", (ROOT / 'v4' / 'sw.js').read_text('utf8'))
    assert r['shown'] == [['Пора: Уборка', '5 дел, 40 минут. Закончишь в 18:40.', 'lifeos-time-x', './#now'], ['LifeOS', 'просто текст', 'lifeos', './#now'], ['LifeOS', '', 'lifeos', './#now']], r['shown']
    assert r['opened'] == ['https://site.example/lifeOs/v4/#now'] * 3 and r['posted'] == [dict(lifeos='now'), 'focus'] and r['closed'] == 4 and r['names'] == ['activate', 'install', 'notificationclick', 'push'], r
    print("ERRORS:", errs); assert not errs; br.close()
