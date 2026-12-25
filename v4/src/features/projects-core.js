/* ---------- окно «Проекты»: порядок и видимость (скрыть = блок и его задачи в архив) ---------- */
const projList=()=>S.projects.filter((p)=>p.type===UI.sys&&(UI.sys==="работа"||!/^работа$/i.test(p.name)));
function projHide(p,on){p.hidden=!!on;
  S.tasks.forEach((t)=>{if(t.project!==p.id)return;
    if(on){if(!t.archived){t.archived=true;t.pHid=true}}else if(t.pHid){t.archived=false;t.pHid=false}})}
function projReorder(ids){const list=projList(),slots=list.map((p)=>S.projects.indexOf(p));
  ids.forEach((id,i)=>{S.projects[slots[i]]=list.find((p)=>p.id===id)})}
/* цена проекта в шапке колонки; голое число — по разрядам, свой текст («1500 $») как есть */
function priceBadge(id){const p=S.projects.find((x)=>x.id===id),v=p&&String(p.price||"").trim();if(!v)return null;
  const b=el("span","hprice",/^\d+$/.test(v)?(+v).toLocaleString("ru-RU"):v);b.title="Цена проекта: "+v;return b}
/* свои колонки «Дел»: порядок, название, удаление (задачи возвращаются в «Нужно делать») */
function colReorder(ids){S.cols=ids.map((id)=>S.cols.find((c)=>c.id===id))}
function colDelete(c){S.cols=S.cols.filter((x)=>x!==c);S.tasks.forEach((t)=>{if(t.col===c.id)delete t.col})}
/* строки окна перетаскиваются за ручку ⋮⋮ */
function rowDrag(g,r,ul,done){g.addEventListener("pointerdown",(ev)=>{if(ev.button!==0)return;ev.preventDefault();r.classList.add("drag");let moved=false;
  const mv=(m)=>{const rows=[...ul.children].filter((c)=>c!==r);let before=null;
    for(const c of rows){const b=c.getBoundingClientRect();if(m.clientY<b.top+b.height/2){before=c;break}}
    const cur=r.nextSibling;if(before!==cur){ul.insertBefore(r,before);moved=true}};
  const up=()=>{removeEventListener("pointermove",mv);removeEventListener("pointerup",up);removeEventListener("pointercancel",up);r.classList.remove("drag");if(moved)done()};
  addEventListener("pointermove",mv);addEventListener("pointerup",up);addEventListener("pointercancel",up)})}
function trashBtn(title,act){const dl=button("pe pdel");dl.innerHTML=ico("trash",15);dl.title=title;dl.setAttribute("aria-label",title);
  dl.onclick=()=>{if(dl.dataset.arm!=="1"){dl.dataset.arm="1";dl.textContent="Точно?";setTimeout(()=>{dl.dataset.arm="";dl.innerHTML=ico("trash",15)},2500);return}act()};return dl}
function projClose(){const p=document.getElementById("ppop");if(p)p.remove()}
function projOpen(){
  if(document.getElementById("ppop")){projClose();return}
  const pop=el("div","ppop");pop.id="ppop";
  const dela=UI.sys==="дела";let tab="proj";S.cols=S.cols||[];
  const h=el("div","ph");h.appendChild(el("span",null,"Проекты · "+(dela?"Дела":"Работа")));
  const x=el("button","px","×"),hide=el("button",null,"Скрыть все"),show=el("button",null,"Показать все"),pa=el("div","pa");
  [hide,show,x].forEach((b)=>b.type="button");x.setAttribute("aria-label","Закрыть");x.onclick=projClose;
  const addp=button(null,"＋ Проект");addp.id="padd";
  addp.onclick=()=>{const cols=["blue","orange","violet","green","yellow","gray"];pushUndo();S.projects.push({id:"p-"+Math.random().toString(36).slice(2,9),name:"Новый проект",color:cols[S.projects.length%cols.length],type:UI.sys});logA("проект добавлен");save();draw();render();const ins=ul.querySelectorAll(".pnin");const l=ins[ins.length-1];if(l){l.focus();l.select()}};
  const addc=button(null,"＋ Колонка");addc.id="addcol";
  addc.onclick=()=>{pushUndo();S.cols.push({id:"c-"+uid(),name:"Новая колонка"});logA("колонка добавлена");save();draw();render();const l=[...ul.querySelectorAll(".pnin")].pop();if(l){l.focus();l.select()}};
  h.appendChild(x);pop.appendChild(h);
  if(false&&dela){const tabs=el("div","ptabs");   /* 10.12: своих колонок у дел больше нет — вкладки не нужны */[["proj","Проекты"],["cols","Колонки"]].forEach(([k,n])=>{const bt=button(k===tab?"on":null,n);bt.dataset.tab=k;
    bt.onclick=()=>{tab=k;[...tabs.children].forEach((c)=>c.classList.toggle("on",c===bt));draw()};tabs.appendChild(bt)});pop.appendChild(tabs)}
  pa.append(addp,addc,hide,show);pop.appendChild(pa);
  if(!dela){const lb=el("label","pold"),cb=el("input");cb.type="checkbox";cb.checked=!S.kbOldOff;
    cb.onchange=()=>{pushUndo();if(cb.checked)delete S.kbOldOff;else S.kbOldOff=true;logA("метки «висит долго»: "+(cb.checked?"вкл":"выкл"));save();render()};
    lb.append(cb,el("span",null,"Красная метка у задач, которые долго висят в колонке"));pop.appendChild(lb)}
  const ul=el("div","plist");pop.appendChild(ul);
  const drawCols=()=>{S.cols.forEach((c)=>{const r=el("div","prow");r.dataset.col=c.id;
    const g=el("span","pg","⋮⋮");g.setAttribute("aria-hidden","true");
    const n=el("input","pn pnin");n.type="text";n.value=c.name;n.maxLength=30;n.setAttribute("aria-label","Название колонки");n.style.background="var(--pc-gray-bg)";
    n.onchange=()=>{const v=n.value.trim();if(!v){n.value=c.name;return}pushUndo();c.name=v;logA("колонка переименована: "+v);save();render()};
    r.append(g,n,trashBtn("Удалить колонку: задачи вернутся в «Нужно делать»",()=>{pushUndo();colDelete(c);logA("колонка удалена: "+c.name);save();draw();render()}));ul.appendChild(r);
    rowDrag(g,r,ul,()=>{pushUndo();colReorder([...ul.children].map((x)=>x.dataset.col));logA("порядок колонок изменён");save();render()})});
    if(!S.cols.length)ul.appendChild(el("div","empty","Своих колонок пока нет. Они появляются на доске «План» перед «Жду»."))};
  const draw=()=>{const cols=tab==="cols";addp.hidden=hide.hidden=show.hidden=cols;addc.hidden=!cols;ul.innerHTML="";if(cols){drawCols();return}projList().forEach((p)=>{
    const r=el("div","prow"+(p.hidden?" off":""));r.dataset.pid=p.id;
    const g=el("span","pg","⋮⋮");g.setAttribute("aria-hidden","true");
    const n=el("input","pn pnin");n.type="text";n.value=p.name;n.maxLength=40;n.setAttribute("aria-label","Название проекта");n.style.background="var(--pc-"+(p.color||"gray")+"-bg)";
    n.onchange=()=>{const x=n.value.trim();if(!x){n.value=p.name;return}pushUndo();p.name=x;logA("проект переименован: "+x);save();render()};
    const pr=el("input","pprice");pr.type="text";pr.value=p.price||"";pr.placeholder="цена";pr.maxLength=20;pr.setAttribute("aria-label","Цена проекта");pr.onchange=()=>{p.price=pr.value.trim();save();render()};
    const dl=trashBtn("Удалить проект",()=>{pushUndo();S.tasks.forEach((t)=>{if(t.project===p.id)t.project=""});S.projects=S.projects.filter((x)=>x!==p);logA("проект удалён: "+p.name);save();draw();render()});
    const e=button("pe");e.title=p.hidden?"Показать":"Скрыть";e.setAttribute("aria-label",e.title);
    e.innerHTML=p.hidden?'<svg viewBox="0 0 24 24" width="20" height="20"><path d="M3 3l18 18M10.6 6.2A9.6 9.6 0 0 1 12 6c5 0 8.5 4.5 9.5 6a14 14 0 0 1-3 3.4M6.3 7.6C4.3 9 3 11 2.5 12c1 1.5 4.5 6 9.5 6 1.4 0 2.7-.4 3.8-.9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
      :'<svg viewBox="0 0 24 24" width="20" height="20"><path d="M2.5 12C3.5 10.5 7 6 12 6s8.5 4.5 9.5 6c-1 1.5-4.5 6-9.5 6S3.5 13.5 2.5 12z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>';
    e.onclick=()=>{pushUndo();projHide(p,!p.hidden);logA("проект "+(p.hidden?"скрыт":"показан")+": "+p.name);save();draw();render()};
    /* 15.12: цвет проекта — кружок слева от названия, по клику ряд цветов */
    const cb=button("pcol");cb.title="Цвет проекта";cb.setAttribute("aria-label",cb.title);cb.style.background="var(--pc-"+(p.color||"gray")+")";
    cb.onclick=(ev)=>{ev.stopPropagation();const old=r.nextElementSibling;if(old&&old.classList.contains("pcols")){old.remove();return}ul.querySelectorAll(".pcols").forEach((x)=>x.remove());
      const box=el("div","pcols");["orange","red","yellow","green","aqua","blue","violet","gray"].forEach((c)=>{const s=button("pcs"+((p.color||"gray")===c?" on":""));s.dataset.c=c;s.title=c;s.style.background="var(--pc-"+c+")";
        s.onclick=()=>{pushUndo();p.color=c;logA("цвет проекта: "+p.name+" → "+c);save();draw();render()};box.appendChild(s)});r.after(box)};
    r.append(g,cb,n,pr,e,dl);ul.appendChild(r);
    rowDrag(g,r,ul,()=>{pushUndo();projReorder([...ul.children].map((c)=>c.dataset.pid));logA("порядок проектов изменён");save();render()})})};
  const all=(on)=>{pushUndo();projList().forEach((p)=>projHide(p,on));save();draw();render()};
  hide.onclick=()=>all(true);show.onclick=()=>all(false);
  ["keydown","keyup","keypress"].forEach((ev)=>pop.addEventListener(ev,(e)=>{e.stopPropagation();if(ev==="keydown"&&e.key==="Escape")projClose()}));
  draw();document.body.appendChild(pop)}
document.getElementById("pbtn").onclick=projOpen;
document.getElementById("cbtn").onclick=()=>{CORE.show=!CORE.show;saveCore();render()};
document.addEventListener("pointerdown",(e)=>{if(document.getElementById("ppop")&&!e.target.closest("#ppop,#pbtn"))projClose()});
/* ================= Beta 2.0: шаблоны дня (ядро), привычки, итоги ================= */
const uid=()=>Math.random().toString(36).slice(2,10);
const WD=["Вс","Пн","Вт","Ср","Чт","Пт","Сб"],MONN=["января","февраля","марта","апреля","мая","июня","июля","августа","сентября","октября","ноября","декабря"];
const clock=(ts)=>{const d=new Date(ts);return pad2(d.getHours())+":"+pad2(d.getMinutes())};
const durShort=(ms)=>{const m=Math.round(ms/60000),h=Math.floor(m/60),r=m%60;return h?h+":"+pad2(r):m+" мин"};
const PLAN_DAYS=[1,2,3,4,5,6,0],PLAN_ALL=[0,1,2,3,4,5,6];
const planKid=(name,min)=>({id:uid(),name,min});
const planDefault=()=>[
  {id:"p-gym",name:"Зал 🏋️",at:"15:00",min:60,days:[1,3,5],pre:[],post:[]},
  {id:"p-lunch-a",name:"Обед 🍽️",at:"15:00",min:30,days:[0,2,4,6],pre:[planKid("Готовка 🍳",20)],post:[planKid("Посуда 🧽",10)]},
  {id:"p-lunch-b",name:"Обед 🍽️",at:"16:15",min:30,days:[1,3,5],pre:[planKid("Готовка 🍳",20)],post:[planKid("Посуда 🧽",10)]},
  {id:"p-dinner",name:"Ужин 🍽️",at:"21:30",min:30,days:PLAN_ALL.slice(),pre:[planKid("Готовка 🍳",20)],post:[planKid("Посуда 🧽",10)]}];
const HABITS_RT=[{id:"rt-morning",name:"Утренняя рутина",auto:"morning"},{id:"rt-evening",name:"Вечерняя рутина",auto:"evening"}];
const HABITS_DEF=[{id:"sleep",name:"Отбой до 02:00",auto:"sleep"},{id:"wake",name:"Подъём в 10",auto:"wake"},{id:"alco",name:"Без алкоголя"},{id:"gym",name:"Зал",days:[1,3,5]},{id:"posture",name:"Осанка 10 минут"},{id:"blog",name:"Контент для блога"},{id:"speech",name:"10 минут говорю вслух"}];
/* данные для привычек/итогов/шаблонов берутся из v1 один раз, дальше живут в Beta 2.0 */
function ensureExtras(){const v1=read(V1)||{};let ch=false;
  if(!Array.isArray(S.plan)){S.plan=Array.isArray(v1.plan)&&v1.plan.length?v1.plan:planDefault();ch=true}
  if(!Array.isArray(S.habits)){S.habits=Array.isArray(v1.habits)&&v1.habits.length?v1.habits:HABITS_DEF.map((h)=>Object.assign({},h));ch=true}
  if(!S.habitLog||typeof S.habitLog!=="object"){S.habitLog=v1.habitLog&&typeof v1.habitLog==="object"?v1.habitLog:{};ch=true}
  if(!Array.isArray(S.log)){S.log=Array.isArray(v1.log)?v1.log.slice(-800):[];ch=true}
  if(!S.sleep||typeof S.sleep!=="object"){S.sleep=v1.sleep&&typeof v1.sleep==="object"?v1.sleep:{};ch=true}
  /* 12.12: переименование «Подъём в 9» → 10 и «Отбой до 01:00» → 02:00 убрано: срабатывало при каждом запуске и сбрасывало время, выставленное на круге */
  /* 12.12 (OPEN п. 69): «Без сигарет» убран из привычек — курение ведёт программа «Курение». Один раз; отметки в habitLog не трогаем */
  if(!S.smokeHabOff){S.smokeHabOff=1;S.habits=S.habits.filter((h)=>h.id!=="smoke"&&!/сигарет/i.test(h.name||""));ch=true}
  if(ch)save()}
/* общий для всех устройств (S.coreShow уходит в облако); пока кнопку не нажимали — как было на этом устройстве */
let CORE_OLD=read("lifeos.v2b.core")!==false;
const CORE={get show(){return S&&typeof S.coreShow==="boolean"?S.coreShow:CORE_OLD},set show(v){CORE_OLD=!!v;if(S)S.coreShow=!!v}};
const saveCore=()=>{write("lifeos.v2b.core",CORE.show);save()};
/* блоки шаблона сами появляются в «Сегодня» каждый день: Зал, Обед, Ужин + Готовка «до» и Посуда «после». Это «ядро» (LifeCore) */
/* версии дня (LifeCore): несколько расстановок по времени; у каждой свои дни недели; «применить» кладёт копии её задач на сегодня или завтра.
   Задачи версии — обычные задачи (в архиве, с меткой tplVer): те же карточки, время, длительность, «до» и «после», что везде.
   Пока версий нет (S.dayTpl не создан), работает старый список S.plan с днями у каждого блока */
const dtT=(ver,name,at,min,link,rel)=>task({name,min,at:at||""},{type:"дела",where:"",due:"",archived:true,tplVer:ver.id,link:link||"",rel:rel||""});
function dtAdd(ver,name,at,min,steps){const p=dtT(ver,name,at,min);S.tasks.push(p);   /* steps: [[название, минуты], …] — шаги внутри блока */
  if(steps&&steps.length){p.box=1;steps.forEach(([n,m])=>S.tasks.push(dtT(ver,n,"",m,p.id,"post")));p.min=steps.reduce((a,x)=>a+x[1],0)}return p}
const dtMeal=(ver,name,at)=>dtAdd(ver,name,at,0,[["Готовка 🍳",20],["Еда",30],["Посуда 🧽",10]]);
/* сон 02:00–10:00: подъём в 10 — утро, отбой около 02:00 — вечерняя рутина с 01:00 */
const dayTplDefault=()=>{const vs=[{id:"dt-plain",name:"День без зала",days:[2,4,6,0]},{id:"dt-gym",name:"День с залом",days:[1,3,5]},{id:"dt-late",name:"Поздний подъём (12:00)",days:[]},{id:"dt-own",name:"Свой день",days:[]}];
  const [pl,gy,lt]=vs;
  dtAdd(pl,"Утренняя рутина ☀️","10:00",45);dtMeal(pl,"Обед 🍽️","13:30");dtMeal(pl,"Ужин 🍽️","20:30");dtAdd(pl,"Вечерняя рутина 🌙","01:00",45);
  dtAdd(gy,"Утренняя рутина ☀️","10:00",45);dtAdd(gy,"Зал 🏋️","12:00",60);dtMeal(gy,"Обед 🍽️","14:00");dtMeal(gy,"Ужин 🍽️","20:30");dtAdd(gy,"Вечерняя рутина 🌙","01:00",45);
  dtAdd(lt,"Утренняя рутина ☀️","12:00",45);dtMeal(lt,"Обед 🍽️","14:00");dtMeal(lt,"Ужин 🍽️","21:30");dtAdd(lt,"Вечерняя рутина 🌙","01:00",45);
  return vs};
function ensureDayTpl(){if(!Array.isArray(S.dayTpl)){S.dayTpl=dayTplDefault();save()}
  S.dayTpl.forEach((v)=>{v.days=v.days||[];
    if(Array.isArray(v.blocks)){   /* прежний вид (блоки внутри версии) → обычные задачи */
      v.blocks.forEach((b)=>{const pre=(b.pre||[]).map((k)=>[k.name,k.min]),post=(b.post||[]).map((k)=>[k.name,k.min]);dtAdd(v,b.name,b.at,b.min,pre.length||post.length?[...pre,["Основное",b.min],...post]:null)});delete v.blocks;save()}});
  return S.dayTpl}
const dtTasks=(ver)=>S.tasks.filter((t)=>t.tplVer===ver.id);
function dtClone(ver,name){const nv={id:"dt-"+uid(),name,days:[]},map={};
  dtTasks(ver).forEach((t)=>{const c=task({name:t.name,min:t.min,at:t.at||""},{type:"дела",where:"",due:"",archived:true,tplVer:nv.id,link:t.link,rel:t.rel,box:t.box});map[t.id]=c.id;S.tasks.push(c)});
  S.tasks.forEach((t)=>{if(t.tplVer===nv.id&&t.link&&map[t.link])t.link=map[t.link]});return nv}
const dtApplied=(iso)=>(S.tplApplied||{})[iso]||"";
/* блоки версии для дня iso в виде {id,name,at,min,pre,post} (и из старого S.plan, пока версий нет) */
function dtBlocksFor(iso){
  if(!Array.isArray(S.dayTpl))return S.plan.filter((b)=>b.days.includes(fromISO(iso).getDay()));
  const id=dtApplied(iso),dow=fromISO(iso).getDay();
  const v=(id&&S.dayTpl.find((x)=>x.id===id))||(id?null:S.dayTpl.find((x)=>(x.days||[]).includes(dow)));
  if(!v)return [];
  const steps=(p)=>kidsOf(p).map((k)=>({name:k.name,min:k.min}));
  return S.tasks.filter((t)=>t.tplVer===v.id&&!t.link&&!t.done).map((p)=>({id:p.id,name:p.name,at:p.at||"",min:p.min,steps:steps(p)}))}
/* кладёт блоки на день iso: прежние невыполненные блоки этого дня заменяются, выполненные и идущие остаются */
function tplPlace(iso,force){const today=dayISO(),isToday=iso===today;
  const busy=new Set(S.tasks.filter((t)=>t.tpl&&t.tplDay===iso&&(t.done||t.tm&&t.tm.run)).map((t)=>t.tpl));
  S.tasks=S.tasks.filter((t)=>!(t.tpl&&!t.done&&((t.tplDay||"")<today||force&&t.tplDay===iso&&!busy.has(t.tpl)&&!t.bk&&!t.blk)&&!(t.tm&&t.tm.run)));
  /* сделанные пред- и постзадачи убранного блока остаются сами по себе */
  const ids=new Set(S.tasks.map((t)=>t.id));S.tasks.forEach((t)=>{if(t.tpl&&t.link&&!ids.has(t.link)){t.link="";t.rel=""}});
  dtBlocksFor(iso).forEach((b)=>{
    if(S.tasks.some((t)=>t.tpl===b.id&&t.tplDay===iso&&!t.link))return;
    const mk=(name,min,at)=>task({name,min,at:at||"",due:iso},{type:"дела",where:isToday?"today":"tomorrow",tpl:b.id,tplDay:iso,ord:S.tasks.length});
    const par=mk(b.name,b.min,b.at);
    const pre=(b.pre||[]).map((k)=>[k.name,k.min]),post=(b.post||[]).map((k)=>[k.name,k.min]),steps=b.steps&&b.steps.length?b.steps.map((k)=>[k.name,k.min]):(pre.length||post.length?[...pre,["Основное",b.min],...post]:[]);
    S.tasks.push(par,...steps.map(([n,m])=>Object.assign(mk(n,m),{link:par.id,rel:"post"})));if(steps.length){par.box=1;par.min=steps.reduce((a,x)=>a+x[1],0)}})}
function planSync(force){ensureExtras();const today=dayISO();if(S.planGen===today&&!force)return false;
  S.tasks.forEach((t)=>{if(t.tpl&&t.tplDay===today&&t.where!=="today")t.where="today"});   /* блоки, выставленные вчера на «завтра» */
  tplPlace(today,force);
  if(S.tplApplied)Object.keys(S.tplApplied).forEach((k)=>{if(k<addDays(today,-7))delete S.tplApplied[k]});
  S.planGen=today;save();return true}
/* «Применить к сегодня/завтра»: версия становится расстановкой этого дня */
function dayTplApply(verId,which){ensureDayTpl();const today=dayISO(),iso=which==="tomorrow"?addDays(today,1):today;
  S.tplApplied=S.tplApplied||{};S.tplApplied[iso]=verId;pushUndo();tplPlace(iso,true);if(iso===today)S.planGen=today;logA("версия дня на "+iso);save();return iso}
function paintCoreBtn(){const b=document.getElementById("cbtn");if(!b)return;
  b.hidden=!(UI.sys==="дела"&&(UI.view||"tasks")==="tasks"&&UI.env!=="calendar"&&!(HOME_DAY()&&UI.env==="list"));b.classList.toggle("on",CORE.show);b.setAttribute("aria-pressed",CORE.show)}
