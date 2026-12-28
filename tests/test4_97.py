# 4.0 (13.12, OPEN п. 88–89) · канбан: перетаскивание и этапы; пометки важности и просрочки
#  край карточки — порядок; середина сразу — ничего; середина и подержать — подзадача; блок со шагами — чужая карточка внутри встаёт шагом
#  туда, где линия (с 15.12), верх блока — порядок; свой шаг — порядок шагов; шаг наружу — отдельная задача; голова блока — едет весь блок;
#  этапы: панели, свернуть (превью), бросок на свёрнутый и в пустой, перестановка этапа за шапку и Cmd+Z; плашка «Отменить»;
#  важность — значок «!», просрочено / опоздание — строка над названием
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();
  const w=(id,name,o)=>Object.assign(task({name,min:30}),{id,type:'работа',status:'todo',where:'',project:''},o||{});
  S.projects.push({id:'pr',name:'Сериал',color:'blue',type:'работа',parts:[{id:'s1',name:'Сценарий'},{id:'s2',name:'Съёмка'},{id:'s3',name:'Монтаж'}]});
  S.tasks=[w('a','Монтаж ролика',{box:1}),w('k1','Обложка',{link:'a',rel:'post'}),w('k2','Титры',{link:'a',rel:'post'}),
    w('b','Выложить ролик'),w('c','Написать сценарий'),w('x','Ответить на письма'),w('wd','Созвон',{status:'doing'}),
    w('p1','Концепция',{status:'',project:'pr',part:'s1'}),w('p2','Синопсис',{status:'',project:'pr',part:'s2'}),w('p3','Локации',{status:'',project:'pr',part:'s2'})];
  UI.view='tasks';UI.sys='работа';UI.env='kanban';save();render()}"""
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport=dict(width=1600, height=1300))   # 15.12: над доской появился блок «Нужно от тебя»
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("localStorage.setItem('lifeos.v4.wkstat','1');/* ряд статусов Работы: с 15.12 по умолчанию скрыт */if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))}")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button'); pg.wait_for_timeout(300)
    pg.evaluate("()=>{S.programs=S.programs.filter(p=>p.kind!=='smoke');save();sknClose()}")      # карточки «Не курю» зависят от времени суток, здесь они лишние
    ev = pg.evaluate
    ev(SEED); pg.wait_for_timeout(200)
    get = lambda i, k: ev("a=>byId(a[0])[a[1]]", [i, k])
    kids = lambda i: ev("i=>S.tasks.filter((x)=>x.link===i).map((x)=>x.id)", i)
    idx = lambda i: ev("i=>S.tasks.indexOf(byId(i))", i)
    ST = '#view .col[data-board=status] '
    box = lambda sel: pg.locator(sel).first.bounding_box()
    def drag(src, tx, ty, hold=150, probe=None):
        s = box(src + ' .nm')
        pg.mouse.move(s['x'] + 5, s['y'] + 6); pg.mouse.down()
        pg.mouse.move(s['x'] + 30, s['y'] + 30, steps=4)
        pg.mouse.move(tx, ty, steps=10); pg.wait_for_timeout(hold)
        seen = ev(probe) if probe else None
        pg.mouse.up(); pg.wait_for_timeout(250)
        return seen
    at = lambda sel, fy: (lambda r: (r['x'] + r['width'] / 2, r['y'] + r['height'] * fy))(box(sel))
    card = lambda i: ST + '.card[data-cid=%s]' % i
    # 1. задача со шагами — один блок
    assert pg.locator(ST + '.kblk[data-bid=a] .card').count() == 3
    # 2. верхний край — порядок, не подзадача
    drag(card('b'), *at(card('c'), 0.12))
    assert get('b', 'link') in ('', None) and idx('b') < idx('c'), (idx('b'), idx('c'))
    # 3. середина и сразу отпустил — ничего не меняется
    i0 = idx('b')
    seen = drag(card('b'), *at(card('x'), 0.5), hold=120, probe="()=>[...document.querySelectorAll('.card.dropwait')].map(c=>c.dataset.cid)")
    assert seen == ['x'], seen
    assert get('b', 'link') in ('', None) and idx('b') == i0
    # 4. середина и подержать — подзадача, плашка «Отменить» возвращает
    seen = drag(card('b'), *at(card('c'), 0.5), hold=800, probe="()=>[...document.querySelectorAll('.card.dropnest')].map(c=>c.dataset.cid)")
    assert seen == ['c'], seen
    assert get('b', 'link') == 'c'
    assert 'шагом' in pg.locator('#note2').inner_text()
    pg.locator('#note2 button').click(); pg.wait_for_timeout(200)
    assert get('b', 'link') in ('', None)
    # 5. верх блока — порядок: перед всей задачей, не шаг
    drag(card('x'), *at(card('a'), 0.1))
    assert get('x', 'link') in ('', None) and kids('a') == ['k1', 'k2']
    # 6. нижняя половина шага — шаг сразу после него (с 15.12 без ожидания, п. 118)
    drag(card('x'), *at(card('k1'), 0.8))
    assert get('x', 'link') == 'a' and kids('a') == ['k1', 'x', 'k2'], kids('a')
    # 7. свой шаг внутри блока — порядок шагов
    drag(card('k2'), *at(card('k1'), 0.15))
    assert kids('a') == ['k2', 'k1', 'x'], kids('a')
    # 8. шаг наружу, в другую колонку — отдельная задача
    drag(card('k1'), *at(card('wd'), 0.9))
    assert get('k1', 'link') in ('', None) and get('k1', 'status') == 'doing' and kids('a') == ['k2', 'x']
    # 9. голова блока — едет весь блок
    drag(card('a'), *at(card('wd'), 0.9))
    assert get('a', 'status') == 'doing' and kids('a') == ['k2', 'x']
    assert pg.locator('#view .col[data-key=doing] .kblk[data-bid=a] .card').count() == 3
    # 10. этапы — панели; свернуть первый: карточек нет, серым — первые задачи
    PC = '#view .col[data-board=project][data-key=pr] '
    assert pg.locator(PC + '.kstage').count() == 3
    pg.locator(PC + '.kstage[data-part=s1] .part .pn').click(); pg.wait_for_timeout(400)
    assert pg.locator(PC + '.kstage[data-part=s1] .card').count() == 0
    assert 'Концепция' in pg.locator(PC + '.kstage[data-part=s1] .kprev').inner_text()
    # 11. бросок на строку свёрнутого этапа — в этот этап
    drag(PC + '.card[data-cid=p2]', *at(PC + '.kstage[data-part=s1] .part', 0.5))
    assert get('p2', 'part') == 's1'
    assert 'этап «Сценарий»' in pg.locator('#note2').inner_text()
    # 12. в пустой этап
    drag(PC + '.card[data-cid=p3]', *at(PC + '.kstage[data-part=s3] .kempty', 0.5))
    assert get('p3', 'part') == 's3'
    # 13. этап за шапку — наверх; Cmd+Z возвращает порядок
    h = box(PC + '.kstage[data-part=s3] .part .pn'); t = box(PC + '.kstage[data-part=s1]')
    pg.mouse.move(h['x'] + 5, h['y'] + 5); pg.mouse.down(); pg.mouse.move(h['x'] + 10, h['y'] - 20, steps=4)
    pg.mouse.move(t['x'] + 40, t['y'] + 3, steps=10); pg.wait_for_timeout(100)
    assert ev("()=>document.querySelector('#view .col[data-key=pr]').classList.contains('kstdrag')")
    pg.mouse.up(); pg.wait_for_timeout(250)
    order = lambda: ev("()=>S.projects.find(p=>p.id==='pr').parts.map(x=>x.id)")
    assert order() == ['s3', 's1', 's2'], order()
    ev("()=>undoNow()"); pg.wait_for_timeout(150)
    assert order() == ['s1', 's2', 's3'], order()
    # 14. важность — значок «!» перед названием, рамки нет
    ev("()=>{byId('b').prio='hi';byId('c').prio='lo';render()}"); pg.wait_for_timeout(100)
    pseudo = lambda i: ev("i=>getComputedStyle(document.querySelector('#view .card[data-cid='+i+'] .nm'),'::before').content", i)
    assert pseudo('b') == '"!"' and pseudo('c') == '"↓"', (pseudo('b'), pseudo('c'))
    # 15. просрочено и опоздание — дата или время рядом с проектом
    ev("()=>{byId('c').due=addDays(dayISO(),-2);render()}"); pg.wait_for_timeout(100)
    assert pg.locator(card('c') + ' .ovl').get_attribute('title').lower().startswith('просрочено · 2 дн')
    assert 'ov' in pg.get_attribute(card('c'), 'class').split()
    ok_late = ev("""()=>{const d=new Date(NOW()-40*60000);if(d.getHours()<5)return false;
      const t=byId('b');t.at=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');t.due=dayISO();render();return true}""")
    if ok_late:
        pg.wait_for_timeout(100)
        assert pg.locator(card('b') + ' .ovl').get_attribute('title').lower().startswith('опоздание · 4')
    assert pg.locator(card('x') + ' .ovl').count() == 0
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
