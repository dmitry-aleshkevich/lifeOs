# 4.0 · список Дел — только сегодняшние задачи (кнопки «Сегодня» нет); статусы канбана — тихая подпись; описание на карточке до 4 строк
from playwright.sync_api import sync_playwright
from paths import URL
LONG = " ".join(["слово%d" % i for i in range(120)])
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();
  const m=(id,n,w,o)=>Object.assign(task({name:n,min:10}),{id,type:'дела',where:w},o||{});
  S.tasks=[m('t1','Сегодняшняя','today'),m('t2','Завтрашняя','tomorrow'),m('t3','Из дел','backlog'),m('t4','Жду ответа','wait'),
    m('t5','Сделанная сегодня','today',{done:true,doneAt:Date.now()}),
    Object.assign(task({name:'Рабочая',min:20,desc:'%s'}),{id:'w1',type:'работа',status:'todo',where:'',project:''})];
  UI.view='tasks';UI.sys='дела';UI.env='list';save();render()}""" % LONG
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
    names = lambda: ev("()=>[...document.querySelectorAll('#view .card .nm')].map(n=>n.textContent)")
    # 1. в списке Дел только сегодняшние (и сделанные сегодня); кнопки «Сегодня» нет, группы Завтра/Дела/Жду не показываются
    assert set(names()) == {'Сегодняшняя', 'Сделанная сегодня'}, names()
    assert pg.locator('#tbtn').count() == 0
    assert ev("()=>[...document.querySelectorAll('#view .ghead[data-where]')].map(h=>h.dataset.where)") == ['today']
    # 2. новая задача из списка попадает в «Сегодня» и видна
    ev("()=>{UI.qa.top.txt='Новая из списка';addQuick('top',false)}"); pg.wait_for_timeout(150)
    assert 'Новая из списка' in names()
    # 3. пустой день: подсказка про канбан
    ev("()=>{S.tasks=[];render()}"); pg.wait_for_timeout(150)
    assert 'спланируй день в канбане' in pg.inner_text('#view').lower()
    # 4. в канбане все группы на месте: планирование там
    ev(SEED); ev("()=>{UI.env='kanban';render()}"); pg.wait_for_timeout(200)
    keys = ev("()=>[...document.querySelectorAll('#view .col[data-board=status]')].map(c=>c.dataset.key)")
    assert keys[:6] == ['min', 'today', 'focus', 'tomorrow', 'wait', 'done'], keys   # 10.12: Минутка, Сегодня, Фокус, Завтра, Жду, Готово
    # 5. статус колонки — тихая подпись: без плашки и капса, мелко
    st = ev("""()=>{const t=document.querySelector('#view .col[data-board=status] h3 .tag'),c=getComputedStyle(t);
      return [c.textTransform,c.backgroundColor,parseFloat(c.fontSize),parseInt(c.fontWeight)]}""")
    assert st[0] == 'none' and st[1] in ('rgba(0, 0, 0, 0)', 'transparent') and st[2] <= 13 and st[3] <= 500, st
    # 6. описание на карточке канбана Работы — до четырёх строк, длинное обрезается
    ev("()=>{UI.sys='работа';UI.env='kanban';render()}"); pg.wait_for_timeout(200)
    d = pg.locator('#view .col[data-board=status] .card[data-cid=w1] .kdesc')
    lh = ev("()=>parseFloat(getComputedStyle(document.querySelector('#view .card[data-cid=w1] .kdesc')).lineHeight)||16")
    h = d.bounding_box()['height']
    assert lh * 3 < h <= lh * 4 + 4, (h, lh)
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
