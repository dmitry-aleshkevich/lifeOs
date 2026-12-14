# 4.0 · привычки: баннер «вчера без ответа», «не считать», второй пропуск подряд (бот привычки больше не спрашивает, с 11.12)
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport=dict(width=1500, height=1000))
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("localStorage.setItem('lifeos.v4.homelay',JSON.stringify('old'));/* прежняя Главная: с 15.12 по умолчанию новая */localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    T = lambda: pg.inner_text("#view").lower()   # подписи в CSS написаны капсом, сравниваем без регистра
    pg.evaluate("()=>{S.habits=[{id:'h1',name:'Зубы'},{id:'h2',name:'Вода'},{id:'h3',name:'Чтение'}];S.habitLog={[addDays(dayISO(),-2)]:['h1','h2']};S.habitSkip={};S.habitAt={};S.habitCheer={};UI.view='home';render()}")
    pg.wait_for_timeout(200)
    # 1. вчера «Зубы» и «Вода» без ответа: два баннера, один пропуск — мягкий текст; «Чтение» без истории баннера не даёт
    txt = T()
    assert txt.count("вчера без ответа") == 2, txt[:600]
    assert "пропуск один — это в норме" in txt, txt[:600]
    assert pg.evaluate("()=>[...document.querySelectorAll('.qd-c.habit')].filter((e)=>e.textContent.includes('Чтение')).length") == 0
    # 2. ✓ за вчера: баннер по «Зубам» уходит, по «Воде» остаётся
    pg.evaluate("()=>{const y=addDays(dayISO(),-1);setHabit('h1',y,true);render()}")
    txt = T()
    assert txt.count("вчера без ответа") == 1, txt[:600]
    assert pg.evaluate("()=>S.habitLog[addDays(dayISO(),-1)].includes('h1')")
    # 3. «не считать»: баннер уходит, день записан как пропущенный
    pg.evaluate("()=>{const y=addDays(dayISO(),-1);setSkip('h2',y,true);setHabit('h2',y,false);render()}")
    assert "вчера без ответа" not in T()
    assert pg.evaluate("()=>S.habitSkip[addDays(dayISO(),-1)].includes('h2')")
    # 5. второй пропуск подряд: у «Воды» была отметка ✕ позавчера и вчера без ответа → жёсткий текст
    pg.evaluate("()=>{const t=dayISO(),y2=addDays(t,-2);S.habitLog={};S.habitSkip={};S.habitAt={};S.habitCheer={};S.habitAt[y2+'|h2']=1;render()}")
    assert pg.evaluate("()=>habitRun(S.habits[1],addDays(dayISO(),-1),true)") == 2
    assert "второй день подряд" in T(), T()[:600]
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
