# 4.0 · 11.12 (OPEN п. 51): вечер «Закрыть день» (Завтра → Отметить → Агент → Финансы → Итог → рутина) и утро «План готов»
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{scenInit();S.morningOnly=true;
  S.habits=[{id:'sleep',name:'Отбой до 02:00',auto:'sleep'},{id:'wake',name:'Подъём в 10',auto:'wake'},{id:'h1',name:'Чтение'},{id:'h2',name:'Растяжка'}];
  const d=dayISO(),tm=addDays(d,1);dailySet(d,'cool','Закончить монтаж');
  const ev=S.scen.find(s=>s.kind==='evening'),mo=S.scen.find(s=>s.kind==='morning');
  S.tasks=S.tasks.filter(t=>t.type!=='сценарий');
  [['Душ',10],['Зубы',3],['Записать дела на завтра',5],['Чтение',20]].forEach(([n,m],i)=>S.tasks.push(task({name:n,min:m},{type:'сценарий',sc:ev.id,sv:'std',where:'',ord:i})));
  [['Вода',0],['Зарядка',15]].forEach(([n,m],i)=>S.tasks.push(task({name:n,min:m},{type:'сценарий',sc:mo.id,sv:mo.versions[0].id,where:'',ord:i})));
  S.v51=0;eveInit();scenApply(ev,ev.versions.find(v=>v.id==='std'),true);scenApply(mo,mo.versions[0]);
  const T=(o,x,id)=>{const t=task(o,x);t.id=id;S.tasks.push(t);return t};
  T({name:'Сценарий ролика',min:60},{type:'работа',status:'todo',due:d},'a');
  T({name:'Аренда',min:10},{type:'дела',where:'today'},'b').carry=2;
  T({name:'Цветокор',min:120},{type:'работа',status:'todo',due:d},'c');
  S.day.phase='day';UI.view='home';S.home={v47:true,ws:[{id:'d',kind:'dial',size:'L',cfg:null}]};save();render()}"""
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1500, height=1000)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-14T22:10:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(500)
    ev = pg.evaluate
    ev(SEED); pg.clock.run_for(1200)
    # версии вечера: «Быстрый», «Стандарт», «Длинный»; пункт про дела на завтра убран из рутины
    assert ev("()=>S.scen.find(s=>s.kind==='evening').versions.map(v=>v.name).join()") == 'Быстрый,Стандарт,Длинный'
    assert ev("()=>rItems('evening').map(t=>t.name).join()") == 'Душ,Зубы,Чтение'
    assert ev("()=>scenDefaultVer(S.scen.find(s=>s.kind==='evening'))") == 'std'
    # плашка на Главной: «Закрыть день» и глаз «Открыть вечер»
    assert 'Закрыть день' in pg.locator('#evb').inner_text() and pg.locator('#evv').count() == 1
    # «Открыть вечер» — только посмотреть: фаза не меняется, таймера шага нет
    pg.click('#evv'); pg.clock.run_for(200)
    assert pg.locator('.ecl.view').count() == 1 and pg.locator('#ecltm').count() == 0 and ev("()=>S.day.phase") == 'day'
    pg.click('.ecl-st[data-k=mark]'); pg.clock.run_for(100); assert pg.locator('.ecl[data-step=mark]').count() == 1
    pg.click('#eclback'); pg.clock.run_for(100); assert pg.locator('.ecl').count() == 0
    # «Закрыть день»: шаг 1, таймер 5 минут, после конца — перерасход
    pg.click('#evb'); pg.clock.run_for(1200)
    assert ev("()=>S.day.phase") == 'evening' and pg.locator('.ecl[data-step=tom]').count() == 1
    pg.clock.run_for(1000); assert pg.locator('#ecltm .tt').inner_text() in ('4:59', '4:58', '4:57'), pg.locator('#ecltm .tt').inner_text()
    pg.clock.run_for(5 * 60000); assert pg.locator('#ecltm.over').count() == 1 and pg.locator('#ecltm .tt').inner_text().startswith('+')
    pg.click('#ecltm'); pg.clock.run_for(3000); t1 = ev("()=>eclEl('tom')"); pg.clock.run_for(5000)
    assert ev("()=>eclEl('tom')") == t1 and pg.locator('#ecltm.off').count() == 1   # таймер шага остановлен
    # кандидаты: «не успел сегодня» — три задачи; ★ и ◆ на завтра — то же поле pick с датой завтра
    # 14.12 (п. 102): несделанное свёрнуто; раскрыл — обычные карточки; пустое окошко тройки открывает выбор
    assert pg.locator('.ecl-fold').inner_text().startswith('▸ Не сделано: 3') and pg.locator('.ecl-cand .card').count() == 0
    pg.click('.ecl-fold'); pg.clock.run_for(100)
    assert pg.locator('.ecl-cand .card[data-cid]').count() == 3 and pg.locator('.ecl-cand .card .ecl-tom').count() == 3
    assert pg.locator('.dl[data-day=tomorrow] .dl-now').count() == 1   # «сейчас» на круге
    pg.click('.ecl-slot[data-slot="0"]'); pg.clock.run_for(100); pg.click('.ecl-opt[data-id=a]'); pg.clock.run_for(100)
    pg.click('.ecl-slot[data-slot="1"]'); pg.clock.run_for(100); pg.click('.ecl-opt[data-id=c]'); pg.clock.run_for(100)
    assert ev("()=>byId('a').pick.day") == '2026-12-15' and ev("()=>byId('a').pick.star") and ev("()=>byId('a').due") == '2026-12-15'
    assert pg.locator('.ecl-slot.star').inner_text().startswith('Сценарий ролика')
    assert pg.locator('.dl[data-day=tomorrow] .dl-n2').inner_text() == 'Сценарий ролика'
    # ввод «Что ещё завтра?» — дело в «Завтра»
    pg.fill('#eclin', 'Забрать посылку'); pg.press('#eclin', 'Enter'); pg.clock.run_for(100)
    assert ev("()=>S.tasks.find(t=>t.name==='Забрать посылку').where") == 'tomorrow'
    # шаг 2: крутое — «Сделал», привычки ✓ / ⊖
    pg.click('#eclnext'); pg.clock.run_for(300)
    pg.clock.run_for(2500); assert pg.locator('.ecl[data-step=mark]').count() == 1 and pg.locator('#ecltm .tt').inner_text() in ('1:58', '1:57', '1:56'), pg.locator('#ecltm .tt').inner_text()
    pg.locator('.ecl-q[data-q=cool] .ecl-ch').first.click(); pg.clock.run_for(100)
    assert ev("()=>habitDone('q-cool',dayISO())")
    pg.click('.ecl-h[data-hid=h1] [aria-label="Сделал"]'); pg.click('.ecl-h[data-hid=h2] [aria-label="Не считать сегодня"]'); pg.clock.run_for(100)
    assert ev("()=>habitDone('h1',dayISO())") and ev("()=>habitSkipped('h2',dayISO())")
    # пауза: шаг сохраняется, плашка возвращает к нему
    pg.click('#eclpause'); pg.clock.run_for(300)
    assert ev("()=>S.day.phase") == 'day' and 'Продолжить вечер' in pg.locator('#evb').inner_text()
    pg.click('#evb'); pg.clock.run_for(300); assert pg.locator('.ecl[data-step=mark]').count() == 1
    # шаг 3: агент спрашивает про перенос третий день; ответ сразу меняет завтра
    pg.keyboard.press('Enter'); pg.clock.run_for(300)
    assert pg.locator('.ecl[data-step=agent]').count() == 1 and '#ecltm.free' and pg.locator('.ecl-aq[data-q="carry:b"]').count() == 1
    pg.click('.ecl-aq[data-q="carry:b"] [data-a=imp]'); pg.clock.run_for(100)
    assert ev("()=>isPick(byId('b'),'2026-12-15')")
    pg.fill('#eclbest', 'смонтировал за один заход'); pg.press('#eclbest', 'Enter'); pg.clock.run_for(300)
    assert ev("()=>S.days[dayISO()].best") == 'смонтировал за один заход'
    # шаг 4: финансы — замера нет, кнопка замера
    assert pg.locator('.ecl[data-step=fin]').count() == 1 and pg.locator('#eclfin').count() == 1
    # с замером за день шага нет
    ev("()=>{FIN_DOC={day:dayISO(),totalUsd:1};render()}"); pg.clock.run_for(100)
    assert pg.locator('.ecl-st[data-k=fin]').count() == 0 and pg.locator('.ecl[data-step=sum]').count() == 1
    # шаг 5: итог; версия рутины кнопками
    assert 'Лучшее: смонтировал' in pg.locator('.ecl-sum').inner_text() and '★ Сценарий ролика' in pg.locator('.ecl-tz').inner_text()
    pg.click('.ecl-vers [data-ver=fast]'); pg.clock.run_for(100)
    assert ev("()=>rItems('evening').map(t=>t.name).join()") == 'Душ,Зубы'
    # «Закрыть день» → рутина, первый пункт уже идёт
    pg.click('#eclfin2'); pg.clock.run_for(300)
    assert ev("()=>S.day.phase") == 'evening' and ev("()=>!!S.days[dayISO()].closed")
    assert ev("()=>rItems('evening')[0].tm&&rItems('evening')[0].tm.run")
    assert pg.locator('.ecl').count() == 0 and pg.locator('.mscr').count() == 1
    ev("()=>rItems('evening').forEach(t=>complete(t))"); pg.clock.run_for(300)
    assert ev("()=>S.day.phase") == 'closed' and 'Спокойной ночи' in pg.locator('.closed h2').inner_text()
    # утро: план со вчера, «выбрано вечером», «решено вчера», тройка — со вчера
    ev("()=>{window.__off=(new Date('2026-12-15T10:00:00')-Date.now());render()}"); pg.clock.run_for(300)
    assert ev("()=>S.day.phase") == 'morning'
    assert 'план со вчера' in pg.locator('.mscr .msub').inner_text()
    assert pg.locator('#scchips .eve-tag').count() == 1 and pg.locator('.hub-step .eve-tag').count() == 1
    assert ev("()=>pickList('all').map(t=>t.name).join()") == 'Сценарий ролика,Цветокор,Аренда'
    assert ev("()=>S.day.close") is None
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
