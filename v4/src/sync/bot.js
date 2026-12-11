/* ---------- витрина для Telegram-бота: документы bot-plan, bot-pushcfg, bot-smoke (пишет только приложение, формат — INTEGRATION.md) ---------- */
let BOT_T=null,BOT_LAST={};
function timerOf(t){const m=t.tm,at=Math.round(m.at||m.seg),p=m.run?0:at,from=Math.round((m.run?m.seg:at)-(t.acc||0));
  return{at,startedAt:from,endsAt:m.sw?0:Math.round(m.run?m.end:at+m.left),pausedAt:p}}
/* задачи с включённым пушем: день и время начала, со вчерашнего дня (формат — INTEGRATION.md п. 0.06) */
function botPushes(day){const from=dayOf(NOW()-864e5);
  return S.tasks.filter((t)=>t.push&&t.at&&(t.type==="дела"||t.type==="работа")&&!t.routine&&!t.archived)
    .map((t)=>({t,d:t.due||(t.where==="today"?day:t.where==="tomorrow"?dayOf(NOW()+864e5):"")}))
    .filter((x)=>x.d&&x.d>=from).sort((a,b)=>(a.d+a.t.at).localeCompare(b.d+b.t.at)).slice(0,100)
    .map(({t,d})=>({id:t.id,name:t.name,min:t.min||0,day:d,time:t.at,before:+t.push.before||0,done:!!t.done,run:t.tm&&!t.done?timerOf(t):null}))}
/* 11.12: бот — только приём задач и уведомления. Ему нужны: bot-plan (пуши задач; по этому документу бот узнаёт владельца),
   bot-pushcfg (когда напоминать), bot-smoke (окна «нельзя курить»). Рутины, меню, привычки и вопросы дня боту больше не идут. */
function botDocs(){
  const now=Date.now(),day=S.day&&S.day.iso||dayISO();
  const cfg=S.notify||S.pushOnce||S.pushMine?{"bot-pushcfg":Object.assign({schema:1,updatedAt:now},notifyCfg(),pushExtra())}:{};
  return Object.assign(cfg,{"bot-plan":{schema:1,updatedAt:now,day:day,pushes:botPushes(day)}})}
async function botPush(){
  try{const db=await window.claude?.use("db");if(!db)return;const col=db.collection();
    const docs=botDocs();for(const id of Object.keys(docs)){const d=docs[id],key=JSON.stringify(Object.assign({},d,{updatedAt:0}));
      if(BOT_LAST[id]===key)continue;BOT_LAST[id]=key;
      /* не записалось (сеть) — забыть отпечаток, чтобы следующая синхронизация повторила, и попробовать через 30 с (08.12) */
      try{await col.doc(id).set(d)}catch(e){delete BOT_LAST[id];clearTimeout(BOT_T);BOT_T=setTimeout(botPush,30000)}}}catch{}}
function botSync(){if(!window.claude)return;clearTimeout(BOT_T);BOT_T=setTimeout(botPush,1500)}
