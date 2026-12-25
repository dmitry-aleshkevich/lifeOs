function render(){if(DL_DRAG.on){DL_DRAG.pend=true;return}   /* пока тянут ручку круга дня (features/dial.js), перерисовка ждёт */

  if(S){dayRoll();planSync();try{routineHabits()}catch(e){console.error(e)}try{if(asksToTasks())save()}catch(e){console.error(e)}try{if(habitTasks())save()}catch(e){console.error(e)}try{if(bkSync())save()}catch(e){console.error(e)}try{if(typeof progTasks==="function"&&progTasks())save()}catch(e){console.error(e)}try{if(subNorm())save()}catch(e){console.error(e)}try{eveInit()}catch(e){console.error(e)}try{lnBack()}catch(e){console.error(e)}}   /* старые пред-/пост-задачи становятся шагами сразу при открытии */
  write("lifeos.v2b.ui",{sys:UI.sys,env:UI.env,view:UI.view})
  const onT=!UI.view||UI.view==="tasks";if(UI.view==="plan"){UI.view="scen";UI.scenTab="plan"}
  VIEWS_NAV[0][1]=HOME_DAY()?"День":"Главная";seg(document.getElementById("viewSeg"),VIEWS_NAV,onT?UI.sys:UI.view,(k)=>{logA("вкладка: "+k);if(HOME_DAY()){UI.open=null;UI.dt=null}if(k==="дела"||k==="работа"){if(k!==UI.sys){setEnvBy(UI.sys,UI.env);UI.env=ENVBY[k]||"list"}UI.sys=k;UI.view="tasks"}else UI.view=k;render();if(HOME_DAY())scrollTo(0,0)});
  tabMore(onT);
  /* 08.12: заголовок — название экрана, а не «LifeOS»; на Главной его роль играет приветствие */
  {const hd=document.querySelector(".head h1"),nv=VIEWS_NAV.find((x)=>x[0]===(onT?UI.sys:UI.view));if(hd){hd.textContent=nv?nv[1]:"LifeOS";hd.parentNode.parentNode.hidden=UI.view==="home"}}
  const es=document.getElementById("envSeg");es.hidden=!onT;es.innerHTML="";
  ["list","kanban","week","calendar"].forEach((k)=>{const b=button("ico");b.dataset.env=k;b.title=ENVS[k].name;b.setAttribute("aria-label",ENVS[k].name);b.setAttribute("aria-pressed",k===UI.env);
    b.innerHTML=ENV_ICO[k]+'<span class="sr">'+ENVS[k].name+'</span>';b.onclick=()=>{logA("окружение: "+ENVS[k].name);UI.env=k;setEnvBy(UI.sys,k);render()};es.appendChild(b)});
  const hn=document.getElementById("hint");hn.textContent=HINTS[UI.env];hn.hidden=!onT;
  paintFocusBtn();paintCoreBtn();
  moreClose();
  const v=document.getElementById("view");const sx=[...v.querySelectorAll(".kb")].map((k)=>k.scrollLeft),sy=scrollY,lnPos=lnGrab();v.innerHTML="";
  const ph=S&&S.day&&S.day.phase;document.body.classList.toggle("lock",lockedPhase());document.body.classList.toggle("lnew",HOME_DAY());const xv=!!(S&&UI.view&&UI.view!=="tasks"&&VIEWS[UI.view]);document.body.classList.toggle("xview",xv);
  document.querySelectorAll("#bar2 .pk").forEach((x)=>x.remove());   /* тонкая полоска «трёх дел» живёт в верхней панели */
  if(S&&morningOn())morningScreen(v);else if(S&&ph==="evening"&&!peekOn())eveningScreen(v);else if(S&&ph==="closed")closedScreen(v);else if(S&&UI.eveView&&!peekOn())closeDayScreen(v);else if(xv)VIEWS[UI.view](v);else{ENVS[UI.env].render(v)}document.body.classList.toggle("eclon",!!v.querySelector(".ecl"));selBar();fitDesc();paintDnb();paintPeek();try{mzPaint();mzBtnPaint()}catch(e){console.error(e)}
  v.querySelectorAll(".kb").forEach((k,i)=>{if(sx[i])k.scrollLeft=sx[i]});if(sy&&Math.abs(scrollY-sy)>1)scrollTo(scrollX,sy);lnFlip(lnPos);
  if(UI.qaFocus){const q=v.querySelector('.qa[data-pos="'+UI.qaFocus+'"] input');UI.qaFocus=null;if(q)q.focus()}
  railPaint();nowPaint();if(typeof tpeekPaint==="function")tpeekPaint();piPaint();try{skcPaint()}catch(e){console.error(e)}   /* 21.12: «Курение» на любом экране (features/smchip.js) */
  if(UI.focusNew){const q=document.querySelector("#peek .cl-new")||v.querySelector(".cl-new");UI.focusNew=null;if(q)q.focus()}
}
