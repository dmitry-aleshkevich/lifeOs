# 4.0 (08.12) · баг: карточка программы («Контрастный душ · 5 мин») в канбане — название уезжало вправо (значок программы ломал сетку карточки)
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    for W in (1777, 390):
        pg = br.new_page(viewport=dict(width=W, height=1100))
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.clock.install(time="2026-12-08T17:18:00")
        pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
        pg.goto(URL + "/v4/build.html")
        pg.wait_for_selector('#viewSeg button')
        pg.clock.run_for(800)
        pg.evaluate("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;
          S.programs=[{id:'pc',name:'Контрастный душ',icon:'🚿',start:dayISO(),pos:0,paused:false,done:null,log:[],steps:[{t:'Контрастный душ',min:5,stage:'Старт',guide:[['Тёплая',60],['Холодная',15]],norm:'3',stop:'дрожь'}]}];
          S.tasks.push(Object.assign(task({name:'Обычная',min:15}),{id:'o',type:'дела',where:'today'}));
          UI.sys='дела';UI.view='tasks';UI.env='kanban';save();render()}"""); pg.clock.run_for(500)
        pt = pg.evaluate("()=>S.tasks.find(t=>t.prog==='pc').id")
        box = lambda cid, sel: pg.locator('.kb .card[data-cid="%s"] %s' % (cid, sel)).first.bounding_box()
        a, b = box(pt, '.nm'), box('o', '.nm')
        assert abs(a['x'] - b['x']) <= 2, (a, b)   # название программы начинается там же, где у обычной задачи
        assert pg.locator('.kb .card[data-cid="%s"] .prgchip' % pt).count() == 1
        assert pg.locator('.kb .card[data-cid="%s"] .prggo' % pt).count() == 1
        assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
