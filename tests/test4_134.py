# 30.12 (п. 192) · «День» сеткой: час — строка, справа склад; перетаскивание, края, «Сейчас» с белой областью, неделя, карточка, фокус, прежний вид по кнопке
import datetime
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.habits=[{id:'h1',name:'Чтение'}];S.habMade={day:dayISO(),ids:[]};
 S.projects=[{id:'p1',name:'Дом',color:'green',type:'дела'},{id:'p2',name:'Рост',color:'aqua',type:'дела'}];
 const D=dayISO(),A=(n)=>addDays(D,n),T=(id,n,at,mn,x)=>Object.assign(task({name:n,min:mn,at:at||''}),{id,type:'дела',where:'today',due:D},x||{}),B={where:'backlog',due:''};
 const dn=(h,m)=>{const d=fromISO(D);d.setHours(h,m,0,0);return {done:true,doneAt:+d}};
 S.tasks=[T('d1','Протеин','',5,dn(10,20)),T('d2','Помыть посуду','',15,dn(10,50)),T('a','Поставить приложение банка','',15,{project:'p1'}),T('b','Банк','17:00',45,{fix:true}),T('c','Монтаж ролика','',120,{type:'работа',where:'',status:'todo'}),T('e','Зал','19:00',90,{project:'p2'}),T('f','Вынести мусор','',5),
  T('t1','Кино','20:00',150,{due:A(1),where:'backlog'}),T('s1','Купить фильтр','',15,B),T('s2','Разобрать шкаф','',90,{...B,project:'p1'}),T('s3','Починить лампу','',30,{...B,project:'p1'})];
 GD.v='today';GD.tab='all';UI.view='home';F.on=false;save();saveF();render()}"""
INIT = "localStorage.setItem('lifeos.v4.dayview',localStorage.getItem('lifeos.v4.dayview')||JSON.stringify('grid'));if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))}"
IT = "(id)=>{const x=gdPlan(dayISO()).items.find(y=>y.id===id);return x?[lnTm(x.t),x.m]:null}"
# точка на сетке: час и минута → координаты окна
PT = """([d,t])=>{const b=[...document.querySelectorAll('.g-brd:not(.g-ov)[data-day="'+d+'"]')][0],r=b.getBoundingClientRect(),g=b.dataset.g.split(',').map(Number);
  return b.classList.contains('g-rows')?[r.left+58+(t%60)/60*(r.width-58),r.top+(Math.floor(t/60)-g[0])*g[2]+g[2]/2]:[r.left+r.width*.6,r.top+(t-g[0]*60)*g[2]]}"""


def start(p, w, h, ph=False):
    br = p.chromium.launch(); cx = br.new_context(viewport=dict(width=w, height=h), is_mobile=ph, has_touch=ph); pg = cx.new_page()
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.add_init_script(INIT)
    pg.clock.install(time=datetime.datetime(2026, 12, 21, 13, 20)); pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800)
    pg.evaluate(SEED); pg.clock.run_for(500); return br, pg


errs = []
with sync_playwright() as p:
    br, pg = start(p, 1512, 900); ev = pg.evaluate; D = ev("()=>dayISO()")
    def drag(a, b, steps=8):
        pg.mouse.move(*a); pg.mouse.down(); pg.mouse.move(a[0] + 8, a[1] + 2); pg.mouse.move(*b, steps=steps); pg.clock.run_for(60); pg.mouse.up(); pg.clock.run_for(400)
    def mid(sel):
        r = pg.locator(sel).first.bounding_box(); return [r['x'] + r['width'] / 2, r['y'] + r['height'] / 2]
    # экран целиком в окне, склад справа, прошедшее свёрнуто
    assert pg.locator('.gd').count() == 1 and not pg.locator('.ln-day').count()
    assert ev("()=>[document.documentElement.scrollWidth<=innerWidth,document.documentElement.scrollHeight<=innerHeight]") == [True, True]
    assert 'сделано 2 дела' in pg.inner_text('.g-fold') and pg.locator('aside .g-wr').count() == 3
    pg.click('.g-fold'); assert pg.locator('.g-tk.g-dn').count() == 2; pg.click('.g-fold')
    assert ev(IT, 'b') == ['17:00', 45] and ev(IT, 'a')[0] == '13:20'
    # со склада в 15:00 — держит место, остальные сдвинулись, «Вернуть» возвращает
    x, y = ev(PT, [D, 15 * 60 + 1]); drag(mid('.g-wr[data-id=s2] b'), [x, y])
    assert ev(IT, 's2') == ['15:00', 90] and ev("()=>[byId('s2').due===dayISO(),byId('s2').at]") == [True, '15:00'], ev(IT, 's2')
    pl = ev("()=>gdPlan(dayISO()).items.filter(x=>!x.done&&!x.virt).sort((a,b)=>a.t-b.t).map(x=>[x.t,x.m])"); assert all(a[0] + a[1] <= b[0] for a, b in zip(pl, pl[1:])), pl
    assert ev(IT, 'b') == ['17:00', 45]
    pg.click('#note2 .toast-u'); pg.clock.run_for(400); assert ev("()=>byId('s2').due") == '' and pg.locator('.g-wr[data-id=s2]').count()
    # обратно на склад — перетащить на правую колонку
    r = pg.locator('.gd aside').bounding_box(); drag(mid('.g-tk[data-id=f]'), [r['x'] + 200, r['y'] + 400]); assert ev("()=>[byId('f').due,zpWhere(byId('f'))]") == ['', 'backlog'], ev("()=>byId('f').due")
    ev("()=>undoNow()"); pg.clock.run_for(300)
    # край: конец дольше, начало позже
    x, y = ev(PT, [D, 19 * 60 + 30]); b0 = pg.locator('.g-tk[data-id=e] .g-ed.g-r').last.bounding_box(); X = pg.locator('.g-brd').bounding_box()['width'] - 58
    q = [b0['x'] + b0['width'] / 2, b0['y'] + 10]; drag(q, [q[0] + X / 4, q[1]]); assert ev(IT, 'e') == ['19:00', 105], ev(IT, 'e')
    b0 = pg.locator('.g-tk[data-id=e] .g-ed.g-l').first.bounding_box(); q = [b0['x'] + b0['width'] / 2, b0['y'] + 10]; drag(q, [q[0] + X / 4, q[1]]); assert ev(IT, 'e') == ['19:15', 90], ev(IT, 'e')
    # Esc посреди перетаскивания ничего не меняет
    a = mid('.g-tk[data-id=e] b'); pg.mouse.move(*a); pg.mouse.down(); pg.mouse.move(a[0] + 60, a[1] + 60, steps=4); assert pg.locator('.g-drag').count() == 1
    pg.keyboard.press('Escape'); pg.mouse.up(); pg.clock.run_for(300); assert ev(IT, 'e') == ['19:15', 90] and not pg.locator('.g-drag').count()
    # кнопка «в …» у дела на складе — ближайшее свободное место
    pg.hover('.g-wr[data-id=s3]'); assert pg.locator('.g-gh').count() >= 1; pg.locator('.g-wr[data-id=s3] .g-qk').click(); pg.clock.run_for(400)
    assert ev("()=>byId('s3').due===dayISO()&&!!byId('s3').at") and ev(IT, 's3')
    # закинуть новое: время — в день, без даты — на склад
    pg.fill('#gdinp', 'Позвонить маме в 21:30, купить лампочки'); pg.keyboard.press('Enter'); pg.clock.run_for(400)
    assert ev("()=>S.tasks.filter(t=>/маме/.test(t.name)).map(t=>[t.name,t.at,t.due===dayISO()])") == [['Позвонить маме', '21:30', True]]
    assert ev("()=>{const t=S.tasks.find(t=>/лампочки/.test(t.name));return [t.name,zpWhere(t)]}") == ['Купить лампочки', 'backlog'] and pg.input_value('#gdinp') == ''
    # несколько дел и даты
    assert ev("()=>gdParse('концерт 16 января, встретить подругу 30 числа').map(q=>[q.name,q.due])") == [['Концерт', '2027-01-16'], ['Встретить подругу', '2026-12-30']]
    # карточка: длительность, «ровно», эмодзи, «Не сегодня», «Сделано»
    pg.click('.g-tk[data-id=e]'); pg.clock.run_for(200); assert 'Зал' == pg.input_value('#gdtn')
    pg.click('.g-pop [data-a=pin]'); pg.clock.run_for(200); assert ev("()=>lvFixed(byId('e'))") is True
    pg.click('.g-pop [data-a=dur] >> nth=1'); pg.clock.run_for(200); assert ev("()=>byId('e').min") == 105
    pg.click('.g-pop [data-a=emo]'); pg.click('.g-eg button >> nth=2'); pg.clock.run_for(200); assert ev("()=>byId('e').em&&gdEmo(byId('e'))===byId('e').em")
    pg.click('.g-pop [data-a=away]'); pg.clock.run_for(300); assert ev("()=>zpWhere(byId('e'))") == 'backlog' and not pg.locator('.g-pop').count()
    pg.click('.g-tk[data-id=f]'); pg.click('.g-pop [data-a=done]'); pg.clock.run_for(300); assert ev("()=>byId('f').done") is True
    # своя вкладка склада
    pg.click('aside [data-a=addcat]'); pg.fill('#gdcn', 'Город'); pg.click('.g-pop [data-a=color] >> nth=4'); pg.click('.g-pop [data-a=savecat]'); pg.clock.run_for(300)
    assert ev("()=>S.projects.filter(p=>p.name==='Город').map(p=>[p.type,p.color,GD.tab===p.id])") == [['дела', 'blue', True]]
    pg.click('aside [data-a=tab] >> nth=0')
    # «Сейчас»: белую область можно двигать и растягивать
    pg.click('.g-seg button >> nth=0'); pg.clock.run_for(300); w0 = ev("()=>[gdWin().a,gdWin().s]"); b0 = pg.locator('.g-win').bounding_box(); q = [b0['x'] + b0['width'] / 2, b0['y'] + b0['height'] / 2]
    drag(q, [q[0], q[1] + 120]); w1 = ev("()=>[gdWin().a,gdWin().s]"); assert w1[0] > w0[0] + 1 and w1[1] == w0[1], (w0, w1)
    assert pg.locator('[data-a=tonow]').count(); pg.click('[data-a=tonow]'); assert abs(ev("()=>gdWin().a") - w0[0]) < .1
    b0 = pg.locator('.g-win u[data-w=b]').bounding_box(); q = [b0['x'] + b0['width'] / 2, b0['y'] + b0['height'] / 2]; drag(q, [q[0], q[1] + 60]); assert ev("()=>gdWin().s") > w0[1] + .5
    # неделя: со склада на завтра; то, что появится само, не таскается
    pg.click('.g-seg button >> nth=3'); pg.clock.run_for(300); assert pg.locator('.g-wk .g-brd').count() == 7; T = ev("()=>dlTom()")
    x, y = ev(PT, [T, 14 * 60]); drag(mid('.g-wr[data-id=s1] b'), [x, y]); assert ev("()=>[byId('s1').due===dlTom(),byId('s1').at]") == [True, '14:00'], ev("()=>[byId('s1').due,byId('s1').at]")
    # завтра: карточка чужого дня
    pg.click('.g-seg button >> nth=2'); pg.clock.run_for(300); assert pg.locator('.g-tk[data-id=t1]').count() and pg.locator('.g-tk[data-id=s1]').count()
    # фокус: «Готово» сразу начинает следующее
    pg.click('.g-seg button >> nth=1'); pg.clock.run_for(300); pg.click('.g-go'); pg.clock.run_for(300); assert pg.locator('#gdf').count() and ev("()=>byId('a').tm.run") is True
    pg.click('#gdf [data-f=pp]'); pg.clock.run_for(300); assert ev("()=>byId('a').tm.run") is False; pg.click('#gdf [data-f=pp]'); pg.clock.run_for(300)
    pg.click('#gdf [data-f=fin]'); pg.clock.run_for(400); assert ev("()=>byId('a').done") is True and ev("()=>GD.foc") and ev("()=>byId(GD.foc).tm.run") is True and pg.locator('#gdf').count()
    pg.click('#gdf [data-f=leave]'); pg.clock.run_for(300); assert not pg.locator('#gdf').count() and pg.locator('.g-go.g-on').count()
    # прошедшее без ответа ждёт решения
    ev("()=>{const r=lnLive();if(r)pauseT(r.tm?r:lnStep(r));S.tasks.forEach(t=>delete t.tm);const t=Object.assign(task({name:'Созвон',min:20,at:'12:00'}),{id:'z',type:'дела',where:'today',due:dayISO(),fix:true});S.tasks.push(t);save();render()}"); pg.clock.run_for(300)
    assert 'Созвон' in pg.inner_text('.g-wt'), pg.inner_text('.gd main')[:300]
    pg.click('.g-wt [data-a=away]'); pg.clock.run_for(300); assert not pg.locator('.g-wt').count() and ev("()=>zpWhere(byId('z'))") == 'backlog'
    # прежний вид по кнопке, выбор помнит устройство
    pg.click('.gd [data-a=more]'); pg.click('.pop >> text=Прежний вид'); pg.clock.run_for(300); assert pg.locator('.ln-day').count() and not pg.locator('.gd').count()
    pg.click('.ln-more'); pg.click('.pop >> text=Новый вид'); pg.clock.run_for(300); assert pg.locator('.gd').count(); br.close()

    # телефон: листы, удержание, ширина
    br, pg = start(p, 390, 844, True); ev = pg.evaluate
    for v in ['now', 'today', 'tom', 'week']:
        ev("(v)=>GDO.view(v)", v); pg.clock.run_for(300); assert ev("()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight]") == [390, 844], v
    ev("()=>GDO.view('today')"); low = pg.locator('.g-low').bounding_box(); sk = ev("()=>document.getElementById('viewSeg').getBoundingClientRect().top"); assert low['y'] + low['height'] <= sk and low['height'] >= 56, low
    assert all(44 <= h <= 56 for h in ev("()=>[...document.querySelectorAll('.g-low>*')].map(b=>b.offsetHeight)"))
    pg.tap('.g-low [data-a=sheet]'); pg.clock.run_for(300); assert pg.locator('aside.g-sh .g-wr').count() == 3; ev("()=>GDO.close()")
    # пальцем: обычное движение не таскает, удержание — таскает
    J = "([x,y,k,id])=>{const e=k==='pointerdown'?document.querySelector(id):window;e.dispatchEvent(new PointerEvent(k,{clientX:x,clientY:y,pointerId:7,pointerType:'touch',bubbles:true,button:0}))}"
    a = ev("()=>{const r=document.querySelector('.g-vk[data-id=e]');r.scrollIntoView({block:'center'});const q=r.getBoundingClientRect();return [q.left+60,q.top+20]}")
    ev(J, [a[0], a[1], 'pointerdown', '.g-vk[data-id=e]']); ev(J, [a[0], a[1] + 40, 'pointermove', '']); pg.clock.run_for(500); assert not pg.locator('.g-drag').count(); ev(J, [a[0], a[1], 'pointerup', ''])
    ev(J, [a[0], a[1], 'pointerdown', '.g-vk[data-id=e]']); pg.clock.run_for(420); assert pg.locator('.g-drag').count() == 1
    ev(J, [a[0], a[1] + 90, 'pointermove', '']); ev(J, [a[0], a[1] + 90, 'pointerup', '']); pg.clock.run_for(400); assert ev(IT, 'e') == ['20:00', 90], ev(IT, 'e')
    pg.tap('.g-vk[data-id=e]'); pg.clock.run_for(300); r = pg.locator('.g-pop').bounding_box(); assert r['x'] == 0 and r['width'] == 390 and abs(r['y'] + r['height'] - 844) < 1, r
    br.close()
print("ERRORS:", errs)
