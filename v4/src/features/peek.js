/* ---------- 11.12 (OPEN п. 47) · канбан на компьютере: открытая задача — панель справа, без затемнения.
   Доска остаётся живой: клик по другой карточке переключает панель, по той же — закрывает; ✕ и Esc — закрыть.
   Внутри: название, строка свойств, описание и чек-лист (общий panel()), «Материалы» — свободное поле t.mat со ссылками ---------- */
const PEEK_ST={todo:["В работу","blue"],doing:["В процессе","orange"],wait:["Жду","violet"],done:["Готово","green"]};
const PEEK_FOLD=read("lifeos.v4.peekfold")||{};
function tpeekOn(){if(HOME_DAY()&&(UI.view==="home"||lockedPhase()))return true;   /* 20.12 (п. 149): на «Дне», утром и вечером дело открывается рядом, экран не меняется */
  return innerWidth>=1100&&(!UI.view||UI.view==="tasks")&&UI.env==="kanban"}
/* открыли дело, карточки которого на этом экране нет (сегодняшнее из «Дел», сделанное из «Итогов», из проекта или пуша), — та же панель справа */
const tpeekNeed=()=>tpeekOn()||HOME_DAY()&&!!UI.open&&!document.querySelector('#view .card[data-cid="'+UI.open+'"]');
function tpeekClose(){UI.open=null;UI.sub=null;UI.dt=null;render()}
function tpeekPaint(){let d=document.getElementById("peek");if(UI.open&&UI.view==="home"&&HOME_DAY()&&(byId(UI.open)||{}).done)UI.open=null;const t=UI.open&&tpeekNeed()?byId(UI.open):null;
  const lnL=t&&HOME_DAY()&&UI.view==="home"&&!lockedPhase()?document.querySelector(".ln-left"):null;document.body.classList.toggle("tpeek",!!t);document.body.classList.toggle("lnpk",!!lnL);
  if(!t){if(d)d.remove();return}
  const keep=d&&d.dataset.id===t.id?d.querySelector(".pe-sc").scrollTop:0;
  if(!d){d=el("aside");d.id="peek";d.setAttribute("aria-label","Задача");d.addEventListener("click",(e)=>e.stopPropagation());
    /* кнопки не забирают фокус: иначе поле теряет фокус, перерисовка заменяет кнопку и клик пропадает */
    d.addEventListener("pointerdown",(e)=>{if(e.target.closest("button"))e.preventDefault()});document.body.appendChild(d)}
  d.innerHTML="";d.dataset.id=t.id;
  const bar=el("div","pe-bar"),crumb=el("span","pe-cr"),p=S.projects.find((x)=>x.id===t.project);
  crumb.textContent=(t.type==="работа"?"Работа":"Дела")+(p?" › "+p.name:"");
  const mb=button("pe-ib","⋯");mb.title="Меню задачи";mb.onclick=(e)=>{e.stopPropagation();const r=mb.getBoundingClientRect();taskMenu(t,r.right-250,r.bottom+4)};
  const x=button("pe-ib","✕");x.title="Закрыть (Esc)";x.setAttribute("aria-label","Закрыть");x.onclick=tpeekClose;
  bar.append(crumb,mb,x);
  const sc=el("div","pe-sc");
  const h=el("h2","pe-ti");h.textContent=t.name;h.title="Нажми, чтобы переименовать";h.onclick=()=>editName(h,t);
  /* свойства — одной строкой фишек */
  const ch=el("div","pe-ch"),chip=(txt,cls,fn,tt)=>{const c=icoLabel(button("pe-c"+(cls?" "+cls:"")),txt,14);if(tt)c.title=tt;if(fn)c.onclick=(e)=>{e.stopPropagation();fn(c)};else c.disabled=true;ch.appendChild(c);return c};
  if(t.type==="работа"){const st=PEEK_ST[t.done?"done":t.status]||PEEK_ST.todo,c=chip(st[0],"st",(c)=>{const r=c.getBoundingClientRect();
      popup(r.left,r.bottom+6,Object.keys(PEEK_ST).filter((k)=>k!=="done").map((k)=>[PEEK_ST[k][0],()=>{pushUndo();t.status=k;save();render()}]))},"Статус");c.style.setProperty("--k","var(--pc-"+st[1]+")");c.classList.add("icl");c.insertAdjacentHTML("afterbegin",ico(KB_ICO[t.done?"done":t.status]||"stTodo",14))}
  if(p){const c=chip(p.name,"pr",null,"Проект");c.style.setProperty("--k","var(--pc-"+(p.color||"gray")+")")}
  chip("📅 "+((t.at||t.due||t.till)?dateLabel(t):""),"",()=>{UI.dt=t.id;UI.dtd=null;render()},"Дата и время");
  {const spent=Math.round(((t.acc||0)+(t.tm&&t.tm.run?NOW()-t.tm.seg:0))/6e4);
    chip("⏱ "+(spent?spent+" / ":"")+(t.min?t.min:"—"),"",null,"Потрачено / оценка, мин")}
  if(!t.done){const r=t.tm&&t.tm.run;const gc=chip(r?"❚❚":"▶","go",()=>{toggleT(t);render()},r?"Пауза":"Старт");gc.setAttribute("aria-label",gc.title)}
  const pn=panel(t);sc.append(h,ch);if(HOME_DAY()&&lvOk(t)&&!t.link&&dlOnDay(t,dayISO()))sc.append(lvActs(t));sc.append(pn);   /* 20.12 (п. 149): те же три ответа, что на «Сейчас» */
  /* чек-лист сворачивается (запоминается на устройстве) */
  {const cl=pn.querySelector(".cl"),n=(t.check||[]).length,dn=(t.check||[]).filter((c)=>c.done).length;
    if(cl&&n){const fold=!!PEEK_FOLD[t.id],hd=button("pe-clh"+(fold?" fold":""));hd.title="Чек-лист";hd.append(icoEl("list",15,"pe-cli"),el("span","sr","Чек-лист"),el("small",null,dn+"/"+n),el("span","pe-tw",fold?"▸":"▾"));
      hd.onclick=()=>{if(fold)delete PEEK_FOLD[t.id];else PEEK_FOLD[t.id]=1;write("lifeos.v4.peekfold",PEEK_FOLD);render()};cl.before(hd);if(fold)cl.style.display="none"}}
  /* материалы */
  const mh=el("div","pe-mh");icoTxt(mh,"clip","Материалы",14);
  const links=(t.mat||"").match(/https?:\/\/[^\s)]+/g)||[];
  const lw=el("div","pe-ln");links.forEach((u)=>{const a=el("a","pe-a");a.href=u;a.target="_blank";a.rel="noopener";let host=u;try{host=new URL(u).hostname.replace(/^www\./,"")}catch{}icoLabel(a,"🔗 "+host,13);lw.appendChild(a)});
  const ta=el("textarea","pe-mat");ta.placeholder="Пиши здесь… ссылки, заметки, референсы";ta.value=t.mat||"";
  ta.addEventListener("focus",pushUndo);ta.oninput=()=>{t.mat=ta.value;if(!t.mat)delete t.mat;save();ta.style.height="auto";ta.style.height=ta.scrollHeight+"px"};ta.onchange=()=>render();
  sc.append(mh);if(links.length)sc.append(lw);sc.append(ta);
  /* на «Дне» лента остаётся на месте: дело открывается слева, поверх «Сейчас» */
  d.style.cssText="";if(lnL){const a=lnL.getBoundingClientRect(),z=lnL.nextSibling;if(a.width>0&&z&&z.getBoundingClientRect().left>a.right-4)d.style.cssText="left:"+a.left+"px;right:auto;width:"+a.width+"px;top:"+Math.max(20,a.top)+"px"}
  d.append(bar,sc);sc.scrollTop=keep;requestAnimationFrame(()=>{ta.style.height="auto";ta.style.height=Math.max(120,ta.scrollHeight)+"px"})}
document.addEventListener("keydown",(e)=>{if(e.key!=="Escape"||!document.body.classList.contains("tpeek"))return;
  const tg=e.target;if(tg&&(tg.tagName==="INPUT"||tg.tagName==="TEXTAREA"||tg.isContentEditable)){tg.blur();return}
  if(document.querySelector(".pop"))return;tpeekClose()});
addEventListener("resize",()=>{if(UI.open&&(!!document.getElementById("peek")!==tpeekNeed()||document.body.classList.contains("lnpk")))render()});
