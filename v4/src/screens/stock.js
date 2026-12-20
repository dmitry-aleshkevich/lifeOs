/* ---------- 20.12 (OPEN п. 149) · «Дела» и «Работа» списком — запас: всё, что не сегодня ----------
   Сегодняшнее живёт один раз, в ленте на экране «День»; здесь от него одна строка-ссылка (на неё можно бросить дело — станет сегодняшним).
   Ниже группы: «Завтра», «По датам», «Без даты», «Жду». Бросок в группу меняет день, между карточками «По датам» — берёт дату соседа.
   Прежняя Главная («⋯» на «Дне») возвращает и прежний список. */
const ZP=[["tomorrow","Завтра"],["date","По датам"],["backlog","Без даты"],["wait","Жду"]];
const zpOpen=(k)=>GF["z:"+k]!==false,zpFold=(k)=>{GF["z:"+k]=!zpOpen(k);write("lifeos.v2b.gopen",GF);render()};
/* где лежит дело: «Жду» важнее даты; прошедшая дата — тоже «По датам», сверху и с меткой */
function zpWhere(t){const day=dayISO();if(waitOn(t))return "wait";if(dlOnDay(t,day))return "today";
  if(t.due?t.due===dlTom():t.where==="tomorrow")return "tomorrow";return t.due?"date":"backlog"}
const zpAll=(sys)=>S.tasks.filter((t)=>t.type===sys&&live(t)&&!t.done&&!t.habit);
const zpWhen=(t,k)=>k==="date"?(t.due.slice(0,7)===dayISO().slice(0,7)||t.due>dayISO()&&daysSince(dayISO(),t.due)<7?WD2[fromISO(t.due).getDay()]+" "+(+t.due.slice(8)):+t.due.slice(8)+" "+MON3[+t.due.slice(5,7)-1]):k==="tomorrow"?t.at||"":"";
function zpRender(host){const sys=UI.sys,all=zpAll(sys),w=el("div","zp"),td=all.filter((t)=>zpWhere(t)==="today");w.appendChild(qaBox("top"));
  {const b=button("ghead zp-day"),m=td.reduce((a,t)=>a+lnLen(t),0);b.dataset.where="today";b.append(icoTxt(el("b"),"sun","Сегодня",17),el("span",null,td.length?td.length+" "+plRu(td.length,["дело","дела","дел"])+" · "+icoMin(m):"пусто"),icoTxt(el("em"),"toRight","в ленте дня",15));
    b.title="Открыть ленту дня. Сюда можно бросить дело — станет сегодняшним";b.onclick=()=>{if(swallow)return;UI.view="home";UI.open=null;render()};w.appendChild(b)}
  let n=0;ZP.forEach(([k,label])=>{const l=all.filter((t)=>zpWhere(t)===k);n+=l.length;if(!l.length&&k==="date")return;
    if(k==="date")l.sort((a,b)=>a.due<b.due?-1:a.due>b.due?1:0);else if(k==="tomorrow")l.sort((a,b)=>(a.at?feedMin(a.at):1e4)-(b.at?feedMin(b.at):1e4));
    const h=el("div","ghead fold"),op=zpOpen(k),lb=el("span",null);if(k!=="date")h.dataset.where=k;h.dataset.zp=k;h.dataset.open=op?"1":"0";
    lb.append(el("span","gt",op?"▾":"▸"),document.createTextNode(label));h.append(lb,ghSum(l));h.onclick=()=>{if(!swallow)zpFold(k)};w.appendChild(h);if(!op)return;
    const f=el("div","feed");l.forEach((t)=>{const r=el("div","frow"),tx=zpWhen(t,k),tl=el("span","ftime"+(t.due&&t.due<dayISO()?" past":""),tx),b=el("div","fbody");if(t.due)tl.title=WDF[fromISO(t.due).getDay()]+", "+(+t.due.slice(8))+" "+MONN[+t.due.slice(5,7)-1];rowWithKids(b,t,{hideDone:true});r.append(tl,b);f.appendChild(r)});w.appendChild(f)});
  if(!n)w.appendChild(el("div","empty","Запас пуст: всё, что есть, уже в ленте дня."));
  host.appendChild(w)}
/* бросили карточку: t — что, o — рядом с чем, w — на какую группу */
function zpDrop(t,o,after,head,w){const k=head?w:o?zpWhere(o):zpWhere(t),to={today:dayISO(),tomorrow:dlTom(),backlog:"none",wait:"wait"}[k]||o&&o.due;
  t.link="";t.rel="";if(to&&(k!==zpWhere(t)||k==="date"&&t.due!==o.due))lvOut(t,to);
  S.tasks=S.tasks.filter((x)=>x!==t);const i=o?S.tasks.indexOf(o)+(after?1:0):S.tasks.findIndex((x)=>x.type===t.type&&!x.link&&!x.done&&zpWhere(x)===k);S.tasks.splice(i<0?S.tasks.length:i,0,t)}
/* новое дело из поля: без дня остаётся в запасе, со временем или сразу запущенное — сегодняшнее */
const zpNew=(q,start)=>{const now=start||!!(q.at||q.till);return UI.sys==="дела"?{where:now?"today":"backlog",status:""}:{where:"",status:now?"todo":""}};
/* все сегодняшние дела со временем — в Google Календарь (раньше кнопка в шапке «Сегодня») */
async function gcalDay(){const l=dlTasks(dayISO()).filter((t)=>t.at&&!t.done);if(!l.length){note("Нет сегодняшних дел со временем");return}let n=0;for(const t of l){if(await toCalendar(t))n++;else break}if(n)note("В календаре: "+n)}
