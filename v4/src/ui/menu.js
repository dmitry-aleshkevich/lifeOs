/* ---------- всплывающее меню: ПКМ или долгое нажатие ---------- */
function closePop(){document.querySelectorAll(".pop").forEach((n)=>n.remove());document.querySelectorAll("[aria-haspopup][aria-expanded=true]").forEach((b)=>b.setAttribute("aria-expanded","false"))}
/* пункт [название, действие] или [название, null, ()=>список]: список раскрывается при наведении рядом, на телефоне — по нажатию вместо меню.
   20.12: четвёртым — {ic — иконка, hint — серым справа, off — нельзя}; вместо пункта — {head:"заголовок"} или {days:[[«пн», действие, подсказка]]} */
function popup(x,y,items){closePop();
  const hover=window.matchMedia&&matchMedia("(hover:hover)").matches;let fly=null,tm=null;
  const shut=()=>{if(fly){fly.remove();fly=null}},keep=()=>clearTimeout(tm);
  const box=(list,main)=>{const p=el("div","pop");
    list.forEach((it)=>{if(it==="-"){p.appendChild(el("hr"));return}
      if(it.head){p.appendChild(el("div","pop-h",it.head));return}
      if(it.days){const r=el("div","pop-d");it.days.forEach(([l,f,tip])=>{const b=button(null,l);b.title=tip;b.setAttribute("aria-label",tip);b.onclick=(e)=>{e.stopPropagation();closePop();f()};if(main&&hover)b.onmouseenter=()=>{keep();if(fly)tm=setTimeout(shut,250)};r.appendChild(b)});p.appendChild(r);return}
      const o=it[3]||{},b=o.ic?icoTxt(button(null),o.ic,it[0],16):icoLabel(button(null),it[0]);const more=it[2];if(more)b.classList.add("has");
      if(o.hint){b.classList.add("hinted");b.appendChild(el("small",null,o.hint))}if(o.off)b.disabled=true;
      const open=()=>{if(fly&&fly.of===b)return;shut();fly=box(it[2](),false);fly.classList.add("flyout");fly.of=b;fly.onmouseenter=keep;document.body.appendChild(fly);
        const r=p.getBoundingClientRect(),w=fly.offsetWidth,h=fly.offsetHeight;
        let left=r.right-2;if(left+w>innerWidth-8)left=r.left-w+2;
        fly.style.left=Math.max(8,left)+"px";fly.style.top=Math.max(8,Math.min(b.getBoundingClientRect().top-6,innerHeight-h-8))+"px"};
      b.onclick=(e)=>{e.stopPropagation();if(more){if(hover)open();else popup(x,y,more());return}closePop();it[1]()};
      if(main&&hover)b.onmouseenter=()=>{keep();if(more)open();else if(fly)tm=setTimeout(shut,250)};
      p.appendChild(b)});
    return p};
  const p=box(items,true);document.body.appendChild(p);
  const w=p.offsetWidth,h=p.offsetHeight;
  p.style.left=Math.max(8,Math.min(x,innerWidth-w-8))+"px";p.style.top=Math.max(8,Math.min(y,innerHeight-h-8))+"px"}
document.addEventListener("click",(e)=>{
  closePop();
  if(UI.dt&&document.contains(e.target)&&!e.target.closest(".dtbox,.pop")&&!e.target.closest('.card[data-cid="'+UI.dt+'"]')){   /* клик мимо окна даты (в пустое место или по другой карточке) */const D=UI.dtd,tk=D&&D.chosen&&byId(D.id);if(tk){pushUndo();dueSync(tk,D.due);if(D.at)lnRulePut(tk,D.k,D.at,!!tk.till);save()}   /* выбрал день и кликнул мимо — день сохраняется */
    UI.dt=null;UI.dtd=null;render();return}
  if(UI.sub&&document.contains(e.target)&&!e.target.closest(".subqa,.plus,.pop,.toast")){UI.sub=null;render();return}
  if(!UI.open||!document.contains(e.target))return;
  if(document.body.classList.contains("tpeek")&&!e.target.closest("#bar1"))return;   /* 11.12: панель справа не закрывается кликом по доске — ✕ или Esc */
  if(e.target.closest(".card,.pop,.toast,.qa,.bar,.head,.foot"))return;
  UI.open=null;UI.sub=null;UI.dt=null;render()});
function onMenu(node,open){
  let tm=null,fired=false,sx=0,sy=0;
  node.addEventListener("contextmenu",(e)=>{e.preventDefault();open(e.clientX,e.clientY)});
  node.addEventListener("touchstart",(e)=>{fired=false;const p=e.touches[0];sx=p.clientX;sy=p.clientY;
    tm=setTimeout(()=>{fired=true;open(sx,sy)},500)},{passive:true});
  const stop=()=>clearTimeout(tm);
  node.addEventListener("touchmove",stop,{passive:true});node.addEventListener("touchcancel",stop);
  node.addEventListener("touchend",(e)=>{stop();if(fired)e.preventDefault()});
  node.addEventListener("click",(e)=>{if(fired){e.stopImmediatePropagation();e.preventDefault();fired=false}},true)}
function wirePill(b,t){
  b.onclick=(e)=>{e.stopPropagation();if(t.tm&&!b.classList.contains("play")&&!e.target.closest(".pi")){complete(t);return}toggleT(t)};
  onMenu(b,(x,y)=>{
    const items=[];
    if(t.tm){
      items.push([t.tm.run?"⏸ Пауза":"▶ Продолжить",()=>toggleT(t)],"-");
      if(!t.tm.sw)[1,5,10,15].forEach((m)=>items.push(["+ "+m+" мин",()=>addT(t,m)]));
    }else{
      [5,10,15,25,30,45,60].forEach((m)=>items.push([(t.min===m?"✓ ":"    ")+m+" мин",()=>{pushUndo();t.min=m;save();render()}]));
      items.push(["Своё число…",()=>{const v=parseInt(prompt("Минут:",String(t.min||20)),10);if(v>0){pushUndo();t.min=v;save();render()}}],
        ["Без времени (секундомер)",()=>{pushUndo();t.min=0;save();render()}]);
    }
    items.push("-",["✓ Готово",()=>complete(t)]);
    popup(x,y,items)});
  paintPill(b,t)}

