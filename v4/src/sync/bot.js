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
  const d=Object.assign(cfg,{"bot-plan":{schema:1,updatedAt:now,day:day,pushes:botPushes(day)},"bot-app":botApp(now,day)});
  try{d["planner-view"]=plannerView(Date.now())}catch(e){console.error(e)}
  const sm=smBotDoc();if(sm)d["bot-smoke"]=sm;
  if(S.push)try{d["push-cfg"]=wpDoc(now)}catch(e){console.error(e)}   /* 26.12 (п. 177): подписки и настройки уведомлений — функции lifeos-push (INTEGRATION.md п. 0.19) */
  return d}
/* 12.12 (OPEN п. 56): витрина для Mini App в Telegram — дела на сегодня, фокус и идущий таймер (формат — INTEGRATION.md п. 0.16) */
function botApp(now,day){
  const today=dayISO(),star=(t)=>HOME_DAY()?isMain(t)&&dlOnDay(t,today):!!(t.pick&&t.pick.star&&t.pick.day===today);   /* 20.12 (п. 149): звёздочек может быть до трёх */
  const want=(t)=>{if(t.archived||t.routine||t.tpl||t.tplVer||t.link||isMinT(t))return false;
    if(t.done)return (t.type==="дела"||t.type==="работа")&&t.doneAt&&dayOf(t.doneAt)===today;
    if(t.type==="дела")return t.where==="today"||t.where==="tomorrow";
    return t.type==="работа"&&(t.status==="doing"||t.status==="wait"||t.status==="todo")};
  const tasks=S.tasks.filter(want).slice(0,150).map((t)=>Object.assign({id:t.id,name:String(t.name||"").slice(0,80),type:t.type,min:t.min||0,at:t.at||"",
    done:!!t.done,star:star(t),where:t.type==="дела"?t.where||"":"",status:t.type==="работа"?t.status||"":"",carry:!!t.carry,project:t.project||"",prio:t.prio||"",
    today:t.habit?t.hday===today:dlOnDay(t,today),due:t.due||""},t.habit?{daily:true}:{},lvFixed(t)?{fix:true}:{},t.till?{till:t.till}:{}));   /* 20.12 (п. 149): окошку на Mac — и Работа со временем */
  /* таймер — только задачи из списка (не рутина и не LifeCore): идущий, иначе последний на паузе. 12.12: в телефоне висел таймер без имени */
  const shown=new Set(tasks.map((t)=>t.id)),tmd=S.tasks.filter((t)=>t.tm&&!t.tm.off&&!t.done&&shown.has(t.id));
  const r=tmd.find((t)=>t.tm.run)||tmd.sort((a,b)=>(b.tm.at||0)-(a.tm.at||0))[0];
  return {schema:1,updatedAt:now,day:day,focus:{on:!!fOn(),preset:F.preset,ids:{"дела":(F.ids["дела"]||[]).slice(),"работа":(F.ids["работа"]||[]).slice()}},
    run:r?Object.assign({id:r.id},timerOf(r)):null,tasks,eve:macEve(),lane:lnDoc(),phase:S.day&&S.day.phase||"day",seen:(S.macSeen||[]).slice(-60),
    /* проекты — агенту в телефоне: «в проект Модный код», «по дому» → задача внутрь проекта (12.12) */
    projects:(S.projects||[]).filter((p)=>p&&p.id&&p.name&&!p.archived&&!p.hidden).slice(0,100).map((p)=>({id:p.id,name:String(p.name).slice(0,60),type:p.type||""}))}}
async function botPush(){
  try{const db=await window.claude?.use("db");if(!db)return;const col=db.collection();
    const docs=botDocs();for(const id of Object.keys(docs)){const d=docs[id],key=JSON.stringify(Object.assign({},d,{updatedAt:0}));
      if(BOT_LAST[id]===key)continue;BOT_LAST[id]=key;
      /* не записалось (сеть) — забыть отпечаток, чтобы следующая синхронизация повторила, и попробовать через 30 с (08.12) */
      try{await col.doc(id).set(d)}catch(e){delete BOT_LAST[id];clearTimeout(BOT_T);BOT_T=setTimeout(botPush,30000)}}}catch{}}
function botSync(){if(!window.claude)return;clearTimeout(BOT_T);BOT_T=setTimeout(botPush,1500)}
