# 4.0 (10.12) · OPEN п. 28: облако не затирает правки — запись с другого устройства сливается по задачам (cloud.html + osMerge, fake_sb)
import json
from playwright.sync_api import sync_playwright
from paths import ROOT, URL
FAKE = open(ROOT / "fake_sb.js", encoding="utf8").read()
with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport=dict(width=1300, height=900)); pg = c.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("**/@supabase/supabase-js@2", lambda r: r.fulfill(body=FAKE, content_type="application/javascript"))
    pg.add_init_script("""if(!localStorage.getItem('__seed')){localStorage.setItem('__seed','1');localStorage.setItem('__fakesess',JSON.stringify({user:{id:'u1'}}));
      localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))}""")
    pg.goto(URL + "/v4/index.html"); pg.wait_for_selector('#viewSeg button'); pg.wait_for_timeout(400)
    ev = pg.evaluate
    ev("()=>{S.tasks.push(Object.assign(task({name:'Общая',min:10}),{id:'x',type:'дела',where:'today'}),Object.assign(task({name:'Удалят там',min:5}),{id:'y',type:'дела',where:'today'}));save()}")
    pg.wait_for_timeout(1600)
    db = ev("()=>window.__db.os2")
    assert {t['id'] for t in db['s']['tasks']} >= {'x', 'y'}
    base_at = db['at']
    assert ev("()=>Number(localStorage.getItem('lifeos.v2b.baseAt'))") == base_at   # база запомнена
    # «другое устройство»: в облаке переименовало общую, удалило y, добавило свою
    other = json.loads(json.dumps(db['s']))
    for t in other['tasks']:
        if t['id'] == 'x': t['name'] = 'Общая (с телефона)'
    other['tasks'] = [t for t in other['tasks'] if t['id'] != 'y'] + [dict(other['tasks'][0], id='ph', name='С телефона')]
    ev("(o)=>{window.__db.os2={at:o.at,s:o.s};window.__save()}", dict(at=base_at + 5000, s=other))
    # здесь тем временем: длительность общей и новая задача → запись в облако должна слить, а не затереть
    ev("()=>{byId('x').min=45;S.tasks.push(Object.assign(task({name:'С мака',min:5}),{id:'mac',type:'дела',where:'today'}));save()}")
    pg.wait_for_timeout(1800)
    db = ev("()=>window.__db.os2")
    by = {t['id']: t for t in db['s']['tasks']}
    assert by['x']['name'] == 'Общая (с телефона)' and by['x']['min'] == 45, by['x']
    assert 'ph' in by and 'mac' in by and 'y' not in by, list(by)
    assert db['at'] > base_at + 5000
    # и на экране то же самое, без перезагрузки
    assert ev("()=>[byId('x').name,byId('x').min,!!byId('ph'),!!byId('y')]") == ['Общая (с телефона)', 45, True, False]
    # вернулись в приложение (focus), пока своя правка ещё не ушла: облако новее — тоже слияние, своя правка жива
    cur = ev("()=>window.__db.os2")
    other = json.loads(json.dumps(cur['s'])); other['tasks'].append(dict(other['tasks'][0], id='ph2', name='Ещё с телефона'))
    ev("(o)=>{window.__db.os2={at:o.at,s:o.s};window.__save()}", dict(at=cur['at'] + 5000, s=other))
    ev("()=>{byId('mac').name='С мака 2';save();dispatchEvent(new Event('focus'))}")
    pg.wait_for_timeout(2200)
    assert ev("()=>[byId('mac').name,!!byId('ph2')]") == ['С мака 2', True]
    by = {t['id']: t for t in ev("()=>window.__db.os2.s.tasks")}
    assert by['mac']['name'] == 'С мака 2' and 'ph2' in by
    assert pg.url.endswith('/v4/index.html')        # без перезагрузки
    print("ERRORS:", errs)
    assert not errs, errs
    b.close()
