/* ---------- журнал времени (для «Итогов») и сон ---------- */
function logT(t,ms){if(!S.log)S.log=[];S.log.push({d:dayISO(),ms:Math.max(0,Math.round(ms)),p:t.routine?"_routine":(t.project||""),f:0});if(S.log.length>800)S.log.splice(0,S.log.length-800)}
function logDone(t){if(!S.log)S.log=[];S.log.push({d:dayISO(),ms:0,p:t.routine?"_routine":(t.project||""),f:1})}
const habitApplies=(h,iso)=>h.daily?!!dailyText(iso,h.daily):!h.days||!h.days.length||h.days.includes(fromISO(iso).getDay());
const habitDone=(hid,iso)=>((S.habitLog||{})[iso]||[]).includes(hid);
/* ближайший день после iso, когда привычка выполняется по расписанию ("" — нет) */
const habitNext=(h,iso)=>{for(let i=1;i<=7;i++){const d=addDays(iso,i);if(habitApplies(h,d))return d}return ""};
/* слот дня закрыт: отметкой в этот день или в один из невыполняемых дней после него, до следующего запланированного (можно «догнать» в субботу) */
function habitHit(h,iso){if(habitDone(h.id,iso))return true;if(h.daily||!h.days||!h.days.length)return false;
  const nx=habitNext(h,iso);for(let d=addDays(iso,1);nx&&d<nx;d=addDays(d,1))if(habitDone(h.id,d))return true;return false}
/* «не считать»: день не ломает серию и не считается пропуском (INTEGRATION.md п. 0.12) */
const habitSkipped=(hid,iso)=>((S.habitSkip||{})[iso]||[]).includes(hid);
/* когда отметку или «не считать» поставили в последний раз: бот-ответ применяется, только если он новее (S.habitAt) */
function habitStamp(hid,iso){S.habitAt=S.habitAt||{};S.habitAt[iso+"|"+hid]=NOW()}
function setHabit(hid,iso,on){S.habitLog=S.habitLog||{};const a=new Set(S.habitLog[iso]||[]);on?a.add(hid):a.delete(hid);if(a.size)S.habitLog[iso]=[...a];else delete S.habitLog[iso];habitStamp(hid,iso);
  const t=S.tasks&&S.tasks.find((x)=>x.habit===hid&&x.hday===iso);if(t&&!!t.done!==!!on){t.done=!!on;t.doneAt=on?NOW():0}
  habitCheer(hid,iso,on)}   /* задача привычки на этот день — в ту же сторону */
/* 12.12 (OPEN п. 57): поздравление за серию теперь считает приложение (раньше ставил бот). Отметка сегодня или вчера,
   серия дошла до 3, 7, 14, 21, 30, 60, 100 дней → плашка «Серия» на Главной (S.habitCheer). Сняли отметку — плашка уходит */
const CHEER_DAYS=[3,7,14,21,30,60,100];
function habitCheer(hid,iso,on){const k=hid+":"+iso,today=dayISO();
  if(!on){if(S.habitCheer&&S.habitCheer[k]){delete S.habitCheer[k]}return}
  if(iso!==today&&iso!==addDays(today,-1))return;const h=(S.habits||[]).find((x)=>x.id===hid);if(!h)return;
  const n=habitRun(h,iso,false);if(CHEER_DAYS.includes(n)){S.habitCheer=S.habitCheer||{};S.habitCheer[k]={id:hid,day:iso,n}}}
function setSkip(hid,iso,on){S.habitSkip=S.habitSkip||{};const a=new Set(S.habitSkip[iso]||[]);on?a.add(hid):a.delete(hid);if(a.size)S.habitSkip[iso]=[...a];else delete S.habitSkip[iso];habitStamp(hid,iso)}
function autoHabit(kind,iso){const h=(S.habits||[]).find((x)=>x.auto===kind);if(h)setHabit(h.id,iso,true)}
/* подряд назад от дня iso: miss=false — выполненные (пропуск разрывает), miss=true — пропуски (выполненное разрывает); «не считать» пропускается */
/* первый день, где у привычки есть хоть какая-то отметка: пропуски считаются только с него, иначе новая привычка «пропущена» все 400 дней */
function habitSince(hid){let f="";const take=(k)=>{if(k&&(!f||k<f))f=k};
  Object.entries(S.habitLog||{}).forEach(([k,a])=>{if((a||[]).includes(hid))take(k)});
  Object.entries(S.habitSkip||{}).forEach(([k,a])=>{if((a||[]).includes(hid))take(k)});
  Object.keys(S.habitAt||{}).forEach((k)=>{if(k.endsWith("|"+hid))take(k.slice(0,-(hid.length+1)))});
  return f}
function habitRun(h,iso,miss){const s0=habitSince(h.id),since=miss?(s0&&s0<iso?s0:iso):"";let n=0;
  for(let i=0;i<400;i++){if(miss&&iso<since)break;if(habitApplies(h,iso)&&!habitSkipped(h.id,iso)){const dn=habitHit(h,iso);if(dn===miss)break;n++}iso=addDays(iso,-1)}return n}
/* серия: последний запланированный слот, если он ещё открыт (можно догнать), не считается, пока его не закрыли */
function streakOf(h){const t=dayISO();let p=t;for(let i=0;i<7&&!habitApplies(h,p);i++)p=addDays(p,-1);
  const open=!habitHit(h,p)&&!habitSkipped(h.id,p)&&habitNext(h,p)>t;return habitRun(h,open?addDays(p,-1):p,false)}
function bedMark(){const d=new Date(NOW()),m=d.getHours()*60+d.getMinutes();S.bedAt=NOW();if(m>=18*60||m<=165)autoHabit("sleep",dayISO())}
function wakeMark(){const d=new Date(NOW()),m=d.getHours()*60+d.getMinutes();
  if(m>=4*60&&m<=(typeof wakeMin==="function"?wakeMin():600)+15)autoHabit("wake",dayISO());
  if(S.bedAt&&NOW()-S.bedAt<20*36e5){S.sleep=S.sleep||{};S.sleep[dayOf(S.bedAt)]={bed:S.bedAt,wake:NOW()}}S.bedAt=0}

/* утренняя и вечерняя рутина — привычки, которые отмечаются сами, когда все пункты рутины за сегодня сделаны */
/* 10.12, Дмитрий: проекты дел — Дом, Рост, Нужно делать, Склад; остальные дела-проекты скрыты (не удалены);
   всё из бывшей колонки «Нужно делать» и своих колонок без проекта — в проект «Нужно делать» */
function kbProjects6(){const want=[["Дом","green"],["Рост","violet"],["Нужно делать","gray"],["Склад","yellow"]],ids={};
  want.forEach(([n,c])=>{let p=S.projects.find((x)=>x.type==="дела"&&(x.name||"").trim().toLowerCase()===n.toLowerCase());
    if(!p){p={id:"p-"+Math.random().toString(36).slice(2,9),name:n,color:c,type:"дела"};S.projects.push(p)}p.hidden=false;ids[n]=p.id});
  const keep=new Set(Object.values(ids));S.projects.forEach((p)=>{if(p.type==="дела"&&!keep.has(p.id)&&!/^работа$/i.test(p.name||""))p.hidden=true});
  S.tasks.forEach((t)=>{if(t.type!=="дела"||t.done)return;if(t.where==="backlog"||t.col){if(!t.project||!keep.has(t.project))t.project=ids["Нужно делать"];delete t.col}});
  S.cols=[]}
function routineHabits(){
  if(!S||!Array.isArray(S.habits)||!S.day||!S.day.iso)return;let ch=false;
  /* 10.12, просьба Дмитрия: привычка «Креатин» каждый день в 23:00 (задача с напоминанием), один раз */
  if(!S.kb6&&window.claude){S.kb6=1;kbProjects6();ch=true}
  if(!S.creaHab&&window.claude){S.creaHab=1;if(!S.habits.some((x)=>/креатин/i.test(x.name||"")))S.habits.push({id:uid(),name:"Креатин",at:"23:00",min:5});ch=true}
  if(!S.rtHab){S.rtHab=1;HABITS_RT.forEach((h)=>{if(!S.habits.some((x)=>x.auto===h.auto))S.habits.push(Object.assign({},h))});ch=true}
  ["morning","evening"].forEach((k)=>{const h=S.habits.find((x)=>x.auto===k);if(!h)return;
    const it=rItems(k),ok=it.length>0&&it.every((t)=>t.done),was=((S.habitLog||{})[S.day.iso]||[]).includes(h.id);
    if(ok!==was){setHabit(h.id,S.day.iso,ok);ch=true}});
  if(ch)save()}

/* привычка со временем (h.at «ЧЧ:ММ», h.min): в свой день падает обычной задачей в «Сегодня» — один раз за день, не переносится.
   Отметка задачи отмечает привычку и наоборот (setHabit). Задача, удалённая руками, в этот день не возвращается (S.habMade) */
/* 22.12 (OPEN п. 159): дело появляется за час до времени привычки. Отметил раньше — не появляется вовсе; снял отметку — встанет в свой час */
const HAB_LEAD=60,habitSoon=(h)=>{const a=hmOf(h.at);return a==null||planNow()>=dlM(a)-HAB_LEAD};
const habitWaits=(h,day)=>!!h.at&&!h.auto&&!h.daily&&habitApplies(h,day)&&!((S.habMade||{}).day===day&&S.habMade.ids.includes(h.id))&&!habitDone(h.id,day);
setInterval(()=>{try{if(S&&!document.querySelector(".pop,#view input:focus,#view textarea:focus")&&(S.habits||[]).some((h)=>habitWaits(h,dayISO())&&habitSoon(h)))render()}catch(e){console.error(e)}},20000);
function habitTasks(){
  if(!S||!Array.isArray(S.habits)||!Array.isArray(S.tasks))return false;const day=dayISO();let ch=false;
  const old=S.tasks.filter((t)=>t.habit&&t.hday<day&&!t.done);if(old.length){S.tasks=S.tasks.filter((t)=>!old.includes(t));ch=true}
  S.habMade=S.habMade&&S.habMade.day===day?S.habMade:{day,ids:[]};
  S.habits.forEach((h)=>{if(!habitWaits(h,day)||!habitSoon(h))return;
    const id="hab-"+h.id+"-"+day;S.habMade.ids.push(h.id);ch=true;if(S.tasks.some((t)=>t.id===id))return;
    const t=Object.assign(task({name:h.name,min:h.min||15}),{id,type:"дела",where:"today",due:day,at:h.at,habit:h.id,hday:day});
    S.tasks.push(t)});
  return ch}
