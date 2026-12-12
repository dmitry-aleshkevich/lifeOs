/* ---------- 12.12 (OPEN п. 64) · недостающие виды виджетов: переключатель в шапке, размер плитки не меняется ----------
   Тройка: все / дела / работа. Курение: сегодня / неделя. Финансы: обзор / траты / график. Выбор помнится в S.home.vw. */

/* Тройка: дела или работа — своя тройка и сделанное сегодня в этом разделе */
{const prev=HW.pk.make;HW.pk.make=(w)=>{const v=hbV("pk","all");let b;
  if(v==="all")b=prev(w);
  else{b=hPicks(v);const day=dayISO(),done=S.tasks.filter((t)=>t.type===v&&t.done&&!t.tpl&&!t.routine&&t.doneAt&&dayOf(t.doneAt)===day).sort((a,c)=>c.doneAt-a.doneAt);
    const f=el("div","pk-done");f.appendChild(el("small",null,done.length?"Сделано сегодня · "+done.length:"Сегодня пока ничего не сделано"));
    done.slice(0,4).forEach((t)=>{const r=el("div","pkd-r"+(t.type==="работа"?" work":""));r.append(el("i"),el("span",null,t.name),el("small",null,clock(t.doneAt)));f.appendChild(r)});
    b.appendChild(f)}
  b.dataset.v=v;hbVar(b,v,[["all","star","Тройка: всё"],["дела","dela","Тройка: дела"],["работа","work","Тройка: работа"]],hbSet("pk"));return b}}

/* Курение: «сегодня» — кольцо и отметки; «неделя» — 7 дней крупно: кольцо дня, число сигарет, серия чистых дней */
function hSmokeWeek(p){const day=dayISO(),b=hBox("🚭 Курение","неделя","hsmoke sm-week"),g=el("div","smw-g");
  for(let i=6;i>=0;i--){const dd=addDays(day,-i),c=el("div","smw-d"+(i?"":" today")),n=smN(p,dd);
    c.append(el("small",null,WD2[fromISO(dd).getDay()]),smRing(smStates(p,dd),22),el("b",null,String(n)));c.title=dm(dd)+" · "+n;g.appendChild(c)}
  b.appendChild(g);const ft=el("div","smw-ft");ft.insertAdjacentHTML("beforeend",ico("flame",14));ft.appendChild(el("span",null,"чистых дней подряд: "+smStreak(p)));b.appendChild(ft);
  b.onclick=()=>{if(!UI.homeEdit)progOpen(p)};return b}
{const prev=HW.smoke.make;HW.smoke.make=(w)=>{const v=hbV("smoke","today"),p=smokeOf(),b=v==="week"&&p?hSmokeWeek(p):prev(w);
  if(p)hbVar(b,v,[["today","cig","Сегодня"],["week","cal","Неделя"]],hbSet("smoke"));return b}}

/* Финансы: «траты» — ближайшие траты, подписки и доходы на 2 недели; «график» — только карманные траты, крупно */
function hFinSpend(d){const b=hBox("Финансы","2 недели","hfin hfin-sp"),eye=finEye(b),body=el("div","fin fsp"),ev=finEvents(d,14);
  if(!ev.length)body.appendChild(el("div","fin-empty","В ближайшие 2 недели списаний и трат нет"));
  ev.slice(0,8).forEach((x)=>{const r=el("div","fsp-r "+x.k);r.append(el("span",null,dm(x.day)),el("b",null,x.name||"—"),el("small",null,FIN_TAG[x.k][0].toLowerCase()),el("em",null,typeof x.amount==="number"?usd(x.amount):(x.amount||"")));body.appendChild(r)});
  if(ev.length>8)body.appendChild(el("small","hb-more","ещё "+(ev.length-8)));
  finVeil(b,body,eye);b.onclick=()=>{if(!UI.homeEdit){UI.view="stats";render()}};return b}
function hFinChart(d){const b=hBox("Финансы",d.day?"замер "+dm(d.day):"","hfin hfin-ch"),eye=finEye(b),body=el("div","fin fch");
  body.appendChild(finPocket(d,30,120));finVeil(b,body,eye);return b}
{const prev=HW.fin.make;HW.fin.make=(w)=>{const v=hbV("fin","home"),d=FIN_DOC,b=!d||v==="home"?prev(w):v==="spend"?hFinSpend(d):hFinChart(d);
  if(d)hbVar(b,v,[["home","wallet","Обзор"],["spend","list","Траты"],["chart","stats","График"]],hbSet("fin"));return b}}
