# узкий компьютерный экран: боковые кнопки «Баг» и «Заметка» не закрывают крестик и «⋯» на карточках
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=900, height=800)).new_page()
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.wait_for_timeout(300)
    pg.evaluate("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.tasks=[];
      for(let i=0;i<14;i++)S.tasks.push(task({name:'Задача '+i,min:15},{type:'дела',where:'today',ord:i}));
      UI.view='tasks';UI.sys='дела';UI.env='list';save();render()}""")
    for w in (700, 900, 1100, 1200, 1239, 1300):
        pg.set_viewport_size(dict(width=w, height=800))
        pg.wait_for_timeout(150)
        fab = pg.locator('.fab').bounding_box()
        for sel in ('.card .x', '.card .more'):
            r = pg.locator(sel).first.bounding_box()
            over = r['x'] < fab['x'] + fab['width'] and fab['x'] < r['x'] + r['width'] and r['y'] < fab['y'] + fab['height'] and fab['y'] < r['y'] + r['height']
            assert not over and (r['x'] + r['width'] <= fab['x'] or fab['x'] + fab['width'] <= r['x']), (w, sel, r, fab)
        assert pg.evaluate("()=>document.documentElement.scrollWidth<=innerWidth"), w
    # канбан на всю ширину окна: не уезжает вбок, прокрученный до конца — крестик последней колонки свободен
    pg.evaluate("()=>{KBF['status:done']=false;S.tasks=[task({name:'Готовая задача',min:15},{type:'дела',where:'today',done:true})];UI.env='kanban';save();render()}")
    pg.wait_for_selector('.col[data-key=done] .card')
    for w in (700, 900, 1100, 1200, 1239, 1300):
        pg.set_viewport_size(dict(width=w, height=800))
        pg.wait_for_timeout(150)
        m = pg.evaluate("""()=>{const k=document.querySelector('.kb'),r=(e)=>e.getBoundingClientRect();k.scrollLeft=0;
          const first=r(k.firstChild).left,head=r(document.querySelector('.ghead')).left;k.scrollLeft=1e5;
          const c=k.querySelector('.col[data-key=done] .card');
          return {first,head,left:r(k).left,right:r(k).right,x:r(c.querySelector('.x')).right,more:r(c.querySelector('.more')).right,
            fab:r(document.querySelector('.fab')).left,fabr:r(document.querySelector('.fab')).right,noScroll:document.documentElement.scrollWidth<=innerWidth}}""")
        side = pg.evaluate("()=>getComputedStyle(document.getElementById('bar1')).position==='fixed'")   # 4.0: доска между боковой панелью и правой колонкой
        assert m['noScroll'] and (side and m['left'] >= 100 and m['right'] <= w or abs(m['left']) <= 1 and abs(m['right'] - w) <= 1), (w, m)
        assert abs(m['first'] - m['head']) <= 1, (w, m)
        assert (m['x'] <= m['fab'] and m['more'] <= m['fab']) or m['fabr'] <= m['left'] + 120, (w, m)   # кнопка правее карточек или в боковой панели
    assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
