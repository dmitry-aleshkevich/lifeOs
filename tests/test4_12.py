# 4.0 · утро: «С возвращением», «Минимальное утро», один главный и два важных, «Приступить ко дню»; день закрывается сам в 04:00
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=1440, height=900)).new_page()
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-03T22:00:00")
    pg.add_init_script("if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))}")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("""()=>{S.morningOnly=true;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.days={};
      S.tasks=S.tasks.filter(t=>!t.routine);
      ['Умыться','Зарядка'].forEach((n,i)=>S.tasks.push(Object.assign(task({name:n,min:i?5:0}),{type:'дела',routine:'morning',where:'today'})));
      const mk=(n,x)=>S.tasks.push(Object.assign(task({name:n,min:10}),Object.assign({type:'дела',where:'today'},x)));
      mk('Хвост',{}); mk('Забытая',{tm:{run:true,sw:false,end:Date.now()+36e5,left:0,seg:Date.now()-3*36e5,rang:false}});
      UI.view='tasks';save();render()}""")
    # вечер не закрыт: в 04:00 день закрывается сам, таймер встаёт на паузу, пишется не больше запланированного
    pg.clock.set_system_time("2026-12-04T09:00:00"); pg.clock.run_for(1500)
    assert ev("()=>S.day.iso")=="2026-12-04" and ev("()=>S.day.phase")=="morning" and ev("()=>S.day.back")
    assert ev("()=>S.days['2026-12-03'].auto")==1
    assert ev("()=>{const t=S.tasks.find(x=>x.name==='Забытая');return !t.tm.run&&t.acc<=10*60000}")
    assert ev("()=>S.tasks.find(x=>x.name==='Хвост').carry")==1
    assert 'С возвращением' in pg.locator('.mscr h2').inner_text() and 'закрылся сам' in pg.locator('.mscr').inner_text()
    # шаг 1: рутины и «Минимальное утро»
    chips = pg.locator('#scchips [data-ver]')
    assert chips.count() >= 2 and ev("()=>S.scen.find(s=>s.kind==='morning').versions.some(v=>v.id==='min')")
    pg.click('#scchips [data-ver=min]'); pg.clock.run_for(200)
    names = ev("()=>S.tasks.filter(t=>t.routine==='morning'&&!t.link).map(t=>[t.name,t.min])")
    assert [n[1] for n in names] == [3, 0, 2] and 'зубы' in names[0][0] and 'воды' in names[1][0] and 'лёд' in names[2][0].lower(), names
    assert pg.locator('.mscr .card').count() >= 3
    # шаг 2: одно главное и два важных, третье важное не ставится
    assert pg.locator('.pk[data-sys=all] .pk-slot').count() == 3 and pg.locator('.mscr #mgo').count() == 1
    assert pg.locator('.mscr .qd-c.cool').count() == 1 and pg.locator('.mscr .qd-c.dumb').count() == 1   # 10.12: вопросы дня — утром
    ev("()=>{['A','B','C','D'].forEach(n=>S.tasks.push(Object.assign(task({name:n,min:5}),{type:'дела',where:'today',id:'x'+n})));render()}")
    ev("()=>{setPick(byId('xA'),'star');setPick(byId('xB'),'imp');setPick(byId('xC'),'imp');setPick(byId('xD'),'imp')}")
    assert ev("()=>pickList('дела').map(t=>t.name).join()")=="A,B,C" and pg.locator('#note2').count()==1
    ev("()=>setPick(byId('xD'),'star')")  # главное меняется, важных по-прежнему два
    assert ev("()=>pickList('дела').filter(t=>!t.pick.star).length")<=2
    # «Приступить ко дню» открывает обычный день, остаток утра — в «Сегодня»
    pg.click('#mgo'); pg.clock.run_for(300)
    assert ev("()=>S.day.phase")=="day" and pg.locator('.mscr').count()==0
    assert errs==[], errs
    print("ERRORS:", errs)
    b.close()
