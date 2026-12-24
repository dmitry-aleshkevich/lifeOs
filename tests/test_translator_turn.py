# Переводчик · 24.12 (п. 131) · когда человек закончил: правила очереди (turn.js), шум вокруг, собеседник отвечает, не дожидаясь конца записи
from playwright.sync_api import sync_playwright
from paths import ROOT
import sys; sys.path.append(str(ROOT / "tests"))
from translator_page import Translator
RULES = """async()=>{const {createTurn}=await import('./turn.js?v=5'),out={};
 const make=(...list)=>{const t=createTurn('ru');t.go=(db,ms)=>{for(let i=0;i<ms/50;i++){t.hear(typeof db==='function'?db(i):db,50);const o=t.over();if(o)return `${o} ${(i+1)*50}`}return null};for(const [db,ms] of list)t.go(db,ms);return t};
 const say=(original,translation='x',extra={})=>({original,translation,...extra}),talk=(i)=>i%4?-15:-30,cafe=(i)=>[-45,-28,-30,-27,-29,-31][i%6];
 let t=make([-60,300],[talk,2000],[-60,250]);out.early=t.due();t.go(-60,100);out.pause=t.due();                       // пауза 0,3 с — пора переводить
 let got=t.draft();out.sent=[t.due(),t.covered];got(say('раз два три'));out.end=t.go(-60,3000);                         // перевод готов: 1,6 с тишины
 t=make([-60,300],[talk,2000]);out.ring=[t.rest];t.go(-60,350);t.draft()(say('раз два три'));for(const ms of [300,400,400]){t.go(-60,ms);out.ring.push(t.rest)}t.go(talk,100);out.ring.push(t.rest); // кольцо: сколько осталось молчать
 t=make([-60,300],[talk,2000],[-60,350]);t.draft();out.late=t.go(-60,4000);                                             // ответа нет: 2,5 с
 t=make([-60,300],[talk,2000],[-60,350]);t.draft()(say('раз два','x',{done:false}));out.broken=t.go(-60,5000);          // на полуслове: 3,5 с
 t=make([-46,300],[talk,2000],[-46,350]);t.draft()(say('раз два три'));t.go(-46,500);out.soft=[t.go(-31,2000),t.due(),t.covered]; // тихий конец фразы — не тишина
 t=make([-60,7900]);out.empty=[t.nothing,t.go(-60,300)];                                                                // никто не говорил
 t=make([-46,300],[talk,2000],[-46,350]);t.draft()(say('раз два три'));t.go(cafe,2000);out.again=t.due();got=t.draft();out.before=t.go(cafe,100);got(say('Раз, два три!','y'));
 out.cafe=[t.go(cafe,100),t.said.translation];                                                                          // шумно, слова те же — закончил; перевод на экране не меняем
 t=make([-46,300],[talk,2000],[-46,350]);t.draft()(say('раз два три'));t.go(cafe,2000);t.draft()(say('раз два три четыре пять','y'));out.more=[t.go(cafe,1000),t.said.translation]; // появились новые слова — слушаем дальше
 t=make([-60,300],[talk,2000],[-60,350]);const a=t.draft(),b=t.draft();b(say('раз два три','новый'));a(say('раз','старый'));out.order=t.said.translation;t.draft()(say('',''));out.keep=t.said.original;
 // один вопрос за раз: свежий заменяем более полным, на старый ждём ответа 4 с, потом спрашиваем снова
 t=make([-60,300],[talk,2000],[-60,300]);const first=t.draft(t.due());t.go(talk,400);t.go(-60,300);const full=t.due(),second=t.draft(full);first(say('раз','мимо'));out.one=[full,t.said.original];
 t.go(talk,1200);t.go(-60,300);const wait=t.due();second(say('раз два','x'));out.one.push(wait,t.said.original,t.due());
 t.draft(t.due());t.go(talk,1500);t.go(-60,300);t.go(talk,1900);out.one.push(t.due());t.go(-60,350);out.one.push(t.due()>0);
 // запись кончилась: ответ на прежний вопрос уже не нужен, ждём ответа на последний
 t=make([-60,300],[talk,2000],[-60,300]);const p1=t.draft(t.due());t.go(talk,1500);const covers=t.stop(),p2=t.draft();p1(say('раз','x'));out.stop=[covers,t.said.original];p2(say('раз два','x y'));out.stop.push(t.said.original);
 // без пауз: переводим до самого тихого места, а в комнате без звука не спрашиваем
 t=make([-60,300]);t.go((i)=>i===62?-40:-15,4000);out.force=t.due();out.quiet=make([-60,5000]).due();
 return out}"""
with sync_playwright() as p:
    T = Translator(p); pg, ev, wait, idle, tap = T.pg, T.ev, T.wait, T.idle, T.tap
    r = ev(RULES)
    one, stop = r.pop("one"), r.pop("stop"); assert one == [3200, "", 0, "раз два", 4700, 0, True], one; assert stop == [False, "", "раз два"], stop
    ring = r.pop("ring"); assert ring[0] == ring[4] == 0 and 0 < ring[1] < ring[2] < ring[3] < 1, ring
    assert 2300 < r["soft"].pop(1) and 3300 <= r.pop("force") <= 3500 and r.pop("again") > 2600, r
    assert r == dict(early=0, pause=2500, sent=[0, True], end="silence 1250", late="silence 2150", broken="silence 3150", soft=[None, False], quiet=0,
                     empty=[True, "silence 100"], before=None, cafe=["same 50", "x"], more=[None, "y"], order="новый", keep="раз два три"), r

    # в кафе: чужие голоса не дают тишины, но новых слов нет — запись кончается сама, лишней отправки целиком нет
    tap(0); ev("voice(true)"); wait(1500); ev("voice('cafe')"); pg.wait_for_selector("#draft .msg"); idle(); ev("voice(false)")
    assert T.whole() == 0 and pg.locator("#talk .msg").count() == 1, (T.whole(), T.log("rec.stop"))
    # ровный громкий гул: пауз не различить вовсе
    wait(750); ev("voice(null)"); tap(0); idle(); ev("voice(false)"); assert T.log("rec.stop")[-1]["why"] == "same" and pg.locator("#talk .msg").count() == 2, T.log("rec.stop")

    # перевод уже виден — собеседник отвечает сразу; конец моей фразы, который ещё переводился, потом встаёт на место
    ev("""()=>{let k=0;const all=[['Давай','Nào'],['Давай завтра в семь','Mai bảy giờ nhé'],['Được','Хорошо']];reply=(b)=>{const [original,translation]=b.from==='vi'?all[2]:all[Math.min(k++,1)];return{ok:true,original,translation}}}""")
    wait(750); assert pg.is_disabled(".s1 .mic") is False
    tap(0); assert pg.is_disabled(".s1 .mic"); ev("voice(true)"); wait(900); ev("voice(false)"); pg.wait_for_selector("#draft .msg"); assert pg.is_enabled(".s1 .mic")
    n = T.sent(); ev("delay=1800;voice(true)"); wait(700); ev("voice(false)"); pg.wait_for_function(f"calls.filter(c=>c.mode=='translate').length>{n}")
    tap(1); assert pg.inner_text("#talk .msg:last-child .own") == "Nào" and pg.locator(".s0 .mic.rec").count() == 0 and T.log("rec.stop")[-1]["why"] == "next"
    pg.wait_for_function("document.querySelector('#talk .msg:last-child .own').textContent=='Mai bảy giờ nhé'"); assert pg.locator(".s1 .mic.rec").count() == 1
    ev("delay=150;voice(true)"); wait(900); ev("voice(false)"); idle()  # короткое нажатие: запись собеседника тоже кончается сама
    assert ev("JSON.parse(localStorage.getItem('lifeos.translator.history')).slice(-2).map(m=>m.original)") == ["Давай завтра в семь", "Được"]
    # то же удержанием: отпустил — закончил
    wait(750); tap(0); ev("voice(true)"); wait(900); ev("voice(false)"); pg.wait_for_selector("#draft .msg"); T.hold(1); ev("voice(true)"); wait(900); pg.mouse.up(); ev("voice(false)"); idle()
    assert T.log("rec.stop")[-1]["why"] == "release" and pg.locator("#talk .msg").count() == 6
    # длинный перевод листают, пока человек ещё говорит: новый черновик не возвращает к началу
    ev("""()=>{let k=0;reply=(b)=>({ok:true,original:'раз два '.repeat(++k*30),translation:'một hai ba bốn '.repeat(50+k*20)})}"""); top = "document.querySelector('#chat').scrollTop"
    wait(750); tap(0); ev("voice(true)"); wait(900); ev("voice(false)"); pg.wait_for_selector("#draft .msg"); wait(200); a = ev(top); ev("voice(true);document.querySelector('#chat').scrollTop+=60"); n = len(T.log("translate.ok"))
    wait(700); ev("voice(false)"); pg.wait_for_function("n=>JSON.parse(localStorage.getItem('lifeos.translator.log')).filter(x=>x[1]=='translate.ok').length>n", arg=n); wait(100); assert ev(top) == a + 60, (a, ev(top))
    idle(); assert ev(top) == a + 60 and pg.locator("#draft .msg").count() == 0
    print("ERRORS:", T.errs)
    T.br.close()
