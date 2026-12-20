# 20.12 (OPEN п. 149) · «Живой день», шаг 1: «Сделано» / «Позже» / «Не сегодня» на «Сейчас» и в меню карточки; третий перенос; «Вчера осталось»
import datetime
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.habits=[];S.planGen=dayISO();S.tasks=[];
 const T=(id,n,at,mn,x)=>{const t=task({name:n,min:mn,at:at||''},Object.assign({type:'дела',where:'today'},x||{}));t.id=id;S.tasks.push(t);return t};
 T('bank','Сходить в банк','11:00',45);T('cut','Монтаж','12:00',120,{type:'работа',where:'',status:'todo'});T('eat','Поесть','15:00',40);T('gym','Зал','17:00',90);T('mail','Письма','',20);
 UI.view='home';save();heroSet('now')}"""
with sync_playwright() as p:
    br = p.chromium.launch(); pg = br.new_context(viewport=dict(width=1500, height=1000)).new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): этот тест про прежнюю Главную
    pg.add_init_script("if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))}")
    pg.clock.install(time=datetime.datetime(2026, 12, 21, 13, 10)); pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(400)
    pg.set_default_timeout(6000); ev = pg.evaluate; w = lambda ms=300: pg.clock.run_for(ms); H = '#view .hero-now'; name = lambda: pg.locator(H + ' .hero-n').inner_text()
    T = lambda i, *k: ev("([i,k])=>{const t=byId(i);return k.map(x=>t[x]??null)}", [i, list(k)])
    item = lambda s: pg.locator('.pop button', has_text=s)
    def later(s): pg.click(H + ' .lv-b.later'); w(); item(s).click(); w()
    def out(s): pg.click(H + ' .lv-b.out'); w(); item(s).click(); w()
    ev(SEED); w()
    # пропущенное — первым, спокойно: «было в 11:00», без «опоздание N ч»
    assert name() == 'Сходить в банк' and pg.locator(H + ' .hero-tx small').inner_text() == 'было в 11:00' and 'опоздание' not in pg.locator(H).inner_text()
    # у «Позже» сразу видно, во сколько встанет; повторное нажатие закрывает меню
    pg.click(H + ' .lv-b.later'); w(); t = pg.locator('.pop').inner_text().split('\n'); assert t == ['Через 30 минут', '13:40', 'После «Монтаж»', '15:20', 'Вечером', '20:00'], t
    pg.click(H + ' .lv-b.later'); w(); assert pg.locator('.pop').count() == 0
    later('После «Монтаж»'); assert T('bank', 'at', 'where') == ['15:20', 'today'] and name() == 'Монтаж' and 'Cmd+Z' in pg.locator('#note2').inner_text()
    ev("()=>undoNow()"); w(); assert T('bank', 'at') == ['11:00'] and name() == 'Сходить в банк'
    # идущее дело «Позже» ставит на паузу и уступает место следующему; Работа остаётся в своей колонке
    pg.click(H + ' .hero-play'); w(1300); later('Через 30 минут'); assert T('bank', 'at') == ['13:40'] and ev("()=>[byId('bank').tm.run,byId('bank').tm.off]") == [False, 1] and name() == 'Монтаж'
    pg.click(H + ' .hero-play'); w(1300); assert T('cut', 'status') == ['doing']; later('Вечером'); assert T('cut', 'at', 'status') == ['20:00', 'doing'] and name() == 'Сходить в банк'
    ev("()=>startT(byId('bank'))"); assert ev("()=>'off' in byId('bank').tm") is False
    # не влезает до вечера — вариант виден, но с причиной
    ev("()=>{byId('cut').min=900;byId('cut').tm=null;pauseT(byId('bank'));save();render()}"); w(); assert ev("()=>lvLaterOpts(byId('cut')).map(o=>o.why||0)") == [0, 'не влезет до вечера', 'не влезет до вечера']
    ev("()=>{const t=byId('cut');t.min=120;t.tm=null;t.status='todo';byId('bank').tm=null;save();render()}"); w()
    # «Не сегодня»: завтра — с прежним временем из плана, счёт переносов
    assert name() == 'Сходить в банк'; pg.click(H + ' .lv-b.out'); w(); assert pg.locator('.pop .pop-d button').all_inner_texts() == ['ср', 'чт', 'пт', 'сб', 'вс'] and 'вторник' in item('Завтра').inner_text()
    item('Завтра').click(); w(); assert T('bank', 'where', 'due', 'at', 'moved') == ['tomorrow', '2026-12-22', '11:00', 1] and name() == 'Поесть'
    pg.click(H + ' .lv-b.out'); w(); pg.locator('.pop .pop-d button', has_text='пт').click(); w(); assert T('eat', 'due', 'at') == ['2026-12-25', '15:00'] and 'в пятницу' in pg.locator('#note2').inner_text()
    out('Без даты'); assert T('gym', 'where', 'due', 'at') == ['backlog', '', ''] and name() == 'Монтаж'
    # «Жду кого-то» — короткий вопрос, ответ встаёт в «Жду»
    out('Жду кого-то'); pg.fill('.lv-in input', 'ответ заказчика'); pg.keyboard.press('Enter'); w(); assert T('cut', 'status', 'at') == ['wait', ''] and ev("()=>byId('cut').waits[0].text") == 'ответ заказчика'
    ev("()=>undoNow()"); w(); assert T('cut', 'status', 'at', 'waits') == ['todo', '20:00', None]
    out('Уже не нужно'); assert ev("()=>!byId('cut')"); ev("()=>undoNow()"); w(); assert ev("()=>!!byId('cut')")
    # третий перенос: вопрос, а не молчание
    ev("()=>{byId('cut').moved=2;save();render()}"); w(); out('Завтра'); assert 'уже 3-й раз' in pg.locator('.pop .pop-h').inner_text() and T('cut', 'due') == ['']
    item('Сделать 10 минут').click(); w(); assert T('cut', 'min', 'moved') == [10, None]
    ev("()=>{byId('cut').moved=2;save();render()}"); w(); out('Завтра'); item('Разбить').click(); w(); pg.fill('.lv-in input', 'найти файлы 5 мин'); pg.keyboard.press('Enter'); w()
    assert ev("()=>kidsOf(byId('cut')).map(k=>[k.name,k.min])[0]") == ['найти файлы', 5]
    ev("()=>{byId('cut').moved=2;save();render()}"); w(); out('Завтра'); item('Всё равно завтра').click(); w(); assert T('cut', 'due', 'moved', 'status') == ['2026-12-22', 3, 'todo']
    # привычка со временем и блок дня переносу на завтра не подлежат: только пропустить
    r = ev("""()=>{const t=Object.assign(task({name:'Зал',min:60,at:'14:00'},{type:'дела',where:'today'}),{id:'hb',habit:'h',hday:dayISO()});S.tasks.push(t);S.habMade={day:dayISO(),ids:['h']};
      const m=lvOutItems(t,0,0).map(x=>x[0]);lvLater(t,'18:00');const a=t.at;lvOut(t,'del');return [m,a,!byId('hb')]}"""); assert r == [['Пропустить сегодня'], '18:00', True], r
    # метка «опоздание» в списке не гаснет через три часа; в её меню — те же ответы
    ev("()=>{const t=byId('mail');t.at='09:30';UI.view='tasks';UI.sys='дела';UI.env='list';save();render()}"); w(); pg.locator('.card[data-cid=mail] .ovl').click(); w(); t = pg.locator('.pop').inner_text()
    assert 'Сделано' in t and 'Через 30 минут' in t and 'Не сегодня' in t; item('Через 30 минут').click(); w(); assert T('mail', 'at') == ['13:45'] or T('mail', 'at') == ['13:40'], T('mail', 'at')
    # меню карточки: «Перенести ›» знает всё то же
    assert ev("()=>lvMoveItems(byId('mail'),0,0).filter(x=>x[0]).map(x=>x[0])")[:2] == ['На 1 час', 'Через 30 минут'] and ev("()=>lvMoveItems(byId('eat'),0,0)[0][0]") == 'На сегодня'

    # новый день: «Вчера осталось» на месте «Сейчас»
    ev("""()=>{S.tasks=[];const T=(id,n,at,mn,x)=>{const t=task({name:n,min:mn,at:at||''},Object.assign({type:'дела',where:'today'},x||{}));t.id=id;S.tasks.push(t);return t},y=dayISO();
      T('a','Банк','11:00',45);T('b','Письма','',20);T('c','Фото','',60).carry=1;T('d','Старая дата','',15,{where:'backlog',due:addDays(y,-1)});T('e','Сдать ролик','18:00',30,{type:'работа',where:'',status:'todo',due:y});
      T('f','Без срока','',30,{type:'работа',where:'',status:'todo'});T('m','Минутка','',1);T('z','На завтра','09:00',30,{where:'tomorrow'});T('k','Жду','',30,{where:'wait'});
      Object.assign(T('hb','Привычка','10:00',15),{habit:'h',hday:y});byId('a').pick={day:y,star:true,at:1};UI.view='home';save();render()}"""); w()
    pg.clock.fast_forward(20 * 3600 * 1000); w(1500); ev("()=>render()"); w()
    assert ev("()=>[dayISO(),S.day.ask.rows.map(r=>r.id).sort().join('')]") == ['2026-12-22', 'abcde'], ev("()=>S.day.ask")
    A = '#view .hero-now .lv-ask'; rows = pg.locator(A + ' .lv-r'); row = lambda i: pg.locator(A + ' .lv-r[data-lid=%s]' % i)
    assert rows.count() == 5 and 'Осталось 5 дел' in pg.locator(A).inner_text() and row('c').locator('.lv-sg button', has_text='10 минут').count() == 1 and row('a').locator('.lv-sg button', has_text='10 минут').count() == 0
    # ответ по строке, «Ещё» — другой день; экран не перерисовывается, ничего не применено до «Готово»
    row('b').locator('button', has_text='Завтра').click(); row('c').locator('button', has_text='10 минут').click(); row('d').locator('.lv-mo').click(); w(); item('Уже не нужно').click(); w(); row('e').locator('button', has_text='Сделано').click(); w()
    assert T('b', 'where') == ['today'] and 'Не нужно' in row('d').inner_text()
    pg.locator(A + ' .lv-b.main').click(); w(); assert pg.locator(A).count() == 0
    assert T('a', 'where', 'at', 'carry') == ['today', '11:00', None] and ev("()=>isStar(byId('a'))") and T('b', 'where', 'moved') == ['tomorrow', 2] and T('c', 'min', 'carry') == [10, None] and ev("()=>!byId('d')") and T('e', 'done') == [True]
    ev("()=>undoNow()"); w(); assert pg.locator(A).count() == 1 and T('e', 'done') == [False] and ev("()=>!!byId('d')")
    pg.locator(A + ' button', has_text='Всё на завтра').click(); w(); assert ev("()=>['a','b','c','d','e'].map(i=>byId(i).due)") == ['2026-12-23'] * 5 and ev("()=>S.day.ask") is None
    # идёт таймер — вопрос не мешает; на экране утра он вторым шагом, без ответа дела просто остаются в «Сегодня»
    ev("()=>undoNow()"); w(); ev("()=>startT(byId('z'))"); ev("()=>render()"); w(); assert pg.locator(A).count() == 0; ev("()=>{byId('z').tm=null;S.morningOnly=true;S.day.phase='morning';S.tasks.push(Object.assign(task({name:'Душ',min:5}),{id:'r1',type:'дела',routine:'morning',where:'today'}));save();render()}"); w()
    assert [x.strip() for x in pg.locator('.mscr .hub-step').all_inner_texts()] == ['1 · Утро', '2 · Вчера осталось', '3 · Важное'] and pg.locator('.mscr>.lv-ask .lv-r').count() == 5 and pg.locator('.pk-carry').count() == 0
    pg.click('#mgo'); w(); assert ev("()=>['a','b','c'].every(i=>dlOnDay(byId(i),dayISO()))") and ev("()=>S.day.ask.rows.length") == 5

    # ответы из окошка на Mac: «Позже» только своим днём, «Не сегодня» — в любой; «Сделано», нажатое вчера, засчитано вчера; каждое один раз
    r = ev("""()=>{const n=Date.now(),d={items:[{id:'q1',at:n,act:'later',item:'a',time:'18:30'},{id:'q2',at:n,act:'out',item:'b',to:addDays(dayISO(),2)},{id:'q3',at:n-864e5,act:'later',item:'c',time:'19:00'},{id:'q4',at:n-864e5,act:'tick',item:'e'},{id:'q5',at:n,act:'out',item:'d',to:'del'},{id:'q6',at:n,act:'out',item:'z',to:'ерунда'}]};
      macActsApply(d);macActsApply(d);return [byId('a').at,byId('b').due,byId('c').at,byId('e').done,dayOf(byId('e').doneAt),!byId('d'),byId('z').where,S.day.ask.rows.map(x=>x.id).join('')]}""")
    assert r == ['18:30', '2026-12-24', '', True, '2026-12-21', True, 'today', 'ce'] or r[:7] == ['18:30', '2026-12-24', '', True, '2026-12-21', True, 'today'], r
    b = ev("()=>{const d=botDocs()['bot-app'];return [d.tasks.find(t=>t.id==='a').today,d.tasks.find(t=>t.id==='b'),d.eve.bed.length,d.phase,d.seen.slice(-1)[0]]}"); assert b[0] is True and (b[1] is None or b[1]['today'] is False) and b[2] == 5 and b[3] == 'day' and b[4] == 'q6', b
    assert errs == [], errs
    br.close()
print("ERRORS:", errs)
