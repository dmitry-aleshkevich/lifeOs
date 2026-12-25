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
  if(t.pick&&t.pick.day&&t.pick.day>=dayISO()){o.pick=t.pick.star?"star":"imp";o.pickDay=t.pick.day}   /* 13.12: тройка и на будущие дни */
  if(Number.isFinite(t.ord))o.ord=t.ord;if(t.focus)o.focus=true;
  if(t.desc)o.note=String(t.desc).slice(0,400);
  if(Array.isArray(t.check)&&t.check.length)o.check=t.check.map((c)=>({text:String(c.text||"").slice(0,100),done:!!c.done}));
  if(t.done){o.doneDay=t.doneAt?dayOf(t.doneAt):"";o.spent=pvMin(t.spent)}
  else if(t.acc)o.spent=pvMin(t.acc);
  if(t.files&&t.files.length)o.files=t.files;if(t.look)o.look=true;
  if(t.push)o.push=+t.push.before||0;
  if(lvFixed(t))o.fix=true;if(t.till)o.till=t.till;if(t.moved)o.moved=+t.moved;   /* 20.12 (п. 149) */
  /* 12.12 (п. 78): часть проекта (сектор) и временные теги — именами */
  {const parts=t.project?projParts(t.project):null;if(parts)o.part=(parts.find((x)=>x.id===partOf(t,parts))||{}).name||""}
  {const gs=tagsOf(t);if(gs.length)o.tags=gs.map((g)=>g.name)}
  return o}
/* сегодняшняя лента: когда вечер, очередь и что не влезает */
function pvLane(){const c=lnCalc();if(!bkOn())return {evening:lnTm(c.end),order:lnOrder(c),over:c.over.map((o)=>o.x.id)};
  /* 25.12 (п. 175): день из блоков — чат видит дела по порядку (блок раскрыт), а сами блоки — в blocks */
  const over=[...new Set(c.over.flatMap((o)=>bkRowIds({x:o.x})))];
  return {evening:lnTm(c.end),order:[...new Set([...c.rows.filter((r)=>r.x).flatMap(bkRowIds),...over])],over,blocks:bkView()}}
function plannerView(now){
  const from=addDays(dayISO(),-PV_DAYS);
  const want=(t)=>(t.type==="дела"||t.type==="работа")&&!t.archived&&!t.routine&&!t.tpl&&!t.tplVer&&
    (!t.done||(t.doneAt&&dayOf(t.doneAt)>=from));
  const rt=(k)=>rItems(k).map((t)=>({name:String(t.name||"").slice(0,80),min:t.min||0,done:!!t.done,spent:pvMin(t.done?t.spent:t.acc)}));
  const days={};Object.keys(S.days||{}).filter((d)=>d>=from).sort().forEach((d)=>{const x=S.days[d]||{};
    days[d]={closed:!!x.closed,auto:!!x.auto,best:x.best||"",picked:(x.all||{}).picked||0,pickDone:(x.all||{}).done||0,rt:x.rt||null}});
  return{schema:1,updatedAt:now,day:dayISO(),
    tasks:S.tasks.filter(want).slice(0,800).map(pvTask),
    projects:(S.projects||[]).filter((p)=>p&&p.id&&p.name).map((p)=>({id:p.id,name:String(p.name).slice(0,60),type:p.type||"дела",price:p.price||"",archived:!!p.archived,...(Array.isArray(p.parts)&&p.parts.length?{parts:p.parts.map((x)=>x.name)}:{}),...(p.info?{info:piView(p)}:{})})),
    tags:tagAll().filter((g)=>!g.done).map((g)=>g.name),
    cols:(S.cols||[]).map((c)=>({id:c.id,name:c.name})),
    habits:(S.habits||[]).filter((h)=>habitWaits(h,dayISO())&&!habitSoon(h)).map((h)=>({name:String(h.name||"").slice(0,80),at:h.at,min:h.min||15})),   /* 22.12 (п. 159): ещё встанут сегодня за час до своего времени */
    lane:pvLane(),
    pencil:pencilAll().slice(0,100).map((x)=>({id:x.id,text:x.text,at:x.at})),
    routines:{morning:rt("morning"),evening:rt("evening")},days}}

/* рутины прошедшего дня — в историю до того, как dayRoll их обнулит */
function pvRoutineRecord(iso){if(!iso||!S)return;S.days=S.days||{};const d=S.days[iso]=S.days[iso]||{};
  const r=(k)=>rItems(k).map((t)=>({name:String(t.name||"").slice(0,60),done:!!t.done,spent:pvMin(t.done?t.spent:t.acc)}));
  d.rt={morning:r("morning"),evening:r("evening")}}

/* --- правки из чата --- */
const PO_OPS=["proj","edit","done","undone","delete","check","revert","pick","order","step","unstep","focus","start","day","pencil"];
/* 13.12 (задание планировщика, п. 0–6): тройка на любую дату, закрыть день и «лучшее», порядок задач, шаги, фокус и таймер, карандаш.
   Всё отменяется так же: Cmd+Z, «Отменить» на плашке или revert из чата (дни и карандаш — тоже, rec.extra) */
const poDay=(x)=>/^\d{4}-\d\d-\d\d$/.test(String(x||""))?String(x):"";
/* порядок: задачи из списка встают в этом порядке на те же места (ord и место в массиве), остальные не двигаются */
function poOrder(ids){const ts=ids.map((id)=>byId(String(id))).filter((t,i,a)=>t&&a.indexOf(t)===i);if(ts.length<2)return 0;
  const ords=ts.map((t,i)=>Number.isFinite(t.ord)?t.ord:S.tasks.indexOf(t)).sort((a,b)=>a-b),pos=ts.map((t)=>S.tasks.indexOf(t)).sort((a,b)=>a-b);
  ts.forEach((t,i)=>{t.ord=ords[i]});pos.forEach((p,i)=>{S.tasks[p]=ts[i]});lnReorder(ts.map((t)=>t.id));return ts.length}
/* новый шаг задачи: после последнего шага (или после after), длительность и время — как скажут */
function poStep(par,o){const nm=String(o.name||"").trim().slice(0,200);if(!nm)return null;
  if(!par.box&&!hasKids(par))par.box=1;
  const k=task({name:nm,min:+o.min>0?Math.round(+o.min):0,at:/^\d\d:\d\d$/.test(o.time||"")?o.time:""},{type:par.type,where:par.where,due:par.due||"",project:par.project||"",status:par.type==="работа"?(par.status||"todo"):"",link:par.id,rel:"post"});
  const kids=kidsOf(par),aft=o.after?byId(String(o.after)):null,ref=aft&&aft.link===par.id?aft:kids[kids.length-1]||par;
  S.tasks.splice(S.tasks.indexOf(ref)+1,0,k);return k}
/* вынести шаг в отдельную задачу: остаётся рядом с бывшей задачей, тот же раздел и проект */
function poUnstep(t){const par=byId(t.link);t.link="";t.rel="";delete t.aa;
  if(par&&!hasKids(par))delete par.box;return true}
function poFocus(t,on){if(t.done)return;if(on===false){delete t.focus;if(t.type==="работа"&&t.status==="doing")t.status="todo";return}
  if(t.type==="работа")t.status="doing";else{t.where="today";t.focus=true;if(t.due&&t.due!==dayISO())t.due=dayISO()}}
function poEdit(t,o){
  if(typeof o.name==="string"&&o.name.trim())t.name=o.name.trim().slice(0,200);
  if(o.min!==undefined&&+o.min>=0)t.min=Math.round(+o.min);
  if(o.files!==undefined){const f=piFiles(o.files||[]);if(f.length)t.files=f;else delete t.files}
  if(o.chat!==undefined){const c=piChatUrl(o.chat);if(c)t.chat=c;else delete t.chat}
  if(o.prio!==undefined)if(o.prio==="hi"||o.prio==="lo")t.prio=o.prio;else delete t.prio;
  if(o.note!==undefined){if(o.note)t.desc=String(o.note);else delete t.desc}
  if(o.project!==undefined){if(!o.project)t.project="";else{const pj=planProjFind(o.project,t.type)||planProjFind(o.project,t.type==="дела"?"работа":"дела");
    if(pj){if(pj.type&&pj.type!==t.type){t.type=pj.type;if(pj.type==="работа"){t.status=t.status||"todo";delete t.col}else t.where=t.where||"backlog"}t.project=pj.id}}}
  if(o.day!==undefined){if(o.day==="none"||!o.day){t.due="";t.at="";delete t.aa;if(t.type==="дела"){t.where="backlog";delete t.carry}}
    else if(/^\d{4}-\d\d-\d\d$/.test(o.day)){const d=o.day<dayISO()?dayISO():o.day;dueSync(t,d);
      if(t.type==="работа"&&!["todo","doing","wait"].includes(t.status))t.status="todo";if(d!==dayISO())delete t.carry}}
  if(o.time!==undefined){if(/^\d\d:\d\d$/.test(o.time||"")){t.at=o.time;delete t.aa}else if(!o.time){t.at="";delete t.aa}}
  /* 20.12 (п. 149): «успеть до» и «ровно» */
  if(o.till!==undefined){if(/^\d\d:\d\d$/.test(o.till||"")){t.till=o.till;delete t.fix;if(o.time===undefined){t.at="";delete t.aa}}else delete t.till}
  if(o.fix!==undefined){if(o.fix===true){t.fix=true;delete t.till}else if(dlFixed(t))t.fix=false;else delete t.fix}
  if(o.push!==undefined){if(o.push===null||o.push===false)delete t.push;else if(+o.push>=0)t.push={before:+o.push}}
  if(o.part!==undefined&&t.project)poPart(t,o.part);
  if(Array.isArray(o.tags)){const ns=o.tags.map((x)=>String(x||"").trim()).filter(Boolean).slice(0,8);
    (Array.isArray(t.tags)?t.tags:[]).forEach((id)=>{const g=tagById(id);if(g&&!g.done)tagSet(t,g,false)});ns.forEach((n)=>{const g=tagMake(n);if(g)tagSet(t,g,true)})}
  if(o.main!==undefined&&!t.done){if(HOME_DAY())setMain(t,o.main===true,true);else if(o.main===true)setPick(t,"star",true);else if(o.main===false&&isStar(t))setPick(t,null,true)}}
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
  const x=u.extra||{};
  if(x.days)Object.entries(x.days).forEach(([d,v])=>{S.days=S.days||{};if(v===null)delete S.days[d];else S.days[d]=v;n++});
  if("pencil" in x){S.pencil=x.pencil;n++}
  if(x.proj)Object.entries(x.proj).forEach(([id,v])=>{const p=piProj(id);if(!p)return;if(v===null)delete p.info;else p.info=v;n++});
  if(x.close){if(x.close.v===null)delete S.day.close;else S.day.close=x.close.v}
  u.back=NOW();logA("отменены правки из чата "+ref);return n}
function planOpsApply(d){
  if(!d||!Array.isArray(d.proposals)||!S||!S.day)return;
  const seen=S.planSeen||(S.planSeen={}),undoMap=S.plUndo||(S.plUndo={});let n=0,first=true,last="";
  d.proposals.filter((p)=>p&&p.src==="planner"&&Array.isArray(p.ops)).sort((a,b)=>(a.at||0)-(b.at||0)).forEach((p)=>{
    const rec={},after=[];
    const extra={};
    p.ops.forEach((o)=>{if(!o||!o.id||seen[o.id]||!PO_OPS.includes(o.op))return;seen[o.id]=NOW();
      if(first){pushUndo();first=false}
      if(o.op==="revert"){n+=poRevert(String(o.ref||""));return}
      /* без одной задачи: день, карандаш, порядок */
      if(o.op==="day"){const d=poDay(o.date)||dayISO();S.days=S.days||{};extra.days=extra.days||{};if(!(d in extra.days))extra.days[d]=S.days[d]?JSON.parse(JSON.stringify(S.days[d])):null;
        const x=S.days[d]=S.days[d]||{};if(typeof o.best==="string")x.best=o.best.trim().slice(0,300);
        if(o.close===true&&!x.closed){x.closed=NOW();if(d===dayISO()){extra.close=extra.close||{v:S.day.close?JSON.parse(JSON.stringify(S.day.close)):null};S.day.close=Object.assign({},S.day.close||{},{done:NOW(),k:"sum",run:false})}}
        logA("из чата: день "+d+(o.close?" закрыт":"")+(o.best?" · лучшее":""));n++;return}
      if(o.op==="pencil"){if(!("pencil" in extra))extra.pencil=JSON.parse(JSON.stringify(pencilAll()));
        if(o.text)pencilAdd(o.text,"planner");else if(o.pencil&&o.remove)S.pencil=pencilAll().filter((x)=>x.id!==String(o.pencil));
        logA("из чата: карандаш");n++;return}
      if(o.op==="proj"){const pj=piFind(o);if(!pj)return;extra.proj=extra.proj||{};if(!(pj.id in extra.proj))extra.proj[pj.id]=pj.info?JSON.parse(JSON.stringify(pj.info)):null;
        piApply(pj,o);logA("из чата: проект "+pj.name);n++;return}   /* 14.12 (п. 104): страница проекта из чата проекта */
      if(o.op==="order"){const ids=(Array.isArray(o.tasks)?o.tasks:[]).map(String).slice(0,60);ids.forEach((id)=>{if(byId(id))poRemember(rec,id)});if(poOrder(ids)){logA("из чата: порядок "+ids.length);n++}return}
      const t=byId(String(o.task||""));if(!t||t.routine||t.tpl)return;
      if(o.op==="delete"&&(t.prog||(t.tm&&t.tm.run)))return;
      poRemember(rec,t.id);S.tasks.filter((k)=>k.link===t.id).forEach((k)=>poRemember(rec,k.id));
      if(o.op==="edit")poEdit(t,o);
      else if(o.op==="pick"){const d=poDay(o.date)||dayISO();if(d<dayISO())return;S.tasks.filter((x)=>isPick(x,d)).forEach((x)=>poRemember(rec,x.id));setPick(t,o.pick==="star"||o.pick==="imp"?o.pick:null,true,d)}
      else if(o.op==="step"){if(t.link)return;const k=poStep(t,o);if(!k)return;rec[k.id]=null}
      else if(o.op==="unstep"){if(!t.link)return;poRemember(rec,t.link);poUnstep(t);if(o.day!==undefined||o.time!==undefined)poEdit(t,{day:o.day,time:o.time})}
      else if(o.op==="focus")poFocus(t,o.on);
      else if(o.op==="start"){if(!t.done&&!(t.tm&&t.tm.run)&&NOW()-(+p.at||0)<3*36e5)after.push(()=>startT(t))}   /* старое предложение таймер не запускает */
      else if(o.op==="check")poCheck(t,o);
      else if(o.op==="done"){if(!t.done)after.push(()=>{markDone(t);if(+o.spent>0)t.spent=+o.spent*60000})}
      else if(o.op==="undone"){if(t.done)reopen(t)}
      else if(o.op==="delete"){S.tasks=S.tasks.filter((x)=>x!==t&&x.link!==t.id)}
      logA("из чата: "+o.op+" "+nmq(t));n++});
    BATCH=true;try{after.forEach((f)=>{try{f()}catch(e){console.error(e)}})}finally{BATCH=false}
    if(Object.keys(rec).length||Object.keys(extra).length){const u=undoMap[p.id]=undoMap[p.id]||{at:NOW(),tasks:{}};Object.entries(rec).forEach(([k,v])=>{if(!(k in u.tasks))u.tasks[k]=v});
      if(Object.keys(extra).length){u.extra=u.extra||{};if(extra.days){u.extra.days=u.extra.days||{};Object.entries(extra.days).forEach(([d,v])=>{if(!(d in u.extra.days))u.extra.days[d]=v})}
        if("pencil" in extra&&!("pencil" in u.extra))u.extra.pencil=extra.pencil;if(extra.close&&!u.extra.close)u.extra.close=extra.close;
        if(extra.proj){u.extra.proj=u.extra.proj||{};Object.entries(extra.proj).forEach(([k,v])=>{if(!(k in u.extra.proj))u.extra.proj[k]=v})}}
      last=p.id}});
  const old=NOW()-7*864e5;Object.keys(undoMap).forEach((k)=>{if((undoMap[k].at||0)<old)delete undoMap[k]});
  if(!n)return;save();render();poNote("Из чата изменено: "+n,last)}
function poNote(text,ref){note(text);const t=document.getElementById("note2");if(!t)return;
  const b=el("button","chipb","Отменить");b.type="button";b.style.marginLeft="10px";
  b.onclick=()=>{if(ref&&poRevert(ref)){save();render();note("Правки из чата отменены")}else undoNow()};t.appendChild(b)}
