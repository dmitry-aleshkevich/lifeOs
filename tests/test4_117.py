# 20.12 (OPEN п. 149, шаг 2) · экран «День»: «Сейчас» и лента вместо Главной, правила дела, перетаскивание, «Перестроить», запись в ленту, вечер, прежняя Главная
import datetime
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.tasks=[];S.habits=[{id:'h1',name:'Осанка',days:[0,1,2,3,4,5,6]}];S.projects=[{id:'p1',name:'Ролик',color:'blue',type:'работа'}];
 const T=(id,n,at,mn,x)=>{const t=Object.assign(task({name:n,min:mn,at:at||''}),{id,type:'дела',where:'today'},x||{});S.tasks.push(t);return t},W={type:'работа',where:'',status:'todo',project:'p1'};
 T('bank','Банк','',45,{till:'16:00'});T('cut','Монтаж','12:00',120,W);T('call','Созвон с Ильёй','16:30',30,W);T('eat','Поесть','15:00',40);T('gym','Зал','18:00',90);T('mail','Письма','',20);T('w1','Договор','',0,{where:'wait'});T('m1','Цветы','',1);
 UI.view='home';save();render()}"""
with sync_playwright() as p:
    br = p.chromium.launch(); pg = br.new_context(viewport=dict(width=1440, height=1000)).new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.add_init_script("if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))}")
    pg.clock.install(time=datetime.datetime(2026, 12, 21, 13, 10)); pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(400)
    pg.set_default_timeout(6000); ev = pg.evaluate; w = lambda ms=300: pg.clock.run_for(ms); item = lambda s: pg.locator('.pop button', has_text=s)
    T = lambda i, *k: ev("([i,k])=>{const t=byId(i);return k.map(x=>t[x]??null)}", [i, list(k)]); now = lambda: pg.locator('.ln-now').inner_text()
    lane = lambda: ev("()=>[...document.querySelectorAll('.ln-lane .ln-r')].map(r=>r.querySelector('.ln-t').textContent+' '+r.querySelector('.ln-n b').textContent)")
    undo = lambda: (ev("()=>undoNow()"), w())
    ev(SEED); w(); first = ['13:10 Банк', '14:05 Монтаж', '16:30 Созвон с Ильёй', '17:10 Поесть', '18:00 Зал', '19:40 Письма']
    # Главная открывается экраном «День»: одно дело, ответы на него и лента от «сейчас»; срок сам поднял банк
    assert lane() == first, lane()
    assert pg.locator('.ln-now h2').inner_text() == 'Банк' and 'иначе не успеешь до 16:00' in now() and pg.locator('.ln-now .lv-b').all_inner_texts() == ['Сделано', 'Позже', 'Не сегодня'] and 'Понедельник' in pg.locator('.ln-top h2').inner_text()
    assert 'запас' in pg.locator('.ln-cap').inner_text() and pg.locator('#rail').is_hidden() and pg.locator('.ln-day .card').count() == 0
    # три ответа — те же, что в шаге 1; лента сразу пересчиталась
    pg.click('.ln-now .later'); w(); t = pg.locator('.pop').inner_text().split('\n'); assert t == ['Через 30 минут', '13:40', 'После «Монтаж»', 'не успеешь до 16:00', 'Вечером', 'не успеешь до 16:00'] and item('Вечером').is_disabled(), t
    pg.mouse.click(5, 5); w(); pg.click('.ln-now .later'); w(); item('Через 30 минут').click(); w(); assert lane()[:2] == ['13:10 Письма', '13:40 Банк'] and T('bank', 'at', 'till') == ['13:40', '16:00'], lane()
    undo(); assert lane() == first; pg.click('.ln-now .out'); w(); item('Завтра').click(); w(); assert T('bank', 'where', 'till', 'at') == ['tomorrow', '16:00', ''] and lane()[0] == '13:10 Монтаж'; undo(); assert lane() == first
    # правило дела: со значка на «Сейчас» и со времени строки
    pg.click('.ln-chip'); w(); assert item('Успеть до 16:00').locator('svg').count() == 1 and item('По очереди').locator('svg').count() == 0; item('Ровно в 16:00').click(); w(); assert T('bank', 'at', 'till', 'fix') == ['16:00', None, True] and '16:00 Банк' in lane(); undo()
    pg.locator('.ln-r[data-ln=gym] .ln-t').click(); w(); item('Другое время').click(); w(); pg.fill('.lv-in input', 'до 15 дня'); pg.keyboard.press('Enter'); w(); assert T('gym', 'at', 'till') == ['', '15:00'], T('gym', 'at', 'till'); undo()
    assert ev("()=>['до 16:00','ровно в 14:30','после 18','не позже 7 вечера','абв'].map(lnRuleParse).map(r=>r&&[r.k,r.hm])") == [['till', '16:00'], ['fix', '14:30'], ['from', '18:00'], ['till', '19:00'], None]
    pg.locator('.ln-r[data-ln=call] .ln-t').click(); w(); item('По очереди').click(); w(); assert T('call', 'at', 'fix') == ['', None] and 'ровно' not in pg.locator('.ln-r[data-ln=call]').inner_text(); undo(); assert 'ровно' in pg.locator('.ln-r[data-ln=call]').inner_text()
    # новое дело прямо в ленту, поле остаётся под рукой
    pg.click('.ln-add-in'); pg.keyboard.type('позвонить маме 10 мин до 18:00'); pg.keyboard.press('Enter'); w(); assert ev("()=>S.tasks.filter(t=>t.name==='позвонить маме').map(t=>[t.till,t.min,t.at,t.where])") == [['18:00', 10, '', 'today']] and ev("()=>document.activeElement.classList.contains('ln-add-in')&&!document.activeElement.value")
    pg.keyboard.type('встреча ровно в 19:45 30 мин'); pg.keyboard.press('Enter'); w(); assert '19:45 встреча' in lane(), lane(); pg.keyboard.type('купить билеты завтра'); pg.keyboard.press('Enter'); w(); assert ev("()=>S.tasks.some(t=>t.name==='купить билеты'&&t.due==='2026-12-22')") and not any('билеты' in x for x in lane())
    ev(SEED); w(); pg.mouse.click(5, 5)
    # строку можно потянуть: время считается на ходу, Esc отменяет, Cmd+Z возвращает; рамки выделения нет
    def drag(i, to, esc=False):
        ev("()=>Promise.all(document.querySelector('.ln-lane').getAnimations({subtree:true}).map(a=>a.finished.catch(()=>0))).then(()=>0)")   # строки доехали на места
        a = pg.locator('.ln-r[data-ln=%s]' % i).bounding_box(); b = pg.locator('.ln-r[data-ln=%s]' % to).bounding_box(); x = a['x'] + 220
        pg.mouse.move(x, a['y'] + a['height'] / 2); pg.mouse.down(); pg.mouse.move(x, a['y'] - 12, steps=3); pg.mouse.move(x, b['y'] + 6, steps=8); r = pg.locator('.ln-r.ghost').inner_text().split('\n')[0]; assert pg.locator('.lasso').count() == 0
        if esc: pg.keyboard.press('Escape')
        pg.mouse.up(); w(); assert pg.locator('.ghost').count() == 0; return r
    assert drag('gym', 'cut', True) == '14:05' and lane() == first and ev("()=>!S.day.line")
    assert drag('gym', 'cut') == '14:05'; moved = ['13:10 Банк', '14:05 Зал', '15:45 Поесть', '16:30 Созвон с Ильёй', '17:10 Монтаж', '19:20 Письма']; assert lane() == moved and T('gym', 'at') == [''] and T('cut', 'at') == ['12:00'], lane()
    ev("()=>render()"); w(); assert lane() == moved and pg.locator('.ln-r.lock').count() == 1; undo(); assert lane() == first and T('gym', 'at') == ['18:00']
    # созвон разрезает идущее дело: остаток отдельной строкой
    ev("()=>{startT(byId('cut'));render()}"); pg.clock.fast_forward(150 * 60000); w(600); ev("()=>{byId('cut').tm.end+=3*36e5;save();render()}"); w(); t = lane(); assert t[0] == '15:40 Монтаж' and '17:10 Монтаж: остаток' in t and 'Идёт' in now() and pg.locator('.ln-now .ln-add button').count() == 2, t
    assert pg.locator('.lv-ask').count() == 0; ev("()=>{pauseT(byId('cut'));byId('cut').tm=null}"); ev(SEED); w()
    # день не влезает: полоска и кнопка говорят об этом, «Перестроить» предлагает, что на завтра
    ev("()=>{['Смета','Референсы','Диск'].forEach((n,i)=>{const t=Object.assign(task({name:n,min:200}),{id:'x'+i,type:'дела',where:'today'});S.tasks.push(t)});save();render()}"); w()
    assert 'не влезает 6 ч 40' in pg.locator('.ln-cap').inner_text() and pg.locator('.ln-reb.hot').count() == 1 and pg.locator('.ln-ov').all_inner_texts() == ['Референсы\n3 ч 20', 'Диск\n3 ч 20'], pg.locator('.ln-cap').inner_text()
    pg.click('.ln-reb'); w(); col = lambda i: pg.locator('.ln-two section').nth(i).locator('.ln-mv b').all_inner_texts(); assert col(1) == ['Референсы', 'Диск'] and 'Смета' in col(0) and pg.locator('.ln-mv[data-ln=call]').is_disabled()
    foot = lambda: pg.locator('.ln-dlg footer span').inner_text(); pg.click('.ln-mv[data-ln=x0]'); w(); assert col(1) == ['Смета', 'Референсы', 'Диск'] and 'Письма' in col(0) and not set(col(0)) & {'Смета', 'Референсы', 'Диск'}, (col(0), col(1))   # освободил место — само ничего не прыгает
    pg.click('.ln-mv[data-ln=x2]'); w(); assert 'Диск' in col(0) and col(1) == ['Смета', 'Референсы'] and 'Cmd+Z' in foot(); pg.click('.ln-mv[data-ln=x1]'); w(); assert 'Референсы' in col(0) and foot() == 'Вместо него на завтра: «Диск»', foot()
    pg.click('.ln-mv[data-ln=x2]'); w(); assert 'Диск' in col(0) and col(1) == ['Смета', 'Референсы']; ev("()=>{byId('x1').min=900;lnRebPaint()}"); pg.click('.ln-mv[data-ln=x1]'); w(); assert foot() == '«Референсы» сегодня не влезет' and 'Референсы' in col(1), foot()
    pg.locator('.ln-dlg .lv-b', has_text='Принять').click(); w(); assert pg.locator('.ln-dlg').count() == 0 and [T(i, 'where')[0] for i in ('x0', 'x1', 'x2')] == ['tomorrow', 'tomorrow', 'today'] and pg.locator('.ln-over').count() == 0 and T('cut', 'at') == ['']
    undo(); assert [T(i, 'where')[0] for i in ('x0', 'x1', 'x2')] == ['today'] * 3 and T('cut', 'at') == ['12:00']; pg.click('.ln-reb'); w(); pg.keyboard.press('Escape'); w(); assert pg.locator('.ln-dlg').count() == 0
    b = ev("()=>eveHm(eveRel())"); pg.click('.ln-reb'); w(); pg.locator('.ln-bed button').nth(1).click(); w(); pg.locator('.ln-dlg .lv-b.main').click(); w(); assert ev("()=>eveHm(eveRel())") > b; undo(); assert ev("()=>eveHm(eveRel())") == b
    pg.locator('.ln-over .lv-b').click(); w(); assert pg.locator('.ln-over').count() == 0 and T('x1', 'where') == ['tomorrow']; ev(SEED); w()
    # привычка, минутка, «Жду», сделанное
    pg.click('.ln-hab [data-hid=h1]'); w(); assert ev("()=>!!habitHit(S.habits[0],dayISO())") and '1 из 1' in pg.locator('.ln-under').inner_text(); pg.locator('.ln-hab button', has_text='Цветы').click(); w(); assert T('m1', 'done') == [True] and 'Договор' in pg.locator('.ln-w').inner_text()
    pg.locator('.ln-r[data-ln=mail]').hover(); pg.locator('.ln-r[data-ln=mail] .ln-q button').nth(0).click(); w(); assert T('mail', 'done') == [True]; pg.click('.ln-dn'); w(); pg.locator('.ln-dl div', has_text='Письма').locator('.ln-un').click(); w(); assert T('mail', 'done') == [False]
    pg.locator('.ln-r[data-ln=gym]').hover(); pg.locator('.ln-r[data-ln=gym] .ln-q button').nth(1).click(); w(); assert ev("()=>byId('gym').tm.run") and pg.locator('.ln-now h2').inner_text() == 'Зал'; pg.locator('.ln-now .ok').click(); w(); assert T('gym', 'done') == [True] and ev("()=>!S.tasks.some(t=>t.tm&&t.tm.run)")
    # вечер: остались дела — можно просто лечь; «Ещё час» двигает вечер только сегодня
    ev("()=>{S.tasks=S.tasks.filter(t=>t.id==='eat'||t.id==='mail');byId('eat').at='';save();lnTouch();render()}"); pg.clock.fast_forward(int(9.5 * 3600e3)); w(600)
    if pg.locator('.lv-ask').count(): assert 'Начать вечер' in pg.locator('.lv-ask').inner_text(); pg.locator('.lv-ask .main').click(); w()
    assert 'Осталось 2 дела' in now() and pg.locator('.ln-now .lv-b').all_inner_texts() == ['Начать вечер', 'Всё на завтра', 'Ещё час'] and pg.locator('.ln-reb').is_disabled(), now()
    pg.locator('.ln-now .lv-b', has_text='Ещё час').click(); w(); assert ev("()=>eveHm(eveRel())") > '01:00' and 'Сейчас' in now(); undo(); pg.locator('.ln-now .lv-b', has_text='Всё на завтра').click(); w(); assert T('eat', 'where') == ['tomorrow'] and 'На сегодня всё' in now()
    # прежняя Главная — в «⋯», вернуть «День» — в её настройке
    pg.click('.ln-more'); w(); item('Прежняя Главная').click(); w(); assert pg.locator('.ln-day').count() == 0 and pg.locator('#view .hero-now, #view .hbox').count() > 0; pg.reload(); pg.wait_for_selector('#viewSeg button'); w(400); assert pg.locator('.ln-day').count() == 0
    ev("()=>{UI.view='home';UI.homeEdit=true;render()}"); w(); ev("()=>{localStorage.removeItem('lifeos.v4.homeday');UI.homeEdit=false;render()}"); w(); assert pg.locator('.ln-day').count() == 1
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
