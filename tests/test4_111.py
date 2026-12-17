# 17.12 (OPEN п. 138) · у проекта вместо описания значок «i»: наведение — окошко с тезисами, нажатие — панель; дата сдачи в шапке за 7 дней
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch(); pg = br.new_page(viewport=dict(width=1700, height=1100)); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.clock.install(time="2026-12-17T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800); ev = pg.evaluate; w = lambda n=400: pg.clock.run_for(n)
    ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;const C=[{id:'need',name:'Нужно от клиента',kind:'need'}];
      S.projects=[{id:'a',name:'Майн',color:'yellow',type:'работа',info:{st:'Длинное описание. Второе предложение.',due:'2026-12-25',at:NOW(),cols:C,log:[],rows:[{id:'1',name:'Интро',s:'done',up:'2026-12-10'},{id:'2',name:'Титры',s:'done',up:'2026-12-16'},{id:'3',name:'Герои',s:'work'},{id:'4',name:'Москва',s:'wait',c:{need:'Референс'}},{id:'5',name:'Сборка',s:'todo'}]}},
        {id:'b',name:'Текст',color:'blue',type:'работа',info:{st:'Собран мастер. Дальше рендер.',cols:C,rows:[],log:[]}},{id:'c',name:'Пустой',color:'gray',type:'работа'}];
      'abc'.split('').forEach(k=>S.tasks.push(Object.assign(task({name:'T'+k,min:5},{type:'работа',status:'',project:k}),{id:'t'+k})));UI.view='tasks';UI.sys='работа';UI.env='kanban';save();render()}"""); w()
    col = lambda k: pg.locator('#view .col[data-board=project][data-key=%s]' % k); tip = pg.locator('#pitip')
    rows = lambda: tip.locator('.pt-r').evaluate_all("l=>l.map(r=>[...r.children].map(x=>x.textContent))")
    assert 'Длинное' not in pg.locator('#view').inner_text() and col('a').locator('.pjh-d').count() == 0   # 8 дней — даты ещё нет
    assert ev("()=>getComputedStyle(document.querySelector('#view .col[data-key=a] .kpi')).opacity") == '1' and col('c').locator('.kpi.has').count() == 0
    col('a').locator('.kpi').hover(); w()
    assert rows() == [['Сделано', 'Титры · ещё 1'], ['Сейчас', 'Герои'], ['Ждём', 'Референс'], ['Дальше', 'Сборка']], rows()
    assert 'сдача 25.12 · 8 дней' in tip.inner_text()
    pg.mouse.move(5, 5); w(); assert tip.count() == 0
    col('b').locator('.kpi').hover(); w(); assert rows() == [['Сейчас', 'Собран мастер.']]
    pg.mouse.move(5, 5); w()
    # тезисы от чата заменяют собранное; новый статус без тезисов их снимает
    op = lambda o: (ev("o=>{planApply({proposals:[{id:'x'+Math.random(),src:'planner',at:NOW(),items:[],ops:[Object.assign({id:'y'+Math.random(),op:'proj',project:'Майн'},o)]}]});render()}", o), w())
    op(dict(status='Новое', due='2026-12-24', brief=dict(now='Рендер', next='ы' * 200, junk='x')))
    assert ev("()=>plannerView(NOW()).projects.find(p=>p.id==='a').info.brief.now") == 'Рендер' and col('a').locator('.pjh-d').inner_text() == '24.12'
    col('a').locator('.kpi').hover(); w(); r = rows(); assert [x[0] for x in r] == ['Сейчас', 'Дальше'] and len(r[1][1]) == 90
    b = tip.bounding_box(); pg.mouse.move(b['x'] + 60, b['y'] + 40, steps=4); w(); assert tip.count() == 1   # в окошко можно зайти
    op(dict(status='Ещё новее')); assert not ev("()=>piProj('a').info.brief") and tip.count() == 0
    col('a').locator('.kpi').click(); w(); assert pg.locator('#pinfo').count() == 1 and tip.count() == 0
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
