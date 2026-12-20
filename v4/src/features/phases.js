/* ---------- фазы дня (Beta 2.0): Утро → День → Вечер → Ночь; новый день с 04:00, по часам фаза не меняется ---------- */
const APP_URL="https://dmitry-aleshkevich.github.io/qr/?n=1";
const rItems=(k)=>S.tasks.filter((t)=>t.routine===k&&!t.link&&t.type==="дела");
const rMin=(a)=>a.reduce((m,t)=>m+(t.done?0:t.min||0),0);
const hourNow=()=>new Date(NOW()).getHours();
const isEvening=()=>hourNow()>=21||hourNow()<4;
function dayRoll(){
  S.day=S.day||{iso:"",evening:false};const iso=dayISO();
  if(S.day.iso===iso){if(!S.day.phase){S.day.phase=S.day.evening?"evening":(S.morningOnly&&rItems("morning").length&&!rItems("morning").every((t)=>t.done)&&hourNow()<14&&S.day.skipMorning!==iso?"morning":"day");save()}return false}
  const wasOpen=!!S.day.iso&&S.day.phase!=="closed";
  if(S.day.iso&&HOME_DAY())UI.view="home";   /* 20.12 (п. 149): новый день открывается экраном «День», где бы ни закончился вчерашний */
  if(S.day.iso){   /* таймеры, забытые с вечера: пауза, засчитывается не больше запланированного (без длительности — 10 минут) */
    S.tasks.forEach((t)=>{const m=t.tm;if(!m||!m.run||t.routine)return;
      const cap=Math.max(0,(t.min||10)*60000-(t.acc||0));m.seg=Math.max(m.seg,NOW()-cap);pauseT(t);m.left=Math.max(0,m.left||0)});
    if(wasOpen){S.days=S.days||{};(S.days[S.day.iso]=S.days[S.day.iso]||{}).auto=1}}   /* вчерашний день закрылся сам */
  if(S.day.iso&&HOME_DAY())S.tasks.forEach((t)=>{if(!t.done&&t.pick&&t.pick.day>=S.day.iso&&t.pick.day<iso)mainKeep(Object.assign(t,{prio:"hi"}))});   /* 20.12 (п. 149): главное, которое не успел, остаётся главным */
  const left=S.day.iso?lvLeft(iso):[];   /* 20.12 (п. 149): «Вчера осталось» — features/live.js */
  if(S.day.iso){   /* новый день: «Завтра» и задачи с сегодняшней датой — в «Сегодня»; невыполненные со вчера остаются в «Сегодня» с пометкой и вопросом */
    const cand=(t)=>t.type==="дела"&&!t.done&&live(t);
    S.tasks.forEach((t)=>{if(cand(t)&&t.where==="today")t.carry=(+t.carry||0)+1});   /* 11.12: число — какой день переносится (вечер спросит на третий) */
    S.tasks.forEach((t)=>{if(cand(t)&&t.where!=="today"&&(t.where==="tomorrow"||t.due===iso)){t.where="today";if(t.due&&t.due<iso)t.due=iso}})}
  if(S.day.iso&&typeof pvRoutineRecord==="function")pvRoutineRecord(S.day.iso);   /* 12.12 (п. 75): рутины дня — в историю для планировщика */
  if(S.day.iso)S.tasks.filter((t)=>t.routine).forEach((t)=>Object.assign(t,{done:false,doneAt:0,spent:0,acc:0,sessions:0,tm:null,archived:false}));
  S.day.iso=iso;S.day.back=wasOpen;S.day.mdone=0;S.day.evening=false;S.day.skipMorning="";S.day.bot={};S.day.botRun=0;S.day.marks={};S.day.close=null;S.day.plan=null;S.day.was=null;S.day.line=null;S.day.hold=null;lvLeftAsk(left);
  /* 11.12 (п. 51): план со вчерашнего вечера — версии утра и вечера, отметка «решено вчера» */
  if(S.next&&S.next.d===iso){const nx=S.next;S.day.plan={at:+nx.at||0,morning:nx.morning||"",evening:nx.evening||"",auto:!!nx.auto};
    ["morning","evening"].forEach((k)=>{const sc=(S.scen||[]).find((x)=>x.kind===k),v=sc&&nx[k]&&sc.versions.find((x)=>x.id===nx[k]);if(v)scenApply(sc,v,k==="evening",true)})}
  if(S.next&&S.next.d<=iso)delete S.next;
  S.day.phase=S.morningOnly&&rItems("morning").length?"morning":"day";save();return true}
function phaseCheck(){const p=S.day.phase;
  if(p==="morning"&&rItems("morning").every((t)=>t.done)){if(!S.day.mdone){S.day.mdone=1;save();confetti()}}
  else if(p==="evening"&&rItems("evening").every((t)=>t.done)){if(HOME_DAY()){ntFinish(true);return}S.day.phase="closed";bedMark();save();confetti()}}
/* «Все дела» (UI.peek): из утра или вечера можно выйти на обычные экраны и вернуться плашкой; только на сессию, после перезапуска снова утро/вечер */
const phaseRaw=()=>S&&S.day?(S.day.phase==="evening"?"evening":S.day.phase==="morning"&&S.morningOnly&&rItems("morning").length?"morning":""):"";
function peekOn(){const r=phaseRaw();if(UI.peek&&UI.peek!==r)UI.peek="";return !!UI.peek}
function paintPeek(){let b=document.getElementById("peekbar");
  if(!(S&&peekOn())){if(b)b.remove();return}
  if(!b){b=button("peekbar");b.id="peekbar";b.onclick=()=>{UI.peek="";render()};document.body.appendChild(b)}
  b.textContent="← Вернуться к "+(UI.peek==="morning"?"утру":"вечеру")}
const lockedPhase=()=>!!(S&&S.day&&!peekOn()&&(UI.eveView||S.day.phase==="evening"||S.day.phase==="closed"||(S.day.phase==="morning"&&S.morningOnly&&rItems("morning").length)));
function confetti(){window.__confetti=(window.__confetti||0)+1;
  if(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const c=document.createElement("canvas");c.id="confetti";c.width=innerWidth;c.height=innerHeight;
  c.style.cssText="position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:99";document.body.appendChild(c);
  const g=c.getContext("2d"),cols=["#FF5A1F","#23A06A","#1F5BB8","#F2C14E","#B9A3FF","#FF8F86"];
  const ps=Array.from({length:140},()=>({x:Math.random()*c.width,y:-20-Math.random()*c.height*.4,vx:(Math.random()-.5)*3,vy:2+Math.random()*4,r:Math.random()*6.28,vr:(Math.random()-.5)*.3,w:6+Math.random()*6,h:4+Math.random()*5,c:cols[Math.random()*cols.length|0]}));
  const t0=performance.now();
  (function f(now){const k=now-t0;g.clearRect(0,0,c.width,c.height);
    ps.forEach((q)=>{q.x+=q.vx;q.y+=q.vy;q.vy+=.06;q.r+=q.vr;g.save();g.globalAlpha=Math.max(0,Math.min(1,(2000-k)/500));g.translate(q.x,q.y);g.rotate(q.r);g.fillStyle=q.c;g.fillRect(-q.w/2,-q.h/2,q.w,q.h);g.restore()});
    if(k<2000)requestAnimationFrame(f);else c.remove()})(t0)}
function qrBox(){const box=el("div","qr");
  try{const q=qrcode(0,"M");q.addData(APP_URL);q.make();const n=q.getModuleCount(),m=2,sz=n+m*2;let d="";
    for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))d+="M"+(c+m)+" "+(r+m)+"h1v1h-1z";
    box.innerHTML='<svg viewBox="0 0 '+sz+' '+sz+'" shape-rendering="crispEdges" role="img" aria-label="QR-код"><rect width="'+sz+'" height="'+sz+'" fill="#fff"/><path d="'+d+'" fill="#000"/></svg>'}
  catch{box.textContent="QR не получился"}return box}
function morningOn(){return !!(S.morningOnly&&S.day&&S.day.phase==="morning"&&rItems("morning").length)&&!peekOn()}
/* «Минимальное утро»: три пункта для плохого дня — отдельная версия утреннего сценария (один раз при первом показе экрана) */
function minMorningInit(){scenInit();if(S.minSeed)return;S.minSeed=1;
  const sc=S.scen.find((x)=>x.kind==="morning");
  if(sc&&!sc.versions.some((x)=>x.id==="min")){sc.versions.push({id:"min",name:"Минимальное утро"});
    [["Почистить зубы 🪥",3],["Попить воды 💧",0],["Лицо в лёд 🥶",2]].forEach(([n,m])=>S.tasks.push(task({name:n,min:m},{type:"сценарий",sc:sc.id,sv:"min",where:"",ord:S.tasks.length})))}
  save()}
/* утро (4.0): 1 — рутина (одна из версий или «Минимальное утро»), 2 — одно главное и два важных, кнопка «Приступить ко дню» */
function morningStart(){S.day.phase="day";wakeMark();save();render()}
function morningScreen(v){
  minMorningInit();
  const ln=HOME_DAY(),w=el("div","mscr hub"+(ln?" nt":"")),back=!!S.day.back;const h=el("div","mh");h.appendChild(back?el("h2",null,"С возвращением"):icoTxt(el("h2","mh-t sun"),"sun","Доброе утро",26));
  /* 11.12 (п. 53): кнопки шапки — иконками с подсказкой; QR для телефона — в «⋯» */
  const sk=icoBtn("chipb","skip","Пропустить");sk.id="mskip";sk.onclick=morningStart;
  const pk=icoBtn("chipb","list","Все дела");pk.id="mpeek";pk.onclick=()=>{UI.peek="morning";render()};
  const qb=icoBtn("chipb"+(UI.mqr?" on":""),"more","Ещё");qb.id="mmore";qb.onclick=(e)=>{e.stopPropagation();const r=qb.getBoundingClientRect();popup(r.left,r.bottom+6,[[(UI.mqr?"Скрыть":"Показать")+" QR-код для телефона",()=>{UI.mqr=!UI.mqr;render()}]])};
  const hb=el("div","mhb");hb.append(qb,pk,sk);h.appendChild(hb);w.appendChild(h);if(UI.mqr)w.appendChild(qrBox());
  if(back)w.appendChild(el("p","muted","Вчера день закрылся сам в 04:00."));
  if(ln){const a=el("div"),go=button("hub-go"+(S.day.mdone?" ready":""),"Приступить ко дню");go.id="mgo";go.onclick=morningStart;a.appendChild(el("div","hub-step","1 · Утро"));scenChips(a,"morning");routineGroup(a,"morning",true);wishCard(a);
    ntMorning(w,a,go);try{morningPlanMarks(w)}catch(e){console.error(e)}v.appendChild(w);return}   /* 20.12 (п. 149): вместо «Важного» — лента дня со звёздочками, screens/night.js */
  w.appendChild(el("div","hub-step","1 · Утро"));
  scenChips(w,"morning");routineGroup(w,"morning",true);wishCard(w);
  {const a=lvAskCard();if(a){w.appendChild(el("div","hub-step","2 · Вчера осталось"));w.appendChild(a)}}   /* 20.12 (п. 149): сначала решить про вчерашнее, потом выбирать важное */
  {const s2=el("div","hub-step",(lvAskRows().length?"3":"2")+" · Важное ");const i2=icoEl("info",14,"hs-i");i2.title="Одно главное и два важных";s2.appendChild(i2);w.appendChild(s2)}
  {const q=dailyQs();if(q)w.appendChild(q)}   /* 10.12: два вопроса дня — здесь, рядом с тройкой (с Главной убраны) */
  pickStrip(w,"all");try{morningPlanMarks(w)}catch(e){console.error(e)}
  const go=button("hub-go"+(S.day.mdone?" ready":""),"Приступить ко дню");go.id="mgo";go.onclick=morningStart;w.appendChild(go);
  v.appendChild(w)}
function eveningScreen(v){
  if(HOME_DAY())return ntEvening(v);
  if(eclOpen())return closeDayScreen(v);   /* 11.12 (п. 51): идёт «Закрыть день» — его шаги, рутина после них */
  const w=el("div","mscr");const h=el("div","mh");h.appendChild(icoTxt(el("h2","mh-t moon"),"moon","Вечер",24));
  const bk=icoBtn("chipb","back","Назад");bk.id="ebk";bk.onclick=()=>{S.day.phase="day";S.day.evening=false;save();render()};
  const pk=icoBtn("chipb","list","Все дела");pk.id="epeek";pk.onclick=()=>{UI.peek="evening";render()};
  const hb=el("div","mhb");hb.append(pk,bk);h.appendChild(hb);w.appendChild(h);
  scenChips(w,"evening");routineGroup(w,"evening",true);v.appendChild(w)}
/* 11.12 (п. 51): после рутины — «Спокойной ночи»: итог одной строкой и завтра */
function closedScreen(v){
  if(HOME_DAY())return ntClosed(v);
  const w=el("div","mscr closed");w.appendChild(icoTxt(el("h2","mh-t moon"),"moon","Спокойной ночи",24));
  const t=S.tasks.filter((x)=>!x.routine&&!x.link&&x.done&&x.doneAt&&dayOf(x.doneAt)===S.day.iso);
  const sp=Math.round(t.reduce((m,x)=>m+(x.spent||0),0)/60000);
  w.appendChild(el("p","dsum","Сделано задач: "+t.length+(sp?" · "+sp+" мин по таймеру":"")+". Утро и вечер: "+[...rItems("morning"),...rItems("evening")].filter((x)=>x.done).length+" из "+[...rItems("morning"),...rItems("evening")].length+"."));
  {const tom=addDays(S.day.iso,1),pk=pickList("all",tom),st=pk.find((x)=>x.pick.star);
    if(pk.length)w.appendChild(el("p","dsum","Завтра: "+(st?"★ "+st.name+(st.at?" в "+st.at:""):"")+(pk.filter((x)=>!x.pick.star).length?(st?" · ":"")+"◆ "+pk.filter((x)=>!x.pick.star).map((x)=>x.name).join(", "):"")))}
  const b=button("chipb","Открыть день снова");b.id="reopen";b.onclick=()=>{S.day.phase="evening";save();render()};w.appendChild(b);
  w.appendChild(el("p","muted","Новый день начнётся в 04:00."));v.appendChild(w)}
function endOfDay(){const n=new Date(NOW()),e=new Date(n);e.setHours(24,0,0,0);const ms=e-n,m=Math.floor(ms/60000);return Math.floor(m/60)+":"+String(m%60).padStart(2,"0")+":"+String(Math.floor(ms/1000)%60).padStart(2,"0")}
function routineGroup(host,k,force){
  const items=rItems(k);if(!items.length)return;
  const done=items.filter((t)=>t.done).length,all=done===items.length,label=k==="morning"?"Утро":"Вечер";
  const open=force?true:UI.rOpen&&UI.rOpen[k]!==undefined?UI.rOpen[k]:!all;
  const h=el("div","ghead rhead");h.dataset.routine=k;h.style.cursor="pointer";
  h.appendChild(el("span",null,(open?"▾ ":"▸ ")+label+(all?" · всё сделано ✓":"")));
  h.appendChild(el("span",null,done+" из "+items.length+(rMin(items)?" · "+rMin(items)+" мин":"")));
  h.onclick=()=>{UI.rOpen=UI.rOpen||{};UI.rOpen[k]=!open;render()};host.appendChild(h);
  if(!open)return;
  items.forEach((t)=>rowWithKids(host,t));
  const add=icoBtn("radd","plus","+ Пункт",15);add.title="Добавить пункт";
  add.onclick=()=>{const t=makeTask({name:"Новая задача",min:0},{routine:k,where:"today"});render();
    const nm=document.querySelector('[data-cid="'+t.id+'"] .nm');if(nm)editName(nm,t,true)};
  host.appendChild(add)}
