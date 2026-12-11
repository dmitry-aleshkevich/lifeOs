/* ---------- Итоги (4.0): сверху аналитика «трёх дел», ниже прежние итоги недели ---------- */
function statsDays(n){return[...Array(n)].map((_,i)=>addDays(dayISO(),i-n+1))}
function statsDone(type,day){if(day===dayISO())return pickStats(type,day).done;return((((S.days||{})[day])||{})[PK_SYS[type]]||{}).done||0}
function kpi(label,val,sub,color){const b=el("div","kpi");const l=el("div","kl");const s=el("s");s.style.background="color-mix(in srgb,"+color+" 18%,transparent)";s.style.color=color;s.textContent="●";
  l.append(s,el("span",null,label));b.append(l,el("div","kv2",val));if(sub)b.appendChild(sub);return b}
function delta(now,prev,unit){const d=now-prev,k=el("div","kd "+(d>=0?"kup":"kdn"),(d>=0?"↑ ":"↓ ")+Math.abs(d)+(unit||""));k.title="к прошлой неделе";return k}
function renderStats4(v){ensureExtras();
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
const _renderStatsOld=renderStats;
renderStats=function(v){renderStats4(v);_renderStatsOld(v)};
