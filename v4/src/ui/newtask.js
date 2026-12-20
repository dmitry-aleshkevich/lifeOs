/* ---------- единственное место, где рождается задача ---------- */
function makeTask(f,ctx,at){
  const name=String(f.name||"").trim();if(!name)return null;
  pushUndo();
  const t=task(Object.assign({},f,{name}),Object.assign({type:UI.sys,ord:S.tasks.length},ctx));
  qkRule(t,f);if(at==="top")S.tasks.unshift(t);else if(typeof at==="number")S.tasks.splice(at,0,t);else S.tasks.push(t);
  logA("создана "+nmq(t));save();return t}
/* ---------- быстрый ввод новой задачи ---------- */
UI.qa={top:{txt:"",dur:0},bottom:{txt:"",dur:0}};
const PARTS=[["m","Утро","08:00"],["d","День","13:00"],["e","Вечер","19:00"]];
const partT=(k)=>{const d=PARTS.find((x)=>x[0]===k)[2];return (typeof S!=="undefined"&&S&&S.parts&&/^\d\d:\d\d$/.test(S.parts[k]||""))?S.parts[k]:d};
/* время текстом: «завтра в 9», «в пт 18:00», «через 2 часа» → {rest,at,due}; ничего не нашли — at/due пустые.
   20.12 (п. 149): «до 18:00», «не позже 16» → till (успеть до); «ровно в 16:30» → fix */
const WDAY={"пн":1,"вт":2,"ср":3,"чт":4,"пт":5,"сб":6,"вс":0,"понедельник":1,"вторник":2,"среда":3,"среду":3,"четверг":4,"пятница":5,"пятницу":5,"суббота":6,"субботу":6,"воскресенье":0};
function parseWhen(txt){
  let s=" "+String(txt||"")+" ",at="",due="",till="",fix=false,min=0;const pad=pad2,plusDays=(n)=>addDays(dayOf(NOW()),n);
  s=s.replace(/\s(?:через)\s+(\d+)\s*(минуты|минуту|минут|мин|м|часов|часа|час|ч)(?=\s)/i,(m,n,u)=>{
    const d=new Date(NOW()+(+n)*(/^ч/i.test(u)?60:1)*6e4);at=pad(d.getHours())+":"+pad(d.getMinutes());due=dayOf(d.getTime());return " "});
  s=s.replace(/\s(послезавтра|завтра|сегодня)(?=\s)/i,(m,w)=>{due=plusDays({"сегодня":0,"завтра":1,"послезавтра":2}[w.toLowerCase()]);return " "});
  s=s.replace(/\sв\s+(понедельник|вторник|среду|среда|четверг|пятницу|пятница|субботу|суббота|воскресенье|пн|вт|ср|чт|пт|сб|вс)(?=\s)/i,(m,w)=>{
    const cur=fromISO(dayOf(NOW())).getDay();due=plusDays(((WDAY[w.toLowerCase()]-cur+7)%7)||7);return " "});
  s=s.replace(/\s(утром|днем|днём|вечером)(?=\s)/i,(m,w)=>{if(!at)at=partT({"утром":"m","днем":"d","днём":"d","вечером":"e"}[w.toLowerCase()]);return " "});
  const hm=(h,mi,ap)=>{let H=+h;const M=mi?+mi:0;if(H>23||M>59)return "";
    if(ap){ap=ap.toLowerCase();if((ap==="вечера"||ap==="дня")&&H<12)H+=12;else if(ap==="ночи"&&H===12)H=0}return pad(H)+":"+pad(M)},dead=(m,h,mi,ap)=>{const v=hm(h,mi,ap);if(!v)return m;till=v;return " "};
  s=s.replace(/\sс\s+(\d{1,2})(?:[:.](\d{2}))?\s+до\s+(\d{1,2})(?:[:.](\d{2}))?(?=\s)/i,(m,h,mi,h2,m2)=>{const a=hm(h,mi),z=hm(h2,m2),d=a&&z?(hmOf(z)-hmOf(a)+1440)%1440:0;if(!d)return m;at=a;min=d;return " "});
  s=s.replace(/\s(?:успеть\s+до|до|к|не\s+позже|не\s+позднее)\s+(\d{1,2})[:.](\d{2})()(?=\s)/i,dead);
  if(!till)s=s.replace(/\s(?:успеть\s+до|до|не\s+позже|не\s+позднее)\s+(\d{1,2})()\s+(утра|вечера|дня|ночи)(?=\s)/i,dead);
  if(!till)s=s.replace(/\s(?:успеть\s+до|до|не\s+позже|не\s+позднее)\s+(\d{1,2})()(?:\s*(утра|вечера|дня|ночи|часов))?(?=\s*$|\s+[#\d])/i,dead);
  s=s.replace(/\sровно(?=\s+(?:в\s+)?\d{1,2}(?:[:.]\d{2})?(?=\s*$|\s+[#\d]|\s))/i,()=>{fix=true;return " "});
  s=s.replace(/\sв\s+(\d{1,2})(?:[:.](\d{2}))?(?:\s*(утра|вечера|дня|ночи))?(?=\s*$|\s+[#\d])/i,(m,h,mi,ap)=>{const v=hm(h,mi,ap);if(!v)return m;at=v;return " "});
  /* 21.12: «после 15:00», «не раньше 3 дня» — «не раньше» (время начала без «ровно»); слово в названии не остаётся */
  const from=(m,h,mi,ap)=>{const v=hm(h,mi,ap);if(!v)return m;at=v;return " "};
  if(!at)s=s.replace(/\s(?:после|не\s+раньше)\s+(\d{1,2})[:.](\d{2})()(?=\s)/i,from);
  if(!at)s=s.replace(/\s(?:после|не\s+раньше)\s+(\d{1,2})()(?:\s*(утра|вечера|дня|ночи))?(?=\s*$|\s+[#\d])/i,from);
  return {rest:s.replace(/\s+/g," ").trim(),at,due,till,fix,min}}
/* правило из быстрого ввода — задаче */
const qkRule=(t,q)=>{if(q.till)t.till=q.till;if(q.fix&&q.at)t.fix=true;return t};
 function parseQuick(txt){
  const w=parseWhen(txt);let name=w.rest,at=w.at,min=w.min,pid="";
  name=name.replace(/(^|\s)(\d{1,2}):(\d{2})(?=\s|$)/,(m,a,h,mi)=>{at=String(h).padStart(2,"0")+":"+mi;return a});
  /* длительность: «2 часа», «1 час 30 минут», «10 мин»; «в 10 часов» — это не длительность */
  [[/(^|\s)(в\s+)?(\d+)\s*(часов|часа|час|ч|h)(?=[\s,.!?)]|$)/i,60],[/(^|\s)(в\s+)?(\d+)\s*(минуты|минуту|минута|минут|мин|м|m)(?=[\s,.!?)]|$)/i,1]].forEach(([re,k])=>{
    name=name.replace(re,(m,a,v,n)=>{if(v)return m;min+=(+n)*k;return a})});
  name=name.replace(/(^|\s)#(\S+)/,(m,a,w)=>{const pj=S.projects.find((x)=>x.type===UI.sys&&x.name.toLowerCase().startsWith(w.toLowerCase()));if(pj)pid=pj.id;return pj?a:m});
  return {name:name.replace(/\s+/g," ").trim(),at,min,pid,due:w.due,till:w.till,fix:w.fix&&!!at}}
function addQuick(pos,start){
  const st=UI.qa[pos],q=parseQuick(st.txt);if(!q.name)return null;
  const ln=HOME_DAY(),t=makeTask({name:q.name,at:q.at,min:q.min||st.dur||0,project:q.pid,till:q.till,fix:q.fix},
    ln?zpNew(q,start):{where:UI.sys==="дела"?"today":"",status:UI.sys==="работа"?"todo":""},pos==="top"?"top":undefined);
  if(q.due){dueSync(t,q.due);if(ln&&t.type==="работа")t.status="todo"}
  if(ln&&!start&&zpWhere(t)==="today")note("«"+t.name+"» — сегодня, в ленте дня");
  st.txt="";st.dur=0;UI.qaFocus=pos;save();
  if(start)startT(t);
  render();
  if(fOn())note("Добавлено вне фокуса. ПКМ на «Фокус» → «Обновить набор».");
  return t}
function scenMatch(txt){const q=String(txt||"").trim().toLowerCase();if(q.length<2||!S)return [];scenInit();const out=[];
  S.scen.filter((sc)=>sc.kind==="custom").forEach((sc)=>{const nm=sc.name.replace(/[^\p{L}\p{N} ]/gu,"").trim().toLowerCase();if(!nm.startsWith(q))return;
    sc.versions.forEach((ver)=>{const n=scenTasks(sc,ver).length;if(n)out.push({sc,ver,n,min:scenSum(sc,ver)})})});return out}
function qaBox(pos){
  const st=UI.qa[pos],w=el("div","qa");w.dataset.pos=pos;
  const inp=el("input");inp.type="text";inp.placeholder=HOME_DAY()?"Новое дело в запас. Понимает «завтра», «в пятницу в 15:00»":typeof window.lifeosAiPlan==="function"?"Новая задача или спроси ассистента":"Новая задача";inp.value=st.txt;inp.setAttribute("enterkeyhint","done");
  const sug=el("div","qsug");sug.hidden=true;let ms=[],mi=0,off=false;
  const drawSug=()=>{sug.innerHTML="";ms=off?[]:scenMatch(inp.value);if(mi>=ms.length)mi=0;sug.hidden=!ms.length;
    ms.forEach((m,i)=>{const r=el("div","qs"+(i===mi?" on":""));r.dataset.sid=m.sc.id;r.dataset.ver=m.ver.id;
      r.appendChild(el("span",null,"Сценарий «"+m.sc.name+"»"+(m.sc.versions.length>1?" · "+m.ver.name:"")));r.appendChild(el("small",null,m.n+" · "+fmtMin(m.min)));
      r.onpointerdown=(e)=>{e.preventDefault();useSug(m)};sug.appendChild(r)})};
  const useSug=(m)=>{st.txt="";inp.value="";UI.qaFocus=pos;scenApply(m.sc,m.ver)};
  inp.oninput=()=>{st.txt=inp.value;off=false;drawSug()};
  inp.onkeydown=(e)=>{
    if(ms.length&&(e.key==="ArrowDown"||e.key==="ArrowUp")){e.preventDefault();mi=(mi+(e.key==="ArrowDown"?1:ms.length-1))%ms.length;drawSug();return}
    if(ms.length&&e.key==="Escape"){e.stopPropagation();off=true;drawSug();return}
    if(e.key==="Enter"){if(ms.length&&!(e.ctrlKey||e.metaKey))useSug(ms[mi]);
      else if(aiWants(inp.value)){const q=inp.value.trim();st.txt="";inp.value="";aiRun(q)}   /* 10.12: ассистент в поле */
      else addQuick(pos,false)}};
  inp.onblur=()=>setTimeout(()=>{sug.hidden=true},150);inp.onfocus=()=>drawSug();
  const pl=button("mins qp","");pl.title="Создать и запустить. ПКМ — длительность";
  const paint=()=>{pl.innerHTML=ico("play",12)+(st.dur?" "+st.dur:"")};paint();
  pl.onclick=()=>{if(!st.txt.trim()){inp.focus();return}addQuick(pos,true)};
  onMenu(pl,(x,y)=>{
    const pick=(m)=>{st.dur=m;paint();if(inp.value.trim()){st.txt=inp.value;addQuick(pos,false)}};
    const it=[5,10,15,25,30,45,60].map((m)=>[(st.dur===m?"✓ ":"    ")+m+" мин",()=>pick(m)]);
    it.push("-",["Своё число…",()=>{const v=parseInt(prompt("Минут:","20"),10);if(v>0)pick(v)}],["Без времени (секундомер)",()=>pick(0)]);
    popup(x,y,it)});
  const mic=button("qmic","");mic.innerHTML='<svg class="bi" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';mic.title="Ассистент голосом: что изменилось, что сделано, вопрос";mic.setAttribute("aria-label",mic.title);mic.onclick=aiVoice;
  w.append(inp);if(typeof window.lifeosAiPlan==="function")w.append(mic);w.append(pl,sug);return w}   /* микрофон — только в облачной версии */

function card(t,opt={}){
  const li=cardBase(t,opt);if(!opt.rail)li.classList.add("cg");if(waitOn(t))li.classList.add("wt");   /* 17.12 (п. 137): слева цвет проекта, справа цвет состояния */
  const nm=li.querySelector(".nm");if(nm)nm.onclick=(e)=>{if(e.metaKey||e.ctrlKey||e.shiftKey||SEL.size||(opt.rail&&UI.ropen!==t.id))return;e.stopPropagation();editName(nm,t)};
  if(SEL.has(t.id))li.classList.add("sel");
  li.addEventListener("click",(e)=>{if(e.target.closest("button,input,textarea,.panel"))return;
    LASTT=t.name;if(e.shiftKey&&SEL.size){rangeSel(t);return}if(e.metaKey||e.ctrlKey||e.shiftKey||SEL.size){toggleSel(t);return}if(opt.rail){UI.ropen=UI.ropen===t.id?null:t.id}else UI.open=UI.open===t.id?null:t.id;UI.sub=null;UI.dt=null;render()});
  li.dataset.cid=t.id;if(t.link)li.dataset.sub="1";
  {const pj=t.project&&S.projects.find((x)=>x.id===t.project);if(pj)li.style.setProperty("--pjc","var(--pc-"+(pj.color||"gray")+")")}   /* 11.12: цвет проекта — край карточки на канбане */
  if(!opt.noAt){
    const kidList=t.link?[]:kidsOf(t);
    [["post","pl-bot",t.link?"Добавить шаг после этого":"Добавить подзадачу"]].forEach(([rel,cls,tt])=>{
      if(t.link)return;   /* у шага нет своего плюса: шаги добавляются стрелкой между ними и «＋ Шаг» в конце */
      const has=kidList.some((k2)=>(k2.rel==="pre")===(rel==="pre")),key=rel+":"+t.id;if(t.done&&!has)return;
      if(has)return;   /* 4.0: свернуть — значок ▴/▾ в строке задачи, вставить шаг — «+» на стрелке между карточками */
      const b=button("plus "+cls+(has?" arr":""),has?((rel==="pre")===FOLD.has(key)?"⌃":"⌄"):"+");
      b.title=has?(FOLD.has(key)?"Показать":"Скрыть")+(rel==="pre"?" предзадачи":" подзадачи"):tt;b.setAttribute("aria-label",b.title);
      b.onclick=(e)=>{e.stopPropagation();
        if(has){if(FOLD.has(key))FOLD.delete(key);else FOLD.add(key);saveFold();render()}
        else{UI.sub={id:t.id,rel,dur:0,txt:""};render()}};li.appendChild(b)})}
  if(UI.sub&&UI.sub.id===t.id)li.appendChild(subBox(t));
  const x=button("x","✕");x.title="Удалить";x.setAttribute("aria-label","Удалить");x.onclick=(e)=>{e.stopPropagation();delTask(t,e)};li.appendChild(x);
  const mb=button("more","⋯");mb.title="Ещё: пуш, перенос, длительность, календарь, удалить";mb.setAttribute("aria-label","Меню задачи");
  mb.onclick=(e)=>{e.stopPropagation();const r=mb.getBoundingClientRect();taskMenu(t,r.right-250,r.bottom+4)};li.appendChild(mb);
  li.addEventListener("contextmenu",(e)=>{if(e.target.closest("button,input,textarea,.panel")||!matchMedia("(hover:hover)").matches)return;
    e.preventDefault();e.stopPropagation();taskMenu(t,e.clientX,e.clientY)});
  lineSync(li,opt.v?null:t);
  const isOpen=opt.rail?UI.ropen===t.id:UI.open===t.id;
  if(!opt.rail&&CKS.has(t.id)&&t.check&&t.check.length&&!isOpen)li.appendChild(ckList(t));
  if(isOpen&&!opt.rail&&typeof tpeekOn==="function"&&tpeekOn())li.classList.add("peeked");   /* 11.12: на канбане — панель справа (peek.js) */
  else if(isOpen){li.classList.add("open");li.appendChild(panel(t))}
  return li}

/* общий канбан: используют «Дела/Работа» и редактор сценариев; различаются только фильтром, колонками и записью при броске */
/* 08.12: свёрнутые колонки канбана (на устройстве): «Готово» свёрнута по умолчанию, проекты сворачиваются тумблером и остаются на месте */
const KBF=read("lifeos.v4.kbfold")||{};
const kbFolded=(fk)=>fk in KBF?!!KBF[fk]:/^status:done$/.test(fk);
function kbFold(fk,v){KBF[fk]=v;write("lifeos.v4.kbfold",KBF);render()}
/* 08.12: фокус на канбане — задачи вне набора бледнеют, но остаются на месте */
function kbFocusDim(kb){if(!fOn())return;focusEnsure(UI.sys);const ids=new Set(F.ids[UI.sys]||[]);
  kb.querySelectorAll(".card[data-cid]").forEach((c)=>{const t=byId(c.dataset.cid);if(!t)return;const top=t.link?byId(t.link)||t:t;
    if(!ids.has(t.id)&&!ids.has(top.id))c.classList.add("fdim")})}
/* 11.12 (п. 53): у колонки статуса — своя иконка; «0:00» не пишем; «+ Задача» и ⠿ — при наведении на колонку */
const KB_ICO={min:"bolt",todo:"stTodo",doing:"stDoing",wait:"stWait",done:"stDone",today:"stTodo",focus:"focus",tomorrow:"cal"};
function kbBoard(host,o){
  const {id,cols,pick,addOpts,base}=o,work=UI.sys==="работа";
  if(o.headEl)host.appendChild(o.headEl);else if(o.label!=="")host.appendChild(el("div","ghead")).appendChild(el("span",null,o.label));   /* 4.0: у доски статусов подписи нет — колонки говорят сами */
  const kb=el("div","kb"+(o.kbCls?" "+o.kbCls:""));
  cols.forEach(([k,title,color])=>{
    const items=base().filter((t)=>pick(t,k));
    const c=el("div","col"+(o.colCls?" "+o.colCls:"")),col=color||"gray";c.dataset.board=id;c.dataset.key=k;if(o.colData)o.colData(c,k);
    c.style.setProperty("--cbg","color-mix(in srgb, var(--pc-"+col+"-bg) 55%, var(--surface-2))");
    c.style.setProperty("--cln","color-mix(in srgb, var(--pc-"+col+") 22%, var(--line))");
    c.style.setProperty("--ctag","var(--pc-"+col+"-bg)");
    c.style.setProperty("--cink","var(--pc-"+col+")");
    const h=el("h3"),fk=id+":"+k,canFold=!o.colHead&&(id==="project"||id==="status"),folded=canFold&&kbFolded(fk);
    if(folded)c.classList.add("kfold");
    if(o.colHead)o.colHead(h,k,items,c);
    else{if(id==="status"&&KB_ICO[k])h.appendChild(icoEl(KB_ICO[k],15,"kb-ic "+k));h.appendChild(el("span","tag",title));if(id==="project"){const pb=priceBadge(k);if(pb)h.appendChild(pb)}h.appendChild(el("span","cnt",String(items.length)));{const sm=items.reduce((a,t)=>a+(t.min||0),0),hs=el("span","hsum");if(sm){hs.innerHTML=ico("clock",12);hs.appendChild(document.createTextNode(Math.floor(sm/60)+":"+String(sm%60).padStart(2,"0")))}h.appendChild(hs)}
      if(id==="status"&&((work&&k==="todo")||(!work&&k==="today")||k==="done")){
        const b=button("clr","Очистить");b.title=k==="done"?"Убрать выполненные с доски":"Вернуть задачи в проекты";
        b.onclick=()=>clearColumn(k);h.appendChild(b)}
      if(o.colHeadX)o.colHeadX(h,k,items,c)}
    if(canFold){const fb=button("kft",folded?"›":"‹");fb.dataset.a="kfold";fb.title=folded?"Развернуть":"Свернуть";fb.setAttribute("aria-label",fb.title);
      fb.onclick=(e)=>{e.stopPropagation();kbFold(fk,!folded)};h.prepend(fb);if(folded){c.title="Развернуть";c.onclick=()=>{if(!swallow)kbFold(fk,false)}}}
    if(id==="project"&&k){const pj=piProj(k),pi=pj&&pj.info,cn=pi?piCount(piOf(pj)):null,ib=icoBtn("kft kpi"+(UI.pinfo===k?" on":""),"info","Страница проекта: что нужно от тебя, что ждём, ход работы",14);
      ib.onclick=(e)=>{e.stopPropagation();if(UI.pinfo===k)piClose();else piOpen(k)};h.appendChild(ib);piColHead(h,ib,k,folded);
      const tg=h.querySelector(".tag");if(tg){tg.classList.add("pi-open");tg.title="Страница проекта";tg.onclick=(e)=>{if(swallow)return;e.stopPropagation();if(UI.pinfo===k)piClose();else piOpen(k)}}}   /* 14.12 (п. 104) */
    if(id==="project"&&k){const mb=button("kft kpm","⋯");mb.title="Этапы проекта";mb.setAttribute("aria-label",mb.title);
      mb.onclick=(e)=>{e.stopPropagation();const r=mb.getBoundingClientRect();partsMenu(k,r.left,r.bottom+4)};h.appendChild(mb)}
    c.appendChild(h);
    if(folded){if(o.colFoot)o.colFoot(c,k);kb.appendChild(c);return}
    if(id==="project"&&k&&projParts(k))partsRender(c,k,items,{v:true,noProject:true,blk:true});
    else items.forEach((t)=>rowWithKids(c,t,{v:true,noProject:id==="project"||id==="scen",blk:id!=="scen"}));   /* 13.12 (п. 88): задача со шагами — один блок */
    if(!(id==="status"&&k==="done")){
      const add=icoTxt(button("add"),"plus","Новая задача",14);add.dataset.a="addtask";
      const addNew=()=>{const t=makeTask({name:"Новая задача",min:0},addOpts(k));render();
          const nm=document.querySelector('#view [data-cid="'+t.id+'"] .nm');if(nm)editName(nm,t,true,addNew)};add.onclick=addNew;
      c.appendChild(add)}
    if(o.colFoot)o.colFoot(c,k);
    kb.appendChild(c)});
  host.appendChild(kb);kbFocusDim(kb);
  /* колонки переставляются за шапку: проекты — порядок S.projects, статусы (09.12) — свой порядок на устройстве */
  if(id==="project"||id==="status")kb.querySelectorAll(".col[data-board="+id+"]").forEach((c)=>{if(!c.dataset.key)return;
    const h=c.querySelector("h3");h.classList.add("pdrag");if(id==="project")h.dataset.pid=c.dataset.key;{const g=el("span","grip","⋮⋮");g.setAttribute("aria-hidden","true");h.prepend(g)}
    wireColDrag(h,c,kb,id,id==="project"?projMove:(a,b)=>kbOrderMove(cols.map((x)=>x[0]),a,b))});
  return kb}
function projMove(a0,b0){const a=S.projects.findIndex((p)=>p.id===a0),b=S.projects.findIndex((p)=>p.id===b0);
  if(a<0||b<0)return;pushUndo();const [m]=S.projects.splice(a,1);S.projects.splice(b,0,m);save();render()}
/* порядок колонок-статусов по системам: {работа:[ключи], дела:[ключи]}; новые ключи встают за своим прежним соседом */
const KBO=read("lifeos.v4.kbord")||{};
function kbOrder(stat){const sv=KBO[UI.sys];if(!Array.isArray(sv)||!sv.length)return stat;
  const out=sv.map((k)=>stat.find((x)=>x[0]===k)).filter(Boolean);
  stat.forEach((x,i)=>{if(out.includes(x))return;const prev=i?out.indexOf(stat[i-1]):-1;out.splice(prev+1,0,x)});return out}
function kbOrderMove(keys,a,b){const k=keys.slice(),i=k.indexOf(a),j=k.indexOf(b);if(i<0||j<0)return;k.splice(i,1);k.splice(j,0,a);KBO[UI.sys]=k;write("lifeos.v4.kbord",KBO);render()}
function wireColDrag(h,col,kb,board,move){board=board||"project";move=move||projMove;
  let st=null;
  h.addEventListener("pointerdown",(e)=>{if(e.target.closest("button,input")||(e.pointerType==="mouse"&&e.button!==0))return;
    if(e.pointerType==="mouse")e.preventDefault();
    st={x:e.clientX,y:e.clientY,on:false,touch:e.pointerType!=="mouse",tm:null,ok:e.pointerType==="mouse"};
    if(st.touch)st.tm=setTimeout(()=>{if(st){st.ok=true;col.classList.add("pdrop")}},350);
    listen(true)});
  const cols=()=>[...kb.querySelectorAll(".col[data-board="+board+"]")].filter((c)=>c.dataset.key);
  const over=(x)=>{let t=null;cols().forEach((c)=>{const r=c.getBoundingClientRect();if(x>=r.left&&x<=r.right)t=c});return t};
  const move_=(e)=>{if(!st)return;
    if(!st.on){if(Math.hypot(e.clientX-st.x,e.clientY-st.y)<6)return;if(!st.ok){clearTimeout(st.tm);st=null;listen(false);return}st.on=true;col.classList.add("pdrop","pmove");document.body.classList.add("drag");try{getSelection().removeAllRanges()}catch{}}
    e.preventDefault();cols().forEach((c)=>c.classList.toggle("pdrop",c===over(e.clientX)||c===col));
    const t=over(e.clientX);cols().forEach((c)=>c.style.outline=c===t&&c!==col?"2px dashed var(--accent)":"")};
  const end=(e)=>{listen(false);if(!st)return;clearTimeout(st.tm);const on=st.on;st=null;document.body.classList.remove("drag");cols().forEach((c)=>{c.classList.remove("pdrop","pmove");c.style.outline=""});
    if(!on)return;swallow=true;setTimeout(()=>{swallow=false},50);
    const t=over(e.clientX);if(!t||t===col)return;move(col.dataset.key,t.dataset.key)};
  const cancel=()=>{listen(false);if(st){clearTimeout(st.tm);st=null;document.body.classList.remove("drag");cols().forEach((c)=>c.classList.remove("pdrop","pmove"))}};
  /* 14.12 (аудит Б4): на window подписываемся только на время перетаскивания — иначе каждая перерисовка копила обработчики */
  const listen=(on)=>{const m=on?"addEventListener":"removeEventListener";window[m]("pointermove",move_);window[m]("pointerup",end);window[m]("pointercancel",cancel)}}
function clearColumn(k){pushUndo();
  const work=UI.sys==="работа";
  S.tasks.forEach((t)=>{if(t.type!==UI.sys||t.link||t.archived)return;
    if(k==="done"){if(t.done)t.archived=true}
    else if(work&&k==="todo"&&t.status==="todo"&&t.project)t.status="";
    else if(!work&&k==="today"&&t.where==="today"&&!t.done&&t.project)t.where=""});
  save();render()}
function dropKanban(d,t,o,after){
  const col=d.tgt.col,board=col.dataset.board,key=col.dataset.key,work=t.type==="работа";
  logA("перенос "+nmq(t)+" → колонка "+key);
  S.tasks=S.tasks.filter((x)=>x!==t);t.link="";t.rel="";
  if(board==="scen"){const sid=col.dataset.sid;t.sc=sid;t.sv=key;S.tasks.forEach((x)=>{if(x.link===t.id){x.sc=sid;x.sv=key}});
    if(o)S.tasks.splice(S.tasks.indexOf(o)+(after?1:0),0,t);else S.tasks.push(t);return}
  if(board==="status"&&key==="min"){if(t.done)reopen(t);if(t.tm&&t.tm.run)pauseT(t);t.min=1;if(work)t.status="";else{t.where="";delete t.col;delete t.focus}}
  else if(board==="status"){if(key!=="done"&&mzCol(t))t.min=0;
    if(key==="done"){if(!t.done){kidsOf(t).forEach((k)=>{if(!k.done)markDone(k)});markDone(t)}}
    else{if(t.done)reopen(t);
      if(work){if(key==="wait"&&t.tm&&t.tm.run)pauseT(t);t.status=key}else if(key.startsWith("c:")){t.where="backlog";t.col=key.slice(2);delete t.focus}else if(key==="focus"){t.where="today";t.focus=true;delete t.col}else{t.where=key;delete t.col;delete t.focus}}}
  else{t.project=key;{const pp=key&&projParts(key);if(pp){const pa=d.tgt.part||(col.querySelectorAll?partAt(col,d.y):null);if(pa)t.part=pa}else delete t.part}if(t.tm&&t.tm.run)pauseT(t);if(t.done)reopen(t);if(work)t.status="";else{t.where="";delete t.focus}}
  if(board==="project")kidsOf(t).forEach((k)=>{k.project=t.project;if(t.part)k.part=t.part;else delete k.part});   /* шаги переезжают вместе с задачей */
  if(o)S.tasks.splice(S.tasks.indexOf(o)+(after?1:0),0,t);else S.tasks.push(t)}
/* Alt + бросок в другую версию сценария: копия задачи (с до/после-подзадачами), оригинал остаётся */
function scenCopyTask(t,col,o,after){
  const sid=col.dataset.sid,sv=col.dataset.key;
  const mk=(x)=>task({name:x.name,min:x.min,desc:x.desc,at:x.at||"",check:(x.check||[]).map((c)=>({text:c.text||"",done:false}))},{type:"сценарий",sc:sid,sv,where:"",ord:S.tasks.length});
  const par=mk(t),kids=kidsOf(t).map((k)=>Object.assign(mk(k),{link:par.id,rel:k.rel}));
  const all=[...kids.filter((k)=>k.rel==="pre"),par,...kids.filter((k)=>k.rel!=="pre")];
  logA("копия "+nmq(t)+" → версия "+sv);
  const at=o&&S.tasks.indexOf(o)>=0?S.tasks.indexOf(o)+(after?1:0):S.tasks.length;S.tasks.splice(at,0,...all);return par}
function dropList(d,t,o,after,head,w){
  logA("перенос "+nmq(t)+(head?" → группа "+w:""));if(HOME_DAY()){zpDrop(t,o,after,head,w);return}
  t.link="";t.rel="";S.tasks=S.tasks.filter((x)=>x!==t);let idx;
  if(head){t.where=w;const first=S.tasks.findIndex((x)=>x.type===t.type&&!x.link&&(x.where||"")===w);idx=first>=0?first:S.tasks.length}
  else if(!o){S.tasks.push(t);return}
  else{t.where=o.where;idx=S.tasks.indexOf(o)+(after?1:0)}
  S.tasks.splice(idx,0,t)}
