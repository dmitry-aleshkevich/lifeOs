/* ---------- «Спланировать»: задачи на сегодня с длительностью, но без времени, встают в свободные окна с этой минуты до 23:00 ---------- */
const PL_END=23*60,PL_GAP=10,PL_STEP=5;
const hm2m=(s)=>{const m=/^(\d{1,2}):(\d\d)$/.exec(s||"");return m?+m[1]*60+ +m[2]:null};
const m2hm=(n)=>String(Math.floor(n/60)%24).padStart(2,"0")+":"+String(n%60).padStart(2,"0");
/* минуты от полуночи того дня, который считается сегодняшним (после полуночи — больше 24:00) */
function planNow(){const d=new Date(NOW()),m=d.getHours()*60+d.getMinutes();return d.getHours()<4?m+1440:m}
const planIsToday=(t,day)=>t.type==="дела"?(t.due?t.due===day||(t.where==="today"&&t.due<day):t.where==="today"):(!t.due||t.due<=day?t.status==="todo"||t.status==="doing":t.due===day);
/* пред- и постзадачи без своего времени идут вплотную к главной: их время потом расставит цепочка */
const planKids=(t,rel)=>S.tasks.filter((k)=>k.link===t.id&&k.rel===rel&&(k.aa||!k.at)&&!k.done).reduce((a,k)=>a+(k.min||15),0);
function planBusy(day,now){
  const out=[];
  S.tasks.forEach((t)=>{if(t.done||t.archived||t.type==="сценарий")return;
    if(t.tm&&t.tm.run){const left=Math.ceil((leftOf(t)||0)/60000);out.push([now,now+Math.max(left,PL_STEP)])}
    const at=hm2m(t.at);if(at===null)return;
    const par=t.link?byId(t.link):null,ref=par||t;
    const on=t.due?t.due===day:ref.type==="дела"?ref.where==="today":ref.status==="todo"||ref.status==="doing"||ref.status==="wait";
    if(!on)return;const s=at<240?at+1440:at;out.push([s,s+(t.min||15)])});
  return out.sort((a,b)=>a[0]-b[0])}
/* первое окно нужной длины: от соседей отступаем на перерыв */
function planSlot(busy,from,len){
  let s=from;
  for(const [a,b] of busy){if(s+len+PL_GAP<=a)break;if(b+PL_GAP>s)s=Math.ceil((b+PL_GAP)/PL_STEP)*PL_STEP}
  return s+len<=PL_END?s:null}
function planDay(){
  const day=dayISO(),now=planNow(),from=Math.ceil(now/PL_STEP)*PL_STEP,busy=planBusy(day,now);
  const list=S.tasks.filter((t)=>(t.type==="дела"||t.type==="работа")&&!t.done&&!t.archived&&!t.routine&&!t.link&&!t.tpl&&!t.tm&&!t.at&&t.min>0&&planIsToday(t,day));
  list.sort((a,b)=>(a.type==="работа")-(b.type==="работа"));
  const put=[],miss=[];
  list.forEach((t)=>{const pre=t.box?0:planKids(t,"pre"),post=t.box?0:planKids(t,"post"),len=pre+t.min+post,s=planSlot(busy,from,len);
    if(s===null){miss.push(t);return}
    put.push({id:t.id,name:t.name,from:s,to:s+len,at:m2hm(s+pre)});busy.push([s,s+len]);busy.sort((a,b)=>a[0]-b[0])});
  return{day,put,miss}}
function planAccept(p){
  pushUndo();
  p.put.forEach((x)=>{const t=byId(x.id);if(!t||t.done||t.at)return;t.at=x.at;t.due=p.day;delete t.aa;
    if(t.type==="дела")t.where="today";
    S.tasks.filter((k)=>k.link===t.id&&k.aa).forEach((k)=>{k.at="";delete k.aa})});
  logA("спланировано задач: "+p.put.length);save();render()}
function planClose(){const p=document.getElementById("plpop");if(p)p.remove()}
function planOpen(){
  if(document.getElementById("plpop")){planClose();return}
  const p=planDay();
  if(!p.put.length&&!p.miss.length){note("Нечего расставлять: нужны задачи на сегодня с длительностью, но без времени");return}
  const pop=el("div","npop plpop");pop.id="plpop";
  const h=el("div","nph");h.appendChild(el("b","","План до 23:00"));
  const x=el("button","fbx","×");x.type="button";x.setAttribute("aria-label","Закрыть");x.onclick=planClose;h.appendChild(x);pop.appendChild(h);
  p.put.slice().sort((a,b)=>a.from-b.from).forEach((i)=>{const r=el("div","plr");r.dataset.id=i.id;r.append(el("time","",m2hm(i.from)+"–"+m2hm(i.to)),el("span","",i.name));pop.appendChild(r)});
  if(p.miss.length)pop.appendChild(el("div","npn plmiss","Не поместились, останутся без времени: "+p.miss.map((t)=>t.name).join(", ")));
  if(p.put.length){const f=el("div","plf"),ok=el("button","chipb on","Принять"),no=el("button","chipb","Отмена");ok.type=no.type="button";ok.id="plok";
    ok.onclick=()=>{planClose();planAccept(p);note("Расставил: "+p.put.length+" · Cmd+Z вернёт")};no.onclick=planClose;f.append(ok,no);pop.appendChild(f)}
  pop.addEventListener("click",(e)=>e.stopPropagation());
  pop.addEventListener("keydown",(e)=>{if(e.key==="Escape"){e.stopPropagation();planClose()}});
  document.body.appendChild(pop)}
document.getElementById("plbtn").onclick=(e)=>{e.stopPropagation();planOpen()};
document.addEventListener("pointerdown",(e)=>{if(document.getElementById("plpop")&&!e.target.closest("#plpop,#plbtn"))planClose()});
