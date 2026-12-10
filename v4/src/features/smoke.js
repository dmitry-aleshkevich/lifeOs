/* ---------- Программа «Бросить курить» (мини-приложение внутри Программ, 09.12, срез 1) ----------
   p={id,kind:"smoke",name,icon,steps:[],d:{ev:[{id,ts,day,v:""|"bb"|"cap"}],adj:{день:±N},bf:{день:ts «позавтракал»},ladder:[{k,a,b,name,bb,cap}]}}
   Окно «нельзя до завтрака» кончается, когда в утреннем сценарии отмечено «Позавтракать» (или нажато «Позавтракал»), но не позже 14:00. Нарушение — просто красный день, без текстов-наказаний.
   Срез 2: окна за 2 ч до сна и зала, якорные. Срез 3: «Хочу курить». Срез 4: бот, перенос из wanna-smoke. */
/* флаги этапа: bb — до завтрака, sl — за 2 ч до сна, gy — за 2 ч до зала, gp — после зала одна, an — только якорные, cap — потолок */
const SM_LADDER=()=>[
  {k:1,a:"2026-12-10",b:"2026-12-13",name:"До завтрака нельзя",bb:1,cap:null},
  {k:2,a:"2026-12-14",b:"2026-12-17",name:"+ за 2 ч до сна и зала",bb:1,sl:1,gy:1,cap:null},
  {k:3,a:"2026-12-18",b:"2026-12-22",name:"Потолок 10 в день",bb:1,sl:1,gy:1,cap:10},
  {k:4,a:"2026-12-23",b:"2026-12-27",name:"Потолок 6, после зала одна",bb:1,sl:1,gy:1,gp:1,cap:6},
  {k:5,a:"2026-12-28",b:"2026-12-30",name:"Только якорные · 2",bb:1,sl:1,gy:1,an:1,cap:2},
  {k:6,a:"2026-12-31",b:"2026-12-31",name:"Последний день · 2",bb:1,sl:1,gy:1,an:1,cap:2},
  {k:7,a:"2027-01-01",b:"2099-12-31",name:"Ноль",cap:0}];
const smokeOf=()=>progEnsure().find((p)=>p.kind==="smoke")||null;
function smokeAdd(){let p=smokeOf();if(p)return p;
  p={id:"smoke",kind:"smoke",name:"Бросить курить",icon:"🚭",start:"2026-12-10",pos:0,paused:false,done:null,log:[],steps:[],d:{ev:[],adj:{},bf:{},ladder:SM_LADDER()}};
  S.programs.push(p);
  /* виджет на Главной, после «Программ» */
  const ws=hwList();if(!ws.some((w)=>w.kind==="smoke")){const i=ws.findIndex((w)=>w.kind==="prog");ws.splice(i<0?ws.length:i+1,0,{id:"w"+Date.now().toString(36),kind:"smoke",size:"M",cfg:null})}
  save();setTimeout(()=>{try{smWanna()}catch{}},0);return p}
const smD=(p)=>{p.d=p.d||{};p.d.ev=p.d.ev||[];p.d.adj=p.d.adj||{};p.d.bf=p.d.bf||{};if(!Array.isArray(p.d.ladder))p.d.ladder=SM_LADDER();
  else if(!p.d.lv2){const def=SM_LADDER();p.d.ladder=p.d.ladder.map((x)=>{const f=def.find((y)=>y.k===x.k)||{};return Object.assign({},f,{a:x.a,b:x.b})});p.d.lv2=1}
  p.d.cfg=Object.assign({bf:60,gym:120,eve:[19*60,21*60],base:20},p.d.cfg||{});return p.d};
const smStage=(p,day)=>smD(p).ladder.find((s)=>s.a<=day&&day<=s.b)||null;
const smN=(p,day)=>smD(p).ev.filter((e)=>e.day===day).length+(p.d.adj[day]||0);
function smBf(p,day){const d=smD(p);if(d.bf[day])return d.bf[day];
  const t=S.tasks.find((x)=>x.routine==="morning"&&/^Позавтракать/.test(x.name)&&x.done&&x.doneAt&&dayOf(x.doneAt)===day);return t?t.doneAt:0}
const smHm=(ts)=>{const d=new Date(ts);return String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0")};
/* минуты от полуночи «дня» (ночь до 04:00 — хвост вчерашнего: 24:00+) */
const smM=(ts)=>{const d=new Date(ts),h=d.getHours();return(h<4?h+24:h)*60+d.getMinutes()};
const smT=(m)=>{m%=1440;return String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0")};
/* окна дня из данных LifeOS: завтрак — из утреннего сценария, зал — из расписания дня, сон — из булавки вечера */
function smWin(p,day){const d=smD(p),W={},bf=smBf(p,day);
  if(bf)W.bf=[smM(bf),smM(bf)+d.cfg.bf];
  const g=(typeof dtBlocksFor==="function"?dtBlocksFor(day):[]).find((b)=>/Зал|🏋/.test(b.name)&&b.at);
  if(g){const a=+g.at.slice(0,2)*60+ +g.at.slice(3,5);W.gy=[a-120,a];W.ga=[a+(g.min||60),a+(g.min||60)+d.cfg.gym]}else W.ga=d.cfg.eve;
  W.sl=[1260+(day===dayISO()?eveRel():eveDef())-120,2000];return W}
const smIn=(w,m)=>!!w&&m>=w[0]&&m<w[1];
function smBad(p,day,ts,st){/* код нарушения для сигареты в момент ts (учитывая уже записанные) */
  const m=smM(ts),W=smWin(p,day),d=smD(p),h=(new Date(ts).getHours()-4+24)%24;
  if(!st)return"";
  if(st.bb&&!smBf(p,day)&&h<10)return"bb";
  if(st.sl&&smIn(W.sl,m))return"sl";
  if(st.gy&&smIn(W.gy,m))return"gy";
  const n=smN(p,day);if(st.cap!=null&&n>=st.cap)return"cap";
  if(st.gp&&W.ga&&smIn(W.ga,m)&&d.ev.some((e)=>e.day===day&&smIn(W.ga,smM(e.ts))))return"gp";
  if(st.an&&!smIn(W.bf,m)&&!smIn(W.ga,m))return"an";
  return""}
const SM_WHY={bb:"до завтрака",sl:"перед сном",gy:"перед залом",cap:"сверх лимита",gp:"вторая после зала",an:"не якорная"};
/* состояние сейчас: нельзя ли, сколько можно, строка статуса */
function smNow(p){const day=dayISO(),st=smStage(p,day),n=smN(p,day),m=smM(NOW()),W=smWin(p,day),cap=st?st.cap:null,left=cap==null?null:cap-n;
  const why=st?smBad(p,day,NOW(),Object.assign({},st,{cap:null,gp:0,an:0})):"";
  let ban=!!why,tx;
  if(!st)tx=day<smD(p).ladder[0].a?"Замер · с "+dm(smD(p).ladder[0].a)+" правила":"Лесенка закончилась";
  else if(why==="bb")tx="🚭 Нельзя до завтрака";
  else if(why==="sl")tx="🚭 Нельзя: скоро сон";
  else if(why==="gy")tx="🚭 Нельзя до "+smT(W.gy[1])+" (до зала)";
  else if(cap===0)tx="Ноль — сегодня без сигарет";
  else if(cap!=null&&left<=0)tx="Лимит на сегодня выбран";
  else if(st.an){const a=smIn(W.bf,m)||smIn(W.ga,m);ban=!a;tx=a?"Якорная · осталось "+left+" из "+cap:"🚭 Только якорные · осталось "+left}
  else if(st.gp&&smIn(W.ga,m)&&smD(p).ev.some((e)=>e.day===day&&smIn(W.ga,smM(e.ts))))tx="После зала уже была · осталось "+left+" из "+cap;
  else if(cap!=null)tx="Можно · осталось "+left+" из "+cap;
  else tx="Можно · сегодня "+n;
  return{day,st,n,ban,cap,left,tx,why,W}}
/* нарушение: в окне «нельзя», сверх потолка и т.д. */
function smPress(p){const s=smNow(p),d=smD(p),v=smBad(p,s.day,NOW(),s.st);
  pushUndo();d.ev.push({id:uid(),ts:NOW(),day:s.day,v});save();render()}
/* −1: убрать последнюю сегодняшнюю отметку (или поправку итога) */
function smMinus(p){const d=smD(p),day=dayISO();if(smN(p,day)<=0)return;pushUndo();
  const ev=d.ev.filter((e)=>e.day===day);if(ev.length&&!(d.adj[day]<0)){const l=ev[ev.length-1];d.ev=d.ev.filter((e)=>e!==l)}else d.adj[day]=(d.adj[day]||0)-1;save();render()}
function smBreakfast(p){pushUndo();smD(p).bf[dayISO()]=NOW();save();render()}
/* цвет дня: g — в рамках, r — нарушил, "" — не отмечен */
function smDay(p,day){const d=smD(p),ev=d.ev.filter((e)=>e.day===day),st=smStage(p,day),n=smN(p,day);
  if(ev.some((e)=>e.v)||(st&&st.cap!=null&&n>st.cap))return"r";
  if(ev.length||d.adj[day]!==undefined||(st&&st.k===7&&day<=dayISO()))return"g";return""}
function smDots(p,days){const w=el("div","smd");for(let i=days-1;i>=0;i--){const day=addDays(dayISO(),-i),c=smDay(p,day),x=el("i",c);x.title=dm(day)+" · "+smN(p,day);w.appendChild(x)}return w}
/* «чище на N»: пачка в день (cfg.base, 20) минус выкуренное, за законченные дни с отметками (решение Дмитрия 10.12: не деньги, а сигареты) */
function smClean(p){const d=smD(p),today=dayISO(),base=d.cfg.base||20;let s=0,days=0,day=p.start||today;
  for(let i=0;day<today&&i<800;i++,day=addDays(day,1)){const st=smStage(p,day);if(!(d.ev.some((e)=>e.day===day)||d.adj[day]!=null||(st&&st.cap===0)))continue;s+=Math.max(0,base-smN(p,day));days++}
  return{n:s,days,base}}
const smCleanTx=(p)=>{const c=smClean(p);return c.days?"чище на "+c.n+" "+smCig(c.n)+" с "+dm(p.start)+" (пачка — "+c.base+" в день)":"пачка — "+c.base+" в день: насколько чище, посчитаю после первого дня"};
const smCig=(n)=>{const a=n%10,b=n%100;return a===1&&b!==11?"сигарету":a>=2&&a<=4&&(b<12||b>14)?"сигареты":"сигарет"};
/* автозапуск (просьба Дмитрия 10.12): программа появляется сама один раз; удалил — не возвращается (флаг S.smAuto) */
function smAuto(){if(S.smAuto)return false;S.smAuto=1;if(!smokeOf())smokeAdd();return true}
{const pt=progTasks;progTasks=function(){const a=smAuto();return pt()||a}}
const smStreak=(p)=>{let n=0,day=dayISO();if(smDay(p,day)==="")day=addDays(day,-1);while(smDay(p,day)==="g"){n++;day=addDays(day,-1)}return n};
/* ---------- правила дня галочками (просьба Дмитрия 10.12) ----------
   По правилам этапа: до завтрака, перед залом, после зала одна, якорные, потолок, перед сном. Галочка ✓ ставится сама, когда окно прошло без «Покурил»
   (до завтрака — когда отмечен завтрак); ✗ — сигарета была в этом окне; ● — окно идёт; ○ — ещё не началось. Нажатие по строке — отметить вручную (d.ck[день][k]). */
const SM_CK_LAB={bb:"До завтрака",gy:"Перед залом",gp:"После зала — одна",an:"Только якорные",cap:"Потолок",zero:"Ноль",sl:"Перед сном"};
const SM_CK_SH={bb:"Завтрак",gy:"Зал",gp:"После зала",an:"Якорные",cap:"Лимит",zero:"Ноль",sl:"Сон"};
const SM_CK_ICO={ok:"✓",bad:"✗",now:"●",wait:"○"};
function smChecks(p,day){
  day=day||dayISO();const d=smD(p),st=smStage(p,day);if(!st)return[];
  const today=dayISO(),past=day<today||(day===today&&!!S.day&&S.day.phase==="closed"),m=smM(NOW()),W=smWin(p,day),bf=smBf(p,day),mk=(d.ck&&d.ck[day])||{};
  const ev=d.ev.filter((e)=>e.day===day),viol=(c)=>ev.some((e)=>e.v===c),n=smN(p,day),rows=[];
  const over=(to)=>past||(day===today&&m>=to);
  const add=(k,o)=>{let state;
    if(o.bad)state="bad";else if(mk[k]||o.done||past)state="ok";else if(day>today)state="wait";else if(o.from==null||m>=o.from)state="now";else state="wait";
    rows.push({k,label:SM_CK_LAB[k],sh:SM_CK_SH[k],state,man:!!mk[k]&&state==="ok",detail:o.detail||""})};
  if(st.bb)add("bb",{bad:viol("bb"),done:!!bf||over(840),detail:bf?"позавтракал в "+smT(smM(bf)):""});
  if(st.gy&&W.gy)add("gy",{bad:viol("gy"),from:W.gy[0],done:over(W.gy[1]),detail:smT(W.gy[0])+"–"+smT(W.gy[1])});
  if(st.gp&&W.ga)add("gp",{bad:viol("gp"),from:W.ga[0],done:over(W.ga[1]),detail:smT(W.ga[0])+"–"+smT(W.ga[1])});
  if(st.an)add("an",{bad:viol("an"),done:past,detail:"после завтрака и "+(W.gy?"после зала":"вечером")});
  if(st.cap===0)add("zero",{bad:n>0,done:past,detail:n?"выкурено "+n:""});
  else if(st.cap!=null)add("cap",{bad:n>st.cap||viol("cap"),done:past,detail:n+" из "+st.cap});
  if(st.sl)add("sl",{bad:viol("sl"),from:W.sl[0],done:past,detail:"с "+smT(W.sl[0])});
  return rows}
function smCheckTap(p,k){const day=dayISO(),d=smD(p),r=smChecks(p,day).find((x)=>x.k===k);if(!r||r.state==="bad")return;
  pushUndo();
  if(k==="bb"){if(r.state==="ok"&&d.bf[day])delete d.bf[day];else if(r.state!=="ok")d.bf[day]=NOW()}
  else{d.ck=d.ck||{};const c=d.ck[day]=d.ck[day]||{};if(c[k])delete c[k];else c[k]=1;
    const old=addDays(day,-30);Object.keys(d.ck).forEach((x)=>{if(x<old)delete d.ck[x]})}
  save();render()}
/* строка значков для виджета */
function smCheckChips(p){const rows=smChecks(p);if(!rows.length)return null;const w=el("div","smck");
  rows.forEach((r)=>{const b=button("smck-i "+r.state);b.append(el("i",null,r.state==="ok"?"✓":r.state==="bad"?"✕":""),el("span",null,r.sh));b.title=r.label+(r.detail?" · "+r.detail:"")+(r.man?" · отмечено вручную":"");
    b.onclick=(e)=>{e.stopPropagation();if(!UI.homeEdit)smCheckTap(p,r.k)};w.appendChild(b)});return w}
/* список на странице программы */
function smCheckList(p){const rows=smChecks(p);if(!rows.length)return null;const L=el("div","stat smcl");
  const ok=rows.filter((r)=>r.state==="ok").length;
  L.appendChild(el("small",null,"Правила на сегодня · выдержано "+ok+" из "+rows.length));
  rows.forEach((r)=>{const b=button("smcr "+r.state);b.append(el("span","smcr-i",SM_CK_ICO[r.state]),el("b",null,r.label),
      el("small",null,r.state==="bad"?"сорвался"+(r.detail?" · "+r.detail:""):r.detail+(r.man?(r.detail?" · ":"")+"отмечено вручную":"")));
    b.onclick=()=>smCheckTap(p,r.k);L.appendChild(b)});
  L.appendChild(el("small","smcl-h","Галочка ставится сама, когда окно прошло без «Покурил». Нажми на строку, чтобы отметить вручную."));return L}
/* «чистый день» — все правила выдержаны; для вечернего итога в боте */
const smCleanDay=(p,day)=>{const r=smChecks(p,day);return r.length>0&&r.every((x)=>x.state==="ok")};
/* ---------- «Хочу курить»: 5 минут, до 3 вопросов, подсказки из прошлых раз, итог Отпустило / Покурил / Ещё 5 минут ---------- */
const SM_WHYS=["стресс","кофе","скука","привычка","после еды","компания"],SM_PLANS=["вода","прогулка","дыхание","жвачка","позвонить","душ"];
const SM_CR={};
function smHint(p){const ok=(smD(p).ses||[]).filter((x)=>x.out==="passed"&&x.plan),c={};ok.forEach((x)=>{c[x.plan]=(c[x.plan]||0)+1});
  const t=Object.keys(c).sort((a,b)=>c[b]-c[a])[0];return t?"Раньше помогало: "+t+" ("+c[t]+" "+(c[t]===1?"раз":"раза")+")":"Тяга обычно проходит за 5–10 минут."}
function smCrave(p){if(SM_CR.v)return;const d=smD(p);d.ses=d.ses||[];
  const S0={at:NOW(),end:NOW()+3e5,strength:0,why:"",plan:""},v=el("div","smx");SM_CR.v=v;
  const x=button("smx-x","✕");const t=el("div","smx-t"),h=el("div","smx-h",smHint(p)),title=el("b",null,"Хочу курить");
  const rows=el("div","smx-r");
  const chips=(lab,arr,key)=>{const r=el("div","smx-q");r.appendChild(el("small",null,lab));const w=el("div","smx-c");
    arr.forEach((o)=>{const b=button("smx-o",String(o));b.onclick=()=>{S0[key]=key==="strength"?o:o;w.querySelectorAll(".smx-o").forEach((z)=>z.classList.toggle("on",z===b))};w.appendChild(b)});r.appendChild(w);rows.appendChild(r)};
  chips("Как сильно?",[1,2,3,4,5],"strength");chips("Почему?",SM_WHYS,"why");chips("Что сделаю вместо?",SM_PLANS,"plan");
  const bt=el("div","prg-btns"),ps=button("prg-b","Отпустило"),sm=button("prg-b","Покурил"),mo=button("prg-b","Ещё 5 минут");
  const close=()=>{clearInterval(SM_CR.iv);v.remove();SM_CR.v=null};
  const fin=(out)=>{d.ses.push({id:uid(),at:S0.at,day:dayOf(S0.at),strength:S0.strength,why:S0.why,plan:S0.plan,out,dur:NOW()-S0.at});close();if(out==="smoked")smPress(p);else{save();render()}};
  ps.onclick=()=>fin("passed");sm.onclick=()=>fin("smoked");mo.onclick=()=>{S0.end=Math.max(S0.end,NOW())+3e5;S0.beeped=0;paint()};x.onclick=close;
  bt.append(ps,sm,mo);v.append(x,title,t,h,rows,bt);document.body.appendChild(v);
  const paint=()=>{const l=Math.max(0,S0.end-NOW()),s=Math.ceil(l/1000);t.textContent=Math.floor(s/60)+":"+String(s%60).padStart(2,"0");
    if(!l){h.textContent="Пять минут прошли. Как сейчас?";if(!S0.beeped){S0.beeped=1;try{gBeep(600,880)}catch{}}}};
  paint();SM_CR.iv=setInterval(paint,500)}
/* вечером, если итог дня не внесён: «Сколько сегодня?» */
function smqPaint(){let w=document.getElementById("smq");const p=smokeOf(),d=p&&smD(p),day=dayISO();
  const show=!!p&&!!S.day&&(S.day.phase==="evening"||S.day.phase==="closed"||(S.day.phase==="day"&&typeof isEvening==="function"&&isEvening()))&&day>=p.start&&!d.q&&!d.ev.some((e)=>e.day===day)&&d.adj[day]===undefined&&!(UI.view&&UI.view!=="tasks"&&UI.view!=="home");
  if(!show){if(w)w.remove();return}
  if(w)return;w=el("div","smq");w.id="smq";let n=0;const num=el("b",null,"0"),m=button("prg-b","−"),pl=button("prg-b","+"),ok=button("prggo","Записать");
  m.onclick=()=>{n=Math.max(0,n-1);num.textContent=n};pl.onclick=()=>{n++;num.textContent=n};
  ok.onclick=()=>{d.adj[day]=n;d.q=1;save();render()};
  const x=button("smq-x","✕");x.title="Не сегодня";x.onclick=()=>{d.q=1;w.remove();save()};
  w.append(el("span",null,"🚭 Сколько сегодня?"),m,num,pl,ok,x);document.body.appendChild(w)}
/* виджет на Главной */
function hSmoke(w){const p=smokeOf(),big=w&&w.size!=="S",b=hBox("🚭 Курение","","hsmoke");
  if(!p){b.appendChild(el("div","fin-empty","Запусти программу «Бросить курить» в «Программах»."));b.onclick=()=>{if(!UI.homeEdit)progOpen(null)};return b}
  const s=smNow(p),ck=big?smCheckChips(p):null;b.classList.toggle("ban",s.ban);{const h=b.querySelector(".hb-h");if(ck&&h){const c=el("span","smcnt"),mn=button("smcnt-m","−");mn.title="Убрать последнюю";mn.onclick=(e)=>{e.stopPropagation();if(!UI.homeEdit)smMinus(p)};
    c.append(mn,el("b",null,s.cap!=null?s.n+" из "+s.cap:"сегодня "+s.n));if(s.cap!=null)c.appendChild(el("small",null,s.left>0?"ещё "+s.left:"лимит"));h.appendChild(c)}}const h3=b.querySelector(".hb-h h3");h3.style.cursor="pointer";h3.onclick=(e)=>{if(UI.homeEdit)return;e.stopPropagation();progOpen(p)};
  b.appendChild(el("div","sm-st",s.tx));
  if(ck)b.appendChild(ck);
  else if(big){b.appendChild(el("div","sm-n",s.cap!=null?"сегодня "+s.n+" из "+s.cap:"сегодня "+s.n));b.appendChild(el("small","sm-sg",s.st?"Этап "+s.st.k+" · "+s.st.name:"Замер"));
    const c=smClean(p);if(c.days)b.appendChild(el("small","sm-cl","чище на "+c.n+" "+smCig(c.n)))}
  const r=el("div","sm-b"),wn=button("prg-b","Хочу");wn.onclick=(e)=>{e.stopPropagation();if(!UI.homeEdit)smCrave(p)};const k=button("prggo big","Покурил");k.onclick=(e)=>{e.stopPropagation();if(!UI.homeEdit)smPress(p)};r.append(wn,k);
  if(s.ban){const bf=button("prg-b","Позавтракал");bf.onclick=(e)=>{e.stopPropagation();if(!UI.homeEdit)smBreakfast(p)};r.appendChild(bf)}
  b.appendChild(r);if(big&&!ck)b.appendChild(smDots(p,7));return b}
HW.smoke={t:"Курение · программа",size:"M",make:(w)=>hSmoke(w)};
/* страница программы */
function smokePage(v,p,w,top){const d=smD(p),s=smNow(p),day=s.day;
  const ti=el("div","pg-ti");ti.append(el("h2",null,"🚭 "+p.name),el("small",null,"цель — ноль с 01.01.2027"));top.appendChild(ti);w.appendChild(top);
  const c=el("div","pgc smc"+(s.ban?" ban":""));c.append(el("b",null,s.tx),el("small",null,"сегодня "+s.n+(s.cap!=null?" из "+s.cap:"")+" · серия чистых дней: "+smStreak(p)),el("small","sm-cl",smCleanTx(p)));
  const bt=el("div","prg-btns"),wn=button("prg-b","Хочу курить");wn.onclick=()=>smCrave(p);const k=button("prggo big","Покурил");k.onclick=()=>smPress(p);bt.append(wn,k);
  if(s.ban){const bf=button("prg-b","Позавтракал");bf.onclick=()=>smBreakfast(p);bt.appendChild(bf)}
  c.appendChild(bt);w.appendChild(c);
  {const L=smCheckList(p);if(L)w.appendChild(L)}
  /* тотал за сегодня/вчера: ± */
  const tot=el("div","stat");tot.appendChild(el("small",null,"Поправить итог дня (если не нажимал по ходу)"));
  [day,addDays(day,-1)].forEach((dd,i)=>{const r=el("div","sm-adj");const m=button("prg-b","−"),pl=button("prg-b","+");
    m.onclick=()=>{d.adj[dd]=(d.adj[dd]||0)-1;save();render()};pl.onclick=()=>{d.adj[dd]=(d.adj[dd]||0)+1;save();render()};
    r.append(el("span",null,(i?"Вчера":"Сегодня")+" · всего "+smN(p,dd)),m,pl);tot.appendChild(r)});w.appendChild(tot);
  const ev=d.ev.filter((e)=>e.day===day);
  if(ev.length){const L=el("div","stat");L.appendChild(el("small",null,"Сегодня"));ev.forEach((e)=>{const r=el("div","sm-ev"+(e.v?" r":""));r.append(el("span",null,smHm(e.ts)+(e.v?" · "+(SM_WHY[e.v]||"вне правил"):"")));
    const x=button("prg-x","✕");x.onclick=()=>{pushUndo();d.ev=d.ev.filter((y)=>y!==e);save();render()};r.appendChild(x);L.appendChild(r)});w.appendChild(L)}
  if(s.st){const W=s.W,R=el("div","stat");R.appendChild(el("small",null,"Окна сегодня (из утреннего сценария, зала и вечерней булавки)"));
    const row=(t)=>R.appendChild(el("div","sm-l",t));
    if(s.st.bb)row("До завтрака — нельзя"+(smBf(p,day)?" (позавтракал в "+smT(smM(smBf(p,day)))+")":""));
    if(s.st.sl)row("С "+smT(W.sl[0])+" до сна — нельзя");
    if(s.st.gy&&W.gy)row(smT(W.gy[0])+"–"+smT(W.gy[1])+" перед залом — нельзя");
    if(s.st.an||s.st.gp)row("Якорные: после завтрака"+(W.bf?" до "+smT(W.bf[1]):" (час)")+", "+(W.gy?"после зала":"вечером")+" "+smT(W.ga[0])+"–"+smT(W.ga[1]));
    w.appendChild(R)}
  const ses=d.ses||[];if(ses.length){const Q=el("div","stat"),ps=ses.filter((x)=>x.out==="passed").length;
    Q.appendChild(el("small",null,"Тяги: "+ses.length+" · отпустило "+ps));
    ses.slice(-5).reverse().forEach((x)=>Q.appendChild(el("div","sm-ev"+(x.out==="smoked"?" r":""),smHm(x.at)+" · "+dm(x.day)+" · "+(x.out==="passed"?"отпустило":"покурил")+(x.why?" · "+x.why:"")+(x.plan?" · "+x.plan:""))));w.appendChild(Q)}
  if(d.ws&&(d.ws.days||d.ws.ses))w.appendChild(el("div","sm-ws","Из Wanna smoke перенесено: дней "+d.ws.days+", тяг "+d.ws.ses));
  const days=el("div","stat");days.append(el("small",null,"14 дней · зелёный в рамках, красный нарушил"),smDots(p,14));w.appendChild(days);
  const lad=el("div","stat");lad.appendChild(el("small",null,"Лесенка (нажми этап — поменять даты)"));
  d.ladder.forEach((st)=>{const r=el("div","sm-l"+(s.st&&s.st.k===st.k?" now":day>st.b?" past":""));
    r.append(el("b",null,st.k+". "+st.name),el("small",null,dm(st.a)+(st.b!==st.a&&st.b<"2099"?"–"+dm(st.b):"")+(st.cap!=null?" · потолок "+st.cap:"")));
    r.onclick=()=>{const x=prompt("Даты этапа «"+st.name+"»: с и по (ГГГГ-ММ-ДД ГГГГ-ММ-ДД)",st.a+" "+st.b);if(!x)return;const m=x.match(/(\d{4}-\d\d-\d\d)\D+(\d{4}-\d\d-\d\d)/);if(!m||m[1]>m[2])return;st.a=m[1];st.b=m[2];save();render()};
    lad.appendChild(r)});w.appendChild(lad);
  const bt2=el("div","prg-btns"),dl=button("prg-b","🗑 Удалить программу");dl.onclick=()=>{if(!confirm("Удалить программу «"+p.name+"» вместе с отметками?"))return;S.programs=S.programs.filter((q)=>q!==p);S.home.ws=hwList().filter((x)=>x.kind!=="smoke");UI.progId=null;save();render()};
  bt2.appendChild(dl);w.appendChild(bt2);v.appendChild(w)}
setInterval(()=>{try{if(S)smqPaint()}catch{}},30000);

/* ---------- бот (INTEGRATION.md п. 0.13): bot-smoke пишет приложение, bot-smoke-log — бот ---------- */
function smRules(p,day){const st=smStage(p,day);if(!st)return"";const W=smWin(p,day),r=[];
  if(st.cap===0)return"Ноль — день без сигарет";
  if(st.bb)r.push("до завтрака нельзя");if(st.sl)r.push("с "+smT(W.sl[0])+" до сна нельзя");if(st.gy&&W.gy)r.push(smT(W.gy[0])+"–"+smT(W.gy[1])+" перед залом нельзя");
  if(st.gp)r.push("после зала одна");if(st.an)r.push("только якорные: после завтрака и после зала");if(st.cap!=null)r.push("потолок "+st.cap);
  const t=r.join(" · ");return t.charAt(0).toUpperCase()+t.slice(1)}
function smBotDoc(){const p=smokeOf();if(!p||p.paused)return null;const today=dayISO();
  return{schema:1,updatedAt:Date.now(),tz:"Asia/Ho_Chi_Minh",days:[today,addDays(today,1)].map((day)=>{const st=smStage(p,day),W=smWin(p,day),w=[];
    if(st&&st.sl)w.push({kind:"sl",label:"перед сном",from:W.sl[0],to:null});if(st&&st.gy&&W.gy)w.push({kind:"gy",label:"перед залом",from:W.gy[0],to:W.gy[1]});
    return{day,stage:st?{k:st.k,name:st.name,cap:st.cap==null?null:st.cap}:null,rules:smRules(p,day),n:smN(p,day),windows:w,
      checks:smChecks(p,day).map((r)=>({k:r.k,label:r.label,state:r.state}))}})}}
{const bd=botDocs;botDocs=function(){const o=bd(),s=smBotDoc();if(s)o["bot-smoke"]=s;return o}}
/* события из бота: «Покурил» и тяги с ответом — по id, один раз */
function smLogApply(doc){const p=smokeOf();if(!p||!doc||!Array.isArray(doc.events))return;const d=smD(p);d.seen=d.seen||{};let ch=false;
  doc.events.filter((e)=>e&&e.id&&+e.at>0&&!d.seen[e.id]).sort((a,b)=>a.at-b.at).forEach((e)=>{const at=+e.at,day=dayOf(at);
    if(e.kind==="smoke"){d.ev.push({id:e.id,ts:at,day,v:smBad(p,day,at,smStage(p,day)),by:"bot"});d.seen[e.id]=at;ch=true}
    else if(e.kind==="crave"&&(e.out==="passed"||e.out==="smoked")){d.ses=d.ses||[];
      d.ses.push({id:e.id,at,day,strength:0,why:"",plan:"",out:e.out,dur:Math.max(0,(+e.endsAt||at)-at),by:"bot"});
      if(e.out==="smoked")d.ev.push({id:e.id+"-s",ts:at,day,v:smBad(p,day,at,smStage(p,day)),by:"bot"});d.seen[e.id]=at;ch=true}});
  /* 10.12: причина из бота может прийти позже самого «Покурил» */
  doc.events.forEach((e)=>{if(e&&e.kind==="smoke"&&e.why){const x=d.ev.find((v)=>v.id===e.id);if(x&&!x.why){x.why=String(e.why).slice(0,40);ch=true}}});
  const old=NOW()-30*864e5;Object.keys(d.seen).forEach((k)=>{if(d.seen[k]<old)delete d.seen[k]});
  if(ch){save();render()}}
/* перенос истории из Wanna smoke (тот же аккаунт Supabase, таблица entries): дни d<дата> → итог дня, ses… → тяги. Один раз */
function smWannaApply(p,rows){const d=smD(p);d.ses=d.ses||[];let days=0,ses=0;
  (rows||[]).forEach((r)=>{const id=String(r&&r.id||""),x=r&&r.data;if(!x)return;
    if(/^d\d{4}-\d\d-\d\d$/.test(id)){const day=id.slice(1);if(typeof x.cigs!=="number"||d.ev.some((e)=>e.day===day)||d.adj[day]!==undefined)return;d.adj[day]=x.cigs;days++}
    else if(id.startsWith("ses")&&(x.outcome==="passed"||x.outcome==="smoked")&&+x.at>0&&!d.ses.some((s)=>s.id===id)){
      d.ses.push({id,at:+x.at,day:dayOf(+x.at),strength:+x.strength||0,why:String(x.why||""),plan:String(x.plan||""),out:x.outcome,dur:0,by:"ws"});ses++}});
  d.ses.sort((a,b)=>a.at-b.at);d.ws={at:NOW(),days,ses};return d.ws}
async function smWanna(){const p=smokeOf();if(!p||smD(p).ws||typeof window.lifeosWanna!=="function")return;
  try{const rows=await window.lifeosWanna();const r=smWannaApply(p,rows);save();render();if(r.days||r.ses)note("Перенесено из Wanna smoke: дней "+r.days+", тяг "+r.ses)}catch(e){console.error(e)}}
if(window.claude)setTimeout(async()=>{try{const db=await window.claude.use("db");
  db.collection().doc("bot-smoke-log").onSnapshot((snap)=>{if(snap&&snap.exists)try{smLogApply(snap.data())}catch(e){console.error(e)}});smWanna()}catch{}},0);
