# 4.0 (10.12) · «Бросить курить»: запускается сам один раз (удалил — не возвращается); «чище на N» от пачки (20) за законченные дни с отметками
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1440, height=900)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-10T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    # запущена сама, виджет на Главной
    assert ev("()=>!!smokeOf()&&smokeOf().start==='2026-12-10'&&S.smAuto===1")
    assert ev("()=>hwList().some(w=>w.kind==='smoke')")
    # до первого законченного дня — без цифры
    assert 'после первого дня' in ev("()=>smCleanTx(smokeOf())")
    # 10.12 выкурил 17, 11.12 ничего не отмечал (не считается), 12.12 поправил итогом 12 → чище на 3 + 8 = 11
    ev("""()=>{const p=smokeOf(),d=smD(p);for(let i=0;i<17;i++)d.ev.push({id:'a'+i,ts:Date.now(),day:'2026-12-10',v:''});d.adj['2026-12-12']=12;save()}""")
    pg.clock.fast_forward(3 * 86400 * 1000); pg.clock.run_for(500)
    assert ev("()=>dayISO()") == '2026-12-13'
    c = ev("()=>smClean(smokeOf())")
    assert c == {'n': 11, 'days': 2, 'base': 20}, c
    assert ev("()=>smCleanTx(smokeOf())").startswith('чище на 11 сигарет с 10.12')
    assert ev("()=>[smCig(1),smCig(3),smCig(11),smCig(21),smCig(22),smCig(25)]") == ['сигарету', 'сигареты', 'сигарет', 'сигарету', 'сигареты', 'сигарет']
    ev("()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;UI.view='home';render()}"); pg.clock.run_for(300)
    ev("()=>{UI.view='prog';UI.progId='smoke';render()}"); pg.clock.run_for(300); assert 'чище на 11' in pg.inner_text('#view')
    # удалил программу — после перезагрузки не возвращается
    # 10.12: причина из бота приходит позже «Покурил» — дописывается к уже взятому событию
    ev("()=>smLogApply({events:[{id:'kWHY',kind:'smoke',at:Date.now(),by:'bot'}]})")
    ev("()=>smLogApply({events:[{id:'kWHY',kind:'smoke',at:Date.now(),by:'bot',why:'кофе'}]})")
    assert ev("()=>smD(smokeOf()).ev.filter(e=>e.id==='kWHY').map(e=>e.why)") == ['кофе']
    ev("()=>{S.programs=S.programs.filter(q=>q.kind!=='smoke');S.home.ws=hwList().filter(x=>x.kind!=='smoke');save()}")
    pg.reload(); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800)
    assert ev("()=>!smokeOf()")
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
