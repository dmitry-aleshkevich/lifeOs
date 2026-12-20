# 20.12 (OPEN п. 149) · окошко на Mac: дело не исчезает без ответа. Карточка → строка → снова карточка в начале и раз в час; «Сделано», «Позже», «Не сегодня»
import datetime, pathlib, re
from playwright.sync_api import sync_playwright
from paths import URL
CLOUD = re.search(r'CLOUD = """(.*?)"""', pathlib.Path(__file__).with_name('test4_113.py').read_text('utf8'), re.S).group(1)
with sync_playwright() as p:
    br = p.chromium.launch(); cx = br.new_context(viewport=dict(width=1400, height=900)); cx.set_default_timeout(6000); cx.add_init_script(CLOUD); errs = []
    cx.route("**/cdn.jsdelivr.net/**", lambda r: r.fulfill(body="", content_type="text/javascript")); cx.clock.install(time=datetime.datetime(2026, 12, 21, 10, 55))
    a = cx.new_page(); a.on("pageerror", lambda e: errs.append("app " + str(e))); a.goto(URL + "/v4/build.html"); a.wait_for_selector('#viewSeg button'); cx.clock.run_for(800); ev = a.evaluate
    ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.habits=[];S.habMade={day:dayISO(),ids:[]};
      const T=(id,n,at,mn,x)=>Object.assign(task({name:n,min:mn,at:at||''}),{id,type:'дела',where:'today'},x||{});
      S.tasks=[T('bank','Банк','11:00',45),T('cut','Монтаж','12:00',120,{type:'работа',where:'',status:'todo'}),T('eat','Поесть','15:00',40),T('mail','Письма','',20),T('gym','Зал','16:30',60,{habit:'h',hday:dayISO()}),T('tom','Врач','09:00',30,{where:'tomorrow'})];F.on=false;save();saveF();render()}""")
    cx.clock.run_for(2500); m = cx.new_page(); m.on("pageerror", lambda e: errs.append("mini " + str(e))); m.set_viewport_size(dict(width=320, height=420)); m.goto(URL + "/mini/index.html")
    go = lambda sec: (cx.clock.fast_forward(sec * 1000), cx.clock.run_for(2500)); txt = lambda: re.sub(r'\n+', '|', m.locator('#notes').inner_text()); card = m.locator('#notes section.note'); fold = m.locator('#notes button.fold')
    btn = lambda s: card.locator('button', has_text=s); opt = lambda s: card.locator('.opt', has_text=s); cx.clock.run_for(3000)
    # до начала: «Напомнить», «Начать» и оба ответа; через минуту — строка; в 11:00 сама раскрывается
    assert txt().startswith('Через 5 минут · 11:00|') and 'Напомнить в 11:00|▶ Начать|Позже ▾|Не сегодня ▾' in txt(), txt()
    go(70); assert card.count() == 0 and txt() == 'Банк|в 11:00'; go(225); assert 'Начало в 11:00' in txt() and '▶ Начать|✓ Сделано' in txt(), txt()
    # время в вариантах то же, что в LifeOS
    btn('Позже').click(); cx.clock.run_for(600); got = card.locator('.opt small').all_inner_texts(); assert got == ev("()=>lvLaterOpts(byId('bank')).map(o=>heroHM(o.m))") and got == ['11:30', '14:10', '20:00'], got
    btn('Не сегодня').click(); cx.clock.run_for(600); assert card.locator('.days button').all_inner_texts() == ['ср', 'чт', 'пт', 'сб', 'вс'] and card.locator('.opt').count() == 4
    # не ответил — строка остаётся, крестик прячет на час, потом дело возвращается само
    go(70); go(300); assert txt() == 'Банк|было в 11:00', txt(); fold.click(); card.locator('.ic').click(); cx.clock.run_for(600); assert txt() == ''; go(3400); assert txt().startswith('Через') or 'Монтаж' in txt(); go(400); assert 'Банк' in txt()
    # «Позже» отвечает сразу, без LifeOS, и применяется в нём один раз; дело больше не висит до нового времени
    fold.filter(has_text='Банк').click() if fold.filter(has_text='Банк').count() else None; btn('Позже').click(); cx.clock.run_for(300); t30 = opt('Через 30 минут').locator('small').inner_text(); opt('Через 30 минут').click(); cx.clock.run_for(50); assert 'Банк' not in txt(); cx.clock.run_for(3000)
    at = ev("()=>byId('bank').at"); assert at == t30 and 'Банк' not in txt(), (at, t30, txt())
    # Работа со временем — тоже; пропущенных несколько: одна карточка, строки, «Ещё N ждут ответа»
    go(3600 * 5); t = txt(); assert card.count() == 1 and fold.count() == 3 and 'Ещё 1 ждёт ответа' in t and 'Монтаж' in t, t
    go(70); assert card.count() == 0 and fold.count() == 3 and 'Ещё 2 ждут ответа' in txt(), txt()
    fold.filter(has_text='Монтаж').click(); btn('Сделано').click(); cx.clock.run_for(3000); assert ev("()=>byId('cut').done") and 'Монтаж' not in txt()
    fold.filter(has_text='Банк').click(); btn('Не сегодня').click(); opt('Завтра').click(); cx.clock.run_for(200); assert 'Банк' not in txt(); cx.clock.run_for(3000)
    assert ev("()=>{const t=byId('bank');return [t.where,t.due,t.at,t.moved]}") == ['tomorrow', '2026-12-22', '11:00', 1] and 'Банк' not in txt()
    # привычка со временем — только «Пропустить сегодня»
    fold.filter(has_text='Зал').click(); btn('Не сегодня').click(); assert card.locator('.opt').all_inner_texts()[0].startswith('Пропустить сегодня') and card.locator('.opt').count() == 1; opt('Пропустить').click(); cx.clock.run_for(3000); assert ev("()=>!byId('gym')")
    # идёт таймер — пропущенное не раскрывается само, строка остаётся; вечер начался — молчит
    ev("()=>{F.on=true;F.ids['дела']=['mail'];saveF();startT(byId('mail'))}"); cx.clock.run_for(2500); go(3700); assert card.count() == 0 and fold.count() == 1 and 'Поесть' in txt(), txt()
    ev("()=>{pauseT(byId('mail'));byId('mail').tm=null;S.day.phase='evening';save()}"); go(5); assert 'Поесть' not in txt(), txt()
    # LifeOS сегодня ещё не открывали: вчерашнее «Завтра» — сегодня, и ответ на него действует
    r = m.evaluate("""()=>{const k=today,d=dayOf(now());today={...k,day:plusDay(d,-1),phase:'closed',seen:[],tasks:[{id:'q',name:'Врач',type:'дела',where:'tomorrow',at:'10:00',today:false},{id:'j',name:'Ролик',type:'работа',where:'',due:d,at:'',today:false},{id:'w',name:'Старое',type:'дела',where:'today',today:true}]};
      const x=todays().tasks.map(t=>t.name),q=todays().quiet;acts.push({id:'t1',at:now(),act:'later',item:'q',time:'18:00'},{id:'t2',at:now(),act:'out',item:'j',to:'none'});const y=todays().tasks.map(t=>t.name+t.at);acts.length-=2;today=k;return [x,q,y]}"""); assert r == [['Врач', 'Ролик'], False, ['Врач18:00']], r
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
