# 4.0 · 15.12 (OPEN п. 110) · вопросы от чата проекта: карточка с кнопками в «Нужно от тебя» и на странице проекта,
#  ответ кнопкой или своим текстом, отвеченное — ход Claude, «Скопировать ответы», ответ в витрине, чат убирает прочитанный вопрос
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';S.projects.push({id:'mk',name:'Модный код',color:'blue',type:'работа'});
  UI.view='tasks';UI.sys='работа';UI.env='kanban';save();
  planApply({proposals:[{id:'x1',src:'planner',at:Date.now(),items:[],ops:[{id:'y1',op:'proj',project:'Модный код',status:'Монтаж',rows:[{name:'Ролик 1',status:'work'}],
    asks:[{id:'q1',text:'Логотип в конце нужен?'},{id:'q2',text:'Какой формат?',options:['9:16','16:9','оба']}]}]}]});render()}"""
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1700, height=1100)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("localStorage.setItem('lifeos.v4.wkold','1');/* прежняя доска Работы: с 16.12 по умолчанию новая, её тест — test4_107 */if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))}")
    pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.wait_for_timeout(300)
    ev = pg.evaluate; w = lambda: pg.wait_for_timeout(150)
    ev(SEED); w()
    asks = lambda: ev("()=>S.projects.find(p=>p.id==='mk').info.asks")
    turn = lambda: pg.locator('#view .col[data-key=mk] .pj-turn').inner_text()
    top = pg.locator('#view .wk-now .pi-ask')
    assert top.count() == 2 and turn() == 'твой ход'
    assert top.nth(0).locator('.pi-ask-b').all_inner_texts() == ['Да', 'Нет', 'Обсудить'] and top.nth(1).locator('.pi-ask-b').all_inner_texts() == ['9:16', '16:9', 'оба']
    # ответ кнопкой с комментарием
    top.nth(0).locator('.pi-ask-i').fill('только в финале'); top.nth(0).locator('.pi-ask-b', has_text='Да').click(); w()
    assert asks()[0]['ans'] == 'Да' and asks()[0]['note'] == 'только в финале' and pg.locator('#view .wk-now .pi-ask').count() == 1
    # страница проекта: второй вопрос — свой ответ текстом; отвеченное собрано, копируется
    pg.locator('#view .col[data-key=mk] .pjh-st').click(); w()
    assert pg.locator('#pinfo .pi-ask').count() == 1
    pg.fill('#pinfo .pi-ask-i', 'спрошу клиента'); pg.press('#pinfo .pi-ask-i', 'Enter'); w()
    assert asks()[1]['ans'] == 'спрошу клиента' and pg.locator('#pinfo .pi-ask').count() == 0
    assert turn() == 'в работе'   # всё отвечено — ход Claude
    assert pg.locator('#pinfo .pi-task.ans').count() == 2 and pg.locator('#pinfo .pi-anscopy').count() == 1
    txt = ev("()=>piAnsText(S.projects.find(p=>p.id==='mk'))")
    assert 'Логотип в конце нужен? — Да (только в финале)' in txt and 'Какой формат? — спрошу клиента' in txt
    v = ev("()=>plannerView(Date.now()).projects.find(p=>p.name==='Модный код').info.asks")
    assert v[0]['answer'] == 'Да' and v[0]['note'] == 'только в финале' and v[1]['options'] == ['9:16', '16:9', 'оба']
    # клик по отвеченному — ответить заново; Cmd+Z возвращает ответ
    pg.locator('#pinfo .pi-task.ans').nth(1).click(); w()
    assert 'ans' not in asks()[1] and turn() == 'твой ход'
    ev("()=>undoNow()"); w(); assert asks()[1]['ans'] == 'спрошу клиента'
    # чат прочитал ответ и убрал вопрос; тот же вопрос повторно не задваивается, ответ не теряется
    ev("()=>planApply({proposals:[{id:'x2',src:'planner',at:Date.now(),items:[],ops:[{id:'y2',op:'proj',project:'Модный код',asks:[{id:'q1',remove:true},{id:'q2',text:'Какой формат?',options:['9:16','16:9','оба']}]}]}]})"); w()
    assert [a['id'] for a in asks()] == ['q2'] and asks()[0]['ans'] == 'спрошу клиента'
    br.close()
print("ERRORS:", errs)
