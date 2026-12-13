# Аудит перед выпуском (13.12, docs/AUDIT-2026-12.md): проверки, которых нет в обычных тестах.
# Не тест (не в run_v4.sh), запускать вручную; буквы — какие разделы (по умолчанию все):
#   cd tests && LO_ROOT=$(cd .. && pwd) PYTHONPATH=pwshim ~/.venvs/lifeos/bin/python audit_probe.py [ABCDEFGHIJ]
# A. утечки слушателей при перерисовке   B. HTML в названиях   C. первый запуск с нуля   D. год данных
# E. хранилище переполнено   F. испорченные данные   G. кнопки без подписи   H. две вкладки
# I. час простоя на канбане (перерисовки, сохранения, слушатели, память)   J. сколько вмещает localStorage
import sys, re, json
from datetime import datetime
from playwright.sync_api import sync_playwright
from paths import URL
src = open('audit_layout.py').read()
SEED = re.search(r'SEED = r"""(.*?)"""', src, re.S).group(1)
SCREENS = eval(re.search(r'SCREENS = (\[.*?\n\])', src, re.S).group(1))
RUN = sys.argv[1] if len(sys.argv) > 1 else 'ABCDEFGHIJ'
OUT = {}
EMPTY_V1 = "localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))"
LEAK = r"""(()=>{const L=new Map(),add=EventTarget.prototype.addEventListener,rem=EventTarget.prototype.removeEventListener;
  const key=(t,f,o)=>t+'|'+(typeof o==='boolean'?o:!!(o&&o.capture));
  EventTarget.prototype.addEventListener=function(t,f,o){if((this===window||this===document)&&f){let m=L.get(this);if(!m)L.set(this,m=new Map());const k=key(t,f,o);let s=m.get(k);if(!s)m.set(k,s=new Set());s.add(f)}return add.call(this,t,f,o)};
  EventTarget.prototype.removeEventListener=function(t,f,o){const m=L.get(this);if(m){const s=m.get(key(t,f,o));if(s)s.delete(f)}return rem.call(this,t,f,o)};
  window.__lc=()=>{const out={};for(const [tg,m] of L){for(const [k,s] of m){const n=(tg===window?'window.':'document.')+k.split('|')[0];out[n]=(out[n]||0)+s.size}}return out}})()"""
COUNT_SAVES = "(()=>{const s=Storage.prototype.setItem;window.__sv=0;Storage.prototype.setItem=function(k,v){if(k==='lifeos.v2b')window.__sv++;return s.call(this,k,v)}})()"
def page(br, init=EMPTY_V1, extra=(), w=1440, h=900, clock=None, ctx=None):
    pg = (ctx or br).new_page(viewport=dict(width=w, height=h)) if not ctx else ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
    pg.on("console", lambda m: errs.append(m.text[:200]) if m.type == "error" else None)
    if clock: pg.clock.install(time=clock)
    for x in extra: pg.add_init_script(x)
    if init: pg.add_init_script("if(!sessionStorage.__i){sessionStorage.__i=1;" + init + "}")
    pg.goto(URL + "/v4/build.html")
    return pg, errs
def ready(pg, seed=True):
    pg.wait_for_selector('#viewSeg button'); pg.wait_for_timeout(400)
    if seed: pg.evaluate(SEED)
with sync_playwright() as p:
    br = p.chromium.launch()
    if 'A' in RUN:   # ---------- A. утечки слушателей ----------
        pg, errs = page(br, extra=[LEAK]); ready(pg)
        leak = {}
        for name, js in SCREENS:
            if name == 'evening': continue
            pg.evaluate(js); pg.evaluate("()=>render()"); pg.wait_for_timeout(50)
            a = pg.evaluate("()=>window.__lc()")
            pg.evaluate("()=>{for(let i=0;i<20;i++)render()}"); pg.wait_for_timeout(50)
            b = pg.evaluate("()=>window.__lc()")
            grow = {k: b[k] - a.get(k, 0) for k in b if b[k] - a.get(k, 0) > 0}
            if grow: leak[name] = grow
        OUT['A_leak_per_20_renders'] = leak
        OUT['A_errors'] = errs[:5]
        pg.close()
    if 'B' in RUN:   # ---------- B. HTML в названиях ----------
        P = '<img src=x onerror="window.__x=(window.__x||0)+1">'
        Q = '"><svg onload="window.__x=(window.__x||0)+1">'
        pg, errs = page(br); ready(pg)
        pg.evaluate("""([P,Q])=>{S.tasks.forEach((t,i)=>{t.name=(i%2?P:Q)+t.name;if(i%3===0)t.desc=P;if(i%4===0)t.check=[{text:Q,done:false}]});
          S.projects.forEach((x)=>{x.name=P+x.name;(x.parts||[]).forEach((pt)=>pt.name=Q+pt.name)});(S.tags||[]).forEach((x)=>x.name=Q+x.name);
          (S.habits||[]).forEach((h)=>h.name=P+h.name);(S.scen||[]).forEach((s)=>{s.name=Q+s.name;(s.versions||[]).forEach((v)=>v.name=P+v.name)});
          (S.pencil||[]).forEach((x)=>x.text=P);(S.cols=S.cols||[]).push({id:'cx',name:P});
          (S.home&&S.home.ws||[]).forEach((w)=>{if(w.cfg&&w.cfg.name)w.cfg.name=P});
          if(typeof FIN_DOC!=='undefined'&&FIN_DOC)FIN_DOC.planned.forEach((x)=>x.name=P);S.days=S.days||{};S.days[addDays(dayISO(),-1)]={best:P};save();render()}""", [P, Q])
        for name, js in SCREENS:
            try: pg.evaluate(js); pg.evaluate("()=>render()"); pg.wait_for_timeout(120)
            except Exception as e: errs.append('screen ' + name + ': ' + str(e)[:100])
        pg.evaluate("()=>{UI.view='tasks';UI.sys='дела';UI.env='list';UI.open='';render()}"); pg.wait_for_timeout(100)
        c = pg.locator('#view .card[data-cid]').first
        if c.count():
            c.click(button='right'); pg.wait_for_timeout(150); pg.keyboard.press('Escape')
        pg.wait_for_timeout(300)
        OUT['B_html_injection_fired'] = pg.evaluate("()=>window.__x||0")
        OUT['B_errors'] = errs[:6]
        pg.close()
    if 'C' in RUN:   # ---------- C. первый запуск с нуля ----------
        pg, errs = page(br, init=None); pg.wait_for_timeout(1200)
        OUT['C_fresh_text'] = pg.evaluate("()=>document.body.innerText.slice(0,300)")
        OUT['C_fresh_has_nav'] = pg.locator('#viewSeg button').count()
        OUT['C_errors'] = errs[:5]
        pg.close()
        pg, errs = page(br); ready(pg, seed=False)   # пусто, но с «v1» (как в тестах): что видит новый человек
        OUT['C_empty_counts'] = pg.evaluate("()=>({tasks:S.tasks.length,habits:(S.habits||[]).map((h)=>h.name),scen:(S.scen||[]).length,projects:S.projects.length,progs:(S.programs||[]).length})")
        OUT['C_empty_errors'] = errs[:6]
        pg.close()
    if 'D' in RUN:   # ---------- D. год данных ----------
        pg, errs = page(br); ready(pg)
        pg.evaluate("""()=>{const day=dayISO();
          for(let i=0;i<40;i++)S.projects.push({id:'bp'+i,name:'Проект '+i,type:i%2?'работа':'дела',color:'blue'});
          for(let i=0;i<3000;i++){const d=addDays(day,-Math.floor(i/8));const t=task({name:'Задача номер '+i+' с обычным длинным названием',min:[15,30,60][i%3]},{type:i%3?'дела':'работа',where:i<2500?'':'backlog',project:'bp'+(i%40),status:i%3?'':'todo'});
            if(i<2500){t.done=true;t.doneAt=fromISO(d).getTime()+12*36e5;t.spent=t.min*60000;if(i<2000)t.archived=true}t.desc=i%5?'':'Описание задачи на пару строк, чтобы было похоже на правду';S.tasks.push(t)}
          for(let i=0;i<16;i++)S.habits.push({id:'bh'+i,name:'Привычка '+i});
          for(let d=1;d<=365;d++){const k=addDays(day,-d);S.days[k]=Object.assign(S.days[k]||{},{dela:{done:2,picked:3},work:{done:1,picked:3},wdone:3});S.habits.forEach((h,i)=>{if((d+i)%3)setHabit(h.id,k,true)})}
          save();render()}""")
        OUT['D_year'] = pg.evaluate("""()=>{const j=JSON.stringify(S);const t=[];for(let i=0;i<5;i++){const a=performance.now();save();t.push(performance.now()-a)}t.sort((a,b)=>a-b);
          const base=JSON.parse(j),loc=JSON.parse(j),rem=JSON.parse(j);loc.tasks[5].name='x';rem.tasks[9].name='y';const a=performance.now();osMerge(base,loc,rem);const mt=performance.now()-a;
          return {stateChars:j.length,tasks:S.tasks.length,saveMs:Math.round(t[2]),mergeMs:Math.round(mt),backupLimit:BAK_MAX}}""")
        sp = {}
        for name, js in SCREENS:
            if name == 'evening': continue
            try:
                pg.evaluate(js)
                sp[name] = pg.evaluate("()=>{const t=[];for(let i=0;i<3;i++){const a=performance.now();render();t.push(performance.now()-a)}t.sort((a,b)=>a-b);return Math.round(t[1])}")
            except Exception as e: errs.append(name + ': ' + str(e)[:100])
        OUT['D_render_ms'] = sp
        pg.evaluate("()=>{UI.view='tasks';UI.sys='дела';UI.env='list';render()}"); pg.wait_for_timeout(100)
        OUT['D_click_done_ms'] = pg.evaluate("""()=>{const c=document.querySelector('#view .card[data-cid]:not(.done) .ck');if(!c)return null;const a=performance.now();c.click();return Math.round(performance.now()-a)}""")
        OUT['D_errors'] = errs[:5]
        pg.close()
    if 'E' in RUN:   # ---------- E. хранилище переполнено ----------
        pg, errs = page(br); ready(pg)
        OUT['E_quota'] = pg.evaluate("""()=>{const chunk='x'.repeat(256*1024);let i=0;try{for(;i<200;i++)localStorage.setItem('__fill'+i,chunk)}catch(e){}
          let j=0;const small='y'.repeat(1024);try{for(;j<4000;j++)localStorage.setItem('__f2_'+j,small)}catch(e){}
          const t=task({name:'Важная новая задача',min:10},{type:'дела',where:'today'});S.tasks.push(t);save();render();
          const saved=(localStorage.getItem('lifeos.v2b')||'').includes('Важная новая задача');
          const onScreen=document.body.innerText.includes('Важная новая задача');
          const warned=/не сохран|переполн|нет места|мало места/i.test(document.body.innerText);
          for(let k=0;k<i;k++)localStorage.removeItem('__fill'+k);for(let k=0;k<j;k++)localStorage.removeItem('__f2_'+k);
          return {onScreen,saved,warned}}""")
        pg.close()
    if 'F' in RUN:   # ---------- F. испорченные данные ----------
        pg, errs = page(br, init=EMPTY_V1 + ";localStorage.setItem('lifeos.v2b','{\"v\":2,\"tasks\":[{\"id\":\"a\",\"name\":\"Моя задача\"},')")
        pg.wait_for_timeout(1500)
        OUT['F_corrupt'] = pg.evaluate("()=>({stored:(localStorage.getItem('lifeos.v2b')||'').slice(0,60),mine:(localStorage.getItem('lifeos.v2b')||'').includes('Моя задача'),tasks:typeof S!=='undefined'&&S?S.tasks.length:null,bak:Object.keys(localStorage).filter((k)=>k.startsWith('lifeos.v4.bak.'))})")
        OUT['F_errors'] = errs[:4]
        pg.close()
    if 'G' in RUN:   # ---------- G. кнопки и поля без подписи ----------
        pg, errs = page(br); ready(pg)
        a11y = {}
        for name, js in SCREENS:
            if name == 'evening': continue
            pg.evaluate(js); pg.evaluate("()=>render()"); pg.wait_for_timeout(100)
            a11y[name] = pg.evaluate("""()=>{const bad=[];document.querySelectorAll('button,[role=button],input,select,textarea').forEach((b)=>{const r=b.getBoundingClientRect();if(!r.width||!r.height)return;
              const nm=(b.getAttribute('aria-label')||b.title||b.placeholder||b.innerText||'').trim()||(b.labels&&b.labels.length?'l':'');if(!nm)bad.push((b.className||b.tagName).toString().split(' ')[0])});
              const c={};bad.forEach((x)=>c[x]=(c[x]||0)+1);return c}""")
        OUT['G_unlabeled'] = {k: v for k, v in a11y.items() if v}
        pg.close()
    if 'H' in RUN:   # ---------- H. две вкладки одного браузера ----------
        ctx = br.new_context(viewport=dict(width=1440, height=900))
        ctx.add_init_script("if(!localStorage.getItem('lifeos.v1'))" + EMPTY_V1)
        a = ctx.new_page(); a.goto(URL + "/v4/build.html"); ready(a)
        b = ctx.new_page(); b.goto(URL + "/v4/build.html"); ready(b, seed=False)
        a.evaluate("()=>{S.tasks.push(task({name:'Из вкладки A',min:10},{type:'дела',where:'today'}));save();render()}")
        b.evaluate("()=>{S.tasks.push(task({name:'Из вкладки B',min:10},{type:'дела',where:'today'}));save();render()}")
        a.reload(); ready(a, seed=False)
        OUT['H_two_tabs'] = a.evaluate("()=>({A_kept:S.tasks.some((t)=>t.name==='Из вкладки A'),B_kept:S.tasks.some((t)=>t.name==='Из вкладки B')})")
        ctx.close()
    if 'I' in RUN:   # ---------- I. час простоя на канбане ----------
        pg, errs = page(br, extra=[LEAK, COUNT_SAVES], clock=datetime(2026, 12, 13, 15, 0)); ready(pg)
        pg.evaluate("()=>{UI.view='tasks';UI.sys='дела';UI.env='kanban';render()}")
        pg.evaluate("()=>{const r=window.render;window.__rc=0;window.render=function(){window.__rc++;return r.apply(this,arguments)};window.__sv=0}")
        cdp = pg.context.new_cdp_session(pg)
        def heap():
            cdp.send("HeapProfiler.collectGarbage")
            return round(cdp.send("Runtime.getHeapUsage")["usedSize"] / 1048576, 1)
        def move_ms():
            return pg.evaluate("()=>{const a=performance.now();for(let i=0;i<100;i++)window.dispatchEvent(new PointerEvent('pointermove',{clientX:i,clientY:i}));return +((performance.now()-a)/100).toFixed(2)}")
        h0, l0, m0 = heap(), pg.evaluate("()=>window.__lc()['window.pointermove']||0"), move_ms()
        pg.clock.run_for(3600 * 1000)
        h1, l1, m1 = heap(), pg.evaluate("()=>window.__lc()['window.pointermove']||0"), move_ms()
        OUT['I_idle_hour_kanban'] = dict(renders=pg.evaluate("()=>window.__rc"), saves=pg.evaluate("()=>window.__sv"),
                                         pointermove_listeners=[l0, l1], heapMB=[h0, h1], move_ms=[m0, m1])
        # ещё 500 перерисовок — как полдня работы с кликами
        pg.evaluate("()=>{for(let i=0;i<500;i++)render()}")
        OUT['I_after_500_more'] = dict(pointermove_listeners=pg.evaluate("()=>window.__lc()['window.pointermove']||0"), heapMB=heap(), move_ms=move_ms())
        OUT['I_errors'] = errs[:4]
        pg.close()
    if 'J' in RUN:   # ---------- J. сколько знаков вмещает localStorage ----------
        pg, errs = page(br, init=None); pg.wait_for_timeout(300)
        OUT['J_quota_chars'] = pg.evaluate("""()=>{localStorage.clear();let tot=0,n=0;for(const sz of [1<<20,1<<17,1<<14,1<<10]){const s='x'.repeat(sz);try{for(;;){localStorage.setItem('__q'+(n++),s);tot+=sz}}catch(e){}}
          localStorage.clear();return tot}""")
        pg.close()
    br.close()
print(json.dumps(OUT, ensure_ascii=False, indent=1))
