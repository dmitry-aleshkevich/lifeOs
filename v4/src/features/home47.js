/* ---------- 11.12 (OPEN п. 47) · Главная по макету v4: «Сейчас» с кнопками, «Дальше» списком, круг «День» с ручками, подробные привычки ---------- */
const hmTxt=(m)=>{m=Math.max(0,Math.round(m));const h=Math.floor(m/60),r=m%60;return h?h+" ч"+(r?" "+r:""):r+" м"};
const hm2=(m)=>{m=((Math.round(m)%1440)+1440)%1440;return pad2(Math.floor(m/60))+":"+pad2(m%60)};
const hmOf=(s)=>{const m=/^(\d{1,2}):(\d\d)/.exec(s||"");return m?(+m[1])*60+(+m[2]):null};
function hOpenTask(t){UI.sys=t.type==="работа"?"работа":"дела";UI.view="tasks";UI.open=t.id;render()}

/* «Сейчас»: идущая (или последняя на паузе) задача — название, таймер, пауза, готово, полоска прогресса */
function hNow(){const run=S.tasks.find((x)=>x.tm&&x.tm.run&&!x.done),
    t=run||S.tasks.filter((x)=>x.tm&&!x.tm.run&&!x.done&&x.tm.at&&NOW()-x.tm.at<12*36e5).sort((a,c)=>c.tm.at-a.tm.at)[0],b=hBox("Сейчас","","hnow");
  if(!t){b.appendChild(el("div","hn-e","Таймер не идёт"));const nx=homeNext();if(nx)b.appendChild(el("small","hn-x","Дальше · "+nx));return b}
  b.classList.toggle("paused",!run);
  const n=el("b","hn-n"+prioCls(t));n.textContent=t.name;n.onclick=(e)=>{if(UI.homeEdit)return;e.stopPropagation();hOpenTask(t)};
  const l=leftOf(t),sw=t.tm.sw;
  /* время — как в круге: больше часа «1:05:09», перебор «+3:10»; секундомер на паузе стоит */
  const s=el("div","hn-t");s.textContent=dlTimerTxt(t);
  const row=el("div","hn-row"),ps=button("hn-b"),ok=button("hn-b ok");ps.innerHTML=ico(run?"pause":"play",15);ok.innerHTML=ico("check",18);ps.title=run?"Пауза":"Продолжить";ok.title="Готово";ps.setAttribute("aria-label",ps.title);ok.setAttribute("aria-label",ok.title);
  ps.onclick=(e)=>{e.stopPropagation();if(!UI.homeEdit){toggleT(t);render()}};ok.onclick=(e)=>{e.stopPropagation();if(!UI.homeEdit)complete(t)};
  row.append(s,ps,ok);b.append(n,row);
  if(!sw&&t.min){const f=Math.min(1,Math.max(0,1-(l||0)/(t.min*6e4))),p=el("div","hn-p"),i=el("i");i.style.width=(f*100).toFixed(1)+"%";p.appendChild(i);b.appendChild(p)}
  return b}

/* «Дальше»: сегодняшнее со временем, по порядку — время, название, длительность */
function hNextList(){return S.tasks.filter((t)=>!t.done&&!t.tpl&&t.at).map((t)=>({t,dl:startDelta(t)}))
  .filter((x)=>x.dl!==null&&x.dl>-(x.t.min||0)*6e4&&x.dl<20*36e5).sort((a,c)=>a.dl-c.dl)}
/* «Сейчас» без таймера показывает крупно ближайшее дело (board.js) — «Дальше» его не повторяет */
function hNowPick(){if(!hwList().some((w)=>w.kind==="now"))return null;
  if(S.tasks.some((x)=>x.tm&&!x.done&&(x.tm.run||x.tm.at&&NOW()-x.tm.at<12*36e5)))return null;
  const nx=hNextList().find((x)=>x.dl>=0&&!x.t.routine);return nx?nx.t:null}
function hNext(w){const b=hBox("Дальше","","hnx"),skip=hNowPick(),list=hNextList().filter((x)=>x.t!==skip),max=w&&w.size!=="S"?9:4;
  if(!list.length){b.appendChild(el("div","hn-e","Со временем на сегодня больше ничего"));return b}
  list.slice(0,max).forEach(({t,dl})=>{const r=el("div","hnx-r"+(dl<=0?" now":"")+(t.type==="работа"?" work":"")+prioCls(t));
    r.append(el("span","hnx-at",t.at),el("b",null,t.name));{const pb=pillBtn(t,"");if(t.min)pb.dataset.d=hmTxt(t.min);r.classList.add("rtw");r.appendChild(pb)}   /* 13.12 (п. 49) */
    r.onclick=(e)=>{if(UI.homeEdit)return;e.stopPropagation();hOpenTask(t)};b.appendChild(r)});
  if(list.length>max)b.appendChild(el("small","hb-more","ещё "+(list.length-max)));
  return b}
HW.next={t:"Дальше",size:"S",make:(w)=>hNext(w)};

/* ---------- подъём и отбой: из привычек «Подъём в …» и «Отбой до …» (как и раньше), вечер — булавка S.eve ---------- */
function wakeMin(){const h=(S.habits||[]).find((x)=>x.id==="wake"||x.auto==="wake"),m=/(\d{1,2})(?::(\d\d))?/.exec(h&&h.name||"");
  if(m)return Math.min(14*60,Math.max(4*60,(+m[1])*60+(+(m[2]||0))));return Number.isFinite(S.wakeM)?S.wakeM:600}
function wakeSet(m){m=Math.min(14*60,Math.max(4*60,m));const h=(S.habits||[]).find((x)=>x.id==="wake"||x.auto==="wake");
  if(h)h.name="Подъём в "+(m%60?hm2(m):String(m/60));else S.wakeM=m;logA("подъём "+hm2(m));save();render()}
/* отбой двигает и вечер: вечерняя рутина сохраняет длину и заканчивается к отбою. Нет привычки «Отбой» — время хранится в S.bedR */
function bedSet(rel){rel=Math.min(BED_MAX,Math.max(120,rel));const h=(S.habits||[]).find((x)=>x.id==="sleep");const ev=eveDef(),d=rel-bedRel();
  if(h)h.name="Отбой до "+hm2(1260+rel);else S.bedR=rel;
  S.eve=Object.assign({},S.eve||{});S.eve.def=Math.max(0,Math.min(rel-15,ev+d));
  if(S.eve.day&&Number.isFinite(S.eve.day.m))S.eve.day.m=Math.max(0,Math.min(rel-15,S.eve.day.m+d));
  logA("отбой "+hm2(1260+rel));eveSyncPush(ev);save();render()}
const MORN_MIN=()=>{const r=(S.routines&&S.routines.morning)||[];const s=r.reduce((a,x)=>a+(+x.min||0),0);return s>=15?Math.min(180,s):60};

/* круг «День»: 24 часа, 00 сверху. Сон, утро, вечер, дела со временем, стрелка «сейчас». Ручки: подъём, вечер, отбой — тяни по кругу (шаг 15 мин) */
function hDial(w){const b=hBox("День","○ тяни: подъём, вечер, отбой","hdial"),day=dayISO(),now=new Date(NOW()),nm=now.getHours()*60+now.getMinutes();
  const wake=wakeMin(),bed=(1260+bedRel())%1440,eve=(1260+eveRel())%1440,morn=MORN_MIN();
  const W=236,C=W/2,R=92,SW=16,NS="http://www.w3.org/2000/svg";
  const ang=(m)=>(m/1440)*360-90,P=(r,m)=>{const a=ang(m)*Math.PI/180;return[C+r*Math.cos(a),C+r*Math.sin(a)]};
  const arc=(m0,m1,col,o)=>{o=o||{};let d=((m1-m0)%1440+1440)%1440;if(d<2)return"";const [x0,y0]=P(o.r||R,m0),[x1,y1]=P(o.r||R,m0+d);
    return`<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} A${o.r||R} ${o.r||R} 0 ${d>720?1:0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="${col}" stroke-width="${o.w||SW}" ${o.dash?'stroke-dasharray="'+o.dash+'"':""} opacity="${o.op||1}"/>`};
  let h=`<defs><pattern id="hdz" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="#a98bff" opacity=".18"/><rect width="2" height="5" fill="#a98bff" opacity=".45"/></pattern></defs>`;
  h+=`<circle cx="${C}" cy="${C}" r="${R}" fill="none" stroke="var(--soft)" stroke-width="${SW}"/>`;
  h+=arc(bed,wake,"url(#hdz)");h+=arc(wake,wake+morn,"#6FD49B",{op:.85});h+=arc(eve,bed,"#a98bff",{op:.85});
  const tl=S.tasks.filter((t)=>!t.tpl&&t.at&&startDelta(t)!==null&&Math.abs(startDelta(t))<24*36e5);
  tl.forEach((t)=>{const a=hmOf(t.at);if(a==null)return;h+=arc(a,a+Math.max(10,t.min||30),t.type==="работа"?"#4C8DF0":"#F0703C",{w:SW-6,op:t.done?.4:.95})});
  for(let k=0;k<24;k+=3){const [x,y]=P(R+SW/2+11,k*60);h+=`<text x="${x.toFixed(1)}" y="${(y+3.5).toFixed(1)}" text-anchor="middle" font-size="9.5" fill="var(--muted)">${pad2(k)}</text>`}
  const [hx,hy]=P(R-SW/2-4,nm),[gx,gy]=P(48,nm);h+=`<line x1="${gx.toFixed(1)}" y1="${gy.toFixed(1)}" x2="${hx.toFixed(1)}" y2="${hy.toFixed(1)}" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" />`;
  const run=S.tasks.find((x)=>x.tm&&x.tm.run&&!x.done);
  h+=`<text x="${C}" y="${C-6}" text-anchor="middle" font-size="26" font-weight="300" fill="var(--ink)">${hm2(nm)}</text>`;
  const sub=document.createElementNS(NS,"text");
  const svg=document.createElementNS(NS,"svg");svg.setAttribute("viewBox","0 0 "+W+" "+W);svg.setAttribute("class","hd-svg");svg.innerHTML=h;
  sub.setAttribute("x",C);sub.setAttribute("y",C+14);sub.setAttribute("text-anchor","middle");sub.setAttribute("font-size","10.5");sub.setAttribute("fill","var(--accent)");
  sub.textContent=run?(run.name.length>22?run.name.slice(0,21)+"…":run.name):"";svg.appendChild(sub);
  /* ручки */
  const handles=[["wake",wake,"#6FD49B","Подъём и утро"],["eve",eve,"#a98bff","Начало вечера"],["bed",bed,"#cfc6ff","Отбой"]];
  if(!(S.habits||[]).some((x)=>x.id==="sleep"))handles.pop();
  handles.forEach(([k,m,col,lab])=>{const c=document.createElementNS(NS,"circle"),[x,y]=P(R,m);
    c.setAttribute("cx",x.toFixed(1));c.setAttribute("cy",y.toFixed(1));c.setAttribute("r","8");c.setAttribute("fill","var(--surface-2)");c.setAttribute("stroke",col);c.setAttribute("stroke-width","3");
    c.setAttribute("class","hd-h");c.dataset.k=k;const tt=document.createElementNS(NS,"title");tt.textContent=lab+" "+hm2(m)+" — тяни по кругу";c.appendChild(tt);
    c.addEventListener("pointerdown",(e)=>{if(e.button||UI.homeEdit)return;e.preventDefault();e.stopPropagation();try{c.setPointerCapture(e.pointerId)}catch{}
      const bx=svg.getBoundingClientRect(),k2=bx.width/W;let cur=m;const tip=b.querySelector(".hd-tip");
      const mv=(ev)=>{const dx=(ev.clientX-bx.left)/k2-C,dy=(ev.clientY-bx.top)/k2-C;let a=Math.atan2(dy,dx)*180/Math.PI+90;if(a<0)a+=360;
        cur=Math.round(a/360*1440/15)*15%1440;const [nx,ny]=P(R,cur);c.setAttribute("cx",nx.toFixed(1));c.setAttribute("cy",ny.toFixed(1));
        if(tip){tip.hidden=false;tip.textContent=lab+" "+hm2(m)+" → "+hm2(cur)}};
      const up=()=>{c.removeEventListener("pointermove",mv);c.removeEventListener("pointerup",up);c.removeEventListener("pointercancel",up);if(tip)tip.hidden=true;
        if(cur===m)return;if(k==="wake")wakeSet(cur);else if(k==="bed")bedSet(((cur-1260)%1440+1440)%1440);
        else{const rel=((cur-1260)%1440+1440)%1440;eveSet("def",Math.max(0,Math.min(bedRel()-15,rel>1200?0:rel)))}};
      c.addEventListener("pointermove",mv);c.addEventListener("pointerup",up);c.addEventListener("pointercancel",up)});
    c.addEventListener("click",(e)=>e.stopPropagation());svg.appendChild(c)});
  /* подписи по бокам */
  const today=S.tasks.filter((t)=>!t.tpl&&!t.routine&&(t.where==="today"||t.doneDay===day)&&(t.type==="дела"||t.type==="работа")),done=today.filter((t)=>t.done).length;
  const rest=S.tasks.filter((t)=>!t.done&&!t.tpl&&!t.routine&&t.where==="today").reduce((a,t)=>a+(+t.min||0),0);
  const free=Math.max(0,((eve-nm+1440)%1440)-rest);
  const col=(arr)=>{const c=el("div","hd-col");arr.forEach(([v,s,cls])=>{const d=el("div",cls||null);d.append(el("b",null,v),el("small",null,s));c.appendChild(d)});return c};
  const L=[[hmTxt(free),"свободно до вечера"],[done+" / "+today.length,"дел сделано"]];
  const Rr=[[hm2(bed).slice(0,2)+"–"+hm2(wake).replace(":00",""),"сон"],[hm2(eve),"вечер"]];
  if(typeof smokeOf==="function"){const p=smokeOf();if(p){try{Rr.splice(1,0,[String(smN(p,day)),"сигареты"])}catch{}}}
  const body=el("div","hd-b"),mid=el("div","hd-m");mid.appendChild(svg);body.append(col(L),mid,col(Rr));
  const tip=el("div","hd-tip");tip.hidden=true;b.append(body,tip);
  return b}
HW.dial={t:"День",size:"L",make:(w)=>hDial(w)};

/* подробные привычки (L/XL): отметка сегодня, название и время, 7 дней кружками, серия */
function hHabitsRich(){const day=dayISO(),list=(S.habits||[]).filter((x)=>habitApplies(x,day)||[...Array(7)].some((_,i)=>habitApplies(x,addDays(day,-i)))),
    on=list.filter((x)=>habitApplies(x,day)&&habitHit(x,day)).length,ap=list.filter((x)=>habitApplies(x,day)).length;
  const b=hBox("Привычки",on+" из "+ap,"hhab hhr"),g=el("div","hr-g"),days=[...Array(7)].map((_,i)=>addDays(day,i-6));
  g.append(el("i"),el("i"),el("i"));days.forEach((d)=>g.appendChild(el("i","hr-wd"+(d===day?" t":""),WD2[fromISO(d).getDay()])));g.appendChild(el("i"));
  list.forEach((x)=>{const ok=habitApplies(x,day)&&habitHit(x,day),ck=button("hr-ck"+(ok?" on":""),ok?"✓":"");ck.title=ok?"Снять отметку":"Отметить сегодня";
    ck.disabled=!habitApplies(x,day);ck.onclick=(e)=>{e.stopPropagation();if(UI.homeEdit)return;setHabit(x.id,day,!ok);save();render()};
    const nm=el("div","hr-nm");nm.appendChild(el("b",null,x.name));g.append(ck,nm,el("span","hr-at",x.at||""));
    days.forEach((d)=>{const a=habitApplies(x,d),hit=a&&habitHit(x,d);g.appendChild(el("i","hr-d"+(!a?" na":hit?" on":d===day?" wait":" off")+(d===day?" t":"")))});
    const st=streakOf(x),ss=el("span","hr-st");if(st>1){ss.innerHTML=ico("flame",12);ss.appendChild(document.createTextNode(st));ss.title="Серия: "+st}g.appendChild(ss)});
  b.appendChild(g);b.onclick=(e)=>{if(!UI.homeEdit&&!e.target.closest(".hr-ck")){UI.view="habits";render()}};return b}
{const old=HW.hab.make;HW.hab.make=(w)=>w&&(w.size==="L"||w.size==="XL")?hHabitsRich():old(w)}

/* один раз у всех: «Дальше» после «Сейчас», «День» после привычек, привычки — большие */
function hw47(){if(!S.home||!Array.isArray(S.home.ws)||S.home.v47)return;S.home.v47=true;const ws=S.home.ws,id=(s)=>"w"+Date.now().toString(36)+s;
  if(!ws.some((w)=>w.kind==="next")){const i=ws.findIndex((w)=>w.kind==="now");ws.splice(i<0?0:i+1,0,{id:id("n"),kind:"next",size:"S",cfg:null})}
  const hb=ws.find((w)=>w.kind==="hab");if(hb&&hb.size==="S")hb.size="L";
  if(!ws.some((w)=>w.kind==="dial")){const i=ws.findIndex((w)=>w.kind==="hab");ws.splice(i<0?ws.length:i+1,0,{id:id("d"),kind:"dial",size:"L",cfg:null})}
  save()}
