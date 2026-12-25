/* ---------- 25.12 (OPEN п. 175, макет mockups/blocks-v1.html) · день из блоков: данные и действия ----------
   День — несколько блоков. Блок — одна строка ленты: внутри лежат дела, длина блока — сумма их длин, идёт он по одному делу за раз.
   S.blocks — шаблоны (массив есть — блоки включены): {id, name, col, days:[0…6], at:«ЧЧ:ММ» — не раньше, min — длина, если дел внутри нет,
   take:"работа"|"дела"|"" — сам берёт сегодняшние дела этого вида, у которых нет своего времени, items:[{id,name,min}] — постоянные дела}.
   На день шаблон кладёт задачу-блок: id «bk-<шаблон>-<день>», bk — шаблон, tpl и tplDay — как у LifeCore (в списках её нет, несделанная наутро исчезает).
   Дело блока — задача с blk = id блока: постоянное — тоже tpl-задача («bki-<дело>-<день>»), взятое из «Работы» или «Дел» — обычная задача.
   У блока: ko — порядок дел, part — это остаток («Уборка: остаток»), skip — сегодня пропущен. У дела: noblk — день, когда его вынули из блока руками.
   Дело со своим временем в блоке не лежит: время у блока одно. Рисует screens/blocks.js, строку ленты считает features/lane.js. */
const bkOn=()=>!!S&&Array.isArray(S.blocks)&&HOME_DAY();
const bkTpl=(id)=>(S.blocks||[]).find((b)=>b&&b.id===id)||null;
const bkId=(B,iso)=>"bk-"+B.id+"-"+iso;
const bkCol=(b)=>{const B=bkTpl(b.bk);return B&&B.col||(B&&B.take==="работа"?"work":"home")};
const bkName=(b)=>b.name+(b.part?": остаток":"");
const bkOwn=(t)=>/^bki:/.test(t.tpl||"");   /* постоянное дело блока */
const bkFree=(t)=>hmOf(t.at)==null&&!t.till;   /* своего времени нет */
/* блок сегодняшнего дня, в котором лежит дело */
const bkOf=(t)=>{const b=t&&t.blk&&bkOn()?byId(t.blk):null;return b&&b.bk&&!b.done&&b.tplDay===dayISO()?b:null};
const bkUp=(t)=>bkOf(t)||t;
const bkPutIn=(b,t)=>{t.blk=b.id;b.ko=b.ko||[];if(!b.ko.includes(t.id))b.ko.push(t.id)};
function bkKids(b){const ko=b.ko||[],at=(t)=>{const i=ko.indexOf(t.id);return i<0?1e6:i};
  return S.tasks.filter((t)=>t.blk===b.id&&!t.archived).map((t,i)=>[t,at(t),i]).sort((x,y)=>x[1]-y[1]||x[2]-y[2]).map((x)=>x[0])}
const bkTodo=(b)=>bkKids(b).filter((t)=>!t.done);
/* у дела-оболочки таймер идёт на шаге */
const bkLeaf=(m)=>m&&m.box?kidsOf(m).find((k)=>k.tm&&k.tm.run)||kidsOf(m).find((k)=>!k.done)||m:m;
const bkBusy=(m)=>!!(m.tm&&m.tm.run)||kidsOf(m).some((k)=>k.tm&&k.tm.run);
const bkHeld=(m)=>[m,...kidsOf(m)].some((x)=>x.tm&&!x.tm.run&&!x.tm.off&&!x.done&&dayOf(x.tm.at||0)===dayISO());   /* на паузе, но не отложено */
/* дело, которое сейчас делаешь в блоке: идёт, на паузе, иначе первое несделанное */
function bkStep(b){const l=bkTodo(b);return l.find(bkBusy)||l.find(bkHeld)||l[0]||null}
const bkRunning=(b)=>bkTodo(b).some(bkBusy);
const bkGoing=(b)=>bkTodo(b).some((m)=>bkBusy(m)||bkHeld(m));
/* сколько ещё займёт дело: остаток таймера, шаги оболочки, без длительности — 15 минут */
const bkMin=(m)=>{const one=(x,d)=>x.tm&&!x.tm.sw?Math.max(1,Math.ceil(leftOf(x)/6e4)):x.min>0?x.min:d;
  return m.box?kidsOf(m).filter((k)=>!k.done&&!ownTime(k)).reduce((a,k)=>a+one(k,10),0)||15:one(m,15)};
const bkSum=(l)=>l.reduce((a,m)=>a+bkMin(m),0);
const bkLen=(b)=>{const l=bkTodo(b);return l.length?Math.max(5,bkSum(l)):15};
/* строка ленты: блок — не «ядро» (про него не забывают молча), главное — если главное внутри; parts — длины дел: блок может встать частью */
function bkItem(o){const b=o.t,cur=bkStep(b),l=bkTodo(b),q=cur?[cur,...l.filter((m)=>m!==cur)]:l,ps=q.map(bkMin),day=dayISO();
  o.core=false;o.star=l.some(isMain);o.w=l.reduce((a,m)=>Math.max(a,isStar(m,day)?9:isMain(m)?6:prioW(m)),0)+.5;
  if(ps.length>1&&ps.reduce((a,x)=>a+x,0)===o.min)o.parts=ps;return o}
/* дела дня без тех, что лежат в блоках. Блоки выключены — ни блоков, ни их постоянных дел в ленте нет */
function bkLane(l){const on=bkOn();return l.filter((t)=>t.bk?on:bkOwn(t)?on&&!bkOf(t)&&!bkFree(t):!(on&&bkOf(t)))}

/* ---------- блоки на день ---------- */
/* o: bare — без постоянных дел, part — остаток, sfx — хвост id, at — своё время */
function bkMake(B,iso,o){o=o||{};const id=bkId(B,iso)+(o.sfx||""),w=iso===dayISO()?"today":iso===dlTom()?"tomorrow":"backlog";
  const b=task({id,name:B.name,at:o.at!=null?o.at:B.at||"",due:iso},{type:"дела",where:w,tpl:"bk:"+B.id,tplDay:iso,bk:B.id,fix:false,ko:[],ord:S.tasks.length});
  if(o.part)b.part=1;S.tasks.push(b);if(o.bare)return b;
  let its=(B.items||[]).filter((x)=>x&&x.id&&x.name);if(!its.length&&!B.take)its=[{id:"self-"+B.id,name:B.name,min:+B.min||30}];
  its.forEach((it)=>{const kid="bki-"+it.id+"-"+iso;if(byId(kid))return;
    S.tasks.push(task({id:kid,name:it.name,min:+it.min||0,due:iso},{type:"дела",where:w,tpl:"bki:"+it.id,tplDay:iso,blk:id,ord:S.tasks.length}));b.ko.push(kid)});
  return b}
const bkClose=(b)=>{b.done=true;b.doneAt=NOW();b.tm=null;delete b.skip};
const bkSkipIt=(b)=>{b.done=true;b.doneAt=NOW();b.tm=null;b.skip=1};
const bkFits=(t,kind,day)=>t.type===kind&&!t.done&&!t.archived&&!t.link&&!t.routine&&!t.tplVer&&!t.tpl&&!t.habit&&!t.prog&&!isMinT(t)&&t.noblk!==day&&bkFree(t)&&dlOnDay(t,day);
/* зовёт render: кладёт блоки дня, собирает в них дела, закрывает блок, где всё сделано. true — что-то поменялось */
function bkSync(){if(!bkOn()||!S.day)return false;const day=dayISO(),dow=fromISO(day).getDay(),old=addDays(day,-14);let ch=false;
  /* вчерашние несделанные блоки и их постоянные дела исчезают, сделанные — через две недели */
  {const n=S.tasks.length;S.tasks=S.tasks.filter((t)=>!((t.bk||bkOwn(t))&&(t.tplDay||"")<day&&(!t.done||t.tplDay<old)&&!(t.tm&&t.tm.run)));if(S.tasks.length!==n)ch=true}
  S.blocks.forEach((B)=>{if(B&&B.id&&B.name&&(B.days||[]).includes(dow)&&!byId(bkId(B,day))){bkMake(B,day);ch=true}});
  /* блок сам берёт сегодняшние дела своего вида: в остаток, если блок разбит, иначе в основной (закрытый — открывается снова) */
  S.blocks.forEach((B)=>{if(!B||!B.id||!B.name||!B.take)return;const main=byId(bkId(B,day));if(main&&main.skip)return;
    const c=S.tasks.filter((t)=>bkFits(t,B.take,day)&&!bkOf(t)&&!(t.blk&&(byId(t.blk)||{}).tplDay>day));if(!c.length)return;
    const live=S.tasks.filter((t)=>t.bk===B.id&&t.tplDay===day&&!t.done),b=live.filter((t)=>t.part).pop()||live[0]||main||bkMake(B,day);
    if(b.done){b.done=false;b.doneAt=0}
    c.map((t,i)=>[t,i]).sort((x,y)=>isMain(y[0])-isMain(x[0])||prioW(y[0])-prioW(x[0])||x[1]-y[1]).forEach(([t])=>bkPutIn(b,t));ch=true});
  /* дело больше не в блоке: блока нет, оно уехало на другой день, получило своё время или его вынули руками */
  {const gone=new Set();S.tasks.forEach((t)=>{if(!t.blk)return;const b=byId(t.blk),own=bkOwn(t);
      if(b&&b.bk&&(t.done||b.tplDay>day))return;
      const out=!b||!b.bk||b.tplDay<day||b.skip||!bkFree(t)||!!t.link||t.noblk===day||!own&&!dlOnDay(t,day);
      if(!out)return;ch=true;if(own&&bkFree(t))gone.add(t);else delete t.blk});
    if(gone.size)S.tasks=S.tasks.filter((t)=>!gone.has(t)&&!(t.link&&gone.has(byId(t.link))))}
  S.tasks.forEach((b)=>{if(!b.bk||b.tplDay!==day)return;const ks=S.tasks.filter((t)=>t.blk===b.id&&!t.archived),todo=ks.filter((t)=>!t.done);
    if(b.where!=="today"){b.where="today";ch=true}
    if((b.ko||[]).some((id)=>!ks.some((t)=>t.id===id))){b.ko=b.ko.filter((id)=>ks.some((t)=>t.id===id));ch=true}
    if(!b.done){if(ks.length&&!todo.length){bkClose(b);ch=true}else if(!ks.length&&!(bkTpl(b.bk)||{}).take){bkSkipIt(b);ch=true}}   /* пустой блок, который сам ничего не берёт */
    else if(!b.skip&&todo.length){b.done=false;b.doneAt=0;ch=true}});
  return ch}
/* шаблон поменяли: сегодняшний блок сразу такой же */
function bkApply(B){const day=dayISO(),b=byId(bkId(B,day));if(!b||b.done)return;b.name=B.name;b.at=B.at||"";
  const its=(B.items||[]).filter((x)=>x&&x.id&&x.name),keep=new Set(its.map((x)=>"bki:"+x.id));
  S.tasks=S.tasks.filter((t)=>!(t.blk===b.id&&bkOwn(t)&&!t.done&&!t.tm&&!keep.has(t.tpl)&&(its.length||B.take)));
  its.forEach((it)=>{const kid="bki-"+it.id+"-"+day,k=byId(kid);
    if(k){if(!k.done&&!k.tm){k.name=it.name;k.min=+it.min||0}return}
    S.tasks.push(task({id:kid,name:it.name,min:+it.min||0,due:day},{type:"дела",where:"today",tpl:"bki:"+it.id,tplDay:day,blk:b.id,ord:S.tasks.length}));(b.ko=b.ko||[]).push(kid)})}
/* когда блок встанет в следующий раз */
function bkNextDay(B){for(let i=1;i<=7;i++){const d=addDays(dayISO(),i);if((B.days||[]).includes(fromISO(d).getDay()))return d}return ""}

/* ---------- таймер: блок ведёт себя как дело с шагами ---------- */
/* пауза в блоке не переводит Работу в «Жду»: иначе дело выпало бы из сегодняшнего дня и из блока */
{const pt=pauseT;pauseT=function(t){const st=t.status,b=!!(t.tm&&t.tm.run)&&bkOn()&&bkOf(lvTop(t));pt(t);if(b)t.status=st}}
{const st=startT;startT=function(t){if(t&&t.bk){const m=bkStep(t);if(!m)return;t=m}
    if(t&&(t.blk||t.link)){const b=bkOf(lvTop(t));if(b&&UI.bkRest===b.id){UI.bkRest=null;UI.bkAsk=0}}
    UI.bkFin=null;return st(t)}}
function bkDoneAll(b){bkTodo(b).forEach((m)=>{kidsOf(m).forEach((k)=>{if(!k.done)markDone(k)});markDone(m)})}
const bkFinSet=(b)=>{UI.bkFin={id:b.id,at:NOW()}};
/* дело блока сделано: шёл таймер — пошло следующее, последнее закрывает блок. «Хотя бы 10 минут» после десятой минуты спрашивает, идти ли дальше */
function bkNext(b,run){const l=bkTodo(b);
  if(!l.length){if(!b.done)bkClose(b);if(UI.bkRest===b.id)UI.bkRest=null;UI.bkSp=null;bkFinSet(b);logA("блок закрыт "+nmq(b));save();render();return}
  if(!run)return;const sp=UI.bkSp;
  if(sp&&sp.id===b.id&&NOW()-sp.at>=54e4){UI.bkSp=null;UI.bkRest=b.id;UI.bkAsk=1;render();return}
  startT(bkStep(b));render()}
{const cm=complete;complete=function(t,quiet){if(!bkOn())return cm(t,quiet);
    if(t.bk){if(t.done)return;logA("блок сделан "+nmq(t));bkDoneAll(t);bkClose(t);if(UI.bkRest===t.id)UI.bkRest=null;UI.bkSp=null;bkFinSet(t);save();render();return}
    const top=lvTop(t),b=bkOf(top),run=!!b&&bkBusy(top);cm(t,quiet);if(b&&top.done)bkNext(b,run)}}

/* ---------- действия ---------- */
function bkStart(b,m){m=m||bkStep(b);if(!m){bkShOpen({k:"pick",id:b.id,pick:[]});return}logA("блок: старт "+nmq(b));UI.bkRest=null;UI.bkAsk=0;UI.bkExp=null;startT(m);render()}
/* порядок: сделанные, потом first, потом остальные */
const bkOrder=(b,first,last)=>{const ks=bkKids(b);b.ko=[...ks.filter((t)=>t.done),...first,...ks.filter((t)=>!t.done&&!first.includes(t)&&!(last||[]).includes(t)),...(last||[])].map((t)=>t.id)};
/* другое дело блока — сейчас; то, что шло, ждёт своей очереди с остатком таймера */
function bkJump(b,m){const cur=bkStep(b);pushUndo();if(cur&&cur!==m)lvStop(cur);bkOrder(b,[m]);logA("блок: к делу "+nmq(m));startT(m);render()}
function bkSkip(b){const cur=bkStep(b);if(!cur||bkTodo(b).length<2)return;pushUndo();lvStop(cur);bkOrder(b,[],[cur]);logA("блок: пропуск "+nmq(cur));startT(bkStep(b));render()}
/* «Хватит»: пауза и вопрос, куда остаток */
function bkStop(b){bkTodo(b).forEach((m)=>[m,...kidsOf(m)].forEach((x)=>{if(x.tm&&x.tm.run){const st=x.status;pauseT(x);x.status=st}}));UI.bkRest=b.id;UI.bkAsk=0;UI.bkSp=null;logA("блок: хватит "+nmq(b));save();render()}
/* «Хотя бы 10 минут»: с самого короткого дела */
function bkSprint(b){const todo=bkTodo(b);if(!todo.length)return;pushUndo();
  bkOrder(b,todo.map((t,i)=>[t,bkMin(t),i]).sort((x,y)=>x[1]-y[1]||x[2]-y[2]).map((x)=>x[0]));bkTodo(b).forEach((m)=>{if(bkHeld(m))lvStop(m)});UI.bkSp={id:b.id,at:NOW()};bkStart(b)}
/* куда встанет отложенный блок: после следующего, иначе через полчаса, иначе вечером */
function bkLaterBest(b){const os=lvLaterOpts(b);return os.find((o)=>o.k==="after"&&o.m!=null)||os.find((o)=>o.k==="30"&&o.m!=null)||os.find((o)=>o.m!=null)||null}
function bkRestToday(b){const o=bkLaterBest(b);if(!o){note("Сегодня блок уже не влезает");return}pushUndo();const bt=BATCH;BATCH=true;
  try{if(bkKids(b).some((t)=>t.done))b.part=1;lvLater(b,heroHM(o.m),o)}finally{BATCH=bt}
  UI.bkRest=null;UI.bkAsk=0;logA("блок: остаток позже "+nmq(b));save();render();note("«"+b.name+"» — остаток в "+heroHM(o.m)+" · Cmd+Z вернёт")}
/* дела уходят из блока. to: день, "none" — без даты, "wait" — «Жду», "del" — сегодня пропустить (обычные дела — на завтра).
   Постоянные дела на другой день едут вместе с блоком; если блок в тот день и так стоит, там будут свои */
function bkSend(b,list,to){const day=dayISO(),B=bkTpl(b.bk),on=lvIso(to)&&to>day?to:"",whole=bkKids(b).every((t)=>list.includes(t)),bt=BATCH;BATCH=true;
  try{list.forEach((t)=>lvStop(t));let nb=null,sch=false;
    if(on){sch=!!B&&(B.days||[]).includes(fromISO(on).getDay());
      nb=S.tasks.find((t)=>t.bk===b.bk&&t.tplDay===on&&!t.done)||(sch?bkMake(B,on):bkMake(B||{id:b.bk,name:b.name},on,{bare:true,part:whole?0:1,sfx:"-r"+uid()}))}
    list.forEach((t)=>{if(bkOwn(t)){
        if(nb&&!sch&&!S.tasks.some((x)=>x.blk===nb.id&&x.tpl===t.tpl)){t.tplDay=on;t.due=on;t.where=nb.where;bkPutIn(nb,t)}
        else S.tasks=S.tasks.filter((x)=>x!==t&&x.link!==t.id);return}
      delete t.blk;lvOut(t,on||(to==="none"||to==="wait"?to:dlTom()));if(nb)bkPutIn(nb,t)});
    if(!bkTodo(b).length&&!b.done){if(bkKids(b).length)bkClose(b);else bkSkipIt(b)}}
  finally{BATCH=bt}}
/* «Не сегодня» у блока (и из окошка на Mac) */
function bkOut(b,to){const on=lvIso(to)&&to>dayISO();pushUndo();lvStop(b);bkSend(b,bkTodo(b),to);if(!b.done)bkSkipIt(b);
  if(UI.bkRest===b.id){UI.bkRest=null;UI.bkAsk=0}lvAskDrop(b.id);logA("блок не сегодня "+nmq(b));lvSay("«"+b.name+"» — "+(on?lvDayIn(to):to==="none"?"без даты":"сегодня пропускаем"));return true}
/* «не влезает → на завтра»: уезжает хвост блока из n дел */
function bkTail(b,n,to){const cur=bkStep(b),l=bkTodo(b),q=cur?[cur,...l.filter((m)=>m!==cur)]:l;bkSend(b,q.slice(-n),to)}
/* где встанет остаток, если сейчас сделать только now: сразу после следующего дела ленты, а если оно ещё не скоро — через полчаса */
function bkSim(b,now,rest){const c=lnCalc(),a=Math.max(5,bkSum(now)),rl=Math.max(5,bkSum(rest)),me=Object.assign({},c.list.find((x)=>x.id===b.id)||lnItem(b,c.now,0),{min:a,parts:null}),
    oth=c.list.filter((x)=>x.id!==b.id),nx=lnFlow(c.now,[me,...oth],b.id,c.end).rows.find((r)=>r.x&&r.x.id!==b.id&&!r.cont),near=!!nx&&nx.from<=c.now+a+15,
    R={id:"~r",min:rl,fix:null,till:null,pin:null,from:near?null:lnUp5(c.now+a+30),after:"",front:0,core:false,star:false},q=[me,...oth];
  q.splice(near?q.findIndex((x)=>x.id===nx.x.id)+1:1,0,R);const row=lnFlow(c.now,q,b.id,c.end).rows.find((r)=>r.x&&r.x.id==="~r");
  return {a,rl,near,at:R.from,from:row?row.from:null,ids:q.map((x)=>x.id)}}
/* «Разбить»: pick — что делаю сейчас; остальное — dest: today — остатком позже сегодня, tom — завтра, none — без даты */
function bkSplitGo(b,pick,dest){const l=bkTodo(b),now=l.filter((t)=>pick.includes(t.id)),rest=l.filter((t)=>!pick.includes(t.id));if(!now.length)return;pushUndo();
  if(rest.length){
    if(dest==="today"){const sim=bkSim(b,now,rest),r=bkMake(bkTpl(b.bk)||{id:b.bk,name:b.name},dayISO(),{bare:true,part:1,sfx:"-r"+uid(),at:""});
      rest.forEach((t)=>{lvStop(t);bkPutIn(r,t)});
      if(sim.near)lnSetLine(sim.ids.map((id)=>id==="~r"?r.id:id));else r.at=heroHM(sim.at)}
    else bkSend(b,rest,dest==="tom"?dlTom():"none")}
  bkOrder(b,now);logA("блок разбит "+nmq(b));UI.bkSh=null;bkPaint(true);bkStart(b)}
/* взять дела из запаса в блок и начать */
function bkPickGo(b,ids){const l=ids.map(byId).filter(Boolean);if(!l.length)return;pushUndo();const bt=BATCH;BATCH=true;
  try{l.forEach((t)=>{if(!dlOnDay(t,dayISO()))lvOut(t,dayISO());delete t.noblk;bkPutIn(b,t)})}finally{BATCH=bt}
  logA("в блок из запаса: "+l.length);UI.bkSh=null;bkPaint(true);bkStart(b)}
/* новое дело прямо в блок */
function bkAdd(b,txt){const B=bkTpl(b.bk),kind=B&&B.take||"дела",sys=UI.sys;let q;UI.sys=kind;try{q=parseQuick(txt)}finally{UI.sys=sys}if(!q.name)return null;
  const t=makeTask({name:q.name,min:q.min||0,project:q.pid},kind==="работа"?{type:"работа",status:"todo"}:{type:"дела",where:"today"});bkPutIn(b,t);save();return t}
/* дело из ленты — в блок: время у него снимается, оно теперь у блока */
function bkPut(b,t){pushUndo();const bt=BATCH;BATCH=true;try{if(!dlOnDay(t,dayISO()))lvOut(t,dayISO())}finally{BATCH=bt}
  lvStop(t);t.at="";delete t.till;delete t.fix;delete t.aa;delete t.noblk;lnOffLine(t.id);bkPutIn(b,t);logA("в блок "+nmq(t));save();render();note("«"+t.name+"» — в блоке «"+b.name+"» · Cmd+Z вернёт")}
function bkTaskItems(t){if(!bkOn()||t.link||t.done||t.routine||t.tpl||t.tplVer||t.habit||t.prog||t.type!=="дела"&&t.type!=="работа")return [];const cur=bkOf(t),day=dayISO();
  if(cur)return [["Убрать из блока «"+lvCut(cur.name,18)+"»",()=>{pushUndo();delete t.blk;t.noblk=day;logA("из блока "+nmq(t));save();render()},null,{ic:"toLeft"}],"-"];
  const bs=S.tasks.filter((b)=>b.bk&&b.tplDay===day&&!b.done);return bs.length?[["В блок ›",null,()=>bs.map((b)=>[bkName(b),()=>bkPut(b,t)])],"-"]:[]}

/* ---------- чат-планировщик: он видит дела, а не блоки ---------- */
/* дела блока, которые стоят в этой строке ленты: у куска — его часть, у остатка — хвост */
function bkRowIds(r){const x=r.x,b=x.t;if(!b||!b.bk)return [x.id];const cur=bkStep(b),l=bkTodo(b),q=(cur?[cur,...l.filter((m)=>m!==cur)]:l).map((m)=>m.id),tail=x.parts?q.slice(-x.parts.length):q;
  return r.part?tail.slice(0,r.part):tail}
/* порядок из чата: дела одного блока встают так внутри блока, а в ленте вместо них двигается сам блок */
function bkReorder(ids){const out=[],day=dayISO();
  S.tasks.filter((b)=>b.bk&&!b.done&&b.tplDay===day).forEach((b)=>{const ks=bkTodo(b).map((m)=>m.id),on=ids.filter((id)=>ks.includes(id));if(on.length<2)return;
    const ko=bkKids(b).map((m)=>m.id),at=on.map((id)=>ko.indexOf(id)).sort((x,y)=>x-y);at.forEach((p,i)=>{ko[p]=on[i]});b.ko=ko});
  ids.forEach((id)=>{const t=byId(id),b=t&&bkOf(t),k=b?b.id:id;if(!out.includes(k))out.push(k)});return out}
/* блоки сегодняшней ленты для витрины чата */
const bkView=()=>S.tasks.filter((b)=>b.bk&&!b.done&&b.tplDay===dayISO()).map((b)=>({id:b.id,name:bkName(b).slice(0,80),min:bkLen(b),tasks:bkTodo(b).map((m)=>m.id)}));

/* ---------- включить, выключить, стартовый набор ---------- */
/* стартовые блоки: «Работа» берёт сегодняшние дела из «Работы»; «Зал» — дни и время из LifeCore, если он его сейчас сам не ставит; «Уборка» — дела из сценария «Уборка» */
function bkStarter(){const out=[{id:"work",name:"Работа",col:"work",days:[1,2,3,4,5],at:"",take:"работа",items:[]}];
  let core=false;try{for(let i=0;i<7;i++)if(dtBlocksFor(addDays(dayISO(),i)).some((x)=>/зал/i.test(x.name||"")))core=true}catch{}
  if(!core){let g={days:[1,3,5],at:"",min:60};
    (Array.isArray(S.dayTpl)?S.dayTpl:[]).forEach((v)=>(v.blocks||[]).forEach((x)=>{if(/зал/i.test(x.name||""))g={days:(v.days||[]).length?v.days.slice():[1,3,5],at:hmOf(x.at)!=null?x.at:"",min:+x.min||60}}));
    out.push({id:"gym",name:"Зал",col:"body",days:g.days,at:g.at,take:"",items:[{id:"gym1",name:"Зал",min:g.min}]})}
  const sc=(Array.isArray(S.scen)?S.scen:[]).find((x)=>x.kind==="custom"&&/уборк/i.test(x.name||"")),v=sc&&sc.versions&&sc.versions[0];
  let its=v?scenTasks(sc,v).filter((t)=>!t.link&&t.name).map((t,i)=>({id:"cl"+(i+1),name:t.name,min:+t.min||5})):[];
  if(!its.length)its=[["Кухня",5],["Комната",10],["Одежда",5]].map(([name,min],i)=>({id:"cl"+(i+1),name,min}));
  out.push({id:"clean",name:"Уборка",col:"home",days:[6],at:"",take:"",items:its.slice(0,12)});return out}
function bkEnable(){pushUndo();S.blocks=Array.isArray(S.blocksOff)&&S.blocksOff.length?S.blocksOff:bkStarter();delete S.blocksOff;logA("блоки включены");UI.bkSh=null;bkSync();save();render();note("День собран из блоков")}
/* выключить: блоки и их постоянные дела уходят из дня, обычные дела остаются в ленте; набор блоков помним */
function bkDisable(){const day=dayISO();pushUndo();S.tasks.forEach((t)=>{if(t.bk||bkOwn(t))lvStop(t)});
  S.tasks=S.tasks.filter((t)=>!((t.bk||bkOwn(t))&&!t.done&&(t.tplDay||"")>=day));S.tasks.forEach((t)=>{if(t.blk&&!t.done)delete t.blk});
  S.blocksOff=S.blocks;delete S.blocks;UI.bkSh=null;UI.bkRest=null;UI.bkFin=null;logA("блоки выключены");save();render();note("Блоки выключены · Cmd+Z вернёт")}
