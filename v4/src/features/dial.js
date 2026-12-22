/* ---------- 11.12 (OPEN п. 50): круг «День» — «Пульт дня» (макет mockups/day-dial-final-1…3.png) ----------
   Сверху — вид круга (24 часа / бодрствование) и день (сегодня / завтра). В центре — идущая задача с таймером (завтра — главное дня).
   Справа — сон, утро и вечер с версиями сценария, «Собрать день» (задачи без времени встают в окна пунктиром → «Принять»)
   и «Опаздываю» (+15 / +30 / +1 ч: несделанное после «сейчас» уезжает, созвоны и встречи стоят). Внизу — окна, без времени, запас.
   Версии утра и вечера на завтра — S.next {d, morning, evening}: применяются в 04:00 нового дня. Тот же круг на завтра — в вечере. */
const DIAL={mode:(read("lifeos.v4.dial")||{}).mode==="awake"?"awake":"24",day:"today",open:"",late:30,edit:false};
const dlSave=()=>write("lifeos.v4.dial",{mode:DIAL.mode});
const dlTom=()=>addDays(dayISO(),1);
const WDF=["воскресенье","понедельник","вторник","среда","четверг","пятница","суббота"];
/* время стоит: событие из Google Календаря или созвон/встреча по названию */
const DL_FIX=/созвон|встреч|звонок|call|zoom|meet/i;
const dlFixed=(t)=>!!(t.gcal||DL_FIX.test(t.name||""));
/* минуты «дня LifeOS»: после полуночи — больше 24:00 */
const dlM=(m)=>m<240?m+1440:m;
function dlOnDay(t,day){
  if(t.tpl||t.routine||t.link||t.archived||t.habit||(t.type!=="дела"&&t.type!=="работа"))return false;
  if(isPick(t,day)&&!(day===dayISO()&&HOME_DAY()))return true;   /* 20.12: звёздочка больше не держит дело в сегодняшнем дне, если его перенесли */
  if(day===dayISO()){if(t.done)return !!t.doneAt&&dayOf(t.doneAt)===day;return planIsToday(t,day)||t.type==="работа"&&!t.status&&t.due===day&&HOME_DAY()}   /* 20.12 (п. 149): срок у Работы — тоже план, даже если задача ещё лежит в проекте */
  if(t.done)return false;
  return t.type==="дела"?(t.where==="tomorrow"||t.due===day):t.due===day}
const dlTasks=(day)=>S.tasks.filter((t)=>dlOnDay(t,day));
/* версии сценариев: сегодня — что применено (S.day.scen), завтра — выбранное заранее (S.next) или по дню недели */
const dlScen=(k)=>{scenInit();return (S.scen||[]).find((x)=>x.kind===k)};
function dlDefVer(sc,day){if(sc.kind!=="morning")return (sc.versions.find((v)=>v.id==="std")||sc.versions[0]).id;
  const id=[1,3,5].includes(fromISO(day).getDay())?"fast":"home";return (sc.versions.find((v)=>v.id===id)||sc.versions[0]).id}
function dlVer(k,day){const sc=dlScen(k);if(!sc||!sc.versions.length)return null;
  const id=day===dayISO()?(S.day.scen||{})[k]:(S.next&&S.next.d===day?S.next[k]:"");
  return sc.versions.find((v)=>v.id===id)||sc.versions.find((v)=>v.id===dlDefVer(sc,day))||sc.versions[0]}
const dlVerMin=(k,day)=>{const sc=dlScen(k),v=dlVer(k,day);return sc&&v?scenSum(sc,v):0};
function dlSetVer(k,day,v){const sc=dlScen(k);if(!sc||!v)return;
  if(day===dayISO()){if(k==="evening"){const mn=scenSum(sc,v);S.eve=Object.assign({},S.eve||{});if(mn>0)S.eve.day={d:day,m:Math.max(0,bedRel()-mn)};else delete S.eve.day}scenApply(sc,v,k==="evening");return}
  S.next=Object.assign({},S.next&&S.next.d===day?S.next:{d:day},k==="morning"?{morning:v.id,auto:false}:{[k]:v.id});logA((k==="morning"?"утро":"вечер")+" на завтра: "+v.name);save();render()}
function dlVerMenu(k,day,x,y){const sc=dlScen(k);if(!sc)return;const cur=dlVer(k,day);
  popup(x,y,sc.versions.map((v)=>[(cur&&cur.id===v.id?"✓ ":"")+v.name+" · "+scenSum(sc,v)+" мин",()=>dlSetVer(k,day,v)]))}
/* рамка дня: подъём, утро, вечер, отбой (минуты от полуночи) и «сейчас» */
function dlFrame(day){const today=day===dayISO();
  return {day,today,wake:wakeMin(),bed:(1260+bedRel())%1440,eve:(1260+(today?eveRel():eveDef()))%1440,
    morn:Math.max(15,dlVerMin("morning",day)||MORN_MIN()),now:today?planNow():0}}
function dlWin(f){const s=dlM(f.wake)+f.morn,e=dlM(f.eve);return [f.today?Math.max(s,f.now):s,e]}
function dlBusy(f){const out=[];
  dlTasks(f.day).forEach((t)=>{if(t.done)return;const a=hmOf(t.at);if(a==null)return;out.push([dlM(a),dlM(a)+(t.min||15)])});
  if(f.today){const r=S.tasks.find((x)=>x.tm&&x.tm.run&&!x.done&&!x.at);if(r)out.push([f.now,f.now+Math.max(5,Math.ceil((leftOf(r)||0)/6e4))])}
  return out.sort((a,b)=>a[0]-b[0])}
/* окна — свободное время от конца утра (сегодня — от «сейчас») до вечера; без времени — дела без часа; запас — разница */
function dlStats(f){const [s,e]=dlWin(f);let busy=0;dlBusy(f).forEach(([a,b])=>{busy+=Math.max(0,Math.min(b,e)-Math.max(a,s))});
  const win=Math.max(0,e-s-busy),nt=dlTasks(f.day).filter((t)=>!t.done&&!t.at&&!(t.tm&&t.tm.run)).reduce((a,t)=>a+(+t.min||0),0);
  return {win,nt,slack:win-nt}}
/* «Собрать день»: задачи без времени (сначала главное, высокая важность, тройка; низкая — в конце) — в первое свободное окно с перерывом 10 минут */
function dlPlan(f){const [s0,e]=dlWin(f),busy=dlBusy(f),from=Math.ceil(s0/5)*5,put=[],miss=[];
  const list=dlTasks(f.day).filter((t)=>!t.done&&!t.at&&!t.tm&&t.min>1)
    .sort((a,b)=>(isStar(b,f.day)-isStar(a,f.day))||(prioW(b)-prioW(a))||(isPick(b,f.day)-isPick(a,f.day))||((a.type==="работа")-(b.type==="работа")));   /* 12.12 (п. 79): важные раньше, неважные — последними, первыми «не влезут» */
  list.forEach((t)=>{let st=from;for(const [a,b] of busy){if(st+t.min+PL_GAP<=a)break;if(b+PL_GAP>st)st=Math.ceil((b+PL_GAP)/5)*5}
    if(st+t.min>e){miss.push(t);return}put.push({t,from:st,to:st+t.min});busy.push([st,st+t.min]);busy.sort((a,b)=>a[0]-b[0])});
  return {put,miss}}
function dlPlanAccept(f){const p=dlPlan(f);if(!p.put.length)return;pushUndo();
  p.put.forEach((x)=>{const t=x.t;t.at=m2hm(x.from);t.due=f.day;delete t.aa;if(t.type==="дела")t.where=f.today?"today":"tomorrow"});
  DIAL.open="";logA("собран день: "+p.put.length);save();render();note("Расставил: "+p.put.length+" · Cmd+Z вернёт")}
/* «Опаздываю»: несделанное со временем, которое ещё не закончилось и не идёт, сдвигается; созвоны стоят */
function dlLate(f){const l=dlTasks(f.day).filter((t)=>!t.done&&t.at&&!(t.tm&&t.tm.run)&&hmOf(t.at)!=null&&dlM(hmOf(t.at))+(t.min||15)>f.now);
  return {move:l.filter((t)=>!dlFixed(t)),stay:l.filter(dlFixed)}}
function dlLateApply(f,d){const l=dlLate(f);if(!l.move.length)return;pushUndo();l.move.forEach((t)=>{t.at=hmShift(t.at,d)});
  DIAL.open="";logA("опаздываю +"+d+" мин: "+l.move.length);save();render();note("Сдвинул на "+hmTxt(d)+": "+l.move.length+" · Cmd+Z вернёт")}
function dlTimerTxt(t){const sw=isSw(t),ms=sw?(t.tm.run?NOW()-t.tm.seg:0)+(t.acc||0):(showLeft(t)||0),sec=Math.round(Math.abs(ms)/1000),
    h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;return (!sw&&ms<0?"+":"")+(h?h+":"+pad2(m):m)+":"+pad2(s)}
/* таймер в центре — data-dtid: по data-tid общий тикер кнопок (core/timer.js) превращал текст в «таблетку» с паузой, время мигало */
setInterval(()=>{document.querySelectorAll(".dl-tm[data-dtid]").forEach((x)=>{const t=S&&byId(x.dataset.dtid);if(t&&t.tm){const v=dlTimerTxt(t);if(x.textContent!==v)x.textContent=v}})},1000);

/* перетаскивание ручки: пока тянут, перерисовка страницы ждёт (иначе круг пересоздаётся под курсором и ручка «улетает»).
   Упоры — по кругу, к ближнему краю: подъём 04:00–14:00, отбой 23:00–09:00, вечер — от 21:00 до «за 15 минут до отбоя» */
const dlCirc=(m,lo,hi)=>{m=((m%1440)+1440)%1440;const len=((hi-lo)%1440+1440)%1440,off=((m-lo)%1440+1440)%1440;return off<=len?m:off-len<1440-off?hi:lo};
const dlLim=(k,m,f)=>k==="wake"?dlCirc(m,240,840):k==="bed"?dlCirc(m,1380,(1260+BED_MAX)%1440):dlCirc(m,1260,(f.bed-15+1440)%1440);
const dlCd=(a,b)=>{const d=((a-b)%1440+1440)%1440;return Math.min(d,1440-d)};

/* геометрия: 24 часа — 00 сверху; бодрствование — от подъёма до отбоя по часовой, сон — щель снизу */
function dlGeo(f,mode){
  if(mode!=="awake")return {awake:false,k:360/1440,a:(m)=>(((m%1440)+1440)%1440)*360/1440-90,rel:(m)=>((m%1440)+1440)%1440,span:1440,m:(deg)=>(((deg+90)%360+360)%360)/360*1440};
  const G=44,span=((f.bed-f.wake)+1440)%1440||1440,k=(360-G)/span,base=90+G/2,rel=(m)=>((m-f.wake)%1440+1440)%1440;
  return {awake:true,k,a:(m)=>base+rel(m)*k,rel,span,G,base,m:(deg)=>{const r=((deg-base)%360+360)%360/k;return (f.wake+Math.min(span,r))%1440}}}
function dlSvg(f,o){
  const W=300,C=W/2,R=116,SW=o.sw||20,NS="http://www.w3.org/2000/svg",g=dlGeo(f,o.mode);
  const P=(r,deg)=>{const a=deg*Math.PI/180;return [C+r*Math.cos(a),C+r*Math.sin(a)]};
  let defs="",h="",pid=0;
  /* дуга от m0 длиной d минут; в виде «бодрствование» обрезается по отбою */
  const arc=(m0,d,col,x)=>{x=x||{};if(d<1)return "";if(g.awake){const r0=g.rel(m0);if(r0>=g.span)return "";d=Math.min(d,g.span-r0)}else d=Math.min(d,1439);
    const r=x.r||R,a0=g.a(m0),a1=a0+d*g.k,[x0,y0]=P(r,a0),[x1,y1]=P(r,a1),big=(a1-a0)>180?1:0,dd=`M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 ${big} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
    let s=`<path d="${dd}" fill="none" stroke="${col}" stroke-width="${x.w||SW}" opacity="${x.dash?.22:x.op||1}"${x.cls?` class="${x.cls}"`:""}/>`;
    if(x.dash)[r-(x.w||SW)/2,r+(x.w||SW)/2].forEach((rr)=>{const [u0,v0]=P(rr,a0),[u1,v1]=P(rr,a1);s+=`<path d="M${u0.toFixed(1)} ${v0.toFixed(1)} A${rr} ${rr} 0 ${big} 1 ${u1.toFixed(1)} ${v1.toFixed(1)}" fill="none" stroke="${col}" stroke-width="1.4" stroke-dasharray="3 2.5"/>`});
    if(x.label&&g.awake&&(a1-a0)*Math.PI/180*r>x.label.length*6.6+14){const id="dlp"+(++pid)+"_"+f.day.slice(-2);defs+=`<path id="${id}" d="${dd}"/>`;
      s+=`<text font-size="11" font-weight="700" fill="#14181a" dy="4"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${esc(x.label)}</textPath></text>`}
    return s};
  defs+=`<pattern id="dlz" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#ffffff08"/><rect width="2" height="6" fill="#ffffff26"/></pattern>`;
  /* дорожка и сон */
  if(g.awake)h+=arc(f.wake,g.span,"var(--surface-3)");else{h+=`<circle cx="${C}" cy="${C}" r="${R}" fill="none" stroke="var(--surface-3)" stroke-width="${SW}"/>`;h+=arc(f.bed,((f.wake-f.bed)+1440)%1440,o.hero?"#34304a":"url(#dlz)")}   /* 15.12: в новом блоке сон — спокойная дуга без штриховки */
  /* утро и вечер — золотые; дела зелёные, работа синяя; пунктир — предложение «Собрать день» / «Опаздываю» */
  h+=arc(f.wake,f.morn,"#E8C547",{op:.55,label:"Утро"});
  h+=arc(f.eve,((f.bed-f.eve)+1440)%1440,o.hero?"#b9a2ff":"#E8C547",{label:"Вечер"});
  const late=o.preview==="late"?dlLate(f):null,moved=new Set(late?late.move.map((t)=>t.id):[]);
  dlTasks(f.day).forEach((t)=>{const a=hmOf(t.at);if(a==null)return;const col=t.type==="работа"?"var(--work)":"var(--done)",d=Math.max(8,t.min||30);
    if(moved.has(t.id)){h+=arc(a,d,col,{w:SW-4,op:.25});h+=arc((a+DIAL.late)%1440,d,col,{w:SW-6,dash:"4 3",op:.9});return}
    h+=arc(a,d,col,{w:SW-4,op:t.done?.35:t.prio==="lo"?.45:isStar(t,f.day)?1:.9,label:t.name});
    if(t.prio==="hi"&&!t.done)h+=arc(a,d,"var(--pc-red)",{r:R+SW/2-1,w:2.5,cls:"dl-hi"})});   /* 12.12 (п. 79): высокая — красная кромка снаружи, низкая — бледнее */
  if(f.today){const r=S.tasks.find((x)=>x.tm&&x.tm.run&&!x.done&&!x.tpl&&!x.at);if(r&&!r.tm.sw){const left=Math.ceil((leftOf(r)||0)/6e4);
    if(left>0)h+=arc(f.now%1440,left,r.type==="работа"?"var(--work)":"var(--done)",{w:SW-4,op:.95,label:r.name})}}
  if(o.preview==="plan")dlPlan(f).put.forEach((x)=>{h+=arc(x.from%1440,x.to-x.from,x.t.type==="работа"?"var(--work)":"var(--done)",{w:SW-6,dash:"4 3",op:.85})});
  /* часы */
  const lab=(m,txt,col)=>{const [x,y]=P(R+SW/2+14,g.a(m));h+=`<text x="${x.toFixed(1)}" y="${(y+4).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="600" fill="${col||"var(--muted)"}">${txt}</text>`};
  const tick=(m)=>{const [x0,y0]=P(R+SW/2+2,g.a(m)),[x1,y1]=P(R+SW/2+5,g.a(m));h+=`<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="var(--muted)" stroke-width="1" opacity=".5"/>`};
  const nowAt=f.today?f.now:o.nowMark?planNow():null,near=(m)=>nowAt!=null&&dlCd(m,nowAt)<50;   /* у стрелки «сейчас» своя подпись времени — час рядом с ней не пишем */
  if(!g.awake)for(let k=0;k<24;k++){if(k%3===0&&!near(k*60))lab(k*60,pad2(k));else tick(k*60)}
  else{for(let m=Math.ceil(f.wake/60)*60+60;g.rel(m)<g.span-50;m+=60){const hh=(m/60)%24;if(hh%2===0&&g.rel(m)>40&&!near(m))lab(m%1440,pad2(hh));else tick(m%1440)}
    if(!near(f.wake))lab(f.wake,hm2(f.wake),"#E8C547");if(!near(f.bed))lab(f.bed,hm2(f.bed),"#E8C547");
    const [sx,sy]=P(R-2,90);h+=`<text x="${sx.toFixed(1)}" y="${(sy+4).toFixed(1)}" text-anchor="middle" font-size="11" fill="var(--muted)">${hmTxt(((f.wake-f.bed)+1440)%1440)}</text>`}
  /* стрелка «сейчас» */
  if(nowAt!=null){const nm=nowAt%1440,vis=!g.awake||g.rel(nm)<g.span;if(vis){const [x0,y0]=P(R-SW/2-5,g.a(nm)),[x1,y1]=P(R+SW/2+5,g.a(nm)),ca=Math.cos(g.a(nm)*Math.PI/180),anc="middle",[lx,ly]=P(R+SW/2+16+5*Math.abs(ca),g.a(nm));   /* сбоку круга подпись чуть дальше — не наезжает на дугу */
    h+=`<line class="dl-now" x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="var(--accent)" stroke-width="3" stroke-linecap="round"/><circle cx="${x1.toFixed(1)}" cy="${y1.toFixed(1)}" r="3.5" fill="var(--accent)"/>`;
    h+=`<text x="${lx.toFixed(1)}" y="${(ly+4).toFixed(1)}" text-anchor="${anc}" font-size="11.5" font-weight="800" fill="var(--accent)" paint-order="stroke" stroke="var(--surface-2)" stroke-width="4">${hm2(nm)}</text>`}}
  const svg=document.createElementNS(NS,"svg");svg.setAttribute("viewBox","0 0 "+W+" "+W);svg.setAttribute("class","hd-svg dl-svg");svg.innerHTML="<defs>"+defs+"</defs>"+h+`<circle class="dl-ref" cx="${C}" cy="${C}" r="${R}" fill="none" stroke="none" pointer-events="none"/>`;
  /* ручки: подъём, вечер, отбой — тянуть по кругу (шаг 15 мин). В виде «бодрствование» подъём и отбой — края щели, тянется только вечер */
  const hs=[["wake",f.wake,"sun","Подъём и утро"],["eve",f.eve,"moon","Начало вечера"],["bed",f.bed,"bed","Отбой"]];
    hs.forEach(([k,m,ic,lb])=>{const drag=(!g.awake||k==="eve")&&!o.nodrag,G=document.createElementNS(NS,"g"),[x,y]=P(R,g.a(m));
    G.setAttribute("class",drag?"hd-h":"hd-k");G.dataset.k=k;G.setAttribute("transform","translate("+x.toFixed(1)+" "+y.toFixed(1)+")");
    G.innerHTML=`<circle r="11" fill="var(--surface-2)" stroke="#E8C547" stroke-width="2"/><g transform="translate(-6.5 -6.5) scale(.54)" color="#E8C547">${ico(ic,24).replace(/^<svg[^>]*>|<\/svg>$/g,"")}</g><${"title"}>${lb} ${hm2(m)}${drag?" — тяни по кругу":""}</${"title"}>`;
    G.querySelector("g").setAttribute("fill","none");G.querySelector("g").setAttribute("stroke","currentColor");G.querySelector("g").setAttribute("stroke-width","2.2");
    if(drag)G.addEventListener("pointerdown",(e)=>{if(e.button||UI.homeEdit||DL_DRAG.on)return;e.preventDefault();e.stopPropagation();try{G.setPointerCapture(e.pointerId)}catch{}
      let cur=m,fin=false;const tip=o.tip;DL_DRAG.on=true;DL_DRAG.pend=false;document.body.classList.add("dl-drag");G.classList.add("on");
      /* дуги перерисовываются сразу: утро едет с подъёмом, вечер — с отбоем (той же длины, не раньше 21:00) */
      const paint=()=>{const [nx,ny]=P(R,g.a(cur));G.setAttribute("transform","translate("+nx.toFixed(1)+" "+ny.toFixed(1)+")");
        const f2=Object.assign({},f,{[k]:cur});
        if(k==="bed"){const d=((cur-f.bed)%1440+2160)%1440-720,br=((cur-1260)%1440+1440)%1440,er=((f.eve-1260)%1440+1440)%1440;f2.eve=(1260+Math.max(0,Math.min(br-15,er+d)))%1440}
        const n=dlSvg(f2,Object.assign({},o,{nodrag:1}));[...svg.childNodes].forEach((x)=>{if(!x.classList||!x.classList.contains("hd-h")&&!x.classList.contains("hd-k"))x.remove()});
        const first=svg.querySelector(".hd-h,.hd-k");[...n.childNodes].forEach((x)=>{if(x.classList&&(x.classList.contains("hd-h")||x.classList.contains("hd-k"))){const y=svg.querySelector("[data-k="+x.dataset.k+"]");if(y&&y!==G)y.setAttribute("transform",x.getAttribute("transform"))}else svg.insertBefore(x,first)});
        if(tip){tip.hidden=false;tip.textContent=lb+" "+hm2(m)+" → "+hm2(cur)}};
      /* конец: отпустили — сохранить (сохранение перерисует страницу); сорвалось (ушли из окна, круг пропал) — вернуть как было */
      const end=(ok)=>{if(fin)return;fin=true;["pointermove","pointerup","pointercancel"].forEach((t)=>window.removeEventListener(t,on));window.removeEventListener("blur",cancel);
        DL_DRAG.on=false;DL_DRAG.pend=false;document.body.classList.remove("dl-drag");if(tip)tip.hidden=true;
        if(!ok||cur===m){render();return}
        if(k==="wake")wakeSet(cur);else if(k==="bed")bedSet(((cur-1260)%1440+1440)%1440);
        else{const rel=((cur-1260)%1440+1440)%1440;eveSet("def",Math.max(0,Math.min(bedRel()-15,rel>1200?0:rel)))}};
      /* угол — от центра круга на экране; новое положение рисуется, только когда ручка сменила 15-минутку */
      const on=(ev)=>{if(ev.type!=="pointermove"){end(ev.type==="pointerup");return}
        if(!svg.isConnected){end(false);return}
        if(ev.pointerType==="mouse"&&ev.buttons===0){end(true);return}   /* кнопку отпустили за окном */
        ev.preventDefault();const rf=svg.getBoundingClientRect(),dx=ev.clientX-(rf.left+rf.width/2),dy=ev.clientY-(rf.top+rf.height/2);if(dx*dx+dy*dy<16)return;
        const nc=dlLim(k,Math.round(g.m(Math.atan2(dy,dx)*180/Math.PI)/15)*15%1440,f);if(nc!==cur){cur=nc;paint()}},cancel=()=>end(false);
      /* слушаем окно, а не ручку: Safari не держит захват на элементах svg и терял курсор, стоило ему сойти с ручки */
      ["pointermove","pointerup","pointercancel"].forEach((t)=>window.addEventListener(t,on));window.addEventListener("blur",cancel)});
    G.addEventListener("click",(e)=>e.stopPropagation());svg.appendChild(G)});
  return svg}
const esc=(s)=>String(s).replace(/[&<>"]/g,(c)=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

/* центр: сегодня — что идёт (таймер, пауза, готово, что дальше); завтра — главное дня */
function dlCenter(f){const c=el("div","dl-c");
  if(!f.today){const d=fromISO(f.day);c.appendChild(el("small","dl-k",WDF[d.getDay()]+", "+d.getDate()));
    const st=pickList("all",f.day).find((t)=>t.pick.star);
    if(st){c.appendChild(icoEl("starF",20,"dl-star"));const n=el("b","dl-n2"+prioCls(st),st.name);c.appendChild(n);
      c.appendChild(el("small","dl-at",[st.at,st.min?hmTxt(st.min):""].filter(Boolean).join(" · ")))}
    else c.appendChild(el("div","dl-e","Главное на завтра не выбрано"));
    return c}
  const run=S.tasks.find((x)=>x.tm&&x.tm.run&&!x.done&&!x.tpl),
    t=run||S.tasks.filter((x)=>x.tm&&!x.tm.run&&!x.tm.off&&!x.done&&x.tm.at&&NOW()-x.tm.at<12*36e5).sort((a,b)=>b.tm.at-a.tm.at)[0];
  const k=el("small","dl-k"+(t&&!run?" ps":""));k.appendChild(el("i"));k.appendChild(document.createTextNode(t&&!run?"на паузе":"сейчас"));c.appendChild(k);
  if(t){const n=el("b","dl-n"+(t.type==="работа"?" work":"")+prioCls(t),t.name);n.onclick=(e)=>{if(UI.homeEdit)return;e.stopPropagation();hOpenTask(t)};c.appendChild(n);
    const tm=el("div","dl-tm",dlTimerTxt(t));tm.dataset.dtid=t.id;c.appendChild(tm);
    const row=el("div","dl-btns"),ps=icoBtn("dl-b",run?"pause":"play",run?"Пауза":"Продолжить",18),ok=icoBtn("dl-b ok","check","Готово",20);
    ps.onclick=(e)=>{e.stopPropagation();if(!UI.homeEdit){toggleT(t);render()}};ok.onclick=(e)=>{e.stopPropagation();if(!UI.homeEdit)complete(t)};
    row.append(ps,ok);c.appendChild(row)}
  else{c.appendChild(el("div","dl-tm idle",hm2(f.now%1440)));c.appendChild(el("div","dl-e","Таймер не идёт"))}
  const nx=homeNextT();if(nx&&nx.t!==t){const x=el("small","dl-nx");x.innerHTML=ico("next",13);x.append(el("b",null,nx.t.at||""),el("span",null,nx.t.name));c.appendChild(x)}
  return c}

/* правая колонка: сон, утро, вечер; «Собрать день», «Опаздываю»; итог окон */
function dlSide(f,o){const s=el("div","dl-side"),stop=(fn)=>(e)=>{e.stopPropagation();if(!UI.homeEdit)fn(e)};
  const row=(k,ic,lb,val,fn,chev)=>{const r=button("dl-row");r.dataset.row=k;r.append(icoEl(ic,17,"dl-ri "+k),el("span","dl-rl",lb),el("b","dl-rv",val));
    if(chev)r.appendChild(icoEl(chev,14,"dl-ch"));r.onclick=stop(fn);return r};
  const rows=el("div","dl-rows");
  if(DIAL.edit){const r=el("div","dl-row dl-ed");r.dataset.row="sleep";r.appendChild(icoEl("bed",17,"dl-ri sleep"));
    const mk=(lab,val,fn)=>{const l=el("label",null,lab),i=el("input");i.type="time";i.step=900;i.value=val;i.onchange=()=>{const m=hmOf(i.value);if(m!=null)fn(m)};i.onclick=(e)=>e.stopPropagation();l.appendChild(i);return l};
    r.append(mk("отбой",hm2(f.bed),(m)=>bedSet(((m-1260)%1440+1440)%1440)),mk("подъём",hm2(f.wake),(m)=>wakeSet(m)));
    const x=icoBtn("dl-x","check","Готово",15);x.onclick=stop(()=>{DIAL.edit=false;render()});r.appendChild(x);rows.appendChild(r)}
  else rows.appendChild(row("sleep","bed","Сон",hm2(f.bed)+"–"+hm2(f.wake),()=>{DIAL.edit=true;render()},"edit"));
  const mv=dlVer("morning",f.day),ev=dlVer("evening",f.day),mvm=dlVerMin("morning",f.day),evm=dlVerMin("evening",f.day);   /* версия без пунктов — без «· 0» */
  rows.appendChild(row("morning","sun","Утро",mv?mv.name.replace(/^[^\wА-Яа-яЁё]+/u,"")+(mvm?" · "+mvm:""):hmTxt(f.morn),(e)=>{const b=e.currentTarget.getBoundingClientRect();dlVerMenu("morning",f.day,b.left,b.bottom+4)},"chev"));
  rows.appendChild(row("evening","moon","Вечер",hm2(f.eve)+(ev&&evm?" · "+evm:""),(e)=>{const b=e.currentTarget.getBoundingClientRect();dlVerMenu("evening",f.day,b.left,b.bottom+4)},"chev"));
  s.appendChild(rows);
  /* «Собрать день» */
  const p=dlPlan(f),pb=el("div","dl-act"+(DIAL.open==="plan"?" open":""));pb.dataset.act="plan";
  const ph=button("dl-ah");ph.append(icoEl("wand",17),el("span",null,"Собрать день"),el("em",p.put.length?"":"z",String(p.put.length)));
  ph.title=p.put.length?"Задачи без времени встанут в свободные окна":"Нечего расставлять: нет задач без времени с длительностью";
  ph.onclick=stop(()=>{DIAL.open=DIAL.open==="plan"||!p.put.length?"":"plan";render()});pb.appendChild(ph);
  if(DIAL.open==="plan"&&p.put.length){p.put.forEach((x)=>{const r=el("div","dl-pr"+(x.t.type==="работа"?" work":"")+prioCls(x.t));r.append(el("i"),el("span",null,x.t.name),el("small",null,m2hm(x.from)+" · "+hmTxt(x.t.min)));pb.appendChild(r)});
    if(p.miss.length)pb.appendChild(el("small","dl-miss","Не влезли: "+p.miss.map((t)=>t.name).join(", ")));
    const ft=el("div","dl-ft"),ok=icoTxt(button("dl-ok"),"check","Принять",14),no=icoBtn("dl-x","close","Отмена",14);ok.id="dlplok";
    ok.onclick=stop(()=>dlPlanAccept(f));no.onclick=stop(()=>{DIAL.open="";render()});ft.append(ok,no);pb.appendChild(ft)}
  s.appendChild(pb);
  /* «Опаздываю» — только сегодня */
  if(f.today){const lb=el("div","dl-act late"+(DIAL.open==="late"?" open":""));lb.dataset.act="late";
    const lh=button("dl-ah");lh.append(icoEl("late",17),el("span",null,"Опаздываю"));lh.onclick=stop(()=>{DIAL.open=DIAL.open==="late"?"":"late";render()});lb.appendChild(lh);
    if(DIAL.open==="late"){const l=dlLate(f),ch=el("div","dl-seg dl-lt");
      [[15,"+15"],[30,"+30"],[60,"+1 ч"]].forEach(([d,t])=>{const b=button("dl-sb"+(DIAL.late===d?" on":""),t);b.dataset.late=d;b.onclick=stop(()=>{DIAL.late=d;render()});ch.appendChild(b)});lb.appendChild(ch);
      lb.appendChild(el("small","dl-lx",l.move.length?l.move.length+" "+plRu(l.move.length,["дело сдвинется","дела сдвинутся","дел сдвинутся"])+(l.stay.length?", "+l.stay.map((t)=>t.name.toLowerCase()).join(", ")+" "+(l.stay.length>1?"стоят":"стоит"):""):"Сдвигать нечего: впереди нет дел со временем"));
      const ft=el("div","dl-ft"),ok=icoTxt(button("dl-ok"),"check","Сдвинуть",14),no=icoBtn("dl-x","close","Отмена",14);ok.id="dllok";ok.disabled=!l.move.length;
      ok.onclick=stop(()=>dlLateApply(f,DIAL.late));no.onclick=stop(()=>{DIAL.open="";render()});ft.append(ok,no);lb.appendChild(ft)}
    s.appendChild(lb)}
  if(o&&o.hero){if(!DIAL.open)dlAgenda(s,f,stop);dlLoad(s,f);return s}
  if(!DIAL.open)dlImp(s,f,stop);
  {const nt=dlTasks(f.day).filter((t)=>!t.done&&!t.at&&!(t.tm&&t.tm.run)).sort((a,b)=>prioW(b)-prioW(a)),max=f.today?4:5;if(nt.length&&!(f.today&&DIAL.open)){const b=el("div","dl-nt");b.appendChild(icoTxt(el("div","dl-nth"),"clock","Без времени",15));
    nt.slice(0,max).forEach((t)=>{const r=el("div","dl-pr"+(t.type==="работа"?" work":"")+prioCls(t));r.append(el("i"),el("span",null,t.name),el("small",null,t.min?hmTxt(t.min):""));r.title="Открыть задачу";r.onclick=stop(()=>hOpenTask(t));b.appendChild(r)});
    if(nt.length>max)b.appendChild(el("small","dl-miss","ещё "+(nt.length-max)));s.appendChild(b)}}
  const st=dlStats(f),ft=el("div","dl-st");
  [[hmTxt(st.win),"окна",""],[hmTxt(st.nt),"без времени",""],[(st.slack<0?"−":"")+hmTxt(Math.abs(st.slack)),"запас",st.slack<0?"neg":"pos"]].forEach(([v,l,c])=>{const d=el("div",c||null);d.append(el("b",null,v),el("small",null,l));ft.appendChild(d)});
  s.appendChild(ft);return s}

/* 12.12 (п. 79): «Важное» — задачи дня с высокой важностью (со временем и без), чтобы видеть их на доске, в том числе на завтра */
function dlImp(s,f,stop){const l=dlTasks(f.day).filter((t)=>!t.done&&t.prio==="hi").sort((a,b)=>(hmOf(a.at)==null)-(hmOf(b.at)==null)||(dlM(hmOf(a.at)||0)-dlM(hmOf(b.at)||0)));if(!l.length)return;
  const b=el("div","dl-nt dl-imp");b.appendChild(icoTxt(el("div","dl-nth"),"flag","Важное",15));
  l.slice(0,3).forEach((t)=>{const r=el("div","dl-pr prio-hi"+(t.type==="работа"?" work":""));r.append(el("i"),el("span",null,t.name),el("small",null,t.at||"без времени"));r.title="Открыть задачу";r.onclick=stop(()=>hOpenTask(t));b.appendChild(r)});
  if(l.length>3)b.appendChild(el("small","dl-miss","ещё "+(l.length-3)));s.appendChild(b)}
/* сам круг: o.day — день (иначе выбор «Сегодня/Завтра»), o.fixed — без выбора дня, o.v — колонкой (в вечере) */
function dialView(o){o=o||{};const day=o.day||(DIAL.day==="tomorrow"?dlTom():dayISO()),f=dlFrame(day),w=el("div","dl"+(o.v?" dl-v":"")+(o.hero?" dl-hero":""));w.dataset.day=f.today?"today":"tomorrow";
  const top=el("div","dl-top"),md=el("div","dl-seg dl-md");
  [["24","dial24","24 часа"],["awake","dialAwake","Бодрствование: сон сжат в щель"]].forEach(([k,ic,l])=>{const b=icoBtn("dl-sb"+(DIAL.mode===k?" on":""),ic,l,16);b.dataset.mode=k;
    b.onclick=(e)=>{e.stopPropagation();DIAL.mode=k;dlSave();render()};md.appendChild(b)});top.appendChild(md);
  if(!o.fixed){const dd=el("div","dl-seg dl-dd");[["today","Сегодня"],["tomorrow","Завтра"]].forEach(([k,l])=>{const b=button("dl-sb"+(w.dataset.day===k?" on":""),l);b.dataset.day=k;
    b.onclick=(e)=>{e.stopPropagation();DIAL.day=k;DIAL.open="";DIAL.edit=false;render()};dd.appendChild(b)});top.appendChild(dd)}
  const ring=el("div","dl-ring"),tip=el("div","hd-tip");tip.hidden=true;
  ring.append(dlSvg(f,{mode:DIAL.mode,preview:DIAL.open,tip,nowMark:o.nowMark,hero:o.hero,sw:o.hero?15:0}),dlCenter(f),tip);
  const L=el("div","dl-l");L.append(top,ring);w.append(L,dlSide(f,o));return w}
/* 11.12: круг — большой виджет (во всю ширину); один раз переводит у всех, дальше размер меняется как обычно */
function hDial2(w){if(w&&S.home&&!S.home.dXL){S.home.dXL=1;w.size="XL";save();setTimeout(render,0)}const b=hBox("День","","hdial dl-w");b.querySelector(".hb-h").remove();b.appendChild(dialView());requestAnimationFrame(()=>dlFit(b));return b}
/* 13.12 (полный дебаг): правая колонка круга на доске фиксированной высоты — списки урезаются целыми строками
   («Без времени», потом «Важное», потом строки «Собрать день»), вместо них — «ещё N»; итог окон всегда виден */
function dlFit(box){const side=box&&box.querySelector(".hband .dl-side");if(!side)return;
  const over=()=>side.scrollHeight>side.clientHeight+1||[...side.querySelectorAll(".dl-nt,.dl-act")].some((b)=>b.scrollHeight>b.clientHeight+1);
  const more=(blk,n)=>{let m=blk.querySelector(":scope>.dl-fit");if(!m){m=el("small","dl-miss dl-fit");const ft=blk.querySelector(":scope>.dl-ft");blk.insertBefore(m,ft||null)}
    const was=+(blk.dataset.cut||0)+n,old=blk.querySelector(":scope>.dl-miss:not(.dl-fit)"),base=old?+(String(old.textContent).match(/\d+/)||[0])[0]:0;if(old)old.remove();
    blk.dataset.cut=String(was);m.textContent="ещё "+(was+base)};
  for(let i=0;i<40&&over();i++){let done=false;
    for(const q of [".dl-nt:not(.dl-imp)",".dl-imp",".dl-act.open"]){const blk=side.querySelector(q);if(!blk)continue;const rows=blk.querySelectorAll(":scope>.dl-pr");
      if(rows.length>1){rows[rows.length-1].remove();more(blk,1);done=true;break}}
    if(done)continue;
    const nt=side.querySelector(".dl-nt:not(.dl-imp)")||side.querySelector(".dl-imp");if(nt){nt.remove();continue}
    break}}
HW.dial={t:"День",size:"XL",make:(w)=>hDial2(w)};
