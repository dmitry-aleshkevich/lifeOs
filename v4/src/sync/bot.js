/* ---------- витрина для Telegram-бота: документы bot-morning и bot-plan (пишет только приложение, формат — INTEGRATION.md) ---------- */
let BOT_T=null,BOT_LAST={};
const botItems=(sc,ver)=>S.tasks.filter((t)=>t.type==="сценарий"&&t.sc===sc.id&&t.sv===ver.id&&!t.link).sort((a,b)=>(a.ord||0)-(b.ord||0)).map((t)=>({id:t.id,name:t.name,min:t.min||0}));
/* ссылка сегодняшнего пункта на шаг сценария: из поля src (ставит scenApply), иначе по названию среди шагов версии */
function botStep(items,vitems,used){return items.map((t)=>{let id=t.src&&vitems.some((v)=>v.id===t.src)?t.src:"";
  if(!id){const m=vitems.find((v)=>v.name===t.name&&!used.has(v.id));id=m?m.id:""}if(id)used.add(id);
  return Object.assign({id:t.id,stepId:id||null,name:t.name,min:t.min||0,done:!!t.done,spent:Math.round(t.spent||0)},botUndone(t))})}
/* когда отметку пункта рутины сняли: бот по этому времени убирает свою (формат — INTEGRATION.md п. 0.07) */
function botUndone(t){const m=S.day?(S.day.marks||(S.day.marks={})):{};
  if(t.done){m[t.id]=0;return{}}if(m[t.id]===0)m[t.id]=NOW();return m[t.id]?{undoneAt:m[t.id]}:{}}
/* общий таймер: идущий таймер пункта рутины, иначе последний на паузе (формат — INTEGRATION.md п. 0.05) */
function botRun(rows){
  const c=rows.map((r)=>({r,t:byId(r.id)})).filter((x)=>x.t&&x.t.tm&&!x.t.done);
  const x=c.find((y)=>y.t.tm.run)||c.sort((a,b)=>(b.t.tm.at||0)-(a.t.tm.at||0))[0];if(!x)return null;
  return Object.assign({item:x.r.stepId||x.r.id},timerOf(x.t))}
function timerOf(t){const m=t.tm,at=Math.round(m.at||m.seg),p=m.run?0:at,from=Math.round((m.run?m.seg:at)-(t.acc||0));
  return{at,startedAt:from,endsAt:m.sw?0:Math.round(m.run?m.end:at+m.left),pausedAt:p}}
/* задачи с включённым пушем: день и время начала, со вчерашнего дня (формат — INTEGRATION.md п. 0.06) */
function botPushes(day){const from=dayOf(NOW()-864e5);
  return S.tasks.filter((t)=>t.push&&t.at&&(t.type==="дела"||t.type==="работа")&&!t.routine&&!t.archived)
    .map((t)=>({t,d:t.due||(t.where==="today"?day:t.where==="tomorrow"?dayOf(NOW()+864e5):"")}))
    .filter((x)=>x.d&&x.d>=from).sort((a,b)=>(a.d+a.t.at).localeCompare(b.d+b.t.at)).slice(0,100)
    .map(({t,d})=>({id:t.id,name:t.name,min:t.min||0,day:d,time:t.at,before:+t.push.before||0,done:!!t.done,run:t.tm&&!t.done?timerOf(t):null}))}
/* из какой версии утра сделаны пункты дня: выбранная кнопкой, иначе самая похожая — по ссылкам src, названиям, числу лишних шагов, минутам; при равенстве версия дня (★) */
function botVer(mo,rows){const sel=mo.versions.find((v)=>v.id===(S.day&&S.day.scen&&S.day.scen.morning));if(sel)return sel;
  const def=scenDefaultVer(mo);
  const score=(v)=>{const s=botItems(mo,v),linked=botStep(rows,s,new Set()),hit=linked.filter((x)=>x.stepId);
    return[rows.filter((t)=>t.src&&s.some((x)=>x.id===t.src)).length,hit.length,hit.length-s.length,
      hit.filter((x)=>s.find((y)=>y.id===x.stepId).min===x.min).length,v.id===def?1:0]};
  return mo.versions.map((v)=>({v,k:score(v)})).sort((a,b)=>{const i=a.k.findIndex((n,j)=>n!==b.k[j]);return i<0?0:b.k[i]-a.k[i]})[0]?.v}
/* строка меню на Mac: сегодняшние задачи со временем, три дела дня и таймеры (формат — INTEGRATION.md п. 0.09) */
function botMenu(day){
  const tasks=S.tasks.filter((t)=>(t.type==="дела"||t.type==="работа")&&!t.routine&&!t.archived).map((t)=>{
    const ref=(t.link&&byId(t.link))||t,on=t.due?t.due===day:ref.type==="дела"?ref.where==="today":["todo","doing","wait","done"].includes(ref.status);
    const pick=t.pick&&t.pick.day===day?(t.pick.star?"star":"imp"):null,run=t.tm&&!t.done?timerOf(t):null;
    const closed=!!(t.done&&t.doneAt&&dayOf(t.doneAt)===day);
    if((t.done&&!closed)||!(run||pick||(on&&t.at)))return null;
    return{id:t.id,name:String(t.name||"").slice(0,120),type:t.type,day:t.due||day,time:t.at||"",min:t.min||0,done:!!t.done,pick,run}}).filter(Boolean);
  return{day,tasks:tasks.slice(0,80)}}
function botDocs(){
  if(!Array.isArray(S.scen))scenInit();
  const mo=(S.scen||[]).find((s)=>s.kind==="morning"),ev=(S.scen||[]).find((s)=>s.kind==="evening"),now=Date.now(),day=S.day&&S.day.iso||dayISO();
  const mver=mo&&botVer(mo,rItems("morning"));
  const morning={versions:mo?mo.versions.map((v)=>({id:v.id,name:v.name,icon:"",items:botItems(mo,v)})):[],
    today:{day:day,versionId:(S.day&&S.day.scen&&S.day.scen.morning)||null,items:botStep(rItems("morning"),mver?botItems(mo,mver):[],new Set())}};
  /* 11.12 (п. 51): у вечера несколько версий — боту идёт применённая сегодня, иначе «Стандарт» */
  const evV=ev&&(ev.versions.find((v)=>v.id===(S.day&&S.day.scen&&S.day.scen.evening))||ev.versions.find((v)=>v.id==="std")||ev.versions[0]);
  const evening={items:evV?botItems(ev,evV):[],today:{day:day,items:botStep(rItems("evening"),evV?botItems(ev,evV):[],new Set())}};
  morning.today.run=botRun(morning.today.items);evening.today.run=botRun(evening.today.items);
  const pl=(w)=>S.tasks.filter((t)=>t.type==="дела"&&!t.routine&&!t.link&&!t.archived&&t.where===w).sort((a,b)=>(a.ord||0)-(b.ord||0)).map((t)=>({id:t.id,name:t.name,min:t.min||0,done:!!t.done}));
  const cfg=S.notify||S.pushOnce||S.pushMine?{"bot-pushcfg":Object.assign({schema:1,updatedAt:now},notifyCfg(),pushExtra())}:{};
  return Object.assign(cfg,{"bot-morning":{schema:1,updatedAt:now,tz:"Asia/Ho_Chi_Minh",defaults:{morning:{1:"fast",2:"home",3:"fast",4:"home",5:"fast",6:"home",0:"home"}},morning:morning,evening:evening},
    "bot-plan":{schema:1,updatedAt:now,day:day,today:pl("today"),tomorrow:pl("tomorrow"),pushes:botPushes(day),menu:botMenu(day),habits:botHabits(day)}})}
/* привычки на сегодня для вопроса в 23:20 (INTEGRATION.md п. 0.12): ask — спрашивать (не авто и не «два вопроса»);
   streak и miss — подряд до сегодня: выполненные и пропуски (бот по ним пишет фидбэк) */
function botHabits(day){const y=addDays(day,-1);
  return{day,today:(S.habits||[]).filter((h)=>habitApplies(h,day)).slice(0,40).map((h)=>({id:h.id,name:String(h.name||"").slice(0,120),
    ask:!h.auto&&!h.daily,done:habitHit(h,day),skip:habitSkipped(h.id,day),streak:habitRun(h,y,false),miss:habitRun(h,y,true)}))}}
async function botPush(){
  try{const db=await window.claude?.use("db");if(!db)return;const col=db.collection();
    const docs=botDocs();for(const id of Object.keys(docs)){const d=docs[id],key=JSON.stringify(Object.assign({},d,{updatedAt:0}));
      if(BOT_LAST[id]===key)continue;BOT_LAST[id]=key;
      /* не записалось (сеть) — забыть отпечаток, чтобы следующая синхронизация повторила, и попробовать через 30 с (08.12) */
      try{await col.doc(id).set(d)}catch(e){delete BOT_LAST[id];clearTimeout(BOT_T);BOT_T=setTimeout(botPush,30000)}}}catch{}}
function botSync(){if(!window.claude)return;clearTimeout(BOT_T);BOT_T=setTimeout(botPush,1500)}
