# 17.12 (OPEN п. 135) · переводчик и «Курение» не подменяют приложение LifeOS в доке: на Mac без своего manifest, внутри приложения — сразу в LifeOS; на телефоне как раньше
from playwright.sync_api import sync_playwright
from paths import URL
MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15"
IPH = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"
APP = "const m=window.matchMedia.bind(window);window.matchMedia=(q)=>/standalone/.test(q)?{matches:true,addEventListener(){},addListener(){}}:m(q)"
with sync_playwright() as p:
    br = p.chromium.launch()
    for PAGE in ('translator', 'smoke'):
        def go(ua, app, **k):
            c = br.new_context(user_agent=ua, **k); c.route("**/v4/", lambda r: r.fulfill(body="<title>LifeOS</title>", content_type="text/html"))
            pg = c.new_page()
            if app: pg.add_init_script(APP)
            pg.goto(URL + "/" + PAGE + "/index.html"); pg.wait_for_timeout(500)
            r = (pg.url.split('?')[0], pg.locator('link[rel=manifest]').count()); c.close(); return r
        u, n = go(MAC, False); assert u.endswith('/' + PAGE + '/index.html') and n == 0, (u, n)
        u, n = go(MAC, True); assert u.endswith('/v4/'), u
        for app in (False, True):
            u, n = go(IPH, app, has_touch=True, is_mobile=True); assert u.endswith('/' + PAGE + '/index.html') and n == 1, (u, n)
    br.close()
print("ERRORS: []")
