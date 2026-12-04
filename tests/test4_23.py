# 4.0 · налог с доходов: отложенная сумма и «свободно после налога» на экране Итоги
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
    pg.evaluate("()=>{FIN_DOC={schema:1,day:'2026-12-01',totalUsd:888,taxReserveUsd:18,accounts:[],subs:[],planned:[],income:[]};UI.view='stats';render()}")
    pg.wait_for_timeout(300)
    txt = pg.inner_text("#view")
    assert "Отложено на налог" in txt and "$18" in txt, txt[:400]
    assert "свободно после налога $870" in txt, txt[:600]
    pg.evaluate("()=>{FIN_DOC.taxReserveUsd=0;render()}")
    assert "Отложено на налог" not in pg.inner_text("#view")
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
