# 17.12 (OPEN п. 137) · спокойные карточки: слева цвет проекта, справа цвет состояния; дата серым, «!» вместо «Висит…», Finder и чат значками; кружок — только важное
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch(); pg = br.new_page(viewport=dict(width=1700, height=1100)); errs = []
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.clock.install(time="2026-12-17T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800); ev = pg.evaluate
    ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.projects.push({id:'pr',name:'Клиент',color:'blue',type:'работа',info:{st:'',cols:[],rows:[],log:[],asks:[],chat:'local_fddf8280-9c5f-4a9b'}});
      const mk=(id,o)=>S.tasks.push(Object.assign(task({name:'W '+id,min:20}),{id,type:'работа',status:'todo',project:'pr'},o));
      mk('n',{});mk('o',{due:'2026-12-15',since:'2026-12-14'});mk('l',{min:0,files:['/Users/d/a.mp4','/Users/d/b.mp4']});mk('w',{status:'wait',waitFor:'Лизу'});
      mk('s',{at:'12:30',due:'2026-12-17'});mk('t',{at:'11:30',due:'2026-12-17'});mk('r',{tm:null});mk('d',{status:'done',done:true,due:'2026-12-15',doneAt:NOW()});
      S.tasks.push(Object.assign(task({name:'Дело',min:5}),{id:'q',type:'дела',where:'today',due:'2026-12-15'}));
      UI.sys='работа';UI.view='tasks';UI.env='kanban';save();render()}"""); pg.clock.run_for(400)
    c = lambda i: pg.locator('#view .card[data-cid=%s]' % i)
    stc = lambda i: ev("i=>getComputedStyle(document.querySelector('#view .card[data-cid='+i+']')).getPropertyValue('--stc').trim()", i)
    assert [stc(i) for i in 'nolwst'] == ['transparent', '#e8685c', '#9d83f5', '#8a9a98', '#6aa5ff', '#e0ac45'], [stc(i) for i in 'nolwst']
    c('r').locator('.mins').click(); pg.clock.run_for(400); assert stc('r') == '#F0703C'
    assert ev("()=>(getComputedStyle(document.querySelector('#view .card[data-cid=o]')).backgroundImage.match(/linear-gradient/g)||[]).length") == 2
    # слова: дата вместо «Просрочено», опоздание — время, кружок пустой, оранжевого календаря нет
    t = c('o').inner_text(); assert '15 дек' in t and 'росрочено' not in t.lower() and 'исит' not in t, t
    assert c('o').locator('.ck').inner_text() == '' and c('o').locator('.ind-cal').count() == 0 and c('t').locator('.ovl').inner_text() == 'в 11:30'
    assert c('w').locator('.meta .wtq').inner_text() == 'Жду: Лизу'
    # «!» открывает вопрос, второе нажатие закрывает; карточка не раскрывается
    assert pg.locator('#view .stuck').count() == 0 and c('n').locator('.stq').count() == 0
    c('o').locator('.stq').click(); pg.clock.run_for(200); assert 'Какой маленький шаг' in c('o').locator('.stuck').inner_text() and not ev("()=>UI.open||''")
    c('o').locator('.stq').click(); pg.clock.run_for(200); assert pg.locator('#view .stuck').count() == 0
    # значки: без слов, число файлов, не оранжевые
    a = c('l').locator('.look-l a'); assert [a.nth(i).inner_text().strip() for i in (0, 1)] == ['2', ''] and [a.nth(i).get_attribute('aria-label') for i in (0, 1)] == ['Показать в Finder · 2', 'Открыть чат']
    assert c('n').locator('.look-l').count() == 0
    # список Дел — те же правила
    ev("()=>{UI.sys='дела';UI.env='list';render()}"); pg.clock.run_for(300)
    assert stc('q') == '#e8685c' and c('q').locator('.ovl').inner_text() == '15 дек'
    c('q').locator('.ovl').click(); pg.clock.run_for(200); pg.get_by_text('На сегодня', exact=True).click(); pg.clock.run_for(200)
    assert stc('q') == 'transparent' and ev("()=>byId('q').due") == '2026-12-17'
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
