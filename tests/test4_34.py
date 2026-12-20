# 4.0 · программы: импорт, задача дня с инструкцией, пропуск не сгорает, «тяжело» повторяет шаг, «Веди меня» проходит шаги и отмечает задачу
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport=dict(width=1500, height=1000))
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): этот тест про прежнюю Главную
    pg.add_init_script("localStorage.setItem('lifeos.v4.homelay',JSON.stringify('old'));/* прежняя Главная: с 15.12 по умолчанию новая */localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}));window.speechSynthesis&&(window.speechSynthesis.speak=()=>{})")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.evaluate("()=>{S.programs=S.programs.filter(q=>q.kind!=='smoke');S.home.ws=hwList().filter(x=>x.kind!=='smoke');save();render()}")   # без автозапуска «Бросить курить» (10.12)
    pg.evaluate("()=>{window.__off=Date.parse('2026-12-07T12:00:00')-Date.now();UI.view='home';render()}")
    assert pg.locator(".hghost.go", has_text='Программа').count() == 1   # пусто (08.12) — плитка «＋ Программа»
    # импорт через окно «＋ Программа»
    pg.locator(".hghost.go", has_text='Программа').click()
    pg.locator(".prgsheet .prg-b").click(force=True)
    pg.locator(".prgsheet .prggo.big").click(force=True)
    pg.wait_for_selector(".pg-days")      # после импорта открывается страница программы
    assert pg.evaluate("()=>S.programs.length") == 1
    t = pg.evaluate("()=>S.tasks.filter(t=>t.prog).map(t=>t.name)")
    assert t == ["Контрастный душ · 5 мин"], t
    # карточка в «Делах»: значок программы и «Веди меня»
    pg.evaluate("()=>{UI.sys='дела';UI.view='tasks';render()}")
    assert pg.locator(".card .prgchip").count() == 1 and pg.locator(".card .prggo").count() == 1, [pg.locator(".card .prgchip").count(), pg.locator(".card .prggo").count(), pg.evaluate("()=>[UI.env,[...document.querySelectorAll('.card')].map(c=>c.textContent)]")]
    # 11.12 (п. 48): клик по фишке — страница программы; инструкция дня — как раньше, через progSheet
    pg.click(".card .prgchip > span:first-child")
    assert pg.evaluate("()=>[UI.view,UI.progId]") == ['prog', pg.evaluate("()=>S.programs[0].id")]
    pg.evaluate("()=>{UI.view='tasks';render();progSheet(S.tasks.find(t=>t.prog&&!t.done))}")
    assert "прохладная" in pg.inner_text(".prgsheet").lower() and "стоп, если" in pg.inner_text(".prgsheet").lower()
    pg.click(".prg-x")
    # пропуск: на следующий день тот же шаг
    pg.evaluate("()=>{window.__off=Date.parse('2026-12-08T12:00:00')-Date.now();render()}")
    assert pg.evaluate("()=>S.tasks.filter(t=>t.prog&&!t.done).map(t=>[t.pday,t.pi])") == [["2026-12-08", 0]]
    # «Веди меня»: шаги по таймеру, в конце задача отмечена
    pg.evaluate("()=>{const p=S.programs[0];p.steps[0].guide=[['Тёплая',1],['Прохладная',1],['Полотенце',0]];render()}")
    pg.hover(".card .prgchip"); pg.wait_for_timeout(200)
    assert pg.evaluate("()=>getComputedStyle(document.querySelector('.card .prgchip .pgs-go')).opacity") == '1'   # ▶ появилась вместо счёта
    pg.click(".card .prgchip .pgs-go")
    pg.wait_for_selector(".guide")
    assert "шаг 1" in pg.inner_text(".guide").lower()
    pg.wait_for_timeout(2600)
    assert "полотенце" in pg.inner_text(".guide").lower()
    pg.click(".gd-next")
    pg.wait_for_selector(".guide", state="detached")
    assert pg.evaluate("()=>S.programs[0].pos") == 1
    assert pg.evaluate("()=>S.tasks.find(t=>t.prog&&t.pday==='2026-12-08').done") is True
    pg.wait_for_selector(".progfb")
    pg.click(".progfb .pf >> text=Тяжело")
    # второй «тяжело» подряд → шаг повторяется
    pg.evaluate("()=>{window.__off=Date.parse('2026-12-09T12:00:00')-Date.now();render();const t=S.tasks.find(t=>t.prog&&t.pday==='2026-12-09');complete(t);progFb(t,'hard')}")
    assert pg.evaluate("()=>S.programs[0].pos") == 1
    # главная: виджет показывает программу
    pg.evaluate("()=>{UI.view='home';render()}")
    assert "ледяная ванна" in pg.inner_text(".hprog").lower()
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
