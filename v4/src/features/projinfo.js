/* ---------- 14.12 (OPEN п. 104, макет mockups/project-page-v1.png) · страница проекта ----------
   На канбане проект — по-прежнему колонка с задачами; «ⓘ» в шапке колонки открывает панель справа (как у задачи),
   «Развернуть» — таблицу на весь экран. Данные — p.info:
     {st — «где мы», at, by ("claude" | "me"), cols [{id,name,kind:"need"|"q"|"text"}], rows [{id,name,s,c:{колонка:текст},up}], log [{at,t,by}]}
   Ведёт Claude из чата проекта операцией proj (INTEGRATION.md п. 6.3, инструкция docs/LIFEOS-MAIN.md); любую ячейку правишь сам. */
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
const piAddInput=(p,fk)=>{const a=el("input","pi-f pi-add");a.dataset.fk=fk;a.placeholder="＋ Этап: что сделать (Enter)";
  a.onkeydown=(e)=>{e.stopPropagation();if(e.key==="Enter"&&a.value.trim()){piAddRow(p,a.value);const n=document.querySelector('[data-fk="'+fk+'"]');if(n)n.focus()}else if(e.key==="Escape")a.blur()};return a};

/* ---------- 15.12 (OPEN п. 106, макет mockups/work-control-v1.png) · состояние проекта: чей ход, что ждём, подвис ли ---------- */
const PI_TURN={me:"твой ход",cl:"ждём клиента",ai:"в работе",done:"сдано"};
const PI_STALE=5;
const piDays=(iso)=>iso?Math.round((new Date(dayISO()+"T00:00")-new Date(iso+"T00:00"))/864e5):0;
const piAgo=(n)=>n<=0?"сегодня":n===1?"вчера":n+" дн. назад";
const piTasks=(p)=>S.tasks.filter((t)=>t.project===p.id&&!t.done&&t.status!=="done"&&!t.link&&!t.archived&&!t.tpl&&!t.routine&&!t.tplVer);
function piState(p){const i=piOf(p);if(!i)return null;const c=piCount(i),tasks=piTasks(p),qs=[],needs=[];
  i.rows.forEach((r)=>{if(r.s==="done")return;i.cols.forEach((cl)=>{const v=piCell(r,cl);if(!v)return;if(cl.kind==="q")qs.push({t:v,row:r.name});else if(cl.kind==="need")needs.push({t:v,row:r.name,days:piDays(r.up)})})});
  const asks=piAsks(i).filter((a)=>!a.ans);
  const turn=tasks.length||qs.length||asks.length?"me":needs.length?"cl":c.all&&c.done===c.all?"done":"ai",days=i.at?piDays(dayOf(i.at)):0;
  return {i,c,tasks,qs,asks,needs,turn,days,stale:turn!=="done"&&days>PI_STALE,due:/^\d{4}-\d\d-\d\d$/.test(i.due||"")?i.due:""}}
/* 15.12 (OPEN п. 110) · вопросы и предложения от чата проекта с кнопками ответа: i.asks [{id,t,opts,ans,note,at,ansAt}] */
const PI_OPTS=["Да","Нет","Обсудить"];
const piAsks=(i)=>Array.isArray(i&&i.asks)?i.asks:[];
/* 16.12 (п. 127): ответ двигает этап — a.then {вариант:статус}; без него этап уходит «У Claude» до ответа чата. off — «Неактуально» */
function piAnswer(p,a,ans,note,off){const v=String(ans||"").trim().slice(0,200);if(!v)return;pushUndo();a.ans=v;a.note=String(note||"").trim().slice(0,400);a.ansAt=NOW();if(!a.note)delete a.note;
  delete a.seen;delete a.to;if(off)a.off=1;else delete a.off;
  const i=piOf(p),r=a.row&&i.rows.find((x)=>x.id===a.row),to=!off&&a.then&&a.then[v];if(r&&!off)delete r.mv;if(to&&PI_ST[to]){a.to=to;if(r){r.s=to;r.up=dayISO()}}
  piLog(i,"ответ: "+a.t.slice(0,60)+" — "+v);i.at=NOW();save();render()}
/* 15.12 (п. 124) · «где посмотреть»: файлы вопроса — в Finder (помощник tools/finder-helper, ссылка lifeos-finder://), чат — в приложении Claude */
const piChatUrl=(v)=>{const m=/^(?:claude:\/\/claude\.ai\/epitaxy\/)?(local_[\w-]{8,80})$/.exec(String(v||"").trim());return m?"claude://claude.ai/epitaxy/"+m[1]:""};
const piFiles=(v)=>(Array.isArray(v)?v:[v]).map((x)=>String(x||"").trim()).filter((x)=>/^(\/|~\/)/.test(x)&&x.length<=600).slice(0,10);
function piAskLinks(p,a){const fs=a.files||[],ch=a.chat||(p.info&&p.info.chat)||"";if(!fs.length&&!ch)return null;
  const r=el("div","pi-ask-l"),mk=(href,ic,txt,tip)=>{const l=el("a");l.href=href;l.title=tip;icoTxt(l,ic,txt,14);l.onclick=(e)=>e.stopPropagation();r.appendChild(l)};
  if(fs.length)mk("lifeos-finder://show?"+fs.map((f)=>"p="+encodeURIComponent(f)).join("&"),"folder","Показать в Finder"+(fs.length>1?" · "+fs.length:""),fs.map((f)=>f.split("/").pop()).join("\n"));
  if(ch)mk(ch,"chat","Открыть чат","Чат проекта в приложении Claude");return r}
function piAskCard(p,a,withProj){const c=el("div","pi-ask");c.dataset.ask=a.id;
  if(withProj){const pj=el("small","pi-ask-p");const d=el("i");d.style.background="var(--pc-"+(p.color||"gray")+")";pj.append(d,document.createTextNode(p.name));pj.onclick=()=>piOpen(p.id);c.appendChild(pj)}
  c.appendChild(el("div","pi-ask-t",a.t));{const l=piAskLinks(p,a);if(l)c.appendChild(l)}const row=el("div","pi-ask-o"),inp=el("input","pi-f pi-ask-i");inp.dataset.fk="ask:"+a.id;inp.placeholder="Свой ответ или комментарий";inp.maxLength=400;
  {const x=button("pi-ask-x","✕");x.title="Неактуально — убрать вопрос";x.setAttribute("aria-label","Неактуально");x.onclick=(e)=>{e.stopPropagation();wkDismiss(p,a)};c.appendChild(x)}   /* 16.12 (п. 129) */
  (a.opts&&a.opts.length?a.opts:PI_OPTS).forEach((o)=>{const b=button("pi-ask-b",o);b.onclick=(e)=>{e.stopPropagation();piAnswer(p,a,o,inp.value)};row.appendChild(b)});
  inp.onclick=(e)=>e.stopPropagation();inp.onkeydown=(e)=>{e.stopPropagation();if(e.key==="Enter"&&inp.value.trim())piAnswer(p,a,inp.value,"");else if(e.key==="Escape")inp.blur()};
  c.append(row,inp);return c}
const piAnsText=(p)=>{const a=piAsks(p.info).filter((x)=>x.ans);return a.length?"Ответы по проекту «"+p.name+"»:\n"+a.map((x)=>"• "+x.t+" — "+x.ans+(x.note?" ("+x.note+")":"")).join("\n"):""};
const piTurnChip=(s)=>el("span","pj-turn "+s.turn,PI_TURN[s.turn]);
/* шапка колонки проекта на канбане: метка, «где мы», готовность, срок или давность, что ждём от клиента */
function piColHead(c,h,k,folded){const p=piProj(k),s=p&&piState(p);if(!s)return;
  c.classList.add("pj-"+s.turn);if(s.stale)c.classList.add("pj-stale");if(folded)return;
  const b=el("div","pjh");b.onclick=()=>{if(!swallow)piOpen(k)};b.title="Страница проекта";
  const t=el("div","pjh-t");t.append(piTurnChip(s),s.stale?el("span","old",piAgo(s.days)):el("span",null,s.due?"сдача "+dm(s.due):piAgo(s.days)));b.appendChild(t);
  if(s.i.st)b.appendChild(el("div","pjh-st",s.i.st));
  if(s.c.all){const m=el("div","pjh-m");m.appendChild(el("span",null,s.c.done+" / "+s.c.all));const bar=el("div","pjh-bar"),u=el("u");u.style.width=Math.round(100*s.c.done/s.c.all)+"%";bar.appendChild(u);m.appendChild(bar);b.appendChild(m)}
  if(s.needs.length){const w=el("div","pjh-w");w.appendChild(el("small",null,"ждём от клиента"+(s.needs[0].days>0?" · "+Math.max(...s.needs.map((n)=>n.days))+" дн.":"")));
    w.appendChild(el("div",null,[...new Set(s.needs.map((n)=>n.t))].slice(0,3).join(", ")));b.appendChild(w)}
  c.appendChild(b)}
/* Работа, канбан: сверху «Нужно от тебя» — задачи со сроком или взятые в работу по всем проектам; под ними сигналы по проектам.
   Ряд статусов показан; кнопка «Статусы» его прячет (помнит устройство) — тогда все открытые задачи лежат в колонках проектов,
   а в блок попадают и взятые в работу. Пока ряд показан, взятое в работу видно в нём, в блоке — только задачи со сроком */
const wkStatOn=()=>read("lifeos.v4.wkstat")!==0;   /* 15.12, вечер: Дмитрий вернул ряд статусов — он показан по умолчанию, кнопка «Статусы» его прячет */
function wkTop(host){const td=dayISO(),b=el("div","wk-now");
  const hd=el("div","wk-h");hd.appendChild(el("span",null,"Нужно от тебя"));
  const tg=button("wk-tg"+(wkStatOn()?" on":""),"Статусы");tg.title=wkStatOn()?"Скрыть ряд статусов":"Показать ряд статусов: В работу, В процессе, Жду, Готово";tg.onclick=()=>{write("lifeos.v4.wkstat",wkStatOn()?0:1);render()};hd.appendChild(tg);{const nb=button("wk-tg wk-new","Новая доска");nb.title="Один канбан: у кого сейчас ход";nb.onclick=wkSwitch;hd.appendChild(nb)}b.appendChild(hd);
  const key=(t)=>t.due||td,ts=S.tasks.filter((t)=>t.type==="работа"&&!t.done&&t.status!=="done"&&!t.link&&!t.archived&&!t.tpl&&!t.routine&&!t.tplVer&&(t.due||(!wkStatOn()&&(t.status==="todo"||t.status==="doing"))))
    .sort((x,y)=>key(x)<key(y)?-1:key(x)>key(y)?1:(y.status==="doing")-(x.status==="doing"));
  const all=UI.wkAll;ts.slice(0,all?99:6).forEach((t)=>{const r=el("div","wk-r"),ck=button("ck");ck.setAttribute("aria-label","Отметить сделанной");ck.onclick=(e)=>{e.stopPropagation();complete(t,true)};r.dataset.wk=t.id;
    const n=el("b",null,t.name);r.onclick=()=>{UI.pinfo=null;UI.open=t.id;render()};
    const p=t.project&&piProj(t.project),pj=el("span","wk-p");if(p){const d=el("i");d.style.background="var(--pc-"+(p.color||"gray")+")";pj.append(d,document.createTextNode(p.name))}
    const late=t.due&&t.due<td,lab=!t.due?(t.status==="doing"?"в процессе":"в работу"):t.due===td?"сегодня":t.due===addDays(td,-1)?"вчера":t.due===addDays(td,1)?"завтра":dm(t.due);
    r.append(ck,n,pj,el("span","wk-d"+(late?" late":t.due===td||t.status==="doing"?" today":""),lab));b.appendChild(r)});
  if(ts.length>6){const m=button("wk-more",all?"Свернуть":"Ещё "+(ts.length-6));m.onclick=()=>{UI.wkAll=!all;render()};b.appendChild(m)}
  const st=(S.projects||[]).filter((p)=>p.type==="работа"&&!p.hidden&&p.info).map((p)=>[p,piState(p)]),sg=el("div","wk-sig"),chip=(cl,txt,p)=>{const x=button("wk-sg "+cl,txt);if(p)x.onclick=()=>piOpen(p.id);else x.disabled=true;sg.appendChild(x)};
  const nm=(a)=>a.length===1?a[0][0].name:a.length+" пр.";
  {const g=el("div","wk-asks");st.forEach(([p,s])=>s.asks.forEach((a)=>g.appendChild(piAskCard(p,a,true))));if(g.children.length)b.appendChild(g)}
  const qn=st.reduce((n,[,s])=>n+s.qs.length,0),qp=st.filter(([,s])=>s.qs.length);if(qn)chip("q","вопросы · "+qn+(qp.length===1?" · "+qp[0][0].name:""),qp.length===1?qp[0][0]:null);
  const cl=st.filter(([,s])=>s.turn==="cl");if(cl.length)chip("cl","ждём клиента · "+nm(cl),cl.length===1?cl[0][0]:null);
  const old=st.filter(([,s])=>s.stale);if(old.length)chip("old","подвис · "+nm(old)+(old.length===1?", "+old[0][1].days+" дн.":""),old.length===1?old[0][0]:null);
  const due=st.filter(([,s])=>s.due&&s.turn!=="done").sort((x,y)=>x[1].due<y[1].due?-1:1)[0];if(due)chip(due[1].due<td?"late":"","ближайшая сдача · "+due[0].name+", "+dm(due[1].due),due[0]);
  if(!ts.length&&!sg.children.length&&!b.querySelector(".pi-ask"))b.appendChild(el("div","wk-empty","Срочного нет: задач со сроком и взятых в работу нет."));
  if(sg.children.length)b.appendChild(sg);host.appendChild(b)}

/* ---------- панель справа: сначала то, что нужно от тебя, потом что ждём, потом ход работы ---------- */
function piOpen(id){UI.pinfo=id;UI.open=null;UI.pfull=null;UI.prow=null;render()}
function piClose(){UI.pinfo=null;UI.prow=null;render()}
function piPaint(){let d=document.getElementById("pinfo");if(UI.open)UI.pinfo=null;
  const p=UI.pinfo&&UI.view==="tasks"?piProj(UI.pinfo):null;document.body.classList.toggle("pinfo",!!p&&!UI.pfull);
  if(!p){if(d)d.remove();UI.pinfo=null;piFullPaint();return}
  const keep=piKeep(d),sc0=d?d.querySelector(".pe-sc").scrollTop:0;
  if(!d){d=el("aside");d.id="pinfo";d.setAttribute("aria-label","Проект");d.addEventListener("click",(e)=>e.stopPropagation());document.body.appendChild(d)}
  d.innerHTML="";const i=piOf(p)||{st:"",cols:PI_DEF(),rows:[],log:[]},c=piCount(i),s=piState(p),ts=piTasks(p),td=dayISO();
  const bar=el("div","pe-bar");bar.appendChild(el("span","pe-cr",(p.type==="работа"?"Работа":"Дела")+" › проект"));
  const fu=icoTxt(button("pe-ib pi-wide"),"list","Таблица",14);fu.title="Таблица на весь экран";fu.onclick=()=>{UI.pfull=p.id;render()};
  const x=button("pe-ib","✕");x.title="Закрыть (Esc)";x.setAttribute("aria-label","Закрыть");x.onclick=piClose;bar.append(fu,x);
  const sc=el("div","pe-sc");
  const h=el("h2","pe-ti",p.name);if(s)h.appendChild(piTurnChip(s));sc.appendChild(h);
  sc.appendChild(piField("textarea","st",i.st,"Где мы: одна-две фразы — что сделано и на чём стоим",(v)=>{const j=piOf(p,true);j.st=v;piTouch(j)}));
  {const by=el("div","pi-by"),dl=el("label","pi-due"),di=el("input");di.type="date";di.value=(s&&s.due)||"";di.dataset.fk="due";di.onkeydown=(e)=>e.stopPropagation();
    di.onchange=()=>{pushUndo();const j=piOf(p,true);if(di.value)j.due=di.value;else delete j.due;piTouch(j);save();render()};dl.append(document.createTextNode("сдача "),di);by.appendChild(dl);
    if(s&&s.due){const n=-piDays(s.due);by.appendChild(el("span",n<0?"late":"",n<0?"просрочено на "+(-n)+" дн.":n===0?"сегодня":"через "+n+" дн."))}
    if(i.at)by.appendChild(el("span",s&&s.stale?"late":"","обновил"+(i.by==="claude"?" Claude ":" ты ")+piWhen(i.at)));sc.appendChild(by)}
  const oa=s?s.asks:[];
  if(ts.length||oa.length||(s&&s.qs.length)){sc.appendChild(el("div","pi-lab me","Нужно от тебя · "+(ts.length+oa.length+(s?s.qs.length:0))));oa.forEach((a)=>sc.appendChild(piAskCard(p,a)));}
  if(ts.length||(s&&s.qs.length)){const bx=el("div","pi-box me");
    ts.slice(0,12).forEach((t)=>{const r=el("div","pi-task"),ck=button("ck");ck.setAttribute("aria-label","Отметить");ck.onclick=(e)=>{e.stopPropagation();complete(t,true)};
      const n=el("span",null,t.name);n.onclick=()=>{UI.pinfo=null;UI.open=t.id;render()};r.append(ck,n,el("small",t.due&&t.due<td?"late":"",dateLabel(t)));bx.appendChild(r)});
    (s?s.qs:[]).forEach((q)=>{const r=el("div","pi-task q");r.append(el("i",null,"?"),el("span",null,q.t),el("small",null,q.row));bx.appendChild(r)});sc.appendChild(bx)}
  if(s&&s.needs.length){sc.appendChild(el("div","pi-lab cl","Ждём от клиента · "+s.needs.length));const bx=el("div","pi-box cl");
    s.needs.forEach((n)=>{const r=el("div","pi-task w");r.append(el("i",null,"⚠"),el("span",null,n.t),el("small",null,n.row+(n.days>0?" · "+n.days+" дн.":"")));bx.appendChild(r)});sc.appendChild(bx)}
  if(piMessage(p)){const cb=button("pi-copy","Скопировать сообщение");cb.title=piMessage(p);cb.onclick=()=>piCopy(p,cb);sc.appendChild(cb)}
  {const an=piAsks(i).filter((a)=>a.ans);if(an.length){sc.appendChild(el("div","pi-lab","Отвечено · "+an.length));const bx=el("div","pi-box");
    an.forEach((a)=>{const r=el("div","pi-task ans");r.append(el("i",null,"✓"),el("span",null,a.t),el("b",null,a.ans+(a.note?" · "+a.note:"")));r.title="Нажми, чтобы ответить заново";r.onclick=()=>{pushUndo();["ans","note","ansAt","off","seen","to"].forEach((k)=>delete a[k]);save();render()};bx.appendChild(r)});sc.appendChild(bx);
    const cb=button("pi-copy pi-anscopy","Скопировать ответы для чата");cb.onclick=()=>{const m=piAnsText(p);if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(m).catch(()=>{});cb.textContent="Скопировано ✓ — вставь в чат проекта";setTimeout(()=>{cb.textContent="Скопировать ответы для чата"},2000)};sc.appendChild(cb)}}
  sc.appendChild(el("div","pi-lab","Ход работы"));
  if(c.all){const pr=el("div","pi-prog"),bar2=el("div","pjh-bar"),u=el("u");u.style.width=Math.round(100*c.done/c.all)+"%";bar2.appendChild(u);pr.append(el("span",null,"сдано "+c.done+" из "+c.all),bar2);sc.appendChild(pr)}
  const rowEl=(r)=>{const open=UI.prow===r.id,row=el("div","pi-row"+(r.s==="done"?" done":"")+(open?" open":""));row.dataset.rid=r.id;
    const hd=el("div","pi-rh");hd.appendChild(el("b",null,r.name));if(piHas(i,r,"need"))hd.appendChild(el("span","pi-m need","⚠"));if(piHas(i,r,"q"))hd.appendChild(el("span","pi-m q","?"));hd.appendChild(piChip(p,r));
    hd.onclick=()=>{UI.prow=open?null:r.id;render()};hd.oncontextmenu=(e)=>{e.preventDefault();piRowMenu(p,r,e.clientX,e.clientY)};row.appendChild(hd);
    if(open){const g=el("div","pi-rd");g.appendChild(piField("input","n:"+r.id,r.name,"Название",(v)=>{if(v.trim()){r.name=v.trim();piTouch(i,r)}}));
      i.cols.forEach((cl)=>{g.appendChild(el("small","pi-cl"+(cl.kind!=="text"?" "+cl.kind:""),cl.name));g.appendChild(piField("textarea","c:"+r.id+":"+cl.id,(r.c||{})[cl.id],"—",(v)=>{r.c=r.c||{};if(v.trim())r.c[cl.id]=v;else delete r.c[cl.id];piTouch(i,r)}))});
      const del=icoTxt(button("pi-del"),"trash","Удалить строку",13);del.onclick=()=>piDelRow(p,r);g.appendChild(del);row.appendChild(g)}
    sc.appendChild(row)};
  const dn=i.rows.filter((r)=>r.s==="done"),fold=dn.length>2&&!UI.pdone;
  i.rows.filter((r)=>r.s!=="done").forEach(rowEl);
  if(!i.rows.length)sc.appendChild(el("div","pi-empty","Пока пусто. Добавь этап сам или напиши в чате проекта: «подключи проект к LifeOS, инструкция в Documents/Projects/_LifeOS»."));
  sc.appendChild(piAddInput(p,"add"));
  if(dn.length>2){const fb=button("pi-fold",(fold?"▸":"▾")+" Сдано · "+dn.length);fb.onclick=()=>{UI.pdone=!UI.pdone;render()};sc.appendChild(fb)}
  if(!fold)dn.forEach(rowEl);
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
function piApply(p,o,at){const i=piOf(p,true);
  if(typeof o.status==="string")i.st=o.status.trim().slice(0,600);
  const colBy=(name)=>i.cols.find((c)=>c.name.toLowerCase()===String(name).trim().toLowerCase());
  if(Array.isArray(o.cols)){const nc=o.cols.map((x)=>typeof x==="string"?{name:x}:x||{}).filter((x)=>String(x.name||"").trim()).slice(0,12).map((x)=>{const old=colBy(x.name),kind=["need","q","text"].includes(x.kind)?x.kind:old?old.kind:"text";
      return old?Object.assign(old,{kind}):{id:"c-"+uid(),name:String(x.name).trim().slice(0,40),kind}});if(nc.length)i.cols=nc}
  (Array.isArray(o.remove)?o.remove:[]).forEach((ref)=>{const s=String(ref).toLowerCase();const r=i.rows.find((x)=>x.id===String(ref)||x.name.toLowerCase()===s);if(r){i.rows=i.rows.filter((x)=>x!==r);piLog(i,"убрано: "+r.name,"claude")}});
  (Array.isArray(o.rows)?o.rows:[]).slice(0,300).forEach((x)=>{if(!x)return;const nm=String(x.name||"").trim().slice(0,120);
    let r=i.rows.find((y)=>x.id&&y.id===String(x.id))||(nm&&i.rows.find((y)=>y.name.toLowerCase()===nm.toLowerCase()));
    if(!r){if(!nm)return;r={id:String(x.id||"r-"+uid()),name:nm,s:"todo",c:{},up:dayISO()};i.rows.push(r)}else if(nm)r.name=nm;
    const s=piStKey(x.status);if(s&&s!==r.s){if(r.s||x.status)piLog(i,r.name+" → "+PI_ST[s],"claude");r.s=s}
    delete r.mv;piAsks(i).forEach((a)=>{if(a.row===r.id&&a.ans)a.seen=1});   /* чат прислал новое по этапу: ответ прочитан, колонка снова считается сама */
    if(x.cells&&typeof x.cells==="object")Object.entries(x.cells).forEach(([k,v])=>{let cl=i.cols.find((c)=>c.id===k)||colBy(k);
      if(!cl){if(i.cols.length>=12)return;cl={id:"c-"+uid(),name:String(k).slice(0,40),kind:"text"};i.cols.push(cl)}
      r.c=r.c||{};const t=v==null?"":String(v).trim().slice(0,400);if(t)r.c[cl.id]=t;else delete r.c[cl.id]});
    r.up=dayISO()});
  piAsks(i).forEach((a)=>{if(a.ans&&!a.row&&(at||NOW())>(a.ansAt||0))a.seen=1});
  if(Array.isArray(o.asks)){i.asks=piAsks(i);o.asks.slice(0,30).forEach((x)=>{if(!x)return;const id=String(x.id||""),t=String(x.text||"").trim().slice(0,300);
      let a=i.asks.find((y)=>(id&&y.id===id)||(t&&y.t===t));
      if(x.remove){if(a)i.asks=i.asks.filter((y)=>y!==a);return}
      if(!t)return;const opts=Array.isArray(x.options)?x.options.map((v)=>String(v).trim().slice(0,40)).filter(Boolean).slice(0,6):[];
      if(!a){a={id:id||"a-"+uid(),t,opts,at:NOW()};i.asks.push(a);piLog(i,"вопрос: "+t.slice(0,80),"claude")}
      else{if(a.t!==t){["ans","note","ansAt","off","seen","to"].forEach((k)=>delete a[k]);const r0=wkAskRow(i,a);if(r0)delete r0.mv}a.t=t;if(x.options!==undefined)a.opts=opts}
      const fl=x.files!==undefined?x.files:x.file;if(fl!==undefined){const f=piFiles(fl);if(f.length)a.files=f;else delete a.files}
      if(x.chat!==undefined){const c=piChatUrl(x.chat);if(c)a.chat=c;else delete a.chat}
      /* 16.12 (п. 127): этап вопроса и куда ведёт каждый ответ */
      if(x.row!==undefined){const k=String(x.row||"").trim().toLowerCase(),r=k&&i.rows.find((y)=>y.id.toLowerCase()===k||y.name.toLowerCase()===k);if(r){if(a.row!==r.id&&!a.ans)delete r.mv;a.row=r.id}else delete a.row}
      if(x.then!==undefined){const m={};Object.entries(x.then&&typeof x.then==="object"?x.then:{}).slice(0,6).forEach(([k,v])=>{const s=piStKey(v);if(s)m[String(k).trim().slice(0,40)]=s});if(Object.keys(m).length)a.then=m;else delete a.then}
      if(x.seen&&a.ans)a.seen=1});
    if(i.asks.length>30)i.asks=i.asks.slice(-30)}
  if(typeof o.due==="string"){if(/^\d{4}-\d\d-\d\d$/.test(o.due))i.due=o.due;else delete i.due}
  if(o.chat!==undefined){const c=piChatUrl(o.chat);if(c)i.chat=c;else delete i.chat}
  if(typeof o.log==="string"&&o.log.trim())piLog(i,o.log.trim(),"claude");
  i.at=NOW();i.by="claude"}
/* витрина для чатов: как выглядит таблица сейчас (с правками Дмитрия) */
function piView(p){const i=p.info;if(!i)return undefined;
  return {status:i.st||"",updatedAt:i.at||0,...(i.due?{due:i.due}:{}),...(i.chat?{chat:i.chat}:{}),...(piAsks(i).length?{asks:piAsks(i).map((a)=>({id:a.id,text:a.t,options:a.opts&&a.opts.length?a.opts:PI_OPTS,...(a.files?{files:a.files}:{}),...(a.row?{row:a.row}:{}),...(a.then?{then:a.then}:{}),...(a.ans?{answer:a.ans,...(a.note?{note:a.note}:{}),answeredAt:a.ansAt}:{})}))}:{}),cols:i.cols.map((c)=>({name:c.name,kind:c.kind})),
    rows:i.rows.slice(0,300).map((r)=>{const c={};i.cols.forEach((cl)=>{const v=piCell(r,cl);if(v)c[cl.name]=v});return {id:r.id,name:r.name,status:r.s||"todo",board:wkRowCol(i,r),cells:c,up:r.up||""}})}}
