/* ---------- 20.12 (OPEN п. 149, макет mockups/live-day-v1.html) · лента «Живого дня»: данные и действия ----------
   Линия «сейчас» стоит, дела едут к ней. Порядок задаёшь ты, время считает lnFlow (features/lane-core.js), рисует screens/day.js.
   У дела одно из трёх правил: t.fix — ровно в своё время (созвоны узнаются и по названию, fix:false — «это не созвон»);
   t.till «ЧЧ:ММ» — успеть до; ничего — по очереди, а время из плана (t.at) значит «не раньше».
   На день: S.day.line {d, ids, at} — порядок руками (место держится, пока время дела не поменяли);
   S.day.hold {d, at:{id:«ЧЧ:ММ»}, by:{id:[после кого, «ЧЧ:ММ»]}} — «через 30 минут» держит место, «после такого-то» ждёт только его; S.day.ask {k:"back", since, rows} — «Что успел?».
   25.12 (п. 175): блок — одна строка ленты. Его дела в ленту сами не попадают, длина блока — сумма их длин (features/blocks.js). */
const lnAt=(t)=>{const a=hmOf(t.at);return a==null?null:dlM(a)},lnTill=(t)=>{const a=hmOf(t.till);return a==null?null:dlM(a)};
/* 22.12 (п. 160): «успеть до 2 ночи» — значит, до двух работаю: день в ленте тянется до самого позднего ночного срока, даже если вечер обычно раньше */
const lnEnd=()=>{const e=1260+eveRel();if(!HOME_DAY())return e;const n=planNow(),d=dayISO();return S.tasks.reduce((a,t)=>{const m=t.till&&!t.done&&!t.link&&!lvFixed(t)&&dlOnDay(t,d)?lnTill(t):null;return m!=null&&m>=1440&&m>n&&m>a?m:a},e)};
/* сколько прошло, 0…1: до срока — от запуска, иначе — от минут дела */
const lnPart=(t)=>{const d=dueOf(t),l=showLeft(t)||0,s=spentOf(t);return Math.min(1,Math.max(0,d?(l<=0?1:s/(s+l)):1-l/(t.min*6e4)))};
const lnCore=(t)=>!!(t.tpl||t.habit);
/* дело, за которое отвечает таймер: шаг → его задача; утро, вечер и сценарии — не из ленты */
const lnTop=(x)=>{const t=x&&lvTop(x);return t&&!t.done&&!t.archived&&!t.routine&&!t.tplVer&&(t.type==="дела"||t.type==="работа")?bkUp(t):null};
const lnLive=()=>lnTop(S.tasks.find((x)=>x.tm&&x.tm.run&&!x.done));
const lnPaus=()=>[...new Set(S.tasks.filter((x)=>x.tm&&!x.tm.run&&!x.tm.off&&!x.done&&x.tm.at&&dayOf(x.tm.at)===dayISO()).sort((a,b)=>b.tm.at-a.tm.at).map(lnTop).filter(Boolean))],lnPaused=()=>lnPaus()[0]||null;
/* сколько ещё займёт: у таймера — остаток, у оболочки — несделанные шаги, без длительности — 15 минут */
function lnLen(t){if(t.bk)return bkLen(t);const one=(x,d)=>x.tm&&!x.tm.sw?Math.max(1,leftOf(x)/6e4):x.min>0?x.min:d;
  return Math.max(5,Math.ceil(t.box?kidsOf(t).filter((k)=>!k.done&&!ownTime(k)).reduce((a,k)=>a+one(k,10),0)||15:one(t,15)))}
/* дела дня: Дела и Работа на сегодня, обед и зал из LifeCore, привычки со временем. Минутки — отдельным списком, сценарии рутин — свои экраны */
function lnTasks(){const day=dayISO(),run=lnLive(),l=S.tasks.filter((t)=>!t.done&&!t.archived&&!t.link&&!t.routine&&!t.tplVer&&
    (t.tpl?t.tplDay===day&&!/рутин/i.test(t.name):t.habit?t.hday===day:dlOnDay(t,day)&&(!isMinT(t)||!!t.at||isMain(t))));
  const l2=bkLane(l);return run&&!l2.includes(run)?[run,...l2]:l2}
/* очередь: то, что делаешь; дальше порядок ids, если его ставили руками; новое дело со временем встаёт по времени, без времени — в конец: главное, важное, обычное */
function lnSort(items,ids){const of=new Map(items.map((x)=>[x.id,x])),fr=items.filter((x)=>x.front===1),hand=ids.map((id)=>of.get(id)).filter((x)=>x&&x.front!==1),free=items.filter((x)=>x.front!==1&&!hand.includes(x));
  free.filter((x)=>x.at!=null).sort((a,b)=>a.at-b.at).forEach((x)=>{let i=hand.findIndex((y)=>y.at!=null&&y.at>x.at);if(i<0)i=hand.reduce((m,y,j)=>y.at!=null?j+1:m,0);hand.splice(i,0,x)});
  return [...fr,...hand,...free.filter((x)=>x.at==null).sort((a,b)=>b.w-a.w)]}
/* k: "at" — место держим (v — время), "by" — встаёт после дела (v — [id, время]). Поменяли время руками — запись не действует */
function lnHold(id,k,v){const d=dayISO(),H=S.day.hold&&S.day.hold.d===d?S.day.hold:S.day.hold={d,at:{}};(H[k]=H[k]||{})[id]=v}
/* дело ушло со своего места: кто стоял после него, больше его не ждёт */
function lnUnhold(id){const H=S.day.hold,by=H&&H.d===dayISO()&&H.by,L=S.day.line;if(by)Object.keys(by).forEach((k)=>{if(by[k][0]!==id)return;const t=byId(k);if(t&&t.at===by[k][1]){t.at="";if(L&&L.at)delete L.at[k]}delete by[k]})}
/* front: 1 — делаешь сейчас или на паузе, 2 — на паузе, но не первое */
function lnItem(t,now,front){const day=dayISO(),a=lnAt(t),fx=lvFixed(t),H=S.day.hold,h=!fx&&a!=null&&H&&H.d===day?H:{},pin=(h.at||{})[t.id]===t.at&&!!t.at,by=(h.by||{})[t.id],after=!pin&&front!==1&&by&&by[1]===t.at?by[0]:"";
  const o={id:t.id,t,min:lnLen(t),star:isMain(t),core:lnCore(t),front,w:isStar(t,day)?9:isMain(t)?6:prioW(t),at:a,fix:fx?a:null,till:fx?null:lnTill(t),pin:pin?a:null,from:fx||pin||front===1?null:a,after};
  return t.bk?bkItem(o):o}
function lnList(now){const day=dayISO(),L=S.day.line,ps=lnPaus(),cur=lnLive()||ps[0],nx=ps.find((t)=>t!==cur);
  const ids=L&&L.d===day?L.ids.filter((id)=>{const t=byId(id);return t&&((L.at||{})[id]||"")===(t.at||"")}):[];
  return lnSort(lnFree(lnTasks().map((t)=>lnItem(t,now,t===cur?1:t===nx?2:0))),ids)}
/* вся лента: rows и over — из lnFlow; miss — «состоялось?» и «не успел»; lost — не отмечено; over после начала вечера — всё, что осталось */
function lnCalc(o){o=o||{};const now=o.now!=null?o.now:planNow(),end=o.end||lnEnd(),all=o.list||lnList(now),live=o.idle?null:lnLive(),run=live?live.id:null;
  const miss=all.filter((x)=>x.id!==run&&!x.core&&lnGone(x,now)),lost=all.filter((x)=>x.id!==run&&lnStale(x,now)),off=new Set([...miss,...lost]),list=all.filter((x)=>!off.has(x)),f=lnFlow(now,list,run,end);
  return {now,end,run,list,miss,lost,rows:f.rows,over:f.over,last:f.end}}
/* лента для окошка на Mac (bot-app.lane, INTEGRATION.md п. 0.17): очередь и правила, время считает само окошко. У идущего дела остаток таймера не пишем, иначе документ менялся бы каждую минуту */
function lnDoc(){const run=lnLive(),step=run&&(run.bk?bkStep(run):run.tm&&run.tm.run?run:kidsOf(run).find((k)=>k.tm&&k.tm.run));
  /* пустой блок («Работа», пока в неё ничего не взяли) наружу не уходит: окошку и виджету с ним нечего делать */
  return {end:lnEnd(),list:lnList(planNow()).filter((x)=>!(x.t.bk&&!bkTodo(x.t).length)).slice(0,60).map((x)=>{const o={id:x.id,name:String(x.t.name||"").slice(0,80),min:x.min},r=x.t===run;
    if(r){o.min=x.t.bk?0:x.t.min||0;o.rest=x.t.box||x.t.bk?Math.max(0,lnLen(x.t)-Math.max(1,Math.ceil(step&&step.tm&&!step.tm.sw?leftOf(step)/6e4:step&&step.min||10))):0}
    else if(x.parts)o.parts=x.parts;if(x.t.bk)o.block=bkTodo(x.t).length;
    ["fix","till","pin","from"].forEach((k)=>{if(x[k]!=null)o[k]=x[k]});if(x.after)o.after=x.after;if(x.front)o.front=x.front;if(x.core)o.core=true;if(x.star)o.star=true;if(lvSelf(x.t))o.daily=true;return o})}}
/* порядок из чата: названные дела встают в ленте на свои же места, но в новом порядке */
function lnReorder(ids){if(bkOn())ids=bkReorder(ids);const l=lnOrder(lnCalc()),on=ids.filter((id)=>l.includes(id));if(on.length<2)return false;const at=on.map((id)=>l.indexOf(id)).sort((a,b)=>a-b);at.forEach((p,i)=>{l[p]=on[i]});lnSetLine(l);return true}
const lnOrder=(c)=>[...new Set([...c.rows.filter((r)=>r.x).map((r)=>r.x.id),...c.over.map((o)=>o.x.id)])];

/* ---------- порядок руками ---------- */
/* вместе с делом запоминаем его время: поменяли время — место в порядке забыто, дело встаёт по времени. «Ровно» в порядке не нужно */
function lnSetLine(ids){const at={},l=[...new Set(ids)].filter((id)=>{const t=byId(id);if(!t||t.done||lvFixed(t))return false;if(t.at)at[id]=t.at;return true});
  S.day.line={d:dayISO(),ids:l,at}}
const lnOffLine=(id)=>{const L=S.day.line;if(L&&L.ids.includes(id))L.ids=L.ids.filter((x)=>x!==id)};
/* первым в очередь: время из плана снимается */
function lnFront(t){lvWas(t);if(!lvFixed(t)){t.at="";delete t.aa}lnSetLine([t.id,...lnOrder(lnCalc()).filter((id)=>id!==t.id)])}
/* перетащили дело id на место k среди строк: после дела, у которого своё время, — «не раньше» него, иначе просто по очереди */
function lnDrop(c,id,k){const rows=c.rows.filter((r)=>r.x&&!r.cont&&r.x.id!==id),up=rows.slice(0,k),own=up.some((r)=>[r.x.fix,r.x.pin,r.x.from].some((m)=>m!=null&&m>c.now)),last=up[up.length-1],
    a0=own?lnUp5(last.to+lnAir(last.x)):null,at=a0!=null&&a0<1680?a0:null,   /* 1680 — 04:00, дальше уже следующий день */
    ids=[...up.map((r)=>r.x.id),id,...rows.slice(k).map((r)=>r.x.id),...c.over.map((o)=>o.x.id).filter((x)=>x!==id)];
  return {at,ids,after:at==null?"":last.x.id,list:lnSort(lnHead(c.list.map((x)=>x.id===id?Object.assign({},x,{at,from:at,pin:null,fix:null,front:0,after:at==null?"":last.x.id}):x.after===id?Object.assign({},x,{at:null,from:null,after:""}):x.front&&x.id!==c.run&&ids.indexOf(id)<ids.indexOf(x.id)?lnItem(x.t,c.now,0):x)),ids)}}
function lnDropOk(d,id){const t=byId(id),run=lnLive();if(!t)return;pushUndo();lvWas(t);lnPaus().forEach((p)=>{if(p!==run&&(p===t||d.ids.indexOf(id)<d.ids.indexOf(p.id)))lvStop(p)});   /* подвинул дело на паузе или поставил другое выше него: первым оно больше не прыгает */
  t.at=d.at==null?"":heroHM(d.at);delete t.aa;lnUnhold(id);if(d.at!=null)lnHold(id,"by",[d.after,t.at]);lnSetLine(d.ids);logA("лента: "+nmq(t)+(d.at==null?"":" → "+t.at));save();render()}

/* ---------- правило дела: «до 16:00», «ровно в 14:30», «после 18:00» ---------- */
const lnRuleTxt=(t)=>{const a=hmOf(t.at)!=null?t.at:"";return lvFixed(t)?"ровно в "+a:t.till?"успеть до "+t.till:a?"не раньше "+a:""};
function lnRuleParse(txt){const s=" "+String(txt||"").toLowerCase().replace(/ё/g,"е")+" ",m=/(\d{1,2})(?:[:. ](\d{2}))?(?:\s*(утра|дня|вечера|ночи))?/.exec(s);if(!m)return null;
  let h=+m[1];const mi=+(m[2]||0);if(h>23||mi>59)return null;if(/вечера|дня/.test(m[3]||"")&&h<12)h+=12;else if(m[3]==="ночи"&&h===12)h=0;
  return {k:/\s(до|успеть|не позже|крайний)/.test(s)?"till":/ровно|точно/.test(s)?"fix":"from",hm:pad2(h)+":"+pad2(mi)}}
/* k: fix — ровно, till — успеть до, from — не раньше, "" — по очереди. both — у дела было и «не раньше», и «успеть до»: начало остаётся */
const lnRuleOf=(t)=>t.till?"till":t.fix===true||t.fix!==false&&dlFixed(t)?"fix":"from";
function lnRulePut(t,k,hm,both){delete t.aa;delete t.nolate;
  if(k==="till"&&hm){t.till=hm;if(!(both&&t.at&&dlM(hmOf(t.at))<dlM(hmOf(hm))))t.at="";delete t.fix}
  else{delete t.till;t.at=k&&hm?hm:"";if(k==="fix"&&hm&&!dlFixed(t))t.fix=true;else if(k==="from"&&hm&&dlFixed(t))t.fix=false;else delete t.fix}
  if(S.day.was&&S.day.was.at)delete S.day.was.at[t.id]}
function lnRuleSet(t,k,hm){pushUndo();lnRulePut(t,k,hm);
  logA("правило: "+nmq(t)+" "+(lnRuleTxt(t)||"по очереди"));lvSay("«"+t.name+"» — "+(lnRuleTxt(t)||"по очереди"))}
function lnRuleAsk(t,x,y){lvInput(x,y,"Когда?","до 16:00 · ровно в 14:30 · после 18:00",(v)=>{if(!v){lnRuleSet(t,"","");return}const r=lnRuleParse(v);if(r)lnRuleSet(t,r.k,r.hm);else note("Не понял время. Например: до 16:00")},"По очереди")}
/* в меню карточки: то же время, другое правило */
function lnRuleItems(t,x,y){const hm=hmOf(t.at)!=null?t.at:t.till||"",cur=lvFixed(t)?"fix":t.till?"till":t.at?"from":"",one=(k,l)=>[(cur===k?"✓ ":"    ")+l,()=>lnRuleSet(t,k,hm)];
  return [...(hm?[one("fix","Ровно в "+hm),one("till","Успеть до "+hm),one("from","Не раньше "+hm)]:[]),[(cur?"    ":"✓ ")+"По очереди",()=>lnRuleSet(t,"","")],"-",["    Другое время…",()=>lnRuleAsk(t,x,y)]]}

/* ---------- время прошло, ответа нет: «Состоялось?» и «Не успел» ---------- */
const LN_MISS={};   /* что выбрано в вопросе, пока не нажал «Готово» */
function lnMissRows(skip){if(S.day.phase!=="day")return [];const d=dayISO();
  return lnCalc().miss.filter((x)=>!skip.includes(x.id)).map((x)=>{const k=x.fix!=null?"fix":"till",o=LN_MISS[x.id];return {r:o&&o.k===k&&o.d===d?o:LN_MISS[x.id]={id:x.id,d,k,v:k==="fix"?"done":dlTom()},t:x.t}})}

/* ---------- «Что успел?»: 45 минут без нажатий и без таймера ---------- */
const LN_SEEN="lifeos.v4.seen",LN_AWAY=45;let LN_T=0;if(!read(LN_SEEN))writeRaw(LN_SEEN,String(NOW()));
function lnTouch(){const n=NOW();if(n-LN_T<30000)return;LN_T=n;writeRaw(LN_SEEN,String(n))}
["pointerdown","keydown"].forEach((k)=>document.addEventListener(k,lnTouch,{capture:true,passive:true}));
/* спрашиваем про дела, время которых за это время подошло; ответы, уже выбранные в списке, остаются */
function lnBack(){if(!S||!S.day||S.day.iso!==dayISO()||S.day.phase!=="day"||S.day.ask&&S.day.ask.k!=="back"||S.tasks.some((t)=>t.tm&&t.tm.run&&!t.done))return false;
  const last=Math.max(+read(LN_SEEN)||0,...S.tasks.map((t)=>Math.max(t.done&&+t.doneAt||0,t.tm&&+t.tm.at||0)));
  if(NOW()-last<LN_AWAY*6e4||dayOf(last)!==dayISO())return false;
  const d=new Date(last),c=lnCalc({now:dlM(d.getHours()*60+d.getMinutes()),idle:true}),now=planNow(),old=S.day.ask,rows=old?old.rows.slice():[];
  c.rows.forEach((r)=>{if(r.x&&!r.cont&&r.from<now&&r.x.fix==null&&(r.x.core||!lnGone(r.x,now))&&!rows.some((y)=>y.id===r.x.id))rows.push({id:r.x.id,v:"today"})});   /* созвон, когда он кончится, и прошедший срок спросит lnMissRows */
  if(!rows.length||old&&rows.length===old.rows.length)return false;
  S.day.ask={k:"back",at:NOW(),since:old?old.since:last,rows};save();return true}
/* взялся за дело — про отлучку больше не спрашиваем: несделанное и так в ленте */
{const st=startT;startT=function(t){if(S&&S.day&&S.day.ask&&S.day.ask.k==="back")S.day.ask=null;return st(t)}}
setInterval(()=>{try{if(S&&!DL_DRAG.on&&lnBack()&&!document.querySelector(".pop"))render()}catch(e){console.error(e)}},20000);

/* ---------- «Перестроить»: лишнее на завтра или вечер на час позже ---------- */
let LN_DLG=null;
function lnRebOpen(){closePop();const c=lnCalc();LN_DLG={order:lnRebuild(c.now,c.list,c.run,c.end).map((x)=>x.id),tom:[],auto:[],late:false,note:""};lnRebFix();lnRebPaint()}
/* tom — убрал сам, auto — не влезло: обратно само не прыгает, только когда вечер стал позже */
function lnRebFix(){const d=LN_DLG;lnRebCalc().over.forEach((o)=>{if(!o.x.cont&&!d.tom.includes(o.x.id)&&!d.auto.includes(o.x.id))d.auto.push(o.x.id)})}
function lnRebLate(on){const d=LN_DLG;d.late=on;d.note="";d.auto=[];lnRebFix();lnRebPaint()}
function lnRebCalc(){const d=LN_DLG,now=planNow(),all=lnCalc().list,h=new Set([...d.tom,...d.auto]),ids=[...new Set([...d.order.filter((id)=>all.some((x)=>x.id===id)),...all.map((x)=>x.id)])],list=lnSort(all.filter((x)=>!h.has(x.id)),ids),end=d.late?Math.max(lnEnd(),1260+eveRel()+lnLateBy()):lnEnd(),run=lnLive(),f=lnFlow(now,list,run&&run.id,end);
  const out=new Set([...h,...f.over.map((o)=>o.x.id)]);return {now,end,run:run&&run.id,all,rows:f.rows.filter((r)=>r.x),out:ids.filter((id)=>out.has(id)).map((id)=>all.find((x)=>x.id===id)),over:f.over}}
const lnLateBy=()=>Math.max(0,Math.min(60,bedRel()-15-eveRel()));
/* нажатие на дело: сегодня → завтра и обратно; обратно встаёт как можно позже, но так, чтобы влезло */
function lnRebFlip(id){const d=LN_DLG,fits=()=>!lnRebCalc().over.some((o)=>o.x.id===id),n0=d.auto.filter((x)=>x!==id).length;d.note="";
  if(!d.tom.includes(id)&&!d.auto.includes(id)){d.tom.push(id);lnRebPaint();return}
  const was={order:d.order,tom:d.tom,auto:d.auto},rest=d.order.filter((x)=>x!==id);d.tom=d.tom.filter((x)=>x!==id);d.auto=d.auto.filter((x)=>x!==id);
  for(let i=rest.length;i>=0;i--){d.order=[...rest.slice(0,i),id,...rest.slice(i)];if(fits()){lnRebFix();const p=d.auto.slice(n0).map((x)=>"«"+byId(x).name+"»");if(p.length)d.note="Вместо него на завтра: "+p.join(", ");lnRebPaint();return}}
  Object.assign(d,was);d.note="«"+byId(id).name+"» сегодня не влезет";lnRebPaint()}
/* срок вышел, «К следующей»: дело без срока уходит в конец очереди, следующее запускается */
function lnPass2(t,nx){pushUndo();const ids=lnOrder(lnCalc()).filter((id)=>id!==t.id&&id!==nx.id);lvWas(t);lvStop(t);delete t.till;t.at="";delete t.aa;lnUnhold(t.id);lnSetLine([nx.id,...ids,t.id]);
  logA("срок вышел: "+nmq(t)+" → "+nmq(nx));startT(nx);lvSay("«"+t.name+"» — в конец очереди")}
function lnAway(list){const tom=dlTom();list.forEach((x)=>{if(x.t.bk&&x.cont){if(x.parts)bkTail(x.t,x.parts.length,tom)}else lvOut(x.t,x.core?"del":tom)})}
function lnRebOk(){const d=LN_DLG,c=lnRebCalc();LN_DLG=null;pushUndo();const b=BATCH;BATCH=true;
  try{lnAway(c.out);
    c.rows.forEach(({x})=>{if(x.at!=null&&x.at<=c.now&&x.fix==null&&x.id!==c.run){lvWas(x.t);x.t.at="";delete x.t.aa}});lnSetLine(c.rows.map((r)=>r.x.id))}finally{BATCH=b}
  const m=d.late?eveRel()+lnLateBy():0;logA("день перестроен: на завтра "+c.out.length+(d.late?", вечер позже":""));
  if(d.late)eveSet("day",m);else{save();render()}
  note("День перестроен"+(c.out.length?" · на завтра "+c.out.length:"")+" · Cmd+Z вернёт")}
function lnAwayAll(list){pushUndo();const b=BATCH;BATCH=true;try{lnAway(list)}finally{BATCH=b}lvSay("На завтра: "+list.length)}
