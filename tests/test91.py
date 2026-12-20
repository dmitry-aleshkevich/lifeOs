# 4.0: при первом запуске берёт данные из lifeos.v1, ключ старой беты lifeos.v2 не трогает, переключателя версий нет
import json
from playwright.sync_api import sync_playwright
from paths import URL
V1={"tasks":[{"id":"a","name":"Дело","where":"today"}],"routines":{"morning":[],"evening":[]}}
with sync_playwright() as p:
    b=p.chromium.launch()
    pg=b.new_context(viewport=dict(width=1200,height=900)).new_page();errs=[]
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto(URL+"/tests/blank.html");pg.wait_for_timeout(300)
    pg.evaluate("v=>{localStorage.clear();localStorage.setItem('lifeos.v1',v)}",json.dumps(V1));pg.wait_for_timeout(500)
    before=pg.evaluate("()=>localStorage.getItem('lifeos.v2')")
    pg.goto(URL+"/v4/build.html");pg.wait_for_selector('#viewSeg button');pg.wait_for_timeout(500)
    assert pg.locator(".vsw").count()==0
    assert pg.locator(".card[data-cid=a]").count()==1
    pg.evaluate("()=>{S.tasks.find(t=>t.id==='a').name='Изменено';save();render()}")
    assert pg.evaluate("()=>localStorage.getItem('lifeos.v2')")==before  # бета не тронута
    assert "lifeos.v2b" in pg.evaluate("()=>Object.keys(localStorage).join()")
    pg.reload();pg.wait_for_selector('#viewSeg button');assert pg.locator(".card[data-cid=a] .nm").inner_text()=="Изменено"
    assert errs==[],errs
    print("ERRORS:",errs)
