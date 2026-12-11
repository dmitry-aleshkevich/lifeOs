/* ---------- отметки из Telegram-бота: документ bot-checkins (пишет только бот, приложение читает; формат — INTEGRATION.md п. 0.06) ---------- */
/* 11.12: из бота приходят только кнопки задач (INTEGRATION.md п. 0.06) */
function checkinsApply(d){
  if(!d||!d.days||!S||!S.day)return;
  if(taskEventsApply(d)){save();render()}}
/* задачи: «Готово», «+1 час» и таймер из пушей. Берём события всех дней (приложение могли не открывать), каждое — один раз */
function taskEventsApply(d){
  const seen=S.botSeen||(S.botSeen={});let ch=false;
  const evs=Object.values(d.days).flat().filter((e)=>e&&e.item&&(e.kind==="task"||e.kind==="move")).sort((a,b)=>(a.at||0)-(b.at||0));
  evs.forEach((ev)=>{const t=byId(ev.item),at=+ev.at||0,k=ev.kind+":"+ev.item;if(!t||at<=(seen[k]||0))return;seen[k]=at;ch=true;
    if(ev.kind==="move"){const to=ev.to||{};if(!t.done&&to.day&&to.time){dueSync(t,to.day);t.at=to.time;delete t.aa;logA("перенесено в боте "+nmq(t))}}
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
function planApply(d){
  if(!d||!Array.isArray(d.proposals)||!S||!S.day)return;
  const seen=S.planSeen||(S.planSeen={}),add=[];
  /* 07.12, один раз: план из чата, принятый старой версией (открытая до обновления вкладка), стал весь «важным» — снять, кроме main */
  if(!S.plPickFix&&d.proposals.some((p)=>p&&p.src==="planner")){S.plPickFix=1;let n=0;
    d.proposals.forEach((p)=>{if(p&&p.src==="planner"&&Array.isArray(p.items))p.items.forEach((x)=>{const t=x&&!x.main&&byId(String(x.id));if(t&&t.pick&&!t.pick.star){delete t.pick;n++}})});
    if(n)logA("план из чата: снято важных "+n);save()}
  d.proposals.slice().sort((a,b)=>((b&&b.at)||0)-((a&&a.at)||0)).forEach((p)=>(p&&Array.isArray(p.items)?p.items:[]).forEach((x)=>{
    if(!x||!x.id||!String(x.name||"").trim()||seen[x.id])return;seen[x.id]=NOW();
    if(byId(String(x.id)))return;
    const at=/^\d\d:\d\d$/.test(x.time||"")?x.time:"";
    if(p.src==="planner"){add.push(planItemTask(x,p,at));return}
    /* 4.0: всё из «Плана дня» — важное на сегодня, главное — ★ */
    add.push(task({id:x.id,name:String(x.name).trim(),min:x.min,at},Object.assign({type:"дела",where:"today"},p.day===dayISO()?{pick:{day:p.day,star:!!x.main,at:NOW()}}:{})))}));
  /* память чистим, только когда пункта уже нет в документе: иначе удалённая задача вернулась бы через 30 дней (08.12) */
  const live=new Set();d.proposals.forEach((p)=>(p&&Array.isArray(p.items)?p.items:[]).forEach((x)=>{if(x&&x.id)live.add(x.id)}));
  const old=NOW()-30*864e5;let ch=add.length>0;Object.keys(seen).forEach((k)=>{if(seen[k]<old&&!live.has(k)){delete seen[k];ch=true}});
  if(add.length){/* свежий план — сверху, главное дело первым */
    const top=Math.min(0,...S.tasks.map((t)=>t.ord||0))-add.length;add.forEach((t,i)=>{t.ord=top+i});S.tasks.unshift(...add);
    logA("план из бота: "+add.length)}
  if(ch){save();render()}
  if(add.length)note((d.proposals.some((p)=>p&&p.src==="planner")?"План из чата добавлен: ":"План из бота добавлен: ")+add.length)}
/* чат-планировщик (src:"planner", INTEGRATION.md п. 6.1): свой день (day), Работа или Дела, пуш до начала; важным становится только main */
function planItemTask(x,p,at){const today=dayISO(),dd=/^\d{4}-\d\d-\d\d$/.test(x.day||"")?x.day:p.day,day=!dd||dd<today?today:dd,work=x.type==="работа";
  const t=task({id:x.id,name:String(x.name).trim(),min:x.min,at},work?{type:"работа",status:"todo",where:""}:{type:"дела",where:"today"});
  if(work)t.due=day;else dueSync(t,day);
  if(x.push!==undefined&&x.push!==null&&at&&+x.push>=0)t.push={before:+x.push};
  if(x.main&&day===today)t.pick={day,star:true,at:NOW()};
  if(x.note)t.desc=String(x.note);
  return t}
async function checkinsInit(){
  try{const db=await window.claude?.use("db");if(!db)return;
    const watch=(id,apply)=>db.collection().doc(id).onSnapshot((snap)=>{if(snap&&snap.exists)try{apply(snap.data())}catch{}});
    watch("bot-checkins",checkinsApply);watch("bot-plan-proposals",planApply);watch("bot-inbox",aiInboxApply)}catch{}}
if(window.claude)setTimeout(checkinsInit,0);
