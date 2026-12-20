/* ---------- одна карточка на все окружения ---------- */
/* общие кусочки карточки: считаются один раз, окружение только выбирает, где их поставить */
const CKS=new Set(read("lifeos.v2b.ckshow")||[]);
const saveCks=()=>{write("lifeos.v2b.ckshow",[...CKS])};
function ckTag(t){const b=button("cktag"+(CKS.has(t.id)?" on":""),checkTxt(t));b.title=CKS.has(t.id)?"Скрыть чек-лист":"Показать чек-лист";
  b.onclick=(e)=>{e.stopPropagation();if(CKS.has(t.id))CKS.delete(t.id);else CKS.add(t.id);saveCks();render()};return b}
function ckList(t){const w=el("div","cklist");
  t.check.forEach((c)=>{const r=el("div","ckrow"+(c.done?" done":""));const cb=el("input");cb.type="checkbox";cb.checked=!!c.done;
    cb.onclick=(e)=>e.stopPropagation();cb.onchange=()=>{pushUndo();c.done=cb.checked;save();render()};
    r.append(cb,el("span",null,c.text||c.t||c.name||""));w.appendChild(r)});return w}
const DESCX=new Set(read("lifeos.v2b.descx")||[]);
const saveDescx=()=>{write("lifeos.v2b.descx",[...DESCX])};
/* тег «ещё» нужен только когда описание не влезает в 2 строки (или уже раскрыто — чтобы свернуть) */
function fitDesc(){document.querySelectorAll(".desc[data-did]").forEach((d)=>{
  const g=d.parentNode&&d.parentNode.querySelector('.dtag[data-did="'+d.dataset.did+'"]');if(!g)return;
  g.hidden=!(d.classList.contains("open")||d.scrollHeight>d.clientHeight+1)})}
const checkTxt=(t)=>t.check&&t.check.length?t.check.filter((c)=>c.done).length+"/"+t.check.length+" ✓":"";
/* сколько осталось до времени начала: серенький текст слева от кнопки времени («через 39 мин»; прошло — «опоздание 10 мин»).
   Только задачи на сегодня со временем, не выполненные и не запущенные. На таймлайне время видно по позиции, в календаре места нет. */
function startDelta(t){   /* мс до времени начала сегодняшней задачи (меньше нуля — опоздание); null — не подходит */
  if(!t||!t.at||t.done||t.tm||t.archived)return null;
  const [y,m,d]=dayOf(NOW()).split("-").map(Number);
  const key=y+"-"+String(m).padStart(2,"0")+"-"+String(d).padStart(2,"0");
  if(!(t.due===key||(!t.due&&(t.type==="работа"?t.status==="todo"||t.status==="doing":t.where==="today"))))return null;   /* 13.12: работа без даты — как в круге и таймлайне (planIsToday) */
  const [hh,mm]=t.at.split(":").map(Number);if(!(hh>=0&&mm>=0))return null;
  return new Date(y,m-1,d+(hh<4?1:0),hh,mm,0,0).getTime()-NOW()}
function untilInfo(t){
  const dl=startDelta(t);if(dl===null)return null;
  const mins=Math.ceil(dl/60000);
  const fm=(n)=>n<60?n+" мин":Math.floor(n/60)+" ч"+(n%60?" "+(n%60)+" мин":"");
  if(mins>180||mins<-720)return null;
  if(mins>0)return {txt:"через "+fm(mins),late:false,soon:mins<=60};
  if(mins===0)return {txt:"сейчас",late:false};
  return null}   /* 08.12: опоздание не показываем — время видно в ленте дня, таймер в кнопке */
function atSpan(t,opt){
  if(opt&&opt.noAt)return null;
  if(t.till&&!t.done&&!t.tm&&!t.archived){const x=el("span","at cdn tdl"+(dlOnDay(t,dayISO())&&planNow()>=lnLast({till:lnTill(t),min:lnLen(t)})-60?" soon":""),"до "+t.till);x.title="Успеть до "+t.till;return x}   /* 20.12 (п. 149) */
  const u=untilInfo(t);if(!u)return null;
  const sp=el("span","at cdn"+(u.late?" late":"")+(u.soon?" soon":""),u.txt);sp.dataset.cd=t.id;sp.title=u.late?"Опоздание · нажми: перенести или убрать метку":"До времени начала ("+t.at+")";
  if(u.late)sp.onclick=(e)=>{e.stopPropagation();const r=sp.getBoundingClientRect();popup(r.left,r.bottom+4,[["⏰ На 1 час",()=>plusHour(t)],["На завтра",()=>toTomorrow(t)],"-",["Убрать метку",()=>{t.nolate=true;save();render()}]])};
  return sp}
function refreshCdn(){document.querySelectorAll(".cdn[data-cd]").forEach((n)=>{
  const u=untilInfo(byId(n.dataset.cd));if(!u){n.remove();return}
  if(n.textContent!==u.txt)n.textContent=u.txt;n.classList.toggle("late",u.late);n.classList.toggle("soon",!!u.soon);n.title=u.late?"Опоздание · нажми: перенести или убрать метку":"До времени начала"})}
setInterval(refreshCdn,20000);
/* 13.12: опоздание наступает само — раз в 20 с сверяем пометки на карточках и перерисовываем, если что-то изменилось (не во время перетаскивания и правки) */
setInterval(()=>{if(typeof DR!=="undefined"&&DR||document.querySelector("#view input:focus,#view textarea:focus"))return;
  for(const c of document.querySelectorAll("#view .card[data-ovc]")){const o=overInfo(byId(c.dataset.cid));if((o?o.kind:"")!==(c.dataset.ov||"")){render();return}}},20000);
/* после отметки список сдвигается: второй быстрый клик (до 0,8 с) попал бы в соседнюю задачу — его пропускаем */
let CKG={id:"",at:0,x:0,y:0};
function ckGuard(t,e){const n=Date.now(),x=e.clientX||0,y=e.clientY||0;
  const hit=!!CKG.id&&n-CKG.at<800&&n>=CKG.at&&Math.abs(x-CKG.x)<8&&Math.abs(y-CKG.y)<8&&(x||y);
  if(!hit)CKG={id:t.id,at:n,x,y};return hit}
/* 17.12 (OPEN п. 137): просрочено и опоздание — дата или время серым рядом с проектом и цвет справа (theme.css, .cg).
   Просрочено — прошла дата задачи (t.due) или Дело переносится в «Сегодня» со вчера (t.carry — какой день); опоздание — время начала
   сегодня прошло, таймер не запущен; метка стоит, пока не ответишь (20.12, п. 149). Важность — значок перед названием (CSS: ! / ↓), рамки больше нет. */
function overInfo(t){
  if(!t||t.done||t.archived||t.routine||t.tpl||t.habit||(t.type!=="дела"&&t.type!=="работа"))return null;
  const day=dayISO();let n=0;
  if(t.due&&t.due<day)n=daysSince(t.due,day);else if(t.carry&&t.where==="today")n=+t.carry||1;
  if(n>0)return {kind:"over",n,txt:HOME_DAY()?"Ждёт решения "+(n===1?"со вчера":n+" "+plRu(n,["день","дня","дней"])):"Просрочено · "+(n===1?"вчера":n+" дн")};
  if(t.nolate||HOME_DAY()&&!lvFixed(t))return null;   /* 20.12 (п. 149): опаздывает только то, что стоит «ровно», остальное лента сама передвинула */
  const dl=startDelta(t);if(dl===null||dl>=0)return null;const m=Math.ceil(-dl/60000);if(m<1)return null;
  return {kind:"late",m,txt:"Опоздание · "+(m<60?m+" мин":Math.floor(m/60)+" ч"+(m%60?" "+m%60+" мин":""))}}
const MON3=["янв","фев","мар","апр","мая","июн","июл","авг","сен","окт","ноя","дек"];
const metaOf=(li)=>{let m=li.querySelector(".meta");if(!m){m=el("div","meta");const x=li.querySelector(".txt");if(x)x.appendChild(m)}return m};
const metaAdd=(li,n)=>{const m=metaOf(li),p=m.querySelector(".chip.pj");if(p)p.after(n);else m.prepend(n)};
function overLine(t,li){const o=overInfo(t);if(!o)return;li.classList.add(o.kind==="over"?"ov":"lt");li.dataset.ov=o.kind;
  const from=t.due&&t.due<dayISO()?t.due:addDays(dayISO(),-(o.n||1));const b=button("ovl",o.kind==="over"?+from.slice(8)+" "+MON3[+from.slice(5,7)-1]:"в "+t.at);b.title=o.txt+" · нажми: перенести или убрать метку";b.setAttribute("aria-label",b.title);
  b.onclick=(e)=>{e.stopPropagation();const r=b.getBoundingClientRect(),today=dayISO(),x=r.left,y=r.bottom+4;
    popup(x,y,[["✓ Сделано",()=>complete(t,true)],...(o.kind==="over"?[["На сегодня",()=>{pushUndo();lvSlip(t);if(t.due&&t.due<today)dueSync(t,today);save();render()}]]:lvLaterItems(t)),["Не сегодня ›",null,()=>lvOutItems(t,x,y)],
      ...(o.kind==="over"?[]:["-",["Убрать метку",()=>{t.nolate=true;save();render()}]])])};
  metaAdd(li,b)}
function pillBtn(t,cls,title){const pl=button("mins"+cls,"");if(title)pl.title=title;pl.dataset.tid=t.id;wirePill(pl,t);return pl}
function cardBase(t,opt={}){const li=cardCore(t,opt);if(!opt.rail&&!opt.noAt){li.dataset.ovc="1";overLine(t,li)}progChip(li,t,opt);tagChips(li,t);return li}
function cardCore(t,opt={}){
  const li=el("div","card"+(t.done?" done":"")+(t.carry&&!t.done&&t.where==="today"?" carry":""));
  const ck=el("button","ck",t.done?"✓":"");ck.setAttribute("aria-label","Отметить");
  ck.onclick=(e)=>{e.stopPropagation();if(ckGuard(t,e))return;pushUndo();if(t.done){reopen(t);save();render()}else complete(t,true)};
  li.appendChild(ck);
  const txt=el("div","txt"); txt.appendChild(el("span","nm",t.name||"Без названия"));
  /* 4.0: главное и важное — значок в кружке отметки (текст не сдвигается), главное — с подсветкой карточки, важное — с уголком */
  const ln=HOME_DAY();if(ln?isMain(t):isPick(t)){const st=ln||!!t.pick.star;li.classList.add("picked",st?"pk-star":"pk-imp");
    if(!t.done){ck.classList.add("pkc");ck.textContent=st?"★":"◆"}ck.title=ln?"Главное":st?"Главное дело дня":"Важное дело дня"}
  li.classList.add(t.type==="работа"?"is-work":"is-dela");
  if(!ln&&(t.prio==="hi"||t.prio==="lo"))li.classList.add("prio-"+t.prio);   /* 12.12 (OPEN п. 77): важность задачи — высокая / обычная / низкая */
  const quiet=!!opt.v&&t.type!=="сценарий"&&!t.routine;
  const meta=el("div","meta"); const p=proj(t.project);
  if(mzCol(t)&&!t.done)meta.appendChild(mzPlace(t));
  if(t.type==="дела"&&t.where==="backlog"&&t.col&&!t.done){const cc=(S.cols||[]).find((x)=>x.id===t.col);if(cc)meta.appendChild(el("span","chip pc-gray",cc.name))}
  if(p&&!opt.noProject){const c=el("span","chip pj pc-"+p.color,p.name);c.style.setProperty("--pjc","var(--pc-"+p.color+", var(--pc-gray))");meta.appendChild(c)}   /* 10.12: тихая плашка — серый текст и цветная точка */
  if(checkTxt(t)&&!opt.v)meta.appendChild(ckTag(t));
  if(t.tpl&&!t.link)meta.appendChild(icoLabel(el("span","chip pc-gray"),"⚙ ядро",12));
  if(t.push&&!t.done&&!quiet){const b=el("span","bellm");b.innerHTML=ico("bell",13);b.title="Пуш в Telegram: "+pushLabel(t.push.before);meta.appendChild(b)}
  const kids=kidsOf(t).length;
  if(kids&&!t.link){const shut=["pre","post"].some((r)=>FOLD.has(r+":"+t.id)&&S.tasks.some((k)=>k.link===t.id&&(k.rel==="pre")===(r==="pre")));
    const f=button("ftog");
    f.innerHTML='<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+(shut?"M6 9l6 6 6-6":"M6 15l6-6 6 6")+'"/></svg>';f.title=shut?"Показать пред- и подзадачи":"Скрыть пред- и подзадачи";f.setAttribute("aria-label",f.title);
    if(opt.v){const ks=kidsOf(t);f.appendChild(el("span","fcnt",ks.filter((k)=>k.done).length+"/"+ks.length))}
    f.onclick=(e)=>{e.stopPropagation();["pre","post"].forEach((r)=>{const k=r+":"+t.id;if(shut)FOLD.delete(k);else FOLD.add(k)});saveFold();render()};meta.appendChild(f)}
  /* канбан: превью описания в две строки (целиком — в раскрытой карточке); отдельного значка «описание» нет */
  if(quiet&&t.desc){const d=el("span","desc kdesc",t.desc);d.title=t.desc;meta.appendChild(d)}
  if(quiet){const w=cardInds(t,li);if(w)meta.appendChild(w)}
  if(t.desc&&!quiet){const d=el("span","desc"+(DESCX.has(t.id)?" open":""),t.desc);d.dataset.did=t.id;meta.appendChild(d);
    const g=button("cktag dtag"+(DESCX.has(t.id)?" on":""),DESCX.has(t.id)?"свернуть ▴":"ещё ▾");g.hidden=true;g.dataset.did=t.id;g.title="Описание целиком / свернуть";
    g.onclick=(e)=>{e.stopPropagation();if(DESCX.has(t.id))DESCX.delete(t.id);else DESCX.add(t.id);saveDescx();render()};meta.appendChild(g)}
  if(meta.children.length)txt.appendChild(meta);
  if(opt.v){
    li.classList.add("v");
    const top=el("div","top");top.appendChild(li.firstChild);top.appendChild(txt);
    if(!t.done&&!isCheck(t)&&!isLook(t))top.appendChild(pillBtn(t," kp","Старт/пауза. ПКМ — время"));
    if(!ln&&!t.done&&!t.min&&!t.link&&!isLook(t)&&(t.type==="дела"||t.type==="работа")&&!t.routine)top.appendChild(mzZap(t));
    li.appendChild(top);
    {const l=opt.rail?null:lookLinks(t);if(l){l.classList.toggle("two",!isLook(t));top.appendChild(l)}if(isLook(t))li.classList.add("look")}   /* 17.12 (п. 133, 137): материалы и чат — значками справа */
    if(t.min){const pr=el("div","prog"),i=el("i");
      i.style.width=Math.min(100,Math.round((spentOf(t)/60000)/t.min*100))+"%";pr.appendChild(i);li.appendChild(pr)}
    if(!(t.min||(checkTxt(t)&&!quiet)||atSpan(t,opt)))return li;
    const r2=el("div","row2");
    r2.appendChild(el("span","pmeta",t.min?Math.round(spentOf(t)/60000)+" из "+t.min:""));
    if(checkTxt(t)&&!quiet)r2.appendChild(ckTag(t));
    const right=el("div","r2r");
    {const a=atSpan(t,opt);if(a)right.appendChild(a)}
    r2.appendChild(right);
    li.appendChild(r2);
    return li;
  }
  li.appendChild(txt);if(isLook(t))li.classList.add("look");
  {const l=opt.rail||opt.noAt?null:lookLinks(t);if(l)li.appendChild(l)}
  {const a=atSpan(t,opt);if(a)li.appendChild(a)}
  if(t.done){const sp=t.spent||0;
    if(sp>0||t.min){const c=el("span","mins done-t"+(t.min&&sp>t.min*60000?" late":" early"),fmtSpent(sp));li.appendChild(c)}}
  else if(!isCheck(t)&&!isLook(t)){if(!ln&&!t.min&&!t.link&&(t.type==="дела"||t.type==="работа")&&!t.routine&&!opt.rail)li.appendChild(mzZap(t));li.appendChild(pillBtn(t,opt.hot?" hot":""))}
  return li;
}

