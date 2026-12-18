# Переводчик · 18.12 (OPEN п. 133) · телефон на столе: сторона задаёт язык, раскрытие, клавиатура, BUG. Сеть и вход подменены.
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
from paths import ROOT
import os
SHOTS = os.environ.get("TR_SHOTS")
STUB = """window.calls=[];window.reply=null;window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:{}}})},
 functions:{invoke:async(n,{body})=>{calls.push(body);if(body.mode==='speak')return{data:{ok:false,error:'server'}};
  await new Promise(r=>setTimeout(r,150));if(window.reply)return{data:window.reply};
  const to=body.from===body.a?body.b:body.a,v={ru:'Давай завтра встретимся в семь?',vi:'Ngày mai mình gặp nhau lúc bảy giờ nhé?'};
  return{data:{ok:true,source:body.from,target:to,original:body.text||v[body.from],translation:v[to],tries:1}}}}})};
 navigator.mediaDevices.getUserMedia=async()=>{const c=new AudioContext();await c.resume();const o=c.createOscillator(),d=c.createMediaStreamDestination();o.connect(d);o.start();return d.stream};
 Object.defineProperty(window,'speechSynthesis',{value:undefined});"""
TYPES = dict(html="text/html", js="text/javascript", css="text/css", png="image/png", json="application/json")
def serve(route):
    u = urlparse(route.request.url)
    if u.netloc != "tr.test": return route.fulfill(body=STUB, content_type="text/javascript")
    f = ROOT / "translator" / (u.path.lstrip("/") or "index.html")
    route.fulfill(body=f.read_bytes(), content_type=TYPES[f.suffix[1:]]) if f.exists() else route.fulfill(status=404)
with sync_playwright() as p:
    br = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    cx = br.new_context(viewport=dict(width=390, height=780), has_touch=True, permissions=["clipboard-read", "clipboard-write"])
    pg = cx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    cx.route("**/*", serve)
    pg.add_init_script("localStorage.getItem('lifeos.translator.langs')||localStorage.setItem('lifeos.translator.langs','[\"ru\",\"vi\"]')")
    pg.goto("https://tr.test/"); pg.wait_for_selector(".s0 .mic")
    ev = pg.evaluate; n = [0]
    def shot(name):
        if SHOTS: pg.wait_for_timeout(350); pg.screenshot(path=f"{SHOTS}/tr-{name}.png")
    h = lambda s: pg.locator(f".half.s{s}").bounding_box()["height"]
    idle = lambda: pg.wait_for_function("!document.querySelector('.s0 .keys').disabled")
    def talk(side):
        pg.click(f".s{side} .mic"); pg.wait_for_selector(f".s{side} .mic.rec"); pg.wait_for_timeout(700)
    shot("1-idle")
    assert abs(h(0) - h(1)) < 60 and "flip" in pg.get_attribute(".half.s1", "class")
    assert pg.inner_text(".s0 .mic") == "Говорить" and pg.inner_text(".s1 .mic") == "Nói"
    # я говорю: вторая сторона молчит, язык берётся из стороны, раскрывается половина собеседника
    talk(0); assert pg.is_disabled(".s1 .mic") and pg.is_disabled(".s1 .keys"); shot("2-rec")
    pg.click(".s0 .mic"); pg.wait_for_selector(".s1.open"); pg.wait_for_timeout(400)
    c = ev("calls.filter(c=>c.mode=='translate').at(-1)"); assert c["from"] == "ru" and c["audio"] and "me" not in c, c["from"]
    assert h(1) > h(0) * 1.8 and pg.inner_text(".s1 .own").startswith("Ngày mai"); shot("3-read")
    # ответ удержанием кнопки
    idle(); b = pg.locator(".s1 .mic").bounding_box(); pg.mouse.move(b["x"] + 40, b["y"] + 20); pg.mouse.down(); pg.wait_for_selector(".s1 .mic.rec"); pg.wait_for_timeout(700); pg.mouse.up()
    pg.wait_for_selector(".s0.open"); assert ev("calls.filter(c=>c.mode=='translate').at(-1).from") == "vi"; shot("4-answer")
    pg.wait_for_timeout(400); pg.click(".s0 .text"); assert pg.locator(".open").count() == 0
    # собеседник пишет: он становится нижней стороной, перевод повёрнут ко мне
    pg.click(".s1 .keys"); assert ev("document.activeElement.id") == "text" and pg.inner_text("#turn") == "Xoay điện thoại về phía bạn"; shot("5-type")
    pg.click("#typeCancel"); assert "flip" in pg.get_attribute(".half.s1", "class")
    pg.click(".s1 .keys"); pg.fill("#text", "Được, gặp ở quán cũ nhé"); pg.click("#typeSend"); pg.wait_for_selector(".s0.open")
    assert "flip" in pg.get_attribute(".half.s0", "class") and ev("calls.filter(c=>c.mode=='translate').at(-1).text") == "Được, gặp ở quán cũ nhé"
    pg.wait_for_timeout(400); pg.click("#swap"); assert "flip" not in pg.get_attribute(".half.s0", "class")
    # он / она и обмен языков
    pg.click("#openSetup"); pg.select_option("#sex0", "m"); pg.select_option("#sex1", "f"); shot("6-setup")
    pg.select_option("#lang0", "vi"); assert pg.input_value("#lang1") == "ru"; pg.select_option("#lang0", "ru"); pg.click("#setup [data-close]")
    pg.click(".s1 .keys"); pg.fill("#text", "Chào anh"); pg.click("#typeSend"); pg.wait_for_selector(".s0.open")
    c = ev("calls.filter(c=>c.mode=='translate').at(-1)"); assert (c["me"], c["you"], c["from"]) == ("f", "m", "vi")
    # ошибка: набранное не теряется, BUG собирает журнал без текста фраз
    ev("reply={ok:false,error:'format'}"); idle(); pg.click(".s0 .keys"); pg.fill("#text", "СЕКРЕТНАЯ фраза"); pg.click("#typeSend")
    pg.wait_for_selector(".s0 .note.error"); pg.click(".s0 .keys"); assert pg.input_value("#text") == "СЕКРЕТНАЯ фраза"; pg.click("#typeCancel")
    pg.click("#openBug"); pg.fill("#bugNote", "Не перевёл"); shot("7-bug"); pg.click("#bugCopy"); pg.wait_for_function("document.querySelector('#bugStatus').textContent.startsWith('Скопировано')")
    t = ev("navigator.clipboard.readText()")
    for x in ("БАГ в переводчике LifeOS", "Что не так: Не перевёл", "translate.fail", "error=format", "rec.stop", "ru-vi", "Chào anh"): assert x in t, x
    assert "СЕКРЕТНАЯ" not in t
    pg.uncheck("#bugPhrases"); assert "Chào anh" not in pg.inner_text("#bugPreview"); pg.click("#bug [data-close]")
    # BUG во время записи: запись бросаем, экран не застревает
    ev("reply=null"); k = ev("calls.length"); talk(0); pg.click("#openBug"); pg.click("#bug [data-close]"); idle(); assert ev("calls.length") == k
    # длинный текст и узкий экран
    pg.click(".s0 .keys"); pg.fill("#text", "Очень длинная фраза про завтрашний день. " * 25); pg.click("#typeSend"); pg.wait_for_selector(".s1.open"); pg.wait_for_timeout(400)
    pg.set_viewport_size(dict(width=320, height=568)); pg.wait_for_timeout(300); shot("8-small")
    assert ev("document.documentElement.scrollWidth<=innerWidth&&document.querySelector('#bar').scrollWidth<=innerWidth")
    for s in (0, 1):
        b = pg.locator(f".s{s} .mic").bounding_box(); assert b["y"] >= 0 and b["y"] + b["height"] <= 568, b
    pg.click("#openFeed"); assert pg.locator(".msg").count() == 5, pg.locator(".msg").count(); pg.click("#feedBox [data-close]")
    print("ERRORS:", errs)
    br.close()
