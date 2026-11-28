# узкий компьютерный экран: боковые кнопки «Баг» и «Заметка» не закрывают крестик и «⋯» на карточках
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=900, height=800)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v2b/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.wait_for_timeout(300)
    pg.evaluate("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.tasks=[];
      for(let i=0;i<14;i++)S.tasks.push(task({name:'Задача '+i,min:15},{type:'дела',where:'today',ord:i}));
      UI.view='tasks';UI.sys='дела';UI.env='list';save();render()}""")
    for w in (520, 700, 900, 1100, 1200, 1239, 1300):
        pg.set_viewport_size(dict(width=w, height=800))
        pg.wait_for_timeout(150)
        fab = pg.locator('.fab').bounding_box()
        for sel in ('.card .x', '.card .more'):
            r = pg.locator(sel).first.bounding_box()
            assert r['x'] + r['width'] <= fab['x'], (w, sel, r, fab)
        assert pg.evaluate("()=>document.documentElement.scrollWidth<=innerWidth"), w
    # канбан на всю ширину окна: не уезжает вбок, прокрученный до конца — крестик последней колонки свободен
    pg.evaluate("()=>{S.tasks=[task({name:'Готовая задача',min:15},{type:'дела',where:'today',done:true})];UI.env='kanban';save();render()}")
    pg.wait_for_selector('.col[data-key=done] .card')
    for w in (520, 700, 900, 1100, 1200, 1239, 1300):
        pg.set_viewport_size(dict(width=w, height=800))
        pg.wait_for_timeout(150)
        m = pg.evaluate("""()=>{const k=document.querySelector('.kb'),r=(e)=>e.getBoundingClientRect();k.scrollLeft=0;
          const first=r(k.firstChild).left,head=r(document.querySelector('.ghead')).left;k.scrollLeft=1e5;
          const c=k.querySelector('.col[data-key=done] .card');
          return {first,head,left:r(k).left,right:r(k).right,x:r(c.querySelector('.x')).right,more:r(c.querySelector('.more')).right,
            fab:r(document.querySelector('.fab')).left,noScroll:document.documentElement.scrollWidth<=innerWidth}}""")
        assert m['noScroll'] and abs(m['left']) <= 1 and abs(m['right'] - w) <= 1, (w, m)
        assert abs(m['first'] - m['head']) <= 1, (w, m)
        assert m['x'] <= m['fab'] and m['more'] <= m['fab'], (w, m)
    assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
