# Переводчик · 24.12 (п. 131, 145, 166) · «рядом»: отправка по тишине, черновик во время речи, удержание, отмена, клавиатура, лента. Сеть, вход и микрофон подменены.
from playwright.sync_api import sync_playwright
from paths import ROOT
import sys; sys.path.append(str(ROOT / "tests"))
from translator_page import Translator
with sync_playwright() as p:
    T = Translator(p); pg, ev, wait, shot, box, idle, sent, whole, last, tap, hold = T.pg, T.ev, T.wait, T.shot, T.box, T.idle, T.sent, T.whole, T.last, T.tap, T.hold

    # ---- рядом (по умолчанию): две низкие кнопки в ряд, экран отдан тексту (24.12), ничего не перевёрнуто, вслух не говорит
    wait(400); shot("1-start")
    a, b = box(".s0 .mic"), box(".s1 .mic"); assert abs(a["y"] - b["y"]) < 2 and a["x"] < b["x"] and 44 <= a["height"] <= 60 and box("#chat")["height"] > 780 * .8
    assert pg.locator(".flip,.open,.mini").count() == 0 and not pg.is_visible("#swap") and pg.is_visible("#chat")
    assert pg.inner_text(".s0 .mic") == "Русский" and pg.inner_text(".s1 .mic") == "Tiếng Việt" and (pg.inner_text("#voice"), pg.get_attribute("#voice", "aria-pressed")) == ("Звук", "false")
    assert ev("[...document.querySelectorAll('#bar button')].every(b=>b.querySelector('svg')&&b.title&&b.innerText.trim())") and ev("[...document.querySelectorAll('.keys,.play')].every(b=>b.ariaLabel)")
    assert ev("import('./strings.js?v=5').then(({UI,LANGS})=>Object.keys(LANGS).filter(l=>['name','speak','hint','after','listen','busy','other','done','cancel','retry','send','turn'].some(k=>!UI[l]?.[k])))") == []
    assert "Замолчишь" in pg.inner_text("#status") and "Khi bạn ngừng nói" in pg.inner_text("#status")
    # нажал, сказал, замолчал: перевод виден ещё во время записи, запись кончается сама, второго запроса нет
    tap(0); assert pg.is_disabled(".s1 .mic") and pg.is_disabled("#split"); ev("voice(true)"); wait(1500); assert (pg.inner_text(".s0 .time"), pg.get_attribute(".s0 .mic", "aria-label")) == ("0:01", "Готово") and "Слушаю" in pg.inner_text("#status"); shot("2-listen")
    a, b = box(".s0 .mic"), box(".s1 .mic"); assert a["width"] > 280 and b["width"] == b["height"] == 56 and b["x"] + b["width"] <= 390, "кто говорит, у того кнопка — полоса записи" # другая сжата до круга
    # палец шёл к ✓, а запись кончилась сама и под ним уже своя кнопка или кнопка собеседника: такое нажатие ничего не включает
    after = """([x,...sides])=>{window.stray=null;const m=document.querySelector('.s0 .mic'),o=new MutationObserver(()=>{if(m.matches('.rec'))return;o.disconnect();setTimeout(()=>{
      for(const s of sides){const b=document.querySelector(`.s${s} .mic`),e={bubbles:true,button:0,pointerId:9,clientX:x,clientY:b.getBoundingClientRect().top+20};b.dispatchEvent(new PointerEvent('pointerdown',e));b.dispatchEvent(new PointerEvent('pointerup',e))}stray=document.querySelector('#openFeed').disabled},120)});o.observe(m,{attributeFilter:['class']})}"""
    ev(after, [230, 0, 1]); ev("voice(false)"); pg.wait_for_selector("#draft .msg"); assert pg.locator(".s0 .mic.rec").count() == 1, "черновик раньше конца записи"; shot("3-draft")
    pg.wait_for_function("stray!==null"); assert ev("stray") is False; idle(); assert whole() == 0 and sent() <= 3, (whole(), sent())
    assert pg.locator("#talk .msg.a").count() == 1 and pg.locator("#draft .msg").count() == 0 and pg.inner_text("#talk .own").startswith("Ngày mai")
    c = last(); assert c["from"] == "ru" and c["audio"] and "me" not in c
    assert ev("calls.some(c=>c.mode=='ping')") and not ev("calls.some(c=>c.mode=='speak')")
    # удержание: тишина не заканчивает, отпускание — заканчивает
    wait(500); hold(1); ev("voice(true)"); wait(900); ev("voice(false)"); wait(2600); assert pg.locator(".s1 .mic.rec").count() == 1
    pg.mouse.up(); idle(); assert last()["from"] == "vi" and pg.locator("#talk .msg").count() == 2; shot("4-talk")
    size = lambda s: float(ev("s=>getComputedStyle(document.querySelector(s)).fontSize", s)[:-2])
    assert 24 <= size("#talk .msg:last-child .own") <= 28 and size("#talk .msg .own") == 19, "последняя фраза крупно, прежние мельче"
    # оборвал на полуслове — ждём дольше; договорил — уходит всё целиком
    ev("done=false"); tap(0); ev("voice(true)"); wait(1000); ev("voice(false)"); wait(2300); assert pg.locator(".s0 .mic.rec").count() == 1
    n = sent(); ev("done=true;voice(true)"); wait(900); ev("voice(false)"); idle(); assert sent() > n and pg.locator("#talk .msg").count() == 3
    # а нажатие там, где у собеседника и была его кнопка, — настоящее: его запись пошла сразу
    wait(700); tap(0); ev(after, [370, 1]); ev("voice(true)"); wait(900); ev("voice(false)"); pg.wait_for_selector(".s1 .mic.rec"); wait(500); assert pg.locator("#talk .msg").count() == 4 and box(".s1 .mic")["width"] > 250; pg.click(".s1 .keys"); idle(); assert pg.locator("#talk .msg").count() == 4
    ev("(()=>{const k='lifeos.translator.history';localStorage.setItem(k,JSON.stringify(JSON.parse(localStorage.getItem(k)).slice(0,3)))})()"); pg.reload(); pg.wait_for_selector("#talk .msg"); assert pg.locator("#talk .msg").count() == 3
    # отмена: ничего не попало в разговор
    wait(700); tap(1); ev("voice(true)"); wait(700); assert pg.get_attribute(".s1 .keys", "aria-label") == "Hủy"; pg.click(".s1 .keys"); idle(); ev("voice(false)")
    wait(400); assert pg.locator("#talk .msg").count() == 3 and pg.locator("#draft .msg").count() == 0
    # ничего не сказал — запись кончилась сама и на сервер не ушла
    n = sent(); tap(0); idle(); assert sent() == n and "Не расслышал" in pg.inner_text("#status"); shot("5-silence")
    # шумно, паузы не различить: заканчивает кнопка
    wait(700); ev("voice(null)"); tap(0); wait(3200); assert pg.locator(".s0 .mic.rec").count() == 1; pg.click(".s0 .mic"); idle(); assert sent() == n + 1 and whole() == 1 and pg.locator("#talk .msg").count() == 4, (sent() - n, whole(), pg.locator("#talk .msg").count(), T.log("rec.stop")[-3:]); ev("voice(false)")
    # черновик не дошёл — в конце спрашиваем ещё раз
    n = sent(); tap(0); ev("reply={ok:false,error:'server'}"); ev("voice(true)"); wait(900); ev("voice(false)"); wait(900); ev("reply=null"); idle(); assert sent() >= n + 2 and pg.locator("#talk .msg").count() == 5
    # начало фразы перевелось, а конец не дошёл: переведённое остаётся на экране уже без точек «перевожу», рядом ошибка; новая запись его убирает
    wait(700); tap(0); ev("voice(true)"); wait(900); ev("voice(false)"); pg.wait_for_selector("#draft .msg"); assert pg.locator("#draft .dots").count() == 1; ev("reply={ok:false,error:'server'};voice(true)"); wait(900); ev("voice(false)"); idle(); ev("reply=null")
    assert (pg.locator("#draft .msg").count(), pg.locator("#draft .dots").count(), pg.locator("#draft .say").count(), pg.locator("#talk .msg").count()) == (1, 0, 1, 5) and "не ответил" in pg.inner_text("#status")
    wait(700); tap(0); assert pg.locator("#draft .msg").count() == 0; pg.click(".s0 .keys"); idle()
    # пишем: экран не переворачивается
    pg.click(".s1 .keys"); assert ev("document.activeElement.id") == "text" and pg.inner_text("#turn") == "Tiếng Việt" and pg.inner_text("#reply").startswith("Ngày mai"); pg.fill("#text", "Được, gặp ở quán cũ nhé"); pg.click("#typeSend"); idle()
    assert pg.locator("#talk .msg.b").count() == 2 and last()["text"] == "Được, gặp ở quán cũ nhé"
    # старый разговор на экране не показываем, он остаётся в ленте
    ev("""()=>{const k='lifeos.translator.history',h=JSON.parse(localStorage.getItem(k));h.slice(0,4).forEach(m=>m.at-=3*3600e3);localStorage.setItem(k,JSON.stringify(h))}""")
    pg.reload(); pg.wait_for_selector("#talk .msg"); assert pg.locator("#talk .msg").count() == 2; pg.click("#openFeed"); assert pg.locator("#feed .msg").count() == 6 and pg.locator("#feed h3").count() == 2 and all("Сегодня" in x or "Вчера" in x for x in pg.locator("#feed h3").all_inner_texts()); pg.click("#feedBox [data-close]")
    print("ERRORS:", T.errs)
    T.br.close()
