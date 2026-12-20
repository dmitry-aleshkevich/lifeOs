/* ---------- 09.12: «⚡ Минутка» — задачи на 1 минуту (isMinT в core/base.js) ----------
   Виджет справа вверху (на телефоне — над нижней панелью): переключатель места, первые 3 и тизер четвёртой, ▶ запускает минуту.
   Дома видно 🏠 и 💻, в кофейне — 💻, в пути — 🚶. Место и свёрнутость помнит устройство. Кнопка «⚡ Минутки» на канбане прячет их с досок */
const MZ={show:read("lifeos.v4.mzshow")!==false,open:!!read("lifeos.v4.mzopen"),all:false,at:read("lifeos.v4.mzplace")||"дом"};
const MZ_AT=[["дом","🏠 Дома",["дом","комп"]],["кофе","☕ Кофейня",["комп"]],["путь","🚶 В пути",["путь"]]];
/* 20.12 (п. 149): на экране «День» минутки — свой список, отдельных колонки, виджета и значков у них нет: в «Делах» это обычные дела */
const mzCol=(t)=>isMinT(t)&&!HOME_DAY();
const mzList=()=>{const ok=(MZ_AT.find((x)=>x[0]===MZ.at)||MZ_AT[0])[2];
  return S.tasks.filter((t)=>isMinT(t)&&!t.done&&!t.archived&&ok.includes(placeOf(t)))};
/* ⚡ у задачи без времени: сделать минуткой */
function mzZap(t){const b=button("zap");b.innerHTML=ico("bolt",14);b.title="Сделать минуткой (1 мин)";b.setAttribute("aria-label",b.title);
  b.onclick=(e)=>{e.stopPropagation();pushUndo();t.min=1;logA("минутка "+nmq(t));save();render()};return b}
/* место минутки: нажал — следующее */
function mzPlace(t){const k=placeOf(t),b=button("mzpl",MZ_PL[k]);b.title="Где делать: "+{"дом":"дома","комп":"за компом","путь":"в пути"}[k]+" — нажми, чтобы сменить";
  b.onclick=(e)=>{e.stopPropagation();const ks=Object.keys(MZ_PL);t.place=ks[(ks.indexOf(k)+1)%ks.length];save();render()};return b}
function mzPaint(){
  let w=document.getElementById("mzw");
  const hide=!S||HOME_DAY()||(S.day&&(morningOn()||S.day.phase==="closed"||(S.day.phase==="evening"&&!peekOn())));
  const all=S?S.tasks.filter((t)=>isMinT(t)&&!t.done&&!t.archived):[];
  if(hide||!all.length){if(w)w.hidden=true;document.body.classList.remove("mz-on");return}
  if(!w){w=el("div","mzw");w.id="mzw";document.body.appendChild(w)}
  w.hidden=false;document.body.classList.add("mz-on");w.classList.toggle("open",MZ.open);w.innerHTML="";
  const list=mzList();
  if(!MZ.open){const p=button("mzpill");p.innerHTML=ico("bolt",14);p.appendChild(document.createTextNode(" "+list.length));p.title="Минутки: "+list.length+" для места «"+MZ_AT.find((x)=>x[0]===MZ.at)[1]+"»";p.setAttribute("aria-label",p.title);
    p.onclick=()=>{MZ.open=true;write("lifeos.v4.mzopen",true);mzPaint()};w.appendChild(p);return}
  const hd=el("div","mzhd");hd.appendChild(icoTxt(el("b"),"bolt","Минутка · "+list.length,14));
  const x=button("mzx","свернуть –");x.onclick=()=>{MZ.open=false;MZ.all=false;write("lifeos.v4.mzopen",false);mzPaint()};hd.appendChild(x);w.appendChild(hd);
  const seg=el("div","mzseg");MZ_AT.forEach(([k,l])=>{const b=button(k===MZ.at?"on":null,l);b.dataset.k=k;b.onclick=()=>{MZ.at=k;MZ.all=false;writeRaw("lifeos.v4.mzplace",JSON.stringify(k));mzPaint()};seg.appendChild(b)});w.appendChild(seg);
  if(!list.length){w.appendChild(el("div","mzempty","Для этого места минуток нет."));return}
  const ul=el("div","mzl"),show=MZ.all?list:list.slice(0,3);
  show.forEach((t)=>{const r=el("div","mzi");r.dataset.cid=t.id;
    const ck=button("ck","");ck.setAttribute("aria-label","Отметить");ck.onclick=(e)=>{e.stopPropagation();pushUndo();complete(t,true)};
    r.append(ck,el("span","mznm",t.name||"Без названия"),mzPlace(t),pillBtn(t,"","Старт/пауза"));ul.appendChild(r)});
  w.appendChild(ul);
  if(list.length>3){
    if(!MZ.all){const t4=list[3],tz=el("div","mzi mztz");tz.appendChild(el("span","mznm",t4.name||""));ul.appendChild(tz)}
    const more=button("mzmore",MZ.all?"свернуть ▴":"ещё "+(list.length-3)+" ▾");more.onclick=()=>{MZ.all=!MZ.all;mzPaint()};w.appendChild(more)}}
function mzBtnPaint(){const b=document.getElementById("mzbtn");if(!b)return;b.hidden=HOME_DAY()||!((UI.view||"tasks")==="tasks"&&UI.env==="kanban");
  b.classList.toggle("on",MZ.show);b.setAttribute("aria-pressed",MZ.show);b.classList.add("icob");b.innerHTML=ico("bolt",17);const mt=MZ.show?"Минутки":"Минутки скрыты";b.appendChild(el("span","sr",mt));b.title=mt+" — показать или скрыть на канбане"}
document.getElementById("mzbtn").onclick=()=>{MZ.show=!MZ.show;write("lifeos.v4.mzshow",MZ.show);render()};
