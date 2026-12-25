# 25.12 · «Работа бета»: дублёр пульта проектов. Документ work-console приходит из облака, приложение его только читает;
# «В день» делает из пункта обычное дело; на телефоне раздел живёт в «Ещё»; чужой текст из документа не становится разметкой
import datetime, json
from playwright.sync_api import sync_playwright
from paths import ROOT, URL
FAKE = open(ROOT / "fake_sb.js", encoding="utf8").read()
TZ = datetime.timezone(datetime.timedelta(hours=7))
AT = int(datetime.datetime(2026, 12, 25, 3, 10, tzinfo=TZ).timestamp() * 1000)
BAD = '<img src=x onerror="window.__pwn=1">'
DOC = {"schema": 1, "updatedAt": AT, "by": "pult", "url": "https://claude.ai/artifact/abcDEF123",
       "projects": [
           {"id": "mc", "n": 1, "name": "Minecraft", "code": "MC", "what": "Ролики для Лизы", "stage": 2, "stages": ["Сборка", "Вывод", "Правки", "Сдано"],
            "block": "Не готов ролик 06", "chat": "local_6dc753e8-77ca-4d55-afaa-c4902026b7dd", "dir": "/Users/d/Projects/Minecraft", "seen": "2026-12-24T19:20:00Z"},
           {"id": "rm", "n": 2, "name": "Модный код", "code": "МК", "what": "Заставка", "stage": 0, "stages": ["Камера", "Сдано"], "block": "",
            "chat": "javascript:alert(1)", "dir": "relative/path", "live": True, "seen": "2026-12-24T20:00:00Z"}],
       "items": [
           {"id": "mc1", "project": "mc", "n": 1, "g": "done", "t": "Поднять ветку гирлянды", "d": "Сделано в 02", "src": "Правки.docx", "w": "02", "tc": "0:10", "at": "2026-12-23"},
           {"id": "mc2", "project": "mc", "n": 2, "g": "wait", "t": "Переход на бег", "who": "Лиза", "to": "Лизе", "copy": "Лиза, привет! Жду переход.", "w": "06", "tc": "3:53", "at": "2026-12-23"},
           {"id": "mc3", "project": "mc", "n": 3, "g": "ok", "t": "Вид пульта", "pick": "А · Аппаратная", "at": "2026-12-24"},
           {"id": "mc4", "project": "mc", "n": 4, "g": "no", "t": "Обложки", "at": "2026-12-24"},
           {"id": "mc5", "project": "mc", "n": 5, "g": "todo", "t": "Собрать лупы", "at": "2026-12-24"},
           {"id": "rm1", "project": "rm", "n": 1, "g": "todo", "you": True, "t": "Посмотреть плавную камеру", "d": "Пэкшот отдельным роликом.\nДлина не изменится.", "src": "чат проекта",
            "path": "/Users/d/Export/Пэкшот.mp4", "kind": "video", "att": 1, "at": "2026-12-24"},
           {"id": "rm2", "project": "rm", "n": 2, "g": "todo", "you": True, "t": "Ответить Елене " + BAD, "d": BAD, "to": "Елене", "copy": "Елена, привет! Продлеваем.", "at": "2026-12-24"},
           {"id": "zz", "project": "нет такого", "n": 1, "g": "todo", "you": True, "t": "Пункт без проекта", "at": "2026-12-24"}],
       "msgs": [{"id": "m1", "item": "rm1", "project": "rm", "text": "Камера готова, посмотри", "by": "Чат", "at": "2026-12-24T20:00:00Z", "sent": True},
                {"id": "m2", "item": "rm1", "project": "rm", "text": BAD, "by": "Дмитрий", "at": "2026-12-24T20:05:00Z", "sent": True}]}
V1 = "localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))"
DAY = "()=>{S.morningOnly=false;S.day.phase='day';save();render()}"
with sync_playwright() as p:
    br = p.chromium.launch(); errs = []

    # 1. Mac, вид «День»: документ пришёл из облака
    cx = br.new_context(viewport=dict(width=1440, height=900), timezone_id="Asia/Ho_Chi_Minh"); cx.grant_permissions(["clipboard-read", "clipboard-write"]); pg = cx.new_page()
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("**/@supabase/supabase-js@*", lambda r: r.fulfill(body=FAKE, content_type="application/javascript"))
    pg.clock.install(time="2026-12-25T10:00:00+07:00")
    pg.add_init_script("if(!sessionStorage.x){sessionStorage.x=1;%s;localStorage.setItem('__fakedb',%s);localStorage.setItem('__fakesess',%s)}"
                       % (V1, json.dumps(json.dumps({"work-console": DOC})), json.dumps(json.dumps({"user": {"id": "u"}}))))
    pg.goto(URL + "/v4/index.html"); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(1500); ev = pg.evaluate
    ev(DAY); pg.clock.run_for(300)
    assert ev("()=>VIEWS_NAV.map(x=>x[1]).join()") .count("Работа") == 2                   # прежняя «Работа» на месте, рядом «Работа бета»
    pg.locator('#viewSeg button[data-k=wb]').click(); pg.clock.run_for(300)
    assert ev("()=>UI.view") == 'wb' and ev("()=>document.querySelector('.head h1').textContent") == 'Работа бета'
    assert ev("()=>[...document.querySelectorAll('.wb-k b')].map(b=>b.textContent).join()") == '2,1,2'   # нужен ты, ждём, готово (с «Принято»); пункт чужого проекта не считается
    top = pg.locator('.wb-top').inner_text()
    assert 'Данные пульта: сегодня 03:10' in top and 'давно' not in top, top
    assert ev("()=>document.querySelector('.wb-src a').href") == 'https://claude.ai/artifact/abcDEF123'
    need = pg.locator('.wb-h + .wb-list').first
    assert need.locator('.wb-it').count() == 2 and 'Посмотреть плавную камеру' in need.inner_text() and 'Пункт без проекта' not in pg.locator('.wb').inner_text()
    assert need.locator('.wb-code').first.inner_text() == 'МК' and need.locator('.wb-it[data-item=rm1] small').inner_text() == 'Модный код'
    # чужой текст остаётся текстом
    assert BAD in need.inner_text() and ev("()=>document.querySelectorAll('.wb img').length") == 0 and ev("()=>window.__pwn") is None
    # раскрыли пункт: описание, откуда, переписка, действия
    need.locator('.wb-it[data-item=rm1] .wb-r').click(); pg.clock.run_for(200)
    d = pg.locator('.wb-it[data-item=rm1] .wb-d').inner_text()
    assert 'Пэкшот отдельным роликом.' in d and 'Откуда: чат проекта' in d and 'лежат в пульте' in d and 'Камера готова, посмотри' in d and 'Чат · сегодня 03:00' in d, d
    assert ev("()=>document.querySelector('.wb-it[data-item=rm1] a[href^=\"lifeos-finder://\"]').href") == 'lifeos-finder://show?p=' + '%2FUsers%2Fd%2FExport%2F%D0%9F%D1%8D%D0%BA%D1%88%D0%BE%D1%82.mp4'
    assert ev("()=>document.querySelectorAll('.wb img').length") == 0
    # «В день»: обычное дело на сегодня, второй раз не создаётся
    pg.locator('.wb-it[data-item=rm1] .wb-r .wb-a.main').click(); pg.clock.run_for(300)
    t = ev("()=>{const t=byId('wc-rm1');return t&&[t.name,t.type,t.status,t.due,t.look,t.files,t.chat||'',dlOnDay(t,dayISO()),S.tasks.filter(x=>x.id==='wc-rm1').length]}")
    assert t == ['Модный код: Посмотреть плавную камеру', 'работа', 'todo', '', 1, ['/Users/d/Export/Пэкшот.mp4'], '', True, 1], t
    assert 'Добавил в сегодняшний день' in pg.locator('#note2').inner_text()
    assert pg.locator('.wb-it[data-item=rm1] .wb-r .wb-a.in').inner_text() == 'В дне' and pg.locator('.wb-it[data-item=rm1] .wb-d .dup').is_hidden()
    pg.locator('.wb-it[data-item=rm1] .wb-r .wb-a.in').click(); pg.clock.run_for(300)
    assert ev("()=>UI.view") == 'home' and ev("()=>S.tasks.filter(x=>x.id==='wc-rm1').length") == 1 and 'Посмотреть плавную камеру' in pg.locator('#view').inner_text()
    ev("()=>{UI.view='wb';render()}"); pg.clock.run_for(200)
    # у пункта «нужен ты» кнопка копирует готовый текст, это не напоминание
    need = pg.locator('.wb-h + .wb-list').first
    need.locator('.wb-it[data-item=rm2] .wb-r').click(); pg.clock.run_for(200)
    assert 'Скопировать напоминание' not in need.inner_text(), need.inner_text()
    need.locator('.wb-it[data-item=rm2] .wb-a', has_text='Скопировать текст Елене').click(); pg.wait_for_timeout(200); pg.clock.run_for(200)
    assert ev("()=>navigator.clipboard.readText()") == 'Елена, привет! Продлеваем.' and 'Текст скопирован' in pg.locator('#note2').inner_text()
    # проект: этап, что мешает, счёт; чат проверяется, плохая ссылка не становится кнопкой
    mc = pg.locator('.wb-p[data-project=mc]'); txt = mc.inner_text()
    assert 'этап 3 из 4 · Правки' in txt and 'МЕШАЕТ СДАТЬ' in txt.upper() and 'Не готов ролик 06' in txt and 'чат не подключён к пульту · данные на сегодня 02:20' in txt, txt
    assert ev("()=>[...document.querySelectorAll('.wb-p[data-project=mc] .wb-cnt b')].map(b=>b.textContent).join()") == '1,1,2'
    assert ev("()=>document.querySelector('.wb-p[data-project=mc] a[href^=\"claude://\"]').href") == 'claude://claude.ai/epitaxy/local_6dc753e8-77ca-4d55-afaa-c4902026b7dd'
    assert ev("()=>[...document.querySelectorAll('.wb-p[data-project=rm] a')].map(a=>a.getAttribute('href')).join()") == ''   # ни чата, ни папки: обе ссылки не прошли проверку
    assert 'чат на связи · обновил сегодня 03:00' in pg.locator('.wb-p[data-project=rm]').inner_text()
    mc.locator('.wb-ph').click(); pg.clock.run_for(200)
    txt = mc.inner_text()
    assert 'ДЕЛАЕТ ЧАТ · 1' in txt.upper() and 'ЖДЁМ ДРУГИХ · 1' in txt.upper() and 'ждём: Лиза' in txt and 'Вид пульта' not in txt and 'Обложки' not in txt, txt   # «Принято» и «Не делаем» свёрнуты
    mc.locator('.wb-gb', has_text='Принято').click(); pg.clock.run_for(200)
    assert 'Вид пульта' in mc.inner_text() and 'А · Аппаратная' in mc.inner_text()
    mc.locator('.wb-it[data-item=mc2] .wb-r').click(); pg.clock.run_for(200)
    mc.locator('.wb-it[data-item=mc2] .wb-a', has_text='Скопировать напоминание Лизе').click(); pg.wait_for_timeout(200); pg.clock.run_for(200)
    assert ev("()=>navigator.clipboard.readText()") == 'Лиза, привет! Жду переход.'
    # «На завтра»: дело со сроком на завтра, сегодня его нет
    mc.locator('.wb-it[data-item=mc2] .wb-a', has_text='На завтра').click(); pg.clock.run_for(300)
    t = ev("()=>{const t=byId('wc-mc2');return [t.due===dlTom(),dlOnDay(t,dayISO()),dlOnDay(t,dlTom()),t.chat]}")
    assert t == [True, False, True, 'claude://claude.ai/epitaxy/local_6dc753e8-77ca-4d55-afaa-c4902026b7dd'], t
    assert pg.locator('.wb-it[data-item=mc2] .wb-a.in').inner_text() == 'В плане'
    # чат обновил пульт, пока приложение спало: перечитываем при возвращении
    ev("()=>{const d=JSON.parse(JSON.stringify(window.__db['work-console']));d.items.find(i=>i.id==='mc5').you=true;d.projects[0].block='';window.__db['work-console']=d;dispatchEvent(new Event('focus'))}")
    pg.clock.run_for(1000)
    assert ev("()=>document.querySelector('.wb-k.need b').textContent") == '3' and 'МЕШАЕТ СДАТЬ' not in pg.locator('.wb-p[data-project=mc]').inner_text().upper()
    assert ev("()=>JSON.parse(localStorage.getItem('lifeos.v4.wb')).items.find(i=>i.id==='mc5').you") is True   # последний документ лежит и в памяти браузера
    # документ устарел или не того вида
    ev("()=>{WB.doc=Object.assign({},WB.doc,{updatedAt:NOW()-3*864e5,url:'http://evil.example/x'});render()}"); pg.clock.run_for(200)
    top = pg.locator('.wb-top').inner_text()
    assert '22.12 10:00 · давно не обновлялись' in top and 'Открыть пульт' not in top, top
    assert ev("()=>[wbOk({schema:2,projects:[],items:[]}),wbOk({schema:1,projects:[]}),wbOk(null)].join()") == 'false,false,false'
    ev("()=>{WB.doc=null;render()}"); pg.clock.run_for(200)
    assert 'ещё не прислал данные' in pg.locator('.wb .empty').inner_text()
    cx.close()

    # 2. Телефон: раздел в «Ещё», всё в одну колонку, ссылок на Finder и чат нет, «Вернуть» вместо Cmd+Z
    cx = br.new_context(viewport=dict(width=390, height=844), is_mobile=True, has_touch=True, timezone_id="Asia/Ho_Chi_Minh"); pg = cx.new_page()
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("if(!sessionStorage.x){sessionStorage.x=1;%s;localStorage.setItem('lifeos.v4.wb',%s)}" % (V1, json.dumps(json.dumps(DOC))))
    pg.clock.install(time="2026-12-25T10:00:00+07:00"); pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800); ev = pg.evaluate
    ev(DAY); pg.clock.run_for(300)
    shown = ev("()=>[...document.querySelectorAll('#viewSeg button')].filter(b=>getComputedStyle(b).display!=='none').map(b=>b.dataset.k).join()")
    assert shown == 'home,дела,работа,habits,more', shown                                  # внизу по-прежнему пять кнопок
    pg.locator('#viewSeg .tbmore').click(); pg.clock.run_for(200)
    box = ev("()=>{const r=document.querySelector('.pop').getBoundingClientRect();return [Math.round(r.top),Math.round(r.bottom),Math.round(r.left),Math.round(r.right)]}")
    assert box[0] >= 0 and box[1] <= 844 and box[2] >= 0 and box[3] <= 390, box           # меню «Ещё» с новой строкой целиком на экране
    pg.locator('.pop button', has_text='Работа бета').click(); pg.clock.run_for(300)
    assert ev("()=>UI.view") == 'wb' and ev("()=>document.querySelector('#viewSeg .tbmore').getAttribute('aria-pressed')") == 'true'
    assert ev("()=>document.querySelector('.wb-k.need b').textContent") == '2'              # документ взят из памяти браузера: облака в этой сборке нет
    pg.locator('.wb-it[data-item=rm1] .wb-r .wb-t').click(); pg.clock.run_for(200)
    pg.locator('.wb-p[data-project=mc] .wb-ph h3').click(); pg.clock.run_for(200)
    assert ev("()=>document.documentElement.scrollWidth") <= 390
    wide = ev("()=>[...document.querySelectorAll('.wb *')].filter(e=>e.getBoundingClientRect().right>390.5).length")
    assert wide == 0, wide
    assert ev("()=>document.querySelectorAll('.wb a[href^=\"lifeos-finder\"],.wb a[href^=\"claude:\"]').length") == 0
    low = ev("()=>[...document.querySelectorAll('.wb .wb-a')].map(e=>Math.round(e.getBoundingClientRect().height)).filter(h=>h<44)")
    assert low == [], low
    pg.locator('.wb-it[data-item=rm1] .wb-r .wb-a.main').click(); pg.clock.run_for(300)
    assert ev("()=>!!byId('wc-rm1')") and pg.locator('#note2 .toast-u').count() == 1
    pg.locator('#note2 .toast-u').click(); pg.clock.run_for(300)
    assert ev("()=>!byId('wc-rm1')") and pg.locator('.wb-it[data-item=rm1] .wb-r .wb-a.main').get_attribute('aria-label') == 'В день'
    assert pg.locator('.wb-it[data-item=rm1] .wb-d .wb-a.main').inner_text() == 'В день'      # на телефоне в строке только значок, словами кнопка стоит в раскрытом пункте
    cx.close()

    # 3. Прежний вид: «В день» кладёт дело в сегодняшнюю работу
    cx = br.new_context(viewport=dict(width=1440, height=900), timezone_id="Asia/Ho_Chi_Minh"); pg = cx.new_page()
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")
    pg.add_init_script("if(!sessionStorage.x){sessionStorage.x=1;%s;localStorage.setItem('lifeos.v4.wb',%s)}" % (V1, json.dumps(json.dumps(DOC))))
    pg.clock.install(time="2026-12-25T10:00:00+07:00"); pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800); ev = pg.evaluate
    ev(DAY); pg.clock.run_for(300)
    pg.locator('#viewSeg button[data-k=wb]').click(); pg.clock.run_for(300)
    pg.locator('.wb-it[data-item=rm1] .wb-r .wb-a.main').click(); pg.clock.run_for(300)
    assert ev("()=>{const t=byId('wc-rm1');return planIsToday(t,dayISO())&&t.type==='работа'}")
    ev("()=>{UI.sys='работа';UI.view='tasks';UI.env='list';render()}"); pg.clock.run_for(300)
    assert 'Посмотреть плавную камеру' in pg.locator('#view').inner_text()
    assert errs == [], errs
    br.close()
print("ERRORS:", errs)
