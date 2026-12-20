# 4.0 · подзадачи: шаги переезжают с родителем, «Готово» у родителя не отскакивает, снять отметку с родителя можно; дата «сегодня» до 04:00
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();
  const d=(id,name,o)=>Object.assign(task({name,min:10}),{id,type:'дела',where:'today'},o||{});
  const w=(id,name,o)=>Object.assign(task({name,min:10}),{id,type:'работа',status:'todo',where:'',project:''},o||{});
  S.tasks=[d('p','Родитель',{box:1}),d('k1','Шаг 1',{link:'p',rel:'post'}),d('k2','Шаг 2',{link:'p',rel:'post'}),d('k3','Шаг со своим днём',{link:'p',rel:'post',due:addDays(dayISO(),3)}),
    w('wp','Работа-родитель',{box:1}),w('wk','Работа-шаг',{link:'wp',rel:'post'})];
  UI.view='tasks';UI.sys='дела';UI.env='list';save();render()}"""
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport=dict(width=1440, height=1000))
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("localStorage.setItem('lifeos.v4.wkstat','1');/* ряд статусов Работы: с 15.12 по умолчанию скрыт */if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))}")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button'); pg.wait_for_timeout(300)
    ev = pg.evaluate
    ev(SEED); pg.wait_for_timeout(200)
    get = lambda i, k: ev("a=>byId(a[0])[a[1]]", [i, k])
    # 1. родителя перенесли на завтра — шаги без своего дня идут следом, шаг со своим днём остаётся
    ev("()=>{byId('p').where='tomorrow';save();render()}")
    assert get('k1', 'where') == 'tomorrow' and get('k2', 'where') == 'tomorrow', (get('k1', 'where'), get('k2', 'where'))
    assert get('k3', 'where') == 'today'
    # 2. родитель в колонку «Готово» канбана: закрываются шаги, родитель не отскакивает после сохранения
    ev("()=>{const t=byId('wp');dropKanban({tgt:{col:{dataset:{board:'status',key:'done'}}}},t,null,false);save();render()}")
    assert get('wp', 'done') is True and get('wk', 'done') is True and get('wp', 'status') == 'done'
    # 3. и обратно в «В процессе»: родитель открыт, последний шаг тоже
    ev("()=>{const t=byId('wp');dropKanban({tgt:{col:{dataset:{board:'status',key:'doing'}}}},t,null,false);save();render()}")
    assert get('wp', 'done') is False and get('wk', 'done') is False and get('wp', 'status') == 'doing'
    # 4. все шаги отмечены — родитель закрыт; снимаем отметку с родителя в списке — он открыт, последний шаг снова не сделан
    ev("()=>{['k1','k2','k3'].forEach((i)=>complete(byId(i)));UI.sys='дела';UI.env='list';byId('p').where='today';save();render()}")
    assert get('p', 'done') is True
    pg.locator('#view .card[data-cid=p] .ck').first.click(); pg.wait_for_timeout(200)
    assert get('p', 'done') is False and get('k3', 'done') is False and get('k1', 'done') is True
    # 5. перетаскивание родителя на его же шаг в канбане не подсвечивает «вложить»
    ev("()=>{UI.sys='работа';UI.env='kanban';FOLD.delete('post:wp');render()}"); pg.wait_for_timeout(200)
    src = pg.locator('#view .col[data-board=status] .card[data-cid=wp] .nm').first.bounding_box()
    kid = pg.locator('#view .col[data-board=status] .card[data-cid=wk]').first.bounding_box()
    pg.mouse.move(src['x'] + 5, src['y'] + 6); pg.mouse.down(); pg.mouse.move(src['x'] + 30, src['y'] + 30, steps=4)
    pg.mouse.move(kid['x'] + kid['width'] / 2, kid['y'] + kid['height'] / 2, steps=8); pg.wait_for_timeout(100)
    assert ev("()=>document.querySelectorAll('.card.dropnest').length") == 0
    pg.mouse.up(); pg.wait_for_timeout(200)
    assert get('wp', 'link') in ('', None)
    # 6. ночью до 04:00 задача на сегодняшний день LifeOS подписана «сегодня»
    ev("()=>{window.__off=Date.parse('2026-12-06T02:00:00')-Date.now()}")
    assert ev("()=>dateLabel({due:dayISO(),at:''})") == 'сегодня'
    assert ev("()=>dateLabel({due:addDays(dayISO(),1),at:''})") == 'завтра'
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
