# 4.0 · уборка экранов: «Три дела» — тонкая строка, редкие кнопки в «⋯», одно поле ввода, нет баннера «До», канбан без подписи доски,
# таймлайн на канбане свёрнут, значок даты только у карточек с датой, Главная — виджеты без блока «Неделя»
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();
  const m=(id,n,o)=>Object.assign(task({name:n,min:10}),{id,type:'дела',where:'today'},o||{});
  S.tasks=[m('t1','Без даты'),m('t2','С временем',{at:'23:30'}),
    Object.assign(task({name:'Рабочая',min:20}),{id:'w1',type:'работа',status:'todo',where:'',project:''})];
  S.habits=[{id:'h1',name:'Зубы'}];
  UI.view='tasks';UI.sys='дела';UI.env='list';save();render()}"""
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport=dict(width=1440, height=1000))
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): этот тест про прежнюю Главную
    pg.add_init_script("localStorage.setItem('lifeos.v4.homelay',JSON.stringify('old'));/* прежняя Главная: с 15.12 по умолчанию новая */if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))}")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button'); pg.wait_for_timeout(300)
    ev = pg.evaluate
    ev(SEED); pg.wait_for_timeout(200)
    # 1. переключателя 2.0 нет; редкие кнопки спрятаны в «⋯»
    assert pg.locator('.versw').count() == 0
    assert not pg.locator('#cbtn').is_visible() and not pg.locator('#bfbtn').is_visible() and not pg.locator('#nbtn').is_visible()
    pg.click('#morebtn'); pg.wait_for_timeout(100)
    assert pg.locator('#cbtn').is_visible() and pg.locator('#bfbtn').is_visible() and pg.locator('#nbtn').is_visible()
    pg.mouse.click(700, 600); pg.wait_for_timeout(100)
    assert not pg.locator('#cbtn').is_visible()
    # 2. «Три дела» — тонкая строка в верхней панели, а не блок во вьюшке; выбор открывается списком
    # 10.12: строки «Три дела» в шапке нет — тройка на Главной и утром
    assert pg.locator('#view .pk').count() == 0 and pg.locator('#bar2 .pk').count() == 0
    # 3. в списке одно поле «Новая задача»; «Спланировать» только в канбане
    assert pg.locator('#view .qa').count() == 1 and not pg.locator('#plbtn').is_visible()
    # 4. скоро начало — оранжевая подпись «через …» (23:30 — не скоро, но подпись есть при ≤3 ч)
    ev("()=>{window.__off=Date.parse('2026-12-07T14:00:00')-Date.now()}")   # не зависеть от настоящих часов (после 03:30 «через 30 мин» — уже следующий день)
    ev("()=>{byId('t2').at=(()=>{const d=new Date(NOW()+30*60000);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')})();save();render()}"); pg.wait_for_timeout(150)
    cd = pg.locator('#view .cdn.soon')
    assert cd.count() == 1 and 'через' in cd.inner_text(), cd.count()
    assert 'До ·' not in (pg.inner_text('body')), 'баннер «До · задача» убран'
    # 6. канбан: «Спланировать» есть, подписи доски нет, «Проекты» на месте, таймлайн свёрнут и открывается
    ev("()=>{UI.sys='работа';UI.env='kanban';render()}"); pg.wait_for_timeout(200)
    pg.click('#morebtn'); pg.wait_for_timeout(100)
    assert pg.locator('#plbtn').is_visible() and 'Расставить по окнам' in pg.inner_text('#plbtn')   # 10.12: в «⋯»
    pg.mouse.click(700, 600); pg.wait_for_timeout(100)
    ev("()=>{S.tasks.push(Object.assign(task({name:'Свободная',min:10}),{id:'k1',type:'работа',status:'todo',where:'',project:''}),Object.assign(task({name:'С датой',min:10,at:'23:40'}),{id:'k2',type:'работа',status:'todo',where:'',project:''}));save();render()}"); pg.wait_for_timeout(150)
    # значок даты — только у карточки с датой
    assert pg.locator('#view .card[data-cid=k1] .ind-cal').count() == 0 and pg.locator('#view .card[data-cid=k2] .ind-cal').count() == 1
    heads = [h.strip().lower() for h in ev("()=>[...document.querySelectorAll('#view .ghead')].map(h=>h.textContent)")]
    assert heads == ['проекты'], heads
    assert pg.locator('#rail .rl-open').is_visible() and pg.locator('#rail .tl').count() == 0
    pg.locator('#rail .rl-open').click(); pg.wait_for_timeout(200)
    assert pg.locator('#rail .tl').is_visible()
    # 7. Главная: компактные виджеты — «Недели» отдельным блоком нет, Финансы на месте, вопросы дня — низкие строки
    ev("()=>{UI.view='home';render()}"); pg.wait_for_timeout(200)
    assert pg.locator('.hweek').count() == 0 and pg.locator('.hmydays').count() == 1 and pg.locator('.hghost', has_text='Финансы').count() == 1
    assert 'неделя' in pg.inner_text('.hmydays').lower()
    assert pg.locator('.qd .qd-c.cool').count() == 0   # 10.12: вопросы дня ушли в утро
    # 07.12: «Главная помещается в экран» снято — виджеты теперь фиксированной высоты (S/M — 2 ряда, L/XL — 4), см. test4_43
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
