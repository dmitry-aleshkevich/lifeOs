# 17.12 · «Курение 2.0»: обмен — bot-smoke (v2 для телефона, окон «нельзя» нет), события телефона и бота по одному разу, перенос из Wanna smoke
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1440, height=900)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-22T11:00:00")
    pg.add_init_script("localStorage.getItem('lifeos.v1')||localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;save()}")
    d = ev("()=>botDocs()['bot-smoke']")
    assert d['schema'] == 1 and [x['day'] for x in d['days']] == ['2026-12-22', '2026-12-23']
    assert d['days'][0]['windows'] == [] and d['days'][0]['stage']['cap'] is None and d['days'][1]['stage']['cap'] == 13
    assert d['v2']['quit'] == '2027-01-01' and d['v2']['v3'] == 1 and d['v2']['ev'] == []
    # телефон: сигарета, жвачка, отмена; повтор безопасен
    E = """()=>smPhoneApply({schema:1,events:[{id:'f1',k:'smoke',at:NOW()-36e5},{id:'f2',k:'gum',at:NOW()-18e5},{id:'f3',k:'smoke',at:NOW()-6e5},{id:'f4',k:'del',ref:'f3',at:NOW()-5e5},{id:'f5',k:'чужое',at:NOW()}]})"""
    ev(E); ev(E)
    assert ev("()=>[smokeOf().d.ev.map(e=>e.id),smokeOf().d.log.map(e=>e.id)]") == [['f1'], ['f2']]
    v = ev("()=>botDocs()['bot-smoke'].v2"); assert [e['id'] for e in v['ev']] == ['f1'] and set(v['seen']) == {'f1', 'f2', 'f3', 'f4'}
    # отменили на Mac — телефон видит событие в seen, назад оно не вернётся
    ev("()=>smMinus(smokeOf())"); ev(E); assert ev("()=>smokeOf().d.ev.length") == 0
    # бот (старые кнопки): причина может прийти позже
    ev("()=>smLogApply({events:[{id:'b1',kind:'smoke',at:NOW()-6e5},{id:'b3',kind:'crave',at:NOW()-1e5,endsAt:NOW(),out:'smoked'},{id:'b4',kind:'crave',at:NOW(),endsAt:NOW()+3e5,out:null}]})")
    ev("()=>smLogApply({events:[{id:'b1',kind:'smoke',at:NOW()-6e5,why:'кофе'}]})")
    assert ev("()=>smokeOf().d.ev.map(e=>[e.id,e.why||''])") == [['b1', 'кофе'], ['b3-s', '']] and ev("()=>smokeOf().d.ses.map(s=>s.id)") == ['b3']
    # Wanna smoke: дни и тяги, один раз; день с отметками не перетирается
    ev("""()=>{window.lifeosWanna=async()=>[{id:'d2026-11-25',data:{cigs:3}},{id:'d2026-12-22',data:{cigs:9}},{id:'ses1764000000000',data:{at:1764000000000,strength:4,why:'кофе',plan:'вода',outcome:'passed'}}]}""")
    ev("()=>{delete smokeOf().d.ws;return smWanna()}"); pg.clock.run_for(200); ev("()=>smWanna()"); pg.clock.run_for(200)
    assert ev("()=>[smN(smokeOf(),'2026-11-25'),smN(smokeOf(),'2026-12-22'),smokeOf().d.ws.days,smokeOf().d.ses.length]") == [3, 2, 1, 2]
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
