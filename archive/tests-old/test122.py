# реакция на «Отправить» в сценариях (тост + ✓ на кнопке); свои колонки в канбане «Дел» (редактор — вкладка окна «Проекты»)
import json
from playwright.sync_api import sync_playwright
from paths import URL
V1={"tasks":[{"id":"a","name":"Дело","where":"today"}],"routines":{"morning":[],"evening":[]}}
with sync_playwright() as p:
    b=p.chromium.launch()
    pg=b.new_context(viewport=dict(width=1900,height=900)).new_page();errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto(URL+"/archive/v2/index.html");pg.evaluate("v=>{localStorage.clear();localStorage.setItem('lifeos.v1',v)}",json.dumps(V1));pg.reload();pg.wait_for_selector('#sysSeg button')
    pg.goto(URL+"/v2b/build.html");pg.wait_for_selector('#viewSeg button');pg.wait_for_timeout(300)
    # --- «Отправить» ---
    pg.evaluate("()=>{S.morningOnly=false;S.day.phase='day';UI.sys='дела';UI.view='scen';UI.scenTab='scen';render()}")
    btn=pg.locator('.scsec[data-sid=t-clean] [data-a=apply]').first
    btn.click();pg.wait_for_selector('#toast')
    t=pg.inner_text('#toast');assert t.startswith('Отправлено: 3 задачи') and 'Сегодня' in t,t
    assert 'sent' in (pg.locator('.scsec[data-sid=t-clean] [data-a=apply]').first.get_attribute('class') or '') and 'Отправлено' in pg.locator('.scsec[data-sid=t-clean] [data-a=apply]').first.inner_text()
    pg.wait_for_timeout(1500);assert 'sent' not in (pg.locator('.scsec[data-sid=t-clean] [data-a=apply]').first.get_attribute('class') or '')
    # --- свои колонки ---
    pg.evaluate("""()=>{S.tasks=[];CORE.show=false;UI.view='tasks';UI.sys='дела';UI.env='kanban';[['a','backlog'],['b','backlog'],['c','today']].forEach(([id,w],i)=>S.tasks.push(Object.assign(task({name:id,min:20},{type:'дела',where:w,ord:i}),{id})));save();render()}""")
    assert pg.locator('#addcol').count()==0   # кнопки под доской больше нет
    pg.click('#pbtn');assert pg.locator('#addcol').is_hidden() and pg.locator('#padd').is_visible()
    pg.click('.ptabs [data-tab=cols]');assert pg.locator('#padd').is_hidden() and pg.locator('#ppop .prow').count()==0 and 'нет' in pg.inner_text('#ppop .plist')
    pg.click('#addcol');pg.wait_for_timeout(200)
    assert pg.evaluate("()=>S.cols.length")==1 and pg.locator('.col[data-board=status] .vn').count()==1
    pg.keyboard.type('Дом');pg.keyboard.press('Tab');pg.wait_for_timeout(150)   # новое название сразу в фокусе и выделено
    assert pg.evaluate("()=>S.cols[0].name")=="Дом" and pg.input_value('.col[data-board=status] .vn')=="Дом"
    # второй столбец, порядок за ручку ⋮⋮
    pg.click('#addcol');pg.keyboard.type('Дача');pg.keyboard.press('Tab');pg.wait_for_timeout(150)
    names=lambda:pg.evaluate("()=>[...document.querySelectorAll('.col[data-board=status] .vn')].map(i=>i.value)")
    assert names()==['Дом','Дача'],names()
    g=pg.locator('#ppop .prow .pg').nth(1).bounding_box();top=pg.locator('#ppop .prow').nth(0).bounding_box()
    pg.mouse.move(g['x']+g['width']/2,g['y']+g['height']/2);pg.mouse.down();pg.mouse.move(g['x']+g['width']/2,top['y']+3,steps=8);pg.mouse.up();pg.wait_for_timeout(200)
    assert names()==['Дача','Дом'],names()
    # удаление из окна: с подтверждением
    dl=pg.locator('#ppop .prow').nth(0).locator('.pdel');dl.click();assert dl.inner_text()=='Точно?' and len(names())==2
    dl.click();pg.wait_for_timeout(150);assert names()==['Дом'] and pg.locator('#ppop .prow').count()==1
    # проекты на своей вкладке по-прежнему работают
    pg.click('.ptabs [data-tab=proj]');assert pg.locator('#padd').is_visible() and pg.locator('#ppop .prow[data-pid]').count()==pg.evaluate("()=>projList().length")
    # в «Работе» вкладок нет
    pg.click('#ppop .px');pg.evaluate("()=>{UI.sys='работа';render()}");pg.click('#pbtn');assert pg.locator('.ptabs').count()==0 and pg.locator('#addcol').is_hidden()
    pg.click('#ppop .px');pg.evaluate("()=>{UI.sys='дела';render()}")
    key="c:"+pg.evaluate("()=>S.cols[0].id")
    # перетаскиваем «a» из «Нужно делать» в «Дом»
    pg.locator(f'.col[data-board=status][data-key="{key}"]').scroll_into_view_if_needed()
    src=pg.locator('.card[data-cid=a]').first.bounding_box();dst=pg.locator(f'.col[data-board=status][data-key="{key}"]').bounding_box()
    pg.mouse.move(src['x']+60,src['y']+src['height']/2);pg.mouse.down();pg.mouse.move(src['x']+80,src['y']+30,steps=4);pg.mouse.move(dst['x']+dst['width']/2,dst['y']+dst['height']-30,steps=12);pg.mouse.up();pg.wait_for_timeout(300)
    assert pg.evaluate("()=>[byId('a').where,byId('a').col===S.cols[0].id]")==['backlog',True],pg.evaluate("()=>JSON.stringify(byId('a'))")
    assert pg.locator(f'.col[data-key="{key}"] .card[data-cid=a]').count()==1 and pg.locator('.col[data-key=backlog] .card[data-cid=a]').count()==0 and pg.locator('.col[data-key=backlog] .card[data-cid=b]').count()==1
    # «+ Задача» в колонке «Дом»
    pg.locator(f'.col[data-key="{key}"] [data-a=addtask]').click();pg.keyboard.type('Новая');pg.keyboard.press('Enter');pg.wait_for_timeout(200)
    pg.keyboard.press('Escape');pg.wait_for_timeout(200)   # после Enter открывается следующая новая задача — закрываем
    assert pg.evaluate("()=>S.tasks.filter(t=>t.col===S.cols[0].id).length")==2
    # задача остаётся в своей колонке (список Дел теперь только сегодняшний — там её нет)
    pg.evaluate("()=>{UI.env='list';render()}");assert pg.locator('#view .card[data-cid=a]').count()==0
    # возвращаем в «Сегодня» — колонка сбрасывается
    pg.evaluate("()=>{UI.env='kanban';render()}")
    pg.evaluate("()=>document.querySelectorAll('.kb').forEach(k=>k.scrollLeft=0)");pg.set_viewport_size(dict(width=1900,height=900));pg.wait_for_timeout(150)
    s=pg.locator('.card[data-cid=a]').first.bounding_box();d=pg.locator('.col[data-board=status][data-key=today]').bounding_box()
    pg.mouse.move(s['x']+60,s['y']+s['height']/2);pg.mouse.down();pg.mouse.move(s['x']+80,s['y']+30,steps=4);pg.mouse.move(d['x']+d['width']/2,d['y']+d['height']-30,steps=12);pg.mouse.up();pg.wait_for_timeout(300)
    assert pg.evaluate("()=>[byId('a').where,!byId('a').col]")==['today',True]
    # удаление колонки — задачи уходят в «Нужно делать»
    pg.locator(f'.col[data-key="{key}"] [data-a=delcol]').click();pg.wait_for_timeout(200)
    assert pg.evaluate("()=>S.cols.length")==0 and pg.locator('.col[data-key=backlog] .card').count()==2,pg.locator('.col[data-key=backlog] .card').count()
    # перезагрузка: колонки помнятся
    pg.click('#pbtn');pg.click('.ptabs [data-tab=cols]');pg.click('#addcol');pg.reload();pg.wait_for_selector('#viewSeg button');assert pg.evaluate("()=>S.cols.length")==1
    assert errs==[],errs;print("ERRORS:",errs)
