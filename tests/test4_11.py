# 4.0 · финансы из облака: сводка, какой её собирает бот Finance, видна на Главной и в Итогах и обновляется после возвращения в приложение
import json
from playwright.sync_api import sync_playwright
from paths import ROOT, URL
FAKE = open(ROOT / "fake_sb.js", encoding="utf8").read()
# ответ finance-bot/report.ts на тестовой таблице; замера недельной давности нет, поэтому deltaWeekUsd отсутствует
DOC = {"schema": 1, "updatedAt": 1796000000000, "day": "2026-11-28", "totalUsd": 912, "runwayMonths": 24.6, "monthSpentUsd": 37, "monthPlanUsd": 76,
       "monthIncomeUsd": 1761, "incomeNote": "Таврида", "pocket": [{"day": "2026-11-28", "vnd": 126415}],
       "accounts": [{"name": "Tinkoff", "amount": "39 171 ₽", "usd": 460}, {"name": "Bybit", "amount": "$240", "usd": 240}],
       "subs": [{"day": "2026-12-03", "name": "Tinder", "amount": "85 000 ₫"}], "subsMonthUsd": 38,
       "planned": [{"day": "2026-12-04", "name": "из плана", "amount": "450 000 ₫"}], "income": [{"day": "2026-11-20", "name": "Таврида", "amount": "$1 761"}]}
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=1440, height=900)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("**/@supabase/supabase-js@*", lambda r: r.fulfill(body=FAKE, content_type="application/javascript"))
    pg.clock.install(time="2026-12-02T14:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): этот тест про прежнюю Главную
    pg.add_init_script("if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}));"
                       "localStorage.setItem('__fakedb',%s);localStorage.setItem('__fakesess',%s)}"
                       % (json.dumps(json.dumps({"bot-finance": DOC})), json.dumps(json.dumps({"user": {"id": "u"}}))))
    pg.goto(URL + "/v4/index.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(1500)
    ev = pg.evaluate
    ev("()=>{S.morningOnly=false;S.day.phase='day';UI.view='home';save();render()}"); pg.clock.run_for(300)
    box = pg.locator('.hfin')
    assert 'замер 28.11' in box.inner_text()
    box.locator('.fin-show').click()
    t = box.inner_text()
    assert '$912' in t and 'из плана' in t and 'Tinder' in t and 'за неделю' not in t and 'undefined' not in t and 'NaN' not in t, t
    ev("()=>{UI.view='stats';render()}"); pg.clock.run_for(300)
    t = pg.locator('.st4-fin').inner_text()
    assert '~24.6 мес.' in t and '$1 761' in t and 'Tinkoff' in t and 'undefined' not in t and 'NaN' not in t, t
    # пока приложение спало, бот записал новую сводку, а сигнал realtime пропал: перечитываем при возвращении
    ev("()=>{window.__db['bot-finance']=Object.assign({},window.__db['bot-finance'],{totalUsd:1500});dispatchEvent(new Event('focus'))}")
    pg.clock.run_for(1000)
    assert '$1 500' in pg.locator('.st4-fin').inner_text()
    assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
