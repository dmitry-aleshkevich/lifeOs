# 29.12 · «Не курю»: обмен — bot-smoke (ждёт кнопку или «Ноль», v2 для телефона и окошка), события телефона и бота по одному разу, старт с телефона, перенос из Wanna smoke
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1440, height=900)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-27T23:00:00")
    pg.add_init_script("localStorage.getItem('lifeos.v1')||localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;save()}")
    d = ev("()=>botDocs()['bot-smoke']")
    assert d['schema'] == 1 and [x['day'] for x in d['days']] == ['2026-12-27', '2026-12-28']
    assert [[x['stage']['k'], x['stage']['cap'], x['windows'], x['checks']] for x in d['days']] == [[0, None, [], []]] * 2 and d['days'][1]['rules'] == ''
    assert d['v2']['quit'] == '' and d['v2']['v3'] == 1 and d['v2']['v4'] == 1 and d['v2']['ev'] == []
    # телефон: «Хочу бросить курить», сигарета, жвачка, отмена, снова кнопка; повтор безопасен
    E = """()=>smPhoneApply({schema:1,events:[{id:'f0',k:'quit',at:NOW()-72e5},{id:'f1',k:'smoke',at:NOW()-36e5},{id:'f2',k:'gum',at:NOW()-18e5},{id:'f3',k:'smoke',at:NOW()-6e5},{id:'f4',k:'del',ref:'f3',at:NOW()-5e5},{id:'f6',k:'quit',at:NOW()-3e5},{id:'f5',k:'чужое',at:NOW()}]})"""
    ev(E); ev(E)
    assert ev("()=>[smokeOf().d.ev.map(e=>e.id),smokeOf().d.log.map(e=>e.id),skHm(skNow(smokeOf().d,NOW()).from)]") == [['f1'], ['f0', 'f2', 'f6'], '22:55']
    v = ev("()=>botDocs()['bot-smoke'].v2"); assert [e['id'] for e in v['ev']] == ['f1'] and [e['id'] for e in v['log']] == ['f0', 'f2', 'f6'] and set(v['seen']) == {'f0', 'f1', 'f2', 'f3', 'f4', 'f6'}
    d = ev("()=>botDocs()['bot-smoke']"); assert [[x['stage']['k'], x['stage']['cap'], x['rules']] for x in d['days']] == [[4, 0, 'День без сигарет']] * 2 and d['v2']['quit'] == '2026-12-28'
    # нажатия «Хочу бросить курить» остаются в документе и через две недели: от них считает телефон
    pg.clock.fast_forward(15 * 864 * 10 ** 5); assert [e['id'] for e in ev("()=>botDocs()['bot-smoke'].v2.log")] == ['f0', 'f6']
    # отменили на Mac — телефон видит событие в seen, назад оно не вернётся
    ev("()=>{smokeOf().d.ev=[];save()}"); ev(E); assert ev("()=>smokeOf().d.ev.length") == 0
    # бот (старые кнопки): причина может прийти позже
    ev("()=>smLogApply({events:[{id:'b1',kind:'smoke',at:NOW()-6e5},{id:'b3',kind:'crave',at:NOW()-1e5,endsAt:NOW(),out:'smoked'},{id:'b4',kind:'crave',at:NOW(),endsAt:NOW()+3e5,out:null}]})")
    ev("()=>smLogApply({events:[{id:'b1',kind:'smoke',at:NOW()-6e5,why:'кофе'}]})")
    assert ev("()=>smokeOf().d.ev.map(e=>[e.id,e.why||''])") == [['b1', 'кофе'], ['b3-s', '']] and ev("()=>smokeOf().d.ses.map(s=>s.id)") == ['b3']
    # Wanna smoke: дни и тяги, один раз; день с отметками не перетирается
    t = ev("()=>dayISO()")
    ev("""(t)=>{window.lifeosWanna=async()=>[{id:'d2026-11-25',data:{cigs:3}},{id:'d'+t,data:{cigs:9}},{id:'ses1764000000000',data:{at:1764000000000,strength:4,why:'кофе',plan:'вода',outcome:'passed'}}]}""", t)
    ev("()=>{delete smokeOf().d.ws;return smWanna()}"); pg.clock.run_for(200); ev("()=>smWanna()"); pg.clock.run_for(200)
    assert ev("(t)=>[smN(smokeOf(),'2026-11-25'),smN(smokeOf(),t),smokeOf().d.ws.days,smokeOf().d.ses.length]", t) == [3, 2, 1, 2]
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
