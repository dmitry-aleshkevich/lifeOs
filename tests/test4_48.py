# 4.0 (08.12) · таймлайн справа: сценарии (LifeCore) — узкая полоса слева, задачи справа не перекрывают их; у линии «сейчас» время
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1440, height=900)).new_page()
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-07T16:20:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;
      S.tasks.push(Object.assign(task({name:'Созвон',min:60,at:'16:30'}),{id:'z',type:'дела',where:'today'}));
      UI.sys='дела';UI.view='tasks';UI.env='list';save();render()}"""); pg.clock.run_for(400)
    lanes = pg.locator('#rail .slot.lane')
    assert lanes.count() >= 1, ev("()=>document.getElementById('rail').innerHTML.slice(0,300)")
    z = pg.locator('#rail .slot[data-rid=z]').bounding_box()
    for i in range(lanes.count()):
        r = lanes.nth(i).bounding_box()
        assert r['width'] <= 64 and r['x'] + r['width'] <= z['x'] + 1, (r, z)
    assert pg.locator('#rail .rl-now').get_attribute('data-t') == '16:20'
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
