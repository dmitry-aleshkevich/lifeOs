# 4.0 · главная: доска (12.12, OPEN п. 61) — панель «Виджеты на Главной» (включатели), счётчик (кубики, кольцо, переключатель вида, настройки)
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport=dict(width=1500, height=1000))
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): этот тест про прежнюю Главную
    pg.add_init_script("localStorage.setItem('lifeos.v4.homelay',JSON.stringify('old'));/* прежняя Главная: с 15.12 по умолчанию новая */localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.evaluate("()=>{window.__off=Date.parse('2026-12-06T15:00:00')-Date.now();UI.view='home';render()}")
    # по умолчанию: счётчик «Новый год», Сейчас; финансы без замера — плитка-приглашение своего места
    assert pg.locator(".hcnt").count() == 1
    assert "новый год" in pg.inner_text(".hcnt").lower()
    assert pg.locator(".hnow").count() == 1 and pg.locator(".hband .hghost", has_text='Финансы').count() == 1
    # кубики: 7 в строке — колонки не шире 14px
    pg.evaluate("()=>{const w=S.home.ws.find(x=>x.kind==='cnt');w.cfg.view='cubes';w.cfg.per=7;w.cfg.from='2026-11-01';render()}")
    wd = pg.evaluate("()=>document.querySelector('.cnt-cells.cubes').getBoundingClientRect().width")
    z = float(pg.evaluate("()=>+(document.querySelector('.hboard').dataset.z||1)"))   # узкое окно — доска сжата transform
    assert wd <= (7*14+6*4+1)*z, (wd, z)
    # все виды
    for v in ["ring", "seg", "year", "dots", "bar", "num"]:
        pg.evaluate(f"()=>{{S.home.ws.find(x=>x.kind==='cnt').cfg.view='{v}';render()}}")
        assert pg.locator(".hcnt.v-" + v).count() == 1, v
    # переключатель вида в шапке: кубики / кольцо
    pg.click(".hcnt .hvs-b[data-v=cubes]")
    assert pg.evaluate("()=>S.home.ws.find(x=>x.kind==='cnt').cfg.view") == 'cubes' and pg.locator(".hcnt.v-cubes").count() == 1
    pg.click(".hcnt .hvs-b[data-v=ring]")
    assert pg.locator(".hcnt.v-ring").count() == 1 and pg.locator(".hcnt .hvs-b.on[data-v=ring]").count() == 1
    # панель «Виджеты на Главной»: включатели, выключенный пропадает, включённый возвращается
    pg.click(".hw-edit")
    assert pg.locator(".hbpop .hb-tg:not(.hb-lay)").count() == 12
    assert pg.locator(".hbpop .hb-tg.on[data-kind=now]").count() == 1
    pg.click(".hbpop .hb-tg[data-kind=now]")
    assert pg.locator(".hnow").count() == 0 and pg.locator(".hbpop .hb-tg.on[data-kind=now]").count() == 0
    assert not pg.evaluate("()=>S.home.ws.some(w=>w.kind==='now')")
    pg.click(".hbpop .hb-tg[data-kind=now]")
    assert pg.locator(".hnow").count() == 1
    pg.mouse.click(5, 5); assert pg.locator(".hbpop").count() == 0
    # настройки счётчика: шестерёнка
    pg.click(".hcnt .cnt-gear")
    pg.wait_for_selector(".cntpop")
    pg.fill(".cntpop input[type=text]", "Визаран")
    pg.fill(".cntpop input[type=date] >> nth=0", "2026-12-10")
    pg.click(".cp-ok")
    assert pg.locator(".hcnt.soon").count() == 1 and "Визаран" in pg.inner_text(".hcnt")   # 4 дня — оранжевый
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
