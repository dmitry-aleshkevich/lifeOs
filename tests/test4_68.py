# 4.0 · 11.12 (OPEN п. 50): круг «Пульт дня» — виды 24 ч / бодрствование, сегодня / завтра, «Собрать день», «Опаздываю», версии утра на завтра
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.habits=[{id:'sleep',name:'Отбой до 02:00',auto:'sleep'},{id:'wake',name:'Подъём в 10',auto:'wake'}];scenInit();
  const T=(o,x)=>{const t=task(o,x);S.tasks.push(t);return t};const d=dayISO(),tm=addDays(d,1);
  const m=T({name:'Монтаж',min:120,at:'12:30'},{type:'работа',status:'doing',due:d});m.id='m';
  T({name:'Созвон',min:30,at:'15:30'},{type:'работа',status:'todo',due:d}).id='call';
  T({name:'Зал',min:60,at:'17:30'},{type:'дела',where:'today'}).id='gym';
  T({name:'Сценарий',min:60},{type:'работа',status:'todo',due:d}).id='a';
  T({name:'Цветокор',min:120},{type:'работа',status:'todo',due:d}).id='b';
  const s=T({name:'Чистовой',min:120,at:'10:45'},{type:'работа',status:'todo',due:tm});s.pick={day:tm,star:true,at:1};
  T({name:'Посылка',min:20},{type:'дела',where:'tomorrow'}).id='p';
  S.home={v47:true,ws:[{id:'d',kind:'dial',size:'L',cfg:null}]};UI.view='home';save();render();startT(byId('m'));render()}"""
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1500, height=1000)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-14T13:20:00")
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): этот тест про прежнюю Главную
    pg.add_init_script("localStorage.setItem('lifeos.v4.homelay',JSON.stringify('old'));/* прежняя Главная: с 15.12 по умолчанию новая */localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(500)
    ev = pg.evaluate
    ev(SEED); pg.clock.run_for(1200)
    # центр: идёт «Монтаж», таймер, пауза и готово; дальше — созвон
    assert pg.locator('.dl-c .dl-n').inner_text() == 'Монтаж'
    assert pg.locator('.dl-c .dl-tm[data-dtid=m]').count() == 1
    assert pg.locator('.dl-c [aria-label="Пауза"]').count() == 1 and pg.locator('.dl-c [aria-label="Готово"]').count() == 1
    # три ручки, справа сон, утро, вечер; внизу окна / без времени / запас
    assert pg.locator('.dl .hd-h').count() == 3
    assert pg.locator('.dl-row[data-row=sleep] .dl-rv').inner_text() == '02:00–10:00'
    assert pg.locator('.dl-st small').all_inner_texts() == ['окна', 'без времени', 'запас']
    assert pg.locator('.dl-st div:nth-child(2) b').inner_text() == '3 ч'
    # «Собрать день»: 2 задачи без времени встают пунктиром → «Принять»
    assert pg.locator('.dl-act[data-act=plan] em').inner_text() == '2'
    pg.click('.dl-act[data-act=plan] .dl-ah'); pg.clock.run_for(100)
    assert pg.locator('.dl-act[data-act=plan] .dl-pr').count() == 2
    pg.click('#dlplok'); pg.clock.run_for(100)
    at = ev("()=>[byId('a').at,byId('b').at]")
    assert all(at) and at[0] != at[1], at
    assert ev("()=>hmOf(byId('a').at)") >= 14*60+30, at   # после «Монтажа» (до 14:30) и перерыва
    # «Опаздываю» +30: «Зал» уезжает, созвон стоит; Монтаж идёт — не трогаем
    pg.click('.dl-act[data-act=late] .dl-ah'); pg.clock.run_for(100)
    assert 'созвон стоит' in pg.locator('.dl-lx').inner_text()
    pg.click('#dllok'); pg.clock.run_for(100)
    assert ev("()=>byId('gym').at") == '18:00' and ev("()=>byId('call').at") == '15:30' and ev("()=>byId('m').at") == '12:30'
    # бодрствование: подъём и отбой — края щели (не тянутся), тянется только вечер
    pg.click('.dl-sb[data-mode=awake]'); pg.clock.run_for(100)
    assert pg.locator('.dl .hd-h').count() == 1 and pg.locator('.dl .hd-k').count() == 2
    assert ev("()=>read('lifeos.v4.dial').mode") == 'awake'
    pg.click('.dl-sb[data-mode="24"]'); pg.clock.run_for(100)
    # завтра: в центре главное, справа «Без времени»; «Опаздываю» нет
    pg.click('.dl-sb[data-day=tomorrow]'); pg.clock.run_for(100)
    assert pg.locator('.dl-c .dl-n2').inner_text() == 'Чистовой'
    assert pg.locator('.dl-act[data-act=late]').count() == 0 and 'Посылка' in pg.locator('.dl-nt').inner_text()
    # версия утра на завтра — S.next, применяется в 04:00
    ev("""()=>{const sc=S.scen.find(s=>s.kind==='morning');sc.versions=[{id:'home',name:'Дом'},{id:'fast',name:'Быстрое'}];
      [['Вода',0,'home'],['Зарядка',15,'home'],['Зубы',3,'fast']].forEach(([n,m,v])=>S.tasks.push(task({name:n,min:m},{type:'сценарий',sc:sc.id,sv:v,where:'',ord:S.tasks.length})));S.morningOnly=true;save();render()}""")
    pg.click('.dl-row[data-row=morning]'); pg.clock.run_for(100)
    pg.locator('.pop button', has_text='Быстрое').click(); pg.clock.run_for(100)
    assert ev("()=>S.next.morning") == 'fast' and ev("()=>S.next.d") == '2026-12-15'
    assert 'Быстрое · 3' in pg.locator('.dl-row[data-row=morning]').inner_text()
    ev("()=>{window.__off=(new Date('2026-12-15T10:00:00')-Date.now());render()}"); pg.clock.run_for(300)
    assert ev("()=>S.day.scen.morning") == 'fast'
    assert ev("()=>S.tasks.filter(t=>t.routine==='morning').map(t=>t.name).join()") == 'Зубы'
    assert ev("()=>!S.next")
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
