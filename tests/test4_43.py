# 4.0 · Главная: плитки фиксированного размера (вариант A, 07.12) — S 170×170, M 2×1, L 2×2, XL 4×2;
# при сжатии меняется только число клеток в ряду (чётное), размеры виджетов те же; на телефоне XL → 2×2;
# «Привычки» S — 4 строки + «ещё N»; «Привычки · год» не схлопывается; кружок «сегодня» круглый (виджет и выбор даты)
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;
  S.habits=[1,2,3,4,5,6,7,8].map(i=>({id:'h'+i,name:'Привычка '+i}));S.habitLog={[addDays(dayISO(),-1)]:['h1']};
  S.home={calAdded:true,v47:true,ws:[['cnt','S',{name:'Новый год',date:'2027-01-01'}],['now','S'],['cal','S'],['hab','S'],['prog','M'],['pkd','M'],['pkw','M'],['days','M'],['year','M'],['fin','XL']].map(([kind,size,cfg],i)=>({id:'w'+i,kind,size,cfg:cfg||null}))};
  UI.view='home';UI.homeEdit=false;save();render()}"""
BOX = "()=>[...document.querySelectorAll('.hgrid>.hbox')].map(b=>{const r=b.getBoundingClientRect();return {s:(b.className.match(/hs-(\\w+)/)||[])[1],w:Math.round(r.width),h:Math.round(r.height)}})"
U, G = 170, 12
with sync_playwright() as p:
    br = p.chromium.launch()
    for W in (1600, 1100, 390):
        pg = br.new_context(viewport=dict(width=W, height=1000)).new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.clock.install(time="2026-12-07T14:00:00")
        pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
        pg.goto(URL + "/v4/build.html")
        pg.wait_for_selector('#viewSeg button')
        pg.clock.run_for(800)
        pg.evaluate(SEED); pg.clock.run_for(300)
        n = int(pg.evaluate("()=>getComputedStyle(document.querySelector('.hgrid')).getPropertyValue('--n')"))
        assert n >= 2 and n % 2 == 0, (W, n)
        u = int(pg.evaluate("()=>parseInt(getComputedStyle(document.querySelector('.hgrid')).getPropertyValue('--u'))"))
        if n > 2: assert u >= U, (W, u)   # 11.12: клетки тянутся на всю ширину, высота ряда — 170
        h = int(pg.evaluate("()=>parseInt(getComputedStyle(document.querySelector('.hgrid')).getPropertyValue('--uh'))"))
        if n > 2: assert h == U, (W, h)
        want = {'S': (u, h), 'M': (2*u+G, h), 'L': (2*u+G, 2*h+G), 'XL': ((4*u+3*G) if n >= 4 else (2*u+G), 2*h+G)}
        for b in pg.evaluate(BOX):
            ew, eh = want[b['s']]
            assert abs(b['w'] - ew) <= 2 and abs(b['h'] - eh) <= 2, (W, n, b, (ew, eh))
        # «Привычки» S: 4 строки и «ещё 4»
        assert pg.locator('.hhab .hb').count() == 4 and pg.locator('.hhab .hb-more').inner_text() == 'ещё 4'
        # «Привычки · год»: сетка видна
        assert pg.evaluate("()=>document.querySelector('.hyear .yr').getBoundingClientRect().height") > 40
        # кружок «сегодня» в календаре — круг
        r = pg.evaluate("()=>{const b=document.querySelector('.hcal .hc-d.t').getBoundingClientRect();return [b.width,b.height]}")
        assert abs(r[0] - r[1]) < 1, r
        assert errs == [], errs
    # выбор даты: кружок дня — круг даже в широкой колонке
    pg.set_viewport_size(dict(width=1600, height=1000))
    pg.evaluate("""()=>{S.tasks.push(Object.assign(task({name:'Т',min:10}),{id:'dp1',type:'дела',where:'today'}));UI.sys='дела';UI.env='list';UI.view='дела';UI.open='dp1';UI.dt='dp1';UI.dtd=null;save();render()}""")
    pg.clock.run_for(300)
    assert pg.locator('.dtp-grid .dd').count() == 42
    for q in ('.dtp-grid .dd', '.dtp-grid .dd.tdy'):
        r = pg.evaluate("(q)=>{const b=document.querySelector(q).getBoundingClientRect();return [b.width,b.height]}", q)
        assert abs(r[0] - r[1]) < 1, (q, r)
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
