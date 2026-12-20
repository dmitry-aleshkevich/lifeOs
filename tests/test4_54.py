# 4.0 (09.12) · минутки: ⚡ у задачи без времени → 1 мин; из списка скрыта, на канбане — колонка «⚡ Минутка» и кнопка скрыть;
# виджет: место (дома 🏠+💻, кофейня 💻, в пути 🚶), первые 3 и тизер, «ещё N», ▶ запускает минуту, кружок отмечает; на кнопке ▶ без «мин»
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1440, height=900)).new_page()
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-09T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;
      ['Чек','Налоги','Лёше'].forEach((n,i)=>S.tasks.push(Object.assign(task({name:n,min:1}),{id:'w'+i,type:'работа',status:''})));
      ['Мусор','Цветы'].forEach((n,i)=>S.tasks.push(Object.assign(task({name:n,min:1}),{id:'d'+i,type:'дела',where:''})));
      S.tasks.push(Object.assign(task({name:'Батарейки',min:1}),{id:'p0',type:'дела',where:'',place:'путь'}));
      S.tasks.push(Object.assign(task({name:'Посуда',min:0}),{id:'z',type:'дела',where:'today'}));
      S.tasks.push(Object.assign(task({name:'Звонок',min:20}),{id:'c',type:'дела',where:'today'}));
      UI.sys='дела';UI.view='tasks';UI.env='list';save();render()}"""); pg.clock.run_for(400)
    assert pg.locator('#view .card[data-cid=c] .mins').inner_text().strip() == '20'
    # ⚡ у задачи без времени
    pg.locator('#view .card[data-cid=z] .zap').click(); pg.clock.run_for(300)
    assert ev("()=>byId('z').min") == 1 and pg.locator('#view .card[data-cid=z]').count() == 0
    # виджет свёрнут: дома — 🏠 и 💻 = 6
    w = pg.locator('#mzw')
    assert w.locator('.mzpill').inner_text().strip() == '6' and w.locator('.mzpill svg').count() == 1   # 11.12: ⚡ → иконка
    w.locator('.mzpill').click(); pg.clock.run_for(200)
    assert w.locator('.mzl .mzi:not(.mztz)').count() == 3 and w.locator('.mztz').count() == 1
    w.locator('.mzmore').click(); pg.clock.run_for(200)
    assert w.locator('.mzl .mzi').count() == 6
    w.locator('.mzseg [data-k=кофе]').click(); pg.clock.run_for(200)
    assert sorted(ev("()=>[...document.querySelectorAll('#mzw .mzi')].map(r=>r.dataset.cid)")) == ['w0', 'w1', 'w2']
    w.locator('.mzseg [data-k=путь]').click(); pg.clock.run_for(200)
    assert ev("()=>[...document.querySelectorAll('#mzw .mzi')].map(r=>r.dataset.cid)") == ['p0']
    # ▶ запускает минуту, кружок отмечает
    w.locator('.mzi[data-cid=p0] .mins').click(); pg.clock.run_for(300)
    assert ev("()=>!!(byId('p0').tm&&byId('p0').tm.run)")
    pg.locator('#mzw .mzi[data-cid=p0] .ck').click(); pg.clock.run_for(300)
    assert ev("()=>byId('p0').done") is True
    # канбан: колонка и кнопка скрыть
    ev("()=>{MZ.at='дом';UI.env='kanban';render()}"); pg.clock.run_for(300)
    col = pg.locator('#view .col[data-board=status][data-key=min]')
    assert col.locator('.card').count() == 3   # z, d0, d1 (Дела)
    assert pg.locator('#view .col[data-board=status][data-key=today] .card[data-cid=z]').count() == 0
    pg.locator('#mzbtn').click(); pg.clock.run_for(300)
    assert pg.locator('#view .col[data-key=min]').count() == 0 and pg.locator('#view .card[data-cid=d0]').count() == 0
    pg.locator('#mzbtn').click(); pg.clock.run_for(300)
    # место на карточке меняется нажатием
    pg.locator('#view .col[data-key=min] .card[data-cid=d0] .mzpl').click(); pg.clock.run_for(200)
    assert ev("()=>byId('d0').place") == 'комп'
    # фокус и «Спланировать» минутки не берут
    ev("()=>{byId('d1').where='today';save()}")
    assert 'd1' not in ev("()=>candidates('дела').map(t=>t.id)")
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
