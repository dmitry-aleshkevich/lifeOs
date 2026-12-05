/* ---------- ПКМ и клавиши там, где их не было (PLAN-4.0.md §5) ---------- */
function newAt(day,at){const t=makeTask({name:"Новая задача",min:30,at:at||""},{type:UI.sys,where:UI.sys==="дела"?"today":"",due:day,status:UI.sys==="работа"?"todo":""});
  if(!t)return;if(UI.sys==="дела")dueSync(t,day);save();render();const nm=document.querySelector('[data-cid="'+t.id+'"] .nm');if(nm)editName(nm,t,true)}
document.addEventListener("contextmenu",(e)=>{
  if(!S||e.defaultPrevented||e.target.closest(".card,button,input,textarea,.pop,.rl-ev"))return;
  /* пустое место таймлайна: задача на это время */
  const tl=e.target.closest(".tl");
  if(tl&&(tl.closest("#rail")||UI.env==="timeline")){e.preventDefault();const r=tl.getBoundingClientRect(),h0=+tl.dataset.h0,px=+tl.dataset.px;
    let m=Math.round((h0*60+(e.clientY-r.top)/px*60)/15)*15;m=Math.max(0,Math.min(23*60+45,m));const at=String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
    popup(e.clientX,e.clientY,[["＋ Задача на "+at,()=>newAt(dayISO(),at)],["✨ Спланировать отсюда",()=>planOpen()]]);return}
  /* день календаря */
  const day=e.target.closest(".day[data-date]");
  if(day){e.preventDefault();const k=day.dataset.date;popup(e.clientX,e.clientY,[["＋ Задача на "+k.slice(8,10)+"."+k.slice(5,7),()=>newAt(k,"")]]);return}
  /* шапка колонки канбана */
  const h=e.target.closest(".kb .col h3"),col=h&&h.closest(".col[data-board]");
  if(col){e.preventDefault();const key=col.dataset.key,board=col.dataset.board,it=[];
    if(board==="project"&&key){const p=S.projects.find((x)=>x.id===key);
      if(p){it.push(["Переименовать",()=>{const v=prompt("Название проекта:",p.name);if(v&&v.trim()){pushUndo();p.name=v.trim();save();render()}}],
        ["Цена…",()=>{const v=prompt("Цена проекта (число или текст):",p.price||"");if(v!==null){pushUndo();p.price=v.trim();save();render()}}],
        ["Скрыть проект",()=>{pushUndo();projHide(p,true);save();render()}])}}
    else if(key&&key.startsWith("c:")){const c=(S.cols||[]).find((x)=>x.id===key.slice(2));
      if(c)it.push(["Переименовать",()=>{const v=prompt("Название колонки:",c.name);if(v&&v.trim()){pushUndo();c.name=v.trim();save();render()}}],["Удалить колонку",()=>{pushUndo();colDelete(c);save();render()}])}
    const clr=h.querySelector(".clr");if(clr)it.push(["Очистить колонку",()=>clr.click()]);
    it.push(["＋ Задача сюда",()=>{const a=col.querySelector("[data-a=addtask]");if(a)a.click()}]);
    popup(e.clientX,e.clientY,it)}});
/* N — новая задача, Space — старт/пауза задачи под курсором */
document.addEventListener("keydown",(e)=>{
  const tg=e.target;if(!S||tg&&(tg.tagName==="INPUT"||tg.tagName==="TEXTAREA"||tg.isContentEditable)||e.metaKey||e.ctrlKey||e.altKey)return;
  const k=e.key.toLowerCase();
  if((k==="n"||k==="т")&&(!UI.view||UI.view==="tasks")){const q=document.querySelector('#view .qa input');if(q){e.preventDefault();q.focus();q.scrollIntoView({block:"center"})}}
  else if(k===" "&&typeof PK_HOVER!=="undefined"&&PK_HOVER){const t=byId(PK_HOVER);if(t&&!t.done&&!isCheck(t)){e.preventDefault();toggleT(t);render()}}});

/* ---------- меню «⋯» верхней панели: редкие кнопки (LifeCore, сводка, уведомления) ---------- */
{const mb=document.getElementById("morebtn"),mp=document.getElementById("more");
  const moreShut=()=>{mp.hidden=true;mb.setAttribute("aria-expanded","false")};
  mb.onclick=(e)=>{e.stopPropagation();if(!mp.hidden){moreShut();return}
    const r=mb.getBoundingClientRect();mp.style.top=(r.bottom+6)+"px";mp.style.left=Math.max(8,Math.min(innerWidth-mp.offsetWidth-8,r.right-200))+"px";mp.hidden=false;mb.setAttribute("aria-expanded","true");
    const w=mp.offsetWidth;mp.style.left=Math.max(8,Math.min(innerWidth-w-8,r.right-w))+"px"};
  document.addEventListener("pointerdown",(e)=>{if(!mp.hidden&&!e.target.closest("#more,#morebtn,#npop,#ppop"))moreShut()});
  document.addEventListener("pointerdown",(e)=>{if(UI.pkOpen&&!e.target.closest(".pk-thin,.pop")){UI.pkOpen=false;document.querySelectorAll(".pk-thin.open").forEach((x)=>x.classList.remove("open"))}})}
