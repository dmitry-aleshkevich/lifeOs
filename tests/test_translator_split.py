# Переводчик · 24.12 (п. 145, 166) · «сплит» (телефон на столе), языки и он/она, ошибки, BUG, озвучка, узкий экран. Сеть, вход и микрофон подменены.
from playwright.sync_api import sync_playwright
from paths import ROOT
import sys; sys.path.append(str(ROOT / "tests"))
from translator_page import Translator
with sync_playwright() as p:
    T = Translator(p); pg, ev, wait, shot, box, idle, sent, whole, last, tap, hold = T.pg, T.ev, T.wait, T.shot, T.box, T.idle, T.sent, T.whole, T.last, T.tap, T.hold

    # включается кнопкой и запоминается
    pg.click("#split"); assert pg.get_attribute("#split", "aria-pressed") == "true" and not pg.is_visible("#chat") and pg.is_visible("#swap")
    pg.reload(); pg.wait_for_selector(".half.flip"); shot("6-split")
    h = lambda s: box(f".half.s{s}")["height"]
    assert abs(h(0) - h(1)) < 60 and "flip" in pg.get_attribute(".half.s1", "class") and pg.inner_text(".s0 .mic") == "Говорить" and pg.inner_text(".s1 .mic") == "Nói"
    tap(0); assert pg.is_disabled(".s1 .mic") and pg.is_disabled(".s1 .keys"); ev("voice(true)"); wait(1200); ev("voice(false)")
    pg.wait_for_function("document.querySelector('.s1 .own').textContent.startsWith('Ngày mai')"); assert pg.locator(".s0 .mic.rec").count() == 1; shot("7-split-draft")
    pg.wait_for_selector(".s1.open"); assert pg.locator(".s0 .mic.rec").count() == 1, "половина собеседника раскрывается с первых слов, а не в конце"
    idle(); wait(400); assert h(1) > h(0) * 1.8; shot("8-split-read")
    wait(700); hold(1); ev("voice(true)"); wait(700); pg.mouse.up(); ev("voice(false)"); pg.wait_for_selector(".s0.open"); assert last()["from"] == "vi"
    wait(400); pg.click(".s0 .text"); assert pg.locator(".open").count() == 0
    # собеседник пишет: он становится нижней стороной, перевод повёрнут ко мне
    pg.click(".s1 .keys"); assert pg.inner_text("#turn") == "Xoay điện thoại về phía bạn"; pg.click("#typeCancel"); assert "flip" in pg.get_attribute(".half.s1", "class")
    pg.click(".s1 .keys"); pg.fill("#text", "Được nhé"); pg.click("#typeSend"); pg.wait_for_selector(".s0.open"); assert "flip" in pg.get_attribute(".half.s0", "class")
    wait(400); pg.click("#swap"); assert "flip" not in pg.get_attribute(".half.s0", "class")
    # он / она и обмен языков
    pg.click("#openSetup"); pg.check("[name=sex0][value=m]"); pg.check("[name=sex1][value=f]")
    pg.select_option("#lang0", "vi"); assert pg.input_value("#lang1") == "ru"; pg.select_option("#lang0", "ru"); pg.click("#setup [data-close]")
    pg.click(".s1 .keys"); pg.fill("#text", "Chào anh"); pg.click("#typeSend"); pg.wait_for_selector(".s0.open")
    c = last(); assert (c["me"], c["you"], c["from"]) == ("f", "m", "vi")
    # ошибка: набранное не теряется, BUG собирает журнал без текста фраз
    ev("reply={ok:false,error:'format'}"); idle(); pg.click(".s0 .keys"); pg.fill("#text", "СЕКРЕТНАЯ фраза"); pg.click("#typeSend")
    pg.wait_for_selector(".s0 .note.error"); pg.click(".s0 .keys"); assert pg.input_value("#text") == "СЕКРЕТНАЯ фраза"; pg.click("#typeCancel")
    pg.click("#openBug"); pg.fill("#bugNote", "Не перевёл"); pg.click("#bugCopy"); pg.wait_for_function("document.querySelector('#bugStatus').textContent.startsWith('Скопировано')")
    t = ev("navigator.clipboard.readText()")
    for x in ("БАГ в переводчике LifeOS", "Что не так: Не перевёл", "translate.fail", "error=format", "rec.stop", "why=silence", "why=release", "srv=40/80/1500", "split=true", "ru-vi", "Chào anh"): assert x in t, x
    assert "СЕКРЕТНАЯ" not in t
    pg.uncheck("#bugPhrases"); assert "Chào anh" not in pg.inner_text("#bugPreview"); pg.click("#bug [data-close]")
    # BUG во время записи: запись бросаем, экран не застревает
    ev("reply=null"); k = sent(); tap(0); pg.click("#openBug"); pg.click("#bug [data-close]"); idle(); assert sent() == k
    # вслух — только кнопкой у фразы
    pg.click(".s0 .keys"); pg.fill("#text", "Привет"); pg.click("#typeSend"); idle(); wait(300); assert not ev("calls.some(c=>c.mode=='speak')")
    pg.click(".half.open .play"); pg.wait_for_function("calls.some(c=>c.mode=='speak')")
    # длинный текст и узкий экран, оба режима
    pg.click(".s0 .keys"); pg.fill("#text", "Очень длинная фраза про завтрашний день. " * 25); pg.click("#typeSend"); idle(); wait(400)
    pg.set_viewport_size(dict(width=320, height=568)); wait(300); shot("9-split-small")
    fits = "document.documentElement.scrollWidth<=innerWidth&&document.querySelector('#bar').scrollWidth<=innerWidth"
    def buttons():
        for s in (0, 1): b = box(f".s{s} .mic"); assert b["x"] >= 0 and b["x"] + b["width"] <= 320 and b["y"] >= 0 and b["y"] + b["height"] <= 568, b
    assert ev(fits); buttons(); pg.click("#split"); wait(300); assert ev(fits) and pg.is_visible("#chat"); buttons(); shot("10-small")
    assert ev("(()=>{const o=document.querySelector('#talk .msg:last-child .own').getBoundingClientRect(),c=document.querySelector('#chat').getBoundingClientRect();return o.top>=c.top+14&&o.top<c.bottom-40})()"), "перевод длинной фразы виден с первой строки"
    print("ERRORS:", T.errs)
    T.br.close()
