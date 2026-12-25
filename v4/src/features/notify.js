/* ---------- меню задачи «⋯», перенос, пуши в Telegram и настройки уведомлений ---------- */
const PUSH_OPTS=[0,5,15,30,60];
const pushLabel=(m)=>m?"за "+(m<60?m+" мин":m%60?m+" мин":m/60+" ч"):"в момент начала";
/* задача-чек: есть время начала, но нет длительности — таймер не нужен, только отметка */
const isCheck=(t)=>t.type!=="сценарий"&&!t.routine&&!t.min&&!!t.at&&!t.tm&&!t.done&&!t.link&&!hasKids(t);
const askMin=(def)=>{const v=parseInt(prompt("Минут:",String(def)),10);return v>0?v:null};
function setPush(t,m){pushUndo();if(m===null)delete t.push;else t.push={before:m};
  logA("пуш "+(m===null?"выключен":pushLabel(m))+" "+nmq(t));
  if(m!==null&&!t.at){UI.open=t.id;UI.dt=t.id;UI.dtd=null;save();render();note("Укажи время начала — без него пуш не придёт");return}
  save();render()}
function setWhen(t,ms){const d=new Date(ms),pd=(n)=>String(n).padStart(2,"0");
  dueSync(t,dayOf(ms));t.at=pd(d.getHours())+":"+pd(d.getMinutes());delete t.aa}
/* +1 час от времени задачи; если оно уже прошло (или не задано) — через час от сейчас */
function plusHour(t){pushUndo();let base=NOW();
  if(t.at){const [h,m]=t.at.split(":").map(Number),k=t.due||(t.where==="tomorrow"?dayOf(NOW()+864e5):dayISO()),[y,mo,d]=k.split("-").map(Number);
    base=Math.max(base,new Date(y,mo-1,d+(h<4?1:0),h,m).getTime())}
  setWhen(t,Math.ceil((base+36e5)/6e4)*6e4);logA("перенос на час "+nmq(t));save();render();note("Перенёс на "+dateLabel(t))}
function toTomorrow(t){pushUndo();dueSync(t,dayOf(NOW()+864e5));logA("перенос на завтра "+nmq(t));save();render();note("Перенёс на завтра")}
/* 12.12 (OPEN п. 77): важность — свойство задачи, живёт дольше тройки дня. "hi" | "lo" | нет поля = обычная */
const PRIO_TXT={hi:"высокая",lo:"низкая","":"обычная"};
function setPrio(t,v){if(!t)return;pushUndo();if(v==="hi"||v==="lo")t.prio=v;else delete t.prio;logA("важность "+PRIO_TXT[t.prio||""]+" "+nmq(t));save();render()}
function taskMenu(t,x,y){
  const plain=t.type!=="сценарий"&&!t.routine,items=[];
  const eve=!!document.querySelector(".ecl"),on=eve?dlTom():dayISO(),when=eve?" завтра":" сегодня";   /* 14.12: на экране вечера тройка — завтрашняя */
  if(plain&&!t.link&&HOME_DAY()){if(!t.done)items.push([isMain(t)?"Снять звёздочку":"Главное",()=>setMain(t),null,{ic:isMain(t)?"star":"starF"}],"-")}   /* 20.12 (п. 149): одна звёздочка вместо ★, ◆ и «Важности» */
  else if(plain&&!t.link){const d=t.done&&isPick(t,on),star=isStar(t,on),pick=isPick(t,on);
    if(!star&&!d)items.push(["★ Главное"+when,()=>setPick(t,"star",false,on)]);
    if(!pick||star&&!d)items.push([star?"◆ Сделать важным, не главным":"◆ Важное"+when,()=>setPick(t,"imp",false,on)]);
    if(pick&&!d)items.push(["Убрать из важных",()=>setPick(t,null,false,on)]);
    if(eve&&!t.done)items.push(["Убрать из планов",()=>eclDrop(t,dlOnDay(t,dlTom()))]);
    items.push("-")}
  if(plain)items.push(...bkTaskItems(t));   /* 25.12 (п. 175): в блок и из блока */
  if(plain&&!t.link&&(!HOME_DAY()||tagAll().some((g)=>!g.done))){const cur=t.prio||"",mk=(v)=>cur===v?"✓ ":"    ";
    if(!HOME_DAY())items.push(["Важность: "+PRIO_TXT[cur]+" ›",null,()=>[[mk("hi")+"Высокая",()=>setPrio(t,"hi")],[mk("")+"Обычная",()=>setPrio(t,"")],[mk("lo")+"Низкая",()=>setPrio(t,"lo")]]]);
    {const gs=tagsOf(t);items.push(["Теги: "+(gs.length?gs.map((g)=>"#"+g.name).join(" "):"нет")+" ›",null,()=>tagMenuItems(t)])}}   /* 12.12 (п. 78) */
  if(plain){
    items.push(["🔔 Пуш в Telegram: "+(t.push?pushLabel(t.push.before):"нет")+" ›",null,()=>{
      const cur=t.push?t.push.before:null,mark=(v)=>cur===v?"✓ ":"    ";
      const list=PUSH_OPTS.map((m)=>[mark(m)+pushLabel(m),()=>setPush(t,m)]);
      list.push(["Своё число…",()=>{const v=askMin(10);if(v)setPush(t,v)}],"-",[mark(null)+"Без пуша",()=>setPush(t,null)]);return list}]);
    items.push(["⏰ Перенести ›",null,()=>lvMoveItems(t,x,y)]);
    if(!t.link&&!t.done&&!lvDaily(t)){const r=lnRuleTxt(t);items.push(["🎯 "+(r?r[0].toUpperCase()+r.slice(1):"По очереди")+" ›",null,()=>lnRuleItems(t,x,y)])}   /* 20.12 (п. 149): ровно, успеть до, по очереди */
  }
  const setMin=(m)=>{pushUndo();t.min=m;save();render()};
  if(!t.done)items.push(["⏱ Длительность: "+(t.min?t.min+" мин":"без времени")+" ›",null,()=>{
    const list=[5,10,15,25,30,45,60].map((m)=>[(t.min===m?"✓ ":"    ")+m+" мин",()=>setMin(m)]);
    list.push(["Своё число…",()=>{const v=askMin(t.min||20);if(v)setMin(v)}],["Без времени",()=>setMin(0)]);
    if(isCheck(t))list.push("-",["▶ Запустить секундомер",()=>{startT(t);render()}]);return list}]);
  items.push([t.gcal?"📅 Обновить в Google Календаре":"📅 В Google Календарь",()=>toCalendar(t)],"-",["🗑 Удалить",()=>delTask(t)]);
  popup(x,y,items)}
/* тонкая линия прогресса по нижнему краю карточки в списке: синяя идёт, серая пауза, красная — время вышло */
function lineSync(li,t){
  let l=li.querySelector(":scope>.tline");
  if(!(t&&t.tm&&!t.tm.sw&&!t.done&&t.min)){if(l)l.remove();return}
  if(!l){l=el("div","tline");l.appendChild(el("i"));li.appendChild(l)}
  const left=showLeft(t),done=spentOf(t),over=left<0,w=over?100:Math.min(100,Math.max(0,done/(done+left||1)*100));
  l.classList.toggle("over",over);l.classList.toggle("pause",!t.tm.run&&!over);
  l.firstChild.style.width=w.toFixed(1)+"%"}
const lineTick=()=>document.querySelectorAll(".card[data-cid]:not(.v)").forEach((c)=>lineSync(c,byId(c.dataset.cid)));
setInterval(()=>{if(S)lineTick()},500);
document.addEventListener("click",()=>setTimeout(()=>{if(S)lineTick()},0));

/* настройки уведомлений: время по Вьетнаму; пока не трогали — боты берут то же самое по умолчанию */
const NOTIFY=[["morning","☀️ Утро","04:00","14:00","10:00"],["two","💭 Два вопроса","04:00","14:00","11:00"],["plan","📝 План дня","09:30","14:00","11:30"],["evening","🌙 Вечер","17:00","03:59","00:45"],
  ["finance","💰 Финансовый замер","12:00","03:00","01:15"],["subs","🔔 Подписки","05:00","22:00","11:00"]];
function notifyCfg(){const o={};NOTIFY.forEach(([k,,,,def])=>{const c=(S.notify||{})[k]||{};o[k]={on:c.on!==false,time:c.time||def}});return o}
