/* ---------- канбан: значки под названием, подробности — в выпадашке по наведению на них ---------- */
const IND_ICO={cal:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  check:'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 12l3 3 5-6"/>',desc:'<path d="M4 7h16M4 12h16M4 17h10"/>',
  push:'<path d="M6 9a6 6 0 0112 0c0 6 2 7 2 8H4c0-1 2-2 2-8M10 21h4"/>'};
const indSvg=(k)=>'<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">'+IND_ICO[k]+'</svg>';
const MORE={id:null,el:null,open:0,shut:0};
const whenTxt=(t)=>{const s=dateLabel(t).replace(/~/,"");return s?s[0].toUpperCase()+s.slice(1):""};
function moreClose(){clearTimeout(MORE.open);clearTimeout(MORE.shut);if(MORE.el)MORE.el.remove();MORE.el=null;MORE.id=null}
const moreKeep=()=>clearTimeout(MORE.shut);
function moreLater(){clearTimeout(MORE.open);clearTimeout(MORE.shut);MORE.shut=setTimeout(moreClose,250)}
/* «На сейчас»: сегодня, ближайшие 5 минут вперёд */
function atNow(t){const n=new Date(NOW()),m=Math.min(23*60+55,Math.ceil((n.getHours()*60+n.getMinutes())/5)*5),at=String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
  pushUndo();logA("время "+nmq(t)+" → "+at+" (на сейчас)");railToday(t);t.at=at;delete t.aa;save();render()}
function pickWhen(t){UI.open=t.id;UI.sub=null;UI.dt=t.id;UI.dtd=null;render();const c=document.querySelector('#view .card[data-cid="'+t.id+'"]');if(c)c.scrollIntoView({block:"nearest",inline:"nearest"})}
function moreShow(t,li){
  if(document.body.classList.contains("drag")||!li.isConnected)return;
  if(MORE.id===t.id&&MORE.el){moreKeep();return}
  moreClose();
  const p=el("div","tmore");p.dataset.more=t.id;
  const row=(k,text,cls)=>{const r=el("div","tm-r"+(cls?" "+cls:"")),l=el("span","tm-l");l.innerHTML=indSvg(k);l.appendChild(el("em",null,text));r.appendChild(l);p.appendChild(r);return r};
  const btn=(r,text,fn,ghost)=>{const b=el("button","tm-b"+(ghost?" ghost":""),text);b.type="button";b.onclick=(e)=>{e.stopPropagation();moreClose();fn()};r.appendChild(b)};
  if(!t.done){const set=!!(t.at||t.due),r=row("cal",set?whenTxt(t):"Без даты","tm-when"+(set?" set":""));
    if(set)btn(r,"Перенести",()=>pickWhen(t));else{const two=el("span","tm-two");r.appendChild(two);btn(two,"На сейчас",()=>atNow(t));btn(two,"Выбрать",()=>pickWhen(t),true)}}
  if(t.check&&t.check.length){const n=t.check.filter((c)=>c.done).length,r=row("check","Чек-лист","tm-sub");r.appendChild(el("span",null,n+" из "+t.check.length))}
  if(t.desc)row("desc",t.desc,"tm-sub tm-desc");
  if(t.push&&!t.done)row("push","Пуш в Telegram "+pushLabel(t.push.before),"tm-sub");
  p.onclick=(e)=>{if(e.target.closest("button"))return;moreClose();UI.open=t.id;render()};
  p.onmouseenter=moreKeep;p.onmouseleave=moreLater;
  document.body.appendChild(p);MORE.el=p;MORE.id=t.id;
  /* под карточкой, а если внизу нет места — над ней */
  const c=li.getBoundingClientRect(),w=Math.max(288,c.width-16);p.style.width=w+"px";
  p.style.left=Math.max(8,Math.min(innerWidth-w-8,c.left+(c.width-w)/2))+"px";
  const h=p.offsetHeight;p.style.top=(c.bottom+4+h<=innerHeight-8?c.bottom+4:Math.max(8,c.top-4-h))+"px"}
function cardInds(t,li){
  const w=el("span","inds");
  const add=(k,title,cls)=>{const b=el("button","ind ind-"+k+(cls?" "+cls:""));b.type="button";b.innerHTML=indSvg(k);b.setAttribute("aria-label",title);
    b.onclick=(e)=>{e.stopPropagation();moreShow(t,li)};w.appendChild(b);return b};
  if(!t.done){const set=!!(t.at||t.due);add("cal",set?"Дата: "+whenTxt(t):"Без даты",set?"set":"")}
  if(t.check&&t.check.length){const b=add("check","Чек-лист: показать или скрыть",CKS.has(t.id)?"set on":"");
    b.onclick=(e)=>{e.stopPropagation();moreClose();if(CKS.has(t.id))CKS.delete(t.id);else CKS.add(t.id);saveCks();render()}}
  if(t.desc)add("desc","Есть описание");
  if(t.push&&!t.done)add("push","Пуш в Telegram "+pushLabel(t.push.before),"bellm");
  if(!w.children.length)return null;
  w.onmouseenter=()=>{moreKeep();clearTimeout(MORE.open);MORE.open=setTimeout(()=>moreShow(t,li),160)};
  w.onmouseleave=moreLater;
  return w}
document.addEventListener("pointerdown",(e)=>{if(MORE.el&&!e.target.closest(".tmore,.inds"))moreClose()},true);
document.addEventListener("keydown",(e)=>{if(e.key==="Escape"&&MORE.el)moreClose()},true);
addEventListener("scroll",(e)=>{if(MORE.el&&!(e.target.closest&&e.target.closest(".tmore")))moreClose()},true);
