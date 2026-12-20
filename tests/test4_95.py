# 4.0 (13.12) · ключи планировщика: тройка на дату, закрыть день, порядок, шаги, фокус и таймер, карандаш; всё отменяется (INTEGRATION п. 6.2)
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport=dict(width=1400, height=900))
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-13T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): этот тест про прежнюю Главную
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    now = ev("()=>Date.now()")
    ev("""()=>{const mk=(id,n,x)=>Object.assign(task({id,name:n,min:20}),{type:'дела',where:'today'},x||{});
      S.tasks.push(mk('t1','Первое',{ord:1}),mk('t2','Второе',{ord:2}),mk('t3','Третье',{ord:3}),mk('w1','Отчёт',{type:'работа',status:'todo',where:''}));save()}""")
    P = lambda pid, ops: ev("(o)=>planApply({proposals:[{id:o.id,src:'planner',at:o.at,items:[],ops:o.ops}]})", dict(id=pid, at=now, ops=ops))
    # 0. тройка на завтра
    P('a', [{'id': 'a1', 'op': 'pick', 'task': 't2', 'pick': 'star', 'date': '2026-12-14'}, {'id': 'a2', 'op': 'pick', 'task': 't3', 'pick': 'imp'}])
    assert ev("()=>isPick(byId('t2'),'2026-12-14')&&byId('t2').pick.star") and ev("()=>isPick(byId('t3'))")
    v = ev("()=>plannerView(Date.now())")
    assert [t for t in v['tasks'] if t['id'] == 't2'][0]['pickDay'] == '2026-12-14'
    # 1. закрыть день и «лучшее»
    P('b', [{'id': 'b1', 'op': 'day', 'date': '2026-12-13', 'close': True, 'best': 'Дописал отчёт'}])
    assert ev("()=>!!S.days['2026-12-13'].closed&&S.days['2026-12-13'].best==='Дописал отчёт'")
    P('b-r', [{'id': 'br1', 'op': 'revert', 'ref': 'b'}])
    assert ev("()=>!(S.days['2026-12-13']||{}).closed")
    # 2. порядок
    P('c', [{'id': 'c1', 'op': 'order', 'tasks': ['t3', 't1', 't2']}])
    assert ev("()=>[byId('t3').ord,byId('t1').ord,byId('t2').ord]") == [1, 2, 3]
    # 3. шаги: добавить два, вынести второй на завтра
    P('d', [{'id': 'd1', 'op': 'step', 'task': 't1', 'name': 'Купить краску', 'min': 15},
            {'id': 'd2', 'op': 'step', 'task': 't1', 'name': 'Покрасить', 'min': 40}])
    kids = ev("()=>kidsOf(byId('t1')).map((k)=>k.name)")
    assert kids == ['Купить краску', 'Покрасить'], kids
    assert ev("()=>!!byId('t1').box")
    sid = ev("()=>kidsOf(byId('t1'))[1].id")
    P('e', [{'id': 'e1', 'op': 'unstep', 'task': sid, 'day': '2026-12-14'}])
    assert ev("(id)=>!byId(id).link&&byId(id).due==='2026-12-14'", sid)
    assert ev("()=>kidsOf(byId('t1')).length") == 1
    P('d-r', [{'id': 'dr1', 'op': 'revert', 'ref': 'd'}])
    assert ev("()=>kidsOf(byId('t1')).length") == 0
    # 4. фокус и таймер
    P('f', [{'id': 'f1', 'op': 'focus', 'task': 't2'}, {'id': 'f2', 'op': 'focus', 'task': 'w1'}, {'id': 'f3', 'op': 'start', 'task': 't2'}])
    assert ev("()=>byId('t2').focus===true&&byId('w1').status==='doing'")
    assert ev("()=>!!(byId('t2').tm&&byId('t2').tm.run)")
    # старое предложение таймер не запускает
    ev("(at)=>planApply({proposals:[{id:'g',src:'planner',at:at,items:[],ops:[{id:'g1',op:'start',task:'t3'}]}]})", now - 5 * 3600 * 1000)
    assert ev("()=>!(byId('t3').tm&&byId('t3').tm.run)")
    # 6. карандаш: из чата, в витрине, отмена
    P('h', [{'id': 'h1', 'op': 'pencil', 'text': 'Надо бы в банк'}])
    assert ev("()=>plannerView(Date.now()).pencil.map((x)=>x.text)") == ['Надо бы в банк']
    ev("()=>{UI.view='home';render()}")
    pg.clock.run_for(300)
    assert ev("()=>document.querySelector('.pn-btn .pn-n').textContent") == '1'
    ev("()=>pencilPop(document.querySelector('.pn-btn'))")
    assert 'Надо бы в банк' in ev("()=>document.querySelector('.pnpop').innerText")
    P('h-r', [{'id': 'hr1', 'op': 'revert', 'ref': 'h'}])
    assert ev("()=>pencilAll().length") == 0
    # в задачи из карандаша
    ev("()=>{pencilAdd('Купить лампу');pencilToTask(pencilAll()[0])}")
    assert ev("()=>S.tasks.some((t)=>t.name==='Купить лампу'&&t.where==='backlog')") and ev("()=>pencilAll().length") == 0
    br.close()
print(errs)
