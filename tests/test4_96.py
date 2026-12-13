# 13.12: копия данных раз в день до переделок при загрузке; хранятся 3 последние; место кончилось — уступают живым данным
import json
from playwright.sync_api import sync_playwright
from paths import URL
errs = []
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page()
    pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
    pg.goto(URL + "/v4/build.html")
    pg.evaluate("""()=>{localStorage.clear();localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}));
      
      ['2020-01-01','2020-01-02','2020-01-03','2020-01-04'].forEach((d)=>localStorage.setItem('lifeos.v4.bak.'+d,'x'))}""")
    pg.reload()
    pg.wait_for_selector('#viewSeg button')
    pg.evaluate("()=>{backupKeys().filter((k)=>k>'lifeos.v4.bak.2021').forEach((k)=>localStorage.removeItem(k));['2020-01-01','2020-01-02'].forEach((d)=>localStorage.setItem('lifeos.v4.bak.'+d,'x'));S.tasks.push(task({id:'old1',name:'Старая задача'},{type:'дела',where:'today'}));save()}")
    before = pg.evaluate("()=>localStorage.getItem('lifeos.v2b')")
    pg.reload()
    pg.wait_for_selector('#viewSeg button')
    keys = pg.evaluate("()=>backupKeys()")
    if len(keys) != 3 or keys[:2] != ['lifeos.v4.bak.2020-01-03', 'lifeos.v4.bak.2020-01-04']:
        errs.append('копии: ' + str(keys))
    today = pg.evaluate("(k)=>localStorage.getItem(k)", keys[-1])
    if today != before:
        errs.append('копия не равна состоянию до загрузки')
    pg.reload()
    pg.wait_for_selector('#viewSeg button')
    if pg.evaluate("(k)=>localStorage.getItem(k)", keys[-1]) != before:
        errs.append('копия переписана при повторной загрузке')
    # нет места: старые копии уступают живым данным, свежая остаётся (14.12, аудит Б2)
    ok = pg.evaluate("""()=>{const o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='t-full'&&backupKeys().length>1)throw new Error('quota');return o.call(this,k,v)};
      write('t-full',{a:1});Storage.prototype.setItem=o;return [backupKeys().length,localStorage.getItem('t-full')]}""")
    if ok != [1, '{"a":1}']:
        errs.append('переполнение: ' + str(ok))
    br.close()
print(errs)
