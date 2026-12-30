/* ---------- окошко фокуса на Mac (18.12, OPEN п. 143; формат — INTEGRATION.md п. 0.17) ----------
   Приложение пишет mac-view: что идёт в Фокусе / утром / вечером и что дальше. Страница /mini/ внутри программы «LifeOS Фокус»
   показывает это поверх окон и пишет mac-acts: «Готово», «Пауза», «Продолжить». Приложение применяет каждое нажатие один раз. */
const MV={t:null,last:"",fin:null};
const MV_MINE="lifeos.v4.macview";   /* фокус живёт в браузере: «ничего не идёт» пишет только тот, кто писал «идёт», иначе телефон погасил бы окошко Mac */
function mvCur(){const l=S.tasks.filter((t)=>t.tm&&!t.tm.off&&!t.done&&!t.archived&&(fsMode(t)||macOwn(t)||mvDay(t)));
  return l.find((t)=>t.tm.run)||l.filter((t)=>dayOf(t.tm.at||t.tm.seg||0)===dayISO()).sort((a,b)=>(b.tm.at||0)-(a.tm.at||0))[0]||null}
/* задача, запущенная из карточки «Через 10 минут», видна в окошке, даже если она вне набора Фокуса */
const macOwn=(t)=>!!S.macRun&&(t.id===S.macRun||t.link===S.macRun);
/* 20.12 (п. 149): день живёт лентой — в окошке видно любое идущее дело из неё, а «дальше» — то, что дальше в ленте */
const mvDay=(t)=>HOME_DAY()&&!fsMode(t)&&!!lnTop(t);
/* когда напомнить о вечере (20.12, п. 147): at — булавка 🌙 на сегодня, usual — обычная; n и min — сколько осталось */
function macEve(){const l=rItems("evening").filter((t)=>!t.done),c=S.day&&S.day.close;
  return {on:notifyCfg().evening.on&&!!S.day&&S.day.phase!=="evening"&&S.day.phase!=="closed",at:eveHm(eveRel()),usual:eveHm(eveDef()),bed:eveHm(bedRel()),n:l.length,
    min:l.reduce((a,t)=>a+(t.min||0),0)+(c&&c.done?0:eclSteps().reduce((a,x)=>a+x[2],0))}}
function mvList(top){if(mvDay(top))return lnCalc().rows.filter((r)=>r.x&&!r.cont).map((r)=>r.x.t).filter((t)=>!(t.bk&&!bkTodo(t).length));return macOwn(top)&&!fsMode(top)&&!fOn()?[]:top.routine?rItems(top.routine):(F.ids[top.type]||[]).map(byId).filter(Boolean)}
function mvDoc(){
  const t=mvCur(),d={schema:1,day:dayISO(),mode:"",cur:null,next:[],fin:MV.fin,seen:(S.macSeen||[]).slice(-150),list:[],steps:[]};
  if(!t)return d;
  const top0=t.link&&byId(t.link)||t,blk=bkUp(top0),top=blk.bk?blk:top0,row=(x)=>Object.assign({id:x.id,name:String(x.name||"Задача").slice(0,80),min:x.bk?bkLen(x):x.min||0},x.bk?{block:bkTodo(x).length}:null);
  const lane=mvDay(top);d.mode=top.routine||(lane?"day":"focus");d.cur=Object.assign(row(t),timerOf(t));{const du=dueOf(t);if(du)d.cur.dueAt=du}d.fin=null;
  const kids=top.bk?bkKids(top):top!==t&&top.box?kidsOf(top):null,steps=kids?kids.filter((x)=>!x.done&&x!==t&&x!==top0):[];
  /* 19.12: весь набор с галочками и шаги текущей задачи — чек-лист или подзадачи оболочки */
  d.list=mvList(top).filter((x)=>!x.archived&&(lane||x.min>0||x.done)).slice(0,20).map((x)=>Object.assign(row(x),{done:!!x.done}));
  d.steps=kids?kids.map((x)=>({id:x.id,text:String(x.name||"").slice(0,80),done:!!x.done})):(t.check||[]).map((c,i)=>({i,text:String(c.text||"").slice(0,80),done:!!c.done}));
  d.steps=d.steps.filter((c)=>c.text).slice(0,30);d.top=top.id;
  d.next=steps.concat(mvList(top).filter((x)=>!x.done&&!x.archived&&x!==top&&(lane||x.min>0))).slice(0,2).map(row);
  return d}
async function mvPush(){
  if(!S||!S.day)return;const d=mvDoc(),key=JSON.stringify(d);if(key===MV.last)return;
  if(!d.cur&&!d.fin&&read(MV_MINE)!==1&&d.seen.join()===(MV.seen||""))return;
  try{const db=await window.claude?.use("db");if(!db)return;MV.last=key;MV.seen=d.seen.join();
    await db.collection().doc("mac-view").set(Object.assign({updatedAt:Date.now()},d));
    if(d.cur)write(MV_MINE,1);else localStorage.removeItem(MV_MINE)}
  catch{MV.last="";clearTimeout(MV.t);MV.t=setTimeout(mvPush,15000)}}
function mvSync(){if(!window.claude)return;clearTimeout(MV.t);MV.t=setTimeout(mvPush,150)}
{const bs=botSync;botSync=function(){bs();mvSync()};   /* botSync зовут save и saveF — после любой правки и после смены фокуса */
  const cm=complete;complete=function(t,quiet){const on=!!t.tm&&fsMode(t),top=t.link&&byId(t.link)||t;cm(t,quiet);
    if(!on||mvCur())return;const l=mvList(top);if(l.some((x)=>!x.done&&x.min>0))return;
    const dn=l.filter((x)=>x.done);MV.fin={at:NOW(),mode:top.routine||"focus",n:dn.length,ms:Math.round(dn.reduce((a,x)=>a+(x.spent||0),0))};mvSync()}}
/* нажатия из окошка. Опоздавшие (LifeOS был закрыт): «Готово» засчитываем, но следующую не запускаем; паузу ставим тем временем, когда нажали */
/* 24.12 (п. 163): нажатия виджета на iPhone — тот же разбор, документ phone-acts пишет функция lifeos-mcp. Только «Сделано» и «Позже», не старше трёх дней */
const phActsApply=(d)=>d&&Array.isArray(d.items)&&macActsApply({items:d.items.filter((x)=>x&&/^p/.test(String(x.id))&&["done","tick","later"].includes(x.act)&&NOW()-x.at<2592e5)},true);
function macActsApply(d,phone){
  if(!d||!Array.isArray(d.items)||!S||!S.day)return;const seen=S.macSeen||(S.macSeen=[]);
  const fresh=d.items.filter((x)=>x&&x.id&&+x.at>0&&!seen.includes(x.id)).sort((a,b)=>a.at-b.at);if(!fresh.length)return;
  if(!phone&&fresh.some((x)=>NOW()-x.at<3e5))lnTouch();   /* ответил в окошке — значит, за компьютером: «Что успел?» не нужно */
  fresh.forEach((x)=>{seen.push(x.id);if(x.act==="new"){mvNew(x);return}
    if(x.act==="evening"){if(NOW()-x.at<18e5&&S.day.phase!=="evening"&&S.day.phase!=="closed"){UI.view="tasks";eclStart()}return}
    if(x.act==="smoke"){const p=smokeOf();if(p&&Array.isArray(x.ev)){const d=smD(p);x.ev.slice(0,10).forEach((e)=>{if(e&&/^m/.test(String(e.id))&&["quit","smoke","gum","skip"].includes(e.k))skApply(d,e)})}return}   /* 21.12: курение из окошка — время нажатия своё; quit — «Хочу бросить курить» с рабочего стола (29.12) */
    let t=byId(x.item);const late=NOW()-x.at>120000;if(t&&x.act==="check"){const c=(t.check||[])[x.i];if(c&&String(c.text||"").slice(0,80)===x.text){c.done=!!x.done;logA("шаг в окошке "+nmq(t))}return}
    if(t&&x.act==="untick"){if(t.done)reopen(t);return}
    if(!t||t.done)return;
    if(x.act==="later"||x.act==="out"){lvMacAct(t,x);return}   /* 20.12 (п. 149): «Позже» и «Не сегодня» */
    if(t.bk&&(x.act==="tick"||x.act==="done")){const m=bkStep(t);if(!m)return;t=m}   /* 25.12 (п. 175): «Сделано» у блока — его текущее дело; несколько рабочих дел одним нажатием не закрываем */
    if(late&&dayOf(+x.at)!==dayISO()){   /* «Сделано» вчера при закрытом LifeOS засчитывается вчерашним днём, остальное устарело */
      if((x.act==="tick"||x.act==="done")&&lvOk(t)&&!t.link){kidsOf(t).forEach((k)=>{if(!k.done)markDone(k)});markDone(t);t.doneAt=+x.at;logA("готово вчера в окошке "+nmq(t))}return}
    if(x.act==="done"){if(late&&t.tm&&t.tm.run)mvPauseAt(t,+x.at);if(late&&!t.box){markDone(t);logA("готово в окошке "+nmq(t))}else complete(t)}
    else if(x.act==="pause"){if(t.tm&&t.tm.run&&(t.tm.at||0)<=x.at)mvPauseAt(t,+x.at)}
    else if(x.act==="tick"){if((late||t.routine)&&!t.box)markDone(t);else complete(t,true)}   /* кружок в списке — только отметка: утром complete запустил бы следующую поверх идущей */
    else if(x.act==="start"){if(!late){S.macRun=t.id;startT(t)}}
    else if(x.act==="add"){if(t.tm&&+x.min>0&&+x.min<=60)addT(t,+x.min)}
    else if(x.act==="resume"){if(!late&&t.tm&&!t.tm.run)startT(t)}});
  if(seen.length>200)seen.splice(0,seen.length-200);
  save();render()}
/* быстрая запись: разбор как у поля новой задачи («позвонить 10 мин завтра в 9»). id из нажатия: два открытых LifeOS не создадут два дела */
function mvNew(x){const id="mac-"+x.id,off=window.__off,sys=UI.sys;if(byId(id))return;let q;
  /* LifeOS мог быть закрыт: «завтра» и «через час» считаются от времени записи; проекты — из Дел, какой бы раздел ни был открыт */
  try{window.__off=(off||0)+Math.min(0,+x.at-NOW());UI.sys="дела";q=parseQuick(String(x.name||"").slice(0,300))}finally{window.__off=off;UI.sys=sys}
  const t=task({id,name:q.name||String(x.name||"").trim().slice(0,300),at:q.at,min:q.min||0,project:q.pid},{type:"дела",where:"today",ord:S.tasks.length});if(!t.name)return;
  qkRule(t,q);S.tasks.push(t);if(q.due>dayISO())dueSync(t,q.due);else if(q.due)t.due=q.due;logA("записано в окошке "+nmq(t))}
function mvPauseAt(t,at){const m=t.tm,n=Math.max(m.seg,Math.min(at,NOW()));
  pauseT(t);const over=NOW()-n;m.left+=over;t.acc=Math.max(0,(t.acc||0)-over);m.at=n}
if(window.claude)setTimeout(async()=>{try{const db=await window.claude.use("db");if(!db)return;
  db.collection().doc("mac-acts").onSnapshot((s)=>{if(s&&s.exists)try{macActsApply(s.data())}catch(e){console.error(e)}});
  db.collection().doc("phone-acts").onSnapshot((s)=>{if(s&&s.exists)try{phActsApply(s.data())}catch(e){console.error(e)}});mvSync()}catch{}},0);
