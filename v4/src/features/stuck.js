/* ---------- зависшие задачи: стоит в «Сегодня» (Дела) или «В работу» / «В процессе» (Работа) и 3 дня не сделана — предлагаем маленький шаг ---------- */
const STUCK_DAYS=3,STEP_MIN=10;
const stuckActive=(t)=>!t.done&&live(t)&&(t.type==="дела"?t.where==="today":t.type==="работа"&&(t.status==="todo"||t.status==="doing"));
const daysSince=(a,b)=>Math.round((fromISO(b)-fromISO(a))/864e5);
/* вызывается при каждом сохранении: помним, с какого дня задача «в деле»; ушла или сделана — забываем */
function stuckMark(){if(!S)return;const day=dayISO();
  S.tasks.forEach((t)=>{if(stuckActive(t)){if(!t.since)t.since=day}else if(t.since){delete t.since;delete t.snooze}kbAgeMark(t,day)})}
/* 08.12: канбан Работы — задача долго в одной колонке («В работу» 14 дн, «В процессе» и «Жду» 7 дн) получает мягкую красную метку.
   kbSt/kbAt — в какой колонке и с какого дня; ✕ на метке (kbOff) убирает её до смены колонки; S.kbOldOff — выключить метки совсем */
const KB_OLD={todo:14,doing:7,wait:7};
function kbAgeMark(t,day){
  if(t.type==="работа"&&!t.done&&live(t)&&KB_OLD[t.status]){if(t.kbSt!==t.status){t.kbAt=t.kbSt===undefined&&t.since&&t.since<day?t.since:day;t.kbSt=t.status;delete t.kbOff}}
  else if(t.kbSt!==undefined){delete t.kbSt;delete t.kbAt;delete t.kbOff}}
function kbOld(t){if(S.kbOldOff||!t.kbAt||t.kbSt!==t.status||t.done||t.kbOff===t.kbAt||!KB_OLD[t.status])return 0;
  const n=daysSince(t.kbAt,dayISO());return n>=KB_OLD[t.status]?n:0}
/* сколько дней висит, если пора предложить шаг; иначе 0 */
function stuckDays(t){
  if(!t.since||!stuckActive(t))return 0;const day=dayISO(),n=daysSince(t.since,day);
  if(n<STUCK_DAYS||t.snooze&&day<t.snooze)return 0;
  return S.tasks.some((k)=>k.link===t.id&&k.rel==="pre"&&!k.done)?0:n}
const stuckLater=(t)=>{t.snooze=addDays(dayISO(),STUCK_DAYS)};
const stuckWord=(n)=>n%10===1&&n%100!==11?"день":n%10>=2&&n%10<=4&&(n%100<10||n%100>20)?"дня":"дней";
/* 17.12 (п. 137): «висит» — маленький «!» рядом с проектом; вопрос про маленький шаг открывается по нажатию */
function stuckMk(t,c){const n=stuckDays(t),k=kbOld(t),d=n||k;if(!d)return;if(k)c.classList.add("kold");
  const b=button("stq","!");b.title="Висит "+d+" "+stuckWord(d)+" · нажми: маленький шаг";b.setAttribute("aria-label",b.title);const open=UI.stuck&&UI.stuck.id===t.id;
  b.onclick=(e)=>{e.stopPropagation();UI.stuck=open?null:{id:t.id,txt:""};render()};const m=metaOf(c),a=m.querySelector(".ovl");if(a)a.after(b);else metaAdd(c,b);
  if(open)c.appendChild(stuckBox(t,d,k))}
function stuckBox(t,n,old){
  const w=el("div","stuck");["click","pointerdown","dblclick","contextmenu","touchstart"].forEach((ev)=>w.addEventListener(ev,(e)=>e.stopPropagation()));
  w.appendChild(el("div","stt","Висит "+n+" "+stuckWord(n)+". Какой маленький шаг можно сделать?"));
  const r=el("div","stf"),inp=el("input","sti");inp.type="text";inp.maxLength=200;inp.placeholder="Маленький шаг";inp.value=UI.stuck.txt;
  inp.oninput=()=>{UI.stuck.txt=inp.value};
  const add=()=>{const v=inp.value.trim();if(!v){inp.focus();return}UI.stuck=null;stuckLater(t);addSub(t,"pre",v,STEP_MIN,false);UI.sub=null;FOLD.delete("pre:"+t.id);render()};
  inp.onkeydown=(e)=>{e.stopPropagation();if(e.key==="Enter")add();else if(e.key==="Escape"){UI.stuck=null;render()}};
  const ok=el("button","chipb on","Добавить"),no=el("button","chipb","Не сейчас");ok.type=no.type="button";ok.onclick=add;
  no.onclick=()=>{pushUndo();stuckLater(t);UI.stuck=null;logA("маленький шаг отложен "+nmq(t));save();render()};
  r.append(inp,ok,no);
  if(old){const x=button("chipb oldtag","Убрать метку");x.title="Не показывать, пока задача в этой колонке";x.onclick=()=>{pushUndo();t.kbOff=t.kbAt;stuckLater(t);UI.stuck=null;logA("метка «висит» убрана "+nmq(t));save();render()};r.appendChild(x)}
  w.appendChild(r);setTimeout(()=>{if(!w.contains(document.activeElement))inp.focus()},0);return w}

/* «Жду»: маленькое окошко «чьего или чего жду» на карточке со статусом «Жду» (Работа) или в колонке «Жду» (Дела) */
const waitOn=(t)=>!t.done&&(t.type==="работа"?t.status==="wait":t.where==="wait");
function waitBox(t){
  const w=el("div","waitb");["click","pointerdown","dblclick","contextmenu","touchstart"].forEach((ev)=>w.addEventListener(ev,(e)=>e.stopPropagation()));
  const edit=UI.waitEdit===t.id;
  if(!edit){const b=button("wtq"+(t.waitFor?" has":""),t.waitFor?"Жду: "+t.waitFor:"＋ Чьего жду?");b.title="Кого или чего жду — нажми, чтобы изменить";b.onclick=()=>{UI.waitEdit=t.id;render()};w.appendChild(b);return w}
  const inp=el("input","wti");inp.type="text";inp.maxLength=80;inp.placeholder="Кого или чего жду?";inp.value=t.waitFor||"";
  let fin=false;const done=(keep)=>{if(fin)return;fin=true;UI.waitEdit=null;if(keep){const v=inp.value.trim();if(v!==(t.waitFor||"")){pushUndo();if(v)t.waitFor=v;else delete t.waitFor;logA("жду: "+nmq(t));save()}}render()};
  inp.onkeydown=(e)=>{e.stopPropagation();if(e.key==="Enter")done(true);else if(e.key==="Escape")done(false)};
  inp.onblur=()=>done(true);
  w.appendChild(inp);setTimeout(()=>inp.focus(),0);return w}
