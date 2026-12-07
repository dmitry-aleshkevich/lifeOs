# 4.0 · телефон: меню сверху ровное и всё помещается; «Три дела дня» без вертикального текста (и на узком компьютере)
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=true;S.planGen=dayISO();S.tasks=[];UI.view='tasks';UI.sys='дела';UI.env='list';save();render()}"""
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in ((402, 812), (375, 700), (1150, 800)):
        pg = b.new_context(viewport=dict(width=w, height=h)).new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.clock.install(time="2026-12-02T12:00:00")
        pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
        pg.goto(URL + "/v4/build.html")
        pg.wait_for_selector('#viewSeg button')
        pg.clock.run_for(800)
        pg.evaluate(SEED); pg.clock.run_for(1500)
        pg.add_style_tag(content="*{font-family:Arial,'Liberation Sans'!important}")   # одинаковые метрики шрифта на Mac и на GitHub
        lab = pg.locator('.pk-line').bounding_box()
        assert lab['width'] >= 120 and lab['height'] <= 70, (w, lab)   # тонкая строка «Три дела»
        if w < 500:
            # телефон (08.12): нижняя панель — пять пунктов в один ряд у нижнего края, значок над подписью, подписи не обрезаны
            m = pg.evaluate("""()=>[...document.querySelectorAll('#viewSeg button')].filter(b=>b.getBoundingClientRect().width>0).map(b=>{const r=b.getBoundingClientRect(),s=b.querySelector('svg').getBoundingClientRect();
              return {bot:innerHeight-r.bottom,l:r.left,r:r.right,t:Math.round(r.top),h:Math.round(r.height),mid:Math.abs((s.left+s.right)/2-(r.left+r.right)/2),under:s.bottom<r.top+r.height*0.7,cut:b.scrollWidth>b.clientWidth+1}})""")
            assert len(m) == 5 and all(x['r'] <= w + 0.5 and x['l'] >= 0 and x['bot'] < 30 for x in m), (w, m)
            assert len({x['t'] for x in m}) == 1 and len({x['h'] for x in m}) == 1 and all(x['mid'] < 2 and x['under'] and not x['cut'] for x in m), (w, m)
            # кнопки под переключателем вида доходят до правого края ровно
            rows = pg.evaluate("""()=>{const o={};[...document.querySelectorAll('#bar2>.fbtn,#bar2>.pk-thin')].filter(b=>b.offsetParent).forEach(b=>{const r=b.getBoundingClientRect(),k=Math.round(r.top);o[k]=Math.max(o[k]||0,r.right)});
              return {right:document.getElementById('bar2').getBoundingClientRect().right,rows:Object.values(o)}}""")
            assert all(abs(x - rows['right']) < 2 for x in rows['rows']), (w, rows)
            assert pg.evaluate("()=>document.documentElement.scrollWidth<=innerWidth"), w
        assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
