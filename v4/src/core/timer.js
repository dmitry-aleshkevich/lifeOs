/* ---------- таймер: один бегущий, остальные замораживаются ---------- */
const NOW=()=>Date.now()+(window.__off||0);
const mmss=(ms)=>{ms=Math.max(0,Math.ceil(ms/1000));return Math.floor(ms/60)+":"+String(ms%60).padStart(2,"0")};
const byId=(id)=>S.tasks.find((t)=>t.id===id);
/* подзадачи (шаги) задачи и есть ли они */
const kidsOf=(t)=>S.tasks.filter((x)=>x.link===t.id);
const hasKids=(t)=>S.tasks.some((x)=>x.link===t.id);
const leftOf=(t)=>!t.tm?null:(t.tm.run?t.tm.end-NOW():t.tm.left);
/* 22.12 (OPEN п. 160): у дела «успеть до» таймер показывает, сколько осталось до срока, — часы, а не минуты дела; пауза их не держит.
   dueOf — срок в мс или 0. tm.dd — день запуска: забытый на ночь таймер не считает до завтрашнего срока. tm.nodl — с каким сроком запустили, когда он уже прошёл: тогда обычный таймер. Лента по-прежнему считает по минутам дела (leftOf) */
function dueOf(t){const m=t&&t.tm;if(!m||m.off||!t.till||t.link||t.done||m.nodl===t.till||lvFixed(t)||t.due&&t.due>dayISO()||(m.dd||dayOf(m.seg))!==dayISO())return 0;
  const a=lnTill(t);return a==null?0:fromISO(dayISO()).getTime()+a*60000}
const showLeft=(t)=>{const d=dueOf(t);return d?d-NOW():leftOf(t)};
const isSw=(t)=>!!t.tm.sw&&!dueOf(t);
const spentOf=(t)=>t.done?(t.spent||0):(t.acc||0)+(t.tm&&t.tm.run?NOW()-t.tm.seg:0);
let AC=null;
function audio(){try{if(!AC){const C=window.AudioContext||window.webkitAudioContext;if(C)AC=new C()}if(AC&&AC.state==="suspended")AC.resume()}catch{}}
window.__ac=()=>AC&&AC.state;
["pointerdown","keydown","touchstart"].forEach((ev)=>document.addEventListener(ev,audio,{capture:true,passive:true}));
function ring(){window.__rings=(window.__rings||0)+1;
  document.title="⏰ Время вышло";setTimeout(()=>{document.title="LifeOS — Beta 4"},4000);
  try{audio();if(!AC)return;
    if(AC.state!=="running"){AC.resume().then(beeps).catch(()=>{});return}
    beeps()}catch{}}
function beeps(){
  try{const t0=AC.currentTime;
    for(let i=0;i<6;i++){const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=i%2?660:880;
      g.gain.setValueAtTime(0.0001,t0+i*0.5);g.gain.exponentialRampToValueAtTime(0.35,t0+i*0.5+0.02);g.gain.exponentialRampToValueAtTime(0.0001,t0+i*0.5+0.4);
      o.connect(g);g.connect(AC.destination);o.start(t0+i*0.5);o.stop(t0+i*0.5+0.45)}}catch{}}
function pauseT(t){const m=t.tm;if(!m||!m.run)return;m.left=m.end-NOW();t.acc=(t.acc||0)+(NOW()-m.seg);logT(t,NOW()-m.seg);m.run=false;m.at=NOW();if(t.type==="работа"&&t.status==="doing")t.status="wait"}
function startT(t){if(t.box){const k=S.tasks.find((x)=>x.link===t.id&&!x.done);if(k)return startT(k)}   /* оболочка запускает свой первый невыполненный шаг */
  audio();
  S.tasks.forEach((x)=>{if(x!==t&&x.tm&&x.tm.run)pauseT(x)});
  if(!t.tm){const sw=!t.min;t.tm={run:true,sw,end:NOW()+(sw?0:t.min*60000),left:0,seg:NOW(),rang:false}}
  else if(!t.tm.run){t.tm.run=true;t.tm.end=NOW()+t.tm.left;t.tm.seg=NOW()}
  if(t.type==="работа"&&!t.done)t.status="doing";
  t.tm.at=NOW();delete t.tm.off;delete t.tm.nodl;t.tm.dd=dayISO();if(dueOf(t)&&dueOf(t)<=NOW())t.tm.nodl=t.till;save();tick();if(t.type==="работа")render();
  else if(S&&UI.view==="home")render();   /* на Главной «Сейчас» и круг сразу показывают идущий таймер */
  try{nowPaint()}catch{}}
function toggleT(t){logA((t.tm&&t.tm.run?"пауза ":"старт ")+nmq(t));if(t.tm&&t.tm.run){pauseT(t);save();tick();if(t.type==="работа")render()}else startT(t)}
function addT(t,min){const add=min*60000;
  if(!t.tm){t.min=(t.min||0)+min;save();render();return}
  if(dueOf(t)){t.till=heroHM(Math.min(1679,Math.max(planNow(),lnTill(t))+min));save();tick();return}   /* отсчёт до срока: прибавить — значит сдвинуть срок */
  if(t.tm.sw)return;
  const l=leftOf(t);const nl=l<0?add:l+add;t.tm.left=nl;if(t.tm.run)t.tm.end=NOW()+nl;t.tm.rang=false;t.tm.at=NOW();save();tick()}
function markDone(t){const was=t.done;
  if(t.tm){if(t.tm.run)pauseT(t);t.tm=null}
  delete t.carry;t.spent=t.acc||0;t.acc=0;t.done=true;t.doneAt=NOW();if(t.type==="работа")t.status="done";logDone(t);if(t.routine&&S&&S.day)phaseCheck();
  if(!was){if(t.habit&&t.hday)setHabit(t.habit,t.hday,true);   /* задача привычки → отметка */
    if(t.prog){progDone(t);setTimeout(()=>progAsk(t),0)}}}   /* задача программы → шаг засчитан, потом «Как прошло?» */
/* снять отметку. У оболочки, где все шаги сделаны, открывается последний шаг — иначе она сразу закроется снова */
function reopen(t){t.done=false;t.doneAt=0;if(t.type==="работа")t.status="todo";
  if(t.box){const ks=kidsOf(t);if(ks.length&&ks.every((k)=>k.done)){const k=ks[ks.length-1];k.done=false;k.doneAt=0;if(k.type==="работа")k.status="todo"}}
  if(t.habit&&t.hday)setHabit(t.habit,t.hday,false);progReopen(t)}
/* quiet (15.12, п. 119): отметили кружком — в фокусе следующая задача сама не стартует, её запускает только кнопка таймера и «Готово» */
function complete(t,quiet){
  logA("готово "+nmq(t));const wasRun=!!(t.tm&&t.tm.run);
  if(t.box)S.tasks.forEach((k)=>{if(k.link===t.id&&!k.done)markDone(k)});
  markDone(t);
  {const par=t.link?byId(t.link):null;   /* закрыт шаг оболочки: идущий таймер переходит к следующему, последний закрывает оболочку */
    if(par&&par.box){const nx=S.tasks.find((x)=>x.link===par.id&&!x.done);if(nx){if(wasRun)startT(nx)}else markDone(par)}}
  save();render();
  if(fOn()){if(!quiet)nextInFocus(t)}else nextInRoutine(t)}
function fmtSpent(ms){const s=Math.round(ms/1000);if(s<60)return s+" с";
  const m=Math.floor(s/60),r=s%60;if(m<60)return m+":"+String(r).padStart(2,"0")+" мин";return Math.floor(m/60)+" ч "+String(m%60).padStart(2,"0")+" мин"}
function pillTime(t){if(dueOf(t))return dlTimerTxt(t);const m=t.tm,l=leftOf(t);return m.sw?mmss(-l):(l<0?"+"+mmss(-l):mmss(l))}
function pillText(t){
  /* значок ▶/❚❚ рисует стиль (кружок слева), в тексте только время */
  const m=t.tm;if(!m)return t.min?String(t.min):"старт";
  return pillTime(t)}
function paintPill(b,t){
  const m=t.tm,l=showLeft(t),over=!!m&&!isSw(t)&&l<0;
  b.classList.toggle("run",!!m&&m.run&&!over);b.classList.toggle("over",over);b.classList.toggle("pause",!!m&&!m.run);
  if(b.classList.contains("play")){const k=m&&m.run?"pause":"play";if(b.dataset.ic!==k||!b.firstElementChild){b.dataset.ic=k;b.innerHTML=ico(k,14)}return}
  if(!m){if(b.firstElementChild||!b.textContent)b.textContent=pillText(t);else if(b.textContent!==pillText(t))b.textContent=pillText(t);return}
  /* запущенный таймер: две зоны — значок ⏸/▶ ставит на паузу и продолжает, время (остальная кнопка) завершает задачу */
  let pi=b.querySelector(":scope>.pi"),pt=b.querySelector(":scope>.pt");
  if(!pi||!pt){b.textContent="";pi=el("span","pi");pt=el("span","pt");b.append(pi,pt)}
  const a=m.run?"pause":"play",x=pillTime(t);if(pi.dataset.ic!==a){pi.dataset.ic=a;pi.innerHTML=ico(a,10)}if(pt.textContent!==x)pt.textContent=x}
function tick(){
  S.tasks.forEach((t)=>{const m=t.tm,d=m&&m.run?dueOf(t):0;if(d){if(d<=NOW()&&m.rdl!==t.till){m.rdl=t.till;save();ring()}return}
    if(m&&m.run&&!m.sw&&!m.rang&&m.end-NOW()<=0){m.rang=true;save();ring()}});
  document.querySelectorAll("[data-tid]").forEach((b)=>{const t=byId(b.dataset.tid);if(t&&!t.done)paintPill(b,t)})}
setInterval(()=>{if(S){tick();const c=document.querySelector("#evb .cd");if(c)c.textContent=endOfDay();if(S.day&&S.day.iso!==dayISO())render()}},500);
document.addEventListener("visibilitychange",()=>{if(S&&document.visibilityState==="visible")tick()});

