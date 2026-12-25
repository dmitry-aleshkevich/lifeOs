/* ---------- 20.12 (OPEN п. 149) · вечер одним вопросом и утро с лентой ----------
   Вечер — один экран: слева «что осталось» (ответ действует сразу, молчать можно: утром спросит «Вчера осталось», features/live.js),
   справа вечерняя рутина. «Спокойной ночи» или последний пункт рутины закрывает день: S.days[день].closed, S.next, сон.
   Утро: слева рутина, справа «Вчера осталось» и лента дня, в которой можно расставить звёздочки.
   Прежняя Главная возвращает и прежний вечер в три шага (features/evening.js), и «Важное» утром. */
/* всё, что ещё стоит на сегодня; еда, зал, привычки и шаги программ не в счёт — завтра они появятся сами */
const ntLeft=()=>{const c=lnCalc();return [...c.rows.filter((r)=>r.x&&!r.cont).map((r)=>r.x),...c.over.map((o)=>o.x),...c.miss].filter((x)=>!x.core&&!x.t.prog).flatMap((x)=>x.t.bk?bkTodo(x.t).filter((m)=>!m.tpl):[x.t]).filter((t,i,a)=>a.indexOf(t)===i)};
const ntDone=()=>S.tasks.filter((t)=>!t.routine&&!t.link&&!t.tplVer&&!t.bk&&t.done&&t.doneAt&&dayOf(t.doneAt)===S.day.iso);
const ntMs=()=>{const d=S.day.iso;return S.log.filter((e)=>e.d===d).reduce((a,e)=>a+e.ms,0)};
const ntSum=()=>{const n=ntDone().length,m=Math.round(ntMs()/6e4);return "Сделано "+(n?n+" "+plRu(n,["дело","дела","дел"]):"пока ничего")+(m?" · "+icoMin(m)+" по таймеру":"")};
function ntTom(){const l=dlTasks(dlTom()).filter((t)=>!t.done),a=l.filter((t)=>hmOf(t.at)!=null).sort((x,y)=>lnAt(x)-lnAt(y))[0];
  return l.length?"Завтра "+l.length+" "+plRu(l.length,["дело","дела","дел"])+" на "+icoMin(l.reduce((s,t)=>s+lnLen(t),0))+(a?", первое по времени — «"+a.name+"» в "+a.at:""):"На завтра пока ничего не записано"}

/* ---------- вечер ---------- */
function ntStart(){UI.eveView=false;UI.peek="";UI.open=null;S.day.phase="evening";S.day.evening=true;logA("вечер: старт");save();render();scrollTo(0,0)}
function ntFinish(party){const day=dayISO(),tom=dlTom(),mv=dlVer("morning",tom),old=S.next&&S.next.d===tom?S.next:{};
  S.days=S.days||{};(S.days[day]=S.days[day]||{}).closed=NOW();S.next=Object.assign({},old,{d:tom,at:NOW(),morning:old.morning||(mv?mv.id:""),auto:!old.morning||!!old.auto});
  if(S.day.close)S.day.close.done=S.day.close.done||NOW();S.tasks.forEach((t)=>{if(t.tm&&t.tm.run)pauseT(t)});S.day.phase="closed";UI.open=null;bedMark();logA("день закрыт");save();if(party)confetti()}
function ntRow(t){const r=el("div","lv-r"),tx=el("div","lv-t"),nm=el("b"),n=lvNth(t),sg=el("div","lv-sg"),at=(b)=>{const q=b.getBoundingClientRect();return [q.left,q.bottom+6]},
    b=(v,l,f)=>{const x=button(null,l);x.dataset.v=v;x.onclick=lnDo(()=>f(...at(x)));sg.appendChild(x);return x};
  r.dataset.lid=t.id;if(isMain(t))nm.appendChild(icoEl("starF",13,"ln-st"));nm.appendChild(document.createTextNode(t.name));nm.title="Открыть задачу";nm.onclick=()=>hOpenTask(t);
  tx.append(nm,el("small",null,[lnPj(t)||(t.type==="работа"?"Работа":""),t.min?icoMin(t.min):"",n>=LV_THIRD-1?"уже "+(n+1)+"-й день":""].filter(Boolean).join(" · ")));
  b("done","Сделано",()=>{pushUndo();complete(t,true);note("«"+t.name+"» — сделано · Cmd+Z вернёт")});b("tom","Завтра",(x,y)=>lvMove(t,dlTom(),x,y));
  const m=b("more","Ещё",(x,y)=>popup(x,y,lvOutItems(t,x,y).slice(1)));m.insertAdjacentHTML("beforeend",ico("chev",13));m.setAttribute("aria-haspopup","menu");r.append(tx,sg);return r}
function ntHead(w,ic,cls,t,s,bs){const h=el("div","mh"),a=el("div"),hb=el("div","mhb");a.append(icoTxt(el("h2","mh-t "+cls),ic,t,26),el("p","msub",s));hb.append(...bs);h.append(a,hb);w.appendChild(h)}
const ntDate=()=>{const d=fromISO(S.day.iso);return WDF[d.getDay()]+", "+d.getDate()+" "+MONN[d.getMonth()]};
function ntEvening(v){const w=el("div","mscr nt"),l=ntLeft(),n=l.length,two=el("div","nt-two"),a=el("section","lv-ask nt-box"+(n>6?" many":"")),z=el("section","nt-box");
  const bk=icoBtn("chipb","back","Вернуться в день");bk.id="ebk";bk.onclick=()=>{S.day.phase="day";S.day.evening=false;UI.view="home";save();render()};
  const pk=icoBtn("chipb","list","Все дела");pk.id="epeek";pk.onclick=()=>{UI.peek="evening";render()};
  ntHead(w,"moon","moon","Вечер",ntDate()+" · "+ntSum().toLowerCase(),[pk,bk]);
  a.append(el("div","lv-k",n?"С сегодня":"Сегодня"),el("b","lv-h",n?(n===1?"Осталось одно дело":"Осталось "+n+" "+plRu(n,["дело","дела","дел"])):"На сегодня всё"),
    el("p","lv-p",n?"Можно ничего не трогать: утром LifeOS спросит о них сам.":"Дальше только отдых."));
  if(n){const u=el("div","lv-l");l.forEach((t)=>u.appendChild(ntRow(t)));a.appendChild(u);
    if(n>1){const f=el("div","lv-f"),b=button("lv-b","Всё на завтра");b.onclick=lnDo(()=>lnAwayAll(l.map((t)=>({t,core:false}))));f.appendChild(b);a.appendChild(f)}}
  a.appendChild(el("p","nt-tom",ntTom()));
  scenChips(z,"evening");routineGroup(z,"evening",true);if(!rItems("evening").length)z.appendChild(el("p","lv-p","Вечерняя рутина пустая. Пункты добавляются в «Сценариях»."));
  const go=icoTxt(button("hub-go"),"moon","Спокойной ночи",18);go.id="ntgo";go.onclick=()=>{ntFinish();render();scrollTo(0,0)};z.appendChild(go);
  two.append(a,z);w.appendChild(two);v.appendChild(w)}
function ntClosed(v){const w=el("div","mscr closed"),n=ntLeft().length;w.append(icoTxt(el("h2","mh-t moon"),"moon","Спокойной ночи",24),el("p","dsum",ntSum()+"."));
  if(n)w.appendChild(el("p","dsum","Без ответа "+n+" "+plRu(n,["дело","дела","дел"])+": утром LifeOS спросит сам."));w.appendChild(el("p","dsum",ntTom()+"."));
  const b=button("chipb","Открыть день снова");b.id="reopen";b.onclick=()=>{S.day.phase="day";S.day.evening=false;UI.view="home";save();render()};w.append(b,el("p","muted","Новый день начнётся в 04:00."));v.appendChild(w)}

/* ---------- утро: справа от рутины — вопрос про вчера и лента, считая от конца рутины ---------- */
const ntNow=()=>planNow()+(S.day.phase==="morning"?rMin(rItems("morning")):0);
function ntMorning(w,a,go){const ask=lvAskCard(),two=el("div","nt-two"),z=el("div");{const q=dailyQs();if(q)a.appendChild(q)}a.appendChild(go);
  if(ask)z.append(el("div","hub-step","2 · Вчера осталось"),ask);z.append(el("div","hub-step",(ask?"3":"2")+" · Сегодня"),lnLane(lnCalc({now:ntNow()}),"morn"));two.append(a,z);w.appendChild(two)}
