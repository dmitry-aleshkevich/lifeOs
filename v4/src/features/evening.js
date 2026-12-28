/* ---------- 11.12 (OPEN п. 51): вечер «Закрыть день» и утро «План готов» (макет mockups/evening-v2-1…4.png, решения — NOW.md) ----------
   Один экран, шаги: Завтра (5 мин) → Отметить (2) → Агент (без времени) → Финансы (5, только без замера за день) → Итог.
   «Закрыть день» — сценарий с таймерами: таймер шага стартует сразу, его можно остановить, после конца — перерасход.
   «Открыть вечер» — только посмотреть: таймеров нет. «Пауза» сохраняет шаг, плашка возвращает к нему.
   После «Итога» сразу стартует вечерняя рутина; после неё — «Спокойной ночи».
   Данные: S.day.close {k — шаг, run, t {шаг: {acc, seg, off}}, ans {вопрос: ответ}, hide [id], at, done}; S.days[день].closed / .best;
   тройка на завтра — то же поле pick с датой завтра; версии утра и вечера на завтра — S.next (features/dial.js). */
const ECL=[["tom","Завтра",5],["mark","Отметить",2],["agent","Агент",0],["fin","Финансы",5],["sum","Итог",0]];
const FIN_BOT="https://t.me/Finance_aleshkevich_bot";
const finMeasured=()=>!!(typeof FIN_DOC!=="undefined"&&FIN_DOC&&FIN_DOC.day===dayISO());
/* 15.12 (п. 113): вечер в два шага — «Завтра» и «Отметить», потом итог. Шаги «Агент» и «Финансы» убраны
   (вопросы агента дублировали шаг «Завтра», финансы ведутся в чате); «лучшее за день» переехало в «Отметить» */
const eclSteps=()=>ECL.filter(([k])=>k!=="fin"&&k!=="agent");
const eclOpen=()=>!!(S&&S.day&&S.day.close&&!S.day.close.done&&!HOME_DAY());   /* 20.12 (п. 149): в новом виде вечер — один экран, screens/night.js */
const eclView=()=>!!UI.eveView&&!(eclOpen()&&S.day.phase==="evening");
function eclCur(){const st=eclSteps(),k=eclView()?(UI.eveStep||"tom"):(S.day.close&&S.day.close.k)||"tom";
  if(st.some((x)=>x[0]===k))return k;const i=ECL.findIndex((x)=>x[0]===k);return (st.find((x)=>ECL.findIndex((y)=>y[0]===x[0])>i)||st[st.length-1])[0]}
function eclT(k){const c=S.day.close;c.t=c.t||{};return c.t[k]||(c.t[k]={acc:0,seg:0})}
const eclEl=(k)=>{const x=eclT(k);return x.acc+(x.seg?NOW()-x.seg:0)};
function eclStop(){const c=S.day.close;if(!c||!c.k)return;const x=eclT(c.k);if(x.seg){x.acc+=Math.max(0,NOW()-x.seg);x.seg=0}}
function eclRun(){const c=S.day.close,x=eclT(c.k);if(c.run&&!x.off&&!x.seg)x.seg=NOW()}
/* старт и продолжение после паузы */
function eclStart(){if(HOME_DAY()){ntStart();return}UI.eveView=false;UI.peek="";
  if(!S.day.close||S.day.close.done)S.day.close={k:UI.eveStep&&ECL.some((x)=>x[0]===UI.eveStep)?UI.eveStep:"tom",run:true,t:{},ans:{},hide:[],at:NOW()};
  UI.eveStep="";S.day.close.run=true;S.day.phase="evening";S.day.evening=true;S.day.close.k=eclCur();eclRun();logA("закрыть день: старт");save();render()}
function eclGo(k){if(eclView()){UI.eveStep=k;render();return}eclStop();S.day.close.k=k;eclRun();save();render();scrollTo(0,0)}
function eclNext(){const st=eclSteps(),i=st.findIndex((x)=>x[0]===eclCur());if(i<st.length-1)eclGo(st[i+1][0]);else if(!eclView())eclFinish()}
function eclToggle(){const x=eclT(S.day.close.k);if(x.seg){eclStop();x.off=1}else{x.off=0;x.seg=NOW()}save();eclPaint()}
function eclPause(){eclStop();S.day.close.run=false;S.day.phase="day";S.day.evening=false;logA("закрыть день: пауза на шаге "+S.day.close.k);save();render()}
/* конец: день закрыт → план на завтра запомнен → вечерняя рутина, первый пункт стартует сразу */
function eclFinish(){eclStop();const c=S.day.close,day=dayISO(),tom=dlTom();c.done=NOW();c.k="sum";
  S.days=S.days||{};(S.days[day]=S.days[day]||{}).closed=NOW();
  const mv=dlVer("morning",tom),old=S.next&&S.next.d===tom?S.next:{};
  S.next=Object.assign({},old,{d:tom,at:NOW(),morning:old.morning||(mv?mv.id:"")});
  logA("день закрыт");
  const items=rItems("evening");
  if(!items.length||items.every((t)=>t.done)){S.day.phase="closed";bedMark();save();render();return}
  S.day.phase="evening";S.day.evening=true;save();render();
  const first=items.find((t)=>!t.done&&t.min>0);if(first){startT(first);render()}}
setInterval(()=>{try{eclPaint()}catch{}},1000);
function eclPaint(){const b=document.getElementById("ecltm");if(!b||!eclOpen())return;const k=S.day.close.k,lim=(ECL.find((x)=>x[0]===k)||[])[2]||0,ms=eclEl(k),run=!!eclT(k).seg;
  const over=lim&&ms>lim*6e4,txt=lim?(over?"+":"")+mmss(Math.abs(lim*6e4-ms)):mmss(ms);
  b.classList.toggle("over",!!over);b.classList.toggle("off",!run);b.classList.toggle("free",!lim);
  const t=b.querySelector(".tt");if(t&&t.textContent!==txt)t.textContent=txt;const ic=run?"pause":"play";if(b.dataset.ic!==ic){b.dataset.ic=ic;b.querySelector(".ti").innerHTML=ico(ic,13)}
  b.title=(run?"Остановить таймер шага":"Запустить таймер шага")+(lim?" · на шаг "+lim+" мин":"")}

/* ---------- данные вечера ---------- */
const eclTyp=(t)=>t.type==="работа"?"Работа":"Дела";
const eclWorkMin=()=>{const day=dayISO();return Math.round(S.tasks.filter((t)=>t.type==="работа").reduce((a,t)=>a+(t.done?(t.doneAt&&dayOf(t.doneAt)===day?t.spent||0:0):spentOf(t)),0)/6e4)};
function eclHab(){const day=dayISO(),l=(S.habits||[]).filter((h)=>habitApplies(h,day)&&!habitSkipped(h.id,day));return {done:l.filter((h)=>habitHit(h,day)).length,all:l.length}}
function eclStats(){const day=dayISO(),p=typeof smokeOf==="function"?smokeOf():null,out=[];
  out.push(["star",pickStats("all").done+"/3","тройка"]);out.push(["work",hmTxt(eclWorkMin()),"работа"]);
  const h=eclHab();if(h.all)out.push(["habits",h.done+"/"+h.all,"привычки"]);
  if(p){try{const s=smNow(p);if(s.on||s.n)out.push(s.on?["ban",s.run,"не курю"]:["cig",String(s.n),"сигарет"])}catch{}}
  return out}
/* серия закрытых вечеров: сегодня считается, если закрыт или идёт закрытие */
function eclStreak(){let n=0,d=dayISO();if(!((S.days||{})[d]||{}).closed&&!eclOpen())d=addDays(d,-1);else if(!((S.days||{})[d]||{}).closed){n=1;d=addDays(d,-1)}
  for(let i=0;i<400&&((S.days||{})[d]||{}).closed;i++){n++;d=addDays(d,-1)}return n}
const eclHidden=(t)=>!!(S.day.close&&(S.day.close.hide||[]).includes(t.id));
function eclCands(){const day=dayISO(),tom=dlTom(),onTom=(t)=>dlOnDay(t,tom),G=[];
  const miss=dlTasks(day).filter((t)=>!t.done&&!onTom(t)&&!eclHidden(t));
  G.push(["miss","Не успел сегодня",miss.map((t)=>({t,meta:[eclTyp(t),t.min?hmTxt(t.min):"",+t.carry>=2?"переносишь "+((+t.carry)+1)+"-й день":""],hot:+t.carry>=2}))]);
  const end=addDays(tom,3),due=S.tasks.filter((t)=>(t.type==="дела"||t.type==="работа")&&!t.done&&!t.archived&&!t.tpl&&!t.routine&&!t.link&&!t.habit&&t.due&&t.due>tom&&t.due<=end&&!onTom(t)&&!dlOnDay(t,day)&&!eclHidden(t));
  G.push(["due","Срок и дата",due.map((t)=>({t,meta:[eclTyp(t),t.min?hmTxt(t.min):"","срок "+dm(t.due)]}))]);
  const ag=[];S.tasks.filter((t)=>t.type==="работа"&&!t.done&&!t.archived&&t.status==="wait"&&t.waitUntil&&t.waitUntil<=tom&&!onTom(t)&&!eclHidden(t))
    .forEach((t)=>ag.push({t,meta:["Работа","«Жду» — пора напомнить"]}));
  (S.habits||[]).filter((h)=>!h.daily&&!h.auto&&habitApplies(h,tom)).forEach((h)=>{const n=habitRun(h,day,true);if(n>=3&&!S.tasks.some((t)=>!t.done&&t.name===h.name&&onTom(t)))ag.push({h,meta:["привычка","не было "+n+" "+plRu(n,["день","дня","дней"])]})});
  G.push(["agent","Агент предлагает",ag]);return G}
/* на завтра: дела — в «Завтра», работа — со сроком завтра; убрать — из планов (дела в «Дела», у работы снимается срок) */
function eclToTom(t){const tom=dlTom();pushUndo();if(t.type==="дела"){t.where="tomorrow";if(t.due&&t.due!==tom)t.due=""}else{t.due=tom;if(!["todo","doing","wait"].includes(t.status))t.status="todo"}delete t.carry;
  logA("на завтра "+nmq(t));save();render()}
function eclDrop(t,fromTom){pushUndo();if(isPick(t,dlTom()))delete t.pick;
  if(t.type==="дела"){t.where="backlog";t.due="";t.at=""}else if(fromTom){t.due="";t.at=""}else{S.day.close=S.day.close||{};(S.day.close.hide=S.day.close.hide||[]).push(t.id)}
  delete t.carry;logA("убрано из планов "+nmq(t));save();render()}

/* ---------- экран ---------- */
function closeDayScreen(v){const view=eclView(),cur=eclCur(),st=eclSteps(),idx=st.findIndex((x)=>x[0]===cur),w=el("div","ecl");w.dataset.step=cur;if(view)w.classList.add("view");
  const top=el("div","ecl-top"),tt=el("div","ecl-ttl"),d=new Date(NOW());
  tt.appendChild(icoTxt(el("h2"),"moon",view?"Вечер":"Закрыть день",24));
  tt.appendChild(el("small",null,WDF[fromISO(dayISO()).getDay()]+", "+fromISO(dayISO()).getDate()+" "+MONN[fromISO(dayISO()).getMonth()]+" · "+hm2(d.getHours()*60+d.getMinutes())+(view?" · только посмотреть, таймеры не идут":"")));
  const sp=el("div","ecl-steps");st.forEach(([k,n],i)=>{const b=button("ecl-st"+(k===cur?" on":"")+(i<idx?" past":""));b.dataset.k=k;b.append(el("i",null,String(i+1)),el("span",null,n));b.onclick=()=>eclGo(k);sp.appendChild(b)});
  const hb=el("div","ecl-hb");
  if(view){const go=icoTxt(button("ecl-go"),"moon","Закрыть день",15);go.id="eclgo";go.title="Запустить сценарий с таймерами";go.onclick=eclStart;
    const bk=icoBtn("chipb","close","Закрыть",16);bk.id="eclback";bk.onclick=()=>{UI.eveView=false;UI.eveStep="";render()};hb.append(go,bk)}
  else{const tm=button("ecl-tm");tm.id="ecltm";tm.append(el("span","ti"),el("span","tt"));tm.onclick=eclToggle;
    const pk=icoBtn("chipb","list","Все дела",16);pk.id="eclpeek";pk.onclick=()=>{UI.peek="evening";render()};
    const sk=icoBtn("chipb","skip","Сразу к рутине",16);sk.id="eclskip";sk.onclick=eclFinish;
    const ps=icoBtn("chipb","pause","Пауза — вечер сохранится, плашка вернёт сюда",16);ps.id="eclpause";ps.onclick=eclPause;hb.append(tm,pk,sk,ps)}
  top.append(tt,sp,hb);w.appendChild(top);
  if(cur!=="sum"){const ln=el("div","ecl-today");ln.appendChild(el("span",null,"Сегодня:"));eclStats().forEach(([ic,v,l])=>{const s=icoTxt(el("b","ecl-num"),ic,v,14);s.title=l;ln.appendChild(s)});
    ln.appendChild(el("span","sp","итог дня — на последнем шаге"));w.appendChild(ln)}
  const body=el("div","ecl-body");w.appendChild(body);
  ({tom:eclTom,mark:eclMark,agent:eclAgent,fin:eclFin,sum:eclSum})[cur](body,view);
  v.appendChild(w);eclPaint()}
const eclNextBtn=(label,id)=>{const b=icoTxt(button("ecl-next"),"next",label,15);b.id=id||"eclnext";b.onclick=eclNext;return b};
const eclFoot=(host,note,...btns)=>{const f=el("div","ecl-foot");f.appendChild(el("small",null,note||""));const r=el("div","ecl-fb");btns.forEach((b)=>r.appendChild(b));f.appendChild(r);host.appendChild(f)};

/* шаг 1 «Завтра» (14.12, OPEN п. 102, макет mockups/evening-tom-v3.png): несделанное свёрнуто · тройка выбирается из окошек ·
   задачи — обычные карточки (галочка, меню, перетаскивание) · на круге — «сейчас» */
const ECL_OPEN="lifeos.v4.eclmiss";
function eclCard(t,toTom){const li=card(t,{noAt:true});li.querySelectorAll(":scope>.x,:scope>.mins,:scope>.mzz").forEach((n)=>n.remove());
  if(t.at)li.appendChild(el("span","at",t.at));
  if(toTom){const b=button("ecl-tom","→ завтра");b.title="Перенести на завтра";b.onclick=(e)=>{e.stopPropagation();eclToTom(t)};li.insertBefore(b,li.querySelector(":scope>.more"))}
  li.draggable=true;li.addEventListener("dragstart",(e)=>{e.dataTransfer.setData("text/ecl",t.id);e.dataTransfer.effectAllowed="move"});return li}
function eclDropZone(n,fn){n.addEventListener("dragover",(e)=>{if(!e.dataTransfer.types.includes("text/ecl"))return;e.preventDefault();e.stopPropagation();n.classList.add("over")});
  n.addEventListener("dragleave",()=>n.classList.remove("over"));
  n.addEventListener("drop",(e)=>{const t=byId(e.dataTransfer.getData("text/ecl"));n.classList.remove("over");if(!t)return;e.preventDefault();e.stopPropagation();fn(t)})}
/* выбор в окошко тройки: всё живое из Работы и Дел (сначала сегодняшнее и завтрашнее), поиск, Enter — новая задача */
function eclPicker(mode,tom){const w=el("div","ecl-pick"),inp=el("input","ecl-in"),list=el("div","ecl-opts");inp.placeholder="Найти задачу или вписать новую…";inp.value=UI.eclQ||"";
  const day=dayISO(),all=S.tasks.filter((t)=>(t.type==="дела"||t.type==="работа")&&!t.done&&!t.archived&&!t.tpl&&!t.tplVer&&!t.routine&&!t.link&&!t.habit&&!isPick(t,tom));
  const near=(t)=>dlOnDay(t,day)||dlOnDay(t,tom)?0:1,close=()=>{UI.eclPick=null;UI.eclQ=""};
  const take=(t)=>{close();if(!setPick(t,mode,false,tom))render()};
  const paint=()=>{list.innerHTML="";const q=inp.value.trim().toLowerCase();let n=0;
    [["работа","Работа"],["дела","Дела"]].forEach(([type,lab])=>{const l=all.filter((t)=>t.type===type&&(!q||String(t.name).toLowerCase().includes(q))).sort((x,y)=>near(x)-near(y)).slice(0,30);if(!l.length)return;n+=l.length;
      list.appendChild(el("div","ecl-sec",lab));l.forEach((t)=>{const o=button("ecl-opt");o.dataset.id=t.id;o.append(el("span",null,t.name),el("small",null,t.min?hmTxt(t.min):""));o.onclick=(e)=>{e.stopPropagation();take(t)};list.appendChild(o)})});
    if(!n)list.appendChild(el("div","ecl-empty",q?"Enter — добавить новую задачу":"Задач нет — впиши новую"))};
  inp.oninput=()=>{UI.eclQ=inp.value;paint()};
  inp.onkeydown=(e)=>{e.stopPropagation();if(e.key==="Escape"){close();render();return}if(e.key!=="Enter")return;e.preventDefault();
    const v=inp.value.trim();if(!v)return;const exact=all.find((t)=>String(t.name).toLowerCase()===v.toLowerCase());if(exact){take(exact);return}
    const t=makeTask({name:v},{type:"дела",where:"tomorrow"});if(t)take(t)};
  w.onclick=(e)=>e.stopPropagation();w.append(inp,list);paint();setTimeout(()=>inp.focus(),0);return w}
document.addEventListener("click",(e)=>{if(UI.eclPick==null||!document.contains(e.target)||e.target.closest(".ecl-pick,.ecl-slot,.pop"))return;UI.eclPick=null;UI.eclQ="";render()});
function eclTom(b,view){const tom=dlTom(),cols=el("div","ecl-cols");b.appendChild(cols);
  const L=el("div","ecl-col ecl-cand");L.appendChild(el("div","ecl-lab","С сегодня"));
  eclCands().forEach(([k,n,list])=>{if(!list.length)return;
    if(k==="miss"){const open=localStorage.getItem(ECL_OPEN)==="1",h=button("ecl-fold");h.dataset.g=k;h.setAttribute("aria-expanded",open);
      h.append(el("span",null,(open?"▾":"▸")+" Не сделано: "+list.length),el("small",null,open?"скрыть":"показать"));h.onclick=()=>{writeRaw(ECL_OPEN,open?"0":"1");render()};L.appendChild(h);if(!open)return}
    else{const g=el("div","ecl-g");g.dataset.g=k;g.append(el("span",null,n),el("span",null,String(list.length)));L.appendChild(g)}
    list.forEach((x)=>{if(x.t){const c=eclCard(x.t,true);if(x.hot)c.title="Переносишь "+((+x.t.carry)+1)+"-й день";L.appendChild(c);return}
      const r=el("div","ecl-c"),tx=el("div","tx");tx.append(el("b",null,x.h.name),el("small",null,x.meta.filter(Boolean).join(" · ")));
      const a=icoBtn("ecl-ib","plus","Добавить на завтра",15);a.onclick=()=>{const t=makeTask({name:x.h.name,min:0},{type:"дела",where:"tomorrow"});if(t){save();render()}};r.append(tx,a);L.appendChild(r)})});
  if(L.children.length===1)L.appendChild(el("div","ecl-empty","Хвостов нет: всё сегодняшнее сделано или уже на завтра"));
  const pk=icoTxt(button("ecl-more"),"list","Все дела — найти и взять на завтра",14);pk.onclick=()=>{UI.peek=S.day.phase==="evening"?"evening":"";if(!UI.peek)UI.eveView=false;UI.view="tasks";render()};L.appendChild(pk);
  /* середина: ввод, тройка, остальное */
  const M=el("div","ecl-col ecl-mid"),d=fromISO(tom);M.appendChild(el("div","ecl-lab","Завтра · "+WDF[d.getDay()]+", "+d.getDate()+" "+MONN[d.getMonth()]));
  eclDropZone(M,(t)=>{if(!dlOnDay(t,tom))eclToTom(t)});
  const inp=el("input","ecl-in");inp.placeholder="Что ещё завтра? Enter — добавить";inp.id="eclin";
  inp.onkeydown=(e)=>{if(e.key!=="Enter")return;e.preventDefault();e.stopPropagation();const v=inp.value.trim();if(!v)return;const p=parseWhen(v);
    const t=makeTask({name:(p.rest||v).trim()||v,at:p.at||"",min:p.min||0,till:p.till,fix:p.fix},{type:"дела",where:"tomorrow"});if(t){if(p.due&&p.due!==tom)dueSync(t,p.due);save();render();const q=document.getElementById("eclin");if(q)q.focus()}};
  const iw=el("div","ecl-inw");iw.appendChild(icoEl("plus",16));iw.appendChild(inp);M.appendChild(iw);
  const tri=el("div","ecl-tri");tri.appendChild(el("h4",null,"Тройка завтра"));const picks=pickList("all",tom),imps=picks.filter((t)=>!t.pick.star);
  [picks.find((t)=>t.pick.star),imps[0],imps[1]].forEach((t,i)=>{const mode=i?"imp":"star";
    if(!t){const e=button("ecl-slot empty"+(UI.eclPick===i?" on":""));e.dataset.slot=i;e.appendChild(icoEl(mode,15));e.appendChild(el("span",null,(i?"Важное":"Главное")+" — нажми, чтобы выбрать"));
      e.onclick=()=>{UI.eclPick=UI.eclPick===i?null:i;UI.eclQ="";render()};eclDropZone(e,(x)=>setPick(x,mode,false,tom));tri.appendChild(e);if(UI.eclPick===i)tri.appendChild(eclPicker(mode,tom));return}
    const r=el("div","ecl-slot"+(t.pick.star?" star":"")+(t.type==="работа"?" w":""));r.dataset.cid=t.id;r.appendChild(icoEl(t.pick.star?"starF":"imp",15,"pi"));
    const tx=el("div","tx");tx.append(el("b",null,t.name),el("small",null,[eclTyp(t),t.min?hmTxt(t.min):""].filter(Boolean).join(" · ")));r.appendChild(tx);
    r.appendChild(el("span","at",t.at||""));const x=icoBtn("ecl-ib","close","Убрать из тройки",14);x.onclick=()=>setPick(t,null,false,tom);r.appendChild(x);
    r.oncontextmenu=(e)=>{e.preventDefault();e.stopPropagation();taskMenu(t,e.clientX,e.clientY)};eclDropZone(r,(y)=>{if(y!==t)setPick(y,mode,false,tom)});tri.appendChild(r)});
  M.appendChild(tri);
  const rest=dlTasks(tom).filter((t)=>!isPick(t,tom)&&!t.done);
  if(rest.length){const g=el("div","ecl-g");g.append(el("span",null,"Остальное"),el("span",null,String(rest.length)));M.appendChild(g);rest.forEach((t)=>M.appendChild(eclCard(t,false)))}
  const f=dlFrame(tom),s=dlStats(f),fit=el("div","ecl-fit"+(s.slack<0?" bad":""));
  const ft=el("span");ft.innerHTML="Без времени <b>"+hmTxt(s.nt)+"</b> · запас <b>"+(s.slack<0?"−":"")+hmTxt(Math.abs(s.slack))+"</b>";fit.appendChild(ft);fit.appendChild(icoTxt(el("span","ok"),s.slack<0?"close":"check",s.slack<0?"не влезает":"влезает",14));M.appendChild(fit);
  const R=el("div","ecl-col ecl-dial");R.appendChild(dialView({day:tom,fixed:true,v:true,nowMark:true}));
  cols.append(L,M,R);
  eclFoot(b,view?"":"Пауза — вечер сохранится, плашка вернёт сюда",eclNextBtn("Дальше: отметить день"))}

/* шаг 2 «Отметить»: сигареты, крутое и тупое, привычки без ответа */
function eclMark(b){const day=dayISO(),card=el("div","ecl-card");b.appendChild(card);card.appendChild(el("h3",null,"Отметить день"));
  const p=typeof smokeOf==="function"?smokeOf():null;
  /* программа ждёт кнопку и сигарет не отмечал — не спрашиваем */
  const s=p?smNow(p):null;if(s&&(s.on||s.n)){const r=el("div","ecl-sm");r.appendChild(smStepper(p,true));const tx=el("div","tx"),z=s.on;tx.append(icoTxt(el("b"),z?"ban":"cig",z?(s.from?"Не курю "+s.from:"Сегодня без сигарет"):"Сигарет сегодня",15),el("small",null,z?"если была — нажми «+»":"следующую можно не курить"));r.appendChild(tx);card.appendChild(r)}
  const ans=(k)=>{const x=dailyOf(day,k);return habitDone(DQ[k].id,day)?true:x&&x.doneAt?false:null};
  [["cool","spark","Крутое сегодня","Сделал","Нет"],["dumb","ban","Тупое сегодня","Удержался","Сорвался"]].forEach(([k,ic,lab,yes,no])=>{const txt=dailyText(day,k);if(!txt)return;
    const a=ans(k),r=el("div","ecl-q");r.dataset.q=k;r.appendChild(icoEl(ic,18,"qi "+k));const tx=el("div","tx");tx.append(el("small",null,lab),el("b",null,"«"+txt+"»"));r.appendChild(tx);
    const set=(v)=>{dailyPut(day,k,{doneAt:NOW()});setHabit(DQ[k].id,day,v);logA(DQ[k].name+": "+(v?yes:no));save();render()};
    const y=icoTxt(button("ecl-ch"+(a===true?" on":"")),"check",yes,13);y.onclick=()=>set(true);const n=button("ecl-ch"+(a===false?" on no":""),no);n.onclick=()=>set(false);r.append(y,n);card.appendChild(r)});
  const hs=(S.habits||[]).filter((h)=>!h.daily&&!h.auto&&habitApplies(h,day));
  if(hs.length){const no=(S.day.close&&S.day.close.hno)||{},open=hs.filter((h)=>!habitDone(h.id,day)&&!habitSkipped(h.id,day)&&!no[h.id]);
    const g=el("div","ecl-g");g.append(el("span",null,"Привычки без ответа"),el("span",null,String(open.length)));card.appendChild(g);
    hs.sort((a,c)=>open.includes(c)-open.includes(a)).forEach((h)=>{const on=habitDone(h.id,day),sk=habitSkipped(h.id,day),nn=!!no[h.id],r=el("div","ecl-h"+(open.includes(h)?"":" ans"));r.dataset.hid=h.id;
      r.appendChild(el("b",null,h.name));
      const mk=(ic,lab,act,f)=>{const x=icoBtn("ecl-ib"+(act?" on":""),ic,lab,15);x.onclick=f;return x};
      r.append(mk("check","Сделал",on,()=>{setHabit(h.id,day,!on);setSkip(h.id,day,false);save();render()}),
        mk("close","Не сделал",nn,()=>{S.day.close=S.day.close||{};const o=S.day.close.hno=S.day.close.hno||{};if(nn)delete o[h.id];else{o[h.id]=1;setHabit(h.id,day,false);setSkip(h.id,day,false)}save();render()}),
        mk("minusC","Не считать сегодня",sk,()=>{setSkip(h.id,day,!sk);if(!sk)setHabit(h.id,day,false);save();render()}));card.appendChild(r)})}
  if(card.children.length===1)card.appendChild(el("div","ecl-empty","Отмечать нечего"));
  {const r=el("div","ecl-aq"),bx=el("div","tx"),inp=el("input","ecl-in");r.appendChild(icoEl("spark",16,"qi"));bx.appendChild(el("b",null,"Что сегодня было лучшим?"));
    inp.id="eclbest";inp.placeholder="одной фразой, можно пропустить";inp.value=((S.days||{})[day]||{}).best||"";
    inp.onchange=()=>{S.days=S.days||{};const d=S.days[day]=S.days[day]||{};const v=inp.value.trim().slice(0,200);if(v)d.best=v;else delete d.best;save()};
    inp.onkeydown=(e)=>{if(e.key==="Enter"){e.preventDefault();e.stopPropagation();inp.onchange();eclNext()}};bx.appendChild(inp);r.appendChild(bx);card.appendChild(r)}
  eclFoot(b,"Enter — всё верно",eclNextBtn("К итогу"))}

/* шаг 3 «Агент»: 2–3 вопроса по поводу — простые правила без ИИ; ответы сразу меняют завтра */
function eclQs(){const day=dayISO(),tom=dlTom(),q=[];
  dlTasks(day).filter((t)=>!t.done&&+t.carry>=2&&!isPick(t,tom)).slice(0,1).forEach((t)=>q.push({id:"carry:"+t.id,text:"«"+t.name+"» переносишь "+((+t.carry)+1)+"-й день. Взять в важное на завтра?",
    opts:[["imp","Да, в важное",()=>setPick(t,"imp",true,tom)],["drop","Убрать из планов",()=>{t.where="backlog";t.due="";t.at="";delete t.carry}],["keep","Оставить",null]]}));
  const sl=(S.habits||[]).find((h)=>h.id==="sleep");
  if(sl){const n=habitRun(sl,addDays(day,-1),true);if(n>=3){const bed=(1260+bedRel())%1440,b2=(bed+30)%1440;
    q.push({id:"bed",text:"Отбой позже плана "+n+" "+plRu(n,["день","дня","дней"])+" подряд. Держим "+hm2(bed)+" или честно ставим "+hm2(b2)+"?",
      opts:[["keep","Держим "+hm2(bed),null],["late","Ставлю "+hm2(b2),()=>{const h=(S.habits||[]).find((x)=>x.id==="sleep");if(h)h.name="Отбой до "+hm2(b2)}]]})}}
  const f=dlFrame(tom),s=dlStats(f);
  if(s.slack<0){const big=dlTasks(tom).filter((t)=>!t.done&&!t.at&&!isPick(t,tom)&&t.min>0&&t.prio!=="hi").sort((a,c)=>(prioW(a)-prioW(c))||(c.min-a.min))[0];   /* п. 79: сначала неважные, высокую не предлагаем */
    if(big)q.push({id:"fit:"+big.id,text:"Завтра не влезает на "+hmTxt(-s.slack)+". Перенести «"+big.name+"» ("+hmTxt(big.min)+") на послезавтра?",
      opts:[["move","Перенести",()=>{if(big.type==="дела")dueSync(big,addDays(tom,1));else big.due=addDays(tom,1)}],["keep","Оставить",null]]})}
  if(!pickList("all",tom).some((t)=>t.pick.star)){const c=pickList("all",tom)[0]||dlTasks(tom).filter((t)=>!t.done).sort((a,c2)=>(c2.min||0)-(a.min||0))[0];
    if(c)q.push({id:"star:"+c.id,text:"Главное на завтра не выбрано. Сделать главным «"+c.name+"»?",opts:[["star","Да, главное",()=>setPick(c,"star",true,tom)],["keep","Нет",null]]})}
  return q.slice(0,3)}
function eclAgent(b){const day=dayISO(),card=el("div","ecl-card");b.appendChild(card);card.appendChild(el("h3",null,"Агент спрашивает"));
  const ans=(S.day.close&&S.day.close.ans)||{};
  eclQs().forEach((x)=>{const r=el("div","ecl-aq");r.dataset.q=x.id;r.appendChild(icoEl("spark",16,"qi"));const bx=el("div","tx");bx.appendChild(el("b",null,x.text));const o=el("div","ecl-ao");
    x.opts.forEach(([k,lab,fn],i)=>{const bt=button("ecl-ch"+(ans[x.id]===k?" on":"")+(i===0?" first":""),lab);bt.dataset.a=k;
      bt.onclick=()=>{pushUndo();if(fn&&ans[x.id]!==k)fn();if(S.day.close){S.day.close.ans=S.day.close.ans||{};S.day.close.ans[x.id]=k}logA("агент: "+lab);save();render()};o.appendChild(bt)});
    bx.appendChild(o);r.appendChild(bx);card.appendChild(r)});
  /* лучшее за день — всегда */
  const r=el("div","ecl-aq");r.appendChild(icoEl("spark",16,"qi"));const bx=el("div","tx");bx.appendChild(el("b",null,"Что сегодня было лучшим?"));
  const inp=el("input","ecl-in");inp.id="eclbest";inp.placeholder="одной фразой";inp.value=((S.days||{})[day]||{}).best||"";
  inp.onchange=()=>{S.days=S.days||{};const d=S.days[day]=S.days[day]||{};const v=inp.value.trim().slice(0,200);if(v)d.best=v;else delete d.best;save()};
  inp.onkeydown=(e)=>{if(e.key==="Enter"){e.preventDefault();inp.onchange();eclNext()}};bx.appendChild(inp);r.appendChild(bx);card.appendChild(r);
  const sk=button("ecl-skip","Пропустить");sk.onclick=eclNext;eclFoot(b,"ответы сразу меняют завтра",sk,eclNextBtn("Дальше"))}

/* шаг 4 «Финансы»: только статус и кнопка замера (остатки принимает чат Finance) */
function eclFin(b){const card=el("div","ecl-card");b.appendChild(card);card.appendChild(el("h3",null,"Финансы"));const d=typeof FIN_DOC!=="undefined"?FIN_DOC:null,tom=dlTom();
  const st=el("div","ecl-fst"+(finMeasured()?" ok":""));const tx=el("div","tx");
  tx.append(el("b",null,finMeasured()?"Замер за сегодня есть":"Сегодня замера ещё нет"),el("small",null,d&&d.day?"последний — "+(d.day===addDays(dayISO(),-1)?"вчера":dm(d.day)):"замеров ещё не было"));st.appendChild(tx);
  const go=icoTxt(button("ecl-go"),"wallet","Сделать замер",15);go.id="eclfin";go.onclick=()=>{window.open(FIN_BOT,"_blank","noopener")};st.appendChild(go);card.appendChild(st);
  if(d){const amt=(x)=>FIN.show?String(x.amount||""):"•••";const list=[...(d.planned||[]).filter((x)=>x&&x.day===tom).map((x)=>[x.name||x.note||"Трата",amt(x),isPick(S.tasks.find((t)=>t.name===(x.name||x.note)),tom)?"в тройке":""]),
      ...(d.subs||[]).filter((x)=>x&&x.day===tom).map((x)=>[x.name||x.note||"Подписка",amt(x),"подписка"])];
    if(list.length){card.appendChild(el("div","ecl-g","Завтра по плану"));list.forEach(([n,a,tag])=>{const r=el("div","ecl-fr");r.append(el("span",null,n),el("b",null,a));if(tag)r.appendChild(el("em",null,tag));card.appendChild(r)})}
    if(d.monthPlanUsd>0&&d.monthSpentUsd!=null){card.appendChild(el("div","ecl-g",MONTHS_RU[fromISO(dayISO()).getMonth()]));const r=el("div","ecl-fr");r.append(el("span",null,"потрачено из плана месяца"),el("b",null,Math.round(d.monthSpentUsd/d.monthPlanUsd*100)+" %"));card.appendChild(r)}}
  card.appendChild(el("small","ecl-note","Кнопка открывает бота Finance. Остатки принимает чат Finance — здесь только статус."));
  const sk=button("ecl-skip","Пропустить");sk.onclick=eclNext;eclFoot(b,"",sk,eclNextBtn("Дальше"))}

/* шаг 5 «Итог»: карточка дня, серия, завтра одной строкой, версия рутины и её пункты */
function eclSum(b,view){const day=dayISO(),tom=dlTom(),d=fromISO(day),card=el("div","ecl-sum");
  const h=el("div","ecl-sh");h.appendChild(el("h3",null,WDF[d.getDay()].replace(/^./,(c)=>c.toUpperCase())+", "+d.getDate()+" "+MONN[d.getMonth()]));
  const sk=eclStreak();if(sk>0)h.appendChild(icoTxt(el("span","ecl-streak"),"flame",sk+" "+plRu(sk,["вечер","вечера","вечеров"])+" подряд",14));card.appendChild(h);
  const g=el("div","ecl-sg");eclStats().forEach(([ic,v,l])=>{const x=el("div");x.appendChild(el("b",null,v));x.appendChild(icoTxt(el("small"),ic,l,12));g.appendChild(x)});card.appendChild(g);
  const best=((S.days||{})[day]||{}).best;if(best)card.appendChild(icoTxt(el("div","ecl-best"),"spark","Лучшее: "+best,14));b.appendChild(card);
  const f=dlFrame(tom),mv=dlVer("morning",tom),pk=pickList("all",tom),st=pk.find((t)=>t.pick.star),imp=pk.filter((t)=>!t.pick.star);
  const z=el("div","ecl-tz");z.appendChild(el("b",null,"Завтра: "));
  z.appendChild(document.createTextNode(["подъём "+hm2(f.wake),mv?"утро «"+mv.name+"», "+dlVerMin("morning",tom)+" мин":"",st?"★ "+st.name+(st.at?" в "+st.at:""):"главное не выбрано",imp.length?"◆ "+imp.map((t)=>t.name).join(", "):""].filter(Boolean).join(" · ")));b.appendChild(z);
  /* рутина: версия кнопками, пункты */
  const sc=dlScen("evening"),items=rItems("evening"),rw=el("div","ecl-rt");
  const rh=el("div","ecl-g");rh.append(el("span",null,"Вечерняя рутина с "+hm2((1260+eveRel())%1440)+" — первый пункт стартует сразу"),el("span",null,hmTxt(rMin(items))));rw.appendChild(rh);
  if(sc&&sc.versions.length>1){const ch=el("div","ecl-vers");const cur=(S.day.scen||{}).evening||dlDefVer(sc,day);
    sc.versions.forEach((v)=>{const x=button("chipb"+(cur===v.id?" on":""),v.name+" · "+scenSum(sc,v));x.dataset.ver=v.id;x.onclick=()=>scenApply(sc,v,true);ch.appendChild(x)});rw.appendChild(ch)}
  items.forEach((t)=>{const r=el("div","ecl-ri"+(t.done?" done":""));r.append(el("i"),el("span",null,t.name),el("small",null,t.min?t.min+" мин":""));rw.appendChild(r)});
  if(!items.length)rw.appendChild(el("div","ecl-empty","В вечерней рутине пусто — выбери версию или добавь пункты в «Сценариях»"));
  b.appendChild(rw);
  if(view){eclFoot(b,"только посмотреть — «Закрыть день» вверху запустит сценарий");return}
  const go=icoTxt(button("ecl-next fin"),"moon","Закрыть день",15);go.id="eclfin2";go.onclick=eclFinish;eclFoot(b,"дальше — рутина перед сном",go)}

/* Enter — «Дальше» (кроме полей ввода) */
document.addEventListener("keydown",(e)=>{if(e.key!=="Enter"||e.metaKey||e.ctrlKey||e.altKey||!document.querySelector(".ecl"))return;const t=e.target;if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.isContentEditable||t.tagName==="BUTTON"))return;
  if(document.querySelector(".pop,.npop,#peek.open"))return;e.preventDefault();const b=document.querySelector("#eclnext,#eclfin2");if(b)b.click()});

/* ---------- версии вечера (решение 11.12): «Быстрый» и «Длинный» рядом со «Стандартом»; пункт «дела на завтра» из рутины убран — его заменяет шаг «Завтра» ---------- */
function eveInit(){if(!S||S.v51||!Array.isArray(S.scen))return;const sc=S.scen.find((x)=>x.kind==="evening");if(!sc||!sc.versions.length)return;S.v51=1;
  const RX=/(дела|задач\w*|план\w*)\s+на\s+завтра|на\s+завтра.*(дела|план)/i;
  S.tasks=S.tasks.filter((t)=>!(((t.type==="сценарий"&&t.sc===sc.id)||(t.routine==="evening"&&!t.done))&&RX.test(t.name||"")));
  const std=sc.versions.find((v)=>v.id==="std")||sc.versions[0],has=(rx)=>sc.versions.some((v)=>rx.test(v.name)),base=scenTasks(sc,std).filter((t)=>!t.link);
  const add=(sv,n,m)=>S.tasks.push(task({name:n,min:m},{type:"сценарий",sc:sc.id,sv,where:"",ord:S.tasks.length}));
  if(!has(/быстр/i)&&!sc.versions.some((v)=>v.id==="fast")){let pick=base.filter((t)=>/зуб|умы|душ|линз|крем|маск|вод/i.test(t.name));if(!pick.length)pick=base.slice(0,2);if(!pick.length)pick=[{name:"Почистить зубы",min:3}];
    sc.versions.unshift({id:"fast",name:"Быстрый"});pick.forEach((t)=>add("fast",t.name,t.min))}
  if(!has(/длин/i)&&!sc.versions.some((v)=>v.id==="long")){const nv={id:"long",name:"Длинный"};sc.versions.push(nv);scenCopyVer(sc,std,nv);
    [["Растяжка",10],["Чтение",20],["Записать лучшее за день",5]].forEach(([n,m])=>{if(!base.some((t)=>t.name.toLowerCase().includes(n.toLowerCase().slice(0,6))))add("long",n,m)})}
  save()}

/* ---------- утро «План готов»: план со вчера, «выбрано вечером», «решено вчера» ---------- */
function morningPlanMarks(w){const p=S.day.plan;if(!p)return;const h=w.querySelector(".mh");
  if(h){const d=fromISO(dayISO()),s=el("p","msub",WDF[d.getDay()]+", "+d.getDate()+" "+MONN[d.getMonth()]+(HOME_DAY()?"":" · план со вчера")+(p.at?" · день закрыт в "+hm2(new Date(p.at).getHours()*60+new Date(p.at).getMinutes()):""));h.after(s)}
  const ch=w.querySelector("#scchips");if(ch&&p.morning&&!p.auto&&(S.day.scen||{}).morning===p.morning)ch.appendChild(icoTxt(el("span","eve-tag"),"moon","выбрано вечером",12));
  const st=[...w.querySelectorAll(".hub-step")].find((x)=>/^2/.test(x.textContent));if(st&&pickList("all").length&&!HOME_DAY())st.appendChild(icoTxt(el("span","eve-tag"),"moon","решено вчера",12))}
