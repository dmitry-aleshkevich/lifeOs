# 4.0 · Главная — фиксированная доска (12.12, OPEN п. 61): полосы по 6 клеток 170 px, место и размер — из раскладки;
# окно шире/уже — доска масштабируется целиком (до 140%), размеры в клетках те же; выключенный виджет — соседи делят место;
# кружок «сегодня» в календаре круглый (виджет и выбор даты)
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;
  S.habits=[1,2,3,4,5,6,7,8].map(i=>({id:'h'+i,name:'Привычка '+i}));S.habitLog={[addDays(dayISO(),-1)]:['h1']};
  S.home={calAdded:true,v47:true,ws:[['cnt','S',{name:'Новый год',date:'2027-01-01'}],['now','S'],['next','S'],['cal','S'],['hab','S'],['prog','M'],['pk','M'],['days','M'],['dial','XL'],['fin','XL']].map(([kind,size,cfg],i)=>({id:'w'+i,kind,size,cfg:cfg||null}))};
  UI.view='home';UI.homeEdit=false;save();render()}"""
BOX = "()=>[...document.querySelectorAll('.hband>.hbox')].map(b=>{const r=b.getBoundingClientRect();return {k:b.dataset.kind,cw:+b.dataset.cw,ch:+b.dataset.ch,w:r.width,h:r.height}})"
U, G = 170, 12
CELLS = {'now': (2, 1), 'next': (2, 1), 'cnt': (2, 1), 'dial': (4, 3), 'pk': (2, 3), 'hab': (3, 2), 'cal': (3, 2), 'days': (3, 1), 'prog': (3, 1), 'fin': (6, 1)}
with sync_playwright() as p:
    br = p.chromium.launch()
    zs = []
    for W in (1900, 1600, 1100):
        pg = br.new_context(viewport=dict(width=W, height=1000)).new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.clock.install(time="2026-12-07T14:00:00")
        pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): этот тест про прежнюю Главную
        pg.add_init_script("localStorage.setItem('lifeos.v4.homelay',JSON.stringify('old'));/* прежняя Главная: с 15.12 по умолчанию новая */localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
        pg.goto(URL + "/v4/build.html")
        pg.wait_for_selector('#viewSeg button')
        pg.clock.run_for(800)
        pg.evaluate(SEED); pg.clock.run_for(300)
        z = float(pg.evaluate("()=>+(document.querySelector('.hboard').dataset.z||1)"))   # уже 1080 — доска сжата transform
        assert 0.5 < z <= 1, (W, z)
        u = float(pg.evaluate("()=>parseFloat(document.querySelector('.hboard').style.getPropertyValue('--hu'))")); zs.append(u * z)   # шире окна растут клетки, текст — нет
        # доска занимает ширину и не вылезает
        bw = pg.evaluate("()=>document.querySelector('.hboard').getBoundingClientRect().width")
        vw = pg.evaluate("()=>{const v=document.querySelector('#view'),cs=getComputedStyle(v);return v.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight)}")
        assert bw <= vw + 1, (W, bw, vw)
        got = {b['k']: b for b in pg.evaluate(BOX)}
        assert set(got) == set(CELLS), (W, sorted(got))   # смоук выключен (нет в ws) — «Привычки» и «Календарь» делят его место
        for k, (cw, ch) in CELLS.items():
            b = got[k]
            assert (b['cw'], b['ch']) == (cw, ch), (W, k, b)
            ew, eh = (cw * u + (cw - 1) * G) * z, (ch * u + (ch - 1) * G) * z
            assert abs(b['w'] - ew) <= 2 and abs(b['h'] - eh) <= 2, (W, k, b, (ew, eh))
        # «Привычки» по умолчанию «сегодня»: все 8 строк
        assert pg.locator('.hht .ht-r').count() == 8
        # кружок «сегодня» в календаре — круг
        r = pg.evaluate("()=>{const b=document.querySelector('.hcal .hc-d.t').getBoundingClientRect();return [b.width,b.height]}")
        assert abs(r[0] - r[1]) < 1, r
        assert errs == [], errs
    assert zs[0] > zs[1] > zs[2], zs   # шире окно — крупнее доска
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
