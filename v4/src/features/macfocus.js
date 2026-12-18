/* ---------- окошко фокуса на Mac (18.12, OPEN п. 143; формат — INTEGRATION.md п. 0.17) ----------
   Приложение пишет mac-view: что идёт в Фокусе / утром / вечером и что дальше. Страница /mini/ внутри программы «LifeOS Фокус»
   показывает это поверх окон и пишет mac-acts: «Готово», «Пауза», «Продолжить». Приложение применяет каждое нажатие один раз. */
const MV={t:null,last:"",fin:null};
const MV_MINE="lifeos.v4.macview";   /* фокус живёт в браузере: «ничего не идёт» пишет только тот, кто писал «идёт», иначе телефон погасил бы окошко Mac */
function mvCur(){const l=S.tasks.filter((t)=>t.tm&&!t.done&&!t.archived&&fsMode(t));
  return l.find((t)=>t.tm.run)||l.filter((t)=>dayOf(t.tm.at||t.tm.seg||0)===dayISO()).sort((a,b)=>(b.tm.at||0)-(a.tm.at||0))[0]||null}
function mvList(top){return top.routine?rItems(top.routine):(F.ids[top.type]||[]).map(byId).filter(Boolean)}
function mvDoc(){
  const t=mvCur(),d={schema:1,day:dayISO(),mode:"",cur:null,next:[],fin:MV.fin,seen:(S.macSeen||[]).slice(-20)};
  if(!t)return d;
  const top=t.link&&byId(t.link)||t,row=(x)=>({id:x.id,name:String(x.name||"Задача").slice(0,80),min:x.min||0});
  d.mode=top.routine||"focus";d.cur=Object.assign(row(t),timerOf(t));d.fin=null;
  const steps=top!==t&&top.box?kidsOf(top).filter((x)=>!x.done&&x!==t):[];
  d.next=steps.concat(mvList(top).filter((x)=>!x.done&&!x.archived&&x!==top&&x.min>0)).slice(0,2).map(row);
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
function macActsApply(d){
  if(!d||!Array.isArray(d.items)||!S||!S.day)return;const seen=S.macSeen||(S.macSeen=[]);
  const fresh=d.items.filter((x)=>x&&x.id&&+x.at>0&&!seen.includes(x.id)).sort((a,b)=>a.at-b.at);if(!fresh.length)return;
  fresh.forEach((x)=>{seen.push(x.id);const t=byId(x.item),late=NOW()-x.at>120000;if(!t||t.done||late&&dayOf(+x.at)!==dayISO())return;
    if(x.act==="done"){if(late&&t.tm&&t.tm.run)mvPauseAt(t,+x.at);if(late&&!t.box){markDone(t);logA("готово в окошке "+nmq(t))}else complete(t)}
    else if(x.act==="pause"){if(t.tm&&t.tm.run&&(t.tm.at||0)<=x.at)mvPauseAt(t,+x.at)}
    else if(x.act==="resume"){if(!late&&t.tm&&!t.tm.run)startT(t)}});
  if(seen.length>40)seen.splice(0,seen.length-40);
  save();render()}
function mvPauseAt(t,at){const m=t.tm,n=Math.max(m.seg,Math.min(at,NOW()));
  pauseT(t);const over=NOW()-n;m.left+=over;t.acc=Math.max(0,(t.acc||0)-over);m.at=n}
if(window.claude)setTimeout(async()=>{try{const db=await window.claude.use("db");if(!db)return;
  db.collection().doc("mac-acts").onSnapshot((s)=>{if(s&&s.exists)try{macActsApply(s.data())}catch(e){console.error(e)}});mvSync()}catch{}},0);
