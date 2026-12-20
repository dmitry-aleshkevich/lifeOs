/* ---------- три дела дня (PLAN-4.0.md §3): ★ главное и ◆ важные, у Дел и у Работы своя тройка ----------
   Данные: у задачи pick:{day,star}. История: S.days[день][система]={picked,done,star,aw}. Отлично — 3 сделанных важных, «не зря» — 1. */
const PICK_GOAL=3;
const PK_SYS={"дела":"dela","работа":"work","all":"all"};
/* 10.12 (OPEN п. 42): одна тройка на день — Дела и Работа вместе (тип "all"); история по системам пишется как раньше */
const pkTypes=(type)=>type==="all"?["дела","работа"]:[type];
const isPick=(t,day)=>!!(t&&t.pick&&t.pick.day===(day||dayISO()));
const isStar=(t,day)=>isPick(t,day)&&!!t.pick.star;
const pickList=(type,day)=>{day=day||dayISO();const ty=pkTypes(type);return S.tasks.filter((t)=>ty.includes(t.type)&&!t.archived&&!t.link&&isPick(t,day))
  .sort((a,b)=>(b.pick.star?1:0)-(a.pick.star?1:0)||(a.pick.at||0)-(b.pick.at||0))};
const pickDoneOn=(t,day)=>t.done&&t.doneAt&&dayOf(t.doneAt)===day;
/* сколько важных сделано и выбрано за день */
function pickStats(type,day){day=day||dayISO();const l=pickList(type,day);
  return{picked:l.length,done:l.filter((t)=>pickDoneOn(t,day)).length,star:l.some((t)=>t.pick.star&&pickDoneOn(t,day))?1:0}}
/* 11.12 (п. 53): уровень дня — иконкой; пояснение — в подсказке ⓘ */
function pkLabFill(lab,lv){const ic=lv.k==="great"?"flame":lv.k==="ok"?"check":null;
  if(ic){lab.appendChild(icoTxt(el("b"),ic,lv.t,15));lab.title=lv.h||""}
  else{const i=icoEl("info",16,"pk-inf");i.title=lv.t+(lv.h?": "+lv.h:"");i.appendChild(el("span","sr",lv.t+" — "+lv.h));lab.appendChild(i)}return lab}
const pickLevel=(n)=>n>=PICK_GOAL?{k:"great",t:"Отличный день",h:"всё, что важно, сделано"}:n>0?{k:"ok",t:"День не зря",h:"ещё "+(PICK_GOAL-n)+" — отличный день"}:{k:"none",t:"Пока пусто",h:"сделай одно важное — и день не зря"};

/* пометить: mode "star" | "imp" | null (убрать). Сделанную важную не снять — она засчитана */
function setPick(t,mode,quiet,on){   /* on — день (11.12, п. 51: тройка на завтра выбирается вечером); по умолчанию сегодня */
  if(!t||t.type==="сценарий"||t.routine||t.link)return false;
  const day=on||dayISO(),tom=day!==dayISO();
  if(mode===null){if(pickDoneOn(t,day)&&isPick(t,day)){note("Сделанное важное уже засчитано");return false}
    if(!quiet)pushUndo();delete t.pick;logA("убрано из важных "+nmq(t));if(!quiet){save();render()}return true}
  if(mode){   /* главное одно, важных не больше двух: добавить третье важное нельзя, только заменить */
    const all=S.tasks.filter((x)=>(x.type==="дела"||x.type==="работа")&&isPick(x,day)),others=all.filter((x)=>x!==t),oldStar=others.find((x)=>x.pick.star);
    const before=all.filter((x)=>!x.pick.star).length,after=others.filter((x)=>!x.pick.star).length+(mode==="imp"?1:0)+(mode==="star"&&oldStar?1:0);
    if(after>2&&after>before){if(!quiet)note("Важных не больше двух — замени одно из них");return false}}
  if(!quiet)pushUndo();
  if(mode==="star")S.tasks.forEach((x)=>{if(x!==t&&(x.type==="дела"||x.type==="работа")&&isStar(x,day))x.pick.star=false});
  t.pick={day,star:mode==="star",at:isPick(t,day)?t.pick.at:NOW()};
  /* важное — значит на сегодня */
  if(!t.done){if(tom){if(t.type==="дела"){if(t.where!=="today"&&t.where!=="tomorrow")t.where="tomorrow"}else{if(!t.due||t.due<day)t.due=day;if(!["todo","doing","wait"].includes(t.status))t.status="todo"}}
    else if(t.type==="дела"){if(t.where!=="today")dueSync(t,day);if(t.where!=="today")t.where="today"}
    else if(!["todo","doing","wait"].includes(t.status))t.status="todo"}
  logA((mode==="star"?"★ главное ":"◆ важное ")+nmq(t));
  if(!quiet){save();render()}return true}

/* ---------- 20.12 (OPEN п. 149): одна звёздочка «главное» вместо тройки, «!», «Фокуса» и минутки ----------
   Лежит там же, где и раньше: у дела на сегодня — pick (его знают история дня и бот), у остальных — prio:"hi". На экране «День» это одно и то же.
   Звёздочка живёт, пока дело не сделано или её не сняли, и переезжает вместе с ним. На сегодня — не больше трёх несделанных. */
const isMain=(t)=>!!t&&(t.prio==="hi"||!!t.pick&&(t.done||t.pick.day>=dayISO()));
const mainToday=()=>dlTasks(dayISO()).filter((t)=>!t.done&&isMain(t));
function setMain(t,on,quiet){
  if(!t||t.type==="сценарий"||t.routine||t.link)return false;const was=isMain(t);on=on==null?!was:!!on;if(on===was)return false;
  if(!on){if(t.done){if(!quiet)note("Сделанное главное уже засчитано");return false}
    if(!quiet)pushUndo();delete t.pick;delete t.prio;logA("звёздочка снята "+nmq(t))}
  else{const day=dayISO(),td=dlOnDay(t,day),l=mainToday();
    if(td&&!t.done&&l.length>=PICK_GOAL){if(!quiet)note("Главных уже три: сними звёздочку с одного");return false}
    if(!quiet)pushUndo();if(td){delete t.prio;t.pick={day,star:!l.some((x)=>isStar(x,day)),at:NOW()}}else{delete t.pick;t.prio="hi"}
    logA("★ главное "+nmq(t))}
  if(!quiet){save();render()}return true}
/* дело ушло на другой день: день у звёздочки меняется, сама она остаётся */
const mainKeep=(t)=>{if(isMain(t))t.prio="hi";delete t.pick};

/* история дня: пишется вживую при каждом сохранении, вчерашние дни уже закрыты */
function pickRecord(){if(!S)return;const day=dayISO();S.days=S.days||{};const d=S.days[day]||(S.days[day]={});
  Object.entries(PK_SYS).forEach(([type,k])=>{const s=pickStats(type,day),o=d[k]||{};d[k]=Object.assign(o,s)});
  d.dn=[stList("дела",day).length,stList("работа",day).length];d.wdone=workDoneLive(day)}   /* работа в «Мои дни»: сколько рабочих задач сделано за день — в историю (задачу потом могут удалить) */
const isWeekend=(day)=>{const w=fromISO(day).getDay();return w===0||w===6};
/* серия «не зря»: дней подряд с хотя бы одним сделанным важным; сегодня, пока не сделано, серию не рвёт.
   У работы суббота/воскресенье без выбранных и сделанных — отдых */
/* день из истории; у «all» до 10.12 записи нет — складываем Дела и Работу */
function pkHist(type,day){const d=(S.days||{})[day]||{},k=PK_SYS[type];if(d[k])return d[k];
  if(type==="all"){const a=d.dela||{},b=d.work||{};return{picked:(a.picked||0)+(b.picked||0),done:(a.done||0)+(b.done||0),star:(a.star||0)||(b.star||0)}}
  return{picked:0,done:0}}
function pickStreak(type,upto){let n=0,day=upto||dayISO();
  const today=dayISO();
  for(let i=0;i<400;i++){const s=day===today?pickStats(type,day):pkHist(type,day);
    if(s.done>0)n++;
    else if(day===today){}
    else if(type==="работа"&&isWeekend(day)&&!s.picked){}
    else break;
    day=addDays(day,-1)}
  return n}
function pickWeek(type){const out=[];for(let i=6;i>=0;i--){const d=addDays(dayISO(),-i);
  const s=i===0?pickStats(type,d):pkHist(type,d);out.push({day:d,done:s.done||0,picked:s.picked||0,rest:type==="работа"&&isWeekend(d)&&!s.picked&&!s.done})}return out}

/* награды: 1 — «не зря», 3 — «отлично» с конфетти, раз в день на систему */
function pickAward(t){if(HOME_DAY()&&t.prio==="hi"&&!t.link&&!t.routine&&!isPick(t))t.pick={day:dayISO(),star:!S.tasks.some((x)=>x!==t&&isStar(x)),at:NOW()};   /* 20.12: сделанное главное — в историю дня, откуда бы ни пришла звёздочка */
  if(!isPick(t)||!PK_SYS[t.type])return;const day=dayISO();
  pickRecord();const d=S.days[day].all,n=d.done;d.aw=d.aw||0;
  const name="";
  if(n>=PICK_GOAL&&d.aw<PICK_GOAL){d.aw=PICK_GOAL;confetti();note("🔥 Отличный день")}
  else if(n>=1&&d.aw<1){d.aw=1;note("День не зря ✓ — первое "+(HOME_DAY()?"главное":"важное"))}}
const _markDonePick=markDone;
markDone=function(t){const was=t.done;_markDonePick(t);if(!was)pickAward(t)};

/* вчерашние несделанные важные: предложение перенести (один раз в день) */
function pickCarry(type){const y=addDays(dayISO(),-1),ty=pkTypes(type);
  return S.tasks.filter((t)=>ty.includes(t.type)&&!t.done&&!t.archived&&!t.link&&t.pick&&t.pick.day===y)}
function pickCarryAll(type){pushUndo();pickCarry(type).forEach((t)=>setPick(t,t.pick.star&&!pickList(type).some((x)=>x.pick.star)?"star":"imp",true));save();render()}
function pickCarryNo(type){S.day.pkNo=S.day.pkNo||{};S.day.pkNo[type]=1;save();render()}

/* выбор задачи в ячейку: список сегодняшних задач этой системы, «＋ Новая задача» и (old) замена уже выбранной */
function pickNew(type,mode,x,y,old){closePop();
  const w=el("div","pop pknew"),i=el("input","hin");i.type="text";i.placeholder="Новая задача, можно «в 15:00 30 мин»";i.setAttribute("enterkeyhint","done");w.appendChild(i);
  w.style.cssText="position:fixed;left:"+Math.max(8,Math.min(x,innerWidth-300))+"px;top:"+Math.min(y,innerHeight-70)+"px;z-index:400;padding:8px;width:290px";
  document.body.appendChild(w);i.focus();
  const shut=()=>{w.remove();document.removeEventListener("pointerdown",out,true)},out=(e)=>{if(!w.contains(e.target))shut()};
  setTimeout(()=>document.addEventListener("pointerdown",out,true),0);
  i.onkeydown=(e)=>{if(e.key==="Escape"){e.stopPropagation();shut()}
    else if(e.key==="Enter"&&i.value.trim()){const q=parseQuick(i.value);if(!q.name)return;pushUndo();
      const pj=q.pid&&(S.projects||[]).find((x)=>x.id===q.pid),ty=type==="all"?(pj&&pj.type==="работа"?"работа":"дела"):type;
      const t=makeTask({name:q.name,at:q.at,min:q.min||0,project:q.pid,till:q.till,fix:q.fix},{where:ty==="дела"?"today":"",status:ty==="работа"?"todo":""});t.type=ty;
      if(q.due)dueSync(t,q.due);if(old)setPick(old,null,true);setPick(t,mode,true);shut();save();render()}}}
function pickChoose(type,mode,x,y,old){const day=dayISO(),ty=pkTypes(type);
  const cand=S.tasks.filter((t)=>ty.includes(t.type)&&!t.done&&live(t)&&!isPick(t,day)&&
    (t.type==="дела"?t.where==="today"||t.due===day:["todo","doing","wait"].includes(t.status)));
  const more=S.tasks.filter((t)=>ty.includes(t.type)&&!t.done&&live(t)&&!isPick(t,day)&&!cand.includes(t)).slice(0,12);
  const take=(t)=>()=>{if(old){pushUndo();setPick(old,null,true);setPick(t,mode,true);save();render()}else setPick(t,mode)};
  const it=[["＋ Новая задача…",()=>setTimeout(()=>pickNew(type,mode,x,y,old),0)],"-",...cand.slice(0,12).map((t)=>[t.name,take(t)])];
  if(more.length)it.push("-",[type==="дела"?"Из других дел ›":type==="all"?"Из других задач ›":"Из проектов ›",null,()=>more.map((t)=>[t.name,take(t)])]);
  popup(x,y,it)}

/* полоска над списком и канбаном */
function pickStrip(host,type,thin){
  type=type||UI.sys;const day=dayISO(),list=pickList(type,day),s=pickStats(type,day),lv=pickLevel(s.done),work=type==="работа";
  const w=el("section","pk"+(work?" work":""));w.dataset.sys=type;
  const top=el("div","pk-top"),bar=el("div","pk-bar");
  for(let i=0;i<PICK_GOAL;i++)bar.appendChild(el("i",i<s.done?"on":null));
  const lab=pkLabFill(el("div","pk-lab"),lv);
  const st=el("div","pk-streak");st.title="Дней подряд «не зря»";st.insertAdjacentHTML("beforeend",ico("flame",15));st.append(el("b",null,String(pickStreak(type))));
  top.append(el("h4",null,type==="all"?"Тройка дня":"Три дела дня"),bar,lab,st);w.appendChild(top);
  const row=el("div","pk-row");
  const star=list.find((t)=>t.pick.star),rest=list.filter((t)=>t!==star);
  const slot=(t,isS)=>{const b=el("button","pk-slot"+(t?(pickDoneOn(t,day)?" done":"")+(t.tm&&t.tm.run?" run":""):" empty")+(isS?" star":""));b.type="button";
    if(t){b.dataset.pid=t.id;b.append(el("span","pk-ic",isS?"★":(pickDoneOn(t,day)?"✓":"◆")),el("span","pk-nm",t.name));b.title=t.name+(isS?" — главное":" — важное");
      const open=()=>{UI.open=t.id;render();const c=document.querySelector('#view .card[data-cid="'+t.id+'"]');if(c)c.scrollIntoView({block:"center",behavior:"smooth"})};
      /* клик по выбранному: заменить выбор, убрать или открыть (сделанное засчитано — открывается сразу) */
      b.onclick=(e)=>{if(pickDoneOn(t,day)){open();return}e.stopPropagation();const r=b.getBoundingClientRect();
        popup(r.left,r.bottom+6,[["Выбрать другое…",()=>setTimeout(()=>pickChoose(type,isS?"star":"imp",r.left,r.bottom+6,t),0)],["Убрать из важных",()=>setPick(t,null)],"-",["Открыть задачу",open]])};
      onMenu(b,(x,y)=>popup(x,y,[[isS?"◆ Сделать важным":"★ Сделать главным",()=>setPick(t,isS?"imp":"star")],["Убрать из важных",()=>setPick(t,null)],"-",["Открыть задачу",open]]))}
    else{b.append(icoEl(isS?"star":"imp",16,"pk-ic"),el("span","pk-nm",isS?"главное":"важное"));b.title=isS?"Выбрать главное":"Добавить важное";
      b.onclick=(e)=>{e.stopPropagation();const r=b.getBoundingClientRect();pickChoose(type,isS?"star":"imp",r.left,r.bottom+6)}}
    pkDrop(b,isS?"star":"imp");return b};
  row.appendChild(slot(star,true));
  rest.forEach((t)=>row.appendChild(slot(t,false)));
  for(let i=rest.length;i<2;i++)row.appendChild(slot(null,false));
  w.appendChild(row);
  const carry=pickCarry(type);
  if(carry.length&&!lvAskRows().length&&!(S.day.pkNo&&S.day.pkNo[type])){   /* 20.12: пока открыт вопрос «Вчера осталось», второго не задаём */const c=el("div","pk-carry");
    c.appendChild(el("span",null,"Вчера не сделано: "+carry.map((t)=>t.name).join(", ")));
    const a=el("button","chipb on","Перенести в важные"),n=el("button","chipb","Нет");a.type=n.type="button";a.onclick=()=>pickCarryAll(type);n.onclick=()=>pickCarryNo(type);
    c.append(a,n);w.appendChild(c)}
  if(thin){   /* тонкая строка: чёрточки и «0/3», выбор — во всплывающем списке (по наведению и по клику) */
    w.classList.add("pk-thin");w.classList.toggle("open",!!UI.pkOpen);
    const line=button("pk-line");line.type="button";line.title="Три дела дня: "+lv.t+" — "+lv.h;
    const b2=el("span","pk-mini");for(let i=0;i<PICK_GOAL;i++){const t=[star,...rest][i];b2.appendChild(el("i",t&&pickDoneOn(t,day)?"on":t?"set":null))}
    line.append(b2,el("span","pk-cnt","Три дела · "+s.done+"/"+PICK_GOAL));
    line.onclick=(e)=>{e.stopPropagation();UI.pkOpen=!UI.pkOpen;w.classList.toggle("open",UI.pkOpen)};
    const pop=el("div","pk-pop");[...w.children].forEach((c)=>pop.appendChild(c));pop.querySelector(".pk-top").remove();
    w.append(line,pop)}
  host.appendChild(w);return w}
/* задачу можно бросить в ячейку полоски */
function pkDrop(b,mode){b.addEventListener("dragover",(e)=>e.preventDefault());b.dataset.pkmode=mode}

/* клавиши при наведении на карточку: S — главное, I — важное */
let PK_HOVER=null;
document.addEventListener("mouseover",(e)=>{const c=e.target.closest&&e.target.closest(".card[data-cid],.ln-r[data-ln]");PK_HOVER=c?c.dataset.cid||c.dataset.ln:null});
document.addEventListener("keydown",(e)=>{
  const tg=e.target;if(tg&&(tg.tagName==="INPUT"||tg.tagName==="TEXTAREA"||tg.isContentEditable)||e.metaKey||e.ctrlKey||e.altKey)return;
  const k=e.key.toLowerCase(),t=PK_HOVER&&byId(PK_HOVER);if(!t)return;
  if(HOME_DAY()){if("sыiш".includes(k)){e.preventDefault();setMain(t)}return}
  if(k==="s"||k==="ы"){e.preventDefault();setPick(t,isStar(t)?"imp":"star")}
  else if(k==="i"||k==="ш"){e.preventDefault();setPick(t,isPick(t)?null:"imp")}});
