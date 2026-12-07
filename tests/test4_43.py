# 4.0 · Главная: высоту виджета задаёт размер (S, M — 2 ряда, L, XL — 4), а не самый высокий сосед; узкий экран без дыр; «Привычки · год» не схлопывается
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;
  S.habits=[1,2,3,4,5,6,7,8].map(i=>({id:'h'+i,name:'Привычка '+i}));
  S.home={calAdded:true,ws:[['cnt','S',{name:'Новый год',date:'2027-01-01'}],['now','S'],['cal','S'],['hab','S'],['prog','M'],['pkd','M'],['pkw','M'],['days','M'],['year','M'],['fin','XL']].map(([kind,size,cfg],i)=>({id:'w'+i,kind,size,cfg:cfg||null}))};
  UI.view='home';UI.homeEdit=false;save();render()}"""
BOX = "()=>[...document.querySelectorAll('.hgrid>.hbox')].map(b=>{const r=b.getBoundingClientRect();return {s:(b.className.match(/hs-(\\w+)/)||[])[1],w:Math.round(r.width),h:Math.round(r.height),x:Math.round(r.left)}})"
with sync_playwright() as p:
    br = p.chromium.launch()
    for W in (1600, 800):
        pg = br.new_context(viewport=dict(width=W, height=1000)).new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.clock.install(time="2026-12-07T14:00:00")
        pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
        pg.goto(URL + "/v4/build.html")
        pg.wait_for_selector('#viewSeg button')
        pg.clock.run_for(800)
        pg.evaluate(SEED); pg.clock.run_for(300)
        bs = pg.evaluate(BOX)
        sm = {b['h'] for b in bs if b['s'] in ('S', 'M')}
        big = {b['h'] for b in bs if b['s'] in ('L', 'XL')}
        assert len(sm) == 1, (W, bs)                     # все S и M одной высоты
        assert len(big) == 1 and abs(list(big)[0] - 2 * list(sm)[0]) < 30, (W, bs)
        if W == 800:
            gw = pg.evaluate("()=>document.querySelector('.hgrid').getBoundingClientRect().width")
            for b in bs:
                if b['s'] == 'S': assert abs(b['w'] - (gw - 12) / 2) < 12, (b, gw)
                else: assert abs(b['w'] - gw) < 2, (b, gw)
        # «Привычки» S: 4 строки и «ещё 4»
        assert pg.locator('.hhab .hb').count() == 4 and pg.locator('.hhab .hb-more').inner_text() == 'ещё 4'
        # «Привычки · год»: сетка видна
        assert pg.evaluate("()=>document.querySelector('.hyear .yr').getBoundingClientRect().height") > 40
        # содержимое виджета слева, а не по центру (класс .hw больше не центрирует)
        assert pg.evaluate("()=>getComputedStyle(document.querySelector('.hgrid>.hbox')).alignItems") != 'center'
        assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
