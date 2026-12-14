/* ---------- 14.12 (OPEN п. 104, макет mockups/project-page-v1.png) · страница проекта ----------
   На канбане проект — по-прежнему колонка с задачами; «ⓘ» в шапке колонки открывает панель справа (как у задачи),
   «Развернуть» — таблицу на весь экран. Данные — p.info:
     {st — «где мы», at, by ("claude" | "me"), cols [{id,name,kind:"need"|"q"|"text"}], rows [{id,name,s,c:{колонка:текст},up}], log [{at,t,by}]}
   Ведёт Claude из чата проекта операцией proj (INTEGRATION.md п. 6.3, шаблон docs/LIFEOS-PROJECT.md); любую ячейку правишь сам. */
const PI_ST={todo:"не начат",work:"в работе",review:"на согласовании",wait:"стоит",done:"сдано"};
const PI_DEF=()=>[{id:"need",name:"Нужно от клиента",kind:"need"},{id:"q",name:"Вопрос",kind:"q"}];
const PI_FILT={all:"Все",need:"Ждём клиента",q:"Вопросы",done:"Сдано"};
const piProj=(id)=>(S.projects||[]).find((p)=>p.id===id)||null;
function piOf(p,make){if(!p)return null;if(!p.info&&make)p.info={st:"",cols:PI_DEF(),rows:[],log:[]};const i=p.info;
  if(i){if(!Array.isArray(i.cols)||!i.cols.length)i.cols=PI_DEF();if(!Array.isArray(i.rows))i.rows=[];if(!Array.isArray(i.log))i.log=[]}return i}
const piCell=(r,c)=>String((r.c||{})[c.id]||"").trim();
const piHas=(i,r,k)=>r.s!=="done"&&i.cols.some((c)=>c.kind===k&&piCell(r,c));
function piCount(i){const R=i.rows;return {all:R.length,done:R.filter((r)=>r.s==="done").length,work:R.filter((r)=>r.s==="work"||r.s==="review").length,
  need:R.filter((r)=>piHas(i,r,"need")).length,q:R.filter((r)=>piHas(i,r,"q")).length}}
function piLog(i,t,by){i.log.push({at:NOW(),t:String(t).slice(0,160),by:by||"me"});if(i.log.length>40)i.log.splice(0,i.log.length-40)}
const piStKey=(v)=>{const s=String(v||"").trim().toLowerCase();if(PI_ST[s])return s;const k=Object.keys(PI_ST).find((x)=>PI_ST[x]===s);return k||""};
/* сообщение клиенту: всё недостающее и все вопросы по открытым строкам */
function piMessage(p){const i=piOf(p);if(!i)return "";const need=[],q=[];
  i.rows.forEach((r)=>{if(r.s==="done")return;i.cols.forEach((c)=>{const v=piCell(r,c);if(!v)return;if(c.kind==="need")need.push(v+" ("+r.name+")");else if(c.kind==="q")q.push(v+" ("+r.name+")")})});
  if(!need.length&&!q.length)return "";
  return "Привет! По проекту «"+p.name+"»:"+(need.length?"\nНужно от вас:\n"+need.map((x)=>"• "+x).join("\n"):"")+(q.length?"\nВопросы:\n"+q.map((x)=>"• "+x).join("\n"):"")}
function piCopy(p,btn){const m=piMessage(p);if(!m)return;const ok=()=>{if(btn){btn.textContent="Скопировано ✓";setTimeout(()=>{btn.textContent="Скопировать сообщение"},1500)}};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(m).then(ok,()=>{});ok()}
const piWhen=(ts)=>{if(!ts)return "";const d=new Date(ts),day=dayOf(ts),t=pad2(d.getHours())+":"+pad2(d.getMinutes());
  return day===dayISO()?"сегодня, "+t:day===addDays(dayISO(),-1)?"вчера, "+t:dm(day)+", "+t};
const piTouch=(i,r)=>{i.at=NOW();i.by="me";if(r)r.up=dayISO()};
/* правка строки и статуса */
function piSetSt(p,r,s){const i=piOf(p);if(!PI_ST[s]||r.s===s)return;pushUndo();r.s=s;piTouch(i,r);piLog(i,r.name+" → "+PI_ST[s]);save();render()}
function piStMenu(p,r,x,y){popup(x,y,Object.keys(PI_ST).map((k)=>[(r.s===k?"✓ ":"    ")+PI_ST[k],()=>piSetSt(p,r,k)]))}
function piAddRow(p,name){const nm=String(name||"").trim().slice(0,120);if(!nm)return;const i=piOf(p,true);pushUndo();
  i.rows.push({id:"r-"+uid(),name:nm,s:"todo",c:{},up:dayISO()});piTouch(i);save();render()}
function piDelRow(p,r){const i=piOf(p);pushUndo();i.rows=i.rows.filter((x)=>x!==r);piTouch(i);save();render()}
function piRowMenu(p,r,x,y){popup(x,y,[["Статус ›",null,()=>Object.keys(PI_ST).map((k)=>[(r.s===k?"✓ ":"    ")+PI_ST[k],()=>piSetSt(p,r,k)])],"-",["🗑 Удалить строку",()=>piDelRow(p,r)]])}
const piChip=(p,r)=>{const b=button("pi-st s-"+(r.s||"todo"),PI_ST[r.s]||PI_ST.todo);b.title="Статус — нажми, чтобы сменить";
  b.onclick=(e)=>{e.stopPropagation();const q=b.getBoundingClientRect();piStMenu(p,r,q.left,q.bottom+4)};return b};
/* поле, которое переживает перерисовку: фокус и курсор возвращаются по data-fk */
function piField(tag,fk,val,ph,put){const f=el(tag,"pi-f");f.dataset.fk=fk;if(tag==="textarea")f.rows=1;f.value=val||"";f.placeholder=ph||"";
  f.addEventListener("focus",pushUndo);f.oninput=()=>{put(f.value);save();if(tag==="textarea"){f.style.height="auto";f.style.height=f.scrollHeight+"px"}};
  f.onkeydown=(e)=>{e.stopPropagation();if(e.key==="Escape")f.blur();if(e.key==="Enter"&&tag==="input")f.blur()};
  f.onchange=()=>setTimeout(render,0);return f}   /* после ухода фокуса: новое поле уже в фокусе, piKeep его вернёт */
function piKeep(host){const a=document.activeElement;if(!a||!host||!host.contains(a)||!a.dataset||!a.dataset.fk)return null;
  return {fk:a.dataset.fk,s:a.selectionStart,e:a.selectionEnd}}
function piRestore(host,k){if(!k)return;const f=host.querySelector('[data-fk="'+k.fk+'"]');if(!f)return;f.focus();try{f.setSelectionRange(k.s,k.e)}catch{}}
function piFit(host){host.querySelectorAll("textarea.pi-f").forEach((t)=>{t.style.height="auto";t.style.height=Math.max(t.scrollHeight,20)+"px"})}
const piAddInput=(p,fk)=>{const a=el("input","pi-f pi-add");a.dataset.fk=fk;a.placeholder="＋ Строка: что сделать (Enter)";
  a.onkeydown=(e)=>{e.stopPropagation();if(e.key==="Enter"&&a.value.trim()){piAddRow(p,a.value);const n=document.querySelector('[data-fk="'+fk+'"]');if(n)n.focus()}else if(e.key==="Escape")a.blur()};return a};

/* ---------- панель справа ---------- */
function piOpen(id){UI.pinfo=id;UI.open=null;UI.pfull=null;UI.prow=null;render()}
function piClose(){UI.pinfo=null;UI.prow=null;render()}
function piPaint(){let d=document.getElementById("pinfo");if(UI.open)UI.pinfo=null;
  const p=UI.pinfo&&UI.view==="tasks"?piProj(UI.pinfo):null;document.body.classList.toggle("pinfo",!!p&&!UI.pfull);
  if(!p){if(d)d.remove();UI.pinfo=null;piFullPaint();return}
  const keep=piKeep(d),sc0=d?d.querySelector(".pe-sc").scrollTop:0;
  if(!d){d=el("aside");d.id="pinfo";d.setAttribute("aria-label","Проект");d.addEventListener("click",(e)=>e.stopPropagation());document.body.appendChild(d)}
  d.innerHTML="";const i=piOf(p)||{st:"",cols:PI_DEF(),rows:[],log:[]},c=piCount(i);
  const bar=el("div","pe-bar");bar.appendChild(el("span","pe-cr",(p.type==="работа"?"Работа":"Дела")+" › проект"));
  const fu=icoTxt(button("pe-ib pi-wide"),"list","Развернуть",14);fu.title="Таблица на весь экран";fu.onclick=()=>{UI.pfull=p.id;render()};
  const x=button("pe-ib","✕");x.title="Закрыть (Esc)";x.setAttribute("aria-label","Закрыть");x.onclick=piClose;bar.append(fu,x);
  const sc=el("div","pe-sc");
  const h=el("h2","pe-ti",p.name);sc.appendChild(h);
  if(i.at)sc.appendChild(el("div","pi-by",(i.by==="claude"?"ведёт Claude из чата проекта · ":"")+"обновлено "+piWhen(i.at)));
  sc.appendChild(el("div","pi-lab","Где мы"));
  sc.appendChild(piField("textarea","st",i.st,"Одна-две фразы: что сделано и на чём стоим",(v)=>{const j=piOf(p,true);j.st=v;piTouch(j)}));
  if(c.all){const k=el("div","pi-kpi");[[c.done+" / "+c.all,"сдано",""],[c.work,"в работе",""],[c.need,"ждём клиента","warn"],[c.q,"вопросы","q"]].forEach(([v,l,cl])=>{const b=el("div","pi-k "+cl);b.append(el("b",null,String(v)),el("small",null,l));k.appendChild(b)});sc.appendChild(k)}
  sc.appendChild(el("div","pi-lab","Таблица"));
  i.rows.forEach((r)=>{const open=UI.prow===r.id,row=el("div","pi-row"+(r.s==="done"?" done":"")+(open?" open":""));row.dataset.rid=r.id;
    const hd=el("div","pi-rh");hd.appendChild(el("b",null,r.name));if(piHas(i,r,"need"))hd.appendChild(el("span","pi-m need","⚠"));if(piHas(i,r,"q"))hd.appendChild(el("span","pi-m q","?"));hd.appendChild(piChip(p,r));
    hd.onclick=()=>{UI.prow=open?null:r.id;render()};hd.oncontextmenu=(e)=>{e.preventDefault();piRowMenu(p,r,e.clientX,e.clientY)};row.appendChild(hd);
    if(open){const g=el("div","pi-rd");g.appendChild(piField("input","n:"+r.id,r.name,"Название",(v)=>{if(v.trim()){r.name=v.trim();piTouch(i,r)}}));
      i.cols.forEach((cl)=>{g.appendChild(el("small","pi-cl"+(cl.kind!=="text"?" "+cl.kind:""),cl.name));g.appendChild(piField("textarea","c:"+r.id+":"+cl.id,(r.c||{})[cl.id],"—",(v)=>{r.c=r.c||{};if(v.trim())r.c[cl.id]=v;else delete r.c[cl.id];piTouch(i,r)}))});
      const del=icoTxt(button("pi-del"),"trash","Удалить строку",13);del.onclick=()=>piDelRow(p,r);g.appendChild(del);row.appendChild(g)}
    sc.appendChild(row)});
  if(!i.rows.length)sc.appendChild(el("div","pi-empty","Пока пусто. Добавь строку сам или подключи чат проекта: положи в его папку docs/LIFEOS-PROJECT.md из LifeOS."));
  sc.appendChild(piAddInput(p,"add"));
  const ts=S.tasks.filter((t)=>t.project===p.id&&!t.done&&!t.link&&!t.archived&&!t.tpl&&!t.routine);
  if(ts.length){sc.appendChild(el("div","pi-lab","Задачи · "+ts.length));
    ts.slice(0,10).forEach((t)=>{const r=el("div","pi-task"),ck=button("ck");ck.setAttribute("aria-label","Отметить");ck.onclick=(e)=>{e.stopPropagation();complete(t)};
      const n=el("span",null,t.name);n.onclick=()=>{UI.pinfo=null;UI.open=t.id;render()};r.append(ck,n,el("small",null,dateLabel(t)));sc.appendChild(r)})}
  const msg=piMessage(p);if(msg){sc.appendChild(el("div","pi-lab","Запрос клиенту"));const cb=button("pi-copy","Скопировать сообщение");cb.onclick=()=>piCopy(p,cb);sc.append(cb,el("pre","pi-msg",msg))}
  if(i.log.length){sc.appendChild(el("div","pi-lab","Последнее"));i.log.slice(-6).reverse().forEach((l)=>{const r=el("div","pi-log");r.append(el("b",null,piWhen(l.at)),document.createTextNode(" "+l.t));sc.appendChild(r)})}
  d.append(bar,sc);piFit(d);sc.scrollTop=sc0;piRestore(d,keep);piFullPaint()}

/* ---------- таблица на весь экран ---------- */
function piFullPaint(){let w=document.getElementById("pifull");const p=UI.pfull&&UI.view==="tasks"?piProj(UI.pfull):null;
  if(!p){if(w)w.remove();UI.pfull=null;return}
  const keep=piKeep(w),sy=w?w.querySelector(".pf-sc").scrollTop:0;
  if(!w){w=el("div");w.id="pifull";w.setAttribute("role","dialog");w.addEventListener("click",(e)=>e.stopPropagation());document.body.appendChild(w)}
  w.innerHTML="";const i=piOf(p,true),c=piCount(i),f=UI.pfilt||"all";
  const top=el("div","pf-top");top.append(el("h2",null,p.name));
  const fl=el("div","pf-filt");Object.keys(PI_FILT).forEach((k)=>{const b=button("pf-f"+(f===k?" on":""),PI_FILT[k]+(k==="need"?" · "+c.need:k==="q"?" · "+c.q:k==="done"?" · "+c.done:""));b.dataset.f=k;b.onclick=()=>{UI.pfilt=k;render()};fl.appendChild(b)});
  const cp=button("pi-copy","Скопировать запрос клиенту");cp.disabled=!piMessage(p);cp.onclick=()=>piCopy(p,cp);
  const x=button("pe-ib","✕");x.title="Свернуть в панель (Esc)";x.setAttribute("aria-label","Закрыть");x.onclick=()=>{UI.pfull=null;render()};top.append(fl,cp,x);w.appendChild(top);
  w.appendChild(piField("textarea","fst",i.st,"Где мы: одна-две фразы",(v)=>{i.st=v;piTouch(i)}));
  const sc=el("div","pf-sc"),tb=el("table","pf-t"),hr=el("tr");
  hr.append(el("th",null,"Что"),el("th",null,"Статус"));
  i.cols.forEach((cl)=>{const th=el("th","pf-h "+cl.kind),inp=piField("input","h:"+cl.id,cl.name,"Столбец",(v)=>{if(v.trim())cl.name=v.trim()});th.appendChild(inp);
    th.oncontextmenu=(e)=>{e.preventDefault();popup(e.clientX,e.clientY,[["Тип: "+({need:"нужно от клиента",q:"вопрос",text:"текст"})[cl.kind]+" ›",null,()=>[["need","Нужно от клиента"],["q","Вопрос"],["text","Текст"]].map(([k,l])=>[(cl.kind===k?"✓ ":"    ")+l,()=>{pushUndo();cl.kind=k;piTouch(i);save();render()}])],"-",["🗑 Удалить столбец",()=>{pushUndo();i.cols=i.cols.filter((y)=>y!==cl);i.rows.forEach((r)=>{if(r.c)delete r.c[cl.id]});piTouch(i);save();render()}]])};hr.appendChild(th)});
  hr.appendChild(el("th",null,"Обновлено"));
  {const th=el("th","pf-h"),a=el("input","pi-f");a.dataset.fk="newcol";a.placeholder="＋ столбец";a.onkeydown=(e)=>{e.stopPropagation();if(e.key==="Escape"){a.blur();return}if(e.key!=="Enter"||!a.value.trim())return;pushUndo();i.cols.push({id:"c-"+uid(),name:a.value.trim().slice(0,40),kind:"text"});piTouch(i);save();render()};th.appendChild(a);hr.appendChild(th)}
  tb.appendChild(hr);
  i.rows.filter((r)=>f==="all"||(f==="done"?r.s==="done":piHas(i,r,f))).forEach((r)=>{const tr=el("tr",r.s==="done"?"done":"");tr.dataset.rid=r.id;
    const n=el("td");n.appendChild(piField("input","fn:"+r.id,r.name,"",(v)=>{if(v.trim()){r.name=v.trim();piTouch(i,r)}}));tr.appendChild(n);
    const s=el("td");s.appendChild(piChip(p,r));tr.appendChild(s);
    i.cols.forEach((cl)=>{const td=el("td",cl.kind);td.appendChild(piField("textarea","f:"+r.id+":"+cl.id,(r.c||{})[cl.id],"—",(v)=>{r.c=r.c||{};if(v.trim())r.c[cl.id]=v;else delete r.c[cl.id];piTouch(i,r)}));tr.appendChild(td)});
    tr.appendChild(el("td","pf-up",r.up?dm(r.up):""));tr.appendChild(el("td"));
    tr.oncontextmenu=(e)=>{if(e.target.closest("textarea,input"))return;e.preventDefault();piRowMenu(p,r,e.clientX,e.clientY)};tb.appendChild(tr)});
  sc.append(tb,piAddInput(p,"fadd"));w.appendChild(sc);piFit(w);sc.scrollTop=sy;piRestore(w,keep)}
document.addEventListener("keydown",(e)=>{if(e.key!=="Escape"||!(UI.pfull||UI.pinfo)||document.querySelector(".pop"))return;
  const tg=e.target;if(tg&&(tg.tagName==="INPUT"||tg.tagName==="TEXTAREA"))return;e.preventDefault();if(UI.pfull)UI.pfull=null;else UI.pinfo=null;render()});

/* ---------- из чата проекта: op proj (INTEGRATION.md п. 6.3) ---------- */
function piFind(o){const ref=String(o.project||"").trim();if(!ref)return null;
  let p=planProjFind(ref,"работа")||planProjFind(ref,"дела");if(p||!o.create)return p;
  const cols=["blue","orange","violet","green","yellow","gray"];p={id:"p-"+uid(),name:ref.slice(0,40),color:cols[(S.projects||[]).length%cols.length],type:o.type==="дела"?"дела":"работа"};
  (S.projects=S.projects||[]).push(p);logA("проект из чата проекта: "+p.name);return p}
function piApply(p,o){const i=piOf(p,true);
  if(typeof o.status==="string")i.st=o.status.trim().slice(0,600);
  const colBy=(name)=>i.cols.find((c)=>c.name.toLowerCase()===String(name).trim().toLowerCase());
  if(Array.isArray(o.cols)){const nc=o.cols.map((x)=>typeof x==="string"?{name:x}:x||{}).filter((x)=>String(x.name||"").trim()).slice(0,12).map((x)=>{const old=colBy(x.name),kind=["need","q","text"].includes(x.kind)?x.kind:old?old.kind:"text";
      return old?Object.assign(old,{kind}):{id:"c-"+uid(),name:String(x.name).trim().slice(0,40),kind}});if(nc.length)i.cols=nc}
  (Array.isArray(o.remove)?o.remove:[]).forEach((ref)=>{const s=String(ref).toLowerCase();const r=i.rows.find((x)=>x.id===String(ref)||x.name.toLowerCase()===s);if(r){i.rows=i.rows.filter((x)=>x!==r);piLog(i,"убрано: "+r.name,"claude")}});
  (Array.isArray(o.rows)?o.rows:[]).slice(0,300).forEach((x)=>{if(!x)return;const nm=String(x.name||"").trim().slice(0,120);
    let r=i.rows.find((y)=>x.id&&y.id===String(x.id))||(nm&&i.rows.find((y)=>y.name.toLowerCase()===nm.toLowerCase()));
    if(!r){if(!nm)return;r={id:String(x.id||"r-"+uid()),name:nm,s:"todo",c:{},up:dayISO()};i.rows.push(r)}else if(nm)r.name=nm;
    const s=piStKey(x.status);if(s&&s!==r.s){if(r.s||x.status)piLog(i,r.name+" → "+PI_ST[s],"claude");r.s=s}
    if(x.cells&&typeof x.cells==="object")Object.entries(x.cells).forEach(([k,v])=>{let cl=i.cols.find((c)=>c.id===k)||colBy(k);
      if(!cl){if(i.cols.length>=12)return;cl={id:"c-"+uid(),name:String(k).slice(0,40),kind:"text"};i.cols.push(cl)}
      r.c=r.c||{};const t=v==null?"":String(v).trim().slice(0,400);if(t)r.c[cl.id]=t;else delete r.c[cl.id]});
    r.up=dayISO()});
  if(typeof o.log==="string"&&o.log.trim())piLog(i,o.log.trim(),"claude");
  i.at=NOW();i.by="claude"}
/* витрина для чатов: как выглядит таблица сейчас (с правками Дмитрия) */
function piView(p){const i=p.info;if(!i)return undefined;
  return {status:i.st||"",updatedAt:i.at||0,cols:i.cols.map((c)=>({name:c.name,kind:c.kind})),
    rows:i.rows.slice(0,300).map((r)=>{const c={};i.cols.forEach((cl)=>{const v=piCell(r,cl);if(v)c[cl.name]=v});return {id:r.id,name:r.name,status:r.s||"todo",cells:c,up:r.up||""}})}}
