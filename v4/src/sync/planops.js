/* ---------- чат-планировщик: полный доступ к задачам (12.12, OPEN п. 75, INTEGRATION.md п. 6.2) ----------
   1) LifeOS пишет витрину planner-view: все незакрытые задачи (с датой, без даты, на другие дни), сделанное за 14 дней,
      проекты, колонки, рутины сегодня и история дней. Только приложение пишет, планировщик только читает.
   2) Планировщик в своём предложении (bot-plan-proposals, src:"planner") присылает ops — правки уже заведённых задач по id.
      Каждая операция применяется один раз (по её id). Перед правкой запоминаем, какими задачи были (S.plUndo),
      чтобы её можно было отменить: Cmd+Z / «Отменить» в LifeOS или операцией {op:"revert", ref:<id предложения>} из чата. */
const PV_DAYS=14;
const pvMin=(ms)=>Math.round((+ms||0)/60000);
function pvDay(t){const today=dayISO();if(t.due)return t.due;
  if(t.type==="дела")return t.where==="today"?today:t.where==="tomorrow"?addDays(today,1):"";return ""}
function pvTask(t){const o={id:t.id,name:String(t.name||"").slice(0,120),type:t.type,day:pvDay(t),time:t.at||"",min:t.min||0,
  project:t.project||"",prio:t.prio||"",done:!!t.done};
  if(t.type==="дела")o.where=t.where||"";else o.status=t.status||"";
  if(t.col)o.col=t.col;if(t.link)o.parent=t.link;if(t.carry)o.carry=+t.carry||1;
  if(isPick(t))o.pick=t.pick.star?"star":"imp";
  if(t.desc)o.note=String(t.desc).slice(0,400);
  if(Array.isArray(t.check)&&t.check.length)o.check=t.check.map((c)=>({text:String(c.text||"").slice(0,100),done:!!c.done}));
  if(t.done){o.doneDay=t.doneAt?dayOf(t.doneAt):"";o.spent=pvMin(t.spent)}
  else if(t.acc)o.spent=pvMin(t.acc);
  if(t.push)o.push=+t.push.before||0;
  /* 12.12 (п. 78): часть проекта (сектор) и временные теги — именами */
  {const parts=t.project?projParts(t.project):null;if(parts)o.part=(parts.find((x)=>x.id===partOf(t,parts))||{}).name||""}
  {const gs=tagsOf(t);if(gs.length)o.tags=gs.map((g)=>g.name)}
  return o}
function plannerView(now){
  const from=addDays(dayISO(),-PV_DAYS);
  const want=(t)=>(t.type==="дела"||t.type==="работа")&&!t.archived&&!t.routine&&!t.tpl&&!t.tplVer&&
    (!t.done||(t.doneAt&&dayOf(t.doneAt)>=from));
  const rt=(k)=>rItems(k).map((t)=>({name:String(t.name||"").slice(0,80),min:t.min||0,done:!!t.done,spent:pvMin(t.done?t.spent:t.acc)}));
  const days={};Object.keys(S.days||{}).filter((d)=>d>=from).sort().forEach((d)=>{const x=S.days[d]||{};
    days[d]={closed:!!x.closed,auto:!!x.auto,best:x.best||"",picked:(x.all||{}).picked||0,pickDone:(x.all||{}).done||0,rt:x.rt||null}});
  return{schema:1,updatedAt:now,day:dayISO(),
    tasks:S.tasks.filter(want).slice(0,800).map(pvTask),
    projects:(S.projects||[]).filter((p)=>p&&p.id&&p.name).map((p)=>({id:p.id,name:String(p.name).slice(0,60),type:p.type||"дела",price:p.price||"",archived:!!p.archived,...(Array.isArray(p.parts)&&p.parts.length?{parts:p.parts.map((x)=>x.name)}:{})})),
    tags:tagAll().filter((g)=>!g.done).map((g)=>g.name),
    cols:(S.cols||[]).map((c)=>({id:c.id,name:c.name})),
    routines:{morning:rt("morning"),evening:rt("evening")},days}}
{const old=botDocs;botDocs=function(){const d=old();try{d["planner-view"]=plannerView(Date.now())}catch(e){console.error(e)}return d}}

/* рутины прошедшего дня — в историю до того, как dayRoll их обнулит */
function pvRoutineRecord(iso){if(!iso||!S)return;S.days=S.days||{};const d=S.days[iso]=S.days[iso]||{};
  const r=(k)=>rItems(k).map((t)=>({name:String(t.name||"").slice(0,60),done:!!t.done,spent:pvMin(t.done?t.spent:t.acc)}));
  d.rt={morning:r("morning"),evening:r("evening")}}

/* --- правки из чата --- */
const PO_OPS=["edit","done","undone","delete","check","revert"];
function poEdit(t,o){
  if(typeof o.name==="string"&&o.name.trim())t.name=o.name.trim().slice(0,200);
  if(o.min!==undefined&&+o.min>=0)t.min=Math.round(+o.min);
  if(o.prio!==undefined)if(o.prio==="hi"||o.prio==="lo")t.prio=o.prio;else delete t.prio;
  if(o.note!==undefined){if(o.note)t.desc=String(o.note);else delete t.desc}
  if(o.project!==undefined){if(!o.project)t.project="";else{const pj=planProjFind(o.project,t.type)||planProjFind(o.project,t.type==="дела"?"работа":"дела");
    if(pj){if(pj.type&&pj.type!==t.type){t.type=pj.type;if(pj.type==="работа"){t.status=t.status||"todo";delete t.col}else t.where=t.where||"backlog"}t.project=pj.id}}}
  if(o.day!==undefined){if(o.day==="none"||!o.day){t.due="";t.at="";delete t.aa;if(t.type==="дела"){t.where="backlog";delete t.carry}}
    else if(/^\d{4}-\d\d-\d\d$/.test(o.day)){const d=o.day<dayISO()?dayISO():o.day;dueSync(t,d);
      if(t.type==="работа"&&!["todo","doing","wait"].includes(t.status))t.status="todo";if(d!==dayISO())delete t.carry}}
  if(o.time!==undefined){if(/^\d\d:\d\d$/.test(o.time||"")){t.at=o.time;delete t.aa}else if(!o.time){t.at="";delete t.aa}}
  if(o.push!==undefined){if(o.push===null||o.push===false)delete t.push;else if(+o.push>=0)t.push={before:+o.push}}
  if(o.part!==undefined&&t.project)poPart(t,o.part);
  if(Array.isArray(o.tags)){const ns=o.tags.map((x)=>String(x||"").trim()).filter(Boolean).slice(0,8);
    (Array.isArray(t.tags)?t.tags:[]).forEach((id)=>{const g=tagById(id);if(g&&!g.done)tagSet(t,g,false)});ns.forEach((n)=>{const g=tagMake(n);if(g)tagSet(t,g,true)})}
  if(o.main!==undefined&&!t.done){if(o.main===true)setPick(t,"star",true);else if(o.main===false&&isStar(t))setPick(t,null,true)}}
/* часть проекта по имени: нет такой — создаём (до 5); у проекта без частей первой встаёт «Общее», чтобы остальные задачи не уехали в новую */
function poPart(t,name){const p=S.projects.find((x)=>x.id===t.project);if(!p)return;const nm=String(name||"").trim().slice(0,40);
  if(!nm){if(Array.isArray(p.parts)&&p.parts.length)t.part=p.parts[0].id;return}
  if(!Array.isArray(p.parts)||!p.parts.length)p.parts=[{id:"pt-"+uid(),name:"Общее"}];
  let pt=p.parts.find((x)=>x.name.toLowerCase()===nm.toLowerCase());
  if(!pt){if(p.parts.length>=5)return;pt={id:"pt-"+uid(),name:nm};p.parts.push(pt);logA("часть проекта из чата: "+p.name+" → "+nm)}
  t.part=pt.id}
function poCheck(t,o){t.check=Array.isArray(t.check)?t.check:[];const ix=(a)=>(Array.isArray(a)?a:[]).map(Number).filter((i)=>i>=0&&i<t.check.length);
  ix(o.done).forEach((i)=>{t.check[i].done=true});ix(o.undone).forEach((i)=>{t.check[i].done=false});
  ix(o.remove).sort((a,b)=>b-a).forEach((i)=>t.check.splice(i,1));
  (Array.isArray(o.add)?o.add:[]).forEach((x)=>{const s=String(x||"").trim();if(s)t.check.push({text:s.slice(0,200),done:false})})}
/* что было до правки: копии задач (null — задачи не было) */
function poRemember(rec,id){if(id in rec)return;const t=byId(id);rec[id]=t?JSON.parse(JSON.stringify(t)):null}
function poRevert(ref){const u=(S.plUndo||{})[ref];if(!u||u.back)return 0;let n=0;
  Object.entries(u.tasks).forEach(([id,was])=>{const i=S.tasks.findIndex((x)=>x.id===id);
    if(was===null){if(i>=0){S.tasks.splice(i,1);n++}}
    else if(i>=0){S.tasks[i]=was;n++}else{S.tasks.push(was);n++}});
  u.back=NOW();logA("отменены правки из чата "+ref);return n}
function planOpsApply(d){
  if(!d||!Array.isArray(d.proposals)||!S||!S.day)return;
  const seen=S.planSeen||(S.planSeen={}),undoMap=S.plUndo||(S.plUndo={});let n=0,first=true,last="";
  d.proposals.filter((p)=>p&&p.src==="planner"&&Array.isArray(p.ops)).sort((a,b)=>(a.at||0)-(b.at||0)).forEach((p)=>{
    const rec={},after=[];
    p.ops.forEach((o)=>{if(!o||!o.id||seen[o.id]||!PO_OPS.includes(o.op))return;seen[o.id]=NOW();
      if(first){pushUndo();first=false}
      if(o.op==="revert"){n+=poRevert(String(o.ref||""));return}
      const t=byId(String(o.task||""));if(!t||t.routine||t.tpl)return;
      if(o.op==="delete"&&(t.prog||(t.tm&&t.tm.run)))return;
      poRemember(rec,t.id);S.tasks.filter((k)=>k.link===t.id).forEach((k)=>poRemember(rec,k.id));
      if(o.op==="edit")poEdit(t,o);
      else if(o.op==="check")poCheck(t,o);
      else if(o.op==="done"){if(!t.done)after.push(()=>{markDone(t);if(+o.spent>0)t.spent=+o.spent*60000})}
      else if(o.op==="undone"){if(t.done)reopen(t)}
      else if(o.op==="delete"){S.tasks=S.tasks.filter((x)=>x!==t&&x.link!==t.id)}
      logA("из чата: "+o.op+" "+nmq(t));n++});
    BATCH=true;try{after.forEach((f)=>{try{f()}catch(e){console.error(e)}})}finally{BATCH=false}
    if(Object.keys(rec).length){undoMap[p.id]=Object.assign(undoMap[p.id]||{at:NOW(),tasks:{}},{});Object.entries(rec).forEach(([k,v])=>{if(!(k in undoMap[p.id].tasks))undoMap[p.id].tasks[k]=v});last=p.id}});
  const old=NOW()-7*864e5;Object.keys(undoMap).forEach((k)=>{if((undoMap[k].at||0)<old)delete undoMap[k]});
  if(!n)return;save();render();poNote("Из чата изменено: "+n,last)}
function poNote(text,ref){note(text);const t=document.getElementById("note2");if(!t)return;
  const b=el("button","chipb","Отменить");b.type="button";b.style.marginLeft="10px";
  b.onclick=()=>{if(ref&&poRevert(ref)){save();render();note("Правки из чата отменены")}else undoNow()};t.appendChild(b)}
{const old=planApply;planApply=function(d){old(d);try{planOpsApply(d)}catch(e){console.error(e)}}}
