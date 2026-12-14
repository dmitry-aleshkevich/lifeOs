/* ---------- 15.12 (OPEN п. 112, макеты mockups/home-v5.png и home-v6.png) · новая Главная ----------
   Верхний большой блок (место круга) — с переключателем «Сейчас / Круг»:
     «Сейчас» — задача, большой таймер, «Сделано» / «Позже», что дальше; «Круг» — круг дня (features/dial.js) с днём по порядку и полоской загрузки.
   Отдельные плитки «Сейчас» и «Дальше» в новой раскладке не нужны; пустые «Программы» и «Финансы» не показываются.
   Прежняя раскладка — в «Виджеты на Главной» → «Прежняя Главная» (помнит устройство, lifeos.v4.homelay). */
const HOME_NEW=()=>read("lifeos.v4.homelay")!=="old";
const HB_BANDS_NEW=[
  [3,[["dial",4],["pk",2]]],
  [2,[["hab",2],["smoke",2],["cal",2]]],
  [1,[["cnt",2],["days",2],["prog",2]]],
  [1,[["fin",6]]]];
const hbBands=()=>HOME_NEW()?HB_BANDS_NEW:HB_BANDS;
const HB_HIDE_EMPTY={prog:1,fin:1};
/* какой вид открыт: выбор руками помнится до конца дня; иначе до полудня, пока ничего не сделано и таймер не шёл, — «Круг», потом «Сейчас» */
function heroMode(){const v=read("lifeos.v4.hero")||{},day=dayISO();if(v.day===day&&(v.mode==="now"||v.mode==="dial"))return v.mode;
  const fresh=!S.tasks.some((t)=>(t.tm&&t.tm.run)||(t.done&&t.doneAt&&dayOf(t.doneAt)===day));
  return fresh&&new Date(NOW()).getHours()<12&&new Date(NOW()).getHours()>=4?"dial":"now"}
function heroSet(m){write("lifeos.v4.hero",{day:dayISO(),mode:m});render()}
function heroSeg(mode){const s=el("div","dl-seg hero-seg");[["now","Сейчас"],["dial","Круг"]].forEach(([k,l])=>{const b=button("dl-sb"+(mode===k?" on":""),l);b.dataset.hero=k;
  b.onclick=(e)=>{e.stopPropagation();if(!UI.homeEdit&&mode!==k)heroSet(k)};s.appendChild(b)});return s}
/* data-tid не ставим: по нему приложение каждую секунду вписывает в элемент время таймера */
/* сегодняшнее по порядку: сначала со временем (опоздавшее — первым), потом без времени по важности */
function heroList(){const day=dayISO(),all=dlTasks(day).filter((t)=>!t.done&&!t.tpl&&!t.link&&!t.archived),
    tm=all.filter((t)=>hmOf(t.at)!=null).sort((a,b)=>dlM(hmOf(a.at))-dlM(hmOf(b.at))),nt=all.filter((t)=>hmOf(t.at)==null).sort((a,b)=>(isPick(b,day)-isPick(a,day))||prioW(b)-prioW(a));
  return {tm,nt,all:[...tm,...nt]}}
function heroCur(L){const live=S.tasks.find((x)=>x.tm&&x.tm.run&&!x.done)||S.tasks.filter((x)=>x.tm&&!x.tm.run&&!x.done&&x.tm.at&&NOW()-x.tm.at<12*36e5).sort((a,c)=>c.tm.at-a.tm.at)[0];
  return live||L.all[0]||null}
const heroHM=(m)=>pad2(Math.floor(((m%1440)+1440)%1440/60))+":"+pad2(((m%1440)+1440)%1440%60);
/* «Позже»: задача встаёт после следующей по времени; если следующей нет — на полчаса позже */
function heroLater(t){const L=heroList(),f=dlFrame(dayISO()),cur=hmOf(t.at),n=L.tm.find((x)=>x!==t&&(cur==null||dlM(hmOf(x.at))>=dlM(cur))&&dlM(hmOf(x.at))+(x.min||15)>f.now);
  pushUndo();if(t.tm&&t.tm.run)pauseT(t);t.at=heroHM(n?hmOf(n.at)+(n.min||15):Math.max(cur==null?0:dlM(cur),f.now)+30);if(t.aa)delete t.aa;
  logA("позже: "+nmq(t)+" → "+t.at);save();render();note("«"+t.name+"» — на "+t.at)}
function hwHero(w){const mode=heroMode();
  if(mode==="dial"){const b=hBox("День","","hdial dl-w hero hero-dial");b.querySelector(".hb-h").remove();const dv=dialView({hero:true});dv.querySelector(".dl-top").prepend(heroSeg(mode));
    b.appendChild(dv);requestAnimationFrame(()=>dlFit(b));return b}
  const b=hBox("Сейчас","","hero hero-now"),day=dayISO(),L=heroList(),t=heroCur(L),f=dlFrame(day);b.querySelector(".hb-h").remove();
  const top=el("div","hero-top");top.appendChild(heroSeg(mode));
  {const left=L.all.filter((x)=>x!==t||!(t&&t.done)),mn=left.reduce((a,x)=>a+(x.min||0),0);top.appendChild(el("span","hero-left",left.length?"осталось "+left.length+" "+plRu(left.length,["задача","задачи","задач"])+(mn?" · "+hmTxt(mn):""):""))}
  b.appendChild(top);
  if(!t){b.classList.add("idle");b.appendChild(el("b","hero-n","На сегодня всё"));b.appendChild(el("div","hero-sub","Задач на сегодня нет. Собери день в «Круге» или добавь задачу в Делах."));return b}
  const run=!!(t.tm&&t.tm.run),at=hmOf(t.at),late=at!=null&&!t.tm&&dlM(at)<f.now;b.classList.toggle("run",run);b.dataset.hid=t.id;
  const n=el("b","hero-n"+prioCls(t),t.name);n.title="Открыть задачу";n.onclick=(e)=>{if(UI.homeEdit)return;e.stopPropagation();hOpenTask(t)};b.appendChild(n);
  {const p=t.project&&(S.projects||[]).find((x)=>x.id===t.project),pk=isPick(t,day),bits=[];if(p)bits.push(p.name);if(pk)bits.push(t.pick.star?"главное на сегодня ★":"важное на сегодня ◆");
    const sb=el("div","hero-sub");if(p){const d=el("i");d.style.background="var(--pc-"+(p.color||"gray")+")";sb.appendChild(d)}sb.appendChild(document.createTextNode(bits.join(" · ")||(t.type==="работа"?"Работа":"Дела")));b.appendChild(sb)}
  const row=el("div","hero-tm"),pl=button("hero-play");pl.innerHTML=ico(run?"pause":"play",26);pl.title=run?"Пауза":"Запустить таймер";pl.setAttribute("aria-label",pl.title);
  pl.onclick=(e)=>{e.stopPropagation();if(UI.homeEdit)return;toggleT(t);render()};
  const tx=el("div","hero-tx"),big=el("b","hn-t",t.tm?dlTimerTxt(t):t.min?(t.min>=60?Math.floor(t.min/60)+":"+pad2(t.min%60)+":00":t.min+":00"):"—");if(run)big.dataset.ntid=t.id;
  tx.append(big,el("small",late?"late":"",at!=null?(late?"опоздание "+hmTxt(f.now-dlM(at))+" · ":"по плану ")+t.at+(t.min?"–"+heroHM(at+t.min):""):"без времени"));
  const acts=el("div","hero-acts"),ok=icoTxt(button("hero-b ok"),"check","Сделано",15),lt=button("hero-b later","→ Позже");
  ok.onclick=(e)=>{e.stopPropagation();if(!UI.homeEdit)complete(t)};lt.title="Поставить после следующей задачи";lt.onclick=(e)=>{e.stopPropagation();if(!UI.homeEdit)heroLater(t)};
  acts.append(ok,lt);row.append(pl,tx,acts);b.appendChild(row);
  const rest=L.all.filter((x)=>x!==t),nx=el("div","hero-nx");
  rest.slice(0,6).forEach((x)=>{const a=hmOf(x.at),lx=a!=null&&dlM(a)<f.now,r=el("div","hero-r"+(lx?" late":"")+prioCls(x));r.dataset.hid=x.id;
    r.append(el("span","hero-at",a!=null?x.at:"—"),el("b",null,(isPick(x,day)?(x.pick.star?"★ ":"◆ "):"")+x.name),el("small",null,lx?"опоздание "+hmTxt(f.now-dlM(a)):(x.min?hmTxt(x.min):"")+(a==null?" · без времени":"")));
    r.onclick=(e)=>{if(UI.homeEdit)return;e.stopPropagation();hOpenTask(x)};nx.appendChild(r)});
  if(rest.length>6)nx.appendChild(el("small","hero-more","ещё "+(rest.length-6)));
  if(rest.length)b.appendChild(nx);return b}
/* «Круг» в новом блоке: вместо «Важного», «Без времени» и трёх цифр — день по порядку и полоска загрузки */
function dlAgenda(s,f,stop){const day=f.day,all=dlTasks(day).filter((t)=>!t.tpl&&!t.link&&!t.archived),tm=all.filter((t)=>hmOf(t.at)!=null).sort((a,b)=>dlM(hmOf(a.at))-dlM(hmOf(b.at))),
    nt=all.filter((t)=>!t.done&&hmOf(t.at)==null).sort((a,b)=>prioW(b)-prioW(a)),un=UI.dlNt&&nt.length,MAX=7;
  let list=un?nt:tm.slice();while(!un&&list.length>MAX&&list[0].done)list.shift();
  const b=el("div","dl-ag"),h=el("div","dl-agh");h.appendChild(el("span",null,un?"Без времени":"День по порядку"));
  if(nt.length||un){const tg=button("dl-agt",un?"по порядку":"без времени · "+nt.length);tg.onclick=stop(()=>{UI.dlNt=!UI.dlNt;render()});h.appendChild(tg)}b.appendChild(h);
  if(!list.length)b.appendChild(el("div","dl-e","Со временем ничего нет"));
  list.slice(0,MAX).forEach((t)=>{const a=hmOf(t.at),late=f.today&&!t.done&&a!=null&&!(t.tm&&t.tm.run)&&dlM(a)<f.now,run=!!(t.tm&&t.tm.run),r=el("div","dl-ar"+(t.done?" done":"")+(late?" late":"")+(run?" run":"")+(t.type==="работа"?" work":"")+prioCls(t));r.dataset.aid=t.id;
    r.append(el("i"),el("span","dl-aa",a!=null?t.at:"—"),el("b",null,(isPick(t,day)?(t.pick.star?"★ ":"◆ "):"")+t.name),el("small",null,late?"опоздание":t.min?hmTxt(t.min):""));
    r.title="Открыть задачу";r.onclick=stop(()=>hOpenTask(t));b.appendChild(r)});
  if(list.length>MAX)b.appendChild(el("small","dl-miss","ещё "+(list.length-MAX)));s.appendChild(b)}
function dlLoad(s,f){const st=dlStats(f),tot=Math.max(st.win,st.nt,1),w=el("div","dl-load"),bar=el("div","dl-lb"),g=el("u"),r=el("s");
  g.style.width=(100*Math.min(st.win,st.nt)/tot).toFixed(1)+"%";r.style.width=(st.slack<0?100*(st.nt-st.win)/tot:0).toFixed(1)+"%";bar.append(g,r);
  const ln=el("div","dl-ln"),it=(l,v,c)=>{const x=el("span",c||null);x.append(document.createTextNode(l+" "),el("b",null,v));ln.appendChild(x)};
  it("свободно",hmTxt(st.win));it("без времени",hmTxt(st.nt));it(st.slack<0?"не влезает":"запас",hmTxt(Math.abs(st.slack)),st.slack<0?"neg":"pos");
  w.append(bar,ln);s.appendChild(w)}
/* привычки без ответа за вчера — одной строкой (в новой раскладке), если их две и больше */
function habitAskLine(cards){const em=cards.filter((c)=>c.classList.contains("empty"));if(!HOME_NEW()||em.length<2)return cards;
  const y=addDays(dayISO(),-1),hs=(S.habits||[]).filter((h)=>!h.auto&&!h.daily&&habitSince(h.id)&&habitApplies(h,y)&&!habitHit(h,y)&&!habitSkipped(h.id,y)&&!((S.habitAt||{})[y+"|"+h.id]));
  const c=el("div","qd-c habit empty yb yb-all"),t=el("div","qd-t");c.appendChild(icoEl("habits",18,"yb-i"));
  t.append(el("b",null,"Вчера: "+hs.map((h)=>h.name.toLowerCase()).join(", ")),el("small",null,"было?"));
  const btns=el("div","yb-b"),all=button("yb-yes","Все да"),one=button("yb-one","Отметить"),sk=icoBtn("","minusC","Не считать вчера",15);
  all.onclick=()=>{pushUndo();hs.forEach((h)=>setHabit(h.id,y,true));logA("отмечено за вчера: "+hs.length);save();render()};
  one.title="Открыть привычки и отметить по одной";one.onclick=()=>{UI.view="habits";render()};
  sk.onclick=()=>{pushUndo();hs.forEach((h)=>setSkip(h.id,y,true));save();render()};btns.append(all,one,sk);c.append(t,btns);
  return [c,...cards.filter((x)=>!x.classList.contains("empty"))]}
