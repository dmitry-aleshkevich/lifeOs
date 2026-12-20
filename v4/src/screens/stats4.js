/* ---------- Итоги (4.0): сверху аналитика «трёх дел», ниже прежние итоги недели ---------- */
function statsDays(n){return[...Array(n)].map((_,i)=>addDays(dayISO(),i-n+1))}
function statsDone(type,day){if(day===dayISO())return pickStats(type,day).done;return((((S.days||{})[day])||{})[PK_SYS[type]]||{}).done||0}
function kpi(label,val,sub,color){const b=el("div","kpi");const l=el("div","kl");const s=el("s");s.style.background="color-mix(in srgb,"+color+" 18%,transparent)";s.style.color=color;s.textContent="●";
  l.append(s,el("span",null,label));b.append(l,el("div","kv2",val));if(sub)b.appendChild(sub);return b}
function delta(now,prev,unit){const d=now-prev,k=el("div","kd "+(d>=0?"kup":"kdn"),(d>=0?"↑ ":"↓ ")+Math.abs(d)+(unit||""));k.title="к прошлой неделе";return k}
function renderStats4(v){ensureExtras();if(HOME_DAY()){stDay(v);return}
  const w=el("section","st4");
  const d14=statsDays(14),wk=d14.slice(7),pw=d14.slice(0,7);
  const great=(days,type)=>days.filter((d)=>statsDone(type,d)>=PICK_GOAL).length;
  const ms=(days)=>S.log.filter((e)=>days.includes(e.d)).reduce((a,e)=>a+e.ms,0);
  const k=el("div","kpis");
  k.append(kpi("Серия «не зря» · дела",pickStreak("дела")+" дн.",null,"var(--done)"),
    kpi("Серия «не зря» · работа",pickStreak("работа")+" дн.",null,"var(--work)"),
    kpi("Часы по таймерам",durShort(ms(wk))||"0",delta(Math.round(ms(wk)/36e5),Math.round(ms(pw)/36e5)," ч"),"#5fd0d8"),
    kpi("Отличных дней",String(great(wk,"дела")+great(wk,"работа")),delta(great(wk,"дела")+great(wk,"работа"),great(pw,"дела")+great(pw,"работа")),"#B9A3FF"));
  w.appendChild(k);
  const ch=el("div","st4-ch hbox"),h=el("div","hb-h");h.append(el("h3",null,"Важные дела по дням"),el("small",null,"14 дней · 3 в день — отлично"));ch.appendChild(h);
  ch.appendChild(lineChart([{vals:d14.map((d)=>statsDone("дела",d)),color:"var(--done)"},{vals:d14.map((d)=>statsDone("работа",d)),color:"var(--work)"}],
    {h:170,max:4.6,lines:[{v:3,color:"var(--muted)",label:"отлично"}],labels:d14.map((d,i)=>i%2&&i!==13?"":String(fromISO(d).getDate())),dots:(v)=>v>=PICK_GOAL?"var(--accent)":null}));
  const lg=el("div","st4-lg");[["дела","var(--done)","dela"],["работа","var(--work)","work"]].forEach(([n,c,ic])=>{const s=el("span"),i=el("i");i.style.background=c;s.title=n;s.append(i);s.insertAdjacentHTML("beforeend",ico(ic,15));s.appendChild(el("span","sr",n));lg.appendChild(s)});ch.appendChild(lg);
  const row=el("div","st4-row");row.append(ch,hWeek());w.appendChild(row);
  w.appendChild(finStatsBox());
  v.appendChild(w)}

/* ---------- 20.12 (OPEN п. 149) · «Итоги» с экраном «День»: всё сделанное, часы, привычки, деньги и плитки с прежней Главной ----------
   Считаются все дела, а не только «важные». Прошлые дни — ещё и из записи дня (S.days[день].dn=[дела, работа]): дело могли удалить.
   Плитки — та же доска (features/board.js), только свои полосы; карандаш в заголовке выбирает, какие показывать. */
const ST_BANDS=[[2,[["hab",4],["cal",2]]],[1,[["cnt",3],["prog",3]]]];
const stOk=(t)=>(t.type==="дела"||t.type==="работа")&&!t.routine&&!t.link&&!t.tplVer&&!t.habit&&!t.tpl;
const stList=(type,day)=>S.tasks.filter((t)=>t.type===type&&stOk(t)&&t.done&&t.doneAt&&dayOf(t.doneAt)===day);
const stDone=(type,day)=>Math.max(stList(type,day).length,((((S.days||{})[day]||{}).dn)||[0,0])[type==="дела"?0:1]||0);
const stHab=(days)=>{let p=0,h=0;days.forEach((d)=>(S.habits||[]).forEach((x)=>{if(habitApplies(x,d)){p++;if(habitHit(x,d))h++}}));return p?Math.round(h/p*100):0};
function stLog(days){const b=hBox("Что сделано","7 дней","st4-log"),g=el("div","stl"),td=dayISO();
  days.slice().reverse().forEach((d)=>{const l=[...stList("дела",d),...stList("работа",d)].sort((x,y)=>y.doneAt-x.doneAt);if(!l.length)return;
    const h=el("div","stl-d");h.append(el("b",null,d===td?"Сегодня":d===addDays(td,-1)?"Вчера":lnCap1(WDF[fromISO(d).getDay()])),el("small",null,String(l.length)));g.appendChild(h);
    l.forEach((t)=>{const r=button("stl-r"+(t.type==="работа"?" work":""));r.append(el("i"),el("span",null,t.name));if(isMain(t))r.appendChild(icoEl("starF",13,"ln-st"));r.title="Открыть задачу";r.onclick=lnDo(()=>hOpenTask(t));g.appendChild(r)})});
  if(!g.children.length)g.appendChild(el("p","muted","Здесь появится всё, что ты отметишь сделанным."));b.appendChild(g);return b}
function stDay(v){const w=el("section","st4 st5"),d14=statsDays(14),wk=d14.slice(7),pw=d14.slice(0,7),T=["дела","работа"],C=["var(--done)","var(--work)"];
  const all=(l)=>l.reduce((a,d)=>a+stDone(T[0],d)+stDone(T[1],d),0),main=(l)=>l.reduce((a,d)=>a+statsDone(T[0],d)+statsDone(T[1],d),0),ms=(l)=>S.log.filter((e)=>l.includes(e.d)).reduce((a,e)=>a+e.ms,0);
  const k=el("div","kpis");k.append(kpi("Сделано за 7 дней",String(all(wk)),delta(all(wk),all(pw)),C[0]),kpi("Часы по таймерам",durShort(ms(wk))||"0",delta(Math.round(ms(wk)/36e5),Math.round(ms(pw)/36e5)," ч"),"#5fd0d8"),
    kpi("Главные дела",String(main(wk)),delta(main(wk),main(pw)),"var(--accent)"),kpi("Привычки",stHab(wk)+"%",delta(stHab(wk),stHab(pw),"%"),"#B9A3FF"));w.appendChild(k);
  const ch=el("div","st4-ch hbox"),h=el("div","hb-h"),lg=el("div","st4-lg");T.forEach((n,i)=>{const s=el("span"),c=el("i");c.style.background=C[i];s.append(c,document.createTextNode(i?"Работа":"Дела"));lg.appendChild(s)});
  h.append(el("h3",null,"Сделано по дням"),lg);ch.append(h,lineChart(T.map((n,i)=>({vals:d14.map((d)=>stDone(n,d)),color:C[i]})),{h:190,labels:d14.map((d,i)=>i%2&&i!==13?"":String(fromISO(d).getDate()))}));
  const row=el("div","st4-row");row.append(ch,stLog(wk));w.append(row,finStatsBox());
  const hd=el("div","st5-h"),ed=icoBtn("hw-edit","edit","Какие плитки показывать",16);ed.onclick=lnDo(hbPanel);hd.append(el("h3",null,"Плитки"),ed);
  const grid=el("div","hgrid"),wrap=el("div","hbwrap");renderHomeGrid(grid,ST_BANDS);wrap.appendChild(grid);w.append(hd,el("div","hbsense"),wrap);v.appendChild(w);hgWatch(grid)}
