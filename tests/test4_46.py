# 4.0 (08.12) · заголовок — название экрана (на Главной скрыт); «Дальше» — полоса под приветствием, не налезает на «Изменить»
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    for W in (1440, 390):
        pg = br.new_context(viewport=dict(width=W, height=900)).new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.clock.install(time="2026-12-07T17:30:00")
        pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): этот тест про прежнюю Главную
        pg.add_init_script("localStorage.setItem('lifeos.v4.homelay',JSON.stringify('old'));/* прежняя Главная: с 15.12 по умолчанию новая */localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
        pg.goto(URL + "/v4/build.html")
        pg.wait_for_selector('#viewSeg button')
        pg.clock.run_for(800)
        ev = pg.evaluate
        ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.tasks=[Object.assign(task({name:'Поесть (доставка)',min:30,at:'18:45'}),{id:'e',type:'дела',where:'today'}),Object.assign(task({name:'Позвонить маме',min:15,at:'20:00'}),{id:'f',type:'дела',where:'today'})];
          UI.view='home';save();render()}"""); pg.clock.run_for(300)
        assert pg.locator('.head').is_hidden()
        # 11.12: «Дальше» — виджет-список в сетке, полосы под приветствием нет
        assert pg.locator('#view > .hnext').count() == 0
        nx = pg.locator('.hgrid .hnx')
        # 12.12: ближайшая задача крупно в «Сейчас», «Дальше» её не повторяет
        assert nx.count() == 1 and 'Позвонить' in nx.inner_text() and '20:00' in nx.inner_text() and 'Поесть' not in nx.inner_text(), nx.inner_text()
        assert 'Поесть' in pg.locator('.hgrid .hnow').inner_text()
        # без «Дальше», но с «Сейчас» — полосы нет: задача уже крупно в «Сейчас»
        ev("()=>{S.home.ws=S.home.ws.filter((w)=>w.kind!=='next');render()}"); pg.clock.run_for(200)
        assert pg.locator('#view > .hnext').count() == 0
        # без обоих виджетов — снова полоса под приветствием
        ev("()=>{S.home.ws=S.home.ws.filter((w)=>w.kind!=='now');render()}"); pg.clock.run_for(200)
        nx = pg.locator('#view > .hnext')
        assert nx.count() == 1 and 'через 1 ч 15 мин' in nx.inner_text()
        a, b = nx.bounding_box(), pg.locator('.hw-edit').bounding_box()
        assert a['y'] >= b['y'] + b['height'] - 1, (a, b)
        pg.click('#view > .hnext .mins'); pg.clock.run_for(300)
        assert ev("()=>!!(byId('e').tm&&byId('e').tm.run)")
        for k, t in (("дела", "Дела"), ("работа", "Работа"), ("habits", "Привычки"), ("stats", "Итоги")):
            ev("(k)=>{if(k==='дела'||k==='работа'){UI.sys=k;UI.view='tasks'}else UI.view=k;render()}", k); pg.clock.run_for(200)
            assert pg.locator('.head h1').inner_text() == t and pg.locator('.head').is_visible(), k
        assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
