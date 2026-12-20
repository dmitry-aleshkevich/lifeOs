# 20.12 (OPEN п. 149) · «Живой день», шаг 3: одна звёздочка, «Дела» — запас, вечер одним вопросом, утро с лентой, «Итоги», возврат к прежней Главной
import datetime
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=true;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.habits=[];S.habMade={day:dayISO(),ids:[]};S.projects=[{id:'pr',name:'Ролик',type:'работа',color:'blue'}];S.eve={day:{d:dayISO(),m:0}};
  const day=dayISO(),T=(id,n,mn,x)=>Object.assign(task({name:n,min:mn}),{id,type:'дела',where:'today'},x||{}),W={type:'работа',where:'',status:'todo',project:'pr'},B={where:'backlog'},M=(id,n,mn,k)=>T(id,n,mn,{routine:k});
  S.tasks=[T('a','Письма',20),T('b','Банк',45),T('c','Монтаж',60,W),T('d','Стирка',15),T('x','Шкаф',60,B),T('y','Лампочка',15,B),T('tm','Врач',40,{where:'tomorrow',due:addDays(day,1),at:'10:30'}),
    T('f1','Химчистка',20,{where:'',due:addDays(day,4)}),T('f2','Подарок',30,{where:'',due:addDays(day,6)}),T('wt','Договор',0,{where:'wait'}),M('m1','Вода',2,'morning'),M('m2','Душ',10,'morning'),M('e1','Посуда',10,'evening'),M('e2','Книга',20,'evening')];
  F.on=false;UI.view='home';UI.open=null;save();saveF();render()}"""
with sync_playwright() as p:
    br = p.chromium.launch(); pg = br.new_context(viewport=dict(width=1440, height=900)).new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None); pg.set_default_timeout(6000)
    pg.add_init_script("if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))}")
    pg.clock.install(time=datetime.datetime(2026, 12, 21, 11, 0)); pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800); ev = pg.evaluate
    w = lambda ms=400: pg.clock.run_for(ms); go = lambda mi: (pg.clock.fast_forward(int(mi * 60000)), w(21000)); T = lambda i, k: ev("([i,k])=>byId(i)[k]??null", [i, k]); row = lambda i: pg.locator('.ln-r[data-ln="%s"]' % i)
    view = lambda v, sys=None: (ev("([v,s])=>{UI.view=v;if(s)UI.sys=s;UI.env='list';UI.open=null;UI.dt=null;render()}", [v, sys]), w()); mains = lambda: ev("()=>S.tasks.filter(isMain).map(t=>t.id)"); txt = lambda q: pg.locator(q).inner_text().replace('\n', ' ')
    ev(SEED); w()
    # одна звёздочка: клавиша над строкой ленты, меню без «важности», на сегодня не больше трёх, главное — первым в очереди
    for i in ('c', 'b', 'a'): row(i).hover(); pg.keyboard.press('s'); w()
    assert mains() == ['a', 'b', 'c'] and row('c').locator('.ln-st').count() == 1 and ev("()=>[byId('c').pick.star,byId('b').pick.star]") == [True, False], mains()
    row('d').hover(); pg.keyboard.press('s'); w(); assert 'd' not in mains() and 'Главных уже три' in txt('#note2')
    row('d').click(button='right'); w(); it = pg.locator('.pop').last.inner_text(); assert 'Главное' in it and 'Важность' not in it and 'В Фокус' not in it, it; pg.keyboard.press('Escape'); w()
    row('a').click(button='right'); w(); pg.locator('.pop button', has_text='Снять звёздочку').click(); w(); assert mains() == ['b', 'c'], mains()
    # звёздочка переезжает вместе с делом и переживает ночь (проверка ниже — на новом дне)
    ev("()=>lvOut(byId('b'),dlTom())"); w(); assert [T('b', 'prio'), T('b', 'pick'), T('b', 'due')] == ['hi', None, '2026-12-22']; ev("()=>lvOut(byId('b'),dayISO())"); w(); assert mains() == ['b', 'c'] and T('b', 'moved') == 1, T('b', 'moved')
    # «Дела» — запас: сегодняшнее одной строкой, группы по дням, Фокуса, минутки и таймлайна справа нет
    view('tasks', 'дела'); assert txt('.zp-day').startswith('Сегодня 3 дела · 1 ч 20'), txt('.zp-day'); heads = pg.locator('.zp .ghead.fold .gt ~ *, .zp .ghead.fold > span:first-child').all_inner_texts()
    group = lambda: ev("()=>Object.fromEntries([...document.querySelectorAll('.zp .ghead.fold')].map(h=>[h.dataset.zp,[...(h.nextElementSibling?.matches('.feed')?h.nextElementSibling:document.createElement('i')).querySelectorAll('.card')].map(c=>c.dataset.cid)]))")
    assert group() == {'tomorrow': ['tm'], 'date': ['f1', 'f2'], 'backlog': ['x', 'y'], 'wait': ['wt']}, (group(), heads); assert pg.locator('.zp .ftime').all_inner_texts()[:3] == ['10:30', 'пт 25', 'вс 27'], pg.locator('.zp .ftime').all_inner_texts()
    assert all(not pg.locator(q).is_visible() for q in ('#fbtn', '#plbtn', '#mzbtn', '#rail')) and pg.locator('#minutka:visible').count() == 0
    # быстрая запись: без дня — в запас, «завтра» — в «Завтра», со временем — сегодня, в ленту
    def quick(s): pg.locator('.qa[data-pos=top] input').fill(s); pg.keyboard.press('Enter'); w(); return ev("()=>zpWhere(S.tasks.reduce((a,t)=>t.name&&(!a||!window.__ids.includes(t.id))?t:a,null))")
    ids = lambda: ev("()=>{window.__ids=S.tasks.map(t=>t.id)}")
    ids(); assert quick('Починить кран') == 'backlog'; ids(); assert quick('Купить хлеб завтра') == 'tomorrow'; ids(); assert quick('Позвонить маме в 18:00') == 'today'; assert 'Позвонить маме' in ' '.join(ev("()=>lnCalc().rows.filter(r=>r.x).map(r=>r.x.t.name)"))
    # перетаскивание меняет день: на «Завтра», на строку «Сегодня», между датами — дата соседа
    def drag(i, q, dy=0.5):
        a = pg.locator('.zp .card[data-cid="%s"] .nm' % i).bounding_box(); pg.mouse.move(a['x'] + 8, a['y'] + 8); pg.mouse.down(); pg.mouse.move(a['x'] + 24, a['y'] - 10, steps=4); w(60)
        b = pg.locator(q).bounding_box(); pg.mouse.move(b['x'] + 90, b['y'] + b['height'] * dy, steps=10); w(60); pg.mouse.up(); w()   # у самого низа окна список листается сам — место цели берём уже в движении
    drag('x', '.zp .ghead[data-zp=tomorrow]'); assert ev("()=>zpWhere(byId('x'))") == 'tomorrow', (T('x', 'where'), T('x', 'due')); drag('y', '.zp-day'); assert ev("()=>zpWhere(byId('y'))") == 'today', T('y', 'where')
    drag('x', '.zp .card[data-cid="f2"]', 0.8); assert T('x', 'due') == '2026-12-27' and 'x' in group()['date'], (T('x', 'due'), group()); pg.keyboard.press('Meta+z'); w(); assert ev("()=>zpWhere(byId('x'))") == 'tomorrow'
    # дело открывается, даже если его карточки на экране нет: панель справа; Esc закрывает
    ev("()=>{UI.open='a';render()}"); w(); assert pg.locator('#peek .pe-ti').inner_text() == 'Письма' and pg.locator('#peek .lv-acts button').first.inner_text() == 'Сделано'; pg.keyboard.press('Escape'); w(); assert pg.locator('#peek').count() == 0
    pg.locator('.zp-day').click(); w(); assert ev("()=>UI.view") == 'home'
    # на «Дне» — слева, лента остаётся; «Сделано» в панели закрывает её
    row('d').locator('b').click(); w(); a, b = pg.locator('#peek').bounding_box(), pg.locator('.ln-lane').bounding_box(); assert a['x'] + a['width'] <= b['x'] + 4 and 'open' in row('d').get_attribute('class'), (a, b)
    pg.locator('#peek .lv-acts button', has_text='Сделано').click(); w(); assert T('d', 'done') and pg.locator('#peek').count() == 0
    # Карандаш живёт на «Дне»
    pg.locator('.ln-top .pn-btn').click(); w(); pg.fill('.pnpop .pn-in', 'купить штатив?'); pg.keyboard.press('Enter'); w(); assert ev("()=>S.pencil[0].text") == 'купить штатив?' and pg.locator('.pnpop .pn-r > span').bounding_box()['width'] > 150; pg.keyboard.press('Escape'); w()
    # план из чата: порядок пунктов — порядок в ленте, звёздочек на сегодня не больше трёх, на другой день — тоже можно
    ev("""()=>planApply({proposals:[{id:'pl-1',src:'planner',day:dayISO(),at:NOW(),items:[{id:'p1',name:'Первое',min:10,time:''},{id:'p2',name:'Второе',min:10,time:'',main:true},{id:'p3',name:'Третье',min:10,time:'',main:true},{id:'p4',name:'Завтрашнее',min:10,time:'',day:dlTom(),main:true}]}]})"""); w()
    assert [x for x in ev("()=>lnOrder(lnCalc())") if x in ('p1', 'p2', 'p3')] == ['p1', 'p2', 'p3'] and mains() == ['p2', 'p4', 'b', 'c'], (ev("()=>lnOrder(lnCalc())"), mains())
    # шаг программы: «не сегодня» = пропустить, тут же не возвращается; завтра придёт сам, поэтому и вечером про него не спрашиваем
    ev("()=>{S.programs=[{id:'ice',name:'Ванна',icon:'◎',start:'2026-12-01',pos:0,log:[],steps:[{t:'Душ',min:5},{t:'Душ',min:6}]}];render()}"); w(); pt = lambda: ev("()=>S.tasks.filter(t=>t.prog).map(t=>t.pday)"); assert pt() == ['2026-12-21']
    ev("()=>hOpenTask(S.tasks.find(t=>t.prog))"); w(); pg.locator('#peek .lv-acts button', has_text='Не сегодня').click(); w(); assert 'завтра вернётся само' in txt('.pop'); pg.locator('.pop button', has_text='Пропустить сегодня').click(); w(); ev("()=>render()"); assert pt() == []
    ev("()=>undoNow()"); w(); assert pt() == ['2026-12-21'] and ev("()=>lnDoc().list.find(x=>byId(x.id).prog).daily") is True
    # вечер одним вопросом: ответы действуют сразу, молчать можно, «Спокойной ночи» закрывает день
    ev("()=>{S.tasks=S.tasks.filter(t=>!/^p\\d/.test(t.id));save();render()}"); go(60 * 10 + 5); assert 'С возвращением' in txt('.ln-now'), txt('.ln-now'); pg.locator('.ln-now .lv-b', has_text='Начать вечер').click(); w()   # вечер наступил, пока был занят: вопрос «Что успел?» его не загораживает
    ask = pg.locator('.nt .lv-ask'); r = lambda n: ask.locator('.lv-r', has_text=n); n0 = ask.locator('.lv-r').count(); assert ev("()=>S.day.phase") == 'evening' and 'Можно ничего не трогать' in ask.inner_text() and n0 == 5 and pg.locator('.ecl').count() == 0, ask.inner_text()
    assert 'Завтра 3 дела' in txt('.nt-tom') and '«Врач» в 10:30' in txt('.nt-tom'), txt('.nt-tom')
    r('Письма').locator('[data-v=done]').click(); w(); r('Банк').locator('[data-v=tom]').click(); w(); assert T('a', 'done') and T('b', 'due') == '2026-12-22' and ask.locator('.lv-r').count() == n0 - 2 and 'Завтра 4 дела' in txt('.nt-tom'), txt('.nt-tom')
    r('Лампочка').locator('[data-v=more]').click(); w(); pg.locator('.pop button', has_text='Без даты').click(); w(); assert ev("()=>zpWhere(byId('y'))") == 'backlog'
    pg.locator('.nt #ntgo').click(); w(); assert ev("()=>[S.day.phase,!!S.days[dayISO()].closed,S.next.d]") == ['closed', True, '2026-12-22'] and 'Без ответа 2 дела' in txt('.closed'), txt('.closed')
    pg.locator('#reopen').click(); w(); assert ev("()=>[S.day.phase,UI.view]") == ['day', 'home']; ev("()=>{eclStart();rItems('evening').forEach(t=>complete(t,true))}"); w(); assert ev("()=>S.day.phase") == 'closed'   # последний пункт рутины закрывает день сам
    # утро: слева рутина, справа вопрос про вчера и лента от конца рутины; звёздочки расставляются тут же
    go(60 * 9); assert ev("()=>[S.day.iso,S.day.phase]") == ['2026-12-22', 'morning'] and 'Вчера осталось' in txt('#view') and pt() == ['2026-12-22'] and 'выбрано вечером' not in txt('#view') and 'день закрыт в' in txt('.msub') and mains() == ['b', 'c'] and T('c', 'prio') == 'hi', (txt('#view')[:300], mains())
    assert 'после рутины' in txt('.ln-lane.morn .ln-line') and ev("()=>ntNow()-planNow()") == 12; pg.locator('.morn .ln-r[data-ln=tm] .ln-sb').click(); w(); assert 'tm' in mains(); pg.locator('#mgo').click(); w(); assert ev("()=>S.day.phase") == 'day' and pg.locator('.ln-day').count() == 1
    # «Итоги»: считаются все дела, плитки переехали сюда; сделанное открывается
    view('stats'); k = pg.locator('.st5 .kpi').all_inner_texts(); assert len(k) == 4 and 'Сделано за 7 дней\n2' in k[0], k; assert 'Письма' in txt('.st4-log') and 'Стирка' in txt('.st4-log') and 'Посуда' not in txt('.st4-log') and pg.locator('.st5 .hband .hcnt').count() == 1, txt('.st4-log')
    pg.locator('.stl-r', has_text='Письма').click(); w(); assert pg.locator('#peek .pe-ti').inner_text() == 'Письма' and ev("()=>UI.view") == 'stats'; pg.keyboard.press('Escape'); w()
    pg.locator('.st5-h .hw-edit').click(); w(); pg.locator('.hbpop [data-kind=cnt]').click(); w(); assert pg.locator('.st5 .hband .hcnt').count() == 0 and pg.locator('.hbpop .hb-day').count() == 0; pg.locator('.hbpop [data-kind=cnt]').click(); w(); pg.mouse.click(5, 5); w()
    # прошедшая дата в запасе — с месяцем, если он другой
    ev("()=>{byId('f2').due='2026-11-30';byId('f1').due='2026-12-19';save()}"); view('tasks', 'дела'); assert pg.locator('.zp .ftime.past').all_inner_texts() == ['30 ноя', 'сб 19'], pg.locator('.zp .ftime').all_inner_texts()
    # красного «просрочено» нет: мягкий цвет и «ждёт решения»
    ev("()=>{const t=byId('c');t.due='2026-12-19';UI.view='tasks';UI.sys='работа';UI.env='kanban';save();render()}"); w(); o = pg.locator('.card[data-cid=c] .ovl'); assert 'Ждёт решения 3 дня' in o.get_attribute('title') and ev("()=>getComputedStyle(document.querySelector('.card[data-cid=c]')).getPropertyValue('--stc').trim()") == '#ffb493'
    # прежняя Главная возвращает и прежний вид: вечер в три шага, «Важное» утром, Фокус, «Просрочено»; обратно — тумблер в «Виджетах»
    view('home'); pg.locator('.ln-more').click(); w(); pg.locator('.pop button', has_text='Прежняя Главная').click(); w(); assert pg.locator('.ln-day').count() == 0 and pg.locator('.hboard').count() == 1
    view('tasks', 'дела'); assert pg.locator('.zp').count() == 0 and pg.locator('#fbtn').is_visible(); ev("()=>{UI.sys='работа';UI.env='kanban';render()}"); w(); assert 'Просрочено' in o.get_attribute('title')
    ev("()=>{UI.view='home';eclStart()}"); w(); assert pg.locator('.ecl').count() == 1 and pg.locator('.nt').count() == 0; ev("()=>{S.day.phase='morning';S.day.close=null;rItems('morning').forEach(t=>{t.done=false});render()}"); w(); assert pg.locator('.pk').count() >= 1 and 'Важное' in txt('#view') and pg.locator('.nt').count() == 0
    ev("()=>{S.day.phase='day';UI.view='home';render()}"); w(); pg.locator('.hw-edit').click(); w(); pg.locator('.hbpop .hb-day').click(); w(); assert pg.locator('.ln-day').count() == 1
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
