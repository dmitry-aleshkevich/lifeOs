# 4.0 (15.12, OPEN п. 122) · полный экран задачи — только по play в Фокусе, утром и вечером; кружок слева его не открывает
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{FS.id=null;fsPaint();closeToast();S.morningOnly=false;S.day.phase='day';CORE.show=true;S.planGen=dayISO();FOLD.clear();F.on=false;
  const w=(id,o)=>Object.assign(task({name:'Задача '+id,min:10}),{id,type:'дела',where:'today',project:''},o||{});
  S.tasks=[w('a'),w('b'),w('c',{box:1}),w('c1',{link:'c',rel:'post'}),w('out'),w('r',{type:'работа',status:'todo'}),
    w('m1',{routine:'morning',where:''}),w('m2',{routine:'morning',where:''}),w('e1',{routine:'evening',where:''}),w('e2',{routine:'evening',where:''})];
  UI.view='tasks';UI.sys='дела';UI.env='list';save();render()}"""
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport=dict(width=1440, height=1300))
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}));localStorage.setItem('lifeos.v4.fs','on')")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button'); pg.wait_for_timeout(300)
    ev = pg.evaluate
    card = lambda i: '#view .card[data-cid=%s]' % i
    def play(i): pg.locator(card(i) + ' .mins').first.click(); pg.wait_for_timeout(150)
    def tick(i): pg.locator(card(i) + ' .ck').first.click(); pg.wait_for_timeout(150)
    full = lambda: pg.locator('#fsf .fn').inner_text() if pg.locator('#fsf').count() else ''
    run = lambda: ev("()=>S.tasks.filter(t=>t.tm&&t.tm.run).map(t=>t.id)")
    FOC = "()=>{F.on=true;F.ids={'дела':['a','b','c']};F.day=dayISO();render()}"
    # обычный день: таймер идёт, экран не открывается — Дела и Работа
    ev(SEED); play('a'); assert run() == ['a'] and full() == '', (run(), full())
    ev("()=>{UI.sys='работа';UI.env='kanban';render()}"); play('r'); assert run() == ['r'] and full() == ''
    # фокус: play — на весь экран; «Готово» — следующая тоже
    ev(SEED); ev(FOC); play('a'); assert full() == 'Задача a', full()
    pg.click('#fsdone'); pg.wait_for_timeout(150); assert run() == ['b'] and full() == 'Задача b'
    # фокус: кружок только отмечает
    ev(SEED); ev(FOC); pg.wait_for_timeout(900); tick('a'); assert run() == [] and full() == ''
    # задача со шагами — на весь экран её шаг; задача вне набора — нет
    ev(SEED); ev(FOC); ev("()=>startT(byId('c'))"); assert run() == ['c1'] and full() == 'Задача c1', full()
    ev(SEED); ev(FOC); ev("()=>startT(byId('out'))"); assert run() == ['out'] and full() == ''
    # утро и вечер: play — на весь экран; кружок — следующий пункт идёт сам, но без полного экрана
    for ph, x, y in (('morning', 'm1', 'm2'), ('evening', 'e1', 'e2')):
        start = "p=>{S.day.phase=p;S.day.evening=p==='evening';S.morningOnly=p==='morning';render()}"
        ev(SEED); ev(start, ph); pg.wait_for_timeout(900); play(x); assert full() == 'Задача ' + x, (ph, full())
        ev(SEED); ev(start, ph); pg.wait_for_timeout(900); tick(x); assert run() == [y] and full() == '', (ph, run(), full())
    # пункт утра днём — без полного экрана
    ev(SEED); ev("()=>startT(byId('m1'))"); assert full() == ''
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
