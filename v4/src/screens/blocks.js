/* ---------- 25.12 (OPEN п. 175, макет mockups/blocks-v1.html) · день из блоков: что видно на «Дне» ----------
   Строка блока в ленте (нажал — раскрылся список дел), карточка «Сейчас» у блока: не начат → идёт по одному делу → «Хватит» → закрыт;
   полоска дня из кирпичиков; листы: «Разбить», «Что берём?», «Мои блоки». Данные и действия — features/blocks.js.
   На экране: UI.bkExp — раскрытый блок, UI.bkRest — блок, где нажали «Хватит», UI.bkAsk — десять минут прошли, UI.bkSp — «хотя бы 10 минут»,
   UI.bkFin — только что закрытый блок, UI.bkSh — открытый лист. */
const bkPl=(n)=>n+" "+plRu(n,["дело","дела","дел"]);
const bkVar=(node,col)=>node.style.setProperty("--c","var(--bk-"+col+")");
function bkGo(ic,label,f,off){const b=icoTxt(button("bk-go"+(off?" off":"")),ic,label,18);b.disabled=!!off;b.onclick=lnDo(()=>{if(!off)f()});return b}
function bkMenuBtn(cls,ic,label,items){const b=icoTxt(button("lv-b "+cls),ic,label,18);b.insertAdjacentHTML("beforeend",ico("chev",15));b.setAttribute("aria-haspopup","menu");
  b.onclick=lnDo(()=>{const q=b.getBoundingClientRect(),on=b.getAttribute("aria-expanded")==="true";closePop();if(on)return;popup(q.left,q.bottom+8,items());b.setAttribute("aria-expanded","true")});return b}
const bkLaterItems=(b)=>[...lvLaterItems(b),...(bkTodo(b).length>1?["-",["Хотя бы 10 минут",()=>bkSprint(b),null,{hint:"сейчас"}]]:[])];
function bkOutItems(b){const tom=dlTom(),B=bkTpl(b.bk),nx=B?bkNextDay(B):"",it=[["Завтра",()=>bkOut(b,tom),null,{ic:"next",hint:WDF[fromISO(tom).getDay()]}]];
  if(bkTodo(b).some((t)=>!bkOwn(t)))it.push(["Без даты",()=>bkOut(b,"none"),null,{ic:"calOut",hint:"дела — в запас"}]);
  if(bkTodo(b).some(bkOwn)||!bkTodo(b).length)it.push(["Пропустить сегодня",()=>bkOut(b,"del"),null,{ic:"skip",hint:nx?"вернётся "+lvDayIn(nx):""}]);return it}
const bkSplitOpen=(b)=>bkShOpen({k:"split",id:b.id,pick:[],dest:""});
const bkMenu=(b,x,y)=>{const n=bkTodo(b).length;popup(x,y,[[n>1?"Начать блок":"Начать",()=>bkStart(b),null,{ic:"play"}],["Позже ›",null,()=>bkLaterItems(b)],...(n>1?[["Разбить",()=>bkSplitOpen(b),null,{ic:"list"}]]:[]),
  ["Не сегодня ›",null,()=>bkOutItems(b)],...(n?[[n>1?"Весь блок сделан":"Сделано",()=>{pushUndo();complete(b,true);note("«"+b.name+"» — закрыто · Cmd+Z вернёт")},null,{ic:"check"}]]:[]),
  ...(bkTpl(b.bk)?["-",["Настроить блок",()=>bkShOpen({k:"edit",id:b.bk}),null,{ic:"tune"}]]:[])])};

/* ---------- лента: кнопка «Блоки», полоска дня, строка блока ---------- */
function bkHeadBtn(){const on=bkOn(),b=icoTxt(button("bk-hb"+(on?"":" new")),"blocks","Блоки",15);b.title=on?"Мои блоки: дни, время, дела":"Собрать день из блоков";
  b.onclick=lnDo(()=>bkShOpen({k:on?"list":"intro"}));return b}
/* полоска дня вместо шкалы «запас»: кирпичик на каждый блок и каждое отдельное дело, ширина — по минутам. Сделал — залит, идёт — обведён.
   Утро и вечер — рутины, они тоже кирпичики дня */
function bkStrip(c){if(!bkOn())return null;const day=dayISO(),its=[],seen=new Set(),inBk=(t)=>{const b=t.blk&&byId(t.blk);return !!(b&&b.bk&&b.tplDay===day)},
    tc=(t)=>t.bk?bkCol(t):t.type==="работа"?"work":"home",plan=(b)=>Math.max(5,bkKids(b).reduce((a,t)=>a+(t.min||15),0));
  const rt=(k,name)=>{const l=rItems(k);if(!l.length)return;const dn=l.every((t)=>t.done)||k==="evening"&&S.day.phase==="closed";if(k==="morning"&&!dn)return;
    its.push({name,col:"rout",min:l.reduce((a,t)=>a+(t.min||0),0)||15,dn,left:dn?0:rMin(l)||15})};
  rt("morning","Утро");
  S.tasks.filter((t)=>t.done&&t.doneAt&&dayOf(t.doneAt)===day&&!t.link&&!t.routine&&!t.tplVer&&!t.archived&&(t.type==="дела"||t.type==="работа")&&(t.bk?!t.skip:!inBk(t))).sort((a,b)=>a.doneAt-b.doneAt)
    .forEach((t)=>its.push({id:t.id,name:t.bk?bkName(t):t.name,col:tc(t),min:t.bk?plan(t):t.min||15,dn:true,left:0}));
  [...c.rows.filter((r)=>r.x).map((r)=>r.x),...c.over.map((o)=>o.x)].forEach((x)=>{if(seen.has(x.id))return;seen.add(x.id);const t=x.t,m=t.bk?bkLen(t):Math.max(5,x.min||0);
    its.push({id:x.id,name:t.bk?bkName(t):t.name,col:tc(t),min:m,dn:false,left:m})});
  rt("evening","Вечер");if(!its.length)return null;
  const open=its.filter((x)=>!x.dn),cur=open.find((x)=>x.id&&x.id===c.run)||open[0]||null,dn=its.length-open.length,left=open.reduce((a,x)=>a+x.left,0),over=c.now<c.end?c.over.reduce((a,o)=>a+o.x.min,0):0;
  const w=el("div","bk-strip"),p=el("p"),row=el("div"),a=el("span",null,"Закрыто "),z=el("span",over?"bad":null);a.appendChild(el("b",null,dn+" из "+its.length));
  if(over)z.textContent="не влезает "+icoMin(over);else if(open.length)z.append("осталось ",el("b",null,icoMin(left)));else z.appendChild(el("b",null,"день закрыт"));p.append(a,z);
  its.forEach((x)=>{const i=el("i",(x.dn?"d":x===cur?"c":"")+(UI.bkFin&&x.id&&UI.bkFin.id===x.id?" pop":""));bkVar(i,x.col);i.style.flexGrow=String(Math.max(5,x.min));
    i.title=x.name+" · "+(x.dn?"закрыто":icoMin(x.left));row.appendChild(i)});
  w.title="Кирпичик — блок или дело. До вечера "+icoMin(Math.max(0,c.end-c.now));w.setAttribute("aria-label","День: закрыто "+dn+" из "+its.length);w.append(p,row);return w}
function bkRow(r,i,c,mr){const x=r.x,b=x.t,ks=bkKids(b),todo=ks.filter((t)=>!t.done),one=ks.length===1,solo=todo.length===1&&!r.part&&!r.cont,cur=!mr&&i===0&&r.from<=c.now,lock=x.id===c.run||r.cont||x.fix!=null,open=UI.bkExp===b.id&&!r.cont,
    w=el("div","ln-r bk-r"+(x.fix!=null?" fix":"")+(cur?" cur":"")+(lock?" lock":"")+(r.cont?" cont":"")+(open?" open":""));
  w.dataset.lk=x.id+(r.cont?"-c":"");w.dataset.ln=x.id;bkVar(w,bkCol(b));w.style.minHeight=Math.round(Math.min(78,44+(r.to-r.from)*.22))+"px";
  const tb=button("ln-t",lnTm(r.from));tb.title="Когда начинать блок: не раньше, ровно или по очереди";tb.onclick=lnDo(()=>{const q=tb.getBoundingClientRect();popup(q.left,q.bottom+4,lnRuleItems(b,q.left,q.bottom+4))});
  const n=el("div","ln-n"),nm=el("b");if(x.star)nm.appendChild(icoEl("starF",13,"ln-st"));nm.appendChild(document.createTextNode(b.name+(r.cont||b.part?": остаток":"")));n.appendChild(nm);
  const cnt=r.part||(r.cont?x.parts?x.parts.length:0:todo.length),hot=r.clash?"накладывается на другое":r.why||"",
    rule=x.fix!=null?"ровно":x.till!=null?"успеть до "+lnTm(x.till):x.after&&x.from>c.now&&byId(x.after)?"после «"+lvCut(byId(x.after).name,24)+"»":x.pin!=null||x.from!=null&&x.from>c.now&&!cur?"не раньше "+lnTm(x.pin!=null?x.pin:x.from):"",
    sm=[hot,!ks.length?"пока пусто":solo?todo[0].name!==b.name?todo[0].name:"":cnt?bkPl(cnt):"",hot?"":rule].filter(Boolean).join(" · ");if(sm)n.appendChild(el("small",hot?"hot":null,sm));
  const e=el("div","ln-e2");
  if(!one&&ks.length&&ks.length<=6&&!r.cont&&!r.part){const d=el("span","bk-dots");ks.forEach((t)=>d.appendChild(el("u",t.done?"d":null)));e.appendChild(d)}
  e.appendChild(el("span","bk-min",icoMin(r.to-r.from)));
  if(!cur&&!r.cont){const q=el("div","ln-q"),qb=(ic,l,f)=>{const y=icoBtn("",ic,l,16);y.onclick=lnDo(()=>f(y));q.appendChild(y)};
    if(solo)qb("check","Сделано",()=>{pushUndo();complete(b,true)});if(!mr)qb("play",solo?"Начать сейчас":"Начать блок",()=>bkStart(b));
    qb("next","Не сегодня",(y)=>{const q2=y.getBoundingClientRect();popup(q2.left,q2.bottom+4,bkOutItems(b))});e.appendChild(q)}
  w.append(tb,el("i"),n,e);w.title=lnTm(r.from)+"–"+lnTm(r.to)+(lock?"":" · потяни, чтобы переставить");w.setAttribute("aria-expanded",open?"true":"false");
  w.onclick=(ev)=>{if(ev.target.closest("button")||Date.now()-LN_UP<300)return;UI.bkExp=open?null:b.id;render()};onMenu(w,(mx,my)=>bkMenu(b,mx,my));
  if(!open)return w;const f=document.createDocumentFragment();f.append(w,bkInside(b,ks,cur,mr));return f}
/* раскрытый блок: дела с отметками, поле «ещё дело», кнопки блока (на телефоне быстрых кнопок в строке нет) */
function bkInside(b,ks,cur,mr){const w=el("div","bk-in");bkVar(w,bkCol(b));
  ks.forEach((m)=>{const row=el("div","bk-m"+(m.done?" dn":"")),o=button("bk-o"+(m.done?" on":"")),nm=button("bk-mn"+(m.tpl?" own":""),m.name);if(m.done)o.innerHTML=ico("check",12);
    o.title=m.done?"Снять отметку":"Сделано";o.setAttribute("aria-label",o.title+": "+m.name);o.onclick=lnDo(()=>{pushUndo();if(m.done){reopen(m);save();render()}else complete(m,true)});
    nm.onclick=lnDo(()=>{if(!m.tpl)hOpenTask(m)});if(!m.tpl)onMenu(row,(mx,my)=>taskMenu(m,mx,my));   /* обычное дело: правый щелчок или долгое нажатие — его меню, там «Убрать из блока» */
    row.append(o,nm,el("span",null,icoMin(m.done?m.min||0:bkMin(m))));w.appendChild(row)});
  if(!ks.length)w.appendChild(el("p","bk-e","В блоке пока пусто."));
  if(!b.done){const i=el("input","bk-add");i.type="text";i.maxLength=300;i.placeholder="Ещё дело в блок: протереть зеркало 5 мин";i.setAttribute("aria-label","Новое дело в блок «"+b.name+"»");i.setAttribute("enterkeyhint","done");
    i.onclick=(e)=>e.stopPropagation();i.onkeydown=(e)=>{e.stopPropagation();if(e.key==="Escape"){i.value="";i.blur()}if(e.key!=="Enter"||!i.value.trim())return;if(bkAdd(b,i.value)){UI.bkAddFoc=1;render()}};w.appendChild(i)}
  if(!cur&&!mr&&!b.done){const a=el("div","bk-ia"),mk=(l,f)=>{const y=button("lv-b",l);y.onclick=lnDo(()=>f(y));a.appendChild(y)};
    mk(ks.length===1?"Начать":"Начать блок",()=>bkStart(b));if(bkTodo(b).length>1)mk("Разбить",()=>bkSplitOpen(b));
    mk("Не сегодня",(y)=>{const q=y.getBoundingClientRect();popup(q.left,q.bottom+6,bkOutItems(b))});w.appendChild(a)}
  return w}

/* ---------- «Сейчас» у блока ---------- */
function bkNow(w,c,r){const b=r.x.t,ks=bkKids(b),todo=ks.filter((t)=>!t.done),one=todo.length===1,cur=bkStep(b);
  w.classList.add("bk-now");w.dataset.ln=b.id;bkVar(w,bkCol(b));
  if(UI.bkRest===b.id&&todo.length)return bkRestCard(w,c,b,ks,todo);
  if(cur&&bkGoing(b))return bkRunCard(w,c,b,ks,todo,cur);
  const soon=r.from>c.now+1,last=[...c.rows].reverse().find((y)=>y.x&&y.x.id===b.id)||r,top=el("div","ln-k",soon?"Начало в "+lnTm(r.from):"Пора начинать"),h=el("h2",null,bkName(b)),m=el("p","ln-s bk-meta"),acts=el("div","lv-acts");
  const later=()=>bkMenuBtn("later","next","Позже",()=>bkLaterItems(b)),out=()=>bkMenuBtn("out","calOut","Не сегодня",()=>bkOutItems(b));
  if(!todo.length){m.textContent="На сегодня здесь пусто. Возьми одно-три дела из запаса.";acts.append(later(),out());w.append(top,h,m,bkGo("plus","Выбрать дела",()=>bkShOpen({k:"pick",id:b.id,pick:[]})),acts);return w}
  if(!one)m.append(el("b",null,bkPl(todo.length))," · ");m.append(el("b",null,icoMin(bkLen(b)))," · закончишь в "+lnTm(last.to));w.append(top,h,m);
  if(!one||todo[0].name!==b.name)w.appendChild(el("p","bk-pv",todo.map((t)=>t.name).join(" · ")));
  w.appendChild(bkGo("play",one?"Начать":"Начать блок",()=>bkStart(b)));
  if(one){const ok=icoTxt(button("lv-b ok"),"check","Сделано",18);ok.onclick=lnDo(()=>{pushUndo();complete(b)});acts.appendChild(ok)}
  acts.appendChild(later());if(!one){const s=icoTxt(button("lv-b split"),"list","Разбить",18);s.title="Часть сейчас, остальное потом";s.onclick=lnDo(()=>bkSplitOpen(b));acts.appendChild(s)}
  acts.appendChild(out());w.appendChild(acts);return w}
/* блок идёт: одно дело на экране, «Сделано» сразу запускает следующее */
function bkRunCard(w,c,b,ks,todo,cur){const leaf=bkLeaf(cur),run=!!(leaf.tm&&leaf.tm.run),k=ks.length-todo.length,one=ks.length===1,sp=UI.bkSp&&UI.bkSp.id===b.id;w.classList.toggle("run",run);
  if(one&&cur.name!==b.name){const hd=el("div","bk-rt");hd.appendChild(el("b",null,bkName(b)));w.appendChild(hd)}   /* одно дело в блоке: только имя блока */
  if(!one){const hd=el("div","bk-rt"),seg=el("div","bk-seg");hd.append(el("b",null,bkName(b)),el("span",null,(k+1)+" из "+ks.length));
    ks.forEach((m)=>{const i=el("i",m.done?"d":null);i.style.flexGrow=String(Math.max(1,m.min||15));if(m===cur){const u=el("u");u.dataset.bkp=leaf.id;u.style.width=((lnPart(leaf)||0)*100).toFixed(1)+"%";i.appendChild(u)}seg.appendChild(i)});w.append(hd,seg)}
  const top=el("div","ln-k",run?"Идёт":"На паузе"),h=el("h2",null,cur.name);if(sp)top.appendChild(el("span","bk-sp","хотя бы 10 минут"));
  if(!cur.tpl){h.classList.add("lnk");h.title="Открыть задачу";h.onclick=()=>hOpenTask(cur)}
  const row=el("div","ln-tm"),pl=button("hero-play"),tx=el("div"),big=el("b","hn-t",leaf.tm?dlTimerTxt(leaf):leaf.min?(leaf.min>=60?Math.floor(leaf.min/60)+":"+pad2(leaf.min%60)+":00":leaf.min+":00"):"0:00");big.dataset.lntm=leaf.id;
  pl.innerHTML=ico(run?"pause":"play",26);pl.title=run?"Пауза":"Продолжить";pl.setAttribute("aria-label",pl.title);pl.onclick=lnDo(()=>{toggleT(leaf);render()});
  tx.append(big,el("small",null,(one?"закончишь в ":"блок закончится в ")+lnTm(c.now+bkLen(b))));row.append(pl,tx);
  if(run&&!leaf.tm.sw){const a=el("div","ln-add");[5,15].forEach((mn)=>{const y=button("lv-b","+"+mn);y.title="Добавить "+mn+" минут";y.setAttribute("aria-label",y.title);y.onclick=lnDo(()=>{addT(leaf,mn);render()});a.appendChild(y)});row.appendChild(a)}
  w.append(top,h);if(leaf!==cur)w.appendChild(el("p","ln-s","Шаг: "+leaf.name));w.appendChild(row);
  const acts=el("div","lv-acts"),ok=icoTxt(button("lv-b main ok"),"check","Сделано",18);ok.onclick=lnDo(()=>{pushUndo();complete(leaf)});acts.appendChild(ok);
  if(todo.length>1){const s=icoTxt(button("lv-b skip"),"skip","Пропустить",18);s.title="Это дело — в конец блока";s.onclick=lnDo(()=>bkSkip(b));acts.appendChild(s)}
  {const s=button("lv-b stop","Хватит");s.title="Остановиться и решить, куда остаток";s.onclick=lnDo(()=>bkStop(b));acts.appendChild(s)}w.appendChild(acts);
  if(!one){const nx=el("div","bk-nx");nx.appendChild(el("header",null,"Дальше в блоке"));
    todo.filter((m)=>m!==cur).forEach((m)=>{const y=button("bk-nb");y.append(el("i","bk-o"),el("b",null,m.name),el("span",null,icoMin(bkMin(m))));y.title="Делать сейчас";y.onclick=lnDo(()=>bkJump(b,m));nx.appendChild(y)});
    ks.filter((m)=>m.done).forEach((m)=>{const y=el("div","bk-nb dn"),o=el("i","bk-o on");o.innerHTML=ico("check",12);y.append(o,el("b",null,m.name),el("span",null,icoMin(m.min||0)));nx.appendChild(y)});
    if(nx.children.length>1)w.appendChild(nx)}
  return w}
/* «Хватит»: остаток не пропадает — сегодня позже, завтра или не нужно */
function bkRestCard(w,c,b,ks,todo){const k=ks.length-todo.length,best=bkLaterBest(b),real=todo.some((t)=>!bkOwn(t)),ask=!!UI.bkAsk,cont=()=>{UI.bkRest=null;UI.bkAsk=0;bkStart(b)};w.classList.add("calm","bk-rest");
  w.append(el("div","ln-k",ask?"Десять минут есть":k?"Сделано "+k+" из "+ks.length:"Блок не начат"),el("h2",null,"Осталось "+icoMin(bkLen(b))),el("p","bk-pv wrap",todo.map((t)=>t.name).join(" · ")));
  if(ask)w.appendChild(bkGo("play","Продолжить блок",cont));
  if(best){const g=bkGo("clock","Доделать сегодня в "+heroHM(best.m),()=>bkRestToday(b));if(ask)g.classList.add("sec");w.appendChild(g)}
  const acts=el("div","lv-acts"),mk=(l,f)=>{const y=button("lv-b",l);y.onclick=lnDo(f);acts.appendChild(y)};
  mk("Завтра",()=>bkOut(b,dlTom()));mk(real?"Без даты":"Не нужно",()=>bkOut(b,real?"none":"del"));if(!ask)mk("Продолжить",cont);w.appendChild(acts);return w}
/* блок закрыт: кольцо, сколько ушло, что дальше */
function bkFinCard(w,c){const f=UI.bkFin,b=f&&byId(f.id);if(!f)return null;if(!b||!b.done||b.skip||NOW()-f.at>6e5){UI.bkFin=null;return null}if(c.run)return null;
  const ks=bkKids(b).filter((t)=>t.done),sp=Math.round(ks.reduce((a,t)=>a+(t.spent||0),0)/6e4),pl=ks.reduce((a,t)=>a+(t.min||0),0),nx=c.rows.find((y)=>y.x),nt=nx&&nx.x.t;
  w.classList.add("calm","bk-fin");bkVar(w,bkCol(b));
  w.insertAdjacentHTML("beforeend",'<svg class="bk-ring" width="104" height="104" viewBox="0 0 132 132" aria-hidden="true"><circle class="a" cx="66" cy="66" r="56"/><circle class="b" cx="66" cy="66" r="56"/><path d="M44 68l15 15 30-33"/></svg>');
  w.append(el("h2",null,bkName(b)+": закрыто"),el("p","ln-s",[ks.length>1?bkPl(ks.length):"",sp?icoMin(sp):"",sp&&pl-sp>0?"на "+icoMin(pl-sp)+" быстрее плана":""].filter(Boolean).join(" · ")));
  const n=el("div","bk-nx2");n.append("Дальше",el("b",null,nt?(nt.bk?bkName(nt):nt.name)+" · "+(nx.from>c.now+1?"в "+lnTm(nx.from):"можно начинать"):"На сегодня всё. Свободен."));
  w.append(n,bkGo("check","Хорошо",()=>{UI.bkFin=null;render()}));return w}
/* полоска текущего дела в блоке заполняется сама */
setInterval(()=>{if(!S)return;document.querySelectorAll(".bk-seg u[data-bkp]").forEach((u)=>{const t=byId(u.dataset.bkp);if(t&&!t.done&&t.tm)u.style.width=((lnPart(t)||0)*100).toFixed(1)+"%"})},1000);

/* ---------- листы ---------- */
function bkShOpen(o){closePop();UI.bkSh=o;bkPaint(true)}
function bkShClose(){UI.bkSh=null;bkPaint(true)}
/* зовёт экран «День» после каждой перерисовки: открытый лист без нужды не трогаем, иначе пропал бы набранный текст */
function bkPaint(force){if(UI.bkAddFoc){const i=document.querySelector(".bk-add");UI.bkAddFoc=0;if(i)i.focus()}
  const old=document.getElementById("bksh"),o=UI.bkSh;if(!o||!S){if(old)old.remove();return}if(old&&old._o===o&&!force)return;
  const veil=el("div","bk-veil"),sh=el("div","bk-sh"+(old?" re":"")),x=icoBtn("bk-x","close","Закрыть",18);veil.id="bksh";veil._o=o;veil.onclick=(e)=>{if(e.target===veil)bkShClose()};x.onclick=bkShClose;sh.appendChild(x);
  const f={split:bkShSplit,pick:bkShPick,list:bkShList,edit:bkShEdit,intro:bkShIntro,push:wpSh}[o.k];if(!f||f(sh,o)===false){UI.bkSh=null;if(old)old.remove();return}
  veil.appendChild(sh);if(old){const y=old.firstChild?old.firstChild.scrollTop:0;old.replaceWith(veil);sh.scrollTop=y}else document.body.appendChild(veil)}
document.addEventListener("keydown",(e)=>{if(e.key==="Escape"&&UI.bkSh&&!document.querySelector(".pop")){e.stopPropagation();bkShClose()}},true);
const bkTick=(on)=>{const c=el("i","bk-o"+(on?" on":""));if(on)c.innerHTML=ico("check",12);return c};
function bkShSplit(sh,o){const b=byId(o.id);if(!b||b.done)return false;const l=bkTodo(b);if(l.length<2)return false;
  o.pick=o.pick.filter((id)=>l.some((t)=>t.id===id));const now=l.filter((t)=>o.pick.includes(t.id)),rest=l.filter((t)=>!o.pick.includes(t.id)),real=rest.some((t)=>!bkOwn(t)),sim=now.length&&rest.length?bkSim(b,now,rest):null;
  if(sim&&sim.from==null&&(!o.dest||o.dest==="today"))o.dest="tom";if(!o.dest)o.dest="today";
  sh.append(el("h3",null,"Разбить: "+bkName(b)),el("p",null,"Отметь то, что сделаешь сейчас."));
  l.forEach((t)=>{const on=o.pick.includes(t.id),y=button("bk-opt");y.setAttribute("aria-pressed",on?"true":"false");y.append(bkTick(on),el("b",null,t.name),el("span",null,icoMin(bkMin(t))));
    y.onclick=()=>{o.pick=on?o.pick.filter((id)=>id!==t.id):[...o.pick,t.id];bkPaint(true)};sh.appendChild(y)});
  const two=el("div","bk-two"),cell=(k,v)=>{const d=el("div");d.append(el("small",null,k),el("b",null,v));two.appendChild(d)};
  cell("Сейчас",now.length?bkPl(now.length)+" · "+icoMin(bkSum(now)):"ничего");cell("Потом",rest.length?bkPl(rest.length)+" · "+icoMin(bkSum(rest)):"ничего");sh.appendChild(two);
  if(sim){const ch=el("div","bk-chips dest");[["today",sim.from!=null?"Сегодня в "+lnTm(sim.from):"Сегодня не влезет"],["tom","Завтра"],["none",real?"Без даты":"Не нужно"]].forEach(([k,t])=>{
      const y=button("bk-chip"+(o.dest===k?" on":""),t);y.disabled=k==="today"&&sim.from==null;y.setAttribute("aria-pressed",o.dest===k?"true":"false");y.onclick=()=>{o.dest=k;bkPaint(true)};ch.appendChild(y)});sh.appendChild(ch)}
  sh.appendChild(bkGo("play",!now.length?"Отметь хотя бы одно":!rest.length?"Начать весь блок":"Начать "+bkPl(now.length)+" · "+icoMin(bkSum(now)),()=>bkSplitGo(b,o.pick,o.dest),!now.length))}
/* пустой блок, который сам берёт дела: до трёх из запаса */
function bkShPick(sh,o){const b=byId(o.id),B=b&&bkTpl(b.bk);if(!b||b.done)return false;const kind=B&&B.take||"дела",day=dayISO(),
    l=S.tasks.filter((t)=>t.type===kind&&!t.done&&live(t)&&!t.habit&&!t.prog&&!isMinT(t)&&!waitOn(t)&&bkFree(t)&&!bkOf(t)&&!(dlOnDay(t,day)&&t.noblk!==day)).map((t,i)=>[t,i]).sort((x,y)=>isMain(y[0])-isMain(x[0])||prioW(y[0])-prioW(x[0])||x[1]-y[1]).slice(0,40).map((x)=>x[0]);
  o.pick=o.pick.filter((id)=>l.some((t)=>t.id===id));
  sh.append(el("h3",null,b.name+": что берём?"),el("p",null,l.length?"Выбери до трёх дел из запаса. Остальное подождёт.":"В запасе «"+(kind==="работа"?"Работы":"Дел")+"» пусто. Запиши дело в ленте или надиктуй планировщику."));
  const box=el("div","bk-list");l.forEach((t)=>{const on=o.pick.includes(t.id),y=button("bk-opt"),nm=el("b",null,t.name),pj=lnPj(t);y.setAttribute("aria-pressed",on?"true":"false");if(pj)nm.appendChild(el("small",null,pj));
    y.append(bkTick(on),nm,el("span",null,t.min?icoMin(t.min):""));y.onclick=()=>{if(!on&&o.pick.length>=3){note("Не больше трёх за раз");return}o.pick=on?o.pick.filter((id)=>id!==t.id):[...o.pick,t.id];bkPaint(true)};box.appendChild(y)});sh.appendChild(box);
  if(l.length)sh.appendChild(bkGo("play",o.pick.length?"Взять "+bkPl(o.pick.length)+" и начать":"Отметь хотя бы одно",()=>bkPickGo(b,o.pick),!o.pick.length))}
const bkDays=(d)=>{d=(d||[]).slice().sort((a,b)=>((a+6)%7)-((b+6)%7));const k=d.join();return !d.length?"дни не выбраны":d.length===7?"каждый день":k==="1,2,3,4,5"?"по будням":k==="6,0"?"по выходным":d.map((x)=>WD2[x]).join(", ")};
function bkTplLine(B){const its=(B.items||[]).filter((x)=>x&&x.name),m=its.reduce((a,x)=>a+(+x.min||0),0);
  return [bkDays(B.days),B.at?"не раньше "+B.at:"",B.take?"берёт дела на сегодня из «"+(B.take==="работа"?"Работы":"Дел")+"»":"",its.length>1?bkPl(its.length)+(m?" · "+icoMin(m):""):its.length===1&&m?icoMin(m):!its.length&&!B.take?icoMin(+B.min||30):""].filter(Boolean).join(" · ")}
function bkTplRow(B,f){const y=f?button("bk-tr"):el("div","bk-tr"),t=el("div");bkVar(y,B.col||(B.take==="работа"?"work":"home"));t.append(el("b",null,B.name),el("small",null,bkTplLine(B)));y.append(el("i"),t);
  if(f){y.insertAdjacentHTML("beforeend",ico("chev",16));y.onclick=f}return y}
function bkShIntro(sh){const st=Array.isArray(S.blocksOff)&&S.blocksOff.length?S.blocksOff:bkStarter(),box=el("div","bk-list");
  sh.append(el("h3",null,"День из блоков"),el("p",null,"День соберётся из нескольких блоков. У блока одна кнопка — «Начать блок», дела внутри идут по одному. Не доделал — остаток сам встанет позже."));
  st.forEach((B)=>box.appendChild(bkTplRow(B)));
  /* 26.12 (п. 178): колокольчик «Уведомления» есть и здесь — «Блоки» → колокольчик работает, включены блоки или нет */
  const a=el("div","bk-row"),pu=icoBtn("lv-b bk-bell","bell","Уведомления на телефон",18);pu.onclick=lnDo(wpOpen);a.append(bkGo("check","Собрать день из блоков",bkEnable),pu);
  sh.append(box,el("p","bk-hint","Утро и вечер — твои рутины, они остаются как есть. Дни, время и дела блоков меняются здесь же, кнопкой «Блоки»."),a)}
function bkShList(sh){const box=el("div","bk-list"),a=el("div","bk-foot one"),nw=icoTxt(button("lv-b"),"plus","Новый блок",16),off=button("bk-off","Выключить блоки"),pu=icoBtn("lv-b bk-bell","bell","Уведомления на телефон",18);
  pu.onclick=lnDo(wpOpen);   /* 26.12 (п. 177): телефон зовёт сам */
  sh.append(el("h3",null,"Мои блоки"),el("p",null,"Блок сам встаёт в ленту в свои дни. Нажми на блок, чтобы поменять дни, время и дела."));
  S.blocks.forEach((B)=>{if(B&&B.id)box.appendChild(bkTplRow(B,()=>bkShOpen({k:"edit",id:B.id})))});if(!box.children.length)box.appendChild(el("p","bk-e","Блоков пока нет."));
  nw.onclick=()=>bkShOpen({k:"edit",id:""});off.onclick=lnDo(()=>{const q=off.getBoundingClientRect();popup(q.left,q.top-96,[{head:"Лента снова станет списком дел. Набор блоков сохранится."},["Выключить блоки",bkDisable,null,{ic:"close"}]])});
  a.append(nw,pu,off);sh.append(box,a)}
const BK_COLS=[["work","Синий"],["home","Зелёный"],["body","Жёлтый"],["rout","Сиреневый"],["food","Серый"]];
function bkShEdit(sh,o){const B0=o.id?bkTpl(o.id):null;if(o.id&&!B0)return false;
  const d=o.d||(o.d=B0?JSON.parse(JSON.stringify(B0)):{id:"",name:"",col:"home",days:[fromISO(dayISO()).getDay()],at:"",take:"",items:[]});d.items=d.items||[];d.days=d.days||[];
  const fld=(label,node)=>{const w=el("div","bk-f");w.append(el("span",null,label),node);sh.appendChild(w);return node},
    chips=(list,cur,set)=>{const c=el("div","bk-chips");list.forEach(([k,t])=>{const on=cur(k),y=button("bk-chip"+(on?" on":""),t);y.setAttribute("aria-pressed",on?"true":"false");y.onclick=()=>{set(k,on);bkPaint(true)};c.appendChild(y)});return c};
  sh.appendChild(el("h3",null,B0?"Блок «"+B0.name+"»":"Новый блок"));
  const nm=el("input","bk-i");nm.type="text";nm.maxLength=40;nm.value=d.name||"";nm.placeholder="Например, Уборка";nm.setAttribute("aria-label","Название блока");nm.oninput=()=>{d.name=nm.value};fld("Название",nm);
  fld("Дни",chips([1,2,3,4,5,6,0].map((k)=>[k,WD2[k]]),(k)=>d.days.includes(k),(k,on)=>{d.days=on?d.days.filter((x)=>x!==k):[...d.days,k]})).classList.add("days");
  const at=el("input","bk-i sm");at.type="time";at.value=d.at||"";at.setAttribute("aria-label","Не раньше");at.oninput=()=>{d.at=hmOf(at.value)!=null?at.value:""};fld("Не раньше (пусто — по очереди)",at);
  fld("Сам берёт дела на сегодня",chips([["","Ничего"],["работа","Из «Работы»"],["дела","Из «Дел»"]],(k)=>(d.take||"")===k,(k)=>{d.take=k}));
  const its=el("div","bk-its");d.items.forEach((it,i)=>{const r=el("div","bk-it"),n=el("input","bk-i"),m=el("input","bk-i num"),x=icoBtn("bk-del","close","Убрать дело",15);
    n.type="text";n.maxLength=80;n.value=it.name||"";n.placeholder="Дело";n.setAttribute("aria-label","Дело "+(i+1));n.oninput=()=>{it.name=n.value};
    m.type="number";m.min=1;m.max=600;m.value=it.min||"";m.placeholder="мин";m.setAttribute("aria-label","Минут на дело "+(i+1));m.oninput=()=>{it.min=Math.max(0,Math.min(600,Math.round(+m.value||0)))};
    x.onclick=()=>{d.items.splice(i,1);bkPaint(true)};r.append(n,m,x);its.appendChild(r)});
  {const add=icoTxt(button("bk-plus"),"plus","Добавить дело",15);add.onclick=()=>{d.items.push({id:uid(),name:"",min:10});o.foc=1;bkPaint(true)};its.appendChild(add)}
  fld("Постоянные дела и минуты",its);
  if(!d.items.length&&!d.take){const m=el("input","bk-i sm");m.type="number";m.min=5;m.max=600;m.value=d.min||30;m.setAttribute("aria-label","Сколько минут занимает блок");m.oninput=()=>{d.min=Math.max(5,Math.min(600,Math.round(+m.value||30)))};fld("Сколько минут занимает",m)}
  fld("Цвет",chips(BK_COLS.map(([k])=>[k,""]),(k)=>(d.col||"home")===k,(k)=>{d.col=k}));sh.querySelectorAll(".bk-f:last-child .bk-chip").forEach((y,i)=>{y.classList.add("dot");bkVar(y,BK_COLS[i][0]);y.title=BK_COLS[i][1];y.setAttribute("aria-label",BK_COLS[i][1])});
  const a=el("div","bk-foot"),ok=button("lv-b main","Готово"),back=button("lv-b","Назад");ok.onclick=()=>bkSaveTpl(o);back.onclick=()=>bkShOpen({k:"list"});a.append(ok,back);
  if(B0){const del=button("bk-off","Удалить блок");del.onclick=lnDo(()=>{const q=del.getBoundingClientRect();popup(q.left,q.top-56,[["Удалить блок «"+lvCut(B0.name,20)+"»",()=>bkDelTpl(B0),null,{ic:"trash"}]])});a.appendChild(del)}
  sh.appendChild(a);if(o.foc){o.foc=0;setTimeout(()=>{const l=document.querySelectorAll("#bksh .bk-it input[type=text]"),i=l[l.length-1];if(i)i.focus()},0)}}
function bkSaveTpl(o){const d=o.d,name=String(d.name||"").trim();if(!name){note("Назови блок");return}pushUndo();
  d.name=name;d.items=(d.items||[]).filter((x)=>String(x.name||"").trim()).map((x)=>({id:x.id||uid(),name:String(x.name).trim().slice(0,80),min:+x.min||0}));d.days=[...new Set(d.days||[])];if(!d.col)d.col=d.take==="работа"?"work":"home";
  if(d.id){const i=S.blocks.findIndex((x)=>x&&x.id===d.id);if(i>=0)S.blocks[i]=d;else S.blocks.push(d)}else{d.id=uid();S.blocks.push(d)}
  bkApply(d);logA("блок сохранён «"+name+"»");UI.bkSh={k:"list"};bkSync();save();render();bkPaint(true)}
function bkDelTpl(B){const day=dayISO();pushUndo();S.blocks=S.blocks.filter((x)=>x&&x.id!==B.id);S.tasks.forEach((t)=>{if(t.bk===B.id&&!t.done)lvStop(t)});
  const ids=new Set(S.tasks.filter((t)=>t.bk===B.id&&!t.done&&(t.tplDay||"")>=day).map((t)=>t.id));
  S.tasks=S.tasks.filter((t)=>!(ids.has(t.id)||bkOwn(t)&&!t.done&&ids.has(t.blk)));S.tasks.forEach((t)=>{if(t.blk&&ids.has(t.blk))delete t.blk});
  logA("блок удалён «"+B.name+"»");UI.bkSh={k:"list"};save();render();bkPaint(true);note("Блок «"+B.name+"» удалён · Cmd+Z вернёт")}
