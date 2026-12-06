# 4.0 · Итоги → Финансы: «Месяц вперёд» — список по дням и календарь, переключатель помнится
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1500, height=1000)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-02T10:30:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("""()=>{FIN.show=true;FIN_DOC={day:'2026-12-01',totalUsd:4000,subsMonthUsd:46,
      planned:[{day:'2026-12-04',name:'Аренда байка',amount:'1 500 000 ₫'},{day:'2026-12-10',name:'Квартира',amount:'$520'}],
      subs:[{day:'2026-12-03',name:'Tinder',amount:'85 000 ₫'},{day:'2026-12-10',name:'iCloud',amount:'$3'},{day:'2027-02-05',name:'Далеко',amount:'$1'}],
      income:[{day:'2026-12-20',name:'Клиент',amount:'$900'},{day:'2026-11-20',name:'Старый',amount:'$100'}],accounts:[],pocket:[]};
      UI.view='stats';render()}""")
    pg.clock.run_for(300)
    # список по умолчанию: строки по датам, по возрастанию; дата не повторяется у второго события дня
    rows = pg.locator('.fin-tbl .fmr')
    assert rows.count() == 5, rows.count()      # 3.12, 4.12, 10.12 ×2, 20.12; «Далеко» (5.02) вне месяца
    txt = rows.all_inner_texts()
    assert '03.12' in txt[0] and 'Tinder' in txt[0] and 'завтра' in txt[0], txt[0]
    assert 'Квартира' in txt[2] and 'iCloud' in txt[3] and '10.12' not in txt[3]
    assert '+' in txt[4] and 'Клиент' in txt[4]
    # календарь: 35 дней, события в своих клетках
    pg.click('[data-fm=cal]'); pg.clock.run_for(100)
    assert pg.locator('.fin-cal .fcd').count() == 35 and pg.locator('.fin-tbl').count() == 0
    assert pg.locator('.fin-cal .fcc').count() == 5
    assert pg.locator('.fin-cal .fcd.today').count() == 1
    # выбор помнится
    assert ev("()=>localStorage.getItem('lifeos.v4.finmode')") == '"cal"' or ev("()=>localStorage.getItem('lifeos.v4.finmode')") == 'cal'
    pg.click('[data-fm=list]'); pg.clock.run_for(100)
    assert pg.locator('.fin-tbl .fmr').count() == 5
    # пусто
    ev("()=>{FIN_DOC.planned=[];FIN_DOC.subs=[];FIN_DOC.income=[];render()}"); pg.clock.run_for(100)
    assert 'нет' in pg.locator('.fin-mo .fin-empty').inner_text()
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
