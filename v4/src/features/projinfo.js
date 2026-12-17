/* ---------- 14.12 (OPEN п. 104, макет mockups/project-page-v1.png) · страница проекта ----------
   На канбане проект — по-прежнему колонка с задачами; «ⓘ» в шапке колонки открывает панель справа (как у задачи),
   «Развернуть» — таблицу на весь экран. Данные — p.info:
     {st — «где мы», brief — тезисы для окошка «i» {done,now,wait,next}, at, by ("claude" | "me"), cols [{id,name,kind:"need"|"q"|"text"}], rows [{id,name,s,c:{колонка:текст},up}], log [{at,t,by}]}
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
  const turn=tasks.length||qs.length?"me":needs.length?"cl":c.all&&c.done===c.all?"done":"ai",days=i.at?piDays(dayOf(i.at)):0;
  return {i,c,tasks,qs,needs,turn,days,stale:turn!=="done"&&days>PI_STALE,due:/^\d{4}-\d\d-\d\d$/.test(i.due||"")?i.due:""}}
/* 17.12 (OPEN п. 133) · вопрос чата = обычная задача «Посмотреть…»: без таймера, со ссылками «Показать в Finder» и «Открыть чат».
   Кнопок-ответов нет: отвечаешь прямо в чате, задачу отмечаешь кружком. Вопросы (i.asks) из чатов со старой инструкцией превращаются в задачи здесь */
const piAsks=(i)=>Array.isArray(i&&i.asks)?i.asks:[];
const askTaskId=(p,a)=>"ask-"+p.id+"-"+a.id;
function asksToTasks(){let ch=false;(S.projects||[]).forEach((p)=>{piAsks(p.info).forEach((a)=>{if(a.ans||a.tk===a.t)return;
    const id=askTaskId(p,a);let t=byId(id);a.tk=a.t;ch=true;
    if(t){t.name=a.t;if(t.done)reopen(t)}
    else{t=task({id,name:a.t,min:0},{type:p.type==="работа"?"работа":"дела",project:p.id,status:p.type==="работа"?"todo":"",where:p.type==="работа"?"":"today",ord:S.tasks.length});t.look=1;S.tasks.push(t)}
    if(a.files)t.files=a.files.slice();if(a.chat)t.chat=a.chat})});return ch}
/* 15.12 (п. 124) · «где посмотреть»: файлы вопроса — в Finder (помощник tools/finder-helper, ссылка lifeos-finder://), чат — в приложении Claude */
const piChatUrl=(v)=>{const m=/^(?:claude:\/\/claude\.ai\/epitaxy\/)?(local_[\w-]{8,80})$/.exec(String(v||"").trim());return m?"claude://claude.ai/epitaxy/"+m[1]:""};
const piFiles=(v)=>(Array.isArray(v)?v:[v]).map((x)=>String(x||"").trim()).filter((x)=>/^(\/|~\/)/.test(x)&&x.length<=600).slice(0,10);
/* задача «посмотреть»: таймера нет, пока сам не поставишь время */
const isLook=(t)=>!!(t.look||(t.files&&t.files.length))&&!t.min&&!t.tm&&!t.done;
const lookable=(t)=>!!(t.look||t.chat||(t.files&&t.files.length));
function lookLinks(t){if(!lookable(t)||t.done)return null;const p=t.project&&piProj(t.project),fs=t.files||[],ch=t.chat||(p&&p.info&&p.info.chat)||"";if(!fs.length&&!ch)return null;
  const r=el("div","look-l"),mk=(href,ic,txt,tip,n)=>{const l=el("a");l.href=href;l.title=tip;l.draggable=false;l.setAttribute("aria-label",txt);l.innerHTML=ico(ic,14);if(n>1)l.appendChild(el("b",null,String(n)));l.onclick=(e)=>e.stopPropagation();l.onpointerdown=(e)=>e.stopPropagation();r.appendChild(l)};
  if(fs.length)mk("lifeos-finder://show?"+fs.map((f)=>"p="+encodeURIComponent(f)).join("&"),"folder","Показать в Finder"+(fs.length>1?" · "+fs.length:""),"Показать в Finder:\n"+fs.map((f)=>f.split("/").pop()).join("\n"),fs.length);
  if(ch)mk(ch,"chat","Открыть чат","Открыть чат проекта в приложении Claude");return r}
const piTurnChip=(s)=>el("span","pj-turn "+s.turn,PI_TURN[s.turn]);
/* 17.12 (п. 138): описания в колонке нет — значок «i» у названия, при наведении окошко с тезисами, по нажатию панель проекта.
   Тезисы i.brief {done,now,wait,next} пишет чат; пока их нет — собираем из этапов, а без этапов — первая фраза «где мы» */
const PI_BR=[["done","Сделано"],["now","Сейчас"],["wait","Ждём"],["next","Дальше"]];
const piCut=(v,n)=>{const t=String(v||"").trim();return t.length>n?t.slice(0,n-1).trimEnd()+"…":t};
const piMore=(L)=>L.length?piCut(L[0],80)+(L.length>1?" · ещё "+(L.length-1):""):"";
function piBrief(p){const s=piState(p);if(!s)return [];const b=s.i.brief;if(b)return PI_BR.filter(([k])=>b[k]).map(([k,n])=>[k,n,b[k]]);
  const R=s.i.rows,by=(k)=>R.filter((r)=>r.s===k).map((r)=>r.name),rv=by("review");
  const dn=R.filter((r)=>r.s==="done").sort((a,c)=>String(c.up||"").localeCompare(String(a.up||""))).map((r)=>r.name);
  const v={done:piMore(dn),now:piMore(by("work"))||(rv.length?"на согласовании: "+piMore(rv):""),wait:piMore(s.needs.map((n)=>n.t))||piMore(by("wait")),next:piMore(by("todo"))};
  const L=PI_BR.filter(([k])=>v[k]).map(([k,n])=>[k,n,v[k]]);if(L.length)return L;
  const f=(/^.+?[.!?](?=\s+[А-ЯЁA-Z]|$)/s.exec(s.i.st||"")||[s.i.st])[0];return f?[["now","Сейчас",piCut(f,110)]]:[]}
const dayWord=(n)=>n%10===1&&n%100!==11?"день":n%10>=2&&n%10<=4&&(n%100<10||n%100>20)?"дня":"дней";
let PIT={t:0,el:null};
function piTipHide(){clearTimeout(PIT.t);if(PIT.el)PIT.el.remove();PIT.el=null}
function piTipShow(p,a){piTipHide();const s=piState(p),L=piBrief(p);if(!s||!a.isConnected||UI.pinfo===p.id)return;
  const d=el("div");d.id="pitip";d.setAttribute("role","tooltip");const hd=el("div","pt-h");hd.appendChild(el("b",null,p.name));
  if(s.due){const n=-piDays(s.due);hd.appendChild(el("span",n<0?"late":"","сдача "+dm(s.due)+" · "+(n<0?"прошла":n===0?"сегодня":n===1?"завтра":n+" "+dayWord(n))))}d.appendChild(hd);
  L.forEach(([k,n,t])=>{const r=el("div","pt-r "+k);r.append(el("span",null,n),el("span",null,t));d.appendChild(r)});
  const f=el("div","pt-f");f.append(el("span",null,s.i.at?"обновлено "+piWhen(s.i.at):""),el("span",null,"нажми: вся страница"));d.appendChild(f);
  d.onclick=()=>{piTipHide();piOpen(p.id)};d.onmouseenter=()=>clearTimeout(PIT.t);d.onmouseleave=piTipLater;document.body.appendChild(d);PIT.el=d;
  const r=a.getBoundingClientRect(),w=d.offsetWidth,h=d.offsetHeight;d.style.left=Math.max(8,Math.min(r.left-24,innerWidth-w-8))+"px";d.style.top=(r.bottom+8+h>innerHeight-8&&r.top-h-8>8?r.top-h-8:r.bottom+8)+"px"}
function piTipLater(){clearTimeout(PIT.t);PIT.t=setTimeout(piTipHide,160)}
addEventListener("scroll",piTipHide,true);
function piColHead(h,ib,k,folded){const p=piProj(k),s=p&&piState(p);if(!s||folded||!(piBrief(p).length||s.due))return;
  ib.classList.add("has");ib.removeAttribute("title");const tg=h.querySelector(".tag");if(tg)tg.after(ib);
  const show=(ms)=>{clearTimeout(PIT.t);PIT.t=setTimeout(()=>piTipShow(p,ib),ms)};
  ib.onmouseenter=()=>show(120);ib.onmouseleave=piTipLater;ib.onfocus=()=>{if(ib.matches(":focus-visible"))show(0)};ib.onblur=piTipLater;
  if(s.due&&-piDays(s.due)<=7){const d=el("span","pjh-d"+(s.due<dayISO()?" late":""),dm(s.due));d.title="Срок сдачи";ib.after(d)}}
/* проекты без открытых задач — одной строкой под доской; «показать» ставит их колонками (чтобы бросить туда задачу) */
const wkBusy=(p)=>piTasks(p).length>0;
function wkIdle(host,ps){if(!ps.length)return;const b=el("div","wk-idle");b.appendChild(el("span",null,"Без задач:"));
  ps.forEach((p)=>{const x=button("wk-ip",p.name);x.dataset.p=p.id;x.title="Открыть проект";x.onclick=()=>piOpen(p.id);b.appendChild(x)});
  const s=button("wk-ip wk-all",UI.wkAll?"скрыть колонки":"показать колонками");s.onclick=()=>{UI.wkAll=!UI.wkAll;render()};b.appendChild(s);host.appendChild(b)}

/* ---------- панель справа: сначала то, что нужно от тебя, потом что ждём, потом ход работы ---------- */
function piOpen(id){UI.pinfo=id;UI.open=null;UI.pfull=null;UI.prow=null;render()}
function piClose(){UI.pinfo=null;UI.prow=null;render()}
function piPaint(){piTipHide();let d=document.getElementById("pinfo");if(UI.open)UI.pinfo=null;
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
  sc.appendChild(piField("textarea","st",i.st,"Где мы: одна-две фразы — что сделано и на чём стоим",(v)=>{const j=piOf(p,true);j.st=v;delete j.brief;piTouch(j)}));
  {const by=el("div","pi-by"),dl=el("label","pi-due"),di=el("input");di.type="date";di.value=(s&&s.due)||"";di.dataset.fk="due";di.onkeydown=(e)=>e.stopPropagation();
    di.onchange=()=>{pushUndo();const j=piOf(p,true);if(di.value)j.due=di.value;else delete j.due;piTouch(j);save();render()};dl.append(document.createTextNode("сдача "),di);by.appendChild(dl);
    if(s&&s.due){const n=-piDays(s.due);by.appendChild(el("span",n<0?"late":"",n<0?"просрочено на "+(-n)+" дн.":n===0?"сегодня":"через "+n+" дн."))}
    if(i.at)by.appendChild(el("span",s&&s.stale?"late":"","обновил"+(i.by==="claude"?" Claude ":" ты ")+piWhen(i.at)));sc.appendChild(by)}
  if(ts.length||(s&&s.qs.length)){sc.appendChild(el("div","pi-lab me","Нужно от тебя · "+(ts.length+(s?s.qs.length:0))));const bx=el("div","pi-box me");
    ts.slice(0,12).forEach((t)=>{const r=el("div","pi-task"),ck=button("ck");ck.setAttribute("aria-label","Отметить");ck.onclick=(e)=>{e.stopPropagation();complete(t,true)};
      const n=el("span",null,t.name);n.onclick=()=>{UI.pinfo=null;UI.open=t.id;render()};r.append(ck,n,el("small",t.due&&t.due<td?"late":"",dateLabel(t)));bx.appendChild(r);const l=lookLinks(t);if(l)bx.appendChild(l)});
    (s?s.qs:[]).forEach((q)=>{const r=el("div","pi-task q");r.append(el("i",null,"?"),el("span",null,q.t),el("small",null,q.row));bx.appendChild(r)});sc.appendChild(bx)}
  if(s&&s.needs.length){sc.appendChild(el("div","pi-lab cl","Ждём от клиента · "+s.needs.length));const bx=el("div","pi-box cl");
    s.needs.forEach((n)=>{const r=el("div","pi-task w");r.append(el("i",null,"⚠"),el("span",null,n.t),el("small",null,n.row+(n.days>0?" · "+n.days+" дн.":"")));bx.appendChild(r)});sc.appendChild(bx)}
  if(piMessage(p)){const cb=button("pi-copy","Скопировать сообщение");cb.title=piMessage(p);cb.onclick=()=>piCopy(p,cb);sc.appendChild(cb)}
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
/* 17.12 (п. 133): клик по пустому месту закрывает панель проекта; карточки, кнопки, меню и другая колонка работают как обычно */
document.addEventListener("click",(e)=>{if(!UI.pinfo||UI.pfull||swallow||!e.target.isConnected||!document.getElementById("pinfo"))return;
  if(e.target.closest("#pinfo,#pifull,#peek,#rail,.pop,.npop,.toast,.card,.kblk,.pjh,button,input,textarea,select,a,label"))return;piClose()});
document.addEventListener("keydown",(e)=>{if(e.key!=="Escape"||!(UI.pfull||UI.pinfo)||document.querySelector(".pop"))return;
  const tg=e.target;if(tg&&(tg.tagName==="INPUT"||tg.tagName==="TEXTAREA"))return;e.preventDefault();if(UI.pfull)UI.pfull=null;else UI.pinfo=null;render()});

/* ---------- из чата проекта: op proj (INTEGRATION.md п. 6.3) ---------- */
function piFind(o){const ref=String(o.project||"").trim();if(!ref)return null;
  let p=planProjFind(ref,"работа")||planProjFind(ref,"дела");if(p||!o.create)return p;
  const cols=["blue","orange","violet","green","yellow","gray"];p={id:"p-"+uid(),name:ref.slice(0,40),color:cols[(S.projects||[]).length%cols.length],type:o.type==="дела"?"дела":"работа"};
  (S.projects=S.projects||[]).push(p);logA("проект из чата проекта: "+p.name);return p}
function piApply(p,o){const i=piOf(p,true);
  if(typeof o.status==="string"){const v=o.status.trim().slice(0,600);if(v!==i.st)delete i.brief;i.st=v}   /* «где мы» новое, тезисов не прислали — старые не показываем */
  if(o.brief!==undefined){const b={};PI_BR.forEach(([k])=>{const v=o.brief&&typeof o.brief==="object"?piCut(o.brief[k],90):"";if(v)b[k]=v});if(Object.keys(b).length)i.brief=b;else delete i.brief}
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
  if(Array.isArray(o.asks)){i.asks=piAsks(i);o.asks.slice(0,30).forEach((x)=>{if(!x)return;const id=String(x.id||""),t=String(x.text||"").trim().slice(0,300);
      let a=i.asks.find((y)=>(id&&y.id===id)||(t&&y.t===t));
      if(x.remove){if(a){i.asks=i.asks.filter((y)=>y!==a);const t=byId(askTaskId(p,a));if(t&&!t.done&&!(t.tm&&t.tm.run))S.tasks=S.tasks.filter((y)=>y!==t)}return}
      if(!t)return;const opts=Array.isArray(x.options)?x.options.map((v)=>String(v).trim().slice(0,40)).filter(Boolean).slice(0,6):[];
      if(!a){a={id:id||"a-"+uid(),t,opts,at:NOW()};i.asks.push(a);piLog(i,"вопрос: "+t.slice(0,80),"claude")}
      else{if(a.t!==t){delete a.ans;delete a.note;delete a.ansAt}a.t=t;if(x.options!==undefined)a.opts=opts}
      const fl=x.files!==undefined?x.files:x.file;if(fl!==undefined){const f=piFiles(fl);if(f.length)a.files=f;else delete a.files;const t=byId(askTaskId(p,a));if(t){if(f.length)t.files=f.slice();else delete t.files}}
      if(x.chat!==undefined){const c=piChatUrl(x.chat);if(c)a.chat=c;else delete a.chat}});
    if(i.asks.length>30)i.asks=i.asks.slice(-30)}
  if(typeof o.due==="string"){if(/^\d{4}-\d\d-\d\d$/.test(o.due))i.due=o.due;else delete i.due}
  if(o.chat!==undefined){const c=piChatUrl(o.chat);if(c)i.chat=c;else delete i.chat}
  if(typeof o.log==="string"&&o.log.trim())piLog(i,o.log.trim(),"claude");
  i.at=NOW();i.by="claude";asksToTasks()}
/* витрина для чатов: как выглядит таблица сейчас (с правками Дмитрия) */
function piView(p){const i=p.info;if(!i)return undefined;
  return {status:i.st||"",...(i.brief?{brief:{...i.brief}}:{}),updatedAt:i.at||0,...(i.due?{due:i.due}:{}),...(i.chat?{chat:i.chat}:{}),...(piAsks(i).length?{asks:piAsks(i).map((a)=>({id:a.id,text:a.t,...(a.tk?{task:askTaskId(p,a)}:{}),...(a.files?{files:a.files}:{}),...(a.ans?{answer:a.ans,...(a.note?{note:a.note}:{}),answeredAt:a.ansAt}:{})}))}:{}),cols:i.cols.map((c)=>({name:c.name,kind:c.kind})),
    rows:i.rows.slice(0,300).map((r)=>{const c={};i.cols.forEach((cl)=>{const v=piCell(r,cl);if(v)c[cl.name]=v});return {id:r.id,name:r.name,status:r.s||"todo",cells:c,up:r.up||""}})}}
