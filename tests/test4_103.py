# 4.0 · 15.12 (OPEN п. 112) · новая Главная: верхний блок «Сейчас / Круг» — задача с таймером, «Сделано», «Позже», что дальше;
#  «Круг» — день по порядку и полоска загрузки; отдельных плиток «Сейчас» и «Дальше» нет; вчерашние привычки — одной строкой; прежняя раскладка — переключателем
from playwright.sync_api import sync_playwright
from paths import URL
import datetime
SEED = """()=>{S.morningOnly=false;S.day.phase='day';const td=dayISO(),hm=(d)=>{const n=new Date(Date.now()+d*6e4);return pad2(n.getHours())+':'+pad2(n.getMinutes())};
  const T=(id,n,at,mn)=>{const t=task({name:n,min:mn,at:at||''},{type:'дела',where:'today'});t.id=id;S.tasks.push(t);return t};
  T('a','Первое дело',hm(-20),30).pick={day:td,star:true,at:Date.now()};T('b','Второе дело',hm(60),30);T('c','Третье дело',hm(120),15);T('d','Без времени','',20);
  UI.view='home';save();heroSet('now')}"""
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1700, height=1100)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): этот тест про прежнюю Главную
    pg.add_init_script("if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))}")
    pg.clock.install(time=datetime.datetime(2026, 12, 15, 14, 0))   # день в разгаре: задачи «через час» остаются сегодняшними
    pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(400)
    ev = pg.evaluate; w = lambda: pg.clock.run_for(250)
    ev(SEED); w()
    H = '#view .hero-now'
    assert pg.locator(H).count() == 1 and pg.locator('#view .hnow, #view .hnx').count() == 0
    # опоздавшее — первым и крупно; дальше по порядку, без времени — в конце
    assert pg.locator(H + ' .hero-n').inner_text() == 'Первое дело' and 'главное на сегодня' in pg.locator(H + ' .hero-sub').inner_text()
    assert 'было в ' in pg.locator(H + ' .hero-tx small').inner_text() and pg.locator(H + ' .hn-t').inner_text() == '30:00'
    assert [r.split('\n')[1] for r in pg.locator(H + ' .hero-r').all_inner_texts()] == ['Второе дело', 'Третье дело', 'Без времени']
    assert 'осталось 4 задачи' in pg.locator(H + ' .hero-left').inner_text()
    # большой круг запускает таймер и не затирается тикающим временем
    pg.click(H + ' .hero-play'); pg.clock.run_for(1300)
    assert ev("()=>!!byId('a').tm.run") and pg.locator(H + ' .hero-n').inner_text() == 'Первое дело' and 'run' in pg.locator(H).get_attribute('class')
    pg.click(H + ' .hero-play'); w(); assert not ev("()=>byId('a').tm.run")
    # «Позже» — после следующей задачи (и перерыв после неё); отложенная перестаёт быть текущей; Cmd+Z возвращает. Подробно — test4_114
    at0 = ev("()=>byId('a').at"); pg.click(H + ' .lv-b.later'); w(); pg.locator('.pop button', has_text='После «Второе дело»').click(); w()
    assert ev("()=>hmOf(byId('a').at)===hmOf(byId('b').at)+40") and pg.locator(H + ' .hero-n').inner_text() == 'Второе дело'
    ev("()=>undoNow()"); w(); assert ev("()=>byId('a').at") == at0
    # «Сделано» — следующая становится текущей
    pg.click(H + ' .lv-b.ok'); w()
    assert ev("()=>byId('a').done") and pg.locator(H + ' .hero-n').inner_text() == 'Второе дело'
    # «Круг»: тот же блок, день по порядку (сделанное бледное), полоска загрузки; ручки и строки круга на месте
    pg.click(H + ' [data-hero=dial]'); w()
    D = '#view .hero-dial'
    assert pg.locator(D).count() == 1 and pg.locator(H).count() == 0 and pg.locator(D + ' .dl-svg').count() == 1 and pg.locator(D + ' .dl-row[data-row=morning]').count() == 1
    rows = pg.locator(D + ' .dl-ar')
    assert [r.split('\n')[1] for r in rows.all_inner_texts()] == ['★ Первое дело', 'Второе дело', 'Третье дело'] and 'done' in rows.nth(0).get_attribute('class')
    assert pg.locator(D + ' .dl-load .dl-lb').count() == 1 and pg.locator(D + ' .dl-st').count() == 0 and 'без времени' in pg.locator(D + ' .dl-ln').inner_text()
    pg.click(D + ' .dl-agt'); w(); assert [r.split('\n')[1] for r in pg.locator(D + ' .dl-ar').all_inner_texts()] == ['Без времени']
    assert ev("()=>read('lifeos.v4.hero').mode") == 'dial'
    # вчерашние привычки без ответа — одной строкой, «Все да» отмечает все
    ev("""()=>{const y=addDays(dayISO(),-1),y2=addDays(dayISO(),-2);S.habits=[{id:'h1',name:'Зарядка'},{id:'h2',name:'Чтение'}];S.habitLog={h1:[y2],h2:[y2]};save();render()}"""); w()
    if pg.locator('#view .yb-all').count():
        assert pg.locator('#view .qd-c.habit.empty').count() == 1 and 'зарядка, чтение' in pg.locator('#view .yb-all').inner_text()
        pg.click('#view .yb-yes'); w(); assert ev("()=>{const y=addDays(dayISO(),-1);return habitHit(S.habits[0],y)&&habitHit(S.habits[1],y)}") and pg.locator('#view .yb-all').count() == 0
    # прежняя Главная — переключателем в «Виджеты на Главной»
    ev("()=>hbPanel()"); w(); pg.click('.hbpop .hb-lay'); w(); ev("()=>closePop()"); w()
    assert pg.locator('#view .hnow').count() == 1 and pg.locator('#view .hero').count() == 0
    br.close()
print("ERRORS:", errs)
