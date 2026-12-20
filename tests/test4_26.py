# 4.0 · «Все дела» из утра и вечера: выйти на обычные экраны и вернуться плашкой, ничего не сбрасывая
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport=dict(width=1500, height=1000))
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.evaluate("""()=>{S.tasks=[];['r1','r2'].forEach((id,i)=>S.tasks.push(Object.assign(task({name:'Утро '+i,min:5},{type:'дела',where:'today',routine:'morning',ord:i}),{id})));
      S.tasks.push(Object.assign(task({name:'Вечер 0',min:5},{type:'дела',where:'today',routine:'evening',ord:9}),{id:'e1'}));
      S.tasks.push(Object.assign(task({name:'Моё дело',min:15},{type:'дела',where:'today',ord:5}),{id:'t1'}));
      S.morningOnly=true;S.day.phase='morning';S.day.evening=false;UI.view='tasks';UI.sys='дела';UI.env='list';save();render()}""")
    pg.wait_for_timeout(200)
    lock = lambda: pg.evaluate("()=>document.body.classList.contains('lock')")
    # 1. утро: экран заблокирован, есть «Все дела»; нажали — обычное приложение и плашка «Вернуться к утру»
    assert pg.locator('#mskip').count() == 1 and pg.locator('#mpeek').count() == 1 and lock()
    assert pg.locator('#peekbar').count() == 0
    pg.evaluate("()=>{S.day.mdone=0;const r=S.tasks.find((x)=>x.id==='r1');r.done=true;r.doneAt=Date.now();save();render()}")
    pg.click('#mpeek')
    assert pg.locator('#view .mscr').count() == 0 and not lock()
    assert pg.locator('#peekbar').count() == 1 and "утру" in pg.inner_text('#peekbar')
    assert "моё дело" in pg.inner_text('#view').lower()
    # 2. на любой вкладке плашка остаётся; вернулись — то же утро, отметка не потеряна
    pg.evaluate("()=>{UI.view='stats';render()}")
    assert pg.locator('#peekbar').count() == 1
    pg.evaluate("()=>{UI.view='tasks';render()}")
    pg.click('#peekbar')
    assert pg.locator('#mskip').count() == 1 and pg.locator('#peekbar').count() == 0 and lock()
    assert pg.evaluate("()=>S.tasks.find((x)=>x.id==='r1').done") is True
    assert pg.evaluate("()=>S.day.phase") == "morning"
    # 3. вечер: «Назад» и «Все дела»; туда и обратно, фаза не меняется
    pg.evaluate("()=>{S.day.phase='evening';S.day.evening=true;UI.peek='';save();render()}")
    assert pg.locator('#ebk').count() == 1 and pg.locator('#epeek').count() == 1 and lock()
    pg.click('#epeek')
    assert pg.locator('#view .mscr').count() == 0 and not lock()
    assert "вечеру" in pg.inner_text('#peekbar')
    pg.click('#peekbar')
    assert pg.locator('#ebk').count() == 1 and pg.locator('#peekbar').count() == 0
    assert pg.evaluate("()=>S.day.phase") == "evening"
    # 4. если фаза сменилась, пока были на доске (начали день), плашка уходит сама
    pg.evaluate("()=>{UI.peek='evening';render()}")
    assert pg.locator('#peekbar').count() == 1
    pg.evaluate("()=>{S.day.phase='day';save();render()}")
    assert pg.locator('#peekbar').count() == 0 and pg.evaluate("()=>!UI.peek")
    # 5. режим не сохраняется: после перезагрузки снова экран утра
    pg.evaluate("()=>{S.day.phase='morning';UI.peek='morning';save();render()}")
    pg.reload();pg.wait_for_selector('#viewSeg button',state='attached');pg.wait_for_timeout(300)
    pg.evaluate("()=>{S.morningOnly=true;S.day.phase='morning';render()}")
    assert pg.evaluate("()=>!UI.peek") and pg.locator('#mskip').count() == 1
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
