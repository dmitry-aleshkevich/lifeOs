/* ---------- Главная (4.0): две тройки, «Мои дни», неделя, привычки, финансы. Таймер и баннеры — сверху, таймлайн — справа ---------- */
const HOME_GREET=()=>{const h=new Date(NOW()).getHours();return h<4||h>=22?"Доброй ночи":h<12?"Доброе утро":h<18?"Добрый день":"Добрый вечер"};
/* 11.12 (п. 53): у заголовка виджета — иконка; эмодзи в начале названия тоже становится иконкой */
const HB_ICO={"Тройка дня":"star","Привычки":"habits","Финансы":"wallet","Календарь":"cal","Дальше":"next"};
function hBox(title,info,cls){const b=el("section","hbox"+(cls?" "+cls:""));const h=el("div","hb-h");{const h3=el("h3"),[n,t]=icoSplit(title),ic=n||HB_ICO[t];if(ic)icoTxt(h3,ic,t,16);else h3.textContent=t;h.appendChild(h3)}if(info)h.appendChild(el("small",null,info));b.appendChild(h);return b}
/* строка важной задачи: отметка, ★/◆, название, кнопка времени */
function hRow(t){const day=dayISO(),done=pickDoneOn(t,day),r=el("div","hrw"+(done?" done":"")+(t.tm&&t.tm.run?" run":"")+prioCls(t));r.dataset.hid=t.id;
  const ck=button("ck",done?"✓":"");ck.setAttribute("aria-label","Отметить");
  ck.onclick=(e)=>{e.stopPropagation();if(t.done){pushUndo();reopen(t);save();render()}else complete(t,true)};
  const tx=el("div","hr-tx"),nm=el("b",null,"");nm.textContent=t.name;if(!done){ck.classList.add("pkc");ck.textContent=t.pick.star?"★":"◆"}r.classList.add(t.pick.star?"pk-star":"pk-imp");
  const meta=[];const p=S.projects.find((x)=>x.id===t.project);if(p)meta.push(p.name);if(t.at)meta.push(t.at);if(done&&t.doneAt)meta.push("сделано в "+clock(t.doneAt));
  tx.append(nm,el("small",null,meta.join(" · ")));
  tx.onclick=()=>{UI.sys=t.type;UI.view="tasks";UI.open=t.id;render()};
  r.append(ck,tx);if(!done&&!isCheck(t)){const pb=pillBtn(t,"");if(t.min)pb.dataset.d=hmTxt(t.min);r.classList.add("rtw");r.appendChild(pb)}   /* 13.12 (п. 49): длительность, при наведении ▶ */
  onMenu(r,(x,y)=>taskMenu(t,x,y));return r}
function hPicks(type){const work=type==="работа",day=dayISO(),list=pickList(type,day),s=pickStats(type,day),lv=pickLevel(s.done);
  const b=hBox(type==="all"?"Тройка дня":work?"Работа":"Дела","важных "+list.length,"hpick"+(work?" work":""));
  const top=el("div","pk-top"),bar=el("div","pk-bar");for(let i=0;i<PICK_GOAL;i++)bar.appendChild(el("i",i<s.done?"on":null));
  const lab=pkLabFill(el("div","pk-lab"),lv);top.append(bar,lab);b.appendChild(top);
  if(!list.length){const go=button("hgo");go.append(icoEl("star",16,"pk-ic"),el("span",null,type==="all"?"Выбрать главное":work?"Выбрать главное по работе":"Выбрать главное дело"));
    go.onclick=(e)=>{e.stopPropagation();const r=go.getBoundingClientRect();pickChoose(type,"star",r.left,r.bottom+6)};b.appendChild(go)}
  else{list.forEach((t)=>b.appendChild(hRow(t)));
    if(list.length<PICK_GOAL+1){const add=icoTxt(button("hpadd"),"plus","Добавить важное",14);add.onclick=(e)=>{e.stopPropagation();const r=add.getBoundingClientRect();pickChoose(type,list.some((t)=>t.pick.star)?"imp":"star",r.left,r.bottom+6)};b.appendChild(add)}}
  return b}
const WD2=["вс","пн","вт","ср","чт","пт","сб"];
/* 12.12 (OPEN п. 61): «Мои дни» — Дела: тройка важных (выбираешь сам), Работа: просто 3 выполненные задачи в день. Столбик — 3 отметки за день */
function hDays(){const sc=weekScore(),b=hBox("Мои дни","неделя "+Math.round(sc.pct*100)+"%","hmydays");b.title="Неделя: "+sc.rows.map((r)=>r[0]+" "+r[1]).join(" · ");
  [["дела","Дела"],["работа","Работа"]].forEach(([type,name])=>{const work=type==="работа",w=el("div","wk"+(work?" work":""));
    const hh=el("div","wkh");{const nb=el("b","wk-i");nb.title=name;nb.innerHTML=ico(work?"work":"dela",17);nb.appendChild(el("span","sr",name));const sn=el("span","n");
      sn.title=work?"дн. подряд с 3 рабочими задачами":"дн. подряд «не зря»";sn.innerHTML=ico("flame",14);sn.appendChild(document.createTextNode(String(work?workStreak():pickStreak(type))));hh.append(nb,sn)}w.appendChild(hh);
    const row=el("div","wkd");(work?workWeek():pickWeek(type)).forEach((d,i)=>{const c=el("div","dc"+(i===6?" today":"")+(d.rest?" rest":"")+(d.done>=PICK_GOAL?" great":""));
      c.title=d.day+": "+(work?"рабочих задач "+d.done:"важных "+d.done+(d.picked?" из "+d.picked:""))+(d.rest?" · отдых":"");
      for(let k=PICK_GOAL-1;k>=0;k--)c.appendChild(el("i",k<Math.min(d.done,PICK_GOAL)?"on":null));
      c.appendChild(el("small",null,WD2[fromISO(d.day).getDay()]));row.appendChild(c)});
    w.appendChild(row);b.appendChild(w)});
  return b}
/* Работа: сделанные за день рабочие задачи (без LifeCore и рутин); прошлые дни — ещё и из записи дня (задачу могли удалить) */
const workDoneLive=(day)=>S.tasks.filter((t)=>t.type==="работа"&&t.done&&!t.tpl&&!t.routine&&t.doneAt&&dayOf(t.doneAt)===day).length;
const workDone=(day)=>Math.max(workDoneLive(day),(((S.days||{})[day]||{}).wdone)||0);
function workWeek(){const out=[];for(let i=6;i>=0;i--){const d=addDays(dayISO(),-i),n=workDone(d);out.push({day:d,done:n,picked:0,rest:isWeekend(d)&&!n})}return out}
/* серия: дней подряд с 3+ рабочими задачами; сегодня, пока меньше 3, серию не рвёт; пустые выходные — отдых */
function workStreak(){let n=0,day=dayISO();const today=day;
  for(let i=0;i<400;i++){const k=workDone(day);if(k>=PICK_GOAL)n++;else if(day===today||(isWeekend(day)&&!k)){}else break;day=addDays(day,-1)}
  return n}
/* неделя в целом: доля «трёх дел» по обеим системам и привычки */
function weekScore(){const days=[...Array(7)].map((_,i)=>addDays(dayISO(),i-6)),rows=[];let sum=0,max=0;
  {const type="дела",wk=pickWeek(type);
    const stars=days.filter((d)=>S.tasks.some((t)=>t.type===type&&t.pick&&t.pick.day===d&&t.pick.star&&pickDoneOn(t,d))||(((S.days||{})[d]||{})[PK_SYS[type]]||{}).star).length;
    const imp=wk.reduce((a,d)=>a+Math.min(d.done,PICK_GOAL),0),cnt=wk.length;
    rows.push(["★ главное · дела",stars+" из "+cnt,"var(--done)",["star","dela"]],["◆ важные · дела",imp+" из "+cnt*PICK_GOAL,"var(--done)",["imp","dela"]]);sum+=imp;max+=cnt*PICK_GOAL}
  /* 12.12: работа — 3 выполненные задачи в день, пустые выходные не считаются */
  {const wk=workWeek(),done=wk.reduce((a,d)=>a+Math.min(d.done,PICK_GOAL),0),cnt=wk.filter((d)=>!d.rest).length;
    rows.push(["задачи · работа",done+" из "+cnt*PICK_GOAL,"var(--work)",["check","work"]]);sum+=done;max+=cnt*PICK_GOAL}
  let hp=0,hd=0;days.forEach((d)=>(S.habits||[]).forEach((x)=>{if(habitApplies(x,d)){hp++;if(habitHit(x,d))hd++}}));
  rows.push(["Привычки",hd+" из "+hp,"#a98bff",["habits"]]);
  return{pct:max?sum/max:0,rows}}
function hWeek(){const s=weekScore(),b=hBox("Неделя",Math.round(s.pct*100)+"%","hweek");
  const w=el("div","hwk");w.appendChild(ringChart(s.pct,Math.round(s.pct*100)+"%",s.pct>=.7?"отличная неделя":s.pct>=.4?"хорошая неделя":"можно лучше","var(--accent)",128));
  const lg=el("div","lgs");s.rows.forEach(([n,v,c,ics])=>{const r=el("div","lg"),i=el("i");i.style.background=c;r.title=n;
    /* 11.12 (п. 53): «★ главное · дела 0 из 7» → ★ + иконка системы и 0/7 */
    const nm=el("span","lg-ic");if(ics){ics.forEach((x)=>nm.insertAdjacentHTML("beforeend",ico(x,15)));nm.appendChild(el("span","sr",n))}else nm.textContent=n;
    r.append(i,nm,el("b",null,v.replace(" из ","/")));lg.appendChild(r)});w.appendChild(lg);b.appendChild(w);return b}
/* привычки на неделю: размер M и больше — таблица «привычка × день недели» (пн–вс), S — только сегодня */
function hHabitsWeek(){const day=dayISO(),m0=mondayOf(day),days=Array.from({length:7},(_,i)=>addDays(m0,i)),hs=(S.habits||[]).filter((x)=>days.some((d)=>habitApplies(x,d)));
  let hit=0,all=0;days.forEach((d)=>hs.forEach((x)=>{if(d<=day&&habitApplies(x,d)){all++;if(habitHit(x,d))hit++}}));
  const b=hBox("Привычки · неделя",hit+" из "+all,"hhab hhw"),g=el("div","hw-g");
  g.appendChild(el("i","hw-n"));days.forEach((d)=>g.appendChild(el("i","hw-d"+(d===day?" t":""),WD2[fromISO(d).getDay()])));
  hs.forEach((x)=>{g.appendChild(el("span","hw-n",x.name));days.forEach((d)=>{const ap=habitApplies(x,d),on=ap&&habitHit(x,d);
    const c=el("i","hw-c"+(!ap?" na":on?" on":d>day?" fut":" off")+(d===day?" t":""),!ap?"·":on?"✓":"");c.dataset.hid=x.id;c.dataset.day=d;g.appendChild(c)})});
  b.appendChild(g);b.onclick=()=>{if(!UI.homeEdit){UI.view="habits";render()}};b.title="Открыть привычки";return b}
function hHabits(w){if(w&&w.size&&w.size!=="S")return hHabitsWeek();
  const day=dayISO(),list=(S.habits||[]).filter((x)=>habitApplies(x,day)),done=list.filter((x)=>habitHit(x,day)).length;
  const b=hBox("Привычки",done+" из "+list.length,"hhab");
  const sh=list.slice().sort((a,c)=>(habitHit(a,day)?1:0)-(habitHit(c,day)?1:0)).slice(0,4);   /* в S влезает 4 строки: сначала неотмеченные */
  sh.forEach((x)=>{const on=habitHit(x,day),r=el("div","hb"+(on?" on":""));r.append(el("i",null,on?"✓":""),el("span",null,x.name));b.appendChild(r)});
  if(list.length>sh.length)b.appendChild(el("small","hb-more","ещё "+(list.length-sh.length)));
  b.onclick=()=>{UI.view="habits";render()};b.title="Открыть привычки";return b}
/* ближайшая задача со временем сегодня (любая система): «Зал через 59 мин» */
function homeNextT(){let best=null;S.tasks.forEach((t)=>{if(t.tpl||t.routine)return;const dl=startDelta(t);if(dl===null||dl<0||dl>6*36e5)return;if(!best||dl<best.dl)best={t,dl}});
  if(!best)return null;const u=untilInfo(best.t);return u?{t:best.t,u}:null}
function homeNext(){const n=homeNextT();return n?n.t.name+" "+n.u.txt:null}
function renderHome(v){ensureExtras();if(HOME_DAY()){if(GRID_ON())gdScreen(v);else lnDay(v);return}   /* 20.12 (п. 149): экран «День» — screens/day.js */
  const g=el("div","hgreet"),d0=fromISO(dayISO());g.append(el("h2",null,HOME_GREET()),el("small",null,WD[d0.getDay()]+", "+d0.getDate()+" "+MONN[d0.getMonth()]));
  g.appendChild(hwEditBtn());v.appendChild(g);
  /* 08.12: «Дальше» — отдельная полоса под приветствием: задача, отсчёт и запуск */
  {const nx=hwList().some((w)=>w.kind==="next")?null:homeNextT();if(nx&&nx.t!==hNowPick()){   /* 12.12: эта задача уже крупно в «Сейчас» — полосу не повторяем */const n=el("div","hnext");n.append(el("span","hn-l","Дальше"),el("b",null,nx.t.name),el("span","hn-in",nx.u.txt));
    const go=pillBtn(nx.t,"","Запустить таймер");n.appendChild(go);n.onclick=(e)=>{if(e.target.closest(".mins"))return;UI.sys=nx.t.type==="работа"?"работа":"дела";UI.view="tasks";UI.env="list";render()};v.appendChild(n)}}
  const grid=el("div","hgrid"),wrap=el("div","hbwrap"),sense=el("div","hbsense");
  renderHomeGrid(grid);
  /* 12.12: плашки «вчера без ответа» — первой строкой доски: та же ширина и тот же масштаб, что у плиток */
  {const q=dailyBanners();if(q)grid.insertBefore(q,grid.firstChild)}
  wrap.appendChild(grid);v.append(sense,wrap);hgWatch(grid)}
/* масштаб доски под ширину окна — features/board.js (hgWatch) */
