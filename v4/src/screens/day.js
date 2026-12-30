/* ---------- 20.12 (OPEN п. 149, макет mockups/live-day-v1.html) · экран «День» вместо Главной ----------
   Слева «Сейчас» — одно дело и все ответы на него (или вопрос: вчера осталось, что успел, состоялось), под ним привычки, курение, «Жду».
   Справа — лента от «сейчас»: строки можно тянуть. Сверху — влезает ли день и «Перестроить».
   Расчёт и действия — features/lane.js и live.js. Прежняя Главная возвращается через «⋯» (помнит устройство, lifeos.v4.homeday). */
const HOME_DAY=()=>read("lifeos.v4.homeday")!=="off";
const lnDo=(f)=>(e)=>{e.stopPropagation();f(e)},lnCap1=(s)=>s?s[0].toUpperCase()+s.slice(1):s;
const lnPj=(t)=>{const p=t.project&&(S.projects||[]).find((x)=>x.id===t.project);return p?p.name:""};
const lnBtn=(cls,ic,l,f)=>{const b=icoTxt(button("lv-b"+(cls?" "+cls:"")),ic,l,18);b.onclick=lnDo(f);return b};
/* крупный таймер «Сейчас» тикает сам (data-tid не годится: по нему рисуются кнопки таймера) */
setInterval(()=>{if(S)document.querySelectorAll(".hn-t[data-lntm]").forEach((x)=>{const t=byId(x.dataset.lntm);if(!t||t.done||!t.tm)return;const v=dlTimerTxt(t);if(x.textContent!==v)x.textContent=v;const b=dueOf(t)&&x.closest(".ln-now"),i=b&&b.querySelector(".ln-due i");if(i){i.style.width=((1-lnPart(t))*100).toFixed(1)+"%";b.classList.toggle("soon",showLeft(t)<=9e5);if(t.tm.run&&showLeft(t)<=0&&!b.classList.contains("out")&&!document.querySelector(".pop,#view input:focus,#view textarea:focus"))setTimeout(render,0)}})},500);

function lnDay(v){const c=lnCalc(),w=el("div","ln-day"),cols=el("div","ln-cols"),left=el("div","ln-left"),under=el("div","ln-under");
  left.appendChild(lnNow(c));[lnHab(),lnSmoke(),lnWait(),lnMini()].forEach((b)=>{if(b)under.appendChild(b)});
  {const q=dailyBanners();if(q){q.classList.add("ln-qd");left.appendChild(q)}}
  if(under.children.length)left.appendChild(under);
  cols.append(left,lnLane(c));w.append(lnTopBar(c),cols);v.appendChild(w);if(LN_DLG)lnRebPaint();bkPaint()}

/* ---------- сверху: день, влезает ли он, «Перестроить» ---------- */
function lnTopBar(c){const w=el("div","ln-top"),d=fromISO(dayISO()),h=el("h2",null,lnCap1(WDF[d.getDay()]));h.title=d.getDate()+" "+MONN[d.getMonth()];h.appendChild(el("small",null,heroHM(c.now)));
  const b=lnBtn("ln-reb"+(c.over.length&&c.now<c.end?" hot":""),"auto","Перестроить",lnRebOpen);b.title="Лишнее на завтра или вечер на час позже";b.disabled=!c.list.length||c.now>=c.end;
  const m=icoBtn("ln-more","more","Ещё",18);m.onclick=lnDo(()=>{const r=m.getBoundingClientRect();popup(r.right-240,r.bottom+6,[["Новый вид «Дня»",()=>{write("lifeos.v4.dayview","grid");render()},null,{ic:"timeline"}],["Прежняя Главная",()=>{write("lifeos.v4.homeday","off");render()},null,{ic:"home"}],["Закрыть день",eclStart,null,{ic:"moon"}],["Уведомления на телефон",wpOpen,null,{ic:"bell"}],["Дела со временем — в Google Календарь",gcalDay,null,{ic:"calPlus"}]])});
  w.append(h,bkStrip(c)||lnCapBar(c),b,pencilBtn(),m);return w}
function lnCapBar(c){const w=el("div","ln-cap");if(c.now>=c.end)return w;
  const L=c.rows.filter((r)=>r.x),sum=(l)=>l.reduce((a,r)=>a+r.to-r.from,0),wk=sum(L.filter((r)=>r.x.t.bk?bkCol(r.x.t)==="work":r.x.t.type==="работа")),de=sum(L)-wk,x=c.over.reduce((a,o)=>a+o.x.min,0);if(!L.length&&!x)return w;
  const spare=c.rows.filter((r)=>r.gap).reduce((a,r)=>a+r.to-r.from,0)+Math.max(0,c.end-c.last),tot=Math.max(1,c.end-c.now,wk+de+x),p=el("p"),bar=el("div"),a=el("span",null,"Дел на "),z=el("span",x?"bad":null,x?"не влезает "+icoMin(x):"запас ");
  a.appendChild(el("b",null,icoMin(wk+de+x)));if(!x)z.appendChild(el("b",null,icoMin(spare)));p.append(a,z);
  [["w",wk],["d",de],["x",x]].forEach(([k,n])=>{const i=el("i",k);i.style.width=(100*n/tot).toFixed(1)+"%";bar.appendChild(i)});
  w.title="До вечера "+icoMin(c.end-c.now)+". Синее — работа, зелёное — дела"+(x?", оранжевое не влезает":"");w.append(p,bar);return w}

/* ---------- «Сейчас» ---------- */
/* у оболочки делаешь шаг: тот, у которого таймер, иначе первый несделанный */
const lnStep=(t)=>t.bk?bkStep(t)||t:t.box?kidsOf(t).find((k)=>k.tm&&k.tm.run)||kidsOf(t).find((k)=>!k.done)||t:t;
function lnChip(t,x,c){const hot=x.till!=null&&c.now>=lnLast(x)-60,b=button("ln-chip"+(x.fix!=null?" fix":x.till!=null?(hot?" hot":""):" no"));
  icoTxt(b,x.fix!=null?"pin":"clock",x.fix!=null||x.till!=null?lnRuleTxt(t):"по очереди",14);b.title="Когда делать: ровно, успеть до или по очереди";b.onclick=lnDo(()=>{const r=b.getBoundingClientRect();popup(r.right-250,r.bottom+6,lnRuleItems(t,r.right-320,r.bottom+6))});return b}
function lnSub(r,c,st){const x=r.x,t=x.t,run=!!(st.tm&&st.tm.run),over=run&&!st.tm.sw&&!dueOf(st)?-leftOf(st)/6e4:0,ks=t.box?kidsOf(t):[],base=(st!==t?"Шаг "+(ks.indexOf(st)+1)+" из "+ks.length+" · "+t.name:lnPj(t)||(t.type==="работа"?"Работа":"Дела")),from=x.fix!=null?x.fix:r.from;
  if(over>=1)return ["Идёт на "+icoMin(Math.floor(over))+" дольше плана, лента сдвинулась сама",1];
  if(r.clash)return ["Накладывается на другое дело",1];
  if(r.why)return [lnCap1(r.why),1];
  if(x.till!=null&&!run)return c.now>=lnLast(x)-60?["Начать до "+lnTm(lnLast(x))+", потом будет поздно",1]:[base+" · начать не позже "+lnTm(lnLast(x))];
  return [base+(from>c.now?" · через "+icoMin(from-c.now):"")+(x.star?" · главное на сегодня":"")]}
function lnNow(c){const w=el("section","ln-now"),r=c.rows.find((x)=>x.x),ask=c.run?null:lvAskCard();
  if(ask){w.classList.add("asking");w.appendChild(ask);return w}
  {const f=bkFinCard(w,c);if(f)return f}
  const calm=(k,t,s,bs)=>{w.classList.add("calm");w.append(el("div","ln-k",k),el("h2",null,t),el("p","ln-s",s));if(bs.length){const a=el("div","lv-acts");a.append(...bs);w.appendChild(a)}return w},n=c.over.length,nd=n+" "+plRu(n,["дело","дела","дел"]);
  if(!c.run&&c.now>=c.end){const b=[lnBtn("main","moon",eclOpen()?"Продолжить вечер":"Начать вечер",eclStart)];
    if(n)b.push(lnBtn("","next","Всё на завтра",()=>lnAwayAll(c.over.map((o)=>o.x))));if(n&&c.end+lnLateBy()>c.now+15)b.push(lnBtn("","clock","Ещё час",()=>lnEve("day",eveRel()+lnLateBy())));
    return calm("Вечер",n?"Осталось "+nd:"На сегодня всё",n?"Можно просто лечь: утром LifeOS спросит о них сам.":"Закрой день и отдыхай.",b)}
  if(!r)return n?calm("До вечера "+icoMin(c.end-c.now),"Сегодня "+nd+" уже не влезет","Можно отдохнуть, взять что-то короткое или перестроить день.",[lnBtn("main","next","На завтра",()=>lnAwayAll(c.over.map((o)=>o.x))),lnBtn("","auto","Перестроить",lnRebOpen)])
    :calm("На сегодня всё","Дальше только отдых","Новое дело можно записать в ленте, взять из «Дел» или надиктовать планировщику.",[]);
  const t=r.x.t,st=lnStep(t);
  if(t.bk&&!(c.rows[0].gap&&c.run!==t.id))return bkNow(w,c,r);
  if(c.rows[0].gap){const g=c.rows[0];return calm("Свободно "+icoMin(g.to-g.from),"До "+lnTm(g.to)+" ничего не горит","Дальше «"+t.name+"». Можно отдохнуть или начать раньше.",[lnBtn("main","play","Начать «"+lvCut(t.name,26)+"»",()=>{startT(st);render()})])}
  const run=!!(st.tm&&st.tm.run),pau=!!(st.tm&&!run&&!st.tm.off),due=dueOf(st),out=run&&due&&due<=NOW(),nx=out&&[...c.miss.filter((y)=>y.till!=null&&y.till>c.now),...c.over.map((y)=>y.x).filter((y)=>y.till!=null&&y.till>c.now),...c.rows.filter((y)=>y.x).map((y)=>y.x),...c.over.map((y)=>y.x)].find((y)=>y.id!==t.id),   /* следующее: сначала то, у чего горит свой срок, даже если целиком уже не влезает */
    top=el("div","ln-k",out?"Время вышло":run?"Идёт":pau?"На паузе":r.from>c.now?"Скоро":"Сейчас"),h=el("h2",null,st.name),[sub,hot]=out?[nx?"Дальше «"+nx.t.name+"», "+(nx.till!=null?"до "+lnTm(nx.till)+" — "+icoMin(Math.max(0,nx.till-c.now)):icoMin(nx.min)):"Дальше в ленте пусто",0]:lnSub(r,c,st);w.classList.toggle("run",run);w.classList.toggle("soon",!!due&&due-NOW()<=9e5);w.classList.toggle("out",!!out);w.dataset.ln=t.id;
  if(!lvDaily(t))top.appendChild(lnChip(t,r.x,c));h.title="Открыть задачу";h.onclick=()=>hOpenTask(t);
  const row=el("div","ln-tm"),pl=button("hero-play"),tx=el("div"),big=el("b","hn-t",st.tm?dlTimerTxt(st):st.min?(st.min>=60?Math.floor(st.min/60)+":"+pad2(st.min%60)+":00":st.min+":00"):"0:00");big.dataset.lntm=st.id;
  pl.innerHTML=ico(run?"pause":"play",26);pl.title=run?"Пауза":"Запустить таймер";pl.setAttribute("aria-label",pl.title);pl.onclick=lnDo(()=>{toggleT(st);render()});
  tx.append(big,el("small",null,due?(out?"срок был ":"осталось до ")+t.till:r.x.fix!=null&&!run?"с "+lnTm(r.x.fix)+" до "+lnTm(r.x.fix+r.x.min):!st.min&&!st.tm?"без длительности, в ленте считаю 15 мин":(run?"закончишь в ":"если начать сейчас, закончишь в ")+lnTm(c.now+r.x.min)));row.append(pl,tx);
  if(run&&!st.tm.sw&&!due){const a=el("div","ln-add");[5,15].forEach((m)=>{const b=button("lv-b","+"+m);b.title="Добавить "+m+" минут";b.setAttribute("aria-label",b.title);b.onclick=lnDo(()=>{addT(st,m);render()});a.appendChild(b)});row.appendChild(a)}
  w.append(top,h,el("p","ln-s"+(hot?" hot":""),sub),row);
  if(due){const b=el("div","ln-due"),i=el("i");i.style.width=((1-lnPart(st))*100).toFixed(1)+"%";b.appendChild(i);w.appendChild(b)}
  const acts=lvActs(st);
  if(out){const [,later,no]=acts.children,m=lnBtn("more15","clock","Ещё 15 мин",()=>{pushUndo();addT(t,15);logA("срок +15 "+nmq(t));render()});m.title="Срок сдвинется на 15 минут от сейчас";later.replaceWith(m);
    if(nx){const n=lnBtn("nextup","next","К следующей",()=>lnPass2(t,nx.t));n.title="«"+t.name+"» — в конец очереди, запустить «"+nx.t.name+"»";no.replaceWith(n)}}
  w.appendChild(acts);return w}

/* ---------- под «Сейчас»: привычки, курение, «Жду», минутки ---------- */
function lnBox(t,n,open){const b=el("section","ln-box"),h=button("ln-bh");h.append(el("b",null,t),el("span",null,n));h.title="Открыть";h.onclick=lnDo(open);b.appendChild(h);return b}
function lnHab(){const day=dayISO(),l=(S.habits||[]).filter((h)=>habitApplies(h,day));if(!l.length)return null;
  const b=lnBox("Привычки",l.filter((h)=>habitHit(h,day)).length+" из "+l.length,()=>{UI.view="habits";render()}),g=el("div","ln-hab");
  l.forEach((h)=>{const on=!!habitHit(h,day),x=button(on?"on":null),i=el("i");i.innerHTML=ico("check",13);x.append(i,el("span",null,h.name));x.dataset.hid=h.id;x.setAttribute("aria-pressed",on?"true":"false");x.title=on?"Снять отметку":"Отметить";
    x.onclick=lnDo(()=>{setHabit(h.id,day,!on);save();render()});g.appendChild(x)});b.appendChild(g);return b}
function lnSmoke(){if(!HW.smoke||!smokeOf())return null;try{const b=HW.smoke.make({id:"ln-smoke",kind:"smoke",size:"L",cw:2,ch:2});b.classList.add("ln-box","ln-smoke");return b}catch(e){console.error(e);return null}}
function lnWait(){const l=S.tasks.filter((t)=>waitOn(t)&&!t.archived&&!t.link&&!t.routine);if(!l.length)return null;
  const b=lnBox("Жду",String(l.length),()=>{UI.sys=l[0].type;UI.view="tasks";render()}),g=el("div","ln-w");
  l.slice(0,3).forEach((t)=>{const r=button("ln-wr"),x=waitList(t).find((y)=>!y.done);r.append(el("b",null,t.name),el("small",null,x?x.text:lnPj(t)||"кого и чего, можно дописать"));r.onclick=lnDo(()=>hOpenTask(t));onMenu(r,(x1,y1)=>taskMenu(t,x1,y1));g.appendChild(r)});
  if(l.length>3)g.appendChild(el("small","ln-mo","и ещё "+(l.length-3)));b.appendChild(g);return b}
/* минутки — без времени и не в ленте: сделал и отметил */
function lnMini(){const l=S.tasks.filter((t)=>isMinT(t)&&!t.done&&!t.archived&&!t.at&&!waitOn(t)&&!isMain(t));if(!l.length)return null;
  const b=lnBox("Минутки",String(l.length),()=>{UI.lnMini=!UI.lnMini;render()}),g=el("div","ln-hab");(UI.lnMini?l:l.slice(0,4)).forEach((t)=>{const x=button(),i=el("i");i.innerHTML=ico("check",13);x.append(i,el("span",null,t.name));x.title="Сделано: "+t.name;
    x.onclick=lnDo(()=>{pushUndo();complete(t,true);note("«"+t.name+"» — сделано · Cmd+Z вернёт")});onMenu(x,(x1,y1)=>taskMenu(t,x1,y1));g.appendChild(x)});
  b.appendChild(g);if(!UI.lnMini&&l.length>4)b.appendChild(el("small","ln-mo","и ещё "+(l.length-4)));return b}

/* ---------- лента ---------- */
/* cls "morn" — лента на утреннем экране: время от конца рутины, у строк звёздочки (screens/night.js) */
function lnLane(c,cls){const s=el("section","ln-lane"+(cls?" "+cls:""));s.setAttribute("aria-label","Лента дня");lnFill(s,c);return s}
function lnFill(s,c){const day=dayISO(),dn=S.tasks.filter((t)=>t.done&&t.doneAt&&dayOf(t.doneAt)===day&&!t.link&&!t.routine&&!t.tplVer&&!t.bk&&(t.type==="дела"||t.type==="работа")).sort((a,b)=>a.doneAt-b.doneAt),old=s.querySelector(".ln-add-in"),txt=old?old.value:UI.lnTxt||"",mr=s.classList.contains("morn");
  s.innerHTML="";const hd=el("header");hd.appendChild(el("b",null,"Лента дня"));if(mr)hd.appendChild(lnCapBar(c));
  else if(dn.length){const b=icoTxt(button("ln-dn"),"check","сделано "+dn.length,15);b.setAttribute("aria-expanded",UI.lnDone?"true":"false");b.onclick=lnDo(()=>{UI.lnDone=!UI.lnDone;render()});hd.appendChild(b)}
  if(!mr)hd.appendChild(bkHeadBtn());s.appendChild(hd);
  if(UI.lnDone&&dn.length){const l=el("div","ln-dl");dn.forEach((t)=>{const r=el("div"),u=button("ln-un");u.innerHTML=ico("check",12);u.title="Снять отметку";u.setAttribute("aria-label",u.title+": "+t.name);u.onclick=lnDo(()=>{pushUndo();reopen(t);save();render()});
    r.append(el("span",null,clock(t.doneAt)),el("b",null,t.name),u);l.appendChild(r)});s.appendChild(l)}
  s.appendChild(el("div","ln-line",heroHM(c.now)+(mr&&c.now>planNow()?", после рутины":"")));
  let i=0;c.rows.forEach((r)=>{if(r.gap){const g=el("div","ln-gap","свободно "+icoMin(r.to-r.from));g.dataset.lk="g"+r.from;s.appendChild(g)}else s.appendChild(lnRow(r,i++,c,mr))});
  if(!i)s.appendChild(el("p","ln-e",c.over.length?c.now>=c.end?"Уже вечер":"До вечера уже ничего не влезает":"На сегодня дел нет"));
  s.appendChild(lnAddBox(txt));
  {const e=icoTxt(button("ln-eve"),"moon",lnTm(c.end)+" вечер",14);e.title="Когда начинать вечер";e.setAttribute("aria-haspopup","menu");e.onclick=lnDo(()=>{const r=e.getBoundingClientRect();popup(r.left+60,r.bottom+4,lnEveItems())});s.appendChild(e)}
  if(c.over.length)s.appendChild(lnOver(c));const ask=new Set(S.day.ask?S.day.ask.rows.map((r)=>r.id):[]),lost=c.lost.filter((x)=>!ask.has(x.id));if(lost.length)s.appendChild(lnLost(lost))}
function lnRow(r,i,c,mr){if(r.x.t.bk)return bkRow(r,i,c,mr);const x=r.x,t=x.t,cur=!mr&&i===0&&r.from<=c.now,lock=x.id===c.run||r.cont||x.fix!=null,w=el("div","ln-r"+(t.type==="работа"?" work":"")+(x.fix!=null?" fix":"")+(cur?" cur":"")+(lock?" lock":"")+(r.cont?" cont":"")+(UI.open===t.id&&!r.cont?" open":""));
  w.dataset.lk=x.id+(r.cont?"-c":"");w.dataset.ln=x.id;w.style.minHeight=Math.round(Math.min(72,40+(r.to-r.from)*.22))+"px";
  const tb=button("ln-t",lnTm(r.from));tb.title="Когда делать: ровно, успеть до или по очереди";tb.onclick=lnDo(()=>{if(lvDaily(t))return;const q=tb.getBoundingClientRect();popup(q.left,q.bottom+4,lnRuleItems(t,q.left,q.bottom+4))});
  const n=el("div","ln-n"),nm=el("b");if(mr&&!lvDaily(t)&&!r.cont){const z=button("ln-sb"+(x.star?" on":""));z.innerHTML=ico(x.star?"starF":"star",15);z.title=x.star?"Снять звёздочку":"Главное на сегодня";z.setAttribute("aria-label",z.title+": "+t.name);z.onclick=lnDo(()=>setMain(t));nm.appendChild(z)}else if(x.star)nm.appendChild(icoEl("starF",13,"ln-st"));nm.appendChild(document.createTextNode(t.name+(r.cont?": остаток":"")));n.appendChild(nm);
  const hot=r.clash?"накладывается на другое":r.why||"",rule=x.fix!=null?"ровно":x.till!=null?"успеть до "+lnTm(x.till):x.after&&x.from>c.now&&byId(x.after)?"после «"+lvCut(byId(x.after).name,24)+"»":x.pin!=null||x.from!=null&&x.from>c.now&&!cur?"не раньше "+lnTm(x.pin!=null?x.pin:x.from):"",tight=x.till!=null&&x.till<c.end&&r.to>=x.till-30,
    sm=[hot||rule,hot?"":t.type==="работа"?lnPj(t):""].filter(Boolean).join(" · ");if(sm)n.appendChild(el("small",hot||tight?"hot":null,sm));
  const e=el("div","ln-e2");e.appendChild(el("span",null,icoMin(r.to-r.from)));
  if(!cur&&!r.cont){const q=el("div","ln-q"),b=(ic,l,f)=>{const y=icoBtn("",ic,l,16);y.onclick=lnDo(f);q.appendChild(y)};
    b("check","Сделано",()=>{pushUndo();complete(t,true);note("«"+t.name+"» — сделано · Cmd+Z вернёт")});if(!mr)b("play","Начать сейчас",()=>{startT(lnStep(t));render()});b(x.core?"skip":"next",x.core?"Пропустить сегодня":"На завтра",()=>{if(x.core)lvOut(t,"del");else{const q2=q.getBoundingClientRect();lvMove(t,dlTom(),q2.left,q2.bottom+4)}});e.appendChild(q)}
  w.append(tb,el("i"),n,e);w.title=lnTm(r.from)+"–"+lnTm(r.to)+(lock?"":" · потяни, чтобы переставить");w.onclick=(ev)=>{if(ev.target.closest("button")||Date.now()-LN_UP<300)return;hOpenTask(t)};onMenu(w,(mx,my)=>taskMenu(t,mx,my));return w}
function lnOver(c){const w=el("div","ln-over"),h=el("h4",null,c.now>=c.end?"Не успел сегодня":"Не влезает сегодня"),b=button("lv-b","На завтра");b.onclick=lnDo(()=>lnAwayAll(c.over.map((o)=>o.x)));h.appendChild(b);w.appendChild(h);
  c.over.forEach((o)=>{const r=button("ln-ov");r.append(el("span",null,o.x.t.name+(o.x.cont&&o.x.t.bk?": остаток":"")),el("small",null,o.late?"не успеть до "+lnTm(o.x.till):icoMin(o.x.min)));r.onclick=lnDo(()=>{const q=r.getBoundingClientRect();if(o.x.t.bk)bkMenu(o.x.t,q.left+20,q.bottom+2);else popup(q.left+20,q.bottom+2,lnOverItems(o.x.t,q.left+20,q.bottom+2))});onMenu(r,(mx,my)=>o.x.t.bk?bkMenu(o.x.t,mx,my):taskMenu(o.x.t,mx,my));w.appendChild(r)});return w}
const lnOverItems=(t,x,y)=>[["Сделано",()=>{pushUndo();complete(t,true)},null,{ic:"check"}],["Начать сейчас",()=>{startT(lnStep(t));render()},null,{ic:"play"}],"-",...lvOutItems(t,x,y),"-",["Открыть",()=>hOpenTask(t),null,{ic:"eye"}]];
/* обед, зал: про них забыли, в ленте они уже не мешают */
function lnLost(l){const w=el("div","ln-lost");w.appendChild(el("small",null,"Не отмечено"));l.forEach(({t})=>{const r=el("div"),b=(l,f)=>{const y=button(null,l);y.onclick=lnDo(f);r.appendChild(y)};r.append(el("b",null,t.name),el("span",null,t.at||""));
  b("Сделано",()=>{pushUndo();complete(t,true)});b("Сейчас",()=>{pushUndo();lnFront(t);save();render()});b("Пропустить",()=>lvOut(t,"del"));w.appendChild(r)});return w}
const lnEve=(kind,m)=>{pushUndo();eveSet(kind,m);note("Вечер "+(kind==="def"?"обычно":"сегодня")+" в "+eveHm(eveRel())+" · Cmd+Z вернёт")};
function lnEveItems(){const set=(m)=>()=>lnEve("day",m),cur=eveRel(),max=bedRel()-15,it=[];if(cur-60>=0)it.push(["На час раньше",set(cur-60),null,{hint:eveHm(cur-60)}]);if(cur+30<=max)it.push(["На полчаса позже",set(cur+30),null,{hint:eveHm(cur+30)}]);if(cur+60<=max)it.push(["На час позже",set(cur+60),null,{hint:eveHm(cur+60)}]);
  if(cur!==eveDef())it.push(["Как обычно",set(eveDef()),null,{hint:eveHm(eveDef())}],["Сделать обычным временем",()=>lnEve("def",cur)]);
  it.push("-",["Закрыть день сейчас",eclStart,null,{ic:"moon"}]);return it}
/* новое дело прямо в ленту: «позвонить до 18:00», «созвон ровно в 16:30 30 мин», «купить билеты завтра» */
function lnAddBox(txt){const i=el("input","ln-add-in");i.type="text";i.maxLength=300;i.value=txt;i.placeholder="Новое дело: позвонить в банк 10 мин до 16:00";i.setAttribute("aria-label","Новое дело");i.setAttribute("enterkeyhint","done");
  i.oninput=()=>{UI.lnTxt=i.value};i.onkeydown=(e)=>{e.stopPropagation();if(e.key==="Escape"){i.value=UI.lnTxt="";i.blur()}if(e.key!=="Enter"||!i.value.trim())return;const t=lnAdd(i.value);if(!t)return;UI.lnTxt="";i.value="";render();const n=document.querySelector(".ln-add-in");if(n)n.focus()};return i}
function lnAdd(txt){const sys=UI.sys;let q;UI.sys="дела";try{q=parseQuick(txt)}finally{UI.sys=sys}if(!q.name)return null;
  const t=makeTask({name:q.name,at:q.at,min:q.min||0,project:q.pid,till:q.till,fix:q.fix},{type:"дела",where:"today"});if(q.due)dueSync(t,q.due);save();
  if(t.due&&t.due>dayISO())note("«"+t.name+"» — "+lvDayIn(t.due));return t}

/* ---------- строку ленты можно тянуть: время пересчитывается на ходу ---------- */
let LN_UP=0;
document.addEventListener("pointerdown",(e)=>{const row=e.target.closest&&e.target.closest(".ln-r[data-ln]");if(!row||e.button||e.pointerType==="touch"||row.classList.contains("lock")||e.target.closest("button,input"))return;
  const id=row.dataset.ln,sec=row.closest(".ln-lane"),box=row.getBoundingClientRect(),y0=e.clientY,s0=scrollY,off=y0-box.top;let c=null,spots=null,ghost=null,drop=null,k0=-1;
  const move=(ev)=>{if(!c){if(Math.abs(ev.clientY-y0)<5)return;c=lnCalc(sec.classList.contains("morn")?{now:ntNow()}:{});DL_DRAG.on=true;document.body.classList.add("ln-drag");
      sec.getAnimations({subtree:true}).forEach((a)=>a.cancel());   /* строки ещё ехали на места — меряем уже стоящие */
      spots=[...sec.querySelectorAll(".ln-r[data-ln]")].filter((n)=>n.dataset.ln!==id&&!n.classList.contains("cont")).map((n)=>{const b=n.getBoundingClientRect();return b.top+b.height/2+scrollY});
      ghost=row.cloneNode(true);ghost.classList.add("ghost");ghost.style.cssText+=";width:"+box.width+"px;left:"+box.left+"px";document.body.appendChild(ghost)}
    ev.preventDefault();ghost.style.top=(ev.clientY-off)+"px";if(ev.clientY<70)scrollBy(0,-14);else if(ev.clientY>innerHeight-70)scrollBy(0,14);
    const mid=ev.clientY-off+box.height/2+scrollY,k=Math.max(c.run?1:0,spots.filter((m)=>m<mid).length);if(k===k0)return;k0=k;
    drop=lnDrop(c,id,k);const n=Object.assign(lnCalc({list:drop.list,now:c.now}),{lost:c.lost}),pos=lnGrab(),r=n.rows.find((x)=>x.x&&x.x.id===id);lnFill(sec,n);lnFlip(pos);
    {const z=sec.querySelector('.ln-r[data-ln="'+id+'"]');if(z)z.classList.add("hole")}ghost.querySelector(".ln-t").textContent=r?lnTm(r.from):"не влезет"},
  end=(ok)=>{document.removeEventListener("pointermove",move);document.removeEventListener("pointerup",up);document.removeEventListener("pointercancel",no);document.removeEventListener("keydown",key,true);
    if(!c)return;DL_DRAG.on=false;DL_DRAG.pend=false;document.body.classList.remove("ln-drag");ghost.remove();LN_UP=Date.now();if(ok&&drop&&drop.ids.join()!==lnOrder(c).join()||ok&&drop&&drop.at!=null)lnDropOk(drop,id);else render()},
  up=()=>end(true),no=()=>end(false),key=(ev)=>{if(ev.key==="Escape"){ev.stopPropagation();end(false)}};
  document.addEventListener("pointermove",move);document.addEventListener("pointerup",up);document.addEventListener("pointercancel",no);document.addEventListener("keydown",key,true)});
/* строки плавно едут на новые места */
const lnGrab=()=>{const m=new Map();document.querySelectorAll(".ln-lane [data-lk]").forEach((e)=>m.set(e.dataset.lk,e.getBoundingClientRect().top+scrollY));const a=document.activeElement;m.foc=!!a&&a.classList.contains("ln-add-in")&&!a.value;return m};
function lnFlip(old){if(old.foc){const i=document.querySelector(".ln-add-in");if(i)i.focus()}if(!old.size||matchMedia("(prefers-reduced-motion:reduce)").matches)return;
  document.querySelectorAll(".ln-lane [data-lk]").forEach((e)=>{const y=old.get(e.dataset.lk);if(y==null||!e.animate)return;const d=y-e.getBoundingClientRect().top-scrollY;if(Math.abs(d)>2&&Math.abs(d)<2000)e.animate([{transform:"translateY("+d+"px)"},{transform:"none"}],{duration:300,easing:"cubic-bezier(.2,.8,.2,1)"})})}

/* ---------- окно «Перестроить» ---------- */
function lnRebClose(){LN_DLG=null;const o=document.getElementById("lnreb");if(o)o.remove()}
function lnRebPaint(){const o=document.getElementById("lnreb");if(!LN_DLG||!S){if(o)o.remove();return}
  const d=LN_DLG,c=lnRebCalc(),need=c.all.reduce((a,x)=>a+x.min,0),by=lnLateBy(),last=c.rows[c.rows.length-1],v=el("div","ln-veil"),b=el("div","ln-dlg"),top=o&&[...o.querySelectorAll(".ln-mvl")].map((x)=>x.scrollTop);v.id="lnreb";b.setAttribute("role","dialog");b.setAttribute("aria-label","Перестроить день");
  const hd=el("header"),hh=el("div");hh.append(el("h2",null,"Перестроить с "+lnTm(c.now)),el("p",null,"До вечера "+icoMin(Math.max(0,c.end-c.now))+", дел на "+icoMin(need)+". Нажми на дело, чтобы передвинуть."));hd.appendChild(hh);
  if(by>=15){const z=el("div","ln-bed"),g=el("div","lv-sg");z.appendChild(el("small",null,"Вечер начать"));[[false,"в "+lnTm(lnEnd())],[true,by===60?"на час позже":"в "+lnTm(lnEnd()+by)]].forEach(([k,l])=>{const x=button(d.late===k?"on":null,l);x.setAttribute("aria-pressed",d.late===k?"true":"false");x.onclick=lnDo(()=>lnRebLate(k));g.appendChild(x)});z.appendChild(g);hd.appendChild(z)}
  const two=el("div","ln-two"),mv=(x,at,lock)=>{const r=button("ln-mv"+(x.t.type==="работа"?" work":"")+(at?"":" tom")+(lock?" lock":""));if(at)r.appendChild(el("time",null,at));const n=el("b");if(x.star)n.appendChild(icoEl("starF",13,"ln-st"));n.appendChild(document.createTextNode(x.t.name));r.append(el("i"),n,el("small",null,icoMin(x.min)));
      r.insertAdjacentHTML("beforeend",ico(at?"toRight":"toLeft",16));r.dataset.ln=x.id;r.title=lock?(x.id===c.run?"Идёт сейчас":"Стоит на своём месте"):at?(x.core?"Пропустить сегодня":"На завтра"):"Вернуть в сегодня";if(!lock)r.onclick=lnDo(()=>lnRebFlip(x.id));else r.disabled=true;return r},
    col=(t,n,l)=>{const s=el("section"),h=el("h3",null,t),z=el("div","ln-mvl");h.appendChild(el("span",null,n));z.append(...l);s.append(h,z);two.appendChild(s)};
  col("Сегодня",last?"до "+lnTm(last.to):"пусто",c.rows.map((r)=>mv(r.x,lnTm(r.from),r.x.fix!=null||r.cont||r.x.id===c.run)));col("На завтра",c.out.length?String(c.out.length):"пусто",c.out.map((x)=>mv(x,"",false)));
  const ft=el("footer"),ok=button("lv-b main","Принять"),no=button("lv-b","Отмена");ok.onclick=lnDo(()=>{lnRebOk();const z=document.getElementById("lnreb");if(z)z.remove()});no.onclick=lnDo(lnRebClose);ft.append(ok,no,el("span",null,d.note||(CAN_KEYS()?"Вернуть можно и потом: Cmd+Z":"Вернуть можно кнопкой на плашке после")));
  b.append(hd,two,ft);v.appendChild(b);v.onclick=(e)=>{e.stopPropagation();if(e.target===v)lnRebClose()};if(o)o.replaceWith(v);else document.body.appendChild(v);
  if(top)v.querySelectorAll(".ln-mvl").forEach((x,i)=>{x.scrollTop=top[i]||0});if(!o)ok.focus()}
document.addEventListener("keydown",(e)=>{if(e.key==="Escape"&&LN_DLG){e.stopPropagation();lnRebClose()}},true);
