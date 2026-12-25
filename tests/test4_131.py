# 25.12 (OPEN п. 175) · день из блоков: телефон (кнопки в ряд, листы снизу), «Хотя бы 10 минут», пустой блок и «Что берём?», свои блоки (правка, новый, удаление),
# окошко на Mac и виджет, вечер, утро, новый день
import datetime
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.tasks=[];S.habits=[];S.projects=[{id:'p1',name:'Ролик',color:'blue',type:'работа'}];delete S.blocksOff;S.day.line=null;S.day.ask=null;S.dayTpl=[];S.macSeen=[];
 const T=(id,n,at,mn,x)=>{const t=Object.assign(task({name:n,min:mn,at:at||''}),{id,type:'дела',where:'today'},x||{});S.tasks.push(t);return t},W={type:'работа',where:'',status:'todo',project:'p1'};
 T('cut','Смонтировать ролик','',120,W);T('thumb','Обложка','',40,W);T('mailw','Ответить заказчику','',15,W);T('call','Созвон с Ильёй','16:30',30,W);T('eat','Поесть','',40);T('mail','Письма','',20);T('later','Сценарий','',60,Object.assign({},W,{due:'2026-12-28',status:''}));
 S.blocks=[{id:'work',name:'Работа',col:'work',days:[1,2,3,4,5],at:'',take:'работа',items:[]},{id:'clean',name:'Уборка',col:'home',days:[1],at:'',take:'',items:[{id:'k',name:'Кухня',min:5},{id:'r',name:'Комната',min:10},{id:'o',name:'Одежда',min:5}]},
 {id:'gym',name:'Зал',col:'body',days:[1],at:'18:00',take:'',min:60,items:[]}];['bkRest','bkFin','bkSp','bkExp','bkSh','open'].forEach(k=>{UI[k]=null});UI.view='home';F.on=false;save();saveF();render()}"""
RECT = "(s)=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top),Math.round(r.right),Math.round(r.bottom)]}"
WB, CB, GB = 'bk-work-2026-12-21', 'bk-clean-2026-12-21', 'bk-gym-2026-12-21'
with sync_playwright() as p:
    br = p.chromium.launch(); errs = []
    cx = br.new_context(viewport=dict(width=390, height=844), is_mobile=True, has_touch=True); pg = cx.new_page()
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.add_init_script("if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))}")
    pg.clock.install(time=datetime.datetime(2026, 12, 21, 13, 10)); pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800)
    pg.set_default_timeout(6000); ev = pg.evaluate; w = lambda ms=300: pg.clock.run_for(ms); item = lambda s: pg.locator('.pop button', has_text=s)
    T = lambda i, *k: ev("([i,k])=>{const t=byId(i);return t?k.map(x=>t[x]??null):null}", [i, list(k)])
    lane = lambda: ev("()=>[...document.querySelectorAll('.ln-lane .ln-r')].map(r=>r.querySelector('.ln-t').textContent+' '+r.querySelector('.ln-n b').textContent+((r.querySelector('.ln-n small')||{}).textContent?' ('+r.querySelector('.ln-n small').textContent+')':''))")
    now = lambda: [x for x in pg.locator('.ln-now').inner_text().split('\n') if x.strip()]; sheet = lambda: pg.locator('.bk-sh'); row = lambda i: pg.locator('.ln-r[data-ln="%s"]' % i)
    tops = lambda s: ev("(s)=>[...document.querySelectorAll(s)].map(b=>Math.round(b.getBoundingClientRect().top))", s); undo = lambda: (ev("()=>undoNow()"), w())
    wide = lambda: ev("()=>document.documentElement.scrollWidth<=innerWidth")
    mac = lambda act, it, **k: (ev("([a])=>macActsApply({items:[Object.assign({id:'m'+NOW()+a.act+a.item,at:NOW()},a)]})", [dict(dict(act=act, item=it), **k)]), w())

    # телефон: полоска дня под заголовком, «Сейчас», потом лента; три кнопки под «Начать блок» в один ряд; ничего не вылезает вбок
    ev(SEED); w(1200); a, b, c = ev(RECT, '.bk-strip'), ev(RECT, '.ln-now'), ev(RECT, '.ln-lane')
    assert a[3] <= b[1] and b[3] <= c[1] and a[2] - a[0] > 340 and wide(), (a, b, c)
    assert now()[:2] == ['Пора начинать', 'Работа'] and len(set(tops('.ln-now .lv-acts .lv-b'))) == 1 and pg.locator('.ln-now .lv-acts .lv-b').all_inner_texts() == ['Позже', 'Разбить', 'Не сегодня'], now()
    g = ev(RECT, '.ln-now .bk-go'); assert g[3] - g[1] == 52 and g[2] - g[0] > 300, g
    # быстрых кнопок в строке на телефоне нет: нажал на блок — раскрылся, кнопки внутри
    assert ev("()=>getComputedStyle(document.querySelector('.ln-r.bk-r .ln-q')).display") == 'none'
    row(CB).tap(); w(); assert pg.locator('.bk-in .bk-m').count() == 3 and pg.locator('.bk-in .bk-ia .lv-b').all_inner_texts() == ['Начать блок', 'Разбить', 'Не сегодня'] and wide()
    # «Разбить» — лист снизу во всю ширину, поверх нижнего меню
    pg.locator('.bk-in .bk-ia .lv-b', has_text='Разбить').tap(); w(); ev("()=>Promise.all(document.querySelector('.bk-sh').getAnimations().map(a=>a.finished.catch(()=>0))).then(()=>0)"); r = ev(RECT, '.bk-sh'); assert r[0] == 0 and r[2] == 390 and r[3] == 844 and ev("()=>+getComputedStyle(document.querySelector('.bk-veil')).zIndex") > 100, r
    sheet().locator('.bk-opt').nth(1).tap(); w(); g, tp = sheet().locator('.bk-go').inner_text(), tops('.bk-sh .bk-chip'); assert g == 'Начать 1 дело · 10 мин' and len(tp) == 3 and len(set(tp)) == 1, (g, tp)
    pg.locator('.bk-x').tap(); w(); assert sheet().count() == 0 and T(CB, 'ko') == [['bki-k-2026-12-21', 'bki-r-2026-12-21', 'bki-o-2026-12-21']]
    # идёт блок: «Сделано», «Пропустить», «Хватит» в один ряд; крупный таймер; список «Дальше в блоке»
    pg.locator('.ln-now .bk-go').tap(); w(); assert now()[:4] == ['Работа', '1 из 3', 'Идёт', 'Смонтировать ролик'] and len(set(tops('.ln-now .lv-acts .lv-b'))) == 1 and wide(), now()
    assert pg.locator('.bk-nx .bk-nb').count() == 2 and ev("()=>document.querySelector('.bk-nb').getBoundingClientRect().height") >= 44
    # «Хватит» → на телефоне Cmd+Z нет: в подсказке кнопка «Вернуть»
    pg.locator('.ln-now .lv-b.stop').tap(); w(); assert now()[0] == 'Блок не начат' and len(set(tops('.ln-now .lv-acts .lv-b'))) == 1, now()
    pg.locator('.ln-now .lv-b', has_text='Завтра').tap(); w(); assert T('cut', 'due', 'blk') == ['2026-12-22', 'bk-work-2026-12-22'] and pg.locator('.toast .toast-u').count() == 1
    pg.locator('.toast .toast-u').tap(); w(); assert T('cut', 'due', 'blk') == ['', WB], T('cut', 'due', 'blk')

    # «Хотя бы 10 минут»: с самого короткого дела; после десятой минуты на границе дел — «Десять минут есть»
    ev(SEED); w(); pg.locator('.ln-now .lv-b.later').tap(); w(); item('Хотя бы 10 минут').tap(); w()
    assert now()[:5] == ['Работа', '1 из 3', 'Идёт', 'хотя бы 10 минут', 'Ответить заказчику'] and T(WB, 'ko') == [['mailw', 'thumb', 'cut']], now()
    pg.clock.fast_forward(60000 * 11); w(); pg.locator('.ln-now .lv-b.ok').tap(); w()
    assert now() == ['Десять минут есть', 'Осталось 2 ч 40', 'Обложка · Смонтировать ролик', 'Продолжить блок', 'Доделать сегодня в 13:50', 'Завтра', 'Без даты'] and ev("()=>!S.tasks.some(t=>t.tm&&t.tm.run)"), now()
    pg.locator('.ln-now .bk-go').first.tap(); w(); assert now()[:4] == ['Работа', '2 из 3', 'Идёт', 'Обложка'], now()
    # короткое дело раньше десятой минуты — следующее идёт само, вопроса нет
    ev(SEED); w(); row(CB).tap(); w(); pg.locator('.bk-in .bk-ia .lv-b', has_text='Начать блок').tap(); w(); assert now()[:4] == ['Уборка', '1 из 3', 'Идёт', 'Кухня'], now()
    pg.clock.fast_forward(60000 * 4); w(); pg.locator('.ln-now .lv-b.ok').tap(); w(); assert now()[:4] == ['Уборка', '2 из 3', 'Идёт', 'Комната'], now()

    # окошко на Mac: блок в ленте — одна строка с числом дел и длинами, идущее дело блока — с шагами блока
    ev(SEED); w(); d = ev("()=>lnDoc().list.map(x=>[x.id,x.min,x.block||0,(x.parts||[]).join('+')])")
    assert d == [['call', 30, 0, ''], [GB, 60, 1, ''], [WB, 175, 3, '120+40+15'], [CB, 20, 3, '5+10+5'], ['eat', 40, 0, ''], ['mail', 20, 0, '']], d
    mac('start', WB); v = ev("()=>{const d=mvDoc();return [d.cur.id,d.top,d.steps.map(s=>s.id+(s.done?'+':'')),d.next.map(x=>x.id),d.list.slice(0,2).map(x=>[x.id,x.block||0])]}")
    assert v == ['cut', WB, ['cut', 'thumb', 'mailw'], ['thumb', 'mailw'], [[WB, 3], ['call', 0]]] and ev("()=>lnDoc().list[0]") == dict(id=WB, name='Работа', min=0, rest=55, block=3, front=1, daily=True), v
    # «Готово» в окошке — следующее дело блока пошло само; «Сделано» у блока (виджет, список) — только его текущее дело, блок целиком одной кнопкой не закрыть
    mac('done', 'cut'); assert T('cut', 'done') == [True] and ev("()=>byId('thumb').tm.run") and now()[:4] == ['Работа', '2 из 3', 'Идёт', 'Обложка'], now()
    mac('tick', CB); assert T('bki-k-2026-12-21', 'done') == [True] and T('bki-r-2026-12-21', 'done') == [False] and T(CB, 'done') == [False]
    ev("([a])=>phActsApply({items:[Object.assign({id:'p'+NOW(),at:NOW()},a)]})", [dict(act='done', item=CB)]); w(); assert T('bki-r-2026-12-21', 'done') == [True] and T('bki-o-2026-12-21', 'done') == [False]
    mac('tick', GB); assert T(GB, 'done', 'skip') == [True, None] and T('bki-self-gym-2026-12-21', 'done') == [True]   # блок из одного дела закрывается целиком
    # «Позже» и «Не сегодня» из окошка — весь блок
    mac('later', CB, time='15:00', k='30'); assert T(CB, 'at') == ['15:00'] and any(x.startswith('15:00 Уборка') for x in lane()), lane()
    mac('out', CB, to='del'); assert T(CB, 'done', 'skip') == [True, None] and T('bki-o-2026-12-21', 'id') is None and not any('Уборка' in x for x in lane())   # закрыт тем, что успел; несделанное постоянное дело сегодня пропущено
    # вечер: в «осталось» — обычные дела блока, не сам блок; в «сделано» — дела, не блоки
    assert ev("()=>ntLeft().map(t=>t.name)") == ['Обложка', 'Ответить заказчику', 'Поесть', 'Письма', 'Созвон с Ильёй'] and ev("()=>ntDone().map(t=>t.name).sort()") == ['Зал', 'Комната', 'Кухня', 'Смонтировать ролик'], ev("()=>[ntLeft().map(t=>t.name),ntDone().map(t=>t.name)]")

    # новый день: вчерашние блоки и их постоянные дела исчезли, обычные дела остались и сами легли в сегодняшний блок
    ev("()=>{pauseT(byId('thumb'));save()}"); pg.clock.fast_forward(21 * 3600 * 1000); ev("()=>{render();S.day.phase='day';S.day.ask=null;UI.view='home';save();render()}"); w()
    assert ev("()=>dayISO()") == '2026-12-22' and T(WB, 'id') is None and T('bk-work-2026-12-22', 'ko') == [['thumb', 'mailw']] and T('thumb', 'blk') == ['bk-work-2026-12-22'], ev("()=>S.tasks.filter(t=>t.bk||t.blk).map(t=>[t.id,t.blk||''])")
    assert ev("()=>S.tasks.filter(t=>(t.bk||/^bki:/.test(t.tpl||''))&&!t.done).map(t=>t.id)") == ['bk-work-2026-12-22'] and lane()[0].endswith('Работа (2 дела)') and not any('Уборка' in x or 'Зал' in x for x in lane()), lane()
    # прошлые закрытые блоки хранятся две недели, потом уходят
    assert T(GB, 'done') == [True]; pg.clock.fast_forward(15 * 86400 * 1000); ev("()=>{render();S.day.phase='day';S.day.ask=null;UI.view='home';save();render()}"); w(); assert T(GB, 'id') is None and T('bki-self-gym-2026-12-21', 'id') is None
    br.close()

    # свои блоки — на экране Mac: правка сегодняшнего блока сразу видна, новый блок, удаление, пустой блок «Работа»
    br = p.chromium.launch(); pg = br.new_context(viewport=dict(width=1440, height=1000)).new_page()
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.add_init_script("if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))}")
    pg.clock.install(time=datetime.datetime(2026, 12, 21, 13, 10)); pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(400)
    pg.set_default_timeout(6000); ev = pg.evaluate; ev(SEED); w()
    # чат-планировщик видит дела по порядку (блок раскрыт) и сами блоки; его порядок переставляет дела внутри блока, а в ленте — блоки и отдельные дела
    v = ev("()=>plannerView(NOW()).lane"); K = ['bki-k-2026-12-21', 'bki-r-2026-12-21', 'bki-o-2026-12-21']
    assert v['order'] == ['cut', 'thumb', 'mailw', 'call'] + K + ['eat', 'bki-self-gym-2026-12-21', 'mail'] and v['over'] == [], v
    assert v['blocks'] == [dict(id=WB, name='Работа', min=175, tasks=['cut', 'thumb', 'mailw']), dict(id=CB, name='Уборка', min=20, tasks=K), dict(id=GB, name='Зал', min=60, tasks=['bki-self-gym-2026-12-21'])], v['blocks']
    assert ev("()=>poOrder(['mailw','cut','mail','eat','thumb'])") == 5 and T(WB, 'ko') == [['mailw', 'cut', 'thumb']] and ev("()=>plannerView(NOW()).lane.order") == ['mailw', 'cut', 'thumb', 'call'] + K + ['mail', 'bki-self-gym-2026-12-21', 'eat']
    assert ev("()=>{write('lifeos.v4.homeday','off');const l=plannerView(NOW()).lane;localStorage.removeItem('lifeos.v4.homeday');return [!!l.blocks,l.order.some(i=>/^bk/.test(i))]}") == [False, False]   # прежний вид: витрина как была
    ev(SEED); w()
    pg.click('.bk-hb'); w(); sheet().locator('.bk-tr', has_text='Уборка').click(); w(); assert sheet().locator('h3').inner_text() == 'Блок «Уборка»' and sheet().locator('.bk-it').count() == 3 and sheet().locator('.bk-chips.days .bk-chip.on').all_inner_texts() == ['пн']
    pg.click('.bk-plus'); w(); assert ev("()=>document.activeElement.closest('.bk-it')===[...document.querySelectorAll('.bk-it')].pop()"); pg.keyboard.type('Полы'); sheet().locator('.bk-it input[type=number]').last.fill('15')
    sheet().locator('.bk-it input[type=text]').first.fill('Кухня и плита'); sheet().locator('.bk-it .bk-del').nth(2).click(); w(); assert sheet().locator('.bk-it').count() == 3 and sheet().locator('.bk-it input[type=text]').first.input_value() == 'Кухня и плита'   # перерисовка листа набранное не теряет
    sheet().locator('.bk-chips.days .bk-chip', has_text='сб').click(); w(); pg.fill('.bk-f input[type=time]', '19:00'); sheet().locator('.lv-b.main').click(); w()
    assert sheet().locator('.bk-tr').nth(1).inner_text() == 'Уборка\nпн, сб · не раньше 19:00 · 3 дела · 30 мин', sheet().locator('.bk-tr').nth(1).inner_text()
    pg.keyboard.press('Escape'); w(); assert sheet().count() == 0 and ev("([b])=>S.tasks.filter(t=>t.blk===b).map(t=>[t.name,t.min])", [CB]) == [['Кухня и плита', 5], ['Комната', 10], ['Полы', 15]] and T(CB, 'at') == ['19:00'] and '19:10 Уборка (3 дела · не раньше 19:00)' in lane(), lane()
    undo(); assert ev("()=>S.blocks[1].items.map(x=>x.name)") == ['Кухня', 'Комната', 'Одежда'] and ev("([b])=>S.tasks.filter(t=>t.blk===b).map(t=>t.name)", [CB]) == ['Кухня', 'Комната', 'Одежда']
    # новый блок без дел — одно дело с именем блока на полчаса; встаёт в ленту сегодня же
    pg.click('.bk-hb'); w(); sheet().locator('.bk-foot .lv-b', has_text='Новый блок').click(); w(); sheet().locator('.lv-b.main').click(); w(); assert 'Назови блок' in pg.locator('.toast').inner_text() and sheet().locator('h3').inner_text() == 'Новый блок'
    pg.fill('.bk-f input[type=text]', 'Прогулка'); sheet().locator('.lv-b.main').click(); w(); pg.keyboard.press('Escape'); w()
    nb = ev("()=>S.blocks[3]"); assert nb['name'] == 'Прогулка' and nb['days'] == [1] and nb['col'] == 'home' and any(x.endswith('Прогулка') for x in lane()) and row('bk-%s-2026-12-21' % nb['id']).locator('.bk-min').inner_text() == '30 мин', lane()
    # удаление: блок уходит из набора и из сегодняшней ленты; Cmd+Z возвращает
    pg.click('.bk-hb'); w(); sheet().locator('.bk-tr', has_text='Прогулка').click(); w(); pg.click('.bk-foot .bk-off'); w(); item('Удалить блок').click(); w(); pg.keyboard.press('Escape'); w()
    assert ev("()=>S.blocks.length") == 3 and not any('Прогулка' in x for x in lane()) and 'удалён' in pg.locator('.toast').inner_text(); undo(); assert ev("()=>S.blocks.length") == 4 and any('Прогулка' in x for x in lane())
    # на сегодня рабочих дел нет — блок «Работа» зовёт взять одно-три из запаса
    ev(SEED); ev("()=>{['cut','thumb','mailw'].forEach(i=>{const t=byId(i);t.due='2026-12-28';t.status=''});save();render()}"); w()
    assert lane()[0] == '13:10 Работа (пока пусто)' and now() == ['Пора начинать', 'Работа', 'На сегодня здесь пусто. Возьми одно-три дела из запаса.', 'Выбрать дела', 'Позже', 'Не сегодня'], now()
    assert ev("()=>lnDoc().list.map(x=>x.id)") == ['call', GB, CB, 'eat', 'mail']   # пустой блок в окошко на Mac и в виджет не уходит: там с ним нечего делать
    pg.click('.ln-now .bk-go'); w(); assert sheet().locator('h3').inner_text() == 'Работа: что берём?' and sheet().locator('.bk-opt b').all_inner_texts() == ['Смонтировать ролик\nРолик', 'Обложка\nРолик', 'Ответить заказчику\nРолик', 'Сценарий\nРолик'] and sheet().locator('.bk-go').is_disabled()
    for i in range(4): sheet().locator('.bk-opt').nth(i).click(); w()
    assert sheet().locator('.bk-opt[aria-pressed=true]').count() == 3 and 'Не больше трёх' in pg.locator('.toast').inner_text() and sheet().locator('.bk-go').inner_text() == 'Взять 3 дела и начать'
    sheet().locator('.bk-opt').nth(2).click(); w(); sheet().locator('.bk-go').click(); w()
    assert sheet().count() == 0 and now()[:4] == ['Работа', '1 из 2', 'Идёт', 'Смонтировать ролик'] and T('cut', 'due', 'status', 'blk') == ['2026-12-21', 'doing', WB] and T('thumb', 'due', 'blk') == ['2026-12-21', WB] and T('mailw', 'blk') == [None], now()
    undo(); assert T('cut', 'due', 'blk') == ['2026-12-28', None] and lane()[0] == '13:10 Работа (пока пусто)'
    # утро: блоки стоят в ленте плана, запускать их оттуда нельзя; прежняя Главная блоков не знает
    ev(SEED); ev("()=>{const M=(id,n,mn)=>Object.assign(task({name:n,min:mn}),{id,type:'дела',where:'today',routine:'morning'});S.tasks.push(M('m1','Вода',2),M('m2','Душ',10));S.morningOnly=true;S.day.phase='morning';save();render()}"); w(600)
    assert pg.locator('.ln-lane.morn .ln-r.bk-r').count() == 3 and pg.locator('.bk-strip').count() == 0 and pg.locator('.bk-hb').count() == 0 and lane()[0] == '13:22 Работа (3 дела)', lane()
    pg.locator('.ln-lane.morn .ln-r.bk-r').first.click(); w(); assert pg.locator('.bk-in .bk-m').count() == 3 and pg.locator('.bk-in .bk-ia .lv-b').count() == 0 and pg.locator('.ln-lane.morn .ln-q button[aria-label^="Начать"]').count() == 0 and pg.locator('.ln-lane.morn .ln-q button[aria-label="Не сегодня"]').count() >= 3
    ev(SEED); w()
    assert ev("()=>{const c=CORE.show;CORE.show=true;UI.sys='дела';const r=mine().filter(t=>t.tpl).map(t=>t.id);CORE.show=c;return r}") == []   # в списках «Дел» блоков нет и с включённым LifeCore
    mac('start', CB); assert ev("()=>{const d=mvDoc();return [d.cur.id,d.cur.name,d.top,d.steps.map(s=>s.text)]}") == ['bki-k-2026-12-21', 'Кухня', CB, ['Кухня', 'Комната', 'Одежда']]; mac('pause', 'bki-k-2026-12-21'); ev(SEED); w()
    ev("()=>{write('lifeos.v4.homeday','off');render()}"); w(); assert pg.locator('.ln-day').count() == 0 and pg.locator('.bk-strip').count() == 0 and ev("()=>!bkOn()&&lnTasks().every(t=>!t.bk)") and ev("()=>lnTasks().some(t=>t.id==='cut')")
    ev("()=>{localStorage.removeItem('lifeos.v4.homeday');render()}"); w(); assert pg.locator('.ln-day').count() == 1 and lane()[0].endswith('Работа (3 дела)')
    print("ERRORS:", errs)
    br.close()
