/* ---------- 20.12 (OPEN п. 149, макет mockups/live-day-v1.html) · «Живой день» ----------
   Ответ на дело всегда один из трёх: «Сделано», «Позже» (через 30 минут / после следующего / вечером) или «Не сегодня»
   (завтра, день, без даты, «Жду», не нужно). Одни и те же ответы на «Сейчас», в меню карточки и в окне на Mac (mac-acts: later, out).
   Несделанное со вчера остаётся в «Сегодня», но с вопросом: S.day.ask {k:"left", rows:[{id,v}]} — на месте «Сейчас» и утром.
   Тем же списком спрашиваем «Что успел?» после отлучки и про дела, время которых прошло (features/lane.js).
   У задачи: moved — сколько раз её переносили на другой день; tm.off — отложена, таймер на паузе её «текущей» больше не делает. */
const LV_THIRD=3;   /* каждый третий перенос спрашивает, что с делом не так */
/* у шага отвечают за задачу, в которой он лежит; утро и вечер (routine) живут по своим правилам */
const lvTop=(t)=>t&&t.link&&byId(t.link)||t;
const lvOk=(t)=>{t=lvTop(t);return !!t&&!t.done&&!t.archived&&!t.routine&&!t.tplVer&&!t.link&&(t.type==="дела"||t.type==="работа")};
/* зал, еда, привычка со временем: сами появляются каждый день, поэтому «Не сегодня» у них — «Пропустить сегодня» */
const lvDaily=(t)=>!!t&&!!(t.habit||t.tpl);
/* завтра вернётся само: ещё и шаг программы — ему не «завтра», а «пропустить» */
const lvSelf=(t)=>lvDaily(t)||!!(t&&t.prog);
const lvDays=["воскресенье","понедельник","вторник","среду","четверг","пятницу","субботу"],lvDayIn=(iso)=>iso===dlTom()?"завтра":"в "+lvDays[fromISO(iso).getDay()];
const lvIso=(v)=>/^\d{4}-\d\d-\d\d$/.test(v||"");
/* сколько раз дело уже съезжало: нажатия «не сегодня» (moved), дни молчания (carry) и просроченная дата Работы */
const lvNth=(t)=>(+t.moved||0)+(+t.carry||0)+(t.type==="работа"&&t.due&&t.due<dayISO()?daysSince(t.due,dayISO()):0);
/* ушло с сегодня — уже не главное сегодня (и вчера не сделанное главное больше не спрашиваем) */
const lvUnpick=(t)=>{if(HOME_DAY())mainKeep(t);else if(t.pick&&t.pick.day<=dayISO())delete t.pick};   /* 20.12: в новом виде звёздочка уезжает вместе с делом */
/* перенос считается, только если дело стояло на сегодня или уже просрочено: разложить запас по дням — не перенос */
const lvHere=(t)=>dlOnDay(t,dayISO())||!!t.due&&t.due<dayISO();
function lvSlip(t,add){const n=lvNth(t)+(add||0);if(n)t.moved=n;else delete t.moved;delete t.carry}

/* во сколько встанет, если отложить: считает лента (features/lane-core.js, lnLater). {m, from, after} или {why} — почему нельзя */
function lvLaterAt(t,k){const c=lnCalc();if(k==="after"&&!HOME_DAY())return lvAfterOld(t,c);const x=c.list.find((y)=>y.id===t.id)||lnItem(t,c.now,0),l=c.list.includes(x)?c.list:[x,...c.list],r=lnLater(c.now,l,c.run,c.end,t.id,k);if(r)return r;
  if(k==="30"&&x.till==null){return lnUp5(c.now+30)<1260+bedRel()?lnLate30(c.now,l,c.run,c.end,t.id):{why:"уже ночь"}}   /* до вечера не влезает, но ещё не отбой: можно */
  if(k==="after"&&!l.some((y)=>y!==x))return {why:"дальше пусто"};
  return {why:x.till!=null&&x.till<c.end?"не успеешь до "+lnTm(x.till):"не влезет до вечера"}}
/* прежняя Главная показывает день по времени: «после следующего» там — время сразу за ним */
function lvAfterOld(t,c){const run=lnLive(),n=run&&run!==t?run:heroList().all.find((x)=>x!==t);if(!n)return {why:"дальше пусто"};
  const a=lnAt(n),len=lnLen(n),m=lnUp5((n===run||a==null?c.now:Math.max(c.now,a))+len+(len>=30?10:5));return m+lnLen(t)<=c.end?{m,from:m,after:n.id}:{after:n.id,why:"не влезет до вечера"}}
const lvCut=(s,n)=>s.length>n?s.slice(0,n-1).trim()+"…":s;
function lvLaterOpts(t){return [["30","Через 30 минут"],["after","После следующего"],["eve",planNow()<1140?"Вечером":"Через час"]].map(([k,l])=>{const o=lvLaterAt(t,k),n=k==="after"&&(byId(o.after)||(lnCalc().rows.find((r)=>r.x&&r.x.id!==t.id)||{x:{}}).x.t);
  return Object.assign({k,l:n?"После «"+lvCut(n.name,22)+"»":l},o)})}

/* остановить таймер отложенного дела: «В процессе» остаётся как было (пауза кнопкой переводит Работу в «Жду») */
function lvStop(t){[t,...kidsOf(t),...(t.bk?bkKids(t).flatMap((m)=>[m,...kidsOf(m)]):[])].forEach((x)=>{if(!x.tm)return;const st=x.status;if(x.tm.run)pauseT(x);x.status=st;x.tm.off=1})}
/* время из плана: «Позже» его меняет, а на другой день дело уходит с прежним */
function lvWas(t){const d=dayISO(),w=S.day.was&&S.day.was.d===d?S.day.was:S.day.was={d,at:{}};if(!(t.id in w.at))w.at[t.id]=t.at||""}
const lvAskDrop=(id)=>{const a=S.day.ask;if(a&&a.rows.some((r)=>r.id===id)){a.rows=a.rows.filter((r)=>r.id!==id);if(!a.rows.length)S.day.ask=null}};
/* ответ из окошка на Mac (INTEGRATION.md п. 0.17): сохраняет и перерисовывает тот, кто зовёт; Cmd+Z возвращает */
function lvMacAct(t,x){pushUndo();const b=BATCH,to=String(x.to||"");BATCH=true;
  try{if(x.act==="later"){if(dayOf(+x.at)===dayISO())lvLater(t,String(x.time||""),{k:x.k,after:String(x.after||""),from:hmOf(x.from)==null?null:dlM(hmOf(x.from))})}else if(lvIso(to)||["none","wait","del"].includes(to))lvOut(t,to)}finally{BATCH=b}}
const lvSay=(s)=>{if(!BATCH){save();render();note(s+" · Cmd+Z вернёт")}};

/* o — чем ответили: k "30" — место держим, "after" — встаёт следом за o.after, иначе время «не раньше» */
function lvLater(t,hm,o){t=lvTop(t);if(!lvOk(t)||hmOf(hm)==null)return false;o=o||{};
  pushUndo();const L=lnCalc().list.filter((x)=>x.id!==t.id);   /* порядок — до того, как остановим таймер: по нему обещали время */
  lvWas(t);lvStop(t);lvSlip(t);delete t.aa;delete t.nolate;
  const aft=o.k==="after"&&L.some((x)=>x.id===o.after)?o.after:"",l0=lnFree(lnHead(L)),ids=lnPlace(l0,{id:t.id,from:o.from!=null?o.from:lvFixed(t)?dlM(hmOf(hm)):null},aft).map((x)=>x.id);lnUnhold(t.id);
  if(HOME_DAY()&&aft&&!lvFixed(t)){t.at=o.from!=null?heroHM(o.from):"";if(t.at)lnHold(t.id,"by",[aft,t.at]);lnSetLine(ids)}
  else{t.at=o.from!=null&&!lvFixed(t)?heroHM(o.from):hm;lnOffLine(t.id);if(o.k==="30")lnHold(t.id,"at",t.at)}
  if(t.type==="дела"){if(t.where!=="today"||t.due&&t.due!==dayISO())dueSync(t,dayISO())}
  else{if(t.due&&t.due!==dayISO())t.due=dayISO();if(t.status!=="doing")t.status="todo"}
  /* порядок руками увёл бы его в другое время или переставил бы соседей: ставим ровно туда, куда обещали, остальные стоят как стояли (то же показывает окно на Mac). У «ровно» место по времени, сверяем только соседей */
  if(!aft&&HOME_DAY()){const of=(l)=>l.filter((x)=>!lvFixed(t)||x!==t.id).join();if(of(lnCalc().list.map((x)=>x.id))!==of(ids))lnSetLine(ids)}
  lvAskDrop(t.id);logA("позже: "+nmq(t)+" → "+hm);lvSay("«"+t.name+"» — в "+hm);return true}
/* to: день ГГГГ-ММ-ДД, "none" — без даты, "wait" — «Жду», "del" — не нужно */
function lvOut(t,to,e){t=lvTop(t);if(!lvOk(t))return false;if(t.bk)return bkOut(t,to);const day=dayISO(),work=t.type==="работа",nm="«"+t.name+"» — ";
  if(lvSelf(t)){pushUndo();progSkip(t);lvAskDrop(t.id);S.tasks=S.tasks.filter((x)=>x!==t&&x.link!==t.id);if(UI.open===t.id)UI.open=null;logA("пропуск "+nmq(t));lvSay(nm+"сегодня пропускаем");return true}
  if(to==="del"){lvAskDrop(t.id);if(!BATCH&&hasKids(t)){delTask(t,e);return true}
    pushUndo();S.tasks=S.tasks.filter((x)=>x!==t&&x.link!==t.id);if(UI.open===t.id)UI.open=null;logA("не нужно "+nmq(t));lvSay(nm+"убрал");return true}
  const here=lvHere(t);pushUndo();lvStop(t);
  {const w=S.day.was;if(w&&w.d===day&&t.id in w.at)t.at=w.at[t.id]}
  delete t.aa;delete t.nolate;lvAskDrop(t.id);
  if(lvIso(to)){const on=to<day?day:to;lvSlip(t,on>day&&here?1:0);dueSync(t,on);if(work&&!["todo","doing"].includes(t.status))t.status="todo";
    if(on>day)lvUnpick(t);logA("перенос "+on+" "+nmq(t));if(on>day&&UI.view==="home"&&UI.open===t.id&&HOME_DAY())UI.open=null;lvSay(nm+(on>day?lvDayIn(on):"сегодня"));return true}
  if(UI.view==="home"&&UI.open===t.id&&HOME_DAY())UI.open=null;delete t.moved;delete t.carry;lvUnpick(t);t.due="";t.at="";
  if(to==="wait"){if(work)t.status="wait";else t.where="wait"}else if(work)t.status="";else t.where="backlog";
  logA((to==="wait"?"жду ":"без даты ")+nmq(t));lvSay(nm+(to==="wait"?"в «Жду»":"без даты, в «Делах»"));return true}

/* ---------- меню «Позже» и «Не сегодня»: одно и то же на «Сейчас» и в карточке ---------- */
const lvLaterItems=(t)=>lvLaterOpts(lvTop(t)).map((o)=>[o.l,()=>lvLater(t,heroHM(o.m),o),null,o.m!=null?{hint:heroHM(o.m)}:{hint:o.why,off:1}]);
function lvOutItems(t,x,y){const tom=dlTom(),go=(to)=>()=>lvMove(t,to,x,y);if(lvSelf(lvTop(t)))return [["Пропустить сегодня",()=>lvOut(t,"del"),null,{ic:"skip",hint:"завтра вернётся само"}]];
  return [["Завтра",go(tom),null,{ic:"next",hint:WDF[fromISO(tom).getDay()]}],{days:[2,3,4,5,6].map((i)=>{const d=addDays(dayISO(),i);return [WD2[fromISO(d).getDay()],go(d),WDF[fromISO(d).getDay()]+", "+dm(d)]})},"-",
    ["Без даты",go("none"),null,{ic:"list",hint:"в «Дела»"}],["Жду кого-то",()=>lvWaitAsk(t,x,y),null,{ic:"stWait"}],["Уже не нужно",()=>lvOut(t,"del",{clientX:x,clientY:y}),null,{ic:"close"}]]}
const lvLaterMenu=(t,x,y)=>popup(x,y,lvLaterItems(t));
const lvOutMenu=(t,x,y)=>popup(x,y,lvOutItems(t,x,y));
/* третий перенос подряд — вопрос вместо молчаливого «завтра» */
function lvMove(t,to,x,y){const p=lvTop(t),n=lvNth(p)+1;if(!lvIso(to)||!lvHere(p)||Math.floor(n/LV_THIRD)===Math.floor((n-1)/LV_THIRD)){lvOut(p,to);return}
  popup(x,y,[{head:"Переносишь уже "+n+"-й раз. Что с ним делать?"},["Сделать 10 минут сегодня",()=>lvSmall(p)],["Разбить: первый шаг",()=>lvSplitAsk(p,x,y)],["Жду кого-то",()=>lvWaitAsk(p,x,y)],
    ["Уже не нужно",()=>lvOut(p,"del",{clientX:x,clientY:y})],"-",["Всё равно "+lvDayIn(to),()=>lvOut(p,to)]])}
/* начать с малого: остаётся сегодня, но на 10 минут */
function lvSmall(t){pushUndo();if(!(t.min&&t.min<10)&&!t.box)t.min=10;delete t.moved;delete t.carry;if(t.due&&t.due<dayISO())dueSync(t,dayISO());lvAskDrop(t.id);logA("10 минут "+nmq(t));lvSay("«"+t.name+"» — 10 минут сегодня")}
/* первый шаг: обычный шаг внутри задачи, встаёт первым */
function lvSplit(t,txt){const q=parseQuick(txt);if(!q.name)return false;pushUndo();if(t.due&&t.due<dayISO())dueSync(t,dayISO());
  const k=task({name:q.name,min:q.min||10},{type:t.type,where:t.where,status:t.type==="работа"?(t.status||"todo"):"",project:t.project,due:"",link:t.id,rel:"pre"});
  S.tasks.splice(S.tasks.indexOf(t),0,k);delete t.moved;delete t.carry;lvAskDrop(t.id);logA("первый шаг "+nmq(t));lvSay("Первый шаг: «"+q.name+"»");return true}
/* короткий вопрос с полем рядом с кнопкой: чего ждём, какой первый шаг */
function lvInput(x,y,head,ph,ok,skip){closePop();const w=el("div","pop lv-in"),i=el("input","hin"),r=el("div","lv-inr"),b=button("lv-b main","Готово");i.type="text";i.maxLength=200;i.placeholder=ph;i.setAttribute("aria-label",head);
  const go=()=>{const v=i.value.trim();if(!v&&!skip){i.focus();return}w.remove();ok(v)};
  b.onclick=go;r.appendChild(b);if(skip){const s=button("lv-b",skip);s.onclick=()=>{w.remove();ok("")};r.appendChild(s)}
  w.append(el("div","pop-h",head),i,r);w.addEventListener("click",(e)=>e.stopPropagation());document.body.appendChild(w);
  w.style.left=Math.max(8,Math.min(x,innerWidth-w.offsetWidth-8))+"px";w.style.top=Math.max(8,Math.min(y,innerHeight-w.offsetHeight-8))+"px";
  i.onkeydown=(e)=>{e.stopPropagation();if(e.key==="Enter"){e.preventDefault();go()}else if(e.key==="Escape")w.remove()};i.focus()}
function lvWaitAsk(t,x,y){const p=lvTop(t);lvInput(x,y,"Кого или чего ждёшь?","Например, ответ от банка",(v)=>{pushUndo();const b=BATCH;BATCH=true;try{lvOut(p,"wait");if(v)waitAdd(p,v)}finally{BATCH=b}lvSay("«"+p.name+"» — в «Жду»")},"Пропустить")}
const lvSplitAsk=(t,x,y)=>lvInput(x,y,"Какой первый шаг минут на десять?","Например, найти документы",(v)=>lvSplit(t,v));

/* три кнопки ответа: «Сейчас» на Главной и в экране «День» */
function lvActs(t){const w=el("div","lv-acts"),stop=(f)=>(e)=>{e.stopPropagation();if(!UI.homeEdit)f(e)},ok=icoTxt(button("lv-b main ok"),"check","Сделано",18);ok.onclick=stop(()=>{pushUndo();complete(t)});w.appendChild(ok);
  if(!lvOk(t))return w;
  const mk=(cls,ic,label,menu)=>{const b=icoTxt(button("lv-b "+cls),ic,label,18);b.insertAdjacentHTML("beforeend",ico("chev",15));b.setAttribute("aria-haspopup","menu");
    b.onclick=stop(()=>{const r=b.getBoundingClientRect(),on=b.getAttribute("aria-expanded")==="true";closePop();if(on)return;menu(t,r.left,r.bottom+8);b.setAttribute("aria-expanded","true")});return b};
  w.append(mk("later","next","Позже",lvLaterMenu),mk("out","calOut","Не сегодня",lvOutMenu));return w}

/* ---------- «Вчера осталось»: вопрос, а не молчаливый перенос ---------- */
/* зовёт dayRoll до переноса дел на новый день: что осталось несделанным со вчера и с прошедших дат */
function lvLeft(iso){const out=S.tasks.filter((t)=>!t.done&&live(t)&&!t.habit&&t.min!==1&&(t.type==="дела"?t.where==="today"&&t.due!==iso||!!t.due&&t.due<iso&&t.where!=="wait":t.type==="работа"&&(t.status==="todo"||t.status==="doing"||!t.status&&!!t.due&&HOME_DAY())&&(t.due?t.due<iso:!!t.at)));
  return out.sort((a,b)=>(b.type==="дела")-(a.type==="дела")||(+b.carry||0)-(+a.carry||0))}
function lvLeftAsk(list){S.day.ask=list.length?{k:"left",at:NOW(),rows:list.map((t)=>({id:t.id,v:lvFixed(t)?"done":"today"}))}:null}   /* вчерашний созвон скорее состоялся */
/* живые строки вопроса: сделанное, удалённое и уже перенесённое в другом месте выпадает само; «Состоялось?» и «не успел» — прямо из ленты */
function lvAskRows(){const a=S.day&&S.day.ask,day=dayISO();if(!S.day)return [];
  const out=(a?a.rows:[]).map((r)=>({r,t:byId(r.id)})).filter(({t})=>lvOk(t)&&(lvDaily(t)?a.k==="back"&&(t.tplDay||t.hday)===day:t.type==="работа"?(["todo","doing"].includes(t.status)||!t.status&&!!t.due)&&(!t.due||t.due<=day):t.where==="today"||!!t.due&&t.due<=day&&t.where!=="wait"));
  return out.concat(lnMissRows(out.map(({t})=>t.id)))}
function lvAskApply(rows){const back=!!S.day.ask&&S.day.ask.k==="back";pushUndo();const b=BATCH,n={done:0,today:0,out:0,step:0};BATCH=true;
  try{rows.forEach(({r,t})=>{const v=r.v,day=dayISO();
      if(v==="done"){if(t.bk)bkDoneAll(t);if(t.box)S.tasks.forEach((k)=>{if(k.link===t.id&&!k.done)markDone(k)});markDone(t);n.done++}
      else if(v==="today"||v==="small"||v==="split"){if(v==="split"&&r.x)lvSplit(t,r.x);else if(v==="small")lvSmall(t);
        /* «Сегодня» — осознанный ответ: метка «просрочено» снимается, прошедший час тоже (будущий остаётся планом) */
        if(v==="today"&&!back&&!r.k)lvSlip(t);if(t.due&&t.due<day||t.type==="дела"&&t.where!=="today")dueSync(t,day);
        if(t.pick&&t.pick.day<day)setPick(t,t.pick.star&&!pickList("all").some((x)=>x.pick.star)?"star":"imp",true);   /* вчера было главным — остаётся главным, если место свободно */
        /* не успел, но ещё сегодня: срок снимается, дело встаёт первым */
        if(v==="today"){const x=lnItem(t,planNow());if(t.till&&lnGone(x,planNow())){delete t.till;lnFront(t)}else if(back&&lnStale(x,planNow()))lnFront(t)}   /* забытый обед — тоже первым, иначе снова уйдёт в «Не отмечено» */
        const a=hmOf(t.at);if(!back&&a!=null&&!lvFixed(t)&&dlM(a)<planNow()){t.at="";delete t.aa}n.today++}
      else{lvOut(t,v);n.out++}})}
  finally{BATCH=b}
  S.day.ask=null;UI.askTop=0;logA((back?"что успел: ":"разобрано: ")+rows.length);lvSay([n.done&&"сделано "+n.done,n.today&&"сегодня "+n.today,n.out&&"убрал с сегодня "+n.out].filter(Boolean).join(" · ")||"Разобрал")}
const lvFixed=(t)=>hmOf(t.at)!=null&&(t.fix===true||t.fix!==false&&dlFixed(t));
/* вид вопроса: со вчера (left), вернулся (back), прошло время (miss) */
function lvAskHead(rows){const a=S.day.ask,n=rows.length,n1=n===1,k=a&&rows.some(({r})=>!r.k)?a.k:"miss";
  return {k,t:k==="left"?["Со вчера",n1?"Осталось одно дело":"Осталось "+n+" "+plRu(n,["дело","дела","дел"]),"Реши один раз, и "+(n1?"оно больше не висит":"они больше не висят")+". Если молчать, останутся в «Сегодня»."]
    :k==="back"?["С возвращением","Прошло "+hmTxt((NOW()-a.since)/6e4).replace(/ м$/," мин")+". Что успел?","Отметь сделанное. Остальное само встанет дальше по дню."]
    :["Время прошло",n1?"Как с этим делом?":"Как с этими делами?","Ответь, и лента пересчитается."]}}
function lvAskCard(){const rows=lvAskRows();if(!rows.length)return null;
  const n=rows.length,H=lvAskHead(rows),w=el("section","lv-ask"+(n>4?" many":"")),ul=el("div","lv-l"),tom=dlTom();w.dataset.k=H.k;
  const again=()=>{save();const x=lvAskCard();if(x)w.replaceWith(x);else render()},edge=()=>ul.classList.toggle("more",ul.scrollHeight-ul.clientHeight-ul.scrollTop>4);
  ul.onscroll=()=>{UI.askTop=ul.scrollTop;edge()};requestAnimationFrame(()=>{ul.scrollTop=UI.askTop||0;edge()});
  w.append(el("div","lv-k",H.t[0]),el("b","lv-h",H.t[1]),el("p","lv-p",H.t[2]));
  rows.forEach(({r,t})=>{const own=r.k||"",day=lvSelf(t),met=own==="fix"||!own&&H.k==="left"&&lvFixed(t),nth=lvNth(t),hot=H.k==="left"&&!own&&!met&&nth>=LV_THIRD-1,
      row=el("div","lv-r"+(hot?" hot":"")),tx=el("div","lv-t"),p=t.project&&(S.projects||[]).find((x)=>x.id===t.project);row.dataset.lid=t.id;
    const nm=el("b",null,t.name);nm.title="Открыть задачу";nm.onclick=()=>hOpenTask(t);
    const was=t.till?(own==="till"||lnGone(lnItem(t,planNow()),planNow())?"хотел до ":"успеть до ")+t.till:t.due&&t.due<dayISO()&&t.due!==addDays(dayISO(),-1)?"было "+dm(t.due):t.at&&!t.aa?(met||H.k!=="back"?"было в ":"по плану ")+t.at:"";
    tx.append(nm,el("small",null,hot?(nth+1)+"-й день подряд. Может, начать с 10 минут или разбить?":[p?p.name:t.type==="работа"?"Работа":"",t.min?icoMin(t.min):"",was].filter(Boolean).join(" · ")));
    const sg=el("div","lv-sg"),put=(v,l,c)=>{const b=button((r.v===v?"on "+(c||""):"").trim()||null,l);b.dataset.v=v;b.setAttribute("aria-pressed",r.v===v?"true":"false");b.onclick=(e)=>{e.stopPropagation();r.v=v;delete r.x;again()};sg.appendChild(b);return b};
    put("done",met?"Состоялось":"Сделано","ok");if(!met)put("today","Сегодня");
    if(hot){put("small","10 минут");const s=put("split",r.v==="split"&&r.x?"Шаг: "+lvCut(r.x,16):"Разбить");s.onclick=(e)=>{e.stopPropagation();const q=s.getBoundingClientRect();lvInput(q.left,q.bottom+6,"Какой первый шаг минут на десять?","Например, найти документы",(v)=>{r.v="split";r.x=v;again()})}}
    if(day)put("del","Пропустить");else{put(tom,"Завтра");if(met)put("del","Отменилось")}
    if(!day){const own=!["done","today","small","split",tom].includes(r.v)&&!(met&&r.v==="del"),lab={none:"Без даты",wait:"Жду",del:"Не нужно"}[r.v]||(lvIso(r.v)?lvDayIn(r.v):""),b=button("lv-mo"+(own?" on":""),own?lab:"Ещё");b.insertAdjacentHTML("beforeend",ico("chev",13));b.setAttribute("aria-pressed",own?"true":"false");b.setAttribute("aria-haspopup","menu");
      b.onclick=(e)=>{e.stopPropagation();const q=b.getBoundingClientRect(),set=(v)=>()=>{r.v=v;delete r.x;again()};
        popup(q.left,q.bottom+6,[{days:[2,3,4,5,6].map((i)=>{const d=addDays(dayISO(),i);return [WD2[fromISO(d).getDay()],set(d),WDF[fromISO(d).getDay()]+", "+dm(d)]})},"-",["Без даты",set("none"),null,{ic:"list",hint:"в «Дела»"}],["Жду кого-то",set("wait"),null,{ic:"stWait"}],["Уже не нужно",set("del"),null,{ic:"close"}]])};sg.appendChild(b)}
    row.append(tx,sg);ul.appendChild(row)});
  const ft=el("div","lv-f"),ok=button("lv-b main","Готово");ok.onclick=(e)=>{e.stopPropagation();lvAskApply(lvAskRows())};ft.appendChild(ok);
  if(n>1&&H.k!=="miss"){const v=H.k==="back"?"done":tom,all=button("lv-b",v==="done"?"Всё сделал":"Всё на завтра");all.onclick=(e)=>{e.stopPropagation();const rs=lvAskRows();rs.forEach(({r})=>{r.v=v});lvAskApply(rs)};ft.appendChild(all)}
  if(S.day.phase==="day"&&planNow()>=lnEnd()){const e=icoTxt(button("lv-b"),"moon","Начать вечер",18);e.onclick=(ev)=>{ev.stopPropagation();eclStart()};ft.appendChild(e)}   /* вечер вопросом не загораживаем */
  w.append(ul,ft);return w}
/* «Перенести ›» в меню карточки: сегодняшнему — все ответы, остальным — вернуть на сегодня или на другой день; шагам и привычкам — как раньше */
function lvMoveItems(t,x,y){const hour=["На 1 час",()=>plusHour(t)];if(t.link||!lvOk(t))return [hour,["На завтра",()=>toTomorrow(t)]];
  if(lvSelf(t))return (t.tplDay||t.hday||t.pday)===dayISO()?[hour,...lvLaterItems(t),"-",...lvOutItems(t,x,y)]:[hour];
  const on=dlOnDay(t,dayISO()),out=lvOutItems(t,x,y).slice(0,-1);out[0][0]="На завтра";   /* «не нужно» здесь — обычное «Удалить» */
  return on?[hour,...lvLaterItems(t),"-",...out]:[["На сегодня",()=>lvOut(t,dayISO()),null,{ic:"sun"}],...out]}
