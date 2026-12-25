# Переводчик · 25.12 (п. 172) · айфон усыпил звук страницы: запись должна сама его оживить, переводить по ходу речи и сама закончиться. Полоса сверху меняется вместе с темой.
from playwright.sync_api import sync_playwright
from paths import ROOT
import sys; sys.path.append(str(ROOT / "tests"))
from translator_page import Translator
SPY = """()=>{const make=AudioContext.prototype.createMediaStreamSource;window.used=[];AudioContext.prototype.createMediaStreamSource=function(s){used.push(this);return make.call(this,s)}}"""
with sync_playwright() as p:
    T = Translator(p); pg, ev, wait = T.pg, T.ev, T.wait
    def phrase(n):  # сказал и замолчал: сколько черновиков ушло во время записи и чем она кончилась
        wait(750); T.tap(0); ev("voice(true)"); wait(1200); ev("voice(false)"); wait(3200)
        if pg.locator(".s0 .mic.rec").count(): pg.click(".s0 .mic")
        T.idle(); assert pg.locator("#talk .msg").count() == n, (n, T.errs)
        r = T.log("rec.stop")[-1]; return r["why"] in ("silence", "same"), r["drafts"] > 0
    ev(SPY); assert phrase(1) == (True, True); assert phrase(2) == (True, True) and ev("used[0]===used[1]"), "здоровый звук не пересоздаём"
    # уснул и не просыпается: resume() не отвечает
    ev("(async()=>{const c=used.at(-1);c.resume=()=>new Promise(()=>{});await c.suspend()})()")
    assert phrase(3) == (True, True), T.log("rec.stop")[-1]
    assert len(T.log("audio.new")) == 1 and ev("used.at(-1)!==used[0]&&used[0].state==='closed'")
    # говорит, что работает, а звука не отдаёт: эта фраза уйдёт целиком, следующая — уже как обычно
    ev("(()=>{const c=used.at(-1);c.createMediaStreamSource=()=>{const g=c.createGain();g.gain.value=0;return g}})()")
    assert phrase(4) == (False, False); assert phrase(5) == (True, True), T.log("rec.stop")[-1]
    assert len(T.log("audio.new")) == 2
    # стемнело, пока приложение открыто
    bar = "[...document.querySelectorAll('meta[name=theme-color]')].map(m=>[m.media,m.content])"
    for scheme, color in (("dark", "#101212"), ("light", "#eef1f3"), ("dark", "#101212")):
        pg.emulate_media(color_scheme=scheme); wait(100); assert ev(bar) == [["", color]], (scheme, ev(bar))
    print("ERRORS:", T.errs)
    T.br.close()
