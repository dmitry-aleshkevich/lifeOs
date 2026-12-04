/* ---------- финансы: документ bot-finance (пишет бот Finance после замера, формат — INTEGRATION.md п. 0.08).
   Главная — коротко: остаток, траты из плана и подписки на 3 дня вперёд, карманные траты. Итоги — всё, что есть.
   Суммы скрыты, пока не нажали «глаз»; выбор помнится на устройстве ---------- */
let FIN_DOC=null;
const FIN={show:read("lifeos.v4.finshow")===true};
const fmtN=(n)=>String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g," ");
const usd=(n)=>(n<0?"−$":"$")+fmtN(Math.abs(n));
const dm=(d)=>d.slice(8,10)+"."+d.slice(5,7);
const finSoon=(list,days)=>{const t=dayISO(),end=addDays(t,days);return(list||[]).filter((x)=>x&&x.day>=t&&x.day<=end).sort((a,b)=>a.day<b.day?-1:1)};
function finEye(b){const eye=el("button","eyeb",FIN.show?"🙈":"👁");eye.type="button";eye.title=FIN.show?"Скрыть суммы":"Показать суммы";eye.setAttribute("aria-label",eye.title);
  eye.onclick=(e)=>{e.stopPropagation();FIN.show=!FIN.show;try{localStorage.setItem("lifeos.v4.finshow",JSON.stringify(FIN.show))}catch{};render()};
  b.querySelector(".hb-h").appendChild(eye);onMenu(b,(x,y)=>popup(x,y,[[FIN.show?"Скрыть суммы":"Показать суммы",()=>eye.click()]]));return eye}
function finVeil(b,body,eye){body.classList.toggle("veil",!FIN.show);b.appendChild(body);
  if(!FIN.show){const o=el("button","fin-show","👁 Показать");o.type="button";o.onclick=(e)=>{e.stopPropagation();eye.click()};b.appendChild(o)}}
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
  if(!d){b.appendChild(el("div","fin-empty","Здесь будут остаток, траты на 3 дня вперёд, подписки и карманные траты — как только бот Finance начнёт присылать их после вечернего замера."));return b}
  const eye=finEye(b),body=el("div","fin fin-home");
  const left=el("div","fin-left"),tot=el("div","fin-tot");tot.append(el("small",null,"Остаток"),el("div","fin-big",usd(d.totalUsd||0)));
  if(d.deltaWeekUsd){const k=el("div","kd "+(d.deltaWeekUsd>=0?"kup":"kdn"),(d.deltaWeekUsd>=0?"↑ ":"↓ ")+usd(Math.abs(d.deltaWeekUsd)));k.appendChild(el("span",null," за неделю"));tot.appendChild(k)}
  left.append(tot,finList("Запланировано на 3 дня",finSoon(d.planned,3),"Ничего не запланировано"));
  const subs=finSoon(d.subs,3);if(subs.length)left.appendChild(finList("Подписки на 3 дня",subs,""));
  body.append(left,finPocket(d,14,140));finVeil(b,body,eye);return b}
/* Итоги: всё, что есть в таблице */
function finStatsBox(){
  const d=FIN_DOC,b=hBox("Финансы",d&&d.day?"замер "+dm(d.day):"нет данных","hfin st4-fin");
  if(!d){b.appendChild(el("div","fin-empty","Данные появятся, когда бот Finance начнёт присылать их после замера."));return b}
  const eye=finEye(b),body=el("div","fin");
  const ks=el("div","fin-k");
  [["Остаток",usd(d.totalUsd||0),d.taxReserveUsd>0?"свободно после налога "+usd((d.totalUsd||0)-d.taxReserveUsd):(d.deltaWeekUsd?(d.deltaWeekUsd>=0?"↑ ":"↓ ")+usd(Math.abs(d.deltaWeekUsd))+" за неделю":"")],
   ["Хватит на",d.runwayMonths?"~"+d.runwayMonths+" мес.":"—","при тратах как сейчас"],
   ["Траты за месяц",d.monthSpentUsd!=null?usd(d.monthSpentUsd):"—",d.monthPlanUsd?"план "+usd(d.monthPlanUsd)+" · "+Math.round(d.monthSpentUsd/d.monthPlanUsd*100)+"%":""],
   ["Доход за месяц",d.monthIncomeUsd!=null?usd(d.monthIncomeUsd):"—",d.incomeNote||""],
   ...(d.taxReserveUsd>0?[["Отложено на налог",usd(d.taxReserveUsd),"не тратить, бот: /tax"]]:[]),
   ["Подписки в месяц",d.subsMonthUsd!=null?usd(d.subsMonthUsd):"—",(d.subs||[]).length?(d.subs.length+" списаний"):""]]
    .forEach(([a,v,c])=>{const x=el("div");x.append(el("small",null,a),el("b",null,v),el("em",null,c));ks.appendChild(x)});
  body.appendChild(ks);
  const row=el("div","fin-row");row.appendChild(finPocket(d,30,170));
  const side=el("div","fin-side");side.appendChild(el("h5",null,"Счета"));
  (d.accounts||[]).forEach((a)=>{const r=el("div","acc");r.append(el("span",null,a.name),el("b",null,a.amount),el("em",null,a.usd!=null?usd(a.usd):""));side.appendChild(r)});
  row.appendChild(side);body.appendChild(row);
  const lists=el("div","fin-3");
  lists.append(finList("Запланированные траты",finSoon(d.planned,30),"Ничего не запланировано"),finList("Подписки",finSoon(d.subs,31),"В ближайший месяц списаний нет"),
    finList("Доходы",(d.income||[]).slice(-6).reverse(),"Пока нет"));
  body.appendChild(lists);finVeil(b,body,eye);return b}
async function finInit(){
  try{const db=await window.claude?.use("db");if(!db)return;
    db.collection().doc("bot-finance").onSnapshot((snap)=>{if(snap&&snap.exists){FIN_DOC=snap.data();if(UI.view==="home"||UI.view==="stats")render()}})}catch{}}
if(window.claude)setTimeout(finInit,0);
