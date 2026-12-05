# снятая отметка пункта рутины уходит боту временем undoneAt
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=1300, height=900)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v2b/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.wait_for_timeout(300)
    pg.evaluate("""()=>{S.tasks=[Object.assign(task({name:'Душ',min:5}),{id:'r1',type:'дела',where:'today',routine:'morning'}),
      Object.assign(task({name:'Чай',min:5}),{id:'r2',type:'дела',where:'today',routine:'morning'})];S.morningOnly=true;S.day.phase='morning';save();render()}""")
    items = lambda: pg.evaluate("()=>botDocs()['bot-morning'].morning.today.items.map(x=>[x.id,x.done,x.undoneAt||0])")
    assert items() == [["r1", False, 0], ["r2", False, 0]]
    ck = pg.locator('.card[data-cid=r1] .ck').first
    ck.click()
    assert items()[0] == ["r1", True, 0]
    pg.wait_for_timeout(900)   # быстрый повторный клик в то же место глушится (защита от сдвига списка)
    before = pg.evaluate("()=>Date.now()")
    pg.locator('.card[data-cid=r1] .ck').first.click()
    first = items()[0]
    assert first[1] is False and first[2] >= before, first
    pg.wait_for_timeout(50)
    assert items()[0][2] == first[2] and items()[1][2] == 0   # время снятия не обновляется само
    pg.wait_for_timeout(900)
    pg.locator('.card[data-cid=r1] .ck').first.click()
    assert items()[0] == ["r1", True, 0]
    assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
