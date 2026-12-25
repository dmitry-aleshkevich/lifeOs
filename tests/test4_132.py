# 25.12 (OPEN п. 175) · день из блоков в окошке на Mac: блок — одна карточка «Начать блок», время то же, что в LifeOS (и когда блок встал частью);
# идёт дело блока, остальные — шагами, «Готово» запускает следующее. Подставное облако — из test4_113.py (в укороченном запуске брать вместе)
import datetime, pathlib, re
from playwright.sync_api import sync_playwright
from paths import URL
CLOUD = re.search(r'CLOUD = """(.*?)"""', pathlib.Path(__file__).with_name('test4_113.py').read_text('utf8'), re.S).group(1)
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.tasks=[];S.habits=[];S.habMade={day:dayISO(),ids:[]};S.projects=[{id:'p1',name:'Ролик',color:'blue',type:'работа'}];S.dayTpl=[];
 const T=(id,n,at,mn,x)=>{const t=Object.assign(task({name:n,min:mn,at:at||''}),{id,type:'дела',where:'today'},x||{});S.tasks.push(t);return t},W={type:'работа',where:'',status:'todo',project:'p1'};
 T('cut','Смонтировать ролик','',120,W);T('thumb','Обложка','',40,W);T('mailw','Ответить заказчику','',15,W);T('call','Созвон с Ильёй','16:30',30,W);T('eat','Поесть','',40);T('mail','Письма','',20);
 S.blocks=[{id:'work',name:'Работа',col:'work',days:[1,2,3,4,5],at:'',take:'работа',items:[]},{id:'clean',name:'Уборка',col:'home',days:[1],at:'',take:'',items:[{id:'k',name:'Кухня',min:5},{id:'r',name:'Комната',min:10},{id:'o',name:'Одежда',min:5}]},
 {id:'gym',name:'Зал',col:'body',days:[1],at:'18:00',take:'',min:60,items:[]}];UI.view='home';F.on=false;save();saveF();render()}"""
WB, CB = 'bk-work-2026-12-21', 'bk-clean-2026-12-21'
with sync_playwright() as p:
    br = p.chromium.launch(); cx = br.new_context(viewport=dict(width=1400, height=900)); cx.set_default_timeout(6000); cx.add_init_script(CLOUD); errs = []
    cx.route("**/cdn.jsdelivr.net/**", lambda r: r.fulfill(body="", content_type="text/javascript")); cx.clock.install(time=datetime.datetime(2026, 12, 21, 14, 0))
    a = cx.new_page(); a.on("pageerror", lambda e: errs.append("app " + str(e))); a.goto(URL + "/v4/build.html"); a.wait_for_selector('#viewSeg button'); cx.clock.run_for(800); ev = a.evaluate
    ev(SEED)
    cx.clock.run_for(2500); m = cx.new_page(); m.on("pageerror", lambda e: errs.append("mini " + str(e))); m.set_viewport_size(dict(width=320, height=460)); m.goto(URL + "/mini/index.html"); cx.clock.run_for(3000)
    go = lambda sec: (cx.clock.fast_forward(int(sec * 1000)), cx.clock.run_for(2500)); txt = lambda: re.sub(r'\n+', '|', m.locator('#notes').inner_text()); card = m.locator('#notes section.note'); fold = m.locator('#notes button.fold')
    btn = lambda s: card.locator('button', has_text=s); opt = lambda s: card.locator('.opt', has_text=s); tick = lambda ms=3000: cx.clock.run_for(ms); T = lambda i, *k: ev("([i,k])=>{const t=byId(i);return t?k.map(x=>t[x]??null):null}", [i, list(k)])
    def same():   # время в окошке и в LifeOS — одно и то же
        x = m.evaluate("()=>laneNow(shown()).rows.map(r=>lnTm(r.from)+' '+r.x.name)"); y = ev("()=>lnCalc().rows.filter(r=>r.x&&!r.cont).map(r=>lnTm(r.from)+' '+r.x.t.name)"); assert x == y, (x, y); return x
    # в 14:00 «Работа» (2 ч 55) до созвона целиком не помещается: до него встаёт монтаж, остаток — после. В окошке время то же
    assert same() == ['14:00 Работа', '16:10 Уборка', '16:30 Созвон с Ильёй', '18:15 Зал', '19:25 Поесть', '20:15 Письма'], same()
    assert ev("()=>lnCalc().rows.filter(r=>r.x).map(r=>lnTm(r.from)+' '+r.x.id+(r.part?' '+r.part:'')+(r.cont?' ост':''))")[:4] == ['14:00 ' + WB + ' 1', '16:10 ' + CB, '16:30 call', '17:10 ' + WB + ' ост']
    # блок — одна карточка: сколько в нём дел и минут, «Начать блок»; «Сделано» одной кнопкой у блока нет
    assert txt() == 'Работа|сейчас', txt(); go(62); assert txt() == 'Сейчас|×|Работа|3 дела · 2 ч 55 мин|▶ Начать блок|Позже ▾|Не сегодня ▾', txt()
    # «Начать блок»: пошло первое дело, остальные дела блока — шагами и в «дальше»
    btn('Начать блок').click(); tick(); assert m.locator('#name').inner_text() == 'Смонтировать ролик' and ev("()=>S.tasks.filter(t=>t.tm&&t.tm.run).map(t=>t.id)") == ['cut'] and m.evaluate("()=>[view.mode,view.top,view.steps.map(s=>s.text)]") == ['day', WB, ['Смонтировать ролик', 'Обложка', 'Ответить заказчику']]
    assert [x.split('\n')[0] for x in m.locator('#next .tx').all_inner_texts()] == ['Обложка', 'Ответить заказчику']; same()
    # «Готово»: следующее дело блока пошло само
    m.evaluate("()=>mini.act('done')"); tick(50); tick(); assert T('cut', 'done') == [True] and ev("()=>S.tasks.filter(t=>t.tm&&t.tm.run).map(t=>t.id)") == ['thumb'] and m.locator('#name').inner_text() == 'Обложка' and T(WB, 'done') == [False]; same()
    # последнее дело блока: блок закрыт, таймеров нет, окошко свернулось
    m.evaluate("()=>mini.act('done')"); tick(50); tick(); assert m.locator('#name').inner_text() == 'Ответить заказчику'; m.evaluate("()=>mini.act('done')"); tick(50); tick()
    assert T(WB, 'done', 'skip') == [True, None] and ev("()=>S.tasks.some(t=>t.tm&&t.tm.run)") is False and not m.locator('#card').is_visible(); same()
    # блок из постоянных дел: «Позже» и «Не сегодня» из окошка двигают весь блок; у «Не сегодня» — «Пропустить сегодня», как у всего, что вернётся само
    go(62); assert txt().startswith('Сейчас|×|Уборка|3 дела · 20 мин|▶ Начать блок'), txt(); btn('Позже').click(); tick(600); got = card.locator('.opt').all_inner_texts(); want = ev("([b])=>lvLaterOpts(byId(b)).map(o=>o.l+'\\n'+(o.why||heroHM(o.m)))", [CB]); assert got == want, (got, want)
    opt('Через 30 минут').click(); tick(); t = same(); assert T(CB, 'at') != [''] and not t[0].endswith('Уборка'), (t, T(CB, 'at'))
    print("ERRORS:", errs)
    br.close()
