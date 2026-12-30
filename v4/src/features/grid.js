/* ---------- 30.12 (OPEN п. 192, макет ~/dev/lifeos-role/page5) · «День» сеткой: что стоит в дне и действия ----------
   Своего расписания у сетки нет: сегодня время считает та же лента (lnCalc, features/lane.js), поэтому окошко на Mac, виджет и прежний вид видят один и тот же день.
   Дело, которое поставили руками, держит место: t.at + lnHold(id,"at"). Другие дни — тот же lnFlow по датам дел, шаблону дня и блокам.
   gdPlan(d, ov) → {items, over, end}: ov {id, d, t, m, only} — как будет, если дело поставить туда (показ при перетаскивании, в данные не пишет).
   Дело сетки: {id, x — задача, n, t, m, c — цвет, e — эмодзи, pin — ровно, hold — место держим, done, lt — ждёт решения, run, virt — появится само}. Рисует screens/grid.js. */
const GD_BEG=600,GD_LIM=()=>1260+bedRel();
const gdPl=(n,a,b,c)=>plRu(n,[a,b,c]);
const gdMin=(m)=>{m=Math.round(m);return m<60?m+" мин":m%60?Math.floor(m/60)+" ч "+m%60+" мин":m/60+" "+gdPl(m/60,"час","часа","часов")};
const gdDn=(d)=>{const t=dayISO();return d===t?"сегодня":d===addDays(t,1)?"завтра":d===addDays(t,2)?"послезавтра":fromISO(d).getDate()+" "+MONN[fromISO(d).getMonth()]};
const gdCol=(t)=>{if(t.bk)return "var(--bk-"+bkCol(t)+")";if(t.type==="работа")return "var(--pc-blue)";const p=t.project&&(S.projects||[]).find((x)=>x.id===t.project);return p?gdPc(p):"#93a6ba"};
const gdPc=(p)=>"var(--pc-"+(p.color||"gray")+")";
const gdIt=(t,at,m,o)=>Object.assign({id:t.id,x:t,n:t.bk?bkName(t):gdName(t),t:Math.round(at),m:Math.max(5,Math.round(m)),c:gdCol(t),e:t.bk?"🧱":gdEmo(t),pin:lvFixed(t)},o);
/* сделанное: заканчивается, когда отметили; отметили пачкой — встаёт друг за другом назад по дню. Не влезло после 10:00 — off, только в счёт */
function gdDone(d,lim){const inBk=(t)=>{const b=t.blk&&byId(t.blk);return !!(b&&b.bk&&b.done&&!b.skip)};let L=lim==null?1680:lim;
  return S.tasks.filter((t)=>t.done&&t.doneAt&&dayOf(t.doneAt)===d&&!t.link&&!t.routine&&!t.tplVer&&(t.type==="дела"||t.type==="работа")&&(t.bk?!t.skip:!inBk(t))).sort((a,b)=>b.doneAt-a.doneAt).map((t)=>{
    const w=new Date(t.doneAt),e0=dlM(w.getHours()*60+w.getMinutes()),m=Math.min(480,Math.max(5,t.bk?bkKids(t).reduce((a,k)=>a+(k.min||15),0):t.min||15)),e=Math.floor(Math.min(e0,L)/5)*5,s=e-m,off=s<Math.min(GD_BEG,e0-m);if(!off)L=s;
    return gdIt(t,s,m,{done:true,off})}).reverse()}
function gdToday(ov){const d=dayISO(),c0=lnCalc();let c=c0;
  if(ov){let l=c0.list.filter((x)=>x.id!==ov.id);const t=byId(ov.id),was=c0.list.find((x)=>x.id===ov.id);
    if(ov.d===d&&t){if(ov.only)l=c0.list.map((x)=>x.id===ov.id?Object.assign({},x,{min:ov.m,parts:null}):x);
      else{const x=Object.assign({},was||lnItem(t,c0.now,0),{min:ov.m||(was||lnItem(t,c0.now,0)).min,pin:null,from:null,fix:null,front:0,after:""});
        if(lvFixed(t)){x.fix=Math.max(ov.t,c0.now);l=[x,...l]}else if(ov.t<=c0.now+2)l=[...l.filter((y)=>y.id===c0.run),x,...l.filter((y)=>y.id!==c0.run)];else{x.pin=ov.t;l=[x,...l]}}}
    c=lnCalc({list:l,now:c0.now})}
  const wait=[...c0.miss,...c0.lost].filter((x)=>!ov||x.id!==ov.id),its=gdDone(d,c.now);
  wait.forEach((x)=>{const at=x.fix!=null?x.fix:x.from!=null?x.from:Math.max(GD_BEG,(x.till||c.now)-x.min);its.push(gdIt(x.t,Math.min(at,Math.max(GD_BEG,c.now-x.min)),x.min,{lt:true}))});
  let last=c.now;c.rows.forEach((r)=>{if(!r.x)return;last=Math.max(last,r.to);its.push(gdIt(r.x.t,r.from,r.to-r.from,{hold:r.x.pin!=null,run:r.x.id===c.run,front:r.x.front,cl:!!r.clash,cont:!!r.cont,part:r.part,why:r.why||"",core:r.x.core}))});
  const over=c.over.map((o)=>o.x).filter((x)=>!x.cont).map((x)=>gdIt(x.t,0,x.min,{over:true}));
  const ev=Math.max(c.end,lnUp5(last)),lim=GD_LIM();if(S.day.phase==="day"||S.day.phase==="morning")if(lim-ev>=15)its.push({id:"_eve",virt:"eve",n:"Вечер",t:ev,m:lim-ev,c:"#8d93a6",e:"🌙"});
  return {items:its,over,end:c.end,now:c.now,run:c.run,wait}}
/* будущий день: дела с этой датой, уже поставленные блоки, а чего ещё нет — из шаблона дня и «Моих блоков» (virt — появится само) */
function gdFuture(d,ov){const tom=d===dlTom(),end=1260+eveDef(),L=[],add=(t,o)=>{const a=lnAt(t),fx=lvFixed(t);L.push(Object.assign({id:t.id,t,min:lnLen(t),at:a,fix:fx?a:null,pin:!fx?a:null,till:fx||a!=null?null:lnTill(t),from:null},o))};
  const own=S.tasks.filter((t)=>!t.done&&!t.archived&&!t.link&&!t.routine&&!t.tplVer&&(t.tpl?t.tplDay===d&&!/рутин/i.test(t.name):dlOnDay(t,d)));
  own.forEach((t)=>{if(!t.blk&&(!ov||t.id!==ov.id))add(t)});
  const mk=(id,name,at,min,x)=>Object.assign(task({id,name,min,at:at||""}),{type:"дела",virt:1},x);
  if(!own.some((t)=>t.tpl&&!t.bk&&!bkOwn(t)))dtBlocksFor(d).forEach((b)=>{if(!/рутин/i.test(b.name))add(mk("v-"+b.id+d,b.name,b.at,b.min),{virt:"tpl"})});
  if(bkOn())S.blocks.forEach((B)=>{if(!B||!B.name||!(B.days||[]).includes(fromISO(d).getDay())||own.some((t)=>t.bk===B.id))return;const m=(B.items||[]).reduce((a,x)=>a+(+x.min||15),0)||+B.min||30;add(mk("v-"+B.id+d,B.name,B.at,m,{bk:B.id}),{virt:"bk",min:m})});
  (S.habits||[]).forEach((h)=>{if(h.at&&!h.auto&&habitApplies(h,d))add(mk("v-"+h.id+d,h.name,h.at,h.min||15),{virt:"hab"})});
  if(ov&&ov.d===d){const t=byId(ov.id);if(t){const m=ov.m||lnLen(t);if(ov.only)add(t,{min:m});else add(t,lvFixed(t)?{fix:ov.t,pin:null,till:null,min:m}:{pin:ov.t,fix:null,till:null,min:m})}}
  const st=Math.min(GD_BEG,...L.map((x)=>x.fix!=null?x.fix:x.pin!=null?x.pin:GD_BEG)),fl=L.filter((x)=>x.at==null).sort((a,b)=>isMain(b.t)-isMain(a.t)),fx=L.filter((x)=>x.at!=null||x.pin!=null||x.fix!=null);
  const f=lnFlow(st-1,[...fx,...fl.filter((x)=>!fx.includes(x)).map((x)=>Object.assign(x,{from:GD_BEG}))],null,Math.max(end,...fx.map((x)=>Math.min(GD_LIM(),(x.fix!=null?x.fix:x.pin)+x.min))));
  return {items:f.rows.filter((r)=>r.x).map((r)=>gdIt(r.x.t,r.from,r.to-r.from,{virt:r.x.virt||"",hold:r.x.pin!=null,cl:!!r.clash,cont:!!r.cont})),over:f.over.map((o)=>gdIt(o.x.t,0,o.x.min,{over:true,virt:o.x.virt||""})),end,now:null,run:null,wait:[],tom}}
let GD_C={};   /* планы дней на одну отрисовку */
function gdPlan(d,ov){const day=dayISO();if(ov){return d===day?gdToday(ov):d>day?gdFuture(d,ov):{items:gdDone(d),over:[],end:GD_LIM(),wait:[]}}
  return GD_C[d]||(GD_C[d]=d===day?gdToday():d>day?gdFuture(d):{items:gdDone(d),over:[],end:GD_LIM(),wait:[]})}
const gdSort=(l)=>l.filter((x)=>!x.off).sort((a,b)=>a.t-b.t);
function gdGap(l,m,from){let t=lnUp5(from);gdSort(l).forEach((o)=>{if(o.t+o.m>t&&o.t<t+m)t=lnUp5(o.t+o.m)});return t}
/* ближайшее свободное место, никого не двигая; что появляется само каждый день, ищем только сегодня */
function gdNear(t,d,from){const day=dayISO(),m=lnLen(t);for(let i=0;i<(lvSelf(t)?1:14);i++,d=addDays(d,1)){const p=gdPlan(d),z=Math.max(d===day?p.now:GD_BEG,i?0:from||0),at=gdGap(p.items.filter((x)=>x.id!==t.id&&x.virt!=="eve"),m,z);if(at+m<=p.end)return {d,t:at}}return null}
const gdFree=(d)=>{const p=gdPlan(d),from=d===dayISO()?p.now:GD_BEG;return Math.max(0,p.end-from-p.items.filter((x)=>x.virt!=="eve").reduce((s,x)=>s+Math.max(0,Math.min(p.end,x.t+x.m)-Math.max(from,x.t)),0))};
const gdFreeN=(d)=>{const h=Math.round(gdFree(d)/60);return "свободно "+h+" "+gdPl(h,"час","часа","часов")};
const gdWhen=(s,d0)=>(s.d===d0?"":gdDn(s.d)+" ")+"в "+lnTm(s.t);

/* ---------- склад: дела без даты ---------- */
const gdTabs=()=>(S.projects||[]).filter((p)=>p.type==="дела"&&!p.hidden&&!/^работа$/i.test(p.name));
const gdWorkIdle=()=>S.tasks.filter((t)=>t.type==="работа"&&live(t)&&!t.done&&t.status!=="wait"&&!t.due&&!dlOnDay(t,dayISO()));
const gdWaits=()=>S.tasks.filter((t)=>waitOn(t)&&!t.archived&&!t.link&&!t.routine);
const gdIdle=()=>zpAll("дела").filter((t)=>zpWhere(t)==="backlog"||isMinT(t)&&zpWhere(t)==="today"&&!t.at&&!isMain(t));   /* минутки на сегодня в ленту не встают — лежат здесь */
function gdStock(tab){if(tab==="work")return gdWorkIdle();if(tab==="wait")return gdWaits();const l=gdIdle();if(tab!=="all")return l.filter((t)=>t.project===tab);
  const P=gdTabs(),k=(t)=>{const i=P.findIndex((p)=>p.id===t.project);return i<0?99:i};return l.map((t,i)=>[t,k(t),i]).sort((a,b)=>a[1]-b[1]||a[2]-b[2]).map((x)=>x[0])}

/* ---------- действия ---------- */
/* сообщение с «Вернуть»: возвращает последний pushUndo */
function gdSay(txt,noUndo){const o=document.getElementById("note2");if(o)o.remove();const n=el("div","toast gd-toast");n.id="note2";n.setAttribute("role","status");n.appendChild(el("span",null,txt));
  if(!noUndo){const b=button("toast-u","Вернуть");b.onclick=(e)=>{e.stopPropagation();n.remove();undoNow()};n.appendChild(b)}document.body.appendChild(n);setTimeout(()=>n.remove(),6000)}
/* несколько правок одним шагом отмены, без сообщений изнутри */
function gdTx(f){pushUndo();const b=BATCH;BATCH=true;try{f()}finally{BATCH=b}}
/* дело — на день d (без времени) */
function gdDate(t,d){const day=dayISO(),here=lvHere(t);delete t.aa;delete t.nolate;lvAskDrop(t.id);
  if(lvSelf(t)||t.tpl)return;if(waitOn(t)&&t.type==="дела")t.where="backlog";
  if(d===day){if(t.type==="дела"){if(t.where!=="today"||t.due!==day)dueSync(t,day)}else{if(t.due&&t.due!==day)t.due=day;if(t.status!=="doing")t.status="todo"}delete t.carry}
  else{lvStop(t);lvSlip(t,here?1:0);dueSync(t,d);if(t.type==="работа"&&!["todo","doing"].includes(t.status))t.status="todo";if(here)lvUnpick(t)}}
/* время дела на его дне: сегодня место держим, «ровно» остаётся «ровно»; сейчас — первым в очередь */
function gdTime(t,d,at,m){if(m&&m!==t.min)t.min=m;const today=d===dayISO(),now=planNow(),run=lnLive();if(today){lvWas(t);if(S.day.was&&S.day.was.at)delete S.day.was.at[t.id];lnUnhold(t.id);const H=S.day.hold;if(H&&H.at)delete H.at[t.id]}
  const first=today&&at<=now+2;t.at=heroHM(today?Math.max(at,now):at);delete t.till;if(!today)return;
  if(t!==run)lvStop(t);if(lvFixed(t))return;
  if(first){lnPaus().forEach((p)=>{if(p!==run)lvStop(p)});lnSetLine([t.id,...lnOrder(lnCalc()).filter((id)=>id!==t.id)])}else{lnOffLine(t.id);lnHold(t.id,"at",t.at)}}
const gdOvers=()=>new Set(gdToday().over.map((x)=>x.id));
const gdOuts=(was)=>{const l=gdToday().over.filter((x)=>!was.has(x.id)).map((x)=>x.n);return l.length?". Не влезло и ждёт на складе: "+l.join(", "):""};
/* поставить дело: день, время, длина */
function gdPut(id,d,at,m,msg){const t=byId(id);if(!t)return false;if(d!==dayISO()&&(lvSelf(t)||t.tpl)){gdSay("Это дело само встаёт в каждый свой день",1);return false}
  const was=gdOvers();gdTx(()=>{gdDate(t,d);gdTime(t,d,at,m)});logA("сетка: "+nmq(t)+" → "+d+" "+t.at);save();render();gdSay((msg||gdName(t)+": "+(d===dayISO()?"":gdDn(d)+" ")+"в "+t.at)+gdOuts(was));return true}
/* длина без перестановки */
function gdLen(id,m,msg){const t=byId(id),was=gdOvers();gdTx(()=>{t.min=m});save();render();gdSay((msg||gdName(t)+": "+gdMin(m))+gdOuts(was))}
function gdLater(t,from){const s=gdNear(t,dayISO(),from);if(!s){gdSay("Свободного места больше нет",1);return}
  const was=gdOvers();gdTx(()=>{if(lvFixed(t)){if(dlFixed(t))t.fix=false;else delete t.fix}gdDate(t,s.d);gdTime(t,s.d,s.t)});logA("позже: "+nmq(t));save();render();gdSay(gdName(t)+": "+gdWhen(s,dayISO())+gdOuts(was))}
/* «Не сегодня»: на склад; что появляется само, — пропустить */
function gdAway(t){const self=lvSelf(t),n=gdName(t);if(t.bk){bkOut(t,bkTodo(t).some((x)=>!bkOwn(x))?"none":"del");return}lvOut(t,self?"del":"none");gdSay(n+(self?": сегодня пропускаем":t.type==="работа"?": на складе, вкладка «Работа»":": на складе"))}
function gdMark(t){pushUndo();complete(t,true);gdSay("Сделано: "+gdName(t))}
/* начать: дело встаёт в сегодня, таймер, полный экран */
function gdStart(t){const top=t.bk?t:lvTop(t),d=dayISO();gdTx(()=>{if(!top.bk&&!lvSelf(top)&&!dlOnDay(top,d))gdDate(top,d);const w=S.day.ask;if(w)lvAskDrop(top.id)});
  if(top.bk){bkStart(top);const s=bkStep(top);GD.foc=s?lnStep(s).id:null}else{startT(lnStep(top));const r=S.tasks.find((x)=>x.tm&&x.tm.run&&!x.done);GD.foc=r?r.id:null}
  GD.pop=null;GD.sheet=0;logA("сетка: начал "+nmq(top));save();render()}
/* «Готово»: следующий шаг или следующее дело стартует сразу, если у него нет точного времени */
function gdFin(){const t=byId(GD.foc);if(!t){GD.foc=null;render();return}const n=gdName(t);pushUndo();complete(t,true);let r=S.tasks.find((x)=>x.tm&&x.tm.run&&!x.done);
  if(!r){const p=lvTop(t),st=p&&p!==t&&!p.done?lnStep(p):null;if(st&&!st.done&&st!==p)r=st;else{const c=lnCalc(),q=c.rows.find((y)=>y.x);if(q&&q.x.fix==null&&q.from-c.now<=60)r=lnStep(q.x.t)}if(r&&!r.bk)startT(r);else r=null}
  GD.foc=r?r.id:null;save();render();gdSay("Сделано: "+n)}
/* новая вкладка склада — проект «Дел» */
function gdTabSave(p){const n=p.n.trim().slice(0,40);if(!n)return false;if(p.id){const x=S.projects.find((y)=>y.id===p.id);if(x){x.name=n;x.color=p.c}}else{const id="p-"+uid();S.projects.push({id,name:n,color:p.c,type:"дела"});GD.tab=id}logA("вкладка: "+n);save();return true}
function gdTabDel(id){const p=S.projects.find((y)=>y.id===id);if(!p)return;S.tasks.forEach((t)=>{if(t.project===id)t.project=""});S.projects=S.projects.filter((x)=>x!==p);GD.tab="all";logA("вкладка удалена: "+p.name);save()}
/* «закинуть новое»: одно дело или несколько через запятую; «завтра в 9», «16 января», «30 числа», «на 40 минут» */
function gdParse(txt){const day=dayISO();
  return String(txt||"").split(/[;\n!?]+|,(?!\d)|\.(?!\d)|\s(?:а ещё|и ещё|и потом|а потом|потом|а также)\s/i).map((s)=>s.trim()).filter((s)=>s.length>1).map((s)=>{let due="";
    s=(" "+s+" ").replace(/\s(\d{1,2})\s+(января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)(?=\s)/i,(m,n,w)=>{const y=fromISO(day).getFullYear(),k=MONN.indexOf(w.toLowerCase()),f=(yy)=>yy+"-"+pad2(k+1)+"-"+pad2(+n);if(+n<1||+n>31)return m;due=f(y)<day?f(y+1):f(y);return " "})
      .replace(/\s(\d{1,2})(?:-?го)?\s+числа(?=\s)/i,(m,n)=>{if(+n<1||+n>31)return m;const b=fromISO(day);let q=new Date(b.getFullYear(),b.getMonth(),+n);if(isoOf(q)<day)q=new Date(b.getFullYear(),b.getMonth()+1,+n);due=isoOf(q);return " "})
      .replace(/\sна\s+(полчаса|час)(?=\s)/i,(m,w)=>w.toLowerCase()==="час"?" 60 мин ":" 30 мин ").replace(/\sна\s+(?=\d+\s*(?:мин|час|ч\s))/i," ");
    const q=parseQuick(s);if(due)q.due=due;q.from=/\s(?:после|не\s+раньше)\s+\d/i.test(s);q.name=lnCap1(q.name);return q}).filter((q)=>q.name)}
function gdAdd(txt,tab){const l=gdParse(txt);if(!l.length)return false;const day=dayISO(),out=[],P=gdTabs();
  gdTx(()=>l.forEach((q)=>{const own=tab!=="all"&&tab!=="work"&&tab!=="wait"?tab:"",hit=P.find((p)=>p.name.length>2&&q.name.toLowerCase().includes(p.name.toLowerCase().slice(0,5))),wk=tab==="work";
    const t=makeTask({name:q.name,min:q.min||15,project:q.pid||own||(!wk&&hit?hit.id:"")},{type:wk?"работа":"дела",where:wk?"":"backlog",status:""});if(!t)return;const d=q.due||(q.at||q.till?day:"");let w="на складе";
    if(d){gdDate(t,d);if(q.till)t.till=q.till;else if(q.at){t.at=q.at;if(q.from)t.fix=false;else if(!dlFixed(t))t.fix=true}w=gdDn(d)+(q.till?" до "+q.till:q.at?" в "+q.at:"")}out.push(q.name+": "+w)}));
  save();render();gdSay(out.slice(0,3).join(". ")+(out.length>3?" и ещё "+(out.length-3):""));return true}
