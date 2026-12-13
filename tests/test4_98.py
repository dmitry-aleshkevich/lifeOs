# 4.0 (14.12, OPEN п. 92–96, 98, 99) · этап 1 аудита: канбан не копит слушателей; память полна — предупреждение и копии не стёрты;
#  нечитаемые данные не перезаписываются (копия / облако / вопрос); восстановление из копии; две вкладки; облако не качает лишнего
import json
from playwright.sync_api import sync_playwright
from paths import ROOT, URL
FAKE = open(ROOT / "fake_sb.js", encoding="utf8").read()
V1 = "localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))"
ONCE = "if(!sessionStorage.x){sessionStorage.x=1;%s}"
BROKEN = '{"v":2,"tasks":[{"id":"a","name":"Моя задача"},'
ADD = "n=>{S.tasks.push(task({name:n,min:10},{type:'дела',where:'today'}));save();render()}"
HAS = "n=>S.tasks.some((t)=>t.name===n)"
with sync_playwright() as p:
    br = p.chromium.launch()
    errs = []
    def ctx(init):
        c = br.new_context(viewport=dict(width=1440, height=900), accept_downloads=True)
        c.add_init_script(ONCE % init)
        return c
    def page(c, f="build.html"):
        pg = c.new_page()
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("dialog", lambda d: d.accept())
        if f == "index.html":
            pg.route("**/@supabase/supabase-js@*", lambda r: r.fulfill(body=FAKE, content_type="application/javascript"))
        pg.goto(URL + "/v4/" + f)
        pg.wait_for_selector('#viewSeg button, #view .empty'); pg.wait_for_timeout(300)
        return pg
    # п.95: перерисовки канбана не добавляют слушателей окна
    c = ctx(V1); pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("window.__n=0;const a=window.addEventListener.bind(window),r=window.removeEventListener.bind(window);window.addEventListener=(t,f,o)=>{if(t.startsWith('pointer'))window.__n++;a(t,f,o)};window.removeEventListener=(t,f,o)=>{if(t.startsWith('pointer'))window.__n--;r(t,f,o)}")
    pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); ev = pg.evaluate
    ev("()=>{S.morningOnly=false;S.day.phase='day';UI.view='tasks';UI.sys='дела';UI.env='kanban';save();render()}"); pg.wait_for_timeout(200)
    n = ev("()=>window.__n"); ev("()=>{for(let i=0;i<20;i++)render()}")
    assert ev("()=>window.__n") == n, (n, ev("()=>window.__n"))
    # п.93: память полна — плашка, свежая копия цела, «Скачать копию» отдаёт несохранённое
    ev("()=>{localStorage.setItem('lifeos.v4.bak.2026-01-01','{\"v\":2,\"tasks\":[]}')}")
    ev("""()=>{let i=0;for(const sz of [1<<20,1<<16,1<<12,1<<8,16]){const s='x'.repeat(sz);try{for(;;)localStorage.setItem('__f'+(i++),s)}catch(e){}}}""")
    ev(ADD, "Не влезло " + "ы" * 3000); pg.wait_for_timeout(200)
    assert 'Не сохранено' in pg.locator('#saveWarn').inner_text()
    assert ev("()=>backupKeys().length") == 1
    with pg.expect_download() as d:
        pg.locator('#saveWarn button').click()
    assert 'Не влезло' in open(d.value.path(), encoding='utf8').read()
    ev("()=>{Object.keys(localStorage).filter(k=>k.startsWith('__f')).forEach(k=>localStorage.removeItem(k));save()}")
    assert pg.locator('#saveWarn').count() == 0 and 'Не влезло' in ev("()=>localStorage.getItem('lifeos.v2b')")
    c.close()
    # п.96: большие данные тоже копируются; восстановление через «Ещё»
    c = ctx(V1); pg = page(c); ev = pg.evaluate
    ev(ADD, "Было в копии"); ev("()=>{S.pad='y'.repeat(1300000);save()}"); pg.reload(); pg.wait_for_selector('#viewSeg button'); pg.wait_for_timeout(300)
    assert ev("()=>backupKeys().length") == 1 and ev("()=>backupList()[0].n>0")
    ev("()=>{S.tasks=S.tasks.filter(t=>t.name!=='Было в копии');delete S.pad;save();render()}")
    pg.locator('#viewSeg .tbmore').click(); pg.locator('.pop button', has_text='Восстановить из копии').click()
    pg.locator('.pop button', has_text='задач:').first.click(); pg.wait_for_timeout(900)
    pg.wait_for_selector('#viewSeg button')
    assert ev(HAS, "Было в копии") and ev("()=>backupList()[0].name") == "До восстановления"
    # п.94 без облака: нечитаемое берётся из копии, сырая строка отложена
    ev("s=>localStorage.setItem('lifeos.v2b',s)", BROKEN); pg.reload(); pg.wait_for_selector('#viewSeg button'); pg.wait_for_timeout(500)
    assert ev(HAS, "Было в копии") and ev("()=>localStorage.getItem('lifeos.v2b.broken')") == BROKEN
    c.close()
    # п.94: копий нет — спрашиваем и не перезаписываем
    c = ctx(V1 + ";localStorage.setItem('lifeos.v2b',%s)" % json.dumps(BROKEN)); pg = page(c); pg.wait_for_timeout(500)
    assert 'не читаются' in pg.locator('#view').inner_text()
    assert pg.evaluate("()=>localStorage.getItem('lifeos.v2b')") == BROKEN
    c.close()
    # п.92: две вкладки не затирают друг друга
    c = ctx(V1); a = page(c); b = page(c)
    a.evaluate(ADD, "Из вкладки A"); b.wait_for_timeout(200); b.evaluate(ADD, "Из вкладки B"); a.wait_for_timeout(200)
    for pg in (a, b):
        assert pg.evaluate(HAS, "Из вкладки A") and pg.evaluate(HAS, "Из вкладки B")
    a.reload(); a.wait_for_selector('#viewSeg button')
    assert a.evaluate(HAS, "Из вкладки A") and a.evaluate(HAS, "Из вкладки B")
    c.close()
    # облако (п. 99, 94, 96): запись без скачивания документа; чужая запись сливается; нечитаемое берётся из облака
    c = ctx(V1 + ";localStorage.setItem('__fakesess','{\"user\":{\"id\":\"u\"}}')"); pg = page(c, "index.html"); ev = pg.evaluate
    pg.wait_for_timeout(1500); ev(ADD, "Облачная"); pg.wait_for_timeout(1500)
    cloud = lambda: ev("()=>JSON.parse(localStorage.getItem('__fakedb')).os2")
    assert 'Облачная' in json.dumps(cloud(), ensure_ascii=False)
    ev("""()=>{const d=JSON.parse(localStorage.getItem('__fakedb'));d.os2.s.tasks.push(Object.assign({},d.os2.s.tasks[0],{id:'other',name:'С другого устройства'}));d.os2.at+=5;
      window.__db.os2=d.os2;window.__save()}""")
    ev(ADD, "Вторая"); pg.wait_for_timeout(1800)
    names = json.dumps(cloud(), ensure_ascii=False)
    assert 'Вторая' in names and 'С другого устройства' in names
    ev("s=>localStorage.setItem('lifeos.v2b',s)", BROKEN); pg.reload(); pg.wait_for_selector('#viewSeg button'); pg.wait_for_timeout(1000)
    assert ev(HAS, "Облачная") and ev(HAS, "Вторая")
    ev("()=>{localStorage.setItem('lifeos.v4.bak.2026-01-02',localStorage.getItem('lifeos.v2b'));S.tasks=S.tasks.filter(t=>t.name!=='Вторая');save()}"); pg.wait_for_timeout(1500)
    assert 'Вторая' not in json.dumps(cloud(), ensure_ascii=False)
    ev("()=>{restoreBackup('lifeos.v4.bak.2026-01-02')}"); pg.wait_for_timeout(1500); pg.wait_for_selector('#viewSeg button')
    assert ev(HAS, "Вторая") and 'Вторая' in json.dumps(cloud(), ensure_ascii=False)
    br.close()
print("ERRORS:", errs)
