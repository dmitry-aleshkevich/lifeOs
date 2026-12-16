# 4.0 · канбан: превью описания на карточке; середина карточки и подержать — задача становится подзадачей (и при свёрнутых подзадачах)
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();
  const w=(id,name,o)=>Object.assign(task({name,min:30}),{id,type:'работа',status:'todo',where:'',project:''},o||{});
  S.tasks=[w('a','Монтаж ролика'),w('k','Обложка',{link:'a',rel:'post'}),w('b','Выложить ролик на канал'),w('c','Написать сценарий',{desc:'Первая строка описания\\nВторая строка описания\\nТретья строка'})];
  S.tasks.find((t)=>t.id==='a').box=1;FOLD.add('post:a');saveFold();
  UI.view='tasks';UI.sys='работа';UI.env='kanban';save();render()}"""
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport=dict(width=1440, height=1000))
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("localStorage.setItem('lifeos.v4.wkold','1');/* прежняя доска Работы: с 16.12 по умолчанию новая, её тест — test4_107 */localStorage.setItem('lifeos.v4.wkstat','1');/* ряд статусов Работы: с 15.12 по умолчанию скрыт */if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))}")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button'); pg.wait_for_timeout(300)
    ev = pg.evaluate
    ev(SEED); pg.wait_for_timeout(200)
    card = lambda i: pg.locator('#view .col[data-board=status] .card[data-cid=%s]' % i)
    # 1. превью описания: видно на карточке канбана, не больше четырёх строк
    d = card('c').locator('.desc.kdesc')
    assert d.count() == 1 and 'Первая строка' in d.inner_text()
    lh = ev("()=>parseFloat(getComputedStyle(document.querySelector('#view .card[data-cid=c] .kdesc')).lineHeight)||16")
    assert d.bounding_box()['height'] <= lh * 4 + 4, (d.bounding_box(), lh)
    # 2. подзадачи «Монтажа» свёрнуты: «Обложки» на доске не видно
    assert card('k').count() == 0
    def drag(src, dst, fy):
        s = card(src).locator('.nm').bounding_box(); t = card(dst).bounding_box()
        pg.mouse.move(s['x'] + 5, s['y'] + 6); pg.mouse.down()
        pg.mouse.move(s['x'] + 30, s['y'] + 30, steps=4)
        pg.mouse.move(t['x'] + t['width'] / 2, t['y'] + t['height'] * fy, steps=10)
        pg.wait_for_timeout(800)   # 13.12: вложить — подержать в середине полсекунды
        hl = ev("()=>[...document.querySelectorAll('.card.dropnest')].map((c)=>c.dataset.cid)")
        pg.mouse.up(); pg.wait_for_timeout(200)
        return hl
    # 3. бросок «Выложить ролик» на середину «Монтажа» — подсветка, затем подзадача в конце
    hl = drag('b', 'a', 0.5)
    assert 'a' in hl, hl
    assert ev("()=>byId('b').link") == 'a' and ev("()=>byId('b').rel") == 'post'
    assert ev("()=>{const ks=S.tasks.filter((x)=>x.link==='a').map((x)=>x.id);return ks}") == ['k', 'b']
    assert ev("()=>byId('b').status") == 'todo'
    # 4. бросок на край карточки — просто порядок, не подзадача
    hl = drag('c', 'a', 0.08)
    assert hl == [], hl
    assert ev("()=>byId('c').link") in ('', None)
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
