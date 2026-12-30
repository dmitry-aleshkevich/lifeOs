# 4.0 · 17.12 (OPEN п. 133) · «Работа»: сверху статусы, снизу проекты; вопросы чатов — задачи «посмотреть» без таймера со ссылками;
#  всё про проект — в панели сбоку, клик по пустому месту закрывает; проекты без задач — строкой
from playwright.sync_api import sync_playwright
from paths import URL
APPLY = """([o,items])=>{planApply({proposals:[{id:'x'+Math.random(),src:'planner',at:Date.now(),items:items||[],ops:o?[Object.assign({id:'y'+Math.random(),op:'proj',project:'Майн'},o)]:[]}]});render()}"""
with sync_playwright() as p:
    br = p.chromium.launch(); pg = br.new_page(viewport=dict(width=1700, height=1100)); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))}")
    pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.wait_for_timeout(300)
    pg.evaluate("()=>{S.programs=S.programs.filter(p=>p.kind!=='smoke');save();sknClose()}")      # карточки «Не курю» зависят от времени суток, здесь они лишние
    ev = pg.evaluate; w = lambda: pg.wait_for_timeout(150)
    # старые данные: вопрос без ответа и уже отвеченный
    ev("""()=>{S.morningOnly=false;S.day.phase='day';S.projects.push({id:'mc',name:'Майн',color:'yellow',type:'работа',info:{st:'',cols:[],rows:[],log:[],asks:[{id:'old',t:'Старый вопрос?',opts:['Да'],files:['/Users/d/a.mp4']},{id:'ans',t:'Отвечен',ans:'Да'}]}},
        {id:'lo',name:'Лайф',color:'orange',type:'работа'},{id:'zz',name:'Пустой',color:'gray',type:'работа'});
      const t=task({name:'Моя задача',min:30},{type:'работа',status:'',project:'lo'});t.id='m1';S.tasks.push(t);UI.view='tasks';UI.sys='работа';UI.env='kanban';save();render()}"""); w()
    ap = lambda o=None, items=None: (ev(APPLY, [o, items]), w())
    card = lambda i: pg.locator('#view .card[data-cid="%s"]' % i)
    links = lambda i: card(i).locator('.look-l a').evaluate_all("l=>l.map(a=>[a.getAttribute('aria-label'),a.getAttribute('href')])")
    tops = pg.locator('#view .col[data-board]').evaluate_all("l=>l.map(x=>x.dataset.board)")
    assert tops.index('project') > tops.index('status') and tops[-1] == 'project' and pg.locator('#view .wk-now, #view .pi-ask').count() == 0
    # вопрос стал задачей «В работу»: без таймера, со ссылкой; отвеченный — нет; второй раз не создаётся
    assert pg.locator('#view .col[data-key=todo] .card').evaluate_all("l=>l.map(x=>x.dataset.cid)") == ['ask-mc-old']
    assert card('ask-mc-old').locator('.mins').count() == 0 and [x[0] for x in links('ask-mc-old')] == ['Показать в Finder']
    ev("()=>{render();render()}"); assert ev("()=>S.tasks.filter(t=>t.id.startsWith('ask-')).length") == 1
    F = '/Users/d/Модный код/клеймо & фольга.mp4'; U = 'claude://claude.ai/epitaxy/local_fddf8280-9c5f-4a9b'
    ap(dict(status='Собран ролик', due='2030-01-15', chat='local_fddf8280-9c5f-4a9b', rows=[dict(name='Этап чата', status='review', cells={'Нужно от клиента': 'Макеты'})], asks=[dict(id='q1', text='Берём?', files=[F, '~/b.mp4', 'https://evil.test'])]))
    l = links('ask-mc-q1'); assert l[0][0] == 'Показать в Finder · 2' and l[1] == ['Открыть чат', U], l
    assert ev("h=>new URL(h).searchParams.getAll('p')", l[0][1]) == [F, '~/b.mp4'] and links('ask-mc-old')[1][1] == U
    assert 'Этап чата' not in pg.locator('#view').inner_text() and 'Макеты' not in pg.locator('#view').inner_text()   # этапы — только в панели
    assert 'Собран ролик' not in pg.locator('#view').inner_text()   # описания в колонке нет (п. 138)
    # отметил — сделана; тот же вопрос не возвращает, новый текст — открывает; удалённая сама не возвращается; чат убрал — ушла
    card('ask-mc-q1').locator('.ck').click(); w(); assert ev("()=>byId('ask-mc-q1').done")
    ap(dict(asks=[dict(id='q1', text='Берём?')])); assert ev("()=>byId('ask-mc-q1').done")
    v = ev("()=>{const v=plannerView(Date.now());return [v.projects.find(p=>p.id==='mc').info.asks.find(a=>a.id==='q1').task,v.tasks.find(t=>t.id==='ask-mc-q1')]}")
    assert v[0] == 'ask-mc-q1' and v[1]['done'] and v[1]['files'] == [F, '~/b.mp4'] and v[1]['look']
    ap(dict(asks=[dict(id='q1', text='А теперь?', files=[F])])); assert not ev("()=>byId('ask-mc-q1').done") and links('ask-mc-q1')[0][0] == 'Показать в Finder'
    ev("()=>{S.tasks=S.tasks.filter(t=>t.id!=='ask-mc-old');save();render()}"); ap(dict(asks=[dict(id='old', text='Старый вопрос?')])); assert card('ask-mc-old').count() == 0
    ap(dict(asks=[dict(id='q1', remove=True)])); assert card('ask-mc-q1').count() == 0
    # новая форма: обычный пункт с files/look; обычная задача чата — в проект, с таймером
    ap(None, [dict(id='i1', name='Посмотреть ролик', type='работа', project='Майн', day='none', files=[F]), dict(id='i2', name='Снять', min=20, type='работа', project='Майн', day='none')])
    assert ev("()=>[byId('i1').status,byId('i2').status]") == ['todo', ''] and len(links('i1')) == 2 and links('i2') == []
    assert card('i1').locator('.mins').count() == 0 and card('i2').locator('.mins').count() == 1
    ev("()=>{byId('i1').min=10;render()}"); assert card('i1').locator('.mins').count() == 1   # поставил время сам — таймер есть
    # проекты без задач — строкой; «показать» ставит колонками
    assert pg.locator('#view .col[data-key=zz]').count() == 0 and pg.locator('#view .wk-ip[data-p=zz]').count() == 1
    pg.click('#view .wk-all'); w(); assert pg.locator('#view .col[data-key=zz]').count() == 1
    pg.click('#view .wk-all'); w()
    # панель: клик по проекту открывает, внутри не закрывает, по пустому месту — закрывает, Esc тоже
    pg.click('#view .col[data-key=mc] .pi-open'); w()
    t = pg.locator('#pinfo').inner_text(); assert 'Этап чата' in t and 'Макеты' in t and 'Посмотреть ролик' in t and pg.locator('#pinfo .look-l a').count() >= 2
    pg.click('#pinfo .pi-lab >> nth=0'); w(); assert pg.locator('#pinfo').count() == 1
    b = pg.locator('#view .col[data-key=doing]').bounding_box(); pg.mouse.click(b['x'] + b['width'] / 2, b['y'] + b['height'] - 60); w()
    assert pg.locator('#pinfo').count() == 0
    pg.click('#view .wk-ip[data-p=zz]'); w(); assert pg.locator('#pinfo').count() == 1
    pg.keyboard.press('Escape'); w(); assert pg.locator('#pinfo').count() == 0
    # своя задача двигается мышью
    s = card('m1').bounding_box(); c = pg.locator('#view .col[data-key=doing] h3').bounding_box()
    pg.mouse.move(s['x'] + 90, s['y'] + 8); pg.mouse.down(); pg.mouse.move(s['x'] + 100, s['y'] - 20, steps=3); pg.mouse.move(c['x'] + 80, c['y'] + 60, steps=8); w(); pg.mouse.up(); w()
    assert ev("()=>byId('m1').status") == 'doing'
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
