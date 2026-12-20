# 20.12 (OPEN п. 149) · «Живой день» вокруг экрана: «Что успел?», новый день, «после такого-то», чат-планировщик (fix, till, order, lane), быстрая запись и окно даты
import datetime
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.habits=[];S.habMade={day:dayISO(),ids:[]};S.projects=[];
  const T=(id,n,at,mn,x)=>Object.assign(task({name:n,min:mn,at:at||''}),{id,type:'дела',where:'today'},x||{}),W={type:'работа',where:'',status:'todo'};
  S.tasks=[T('a','Письма','',20),T('b','Банк','',45,{till:'16:00'}),T('c','Монтаж','',120,W),T('d','Созвон','12:00',30,{fix:true}),T('e','Зал','19:00',60),T('f','Сдать отчёт','',15,{till:'11:55'})];F.on=false;UI.view='home';save();saveF();render()}"""
with sync_playwright() as p:
    br = p.chromium.launch(); pg = br.new_context(viewport=dict(width=1440, height=900)).new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None); pg.set_default_timeout(6000)
    pg.add_init_script("if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))}")
    pg.clock.install(time=datetime.datetime(2026, 12, 21, 11, 0)); pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800); ev = pg.evaluate
    w = lambda ms=400: pg.clock.run_for(ms); go = lambda mi: (pg.clock.fast_forward(int(mi * 60000)), w(21000)); lane = lambda: ev("()=>lnCalc().rows.filter(r=>r.x&&!r.cont).map(r=>lnTm(r.from)+' '+r.x.t.name)"); ask = pg.locator('.ln-now .lv-ask')
    row = lambda n: ask.locator('.lv-r', has_text=n); ev(SEED); w()
    # «после «Письма»»: время считается от него, а сделал раньше — дело сразу следующее
    assert lane()[:2] == ['11:00 Письма', '11:25 Сдать отчёт'], lane(); ev("()=>{const t=byId('a');startT(byId('f'));lvLater(t,'11:20',{k:'after',after:'f',from:680})}"); w(); assert ev("()=>[byId('a').at,S.day.hold.by.a]") == ['11:20', ['f', '11:20']]
    pg.clock.run_for(60000); ev("()=>{complete(byId('f'),true)}"); w(); assert lane()[0] == '11:01 Письма', lane()
    pg.keyboard.press('Meta+z'); w(); assert '11:20 Письма' in lane(), lane(); ev("()=>{byId('f').tm=null;lnHold('a','by',['f','11:20']);lvLater(byId('f'),'11:35',{k:'30',from:695})}"); w(); assert ev("()=>byId('a').at") == '' and lane()[0] == '11:01 Письма', lane()   # того, за кем стоял, отложили — ждать некого
    # 45 минут без нажатий: «Что успел?» одним списком; созвон и прошедший срок — своими вопросами, остальное по умолчанию «Сегодня»
    ev(SEED); ev("()=>{S.day.hold=null;S.day.line=null;S.day.ask=null;LN_T=0;lnTouch();save();render()}"); go(30); assert ask.count() == 0; go(40)
    assert ask.get_attribute('data-k') == 'back' and 'Прошло 1 ч 10. Что успел?' in ask.inner_text(), ask.inner_text(); names = ask.locator('.lv-t b').all_inner_texts(); assert 'Письма' in names and 'Зал' not in names and 'Созвон' not in names and 'Сдать отчёт' in names, names
    assert 'хотел до 11:55' in row('Сдать отчёт').inner_text() and row('Сдать отчёт').locator('.on').inner_text() == 'Завтра' and row('Письма').locator('.on').inner_text() == 'Сегодня', ask.inner_text()
    row('Письма').locator('[data-v=done]').click(); w(); row('Сдать отчёт').locator('[data-v=today]').click(); w(); ask.locator('.lv-b.main').click(); w()
    assert ev("()=>[byId('a').done,byId('f').done,byId('f').till||'',byId('f').where,S.day.ask]") == [True, False, '', 'today', None] and ask.count() == 0 and lane()[0].endswith('Созвон') and lane()[1].endswith('Сдать отчёт'), lane()   # «сегодня» — срок снят, встаёт первым
    pg.keyboard.press('Meta+z'); w(); assert ev("()=>[byId('a').done,byId('f').till]") == [False, '11:55'] and ask.count() == 1   # вопрос тоже вернулся
    ask.locator('.lv-b.main').click(); w(); go(25); assert ask.get_attribute('data-k') == 'miss' and row('Созвон').locator('button').all_inner_texts()[:3] == ['Состоялось', 'Завтра', 'Отменилось'], ask.inner_text(); row('Созвон').locator('[data-v=del]').click(); ask.locator('.lv-b.main').click(); w(); assert ev("()=>!byId('d')")
    # взялся за дело — про отлучку не спрашивает
    ev("()=>{lnTouch()}"); go(50); n = ask.count(); ev("()=>{startT(byId('c'));render()}"); w(); assert ask.count() == 0 and ev("()=>S.day.ask") is None; ev("()=>{pauseT(byId('c'));render()}")
    # чат-планировщик: fix и till у новых дел и в правке, order переставляет ленту, витрина отдаёт ленту
    ev("""()=>planApply({proposals:[{id:'pl-9',src:'planner',day:dayISO(),at:NOW(),items:[{id:'n1',name:'Стоматолог',min:40,time:'17:00',fix:true},{id:'n2',name:'Посылка',min:20,till:'18:30'},{id:'n3',name:'Книга',min:30,time:''}]}]})"""); w()
    assert ev("()=>[byId('n1').fix,byId('n1').at,byId('n2').till,byId('n2').at,byId('n3').fix,byId('n3').till]") == [True, '17:00', '18:30', '', None, None] and '17:00 Стоматолог' in lane(), lane()
    op = lambda i, ops: (ev("([i,ops])=>planOpsApply({proposals:[{id:i,src:'planner',day:dayISO(),at:NOW(),ops:ops.map((o,k)=>({id:i+'-'+k,...o}))}]})", [i, ops]), w())
    op('pl-10', [dict(op='edit', task='n3', till='19:00'), dict(op='edit', task='n1', time='17:30'), dict(op='edit', task='c', time='18:00', fix=True)]); assert ev("()=>[byId('n3').till,byId('n1').at,byId('n1').fix,byId('c').fix,byId('c').at]") == ['19:00', '17:30', True, True, '18:00']
    op('pl-11', [dict(op='edit', task='c', fix=False, time=''), dict(op='edit', task='n3', till='')]); assert ev("()=>[byId('c').fix,byId('c').at,byId('n3').till]") == [None, '', None]
    o0 = ev("()=>lnOrder(lnCalc())"); free = [x for x in o0 if x in ('b', 'c', 'n3')]; op('pl-12', [dict(op='order', tasks=free[::-1])]); o1 = [x for x in ev("()=>lnCalc().list.map(x=>x.id)") if x in free]; assert o1 == free[::-1], (o0, o1)
    v = ev("()=>{const d=plannerView(NOW());return [d.lane,d.tasks.find(x=>x.id==='n1').fix,d.tasks.find(x=>x.id==='n2').till]}"); assert v[0]['evening'] == ev('()=>lnTm(lnEnd())') and set(v[0]) == {'evening', 'order', 'over'} and v[1] is True and v[2] == '18:30', v
    # быстрая запись в ленте
    q = lambda s: ev("(s)=>{const q=parseQuick(s);return [q.name,q.at,q.till,q.fix,q.min]}", s); assert q('Позвонить в банк 10 мин до 16:00') == ['Позвонить в банк', '', '16:00', False, 10] and q('Созвон ровно в 16:30 30 мин') == ['Созвон', '16:30', '', True, 30], (q('Позвонить в банк 10 мин до 16:00'), q('Созвон ровно в 16:30 30 мин'))
    # 21.12: «после 15:00» и «не раньше 3 дня» — время начала без «ровно», слово «после» в названии не остаётся
    assert [q('Зал после 15:00'), q('Зал не раньше 3 дня 90 мин'), q('Поесть после 13 30 мин')] == [['Зал', '15:00', '', False, 0], ['Зал', '15:00', '', False, 90], ['Поесть', '13:00', '', False, 30]], [q('Зал после 15:00'), q('Зал не раньше 3 дня 90 мин')]
    pg.fill('.ln-add-in', 'Забрать ключи до 20:00'); pg.keyboard.press('Enter'); w(); assert ev("()=>{const t=S.tasks[S.tasks.length-1];return [t.name,t.till,t.at,t.where]}") == ['Забрать ключи', '20:00', '', 'today'] and ev("()=>document.activeElement.className") == 'ln-add-in'
    # окно даты: «Не раньше», «Ровно», «Успеть до»
    rule = pg.locator('.dtp-rule button.on'); ed = lambda i: (ev("(i)=>{const t=byId(i);UI.sys=t.type;UI.view='tasks';UI.env='list';UI.open=i;UI.dt=i;UI.dtd=null;render()}", i), w()); got = lambda i: ev("(i)=>{const t=byId(i);return [t.at||'',t.till||'',t.fix??null]}", i)
    def put(k): pg.locator('.dtp-rule button[data-k=%s]' % k).click(); w(); assert rule.get_attribute('data-k') == k; pg.locator('.dtp-ap').click(); w()
    ed('n2'); assert rule.inner_text() == 'Успеть до' and pg.input_value('.dtp .ptime') == '18:30'; put('fix'); assert got('n2') == ['18:30', '', True], got('n2')
    ed('n2'); assert rule.inner_text() == 'Ровно'; put('from'); assert got('n2') == ['18:30', '', None], got('n2'); ed('n2'); pg.fill('.dtp .ptime', 'до 19:15'); pg.press('.dtp .ptime', 'Enter'); w(); assert got('n2') == ['', '19:15', None], got('n2')
    ev("()=>{byId('n2').name='Созвон с банком';UI.view='tasks';render()}"); ed('n2'); put('from'); assert got('n2') == ['19:15', '', False] and not ev("()=>lvFixed(byId('n2'))"); ev("()=>{UI.open=null;UI.dt=null;UI.view='home';render()}"); w()   # «это не созвон»: сдвигать можно
    # новый день: порядок и «через 30 минут» забываются, отложенное уходит со своим временем из плана
    ev("()=>{const t=byId('e');lvLater(t,'20:30',{k:'30',from:1230});lnSetLine(lnOrder(lnCalc()))}"); w(); assert ev("()=>[byId('e').at,!!S.day.line,!!S.day.hold]") == ['20:30', True, True]; ev("()=>{UI.view='tasks';render()}"); go(17 * 60); assert ev("()=>[S.day.iso,S.day.line,S.day.hold,UI.view]") == ['2026-12-22', None, None, 'home'] and ask.get_attribute('data-k') == 'left'
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
