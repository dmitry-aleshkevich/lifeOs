# Полная проверка вёрстки и скорости (13.12). Не тест (не в run_v4.sh): запускать вручную
#   cd tests && LO_ROOT=$(cd .. && pwd) PYTHONPATH=pwshim ~/.venvs/lifeos/bin/python audit_layout.py [--shots]
# Данные «как у Дмитрия»: много задач с длинными названиями, проекты с частями, теги, 9 привычек, курение, финансы, карандаш.
# Все экраны × виды × ширины 1280–2056: горизонтальная прокрутка, вылезшее из плитки/карточки, обрезанный текст без «…»,
# ошибки в консоли, время render() и долгие задачи (>50 мс) в простое. Итог — сводка по экранам; --shots — снимки в /tmp/lo-audit.
import sys, os, json
from playwright.sync_api import sync_playwright
from paths import URL
SHOTS = '--shots' in sys.argv
OUT = os.environ.get('AUDIT_OUT', '/tmp/lo-audit')
os.makedirs(OUT, exist_ok=True)
SEED = r"""()=>{const L='Очень длинное название задачи, чтобы проверить перенос и многоточие в узких местах';
  const mk=(id,n,x)=>Object.assign(task({id,name:n,min:x.min||30,at:x.at||''}),{type:x.type||'дела',where:x.where||'today'},x);
  S.projects=[{id:'p1',name:'Модный код — большой проект с длинным именем',type:'работа',color:'blue',price:'500000₽'},{id:'p2',name:'Покупки',type:'дела',color:'orange',parts:[{id:'pa',name:'Город'},{id:'pb',name:'Shopee и Lazada'}]},{id:'p3',name:'Дом',type:'дела',color:'green'}];
  S.tags=[{id:'tg1',name:'Байк'},{id:'tg2',name:'Переезд в новую квартиру'}];
  const T=[];
  for(let i=0;i<14;i++)T.push(mk('d'+i,(i%3?'Дело номер '+i:L),{min:[5,15,30,60,90][i%5],at:i<6?(9+i)+':00':'',project:i%4===0?'p2':i%4===1?'p3':'',part:i%4===0?(i%8?'pa':'pb'):undefined,tags:i%5===0?['tg1','tg2']:undefined,prio:i%3===0?'hi':i%3===1?'lo':undefined,where:i<9?'today':i<11?'tomorrow':'backlog'}));
  for(let i=0;i<12;i++)T.push(mk('w'+i,(i%2?'Рабочая задача '+i:L),{type:'работа',status:['todo','doing','wait','todo'][i%4],where:'',project:i%2?'p1':'',min:[30,45,120][i%3],at:i<4?(14+i)+':30':''}));
  T.push(mk('par','Покрасить байк',{min:0,box:1}));['Купить краску','Зачистить раму','Покрасить слоями с сушкой'].forEach((n,i)=>T.push(mk('st'+i,n,{min:20,link:'par',rel:'post'})));
  for(let i=0;i<6;i++)T.push(mk('x'+i,'Сделано '+i,{done:true,doneAt:Date.now()-i*36e5}));
  S.tasks.push(...T);setPick(byId('d1'),'star',true);setPick(byId('d2'),'imp',true);setPick(byId('w1'),'imp',true);
  S.habits=['Отбой до 02:00','Подъём в 10','Без алкоголя','Зарядка 15 минут каждое утро','Читать 20 страниц','Медитация','Вода 2 литра','Английский — карточки Anki','Растяжка'].map((n,i)=>({id:'h'+i,name:n}));
  for(let d=1;d<20;d++){const day=addDays(dayISO(),-d);S.habits.forEach((h,i)=>{if((d+i)%3)setHabit(h.id,day,true)})}
  S.pencil=[{id:'pn1',text:'Надо бы в банк',at:Date.now()},{id:'pn2',text:L,at:Date.now()}];
  FIN_DOC={day:dayISO(),totalUsd:12345,deltaWeekUsd:-210,planned:[{day:addDays(dayISO(),1),name:'Аренда квартиры за декабрь',amount:'15 000 000₫'},{day:addDays(dayISO(),2),name:'Интернет',amount:'300 000₫'}],
    subs:[{day:addDays(dayISO(),3),name:'Claude',amount:'$100'}],income:[],pocket:[...Array(20)].map((_,i)=>({day:addDays(dayISO(),i-19),vnd:150000+((i*37)%9)*20000})),limitVnd:300000};
  S.morningOnly=false;S.day.phase='day';save()}"""
SCREENS = [
  ('home', "()=>{UI.view='home'}"),
  ('home-views2', "()=>{UI.view='home';S.home.vw={hab:'week',cal:'pay',days:'month',pk:'работа',smoke:'week',fin:'spend'};DIAL.day='tomorrow'}"),
  ('home-views3', "()=>{UI.view='home';S.home.vw={hab:'year',pk:'дела',fin:'chart'};DIAL.day='today';DIAL.open='plan'}"),
  ('dela-list', "()=>{UI.view='tasks';UI.sys='дела';UI.env='list';DIAL.open=''}"),
  ('dela-kanban', "()=>{UI.view='tasks';UI.sys='дела';UI.env='kanban'}"),
  ('dela-week', "()=>{UI.view='tasks';UI.sys='дела';UI.env='week'}"),
  ('dela-calendar', "()=>{UI.view='tasks';UI.sys='дела';UI.env='calendar'}"),
  ('work-list', "()=>{UI.view='tasks';UI.sys='работа';UI.env='list'}"),
  ('work-kanban', "()=>{UI.view='tasks';UI.sys='работа';UI.env='kanban'}"),
  ('work-week', "()=>{UI.view='tasks';UI.sys='работа';UI.env='week'}"),
  ('task-open', "()=>{UI.view='tasks';UI.sys='дела';UI.env='list';UI.open='d0'}"),
  ('habits', "()=>{UI.open='';UI.view='habits'}"),
  ('stats', "()=>{UI.view='stats'}"),
  ('scen', "()=>{UI.view='scen'}"),
  ('prog', "()=>{UI.view='prog'}"),
  ('evening', "()=>{UI.view='home';eclStart()}"),
]
WIDTHS = [(1280, 800), (1440, 900), (1728, 1117), (2056, 1329)]
CHECK = r"""()=>{const out=[],seen=new Set(),vw=innerWidth;
  const sel=(e)=>{let s=e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(e.className&&typeof e.className==='string'?'.'+e.className.trim().split(/\s+/).slice(0,2).join('.'):'');const p=e.parentElement;return (p&&p.className&&typeof p.className==='string'?'.'+p.className.trim().split(/\s+/)[0]+' > ':'')+s};
  const add=(k,e,x)=>{const key=k+sel(e);if(seen.has(key))return;seen.add(key);out.push([k,sel(e),x])};
  if(document.documentElement.scrollWidth>vw+1)out.push(['page-x','html',document.documentElement.scrollWidth-vw]);
  const vis=(e)=>{const cs=getComputedStyle(e);return cs.display!=='none'&&cs.visibility!=='hidden'&&+cs.opacity>0.05};
  for(const e of document.querySelectorAll('body *')){if(!vis(e))continue;const r=e.getBoundingClientRect();if(r.width<2||r.height<2)continue;const cs=getComputedStyle(e);
    if(e.closest('svg')||e.closest('.sr'))continue;
    /* текст обрезан без многоточия */
    if(e.childElementCount===0&&e.textContent.trim()&&(cs.overflowX==='hidden'||cs.overflowX==='clip')&&e.scrollWidth>e.clientWidth+2&&cs.textOverflow!=='ellipsis'&&cs.whiteSpace==='nowrap')add('clip',e,e.textContent.trim().slice(0,40));
    /* содержимое обрезано по высоте контейнером с overflow:hidden (не прокрутка) */
    if((cs.overflowY==='hidden'||cs.overflowY==='clip')&&e.scrollHeight>e.clientHeight+3&&e.clientHeight>12&&e.innerText&&e.innerText.trim()){
      const kids=[...e.children].filter((c)=>vis(c)&&c.getBoundingClientRect().height>2);const er=e.getBoundingClientRect();
      const cut=kids.filter((c)=>{const cr=c.getBoundingClientRect();return cr.bottom>er.bottom+2&&cr.top<er.bottom-2});
      if(cut.length)add('clip-y',e,cut.map((c)=>(c.innerText||'').trim().slice(0,20)).join(' | '))}
    /* вылезло из плитки / карточки / меню вправо-влево и вниз у плиток доски */
    const box=e.parentElement&&e.parentElement.closest('.hbox,.card,.pop,.slot,.ecl-card');if(!box)continue;const b=box.getBoundingClientRect();
    if(r.right>b.right+2||r.left<b.left-2)add('spill-x',e,Math.round(Math.max(r.right-b.right,b.left-r.left)));
    if(box.classList.contains('hbox')&&r.bottom>b.bottom+2&&r.top<b.bottom)add('spill-y',e,Math.round(r.bottom-b.bottom))}
  /* текст поверх текста: соседние строки в плитках */
  return out}"""
SPEED = r"""async()=>{const t=[];for(let i=0;i<5;i++){const a=performance.now();render();t.push(performance.now()-a)}
  const long=[];const po=new PerformanceObserver((l)=>l.getEntries().forEach((x)=>long.push(Math.round(x.duration))));try{po.observe({type:'longtask',buffered:false})}catch(e){}
  await new Promise((r)=>setTimeout(r,2500));po.disconnect();t.sort((a,b)=>a-b);return {render:Math.round(t[2]),max:Math.round(t[4]),long,nodes:document.getElementsByTagName('*').length}}"""
res = {}
with sync_playwright() as p:
    br = p.chromium.launch()
    for (w, h) in WIDTHS:
        pg = br.new_page(viewport=dict(width=w, height=h))
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:160]))
        pg.on("console", lambda m: errs.append(m.text[:160]) if m.type == "error" else None)
        pg.clock.install(time='2026-12-13T15:00:00')
        pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
        pg.goto(URL + "/v4/build.html")
        pg.wait_for_selector('#viewSeg button')
        pg.wait_for_timeout(500)
        pg.evaluate(SEED)
        for name, js in SCREENS:
            n0 = len(errs)
            try:
                pg.evaluate(js); pg.evaluate("()=>render()"); pg.wait_for_timeout(350)
            except Exception as e:
                errs.append('screen ' + name + ': ' + str(e)[:120])
            issues = pg.evaluate(CHECK)
            sp = pg.evaluate(SPEED) if w == 1440 else None
            res.setdefault(name, {})[w] = dict(issues=issues, speed=sp, errs=errs[n0:])
            if SHOTS and w in (1280, 1728):
                pg.screenshot(path=f"{OUT}/{name}-{w}.png", full_page=True)
        pg.close()
    br.close()
bad = 0
for name, by in res.items():
    lines = []
    for w, r in by.items():
        if r['speed']:
            s = r['speed']; lines.append(f"  скорость @1440: render {s['render']} мс (макс {s['max']}), долгие задачи {s['long'][:6]}, узлов {s['nodes']}")
        for e in r['errs']: lines.append(f"  [{w}] ОШИБКА {e}"); bad += 1
        for k, sel, x in r['issues'][:25]: lines.append(f"  [{w}] {k:8} {sel}  {x}"); bad += 1
    print(name); print("\n".join(lines) if lines else "  ok")
json.dump(res, open(f"{OUT}/audit.json", "w"), ensure_ascii=False, indent=1)
print("ИТОГО замечаний:", bad)
