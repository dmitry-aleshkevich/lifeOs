# 4.0 · «Три дела дня»: в ячейку можно вписать новую задачу, а выбранное — заменить другим
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1500, height=1000)).new_page()
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-02T12:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.tasks=[];
      const add=(id)=>S.tasks.push(Object.assign(task({name:id,min:10}),{id,type:'дела',where:'today'}));add('Разобрать');add('Почта');
      UI.view='tasks';UI.sys='дела';UI.env='list';save();render()}""")
    pg.clock.run_for(300)
    star = lambda: ev("()=>S.tasks.filter(t=>t.pick&&t.pick.star).map(t=>t.name)")
    # пустая ячейка «главное» → «＋ Новая задача…» → своё название
    ev("()=>{['Умыться'].forEach(n=>S.tasks.push(Object.assign(task({name:n,min:2}),{type:'дела',routine:'morning',where:'today'})));S.day.phase='morning';S.morningOnly=true;render()}")
    pg.locator('.pk[data-sys=all] .pk-slot.star').click()
    pg.get_by_role('button', name='Новая задача…').click()   # 11.12: «＋» в меню — иконкой; pg.clock.run_for(100)
    pg.locator('.pknew input').fill('Снять ролик 90 мин'); pg.keyboard.press('Enter'); pg.clock.run_for(300)
    assert star() == ['Снять ролик'] and ev("()=>byId(S.tasks.find(t=>t.name==='Снять ролик').id).min") == 90, star()
    # повторный клик по выбранному: «Выбрать другое…» заменяет, старая перестаёт быть главной
    pg.locator('.pk[data-sys=all] .pk-slot.star').click()
    pg.get_by_role('button', name='Выбрать другое…').click(); pg.clock.run_for(100)
    pg.get_by_role('button', name='Почта', exact=True).click(); pg.clock.run_for(300)
    assert star() == ['Почта'] and ev("()=>S.tasks.filter(t=>t.pick).length") == 1, star()
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
