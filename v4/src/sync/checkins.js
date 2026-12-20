/* ---------- отметки из Telegram-бота: документ bot-checkins (пишет только бот, приложение читает; формат — INTEGRATION.md п. 0.06) ---------- */
/* 11.12: из бота приходят только кнопки задач (INTEGRATION.md п. 0.06) */
function checkinsApply(d){
  if(!d||!d.days||!S||!S.day)return;
  const a=taskEventsApply(d),b=focusEventApply(d.focus);if(a||b){save();render()}}
/* 12.12 (INTEGRATION п. 0.16): фокус включили, выключили или переставили в Mini App */
function focusEventApply(f){
  if(!f||!(+f.at>0))return false;const seen=S.botSeen||(S.botSeen={});if(+f.at<=(seen.focus||0))return false;seen.focus=+f.at;
  F.on=!!f.on;if(f.preset&&PRESETS.some((p)=>p[0]===f.preset))F.preset=f.preset;
  if(f.ids&&typeof f.ids==="object")["дела","работа"].forEach((k)=>{if(Array.isArray(f.ids[k]))F.ids[k]=f.ids[k].map(String).filter((id)=>byId(id))});
  F.day=dayISO();saveF();logA("фокус из Telegram: "+(F.on?"вкл":"выкл"));return true}
/* «Применить» агента в Mini App (документ bot-ops): каждый набор один раз, без второго вопроса */
function opsApply(d){
  if(!d||!Array.isArray(d.items)||!S)return;const seen=S.opsSeen||(S.opsSeen={});
  const fresh=d.items.filter((x)=>x&&x.id&&Array.isArray(x.ops)&&!seen[x.id]).sort((a,b)=>(a.at||0)-(b.at||0));
  if(!fresh.length)return;
  fresh.forEach((x)=>{seen[x.id]=+x.at||NOW();try{aiApply(x.ops)}catch(e){console.error(e)}});
  const live=new Set(d.items.map((x)=>x&&x.id));Object.keys(seen).forEach((k)=>{if(!live.has(k)&&seen[k]<NOW()-7*864e5)delete seen[k]});
  save();note("Из Telegram применено: "+fresh.length)}
/* задачи: «Готово», «+1 час» и таймер из пушей. Берём события всех дней (приложение могли не открывать), каждое — один раз */
function taskEventsApply(d){
  const seen=S.botSeen||(S.botSeen={});let ch=false;
  const evs=Object.values(d.days).flat().filter((e)=>e&&e.item&&(e.kind==="task"||e.kind==="move")).sort((a,b)=>(a.at||0)-(b.at||0));
  evs.forEach((ev)=>{const t=byId(ev.item),at=+ev.at||0,k=ev.kind+":"+ev.item;if(!t||at<=(seen[k]||0))return;seen[k]=at;ch=true;
    if(ev.kind==="move"){const to=ev.to||{};if(!t.done&&to.day){dueSync(t,to.day);if(to.time){t.at=to.time;delete t.aa}logA("перенесено в боте "+nmq(t))}}
    else if(ev.done&&!t.done){markDone(t);if(ev.spent>0)t.spent=ev.spent;logA("отмечено в боте "+nmq(t))}});
  Object.entries(d.taskRuns||{}).filter(([,r])=>r&&r.at).sort((a,b)=>a[1].at-b[1].at).forEach(([id,r])=>{const t=byId(id),k="run:"+id;
    if(!t||t.done||r.at<=Math.max(seen[k]||0,t.tm&&t.tm.at||0))return;seen[k]=+r.at;timerApply(t,r);ch=true});
  /* память чистим, только когда события уже нет в документе: иначе старое «перенести» сработало бы второй раз (08.12) */
  const live=new Set(evs.map((e)=>e.kind+":"+e.item));Object.keys(d.taskRuns||{}).forEach((id)=>live.add("run:"+id));
  const old=NOW()-9*864e5;Object.keys(seen).forEach((k)=>{if(seen[k]<old&&!live.has(k))delete seen[k]});
  return ch}
/* поставить задаче таймер, присланный ботом; остальные бегущие ставятся на паузу */
function timerApply(t,r){const at=+r.at||0;
  S.tasks.forEach((x)=>{if(x!==t&&x.tm&&x.tm.run){pauseT(x);x.tm.at=at}});
  const end=+r.endsAt||0,from=+r.startedAt||at,p=+r.pausedAt||0;
  if(p){if(t.tm&&t.tm.run)pauseT(t);t.acc=p-from;t.tm={run:false,sw:!end,end:end||from,left:(end||from)-p,seg:from,rang:!!end&&end<=p}}
  else if(!t.tm){t.acc=0;t.tm={run:true,sw:!end,end:end||from,left:0,seg:from,rang:!!end&&end<=NOW()}}
  else{const m=t.tm;if(!m.run){m.run=true;m.seg=NOW();if(m.sw)m.end=NOW()+m.left}
    if(end&&!m.sw){m.end=end;m.rang=end<=NOW()}}
  t.tm.at=at;logA("таймер из бота "+nmq(t))}
/* «План дня» из бота (bot-plan-proposals, формат — INTEGRATION.md п. 6): принятые пункты становятся задачами в «Сегодня», каждый один раз */
function planApply(d){planItems(d);try{planOpsApply(d)}catch(e){console.error(e)}}   /* пункты плана, потом правки из чата-планировщика */
function planItems(d){
  if(!d||!Array.isArray(d.proposals)||!S||!S.day)return;
  const seen=S.planSeen||(S.planSeen={}),add=[],mine=[];
  /* 07.12, один раз: план из чата, принятый старой версией (открытая до обновления вкладка), стал весь «важным» — снять, кроме main */
  if(!S.plPickFix&&d.proposals.some((p)=>p&&p.src==="planner")){S.plPickFix=1;let n=0;
    d.proposals.forEach((p)=>{if(p&&p.src==="planner"&&Array.isArray(p.items))p.items.forEach((x)=>{const t=x&&!x.main&&byId(String(x.id));if(t&&t.pick&&!t.pick.star){delete t.pick;n++}})});
    if(n)logA("план из чата: снято важных "+n);save()}
  const made=planProjects(d,seen);
  d.proposals.slice().sort((a,b)=>((b&&b.at)||0)-((a&&a.at)||0)).forEach((p)=>(p&&Array.isArray(p.items)?p.items:[]).forEach((x)=>{
    if(!x||!x.id||!String(x.name||"").trim()||seen[x.id])return;seen[x.id]=NOW();
    if(byId(String(x.id)))return;
    const at=/^\d\d:\d\d$/.test(x.time||"")?x.time:"";
    if(p.src==="planner"){const t=planItemTask(x,p,at);add.push(t);mine.push(t);return}
    /* 4.0: всё из «Плана дня» — важное на сегодня, главное — ★ */
    add.push(task({id:x.id,name:String(x.name).trim(),min:x.min,at},Object.assign({type:"дела",where:"today"},p.day===dayISO()?{pick:{day:p.day,star:!!x.main,at:NOW()}}:{})))}));
  /* память чистим, только когда пункта уже нет в документе: иначе удалённая задача вернулась бы через 30 дней (08.12) */
  const live=new Set();d.proposals.forEach((p)=>["items","projects","ops"].forEach((k)=>(p&&Array.isArray(p[k])?p[k]:[]).forEach((x)=>{if(x&&x.id)live.add(x.id)})));
  const old=NOW()-30*864e5;let ch=add.length>0||made>0;Object.keys(seen).forEach((k)=>{if(seen[k]<old&&!live.has(k)){delete seen[k];ch=true}});
  if(add.length){/* свежий план — сверху, главное дело первым */
    const top=Math.min(0,...S.tasks.map((t)=>t.ord||0))-add.length;add.forEach((t,i)=>{t.ord=top+i});S.tasks.unshift(...add);if(HOME_DAY())planLane(mine);
    logA("план из бота: "+add.length)}
  if(ch){save();render()}
  if(add.length)note((d.proposals.some((p)=>p&&p.src==="planner")?"План из чата добавлен: ":"План из бота добавлен: ")+add.length+(made?" · проектов: "+made:""));
  else if(made)note("Из чата добавлено проектов: "+made)}
/* 20.12 (п. 149): порядок пунктов плана — порядок в ленте дня; звёздочек на сегодня не больше трёх, первая из них — «то самое» главное дня */
function planLane(l){const day=dayISO(),td=l.filter((t)=>dlOnDay(t,day));let st=td.filter(isMain);const x=mainToday().length-PICK_GOAL;
  if(x>0){st.slice(-x).forEach((t)=>{delete t.pick;delete t.prio});st=st.slice(0,-x)}
  const had=S.tasks.some((t)=>!td.includes(t)&&isStar(t,day));st.forEach((t,i)=>{if(t.pick)t.pick.star=!had&&!i});lnReorder(td.filter((t)=>!t.at).map((t)=>t.id))}
/* 12.12 (INTEGRATION.md п. 6.1): чат-планировщик создаёт проекты — projects[{id,name,type,price}]; тёзку того же раздела не дублируем */
const planProjFind=(ref,type)=>{const r=String(ref||"").trim().toLowerCase();if(!r)return null;
  return (S.projects||[]).find((p)=>p.id===ref)||(S.projects||[]).find((p)=>(p.type||"дела")===type&&String(p.name).trim().toLowerCase()===r)||null};
function planProjects(d,seen){const cols=["blue","orange","violet","green","yellow","gray"];let n=0;
  d.proposals.forEach((p)=>{if(!p||p.src!=="planner"||!Array.isArray(p.projects))return;p.projects.forEach((x)=>{
    const name=String(x&&x.name||"").trim().slice(0,40);if(!x||!x.id||!name||seen[x.id])return;seen[x.id]=NOW();
    const type=x.type==="работа"?"работа":"дела";if(!Array.isArray(S.projects))S.projects=[];
    if(planProjFind(String(x.id),type)||planProjFind(name,type))return;
    const np={id:String(x.id),name,color:cols.includes(x.color)?x.color:cols[S.projects.length%cols.length],type};
    if(x.price!==undefined&&x.price!==null&&x.price!=="")np.price=String(x.price).slice(0,20);
    if(Array.isArray(x.parts)){const ps=x.parts.map((n)=>String(n||"").trim().slice(0,40)).filter(Boolean).slice(0,5);if(ps.length>1)np.parts=ps.map((n)=>({id:"pt-"+uid(),name:n}))}   /* 12.12 (п. 78): части сразу */
    S.projects.push(np);n++;logA("проект из чата: "+name)})});
  /* 14.12 (п. 104): проект из op proj с create — до задач того же предложения, чтобы они легли в него */
  d.proposals.forEach((p)=>{if(!p||p.src!=="planner"||!Array.isArray(p.ops))return;p.ops.forEach((o)=>{if(o&&o.op==="proj"&&o.create&&o.id&&!seen[o.id]){const k=(S.projects||[]).length;piFind(o);if((S.projects||[]).length>k)n++}})});
  return n}
/* чат-планировщик (src:"planner", INTEGRATION.md п. 6.1): свой день (day), Работа или Дела, пуш до начала; важным становится только main */
function planItemTask(x,p,at){const today=dayISO(),dd=/^\d{4}-\d\d-\d\d$/.test(x.day||"")?x.day:p.day,day=!dd||dd<today?today:dd,work=x.type==="работа";
  const pj=planProjFind(x.project,work?"работа":"дела"),none=x.day==="none"&&!at;   /* "none" — без даты: в проект или на склад */
  const t=task({id:x.id,name:String(x.name).trim(),min:x.min,at},work?{type:"работа",status:none&&pj?"":"todo",where:""}:{type:"дела",where:none?"backlog":"today"});
  if(pj)t.project=pj.id;
  if(!none){if(work)t.due=day;else dueSync(t,day)}
  if(x.push!==undefined&&x.push!==null&&at&&+x.push>=0)t.push={before:+x.push};
  if(/^\d\d:\d\d$/.test(x.till||""))t.till=x.till;else if(x.fix===true&&at)t.fix=true;   /* 20.12 (п. 149): «успеть до» и «ровно» */
  if(x.main&&!none&&day===today)t.pick={day,star:true,at:NOW()};
  if(x.note)t.desc=String(x.note);
  if(x.prio==="hi"||x.prio==="lo")t.prio=x.prio;else if(x.main&&!t.pick&&HOME_DAY())t.prio="hi";   /* 20.12: главное можно отметить и на другой день */
  /* 17.12 (п. 133): «посмотреть материал» — файлы и чат; такая рабочая задача сразу «В работу» */
  {const f=piFiles(x.files!==undefined?x.files:[]),c=piChatUrl(x.chat);if(f.length)t.files=f;if(c)t.chat=c;if(x.look||f.length){t.look=1;if(work)t.status="todo"}}
  return t}
async function checkinsInit(){
  try{const db=await window.claude?.use("db");if(!db)return;
    const watch=(id,apply)=>db.collection().doc(id).onSnapshot((snap)=>{if(snap&&snap.exists)try{apply(snap.data())}catch{}});
    watch("bot-checkins",checkinsApply);watch("bot-plan-proposals",planApply);watch("bot-inbox",aiInboxApply);watch("bot-ops",opsApply)}catch{}}
if(window.claude)setTimeout(checkinsInit,0);
