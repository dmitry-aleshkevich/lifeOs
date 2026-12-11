/* ---------- фокус на весь экран: старт задачи раскрывает её (только название и таймер), крестик возвращает обычный вид ---------- */
/* под автотестами (Playwright) окно не открывается, если не включено явно: localStorage lifeos.v4.fs=on; пользователь может выключить: lifeos.v4.fs=off */
const FSON=(()=>{try{const v=localStorage.getItem("lifeos.v4.fs");if(v)return v==="on"}catch{}return !navigator.webdriver})();
const FS={id:null};
function fsPaint(){
  let w=document.getElementById("fsf");const t=FS.id&&byId(FS.id);
  if(!t||t.done||!t.tm||t.archived){if(w)w.remove();FS.id=null;return}
  if(!w){w=el("div","fsf");w.id="fsf";w.innerHTML='<button class="fx" type="button" aria-label="Закрыть" title="Закрыть — вернуться к списку">×</button><div class="fn"></div><div class="ft"></div><div class="fb"></div>';
    w.querySelector(".fx").onclick=()=>{FS.id=null;fsPaint()};document.body.appendChild(w)}
  w.querySelector(".fn").textContent=t.name||"Задача";
  w.querySelector(".ft").textContent=pillTime(t);w.classList.toggle("over",leftOf(t)<0&&!t.tm.sw);
  const b=w.querySelector(".fb");const run=!!t.tm.run;
  if(b.dataset.run!==String(run)){b.dataset.run=String(run);b.innerHTML="";
    const p=icoLabel(button("chipb"),run?"❚❚ Пауза":"▶ Продолжить");p.id="fspause";p.onclick=()=>{const c=FS.id&&byId(FS.id);if(c)toggleT(c);fsPaint()};
    const d=button("chipb on","✓ Готово");d.id="fsdone";d.onclick=()=>{const c=FS.id&&byId(FS.id);if(!c)return;const id=c.id;complete(c);if(FS.id===id)FS.id=null;fsPaint()}   /* следующая задача, запущенная после «Готово», остаётся на весь экран */;b.append(p,d)}}
(function(){const st=startT;startT=function(t){st(t);if(FSON&&t&&!t.done){FS.id=t.id;fsPaint()}}})();
setInterval(()=>{if(FS.id)fsPaint()},500);
document.addEventListener("keydown",(e)=>{if(e.key==="Escape"&&FS.id){FS.id=null;fsPaint()}});
