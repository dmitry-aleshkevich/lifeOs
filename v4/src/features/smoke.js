/* ---------- Программа «Не курю» в приложении (28.12, OPEN п. 182; раньше «Бросить курить») ----------
   Расчёт, тексты и панель — features/smoke-core.js (общие с телефоном и окошком на Mac). Здесь — хранение, виджет, страница программы и обмен.
   p={id:"smoke",kind:"smoke",name,icon,start,steps:[],d:{…см. smoke-core.js}}. */
const smokeOf=()=>progEnsure().find((p)=>p.kind==="smoke")||null;
function smokeAdd(){let p=smokeOf();if(p)return p;
  p={id:"smoke",kind:"smoke",name:"Не курю",icon:"🚭",start:SK.start,pos:0,paused:false,done:null,log:[],steps:[],d:skInit({})};   /* ждёт «Хочу бросить курить» */
  S.programs.push(p);
  /* виджет на Главной, после «Программ» */
  const ws=hwList();if(!ws.some((w)=>w.kind==="smoke")){const i=ws.findIndex((w)=>w.kind==="prog");ws.splice(i<0?ws.length:i+1,0,{id:"w"+Date.now().toString(36),kind:"smoke",size:"L",cfg:null})}
  save();setTimeout(()=>{try{smWanna()}catch{}},0);return p}
const smD=(p)=>skInit(p.d=p.d||{});
const smN=(p,day)=>skN(smD(p),day);
/* для вечера, круга дня и списка программ: n — сколько сегодня, on — счёт идёт (иначе ждёт кнопку), run — сколько без сигарет, from — «с 14:20», если нажал сегодня */
function smNow(p){const d=smD(p),s=skNow(d,NOW());return{day:s.day,n:s.n,on:s.on,run:skShort(s.run),from:s.fresh?"с "+skHm(s.from):"",tx:s.on?skRun(s.run)+" без сигарет":"ждёт кнопку"}}
/* автозапуск (просьба Дмитрия 10.12): программа появляется сама один раз; удалил — не возвращается (флаг S.smAuto). 28.12: новое имя и новые планы — один раз */
function smAuto(){const p=smokeOf();let ch=false;if(p&&!(p.d&&p.d.v4)){smD(p);if(p.name==="Бросить курить")p.name="Не курю";ch=true}
  if(!S.smL){S.smL=1;const w=hwList().find((x)=>x.kind==="smoke");if(w)w.size="L"}if(S.smAuto)return ch;S.smAuto=1;if(!p)smokeAdd();return true}
/* ---------- нажатия ---------- */
let SM_C=null;   /* начатая тяга — только на экране, в данные попадает итог */
function smAct(p,key){const r=skAct(smD(p),key,NOW(),SM_C,"a");SM_C=r.c;
  if(r.ev.length){pushUndo();r.ev.forEach((e)=>skApply(smD(p),e));save()}render()}
const smPress=(p)=>smAct(p,"smoke");
/* −1: убрать последнюю сегодняшнюю отметку (или поправку итога) */
function smMinus(p){const d=smD(p),day=dayISO(),ev=d.ev.filter((e)=>e.day===day);if(skN(d,day)<=0)return;
  if(ev.length)return smAct(p,"undo:"+ev[ev.length-1].id);pushUndo();d.adj[day]--;save();render()}
/* итог любого дня вручную */
function smSetTotal(p,day){const x=prompt("Сколько было сигарет "+(day===dayISO()?"сегодня":skDm(day))+"?",String(smN(p,day))),v=parseInt(x,10);if(x==null||!(v>=0&&v<=100))return;smAct(p,"a-day:"+day+":"+v)}
function smStepper(p,big){const n=smN(p,dayISO()),w=el("div","smstp"+(big?" big":"")),m=button("smstp-b","−"),pl=button("smstp-b pl","+"),mid=el("b",null,String(n));
  m.title="Убрать последнюю";pl.title="Покурил";m.onclick=(e)=>{e.stopPropagation();smMinus(p)};pl.onclick=(e)=>{e.stopPropagation();smPress(p)};w.append(m,mid,pl);return w}
/* ---------- панель: рисуется при render(), часы идут сами ---------- */
function smPanel(p){const h=el("div","sk-host");h._pid=p.id;smTick(h);return h}
function smTick(h){const p=smokeOf();if(p)skPaint(h,skView(smD(p),NOW(),SM_C),(k)=>{if(!UI.homeEdit)smAct(p,k)})}
setInterval(()=>{try{if(S)document.querySelectorAll(".sk-host").forEach(smTick)}catch(e){console.error(e)}},1000);
/* ---------- виджет на Главной ---------- */
function hSmoke(){const p=smokeOf(),b=hBox("🚭 Не курю","","hsmoke");
  if(!p){b.appendChild(el("div","fin-empty","Запусти программу «Не курю» в «Программах»."));b.onclick=()=>{if(!UI.homeEdit)progOpen(null)};return b}
  const h3=b.querySelector(".hb-h h3");h3.style.cursor="pointer";h3.title="Открыть программу";h3.onclick=(e)=>{if(UI.homeEdit)return;e.stopPropagation();progOpen(p)};
  b.appendChild(smPanel(p));
  /* 21.12: значок курения скрыт на время — здесь его можно вернуть (features/smchip.js) */
  if(skcHidden()){const r=el("div","skc-back"),bt=button("lv-b","Показать");r.appendChild(el("span",null,"Значок скрыт до "+skHm(S.smHide)));bt.onclick=(e)=>{e.stopPropagation();skcShowAgain()};r.appendChild(bt);b.appendChild(r)}
  return b}
HW.smoke={t:"Не курю · программа",size:"L",make:(w)=>hwSmoke(w)};
/* дни плитками: без сигарет целиком — зелёная галочка, день нажатия — флажок, отмечены сигареты — число, счёт не шёл — прочерк */
function smCell(p,day){const d=smD(p),now=NOW(),fut=day>dayISO(),n=skN(d,day),sp=skSpans(d,now),good=!fut&&!n&&skFull(sp,day,now),go=!fut&&!n&&!good&&sp.some((x)=>skDay(x.a)===day);
  return{fut,n,good,go,tx:fut?"":n||skKnown(d,day)?String(n):"–"}}
function smDays(p,days,edit){const g=el("div","smw-g"),today=dayISO();
  days.forEach((day)=>{const c=smCell(p,day),x=edit&&!c.fut?button("smw-d"):el("div","smw-d"),t=el("i","smw-t");x.classList.toggle("today",day===today);x.classList.toggle("good",c.good);x.classList.toggle("go",c.go);x.classList.toggle("fut",c.fut);
    if(c.good||c.go)t.innerHTML=ico(c.go?"flag":"check",18);else t.textContent=c.tx;x.append(t,el("small",null,WD2[fromISO(day).getDay()]+" "+ +day.slice(8)));
    const lab=skDm(day)+(c.fut?"":c.good?": без сигарет":c.go?": начал":c.tx==="–"?": без счёта":": "+c.n+" "+skCig(c.n));x.title=lab;x.setAttribute("aria-label",lab);
    if(edit&&!c.fut)x.onclick=()=>smSetTotal(p,day);g.appendChild(x)});return g}
/* когда начал: можно поправить или указать задним числом (нажал в виджете на iPhone, а здесь позже). Не раньше последней сигареты и не позже, чем сейчас */
const smStamp=(ts)=>{const x=new Date(ts);return skPad(x.getDate())+"."+skPad(x.getMonth()+1)+" "+skHm(ts)};
function smFrom(p){const d=smD(p),now=NOW(),s=skNow(d,now),v=prompt("С какого времени не куришь? (ДД.ММ ЧЧ:ММ)",smStamp(s.on?s.from:now));if(v==null)return;
  const m=v.trim().match(/^(\d{1,2})\.(\d{1,2})\s+(\d{1,2}):(\d\d)$/),y=new Date(now).getFullYear(),mk=(Y)=>new Date(Y,m[2]-1,+m[1],+m[3],+m[4]).getTime();let ts=m?mk(y):NaN;if(ts>now)ts=mk(y-1);
  const lo=d.ev.reduce((a,e)=>e.ts<=now?Math.max(a,e.ts):a,skDawn(SK.start));
  if(!m||smStamp(ts)!==skPad(+m[1])+"."+skPad(+m[2])+" "+skPad(+m[3])+":"+m[4]||ts<=lo){note("Напиши так: "+smStamp(now)+", не раньше "+smStamp(lo));return}
  pushUndo();if(s.on)d.log.find((x)=>x.k==="quit"&&x.ts===s.from).ts=ts;else skApply(d,{id:"a"+now.toString(36)+"q",k:"quit",at:ts});save();render()}
/* ---------- страница программы ---------- */
function smQr(url,label){const b=el("div","sm-qr");try{const q=qrcode(0,"M");q.addData(url);q.make();const n=q.getModuleCount(),sz=n+4;let d="";
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))d+="M"+(x+2)+" "+(y+2)+"h1v1h-1z";b.innerHTML='<svg viewBox="0 0 '+sz+" "+sz+'" role="img" aria-label="'+(label||"QR-код страницы «Курение»")+'"><rect width="'+sz+'" height="'+sz+'" fill="#fff"/><path d="'+d+'" fill="#000"/></svg>'}catch(e){console.error(e)}return b}
function smokePage(v,p,w,top){const d=smD(p),today=dayISO(),now=NOW(),s=skNow(d,now),best=s.best,stat=(t)=>{const b=el("div","stat");b.appendChild(el("h3",null,t));return b};
  const ti=el("div","pg-ti");ti.append(icoLabel(el("h2"),"🚭 "+p.name,22),el("small",null,s.on?"с "+skDm(skDay(s.from)):"ждёт кнопку"));top.appendChild(ti);w.appendChild(top);
  /* путь: пройденное по лучшему сроку остаётся пройденным и после срыва */
  const cols=el("div","sm-cols"),L=el("div","sm-left"),pn=el("div","pgc smc"),R=stat("Путь");pn.appendChild(smPanel(p));L.appendChild(pn);
  s.way.all.filter((m)=>m.n<=365).forEach((m)=>{const ok=best>=m.n*864e5,r=el("div","sm-l"+(ok?" ok":s.on&&s.way.next&&s.way.next.t===m.t?" now":"")),q=el("small",null,ok?"":s.on?skWhen(m.at,now):"");if(ok){q.innerHTML=ico("check",16);q.setAttribute("aria-label","пройдено")}
    r.append(el("b",null,m.t),el("span",null,m.s),q);R.appendChild(r)});
  /* неделя: нажатие по дню — поправить */
  const off=UI.smWk||0,mon=addDays(mondayOf(today),7*off),days=[0,1,2,3,4,5,6].map((i)=>addDays(mon,i)),W=el("div","stat sm-week"),wh=el("div","sm-wh"),pv=button("chipb","‹"),nx=button("chipb","›");
  pv.setAttribute("aria-label","Прошлая неделя");nx.setAttribute("aria-label","Следующая неделя");pv.onclick=()=>{UI.smWk=off-1;render()};nx.onclick=()=>{UI.smWk=off+1;render()};
  wh.append(el("h3",null,skDm(days[0])+" – "+skDm(days[6])),pv,nx);W.append(wh,smDays(p,days,true),el("p","sm-ws","Пока счёт идёт, день без отметок чистый. Было иначе — нажми на него"));L.appendChild(W);cols.append(L,R);w.appendChild(cols);
  /* планы «если потянет» */
  const P=stat("Если потянет");
  SK_WHYS.forEach((k)=>{const r=button("sm-l");r.append(el("b",null,k),el("span",null,d.plans[k]));
    r.title="Изменить план";r.onclick=()=>{const x=prompt("Если «"+k+"», то…",d.plans[k]);if(!x||!x.trim())return;pushUndo();d.plans[k]=x.trim().slice(0,80);save();render()};P.appendChild(r)});w.appendChild(P);
  const G=stat("Жвачка");
  ["В день нажатия первая — через полчаса, после прогулки. Дальше каждый день — сразу после подъёма, до кофе и еды. Потом раз в 1–2 часа, не дожидаясь тяги; через 6 недель реже, через 12 недель курс закончен.","Жуй медленно до покалывания, потом положи за щёку. Покалывание прошло — жуй снова, всего около 30 минут.","За 15 минут до жвачки и пока она во рту — без кофе, еды и напитков.","Сколько штук в день можно и кому нельзя — в инструкции к твоей жвачке. Она важнее этого расписания."].forEach((t)=>G.appendChild(el("p",null,t)));w.appendChild(G);
  const Q=stat("Итого");[["Чистых дней",String(skCleanDays(d,now))],["Не выкурено",String(s.saved)],["Лучший срок",best>=6e4?skRun(best):""],["Тяга прошла",s.passed?s.passed+" "+skPl(s.passed,"раз","раза","раз"):""]].forEach(([a,b])=>{if(!b||b==="0")return;const r=el("div","sm-l");r.append(el("b",null,a),el("span",null,b));Q.appendChild(r)});
  const set=el("div","prg-btns"),bq=button("prg-b",s.on?"Начал: "+skDm(skIso(new Date(s.from)))+", "+skHm(s.from):"Уже не курю: указать время"),bb=button("prg-b","Раньше в день: "+skBase(d));
  bq.onclick=()=>smFrom(p);
  bb.onclick=()=>{const x=prompt("Сколько сигарет в день было раньше?",skBase(d)),n=parseInt(x,10);if(x==null)return;if(!(n>=3&&n<=80)){note("Число от 3 до 80");return}pushUndo();d.base=n;save();render()};
  set.append(bq,bb);Q.appendChild(set);if(d.ws&&(d.ws.days||d.ws.ses))Q.appendChild(el("p","sm-ws","Из Wanna smoke перенесено: дней "+d.ws.days+", тяг "+d.ws.ses));w.appendChild(Q);
  /* адрес — текстом и QR, не ссылкой: на Mac эту страницу открывать не нужно (п. 135) */
  const F=stat("Телефон"),url="https://dmitry-aleshkevich.github.io/lifeOs/smoke/";F.append(smQr(url),el("p",null,"Эта же панель отдельной страницей, отметки общие с LifeOS. Наведи камеру iPhone, войди как в LifeOS, потом «Поделиться» и «На экран „Домой“»."),el("p","sm-ws",url));w.appendChild(F);
  const bt2=el("div","prg-btns"),dl=icoLabel(button("prg-b"),"🗑 Удалить программу");dl.onclick=()=>{if(!confirm("Удалить программу «"+p.name+"» вместе с отметками?"))return;S.programs=S.programs.filter((q)=>q!==p);S.home.ws=hwList().filter((x)=>x.kind!=="smoke");UI.progId=null;save();render()};
  bt2.appendChild(dl);w.appendChild(bt2);v.appendChild(w)}

/* ---------- обмен (INTEGRATION.md п. 0.13): bot-smoke пишет приложение, bot-smoke-log — бот, smoke-phone — страница телефона ---------- */
function smBotDoc(){const p=smokeOf();if(!p||p.paused)return null;const d=smD(p),today=dayISO(),pick=(a,ks)=>a.map((x)=>{const o={};ks.forEach((k)=>{if(x[k]!=null&&x[k]!=="")o[k]=x[k]});return o}),from=(o)=>Object.fromEntries(Object.entries(o).filter(([k])=>k>=SK.start)),s=skNow(d,NOW());
  const old=NOW()-14*864e5,seen={};Object.keys(d.seen).forEach((k)=>{if(k[0]==="f"&&d.seen[k]>NOW()-60*864e5)seen[k]=d.seen[k]});
  return{schema:1,updatedAt:Date.now(),tz:"Asia/Ho_Chi_Minh",hide:+S.smHide>NOW()?+S.smHide:0,days:[today,addDays(today,1)].map((day)=>({day,stage:{k:s.on?4:0,name:s.on?"Ноль":"До нуля",cap:s.on?0:null},rules:s.on?"День без сигарет":"",n:skN(d,day),windows:[],checks:[]})),
    v2:{v3:1,v4:1,quit:s.on?addDays(skDay(s.from),1):"",base:+d.base||0,plans:d.plans,ev:pick(d.ev.filter((e)=>e.day>=SK.start),["id","ts","day","why","est"]),adj:from(d.adj),ok:from(d.ok),
      ses:pick(d.ses.filter((x)=>x.day>=SK.start),["id","at","day","why","out"]),log:d.log.filter((x)=>x.ts>old||x.k==="quit"),seen}}}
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
