/* ---------- зависшие задачи: стоит в «Сегодня» (Дела) или «В работу» / «В процессе» (Работа) и 3 дня не сделана — предлагаем маленький шаг ---------- */
const STUCK_DAYS=3,STEP_MIN=10;
const stuckActive=(t)=>!t.done&&!t.archived&&!t.routine&&!t.tpl&&!t.link&&(t.type==="дела"?t.where==="today":t.type==="работа"&&(t.status==="todo"||t.status==="doing"));
const daysSince=(a,b)=>Math.round((fromISO(b)-fromISO(a))/864e5);
/* вызывается при каждом сохранении: помним, с какого дня задача «в деле»; ушла или сделана — забываем */
function stuckMark(){if(!S)return;const day=dayISO();
  S.tasks.forEach((t)=>{if(stuckActive(t)){if(!t.since)t.since=day}else if(t.since){delete t.since;delete t.snooze}})}
/* сколько дней висит, если пора предложить шаг; иначе 0 */
function stuckDays(t){
  if(!t.since||!stuckActive(t))return 0;const day=dayISO(),n=daysSince(t.since,day);
  if(n<STUCK_DAYS||t.snooze&&day<t.snooze)return 0;
  return S.tasks.some((k)=>k.link===t.id&&k.rel==="pre"&&!k.done)?0:n}
const stuckLater=(t)=>{t.snooze=addDays(dayISO(),STUCK_DAYS)};
const stuckWord=(n)=>n%10===1&&n%100!==11?"день":n%10>=2&&n%10<=4&&(n%100<10||n%100>20)?"дня":"дней";
function stuckBox(t,n){
  const w=el("div","stuck");["click","pointerdown","dblclick","contextmenu","touchstart"].forEach((ev)=>w.addEventListener(ev,(e)=>e.stopPropagation()));
  const open=UI.stuck&&UI.stuck.id===t.id;
  const q=el("button","stq","✨ Висит "+n+" "+stuckWord(n)+". Какой маленький шаг можно сделать?");q.type="button";
  q.onclick=()=>{UI.stuck=open?null:{id:t.id,txt:""};render()};w.appendChild(q);
  if(!open)return w;
  const r=el("div","stf"),inp=el("input","sti");inp.type="text";inp.maxLength=200;inp.placeholder="Маленький шаг";inp.value=UI.stuck.txt;
  inp.oninput=()=>{UI.stuck.txt=inp.value};
  const add=()=>{const v=inp.value.trim();if(!v){inp.focus();return}UI.stuck=null;stuckLater(t);addSub(t,"pre",v,STEP_MIN,false);UI.sub=null;FOLD.delete("pre:"+t.id);render()};
  inp.onkeydown=(e)=>{e.stopPropagation();if(e.key==="Enter")add();else if(e.key==="Escape"){UI.stuck=null;render()}};
  const ok=el("button","chipb on","Добавить"),no=el("button","chipb","Не сейчас");ok.type=no.type="button";ok.onclick=add;
  no.onclick=()=>{pushUndo();stuckLater(t);UI.stuck=null;logA("маленький шаг отложен "+nmq(t));save();render()};
  r.append(inp,ok,no);w.appendChild(r);setTimeout(()=>{if(!w.contains(document.activeElement))inp.focus()},0);return w}
