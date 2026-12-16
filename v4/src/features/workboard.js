/* ---------- 16.12 (OPEN п. 127, 129, макет mockups/work-v3.png) · «Работа» — один канбан «у кого ход» ----------
   Колонки: Очередь → У Claude → Твой ход → Жду → Готово. На одной доске:
   — свои задачи: двигает их только Дмитрий, колонка = статус задачи ("" / todo и doing / wait / done);
   — этапы проектов (строки p.info.rows) и вопросы чатов (p.info.asks): колонка считается сама (wkRowCol).
   Этап можно перетащить руками: r.mv помнит колонку, пока чат не пришлёт по этому этапу новое.
   Прежняя доска (ряд статусов + проекты) — кнопкой справа, выбор помнит устройство. */
const WK_COLS=[["queue","Очередь","gray"],["ai","У Claude","blue"],["me","Твой ход","orange"],["cl","Жду","violet"],["done","Готово","green"]];
const WK_HINT={queue:"что дальше",ai:"делает чат",me:"ответь или сделай",cl:"клиента, других",done:"за 7 дней"};
const WK_ST={queue:"todo",ai:"work",cl:"review",done:"done"};       /* колонка → статус этапа, когда перетащили руками */
const WK_TS={queue:"",me:"todo",cl:"wait",done:"done"};             /* колонка → статус своей задачи */
const WK_MAX=6,WK_DAYS=7;
const wkNew=()=>read("lifeos.v4.wkold")!==1;
const wkSwitch=()=>{write("lifeos.v4.wkold",wkNew()?1:0);render()};
const wkTaskCol=(t)=>t.done||t.status==="done"?"done":t.status==="wait"?"cl":t.status==="todo"||t.status==="doing"?"me":"queue";
const wkRecent=(iso)=>!!iso&&iso>=addDays(dayISO(),-WK_DAYS);
const wkAskRow=(i,a)=>a.row?i.rows.find((r)=>r.id===a.row)||null:null;
const wkHasClient=(i)=>i.cols.some((c)=>c.kind==="need");
/* ответил, а чат ещё не прочитал; «Неактуально» чата не ждёт */
const wkPend=(a)=>!!a.ans&&!a.off&&!a.seen;
function wkRowCol(i,r){
  if(r.mv&&WK_COLS.some((c)=>c[0]===r.mv))return r.mv;
  const as=piAsks(i).filter((a)=>a.row===r.id);
  if(as.some((a)=>!a.ans))return "me";
  if(r.s==="done")return "done";
  if(as.some((a)=>wkPend(a)&&!a.to))return "ai";
  if(piHas(i,r,"q"))return "me";
  if(r.s==="work")return "ai";
  if(r.s==="wait")return "cl";
  if(r.s==="review")return wkHasClient(i)?"cl":"me";
  return "queue"}
/* карточки чатов: [{p,i,r?,a?,col}] — этап, этап с вопросом или вопрос без этапа */
function wkCards(){const out=[];
  (S.projects||[]).forEach((p)=>{if(p.type!=="работа"||p.hidden||p.archived||!p.info)return;const i=piOf(p);
    piAsks(i).forEach((a)=>{if(wkAskRow(i,a))return;
      if(!a.ans)out.push({p,i,a,col:"me"});else if(wkPend(a)&&wkRecent(dayOf(a.ansAt||0)))out.push({p,i,a,col:"ai"})});
    i.rows.forEach((r)=>{const col=wkRowCol(i,r),as=piAsks(i).filter((a)=>a.row===r.id),open=as.filter((a)=>!a.ans);
      if(col==="done"&&!wkRecent(r.up))return;
      if(open.length)open.forEach((a)=>out.push({p,i,r,a,col}));else out.push({p,i,r,a:as.filter(wkPend).pop(),col})})});
  return out}
/* перетащил этап: статус — по колонке, чтобы чат увидел то же самое; «Твой ход» статуса не меняет */
function wkMove(p,r,col){const i=piOf(p);if(wkRowCol(i,r)===col)return;pushUndo();
  const s=WK_ST[col];if(s&&!(col==="cl"&&r.s==="wait"))r.s=s;
  r.mv=col;piTouch(i,r);const t=WK_COLS.find((c)=>c[0]===col)[1];piLog(i,r.name+" → "+t);save();render();kbNote("«"+r.name.slice(0,40)+"» → «"+t+"»")}
/* вопрос устарел: закрыт без ответа, чат увидит «Неактуально» */
function wkDismiss(p,a){piAnswer(p,a,"Неактуально","",true);kbNote("Вопрос убран: неактуально")}

const wkProjLine=(p,right)=>{const l=el("div","wkc-p"),d=el("i"),n=el("span",null,p.name);d.style.background="var(--pc-"+(p.color||"gray")+")";
  l.append(d,n);l.title="Страница проекта";l.onclick=(e)=>{e.stopPropagation();if(!swallow)piOpen(p.id)};if(right)l.appendChild(el("em",null,right));return l};
function wkCard(x){const {p,i,r,a}=x,ask=a&&!a.ans;let c;
  if(ask){c=piAskCard(p,a,true);c.classList.add("wkc");if(r)c.insertBefore(el("b","wkc-n",r.name),c.querySelector(".pi-ask-t"))}
  else{c=el("div","wkc"+(a?" pend":""));c.appendChild(wkProjLine(p));c.appendChild(el("b","wkc-n",r?r.name:a.t));
    if(a){c.appendChild(el("div","wkc-s","ты ответил: «"+a.ans+(a.note?" — "+a.note:"")+"» · чат ещё не прочитал"));const l=piAskLinks(p,{files:[],chat:a.chat});if(l)c.appendChild(l)}
    else{const q=x.col==="me"&&i.cols.filter((k)=>k.kind==="q").map((k)=>piCell(r,k)).filter(Boolean).join(" · "),
        n=(x.col==="cl"||x.col==="ai")&&i.cols.filter((k)=>k.kind==="need").map((k)=>piCell(r,k)).filter(Boolean).join(" · ");
      if(q)c.appendChild(el("div","wkc-s",q));else if(n)c.appendChild(el("div","wkc-s need",n))}}
  if(r){c.dataset.rid=r.id;c.dataset.pid=p.id;
    c.onclick=(e)=>{if(swallow||e.target.closest("button,input,a"))return;piOpen(p.id);UI.prow=r.id;render()};
    c.oncontextmenu=(e)=>{if(e.target.closest("input"))return;e.preventDefault();e.stopPropagation();
      popup(e.clientX,e.clientY,[...WK_COLS.map(([k,t])=>[(x.col===k?"✓ ":"    ")+t,()=>wkMove(p,r,k)]),"-",["Страница проекта",()=>piOpen(p.id)]])};
    wkDrag(c,p,r)}
  else c.onclick=(e)=>{if(!swallow&&!e.target.closest("button,input,a"))piOpen(p.id)};
  return c}
/* перетаскивание карточки этапа: колонка под курсором, порядок внутри колонки — как на странице проекта */
function wkDrag(c,p,r){c.addEventListener("pointerdown",(e)=>{
  if(e.pointerType!=="mouse"||e.button!==0||e.target.closest("button,input,a"))return;
  const sx=e.clientX,sy=e.clientY;let g=null,to=null;
  const cols=()=>[...document.querySelectorAll("#view .col[data-board=wk]")];
  const mv=(ev)=>{if(!g){if(Math.hypot(ev.clientX-sx,ev.clientY-sy)<6)return;const q=c.getBoundingClientRect();
      g=c.cloneNode(true);g.classList.add("wkghost");g.style.width=q.width+"px";g.dataset.dx=sx-q.left;g.dataset.dy=sy-q.top;document.body.appendChild(g);c.classList.add("dragging");document.body.classList.add("drag")}
    ev.preventDefault();g.style.left=(ev.clientX-g.dataset.dx)+"px";g.style.top=(ev.clientY-g.dataset.dy)+"px";to=null;
    cols().forEach((k)=>{const q=k.getBoundingClientRect(),on=ev.clientX>=q.left&&ev.clientX<=q.right&&ev.clientY>=q.top&&ev.clientY<=q.bottom;k.classList.toggle("dropcol",on);if(on)to=k.dataset.key})};
  const off=()=>{window.removeEventListener("pointermove",mv);window.removeEventListener("pointerup",up);window.removeEventListener("pointercancel",no);window.removeEventListener("keydown",esc,true);
    if(!g)return false;g.remove();c.classList.remove("dragging");document.body.classList.remove("drag");cols().forEach((k)=>k.classList.remove("dropcol"));swallow=true;setTimeout(()=>{swallow=false},60);return true};
  const up=()=>{if(off()&&to){const q=piProj(p.id),z=q&&q.info&&q.info.rows.find((y)=>y.id===r.id);if(z)wkMove(q,z,to)}},no=()=>off();
  const esc=(ev)=>{if(ev.key==="Escape"&&g){ev.preventDefault();ev.stopPropagation();off()}};
  window.addEventListener("pointermove",mv);window.addEventListener("pointerup",up);window.addEventListener("pointercancel",no);window.addEventListener("keydown",esc,true)})}
/* бросок своей задачи (зовёт dropKanban); false — сюда нельзя */
function wkDropTask(t,key){if(!(key in WK_TS)){kbNote("«У Claude» ведут чаты — свою задачу туда не положить");return false}
  if(key==="done"){if(!t.done){kidsOf(t).forEach((k)=>{if(!k.done)markDone(k)});markDone(t)}return true}
  if(t.done)reopen(t);if(key!=="me"&&t.tm&&t.tm.run)pauseT(t);
  if(!(key==="me"&&t.status==="doing"))t.status=WK_TS[key];return true}

function workBoard(host){
  const all=wkCards(),tasks=mine().filter((t)=>!t.link&&!t.archived&&!t.tplVer&&(!t.done||!t.doneAt||wkRecent(dayOf(t.doneAt))));
  const ps=(S.projects||[]).filter((p)=>p.type==="работа"&&!p.hidden&&!p.archived),has=(p)=>tasks.some((t)=>t.project===p.id&&!t.done)||all.some((x)=>x.p===p&&x.col!=="done");
  let f=read("lifeos.v4.wkproj")||"";if(f&&!ps.some((p)=>p.id===f))f="";
  const pick=(id)=>{write("lifeos.v4.wkproj",id===f?"":id);render()};
  /* проекты — фильтр сверху; число — сколько карточек ждёт тебя */
  const bar=el("div","wkf"),chip=(id,name,color,n)=>{const b=button("wkf-b"+(f===id?" on":""));b.dataset.p=id;b.setAttribute("aria-pressed",f===id?"true":"false");
    if(color){const d=el("i");d.style.background="var(--pc-"+color+")";b.appendChild(d)}b.appendChild(el("span",null,name));if(n)b.appendChild(el("small",null,String(n)));b.onclick=()=>id?pick(id):pick(f);bar.appendChild(b)};
  chip("","Все проекты");const rest=ps.filter((p)=>!has(p)&&p.id!==f);
  ps.filter((p)=>has(p)||p.id===f||UI.wkRest).forEach((p)=>chip(p.id,p.name,p.color||"gray",all.filter((x)=>x.p===p&&x.col==="me").length+tasks.filter((t)=>t.project===p.id&&wkTaskCol(t)==="me").length));
  if(rest.length){const b=button("wkf-b more",UI.wkRest?"свернуть":"ещё "+rest.length);b.title=rest.map((p)=>p.name).join(", ");b.onclick=()=>{UI.wkRest=!UI.wkRest;render()};bar.appendChild(b)}
  const sw=button("wkf-sw","Прежняя доска");sw.title="Ряд статусов и колонки проектов. Вернуться — там же кнопкой «Новая доска»";sw.onclick=wkSwitch;bar.appendChild(sw);host.appendChild(bar);
  /* выбран проект — под фильтром его «где мы» */
  const fp=f&&piProj(f);if(fp){const s=piState(fp),h=el("div","wkp");h.title="Страница проекта";h.onclick=()=>piOpen(f);
    if(s){h.appendChild(piTurnChip(s));h.appendChild(el("span","wkp-t",s.i.st||"«Где мы» пока не заполнено"));if(s.c.all)h.appendChild(el("small",null,s.c.done+" / "+s.c.all));if(s.due)h.appendChild(el("small",null,"сдача "+dm(s.due)))}
    else h.appendChild(el("span","wkp-t","Страница проекта пуста — открыть"));host.appendChild(h)}
  const cards=f?all.filter((x)=>x.p.id===f):all,mineT=f?tasks.filter((t)=>t.project===f):tasks;UI.wkMore=UI.wkMore||{};
  /* «Готово»: последние сверху, свои — не больше WK_MAX, остальное под «ещё N» */
  const dn=mineT.filter((t)=>wkTaskCol(t)==="done").sort((a,b)=>(b.doneAt||0)-(a.doneAt||0)),dnV=UI.wkMore.done?dn:dn.slice(0,WK_MAX),own=[...mineT.filter((t)=>wkTaskCol(t)!=="done"),...dnV],dnH=dn.length-dnV.length;
  kbBoard(host,{label:"",id:"wk",kbCls:"wkb",cols:WK_COLS,pick:(t,k)=>wkTaskCol(t)===k,base:()=>own,
    addOpts:(k)=>({status:WK_TS[k]||"",project:f||""}),
    count:(k,n)=>n+(k==="done"?dnH:0)+cards.filter((x)=>x.col===k).length,hint:WK_HINT,
    /* вопросы — над своими задачами, остальные карточки чатов — под ними */
    before:(c,k)=>cards.filter((x)=>x.col===k&&x.a&&!x.a.ans).forEach((x)=>c.appendChild(wkCard(x))),
    after:(c,k)=>{const L=cards.filter((x)=>x.col===k&&!(x.a&&!x.a.ans));const hid=k==="done"?dnH:0,n=UI.wkMore[k]?L.length:k==="done"?Math.max(0,WK_MAX-dnV.length):WK_MAX;
      L.slice(0,n).forEach((x)=>c.appendChild(wkCard(x)));
      if(L.length>n||hid||UI.wkMore[k]){const b=button("wk-more",UI.wkMore[k]?"Свернуть":"ещё "+(L.length-n+hid));b.onclick=()=>{UI.wkMore[k]=!UI.wkMore[k];render()};c.appendChild(b)}}})}
