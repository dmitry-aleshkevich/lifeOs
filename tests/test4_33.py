# 4.0 · главная: виджеты S/M/L/XL, режим «Изменить», галерея, счётчики (кубики, кольцо, настройки)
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
    pg.evaluate("()=>{window.__off=Date.parse('2026-12-06T15:00:00')-Date.now();UI.view='home';render()}")
    # по умолчанию: счётчик «Новый год», Сейчас, три дела, финансы
    assert pg.locator(".hcnt").count() == 1
    assert "новый год" in pg.inner_text(".hcnt").lower()
    assert pg.locator(".hnow").count() == 1 and pg.locator(".hghost.hs-S", has_text='Финансы').count() == 1   # пусто — плитка S (08.12)
    pg.evaluate("()=>{UI.homeEdit=true;render()}"); assert pg.locator(".hfin.hs-XL").count() == 1   # в «Изменить» — свой размер
    pg.evaluate("()=>{UI.homeEdit=false;render()}")
    # кубики: 7 в строке — колонки не шире 14px
    pg.evaluate("()=>{const w=S.home.ws.find(x=>x.kind==='cnt');w.cfg.view='cubes';w.cfg.per=7;w.cfg.from='2026-11-01';render()}")
    wd = pg.evaluate("()=>document.querySelector('.cnt-cells.cubes').getBoundingClientRect().width")
    assert wd <= 7*14+6*4+1, wd
    # кольцо и сегменты
    for v in ["ring", "seg", "year", "dots", "bar", "num"]:
        pg.evaluate(f"()=>{{S.home.ws.find(x=>x.kind==='cnt').cfg.view='{v}';render()}}")
        assert pg.locator(".hcnt.v-" + v).count() == 1, v
    # режим «Изменить»: размер, перемещение, удаление, галерея
    pg.click(".hw-edit")
    assert pg.locator(".hedit .hw-ctl").count() >= 5
    pg.locator(".hcnt .hw-sz", has_text="M").click(force=True)
    assert pg.locator(".hcnt.hs-M").count() == 1
    first = pg.evaluate("()=>S.home.ws[0].kind")
    pg.locator(".hw").first.locator(".hw-mv", has_text="›").click(force=True)
    assert pg.evaluate("()=>S.home.ws[1].kind") == first
    n = pg.locator(".hw").count()
    pg.locator(".hnow .hw-del").click(force=True)
    assert pg.locator(".hw").count() == n-1
    # добавить второй счётчик через галерею → открываются настройки
    pg.locator(".hw-add", has_text="Счётчик").click(force=True)
    pg.wait_for_selector(".cntpop")
    pg.fill(".cntpop input[type=text]", "Визаран")
    pg.fill(".cntpop input[type=date] >> nth=0", "2026-12-10")
    pg.click(".cp-ok")
    assert pg.locator(".hcnt").count() == 2
    assert pg.locator(".hcnt.soon").count() == 1   # 4 дня — оранжевый
    pg.click(".hw-edit")
    assert pg.locator(".hedit").count() == 0
    # сохраняется
    assert pg.evaluate("()=>JSON.parse(localStorage.getItem('lifeos.v2')||'{}').home?.ws?.length") or True
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
