/* ---------- финансы: документ bot-finance (пишет бот Finance после замера, формат — INTEGRATION.md п. 0.08).
   Главная — коротко: остаток, траты из плана и подписки на 3 дня вперёд, карманные траты. Итоги — всё, что есть.
   Суммы скрыты, пока не нажали «глаз»; выбор помнится на устройстве ---------- */
let FIN_DOC=null;
const FIN={show:read("lifeos.v4.finshow")===true};
const fmtN=(n)=>String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g," ");
const usd=(n)=>(n<0?"−$":"$")+fmtN(Math.abs(n));
const dm=(d)=>d.slice(8,10)+"."+d.slice(5,7);
const finSoon=(list,days)=>{const t=dayISO(),end=addDays(t,days);return(list||[]).filter((x)=>x&&x.day>=t&&x.day<=end).sort((a,b)=>a.day<b.day?-1:1)};
function finEye(b){const eye=button("eyeb");eye.innerHTML=ico(FIN.show?"eyeOff":"eye",16);eye.title=FIN.show?"Скрыть суммы":"Показать суммы";eye.setAttribute("aria-label",eye.title);
  eye.onclick=(e)=>{e.stopPropagation();FIN.show=!FIN.show;write("lifeos.v4.finshow",FIN.show);render()};
  b.querySelector(".hb-h").appendChild(eye);onMenu(b,(x,y)=>popup(x,y,[[FIN.show?"Скрыть суммы":"Показать суммы",()=>eye.click()]]));return eye}
function finVeil(b,body,eye){body.classList.toggle("veil",!FIN.show);b.appendChild(body);
  if(!FIN.show){const o=icoLabel(button("fin-show"),"👁 Показать");o.onclick=(e)=>{e.stopPropagation();eye.click()};b.appendChild(o)}}
/* карманные траты: линия, среднее, лимит; выше лимита — красные точки */
function finPocket(d,n,h){const pk=(d.pocket||[]).slice(-n),w=el("div","fin-ch");
  w.appendChild(el("h5",null,"Карманные траты по дням, тыс. ₫"));
  if(pk.length<2){w.appendChild(el("div","fin-empty","График появится после нескольких замеров."));return w}
  const vals=pk.map((p)=>p.vnd/1000),avg=vals.reduce((a,x)=>a+x,0)/vals.length,lim=d.limitVnd?d.limitVnd/1000:0;
  const lines=[{v:avg,color:"var(--muted)",label:"в среднем "+Math.round(avg)+"к"}];if(lim)lines.push({v:lim,color:"var(--danger)",label:"лимит "+Math.round(lim)+"к"});
  const step=Math.ceil(pk.length/8);
  w.appendChild(lineChart([{vals,color:"var(--accent)"}],{h,lines,labels:pk.map((p,i)=>i%step&&i!==pk.length-1?"":p.day.slice(8,10)),dots:(v)=>lim&&v>lim?"var(--danger)":null}));return w}
function finList(title,items,empty){const w=el("div","fin-list");w.appendChild(el("h5",null,title));
  if(!items.length){w.appendChild(el("div","fin-empty",empty));return w}
  items.forEach((x)=>{const r=el("div","sub");r.append(el("span",null,dm(x.day)),el("b",null,x.name||x.note||""),el("em",null,x.amount));w.appendChild(r)});return w}
/* Главная */
function finBox(){
  const d=FIN_DOC,b=hBox("Финансы",d&&d.day?"замер "+dm(d.day):"","hfin");
  if(!d){b.appendChild(el("div","fin-empty","Ждём первый замер от бота Finance: остаток, ближайшие траты и график."));return b}
  const eye=finEye(b),body=el("div","fin fin-home");
  const left=el("div","fin-left"),tot=el("div","fin-tot");tot.append(el("small",null,"Остаток"),el("div","fin-big",usd(d.totalUsd||0)));
  if(d.deltaWeekUsd){const k=el("div","kd "+(d.deltaWeekUsd>=0?"kup":"kdn"),(d.deltaWeekUsd>=0?"↑ ":"↓ ")+usd(Math.abs(d.deltaWeekUsd)));k.appendChild(el("span",null," за неделю"));tot.appendChild(k)}
  left.append(tot,finList("Запланировано на 3 дня",finSoon(d.planned,3),"Ничего не запланировано"));
  const subs=finSoon(d.subs,3);if(subs.length)left.appendChild(finList("Подписки на 3 дня",subs,""));
  body.append(left,finPocket(d,14,140));finVeil(b,body,eye);return b}
/* Итоги → «Месяц вперёд»: траты из плана, подписки и доходы по дням — список (как таблица) или календарь на 5 недель; выбор помнится */
const FINV={mode:read("lifeos.v4.finmode")==="cal"?"cal":"list"};
const FIN_WD=["вс","пн","вт","ср","чт","пт","сб"],FIN_TAG={pl:["Трата","pl"],sub:["Подписка","sub"],in:["Доход","in"]};
function finEvents(d,days){const t=dayISO(),end=addDays(t,days),ev=[];
  finSoon(d.planned,days).forEach((x)=>ev.push({day:x.day,k:"pl",name:x.name||x.note||"",amount:x.amount}));
  finSoon(d.subs,days).forEach((x)=>ev.push({day:x.day,k:"sub",name:x.name||x.note||"",amount:x.amount}));
  (d.income||[]).filter((x)=>x&&x.day>=t&&x.day<=end).forEach((x)=>ev.push({day:x.day,k:"in",name:x.name||x.note||"Доход",amount:x.amount}));
  return ev.sort((a,b)=>a.day<b.day?-1:a.day>b.day?1:0)}
function finRel(day){const n=daysSince(dayISO(),day);return n===0?"сегодня":n===1?"завтра":"через "+n+" "+stuckWord(n)}
function finMonth(d){
  const w=el("div","fin-mo"),h=el("div","fin-mh");h.appendChild(el("h5",null,"Месяц вперёд"));
  const tg=el("div","fin-tg");[["list","Список по дням"],["cal","Календарь"]].forEach(([k,t])=>{const b=button("chipb"+(FINV.mode===k?" on":""),t);b.dataset.fm=k;b.onclick=()=>{FINV.mode=k;write("lifeos.v4.finmode",k);render()};tg.appendChild(b)});
  h.appendChild(tg);w.appendChild(h);
  const ev=finEvents(d,35),t=dayISO();
  if(FINV.mode==="list"){
    if(!ev.length){w.appendChild(el("div","fin-empty","В ближайший месяц списаний и трат нет"));return w}
    const L=el("div","fin-tbl");let prev="";
    ev.forEach((x)=>{const r=el("div","fmr"+(x.day===t?" today":""));const dt=el("div","fd");
      if(x.day!==prev){dt.append(el("b",null,dm(x.day)),el("small",null,FIN_WD[fromISO(x.day).getDay()]+" · "+finRel(x.day)))}prev=x.day;
      const nm=el("div","fn2");nm.append(el("span","ftag "+FIN_TAG[x.k][1],FIN_TAG[x.k][0]),document.createTextNode(x.name));
      r.append(dt,nm,el("em","fa"+(x.k==="in"?" in":""),(x.k==="in"?"+":"")+(x.amount||"")));L.appendChild(r)});
    w.appendChild(L);return w}
  const g=el("div","fin-cal");FIN_WD.slice(1).concat(FIN_WD[0]).forEach((n)=>g.appendChild(el("div","fch",n)));
  const m0=mondayOf(t);
  for(let i=0;i<35;i++){const day=addDays(m0,i),c=el("div","fcd"+(day<t?" past":"")+(day===t?" today":""));
    c.appendChild(el("span","fcn",String(+day.slice(8,10))+(i===0||day.slice(8,10)==="01"?" "+["янв","фев","мар","апр","мая","июн","июл","авг","сен","окт","ноя","дек"][+day.slice(5,7)-1]:"")));
    ev.filter((x)=>x.day===day).forEach((x)=>{const ch=el("div","fcc "+FIN_TAG[x.k][1]);ch.textContent=x.name+(x.amount?" · "+x.amount:"");ch.title=x.name+" "+(x.amount||"");c.appendChild(ch)});
    g.appendChild(c)}
  w.appendChild(g);return w}
/* Итоги: всё, что есть в таблице */
function finStatsBox(){
  const d=FIN_DOC,b=hBox("Финансы",d&&d.day?"замер "+dm(d.day):"нет данных","hfin st4-fin");
  if(!d){b.appendChild(el("div","fin-empty","Данные появятся, когда бот Finance начнёт присылать их после замера."));return b}
  const eye=finEye(b),body=el("div","fin");
  const ks=el("div","fin-k");
  [["Остаток",usd(d.totalUsd||0),d.taxReserveUsd>0?"без налога (отложено "+usd(d.taxReserveUsd)+")":(d.deltaWeekUsd?(d.deltaWeekUsd>=0?"↑ ":"↓ ")+usd(Math.abs(d.deltaWeekUsd))+" за неделю":"")],
   ["Хватит на",d.runwayMonths?"~"+d.runwayMonths+" мес.":"—","при тратах как сейчас"],
   ["Траты за месяц",d.monthSpentUsd!=null?usd(d.monthSpentUsd):"—",d.monthPlanUsd?"план "+usd(d.monthPlanUsd)+" · "+Math.round(d.monthSpentUsd/d.monthPlanUsd*100)+"%":""],
   ["Доход за месяц",d.monthIncomeUsd!=null?usd(d.monthIncomeUsd):"—",d.incomeNote||""],
   ...(d.taxReserveUsd>0?[["Отложено на налог",usd(d.taxReserveUsd),"уже вычтено из остатка, бот: /tax"]]:[]),
   ["Подписки в месяц",d.subsMonthUsd!=null?usd(d.subsMonthUsd):"—",(d.subs||[]).length?(d.subs.length+" списаний"):""]]
    .forEach(([a,v,c])=>{const x=el("div");x.append(el("small",null,a),el("b",null,v),el("em",null,c));ks.appendChild(x)});
  body.appendChild(ks);
  const row=el("div","fin-row");row.appendChild(finPocket(d,30,170));
  const side=el("div","fin-side");side.appendChild(el("h5",null,"Счета"));
  (d.accounts||[]).forEach((a)=>{const r=el("div","acc");r.append(el("span",null,a.name),el("b",null,a.amount),el("em",null,a.usd!=null?usd(a.usd):""));side.appendChild(r)});
  row.appendChild(side);body.appendChild(row);
  body.appendChild(finMonth(d));
  const lists=el("div","fin-3");
  lists.append(finList("Последние доходы",(d.income||[]).slice(-6).reverse(),"Пока нет"));
  body.appendChild(lists);finVeil(b,body,eye);return b}
async function finInit(){
  try{const db=await window.claude?.use("db");if(!db)return;
    db.collection().doc("bot-finance").onSnapshot((snap)=>{if(snap&&snap.exists){FIN_DOC=snap.data();if(UI.view==="home"||UI.view==="stats")render()}})}catch{}}
if(window.claude)setTimeout(finInit,0);
