# 4.0 (15.12, OPEN п. 118–119) · 1) подзадачи перетаскиванием: бросок внутрь блока — шаг ровно на месте линии, без ожидания:
#  между шагами, в конец цепочки (низ последнего шага, «＋ Шаг»), первым шагом; из родителя в родителя; выше и ниже блока — отдельная задача;
#  несколько выделенных и задача со своими шагами сохраняют порядок; открытый шаг в готовой цепочке её открывает; то же в «Списке»;
#  2) фокус: кружок слева только отмечает — ни у чего не стартует таймер; кнопка идущего таймера по-прежнему запускает следующую
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """(env)=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();FOLD.clear();SEL.clear();F.on=false;HD.hide=false;
  const w=(id,o)=>Object.assign(task({name:'Задача '+id,min:10}),{id,type:'дела',where:'today',project:''},o||{});
  S.tasks=[w('a',{box:1}),w('a1',{link:'a',rel:'post'}),w('a2',{link:'a',rel:'post'}),
    w('b',{box:1}),w('b1',{link:'b',rel:'post'}),w('b2',{link:'b',rel:'post'}),w('x'),w('y'),w('z')];
  UI.view='tasks';UI.sys='дела';UI.env=env;save();render();scrollTo(0,0)}"""
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport=dict(width=1600, height=1400))
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button'); pg.wait_for_timeout(300)
    pg.evaluate("()=>{S.programs=S.programs.filter(p=>p.kind!=='smoke');save();sknClose()}")      # карточки «Не курю» зависят от времени суток, здесь они лишние
    ev = pg.evaluate
    get = lambda i, k: ev("a=>byId(a[0])[a[1]]", [i, k]) or ''
    kids = lambda i: ev("i=>S.tasks.filter((x)=>x.link===i).map((x)=>x.id)", i)
    idx = lambda i: ev("i=>S.tasks.indexOf(byId(i))", i)
    card = lambda i: '#view .card[data-cid=%s]' % i
    def drag(src, dst, fy, hold=100, dy=0):
        s = pg.locator(card(src) + ' .nm').first.bounding_box()
        pg.mouse.move(s['x'] + 5, s['y'] + 6); pg.mouse.down(); pg.mouse.move(s['x'] + 25, s['y'] + 16, steps=4)
        r = pg.locator(dst if dst.startswith('#') else card(dst)).first.bounding_box()
        pg.mouse.move(r['x'] + r['width'] * .25, r['y'] + r['height'] * fy + dy, steps=10); pg.wait_for_timeout(hold)
        tip = ev("()=>{const l=document.querySelector('.dropline');return l&&!l.hidden&&l.classList.contains('step')?l.dataset.tip:''}")
        pg.mouse.up(); pg.wait_for_timeout(200)
        return tip
    for env in ('kanban', 'list'):
        new = lambda: (ev(SEED, env), pg.wait_for_timeout(200))
        # в конец цепочки: низ последнего шага
        new(); tip = drag('x', 'a2', 0.85)
        assert kids('a') == ['a1', 'a2', 'x'], (env, kids('a'))
        assert 'Задача a' in tip, (env, tip)
        assert 'шагом' in pg.locator('#note2').inner_text()
        pg.locator('#note2 button').click(); pg.wait_for_timeout(150)
        assert kids('a') == ['a1', 'a2'] and get('x', 'link') == '', env
        # между шагами и первым шагом
        new(); drag('x', 'a2', 0.2); assert kids('a') == ['a1', 'x', 'a2'], (env, kids('a'))
        new(); drag('x', 'a', 0.8); assert kids('a') == ['x', 'a1', 'a2'], (env, kids('a'))
        # строка «＋ Шаг» — тоже конец цепочки
        new(); drag('x', '#view .sgend', 0.5); assert kids('a') == ['a1', 'a2', 'x'], (env, kids('a'))
        # из родителя в родителя; порядок своих шагов
        new(); drag('b2', 'a1', 0.8); assert kids('a') == ['a1', 'b2', 'a2'] and kids('b') == ['b1'], (env, kids('a'), kids('b'))
        new(); drag('a2', 'a1', 0.15); assert kids('a') == ['a2', 'a1'], (env, kids('a'))
        new(); drag('a1', 'a2', 0.85); assert kids('a') == ['a2', 'a1'], (env, kids('a'))
        # верх задачи со шагами — перед всем блоком; шаг наружу — отдельная задача
        new(); drag('x', 'a', 0.1); assert get('x', 'link') == '' and idx('x') < idx('a'), env
        new(); drag('a2', 'y', 0.9); assert get('a2', 'link') == '' and kids('a') == ['a1'] and idx('y') < idx('a2') < idx('z'), (env, get('a2', 'link'), ev('()=>S.tasks.map(t=>t.id)'))
        # задача без шагов: подержать в середине — подзадача
        new(); drag('x', 'z', 0.5, hold=800); assert kids('z') == ['x'] and get('z', 'box') == 1, (env, kids('z'))
        # задача со шагами внутрь другой цепочки: её шаги идут сразу за ней
        new(); drag('b', 'a1', 0.85); assert kids('a') == ['a1', 'b', 'b1', 'b2', 'a2'], (env, kids('a'))
        # несколько выделенных — в своём порядке
        new(); ev("()=>{['x','y','z'].forEach(i=>SEL.add(i));render()}"); drag('x', 'a1', 0.85)
        assert kids('a') == ['a1', 'x', 'y', 'z', 'a2'], (env, kids('a'))
        # открытый шаг в готовую цепочку — цепочка снова открыта, выполненный шаг остаётся выполненным
        new(); ev("()=>{markDone(byId('a1'));render()}"); drag('a1', 'b1', 0.85)
        assert kids('b') == ['b1', 'a1', 'b2'] and get('a1', 'done'), env
    ev(SEED, 'kanban'); ev("()=>{['a1','a2','a'].forEach(i=>markDone(byId(i)));KBF['status:done']=false;render()}"); pg.wait_for_timeout(150)
    drag('x', 'a2', 0.85); assert get('x', 'link') == 'a' and not get('a', 'done') and not get('x', 'done')
    # 2. фокус: кружок только отмечает
    running = "()=>S.tasks.filter(t=>t.tm).map(t=>t.id)"
    ev(SEED, 'list'); ev("()=>{F.on=true;F.ids={'дела':['x','y','z']};F.day=dayISO();render()}"); pg.wait_for_timeout(100)
    pg.locator(card('x') + ' .ck').click(); pg.wait_for_timeout(200)
    assert get('x', 'done') and ev(running) == [], ev(running)
    assert pg.locator('#toast').count() == 0
    # «Готово» на кнопке идущего таймера — следующая стартует
    ev("()=>{startT(byId('y'));render()}"); pg.locator(card('y') + ' .mins .pt').click(); pg.wait_for_timeout(200)
    assert get('y', 'done') and ev(running) == ['z'], ev(running)
    # идёт таймер, но отметили кружком — следующая не стартует
    pg.wait_for_timeout(900); ev("()=>{reopen(byId('y'));render()}")
    pg.locator(card('z') + ' .ck').click(); pg.wait_for_timeout(200)
    assert get('z', 'done') and ev(running) == [], ev(running)
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
