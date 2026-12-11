# 4.0 (10.12) · ассистент (раньше «🎤 Перепланировать»): запрос уходит в window.lifeosAiPlan (здесь — заглушка), превью с отметками, применение одним шагом отмены
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1440, height=900)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-10T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;
      const add=(o)=>S.tasks.push(Object.assign(task({name:o.name,min:o.min||30}),o));
      add({id:'gym',name:'Зал',type:'дела',where:'today',due:'2026-12-10',at:'12:00',min:90});
      add({id:'rep',name:'Отчёт',type:'дела',where:'today',due:'2026-12-10',min:60});
      add({id:'mom',name:'Звонок маме',type:'дела',where:'today',due:'2026-12-10',min:15});
      add({id:'apt',name:'Заехать в аптеку',type:'дела',where:'today',due:'2026-12-10',min:20});
      add({id:'prg',name:'Душ',type:'дела',where:'today',due:'2026-12-10',prog:'x',min:5});
      UI.sys='дела';UI.view='tasks';UI.env='list';save();render()}"""); pg.clock.run_for(400)
    assert pg.locator('#aibtn').count() == 0 and pg.locator('#view .qa .qmic').count() == 0   # 10.12: кнопки «Перепланировать» нет; без облака нет и микрофона
    # без облака — понятное сообщение, окно закрыто
    ev("()=>aiAsk()"); pg.fill('#aipop textarea', 'зал на 17'); pg.click('#aigo'); pg.clock.run_for(300)
    assert pg.locator('#aipop').count() == 0 and 'облачной' in pg.inner_text('#note2')
    # заглушка облачной функции: запоминаем запрос, отвечаем операциями
    ev("()=>{window.lifeosAiPlan=async()=>({ok:true,summary:'',ops:[]});render()}"); pg.clock.run_for(100)
    assert pg.locator('#view .qa .qmic').first.is_visible()
    ev("""()=>{window.__req=null;window.lifeosAiPlan=async(p)=>{window.__req=p;return {ok:true,summary:'Зал в 17:00, дела вечером',ops:[
      {op:'move',id:'gym',at:'17:00',day:'2026-12-10'},
      {op:'move',id:'rep',at:'18:30'},
      {op:'delete',id:'apt',explicit:true},
      {op:'delete',id:'mom',explicit:false},
      {op:'create',name:'Чтение',at:'21:00',min:40,type:'дела',day:'2026-12-10'}]}}}""")
    ev("()=>aiAsk()"); pg.fill('#aipop textarea', 'зал на 17, аптека не актуальна'); pg.click('#aigo'); pg.clock.run_for(500)
    req = ev("()=>window.__req")
    assert req['text'] == 'зал на 17, аптека не актуальна' and req['day'] == '2026-12-10' and req['now'].startswith('2026-12-10 ')
    ids = [t['id'] for t in req['tasks']]
    assert 'gym' in ids and 'apt' in ids
    assert [t for t in req['tasks'] if t['id'] == 'prg'][0]['protected'] is True       # программа защищена
    # превью: пять строк, прямое удаление отмечено, неявное — нет
    rows = pg.locator('#aipop label.npr')
    assert rows.count() == 5
    st = [rows.nth(i).locator('input').is_checked() for i in range(5)]
    assert st == [True, True, True, False, True], st
    assert 'было 12:00' in rows.nth(0).inner_text() and 'Удалить' in rows.nth(2).inner_text()
    assert pg.inner_text('#aiok').startswith('Применить (4)')
    # применяем: зал 17:00, отчёт 18:30, аптека удалена, «Звонок маме» на месте, «Чтение» создано
    pg.click('#aiok'); pg.clock.run_for(300)
    r = ev("()=>({gym:byId('gym').at,rep:byId('rep').at,apt:!!byId('apt'),mom:!!byId('mom'),read:S.tasks.filter(t=>t.name==='Чтение').map(t=>[t.at,t.min,t.type,t.where])})")
    assert r == dict(gym='17:00', rep='18:30', apt=False, mom=True, read=[['21:00', 40, 'дела', 'today']]), r
    # Cmd+Z возвращает всё одним шагом
    pg.keyboard.press('Control+z'); pg.clock.run_for(300)
    r = ev("()=>({gym:byId('gym').at,rep:byId('rep').at||'',apt:!!byId('apt'),read:S.tasks.filter(t=>t.name==='Чтение').length})")
    assert r == dict(gym='12:00', rep='', apt=True, read=0), r
    # ошибка сервера — сообщение, ничего не меняется
    ev("()=>{window.lifeosAiPlan=async()=>({ok:false,error:'limit'})}")
    ev("()=>aiAsk()"); pg.fill('#aipop textarea', 'что-то'); pg.click('#aigo'); pg.clock.run_for(300)
    assert 'Лимит' in pg.inner_text('#note2') and ev("()=>byId('gym').at") == '12:00'
    # «Поправить» возвращает в поле и шлёт правку вместе с прошлым предложением
    ev("""()=>{window.lifeosAiPlan=async(p)=>{window.__req=p;return {ok:true,summary:'',ops:[]}}}""")
    ev("()=>aiAsk()"); pg.fill('#aipop textarea', 'раз'); pg.click('#aigo'); pg.clock.run_for(300)
    assert 'Менять нечего' in pg.inner_text('#aipop')
    pg.click('#aipop >> text=Поправить'); pg.fill('#aipop textarea', 'ещё'); pg.click('#aigo'); pg.clock.run_for(300)
    assert 'правка к предыдущему' in ev("()=>window.__req.text")
    # проект по названию и «предположить время?»: по умолчанию без времени, по нажатию — оценка модели
    ev("""()=>{S.projects.push({id:'mk',name:'Модный код',color:'blue',type:'работа'});save();
      window.lifeosAiPlan=async(p)=>{window.__req=p;return {ok:true,summary:'Предлагаю задачу в проект',ops:[
        {op:'create',name:'Чекнуть монтаж',project:'mk',type:'работа',guess:30},
        {op:'create',name:'Позвонить',type:'дела',guess:10},
        {op:'move',id:'rep',project:'mk'}]}}}""")
    ev("()=>aiClose()")
    ev("()=>aiAsk()"); pg.fill('#aipop textarea', 'в модный код нужно чекнуть монтаж'); pg.click('#aigo'); pg.clock.run_for(300)
    assert {'id': 'mk', 'name': 'Модный код', 'type': 'работа'} in ev("()=>window.__req.projects")
    assert '📁 Модный код' in pg.locator('#aipop label.npr').nth(0).inner_text()
    g = pg.locator('#aipop .aiguess')
    assert g.count() == 2 and 'предположить 30' in g.nth(0).inner_text()
    g.nth(1).click(); pg.clock.run_for(100)          # для «Позвонить» берём оценку
    assert '10 мин ✓' in g.nth(1).inner_text()
    pg.click('#aiok'); pg.clock.run_for(300)
    r = ev("""()=>({mk:S.tasks.filter(t=>t.name==='Чекнуть монтаж').map(t=>[t.type,t.project,t.min,t.status]),
      call:S.tasks.filter(t=>t.name==='Позвонить').map(t=>t.min),rep:[byId('rep').type,byId('rep').project,byId('rep').status]})""")
    # 12.12: проект без дня — внутрь проекта (без статуса «В работу»)
    assert r == dict(mk=[['работа', 'mk', 0, '']], call=[10], rep=['работа', 'mk', 'todo']), r
    # 10.12 · круглая кнопка ✦ на любом экране открывает ассистента; без облака её нет
    ev("()=>{aiClose();UI.view='home';render()}"); pg.clock.run_for(200)
    assert pg.locator('#aifab').is_visible()
    pg.click('#aifab'); pg.clock.run_for(100); assert pg.locator('#aipop textarea').count() == 1
    pg.click('#aifab'); assert pg.locator('#aipop').count() == 0
    ev("()=>{const f=window.lifeosAiPlan;window.lifeosAiPlan=undefined;render();window.__f=f}"); pg.clock.run_for(100)
    assert pg.locator('#aifab').is_hidden()
    ev("()=>{window.lifeosAiPlan=window.__f;UI.view='tasks';render()}"); pg.clock.run_for(100)
    # 10.12 · поле «Новая задача»: короткое — задача сразу; длинное, вопрос или команда — ассистенту
    ev("()=>{UI.sys='дела';UI.env='list';S.habits=[{id:'h1',name:'Зубы'}];save();render()}"); pg.clock.run_for(200)
    ev("""()=>{window.__req=null;window.lifeosAiPlan=async(p)=>{window.__req=p;return {ok:true,summary:'Сегодня: · Зал 12:00 · Отчёт',ops:[]}}}""")
    q = pg.locator('#view .qa input').first
    q.fill('Купить хлеб'); q.press('Enter'); pg.clock.run_for(300)
    assert ev("()=>S.tasks.some(t=>t.name==='Купить хлеб')") and ev("()=>window.__req") is None
    pg.locator('#view .qa input').first.fill('что у меня сегодня?'); pg.locator('#view .qa input').first.press('Enter'); pg.clock.run_for(400)
    assert ev("()=>window.__req.text") == 'что у меня сегодня?' and ev("()=>window.__req.habits") == [{'id': 'h1', 'name': 'Зубы', 'done': False}]
    assert 'Зал 12:00' in pg.inner_text('#aipop .aians') and pg.inner_text('#aiok') == 'Понятно'
    assert not ev("()=>S.tasks.some(t=>t.name.startsWith('что у меня'))")
    pg.click('#aiok'); assert pg.locator('#aipop').count() == 0
    # команды: отметить сделанным, запустить таймер, отметить привычку
    ev("""()=>{window.lifeosAiPlan=async(p)=>({ok:true,summary:'Отмечаю',ops:[{op:'done',id:'mom'},{op:'start',id:'gym'},{op:'habit',habit:'h1'}]})}""")
    pg.locator('#view .qa input').first.fill('маме позвонил, запусти зал, зубы тоже почистил'); pg.locator('#view .qa input').first.press('Enter'); pg.clock.run_for(400)
    t = pg.locator('#aipop label.npr').all_inner_texts()
    assert 'Сделано: Звонок маме' in t[0] and 'Запустить: Зал' in t[1] and 'Привычка: Зубы' in t[2], t
    pg.click('#aiok'); pg.clock.run_for(300)
    assert ev("()=>[byId('mom').done,!!(byId('gym').tm&&byId('gym').tm.run),habitDone('h1',dayISO())]") == [True, True, True]
    # 10.12 · голосовое из Telegram (bot-inbox): расшифровка уходит ассистенту, превью открывается, повтор того же id — нет
    ev("""()=>{aiClose();window.__req=null;window.lifeosAiPlan=async(p)=>{window.__req=p;return {ok:true,summary:'Перенесу зал',ops:[{op:'move',id:'gym',at:'17:00'}]}}}""")
    ev("""()=>aiInboxApply({items:[{id:'v1',at:Date.now(),text:'зал на пять часов',by:'bot'},{id:'old',at:Date.now()-3*864e5,text:'давнее',by:'bot'}]})"""); pg.clock.run_for(400)
    assert ev("()=>window.__req.text") == 'зал на пять часов' and pg.locator('#aipop label.npr').count() == 1
    assert ev("()=>Object.keys(S.aiSeen).sort().join()") == 'v1'
    ev("()=>{aiClose();window.__req=null}")
    ev("""()=>aiInboxApply({items:[{id:'v1',at:Date.now(),text:'зал на пять часов',by:'bot'}]})"""); pg.clock.run_for(300)
    assert ev("()=>window.__req") is None and pg.locator('#aipop').count() == 0
    ev("""()=>aiInboxApply({items:[{id:'v2',at:Date.now(),text:'ещё',by:'bot'}]})"""); pg.clock.run_for(300)
    assert ev("()=>window.__req.text") == 'ещё'
    # окно уже открыто — подождём (не помечаем прочитанным)
    ev("""()=>aiInboxApply({items:[{id:'v3',at:Date.now(),text:'третье',by:'bot'}]})""")
    assert ev("()=>S.aiSeen.v3") is None
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
