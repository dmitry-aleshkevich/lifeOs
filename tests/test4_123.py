# 21.12 · LifeOS на телефоне: сразу «День», лента под «Сейчас», три ответа в ряд, шапка одной строкой, задача — нижним листом над меню, «Вернуть» вместо Cmd+Z
import datetime
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.habits=[{id:'h1',name:'Чтение'}];S.habMade={day:dayISO(),ids:[]};
  const T=(id,n,at,mn,x)=>Object.assign(task({name:n,min:mn,at:at||''}),{id,type:'дела',where:'today'},x||{});
  S.tasks=[T('a','Поставить приложение банка','',15),T('b','Банк','11:00',45,{fix:true}),T('c','Монтаж ролика','',120,{type:'работа',where:'',status:'todo'}),T('d','Поесть','',30),T('e','Зал','',90),
    T('s','Купить фильтр для воды','',15,{where:''})];F.on=false;save();saveF();render()}"""
RECT = "(s)=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top+scrollY),Math.round(r.right),Math.round(r.bottom+scrollY)]}"
with sync_playwright() as p:
    br = p.chromium.launch(); errs = []
    cx = br.new_context(viewport=dict(width=390, height=844), is_mobile=True, has_touch=True); pg = cx.new_page()
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))}")
    pg.clock.install(time=datetime.datetime(2026, 12, 21, 10, 5)); pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800); ev = pg.evaluate
    assert ev("()=>UI.view") == 'home'                                                   # телефон впервые — сразу «День»
    assert ev("()=>document.querySelector('meta[name=theme-color]').content") == '#101212' and ev("()=>document.querySelector('meta[name=apple-mobile-web-app-status-bar-style]').content") == 'black'
    ev(SEED); pg.clock.run_for(1500)
    now, lane, under = ev(RECT, '.ln-now'), ev(RECT, '.ln-lane'), ev(RECT, '.ln-under')
    assert now[3] <= lane[1] and lane[3] <= under[1], (now, lane, under)                  # «Сейчас» → лента → привычки и прочее
    tops = ev("()=>[...document.querySelectorAll('.ln-now .lv-acts .lv-b')].map(b=>Math.round(b.getBoundingClientRect().top))")
    assert len(tops) == 3 and len(set(tops)) == 1, tops                                   # «Сделано», «Позже», «Не сегодня» в один ряд
    ev("()=>{byId('a').name='Тбанк';render()}"); pg.clock.run_for(300)                    # короткое название — карточка всё равно во всю ширину, как лента
    assert ev("()=>Math.round(document.querySelector('.ln-now').getBoundingClientRect().width)") == ev("()=>Math.round(document.querySelector('.ln-lane').getBoundingClientRect().width)") == 366
    ev("()=>{byId('a').name='Поставить приложение банка';render()}"); pg.clock.run_for(300)
    def head():
        return ev("()=>{const h=document.querySelector('.ln-top > h2').getBoundingClientRect();return [Math.round(h.top),Math.round(h.bottom),[...document.querySelectorAll('.ln-top > button')].map(b=>{const r=b.getBoundingClientRect();return [Math.round(r.top),Math.round(r.right)]})]}")
    def head_ok(hb, w):                                                                   # «Перестроить», заметки и «⋯» — в первой строке, рядом с днём
        return len(hb[2]) == 3 and len(set(b[0] for b in hb[2])) == 1 and all(hb[0] - 8 <= b[0] < hb[1] and b[1] <= w for b in hb[2])
    assert head_ok(head(), 390), head()
    pg.add_style_tag(content='.ln-top h2{font-family:Verdana,"DejaVu Sans",sans-serif!important}')   # шрифт шире (как на GitHub): время уходит под день, кнопки не переезжают
    pg.set_viewport_size(dict(width=360, height=844)); pg.clock.run_for(300)
    assert head_ok(head(), 360), head()
    pg.set_viewport_size(dict(width=390, height=844)); pg.clock.run_for(300)
    assert ev("()=>document.querySelector('.ln-reb').getAttribute('aria-label')||document.querySelector('.ln-reb').textContent") .strip() and ev("()=>document.querySelector('.ln-reb').title")
    for v in ['home', 'дела', 'работа', 'habits', 'stats']:
        ev("(k)=>{if(k==='дела'||k==='работа'){UI.sys=k;UI.view='tasks'}else UI.view=k;render()}", v); pg.clock.run_for(500)
        assert ev("()=>document.documentElement.scrollWidth") <= 390, (v, ev("()=>document.documentElement.scrollWidth"))
    # задача — нижним листом во всю ширину, над меню; «＋» и значок курения не мешают
    ev("()=>{UI.view='home';render();scrollTo(0,0)}"); pg.clock.run_for(500)
    pg.locator('.ln-lane .ln-r[data-ln="d"]').click(); pg.clock.run_for(800)
    pk = ev("()=>{const p=document.getElementById('peek').getBoundingClientRect();return [Math.round(p.left),Math.round(p.right),Math.round(p.bottom),+getComputedStyle(document.getElementById('peek')).zIndex]}")
    assert pk[0] == 0 and pk[1] == 390 and pk[2] == 844 and pk[3] > 56, pk
    assert ev("()=>getComputedStyle(document.getElementById('addfab')).display") == 'none'
    assert ev("()=>!document.getElementById('skc')||getComputedStyle(document.getElementById('skc')).display==='none'")
    ev("()=>{UI.open=null;render()}"); pg.clock.run_for(500)
    assert ev("()=>getComputedStyle(document.getElementById('addfab')).display") != 'none'
    # «＋» на «Дне» — поле «Новое дело» в ленте, экран тот же; Enter — дело в ленте сегодня (раньше «＋» уводил в запас «Дел» или «Работы»)
    pg.tap('#addfab'); pg.clock.run_for(300)
    assert ev("()=>UI.view") == 'home' and ev("()=>!!document.activeElement&&document.activeElement.classList.contains('ln-add-in')")
    pg.keyboard.type('Позвонить маме 10 мин'); pg.keyboard.press('Enter'); pg.clock.run_for(600)
    assert ev("()=>S.tasks.some(t=>t.name.startsWith('Позвонить маме')&&t.min===10&&!t.done)") and 'Позвонить маме' in ev("()=>document.querySelector('.ln-lane').textContent")
    ev("()=>{document.activeElement&&document.activeElement.blur();S.tasks=S.tasks.filter(t=>!t.name.startsWith('Позвонить маме'));save();render();scrollTo(0,0)}"); pg.clock.run_for(400)
    # плашка: «Cmd+Z вернёт» на телефоне — кнопка «Вернуть», она и отменяет
    ev("()=>{pushUndo();byId('e').min=91;save();render();note('Готово: 1 · Cmd+Z вернёт')}"); pg.clock.run_for(300)
    assert ev("()=>document.getElementById('note2').textContent") == 'Готово: 1Вернуть'
    t, bar = ev(RECT, '#note2'), ev("()=>Math.round(document.getElementById('viewSeg').getBoundingClientRect().top+scrollY)")
    assert t[3] <= bar, (t, bar)                                                          # над нижним меню
    pg.click('#note2 .toast-u'); pg.clock.run_for(500); assert ev("()=>byId('e').min") == 90 and not pg.locator('#note2').count()
    # утро и вечер — нижнего меню нет: «＋» и значок курения у нижнего края, а не над пустым местом
    ev("()=>{S.day.phase='evening';render()}"); pg.clock.run_for(500)
    assert ev("()=>document.body.classList.contains('lock')") and ev("()=>getComputedStyle(document.getElementById('bar1')).display") == 'none'
    fb = ev("()=>Math.round(document.getElementById('addfab').getBoundingClientRect().bottom)"); assert fb >= 820, fb
    sk = ev("()=>{const c=document.getElementById('skc');return c?Math.round(c.getBoundingClientRect().bottom):null}"); assert sk is None or sk >= 815, sk
    assert ev("()=>document.documentElement.scrollWidth") <= 390
    ev("()=>{S.day.phase='day';render()}"); pg.clock.run_for(300)
    # на Mac — как было: текст с Cmd+Z, без кнопки, обычная ширина без листа снизу
    mc = br.new_context(viewport=dict(width=1440, height=900)); m = mc.new_page(); m.on("pageerror", lambda e: errs.append(str(e)))
    m.add_init_script("localStorage.getItem('lifeos.v1')||localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    m.goto(URL + "/v4/build.html"); m.wait_for_selector('#viewSeg button'); m.wait_for_timeout(500)
    assert m.evaluate("()=>UI.view") == 'tasks'                                            # на Mac первый экран прежний
    m.evaluate("()=>note('Готово: 1 · Cmd+Z вернёт')"); assert m.evaluate("()=>document.getElementById('note2').textContent") == 'Готово: 1 · Cmd+Z вернёт'
    print("ERRORS:", errs)
    assert not errs, errs
    br.close()
