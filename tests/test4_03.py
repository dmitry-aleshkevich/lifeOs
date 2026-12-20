# 4.0 · Главная (тройки, «Мои дни», неделя, привычки), полоса «Сейчас», финансы с размытием, Итоги с графиком, баннеры в потоке
from playwright.sync_api import sync_playwright
from paths import URL
FIN = """()=>{FIN_DOC={schema:1,day:'2026-12-01',totalUsd:888,deltaWeekUsd:41,runwayMonths:5,monthSpentUsd:312,monthPlanUsd:350,monthIncomeUsd:1611,incomeNote:'Таврида',limitVnd:250000,
  pocket:[...Array(14)].map((_,i)=>({day:'2026-11-'+String(17+i).padStart(2,'0'),vnd:[180,240,120,310,150,90,260,200,140,380,170,130,220,160][i]*1000})),
  accounts:[{name:'Tinkoff',amount:'38 171 ₽',usd:477},{name:'VietBank',amount:'5 194 726 ₫',usd:197}],subs:[{day:'2026-12-03',name:'Tinder',amount:'85 000 ₫'},{day:'2026-12-10',name:'Google',amount:'132 000 ₫'}],
  planned:[{day:'2026-12-04',name:'Аренда байка',amount:'1 500 000 ₫'},{day:'2026-12-20',name:'Подарок',amount:'$50'}]};render()}"""
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=1440, height=900)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-02T14:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): этот тест про прежнюю Главную
    pg.add_init_script("localStorage.setItem('lifeos.v4.homelay',JSON.stringify('old'));/* прежняя Главная: с 15.12 по умолчанию новая */if(!localStorage.getItem('lifeos.v2b'))localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.days={};
      S.tasks=[Object.assign(task({name:'Почта',min:20}),{id:'a',type:'дела',where:'today'}),Object.assign(task({name:'Монтаж',min:60}),{id:'w',type:'работа',status:'todo'})];
      UI.view='home';save();render()}""")
    # пусто (08.12): вместо виджета — пунктирная плитка «Главное дело» / «Главное по работе», по нажатию выбор
    assert pg.locator('.hghost.go', has_text='Тройка дня').count() == 1   # 10.12: одна тройка на день
    pg.locator('.hghost.go', has_text='Тройка дня').click()
    pg.locator('.pop button', has_text='Почта').click()
    assert ev("()=>isStar(byId('a'))") and pg.locator('.hpick:not(.work) .hrw').count() == 1
    # таймер с Главной: идёт на кнопке строки (большой полосы сверху нет), «Готово» — отметка в строке
    pg.locator('.hpick:not(.work) .hrw .mins').click()
    assert ev("()=>!!byId('a').tm.run") and pg.locator('#nowbar').is_hidden()
    pg.locator('.hpick:not(.work) .hrw .ck').click()
    assert ev("()=>byId('a').done")
    assert 'не зря' in pg.inner_text('.hpick:not(.work) .pk-lab').lower()
    assert pg.locator('.hmydays .wk:not(.work) .dc.today i.on').count() == 1
    assert pg.locator('.hweek').count() == 0 and pg.locator('.hhab').count() == 1
    # финансы: нет документа — пояснение; с документом — скрыто размытием, «глаз» показывает и помнит
    assert pg.locator('.hghost', has_text='Финансы').count() == 1   # без замера — пунктирная плитка (08.12)
    ev(FIN)
    assert pg.locator('.hfin .fin.veil').count() == 1 and pg.locator('.hfin .fin-show').is_visible()
    pg.click('.hfin .fin-show')
    assert pg.locator('.hfin .fin.veil').count() == 0 and '$888' in pg.inner_text('.hfin .fin-big')
    assert pg.locator('.hfin .ch svg circle').count() == 3   # три дня выше лимита 250к — красные точки
    assert ev("()=>localStorage.getItem('lifeos.v4.finshow')") == 'true'
    home = pg.inner_text('.hfin')
    assert 'Аренда байка' in home and 'Подарок' not in home and 'Tinder' in home and 'Google' not in home, home   # только 3 дня вперёд
    pg.reload(); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(500); ev(FIN)
    assert pg.locator('.hfin .fin.veil').count() == 0
    # Итоги: плитки и график «важные по дням»
    ev("()=>{UI.view='stats';render()}")
    assert pg.locator('.st4 .kpi').count() == 4 and pg.locator('.st4-ch svg path').count() >= 4
    st = pg.inner_text('.st4-fin')
    assert all(x in st for x in ('Подарок', 'Google', 'Tinkoff', 'Хватит на', 'Траты за месяц')), st
    # баннер «до задачи» на компьютере — полосой в потоке над содержимым, без пустых строк
    ev("()=>{const d=dayISO();S.tasks.push(Object.assign(task({name:'Звонок',min:15,at:'14:40'}),{id:'z',type:'дела',where:'today',due:d}));UI.view='tasks';UI.sys='дела';UI.env='list';render()}")
    pg.clock.run_for(1500)
    assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
