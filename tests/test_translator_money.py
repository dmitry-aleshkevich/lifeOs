# Переводчик · 25.12 (п. 174) · окошко «Расход»: остаток, сегодня, вчера, месяц; вписать остаток после пополнения. Сервер подменён
from playwright.sync_api import sync_playwright
from paths import ROOT
import sys; sys.path.append(str(ROOT / "tests"))
from translator_page import Translator
with sync_playwright() as p:
    T = Translator(p, eager=False); pg, ev, wait = T.pg, T.ev, T.wait
    rows = lambda: [x.replace("\n", " ") for x in pg.locator("#moneyDays div").all_inner_texts()]
    ready = lambda: pg.wait_for_function("document.querySelector('#moneyNote').textContent!=='Считаю…'")
    # первый раз: учёт только начался, остатка нет — прочерк и «нет данных», а не нули
    ev("usage={today:'2026-12-25',days:{'2026-12-25':{n:1,usd:.0021}},balance:null}"); pg.click("#openMoney"); ready()
    assert pg.inner_text("#moneyLeft") == "—" and rows() == ["Сегодня 1 запрос меньше 0,01 $", "Вчера нет данных", "За 30 дней 1 запрос меньше 0,01 $"], rows(); T.shot("15-money-first")
    # вписал остаток: запятая и знак доллара не мешают; ерунда не уходит
    n = ev("calls.length"); pg.fill("#moneySum", "пять"); pg.click("#moneyForm button"); assert "число" in pg.inner_text("#moneyNote") and ev("calls.length") == n
    pg.fill("#moneySum", "4,87 $"); pg.click("#moneyForm button"); pg.wait_for_function("document.querySelector('#moneyLeft').textContent==='4,87 $'"); assert ev("calls.at(-1).balance") == 4.87 and pg.input_value("#moneySum") == ""
    pg.click("#money [data-close]")
    # обычный день; старше 30 дней не считаем
    ev("usage={today:'2026-12-27',days:{'2026-11-20':{n:900,usd:9},'2026-12-25':{n:22,usd:.06},'2026-12-26':{n:41,usd:.114},'2026-12-27':{n:3,usd:.012}},balance:{left:4.68,at:'2026-12-25T15:00:00Z'}}")
    pg.click("#openMoney"); ready(); assert pg.inner_text("#moneyLeft") == "4,68 $" and "25 декабря" in pg.inner_text("#moneyAt")
    assert rows() == ["Сегодня 3 запроса 0,01 $", "Вчера 41 запрос 0,11 $", "За 30 дней 66 запросов 0,19 $"], rows(); T.shot("16-money")
    pg.click("#money [data-close]")
    # сервер не ответил
    ev("usage={ok:false,error:'server'}"); pg.click("#openMoney"); ready(); assert "не ответил" in pg.inner_text("#moneyNote"); pg.click("#money [data-close]")
    pg.set_viewport_size(dict(width=320, height=568)); ev("usage={today:'2026-12-27',days:{},balance:null}"); pg.click("#openMoney"); ready(); assert ev("document.querySelector('#money').scrollWidth<=innerWidth"); T.shot("17-money-small")
    pg.click("#money [data-close]"); T.tap(0); assert pg.is_disabled("#openMoney"); pg.click(".s0 .keys"); T.idle()
    print("ERRORS:", T.errs)
    T.br.close()
