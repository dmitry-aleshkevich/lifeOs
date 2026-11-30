/* ---------- Главная: два баннера дня — «Делать крутое» и «Не делать тупое» ----------
   Есть ответ — карточка с кружком отметки слева (как у задачи), клик по тексту правит. Нет ответа — вопрос и поле.
   ✕ убирает баннер до завтра; привычка остаётся. */
const QD={draft:{},edit:null};
function qdInput(day,k,value,done){
  const i=el("input","qd-in");i.type="text";i.maxLength=200;i.value=value;i.placeholder=value?"":"Впиши ответ";i.setAttribute("aria-label",DQ[k].ask);i.dataset.q=k;
  let over=false;const put=(ok)=>{if(over)return;over=true;const v=i.value.trim();delete QD.draft[day+k];QD.edit=null;
    if(ok&&v&&v!==dailyText(day,k)){dailySet(day,k,v);logA("ответ: "+DQ[k].name);save()}render()};
  i.oninput=()=>{QD.draft[day+k]=i.value};
  i.onkeydown=(e)=>{if(e.key==="Enter"){e.preventDefault();if(i.value.trim()||done)put(true)}else if(e.key==="Escape"){e.stopPropagation();put(false)}};
  i.commit=()=>{if(i.value.trim()||done)put(true)};   /* клик мимо — то же, что Enter */
  return i}
function qdCard(day,k){
  const x=dailyOf(day,k)||{},id=DQ[k].id,has=!!x.text,done=has&&habitDone(id,day),editing=QD.edit===k;
  const c=el("div","qd-c "+k+(done?" done":"")+(has?"":" empty"));c.dataset.q=k;
  if(has){const ck=el("button","qd-ck",done?"✓":"");ck.type="button";ck.setAttribute("aria-label",done?"Снять отметку":"Отметить");ck.setAttribute("aria-pressed",done);
    ck.onclick=()=>{setHabit(id,day,!done);logA((done?"снято: ":"отмечено: ")+DQ[k].name);save();render()};c.appendChild(ck)}
  const t=el("div","qd-t");t.appendChild(el("small",null,DQ[k].name));
  if(has&&!editing){const b=el("b",null,x.text);b.title="Изменить";b.onclick=()=>{QD.edit=k;render();const i=document.querySelector('.qd-in[data-q="'+k+'"]');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}};t.appendChild(b)}
  else{if(!has)t.appendChild(el("span","qd-q",DQ[k].ask));const draft=QD.draft[day+k];t.appendChild(qdInput(day,k,draft!==undefined?draft:x.text||"",editing))}
  c.appendChild(t);
  const close=el("button","qd-x","✕");close.type="button";close.title="Скрыть до завтра";close.setAttribute("aria-label",close.title);
  close.onclick=()=>{dailyPut(day,k,{hide:true});delete QD.draft[day+k];QD.edit=null;logA("баннер скрыт: "+DQ[k].name);save();render()};
  c.appendChild(close);return c}
function dailyBanners(){
  const day=dayISO(),w=el("div","qd");
  Object.keys(DQ).forEach((k)=>{if(!(dailyOf(day,k)||{}).hide)w.appendChild(qdCard(day,k))});
  return w.children.length?w:null}
