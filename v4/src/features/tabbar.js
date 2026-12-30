/* ---------- 08.12 · телефон: нижняя панель (Главная, Дела, Работа, Привычки, «Ещё») и круглая «＋» ----------
   На компьютере и планшете всё как раньше: «Ещё» и «＋» спрятаны стилями (theme.css, max-width:600px). */
const TAB_MORE=["wb","scen","stats","map"];   /* 25.12: «Работа бета» на телефоне живёт в «Ещё» */
function tabMore(onT){
  const vs=document.getElementById("viewSeg");if(!vs)return;
  [...vs.children].forEach((b,i)=>{const k=VIEWS_NAV[i]&&VIEWS_NAV[i][0];if(k)b.dataset.k=k});
  const cur=onT?UI.sys:UI.view,b=el("button","tbmore");b.dataset.k="more";b.title="Ещё";
  b.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="5" cy="12" r="1.8" fill="currentColor"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/><circle cx="19" cy="12" r="1.8" fill="currentColor"/></svg><span>Ещё</span>';
  b.setAttribute("aria-pressed",(innerWidth>600?["scen","map"]:TAB_MORE).includes(cur));
  b.onclick=(e)=>{e.stopPropagation();const r=b.getBoundingClientRect();
    const go=(k)=>()=>{UI.view=k;render()},fb=(k)=>()=>{const x=document.querySelector('#fab [data-kind='+k+']');if(x)x.click()};
    const wide=innerWidth>600,ks=wide?["scen","map"]:TAB_MORE;
    popup(Math.max(8,r.right-210),wide?r.bottom+6:Math.max(8,r.top-230),[...ks.map((k)=>[VIEWS_NAV.find((x)=>x[0]===k)[1],go(k)]),"-",["Восстановить из копии",()=>restoreOpen(Math.max(8,r.right-210),wide?r.bottom+6:Math.max(8,r.top-230))],...(wide?[]:["-",["Баг",fb("bug")],["Заметка",fb("note")],["Экспорт в буфер",fb("exp")]])])};
  vs.appendChild(b);
  let f=document.getElementById("addfab");
  if(!f){f=button("addfab","＋");f.id="addfab";f.title="Новая задача";f.setAttribute("aria-label","Новая задача");f.onclick=addFab;document.body.appendChild(f)}
  f.hidden=UI.view==="map"}
/* «＋»: открыть поле «Новая задача» в списке текущей системы (с Главной и других экранов — в Делах).
   На экране «День» (21.12) — поле «Новое дело» в ленте: сегодняшнее живёт в ленте дня, переход в запас только сбивал */
function addFab(){
  if(UI.view==="home"&&HOME_DAY()&&GRID_ON()){if(gdPhone())GD.sheet=1;render();const i=document.getElementById("gdinp");if(i)i.focus();return}
  const ln=UI.view==="home"&&document.querySelector(".ln-lane .ln-add-in");
  if(ln){ln.scrollIntoView({block:"center"});ln.focus();return}
  if(!(UI.view==="tasks"&&UI.env==="list")){if(UI.view!=="tasks"){UI.sys=UI.sys==="работа"?"работа":"дела";UI.view="tasks"}UI.env="list";setEnvBy(UI.sys,"list");render()}
  document.body.classList.add("qa-on");scrollTo(0,0);
  const inp=document.querySelector('.qa[data-pos=top] input');if(inp)inp.focus()}
/* поле ушло из фокуса пустым — снова прячем (список перерисовывается после Enter, поэтому слушаем документ) */
document.addEventListener("focusout",(e)=>{if(!e.target.closest||!e.target.closest(".qa[data-pos=top]"))return;
  setTimeout(()=>{const a=document.activeElement,inp=document.querySelector('.qa[data-pos=top] input');
    if(a&&a.closest&&a.closest(".qa[data-pos=top]"))return;if(!inp||!inp.value.trim())document.body.classList.remove("qa-on")},200)});
/* 11.12 · меню слева на компьютере: клик по пустому месту полоски раскрывает её, увёл мышку — сворачивается */
{const b1=document.getElementById("bar1");if(b1){
  b1.addEventListener("click",(e)=>{if(innerWidth>=1100&&!e.target.closest("button"))b1.classList.toggle("open")});
  b1.addEventListener("mouseleave",()=>b1.classList.remove("open"))}}
