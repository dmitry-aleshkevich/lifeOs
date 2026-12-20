# 4.0 · три дела дня: пометки ★/◆, одна ★ на систему, сделанное не снять, полоска, клавиши S/I, награды, серия, перенос со вчера, план из бота
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.days={};
  const add=(id,f,o)=>S.tasks.push(Object.assign(task(Object.assign({name:id},f)),{id,type:'дела',where:'today'},o||{}));
  S.tasks=[];add('a',{min:15});add('b',{min:10});add('c',{min:20});add('d',{min:5},{where:'backlog'});
  add('w1',{min:30},{type:'работа',where:'',status:''});add('w2',{min:30},{type:'работа',where:'',status:'todo'});
  UI.view='tasks';UI.sys='дела';UI.env='list';save();render()}"""
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=1300, height=900)).new_page()
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-02T12:00:00")   # среда
    pg.add_init_script("if(!localStorage.getItem('lifeos.v2b'))localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    pg.evaluate(SEED)
    ev = pg.evaluate
    pick = lambda i: ev("i=>byId(i).pick?[byId(i).pick.day,!!byId(i).pick.star]:null", i)
    # меню задачи: «★ Главное сегодня»
    pg.locator('.card[data-cid=a]').first.click(button='right')
    pg.locator('.pop button', has_text='Главное сегодня').click()
    assert pick('a') == ['2026-12-02', True]
    assert pg.locator('.card.pk-star[data-cid=a] .ck.pkc').first.inner_text() == '★'
    # вторая ★ в той же системе: прежняя становится ◆
    ev("()=>setPick(byId('b'),'star')")
    assert pick('a') == ['2026-12-02', False] and pick('b') == ['2026-12-02', True]
    # 10.12: тройка одна на день — ★ у работы снимает ★ с дел; задачу из проекта ставит «В работу»
    ev("()=>setPick(byId('w1'),'star')")
    assert pick('b')[1] is False and ev("()=>byId('w1').status") == 'todo'
    ev("()=>{setPick(byId('w1'),null);setPick(byId('b'),'star')}")
    # дело из «Дела» (backlog) при пометке переезжает в «Сегодня»
    ev("()=>setPick(byId('d'),'imp')")
    assert ev("()=>byId('d').where") == 'today'
    ev("()=>setPick(byId('d'),null)")
    assert pick('d') is None
    # клавиши при наведении: I — важное, S — главное
    pg.locator('.card[data-cid=c] .nm').first.hover()
    pg.keyboard.press('i')
    assert pick('c') == ['2026-12-02', False]
    pg.keyboard.press('s')
    assert pick('c')[1] is True and pick('b')[1] is False
    # пустая ячейка полоски: выбор из сегодняшних
    ev("()=>setPick(byId('c'),null)")
    ev("()=>pickChoose('all','star',300,300)")
    assert pg.locator('.pop button', has_text='c').count() >= 1
    pg.locator('.pop button', has_text='c').first.click()
    assert pick('c') is not None
    # награды: 1 — «не зря», 3 — «отлично» с конфетти; сделанное не снять
    conf = ev("()=>window.__confetti||0")
    ev("()=>complete(byId('a'))")
    assert 'не зря' in pg.inner_text('#note2')
    assert ev("()=>setPick(byId('a'),null)") is False and pick('a') is not None
    ev("()=>{complete(byId('b'));complete(byId('c'))}")
    assert ev("()=>window.__confetti||0") == conf + 1 and 'Отличный' in pg.inner_text('#note2')
    assert ev("()=>pickStats('дела')") == {"picked": 3, "done": 3, "star": 1}
    assert ev("()=>S.days['2026-12-02'].dela.done") == 3 and ev("()=>S.days['2026-12-02'].all.done") == 3
    # серия: вчера и позавчера «не зря», сегодня отлично; у работы выходные без выбора — отдых
    ev("""()=>{S.days['2026-12-01']={dela:{picked:1,done:1},work:{picked:1,done:1}};S.days['2026-11-30']={dela:{picked:2,done:1},work:{picked:1,done:2}};
      S.days['2026-11-29']={dela:{picked:0,done:0}};S.days['2026-11-28']={dela:{done:1}};S.days['2026-11-27']={work:{done:1}};save()}""")
    assert ev("()=>pickStreak('дела')") == 3
    assert ev("()=>pickStreak('работа')") == 3   # сегодня ещё не сделано — не рвёт; 1, 30 — да; 29 и 28 — выходные без выбора; 27 — да
    # новый день: вчерашние несделанные важные — предложение перенести
    pg.clock.set_system_time("2026-12-03T12:00:00")
    ev("()=>{setPick(byId('w2'),'star');S.tasks.find(t=>t.id==='w2').pick.day='2026-12-02';save()}")
    assert ev("()=>pickCarry('all').map(t=>t.id)") == ['w2']
    ev("()=>pickCarryAll('all')")
    assert pick('w2') == ['2026-12-03', True] and ev("()=>pickCarry('all').length") == 0
    # план из бота: всё — важное, главное — ★
    ev("""()=>planApply({proposals:[{id:'p1',day:dayISO(),at:Date.now(),items:[{id:'p1-1',name:'Главное от бота',min:30,main:true},{id:'p1-2',name:'Ещё от бота',min:10}]}]})""")
    assert pick('p1-1') == ['2026-12-03', True] and pick('p1-2') == ['2026-12-03', False]
    assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
