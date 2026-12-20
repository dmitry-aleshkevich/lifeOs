# телефон: в ленте дня (время колонкой слева) название не сжимается в столбик, таймлайн не шире экрана, меню поверх боковых кнопок
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=390, height=760), has_touch=True, is_mobile=True).new_page()
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-11-30T16:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(1000)
    pg.evaluate("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;const d=dayISO();
      S.tasks=[Object.assign(task({name:'Смонтировать ролик про часы для клиента',min:60,at:'10:00'}),{id:'a',type:'дела',where:'today',due:d,ord:0}),
        Object.assign(task({name:'Посылка',min:10,at:'15:00'}),{id:'b',type:'дела',where:'today',due:d,ord:1})];UI.view='tasks';UI.sys='дела';UI.env='list';save();render()}""")
    pg.clock.run_for(500)
    card = pg.locator('.card[data-cid=a]').first
    nm = card.locator('.nm').bounding_box()
    assert nm['width'] >= 135 and nm['height'] <= 70, nm   # шрифты на GitHub чуть шире, чем на Mac
    # раскрытая карточка: панель остаётся ниже подписи
    card.locator('.nm').tap()
    pg.evaluate("()=>{UI.open='a';render()}")
    pan = card.locator('.panel').bounding_box()
    assert pan['y'] >= nm['y'] + nm['height'] - 2, (pan, nm)
    pg.evaluate("()=>{UI.open=null;UI.env='timeline';render()}")
    pg.clock.run_for(500)
    assert pg.evaluate("()=>document.documentElement.scrollWidth<=innerWidth"), "таймлайн шире экрана"
    # несколько задач в одно время: колонки узкие, название в строку, часы слева не закрыты
    pg.evaluate("()=>{const d=dayISO();['c','e','f','g'].forEach((id,i)=>S.tasks.push(Object.assign(task({name:'Параллельная задача '+i,min:30,at:'15:00'}),{id,type:'дела',where:'today',due:d})));UI.env='timeline';save();render()}")
    pg.clock.run_for(500)
    m = pg.evaluate("""()=>{const label=document.querySelector('.tl .hr span').getBoundingClientRect().right;
      return [...document.querySelectorAll('.tl .slot')].map(s=>{const r=s.getBoundingClientRect(),c=s.querySelector('.card'),n=c.querySelector('.nm').getBoundingClientRect();
        return {l:r.left,label,w:r.width,over:c.scrollWidth-c.clientWidth,nh:n.height,right:r.right}})}""")
    assert all(x['l'] >= x['label'] and x['right'] <= 390 for x in m), m
    assert all(x['nh'] <= 40 and x['over'] <= 1 for x in m if x['w'] <= 170), m
    assert pg.evaluate("()=>document.documentElement.scrollWidth<=innerWidth")
    # меню у нижних кнопок оказывается поверх «＋» (08.12: кнопки чата на телефоне нет — она в «Ещё»)
    pg.evaluate("()=>{UI.env='list';render();taskMenu(byId('a'),380,740)}")
    top = pg.evaluate("""()=>{const f=document.getElementById('addfab').getBoundingClientRect(),m=document.querySelector('.pop').getBoundingClientRect();
      const x=Math.max(f.left,m.left)+8,y=Math.max(f.top,m.top)+8;if(x>Math.min(f.right,m.right)||y>Math.min(f.bottom,m.bottom))return 'no-overlap';
      return document.elementFromPoint(x,y).closest('.pop')?'pop':'fab'}""")
    assert top == 'pop', top
    assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
