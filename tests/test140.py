# баги 30.11 (компьютер): Enter после новой задачи в канбане открывает следующую; набранное не теряется при клике мимо;
# у задач из цепочки (с пред/подзадачами) кнопка времени не пропадает, а авто-время снимается, когда задачу вынули из цепочки
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();FOLD.clear();const d=dayISO();
  S.projects=[{id:'yt',name:'Shorts',color:'blue',type:'работа'}];
  S.tasks=[task({name:'Ролик часы',min:20},{id:'rc',type:'работа',status:'todo',project:'yt',where:''})];
  UI.view='tasks';UI.sys='работа';UI.env='kanban';UI.open=null;UI.sub=null;save();render()}"""
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=1440, height=900)).new_page()
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-02T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v4.wkstat','1');/* ряд статусов Работы: с 15.12 по умолчанию скрыт */localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev(SEED); pg.clock.run_for(300)
    names = lambda: ev("()=>S.tasks.filter(t=>t.type==='работа').map(t=>t.name)")
    away = lambda: (pg.mouse.click(700, 4), pg.clock.run_for(300))
    inp = lambda: ev("()=>{const a=document.activeElement;return a&&a.classList.contains('nmi')?[a.value,a.closest('.col').dataset.key]:null}")
    # 1. Enter → следующая новая задача в той же колонке; пустую убирает Esc
    pg.locator('#view .col[data-key=todo] button.add').first.click(); pg.clock.run_for(100)
    pg.keyboard.type('Первая'); pg.keyboard.press('Enter'); pg.clock.run_for(200)
    assert inp() == ['Новая задача', 'todo'], inp()
    pg.keyboard.type('Вторая'); pg.keyboard.press('Enter'); pg.clock.run_for(200)
    assert inp() == ['Новая задача', 'todo'], inp()
    pg.keyboard.press('Escape'); pg.clock.run_for(200)
    assert names() == ['Ролик часы', 'Первая', 'Вторая'] and inp() is None, names()
    # пока открыта следующая задача, клик по другой «+ Задача» и по виду срабатывает с первого раза
    pg.locator('#view .col[data-key=todo] button.add').first.click(); pg.keyboard.type('Раз'); pg.keyboard.press('Enter'); pg.clock.run_for(200)
    pg.locator('#view .col[data-key=wait] button.add').first.click(); pg.clock.run_for(200)
    assert inp() == ['Новая задача', 'wait'] and names().count('Новая задача') == 1, (inp(), names())
    assert pg.locator('#view .col[data-key=todo] .card').count() == 4, pg.locator('#view .col[data-key=todo] .card').count()   # пустая не осталась на доске
    pg.locator('#envSeg button[data-env=list]').click(); pg.clock.run_for(200)
    assert ev("()=>UI.env") == 'list' and 'Новая задача' not in names(), names()
    ev("()=>{UI.env='kanban';S.tasks=S.tasks.filter(t=>t.name!=='Раз');save();render()}"); pg.clock.run_for(200)
    # пустой Enter не плодит задачи; клик мимо сохраняет имя и следующую не открывает
    pg.locator('#view .col[data-key=todo] button.add').first.click(); pg.keyboard.press('Enter'); pg.clock.run_for(200)
    assert len(names()) == 3 and inp() is None
    pg.locator('#view .col[data-key=todo] button.add').first.click(); pg.keyboard.type('Третья'); away()
    assert names() == ['Ролик часы', 'Первая', 'Вторая', 'Третья'] and inp() is None, names()
    # 2. пункт чек-листа сохраняется при клике мимо; Enter по-прежнему добавляет один раз
    ev("()=>{UI.open='rc';render()}"); pg.clock.run_for(200)
    pg.locator('.panel .cl-new').click(); pg.keyboard.type('пункт 1'); pg.keyboard.press('Enter'); pg.clock.run_for(200)
    pg.keyboard.type('пункт 2'); away()
    assert ev("()=>byId('rc').check.map(c=>c.text)") == ['пункт 1', 'пункт 2'], ev("()=>JSON.stringify(byId('rc').check)")
    # …и новая подзадача тоже
    ev("()=>{UI.open=null;UI.sub={id:'rc',rel:'post',dur:0,txt:''};render()}"); pg.clock.run_for(200)
    pg.keyboard.type('Шаг после'); away()
    assert ev("()=>S.tasks.filter(t=>t.link==='rc').map(t=>t.name)") == ['Шаг после'], names()   # 4.0: свои минуты задачи стали шагом
    assert ev("()=>UI.sub") is None and pg.locator('#view .sub-new').count() == 0
    # пустое поле подзадачи клик мимо просто закрывает
    ev("()=>{UI.sub={id:'rc',rel:'pre',dur:0,txt:''};render()}"); pg.clock.run_for(200); away()
    assert pg.locator('#view .sub-new').count() == 0 and len(names()) == 5, names()
    # 3–4. задачи из цепочки без длительности сохраняют кнопку времени
    ev("""()=>{const d=dayISO();S.tasks=[];const add=(id,f,o)=>S.tasks.push(Object.assign(task(Object.assign({name:id},f)),{id,type:'дела',where:'today',due:d},o||{}));
      add('par',{at:'19:00'});add('kid',{},{link:'par',rel:'post'});add('call',{at:'15:00'});UI.sys='дела';UI.env='list';save();render()}""")
    pg.clock.run_for(300)
    n = lambda i: pg.locator('#view .card[data-cid=%s] .mins' % i).count()
    assert ev("()=>byId('kid').at") != '' and n('par') == 1 and n('kid') == 1, (n('par'), n('kid'))
    assert n('call') == 0   # одиночная задача-напоминание (время без длительности) — как раньше, без кнопки
    ev("()=>{UI.env='kanban';render()}"); pg.clock.run_for(200)
    assert n('par') == 1 and n('kid') == 1 and n('call') == 0
    # вынули из цепочки — авто-время уходит, кнопка на месте
    ev("()=>{const k=byId('kid');k.link='';k.rel='';save();render()}"); pg.clock.run_for(200)
    assert ev("()=>[byId('kid').at,!!byId('kid').aa]") == ['', False] and n('kid') == 1
    assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
