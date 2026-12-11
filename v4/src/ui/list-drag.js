/* ---------- перетаскивание порядка в «Списке» ---------- */
let DR=null,swallow=false;
document.addEventListener("click",(e)=>{if(swallow){e.stopPropagation();e.preventDefault();swallow=false}},true);
document.addEventListener("selectstart",(e)=>{if(DR)e.preventDefault()});
function dragStart(){const d=DR;d.active=true;d.li.classList.add("dragging");if(d.group.length>1)document.querySelectorAll(".card.sel").forEach((c)=>c.classList.add("dragging"));document.body.classList.add("drag");
  const r=d.li.getBoundingClientRect();d.dx=d.x-r.left;d.dy=d.y-r.top;d.dy0=d.sy-r.top;
  const g=d.li.cloneNode(true);g.classList.add("ghost");g.style.width=r.width+"px";d.gw=g.style.width;g.querySelectorAll(".panel,.plus,.x,.more,.tline").forEach((n)=>n.remove());if(d.group.length>1){const bd=el("span","gcount",String(d.group.length));g.appendChild(bd)}document.body.appendChild(g);d.ghost=g;
  const ln=el("div","dropline");ln.hidden=true;document.body.appendChild(ln);d.line=ln;
  const loop=()=>{if(!DR||!DR.active)return;if(DR.y<70)scrollBy(0,-14);else if(DR.y>innerHeight-70)scrollBy(0,14);
    /* доска шире экрана: у её края она сама листается вбок */
    let edge=null;document.querySelectorAll("#view .kb").forEach((k)=>{const r=k.getBoundingClientRect();if(DR.y<r.top||DR.y>r.bottom||DR.x<r.left||DR.x>r.right||k.scrollWidth<=k.clientWidth)return;
      const side=DR.x<r.left+60?-1:DR.x>r.right-60?1:0;if(!side)return;edge=k;if(DR.edge!==k){DR.edge=k;DR.edgeT=performance.now()}else if(performance.now()-DR.edgeT>250)k.scrollLeft+=14*side});if(!edge)DR.edge=null;dragMove();requestAnimationFrame(loop)};requestAnimationFrame(loop)}
function plusAt(d){
  document.querySelectorAll(".plus.dropplus,.sgap.dropplus").forEach((b)=>b.classList.remove("dropplus"));
  for(const g of document.querySelectorAll("#view .sgap")){const r=g.getBoundingClientRect();if(!r.width)continue;
    if(d.x>=r.left&&d.x<=r.right&&d.y>=r.top-4&&d.y<=r.bottom+4){const c=document.querySelector('#view .card[data-cid="'+g.dataset.aid+'"]');if(c&&!c.classList.contains("dragging")){g.classList.add("dropplus");return {b:g,c,rel:g.dataset.rel}}}}
  for(const b of document.querySelectorAll("#view .card .plus")){
    const c=b.closest(".card");if(c.classList.contains("dragging")||!c.dataset.cid)continue;
    const r=b.getBoundingClientRect();if(!r.width)continue;
    if(d.x>=r.left-8&&d.x<=r.right+8&&d.y>=r.top-8&&d.y<=r.bottom+8){b.classList.add("dropplus");return {b,c,rel:b.classList.contains("pl-top")?"pre":"post"}}}
  return null}
/* бросили задачу на чужой «+» — она становится его подзадачей (до/после) */
function adopt(t,card,rel,batch){
  const o=byId(card.dataset.cid);if(!o||o===t)return false;
  const par=o.link?byId(o.link)||o:o;if(par===t)return false;
  if(rel!=="pre"&&!par.box&&!hasKids(par))par.box=1;
  const krel=o.link?o.rel:rel;
  logA(nmq(t)+" → "+(rel==="pre"?"предзадача ":"подзадача ")+nmq(par));if(!batch)pushUndo();S.tasks=S.tasks.filter((x)=>x!==t);
  kidsOf(t).forEach((k2)=>{k2.link=par.id});
  Object.assign(t,{link:par.id,rel:krel,type:par.type,sc:par.sc,sv:par.sv,where:par.where,project:par.project,status:par.type==="работа"?(par.status||"todo"):""});
  if(t.done)t.done=false;
  if(o.link)S.tasks.splice(S.tasks.indexOf(o)+(rel==="post"?1:0),0,t);else S.tasks.push(t);
  FOLD.delete(rel+":"+par.id);saveFold();if(!batch){save();render()}return true}
function dragMove(){const d=DR;if(!d||!d.active)return;
  d.ghost.style.left=(d.x-d.dx)+"px";d.ghost.style.top=(d.y-d.dy)+"px";
  const view=document.getElementById("view");
  if(railTarget(d))return;
  if((UI.view!=="scen"&&UI.env==="week")||(UI.view==="scen"&&UI.scenTab==="plan")){weekTarget(d);return}
  {const pl=plusAt(d);if(pl){d.tgt={plus:pl};d.line.hidden=true;document.querySelectorAll(".dropcol").forEach((c)=>c.classList.remove("dropcol"));return}}
  if(UI.view!=="scen"&&UI.env==="timeline"){
    const wr=view.querySelector(".tl"),side=view.querySelector(".tls"),tw=view.querySelector(".tlw");
    if(tw)tw.classList.remove("tldrop");
    if(side){const r=side.getBoundingClientRect();if(d.x>=r.left&&d.x<=r.right&&d.y>=r.top&&d.y<=r.bottom){tw.classList.add("tldrop");d.line.hidden=true;d.tgt={tlOff:true};return}}
    if(wr){const r=wr.getBoundingClientRect();
      if(d.x>=r.left&&d.x<=r.right&&d.y>=r.top&&d.y<=r.bottom){
        const H0=+wr.dataset.h0,PX=+wr.dataset.px,H1=+wr.dataset.h1;
        let m=H0*60+(d.y-d.dy-r.top)/PX*60;m=Math.round(m/15)*15;m=Math.max(H0*60,Math.min(H1*60+45,m));
        d.tgt={tl:m};d.line.hidden=false;d.line.style.left=(r.left+52)+"px";d.line.style.width=(r.width-52)+"px";d.line.style.top=(r.top+(m-H0*60)/60*PX-1)+"px";return}}
    d.tgt=null;d.line.hidden=true;return}
  if(UI.view!=="scen"&&UI.env==="calendar"){
    const zones=[...view.querySelectorAll(".day[data-date],.store")];let z=null;
    for(const c of zones){const r=c.getBoundingClientRect();if(d.x>=r.left&&d.x<=r.right&&d.y>=r.top&&d.y<=r.bottom){z=c;break}}
    zones.forEach((c)=>c.classList.toggle("dropcol",c===z));d.line.hidden=true;d.tgt=z?{cal:z}:null;return}
  if(UI.view==="scen"||UI.env==="kanban"){
    const cols=[...view.querySelectorAll(".col[data-board]")];let col=null;
    for(const c of cols){const r=c.getBoundingClientRect();if(d.x>=r.left&&d.x<=r.right&&d.y>=r.top&&d.y<=r.bottom){col=c;break}}
    cols.forEach((c)=>c.classList.toggle("dropcol",c===col));
    document.querySelectorAll(".card.dropnest").forEach((c)=>c.classList.remove("dropnest"));
    if(!col){d.tgt=null;d.line.hidden=true;return}
    /* канбан Дел и Работы: бросок на середину карточки — задача становится её подзадачей (в конец; на шаг — сразу после него), даже если подзадачи свёрнуты */
    if(UI.view!=="scen")for(const n of col.querySelectorAll(".card[data-cid]")){if(n.classList.contains("dragging"))continue;{const o=byId(n.dataset.cid);if(!o||d.group.some((g)=>g===o||o.link===g.id))continue}const r=n.getBoundingClientRect(),m=Math.min(r.height*.3,24);
      if(d.x>=r.left&&d.x<=r.right&&d.y>=r.top+m&&d.y<=r.bottom-m){n.classList.add("dropnest");d.tgt={plus:{c:n,rel:"post"}};d.line.hidden=true;return}}
    let best=null,after=false;
    for(const n of [...col.querySelectorAll(".card[data-cid]")].filter((n)=>!n.classList.contains("dragging"))){
      const r=n.getBoundingClientRect();if(d.y<r.top+r.height/2){best=n;after=false;break}best=n;after=true}
    d.tgt={col,n:best,after,kanban:true};
    const cr=col.getBoundingClientRect();d.line.hidden=false;
    if(best){const r=best.getBoundingClientRect();d.line.style.left=r.left+"px";d.line.style.width=r.width+"px";d.line.style.top=(after?r.bottom+1:r.top-3)+"px"}
    else{const h=col.querySelector("h3").getBoundingClientRect();d.line.style.left=(cr.left+10)+"px";d.line.style.width=(cr.width-20)+"px";d.line.style.top=(h.bottom+4)+"px"}
    return}
  const els=[...view.querySelectorAll(".card[data-cid]:not([data-sub]),.ghead[data-where]")].filter((n)=>!n.classList.contains("dragging"));
  let best=null,bd=1e9;
  for(const n of els){const r=n.getBoundingClientRect();
    if(d.y>=r.top&&d.y<=r.bottom){best=n;bd=0;break}
    const dd=Math.min(Math.abs(d.y-r.top),Math.abs(d.y-r.bottom));if(dd<bd){bd=dd;best=n}}
  if(!best){d.tgt=null;d.line.hidden=true;return}
  const r=best.getBoundingClientRect(),isHead=best.classList.contains("ghead");
  const after=isHead?true:d.y>r.top+r.height/2;
  d.tgt={n:best,after,head:isHead};
  d.line.hidden=false;d.line.style.left=r.left+"px";d.line.style.width=r.width+"px";d.line.style.top=(after?r.bottom+1:r.top-3)+"px"}
function dragEnd(e,cancel){const d=DR;if(!d)return;d.alt=!!(e&&e.altKey);clearTimeout(d.timer);DR=null;if(!d.active)return;
  document.querySelectorAll(".card.dragging").forEach((c)=>c.classList.remove("dragging"));document.body.classList.remove("drag");d.ghost.remove();d.line.remove();
  swallow=true;setTimeout(()=>{swallow=false},60);
  document.querySelectorAll(".dropcol").forEach((c)=>c.classList.remove("dropcol"));document.querySelectorAll(".tldrop").forEach((c)=>c.classList.remove("tldrop"));
  document.querySelectorAll(".plus.dropplus,.sgap.dropplus").forEach((b)=>b.classList.remove("dropplus"));document.querySelectorAll(".card.dropnest").forEach((c)=>c.classList.remove("dropnest"));
  railDragDone();
  if(cancel||!d.tgt){railPaint();return}
  const G=d.group;BATCH=false;pushUndo();BATCH=true;
  try{
    if(d.tgt.plus)G.forEach((t)=>adopt(t,d.tgt.plus.c,d.tgt.plus.rel,true));
    else if(d.tgt.tl!==undefined){const m=d.tgt.tl,hm=String(Math.floor(m/60)%24).padStart(2,"0")+":"+String(m%60).padStart(2,"0");G.forEach((t)=>{logA("время "+nmq(t)+" → "+hm);t.at=hm;delete t.aa;if(d.tgt.rail)railToday(t)})}
    else if(d.tgt.wk){const m=d.tgt.wk.m,hm=String(Math.floor(m/60)%24).padStart(2,"0")+":"+String(m%60).padStart(2,"0");G.forEach((t)=>{logA("время "+nmq(t)+" → "+d.tgt.wk.date+" "+hm);t.at=hm;delete t.aa;weekPlace(t,d.tgt.wk.date)})}
    else if(d.tgt.tlOff){G.forEach((t)=>{logA("снято время "+nmq(t));t.at="";delete t.aa})}
    else if(d.tgt.cal){const z=d.tgt.cal;G.forEach((t)=>{logA("перенос "+nmq(t)+" → "+(z.dataset.date||"склад"));t.link="";t.rel="";dueSync(t,z.dataset.date||"")})}
    else{
      const n=d.tgt.n;let head=!!d.tgt.head,o=n&&!head?byId(n.dataset.cid):null,after=!!d.tgt.after;const w=n&&n.dataset?n.dataset.where:"";
      if(o&&o.link){const par=byId(o.link);if(par){after=o.rel==="pre"?false:true;o=par}}   /* бросили на до/после-задачу: порядок считается от родителя */
      G.forEach((t)=>{let nx=t;
        if(d.tgt.kanban&&d.alt&&d.tgt.col.dataset.board==="scen")nx=scenCopyTask(t,d.tgt.col,o,after);
        else if(d.tgt.kanban)dropKanban(d,t,o,after);else dropList(d,t,o,after,head,w);
        if(after||head){o=nx;after=true;head=false}})}
  }finally{BATCH=false}
  if(F.on&&F.ids[UI.sys]){F.ids[UI.sys].sort((a,b)=>S.tasks.indexOf(byId(a))-S.tasks.indexOf(byId(b)));saveF()}
  save();render()}
(function(){
  const view=document.getElementById("view");let RS=null;
  const hosts=[view,document.getElementById("rail")].filter(Boolean);
  hosts.forEach((view)=>view.addEventListener("pointerdown",(e)=>{const h=e.target.closest&&e.target.closest(".rs");if(!h)return;
    const t=byId(h.dataset.rid),slot=h.closest(".slot"),wr=h.closest(".tl");if(!t||!slot||!wr)return;
    e.preventDefault();e.stopPropagation();try{h.setPointerCapture(e.pointerId)}catch{}
    RS={t,slot,h,y:e.clientY,px:+wr.dataset.px,min:t.min||30,cur:t.min||30,floor:wr.closest("#rail,.wkv")?18:50};h.classList.add("on");document.body.classList.add("rsz")},true));
  window.addEventListener("pointermove",(e)=>{if(!RS)return;
    const m=Math.max(15,Math.round((RS.min+(e.clientY-RS.y)/RS.px*60)/15)*15);RS.cur=m;RS.slot.style.height=Math.max(RS.floor,m/60*RS.px)+"px"});
  const rsEnd=(ok)=>{if(!RS)return;const r=RS;RS=null;r.h.classList.remove("on");document.body.classList.remove("rsz");
    swallow=true;setTimeout(()=>{swallow=false},60);
    if(ok&&r.cur!==r.min){pushUndo();logA("длительность "+nmq(r.t)+" → "+r.cur+" мин");r.t.min=r.cur;save()}render()};
  window.addEventListener("pointerup",()=>rsEnd(true));window.addEventListener("pointercancel",()=>rsEnd(false));
  hosts.forEach((view)=>view.addEventListener("pointerdown",(e)=>{
    if((view.id!=="rail"&&UI.view!=="scen"&&UI.env!=="list"&&UI.env!=="kanban"&&UI.env!=="calendar"&&UI.env!=="timeline"&&UI.env!=="week")||(e.pointerType==="mouse"&&e.button!==0))return;
    const li=e.target.closest(".card[data-cid]");if(!li)return;
    if(e.target.closest("button,input,textarea,select,.panel,.rs,.stuck"))return;
    const t=byId(li.dataset.cid);if(!t)return;
    const group=SEL.has(t.id)?S.tasks.filter((x)=>SEL.has(x.id)&&!(x.link&&SEL.has(x.link))):[t];
    DR={t,li,group,sx:e.clientX,sy:e.clientY,x:e.clientX,y:e.clientY,active:false,touch:e.pointerType!=="mouse",timer:null,tgt:null};
    if(DR.touch)DR.timer=setTimeout(()=>{if(DR&&!DR.active)dragStart()},350)}));
  document.addEventListener("pointermove",(e)=>{
    if(!DR)return;DR.x=e.clientX;DR.y=e.clientY;
    if(!DR.active){const dd=Math.hypot(DR.x-DR.sx,DR.y-DR.sy);
      if(DR.touch){if(dd>8){clearTimeout(DR.timer);DR=null}return}
      if(dd>6)dragStart();else return}
    dragMove()});
  document.addEventListener("pointerup",(e)=>dragEnd(e,false));
  document.addEventListener("pointercancel",(e)=>dragEnd(e,true));
  document.addEventListener("touchmove",(e)=>{if(DR&&DR.active)e.preventDefault()},{passive:false});
})();

(function(){
  const view=document.getElementById("view");
  [view,document.getElementById("rail")].filter(Boolean).forEach((h)=>h.addEventListener("contextmenu",(e)=>{const li=e.target.closest(".card[data-cid]");if(!li||!e.ctrlKey||e.target.closest(".mins"))return;
    const t=byId(li.dataset.cid);if(t){e.preventDefault();e.stopPropagation();toggleSel(t)}},true));
  let L=null;
  document.addEventListener("pointerdown",(e)=>{
    const rail=e.target.closest&&e.target.closest("#rail .rl-b");
    if(e.pointerType!=="mouse"||e.button!==0||(!rail&&UI.view!=="scen"&&UI.env!=="list"&&UI.env!=="kanban"))return;
    if(e.target.closest(".card,button,input,textarea,select,.ghead,h3,.qa,.rhead,.evb,.panel,.radd,#fbdock,#ppop,#fab,#selbar,.seg,.pop,details,label"))return;
    L={x:e.clientX,y:e.clientY,rail:!!rail,on:false,base:(e.shiftKey||e.metaKey||e.ctrlKey)?new Set(SEL):new Set(),box:null}});
  document.addEventListener("pointermove",(e)=>{
    if(!L)return;
    if(!L.on){if(Math.hypot(e.clientX-L.x,e.clientY-L.y)<6)return;L.on=true;document.body.classList.add("lassoing");L.box=el("div","lasso");document.body.appendChild(L.box)}
    const x1=Math.min(L.x,e.clientX),y1=Math.min(L.y,e.clientY),x2=Math.max(L.x,e.clientX),y2=Math.max(L.y,e.clientY);
    Object.assign(L.box.style,{left:x1+"px",top:y1+"px",width:(x2-x1)+"px",height:(y2-y1)+"px"});
    SEL.clear();L.base.forEach((i)=>SEL.add(i));
    const all=[...document.querySelectorAll("#view .card[data-cid],#rail .card[data-cid]")];
    all.filter((c)=>!!c.closest("#rail")===L.rail).forEach((c)=>{const r=c.getBoundingClientRect();if(r.right>x1&&r.left<x2&&r.bottom>y1&&r.top<y2)SEL.add(c.dataset.cid)});
    all.forEach((c)=>c.classList.toggle("sel",SEL.has(c.dataset.cid)))});
  document.addEventListener("pointerup",()=>{
    if(!L)return;const on=L.on;if(L.box)L.box.remove();document.body.classList.remove("lassoing");L=null;
    if(on){swallow=true;setTimeout(()=>{swallow=false},60);logA("выделено рамкой: "+SEL.size);render()}else if(SEL.size){SEL.clear();render()}})})();
const FOLD=new Set(read("lifeos.v2b.fold")||[]);
const GF=read("lifeos.v2b.gopen")||{};const gOpen=(k)=>k in GF?GF[k]:k==="today";
const gToggle=(k)=>{GF[k]=!gOpen(k);write("lifeos.v2b.gopen",GF);render()};
const saveFold=()=>{write("lifeos.v2b.fold",[...FOLD])};
function rowWithKids(host,t,o={}){
  /* o.hideDone (12.12): «Выполненные скрыты» прячет и готовые шаги цепочки, не только верхние задачи */
  const {hideDone,...co}=o;o=co;
  const kids=kidsOf(t),vis=(k2)=>!(hideDone&&k2.done),allPost=kids.filter((k2)=>k2.rel!=="pre");
  const pre=FOLD.has("pre:"+t.id)?[]:kids.filter((k2)=>k2.rel==="pre"&&vis(k2)),post=FOLD.has("post:"+t.id)?[]:allPost.filter(vis);
  const sub=(k2)=>{const c=card(k2,o);c.classList.add("kid2");if(k2.rel==="pre")c.classList.add("kpre");host.appendChild(c)};
  /* стрелка между соседями цепочки; новый шаг встаёт ровно сюда: после верхнего шага «до» или перед нижним шагом «после» */
  const gap=(up,down)=>{const a=down.link&&down.rel!=="pre"?down:up,rel=a===down?"pre":"post";
    const g=button("sgap");g.dataset.aid=a.id;g.dataset.rel=rel;g.title="Добавить сюда";g.setAttribute("aria-label",g.title);
    g.append(el("span","sg-a","↓"),el("span","sg-p","+"));
    g.onclick=(e)=>{e.stopPropagation();UI.sub={id:a.id,rel,dur:0,txt:""};render()};host.appendChild(g)};
  const seq=[...pre,t,...post];
  seq.forEach((x,i)=>{if(i)gap(seq[i-1],x);if(x===t){const c=card(t,o);{const n=stuckDays(t);if(n)c.appendChild(stuckBox(t,n))}{if(waitOn(t))c.appendChild(waitBox(t))}
    if(pre.length||post.length)c.classList.add("fam");
    if(FOLD.has("post:"+t.id)&&kids.some((k2)=>k2.rel!=="pre"))c.classList.add("stack");
    if(FOLD.has("pre:"+t.id)&&kids.some((k2)=>k2.rel==="pre"))c.classList.add("stackt");host.appendChild(c)}else sub(x)});
  if(t.box&&post.length&&!o.noAt){const last=allPost[allPost.length-1],e=button("sgend","＋ Шаг");e.title="Добавить шаг в конец";
    e.onclick=(ev)=>{ev.stopPropagation();UI.sub={id:last.id,rel:"post",dur:0,txt:""};render()};host.appendChild(e)}}
