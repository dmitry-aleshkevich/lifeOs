/* ---------- 12.12 (OPEN п. 64) · недостающие виды виджетов: переключатель в шапке, размер плитки не меняется ----------
   Тройка: все / дела / работа. «Не курю»: сегодня / неделя. Финансы: обзор / траты / график. Выбор помнится в S.home.vw. */

/* Тройка: всё, дела или работа — своя тройка, внизу — что уже сделано сегодня (любые задачи этого раздела) */
function pkDone(v){const day=dayISO(),done=S.tasks.filter((t)=>(v==="all"||t.type===v)&&t.done&&!t.tpl&&!t.routine&&t.doneAt&&dayOf(t.doneAt)===day).sort((a,c)=>c.doneAt-a.doneAt);
  const f=el("div","pk-done");f.appendChild(el("small",null,done.length?"Сделано сегодня · "+done.length:"Сегодня пока ничего не сделано"));
  done.slice(0,4).forEach((t)=>{const r=el("div","pkd-r"+(t.type==="работа"?" work":""));r.append(el("i"),el("span",null,t.name),el("small",null,clock(t.doneAt)));f.appendChild(r)});return f}
function hwPk(){const v=hbV("pk","all"),b=hPicks(v);b.appendChild(pkDone(v));
  b.dataset.v=v;hbVar(b,v,[["all","star","Тройка: всё"],["дела","dela","Тройка: дела"],["работа","work","Тройка: работа"]],hbSet("pk"));return b}

/* «Не курю»: «сегодня» — счёт и кнопки; «неделя» — 7 дней плитками, под ними итог и ближайшая отметка пути */
function hSmokeWeek(p){const day=dayISO(),d=smD(p),b=hBox("🚭 Не курю","неделя","hsmoke sm-week"),s=skNow(d,NOW());
  b.appendChild(smDays(p,[6,5,4,3,2,1,0].map((i)=>addDays(day,-i))));
  const f=el("div","smw-ft"+(s.on?"":" wait"));f.append(el("b",null,s.on?skRun(s.run)+" без сигарет":"Готов бросить?"));if(!s.on)f.appendChild(el("span",null,s.best>=36e5?"Лучший срок: "+skRun(s.best):"Счёт пойдёт с кнопки"));if(s.on&&s.way.next)f.appendChild(el("span",null,skGoal(s.way.next,NOW())));if(s.saved)f.appendChild(el("span",null,"Не выкурено "+s.saved));b.appendChild(f);
  b.onclick=()=>{if(!UI.homeEdit)progOpen(p)};return b}
function hwSmoke(w){const v=hbV("smoke","today"),p=smokeOf(),b=v==="week"&&p?hSmokeWeek(p):hSmoke(w);
  if(p)hbVar(b,v,[["today","cig","Сегодня"],["week","cal","Неделя"]],hbSet("smoke"));return b}

/* Финансы: «траты» — ближайшие траты, подписки и доходы на 2 недели; «график» — только карманные траты, крупно */
function hFinSpend(d){const b=hBox("Финансы","2 недели","hfin hfin-sp"),eye=finEye(b),body=el("div","fin fsp"),ev=finEvents(d,14);
  if(!ev.length)body.appendChild(el("div","fin-empty","В ближайшие 2 недели списаний и трат нет"));
  ev.slice(0,8).forEach((x)=>{const r=el("div","fsp-r "+x.k);r.append(el("span",null,dm(x.day)),el("b",null,x.name||"—"),el("small",null,FIN_TAG[x.k][0].toLowerCase()),el("em",null,typeof x.amount==="number"?usd(x.amount):(x.amount||"")));body.appendChild(r)});
  if(ev.length>8)body.appendChild(el("small","hb-more","ещё "+(ev.length-8)));
  finVeil(b,body,eye);b.onclick=()=>{if(!UI.homeEdit){UI.view="stats";render()}};return b}
function hFinChart(d){const b=hBox("Финансы",d.day?"замер "+dm(d.day):"","hfin hfin-ch"),eye=finEye(b),body=el("div","fin fch");
  body.appendChild(finPocket(d,30,120));finVeil(b,body,eye);return b}
function hwFin(){const v=hbV("fin","home"),d=FIN_DOC,b=!d||v==="home"?hwFinHome():v==="spend"?hFinSpend(d):hFinChart(d);
  if(d)hbVar(b,v,[["home","wallet","Обзор"],["spend","list","Траты"],["chart","stats","График"]],hbSet("fin"));return b}
