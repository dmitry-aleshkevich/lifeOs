/* ---------- «Неделя» (4.0): семь таймлайнов дней и справа сток задач без времени ----------
   Вид заменяет прежний «Таймлайн» одного дня (день остаётся в правой колонке). Блоки — те же карточки, что справа,
   перетаскивание, длительность за нижний край и выделение — общие (ui/list-drag.js: weekTarget / ветка wk). */
const WK={a:"",px:+read("lifeos.v4.wkpx")||34,all:false,cap:8*60};
const WK_DOW=["Пн","Вт","Ср","Чт","Пт","Сб","Вс"],WK_MN=["января","февраля","марта","апреля","мая","июня","июля","августа","сентября","октября","ноября","декабря"];
const wkMonday=(iso)=>addDays(iso,-((fromISO(iso).getDay()+6)%7));
const wkIsWeekend=(iso)=>{const w=fromISO(iso).getDay();return w===0||w===6};
/* день, к которому относится задача: своя дата, «сегодня»/«завтра» в Делах, активный статус в Работе */
function wkDate(t){const ref=(t.link&&byId(t.link))||t,td=dayISO(),d=t.due||ref.due||"";
  if(ref.type==="дела"){if(ref.where==="today"&&(!d||d<td))return td;if(ref.where==="tomorrow"&&!d)return addDays(td,1);return d}
  if(["todo","doing","wait"].includes(ref.status)&&(!d||d<td))return td;return d}
const wkOk=(t)=>!t.archived&&!t.routine&&!t.tplVer&&t.type!=="сценарий"&&(t.type==="дела"||t.type==="работа");
function wkEvents(days){const set=new Set(days),out=[];
  S.tasks.forEach((t)=>{if(!wkOk(t)||boxKid(t))return;const a=railMin(t.at);if(a===null)return;
    const date=t.done&&t.doneAt?dayOf(t.doneAt):wkDate(t);if(!set.has(date))return;
    if(t.box&&!blockMin(t))return;out.push({t,date,a,z:a+Math.max(blockMin(t)||15,10)})});
  return out.sort((x,y)=>x.a-y.a||y.z-x.z)}
/* сток: без времени начала; по умолчанию — с датой в этой неделе (сегодня, завтра, на неделе), «весь бэклог» — все открытые */
function wkStock(days){const set=new Set(days);
  return S.tasks.filter((t)=>wkOk(t)&&t.type===UI.sys&&!t.tpl&&!t.link&&!t.done&&!t.at&&(WK.all||set.has(wkDate(t))))
    .sort((x,y)=>(wkDate(x)||"9").localeCompare(wkDate(y)||"9")||(x.ord||0)-(y.ord||0))}
/* время и день для задачи, брошенной на колонку недели */
function weekPlace(t,date){
  if(t.link&&!String(date).startsWith("tpl:")){t.due=date;if(t.done){t.done=false;t.doneAt=0}return}   /* шаг получает свой день, родитель не двигается */
  if(String(date).startsWith("tpl:")){const id=String(date).slice(4);[t,...S.tasks.filter((k)=>k.link===t.id)].forEach((x)=>{x.tplVer=id});return}   /* колонка версии дня: только время, день не трогаем */
  const ref=(t.link&&byId(t.link))||t;
  if(ref.type==="дела")dueSync(ref,date);else{ref.due=date;if(!["todo","doing","wait"].includes(ref.status))ref.status="todo"}
  if(t!==ref)t.due=date;if(t.done){t.done=false;t.doneAt=0}}
const wkFmtH=(m)=>{const h=Math.round(m/6)/10;return String(h).replace(".",",")};
function wkNav(d){WK.a=addDays(WK.a||wkMonday(dayISO()),7*d);render()}
/* «Спланировать сток»: задачи с длительностью встают в свободные окна 09:00–19:00 этой недели, с сегодняшнего дня; Работа — по будням */
function wkFit(busy,from,len,end){let s=from;for(const [a,b] of busy){if(s+len+PL_GAP<=a)break;if(b+PL_GAP>s)s=Math.ceil((b+PL_GAP)/PL_STEP)*PL_STEP}return s+len<=end?s:null}
function weekPlan(){
  const start=WK.a||wkMonday(dayISO()),td=dayISO(),days=[...Array(7)].map((_,i)=>addDays(start,i));
  const free=days.filter((d)=>d>=td),evs=wkEvents(days),busy={};
  days.forEach((d)=>{busy[d]=evs.filter((e)=>e.date===d).map((e)=>[e.a,e.z])});
  const list=wkStock(days).filter((t)=>t.min>0&&!t.tm).sort((x,y)=>(x.type==="работа")-(y.type==="работа"));
  let put=0,miss=0;pushUndo();
  list.forEach((t)=>{const own=wkDate(t),cand=own&&free.includes(own)?[own]:free.filter((d)=>t.type!=="работа"||!wkIsWeekend(d));let ok=false;
    for(const d of cand){const from=Math.max(9*60,d===td?Math.ceil(planNow()/PL_STEP)*PL_STEP:0),b=busy[d].sort((x,y)=>x[0]-y[0]),s=wkFit(b,from,t.min,19*60);
      if(s===null)continue;t.at=m2hm(s);delete t.aa;weekPlace(t,d);b.push([s,s+t.min]);ok=true;put++;break}
    if(!ok)miss++});
  logA("неделя: спланировано "+put);save();render();note(put?"Расставлено: "+put+(miss?", не поместилось: "+miss:"")+" · Cmd+Z вернёт":"Нет задач с длительностью без времени, которые можно расставить")}
/* перетаскивание над неделей: колонка дня и время под курсором; над стоком — «убрать время» */
function weekTarget(d){
  const v=document.getElementById("view");d.tgt=null;d.line.hidden=true;
  v.querySelectorAll(".wkc.over,.wkstore.over").forEach((n)=>n.classList.remove("over"));
  const hit=(r)=>d.x>=r.left&&d.x<=r.right&&d.y>=r.top&&d.y<=r.bottom;
  const st=v.querySelector(".wkstore");if(st&&hit(st.getBoundingClientRect())){st.classList.add("over");d.tgt={tlOff:true};return}
  for(const col of v.querySelectorAll(".wkc[data-date]")){const r=col.getBoundingClientRect();if(!hit(r))continue;
    const H0=+col.dataset.h0,PX=+col.dataset.px,H1=+col.dataset.h1,grab=d.li.closest(".wkc")?d.dy0:0;
    let m=H0*60+(d.y-grab-r.top)/PX*60;m=Math.round(m/15)*15;m=Math.max(H0*60,Math.min(H1*60-15,m));
    col.classList.add("over");d.tgt={wk:{date:col.dataset.date,m}};
    d.line.hidden=false;d.line.style.left=r.left+"px";d.line.style.width=r.width+"px";d.line.style.top=(r.top+(m-H0*60)/60*PX-1)+"px";return}}
/* заполняет колонку-день карточками: одна механика и для «Недели», и для версий дня в «Шаблонах» */
function wkFillCol(col,its,h0,PX,mine){const k=PX/60;
    {let grp=[],end=-1;const flush=()=>{const n=Math.max(1,...grp.map((i)=>i.c+1));grp.forEach((i)=>{i.n=n})};
      its.forEach((i)=>{if(grp.length&&i.a>=end){flush();grp=[];end=-1}const used=new Set(grp.filter((g)=>g.z>i.a).map((g)=>g.c));let c=0;while(used.has(c))c++;i.c=c;grp.push(i);end=Math.max(end,i.z)});flush()}
    its.forEach(({t,a,z,c,n})=>{const own=t.type===mine,hh=Math.max((z-a)*k-2,20);
      const s=el("div","slot "+(own?(t.tpl?"core":t.type==="работа"?"work":"dela"):"off")+(hh<34?" short":"")+(n>1?" narrow":"")+(t.done?" done":"")+((t.tm&&t.tm.run)||boxRun(t)?" run":""));
      s.style.top=((a-h0*60)*k+1)+"px";s.style.height=hh+"px";s.dataset.rid=t.id;
      if(n>1){s.style.left=(c/n*100)+"%";s.style.width="calc("+(100/n)+"% - 3px)"}
      const li=card(t,{noAt:true,rail:true});li.dataset.rail="1";li.title=t.name+" · "+railHm(a)+"–"+railHm(z);
      const nb=li.querySelector(".txt");if(nb)nb.appendChild(el("small","rl-time",railHm(a)));{const pr=t.link&&byId(t.link),hb=li.querySelector(".txt");if(pr&&hb)hb.appendChild(el("small","kpar","↳ "+pr.name))}
      s.appendChild(li);boxSegs(s,t,k);const rs=el("div","rs");rs.dataset.rid=t.id;rs.title="Тяни — длительность";s.appendChild(rs);col.appendChild(s)})}
ENVS.week={name:"Неделя",render(host){
  if(!WK.a)WK.a=wkMonday(dayISO());
  const td=dayISO(),days=[...Array(7)].map((_,i)=>addDays(WK.a,i)),mine=UI.sys,evs=wkEvents(days),stock=wkStock(days);
  const f=fromISO(days[0]),l=fromISO(days[6]);
  const title=f.getDate()+(f.getMonth()!==l.getMonth()?" "+WK_MN[f.getMonth()]:"")+"–"+l.getDate()+" "+WK_MN[l.getMonth()];
  const bar=el("div","calbar wkbar"),pv=el("button","chipb","‹"),nx=el("button","chipb","›"),tb=el("button","chipb","Сегодня");
  pv.type=nx.type=tb.type="button";pv.id="wkprev";nx.id="wknext";tb.id="wktoday";pv.onclick=()=>wkNav(-1);nx.onclick=()=>wkNav(1);tb.onclick=()=>{WK.a=wkMonday(td);render()};
  const pl=el("button","chipb on","✨ Спланировать сток");pl.type="button";pl.id="wkplan";pl.title="Задачи с длительностью без времени встанут в свободные окна недели";pl.onclick=weekPlan;
  const all=el("button","chipb"+(WK.all?" on":""),"Весь бэклог");all.type="button";all.id="wkall";all.onclick=()=>{WK.all=!WK.all;render()};
  const zo=el("button","chipb","−"),zi=el("button","chipb","+");zo.type=zi.type="button";zo.id="wkzo";zi.id="wkzi";zo.title="Отдалить";zi.title="Приблизить";
  zo.onclick=()=>wkZoom(1/1.25);zi.onclick=()=>wkZoom(1.25);
  bar.append(pv,el("b","caltitle",title),nx,tb,el("span","wkgap"),zo,zi,all,pl);host.appendChild(bar);
  const h0=Math.min(9,...evs.map((e)=>Math.floor(e.a/60))),h1=Math.max(28,...evs.map((e)=>Math.ceil(e.z/60))),PX=WK.px,k=PX/60;
  const wrap=el("div","wkv"),main=el("div","wkmain");
  const head=el("div","wkrow wkhead");head.appendChild(el("div","wkax"));
  days.forEach((d,i)=>{const mins=evs.filter((e)=>e.date===d).reduce((a,e)=>a+(e.t.min||30),0),cap=wkIsWeekend(d)?0:WK.cap,p=cap?Math.min(100,Math.round(mins/cap*100)):0;
    const c=el("div","wkday"+(d===td?" today":"")+(d<td?" past":""));c.dataset.date=d;
    c.append(el("b",null,WK_DOW[i]+" "+fromISO(d).getDate()));
    const ms=el("div","wkm"),bar2=el("i",mins>cap&&cap?"over":null);bar2.style.width=(cap?p:mins?100:0)+"%";ms.appendChild(bar2);c.appendChild(ms);
    c.appendChild(el("small",null,mins?wkFmtH(mins)+(cap?" из "+wkFmtH(cap):"")+" ч":cap?"свободно":"выходной"));head.appendChild(c)});
  main.appendChild(head);
  const body=el("div","wkrow wkbody");body.dataset.h0=h0;body.dataset.h1=h1;body.dataset.px=PX;
  const ax=el("div","wkax");ax.style.height=((h1-h0)*PX)+"px";for(let x=h0;x<h1;x++){const s=el("span",null,String(x%24).padStart(2,"0"));s.style.top=((x-h0)*PX)+"px";ax.appendChild(s)}body.appendChild(ax);
  const nm=new Date(NOW()),nmin=nm.getHours()*60+nm.getMinutes()+(nm.getHours()<4?1440:0);
  days.forEach((d)=>{const col=el("div","tl wkc"+(d===td?" today":"")+(wkIsWeekend(d)?" we":""));col.dataset.date=d;col.dataset.h0=h0;col.dataset.h1=h1;col.dataset.px=PX;
    col.style.height=((h1-h0)*PX)+"px";col.style.backgroundSize="100% "+PX+"px";
    if(d===td&&nmin>=h0*60&&nmin<=h1*60){const n=el("div","wknow");n.style.top=((nmin-h0*60)*k)+"px";col.appendChild(n)}
    wkFillCol(col,evs.filter((e)=>e.date===d),h0,PX,mine);
    body.appendChild(col)});
  main.appendChild(body);wrap.appendChild(main);
  /* сток справа: Дела и Работа отдельно, своя система — первой */
  const st=el("div","store wkstore");st.dataset.store="1";
  const sh=el("div","ghead");sh.append(el("span",null,"Сток"),el("span",null,String(stock.length)));st.appendChild(sh);
  if(!stock.length)st.appendChild(el("div","empty",WK.all?"Всё расставлено.":"Всё на часах. «Весь бэклог» — задачи без даты."));
  if(stock.length)st.appendChild(el("div","wkgh",(mine==="дела"?"Дела":"Работа")+" · "+stock.length));
  stock.forEach((t)=>{if(t.link)return;const n0=st.children.length;rowWithKids(st,t,{noAt:true});const c=st.children[n0],d=wkDate(t);
    if(c&&d&&d!==td){const nmb=c.querySelector(".txt");if(nmb)nmb.appendChild(el("small","rl-time",dm(d)))}});
  wrap.appendChild(st);host.appendChild(wrap);
}};
HINTS.week="Семь дней по часам, справа сток. Перетащи задачу из стока на день и час; тяни нижний край — длительность; на сток вернёшь — время снимется.";
ENV_ICO.week=_I('<rect x="3" y="4" width="4" height="16" rx="1"/><rect x="10" y="4" width="4" height="10" rx="1"/><rect x="17" y="4" width="4" height="13" rx="1"/>');
/* прежний «Таймлайн» дня заменён неделей: сохранённый выбор переносим */
(function(){if(UI.env==="timeline")UI.env="week";Object.keys(ENVBY).forEach((k)=>{if(ENVBY[k]==="timeline")ENVBY[k]="week"})})();
function wkZoom(f){WK.px=Math.max(24,Math.min(120,Math.round(WK.px*f)));try{localStorage.setItem("lifeos.v4.wkpx",String(WK.px))}catch{}render()}
document.addEventListener("wheel",(e)=>{if(!e.shiftKey||UI.env!=="week"||!e.target.closest||!e.target.closest(".wkbody"))return;e.preventDefault();const d=e.deltaY||e.deltaX;if(!d)return;
  WK.px=Math.max(24,Math.min(120,Math.round(WK.px*(d<0?1.12:1/1.12))));try{localStorage.setItem("lifeos.v4.wkpx",String(WK.px))}catch{}render()},{passive:false});
