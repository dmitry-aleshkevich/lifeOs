/* ---------- журнал последних действий и ошибок (для «Баг») ---------- */
const ALOG=(read("lifeos.v2b.alog")||[]).slice(-40),ERRS=[];
function logA(x){const d=new Date(),z=pad2;ALOG.push(z(d.getHours())+":"+z(d.getMinutes())+":"+z(d.getSeconds())+" "+x);if(ALOG.length>40)ALOG.shift();write("lifeos.v2b.alog",ALOG)}
addEventListener("error",(e)=>{ERRS.push((e.message||"ошибка")+(e.lineno?" (строка "+e.lineno+")":""));if(ERRS.length>5)ERRS.shift()});
addEventListener("unhandledrejection",(e)=>{ERRS.push("promise: "+((e.reason&&e.reason.message)||e.reason));if(ERRS.length>5)ERRS.shift()});
const nmq=(t)=>"«"+String(t&&t.name||"").slice(0,40)+"»";
let BATCH=false;
const undo=[];
/* 13.12: в снимке и порядок этапов проектов (p.parts) — перестановку этапов тоже отменяет Cmd+Z */
const snap=()=>JSON.stringify({t:S.tasks,pp:(S.projects||[]).map((p)=>[p.id,p.parts||null,p.info||null]),dy:S.day?{i:S.day.iso,ask:S.day.ask||null,line:S.day.line||null,hold:S.day.hold||null,was:S.day.was||null,eve:S.eve||null}:null,bk:[S.blocks||null,S.blocksOff||null]});   /* 14.12: и страница проекта (p.info); 25.12: и набор блоков дня */
function pushUndo(){if(BATCH)return;const j=snap();if(undo[undo.length-1]!==j){undo.push(j);if(undo.length>20)undo.shift()}}
function undoNow(){const j=undo.pop();if(!j)return;logA("отмена");const o=JSON.parse(j);
  if(Array.isArray(o))S.tasks=o;else{S.tasks=o.t;(o.pp||[]).forEach(([id,pa,inf])=>{const p=(S.projects||[]).find((x)=>x.id===id);if(!p)return;if(pa)p.parts=pa;else delete p.parts;if(inf!==undefined){if(inf)p.info=inf;else delete p.info}});
  if(o.bk)["blocks","blocksOff"].forEach((k,i)=>{if(o.bk[i])S[k]=o.bk[i];else delete S[k]});
  /* 20.12: и день — вопрос «Вчера осталось», порядок ленты, сдвиг вечера */
  if(o.dy&&S.day&&o.dy.i===S.day.iso){["ask","line","hold","was"].forEach((k)=>{S.day[k]=o.dy[k]||null});
    if(JSON.stringify(S.eve||null)!==JSON.stringify(o.dy.eve||null)){if(o.dy.eve)S.eve=o.dy.eve;else delete S.eve;eveSyncPush()}}}save();render()}
document.addEventListener("keydown",(e)=>{
  const tg=e.target,typing=tg&&(tg.tagName==="INPUT"||tg.tagName==="TEXTAREA"||tg.isContentEditable);
  if((e.metaKey||e.ctrlKey)&&!e.shiftKey&&e.key.toLowerCase()==="z"&&!typing){e.preventDefault();undoNow()}
  else if(!typing&&SEL.size&&(e.key==="Delete"||e.key==="Backspace")){e.preventDefault();delSel()}
  else if(e.key==="Escape"&&SEL.size&&!typing){SEL.clear();render()}
  else if(e.key==="Escape"&&UI.open&&!document.querySelector(".pop")){UI.open=null;UI.sub=null;render()}});
/* 21.12: на телефоне Cmd+Z нет — «… · Cmd+Z вернёт» становится кнопкой «Вернуть» на плашке */
const CAN_KEYS=()=>!matchMedia("(hover:none) and (pointer:coarse)").matches;
function note(text){const o=document.getElementById("note2");if(o)o.remove();const zr=/\s*·\s*Cmd\+Z вернёт\s*$/,un=!CAN_KEYS()&&zr.test(text);
  const n=icoLabel(el("div","toast"),un?text.replace(zr,""):text);n.id="note2";
  if(un){const b=button("toast-u","Вернуть");b.onclick=(e)=>{e.stopPropagation();n.remove();undoNow()};n.appendChild(b)}
  document.body.appendChild(n);setTimeout(()=>n.remove(),un?6000:3500)}
function delTask(t,e){
  /* у оболочки спрашиваем: удалить вместе с шагами или оставить шаги отдельными задачами */
  if(!t.link&&hasKids(t)&&!(e&&e.keep)){const x=e&&e.clientX||innerWidth/2-100,y=e&&e.clientY||innerHeight/3;
    return popup(x,y,[["Удалить вместе с шагами",()=>delTask(t,{keep:1,all:1})],["Удалить, шаги оставить задачами",()=>delTask(t,{keep:1})]])}
  logA("удалена "+nmq(t));pushUndo();progSkip(t);
  if(e&&e.keep&&!e.all)S.tasks.forEach((k)=>{if(k.link===t.id){k.link="";k.rel="";if(k.aa){k.at="";delete k.aa}}});
  S.tasks=S.tasks.filter((x)=>x!==t&&x.link!==t.id);if(UI.open===t.id)UI.open=null;save();render()}
let PDOWN=false;
addEventListener("pointerdown",()=>{PDOWN=true},true);["pointerup","pointercancel"].forEach((n)=>addEventListener(n,()=>{PDOWN=false},true));
function editName(span,t,isNew,next){
  const inp=el("input","nmi");inp.type="text";inp.value=t.name;span.replaceWith(inp);inp.focus();inp.select();
  let done=false;const fin=(ok)=>{if(done)return;done=true;const v=inp.value.trim();
    if(isNew&&(!ok||!v||v===t.name)){S.tasks=S.tasks.filter((x)=>x!==t);undo.pop();save();if(document.activeElement&&document.activeElement!==inp&&document.activeElement.classList.contains("nmi"))document.querySelectorAll('.card[data-cid="'+t.id+'"]').forEach((n)=>n.remove());else render();return}
    if(ok&&v&&v!==t.name){logA("переименована "+nmq(t)+" → «"+v.slice(0,40)+"»");pushUndo();
      const q=isNew?parseQuick(v):null;t.name=q&&q.name?q.name:v;
      if(q&&q.name){if(q.min)t.min=q.min;if(q.at){t.at=q.at;delete t.aa}qkRule(t,q);if(q.pid)t.project=q.pid;if(q.due)dueSync(t,q.due)}
      save()}render()};
  inp.onkeydown=(e)=>{if(e.key==="Enter"){e.preventDefault();fin(true);if(next&&S.tasks.includes(t))next()}else if(e.key==="Escape"){e.stopPropagation();fin(false)}};
  /* в цепочке «+ Задача» клик мимо сначала срабатывает сам, потом поле закрывается — клик не пропадает */
  inp.onblur=()=>{if(!next||!PDOWN)return fin(true);
    const up=()=>{removeEventListener("pointerup",up,true);removeEventListener("pointercancel",up,true);setTimeout(()=>fin(true),0)};addEventListener("pointerup",up,true);addEventListener("pointercancel",up,true)};inp.onclick=(e)=>e.stopPropagation()}
/* клик мимо поля с набранным текстом — то же, что Enter (срабатывает после самого клика, чтобы он не пропал) */
document.addEventListener("pointerdown",(e)=>{
  const a=document.activeElement;if(!a||!a.commit||(a.closest(".subqa")||a).contains(e.target)||(e.target.closest&&e.target.closest(".pop")))return;
  const off=()=>{removeEventListener("pointerup",up,true);removeEventListener("pointercancel",off,true)},up=()=>{off();setTimeout(a.commit,0)};
  addEventListener("pointerup",up,true);addEventListener("pointercancel",off,true)},true);
function subBox(t){
  const sb=UI.sub,w=el("div","qa subqa "+sb.rel);w.dataset.rel=sb.rel;
  const si=el("input","sub-new");si.type="text";si.placeholder=(sb.rel==="pre"?"Перед этой: ":"После этой: ")+"новая задача";si.value=sb.txt||"";
  si.oninput=()=>{sb.txt=si.value};
  si.onkeydown=(e)=>{if(e.key==="Enter"&&si.value.trim())addSub(t,sb.rel,si.value.trim(),sb.dur,false);else if(e.key==="Escape"){e.stopPropagation();UI.sub=null;render()}};
  const pl=button("mins qp","");pl.title="Создать и запустить. ПКМ — длительность";
  const paint=()=>{pl.innerHTML=ico("play",12)+(sb.dur?" "+sb.dur+" мин":"")};paint();
  pl.onclick=()=>{if(!si.value.trim()){si.focus();return}addSub(t,sb.rel,si.value.trim(),sb.dur,true)};
  const pick=(m)=>{sb.dur=m;paint();if(si.value.trim())addSub(t,sb.rel,si.value.trim(),m,false)};
  onMenu(pl,(x,y)=>{
    const it=[5,10,15,25,30,45,60].map((m)=>[(sb.dur===m?"✓ ":"    ")+m+" мин",()=>pick(m)]);
    it.push("-",["Своё число…",()=>{const v=parseInt(prompt("Минут:","20"),10);if(v>0)pick(v)}],["Без времени (секундомер)",()=>pick(0)]);
    popup(x,y,it)});
  si.commit=()=>{const v=si.value.trim(),cur=UI.sub;si.value="";if(v)addSub(t,sb.rel,v,sb.dur,false);UI.sub=cur===sb?null:cur;render()};
  w.append(si,pl);setTimeout(()=>si.focus(),0);return w}
function addSub(t,rel,txt,dur,start){
  const q=parseQuick(txt);if(!q.name)return;
  const par=t.link?byId(t.link)||t:t,krel=t.link?t.rel:rel;
  if(rel!=="pre"&&!par.box&&!hasKids(par))par.box=1;   /* первый шаг превращает задачу в оболочку: длительность — сумма шагов */
  const ix=t.link?S.tasks.indexOf(t)+(rel==="post"?1:0):undefined;
  const s2=makeTask({name:q.name,at:q.at,min:q.min||dur||0},{type:par.type,where:par.where,status:par.type==="работа"?(par.status||"todo"):"",project:par.project,link:par.id,rel:krel,sc:par.sc,sv:par.sv},ix);
  UI.sub={id:t.id,rel,dur:0,txt:""};save();if(start)startT(s2);render()}
function dateLabel(t){
  let d="";
  if(t.due){const td=dayISO();
    if(t.due===td)d="сегодня";else if(t.due===addDays(td,1))d="завтра";
    else{const [y,m,dd]=t.due.split("-").map(Number);d=dd+" "+["янв","фев","мар","апр","мая","июн","июл","авг","сен","окт","ноя","дек"][m-1]}}
  return [d,t.at?(t.aa?"~":"")+(t.fix?"ровно ":"")+t.at:"",t.till?"до "+t.till:""].filter(Boolean).join(" · ")}
