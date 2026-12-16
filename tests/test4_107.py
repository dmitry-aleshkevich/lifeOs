# 4.0 · 16.12 (OPEN п. 127, 129) · «Работа» — один канбан «у кого ход»: этапы чатов раскладываются сами, ответ на карточке двигает её,
#  свои задачи двигает только Дмитрий, крестик «Неактуально», фильтр по проекту, прежняя доска — кнопкой
from playwright.sync_api import sync_playwright
from paths import URL
APPLY = """(o)=>{planApply({proposals:[{id:'x'+Math.random(),src:'planner',at:Date.now(),items:[],ops:[Object.assign({id:'y'+Math.random(),op:'proj',project:'Майн'},o)]}]});render()}"""
with sync_playwright() as p:
    br = p.chromium.launch(); pg = br.new_page(viewport=dict(width=1700, height=1100)); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))}")
    pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.wait_for_timeout(300)
    ev = pg.evaluate; w = lambda: pg.wait_for_timeout(150)
    ev("""()=>{S.morningOnly=false;S.day.phase='day';S.projects.push({id:'mc',name:'Майн',color:'yellow',type:'работа'},{id:'lo',name:'Лайф',color:'orange',type:'работа'},{id:'zz',name:'Пустой',color:'gray',type:'работа'});
      const T=(id,st,pj)=>{const t=task({name:'Задача '+id,min:30},{type:'работа',status:st,project:pj});t.id=id;S.tasks.push(t)};T('q1','','mc');T('m1','todo','lo');T('m2','doing','lo');T('w1','wait','mc');
      UI.view='tasks';UI.sys='работа';UI.env='kanban';save()}""")
    ap = lambda o: (ev(APPLY, o), w())
    col = lambda k: pg.locator('#view .col[data-board=wk][data-key=%s]' % k)
    stages = lambda k: col(k).locator('.wkc .wkc-n').all_inner_texts()
    tasks = lambda k: col(k).locator('.card[data-cid]').evaluate_all('l=>l.map(x=>x.dataset.cid)')
    R = lambda n, s, **c: dict(name=n, status=s, cells=c)
    ap(dict(status='Идёт', chat='local_fddf8280-9c5f', rows=[R('Инвентарь', 'review'), R('Герои', 'work'), R('Портал', 'review'), R('Вывод', 'todo'), R('Кубы', 'done'), R('Москва', 'wait', **{'Нужно от клиента': 'Макеты'})],
            asks=[dict(id='a1', text='Отправляем?', row='инвентарь', options=['Отправляю', 'Нужны правки', 'Принято'], then={'Отправляю': 'review', 'Нужны правки': 'work', 'Принято': 'done', 'мусор': 'нет такого'}),
                  dict(id='a2', text='Общий вопрос?')]))
    ap(dict(project='Лайф', cols=[dict(name='Пункт', kind='text')], rows=[R('Вечер', 'review')]))
    # раскладка сама
    assert stages('me')[0] == 'Инвентарь' and 'Вечер' in stages('me'), stages('me')      # вопрос к этапу; без клиента «на согласовании» — твой ход
    assert stages('ai') == ['Герои'] and stages('cl') == ['Портал', 'Москва'] and stages('queue') == ['Вывод'] and stages('done') == ['Кубы']
    assert 'Макеты' in col('cl').inner_text() and col('me').locator('.pi-ask').count() == 2
    assert [tasks(k) for k in ('queue', 'me', 'cl', 'ai')] == [['q1'], ['m1', 'm2'], ['w1'], []]
    assert col('me').locator('h3 .cnt').inner_text() == '5'
    assert ev("()=>plannerView(Date.now()).projects.find(p=>p.id==='mc').info.rows[0].board") == 'me'
    # ответ на карточке: «Отправляю» → «Жду»; отмена возвращает; «Нужны правки» → «У Claude» с пометкой; чат обновил этап — пометка ушла
    ans = lambda q, t: (pg.locator('#view .pi-ask[data-ask=%s] .pi-ask-b' % q, has_text=t).click(), w())
    ans('a1', 'Отправляю'); assert 'Инвентарь' in stages('cl') and 'чат ещё не прочитал' in col('cl').inner_text()
    ev("()=>undoNow()"); w(); assert stages('me')[0] == 'Инвентарь'
    pg.fill('#view .pi-ask[data-ask=a1] .pi-ask-i', 'темнее'); ans('a1', 'Нужны правки')
    assert 'Инвентарь' in stages('ai') and 'темнее' in col('ai').inner_text() and col('ai').locator('.pi-ask-l a').count() == 1
    ap(dict(rows=[R('Инвентарь', 'work')])); assert 'не прочитал' not in col('ai').inner_text() and 'Инвентарь' in stages('ai')
    ap(dict(asks=[dict(id='a3', text='Теперь?', row='Инвентарь', options=['Принято'], then={'Принято': 'done'})])); assert stages('me')[0] == 'Инвентарь'
    ans('a3', 'Принято'); assert 'Инвентарь' in stages('done')
    # вопрос без этапа: ответил — «У Claude», чат прислал новое — исчез
    ans('a2', 'Да'); assert 'Общий вопрос?' in stages('ai')
    ap(dict(log='прочитал')); assert 'Общий вопрос?' not in stages('ai')
    # крестик: вопрос уходит, чат видит «Неактуально», Cmd+Z возвращает
    ap(dict(asks=[dict(id='a4', text='Старое?'), dict(id='a5', text='К порталу?', row='Портал')])); assert 'Портал' in stages('me')
    n = pg.locator('#view .pi-ask').count()
    pg.click('#view .pi-ask[data-ask=a4] .pi-ask-x'); w(); pg.click('#view .pi-ask[data-ask=a5] .pi-ask-x'); w()
    assert pg.locator('#view .pi-ask').count() == n - 2 and 'Старое?' not in stages('ai') and 'Портал' in stages('cl')
    assert [a['answer'] for a in ev("()=>plannerView(Date.now()).projects.find(p=>p.id==='mc').info.asks") if a['id'] in ('a4', 'a5')] == ['Неактуально'] * 2
    ev("()=>undoNow()"); w(); assert 'Портал' in stages('me')
    pg.click('#view .pi-ask[data-ask=a5] .pi-ask-x'); w()
    # перетаскивание мышью
    def drag(src, k):
        s = src.bounding_box(); c = col(k).locator('h3').bounding_box()
        pg.mouse.move(s['x'] + s['width'] * .5, s['y'] + 8); pg.mouse.down(); pg.mouse.move(s['x'] + 60, s['y'] + 30, steps=3)
        pg.mouse.move(c['x'] + c['width'] / 2, c['y'] + 60, steps=8); w(); pg.mouse.up(); w()
    card = lambda i: pg.locator('#view .card[data-cid=%s]' % i)
    drag(card('q1'), 'me'); assert ev("()=>byId('q1').status") == 'todo' and 'q1' in tasks('me')
    drag(card('q1'), 'cl'); assert ev("()=>byId('q1').status") == 'wait'
    drag(card('q1'), 'ai'); assert ev("()=>byId('q1').status") == 'wait' and ev("()=>S.tasks.filter(t=>t.id==='q1').length") == 1   # «У Claude» — только чаты
    drag(card('q1'), 'done'); assert ev("()=>byId('q1').done") and 'q1' in tasks('done')
    drag(card('q1'), 'queue'); assert ev("()=>[byId('q1').done,byId('q1').status]") == [False, '']
    drag(card('m2'), 'me'); assert ev("()=>byId('m2').status") == 'doing'   # взятая в процесс не сбрасывается
    assert ev("()=>byId('q1').project") == 'mc'
    g = pg.locator('#view .wkc[data-rid]', has_text='Герои').last
    drag(g, 'cl'); assert 'Герои' in stages('cl') and ev("()=>S.projects.find(p=>p.id==='mc').info.rows.find(r=>r.name==='Герои').s") == 'review'
    ap(dict(rows=[R('Вывод', 'todo')])); assert 'Герои' in stages('cl')          # чат тронул другой этап — моё место цело
    ap(dict(rows=[R('Герои', 'work')])); assert 'Герои' in stages('ai')          # прислал по этому — считается сама
    assert tasks('queue') == ['q1']                                             # чужое обновление мои задачи не двигает
    # фильтр по проекту и новая задача в колонке
    assert pg.locator('#view .wkf-b').all_inner_texts()[-1] == 'ещё 1'
    pg.click('#view .wkf-b[data-p=lo]'); w()
    assert tasks('me') == ['m2', 'm1'] or tasks('me') == ['m1', 'm2']; assert stages('ai') == [] and pg.locator('#view .wkp').count() == 1
    col('cl').hover(); col('cl').locator('[data-a=addtask]').click(); w(); pg.keyboard.type('Жду смету'); pg.keyboard.press('Enter'); w(); pg.keyboard.press('Escape'); w()
    assert ev("()=>S.tasks.some(t=>t.project==='lo'&&t.status==='wait')")
    pg.click('#view .wkf-b[data-p=""]'); w(); assert 'Герои' in stages('ai')
    # карточка открывает страницу проекта на этом этапе
    pg.locator('#view .wkc[data-rid]', has_text='Герои').locator('.wkc-n').click(); w(); assert pg.locator('#pinfo .pi-row.open').count() == 1
    pg.keyboard.press('Escape'); w()
    # прежняя доска и обратно
    pg.click('#view .wkf-sw'); w(); assert pg.locator('#view .col[data-board=status]').count() >= 4 and pg.locator('#view .col[data-board=wk]').count() == 0
    pg.click('#view .wk-new'); w(); assert pg.locator('#view .col[data-board=wk]').count() == 5
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
