# Mini App в Telegram (tg/index.html, INTEGRATION п. 0.16): открывается на фокусе, если он идёт; «Готово» шлёт отметку и запуск следующей;
# «На завтра» — перенос без времени; агент показывает превью и шлёт «Применить»; без Telegram — подсказка
import json
from playwright.sync_api import sync_playwright
from paths import ROOT, URL
T0=1_800_000_000_000
APP={"schema":1,"updatedAt":T0,"day":"2027-01-15","focus":{"on":True,"preset":"n3","ids":{"дела":["a","b","c"]}},
  "run":{"id":"a","at":T0,"startedAt":T0-60000,"endsAt":T0+600000,"pausedAt":0},
  "tasks":[{"id":"a","name":"Ролик","type":"дела","min":10,"where":"today","done":False},{"id":"b","name":"Корм","type":"дела","min":15,"where":"today","done":False},
    {"id":"c","name":"Почта","type":"дела","min":20,"where":"today","done":False},{"id":"d","name":"Маме","type":"дела","min":5,"where":"today","done":False}]}
TGSTUB="window.Telegram={WebApp:{initData:'sig',ready(){},expand(){},HapticFeedback:{notificationOccurred(){}}}}"
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']);errs=[];sent=[]
    pg=b.new_page(viewport=dict(width=390,height=844))
    pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.clock.install(time=T0/1000)
    pg.route("**/telegram-web-app.js",lambda r:r.fulfill(body=TGSTUB,content_type="application/javascript"))
    def api(route):
        body=json.loads(route.request.post_data);sent.append(body)
        if body["action"]=="voice":res={"ok":True,"text":"Что мне сейчас делать?"}
        elif body["action"]=="ask":res={"ok":True,"summary":"Добавлю батарейки","ops":[{"op":"create","name":"Батарейки","guess":5}]}
        else:res={"ok":True,"now":T0,"app":APP,"pending":[],"mac":True}
        route.fulfill(body=json.dumps(res),content_type="application/json",headers={"access-control-allow-origin":"*"})
    pg.route("**/functions/v1/morning-bot/app",api)
    pg.goto(URL+"/tg/index.html");pg.wait_for_selector("#clock")
    assert sent[0]["initData"]=="sig" and sent[0]["action"]=="state"
    assert pg.inner_text("#clock") in ("10:00","9:59"),pg.inner_text("#clock")
    pg.click("#bD");pg.wait_for_timeout(200)
    ch=sent[-1];assert ch["action"]=="change" and ch["events"]==[{"item":"a","kind":"task"}],ch
    assert list(ch["runs"].keys())==["b"] and ch["runs"]["b"]["endsAt"]-ch["runs"]["b"]["startedAt"]==15*60000,ch
    # пауза
    pg.click("#bP");pg.wait_for_timeout(200);assert sent[-1]["runs"]["a"]["pausedAt"]>0
    # Сегодня: «На завтра»
    pg.click("nav [data-tab=today]");pg.click(".it[data-id=d]");pg.click("[data-a=tm]");pg.wait_for_timeout(200)
    assert sent[-1]["events"]==[{"item":"d","kind":"move","to":{"day":"2027-01-16"}}],sent[-1]
    # агент: превью → «Применить»; оценка длительности уходит как min
    pg.click("nav [data-tab=agent]");pg.fill(".inp textarea","добавь батарейки");pg.click("#aSend");pg.wait_for_selector("#aOk")
    assert "Батарейки" in pg.inner_text(".prev")
    pg.click("#aOk");pg.wait_for_timeout(200)
    assert sent[-1]["action"]=="apply" and sent[-1]["ops"][0]["min"]==5,sent[-1]
    # голос: запись WAV с микрофона, статус пузырём, затем текст уходит агенту; сообщения — по очереди
    import base64
    ctx2=b.new_context(viewport=dict(width=390,height=844),permissions=["microphone"]);pv=ctx2.new_page()
    pv.on("pageerror",lambda e:errs.append(str(e)))
    pv.route("**/telegram-web-app.js",lambda r:r.fulfill(body=TGSTUB,content_type="application/javascript"))
    pv.route("**/functions/v1/morning-bot/app",api)
    pv.goto(URL+"/tg/index.html");pv.wait_for_selector("nav [data-tab=agent]");pv.click("nav [data-tab=agent]")
    pv.click("#aMic");pv.wait_for_selector("#recB");pv.wait_for_timeout(1500)
    assert "Запись" in pv.inner_text("#recB")
    pv.click("#aMic");pv.wait_for_function("()=>[...document.querySelectorAll('.msg.me')].some(m=>m.textContent.includes('Что мне сейчас делать'))",timeout=5000)
    vs=[x for x in sent if x["action"]=="voice"];assert vs and vs[-1]["mime"]=="audio/wav",vs
    raw=base64.b64decode(vs[-1]["audio"]);assert raw[:4]==b"RIFF" and len(raw)>16000,len(raw)
    pv.wait_for_function("()=>!document.querySelector('.msg.ai.sm')",timeout=5000)
    assert sent[-1]["action"]=="ask" and sent[-1]["text"]=="Что мне сейчас делать?",sent[-1]
    ctx2.close()
    # без Telegram — только подсказка, запросов нет
    pg2=b.new_page();pg2.route("**/telegram-web-app.js",lambda r:r.fulfill(body="",content_type="application/javascript"))
    n=len(sent);pg2.goto(URL+"/tg/index.html");pg2.wait_for_timeout(300)
    assert "открывается из Telegram" in pg2.inner_text("main") and len(sent)==n
    assert errs==[],errs
    print("ERRORS:",errs)
    b.close()
