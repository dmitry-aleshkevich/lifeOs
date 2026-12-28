# баги: перенос наверх колонки, где первой стоит предзадача; кнопки скрыть/показать у выполненного родителя
import json
from playwright.sync_api import sync_playwright
from paths import URL
V1={"tasks":[],"routines":{"morning":[],"evening":[]},"work":{"tasks":[]}}
with sync_playwright() as p:
    b=p.chromium.launch()
    pg=b.new_context(viewport=dict(width=1400,height=1000)).new_page();errs=[]
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto(URL+"/tests/blank.html");pg.evaluate("v=>{localStorage.clear();localStorage.setItem('lifeos.v4.wkstat','1');localStorage.setItem('lifeos.v1',v)}",json.dumps(V1))
    pg.goto(URL+"/v4/build.html");pg.wait_for_selector('#viewSeg button');pg.wait_for_timeout(300)
    pg.evaluate("()=>{S.programs=S.programs.filter(p=>p.kind!=='smoke');save();sknClose()}")      # карточки «Не курю» зависят от времени суток, здесь они лишние
    # предзадача лежит в конце массива (как после «+ до»), родитель — раньше
    pg.evaluate("""()=>{const mk=(n,o)=>task({name:n},Object.assign({type:'работа',status:'todo'},o));
      const P=mk('Парент',{}),T=mk('Другая',{status:'wait'}),K=mk('Пред',{link:P.id,rel:'pre'});
      S.tasks=[P,T,K];save();UI.sys='работа';UI.view='tasks';UI.env='kanban';render()}""")
    names=lambda:pg.evaluate("()=>[...document.querySelectorAll('.col[data-board=status][data-key=todo] .card')].map(c=>c.querySelector('.nm').textContent)")
    assert names()==['Парент','Пред','Основное']   # 4.0: свои минуты задачи — средний шаг оболочки
    a=pg.locator(".col[data-key=wait] .card .nm").first.bounding_box();k=pg.locator(".col[data-board=status][data-key=todo] .card").first.bounding_box()
    pg.mouse.move(a["x"]+20,a["y"]+10);pg.mouse.down();pg.mouse.move(a["x"]+40,a["y"]+40,steps=4);pg.mouse.move(k["x"]+30,k["y"]+6,steps=10);pg.mouse.up();pg.wait_for_timeout(200)
    assert names()==['Другая','Парент','Пред','Основное'],names()
    # выполненный родитель: кнопка скрыть/показать видна и работает
    pg.evaluate("()=>{S.tasks.forEach(t=>{t.type='дела';t.where='today';t.status=''});S.tasks.find(t=>t.name==='Парент').done=true;UI.sys='дела';UI.env='list';render()}")
    c=pg.locator(".card[data-cid]:has(.nm:text-is('Парент'))").first;c.hover()
    tg=c.locator(".plus.arr,.ftog")   # 2.0 — кнопка на границе, 4.0 — значок ▴ в строке задачи
    assert tg.count()>=1
    tg.first.click();pg.wait_for_timeout(100)
    assert pg.locator(".card:has(.nm:text-is('Пред'))").count()==0
    assert errs==[],errs
    print("ERRORS:",errs)
