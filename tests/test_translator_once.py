# Переводчик · 25.12 (п. 173) · экономный режим по умолчанию: одна фраза — один запрос, вслух только кнопкой у сообщения, перевод по ходу включается в настройках
from playwright.sync_api import sync_playwright
from paths import ROOT
import sys; sys.path.append(str(ROOT / "tests"))
from translator_page import Translator
RULES = """async()=>{const {createTurn}=await import('./turn.js?v=5');
 const go=(...list)=>{const t=createTurn('ru',true);let ms=0;for(const [db,len] of list)for(let i=0;i<len/50;i++){t.hear(typeof db==='function'?db(i):db,50);ms+=50;if(t.due())return 'спросил';const o=t.over();if(o)return `${o} ${ms}`}return null};
 const talk=(i)=>i%4?-15:-30,cafe=(i)=>[-45,-28,-30,-27,-29,-31][i%6];
 return{pause:go([-60,300],[talk,2000],[-60,1500],[talk,3000]),end:go([-60,300],[talk,2000],[-60,4000]),long:go([-60,300],[talk,30000]),cafe:go([-46,300],[talk,3000],[cafe,9000]),empty:go([-60,9000])}}"""
with sync_playwright() as p:
    T = Translator(p, eager=False); pg, ev, wait, idle, sent, tap = T.pg, T.ev, T.wait, T.idle, T.sent, T.tap
    r = ev(RULES); assert r["pause"] is None and r["long"] is None and r["empty"] == "silence 8000", r
    assert r["end"].startswith("silence") and 4100 <= int(r["end"].split()[1]) <= 4500 and r["cafe"].startswith("silence") and int(r["cafe"].split()[1]) <= 8700, r

    # длинная фраза с паузами: по ходу ничего не уходит, в конце — один запрос со всем звуком
    tap(0)
    for _ in range(4): ev("voice(true)"); wait(1300); ev("voice(false)"); wait(700)
    assert sent() == 0 and pg.locator("#draft .msg").count() == 0 and pg.locator(".s0 .mic.rec").count() == 1; T.shot("12-once-listen")
    idle(); assert sent() == 1 and pg.locator("#talk .msg").count() == 1 and T.log("rec.stop")[-1]["why"] == "silence", (sent(), T.log("rec.stop"))
    c = T.last(); assert "shown" not in c and len(c["audio"]) > 7 * 32000 * 4 / 3, "весь звук с начала"
    # закончил кнопкой и удержанием — тоже по одному
    wait(750); tap(1); ev("voice(true)"); wait(900); pg.click(".s1 .mic"); ev("voice(false)"); idle(); assert sent() == 2
    wait(750); T.hold(0); ev("voice(true)"); wait(900); pg.mouse.up(); ev("voice(false)"); idle(); assert sent() == 3 and pg.locator("#talk .msg").count() == 3
    # сама не говорит; колонка у фразы — говорит
    speaks = "calls.filter(c=>c.mode=='speak').length"; wait(300); assert ev(speaks) == 0; T.shot("13-once-talk")
    pg.click("#talk .msg:last-child .say"); pg.wait_for_function(speaks + "==1")
    # включили перевод по ходу: запомнилось и работает; выключили — снова один запрос
    pg.click("#openSetup"); assert not pg.is_checked("#eager"); T.shot("14-once-setup"); pg.check("#eager"); pg.click("#setup [data-close]"); pg.reload(); pg.wait_for_selector("#talk .msg")
    tap(0); ev("voice(true)"); wait(1200); ev("voice(false)"); pg.wait_for_selector("#draft .msg"); assert pg.locator(".s0 .mic.rec").count() == 1; idle()
    pg.click("#openSetup"); assert pg.is_checked("#eager"); pg.uncheck("#eager"); pg.click("#setup [data-close]")
    n = sent(); wait(750); tap(0); ev("voice(true)"); wait(1200); ev("voice(false)"); idle(); assert sent() == n + 1 and T.log("rec.stop")[-1]["drafts"] == 0
    print("ERRORS:", T.errs)
    T.br.close()
