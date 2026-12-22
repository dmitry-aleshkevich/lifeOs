# 20.12 (OPEN п. 149) · окошко на Mac живёт той же лентой, что экран «День»: «Сейчас», «Ещё успеваешь», «Состоялось?»; время считает одинаково; дело не исчезает без ответа
import datetime, pathlib, re
from playwright.sync_api import sync_playwright
from paths import URL
CLOUD = re.search(r'CLOUD = """(.*?)"""', pathlib.Path(__file__).with_name('test4_113.py').read_text('utf8'), re.S).group(1)
with sync_playwright() as p:
    br = p.chromium.launch(); cx = br.new_context(viewport=dict(width=1400, height=900)); cx.set_default_timeout(6000); cx.add_init_script(CLOUD); errs = []
    cx.route("**/cdn.jsdelivr.net/**", lambda r: r.fulfill(body="", content_type="text/javascript")); cx.clock.install(time=datetime.datetime(2026, 12, 21, 11, 0))
    a = cx.new_page(); a.on("pageerror", lambda e: errs.append("app " + str(e))); a.goto(URL + "/v4/build.html"); a.wait_for_selector('#viewSeg button'); cx.clock.run_for(800); ev = a.evaluate
    ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.habits=[];S.habMade={day:dayISO(),ids:[]};
      const T=(id,n,at,mn,x)=>Object.assign(task({name:n,min:mn,at:at||''}),{id,type:'дела',where:'today'},x||{}),W={type:'работа',where:'',status:'todo'};
      S.tasks=[T('bank','Банк','',45,{till:'16:00'}),T('cut','Монтаж','12:00',120,W),T('call','Созвон','16:30',30,W),T('eat','Поесть','15:00',40),T('mail','Письма','',20),T('gym','Зал','19:00',60,{habit:'h',hday:dayISO()}),T('tom','Врач','09:00',30,{where:'tomorrow'})];F.on=false;save();saveF();render()}""")
    cx.clock.run_for(2500); m = cx.new_page(); m.on("pageerror", lambda e: errs.append("mini " + str(e))); m.set_viewport_size(dict(width=320, height=460)); m.goto(URL + "/mini/index.html"); cx.clock.run_for(3000)
    go = lambda sec: (cx.clock.fast_forward(int(sec * 1000)), cx.clock.run_for(2500)); txt = lambda: re.sub(r'\n+', '|', m.locator('#notes').inner_text()); card = m.locator('#notes section.note'); fold = m.locator('#notes button.fold')
    btn = lambda s: card.locator('button', has_text=s); opt = lambda s: card.locator('.opt', has_text=s); sent = lambda k: m.evaluate("(k)=>JSON.parse(sent)[k]", k); tick = lambda ms=3000: cx.clock.run_for(ms)
    def till(h, mi): go((datetime.datetime(2026, 12, 21, h, mi) - datetime.datetime.fromtimestamp(ev("()=>Date.now()") / 1000)).total_seconds())
    def same():   # время в окошке и в LifeOS — одно и то же
        x = m.evaluate("()=>laneNow(shown()).rows.map(r=>lnTm(r.from)+' '+r.x.name)"); y = ev("()=>lnCalc().rows.filter(r=>r.x&&!r.cont).map(r=>lnTm(r.from)+' '+r.x.t.name)"); assert x == y, (x, y); return x
    assert same() == ['11:00 Банк', '11:55 Письма', '12:20 Монтаж', '15:00 Поесть', '16:30 Созвон', '19:00 Зал'], same()
    # первое дело ленты: сначала строка, через минуту — карточка «Сейчас» на минуту, потом снова строка
    assert txt() == 'Банк|сейчас', txt(); go(62); assert txt() == 'Сейчас|×|Банк|Начать не позже 15:15|▶ Начать|✓ Сделано|Позже ▾|Не сегодня ▾', txt(); go(62); assert txt() == 'Банк|сейчас'
    # строка рядом с часами: то, у чего есть своё время, и сколько дел осталось
    assert sent('left') == 6 and [(x['name'], x['at']) for x in sent('timed')] == [('Монтаж', '12:00'), ('Поесть', '15:00'), ('Созвон', '16:30'), ('Зал', '19:00')], sent('timed')
    # «Позже»: те же варианты и время, что в LifeOS; встаёт сразу, в LifeOS приходит один раз
    fold.click(); btn('Позже').click(); tick(600); got = card.locator('.opt').all_inner_texts(); want = ev("()=>lvLaterOpts(byId('bank')).map(o=>o.l+'\\n'+(o.why||heroHM(o.m)))"); assert got == want and 'не успеешь до 16:00' in got[2], (got, want)
    opt('Через 30 минут').click(); tick(50); now30 = m.evaluate("()=>laneNow(shown()).rows.map(r=>r.x.id)")[:2]; assert now30 == ['mail', 'bank'] and 'Банк' not in txt(); tick(); t = same(); assert t[:2] == ['11:02 Письма', '11:35 Банк'] and ev("()=>[byId('bank').at,byId('bank').till,S.day.hold.at.bank]") == ['11:35', '16:00', '11:35'], t
    go(62); assert 'Сейчас|×|Письма' in txt(); btn('Позже').click(); tick(600); opt('После').click(); tick(); t = same(); assert t[0].endswith('Банк') and t[1].endswith('Письма') and ev("()=>[byId('mail').at,S.day.line.ids.slice(0,2)]") == ['12:30', ['bank', 'mail']], (t, ev("()=>S.day.line"))
    # «Начать»: окошко показывает любое дело ленты и то, что дальше; «Готово» следующее само не запускает
    assert txt() == '', txt(); till(11, 35); assert txt() == 'Сейчас|×|Банк|Начать не позже 15:15|▶ Начать|✓ Сделано|Позже ▾|Не сегодня ▾', txt(); btn('Начать').click(); assert m.locator('#name').inner_text() == 'Банк'; tick(); assert ev("()=>byId('bank').tm.run") and m.locator('#next .tx').all_inner_texts()[0].startswith('Письма') and m.evaluate("()=>view.mode") == 'day'; same(); go(600); same()
    m.evaluate("()=>mini.act('done')"); tick(50); assert not m.locator('#card').is_visible(); tick(); assert ev("()=>[byId('bank').done,S.tasks.some(t=>t.tm&&t.tm.run)]") == [True, False] and fold.filter(has_text='Письма').count() == 1 and card.count() == 0
    # «Не сегодня» — как в LifeOS; «Сделано» тоже
    fold.filter(has_text='Письма').click(); btn('Не сегодня').click(); tick(600); assert card.locator('.days button').all_inner_texts() == ['ср', 'чт', 'пт', 'сб', 'вс'] and card.locator('.opt').count() == 4; opt('Завтра').click(); tick(50); assert 'Письма' not in txt(); tick(); assert ev("()=>[byId('mail').where,byId('mail').moved]") == ['tomorrow', 1]; same()
    # срок поджимает: карточка и поверх идущего таймера, за час до «поздно»; потом строка
    ev("()=>{const t=byId('bank');t.done=false;t.doneAt=0;t.at='';startT(byId('cut'));save();render()}"); tick(); till(14, 10); assert txt() == '', txt(); till(14, 16); assert 'Ещё успеваешь|×|Банк|Начать до 15:15, потом будет поздно|▶ Начать|✓ Сделано' in txt() and m.locator('#card').is_visible(), txt(); go(62); assert txt() == 'Банк|до 15:15', txt()
    # по плану 15:00, а идёт другое: один раз и без строки, дело само ждёт в ленте
    till(15, 1); assert 'По плану в 15:00|×|Поесть|Сейчас идёт «Монтаж»' in txt(), txt(); go(62); assert 'Поесть' not in txt()
    # к сроку уже не успеть: карточка один раз, дальше строка ждёт ответа
    till(15, 20); assert 'Уже не успеть до 16:00|×|Банк|Завтра или прямо сейчас?|▶ Начать|✓ Сделано|Завтра|Не сегодня ▾' in txt(), txt(); go(62); assert txt() == 'Банк|не успел', txt(); till(16, 1); m.evaluate("()=>mini.act('done')"); tick(); go(5)
    assert 'Не успел до 16:00|×|Банк' in txt(), txt(); btn('Завтра').click(); tick(); assert ev("()=>[byId('bank').where,byId('bank').till]") == ['tomorrow', '16:00'] and 'Банк' not in txt(); same()
    # созвон: за 10 минут, в начале, а когда кончился — «Состоялось?»
    till(16, 21); assert re.search(r'Через [89] минут · 16:30\|×\|Созвон\|30 мин\|Напомнить в 16:30\|▶ Начать', txt()), txt()  # часы теста идут и сами: под нагрузкой набегает до минуты
    btn('Напомнить').click(); tick(600); assert 'Созвон' not in txt(); till(16, 31); assert 'Начало в 16:30|×|Созвон' in txt(), txt(); go(62); assert 'Созвон|в 16:30' in txt()
    till(17, 2); assert 'Было в 16:30|×|Созвон|Состоялось?|✓ Состоялось|Отменилось|Завтра|Не сегодня ▾' in txt(), txt(); btn('Состоялось').click(); tick(); assert ev("()=>byId('call').done") and 'Созвон' not in txt()
    # молчишь — строка остаётся, раз в час раскрывается; крестик прячет на час
    go(62); assert 'Сейчас|×|Поесть|По плану в 15:00, 40 мин' in txt(), txt(); go(62); assert txt() == 'Поесть|сейчас', txt(); go(3600); assert 'Поесть' in txt() and card.count() == 1, txt(); card.locator('.ic').click(); tick(600); assert 'Поесть' not in txt(); go(3700); assert 'Поесть' in txt(), txt()
    # привычка со временем — только «Пропустить сегодня»
    ev("()=>{complete(byId('eat'),true)}"); tick(); till(19, 30); go(62); f = fold.filter(has_text='Зал'); f.click() if f.count() else None; btn('Не сегодня').click(); tick(600); assert card.locator('.opt').count() == 1; opt('Пропустить').click(); tick(); assert ev("()=>!byId('gym')") and txt() == '', txt()
    # вечер начался — молчит обо всём, кроме созвона
    ev("()=>{const t=byId('mail');t.where='today';t.due='';const c=byId('call');c.done=false;c.doneAt=0;c.status='todo';c.at='20:00';S.day.phase='evening';save();render()}"); tick(); go(62); assert 'Письма' not in txt(), txt(); till(19, 55); assert 'Созвон' in txt() and 'Письма' not in txt(), txt()
    # LifeOS сегодня ещё не открывали: вчерашнее «Завтра» — сегодня, и ответ на него действует
    r = m.evaluate("""()=>{const k=today,d=dayOf(now());today={...k,day:plusDay(d,-1),phase:'closed',seen:[],tasks:[{id:'q',name:'Врач',type:'дела',where:'tomorrow',at:'10:00',today:false},{id:'j',name:'Ролик',type:'работа',where:'',due:d,at:'',today:false},{id:'w',name:'Старое',type:'дела',where:'today',today:true}]};
      const x=todays().tasks.map(t=>t.name),q=todays().quiet;acts.push({id:'t1',at:now(),act:'later',item:'q',time:'20:30'},{id:'t2',at:now(),act:'out',item:'j',to:'none'});const y=todays().tasks.map(t=>t.name+t.at),l=laneNow(shown()).rows.map(r=>lnTm(r.from)+r.x.name);acts.length-=2;today=k;return [x,q,y,l]}"""); assert r == [['Врач', 'Ролик'], False, ['Врач20:30'], ['20:30Врач']], r
    # ответ из окошка LifeOS ещё не видел, а время там уже то же: порядок соседей — до остановки таймера; два «через 30 минут» на одно время в забитый вечер — место у первого
    both = """(k)=>{const day=dayISO(),T=(id,at,min,x)=>Object.assign(task({name:id,min,at}),{id,type:'дела',where:'today'},x||{}),P=(left,ago)=>({tm:{run:false,sw:false,end:0,left:left*6e4,seg:0,at:NOW()-ago*6e4}});S.day.phase='day';S.day.ask=S.day.was=null;S.day.hold=null;S.day.line=null;S.eve=null;
      if(k==='пауза'){S.tasks=[T('a','',95,P(9,5)),T('b','00:30',40,P(35,9)),T('c','22:00',55),T('d','19:00',80),T('e','',65),T('f','',90)];S.day.line={d:day,ids:['a','b','d','e','f'],at:{b:'00:30',d:'19:00'}}}
      else{S.tasks=[T('a','',80),T('p','20:25',115),T('fx','22:30',115,{fix:true}),T('g','',95)];S.day.hold={d:day,at:{p:'20:25'}}}
      const o=lvLaterAt(byId('a'),'30'),before=JSON.parse(JSON.stringify({day,phase:'day',seen:[],updatedAt:1,lane:lnDoc(),eve:{on:false,at:'21:00',usual:'21:00',bed:'01:00',n:0,min:0},tasks:lnTasks().map(y=>({id:y.id,name:y.name,type:y.type,where:y.where,at:y.at||'',min:y.min||0,today:true}))}));
      BATCH=true;lvLater(byId('a'),heroHM(o.m),Object.assign({k:'30'},o));BATCH=false;const c=lnCalc();return {before,time:heroHM(o.m),from:heroHM(o.from),at:NOW(),rows:c.rows.filter(r=>r.x&&!r.cont).map(r=>lnTm(r.from)+' '+r.x.id),over:c.over.map(x=>x.x.id)}}"""
    seen = {}
    for k in ('пауза', 'забито'):
        x = seen[k] = ev(both, k); w = m.evaluate("(x)=>{today=x.before;view={day:x.before.day,seen:[],mode:'day',cur:null,top:null,list:[],next:[],steps:[]};acts=[{id:'z1',at:x.at,act:'later',item:'a',time:x.time,k:'30',from:x.from}];const r=laneNow(shown()).rows.map(r=>lnTm(r.from)+' '+r.x.id);acts=[];return r}", x)
        assert x['rows'] == w and x['time'] == '20:25', (k, x['rows'], w)
    assert seen['пауза']['rows'][:3] == ['20:25 a', '20:40 b', '22:00 c'] and seen['забито']['rows'][0].endswith(' p') and 'a' in seen['забито']['over'], seen
    # поставил дело после того, что кончается под утро: «05:10» был бы уже завтрашний день, поэтому просто по очереди
    assert ev("()=>{S.day.hold=S.day.line=null;S.tasks=[['n','03:20',100,true],['y','',30]].map(([id,at,min,fix])=>Object.assign(task({name:id,min,at}),{id,type:'дела',where:'today'},fix?{fix}:{}));const d=lnDrop(lnCalc({end:1800}),'y',1);return [d.at,d.ids]}") == [None, ['n', 'y']]
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
