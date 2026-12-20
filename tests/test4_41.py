# 4.0 · страница программы: список, страница программы (этапы, дни, оценки, календарь, заметки), пауза, удаление
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{const p=progImport({name:'Ледяная ванна',icon:'❄',steps:[
  {t:'Контрастный душ',min:5,stage:'Знакомство',guide:[['Тёплая',60]],norm:'30 секунд'},
  {t:'Холодный душ',min:3,stage:'Знакомство',guide:[['Прохладная',60]]},
  {t:'Ванна 10°',min:2,stage:'Привыкаем',guide:[['Холодная',60]]}]});
  p.pos=1;p.log=[{i:0,day:'2026-12-06',fb:'easy'}];S.home={ws:[{id:'p1',kind:'prog',size:'M',cfg:null}]};UI.view='home';save();render();return p.id}"""
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1500, height=1000)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-07T10:30:00")
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): этот тест про прежнюю Главную
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.evaluate("()=>{S.programs=S.programs.filter(q=>q.kind!=='smoke');S.home.ws=hwList().filter(x=>x.kind!=='smoke');save();render()}")   # без автозапуска «Бросить курить» (10.12)
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev(SEED); pg.clock.run_for(300)
    # из виджета: заголовок → список программ
    pg.click('.hprog .hb-h h3'); pg.clock.run_for(200)
    assert ev("()=>UI.view") == 'prog' and pg.locator('.pgc:not(.smk)').count() == 1 and 'Ледяная ванна' in pg.locator('.pgc:not(.smk)').inner_text()
    # карточка → страница программы
    pg.click('.pgc:not(.smk)'); pg.clock.run_for(200)
    assert pg.locator('.pg-ti h2').inner_text().endswith('Ледяная ванна') and pg.locator('.pg-days .pd').count() == 3
    assert pg.locator('.prg-ph div').count() == 2                        # два этапа
    assert 'легко' in pg.locator('.pg-days .pd').first.inner_text()
    assert pg.locator('.pg-dots i.y').count() == 1 and pg.locator('.pg-dots i.n').count() == 1
    assert '1 легко' in pg.locator('.pg-side').inner_text() and '1 из 3' in pg.locator('.pg-side').inner_text()
    # день раскрывается: инструкция шага
    pg.click('.pg-days .pd >> nth=1'); pg.clock.run_for(100)
    assert 'Прохладная' in pg.locator('.pg-days .prg-step').inner_text()
    # заметки сохраняются
    pg.fill('.pg-nt', 'Первый раз было холодно'); pg.locator('.pg-nt').blur(); pg.clock.run_for(100)
    assert ev("()=>S.programs[0].notes") == 'Первый раз было холодно'
    ev("()=>render()"); pg.clock.run_for(100)
    assert pg.locator('.pg-nt').input_value() == 'Первый раз было холодно'
    # пауза убирает сегодняшнюю задачу, продолжить возвращает
    assert ev("()=>S.tasks.some(t=>t.prog&&!t.done)")
    pg.click('.prg-btns .prg-b >> text=Пауза'); pg.clock.run_for(100)
    assert ev("()=>S.programs[0].paused") and not ev("()=>S.tasks.some(t=>t.prog&&!t.done)") and 'на паузе' in pg.locator('.pg-ti').inner_text()
    pg.click('.prg-btns .prg-b >> text=Продолжить'); pg.clock.run_for(100)
    assert ev("()=>S.tasks.some(t=>t.prog&&!t.done)")
    # назад в список; удаление
    pg.click('.pg-top .prg-b'); pg.clock.run_for(100)
    assert ev("()=>UI.progId") is None and pg.locator('.pgc:not(.smk)').count() == 1
    pg.click('.pgc:not(.smk)'); pg.clock.run_for(100)
    pg.once("dialog", lambda d: d.accept())
    pg.click('.prg-btns .prg-b >> text=Удалить'); pg.clock.run_for(200)
    assert ev("()=>S.programs.length") == 0 and pg.locator('.pgc:not(.smk)').count() == 0
    # страница переживает перезагрузку вида
    assert ev("()=>UI.view") == 'prog'
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
