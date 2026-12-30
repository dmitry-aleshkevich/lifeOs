/* ---------- Программы: план из шагов → одна задача в день с инструкцией; режим «Веди меня» (голос, таймеры, сигналы) ----------
   S.programs=[{id,name,icon,start,pos,paused,done,log:[{i,day,fb}],steps:[{t,min,stage,wd?,gap?,guide:[[текст,сек,подсказка?]],norm,stop}]}]
   Программы составляет Claude в чате и отдаёт кодом (JSON) → «＋ Программа» → вставить. */
function progEnsure(){if(!Array.isArray(S.programs))S.programs=[];return S.programs}
function progStep(p){return p.steps[Math.min(p.pos,p.steps.length-1)]}
/* подходит ли сегодня шаг: дни недели (wd) и/или промежуток после прошлого раза (gap, дней) */
function progToday(p,day){if(p.paused||p.done||p.skip===day||p.pos>=p.steps.length)return false;if(p.start&&day<p.start)return false;
  const s=progStep(p),wd=fromISO(day).getDay();if(Array.isArray(s.wd)&&s.wd.length&&!s.wd.includes(wd))return false;
  const last=(p.log||[]).filter((l)=>l.day<day).map((l)=>l.day).sort().pop();
  if(s.gap&&last&&Math.round((fromISO(day)-fromISO(last))/864e5)<s.gap)return false;
  return!(p.log||[]).some((l)=>l.day===day)}
function progName(p,s){return s.t+(s.min?" · "+s.min+" мин":"")}
/* задачи программ на сегодня; вчерашние несделанные убираются (шаг не сгорает — придёт снова) */
function progTasks(){const a=smAuto();   /* сначала авто-отметки курения */
  return progDayTasks()||a}
function progDayTasks(){if(!S||!Array.isArray(S.tasks))return false;const day=dayISO();let ch=false;progEnsure();
  const old=S.tasks.filter((t)=>t.prog&&t.pday<day&&!t.done);if(old.length){S.tasks=S.tasks.filter((t)=>!old.includes(t));ch=true}
  S.programs.forEach((p)=>{const id="prg-"+p.id+"-"+day;if(S.tasks.some((t)=>t.id===id))return;if(!progToday(p,day))return;
    const s=progStep(p),t=Object.assign(task({name:progName(p,s),min:s.min||0}),{id,type:"дела",where:"today",due:day,prog:p.id,pi:p.pos,pday:day});
    S.tasks.push(t);ch=true});
  return ch}
const progOf=(t)=>t&&t.prog?(S.programs||[]).find((p)=>p.id===t.prog):null;
/* убрал сегодняшнюю задачу программы — сегодня она больше не появится, завтра придёт сама (20.12, п. 149) */
const progSkip=(t)=>{const p=progOf(t);if(p)p.skip=t.pday||dayISO()};
/* отметка задачи → шаг засчитан, потом «Как прошло?» */
function progDone(t,fb){const p=progOf(t);if(!p)return;p.log=p.log||[];if(p.log.some((l)=>l.day===t.pday))return;
  p.log.push({i:t.pi,day:t.pday,fb:fb||""});p.pos=Math.min(p.steps.length,(t.pi|0)+1);if(p.pos>=p.steps.length)p.done=dayISO()}
function progFb(t,fb){const p=progOf(t);if(!p)return;const l=(p.log||[]).find((x)=>x.day===t.pday);if(l)l.fb=fb;
  /* «тяжело» два раза подряд → шаг повторяется */
  const last=p.log.slice(-2);if(fb==="hard"&&last.length===2&&last.every((x)=>x.fb==="hard")&&p.pos>0){p.pos--;p.done=null}save();render()}
function progAsk(t){closePop();const p=el("div","pop progfb");p.appendChild(el("b",null,"Как прошло?"));
  [["easy","😌 Легко"],["ok","🙂 Норм"],["hard","😬 Тяжело"]].forEach(([k,n])=>{const b=button("pf",n);b.onclick=()=>{p.remove();progFb(t,k)};p.appendChild(b)});
  p.style.cssText="position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:400;display:flex;gap:8px;align-items:center;padding:10px 14px";
  document.body.appendChild(p);setTimeout(()=>p.remove(),20000)}
function progReopen(t){const p=progOf(t);if(p){p.log=(p.log||[]).filter((l)=>l.day!==t.pday);p.pos=t.pi|0;p.done=null}}
/* 11.12 (OPEN п. 48): «счёт или ▶» — справа цифры, при наведении на фишку/карточку вместо них ▶ «Веди меня» */
function prgSlot(txt,go){const w=el("span","pgs");w.appendChild(el("em","pgs-n",txt));
  if(go){const g=button("prggo pgs-go","▶");g.title="Веди меня";g.setAttribute("aria-label","Веди меня");g.onclick=(e)=>{e.stopPropagation();if(!UI.homeEdit)go()};w.appendChild(g);w.classList.add("can")}
  return w}
/* карточка: фишка программы — клик открывает программу, ▶ по наведению — «Веди меня» */
function progChip(li,t,opt){const p=progOf(t);if(!p)return;
  const meta=li.querySelector(".meta"),c=el("span","chip prgchip hvgo");c.appendChild(el("span",null,(p.icon||"◎")+" "+p.name));
  const can=!t.done&&(progStep(p).guide||[]).length;c.appendChild(prgSlot(((t.pi|0)+1)+"/"+p.steps.length,can?()=>guideRun(t):null));
  c.title="Открыть программу"+(can?" · ▶ — Веди меня":"");c.onclick=(e)=>{e.stopPropagation();progOpen(p)};
  /* канбан (opt.v): в карточке сетка по порядку детей — лишний элемент рядом с названием сдвигал его вправо (08.12); там значок — в строку под названием */
  const nm=li.querySelector(".nm");if(opt&&opt.v&&meta)meta.appendChild(c);else if(nm)nm.after(c);else li.appendChild(c)}
/* инструкция шага: шаги, норма, стоп, завтра */
function progStepBox(p,i){const s=p.steps[i],w=el("div","prg-step");if(!s)return w;
  w.appendChild(el("div","prg-h",(s.stage?s.stage+" · ":"")+"день "+(i+1)+" из "+p.steps.length));
  const ol=el("ol","prg-g");(s.guide||[]).forEach(([tx,sec])=>{const li=el("li");li.append(el("span",null,tx));if(sec)li.appendChild(el("b",null,secTxt(sec)));ol.appendChild(li)});w.appendChild(ol);
  if(s.norm)w.appendChild(el("div","prg-n","Норма: "+s.norm));if(s.stop)w.appendChild(el("div","prg-stop","Стоп, если: "+s.stop));
  const nx=p.steps[i+1];if(nx)w.appendChild(el("div","prg-nx","Дальше: "+progName(p,nx)));return w}
const secTxt=(s)=>Math.floor(s/60)+":"+String(s%60).padStart(2,"0");
function progSheet(t){const p=progOf(t);if(!p)return;closePop();const b=el("div","pop prgsheet");
  const h=el("div","prg-top");h.append(el("b",null,(p.icon||"◎")+" "+p.name));const x=button("prg-x","✕");x.onclick=()=>b.remove();h.appendChild(x);b.appendChild(h);
  b.appendChild(el("div","prg-tt",t.name));b.appendChild(progStepBox(p,t.pi|0));
  if(!t.done&&(progStep(p).guide||[]).length){const g=button("prggo big","▶ Веди меня");g.onclick=()=>{b.remove();guideRun(t)};b.appendChild(g)}
  b.addEventListener("click",(e)=>e.stopPropagation());document.body.appendChild(b)}
/* ---------- страница «Программы»: список и страница каждой программы (этапы, дни, оценки, календарь, заметки) ---------- */
function progOpen(p){UI.view="prog";UI.progId=p?p.id:null;UI.progDay=null;render()}
const progTodayTask=(p)=>S.tasks.find((t)=>t.prog===p.id&&t.pday===dayISO());
function progStatus(p){if(p.kind==="smoke")return smNow(p).tx;return p.done?"завершена "+p.done:p.paused?"на паузе":"день "+Math.min(p.pos+1,p.steps.length)+" из "+p.steps.length}
function progStages(p){const st=[];p.steps.forEach((s,i)=>{const k=s.stage||"";let g=st[st.length-1];if(!g||g.k!==k){g={k,a:i,n:0};st.push(g)}g.n++});return st}
function renderProgPage(v){progEnsure();let p=UI.progId&&S.programs.find((x)=>x.id===UI.progId);if(UI.progId&&!p)UI.progId=null;
  const w=el("div","pgw"),top=el("div","pg-top"),back=button("prg-b",p?"‹ Программы":"‹ Главная");
  back.onclick=()=>{if(p)UI.progId=null;else UI.view="home";render()};top.appendChild(back);
  if(!p){top.appendChild(el("h2",null,"Программы"));const add=button("prggo","＋ Программа");add.onclick=progAdd;top.appendChild(add);w.appendChild(top);
    if(!S.programs.length)w.appendChild(el("div","fin-empty","Программ пока нет. Добавь готовую через «＋» — задачи будут приходить по дням с инструкцией."));
    if(!smokeOf()){const sc=el("div","pgc smk"),tx=el("div","pgc-t");tx.append(icoLabel(el("b"),"🚭 Не курю"),el("small",null,"сразу и насовсем: счёт, путь и что делать, когда потянет"));const go=button("prggo","Запустить");go.onclick=()=>{const q=smokeAdd();progOpen(q)};sc.append(tx,go);w.appendChild(sc)}
    S.programs.slice().sort((a,b)=>(a.done?1:0)-(b.done?1:0)).forEach((q)=>{const c=el("div","pgc"+(q.done?" fin":"")),f=q.kind?0:Math.min(1,q.pos/q.steps.length),td=progTodayTask(q);
      const tx=el("div","pgc-t");tx.append(el("b",null,(q.icon||"◎")+" "+q.name),el("small",null,progStatus(q)+(td&&!q.paused?(td.done?" · сегодня ✓":" · сегодня: "+td.name):"")));
      const bar=el("div","cnt-bar"),i=el("i");i.style.width=(f*100)+"%";bar.appendChild(i);c.append(tx,bar);
      if(!q.kind){c.classList.add("hvgo");c.appendChild(prgSlot(Math.min(q.pos+1,q.steps.length)+"/"+q.steps.length,td&&!td.done&&(progStep(q).guide||[]).length?()=>guideRun(td):null))}
      c.onclick=()=>progOpen(q);w.appendChild(c)});
    v.appendChild(w);return}
  if(p.kind==="smoke"){smokePage(v,p,w,top);return}
  const ti=el("div","pg-ti");ti.append(el("h2",null,(p.icon||"◎")+" "+p.name),el("small",null,progStatus(p)));top.appendChild(ti);w.appendChild(top);
  const st=progStages(p);if(st.length>1){const r=el("div","prg-ph");st.forEach((g)=>{const d=el("div"),i=el("i"),f=Math.max(0,Math.min(1,(p.pos-g.a)/g.n));i.style.setProperty("--f",(f*100)+"%");d.append(i,el("small",null,g.k));r.appendChild(d)});w.appendChild(r)}
  const cols=el("div","pg-cols"),L=el("div","pg-days");
  p.steps.forEach((s,i)=>{const l=(p.log||[]).find((x)=>x.i===i),open=UI.progDay===i,r=el("div","pd"+(i<p.pos?" ok":i===p.pos&&!p.done?" now":"")+(open?" open":""));
    r.append(el("span",null,i<p.pos?"✓":i===p.pos&&!p.done?"●":"○"),el("b",null,"День "+(i+1)+" · "+progName(p,s)),el("small",null,l&&l.fb?{easy:"легко",ok:"норм",hard:"тяжело"}[l.fb]:i===p.pos&&!p.done?"следующий":""));
    r.onclick=()=>{UI.progDay=open?null:i;render()};L.appendChild(r);if(open)L.appendChild(progStepBox(p,i))});
  cols.appendChild(L);
  const R=el("div","pg-side"),box=(a,b)=>{const x=el("div","stat");x.append(el("small",null,a),typeof b==="string"?el("b",null,b):b);R.appendChild(x);return x};
  const lg=p.log||[],cnt=(k)=>lg.filter((x)=>x.fb===k).length;
  box("Пройдено",Math.min(p.pos,p.steps.length)+" из "+p.steps.length+(p.start?" · с "+dm(p.start):""));
  box("Как идёт",cnt("easy")+" легко · "+cnt("ok")+" норм · "+cnt("hard")+" тяжело");
  const dots=el("div","pg-dots");p.steps.forEach((s,i)=>{const l=lg.find((x)=>x.i===i);dots.appendChild(el("i",i<p.pos?(l&&l.fb==="hard"?"y h":"y"):i===p.pos&&!p.done?"n":""))});box("Календарь программы",dots);
  const nt=el("textarea","pg-nt");nt.placeholder="Как ощущения? Что заметил?";nt.value=p.notes||"";nt.onblur=()=>{if(nt.value!==(p.notes||"")){p.notes=nt.value;save()}};nt.onclick=(e)=>e.stopPropagation();box("Заметки",nt);
  cols.appendChild(R);w.appendChild(cols);
  const bt=el("div","prg-btns"),td=progTodayTask(p);
  if(td&&!td.done&&(progStep(p).guide||[]).length){const g=button("prggo big","▶ Веди меня");g.onclick=()=>guideRun(td);bt.appendChild(g)}
  const ps=icoLabel(button("prg-b"),p.paused?"▶ Продолжить":"⏸ Пауза"),dl=icoLabel(button("prg-b"),"🗑 Удалить");
  ps.onclick=()=>{p.paused=!p.paused;if(p.paused)S.tasks=S.tasks.filter((t)=>!(t.prog===p.id&&!t.done));else progTasks();save();render()};
  dl.onclick=()=>{if(!confirm("Удалить программу «"+p.name+"»?"))return;S.programs=S.programs.filter((q)=>q!==p);S.tasks=S.tasks.filter((t)=>!(t.prog===p.id&&!t.done));UI.progId=null;save();render()};
  bt.append(ps,dl);w.appendChild(bt);v.appendChild(w)}
/* добавить программу: вставить код из чата */
function progAdd(){closePop();const b=el("div","pop prgsheet");const h=el("div","prg-top");h.append(el("b",null,"＋ Программа"));const x=button("prg-x","✕");x.onclick=()=>b.remove();h.appendChild(x);b.appendChild(h);
  b.appendChild(el("div","prg-h","Попроси Claude в чате составить программу и вставь сюда код, который он даст."));
  const ta=el("textarea","prg-ta");ta.placeholder='{"name":"Ледяная ванна","steps":[…]}';b.appendChild(ta);
  const err=el("div","prg-stop");err.hidden=true;b.appendChild(err);
  const ok=button("prggo big","Добавить");ok.onclick=()=>{try{const p=progImport(ta.value);b.remove();save();progOpen(p)}catch(e){err.hidden=false;err.textContent="Не получилось прочитать код: "+e.message}};
  b.appendChild(ok);
  const ex=button("prg-b","Пример: ❄ Ледяная ванна за 4 недели");ex.style.marginTop="8px";ex.onclick=()=>{ta.value=JSON.stringify(progSampleIce())};b.appendChild(ex);
  b.addEventListener("click",(e)=>e.stopPropagation());document.body.appendChild(b);ta.focus()}
function progImport(txt){const o=typeof txt==="string"?JSON.parse(txt.slice(txt.indexOf("{"),txt.lastIndexOf("}")+1)):txt;
  if(!o||!o.name||!Array.isArray(o.steps)||!o.steps.length)throw new Error("нет названия или шагов");
  o.steps.forEach((s,i)=>{if(!s.t)throw new Error("у шага "+(i+1)+" нет названия");s.guide=(s.guide||[]).map((g)=>Array.isArray(g)?g:[g.t||String(g),g.sec||0,g.tip||""])});
  const p={id:"p"+Date.now().toString(36),name:o.name,icon:o.icon||"◎",start:o.start||dayISO(),pos:0,paused:false,done:null,log:[],steps:o.steps};
  progEnsure().push(p);progTasks();return p}
/* виджет на главной */
function hProg(){const list=progEnsure().filter((p)=>!p.done&&!p.kind),b=hBox("Программы",list.length?"активных "+list.length:"","hprog");
  b.querySelector(".hb-h h3").style.cursor="pointer";b.querySelector(".hb-h h3").title="Все программы";b.querySelector(".hb-h h3").onclick=(e)=>{if(UI.homeEdit)return;e.stopPropagation();progOpen(null)};
  const add=button("cnt-gear","＋");add.title="Добавить программу";add.onclick=(e)=>{e.stopPropagation();progAdd()};b.querySelector(".hb-h").appendChild(add);
  if(!list.length)b.appendChild(el("div","fin-empty","Программ пока нет. Добавь готовую через «＋» — задачи будут приходить по дням с инструкцией."));
  list.forEach((p)=>{const r=el("div","hpr"),f=Math.min(1,p.pos/p.steps.length),s=progStep(p),today=S.tasks.find((t)=>t.prog===p.id&&t.pday===dayISO());
    const bar=el("div","cnt-bar"),i=el("i");i.style.width=(f*100)+"%";bar.appendChild(i);
    const tx=el("div","hpr-t");tx.append(el("b",null,(p.icon||"◎")+" "+p.name),el("small",null,(p.paused?"пауза · ":"")+"день "+Math.min(p.pos+1,p.steps.length)+"/"+p.steps.length+(today?today.done?" · сегодня ✓":" · сегодня: "+s.t:"")));
    r.append(tx,bar);
    r.classList.add("hvgo");r.appendChild(prgSlot(Math.min(p.pos+1,p.steps.length)+"/"+p.steps.length,today&&!today.done&&(s.guide||[]).length?()=>guideRun(today):null));
    r.onclick=()=>{if(!UI.homeEdit)progOpen(p)};b.appendChild(r)});
  return b}
HW.prog={t:"Программы",size:"M",make:()=>hProg()};

/* ---------- «Веди меня»: голос + таймер каждого шага + сигналы; экран не гаснет ---------- */
const GUIDE={on:false};
function gSay(tx){try{const sy=window.speechSynthesis;if(!sy)return;sy.cancel();const u=new SpeechSynthesisUtterance(tx);u.lang="ru-RU";u.rate=.92;
  const v=sy.getVoices().filter((x)=>/^ru/i.test(x.lang));const best=v.find((x)=>/enhanced|premium|улучш/i.test(x.name))||v[0];if(best)u.voice=best;sy.speak(u)}catch{}}
function gBeep(ms,f){try{GUIDE.ac=GUIDE.ac||new (window.AudioContext||window.webkitAudioContext)();const a=GUIDE.ac,o=a.createOscillator(),g=a.createGain();
  o.frequency.value=f||880;o.connect(g);g.connect(a.destination);g.gain.setValueAtTime(.25,a.currentTime);g.gain.exponentialRampToValueAtTime(.001,a.currentTime+ms/1000);o.start();o.stop(a.currentTime+ms/1000)}catch{}}
function guideRun(t){const p=progOf(t);if(!p)return;const s=p.steps[t.pi|0];if(!s||!(s.guide||[]).length)return;closePop();guideStop();
  const G=Object.assign(GUIDE,{on:true,t,steps:s.guide,i:-1,left:0,pause:false,last:0,warn:{}});
  const v=el("div","guide");v.innerHTML='<div class="gd-top"><span class="gd-n"></span><button class="gd-x" aria-label="Закрыть">✕</button></div><div class="gd-t"></div><div class="gd-c"></div><div class="gd-tip"></div><div class="gd-bar"><i></i></div><div class="gd-btns"><button class="gd-prev">‹</button><button class="gd-pp">Пауза</button><button class="gd-next">›</button></div>';
  document.body.appendChild(v);G.v=v;
  v.querySelector(".gd-x").onclick=(e)=>{e.stopPropagation();guideStop()};
  v.querySelector(".gd-next").onclick=(e)=>{e.stopPropagation();guideGo(G.i+1)};
  v.querySelector(".gd-prev").onclick=(e)=>{e.stopPropagation();guideGo(Math.max(0,G.i-1))};
  const pp=()=>{G.pause=!G.pause;v.classList.toggle("paused",G.pause);v.querySelector(".gd-pp").textContent=G.pause?"Дальше":"Пауза";if(G.pause)try{speechSynthesis.cancel()}catch{}};
  v.querySelector(".gd-pp").onclick=(e)=>{e.stopPropagation();pp()};v.querySelector(".gd-c").onclick=pp;
  let sx=0;v.addEventListener("touchstart",(e)=>{sx=e.touches[0].clientX},{passive:true});v.addEventListener("touchend",(e)=>{const d=e.changedTouches[0].clientX-sx;if(d<-60)guideGo(G.i+1);else if(d>60)guideGo(Math.max(0,G.i-1))});
  try{navigator.wakeLock&&navigator.wakeLock.request("screen").then((w)=>G.lock=w).catch(()=>{})}catch{}
  gBeep(1,440);guideGo(0);G.last=Date.now();G.iv=setInterval(guideTick,250)}
function guideGo(i){const G=GUIDE;if(!G.on)return;if(i>=G.steps.length)return guideEnd();G.i=i;const [tx,sec,tip]=G.steps[i];G.left=(sec||0)*1000;G.total=G.left;G.warn={};G.last=Date.now();
  G.v.querySelector(".gd-n").textContent="Шаг "+(i+1)+" из "+G.steps.length;G.v.querySelector(".gd-t").textContent=tx;G.v.querySelector(".gd-tip").textContent=tip||"";
  gSay("Шаг "+(i+1)+". "+tx+(sec?". "+secWords(sec):"")+(tip?". "+tip:""));guidePaint()}
function secWords(s){const m=Math.floor(s/60),r=s%60,w=(n,a,b,c)=>n%10===1&&n%100!==11?a:n%10>=2&&n%10<=4&&(n%100<10||n%100>=20)?b:c;
  return(m?m+" "+w(m,"минута","минуты","минут"):"")+(m&&r?" ":"")+(r?r+" "+w(r,"секунда","секунды","секунд"):"")}
function guideTick(){const G=GUIDE;if(!G.on)return;const n=Date.now(),dt=n-G.last;G.last=n;if(G.pause||!G.total)return guidePaint();
  G.left-=dt;const s=Math.ceil(G.left/1000);
  if(G.total>30000&&s===10&&!G.warn[10]){G.warn[10]=1;gSay("Осталось десять секунд")}
  if(s<=3&&s>=1&&!G.warn["b"+s]){G.warn["b"+s]=1;gBeep(120,880)}
  if(G.left<=0){gBeep(600,1320);guideGo(G.i+1);return}
  guidePaint()}
function guidePaint(){const G=GUIDE;if(!G.v)return;const s=Math.max(0,Math.ceil(G.left/1000));
  G.v.querySelector(".gd-c").textContent=G.total?secTxt(s):"—";G.v.querySelector(".gd-bar i").style.width=G.total?(100*(1-G.left/G.total))+"%":"100%"}
function guideEnd(){const G=GUIDE,t=G.t;gSay("Готово. Отличная работа");guideStop();if(t&&!t.done){pushUndo();complete(t)}}
function guideStop(){const G=GUIDE;clearInterval(G.iv);if(G.v)G.v.remove();G.v=null;G.on=false;try{G.lock&&G.lock.release()}catch{}G.lock=null}
/* пример для старта: ледяная ванна за 4 недели */
function progSampleIce(){const steps=[],ct=(d,cold)=>[["Тёплая вода — прогрейся, дыши спокойно",120],["Прохладная: ступни и руки, потом плечи и спина",cold,"Дыши ровно, не задерживай дыхание"],["Снова тёплая",60],["Прохладная, закончи на ней",cold+10],["Разотрись полотенцем, не грейся сразу под горячей",0]];
  for(let d=0;d<7;d++)steps.push({t:"Контрастный душ",min:5,stage:"Привыкание",guide:ct(d,15+d*5),norm:"бодрость и тепло через 5–10 минут",stop:"головокружение, онемение, дрожь дольше 15 минут"});
  for(let d=0;d<7;d++)steps.push({t:"Холодный душ",min:5,stage:"Холодный душ",guide:[["Тёплая вода — прогрейся",60],["Холодная: ноги, руки, грудь, спина",60+d*10,"Медленный выдох через рот"],["Разотрись полотенцем",0]],norm:"дыхание успокаивается за 20–30 секунд",stop:"боль в груди, онемение"});
  for(let d=0;d<7;d++)steps.push({t:"Холодная ванна",min:10,stage:"Холодная ванна",gap:2,guide:[["Набери прохладную ванну, 15–18 градусов",0],["Сядь до пояса, дыши",30],["Погрузись до плеч",90+d*10,"Длинный выдох, плечи вниз"],["Выйди, разотрись, тёплая одежда",0]],norm:"дрожь проходит за 10 минут",stop:"головокружение, сильная дрожь"});
  for(let d=0;d<7;d++)steps.push({t:"Ледяная ванна",min:15,stage:"Ледяная ванна",wd:[1,3,5],guide:[["Ванна 8–12 градусов, добавь лёд",0],["Погрузись до плеч, первые 30 секунд — только дыхание",30,"Выдох длиннее вдоха"],["Сиди спокойно",150+d*20],["Выйди, разотрись, тёплая одежда, двигайся",0]],norm:"согреешься за 15 минут",stop:"боль в груди, путаница в мыслях"});
  return{name:"Ледяная ванна",icon:"❄",steps}}
