# Переводчик · 24.12 (п. 168) · перевод дописывается, а не переписывается: показанные слова не исчезают, не двигаются и не меняют размер, пока человек говорит и когда закончил
from playwright.sync_api import sync_playwright
from paths import ROOT
import sys; sys.path.append(str(ROOT / "tests"))
from translator_page import Translator
# в каждом кадре — где стоит каждое слово перевода, который сейчас растёт
WATCH = """(sel)=>{window.seen=[];window.watch=true;const tick=()=>{if(!watch)return;const n=sel();if(n&&n.textContent){const walk=document.createTreeWalker(n,4),map=[],w=[];let text='';while(walk.nextNode()){const t=walk.currentNode;for(let i=0;i<t.length;i++)map.push([t,i]);text+=t.data}
 for(const m of text.matchAll(/[\\p{L}\\p{N}]+/gu)){const [t,i]=map[m.index],r=document.createRange();r.setStart(t,i);r.setEnd(t,i+1);const b=r.getBoundingClientRect();w.push([m[0],b.left,b.top])}seen.push([w,getComputedStyle(n).fontSize,performance.now()])}requestAnimationFrame(tick)};tick()}"""
ONE = "()=>document.querySelector('#draft .msg .own')||(window.after&&document.querySelector('#talk .msg:last-child .own'))"
RU = ["Привет!", "Я сегодня освободился пораньше,", "может, сходим поужинать у моря?"]
VI = ["Chào em!", "Hôm nay anh xong việc sớm,", "mình đi ăn tối gần biển nhé?"]
def moved(seen):  # исчезло слов, сдвинулось слов, размеры, остановки начала фразы
    gone = jumps = 0; sizes = {seen[0][1]}
    for (a, *_), (b, size, _) in zip(seen, seen[1:]):
        sizes.add(size); gone += sum(i >= len(b) or b[i][0] != w[0] for i, w in enumerate(a))
        jumps += sum(i < len(b) and (abs(b[i][1] - w[1]) > .4 or abs(b[i][2] - w[2]) > .4) for i, w in enumerate(a))
    return gone, jumps, sizes
with sync_playwright() as p:
    T = Translator(p); pg, ev, wait, idle, tap = T.pg, T.ev, T.wait, T.idle, T.tap
    asked = lambda: ev("calls.filter(c=>c.mode=='translate').map(c=>c.shown??null)")
    def speak(first, last, where="#draft .own"):  # говорит кусками с паузами; после каждого ждём его перевод
        for i in range(first, last): ev("voice(true)"); wait(800); ev("voice(false)"); pg.wait_for_function("([s,w])=>document.querySelector(s)?.textContent.includes(w)", arg=[where, VI[i]])

    # ---- рядом: три куска, потом конец записи. Ни одно слово не исчезло и не сдвинулось, размер один
    ev("([o,t])=>story(o,t)", [RU, VI]); tap(0); ev(f"({WATCH})({ONE})"); speak(0, 1); ev("after=true"); speak(1, 3)
    idle(); wait(500); ev("watch=false"); gone, jumps, sizes = moved(ev("seen")); assert (gone, jumps, len(sizes)) == (0, 0, 1), (gone, jumps, sizes)
    assert ev("seen.length") > 8 and pg.inner_text("#talk .msg:last-child .own") == " ".join(VI) and pg.inner_text("#talk .msg:last-child .sub") == " ".join(RU), (ev("seen.length"), pg.inner_text("#talk"), T.log("rec.stop"))
    # вместе со звуком сервер получает то, что уже на экране; первый вопрос — без этого
    a = asked(); assert a[0] is None and a[1] == dict(original=RU[0], translation=VI[0]) and a[2]["translation"] == " ".join(VI[:2]), a
    T.shot("11-grow")

    # ---- кусок не дошёл: показанное стоит, следующий вопрос снова о том же продолжении
    wait(700); ev("([o,t])=>{after=false;story(o,t)}", [RU, VI]); tap(0); k = len(asked()); ev(f"({WATCH})({ONE})"); speak(0, 1); ev("window.good=reply;reply={ok:false,error:'server'};voice(true)"); wait(800); ev("voice(false)"); wait(700)
    assert pg.inner_text("#draft .own") == VI[0]; ev("reply=good;after=true;voice(true)"); wait(800); ev("voice(false)"); idle(); wait(300); ev("watch=false"); gone, jumps, sizes = moved(ev("seen")); assert (gone, jumps, len(sizes)) == (0, 0, 1), (gone, jumps, sizes)
    a = asked()[k:]; assert a[0] is None and all(x == dict(original=RU[0], translation=VI[0]) for x in a[1:3]), a

    # ---- длинная фраза: растёт вниз, один раз поднимается к верху и больше не двигается; начало видно до конца
    more = [f"câu số {i} dài thêm một chút nữa để chữ xuống dòng." for i in range(1, 9)]
    wait(700); ev("([o,t])=>{after=false;story(o,t)}", [[f"часть {i}." for i in range(1, 9)], more]); tap(0); ev(f"({WATCH})({ONE})"); ev("after=true;window.after=false")
    slack = []
    for i in range(8): ev("voice(true)"); wait(600); ev("voice(false)"); pg.wait_for_function("w=>document.querySelector('#draft,#talk').parentNode.innerText.includes(w)", arg=f"câu số {i + 1} "); slack.append(ev("(()=>{const c=document.querySelector('#chat');return[c.scrollTop,c.scrollHeight-c.clientHeight-c.scrollTop]})()"))
    assert slack[0][0] > 0 and slack[0][1] >= 1, ("прокрутка упёрлась в край: фраза будет дрожать на пиксель", slack)
    ev("after=true"); idle(); wait(500); ev("watch=false"); s = ev("seen"); gone, jumps, sizes = moved(s); assert gone == 0 and len(sizes) == 1, (gone, sizes)
    places, since = [], (None, 0); chat = T.box("#chat")  # где начало фразы стояло хотя бы полсекунды
    for f, _, at in s:
        if since[0] is None or abs(f[0][2] - since[0]) > .4: since = (f[0][2], at)
        elif at - since[1] > 500 and (not places or abs(places[-1] - since[0]) > .4): places.append(since[0])
    assert len(places) == 2 and places[1] < places[0] and chat["y"] < places[1] < chat["y"] + 60, places

    # ---- отмена: разговор стоит там же, где стоял
    wait(400); before = ev("[...document.querySelectorAll('#talk .msg')].map(e=>Math.round(e.getBoundingClientRect().top))"); ev("reply=null"); tap(0); ev("voice(true)"); wait(700); pg.click(".s0 .keys"); idle(); ev("voice(false)"); wait(500)
    assert ev("[...document.querySelectorAll('#talk .msg')].map(e=>Math.round(e.getBoundingClientRect().top))") == before

    # ---- сплит: половина раскрылась с первых слов, дальше ничего не двигается; говорящему видны его последние слова
    pg.click("#split"); wait(500); ev("([o,t])=>{story(o,t)}", [RU, VI]); old = pg.inner_text(".s1 .own"), ev("getComputedStyle(document.querySelector('.s1 .own')).fontSize"); tap(0); wait(200)
    assert old == (pg.inner_text(".s1 .own"), ev("getComputedStyle(document.querySelector('.s1 .own')).fontSize")), "прежний перевод стоит, пока новый не начался"
    speak(0, 1, ".s1 .own"); pg.wait_for_selector(".s1.open"); wait(1000); ev(f"({WATCH})(()=>document.querySelector('.s1 .own'))"); speak(1, 3, ".s1 .own"); idle(); wait(400); ev("watch=false")
    gone, jumps, sizes = moved(ev("seen")); assert (gone, jumps, len(sizes)) == (0, 0, 1) and pg.inner_text(".s1 .own") == " ".join(VI), (gone, jumps, sizes)
    long = ["Раз два три четыре пять шесть семь восемь девять десять."] * 5; wait(700); ev("([o,t])=>{story(o,t)}", [long[:-1] + ["Конец"], VI + VI]); tap(0)
    for i in range(5): n = T.sent(); ev("voice(true)"); wait(600); ev("voice(false)"); pg.wait_for_function("n=>calls.filter(c=>c.mode=='translate').length>n", arg=n); wait(250)
    idle(); assert ev("(()=>{const t=document.querySelector('.s0 .text');return t.scrollHeight>t.clientHeight&&t.scrollTop+t.clientHeight>=t.scrollHeight-2})()"), "говорящий видит последние слова"
    print("ERRORS:", T.errs)
    T.br.close()
