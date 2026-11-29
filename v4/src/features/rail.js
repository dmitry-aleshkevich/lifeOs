/* ---------- правая колонка: таймлайн дня (дела и работа; «чужая» система серая, LifeCore пунктиром) ---------- */
const RAIL={px:read("lifeos.v4.railpx")||56,auto:true};
const railMin=(s)=>{const m=/^(\d{1,2}):(\d\d)$/.exec(s||"");if(!m)return null;const v=+m[1]*60+ +m[2];return v<240?v+1440:v};
const railHm=(v)=>String(Math.floor(v/60)%24).padStart(2,"0")+":"+String(v%60).padStart(2,"0");
/* задачи на сегодня со временем начала, а также та, у которой идёт таймер */
function railItems(){
  const day=dayISO(),out=[];
  S.tasks.forEach((t)=>{
    if(t.archived||t.routine||t.type==="сценарий")return;
    const par=t.link?byId(t.link):null,ref=par||t;
    const on=t.due?t.due===day:ref.type==="дела"?ref.where==="today":["todo","doing","wait","done"].includes(ref.status)&&(!ref.due||ref.due===day);
    let a=railMin(t.at);
    if(t.tm&&t.tm.run&&!t.done){const st=new Date(t.tm.seg-(t.acc||0)),m=st.getHours()*60+st.getMinutes();a=a===null?(m<240?m+1440:m):a}
    else if(a===null||!on)return;
    if(t.done&&(!t.doneAt||dayOf(t.doneAt)!==day))return;
    out.push({t,a,z:a+Math.max(t.min||15,10)})});
  return out.sort((x,y)=>x.a-y.a)}
function railPaint(){
  const r=document.getElementById("rail");if(!r||!S)return;
  const show=matchMedia("(min-width:1100px)").matches&&((!UI.view||UI.view==="tasks")&&(UI.env==="list"||UI.env==="kanban")||UI.view==="home")&&!(S.day&&(morningOn()||S.day.phase==="evening"||S.day.phase==="closed"));
  r.hidden=!show;document.body.classList.toggle("norail",!show);if(!show)return;
  const keep=r.querySelector(".rl-b"),top=keep?keep.scrollTop:null;
  const items=railItems(),now=new Date(NOW()),nm=now.getHours()*60+now.getMinutes()+(now.getHours()<4?1440:0);
  const h0=Math.min(8,...items.map((i)=>Math.floor(i.a/60))),h1=Math.max(23,...items.map((i)=>Math.ceil(i.z/60)));
  const k=RAIL.px/60,mine=UI.view==="tasks"?UI.sys:null;
  r.innerHTML="";
  const h=el("div","rl-h");h.append(el("b",null,"Таймлайн дня"),el("small",null,mine==="дела"?"рабочие — серым":mine==="работа"?"дела — серым":"дела и работа"));r.appendChild(h);
  const b=el("div","rl-b"),inn=el("div","rl-in");inn.style.height=((h1-h0)*60*k+12)+"px";b.appendChild(inn);r.appendChild(b);
  for(let x=h0;x<=h1;x++){const l=el("div","rl-hr");l.style.top=((x-h0)*60*k+6)+"px";l.appendChild(el("span",null,String(x%24).padStart(2,"0")+":00"));inn.appendChild(l)}
  if(nm>=h0*60&&nm<=h1*60){const n=el("div","rl-now");n.style.top=((nm-h0*60)*k+6)+"px";inn.appendChild(n)}
  /* пересекающиеся встают рядом колонками */
  {let grp=[],end=-1;const flush=()=>{const n=Math.max(1,...grp.map((i)=>i.c+1));grp.forEach((i)=>{i.n=n})};
    items.forEach((i)=>{if(grp.length&&i.a>=end){flush();grp=[];end=-1}
      const used=new Set(grp.filter((g)=>g.z>i.a).map((g)=>g.c));let c=0;while(used.has(c))c++;i.c=c;grp.push(i);end=Math.max(end,i.z)});flush()}
  items.forEach(({t,a,z,c,n})=>{
    const own=!mine||t.type===mine,hh=(z-a)*k;
    const e=el("div","rl-ev "+(own?(t.tpl?"core":t.type==="работа"?"work":"dela"):"off")+(hh<34?" short":"")+(t.done?" done":"")+(t.tm&&t.tm.run?" run":""));
    e.style.top=((a-h0*60)*k+7)+"px";if(n>1){e.style.left="calc(46px + (100% - 46px) * "+c/n+")";e.style.right="auto";e.style.width="calc((100% - 46px) / "+n+" - 3px)"}e.style.height=Math.max(hh-2,16)+"px";e.dataset.rid=t.id;e.title=t.name;
    e.append(el("b",null,t.name||"Без названия"),el("small",null,railHm(a)+"–"+railHm(z)));
    e.onclick=()=>{if(t.type!==UI.sys||UI.view!=="tasks"){UI.sys=t.type;UI.view="tasks"}UI.open=t.id;render();
      const c=document.querySelector('.card[data-cid="'+t.id+'"]');if(c)c.scrollIntoView({block:"center",behavior:"smooth"})};
    onMenu(e,(x,y)=>taskMenu(t,x,y));inn.appendChild(e)});
  if(!items.length)b.appendChild(el("div","rl-empty","На сегодня нет задач со временем. «Спланировать» расставит задачи с длительностью."));
  b.scrollTop=top!==null&&!RAIL.auto?top:Math.max(0,(nm-h0*60)*k-120);RAIL.auto=false;
  /* Shift + колесо — масштаб, как у большого таймлайна */
  b.addEventListener("wheel",(ev)=>{if(!ev.shiftKey)return;ev.preventDefault();const d=ev.deltaY||ev.deltaX;if(!d)return;
    RAIL.px=Math.max(32,Math.min(140,Math.round(RAIL.px*(d<0?1.12:1/1.12))));try{localStorage.setItem("lifeos.v4.railpx",String(RAIL.px))}catch{}railPaint()},{passive:false})}
addEventListener("resize",()=>{if(S)railPaint()});
setInterval(()=>{if(S&&document.getElementById("rail")&&!document.getElementById("rail").hidden){const n=document.querySelector("#rail .rl-now");if(n){const d=new Date(NOW()),nm=d.getHours()*60+d.getMinutes();if(n.dataset.m!==String(nm)){n.dataset.m=nm;railPaint()}}}},30000);
