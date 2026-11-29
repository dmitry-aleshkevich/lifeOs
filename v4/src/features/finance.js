/* ---------- финансы на Главной: документ bot-finance (пишет бот Finance после замера, формат — INTEGRATION.md п. 0.08).
   Пока документа нет — блок объясняет, что данные появятся. Суммы скрыты, пока не нажали «глаз»; выбор помнится на устройстве ---------- */
let FIN_DOC=null;
const FIN={show:read("lifeos.v4.finshow")===true};
const fmtN=(n)=>String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g," ");
const usd=(n)=>"$"+fmtN(n);
function finBox(){
  const b=hBox("Финансы",FIN_DOC&&FIN_DOC.day?"замер "+FIN_DOC.day.slice(8,10)+"."+FIN_DOC.day.slice(5,7):"","hfin");
  const eye=el("button","eyeb",FIN.show?"🙈":"👁");eye.type="button";eye.title=FIN.show?"Скрыть суммы":"Показать суммы";eye.setAttribute("aria-label",eye.title);
  eye.onclick=(e)=>{e.stopPropagation();FIN.show=!FIN.show;try{localStorage.setItem("lifeos.v4.finshow",JSON.stringify(FIN.show))}catch{};render()};
  b.querySelector(".hb-h").appendChild(eye);
  onMenu(b,(x,y)=>popup(x,y,[[FIN.show?"Скрыть суммы":"Показать суммы",()=>eye.click()]]));
  const d=FIN_DOC;
  if(!d){b.appendChild(el("div","fin-empty","Здесь будут остатки, траты по дням и ближайшие подписки — как только бот Finance начнёт присылать их после вечернего замера."));return b}
  const body=el("div","fin"+(FIN.show?"":" veil"));
  const top=el("div","fin-top"),tot=el("div","fin-tot");tot.append(el("small",null,"На счетах"),el("div","fin-big",usd(d.totalUsd||0)));
  if(d.deltaWeekUsd){const k=el("div","kd "+(d.deltaWeekUsd>=0?"kup":"kdn"),(d.deltaWeekUsd>=0?"↑ ":"↓ ")+usd(Math.abs(d.deltaWeekUsd)));k.appendChild(el("span",null," за неделю"));tot.appendChild(k)}
  top.appendChild(tot);
  const ks=el("div","fin-k");[["Хватит на",d.runwayMonths?"~"+d.runwayMonths+" мес.":"—","при тратах как сейчас"],["Траты за месяц",d.monthSpentUsd!=null?usd(d.monthSpentUsd):"—",d.monthPlanUsd?"план "+usd(d.monthPlanUsd):""],["Доход за месяц",d.monthIncomeUsd!=null?usd(d.monthIncomeUsd):"—",d.incomeNote||""]]
    .forEach(([a,v,c])=>{const x=el("div");x.append(el("small",null,a),el("b",null,v),el("em",null,c));ks.appendChild(x)});top.appendChild(ks);body.appendChild(top);
  const row=el("div","fin-row"),ch=el("div","fin-ch");
  const pk=(d.pocket||[]).slice(-14);
  ch.appendChild(el("h5",null,"Карманные траты по дням, тыс. ₫"));
  if(pk.length>1){const vals=pk.map((p)=>p.vnd/1000),avg=vals.reduce((a,x)=>a+x,0)/vals.length,lim=d.limitVnd?d.limitVnd/1000:0;
    const lines=[{v:avg,color:"var(--muted)",label:"в среднем "+Math.round(avg)+"к"}];if(lim)lines.push({v:lim,color:"var(--danger)",label:"лимит "+Math.round(lim)+"к"});
    ch.appendChild(lineChart([{vals,color:"var(--accent)"}],{h:120,lines,labels:pk.map((p,i)=>i%2&&i!==pk.length-1?"":p.day.slice(8,10)),dots:(v)=>lim&&v>lim?"var(--danger)":null}))}
  else ch.appendChild(el("div","fin-empty","График появится после нескольких замеров."));
  row.appendChild(ch);
  const side=el("div","fin-side");side.appendChild(el("h5",null,"Счета"));
  (d.accounts||[]).forEach((a)=>{const r=el("div","acc");r.append(el("span",null,a.name),el("b",null,a.amount),el("em",null,a.usd!=null?usd(a.usd):""));side.appendChild(r)});
  if((d.subs||[]).length){side.appendChild(el("h5",null,"Скоро спишется"));d.subs.slice(0,3).forEach((s)=>{const r=el("div","sub");r.append(el("span",null,s.day.slice(8,10)+"."+s.day.slice(5,7)),el("b",null,s.name),el("em",null,s.amount));side.appendChild(r)})}
  row.appendChild(side);body.appendChild(row);b.appendChild(body);
  if(!FIN.show){const o=el("button","fin-show","👁 Показать");o.type="button";o.onclick=(e)=>{e.stopPropagation();eye.click()};b.appendChild(o)}
  return b}
async function finInit(){
  try{const db=await window.claude?.use("db");if(!db)return;
    db.collection().doc("bot-finance").onSnapshot((snap)=>{if(snap&&snap.exists){FIN_DOC=snap.data();if(UI.view==="home")render()}})}catch{}}
if(window.claude)setTimeout(finInit,0);
