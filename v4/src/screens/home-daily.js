/* ---------- Главная: два баннера дня — «Делать крутое» и «Не делать тупое» ----------
   Есть ответ — карточка с кружком отметки слева (как у задачи), клик по тексту правит. Нет ответа — вопрос и поле.
   ✕ убирает баннер до завтра; привычка остаётся. */
const QD={draft:{},edit:null};
function qdInput(day,k,value,done){
  const i=el("input","qd-in");i.type="text";i.maxLength=200;i.value=value;i.placeholder=value?"":DQ[k].ask;i.setAttribute("aria-label",DQ[k].ask);i.dataset.q=k;
  let over=false;const put=(ok)=>{if(over)return;over=true;const v=i.value.trim();delete QD.draft[day+k];QD.edit=null;
    if(ok&&v&&v!==dailyText(day,k)){dailySet(day,k,v);logA("ответ: "+DQ[k].name);save()}render()};
  i.oninput=()=>{QD.draft[day+k]=i.value};
  i.onkeydown=(e)=>{if(e.key==="Enter"){e.preventDefault();if(i.value.trim()||done)put(true)}else if(e.key==="Escape"){e.stopPropagation();put(false)}};
  i.commit=()=>{if(i.value.trim()||done)put(true)};   /* клик мимо — то же, что Enter */
  return i}
function qdCard(day,k){
  const x=dailyOf(day,k)||{},id=DQ[k].id,has=!!x.text,done=has&&habitDone(id,day),editing=QD.edit===k;
  const c=el("div","qd-c "+k+(done?" done":"")+(has?"":" empty"));c.dataset.q=k;
  if(has){const ck=button("qd-ck",done?"✓":"");ck.setAttribute("aria-label",done?"Снять отметку":"Отметить");ck.setAttribute("aria-pressed",done);
    ck.onclick=()=>{setHabit(id,day,!done);logA((done?"снято: ":"отмечено: ")+DQ[k].name);save();render()};c.appendChild(ck)}
  const t=el("div","qd-t");{const lb=el("small","qd-l");lb.title=DQ[k].name;lb.innerHTML=ico(k==="cool"?"spark":"ban",17);lb.appendChild(el("span","sr",DQ[k].name));t.appendChild(lb)}
  if(has&&!editing){const b=el("b",null,x.text);b.title="Изменить";b.onclick=()=>{QD.edit=k;render();const i=document.querySelector('.qd-in[data-q="'+k+'"]');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}};t.appendChild(b)}
  else{if(!has)t.appendChild(el("span","qd-q",DQ[k].ask));const draft=QD.draft[day+k];t.appendChild(qdInput(day,k,draft!==undefined?draft:x.text||"",editing))}
  c.appendChild(t);
  const close=button("qd-x","✕");close.title="Скрыть до завтра";close.setAttribute("aria-label",close.title);
  close.onclick=()=>{dailyPut(day,k,{hide:true});delete QD.draft[day+k];QD.edit=null;logA("баннер скрыт: "+DQ[k].name);save();render()};
  c.appendChild(close);return c}
/* 10.12 (OPEN п. 42): вопросы дня задаются утром, в окне выбора тройки; на Главной — только уже отвеченные (отметить кружком) */
function dailyQs(){const day=dayISO(),w=el("div","qd");
  Object.keys(DQ).forEach((k)=>{if(!(dailyOf(day,k)||{}).hide)w.appendChild(qdCard(day,k))});
  return w.children.length?w:null}
function dailyBanners(){
  const day=dayISO(),w=el("div","qd");
  Object.keys(DQ).forEach((k)=>{const x=dailyOf(day,k)||{};if(x.text&&!x.hide)w.appendChild(qdCard(day,k))});
  habitAskLine(habitBanners()).forEach((c)=>w.appendChild(c));
  return w.children.length?w:null}
/* привычки на Главной (INTEGRATION.md п. 0.12): вчера без ответа — один пропуск «в норме», второй подряд — жёстче;
   круглая серия из бота — поздравление, пока его не закроют */
const habitDaysWord=(n)=>n%10===1&&n%100!==11?"день":n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?"дня":"дней";
function habitBanners(){
  const day=dayISO(),y=addDays(day,-1),out=[];
  /* только у привычек, по которым уже есть история: иначе все стандартные привычки сразу дали бы баннеры */
  (S.habits||[]).filter((h)=>!h.auto&&!h.daily&&habitSince(h.id)&&habitApplies(h,y)&&!habitHit(h,y)&&!habitSkipped(h.id,y)&&!((S.habitAt||{})[y+"|"+h.id])).forEach((h)=>{
    const m=habitRun(h,y,true),c=el("div","qd-c habit empty"),t=el("div","qd-t");
    /* 11.12 (п. 53): одна строка — иконка привычки, название, ✓ отметить, ⊖ не считать, ⓘ утешение подсказкой */
    c.classList.add("yb");c.appendChild(icoEl("habits",18,"yb-i"));
    t.appendChild(el("b",null,h.name));t.appendChild(el("small",m>=2?"bad":null,m>=2?"второй день без ответа":"вчера без ответа"));
    const tip=m>=2?"Второй день подряд. Завтра не пропускай, это уже плохо.":"Пропуск один — это в норме. Завтра не пропускай.";
    const btns=el("div","yb-b"),ok=icoBtn("yb-ok","check","Отметить",15),sk=icoBtn("","minusC","Не считать",15),inf=icoBtn("yb-inf","info",tip,15);
    ok.onclick=()=>{setHabit(h.id,y,true);logA("отмечено за вчера: "+h.name);save();render()};
    sk.onclick=()=>{setSkip(h.id,y,true);logA("не считать вчера: "+h.name);save();render()};
    btns.append(ok,sk,inf);c.append(t,btns);out.push(c)});
  Object.entries(S.habitCheer||{}).forEach(([k,v])=>{const h=(S.habits||[]).find((x)=>x.id===v.id);if(!h||(v.day!==day&&v.day!==y))return;
    const c=el("div","qd-c habit done"),t=el("div","qd-t");
    t.appendChild(el("small",null,"Серия"));t.appendChild(icoTxt(el("b"),"flame",h.name+" — "+v.n+" "+habitDaysWord(v.n)+" подряд",16));
    const ok=button("fbtn","Ок");ok.onclick=()=>{delete S.habitCheer[k];save();render()};
    t.appendChild(ok);c.appendChild(t);out.push(c)});
  return out}
