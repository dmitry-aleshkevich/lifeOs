# 4.0 · привычки: баннер «вчера без ответа», ответы из бота (bot-checkins kind habit), «не считать», серия и поздравление
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport=dict(width=1500, height=1000))
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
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
    # 2. ✓ от бота за вчера: баннер по «Зубам» уходит, по «Воде» остаётся
    pg.evaluate("()=>{const y=addDays(dayISO(),-1);habitsApply({days:{[y]:[{item:'h1',kind:'habit',done:true,at:Date.now()}]}});render()}")
    txt = T()
    assert txt.count("вчера без ответа") == 1, txt[:600]
    assert pg.evaluate("()=>S.habitLog[addDays(dayISO(),-1)].includes('h1')")
    # 3. «не считать» от бота: баннер уходит, день записан как пропущенный
    pg.evaluate("()=>{const y=addDays(dayISO(),-1);habitsApply({days:{[y]:[{item:'h2',kind:'habit',skip:true,at:Date.now()}]}});render()}")
    assert "вчера без ответа" not in T()
    assert pg.evaluate("()=>S.habitSkip[addDays(dayISO(),-1)].includes('h2')")
    # 4. серия: два дня до вчера выполнены, сегодня ✓ от бота → серия 3 и поздравление на Главной
    pg.evaluate("""()=>{const t=dayISO(),y=addDays(t,-1),y2=addDays(t,-2);
      S.habitLog[y2]=['h1'];S.habitLog[y]=['h1'];
      habitsApply({days:{[t]:[{item:'h1',kind:'habit',done:true,at:Date.now()}]}});render()}""")
    assert pg.evaluate("()=>streakOf(S.habits[0])") == 3
    assert "зубы — 3 дня подряд" in T(), T()[:600]
    pg.evaluate("()=>{delete S.habitCheer[dayISO()+'|h1'];render()}")
    assert "зубы — 3 дня подряд" not in T()
    # 5. второй пропуск подряд: у «Воды» была отметка ✕ позавчера и вчера без ответа → жёсткий текст
    pg.evaluate("()=>{const t=dayISO(),y2=addDays(t,-2);S.habitLog={};S.habitSkip={};S.habitAt={};S.habitCheer={};S.habitAt[y2+'|h2']=1;render()}")
    assert pg.evaluate("()=>habitRun(S.habits[1],addDays(dayISO(),-1),true)") == 2
    assert "второй день подряд" in T(), T()[:600]
    # 6. ручная отметка новее бота: старый ✕ от бота не снимает её
    pg.evaluate("""()=>{const y=addDays(dayISO(),-1);S.habitLog={};S.habitAt={};
      setHabit('h1',y,true);habitsApply({days:{[y]:[{item:'h1',kind:'habit',done:false,at:1}]}});}""")
    assert pg.evaluate("()=>S.habitLog[addDays(dayISO(),-1)].includes('h1')")
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
