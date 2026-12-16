# 4.0 · 15.12 (OPEN п. 106) · Работа как контрольный пункт: «Нужно от тебя» сверху, ряд статусов скрыт (кнопка «Статусы» возвращает),
#  в колонке проекта — чей ход, где мы, готовность, что ждём; страница проекта: нужно от тебя → ждём от клиента → ход работы; срок сдачи
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';const td=dayISO();
  S.projects.push({id:'mk',name:'Модный код',color:'blue',type:'работа'},{id:'km',name:'Карандаш',color:'violet',type:'работа'},{id:'sp',name:'Портфолио',color:'gray',type:'работа'});
  const T=(id,n,pj,due,st)=>{const t=task({name:n,min:30},{type:'работа',status:st||'',project:pj});t.id=id;if(due)t.due=due;S.tasks.push(t)};
  T('a','Посмотреть ролик','mk',addDays(td,-1));T('b','Взято в работу','mk','','doing');T('c','Без срока','mk');T('d','Послезавтра','km',addDays(td,2));
  UI.view='tasks';UI.sys='работа';UI.env='kanban';save();
  planApply({proposals:[{id:'x1',src:'planner',at:Date.now(),items:[],ops:[
    {id:'y1',op:'proj',project:'Модный код',due:addDays(td,7),status:'Смонтировано 1 из 3',rows:[{name:'Ролик 1',status:'done'},{name:'Ролик 2',status:'wait',cells:{'Нужно от клиента':'Исходники'}},{name:'Ролик 3',status:'work',cells:{'Вопрос':'Логотип нужен?'}}]},
    {id:'y2',op:'proj',project:'Портфолио',status:'Главная готова',rows:[{name:'Главная',status:'done'},{name:'Работы',status:'wait',cells:{'Нужно от клиента':'Тексты'}}]}]}]});
  S.projects.find(p=>p.id==='sp').info.at=Date.now()-9*864e5;save();render()}"""
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1700, height=1100)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("localStorage.setItem('lifeos.v4.wkold','1');/* прежняя доска Работы: с 16.12 по умолчанию новая, её тест — test4_107 */if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))}")
    pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.wait_for_timeout(300)
    ev = pg.evaluate; w = lambda: pg.wait_for_timeout(150)
    ev("()=>write('lifeos.v4.wkstat',0)"); ev(SEED); w()   # ряд статусов по умолчанию показан — прячем кнопкой
    # ряд статусов скрыт; все открытые задачи — в колонках проектов (и взятая в работу тоже)
    assert pg.locator('#view .col[data-board=status]').count() == 0
    assert pg.locator('#view .col[data-key=mk] .card').count() == 3
    # «Нужно от тебя»: срок или взято в работу; просроченное первым; задача без срока не попадает
    rows = pg.locator('#view .wk-now .wk-r')
    assert [r.split('\n')[0] for r in rows.all_inner_texts()] == ['Посмотреть ролик', 'Взято в работу', 'Послезавтра'], rows.all_inner_texts()
    assert 'late' in rows.nth(0).locator('.wk-d').get_attribute('class') and rows.nth(0).locator('.wk-d').inner_text() == 'вчера'
    sig = pg.locator('#view .wk-sig').inner_text()
    assert 'вопросы · 1' in sig and 'ждём клиента · Портфолио' in sig and 'подвис · Портфолио, 9 дн.' in sig and 'ближайшая сдача · Модный код' in sig, sig
    # колонка проекта: чей ход, где мы, готовность, что ждём; подвисший тускнеет; у проекта без страницы шапка прежняя
    mk = pg.locator('#view .col[data-key=mk]')
    assert mk.locator('.pj-turn').inner_text() == 'твой ход' and 'Смонтировано 1 из 3' in mk.locator('.pjh-st').inner_text()
    assert '1 / 3' in mk.locator('.pjh-m').inner_text() and 'Исходники' in mk.locator('.pjh-w').inner_text() and 'сдача' in mk.locator('.pjh-t').inner_text()
    sp = pg.locator('#view .col[data-key=sp]')
    assert sp.locator('.pj-turn').inner_text() == 'ждём клиента' and 'pj-stale' in sp.get_attribute('class')
    assert pg.locator('#view .col[data-key=km] .pjh').count() == 0
    # клик по шапке — страница проекта в новом порядке
    mk.locator('.pjh-st').click(); w()
    t = pg.locator('#pinfo').inner_text()
    assert t.index('НУЖНО ОТ ТЕБЯ · 4') < t.index('ЖДЁМ ОТ КЛИЕНТА · 1') < t.index('ХОД РАБОТЫ') < t.index('ПОСЛЕДНЕЕ') if 'ПОСЛЕДНЕЕ' in t else t.index('НУЖНО ОТ ТЕБЯ · 4') < t.index('ЖДЁМ ОТ КЛИЕНТА · 1') < t.index('ХОД РАБОТЫ'), t
    assert 'Логотип нужен?' in pg.locator('#pinfo .pi-box.me').inner_text() and 'через 7 дн.' in pg.locator('#pinfo .pi-by').inner_text()
    # срок сдачи правится и уходит в витрину; чат может поставить и снять
    pg.fill('#pinfo [data-fk=due]', '2030-01-15'); pg.dispatch_event('#pinfo [data-fk=due]', 'change'); w()
    assert ev("()=>plannerView(Date.now()).projects.find(p=>p.name==='Модный код').info.due") == '2030-01-15'
    ev("()=>planApply({proposals:[{id:'x2',src:'planner',at:Date.now(),items:[],ops:[{id:'y9',op:'proj',project:'Модный код',due:''}]}]})"); w()
    assert ev("()=>S.projects.find(p=>p.id==='mk').info.due") is None
    # отметил задачу в блоке — ушла отовсюду; закрыл все свои и вопрос — ход клиента
    pg.keyboard.press('Escape'); w()
    pg.locator('#view .wk-now .wk-r').nth(0).locator('.ck').click(); w()
    assert ev("()=>byId('a').done") and pg.locator('#view .col[data-key=mk] .card').count() == 2
    ev("()=>{['b','c'].forEach(i=>complete(byId(i)));const i=S.projects.find(p=>p.id==='mk').info;i.rows[2].c={};save();render()}"); w()
    assert pg.locator('#view .col[data-key=mk] .pj-turn').inner_text() == 'ждём клиента'
    # «Статусы» возвращает прежний ряд, проекты снова держат только задачи без статуса
    ev("()=>{byId('d').status='todo';save();render()}"); w()
    assert pg.locator('#view .col[data-key=km] .card').count() == 1
    pg.click('#view .wk-tg'); w()
    assert pg.locator('#view .col[data-board=status]').count() >= 4 and pg.locator('#view .col[data-key=km] .card').count() == 0
    assert pg.locator('#view .col[data-board=status][data-key=todo] .card').count() == 1
    assert [r.split('\n')[0] for r in pg.locator('#view .wk-now .wk-r').all_inner_texts()] == ['Послезавтра']   # при ряде статусов в блоке — только со сроком
    pg.click('#view .wk-tg'); w(); assert pg.locator('#view .col[data-board=status]').count() == 0
    br.close()
print("ERRORS:", errs)
