/* ---------- Программа «Бросить курить» в приложении (17.12, «Курение 2.0», OPEN п. 132) ----------
   Расчёт, тексты и панель — features/smoke-core.js (общие с телефоном, страница /smoke/). Здесь — хранение, виджет, страница программы и обмен.
   p={id:"smoke",kind:"smoke",name,icon,start,steps:[],d:{…см. smoke-core.js}}. Прежняя лесенка с окнами (до 17.12) убрана, старые отметки остались. */
const smokeOf=()=>progEnsure().find((p)=>p.kind==="smoke")||null;
function smokeAdd(){let p=smokeOf();if(p)return p;
  p={id:"smoke",kind:"smoke",name:"Бросить курить",icon:"🚭",start:SK.start,pos:0,paused:false,done:null,log:[],steps:[],d:skInit({})};
  S.programs.push(p);
  /* виджет на Главной, после «Программ» */
  const ws=hwList();if(!ws.some((w)=>w.kind==="smoke")){const i=ws.findIndex((w)=>w.kind==="prog");ws.splice(i<0?ws.length:i+1,0,{id:"w"+Date.now().toString(36),kind:"smoke",size:"L",cfg:null})}
  save();setTimeout(()=>{try{smWanna()}catch{}},0);return p}
const smD=(p)=>skInit(p.d=p.d||{});
const smN=(p,day)=>skN(smD(p),day);
/* для вечера и списка программ: n — сколько сегодня, cap — сколько по плану (null — замер) */
function smNow(p){const s=skNow(smD(p),NOW()),v=skView(smD(p),NOW(),null);return{day:s.day,n:s.n,cap:s.st.k==="m"?null:s.st.n,tx:v.title+(v.mid?" · "+v.mid:s.wait?" · сигарета в "+skHm(s.next):v.big?" · "+v.big:"")}}
/* автозапуск (просьба Дмитрия 10.12): программа появляется сама один раз; удалил — не возвращается (флаг S.smAuto) */
function smAuto(){if(!S.smL){S.smL=1;const w=hwList().find((x)=>x.kind==="smoke");if(w)w.size="L"}if(S.smAuto)return false;S.smAuto=1;if(!smokeOf())smokeAdd();return true}
/* ---------- нажатия ---------- */
let SM_C=null;   /* начатая тяга — только на экране, в данные попадает итог */
function smAct(p,key){key=skMore(key);if(!key)return;const r=skAct(smD(p),key,NOW(),SM_C,"a");SM_C=r.c;
  if(r.ev.length){pushUndo();r.ev.forEach((e)=>skApply(smD(p),e));save()}render()}
const smPress=(p)=>smAct(p,"smoke");
/* −1: убрать последнюю сегодняшнюю отметку (или поправку итога) */
function smMinus(p){const d=smD(p),day=dayISO(),ev=d.ev.filter((e)=>e.day===day);if(skN(d,day)<=0)return;
  if(ev.length)return smAct(p,"undo:"+ev[ev.length-1].id);pushUndo();d.adj[day]--;save();render()}
/* итог любого дня вручную */
function smSetTotal(p,day){const x=prompt("Сколько всего "+(day===dayISO()?"сегодня":skDm(day))+"?",String(smN(p,day))),v=parseInt(x,10);if(x==null||!(v>=0&&v<=100))return;smAct(p,"a-day:"+day+":"+v)}
function smStepper(p,big){const n=smN(p,dayISO()),w=el("div","smstp"+(big?" big":"")),m=button("smstp-b","−"),pl=button("smstp-b pl","+"),mid=el("b",null,String(n));
  m.title="Убрать последнюю";pl.title="Покурил";m.onclick=(e)=>{e.stopPropagation();smMinus(p)};pl.onclick=(e)=>{e.stopPropagation();smPress(p)};w.append(m,mid,pl);return w}
/* ---------- панель: рисуется при render(), часы идут сами ---------- */
function smPanel(p){const h=el("div","sk-host");h._pid=p.id;smTick(h);return h}
function smTick(h){const p=smokeOf();if(p)skPaint(h,skView(smD(p),NOW(),SM_C),(k)=>{if(!UI.homeEdit)smAct(p,k)})}
setInterval(()=>{try{if(S)document.querySelectorAll(".sk-host").forEach(smTick)}catch(e){console.error(e)}},1000);
/* ---------- виджет на Главной ---------- */
function hSmoke(){const p=smokeOf(),b=hBox("🚭 Курение","","hsmoke");
  if(!p){b.appendChild(el("div","fin-empty","Запусти программу «Бросить курить» в «Программах»."));b.onclick=()=>{if(!UI.homeEdit)progOpen(null)};return b}
  const h3=b.querySelector(".hb-h h3");h3.style.cursor="pointer";h3.title="Открыть программу";h3.onclick=(e)=>{if(UI.homeEdit)return;e.stopPropagation();progOpen(p)};
  b.appendChild(smPanel(p));
  /* 21.12: значок курения скрыт на время — здесь его можно вернуть (features/smchip.js) */
  if(skcHidden()){const r=el("div","skc-back"),bt=button("lv-b","Показать");r.appendChild(el("span",null,"Значок скрыт до "+skHm(S.smHide)));bt.onclick=(e)=>{e.stopPropagation();skcShowAgain()};r.appendChild(bt);b.appendChild(r)}
  return b}
HW.smoke={t:"Курение · программа",size:"L",make:(w)=>hwSmoke(w)};
/* день в неделе: число, план, столбик. Серый — не отмечен */
function smCell(p,day){const d=smD(p),today=dayISO(),fut=day>today,kn=skKnown(d,day),n=skN(d,day),st=skStage(d,day,today),plan=day>=SK.start&&st.k!=="m"?st.n:null;
  return{fut,kn,n,plan,tx:fut?(plan==null?"":String(plan)):kn||day===today?String(n):day<SK.start?"–":"?",good:!fut&&kn&&(plan===0?n===0:plan!=null&&n<=plan)}}
function smBars(p,days,edit){const g=el("div","smw-g"),today=dayISO(),top=Math.max(skBase(smD(p),today),...days.map((x)=>smN(p,x)),1);
  days.forEach((day)=>{const c=smCell(p,day),x=edit&&!c.fut?button("smw-d"):el("div","smw-d"),tr=el("div","smw-b"),i=el("i");x.classList.toggle("today",day===today);x.classList.toggle("good",c.good);x.classList.toggle("fut",c.fut);x.classList.toggle("none",!c.fut&&!c.kn);
    i.style.height=Math.round((c.fut?c.plan||0:c.n)/top*100)+"%";tr.appendChild(i);x.append(el("b",null,c.tx),tr,el("small",null,WD2[fromISO(day).getDay()]+" "+ +day.slice(8)));
    x.title=skDm(day)+(c.fut?c.plan==null?"":" · по плану "+c.plan:c.kn?" · "+c.n+" "+skCig(c.n)+(c.plan==null?"":", по плану "+c.plan):" · не отмечен");
    if(edit&&!c.fut)x.onclick=()=>smSetTotal(p,day);g.appendChild(x)});return g}
/* ---------- страница программы ---------- */
function smQr(url,label){const b=el("div","sm-qr");try{const q=qrcode(0,"M");q.addData(url);q.make();const n=q.getModuleCount(),sz=n+4;let d="";
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))d+="M"+(x+2)+" "+(y+2)+"h1v1h-1z";b.innerHTML='<svg viewBox="0 0 '+sz+" "+sz+'" role="img" aria-label="'+(label||"QR-код страницы «Курение»")+'"><rect width="'+sz+'" height="'+sz+'" fill="#fff"/><path d="'+d+'" fill="#000"/></svg>'}catch(e){console.error(e)}return b}
function smokePage(v,p,w,top){const d=smD(p),today=dayISO(),st=skStage(d,today);
  const ti=el("div","pg-ti");ti.append(icoLabel(el("h2"),"🚭 "+p.name,22),el("small",null,"первый день без сигарет — "+skDm(d.quit)));top.appendChild(ti);w.appendChild(top);
  const cols=el("div","sm-cols"),L=el("div","pgc smc"),R=el("div","stat");L.appendChild(smPanel(p));
  R.appendChild(el("h3",null,"План"));
  const base=skBase(d,today);
  skPlan(d,today).forEach((s)=>{const r=el("div","sm-l"+(s.k===st.k&&s.a<=today?" now":s.b<today?" past":""));
    r.append(el("b",null,s.k===0?"с "+skDm(s.a):s.a===s.b?skDm(s.a):+s.a.slice(8)+(s.a.slice(0,7)===s.b.slice(0,7)?"":" "+skDm(s.a).split(" ")[1])+"–"+skDm(s.b)),
      el("span",null,s.k==="m"?"замер: отмечай каждую":s.k===0?"ноль, жвачка по часам":s.n+" "+skCig(s.n)+(s.g?" и "+s.g+" "+skPl(s.g,"жвачка","жвачки","жвачек"):"")));R.appendChild(r)});
  const set=el("div","prg-btns"),bq=button("prg-b","Дата нуля: "+skDm(d.quit)),bb=button("prg-b","В день: "+base);
  bq.onclick=()=>{const x=prompt("Первый день без сигарет (ГГГГ-ММ-ДД)",d.quit);if(x==null)return;const m=x.trim();if(!/^\d{4}-\d\d-\d\d$/.test(m)||skIso(skDate(m))!==m||m<"2026-12-20"||m>"2027-01-31"){note("Дата — с 2026-12-20 по 2027-01-31");return}pushUndo();d.quit=m;save();render()};
  bb.onclick=()=>{const x=prompt("Сколько сигарет в день до начала плана? Пусто — по замеру",d.base||""),n=parseInt(x,10);if(x==null)return;if(x.trim()&&!(n>=3&&n<=80)){note("Число от 3 до 80");return}pushUndo();d.base=x.trim()?n:0;save();render()};
  set.append(bq,bb);R.appendChild(set);cols.append(L,R);w.appendChild(cols);
  /* неделя: нажатие по дню — поправить итог */
  const off=UI.smWk||0,mon=addDays(mondayOf(today),7*off),days=[0,1,2,3,4,5,6].map((i)=>addDays(mon,i)),W=el("div","stat sm-week"),wh=el("div","sm-wh"),pv=button("chipb","‹"),nx=button("chipb","›");
  pv.setAttribute("aria-label","Прошлая неделя");nx.setAttribute("aria-label","Следующая неделя");pv.onclick=()=>{UI.smWk=off-1;render()};nx.onclick=()=>{UI.smWk=off+1;render()};
  wh.append(el("h3",null,skDm(days[0])+" – "+skDm(days[6])),el("small",null,"нажми на день, чтобы поправить"),pv,nx);W.append(wh,smBars(p,days,true));w.appendChild(W);
  /* планы «если потянет» */
  const P=el("div","stat");P.appendChild(el("h3",null,"Если потянет"));
  SK_WHYS.forEach((k)=>{const h=skHelp(d,k),r=button("sm-l");r.append(el("b",null,k),el("span",null,d.plans[k]),el("small",null,h.all?"помогло "+h.ok+" из "+h.all:""));
    r.title="Изменить план";r.onclick=()=>{const x=prompt("Если «"+k+"», то…",d.plans[k]);if(!x||!x.trim())return;pushUndo();d.plans[k]=x.trim().slice(0,80);save();render()};P.appendChild(r)});w.appendChild(P);
  const G=el("div","stat");G.appendChild(el("h3",null,"Жвачка"));
  ["Жуй медленно до покалывания, потом положи за щёку. Покалывание прошло — жуй снова, всего около 30 минут.","За 15 минут до жвачки и пока она во рту — без кофе, еды и напитков.","До нуля — по расписанию дня и когда тянет раньше. После нуля — раз в полтора часа, не дожидаясь тяги; через 6 недель реже.","Дневной предел, противопоказания и можно ли жевать, пока ещё куришь, — в инструкции к твоей жвачке. Она важнее этого расписания."].forEach((t)=>G.appendChild(el("p",null,t)));w.appendChild(G);
  /* адрес — текстом и QR, не ссылкой: на Mac эту страницу открывать не нужно (п. 135) */
  const F=el("div","stat"),url="https://dmitry-aleshkevich.github.io/lifeOs/smoke/";F.append(el("h3",null,"Телефон"),smQr(url),el("p",null,"Наведи камеру iPhone, открой страницу в Safari и войди как в LifeOS. Потом «Поделиться» и «На экран „Домой“»."),el("p","sm-ws",url));w.appendChild(F);
  const sv=skSaved(d,today),cr=d.ses.filter((x)=>x.out==="passed").length;
  if(sv||d.ses.length||d.ws&&(d.ws.days||d.ws.ses)){const Q=el("div","stat");Q.appendChild(el("h3",null,"Итого"));
    if(sv)Q.appendChild(el("p",null,"Не выкурено около "+sv+" "+skPl(sv,"сигареты","сигарет","сигарет")+" с "+skDm(SK.start)));
    if(d.ses.length)Q.appendChild(el("p",null,"Тяга отпустила "+cr+" из "+d.ses.length));
    if(d.ws&&(d.ws.days||d.ws.ses))Q.appendChild(el("p","sm-ws","Из Wanna smoke перенесено: дней "+d.ws.days+", тяг "+d.ws.ses));w.appendChild(Q)}
  const bt2=el("div","prg-btns"),dl=icoLabel(button("prg-b"),"🗑 Удалить программу");dl.onclick=()=>{if(!confirm("Удалить программу «"+p.name+"» вместе с отметками?"))return;S.programs=S.programs.filter((q)=>q!==p);S.home.ws=hwList().filter((x)=>x.kind!=="smoke");UI.progId=null;save();render()};
  bt2.appendChild(dl);w.appendChild(bt2);v.appendChild(w)}

/* ---------- обмен (INTEGRATION.md п. 0.13): bot-smoke пишет приложение, bot-smoke-log — бот, smoke-phone — страница телефона ---------- */
function smBotDoc(){const p=smokeOf();if(!p||p.paused)return null;const d=smD(p),today=dayISO(),pick=(a,ks)=>a.map((x)=>{const o={};ks.forEach((k)=>{if(x[k]!=null&&x[k]!=="")o[k]=x[k]});return o}),from=(o)=>Object.fromEntries(Object.entries(o).filter(([k])=>k>=SK.start));
  const old=NOW()-14*864e5,seen={};Object.keys(d.seen).forEach((k)=>{if(k[0]==="f"&&d.seen[k]>NOW()-60*864e5)seen[k]=d.seen[k]});
  return{schema:1,updatedAt:Date.now(),tz:"Asia/Ho_Chi_Minh",hide:+S.smHide>NOW()?+S.smHide:0,days:[today,addDays(today,1)].map((day)=>{const st=skStage(d,day,today),cap=st.k==="m"?null:st.n;
      return{day,stage:{k:st.k==="m"?0:st.k||4,name:st.k==="m"?"Замер":st.k?"Раз в "+skGap(st.gap):"Ноль",cap},rules:st.k==="m"?"Замер: отмечай каждую":st.k?"Одна раз в "+skGap(st.gap):"День без сигарет",n:skN(d,day),windows:[],checks:[]}}),
    v2:{v3:1,quit:d.quit,base:+d.base||0,plans:d.plans,ev:pick(d.ev.filter((e)=>e.day>=SK.start),["id","ts","day","why","est"]),adj:from(d.adj),ok:from(d.ok),
      ses:pick(d.ses.filter((x)=>x.day>=SK.start),["id","at","day","why","out"]),log:d.log.filter((x)=>x.ts>old),seen}}}
/* события телефона */
function smPhoneApply(doc){const p=smokeOf();if(!p||!doc||!Array.isArray(doc.events))return;const d=smD(p);let ch=false;
  doc.events.slice().sort((a,b)=>a.at-b.at).forEach((e)=>{if(skApply(d,e))ch=true});if(ch){save();render()}}
/* события из бота: «Покурил» и тяги с ответом — по id, один раз */
function smLogApply(doc){const p=smokeOf();if(!p||!doc||!Array.isArray(doc.events))return;const d=smD(p);let ch=false;
  doc.events.filter((e)=>e&&e.id&&+e.at>0&&!d.seen[e.id]).sort((a,b)=>a.at-b.at).forEach((e)=>{const at=+e.at;
    if(e.kind==="smoke")ch=skApply(d,{id:e.id,k:"smoke",at})||ch;
    else if(e.kind==="crave"&&(e.out==="passed"||e.out==="smoked")){ch=skApply(d,{id:e.id,k:"crave",at,out:e.out,dur:Math.max(0,(+e.endsAt||at)-at)})||ch;if(e.out==="smoked")skApply(d,{id:e.id+"-s",k:"smoke",at})}});
  /* 10.12: причина из бота может прийти позже самого «Покурил» */
  doc.events.forEach((e)=>{if(e&&e.kind==="smoke"&&e.why){const x=d.ev.find((v)=>v.id===e.id);if(x&&!x.why){x.why=String(e.why).slice(0,40);ch=true}}});
  if(ch){save();render()}}
/* перенос истории из Wanna smoke (тот же аккаунт Supabase, таблица entries): дни d<дата> → итог дня, ses… → тяги. Один раз */
function smWannaApply(p,rows){const d=smD(p);d.ses=d.ses||[];let days=0,ses=0;
  (rows||[]).forEach((r)=>{const id=String(r&&r.id||""),x=r&&r.data;if(!x)return;
    if(/^d\d{4}-\d\d-\d\d$/.test(id)){const day=id.slice(1);if(typeof x.cigs!=="number"||d.ev.some((e)=>e.day===day)||d.adj[day]!==undefined)return;d.adj[day]=x.cigs;d.ok[day]=1;days++}
    else if(id.startsWith("ses")&&(x.outcome==="passed"||x.outcome==="smoked")&&+x.at>0&&!d.ses.some((s)=>s.id===id)){
      d.ses.push({id,at:+x.at,day:dayOf(+x.at),strength:+x.strength||0,why:String(x.why||""),plan:String(x.plan||""),out:x.outcome,dur:0,by:"ws"});ses++}});
  d.ses.sort((a,b)=>a.at-b.at);d.ws={at:NOW(),days,ses};return d.ws}
async function smWanna(){if(!S)return;const p=smokeOf();if(!p||smD(p).ws||typeof window.lifeosWanna!=="function")return;
  try{const rows=await window.lifeosWanna();const r=smWannaApply(p,rows);save();render();if(r.days||r.ses)note("Перенесено из Wanna smoke: дней "+r.days+", тяг "+r.ses)}catch(e){console.error(e)}}
if(window.claude)setTimeout(async()=>{try{const db=await window.claude.use("db"),on=(id,f)=>db.collection().doc(id).onSnapshot((snap)=>{if(snap&&snap.exists)try{f(snap.data())}catch(e){console.error(e)}});
  on("bot-smoke-log",smLogApply);on("smoke-phone",smPhoneApply);smWanna()}catch{}},0);
