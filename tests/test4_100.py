# 4.0 · 14.12 (OPEN п. 104) · страница проекта: «ⓘ» в шапке колонки — панель справа (где мы, таблица, задачи, запрос клиенту, журнал),
#  «Развернуть» — таблица на весь экран (фильтры, столбцы); op proj из чата проекта создаёт и ведёт таблицу, revert её возвращает; витрина отдаёт таблицу
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';
  S.projects.push({id:'mk',name:'Модный код',color:'blue',type:'работа'});
  const t=task({name:'Запросить исходники',min:15},{type:'работа',status:'',project:'mk'});t.id='t1';S.tasks.push(t);
  UI.view='tasks';UI.sys='работа';UI.env='kanban';save();render()}"""
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1700, height=1100)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("localStorage.setItem('lifeos.v4.wkold','1');/* прежняя доска Работы: с 16.12 по умолчанию новая, её тест — test4_107 */if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))}")
    pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.wait_for_timeout(300)
    ev = pg.evaluate; w = lambda: pg.wait_for_timeout(150)
    ev(SEED); w()
    info = lambda: ev("()=>S.projects.find(p=>p.id==='mk').info")
    pg.click('#view .col[data-key=mk] .kpi'); w()
    assert pg.locator('#pinfo').count() == 1 and 'Модный код' in pg.locator('#pinfo h2').inner_text()
    assert 'Запросить исходники' in pg.locator('#pinfo .pi-task').inner_text()
    # где мы — печатаешь, фокус не теряется при перерисовке
    pg.click('#pinfo [data-fk=st]'); pg.keyboard.type('Смонтировано 1 из 3'); ev("()=>render()"); pg.keyboard.type('.'); w()
    assert info()['st'] == 'Смонтировано 1 из 3.'
    # строки: Enter добавляет, фокус остаётся
    pg.click('#pinfo [data-fk=add]'); pg.keyboard.type('Ролик 1'); pg.keyboard.press('Enter'); pg.keyboard.type('Ролик 2'); pg.keyboard.press('Enter'); w()
    assert [r['name'] for r in info()['rows']] == ['Ролик 1', 'Ролик 2']
    # статус из меню, в журнал
    pg.locator('#pinfo .pi-row').nth(1).locator('.pi-st').click(); pg.locator('.pop button', has_text='стоит').click(); w()
    assert info()['rows'][1]['s'] == 'wait' and 'Ролик 2 → стоит' in pg.locator('#pinfo').inner_text()
    # раскрыть строку, вписать «нужно от клиента» → ⚠, счётчик, сообщение клиенту
    pg.locator('#pinfo .pi-row').nth(1).locator('.pi-rh b').click(); w()
    pg.click('#pinfo [data-fk="c:%s:need"]' % info()['rows'][1]['id']); pg.keyboard.type('исходники с дрона'); pg.click('#pinfo h2'); w()
    assert pg.locator('#pinfo .pi-row .pi-m.need').count() == 1
    assert 'исходники с дрона (Ролик 2)' in ev("()=>piMessage(S.projects.find(p=>p.id==='mk'))")
    assert 'исходники с дрона' in pg.locator('#pinfo .pi-box.cl').inner_text()
    # Cmd+Z возвращает таблицу
    n = len(info()['rows']); ev("()=>{piAddRow(S.projects.find(p=>p.id==='mk'),'Лишняя')}"); w(); ev("()=>undoNow()"); w()
    assert len(info()['rows']) == n
    # таблица на весь экран: столбцы, фильтр, новый столбец, правка ячейки
    pg.click('#pinfo .pi-wide'); w()
    assert pg.locator('#pifull').count() == 1 and pg.locator('#pifull tr[data-rid]').count() == 2
    pg.click('#pifull .pf-f[data-f=need]'); w(); assert pg.locator('#pifull tr[data-rid]').count() == 1
    pg.click('#pifull .pf-f[data-f=all]'); w()
    pg.fill('#pifull [data-fk=newcol]', 'Формат'); pg.press('#pifull [data-fk=newcol]', 'Enter'); w()
    assert [c['name'] for c in info()['cols']] == ['Нужно от клиента', 'Вопрос', 'Формат']
    pg.keyboard.press('Escape'); w(); pg.keyboard.press('Escape'); w()
    assert pg.locator('#pifull').count() == 0 and pg.locator('#pinfo').count() == 1
    # открыть задачу — панель проекта уступает место задаче
    ev("()=>{UI.open='t1';render()}"); w()
    assert pg.locator('#pinfo').count() == 0
    # из чата проекта: новый проект + таблица одним предложением; revert
    ev("""()=>planApply({proposals:[{id:'pp1',src:'planner',at:Date.now(),items:[{id:'it1',name:'Снять дубль',min:20,type:'работа',project:'Карандаш мультикам',day:'none'}],ops:[{id:'o1',op:'proj',project:'Карандаш мультикам',create:true,type:'работа',
      status:'Старт: пишем сценарий',cols:[{name:'Нужно от клиента',kind:'need'},{name:'Вопрос',kind:'q'},'Формат'],
      rows:[{id:'r1',name:'Ролик 1',status:'в работе',cells:{'Формат':'9:16','Вопрос':'Какой логотип?'}},{name:'Ролик 2',status:'todo'}],log:'Проект подключён'}]}]})""")
    w()
    k = ev("()=>{const p=S.projects.find(p=>p.name==='Карандаш мультикам');const i=p.info;return [p.type,i.st,i.by,i.rows.length,i.rows[0].s,Object.keys(i.rows[0].c).length,i.log.map(l=>l.t)]}")
    assert k[:6] == ['работа', 'Старт: пишем сценарий', 'claude', 2, 'work', 2], k
    assert 'Проект подключён' in k[6]
    assert ev("()=>byId('it1').project===S.projects.find(p=>p.name==='Карандаш мультикам').id&&!byId('it1').due")
    assert ev("()=>S.projects.filter(p=>p.name==='Карандаш мультикам').length") == 1
    ev("""()=>planApply({proposals:[{id:'pp2',src:'planner',at:Date.now(),items:[],ops:[{id:'o2',op:'proj',project:'Карандаш мультикам',rows:[{name:'Ролик 1',status:'review'}],remove:['Ролик 2']}]}]})"""); w()
    assert ev("()=>S.projects.find(p=>p.name==='Карандаш мультикам').info.rows.map(r=>r.name+':'+r.s).join()") == 'Ролик 1:review'
    v = ev("()=>plannerView(Date.now()).projects.find(p=>p.name==='Карандаш мультикам').info")
    assert v['rows'][0]['cells'] == {'Вопрос': 'Какой логотип?', 'Формат': '9:16'} and v['status'] == 'Старт: пишем сценарий'
    ev("()=>planApply({proposals:[{id:'pp3',src:'planner',at:Date.now(),items:[],ops:[{id:'o3',op:'revert',ref:'pp2'}]}]})"); w()
    assert ev("()=>S.projects.find(p=>p.name==='Карандаш мультикам').info.rows.length") == 2
    br.close()
print("ERRORS:", errs)
