/* собрано build_v4.py из v4/src/features/smoke-core.js — править там */
/* ---------- «Не курю» (28.12, OPEN п. 182): резкий ноль вместо плавного плана (п. 132, 148). Расчёт и панель — общие для приложения, телефона и окошка на Mac ----------
   build_v4.py копирует этот файл в smoke/core.js и mini/smoke-core.js. Здесь нельзя трогать S, UI и помощники приложения.
   Главное правило (29.12, его слово): пока не нажата «Хочу бросить курить», программа висит и ждёт — без счёта, жвачки и подсказок. С нажатия всё идёт само, день без отметок — чистый.
   Отметить нужно только «Закурил»: программа снова ждёт кнопку, пройденное остаётся.
   d: ev — сигареты [{id,ts,day,why?,est?}], log — нажатия [{id,k,ts}]: quit — «Хочу бросить курить», gum — жвачка; ses — тяги, plans — {повод: что делаю},
   base — сигарет в день раньше (0 — взять SK.base), adj и ok — итоги дней числом, seen — взятые события.
   Любое действие — событие {id,k,at,…}; skApply берёт каждое один раз, поэтому телефон и Mac сходятся. */
/* life — минут жизни за одну сигарету (UCL, 2024, в среднем), first — через сколько минут после старта первая жвачка: сначала прогулка */
const SK={start:"2026-12-17",base:20,life:20,gum:30,first:30,crave:5,slip:6,words:"моя задача не курить вообще больше"};
const SK_WHYS=["кофе","после еды","стресс","компания","алкоголь","скука"];
const SK_PLANS={"кофе":"беру с собой или сажусь там, где не курят","после еды":"сразу чищу зубы","стресс":"жвачка и 10 минут пешком","компания":"говорю «я не курю» и остаюсь внутри","алкоголь":"держусь рядом с теми, кто не курит","скука":"встаю и делаю одно мелкое дело"};
/* планы до 28.12: если он их не менял — берём новые */
const SK_OLD={"кофе":"глоток воды и пройтись 5 минут","после еды":"почистить зубы и выйти пройтись","стресс":"5 минут быстрым шагом","компания":"остаться внутри, в руках — вода","алкоголь":"стакан воды, не выходить с курящими","скука":"встать и сделать одно мелкое дело"};
/* путь: суток от нажатия, название, что происходит. ВОЗ: 20 минут, 12 часов, 2–12 недель, 1–9 месяцев, год. NHS: 8 часов, 2 и 3 дня. Инструкция к жвачке: первая неделя, 6 и 12 недель */
const SK_WAY=[[1/72,"20 минут","пульс и давление снижаются"],[1/3,"8 часов","кислорода в крови больше"],[.5,"12 часов","угарный газ в норме"],[1,"1 день","первые сутки позади"],[2,"2 дня","вкус и запах ярче"],[3,"3 дня","дышать легче, сил больше"],[7,"7 дней","самая трудная неделя позади"],
  [14,"14 дней","лёгкие работают лучше"],[30,"30 дней","кашля и одышки меньше"],[42,"6 недель","жвачку можно реже"],[84,"12 недель","курс жвачки закончен"],[182,"полгода","дышится свободнее"],[365,"1 год","риск для сердца вдвое ниже"],[730,"2 года","два года без сигарет"]];
const skPad=(n)=>String(n).padStart(2,"0");
const skIso=(d)=>d.getFullYear()+"-"+skPad(d.getMonth()+1)+"-"+skPad(d.getDate());
const skDay=(ts)=>skIso(new Date(ts-4*36e5));
const skDate=(day)=>{const [y,m,d]=day.split("-").map(Number);return new Date(y,m-1,d,12)};
const skDawn=(day)=>{const d=skDate(day);d.setHours(4,0,0,0);return d.getTime()};
const skAdd=(day,n)=>{const d=skDate(day);d.setDate(d.getDate()+n);return skIso(d)};
const skDiff=(a,b)=>Math.round((skDate(b)-skDate(a))/864e5);
const skHm=(ts)=>{const d=new Date(ts);return skPad(d.getHours())+":"+skPad(d.getMinutes())};
const SK_MON=["января","февраля","марта","апреля","мая","июня","июля","августа","сентября","октября","ноября","декабря"];
const skDm=(day)=>{const d=skDate(day);return d.getDate()+" "+SK_MON[d.getMonth()]};
const skPl=(n,a,b,c)=>{const x=n%10,y=n%100;return x===1&&y!==11?a:x>=2&&x<=4&&(y<12||y>14)?b:c};
const skCig=(n)=>skPl(n,"сигарета","сигареты","сигарет");
const skDays=(n)=>skPl(n,"день","дня","дней");
const skUp=(s)=>s.charAt(0).toUpperCase()+s.slice(1);
const skClock=(ms)=>{const s=Math.max(0,Math.ceil(ms/1000)),h=Math.floor(s/3600);return(h?h+":"+skPad(Math.floor(s/60)%60):Math.floor(s/60))+":"+skPad(s%60)};
/* сколько прошло словами: «12 мин», «7 ч 12 мин», «2 дня 5 ч», с недели — только дни */
const skRun=(ms)=>{const m=Math.floor(Math.max(0,ms)/6e4),h=Math.floor(m/60),D=Math.floor(h/24);return D?D+" "+skDays(D)+(D<7&&h%24?" "+h%24+" ч":""):h?h+" ч"+(m%60?" "+m%60+" мин":""):m+" мин"};
/* то же одним куском — для кружка и плиток: «12 мин», «7 ч», «2 дня» */
const skShort=(ms)=>{const h=Math.floor(Math.max(0,ms)/36e5);return h>=24?Math.floor(h/24)+" "+skDays(Math.floor(h/24)):h?h+" ч":skRun(ms)};
/* когда словами: «в 16:00», «завтра в 04:00», «31 декабря» */
const skWhen=(at,now)=>{const n=skDiff(skIso(new Date(now)),skIso(new Date(at)));return n<1?"в "+skHm(at):n===1?"завтра в "+skHm(at):skDm(skIso(new Date(at)))};
function skInit(d){["ev","ses","log"].forEach((k)=>{if(!Array.isArray(d[k]))d[k]=[]});["adj","ok","seen","plans"].forEach((k)=>{if(!d[k]||typeof d[k]!=="object")d[k]={}});
  /* один раз: новые планы вместо старых по умолчанию. Счёт сам не начинается */
  if(!d.v4){SK_WHYS.forEach((k)=>{if(d.plans[k]===SK_OLD[k])delete d.plans[k]});d.v3=d.v4=1}
  d.plans=Object.assign({},SK_PLANS,d.plans);return d}
const skN=(d,day)=>Math.max(0,d.ev.filter((e)=>e.day===day).length+(+d.adj[day]||0));
/* день отмечен: были сигареты или он назвал число */
const skKnown=(d,day)=>d.ok[day]===1||(d.ok[day]!==0&&(d.ev.some((e)=>e.day===day)||d.adj[day]!==undefined));
const skBase=(d)=>+d.base>0?+d.base:SK.base;
/* сроки без сигарет [{a,b,on}]: от нажатия «Хочу бросить курить» до первой сигареты после него; последний идёт, если её не было. Второе нажатие, пока счёт идёт (с другого устройства), его не сбивает */
function skSpans(d,now){const sm=d.ev.map((e)=>e.ts).filter((t)=>t<=now).sort((x,y)=>x-y),out=[];let end=0;
  d.log.filter((x)=>x.k==="quit"&&x.ts<=now).map((x)=>x.ts).sort((x,y)=>x-y).forEach((a)=>{if(a<end)return;const b=sm.find((t)=>t>a);out.push({a,b:b||now,on:!b});end=b||Infinity});return out}
/* день без сигарет целиком: начал до 10 утра (обычные 20 считаются с 10) и не закурил до его конца */
const skFull=(sp,day,now)=>{const z=skDawn(day),e=Math.min(now,skDawn(skAdd(day,1)));return sp.some((x)=>x.a<=z+6*36e5&&x.b>=e)};
function skCleanDays(d,now){const sp=skSpans(d,now),t=skDay(now);let n=0;if(sp.length)for(let x=skDay(sp[0].a);x<t;x=skAdd(x,1))if(!skN(d,x)&&skFull(sp,x,now))n++;return n}
/* сколько не выкурено за все сроки: обычные base в день, размазанные с 10:00 до 02:00 */
const skUsual=(d,ts)=>{const day=skDay(ts);return skBase(d)*(skDiff(SK.start,day)+Math.min(1,Math.max(0,((ts-skDawn(day))/36e5-6)/16)))};
const skSaved=(d,now)=>Math.max(0,Math.floor(skSpans(d,now).reduce((a,x)=>a+skUsual(d,x.b)-skUsual(d,x.a),0)+1e-6));
/* сколько это жизни: «100 мин», «7 ч», «3 дня» */
const skLife=(n)=>{const m=n*SK.life;return m<180?m+" мин":m<2880?Math.floor(m/60)+" ч":Math.floor(m/1440)+" "+skDays(Math.floor(m/1440))};
/* сколько будет без сигарет к ближайшему Новому году; после него — null */
const skNY=(from,now)=>{const y=+new Date(2027,0,1);return now<y?"К курантам: "+skRun(Math.floor((y-from)/36e5)*36e5)+" без сигарет":null};
/* путь от минуты from: prev — последняя пройденная отметка, next — ближайшая, part — доля пути до неё от нажатия (после отметки полоса не падает в ноль) */
function skWay(from,now){const a=SK_WAY.map(([n,t,s])=>({n,t,s,at:from+n*864e5})),i=a.findIndex((x)=>x.at>now),prev=a[(i<0?a.length:i)-1]||null,next=i<0?null:a[i];
  return{all:a,prev,next,part:next?Math.min(1,Math.max(0,(now-from)/(next.at-from))):1}}
const skGoal=(m,now)=>skUp(skWhen(m.at,now))+": "+(m.n>=2?m.t+", ":"")+m.s;
/* жвачка по инструкции: 6 недель раз в 1–2 часа, потом раз в 2–4, потом раз в 4–8, после 12 недель — всё. from — день нажатия */
const skGumEvery=(from,day)=>{const w=skDiff(from,day);return w<0?0:w<42?90:w<63?180:w<84?360:0};
const SK_GUMS={90:"раз в 1–2 часа",180:"раз в 2–4 часа",360:"раз в 4–8 часов"};

/* ---------- события ---------- */
function skApply(d,e){if(!e||!e.id||!(+e.at>0)||d.seen[e.id])return false;const at=+e.at,day=skDay(at),has=(a,id)=>a.some((x)=>x.id===id);
  const put=(id,ts,why,est)=>{if(has(d.ev,id))return;const x={id,ts,day:skDay(ts),v:""};if(why)x.why=why;if(est)x.est=1;d.ev.push(x);d.ev.sort((a,b)=>a.ts-b.ts)};
  if(e.k==="smoke")put(e.id,at,e.why,e.est);
  else if(e.k==="crave"){if(!has(d.ses,e.id))d.ses.push({id:e.id,at,day,strength:0,why:e.why||"",plan:e.plan||"",out:e.out,dur:+e.dur||0})}
  else if(e.k==="ans"){const l=d.ev.filter((x)=>x.day===e.day),n=Math.max(0,+e.n||0);
    if(e.n==null)d.ok[e.day]=0;
    /* счёт в этот день не шёл или начался среди дня — просто число: счёту оно не мешает */
    else if(!skFull(skSpans({ev:d.ev.filter((x)=>x.day!==e.day),log:d.log},at),e.day,at)){d.adj[e.day]=n-l.length;d.ok[e.day]=1}
    /* день без сигарет оказался с сигаретами — настоящие отметки: рядом с уже отмеченной, сегодня — сейчас, в чужой день — 22:00 */
    else{delete d.adj[e.day];while(l.length>n){const x=l.pop();d.ev=d.ev.filter((v)=>v!==x);d.seen[x.id]=at}
      const t=l.length?l[0].ts-6e4:e.day===day?at:skDawn(e.day)+18*36e5;for(let i=l.length;i<n;i++)put(e.id+"-"+i,t-(n-1-i)*6e4,"",1)}}
  else if(e.k==="why"){const x=d.ev.find((v)=>v.id===e.ref);if(x)x.why=e.why}
  else if(e.k==="del"){["ev","log","ses"].forEach((k)=>{d[k]=d[k].filter((x)=>x.id!==e.ref)});d.seen[e.ref]=at}
  /* quit — «Хочу бросить курить». Остальные — от прежних версий: читаем, на счёт не влияют */
  else if(["quit","gum","last","wake","gumend","skip","ok","dunno","go"].includes(e.k)){if(!has(d.log,e.id))d.log.push({id:e.id,k:e.k,ts:at})}
  else return false;
  d.seen[e.id]=at;return true}

/* ---------- что сейчас ---------- on — счёт идёт, иначе ждёт кнопку; slip — чем кончился прошлый срок, если это было недавно. С часу ночи до семи жвачку не зовём */
function skNow(d,now){const day=skDay(now),h=new Date(now).getHours(),sp=skSpans(d,now),cur=sp[sp.length-1],on=!!cur&&cur.on,from=on?cur.a:0,run=on?now-from:0,fresh=on&&skDay(from)===day;
  const g=d.log.filter((x)=>x.k==="gum"&&x.ts<=now&&skDay(x.ts)===day).map((x)=>x.ts),lastGum=on?Math.max(0,...g.filter((t)=>t>=from)):0,every=on?skGumEvery(skDay(from),day):0;
  const plan=!every?0:lastGum?lastGum+every*6e4:fresh?from+SK.first*6e4:0,ph=new Date(plan).getHours(),gumNext=plan&&(ph<1||ph>=7)?plan:0;
  return{day,n:skN(d,day),on,from,run,fresh,best:Math.max(0,...sp.map((x)=>x.b-x.a)),way:skWay(on?from:now,now),slip:cur&&!on&&now-cur.b<SK.slip*36e5?{at:cur.b,was:cur.b-cur.a,ev:d.ev.find((e)=>e.ts===cur.b)}:null,saved:skSaved(d,now),
    passed:d.ses.filter((x)=>x.out==="passed"&&sp.some((r)=>x.at>=r.a&&x.at<=r.b)).length,gums:g.length,lastGum,every,gumNext,gumOn:!!lastGum&&now-lastGum<SK.gum*6e4,gumDue:!!gumNext&&now>=gumNext&&now<gumNext+3*36e5,
    morn:every===90&&!lastGum&&h>=6&&h<16&&run>3*36e5,late:h>=23||h<6}}
/* праздник: с 16:00 31 декабря и 1 января до 04:00 */
const skParty=(now)=>/-(12-31|01-01)$/.test(skDay(now))&&(new Date(now).getHours()>=16||new Date(now).getHours()<4);
/* одна подсказка на экран: что важно именно сейчас */
function skHint(s,now){const h=new Date(now).getHours();if(!s.on)return null;
  if(skParty(now))return{k:"party",b:"Праздник: с курящими на улицу не выхожу",s:"жвачка в кармане, рядом те, кто не курит"};
  if(s.gumOn)return{k:"chew",b:"Жвачка до "+skHm(s.lastGum+SK.gum*6e4),s:"жуй медленно, без кофе, еды и напитков"};
  if(!s.lastGum&&s.run<SK.first*6e4)return s.late?{k:"bed",b:"Ложись: ночь пройдёт сама",s:"утром начнёшь со жвачки"}:{k:"walk",b:"Пройдись, потом жвачка",s:s.gumNext?"жвачка в "+skHm(s.gumNext):"движение снимает тягу"};
  if(!s.every)return null;
  if(s.morn)return{k:"morn",b:h<12?"Начни утро со жвачки":"Начни день со жвачки",s:"до кофе и еды"};
  if(s.gumDue)return{k:"gum",b:"Пора жвачку",s:"не жди, пока потянет"};
  if(s.gumNext>now)return{k:"wait",b:"Жвачка в "+skHm(s.gumNext),s:"не жди, пока потянет"};
  return{k:"plain",b:"Жвачка "+SK_GUMS[s.every],s:"не жди, пока потянет"}}
/* что сказать самому: по порядку важности, id — один раз на каждое. Показывают карточка у значка и окошко на Mac. Нажимать ничего не обязательно. Ждёт кнопку — молчит */
function skTell(d,now){const s=skNow(d,now),out=[],m=s.way.prev,h=new Date(now).getHours(),p=skHint(s,now);if(!s.on)return out;
  /* сначала то, что пора сделать, потом отметка пути */
  if(p&&p.k==="morn")out.push({id:s.day+":morn",k:"gum",b:p.b,s:p.s});
  if(p&&p.k==="gum")out.push({id:"g"+s.gumNext,k:"gum",b:p.b,s:p.s});
  if(m&&now-m.at<(m.n<.1?36e5:12*36e5))out.push({id:"m"+s.from+":"+m.t,k:"mark",b:skUp(m.t)+" без сигарет",s:skUp(m.s)});
  if(!p)return out;
  if(p.k==="party")out.push({id:s.day+":party",k:"note",b:p.b,s:p.s});
  if(p.k==="plain"&&(h>=13||h<1)){const st=s.every===90?2:s.every===180?4:8;out.push({id:s.day+":g"+Math.floor((now-skDawn(s.day))/36e5/st),k:"gum",b:p.b,s:p.s})}
  return out}

/* ---------- экран: одна модель на Mac и телефон. c — начатая тяга {at,end,why} или null ---------- */
function skView(d,now,c){const s=skNow(d,now),V={title:"",sub:"",big:"",mid:"",bar:null,good:false,lines:[],cards:[],chips:[],btns:[],undo:null,calm:!!c},B=(t,k,main)=>V.btns.push({t,k,main:!!main});
  const acts=d.ev.map((e)=>({id:e.id,ts:e.ts})).concat(d.log.map((x)=>({id:x.id,ts:x.ts}))).filter((x)=>now-x.ts>=0&&now-x.ts<18e4).sort((a,b)=>b.ts-a.ts);
  if(acts.length)V.undo=acts[0].id;
  if(c){const t=SK.crave*6e4-(c.end-now),g=s.gumOn;V.title="Потянуло";V.sub="проходит за 5–10 минут";V.big=skClock(c.end-now);V.bar=Math.min(1,Math.max(0,t/(SK.crave*6e4)));V.undo=null;
    V.mid=now>=c.end?"Отпустило?":t<6e4?(g?"Пожуй жвачку ещё":"Жвачку в рот"):t<18e4?"Встань и пройдись":"Не спорь с ней, она пройдёт сама";
    V.lines.push("Твои слова: «"+SK.words+"»");
    B("Отпустило","c-ok",1);if(!g)B("Жвачка","c-gum");if(now>=c.end)B("Ещё 5 минут","c-more");B("Закурил","c-smoke");return V}
  /* ждёт кнопку: одна строка о том, что будет, если нажать сейчас, и одна кнопка. После срыва — сколько было и повод, если захочет */
  if(!s.on){const w=s.slip,ny=Math.floor((new Date(2027,0,1)-now)/36e5)*36e5;V.big=w?"Бывает":"Готов?";
    if(w){if(w.was>=6e5)V.lines.push("Без сигарет было "+skRun(w.was));V.lines.push("Следующую можно не курить");
      if(w.ev){V.lines.push("Что случилось?");V.chips=SK_WHYS.map((x)=>({t:x,k:"why:"+w.ev.id+":"+x,on:w.ev.why===x}));if(w.ev.why)V.cards.push({b:"Если снова "+w.ev.why+": "+d.plans[w.ev.why],s:""})}}
    else{V.lines.push("Счёт пойдёт с нажатия",s.late?"Начни перед сном: к утру будет 8 часов":ny>0?"К курантам будет "+skRun(ny)+" без сигарет":"Через 20 минут пульс и давление ниже");if(s.best>=36e5)V.lines.push("Лучший срок: "+skRun(s.best))}
    B("Хочу бросить курить","quit",1);return V}
  V.good=true;V.title="Не курю";V.sub=s.fresh?"первый день":"с "+skDm(skDay(s.from));V.big=s.run<864e5?skClock(Math.floor(s.run/1000)*1000):skRun(s.run);V.bar=s.way.part;
  const ny=skNY(s.from,now),p=skHint(s,now);if(s.way.next)V.lines.push(skGoal(s.way.next,now));if(ny)V.lines.push(ny);
  if(s.saved)V.lines.push("Не выкурено "+s.saved+" · +"+skLife(s.saved)+" жизни"+(s.passed?" · тяга прошла "+s.passed+" "+skPl(s.passed,"раз","раза","раз"):""));
  if(p)V.cards.push({b:p.b,s:p.s});if(s.gums>=15)V.lines.push("Жвачек сегодня: "+s.gums+". Проверь дневной предел в инструкции");
  B("Потянуло","crave",1);B("Жвачка","gum");B("Закурил","smoke");return V}

/* нажатие → {c: новая тяга, ev: события}. id — префикс источника (a — Mac, f — телефон, m — окошко) */
let SK_I=0;
function skAct(d,key,now,c,pre){const id=()=>pre+now.toString(36)+(SK_I++).toString(36)+Math.random().toString(36).slice(2,6),E=(k,o)=>Object.assign({id:id(),k,at:now},o||{}),p=key.split(":"),k=p[0];
  const end=(out)=>E("crave",{at:c.at,out,why:"",plan:"",dur:now-c.at});
  if(k==="crave")return{c:{at:now,end:now+SK.crave*6e4},ev:[]};
  if(k==="c-more")return{c:Object.assign({},c,{end:now+SK.crave*6e4}),ev:[]};
  if(k==="c-ok")return{c:null,ev:[end("passed")]};
  if(k==="c-gum")return{c,ev:[E("gum")]};
  if(k==="c-smoke")return{c:null,ev:[end("smoked"),E("smoke")]};
  if(k==="why")return{c,ev:[E("why",{ref:p[1],why:p[2]})]};
  if(k==="undo")return{c,ev:[E("del",{ref:p[1]})]};
  if(k==="a-day")return{c,ev:[E("ans",{day:p[1],n:+p[2]})]};
  return{c,ev:[E(k)]}}

/* рисует панель в host и обновляет часы раз в секунду, не трогая кнопки, пока экран не сменился */
function skPaint(host,V,tap){const mk=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
  const sig=JSON.stringify(Object.assign({},V,{big:/^\d+(:\d\d)+$/.test(V.big)?"#":V.big,bar:V.bar==null?null:1}));
  if(host._sig!==sig){host._sig=sig;host.textContent="";host.classList.add("sk");host.classList.toggle("good",V.good);host.classList.toggle("calm",V.calm);host.classList.toggle("named",V.title==="Не курю");
    if(V.title||V.sub){const h=mk("div","sk-h");h.append(mk("b",null,V.title),mk("small",null,V.sub));host.appendChild(h)}
    if(V.big)host.appendChild(mk("div","sk-big"));if(V.mid)host.appendChild(mk("div","sk-mid",V.mid));
    if(V.bar!=null){const b=mk("div","sk-bar");b.appendChild(mk("i"));host.appendChild(b)}
    const btn=(cls,o)=>{const b=mk("button",cls,o.t);b.type="button";b.onclick=(e)=>{e.stopPropagation();tap(o.k)};return b};
    V.lines.forEach((x)=>host.appendChild(mk("p",null,x)));
    V.cards.forEach((x)=>{const q=mk("div","sk-card");q.appendChild(mk("b",null,x.b));if(x.s)q.appendChild(mk("small",null,x.s));host.appendChild(q)});
    if(V.chips.length){const q=mk("div","sk-chips");V.chips.forEach((o)=>{const b=btn("sk-chip"+(o.on?" on":""),o);if("on" in o)b.setAttribute("aria-pressed",o.on?"true":"false");q.appendChild(b)});host.appendChild(q)}
    const f=mk("div","sk-foot");if(V.undo)f.appendChild(btn("sk-undo",{t:"Отменить последнюю отметку",k:"undo:"+V.undo}));
    if(V.btns.length){const q=mk("div","sk-btns");V.btns.forEach((o)=>q.appendChild(btn("sk-btn"+(o.main?" main":""),o)));f.appendChild(q)}host.appendChild(f)}
  const g=host.querySelector(".sk-big"),i=host.querySelector(".sk-bar i");if(g&&g.textContent!==V.big)g.textContent=V.big;if(i)i.style.width=Math.round(Math.max(0,Math.min(1,V.bar))*1000)/10+"%"}
