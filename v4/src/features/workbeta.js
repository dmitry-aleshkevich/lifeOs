/* ---------- 25.12 · «Работа бета»: дублёр пульта проектов (документ work-console, INTEGRATION.md п. 0.18) ----------
   Пульт проектов — отдельная страница Claude: там Дмитрий сидит и работает сразу с несколькими чатами.
   Здесь то же самое можно посмотреть, когда планируешь день или просто хочешь понять, что в работе:
   что нужно от него, чего ждём от других, что готово, на каком этапе проект и что мешает сдать.
   Отсюда можно: положить пункт в сегодняшний день или на завтра, скопировать напоминание,
   открыть папку и чат проекта (на Mac), открыть сам пульт. Отвечать чатам и принимать работу — только в пульте.
   Документ пишут чаты пульта, приложение его только читает. Прежняя «Работа» не тронута.
   Всё, что пришло из документа, идёт на экран только текстом; ссылки проходят проверку (piChatUrl, piFiles, WB_URL). */
const WB={doc:null,open:{},item:"",all:{}};
const WB_URL=/^https:\/\/claude\.ai\/artifact\/[\w-]+$/,WB_ID=/^[\w-]{1,40}$/;
const WB_ST={need:"нужен ты",todo:"делает чат",wait:"ждём",done:"готово, прими в пульте",ok:"принято",no:"не делаем"};
const WB_GR=[["need","Нужен ты"],["todo","Делает чат"],["wait","Ждём других"],["done","Готово, прими в пульте"],["ok","Принято"],["no","Не делаем"]];
const wbOk=(d)=>!!(d&&d.schema===1&&Array.isArray(d.projects)&&Array.isArray(d.items));
{const d=read("lifeos.v4.wb");if(wbOk(d))WB.doc=d}
const wbStr=(x,n)=>typeof x==="string"?x.slice(0,n||4000):typeof x==="number"?String(x):"";
const wbProj=()=>WB.doc.projects.filter((p)=>p&&typeof p.id==="string"&&wbStr(p.name));
const wbItems=(pid)=>WB.doc.items.filter((i)=>i&&typeof i.id==="string"&&wbStr(i.t)&&(!pid||i.project===pid)).sort((a,b)=>(+a.n||0)-(+b.n||0));
const wbKind=(i)=>i.g==="todo"?(i.you===true?"need":"todo"):["wait","done","ok","no"].includes(i.g)?i.g:"todo";
const wbMsgs=(id)=>(Array.isArray(WB.doc.msgs)?WB.doc.msgs:[]).filter((m)=>m&&m.item===id&&wbStr(m.text));
const wbWide=()=>innerWidth>600;
function wbWhen(ts){const d=new Date(ts);if(isNaN(d))return "";
  const hm=pad2(d.getHours())+":"+pad2(d.getMinutes());
  return isoOf(d)===isoOf(new Date(NOW()))?"сегодня "+hm:pad2(d.getDate())+"."+pad2(d.getMonth()+1)+" "+hm}
const wbCount=(l)=>({need:l.filter((i)=>wbKind(i)==="need").length,todo:l.filter((i)=>i.g==="todo").length,
  wait:l.filter((i)=>i.g==="wait").length,done:l.filter((i)=>i.g==="done"||i.g==="ok").length});
const wbTaskId=(i)=>"wc-"+i.id;
function wbCopy(text,ok){const done=()=>note(ok);
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(done,()=>note("Не удалось скопировать"));else note("Буфер недоступен")}
/* пункт пульта → обычное дело LifeOS: сегодня или завтра. id дела постоянный, второй раз то же дело не создаётся */
function wbToDay(i,p,tom){
  if(!WB_ID.test(i.id))return;
  if(byId(wbTaskId(i))){note("Это дело уже есть в LifeOS");return}
  pushUndo();
  const own=(S.projects||[]).find((x)=>x.type==="работа"&&String(x.name||"").toLowerCase()===wbStr(p.name).toLowerCase());
  const t=task({id:wbTaskId(i),name:wbStr(p.name,60)+": "+wbStr(i.t,200),min:0,due:tom?dlTom():"",
    desc:[wbStr(i.d,600),"Из пульта проектов, пункт "+i.id].filter(Boolean).join("\n\n")},
    {type:"работа",project:own?own.id:"",status:"todo",where:"",ord:S.tasks.length});
  t.look=1;
  const fs=piFiles(wbStr(i.path,600)),ch=piChatUrl(p.chat);
  if(fs.length)t.files=fs;
  if(ch)t.chat=ch;
  S.tasks.push(t);logA("работа бета: "+(tom?"на завтра ":"в день ")+nmq(t));save();render();
  note((tom?"Поставил на завтра":"Добавил в сегодняшний день")+" · Cmd+Z вернёт")}
const wbLink=(href,ic,txt,cls)=>{const a=el("a","wb-a"+(cls?" "+cls:""));a.href=href;icoTxt(a,ic,txt,15);a.onclick=(e)=>e.stopPropagation();return a};
const wbBtn=(ic,txt,f,cls)=>{const b=icoTxt(button("wb-a"+(cls?" "+cls:"")),ic,txt,15);b.title=txt;b.setAttribute("aria-label",txt);b.onclick=(e)=>{e.stopPropagation();f()};return b};
/* кнопка «В день»: нет дела — создаёт; есть — показывает, где оно */
function wbDayBtn(i,p){
  if(!WB_ID.test(i.id))return null;
  const t=byId(wbTaskId(i));
  if(!t)return wbBtn("sun","В день",()=>wbToDay(i,p,false),"main");
  if(t.done)return icoTxt(el("span","wb-a in off"),"check","Сделано в LifeOS",15);
  return wbBtn("check",t.due&&t.due>dayISO()?"В плане":"В дне",()=>{UI.view="home";UI.open=null;render()},"in")}
function wbMeta(i,p,code){const a=[],k=wbKind(i);
  if(code)a.push(wbStr(p.name,60));
  if(wbStr(i.w))a.push("ролик "+wbStr(i.w,20));
  if(wbStr(i.tc))a.push(wbStr(i.tc,30));
  if(k==="wait"&&wbStr(i.who))a.push("ждём: "+wbStr(i.who,60));
  if(k==="ok"&&wbStr(i.pick))a.push(wbStr(i.pick,80));
  return a.join(" · ")}
/* строка пункта; key — где она стоит (один и тот же пункт виден и в «Нужен ты», и в проекте) */
function wbRow(i,p,key,code){
  const k=wbKind(i),open=WB.item===key,w=el("div","wb-it"+(open?" open":"")),r=el("div","wb-r"),tx=el("div","wb-t");
  w.dataset.item=i.id;r.setAttribute("role","button");r.tabIndex=0;r.setAttribute("aria-expanded",open?"true":"false");
  r.appendChild(el("span","wb-dot "+k));
  if(code)r.appendChild(el("span","wb-code",wbStr(p.code,4)||wbStr(p.name,2).toUpperCase()));
  tx.appendChild(el("b",null,wbStr(i.t,300)));
  {const m=wbMeta(i,p,code);if(m)tx.appendChild(el("small",null,m))}
  r.appendChild(tx);
  if(k==="need"){const b=wbDayBtn(i,p);if(b)r.appendChild(b)}
  const tg=()=>{WB.item=open?"":key;render()};
  r.onclick=tg;r.onkeydown=(e)=>{if(e.target===r&&(e.key==="Enter"||e.key===" ")){e.preventDefault();tg()}};
  w.appendChild(r);
  if(!open)return w;
  const d=el("div","wb-d");
  if(wbStr(i.d))d.appendChild(el("p",null,wbStr(i.d,4000)));
  {const a=[];if(wbStr(i.src))a.push("Откуда: "+wbStr(i.src,120));if(+i.att)a.push("ролик или картинки лежат в пульте");
    if(a.length)d.appendChild(el("div","m",a.join(" · ")))}
  const ms=wbMsgs(i.id);
  if(ms.length){const th=el("div","wb-th");
    ms.slice(-3).forEach((m)=>{const x=el("div");x.append(el("i",null,wbStr(m.by,30)+" · "+wbWhen(m.at)+" "),document.createTextNode(wbStr(m.text,1200)));th.appendChild(x)});
    if(ms.length>3)th.appendChild(el("div","m","ещё "+(ms.length-3)+" в пульте"));
    d.appendChild(th)}
  const acts=el("div","wb-acts"),t=byId(wbTaskId(i)),live=k==="need"||k==="todo"||k==="wait";
  if(live){const b=wbDayBtn(i,p);if(b){if(k==="need")b.classList.add("dup");acts.appendChild(b)}}
  if(live&&!t&&WB_ID.test(i.id))acts.appendChild(wbBtn("calPlus","На завтра",()=>wbToDay(i,p,true)));
  /* у пункта «ждём» это напоминание, у пункта «нужен ты» — готовый текст, который он отправит сам */
  if(wbStr(i.copy)){const rm=k==="wait";
    acts.appendChild(wbBtn("copy",(rm?"Скопировать напоминание":"Скопировать текст")+(wbStr(i.to)?" "+wbStr(i.to,30):""),()=>wbCopy(wbStr(i.copy,2000),rm?"Напоминание скопировано":"Текст скопирован")))}
  if(wbWide()){const fs=piFiles(wbStr(i.path,600));
    if(fs.length)acts.appendChild(wbLink("lifeos-finder://show?p="+encodeURIComponent(fs[0]),"folder","Показать в Finder"))}
  if(acts.children.length)d.appendChild(acts);
  if(k==="done"||k==="need"&&!wbStr(i.d))d.appendChild(el("div","m",k==="done"?"Принять или вернуть в работу можно в пульте.":"Ответить чату можно в пульте."));
  w.appendChild(d);return w}
function wbChatLine(p){const s=el("span","wb-chat"),at=p.seen?wbWhen(p.seen):"";
  if(p.live===true){s.classList.add("on");s.textContent="чат на связи"+(at?" · обновил "+at:"")}
  else s.textContent=(piChatUrl(p.chat)?"чат не подключён к пульту":"чата нет")+(at?" · данные на "+at:"");
  return s}
function wbProject(p){
  const l=wbItems(p.id),c=wbCount(l),open=!!WB.open[p.id],w=el("section","wb-p"),h=el("div","wb-ph"),n=el("div","n"),cnt=el("div","wb-cnt");
  w.dataset.project=p.id;h.setAttribute("role","button");h.tabIndex=0;h.setAttribute("aria-expanded",open?"true":"false");
  n.append(el("h3",null,wbStr(p.name,80)));
  if(wbStr(p.what))n.appendChild(el("span","w",wbStr(p.what,200)));
  n.appendChild(wbChatLine(p));
  [["todo","надо",""],["wait","ждём","wait"],["done","готово","done"]].forEach(([k,lab,cls])=>{const s=el("span",(cls+(c[k]?"":" z")).trim());s.append(el("b",null,String(c[k])),document.createTextNode(lab));cnt.appendChild(s)});
  h.append(n,cnt);
  const tg=()=>{WB.open[p.id]=!open;render()};
  h.onclick=tg;h.onkeydown=(e)=>{if(e.target===h&&(e.key==="Enter"||e.key===" ")){e.preventDefault();tg()}};
  w.appendChild(h);
  const st=Array.isArray(p.stages)?p.stages.map((x)=>wbStr(x,60)).filter(Boolean).slice(0,12):[];
  if(st.length){const cur=Math.max(0,Math.min(st.length-1,+p.stage||0)),b=el("div","wb-st"),bar=el("div","wb-bar"),cap=el("span");
    st.forEach((x,k)=>bar.appendChild(el("i",k<cur?"p":k===cur?"c":"")));
    cap.append(document.createTextNode("этап "+(cur+1)+" из "+st.length+" · "),el("b",null,st[cur]));b.append(bar,cap);w.appendChild(b)}
  if(wbStr(p.block)){const b=el("div","wb-bl");b.append(el("small",null,"Мешает сдать"),document.createTextNode(wbStr(p.block,400)));w.appendChild(b)}
  const foot=el("div","wb-acts");
  foot.appendChild(wbBtn("chev",open?"Свернуть":"Пункты · "+l.filter((i)=>i.g!=="no").length,tg,"fold"+(open?" up":"")));
  if(wbWide()){const fs=piFiles(wbStr(p.dir,600)),ch=piChatUrl(p.chat);
    if(fs.length)foot.appendChild(wbLink("lifeos-finder://show?p="+encodeURIComponent(fs[0]),"folder","Папка"));
    if(ch)foot.appendChild(wbLink(ch,"chat","Открыть чат"))}
  w.appendChild(foot);
  if(!open)return w;
  if(!l.length)w.appendChild(el("div","wb-note","Пунктов пока нет."));
  WB_GR.forEach(([k,label])=>{const g=l.filter((i)=>wbKind(i)===k);if(!g.length)return;
    const fold=(k==="ok"||k==="no")&&!WB.all[p.id+":"+k];
    const gh=el("div","wb-g");
    if(k==="ok"||k==="no"){const b=button("wb-gb",label+" · "+g.length+(fold?" · показать":" · скрыть"));b.onclick=()=>{WB.all[p.id+":"+k]=fold;render()};gh.appendChild(b)}
    else gh.textContent=label+" · "+g.length;
    w.appendChild(gh);
    if(fold)return;
    const box=el("div","wb-list");g.forEach((i)=>box.appendChild(wbRow(i,p,"p:"+i.id,false)));w.appendChild(box)});
  return w}
function renderWorkBeta(v){
  const w=el("div","wb");v.appendChild(w);
  if(!wbOk(WB.doc)){w.appendChild(el("div","empty","Пульт проектов ещё не прислал данные. Они появятся здесь, когда чат любого проекта обновит пульт."));return}
  const ps=wbProj(),all=wbItems().filter((i)=>ps.some((p)=>p.id===i.project)),c=wbCount(all),top=el("div","wb-top");
  [["need","Нужен ты"],["wait","Ждём других"],["done","Готово"]].forEach(([k,lab])=>{const b=el("div","wb-k "+k+(c[k]?"":" z"));b.append(el("b",null,String(c[k])),el("span",null,lab));top.appendChild(b)});
  const src=el("div","wb-src"),old=NOW()-(+WB.doc.updatedAt||0)>864e5;
  if(old)src.classList.add("old");
  src.appendChild(el("span",null,"Данные пульта: "+(wbWhen(+WB.doc.updatedAt)||"время не указано")+(old?" · давно не обновлялись":"")));
  if(WB_URL.test(WB.doc.url||"")){const a=wbLink(WB.doc.url,"toRight","Открыть пульт");a.target="_blank";a.rel="noopener";src.appendChild(a)}
  top.appendChild(src);w.appendChild(top);
  const need=all.filter((i)=>wbKind(i)==="need"),hn=el("div","wb-h");
  hn.append(el("h2",null,"Нужен ты"),el("span",null,need.length?need.length+" "+plRu(need.length,["пункт","пункта","пунктов"]):"сейчас ничего"));w.appendChild(hn);
  if(need.length){const box=el("div","wb-list");
    ps.forEach((p)=>need.filter((i)=>i.project===p.id).forEach((i)=>box.appendChild(wbRow(i,p,"n:"+i.id,true))));w.appendChild(box)}
  else w.appendChild(el("div","wb-note","От тебя ничего не ждут. Что в работе и чего ждём от других, видно в проектах ниже."));
  const hp=el("div","wb-h");hp.append(el("h2",null,"Проекты"),el("span",null,String(ps.length)));w.appendChild(hp);
  ps.forEach((p)=>w.appendChild(wbProject(p)));
  w.appendChild(el("div","wb-note","Это дублёр для просмотра. Ответить чату, принять работу и посмотреть ролик можно в пульте."))}
/* документ приходит из облака; последний удачный лежит в памяти браузера, чтобы экран не был пустым без связи */
async function wbInit(){
  try{const db=await window.claude?.use("db");if(!db)return;
    db.collection().doc("work-console").onSnapshot((snap)=>{if(!(snap&&snap.exists))return;const d=snap.data();if(!wbOk(d))return;
      WB.doc=d;write("lifeos.v4.wb",d);if(UI.view==="wb")render()})}catch{}}
if(window.claude)setTimeout(wbInit,0);
