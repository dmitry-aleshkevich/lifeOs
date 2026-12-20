/* собрано build_v4.py из v4/src/features/smoke-core.js — править там */
/* ---------- «Курение 3.0» (20.12, OPEN п. 148; 2.0 — п. 132): расчёт и панель — общие для приложения и страницы телефона ----------
   Этот файл build_v4.py копирует в smoke/core.js (страница /smoke/ с иконкой на телефоне). Здесь нельзя трогать S, UI и помощники приложения.
   d (хранится в программе): ev — сигареты [{id,ts,day,why?,est?}], adj — поправки итога дня, ok — {день:1 ответил / 0 не помню}, ses — тяги,
   log — жвачка и прочее [{id,k,ts}], plans — {повод: что сделаю}, quit — первый день без сигарет, base — сигарет в день (если задано вручную), seen — взятые события.
   Любое действие — событие {id,k,at,…}; skApply берёт каждое один раз, поэтому телефон и Mac сходятся. */
/* план дня идёт от «Проснулся»: первый шаг через first минут, дальше шаг раз в step. c — сигарета, g — жвачка. Тот же план зашит в виджете iPhone (~/dev/lifeos-widget/smoke) */
const SK={start:"2026-12-17",quit:"2027-01-01",base:20,first:30,step:75,gum:30,crave:5};
const SK_SEQ={1:"ccccccccccccc",2:"cgcgcgcgcgcgc",3:"cgggcgggcgggc"};
const SK_WHYS=["кофе","после еды","стресс","компания","алкоголь","скука"];
const SK_PLANS={"кофе":"глоток воды и пройтись 5 минут","после еды":"почистить зубы и выйти пройтись","стресс":"5 минут быстрым шагом","компания":"остаться внутри, в руках — вода","алкоголь":"стакан воды, не выходить с курящими","скука":"встать и сделать одно мелкое дело"};
const skPad=(n)=>String(n).padStart(2,"0");
const skIso=(d)=>d.getFullYear()+"-"+skPad(d.getMonth()+1)+"-"+skPad(d.getDate());
const skDay=(ts)=>skIso(new Date(ts-4*36e5));
const skDate=(day)=>{const [y,m,d]=day.split("-").map(Number);return new Date(y,m-1,d,12)};
const skAdd=(day,n)=>{const d=skDate(day);d.setDate(d.getDate()+n);return skIso(d)};
const skDiff=(a,b)=>Math.round((skDate(b)-skDate(a))/864e5);
const skHm=(ts)=>{const d=new Date(ts);return skPad(d.getHours())+":"+skPad(d.getMinutes())};
const SK_MON=["января","февраля","марта","апреля","мая","июня","июля","августа","сентября","октября","ноября","декабря"];
const skDm=(day)=>{const d=skDate(day);return d.getDate()+" "+SK_MON[d.getMonth()]};
const skPl=(n,a,b,c)=>{const x=n%10,y=n%100;return x===1&&y!==11?a:x>=2&&x<=4&&(y<12||y>14)?b:c};
const skCig=(n)=>skPl(n,"сигарета","сигареты","сигарет");
const skDays=(n)=>skPl(n,"день","дня","дней");
const skGap=(m)=>{const h=Math.floor(m/60),r=m%60;return(h?h+" ч":"")+(h&&r?" ":"")+(r||!h?r+" мин":"")};
const skClock=(ms)=>{const s=Math.max(0,Math.ceil(ms/1000)),h=Math.floor(s/3600);return(h?h+":"+skPad(Math.floor(s/60)%60):Math.floor(s/60))+":"+skPad(s%60)};
function skInit(d){["ev","ses","log"].forEach((k)=>{if(!Array.isArray(d[k]))d[k]=[]});["adj","ok","seen"].forEach((k)=>{if(!d[k]||typeof d[k]!=="object")d[k]={}});
  if(!d.quit||(d.quit==="2026-12-26"&&!d.v3))d.quit=SK.quit;d.v3=1; /* 20.12: перенос нуля на 1 января */
  d.plans=Object.assign({},SK_PLANS,d.plans||{});return d}
const skN=(d,day)=>Math.max(0,d.ev.filter((e)=>e.day===day).length+(+d.adj[day]||0));
/* день известен: отметки есть или Дмитрий ответил. Пустой день — серый, а не чистый */
const skKnown=(d,day)=>d.ok[day]===1||(d.ok[day]!==0&&(d.ev.some((e)=>e.day===day)||d.adj[day]!==undefined));
/* сколько курит в день: вручную, иначе по замеру (лучший из дней до плана; меньше 15 — скорее забыл отметить) */
function skBase(d,today){if(+d.base>0)return +d.base;const m=[];for(let x=SK.start;x<today&&x<=skAdd(d.quit,-10);x=skAdd(x,1))if(skKnown(d,x)&&skN(d,x)>0)m.push(skN(d,x));
  return m.length?Math.min(40,Math.max(15,...m)):SK.base}
/* ступени по три дня перед нулём; n — сигарет, g — жвачек, gap — между сигаретами */
function skPlan(d,today){const b=skBase(d,today),q=d.quit,mk=(k,a,e)=>{const n=SK_SEQ[k].split("c").length-1,l=SK_SEQ[k].length;return{k,a:skAdd(q,a),b:skAdd(q,e),n,g:l-n,gap:SK.step*(l-1)/(n-1)}};
  const m=skAdd(q,-10);return[{k:"m",a:SK.start,b:m<SK.start?SK.start:m,n:b,g:0,gap:0},mk(1,-9,-7),mk(2,-6,-4),mk(3,-3,-1),{k:0,a:q,b:"2099-12-31",n:0,g:0,gap:0}].map((s)=>s.k==="m"||s.a>SK.start?s:Object.assign(s,{a:skAdd(SK.start,1)})).filter((s)=>s.a<=s.b)}
/* этап дня; при сдвинутой дате важнее более поздний. До начала плана — просто отметки */
const skStage=(d,day,today)=>skPlan(d,today||day).filter((s)=>s.a<=day&&day<=s.b).pop()||{k:"m",a:day,b:day,n:SK.base,gap:0};
/* чистые дни: от нуля до вчера, известные и без сигарет. Срыв их не обнуляет */
function skCleanDays(d,today){let n=0;for(let x=d.quit;x<today;x=skAdd(x,1))if(skKnown(d,x)&&!skN(d,x))n++;return n}
function skSaved(d,today){const b=skBase(d,today);let s=0;for(let x=SK.start;x<today;x=skAdd(x,1))if(skKnown(d,x))s+=Math.max(0,b-skN(d,x));return s}
/* жвачка после нуля: 6 недель каждые 1–2 часа, потом реже (инструкция: 2–4 ч, 4–8 ч), после 12 недель — всё */
const skGumEvery=(d,day)=>{const w=skDiff(d.quit,day);return w<0?0:w<42?90:w<63?180:w<84?360:0};
/* расписание дня: acts — сигареты, жвачка и пропуски с подъёма по порядку. q — шаги, m — что с ними стало, i — текущий, next — его время, nextC — время следующей сигареты, from — начало ожидания.
   Неотмеченная жвачка через шаг проходит сама и сигарету не держит. Покурил раньше — ближайшая сигарета плана становится жвачкой */
function skSched(seq,gapMin,wake,acts,now){const q=seq.split(""),m=[],gap=gapMin*6e4,chew=SK.gum*6e4;let i=0,next=wake+SK.first*6e4,from=wake;
  const pass=(t)=>{while(q[i]==="g"&&t>=next+gap){m[i++]="miss";next+=gap}};
  acts.forEach((a)=>{pass(a.at);const k=q[i];
    if(a.k==="smoke"){if(k){if(k==="g"){const j=q.indexOf("c",i);if(j>0)q[j]="g";q[i]="c"}m[i++]="ok"}next=a.at+gap;from=a.at}
    else if(!k)return;
    else if(a.k==="gum"){if(k==="g"||a.at>=next){q[i]="g";m[i++]="ok";next=Math.max(next+gap,a.at+chew)}}
    else if(a.k==="skip"){m[i++]="skip";if(k==="c"){next=a.at+gap;from=a.at}else next+=gap}});
  pass(now);const j=q.indexOf("c",i);
  return{q:q.join(""),m,i,k:q[i]||"",next,nextC:j<0?0:next+(j-i)*gap,from,due:!!q[i]&&now>=next,gap}}
const skSeq=(d,day,st)=>{if(st.k==="m")return["",0];if(st.k!==0)return[SK_SEQ[st.k],SK.step];const e=skGumEvery(d,day);return["g".repeat(e?Math.floor(960/e)+(e===90?1:0):0),e]};
const skHelp=(d,why)=>{const l=d.ses.filter((x)=>x.why===why&&(x.out==="passed"||x.out==="smoked"));return{all:l.length,ok:l.filter((x)=>x.out==="passed").length}};

/* ---------- события ---------- */
function skApply(d,e){if(!e||!e.id||!(+e.at>0)||d.seen[e.id])return false;const at=+e.at,day=skDay(at),zero=day>=d.quit,know=()=>{if(zero&&d.ok[day]===undefined)d.ok[day]=1};
  const has=(a,id)=>a.some((x)=>x.id===id);
  if(e.k==="smoke"){if(!has(d.ev,e.id)){const x={id:e.id,ts:at,day,v:""};if(e.why)x.why=e.why;if(e.est)x.est=1;d.ev.push(x);d.ev.sort((a,b)=>a.ts-b.ts)}}
  else if(e.k==="crave"){if(!has(d.ses,e.id))d.ses.push({id:e.id,at,day,strength:0,why:e.why||"",plan:e.plan||"",out:e.out,dur:+e.dur||0});know()}
  else if(e.k==="ans"){if(e.n==null)d.ok[e.day]=0;else{const n=d.ev.filter((x)=>x.day===e.day).length;d.adj[e.day]=Math.max(0,+e.n||0)-n;d.ok[e.day]=1}}
  else if(e.k==="why"){const x=d.ev.find((v)=>v.id===e.ref);if(x)x.why=e.why}
  else if(e.k==="del"){["ev","log","ses"].forEach((k)=>{d[k]=d[k].filter((x)=>x.id!==e.ref)});d.seen[e.ref]=at}
  else if(["wake","gum","gumend","skip","ok","dunno","go"].includes(e.k)){if(!has(d.log,e.id))d.log.push({id:e.id,k:e.k,ts:at});
    if(e.k==="ok")d.ok[day]=1;else if(e.k==="dunno")d.ok[day]=0;else if(e.k==="gum"||e.k==="wake")know()}
  else return false;
  d.seen[e.id]=at;return true}

/* ---------- что сейчас ---------- */
function skNow(d,now){const day=skDay(now),st=skStage(d,day),n=skN(d,day),log=d.log.filter((x)=>skDay(x.ts)===day),evT=d.ev.filter((e)=>e.day===day);
  const lastEv=d.ev.reduce((a,e)=>!a||e.ts>a.ts?e:a,null),lastSkip=d.log.filter((x)=>x.k==="skip").reduce((a,x)=>Math.max(a,x.ts),0);
  const g=log.filter((x)=>x.k==="gum"),lastGum=g.reduce((a,x)=>Math.max(a,x.ts),0),gumOn=lastGum&&now-lastGum<SK.gum*6e4&&!log.some((x)=>x.k==="gumend"&&x.ts>=lastGum);
  let ask=null;for(let i=3;i>0&&!ask;i--){const x=skAdd(day,-i);if(x>=SK.start&&!skKnown(d,x)&&d.ok[x]===undefined)ask={day:x}}
  const acts=evT.map((e)=>({k:"smoke",at:e.ts})).concat(log.filter((x)=>x.k==="gum"||x.k==="skip").map((x)=>({k:x.k,at:x.ts}))).filter((x)=>x.at<=now).sort((a,b)=>a.at-b.at);
  /* подъём: «Проснулся» или первая отметка дня, если она раньше */
  const ws=log.filter((x)=>x.k==="wake").map((x)=>x.ts).concat(acts.slice(0,1).map((x)=>x.at)),wake=ws.length?Math.min(...ws):0,sq=skSeq(d,day,st);
  const plan=wake&&sq[0]?skSched(sq[0],sq[1],wake,acts,now):null;
  if(!ask&&st.k!==0&&day>=SK.start&&(wake||st.k==="m")){const morn=skDate(day).getTime()-3*36e5,ref=Math.max(wake||morn,...evT.map((e)=>e.ts),...log.map((x)=>x.ts),...d.ses.filter((x)=>x.day===day).map((x)=>x.at));
    if(now-ref>=Math.max(240,st.gap+120)*6e4)ask={from:ref,first:ref===morn}}
  const next=plan&&plan.nextC||0;
  const lapse=st.k===0&&lastEv&&lastEv.day>=d.quit&&now-lastEv.ts<12*36e5&&!d.log.some((x)=>x.k==="go"&&x.ts>=lastEv.ts)?lastEv:null;
  const gumNext=plan&&plan.k==="g"?plan.next:0;
  return{day,st,n,ask,next,wait:next>now,wake,plan,lapse,gums:g.length,gumOn:!!gumOn,lastGum,gumNext,toQuit:skDiff(day,d.quit)}}

/* ---------- экран: одна модель на Mac и телефон. c — начатая тяга {at,end,why} или null ---------- */
function skView(d,now,c){const s=skNow(d,now),st=s.st,V={title:"",sub:"",big:"",mid:"",path:null,list:[],bar:null,good:false,lines:[],cards:[],chips:[],btns:[],undo:null};
  const left=s.toQuit>0?"ноль через "+s.toQuit+" "+skDays(s.toQuit):"";
  const B=(t,k,main)=>V.btns.push({t,k,main:!!main}),gums=()=>{if(s.gums)V.lines.push("Жвачек сегодня: "+s.gums+(s.gums>=15?". Проверь дневной предел в инструкции":""))};
  const acts=d.ev.map((e)=>({id:e.id,ts:e.ts})).concat(d.log.filter((x)=>x.k!=="go").map((x)=>({id:x.id,ts:x.ts}))).filter((x)=>now-x.ts>=0&&now-x.ts<3*6e4).sort((a,b)=>b.ts-a.ts);
  if(acts.length)V.undo=acts[0].id;
  if(c){V.title="Хочу курить";V.sub="обычно отпускает за 5 минут";V.big=skClock(c.end-now);V.bar=Math.min(1,Math.max(0,1-(c.end-now)/(SK.crave*6e4)));
    if(now>=c.end)V.lines.push("Пять минут прошли. Как сейчас?");
    V.chips=SK_WHYS.map((w)=>({t:w,k:"c-why:"+w,on:c.why===w}));
    if(c.why){const h=skHelp(d,c.why);V.cards.push({b:"Твой план: "+d.plans[c.why],s:h.all?"помогло "+h.ok+" из "+h.all:""});
      if(c.why==="кофе")V.cards.push({b:"Жвачка — через 15 минут после кофе",s:"с кофе она почти не действует"})}
    else V.lines.push("Из-за чего?");
    B("Отпустило","c-ok",1);B("Взял жвачку","c-gum");B("Покурил","c-smoke");if(now>=c.end)B("Ещё 5 минут","c-more");V.undo=null;return V}
  if(s.gumOn){V.title="Жвачка";V.sub="сегодня "+s.gums+"-я";V.big=skClock(s.lastGum+SK.gum*6e4-now);V.bar=(now-s.lastGum)/(SK.gum*6e4);
    V.cards.push({b:"Жуй медленно",s:"до покалывания во рту"},{b:"Положи за щёку",s:"покалывание прошло — жуй снова"});V.lines.push("Пока жуёшь: без кофе, еды и напитков");
    B("Закончил","gumend",1);B("Покурил","smoke");return V}
  if(s.ask){V.title=s.ask.day?skDm(s.ask.day):"С возвращением";V.sub=s.ask.day?"день не отмечен":"давно не было отметок";
    V.mid=s.ask.day?"Сколько было сигарет?":s.ask.first?"Сколько было с утра?":"Сколько было с "+skHm(s.ask.from)+"?";
    const k=s.ask.day?"a-day:"+s.ask.day+":":"a-now:"+s.ask.from+":";
    V.chips=[0,1,2,3,4].map((n)=>({t:String(n),k:k+n})).concat([{t:"Больше",k:k+"more"},{t:"Не помню",k:k+"x"}]);
    V.lines.push("Ответь примерно, точность не важна");return V}
  if(s.lapse){V.title=s.n>1?"Сегодня "+s.n+" "+skCig(s.n):"Одна сигарета";V.sub=skHm(s.lapse.ts);V.mid="Следующую не курим";
    V.lines.push("Чистые дни остаются в счёте. Что случилось?");V.chips=SK_WHYS.map((w)=>({t:w,k:"why:"+s.lapse.id+":"+w,on:s.lapse.why===w}));
    if(s.lapse.why)V.cards.push({b:"Если снова "+s.lapse.why+": "+d.plans[s.lapse.why],s:""});
    B("Продолжаю","go",1);B("Хочу курить","crave");B("Покурил","smoke");return V}
  const pl=s.plan;if(pl){V.path={q:pl.q,m:pl.m,i:pl.i};for(let j=pl.i;j<pl.q.length;j++)V.list.push({t:skHm(pl.next+(j-pl.i)*pl.gap),k:pl.q[j]})}
  if(!s.wake&&st.k!=="m"&&skSeq(d,s.day,st)[0]){const n=st.k===0?skCleanDays(d,s.day):0,g=skSeq(d,s.day,st)[0];V.good=st.k===0;V.title="Доброе утро";V.sub=left;V.path={q:g,m:[],i:-1};
    V.mid=st.k===0?(n?n+" "+skDays(n)+" без сигарет":"Первый день без сигарет"):"Сегодня "+st.n+" "+skCig(st.n)+(st.g?" и "+st.g+" "+skPl(st.g,"жвачка","жвачки","жвачек"):"");
    V.lines.push("Нажми, когда встал: расписание пойдёт от этой минуты");B("Проснулся","wake",1);B(st.k===0?"Хочу курить":"Уже покурил",st.k===0?"crave":"smoke");return V}
  if(st.k===0){const n=skCleanDays(d,s.day),sv=skSaved(d,s.day),w=skDiff(d.quit,s.day);V.good=true;V.title="Без сигарет";V.sub="с "+skDm(d.quit);
    V.big=n?n+" "+skDays(n):w?"Начинаем снова":"Первый день";V.bar=Math.min(1,n/7);
    V.lines.push(n<7?"Первая неделя самая трудная: осталось "+(7-n)+" "+skDays(7-n):"Не выкурено около "+sv+" "+skPl(sv,"сигареты","сигарет","сигарет"));
    if(/-12-31$|-01-01$/.test(s.day))V.cards.push({b:"План на праздник: "+d.plans["алкоголь"],s:""});
    if(s.gumNext)V.cards.push(s.gumNext<=now?{b:"Пора взять жвачку",s:"не жди, пока потянет"}:{b:"Жвачка в "+skHm(s.gumNext),s:"не жди, пока потянет"});
    gums();B("Хочу курить","crave",1);B("Взял жвачку","gum");B("Сорвался","smoke");return V}
  if(!st.gap){V.title="Замер";V.sub=left;V.big=String(s.n);V.lines.push(skCig(s.n)+" сегодня. Кури как обычно, но отмечай каждую. План с "+skDm(skAdd(d.quit,-9)));
    V.cards.push({b:"Попробуй одну жвачку",s:"научись жевать её до начала плана"});gums();B("Покурил","smoke",1);B("Взял жвачку","gum");return V}
  V.sub=left;const cnt="Сигарет "+s.n+" из "+st.n,share=()=>Math.min(1,Math.max(0,(now-pl.from)/(pl.nextC-pl.from))),C=pl.nextC?skHm(pl.nextC):"",after=pl.q[pl.i+1]?skHm(pl.k==="c"?now+pl.gap:pl.next+pl.gap):"";
  if(s.toQuit===1)V.cards.push({b:"Завтра первый день без сигарет",s:"вечером убери пачку, зажигалку и пепельницу"});
  if(!pl.k){V.title="План на сегодня выполнен";V.mid="Дальше до утра без сигарет";V.bar=1;V.lines.push(cnt);B("Хочу курить","crave",1);B("Взял жвачку","gum");B("Покурил","smoke")}
  else if(pl.due&&pl.k==="c"){V.title="Пора";V.big="Сигарета";V.bar=1;V.lines.push(after?"Потом "+(pl.q[pl.i+1]==="g"?"жвачка":"сигарета")+" в "+after:"Это последняя на сегодня",cnt);B("Покурил","smoke",1);B("Пропущу","skip")}
  else if(pl.due){V.title="Пора";V.big="Жвачка";if(C){V.bar=share();V.lines.push("Сигарета в "+C)}V.lines.push(cnt);B("Взял жвачку","gum",1);B("Пропущу","skip");B("Покурил","smoke")}
  else{V.title=C?"До сигареты":"До жвачки";V.big=skClock((pl.nextC||pl.next)-now);if(C)V.bar=share();V.lines.push(C?"Сигарета в "+C+(pl.k==="g"?", сначала жвачка в "+skHm(pl.next):""):"Сигареты на сегодня закончились",cnt);
    B("Хочу раньше","crave",1);B("Взял жвачку","gum");B("Покурил","smoke")}
  return V}

/* нажатие → {c: новая тяга, ev: события}. id — префикс источника (a — Mac, f — телефон) */
let SK_I=0;
function skAct(d,key,now,c,pre){const id=()=>pre+now.toString(36)+(SK_I++).toString(36)+Math.random().toString(36).slice(2,6),E=(k,o)=>Object.assign({id:id(),k,at:now},o||{}),p=key.split(":"),k=p[0];
  const end=(out)=>E("crave",{at:c.at,out,why:c.why||"",plan:c.why?d.plans[c.why]:"",dur:now-c.at});
  if(k==="crave")return{c:{at:now,end:now+SK.crave*6e4,why:""},ev:[]};
  if(k==="c-why")return{c:Object.assign({},c,{why:p[1]}),ev:[]};
  if(k==="c-more")return{c:Object.assign({},c,{end:now+SK.crave*6e4}),ev:[]};
  if(k==="c-ok")return{c:null,ev:[end("passed")]};
  if(k==="c-gum")return{c:null,ev:[end("gum"),E("gum")]};
  if(k==="c-smoke")return{c:null,ev:[end("smoked"),E("smoke",{why:c.why||""})]};
  if(k==="why")return{c,ev:[E("why",{ref:p[1],why:p[2]})]};
  if(k==="undo")return{c,ev:[E("del",{ref:p[1]})]};
  if(k==="a-day")return{c,ev:[E("ans",{day:p[1],n:p[2]==="x"?null:+p[2]})]};
  if(k==="a-now"){if(p[2]==="x")return{c,ev:[E("dunno")]};const n=+p[2],f=+p[1];if(!n)return{c,ev:[E("ok")]};
    const out=[];for(let i=1;i<=n;i++)out.push(E("smoke",{at:Math.round(f+(now-f)*i/(n+1)),est:1}));out.push(E("ok"));return{c,ev:out}}
  return{c,ev:[E(k)]}}

/* рисует панель в host и обновляет часы раз в секунду, не трогая кнопки, пока экран не сменился */
function skPaint(host,V,tap){const mk=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
  const sig=JSON.stringify(Object.assign({},V,{big:/^\d+(:\d\d)+$/.test(V.big)?"#":V.big,bar:V.bar==null?null:1}));
  if(host._sig!==sig){host._sig=sig;host.textContent="";host.classList.add("sk");host.classList.toggle("good",V.good);
    const h=mk("div","sk-h");h.append(mk("b",null,V.title),mk("small",null,V.sub));host.appendChild(h);
    if(V.big)host.appendChild(mk("div","sk-big"));if(V.mid)host.appendChild(mk("div","sk-mid",V.mid));
    if(V.bar!=null){const b=mk("div","sk-bar");b.appendChild(mk("i"));host.appendChild(b)}
    const btn=(cls,o)=>{const b=mk("button",cls,o.t);b.type="button";b.onclick=(e)=>{e.stopPropagation();tap(o.k)};return b};
    if(V.path){const b=mk("div","sk-path");b.setAttribute("role","img");b.setAttribute("aria-label","План дня: пройдено "+Math.max(0,V.path.i)+" из "+V.path.q.length);V.path.q.split("").forEach((k,i)=>b.appendChild(mk("i",k+(i<V.path.i?" "+(V.path.m[i]==="ok"?"ok":"miss"):i===V.path.i?" now":""))));host.appendChild(b)}
    V.lines.forEach((x)=>host.appendChild(mk("p",null,x)));
    V.cards.forEach((x)=>{const q=mk("div","sk-card");q.appendChild(mk("b",null,x.b));if(x.s)q.appendChild(mk("small",null,x.s));host.appendChild(q)});
    if(V.chips.length){const q=mk("div","sk-chips");V.chips.forEach((o)=>{const b=btn("sk-chip"+(o.on?" on":""),o);if("on" in o)b.setAttribute("aria-pressed",o.on?"true":"false");q.appendChild(b)});host.appendChild(q)}
    if(V.list.length){const q=mk("div","sk-list");V.list.forEach((x)=>{const l=mk("span");l.append(mk("b",null,x.t),mk("i",x.k),mk("span",null,x.k==="c"?"сигарета":"жвачка"));q.appendChild(l)});host.appendChild(q)}
    const f=mk("div","sk-foot");if(V.undo)f.appendChild(btn("sk-undo",{t:"Отменить последнюю отметку",k:"undo:"+V.undo}));
    if(V.btns.length){const q=mk("div","sk-btns");V.btns.forEach((o)=>q.appendChild(btn("sk-btn"+(o.main?" main":""),o)));f.appendChild(q)}host.appendChild(f)}
  const g=host.querySelector(".sk-big"),i=host.querySelector(".sk-bar i");if(g&&g.textContent!==V.big)g.textContent=V.big;if(i)i.style.width=Math.round(Math.max(0,Math.min(1,V.bar))*1000)/10+"%"}
/* «Больше» — спросить число */
function skMore(key){if(!/:more$/.test(key))return key;const n=parseInt(prompt("Сколько примерно?","5"),10);return n>=0&&n<=80?key.replace(/more$/,n):null}
