/* ---------- 12.12 (OPEN п. 61) · Главная — фиксированная доска ----------
   Раскладка нарисована один раз: полосы по 6 клеток (клетка 170 px, зазор 12). Какие виджеты показаны — как раньше, S.home.ws;
   место и размер — из HB_BANDS. Выключенный виджет: соседи по полосе делят его место, пустая полоса исчезает.
   Доска масштабируется целиком под ширину окна (до 140%), раскладка не перестраивается.
   У части виджетов в шапке — переключатель вида (S.home.vw[вид]), размер плитки при этом не меняется. */
const HB_U=170,HB_G=12,HB_W=6*HB_U+5*HB_G;
const HB_BANDS=[
  [1,[["now",2],["next",2],["cnt",2]]],      /* сейчас и скоро */
  [3,[["dial",4],["pk",2]]],                  /* главное сегодня */
  [2,[["hab",2],["smoke",2],["cal",2]]],     /* ежедневное */
  [1,[["days",3],["prog",3]]],               /* оценка и планы */
  [1,[["fin",6]]]];                          /* деньги */
const HB_NAMES={now:"Сейчас",next:"Дальше",cnt:"Счётчик",dial:"Круг «День»",pk:"Тройка дня",hab:"Привычки",smoke:"Курение",cal:"Календарь",days:"Мои дни",prog:"Программы",fin:"Финансы"};
const hbSize=(cw,h)=>h>=2?(cw>=4?"XL":"L"):(cw>=2?"M":"S");

function renderHomeGrid(grid){const ws=hwList(),first={};ws.forEach((w)=>{if(!first[w.kind])first[w.kind]=w});
  grid.classList.add("hboard");
  HB_BANDS.forEach(([h,slots])=>{const on=slots.filter(([k])=>first[k]&&HW[k]);if(!on.length)return;
    const tot=on.reduce((a,[,x])=>a+x,0),band=el("div","hband");band.dataset.h=h;
    band.style.height="calc(var(--hu,170px)*"+h+" + "+((h-1)*HB_G)+"px)";band.style.gridTemplateColumns=on.map(([,x])=>{const c=x*6/tot;return (c*HB_U+(c-1)*HB_G).toFixed(1)+"fr"}).join(" ");   /* fr от ширины в пикселях — клетки ровно 170 */
    on.forEach(([k,x])=>{const w=first[k],cw=Math.round(x*6/tot);
      if(k==="cnt"&&!w.cfg)w.cfg={name:"Счётчик",date:addDays(dayISO(),30)};
      const vw=Object.assign({},w,{size:hbSize(cw,h),cw,ch:h});   /* копия: размер — от места на доске, настройки (cfg) — общие */
      let b,gh=null;try{gh=HW_EMPTY[k]&&HW_EMPTY[k].e()?HW_EMPTY[k]:null}catch(e){gh=null}
      try{b=gh?hGhost(gh):HW[k].make(vw)}catch(e){console.error(e);b=hBox(HW[k].t,"")}
      b.classList.add("hw","hs-"+vw.size);b.dataset.wid=w.id;b.dataset.kind=k;b.dataset.cw=cw;b.dataset.ch=h;band.appendChild(b)});
    grid.appendChild(band)})}

/* масштаб: шире 1080 — растут клетки (до 230 px: круг и графики крупнее), текст своего размера;
   уже 1080 — доска сжимается целиком (клетка 170, как в макете), иначе текст не влезает в плитки.
   Сжатие — transform, не zoom: zoom в Safari по-разному сдвигает картинку и координаты мыши (ручки круга отставали от курсора),
   transform сдвигает их одинаково во всех браузерах. Доска лежит в обёртке .hbwrap: её высота — высота сжатой доски,
   иначе под доской оставалась пустота (отрицательный отступ снизу «схлопывается» с отступом страницы и не работает) */
let HG_RO=null,HG_EL=null;
function hgFit(g){const p=g.parentNode;if(!p)return;const cs=getComputedStyle(p),W=p.clientWidth-parseFloat(cs.paddingLeft||0)-parseFloat(cs.paddingRight||0);if(W<=0)return;
  const u=Math.max(HB_U,Math.min(230,(W-5*HB_G)/6)),bw=6*u+5*HB_G,z=Math.min(1,W/bw),wrap=p.classList.contains("hbwrap");
  g.style.zoom="";g.dataset.z=z.toFixed(4);if(wrap&&p.parentNode)p.parentNode.style.setProperty("--hbw",(bw*z).toFixed(1)+"px");   /* приветствие — по ширине доски */
  g.style.setProperty("--hu",u.toFixed(1)+"px");g.style.width=bw.toFixed(1)+"px";
  if(z<.999){g.style.transform="scale("+z.toFixed(4)+")";g.style.transformOrigin="0 0";g.style.margin="0";if(wrap)p.style.height=(g.offsetHeight*z).toFixed(1)+"px"}
  else{g.style.transform="";g.style.transformOrigin="";g.style.margin="";if(wrap)p.style.height=""}}
function hgWatch(g){hgFit(g);if(typeof ResizeObserver==="undefined")return;
  if(!HG_RO)HG_RO=new ResizeObserver(()=>{if(HG_EL&&HG_EL.isConnected)hgFit(HG_EL)});
  HG_RO.disconnect();HG_EL=g;
  /* следим за полоской нулевой высоты над доской (ширина места) и за самой доской (выросла плашка — пересчитать высоту обёртки).
     За обёрткой не следим: её высоту ставим мы сами, и наблюдение за ней давало «ResizeObserver loop…» в журнале ошибок */
  const p=g.parentNode,s=p&&p.previousElementSibling;if(s&&s.classList.contains("hbsense"))HG_RO.observe(s);else if(p)HG_RO.observe(p);HG_RO.observe(g)}

/* «Изменить» — список включателей: какие виджеты на доске */
function hwEditBtn(){const b=icoBtn("hw-edit","edit","Виджеты на Главной",16);b.onclick=(e)=>{e.stopPropagation();hbPanel()};return b}
function hbPanel(){closePop();const ws=hwList(),p=el("div","pop hbpop");p.appendChild(el("b",null,"Виджеты на Главной"));
  HB_BANDS.forEach(([,sl])=>sl.forEach(([k])=>{if(!HW[k])return;const on=ws.some((w)=>w.kind===k),r=button("hb-tg"+(on?" on":""));r.dataset.kind=k;
    r.append(el("span",null,HB_NAMES[k]||HW[k].t),el("i","hb-sw"));r.setAttribute("aria-pressed",on?"true":"false");
    r.onclick=(e)=>{e.stopPropagation();if(on)S.home.ws=hwList().filter((w)=>w.kind!==k);
      else hwList().push({id:"w"+Date.now().toString(36),kind:k,size:HW[k].size,cfg:k==="cnt"?{name:"Новый год",date:(new Date(NOW()).getFullYear()+1)+"-01-01"}:null});
      save();render();hbPanel()};p.appendChild(r)}));
  const btn=document.querySelector(".hw-edit"),rc=btn?btn.getBoundingClientRect():{right:innerWidth-20,bottom:80};
  p.style.cssText="position:fixed;z-index:400;width:280px;top:"+Math.round(rc.bottom+8)+"px;left:"+Math.round(Math.max(8,rc.right-280))+"px";
  p.addEventListener("click",(e)=>e.stopPropagation());document.body.appendChild(p);
  const out=(e)=>{if(!p.isConnected||!p.contains(e.target)&&!e.target.closest(".hw-edit")){p.remove();document.removeEventListener("pointerdown",out,true)}};
  setTimeout(()=>document.addEventListener("pointerdown",out,true),0)}

/* переключатель вида в шапке виджета: иконки, подсказка и скрытый текст; выбор помнится навсегда */
const hbV=(k,def)=>((S.home||{}).vw||{})[k]||def;
function hbVar(b,cur,opts,pick){const h=b.querySelector(".hb-h");if(!h)return;const seg=el("div","hvs");
  opts.forEach(([id,ic,l])=>{const x=icoBtn("hvs-b"+(id===cur?" on":""),ic,l,14);x.dataset.v=id;x.setAttribute("aria-pressed",id===cur?"true":"false");
    x.onclick=(e)=>{e.stopPropagation();pick(id)};seg.appendChild(x)});
  const gear=h.querySelector(".cnt-gear");if(gear)h.insertBefore(seg,gear);else h.appendChild(seg)}
const hbSet=(k)=>(id)=>{S.home.vw=S.home.vw||{};S.home.vw[k]=id;save();render()};
const hbTitle=(b,ic,t)=>{const h3=b.querySelector(".hb-h h3");if(h3){h3.textContent="";icoTxt(h3,ic,t,16)}};

/* Привычки: сегодня (отметить) / неделя (кружки) / год */
function hHabToday(){const day=dayISO(),list=(S.habits||[]).filter((x)=>habitApplies(x,day)),on=list.filter((x)=>habitHit(x,day)).length;
  const b=hBox("Привычки",on+" из "+list.length,"hhab hhr hht"),g=el("div","ht-l");
  list.forEach((x)=>{const ok=habitHit(x,day),r=el("div","ht-r"+(ok?" on":"")),ck=button("hr-ck"+(ok?" on":""),ok?"✓":"");
    ck.title=ok?"Снять отметку":"Отметить сегодня";ck.setAttribute("aria-label",ck.title);ck.dataset.hid=x.id;
    ck.onclick=(e)=>{e.stopPropagation();setHabit(x.id,day,!ok);save();render()};
    const st=streakOf(x),ss=el("span","hr-st");if(st>1){ss.innerHTML=ico("flame",12);ss.appendChild(document.createTextNode(st));ss.title="Серия: "+st}
    r.append(ck,el("b",null,x.name),el("span","hr-at",x.at||""),ss);g.appendChild(r)});
  if(!list.length)g.appendChild(el("small","hn-e","На сегодня привычек нет"));
  b.appendChild(g);b.onclick=(e)=>{if(!e.target.closest(".hr-ck,.hvs")){UI.view="habits";render()}};return b}
/* неделя: название | 7 дней кружками | серия. Сегодняшний кружок — кнопка отметки; время привычки — в подсказке: в 2 клетках место нужно названию */
function hHabWeek(){const day=dayISO(),days=[...Array(7)].map((_,i)=>addDays(day,i-6)),list=(S.habits||[]).filter((x)=>days.some((d)=>habitApplies(x,d))),
    on=list.filter((x)=>habitApplies(x,day)&&habitHit(x,day)).length,ap=list.filter((x)=>habitApplies(x,day)).length;
  const b=hBox("Привычки",on+" из "+ap,"hhab hhr hhw7"),g=el("div","hr-g");
  g.appendChild(el("i"));days.forEach((d)=>g.appendChild(el("i","hr-wd"+(d===day?" t":""),WD2[fromISO(d).getDay()])));g.appendChild(el("i"));
  list.forEach((x)=>{const a0=habitApplies(x,day),ok=a0&&habitHit(x,day),nm=el("div","hr-nm"+(a0?"":" off"));
    nm.appendChild(el("b",null,x.name));nm.title=x.name+(x.at?" · "+x.at:"");g.appendChild(nm);
    days.forEach((d)=>{const a=habitApplies(x,d),hit=a&&habitHit(x,d),cls="hr-d"+(!a?" na":hit?" on":d===day?" wait":" off")+(d===day?" t":"");let c;
      if(d===day){c=button(cls+" hr-tap",hit?"✓":"");c.disabled=!a;c.title=!a?"Сегодня не по плану":hit?"Снять отметку":"Отметить сегодня";c.setAttribute("aria-label",c.title+": "+x.name);
        c.onclick=(e)=>{e.stopPropagation();setHabit(x.id,day,!ok);save();render()}}
      else c=el("i",cls);c.dataset.hid=x.id;c.dataset.day=d;g.appendChild(c)});
    const st=streakOf(x),ss=el("span","hr-st");if(st>1){ss.innerHTML=ico("flame",12);ss.appendChild(document.createTextNode(st));ss.title="Серия: "+st}g.appendChild(ss)});
  b.appendChild(g);if(!list.length)b.appendChild(el("small","hn-e","Привычек пока нет"));
  b.onclick=(e)=>{if(!e.target.closest(".hr-tap,.hvs")){UI.view="habits";render()}};return b}
/* год: 12 месяцев мини-календарями (последний — текущий), раскладка и размер кружка — под плитку, чтобы год занимал её целиком */
function hHabYear(cw,ch){const b=hBox("Привычки","","hyear hyc"),today=dayISO(),hs=S.habits||[],t0=fromISO(today);let full=0;
  const W=cw*HB_U+(cw-1)*HB_G-32,H=ch*HB_U+(ch-1)*HB_G-28-26-8;let best=null;
  [[12,1],[6,2],[4,3],[3,4],[2,6]].forEach(([c,r])=>{const a=7*c+(c-1)*1.2,bb=r*6+(r-1)*.6,p=Math.min(W/a,(H-r*15)/bb);if(!best||p>best.p)best={c,r,a,bb,p}});
  /* клетка доски растёт с окном (--hu), кружок считается от неё же */
  const wx="(var(--hu,170px)*"+cw+" + "+((cw-1)*HB_G-32)+"px)",hx="(var(--hu,170px)*"+ch+" + "+((ch-1)*HB_G-62-best.r*15)+"px)";
  const g=el("div","yc");g.style.gridTemplateColumns="repeat("+best.c+",auto)";g.style.setProperty("--p","calc(min("+wx+" / "+best.a.toFixed(1)+", "+hx+" / "+best.bb.toFixed(1)+") - .5px)");
  for(let m=11;m>=0;m--){const d0=new Date(t0.getFullYear(),t0.getMonth()-m,1),y=d0.getFullYear(),mo=d0.getMonth(),pre=y+"-"+pad2(mo+1)+"-",n=new Date(y,mo+1,0).getDate();
    const mb=el("div","yc-m"+(m===0?" cur":""));mb.appendChild(el("small",null,MONTHS_RU[mo].slice(0,3).toLowerCase()));const mg=el("div","yc-g");
    const off=(d0.getDay()+6)%7;for(let i=0;i<off;i++)mg.appendChild(el("i","e"));
    for(let k=1;k<=n;k++){const d=pre+pad2(k),c=el("i");c.dataset.day=d;
      if(d>today)c.className="f";else{const ap=hs.filter((h)=>habitApplies(h,d)),hit=ap.filter((h)=>habitHit(h,d)).length,f=ap.length?hit/ap.length:0;
        c.className=f>=1?"l3":f>=.5?"l2":f>0?"l1":"";if(f>=1)full++;if(d===today)c.classList.add("t");c.title=d+": "+hit+" из "+ap.length}
      mg.appendChild(c)}
    mb.appendChild(mg);g.appendChild(mb)}
  b.querySelector(".hb-h").appendChild(el("small",null,"полных дней "+full));b.appendChild(g);b.onclick=()=>{UI.view="habits";render()};return b}
{HW.hab.make=(w)=>{const v=hbV("hab","today"),cw=+(w&&w.cw)||2,ch=+(w&&w.ch)||2,b=v==="week"?hHabWeek():v==="year"?hHabYear(cw,ch):hHabToday();
  if(v==="year")hbTitle(b,"habits","Привычки");
  hbVar(b,v,[["today","check","Сегодня"],["week","cal","Неделя"],["year","stats","Год"]],hbSet("hab"));return b}}

/* Календарь: месяц / платежи (из bot-finance) */
function hPay(){const t=dayISO(),d0=fromISO(t),b=hBox(MONTHS_RU[d0.getMonth()],"платежи","hcal hpay"),l=el("div","hp-l");
  const ev=FIN_DOC?finEvents(FIN_DOC,45).filter((x)=>x.k!=="in").slice(0,7):[];
  ev.forEach((x)=>{const r=el("div","hp-r"+(x.k==="sub"?" hsub":""));r.append(el("span",null,dm(x.day)),el("b",null,x.name||"—"),el("small",null,typeof x.amount==="number"?usd(x.amount):(x.amount||"")));l.appendChild(r)});
  if(!ev.length)l.appendChild(el("small","hn-e",FIN_DOC?"Ближайших платежей нет":"Платежи появятся после замера Finance"));
  b.appendChild(l);b.onclick=()=>{UI.view="stats";render()};return b}
{const old=HW.cal.make;HW.cal.make=(w)=>{const v=hbV("cal","month"),b=v==="pay"?hPay():old(w);
  hbVar(b,v,[["month","cal","Месяц"],["pay","list","Платежи"]],hbSet("cal"));return b}}

/* Мои дни: неделя / месяц (30 дней полосой: яркость — сколько из трёх) */
function hDaysMonth(){const sc=weekScore(),b=hBox("Мои дни","30 дней","hmydays hdm");
  [["дела","Дела"],["работа","Работа"]].forEach(([type,name])=>{const work=type==="работа",w=el("div","wk"+(work?" work":"")),hh=el("div","wkh");
    const nb=el("b","wk-i");nb.title=name;nb.innerHTML=ico(work?"work":"dela",17);nb.appendChild(el("span","sr",name));
    const sn=el("span","n");sn.innerHTML=ico("flame",14);sn.appendChild(document.createTextNode(String(work?workStreak():pickStreak(type))));hh.append(nb,sn);w.appendChild(hh);
    const row=el("div","dm-r");let sum=0;
    for(let i=29;i>=0;i--){const d=addDays(dayISO(),-i),n=work?workDone(d):(i===0?pickStats(type,d):pkHist(type,d)).done||0,k=Math.min(n,PICK_GOAL);sum+=k;
      const c=el("i","n"+k+(i===0?" t":""));c.title=d+": "+(work?"рабочих задач ":"важных ")+n;row.appendChild(c)}
    w.appendChild(row);w.appendChild(el("small","dm-s",sum+" из "+30*PICK_GOAL));b.appendChild(w)});
  b.title="Неделя: "+sc.rows.map((r)=>r[0]+" "+r[1]).join(" · ");return b}
{const old=HW.days.make;HW.days.make=(w)=>{const v=hbV("days","week"),b=v==="month"?hDaysMonth():old(w);
  hbVar(b,v,[["week","cal","Неделя"],["month","stats","30 дней"]],hbSet("days"));return b}}

/* Счётчик: кубики / кольцо — это его же настройка «Вид» */
/* активна кнопка того вида, что нарисован на самом деле (вид «Сам» выбирает сегменты или кольцо по длине срока) */
{const old=HW.cnt.make;HW.cnt.make=(w)=>{const b=old(w),c=w.cfg||{},rv=(b.className.match(/\bv-(\w+)/)||[])[1],cur=rv==="ring"||rv==="seg"?"ring":rv==="cubes"?"cubes":"";
  hbVar(b,cur,[["cubes","stats","Кубики"],["ring","dial24","Кольцо"]],(id)=>{if(id==="cubes")c.view="cubes";else{let a="ring";try{a=cntAuto(cntCalc(c))}catch(e){}c.view=a==="seg"?"seg":"ring"}save();render()});return b}}

/* Работа в «Мои дни»: сколько рабочих задач сделано за день — пишется в историю дня (задачу потом могут удалить) */
{const old=pickRecord;pickRecord=function(){old();if(!S)return;const day=dayISO(),d=S.days&&S.days[day];if(d){d.wdone=workDoneLive(day)}}}

/* «Сейчас», когда таймер не идёт: следующая задача крупно, сколько до неё и запуск */
/* «Сейчас», таймер идёт: время и полоса тикают каждую секунду (раньше стояли до следующей перерисовки) */
setInterval(()=>{if(!S)return;document.querySelectorAll(".hnow .hn-t[data-ntid]").forEach((x)=>{const t=byId(x.dataset.ntid);if(!t||t.done||!t.tm||!t.tm.run)return;
  const v=dlTimerTxt(t);if(x.textContent!==v)x.textContent=v;
  const i=!t.tm.sw&&t.min?x.closest(".hnow").querySelector(".hn-p i"):null;if(i)i.style.width=(Math.min(1,Math.max(0,1-(leftOf(t)||0)/(t.min*6e4)))*100).toFixed(1)+"%"})},1000);
/* Главная живёт по минутам: стрелка «сейчас» и часы в центре круга, «через 40 м», «Дальше» — перерисовка раз в минуту
   (раньше стояли до первого клика). Не мешаем: не перерисовываем, пока тянут ручку, держат кнопку мыши, печатают или открыто меню */
let HM_MIN=0,HM_DOWN=false;
document.addEventListener("pointerdown",()=>{HM_DOWN=true},true);["pointerup","pointercancel"].forEach((t)=>document.addEventListener(t,()=>{HM_DOWN=false},true));
setInterval(()=>{if(!S||document.hidden||DL_DRAG.on||HM_DOWN||!document.querySelector(".hboard"))return;const m=Math.floor(NOW()/6e4);if(m===HM_MIN)return;
  if(!HM_MIN){HM_MIN=m;return}const a=document.activeElement;if(a&&(/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)||a.isContentEditable))return;
  if(document.querySelector(".pop,.npop,#peek.open,#dpop,.prgsheet,.smx,.wmo,#fsf"))return;HM_MIN=m;render()},5000);   /* открытое меню, окно или полноэкранный фокус не закрываются сами */
/* запуск таймера на Главной перерисовывает её: «Сейчас» и круг сразу показывают идущий таймер (раньше — только для работы) */
{const o=startT;startT=function(t){const r=o.apply(this,arguments);if(S&&UI.view==="home"&&t&&t.type!=="работа")render();return r}}
{const old=HW.now.make;HW.now.make=(w)=>{const b=old(w),run=S.tasks.find((x)=>x.tm&&x.tm.run&&!x.done),tt=b.querySelector(".hn-t");if(tt&&run)tt.dataset.ntid=run.id;
  if(!b.querySelector(".hn-e"))return b;const t=hNowPick();if(!t)return b;const nx={t,dl:startDelta(t)};
  const n=el("b","hn-n hn-big"+prioCls(t));n.textContent=t.name;n.onclick=(e)=>{e.stopPropagation();hOpenTask(t)};
  b.querySelectorAll(".hn-e,.hn-x").forEach((x)=>x.remove());const row=el("div","hn-row");
  row.append(el("small","hn-x",(t.at?t.at+" · ":"")+"через "+hmTxt(nx.dl/6e4)),pillBtn(t," hn-go","Запустить таймер"));b.classList.add("idle");b.append(n,row);return b}}

/* Тройка дня: внизу — что уже сделано сегодня (любые задачи) */
{const old=HW.pk.make;HW.pk.make=(w)=>{const b=old(w),day=dayISO(),done=S.tasks.filter((t)=>t.done&&!t.tpl&&!t.routine&&t.doneAt&&dayOf(t.doneAt)===day).sort((a,c)=>c.doneAt-a.doneAt);
  const f=el("div","pk-done");f.appendChild(el("small",null,done.length?"Сделано сегодня · "+done.length:"Сегодня пока ничего не сделано"));
  done.slice(0,4).forEach((t)=>{const r=el("div","pkd-r"+(t.type==="работа"?" work":""));r.append(el("i"),el("span",null,t.name),el("small",null,clock(t.doneAt)));f.appendChild(r)});
  b.appendChild(f);return b}}

/* Финансы 6×1: график низкий — подписи «в среднем» и «лимит» не помещаются на линиях, ставим их в строку заголовка графика */
{const old=HW.fin.make;HW.fin.make=(w)=>{const b=old(w),ch=b.querySelector(".fin-ch"),ls=ch?[...ch.querySelectorAll(".ch-l")]:[];
  if(ls.length&&ch.firstElementChild){const hd=el("div","ch-hd"),t=ch.firstElementChild;ch.insertBefore(hd,t);hd.appendChild(t);ls.forEach((x)=>{x.style.top="";hd.appendChild(x)})}
  return b}}
