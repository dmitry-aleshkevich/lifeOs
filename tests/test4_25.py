# 4.0 · привычки по расписанию: пропущенный день (Пт) можно отметить позже (Сб), до следующего запланированного дня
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
    T = lambda: pg.inner_text("#view").lower()
    # сегодня — суббота 5 декабря 2026; зал: Пн, Ср, Пт (1, 3, 5). Пн 30.11 и Ср 02.12 сделаны, Пт 04.12 пропущен
    pg.evaluate("""()=>{window.__off=Date.parse('2026-12-05T12:00:00')-Date.now();
      S.habits=[{id:'g',name:'Зал',days:[1,3,5]}];S.habitLog={'2026-11-30':['g'],'2026-12-02':['g']};S.habitSkip={};S.habitAt={};S.habitCheer={};
      UI.view='home';render()}""")
    pg.wait_for_timeout(200)
    h = "S.habits[0]"
    # 1. Пт не отмечена: слот открыт (до понедельника 07.12), серия не сгорает — считаются Пн и Ср
    assert pg.evaluate(f"()=>habitHit({h},'2026-12-04')") is False
    assert pg.evaluate(f"()=>habitNext({h},'2026-12-04')") == "2026-12-07"
    assert pg.evaluate(f"()=>streakOf({h})") == 2
    # на Главной баннер «Вчера без ответа» за пятницу
    assert "вчера без ответа" in T(), T()[:400]
    # 2. отметили субботу: пятница закрыта, серия 3, баннер уходит
    pg.evaluate("()=>{setHabit('g','2026-12-05',true);render()}")
    assert pg.evaluate(f"()=>habitHit({h},'2026-12-04')") is True
    assert pg.evaluate(f"()=>streakOf({h})") == 3
    assert "вчера без ответа" not in T(), T()[:400]
    # 3. отметка субботы не создаёт лишнего слота: в понедельник 07.12 следующий слот ещё не закрыт
    assert pg.evaluate(f"()=>habitHit({h},'2026-12-07')") is False
    # 4. сетка привычек: суббота и пятница подсвечены как сделанные
    pg.evaluate("()=>{UI.view='habits';render()}")
    cls = pg.evaluate("""()=>{const row=document.querySelector('[data-hid="g"]');
      return [...row.querySelectorAll('.dot')].map((b)=>b.dataset.d+':'+(b.classList.contains('on')||b.classList.contains('caught')))}""")   # пятница — бледная «засчитано»
    assert "2026-12-04:true" in cls and "2026-12-05:true" in cls, cls
    # 5. суббота пуста, пятница закрылась (понедельник 07.12 — следующий слот): пятница — пропуск, серия 0
    pg.evaluate("()=>{S.habitLog={'2026-11-30':['g'],'2026-12-02':['g']};render()}")
    pg.evaluate("()=>{window.__off=Date.parse('2026-12-07T12:00:00')-Date.now();render()}")
    assert pg.evaluate(f"()=>habitHit({h},'2026-12-04')") is False
    assert pg.evaluate(f"()=>streakOf({h})") == 0
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
