# 4.0 · 15.12 (OPEN п. 124) · карточка вопроса: «Показать в Finder» (файлы вопроса) и «Открыть чат» (чат проекта); чужие ссылки не проходят
from playwright.sync_api import sync_playwright
from paths import URL
APPLY = """(o)=>{planApply({proposals:[{id:'x'+Math.random(),src:'planner',at:Date.now(),items:[],ops:[Object.assign({id:'y'+Math.random(),op:'proj',project:'Модный код'},o)]}]});render()}"""
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport=dict(width=1700, height=1100))
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.wait_for_timeout(300)
    ev = pg.evaluate
    ev("()=>{S.morningOnly=false;S.day.phase='day';S.projects.push({id:'mk',name:'Модный код',color:'blue',type:'работа'});UI.view='tasks';UI.sys='работа';UI.env='kanban';save()}")
    ap = lambda o: (ev(APPLY, o), pg.wait_for_timeout(150))
    links = lambda q, root='#view .wk-now': pg.locator(root + ' .pi-ask[data-ask=%s] .pi-ask-l a' % q).evaluate_all("l=>l.map(a=>[a.textContent.trim(),a.getAttribute('href')])")
    F = '/Users/d/Модный код/клеймо & фольга.mp4'
    ap(dict(status='Монтаж', rows=[dict(name='Р', status='work')], asks=[dict(id='q0', text='Без файла?'), dict(id='q1', text='Какой вариант?', options=['А', 'Б'], files=[F, '~/b.mp4', 'https://evil.test', 'javascript:alert(1)'])]))
    assert links('q0') == []
    l = links('q1'); assert len(l) == 1 and 'Показать в Finder · 2' in l[0][0], l
    assert ev("h=>new URL(h).searchParams.getAll('p')", l[0][1]) == [F, '~/b.mp4']
    # чат проекта — у всех вопросов; на странице проекта — тоже
    ap(dict(chat='local_fddf8280-9c5f-4a9b'))
    U = 'claude://claude.ai/epitaxy/local_fddf8280-9c5f-4a9b'
    assert [x[1] for x in links('q0')] == [U] and links('q1')[1] == ['Открыть чат', U], links('q1')
    ev("()=>piOpen('mk')"); pg.wait_for_timeout(150); assert len(links('q1', '#pinfo')) == 2
    v = ev("()=>plannerView(Date.now()).projects.find(p=>p.name==='Модный код').info")
    assert v['chat'] == U and v['asks'][1]['files'] == [F, '~/b.mp4']
    # повтор без files файл не теряет; пустой список и чужая ссылка — убирают
    ap(dict(asks=[dict(id='q1', text='Какой вариант?')])); assert len(links('q1')) == 2
    assert ev("()=>S.projects.find(p=>p.id==='mk').info.asks[1].opts") == ['А', 'Б']   # и варианты ответа
    ap(dict(chat='javascript:alert(1)', asks=[dict(id='q1', text='Какой вариант?', files=[])])); assert links('q1') == []
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
