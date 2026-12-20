/* ---------- правая колонка: таймлайн дня с тем же управлением, что и вид «Таймлайн» ----------
   Настоящие карточки задач: перетаскивание (и из списка/канбана), длительность за нижний край, выделение, ПКМ, раскрытие,
   Shift+колесо — масштаб. Задачи «чужой» системы серые, LifeCore пунктиром. Перетаскивание и изменение длины — в ui/list-drag.js */
const RAIL={px:read("lifeos.v4.railpx")||56,auto:true,top:0,shut:!!read("lifeos.v4.railshut"),kOpen:!!read("lifeos.v4.railk")};
/* на канбане таймлайн по умолчанию свёрнут (колонкам нужно место), открывается стрелкой и помнится отдельно */
const railKb=()=>(!UI.view||UI.view==="tasks")&&UI.env==="kanban";
const railIsShut=()=>railKb()?!RAIL.kOpen:RAIL.shut;
function railToggle(){if(railKb()){RAIL.kOpen=!RAIL.kOpen;write("lifeos.v4.railk",RAIL.kOpen);RAIL.auto=RAIL.kOpen}else{RAIL.shut=!RAIL.shut;RAIL.auto=!RAIL.shut;write("lifeos.v4.railshut",RAIL.shut)}
  logA("таймлайн справа: "+(railIsShut()?"скрыт":"открыт"));render()}
const railChev=(d)=>'<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>';
const railMin=(s)=>{const m=/^(\d{1,2}):(\d\d)$/.exec(s||"");if(!m)return null;const v=+m[1]*60+ +m[2];return v<240?v+1440:v};
const railHm=(v)=>String(Math.floor(v/60)%24).padStart(2,"0")+":"+String(v%60).padStart(2,"0");
/* задачи на сегодня со временем начала, а также та, у которой идёт таймер */
function railItems(){
  const day=dayISO(),out=[];
  S.tasks.forEach((t)=>{
    if(t.archived||t.routine||t.type==="сценарий"||boxKid(t))return;
    const par=t.link?byId(t.link):null,ref=par||t;if(par&&par.archived)return;   /* 12.12: шаг убранной в архив задачи не висит на шкале */
    const on=t.due?t.due===day:ref.type==="дела"?ref.where==="today":["todo","doing","wait","done"].includes(ref.status);
    const run=!!(t.tm&&t.tm.run&&!t.done);if(isMinT(t)&&!run)return;
    let a=railMin(t.at);
    if(a===null){if(!run)return;const st=new Date(t.tm.seg-(t.acc||0)),m=st.getHours()*60+st.getMinutes();a=m<240?m+1440:m}
    else if(!on&&!run)return;
    if(t.done&&(!t.doneAt||dayOf(t.doneAt)!==day))return;
    if(t.box&&!blockMin(t)&&!run)return;out.push({t,a,z:a+Math.max(blockMin(t)||15,10)})});
  return out.sort((x,y)=>x.a-y.a||y.z-x.z)}
/* задача, положенная на таймлайн дня, становится сегодняшней */
function railToday(t){const day=dayISO();
  if(t.link){t.due=day;if(t.done){t.done=false;t.doneAt=0}return}   /* шаг получает свой день сам */
  const ref=t.link?byId(t.link)||t:t;
  if(ref.type==="дела"){if(ref.due!==day||ref.where!=="today"){dueSync(ref,day);ref.where="today"}if(t!==ref)t.due=day}
  else if(ref.type==="работа"){if(!["todo","doing","wait"].includes(ref.status))ref.status="todo";t.due=day;ref.due=day}
  if(t.done)reopen(t)}
/* перетаскивание над правой колонкой: линия с временем под курсором и зона «убрать время» */
function railTarget(d){
  const r=document.getElementById("rail");if(!r||r.hidden||railIsShut())return false;
  const box=r.getBoundingClientRect(),off=r.querySelector(".rl-off"),tip=r.querySelector(".rl-tip");
  const inside=d.x>=box.left&&d.x<=box.right&&d.y>=box.top&&d.y<=box.bottom;
  if(off){off.hidden=!d.group.some((t)=>t.at);off.classList.remove("on")}
  d.ghost.classList.toggle("mini",inside);if(!inside){d.ghost.style.width=d.gw;if(tip)tip.hidden=true;return false}
  /* над таймлайном «призрак» — узкая строка под курсором, чтобы не закрывать время */
  d.ghost.style.width=(box.width-84)+"px";d.ghost.style.left=(box.left+62)+"px";d.ghost.style.top=(d.y+12)+"px";
  document.querySelectorAll(".dropcol").forEach((c)=>c.classList.remove("dropcol"));document.querySelectorAll(".dropplus").forEach((c)=>c.classList.remove("dropplus"));
  if(off&&!off.hidden){const o=off.getBoundingClientRect();if(d.y>=o.top&&d.y<=o.bottom){off.classList.add("on");d.tgt={tlOff:true};d.line.hidden=true;if(tip)tip.hidden=true;return true}}
  const sc=r.querySelector(".rl-b"),wr=r.querySelector(".tl");if(!sc||!wr)return false;
  const s=sc.getBoundingClientRect();
  if(d.y<s.top+36)sc.scrollTop-=10;else if(d.y>s.bottom-36)sc.scrollTop+=10;
  const w=wr.getBoundingClientRect(),H0=+wr.dataset.h0,PX=+wr.dataset.px,H1=+wr.dataset.h1;
  const grab=d.li.dataset.rail?d.dy0:0;   /* из списка и канбана время берётся по курсору, внутри таймлайна — по верху блока (за что взял) */
  let m=H0*60+(d.y-grab-w.top)/PX*60;m=Math.round(m/15)*15;m=Math.max(H0*60,Math.min(H1*60-15,m));
  d.tgt={tl:m,rail:true};const y=w.top+(m-H0*60)/60*PX;
  d.line.hidden=y<s.top-1||y>s.bottom;d.line.style.left=(w.left+46)+"px";d.line.style.width=(w.width-46)+"px";d.line.style.top=(y-1)+"px";
  if(tip){tip.hidden=d.line.hidden;tip.textContent=railHm(m);tip.style.top=(y-box.top-10)+"px"}
  return true}
function railDragDone(){const r=document.getElementById("rail");if(!r)return;const o=r.querySelector(".rl-off"),t=r.querySelector(".rl-tip");if(o)o.hidden=true;if(t)t.hidden=true}
/* 08.12: булавка 🌙 — начало вечерней рутины. Тянешь — сдвиг только на сегодня (шаг 15 мин), нажал — меню:
   сделать обычным временем или вернуть по умолчанию. Бледная булавка — где она обычно */
function railPin(wr,h0,k){
  const top=(rel)=>((1260+rel-h0*60)*k)+"px",cur=eveRel(),def=eveDef();
  if(cur!==def){const g=el("div","rl-pin ghost");g.style.top=top(def);g.title="Обычно вечер с "+eveHm(def);{const gi=el("i");gi.innerHTML=ico("moon",12);g.appendChild(gi)}wr.appendChild(g)}
  const p=el("div","rl-pin");p.style.top=top(cur);p.dataset.rel=cur;p.setAttribute("role","slider");p.tabIndex=0;
  p.setAttribute("aria-label","Начало вечерней рутины");p.setAttribute("aria-valuetext",eveHm(cur));p.title="Вечер с "+eveHm(cur)+" — тяни, чтобы сдвинуть; нажми — меню";
  const lb=el("span","lb",eveHm(cur)),pi=el("i");pi.innerHTML=ico("moon",12);p.append(pi,lb);wr.appendChild(p);
  const hrs=(rel)=>wr.querySelectorAll(".rl-hr").forEach((l)=>l.classList.toggle("pin",Math.abs(+l.dataset.m-(1260+rel))<20));hrs(cur);   /* 12.12: значок луны не наезжает на подпись часа — она прячется */
  const max=bedRel()-15;
  p.addEventListener("pointerdown",(e)=>{if(e.button)return;e.preventDefault();e.stopPropagation();
    const y0=e.clientY,r0=cur;let m=cur,moved=false;RAIL.pin=true;try{p.setPointerCapture(e.pointerId)}catch{}
    const mv=(ev)=>{const d=ev.clientY-y0;if(!moved&&Math.abs(d)<4)return;moved=true;p.classList.add("drag");
      m=Math.max(0,Math.min(max,Math.round((r0+d/k)/15)*15));p.style.top=top(m);lb.textContent=eveHm(m);hrs(m)};
    const up=(ev)=>{p.removeEventListener("pointermove",mv);p.removeEventListener("pointerup",up);p.removeEventListener("pointercancel",up);RAIL.pin=false;p.classList.remove("drag");
      if(moved){if(m!==cur)eveSet("day",m);else railPaint()}else if(ev.type==="pointerup")railPinMenu(ev.clientX,ev.clientY)};
    p.addEventListener("pointermove",mv);p.addEventListener("pointerup",up);p.addEventListener("pointercancel",up)});
  p.addEventListener("keydown",(e)=>{if(e.key!=="ArrowUp"&&e.key!=="ArrowDown")return;e.preventDefault();e.stopPropagation();
    eveSet("day",Math.max(0,Math.min(max,cur+(e.key==="ArrowUp"?-15:15))))});
  ["click","dblclick","contextmenu"].forEach((ev)=>p.addEventListener(ev,(e)=>{e.stopPropagation();if(ev==="contextmenu"){e.preventDefault();railPinMenu(e.clientX,e.clientY)}}))}
function railPinMenu(x,y){const cur=eveRel(),def=eveDef(),base=Math.max(0,bedRel()-BED_LEAD),today=cur!==def,items=[];
  items.push(["🌙 Вечер с "+eveHm(cur)+(today?" — только сегодня":""),()=>{}]);
  if(today)items.push(["Сделать "+eveHm(cur)+" обычным временем",()=>eveSet("def",cur)],["Сегодня как обычно ("+eveHm(def)+")",()=>eveSet("day",def)]);
  if(cur!==base||def!==base)items.push(["Вернуть "+eveHm(base),()=>eveSet("reset")]);
  popup(x,y,items)}
function railPaint(){
  const r=document.getElementById("rail");if(!r||!S)return;
  const show=matchMedia("(min-width:1100px)").matches&&!(UI.view==="home"&&HOME_DAY())&&(!UI.view||UI.view==="tasks"||UI.view==="home")&&   /* 15.12 (аудит Д2): лента дня — только на Главной, в Делах и Работе */
    !((!UI.view||UI.view==="tasks")&&UI.env==="week")&&!(S.day&&(morningOn()||S.day.phase==="closed"));
  r.hidden=!show;document.body.classList.toggle("norail",!show);document.body.classList.toggle("railshut",show&&railIsShut());if(!show){r.innerHTML="";return}
  if(railIsShut()){r.innerHTML="";const o=button("rl-open");o.title="Показать таймлайн дня";o.setAttribute("aria-label",o.title);
    o.innerHTML=railChev("M15 6l-6 6 6 6")+"<span>Таймлайн дня</span>";o.onclick=railToggle;r.appendChild(o);return}
  if(document.body.classList.contains("drag")||document.body.classList.contains("rsz")||RAIL.pin)return;   /* во время перетаскивания колонка не перерисовывается */
  const old=r.querySelector(".rl-b");if(old)RAIL.top=old.scrollTop;
  const items=railItems(),now=new Date(NOW()),nm=now.getHours()*60+now.getMinutes()+(now.getHours()<4?1440:0);
  const h0=Math.min(8,...items.map((i)=>Math.floor(i.a/60))),h1=Math.max(28,...items.map((i)=>Math.ceil(i.z/60)));
  const PX=RAIL.px,k=PX/60,mine=UI.view==="tasks"?UI.sys:null;
  r.innerHTML="";
  /* 11.12 (п. 53): без заголовка — остаётся только кнопка «скрыть» */
  const h=el("div","rl-h");r.appendChild(h);
  {const x=button("rl-shut");x.title="Скрыть таймлайн";x.setAttribute("aria-label",x.title);x.innerHTML=railChev("M9 6l6 6-6 6");x.onclick=railToggle;h.appendChild(x)}
  const b=el("div","rl-b"),wr=el("div","tl");wr.dataset.h0=h0;wr.dataset.h1=h1;wr.dataset.px=PX;wr.style.height=((h1-h0)*PX+16)+"px";b.appendChild(wr);r.appendChild(b);
  for(let x=h0;x<=h1;x++){const l=el("div","rl-hr");l.style.top=((x-h0)*PX)+"px";l.dataset.m=x*60;l.appendChild(el("span",null,String(x%24).padStart(2,"0")+":00"));wr.appendChild(l)}
  /* 08.12: после отбоя (привычка «Отбой до ЧЧ:ММ») — штриховка «сон» */
  {const bm=1260+bedRel();if(bm<h1*60){const z=el("div","rl-night");z.style.top=((bm-h0*60)*k)+"px";z.style.height=((h1*60-bm)*k+16)+"px";z.appendChild(el("span",null,"сон · с "+railHm(bm)));wr.appendChild(z)}}
  if(nm>=h0*60&&nm<=h1*60){const n=el("div","rl-now");n.style.top=((nm-h0*60)*k)+"px";n.dataset.m=nm;n.dataset.t=railHm(nm);wr.appendChild(n)}
  /* 08.12: сценарии (LifeCore: обед, зал, ужин) — узкой полосой слева, задачи — справа и друг с другом колонками; ничего не перекрывается */
  const lane=items.some((i)=>i.t.tpl),L0=lane?112:46;
  {let grp=[],end=-1;const flush=()=>{const n=Math.max(1,...grp.map((i)=>i.c+1));grp.forEach((i)=>{i.n=n})};
    items.filter((i)=>!(lane&&i.t.tpl)).forEach((i)=>{if(grp.length&&i.a>=end){flush();grp=[];end=-1}
      const used=new Set(grp.filter((g)=>g.z>i.a).map((g)=>g.c));let c=0;while(used.has(c))c++;i.c=c;grp.push(i);end=Math.max(end,i.z)});flush()}
  items.forEach(({t,a,z,c,n})=>{
    const own=!mine||t.type===mine,hh=Math.max((z-a)*k-2,20),ln=lane&&!!t.tpl;
    const s=el("div","slot "+(own?(t.tpl?"core":t.type==="работа"?"work":"dela"):"off")+(ln?" lane":"")+(hh<34?" short":"")+(n>1?" narrow":"")+(t.done?" done":"")+((t.tm&&t.tm.run)||boxRun(t)?" run":""));
    s.style.top=((a-h0*60)*k+1)+"px";s.style.height=hh+"px";s.dataset.rid=t.id;
    if(ln){s.style.left="46px";s.style.right="auto";s.style.width="62px"}
    else if(n>1){s.style.left="calc("+L0+"px + (100% - "+L0+"px) * "+c/n+")";s.style.right="auto";s.style.width="calc((100% - "+L0+"px) / "+n+" - 3px)"}
    else if(lane){s.style.left=L0+"px"}
    const li=card(t,{noAt:true,rail:true});li.dataset.rail="1";li.title=t.name+" · "+railHm(a)+"–"+railHm(z);
    const nameBox=li.querySelector(".txt");if(nameBox)nameBox.appendChild(el("small","rl-time",railHm(a)+"–"+railHm(z)));{const pr=t.link&&byId(t.link),hb=li.querySelector(".txt");if(pr&&hb)hb.appendChild(el("small","kpar","↳ "+pr.name))}
    {const pb=li.querySelector(":scope>.mins");if(pb){s.classList.add("rtw");if(t.min)pb.dataset.d=hmTxt(t.min)}}   /* 13.12 (п. 49) */
    s.appendChild(li);boxSegs(s,t,k);const rs=el("div","rs");rs.dataset.rid=t.id;rs.title="Тяни — длительность";s.appendChild(rs);wr.appendChild(s)});
  railPin(wr,h0,k);
  const off=el("div","rl-off","⤓ Убрать время");off.hidden=true;r.appendChild(off);
  const tip=el("div","rl-tip");tip.hidden=true;r.appendChild(tip);
  if(!items.length)b.appendChild(el("div","rl-empty","На сегодня нет задач со временем. Перетащи задачу сюда или нажми «Спланировать»."));
  b.scrollTop=RAIL.auto?Math.max(0,(nm-h0*60)*k-120):RAIL.top;RAIL.auto=false;
  /* Shift + колесо — масштаб вокруг времени под курсором */
  b.addEventListener("wheel",(ev)=>{if(!ev.shiftKey)return;ev.preventDefault();const d=ev.deltaY||ev.deltaX;if(!d)return;
    const y=ev.clientY-b.getBoundingClientRect().top,at=(b.scrollTop+y)/RAIL.px;
    RAIL.px=Math.max(32,Math.min(160,Math.round(RAIL.px*(d<0?1.12:1/1.12))));writeRaw("lifeos.v4.railpx",String(RAIL.px))
    railPaint();const nb=r.querySelector(".rl-b");if(nb){nb.scrollTop=at*RAIL.px-y;RAIL.top=nb.scrollTop}},{passive:false})}
document.addEventListener("click",(e)=>{if(UI.ropen&&document.contains(e.target)&&!e.target.closest("#rail .card,.wkv .card,.pop,.toast")){UI.ropen=null;if(UI.env==="week"||document.querySelector(".dtv"))render();else railPaint()}});
addEventListener("resize",()=>{if(S)railPaint()});
setInterval(()=>{const n=document.querySelector("#rail .rl-now");if(!S||!n)return;const d=new Date(NOW()),nm=d.getHours()*60+d.getMinutes()+(d.getHours()<4?1440:0);
  if(n.dataset.m!==String(nm)&&!UI.ropen&&!document.querySelector("#rail input:focus,#rail textarea:focus"))railPaint()},15000);
