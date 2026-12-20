# 21.12 · два устройства: Mac записал облако, телефон ждёт перезагрузки — нажатие в это окно не теряется (cloud.html, frozenFrom)
# Раньше запись на диск, пока страница ждёт перезагрузки после чужой записи, молча отбрасывалась.
import json
from playwright.sync_api import sync_playwright
from paths import ROOT, URL
FAKE = open(ROOT / "fake_sb.js", encoding="utf8").read()
with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport=dict(width=390, height=844), is_mobile=True, has_touch=True); pg = c.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("**/@supabase/supabase-js@*", lambda r: r.fulfill(body=FAKE, content_type="application/javascript"))
    pg.add_init_script("""if(!localStorage.getItem('__seed')){localStorage.setItem('__seed','1');localStorage.setItem('__fakesess',JSON.stringify({user:{id:'u1'}}));
      localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))}""")
    pg.goto(URL + "/v4/index.html"); pg.wait_for_selector('#viewSeg button'); pg.wait_for_timeout(400)
    ev = pg.evaluate
    ev("()=>{S.tasks.push(...['a','b','c'].map(id=>Object.assign(task({name:'Дело '+id,min:10}),{id,type:'дела',where:'today'})));save()}")
    pg.wait_for_timeout(1600)
    db = ev("()=>window.__db.os2"); base_at = db['at']
    assert {'a', 'b', 'c'} <= {t['id'] for t in db['s']['tasks']} and ev("()=>localStorage.getItem('lifeos.v2b.dirty')") is None
    rt = lambda at, s: ev("([at,s])=>{window.__db.os2={at,s};window.__save();window.__rt.forEach(f=>f({eventType:'UPDATE',new:{id:'os2',data:{at,s}}}))}", [at, s])
    # «Mac»: переименовал a, добавил свою задачу → сюда приходит realtime, страница ждёт перезагрузки (пока идёт ввод)
    other = json.loads(json.dumps(db['s']))
    for t in other['tasks']:
        if t['id'] == 'a': t['name'] = 'Дело a (с мака)'
    other['tasks'].append(dict(other['tasks'][0], id='mac1', name='С мака'))
    ev("()=>dispatchEvent(new PointerEvent('pointerdown'))")    # пользователь сейчас трогает экран — перезагрузка отложена
    rt(base_at + 5000, other); pg.wait_for_timeout(300)
    assert ev("()=>JSON.parse(localStorage.getItem('lifeos.v2b')).tasks.some(t=>t.id==='mac1')") and ev("()=>!byId('mac1')")   # на диске — облако, в памяти — старое
    # «телефон» в это окно: отметил b сделанным и добавил задачу — раньше это пропадало
    ev("()=>{byId('b').done=true;S.tasks.push(Object.assign(task({name:'С телефона',min:5}),{id:'ph1',type:'дела',where:'today'}));save()}")
    disk = ev("()=>JSON.parse(localStorage.getItem('lifeos.v2b'))"); by = {t['id']: t for t in disk['tasks']}
    assert by['a']['name'] == 'Дело a (с мака)' and 'mac1' in by and by['b']['done'] is True and 'ph1' in by, list(by)
    assert ev("()=>localStorage.getItem('lifeos.v2b.dirty')") == '1'
    # вторая запись «Mac» в то же окно: удалил c — слитое на диске сохраняет и её, и правки телефона
    other2 = json.loads(json.dumps(other)); other2['tasks'] = [t for t in other2['tasks'] if t['id'] != 'c']
    rt(base_at + 9000, other2); pg.wait_for_timeout(300)
    ev("()=>{byId('a').min=50;save()}")    # ещё нажатие: правка в поле, которое Mac не трогал
    disk = ev("()=>JSON.parse(localStorage.getItem('lifeos.v2b'))"); by = {t['id']: t for t in disk['tasks']}
    assert 'c' not in by and by['b']['done'] is True and 'ph1' in by and 'mac1' in by and by['a']['min'] == 50 and by['a']['name'] == 'Дело a (с мака)', [(k, v.get('name'), v.get('min'), v.get('done')) for k, v in by.items()]
    # перезагрузка: всё слитое уходит в облако, ничего не потеряно
    pg.reload(); pg.wait_for_selector('#viewSeg button'); pg.wait_for_timeout(2200)
    db = ev("()=>window.__db.os2"); by = {t['id']: t for t in db['s']['tasks']}
    assert db['at'] > base_at + 9000 and 'c' not in by and by['b']['done'] is True and 'ph1' in by and 'mac1' in by and by['a']['min'] == 50 and by['a']['name'] == 'Дело a (с мака)', list(by)
    assert ev("()=>[!!byId('ph1'),byId('b').done,!!byId('mac1'),byId('a').min]") == [True, True, True, 50] and ev("()=>localStorage.getItem('lifeos.v2b.dirty')") is None
    # без своих правок чужая запись просто берётся (как раньше) и страница перезагружается, когда никто не трогает экран
    cur = ev("()=>window.__db.os2"); o3 = json.loads(json.dumps(cur['s'])); o3['tasks'].append(dict(o3['tasks'][0], id='mac2', name='Ещё с мака'))
    rt(cur['at'] + 5000, o3); pg.wait_for_timeout(300)
    assert ev("()=>JSON.parse(localStorage.getItem('lifeos.v2b')).tasks.some(t=>t.id==='mac2')") and ev("()=>localStorage.getItem('lifeos.v2b.dirty')") is None
    print("ERRORS:", errs)
    assert not errs, errs
    b.close()
