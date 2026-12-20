# 4.0 (12.12) · важность на Главной и в «Собрать день» (OPEN п. 79)
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport=dict(width=1400, height=900))
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-12T11:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): этот тест про прежнюю Главную
    pg.add_init_script("localStorage.setItem('lifeos.v4.homelay',JSON.stringify('old'));/* прежняя Главная: с 15.12 по умолчанию новая */localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("""()=>{const mk=(o)=>Object.assign(task({id:o.id,name:o.name,min:o.min||30,at:o.at||""}),{type:"дела",where:o.where||"today"},o.x||{});
      S.tasks.unshift(mk({id:'n1',name:'Обычное',min:30}),mk({id:'l1',name:'Неважное',min:30,x:{prio:'lo'}}),mk({id:'h1',name:'Важное',min:30,x:{prio:'hi'}}),
        mk({id:'h2',name:'Встреча важная',at:'15:00',x:{prio:'hi'}}),mk({id:'t1',name:'Завтра важно',where:'tomorrow',x:{prio:'hi'}}));
      UI.view='home';save();render()}""")
    pg.clock.run_for(300)
    # «Собрать день»: высокая первой, низкая последней
    order = ev("()=>dlPlan(dlFrame(dayISO())).put.map((x)=>x.t.id)")
    assert order.index('h1') < order.index('n1') < order.index('l1'), order
    # «Дальше» и круг: метка высокой важности
    assert ev("()=>!!document.querySelector('.hnx-r.prio-hi,.hn-n.prio-hi')"), "Сейчас/Дальше без метки"
    assert ev("()=>!!document.querySelector('.dl-svg .dl-hi')"), "круг без кромки"
    # блок «Важное» в круге: сегодня — h1, h2; завтра — t1
    imp = ev("()=>[...document.querySelectorAll('.dl-imp .dl-pr span')].map((x)=>x.textContent)")
    assert 'Важное' in imp and 'Встреча важная' in imp and 'Завтра важно' not in imp, imp
    ev("()=>{DIAL.day='tomorrow';render()}")
    imp = ev("()=>[...document.querySelectorAll('.dl-imp .dl-pr span')].map((x)=>x.textContent)")
    assert imp == ['Завтра важно'], imp
    # без важных — блока нет
    ev("()=>{byId('t1').prio='';delete byId('t1').prio;render()}")
    assert ev("()=>!document.querySelector('.dl-imp')")
    br.close()
print(errs)
