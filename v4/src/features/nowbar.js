/* ---------- полоса «Сейчас»: идущий таймер любой системы — главный баннер (PLAN-4.0.md §4, п. 1) ---------- */
function nowTask(){return S&&S.tasks.find((t)=>t.tm&&t.tm.run&&!t.done&&t.type!=="сценарий")}
function nowPaint(){
  const w=document.getElementById("nowbar");if(!w||!S)return;
  const t=nowTask(),show=!!t&&!(S.day&&(morningOn()||(S.day.phase==="evening"&&!peekOn())||S.day.phase==="closed"))&&(!UI.view||UI.view==="tasks"||UI.view==="home");
  w.hidden=true;return;   /* 4.0: Дмитрий 30.11 — большая полоса не нужна; код оставлен, если вернём */
  w.hidden=!show;if(!show){w.dataset.now="";return}
  const left=leftOf(t),sw=t.tm.sw,over=!sw&&left<0,spent=spentOf(t),tot=t.min*60000||1;
  if(w.dataset.now!==t.id||!w.querySelector(".nb-tm")){w.dataset.now=t.id;w.className="nowbar"+(t.type==="работа"?" work":"");w.innerHTML="";
    const p=button("nb-ic");p.innerHTML=ico("pause",16);p.title="Пауза";p.setAttribute("aria-label","Пауза");p.onclick=()=>{toggleT(t);nowPaint()};
    const tx=el("div","nb-tx");tx.append(el("small",null,"Сейчас · "+(t.type==="работа"?"Работа":"Дела")),el("b",null,t.name));
    tx.onclick=()=>{if(UI.sys!==t.type||UI.view!=="tasks"){UI.sys=t.type;UI.view="tasks"}UI.open=t.id;render()};
    const tm=el("span","nb-tm"),bar=el("u","nb-bar");bar.appendChild(el("i"));
    const plus=el("button","fbtn","+5 мин"),done=el("button","fbtn nb-done","✓ Готово");plus.type=done.type="button";
    plus.onclick=()=>{addT(t,5);nowPaint()};done.onclick=()=>complete(t);
    if(sw)plus.hidden=true;
    w.oncontextmenu=(e)=>{e.preventDefault();const c=nowTask();if(c)taskMenu(c,e.clientX,e.clientY)};
    w.append(p,tx,tm,bar,plus,done)}
  const tm=w.querySelector(".nb-tm");
  tm.innerHTML="";tm.append(document.createTextNode(sw?mmss(spent):(over?"+":"")+mmss(Math.abs(left))));
  if(!sw&&t.min)tm.appendChild(el("small",null," / "+mmss(tot)));
  w.classList.toggle("over",over);
  w.querySelector(".nb-bar i").style.width=(sw?0:Math.min(100,spent/tot*100)).toFixed(1)+"%"}
setInterval(()=>{try{nowPaint()}catch{}},1000);
const _startTNow=startT;startT=function(t){_startTNow(t);try{nowPaint()}catch{}};
