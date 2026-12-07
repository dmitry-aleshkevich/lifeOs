# 4.0 (08.12) · старая вкладка: если на сайте новая версия (version.json), вкладка не пишет ни в облако, ни локально,
# перезагружается на ?v=<версия>; если и после этого версия старая — без петли, плашка «обновить»
import json, threading, functools, http.server
from playwright.sync_api import sync_playwright
from paths import ROOT
# fetch из file:// не работает — поднимаем свой сервер на папке репозитория
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
H.log_message = lambda *a: None
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H)
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = "http://127.0.0.1:%d" % srv.server_address[1]
FAKE = open(ROOT / "fake_sb.js", encoding="utf8").read()
BUILD = json.loads(open(ROOT / "v4" / "version.json", encoding="utf8").read())["build"]
with sync_playwright() as p:
    b = p.chromium.launch()
    def mk(ver):
        pg = b.new_context(viewport=dict(width=1300, height=900)).new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.route("**/@supabase/supabase-js@2", lambda r: r.fulfill(body=FAKE, content_type="application/javascript"))
        st = {"ver": ver, "hits": 0}
        def v(r):
            st["hits"] += 1; r.fulfill(body=json.dumps({"build": st["ver"]}), content_type="application/json")
        pg.route("**/version.json*", v)
        pg.add_init_script("localStorage.setItem('__fakesess',JSON.stringify({user:{id:'u'}}));if(!localStorage.getItem('lifeos.v2b')&&!localStorage.getItem('lifeos.v1'))localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
        return pg, errs, st
    # 1) та же версия: работает и пишет в облако как обычно
    pg, errs, st = mk(BUILD)
    pg.goto(URL + "/v4/index.html"); pg.wait_for_selector('#viewSeg button'); pg.wait_for_timeout(300)
    pg.evaluate("()=>{S.tasks.push(Object.assign(task({name:'Своё',min:5}),{type:'дела',where:'today'}));save()}")
    pg.wait_for_timeout(1800)
    assert st["hits"] >= 1 and any(t["name"] == "Своё" for t in pg.evaluate("()=>window.__db.os2.s.tasks"))
    # 2) на сайте вышла новая версия, к вкладке вернулись: проверка при возвращении, запись заморожена, переход на ?v=
    st["ver"] = "new0000001"
    pg.evaluate("()=>{dispatchEvent(new Event('focus'))}")
    pg.wait_for_timeout(300)
    pg.evaluate("()=>{S.tasks.push(Object.assign(task({name:'Из старой',min:5}),{type:'дела',where:'today'}));save()}")
    pg.wait_for_url("**/v4/index.html?v=new0000001", timeout=10000)
    pg.wait_for_timeout(1500)
    # 3) после перезагрузки версия всё ещё «старая» (кэш): без петли — плашка, записи нет
    assert pg.locator('#staleNote').count() == 1, pg.url
    assert not any(t["name"] == "Из старой" for t in pg.evaluate("()=>window.__db.os2.s.tasks"))
    # документы для бота старая вкладка тоже не пишет
    before = pg.evaluate("()=>JSON.stringify(window.__db['bot-plan'])")
    pg.evaluate("()=>{S.tasks.push(Object.assign(task({name:'Для бота',min:5}),{type:'дела',where:'today'}));botPush()}")
    pg.wait_for_timeout(800)
    assert pg.evaluate("()=>JSON.stringify(window.__db['bot-plan'])") == before
    assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
srv.shutdown()
