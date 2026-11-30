/* ---------- редактор пушей (кнопка 🔔): «Ближайшие» · «Расписание» · «Свои». Формат для ботов — INTEGRATION.md п. 0.06 и 0.10 ----------
   Время до 04:00 — это ночь после выбранного дня, поэтому «минуты дня» бывают больше суток. */
const PUSH_ICO={two:"💭",morning:"☀️",plan:"📝",evening:"🌙",finance:"💰",subs:"🔔"};
const PUSH_NOTE={two:"после утра или в это время",morning:"повтор через 15 мин",plan:"после утра или в это время",evening:"можно и после полуночи",finance:"повтор через 30 мин",subs:"за 3 дня и за день"};
const PUSH_WD=["пн","вт","ср","чт","пт","сб","вс"];
const PW={tab:"soon",edit:null,form:null,err:""};
const pwDay=(d,n)=>{const [y,m,x]=d.split("-").map(Number),r=new Date(y,m-1,x+n),p=(v)=>String(v).padStart(2,"0");return r.getFullYear()+"-"+p(r.getMonth()+1)+"-"+p(r.getDate())};
const pwWeekday=(d)=>{const [y,m,x]=d.split("-").map(Number);return new Date(y,m-1,x).getDay()||7};
const pwOk=(v)=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v||"");
const pwMin=(v)=>{const [h,m]=v.split(":").map(Number),r=h*60+m;return r<240?r+1440:r};
const pwNow=()=>{const d=new Date(NOW()),r=d.getHours()*60+d.getMinutes();return r<240?r+1440:r};
/* допустимые часы пуша; у вечера и замера промежуток переходит через полночь */
function pwFits(k,v){const row=NOTIFY.find((x)=>x[0]===k);if(!row)return true;const [,,min,max]=row;return min<=max?v>=min&&v<=max:v>=min||v<=max}
function pwClamp(k,v){if(pwFits(k,v))return v;const [,,min,max]=NOTIFY.find((x)=>x[0]===k),m=(s)=>{const [h,x]=s.split(":").map(Number);return h*60+x},d=(a,b)=>Math.min(Math.abs(m(a)-m(b)),1440-Math.abs(m(a)-m(b)));return d(v,min)<=d(v,max)?min:max}

const pushOnce=()=>Array.isArray(S.pushOnce)?S.pushOnce:[];
const pushMine=()=>Array.isArray(S.pushMine)?S.pushMine:[];
const onceOf=(key,day)=>pushOnce().find((x)=>x.key===key&&x.day===day);
function setOnce(key,day,patch){S.pushOnce=pushOnce().filter((x)=>!(x.key===key&&x.day===day));if(patch)S.pushOnce.push(Object.assign({key,day},patch))}
const occursOn=(c,day)=>c.repeat==="once"?day===c.day:day>=c.day&&(c.repeat==="daily"||(c.days||[]).includes(pwWeekday(day)));
/* то, что уходит боту: без старых разовых изменений и давно прошедших одноразовых напоминаний */
function pushExtra(){const today=dayISO(),y=pwDay(today,-1),old=pwDay(today,-7),o={};
  const once=pushOnce().filter((x)=>x.day>=y),mine=pushMine().filter((c)=>!(c.repeat==="once"&&c.day<old)).slice(0,100);
  if(S.pushOnce)o.once=once;if(S.pushMine)o.custom=mine;return o}

/* что придёт в указанный день: пуши ботов, свои напоминания и пуши задач */
function pushDay(day){
  const out=[],cfg=notifyCfg(),isToday=day===dayISO();
  /* прошедшие утро и вечер остаются в списке, пока их ещё можно перенести на сегодня: бот пришлёт их заново */
  const put=(e)=>{if(!isToday||e.min>=pwNow()){out.push(e);return}
    const row=(e.key==="morning"||e.key==="evening")&&NOTIFY.find((x)=>x[0]===e.key);if(row&&pwNow()<pwMin(row[3]))out.push(Object.assign(e,{past:true}))};
  NOTIFY.forEach(([k,label])=>{const base=cfg[k],o=onceOf(k,day);if(!base.on&&!(o&&o.time))return;
    const time=o&&o.time?o.time:base.time;
    put({key:k,kind:"sys",day,icon:PUSH_ICO[k],name:label.replace(/^\S+\s/,""),time,usual:base.on?base.time:"",once:!!(o&&o.time),off:!!(o&&o.off),min:pwMin(time)})});
  pushMine().forEach((c)=>{if(!c.on||!occursOn(c,day))return;const o=onceOf("c:"+c.id,day),time=o&&o.time?o.time:c.time;
    put({key:"c:"+c.id,kind:"mine",id:c.id,day,icon:"💬",name:c.text,time,usual:c.time,repeat:c.repeat,once:!!(o&&o.time),off:!!(o&&o.off),min:pwMin(time)})});
  S.tasks.forEach((t)=>{if(!t.push||!t.at||t.done||t.archived||t.routine||(t.type!=="дела"&&t.type!=="работа"))return;
    const d=t.due||(t.where==="today"?dayISO():t.where==="tomorrow"?pwDay(dayISO(),1):"");if(d!==day)return;
    const m=pwMin(t.at.padStart(5,"0"))-(+t.push.before||0),p=(v)=>String(v).padStart(2,"0");
    put({key:"t:"+t.id,kind:"task",id:t.id,day,icon:"✅",name:t.name,time:p(Math.floor(m/60)%24)+":"+p(m%60),min:m})});
  return out.sort((a,b)=>a.min-b.min)}

function pwSave(text){logA(text);PW.edit=null;PW.err="";save();pwDraw()}
const pwEl=(tag,cls,text)=>el(tag,cls,text);
function pwBtn(cls,text,fn){const b=el("button",cls,text);b.type="button";b.onclick=fn;return b}
function pwTime(value,cls){const i=el("input",cls||"pw-time");i.type="time";i.value=value;return i}
const pwDayName=(day)=>{const t=dayISO(),[y,m,d]=day.split("-").map(Number),w=PUSH_WD[pwWeekday(day)-1];
  return(day===t?"Сегодня":day===pwDay(t,1)?"Завтра":"")+", "+w+" "+d};

function pwRow(e){
  const r=pwBtn("pw-row"+(e.off?" off":"")+(e.past?" past":""),null,()=>{
    if(e.kind==="task"){const t=byId(e.id);notifyClose();if(t){UI.sys=t.type;UI.view="tasks";UI.env="list";UI.open=t.id;render()}return}
    PW.edit={key:e.key,day:e.day,time:e.time,scope:"once"};PW.err="";pwDraw()});
  r.dataset.key=e.key;r.dataset.day=e.day;
  const n=pwEl("span","pw-n");n.appendChild(pwEl("b",null,e.name));
  const sub=e.kind==="task"?"пуш задачи — открыть":e.off?"в этот день не придёт":e.past?"время прошло — можно перенести позже":e.once&&e.usual?"обычно "+e.usual:e.kind==="mine"?"своё напоминание":"";
  if(sub)n.appendChild(pwEl("small",null,sub));
  r.append(pwEl("span","pw-t",e.time),pwEl("span","pw-ic",e.icon),n);
  const tag=e.off?"пропущено":e.once?(e.day===dayISO()?"только сегодня":"только на этот день"):"";
  if(tag)r.appendChild(pwEl("span","pw-tag",tag));
  return r}
function pwEditor(e){
  const ed=PW.edit,box=pwEl("div","pw-edit");box.dataset.key=e.key;
  const head=pwEl("div","pw-line");const n=pwEl("span","pw-n");n.appendChild(pwEl("b",null,e.name));if(e.usual)n.appendChild(pwEl("small",null,"обычно "+e.usual));
  head.append(pwEl("span","pw-ic",e.icon),n,pwBtn("pw-x","×",()=>{PW.edit=null;PW.err="";pwDraw()}));box.appendChild(head);
  const single=e.kind==="mine"&&e.repeat==="once",line=pwEl("div","pw-line"),ti=pwTime(ed.time,"pw-time big");
  ti.oninput=ti.onchange=()=>{ed.time=ti.value};line.appendChild(ti);
  if(!single){[["once",e.day===dayISO()?"Только сегодня":e.day===pwDay(dayISO(),1)?"Только завтра":"Только в этот день"],["always","Всегда"]].forEach(([v,t])=>{
    const c=pwBtn("pw-chip"+(ed.scope===v?" on":""),t,()=>{ed.scope=v;pwDraw()});c.dataset.scope=v;line.appendChild(c)})}
  box.appendChild(line);
  if(PW.err)box.appendChild(pwEl("div","pw-err",PW.err));
  const foot=pwEl("div","pw-line");
  if(e.off||e.once)foot.appendChild(pwBtn("pw-btn ghost","Вернуть как обычно",()=>{setOnce(e.key,e.day,null);pwSave("пуш «"+e.name+"»: как обычно")}));
  if(!e.off&&!e.past)foot.appendChild(pwBtn("pw-btn ghost","Пропустить",()=>{setOnce(e.key,e.day,{off:true});pwSave("пуш «"+e.name+"»: пропустить "+e.day)}));
  foot.appendChild(pwEl("span","pw-grow"));
  foot.appendChild(pwBtn("pw-btn","Сохранить",()=>{
    const v=ed.time;if(!pwOk(v)){PW.err="Укажи время";return pwDraw()}
    if(e.kind==="sys"&&!pwFits(e.key,v)){const row=NOTIFY.find((x)=>x[0]===e.key);PW.err="Для этого пуша время от "+row[2]+" до "+row[3];return pwDraw()}
    const once=single||ed.scope==="once";
    if(once&&e.day===dayISO()&&pwMin(v)<pwNow()){PW.err="Это время сегодня уже прошло";return pwDraw()}
    if(single){const c=pushMine().find((x)=>x.id===e.id);if(c)c.time=v;setOnce(e.key,e.day,null)}
    else if(once)setOnce(e.key,e.day,e.usual===v?null:{time:v});
    else{if(e.kind==="sys")S.notify=Object.assign(notifyCfg(),{[e.key]:{on:true,time:v}});else{const c=pushMine().find((x)=>x.id===e.id);if(c)c.time=v}setOnce(e.key,e.day,null)}
    pwSave("пуш «"+e.name+"» → "+v+(once?" ("+e.day+")":" всегда"))}));
  box.appendChild(foot);return box}
function pwSoon(body){
  [dayISO(),pwDay(dayISO(),1)].forEach((day)=>{body.appendChild(pwEl("div","pw-cap",pwDayName(day)));const list=pushDay(day);
    if(!list.length)body.appendChild(pwEl("div","pw-empty",day===dayISO()?"Сегодня больше ничего не придёт":"Ничего не запланировано"));
    list.forEach((e)=>body.appendChild(PW.edit&&PW.edit.key===e.key&&PW.edit.day===e.day?pwEditor(e):pwRow(e)))})}

function pwPlan(body){
  const cfg=notifyCfg();
  NOTIFY.forEach(([k,label,min,max])=>{
    if(k==="morning")body.appendChild(pwEl("div","pw-cap","Бот «Утро»"));if(k==="finance")body.appendChild(pwEl("div","pw-cap","Бот «Finance»"));
    const r=el("label","npr pw-row"),cb=el("input"),ti=pwTime(cfg[k].time);
    cb.type="checkbox";cb.className="pw-sw";cb.checked=cfg[k].on;cb.dataset.k=k;ti.dataset.k=k;ti.title="С "+min+" до "+max;
    const put=()=>{const v=pwClamp(k,pwOk(ti.value)?ti.value:cfg[k].time);ti.value=v;
      S.notify=Object.assign(notifyCfg(),{[k]:{on:cb.checked,time:v}});logA("уведомления: "+k+" "+(cb.checked?v:"выкл"));save()};
    cb.onchange=put;ti.onchange=put;
    const n=pwEl("span","pw-n");n.append(pwEl("b",null,label.replace(/^\S+\s/,"")),pwEl("small",null,PUSH_NOTE[k]));
    r.append(cb,pwEl("span","pw-ic",PUSH_ICO[k]),n,ti);body.appendChild(r)});
  body.appendChild(pwEl("div","npn","Разовое изменение на сегодня или завтра — во вкладке «Ближайшие». Пуш о задаче включается в самой задаче: ⋯ → Пуш в Telegram."))}

const pwBlank=()=>({id:null,text:"",time:"",day:pwDay(dayISO(),1),repeat:"once",days:[],pick:false});
const pwWhen=(c)=>c.repeat==="daily"?"каждый день":c.repeat==="days"?(c.days||[]).map((n)=>PUSH_WD[n-1]).join(" · "):
  c.day===dayISO()?"сегодня":c.day===pwDay(dayISO(),1)?"завтра":c.day.split("-").reverse().slice(0,2).join(".")+(c.day<dayISO()?" · прошло":"");
function pwSubmit(){
  const f=PW.form,text=f.text.trim(),fail=(m)=>{PW.err=m;pwDraw()};
  if(!text)return fail("Напиши текст напоминания");if(!pwOk(f.time))return fail("Укажи время");
  if(f.repeat==="days"&&!f.days.length)return fail("Выбери дни недели");
  const day=f.day<dayISO()&&f.repeat==="once"?"":f.day;if(!day)return fail("Этот день уже прошёл");
  if(f.repeat==="once"&&day===dayISO()&&pwMin(f.time)<pwNow())return fail("Это время сегодня уже прошло");
  if(!f.id&&pushMine().length>=100)return fail("Больше 100 напоминаний нельзя");
  const c={id:f.id||("p"+Math.random().toString(36).slice(2,10)),text:text.slice(0,500),time:f.time,repeat:f.repeat,day,days:f.repeat==="days"?f.days.slice().sort():[],on:true};
  S.pushMine=pushMine().some((x)=>x.id===c.id)?pushMine().map((x)=>x.id===c.id?c:x):pushMine().concat(c);
  S.pushOnce=pushOnce().filter((x)=>x.key!=="c:"+c.id);PW.form=pwBlank();pwSave((f.id?"напоминание изменено: ":"напоминание: ")+c.time+" "+c.text.slice(0,30))}
function pwMine(body){
  const f=PW.form||(PW.form=pwBlank()),box=pwEl("div","pw-form");
  const text=el("input","pw-text");text.type="text";text.placeholder="Что написать в Telegram";text.maxLength=500;text.value=f.text;text.oninput=()=>{f.text=text.value};
  text.onkeydown=(e)=>{if(e.key==="Enter")pwSubmit()};box.appendChild(text);
  const l1=pwEl("div","pw-line"),ti=pwTime(f.time,"pw-time big");ti.oninput=ti.onchange=()=>{f.time=ti.value};l1.appendChild(ti);
  const today=dayISO(),tom=pwDay(today,1),custom=f.pick||(f.day!==today&&f.day!==tom);
  [["Сегодня",today],["Завтра",tom]].forEach(([t,d])=>l1.appendChild(pwBtn("pw-chip"+(!custom&&f.day===d?" on":""),t,()=>{f.day=d;f.pick=false;pwDraw()})));
  l1.appendChild(pwBtn("pw-chip"+(custom?" on":""),"Дата…",()=>{f.pick=true;pwDraw()}));box.appendChild(l1);
  if(custom){const di=el("input","pw-date");di.type="date";di.value=f.day;di.min=today;di.onchange=()=>{if(di.value)f.day=di.value};box.appendChild(di)}
  const l2=pwEl("div","pw-line");[["once","Один раз"],["daily","Каждый день"],["days","По дням"]].forEach(([v,t])=>{
    const c=pwBtn("pw-chip"+(f.repeat===v?" on":""),t,()=>{f.repeat=v;pwDraw()});c.dataset.rep=v;l2.appendChild(c)});box.appendChild(l2);
  if(f.repeat==="days"){const l3=pwEl("div","pw-line pw-days");PUSH_WD.forEach((t,i)=>{const n=i+1,c=pwBtn("pw-chip"+(f.days.includes(n)?" on":""),t,()=>{
      f.days=f.days.includes(n)?f.days.filter((x)=>x!==n):f.days.concat(n);pwDraw()});c.dataset.wd=n;l3.appendChild(c)});box.appendChild(l3)}
  if(PW.err)box.appendChild(pwEl("div","pw-err",PW.err));
  const l4=pwEl("div","pw-line");l4.appendChild(pwBtn("pw-btn pw-grow pw-add",f.id?"Сохранить":"Добавить напоминание",pwSubmit));
  if(f.id)l4.appendChild(pwBtn("pw-btn ghost","Отмена",()=>{PW.form=pwBlank();PW.err="";pwDraw()}));
  box.appendChild(l4);body.appendChild(box);
  const list=pushMine().filter((c)=>!(c.repeat==="once"&&c.day<pwDay(dayISO(),-7))).slice().sort((a,b)=>pwMin(a.time)-pwMin(b.time));
  if(list.length)body.appendChild(pwEl("div","pw-cap","Уже есть"));
  list.forEach((c)=>{const r=pwEl("div","pw-row pw-mine"+(c.on?"":" off"));r.dataset.id=c.id;
    const n=pwBtn("pw-n pw-open",null,()=>{PW.form=Object.assign(pwBlank(),c,{days:(c.days||[]).slice()});PW.err="";pwDraw()});n.title="Изменить";n.append(pwEl("b",null,c.text),pwEl("small",null,pwWhen(c)));
    const cb=el("input","pw-sw");cb.type="checkbox";cb.checked=c.on;cb.setAttribute("aria-label","Включено");cb.onchange=()=>{c.on=cb.checked;pwSave("напоминание "+(c.on?"включено":"выключено")+": "+c.text.slice(0,30))};
    const x=pwBtn("pw-x pw-del","✕",()=>{if(x.textContent!=="Точно?"){x.textContent="Точно?";return}S.pushMine=pushMine().filter((y)=>y.id!==c.id);S.pushOnce=pushOnce().filter((y)=>y.key!=="c:"+c.id);
      if(PW.form&&PW.form.id===c.id)PW.form=pwBlank();pwSave("напоминание удалено: "+c.text.slice(0,30))});x.title="Удалить";
    r.append(pwEl("span","pw-t",c.time),n,cb,x);body.appendChild(r)})}

function pwDraw(){
  const pop=document.getElementById("npop");if(!pop)return;const top=pop.scrollTop;pop.innerHTML="";
  const h=pwEl("div","nph");h.appendChild(pwEl("b","","Пуши в Telegram"));
  const x=pwBtn("fbx","×",notifyClose);x.setAttribute("aria-label","Закрыть");h.appendChild(x);pop.appendChild(h);
  const tabs=pwEl("div","pw-tabs");[["soon","Ближайшие"],["plan","Расписание"],["mine","Свои"]].forEach(([k,t])=>{
    const b=pwBtn(PW.tab===k?"on":"",t,()=>{PW.tab=k;PW.edit=null;PW.err="";pwDraw()});b.dataset.tab=k;tabs.appendChild(b)});pop.appendChild(tabs);
  const body=pwEl("div","pw-body");pop.appendChild(body);({soon:pwSoon,plan:pwPlan,mine:pwMine})[PW.tab](body);pop.scrollTop=top}
function notifyClose(){const p=document.getElementById("npop");if(p)p.remove()}
function notifyOpen(){
  if(document.getElementById("npop")){notifyClose();return}
  PW.tab="soon";PW.edit=null;PW.err="";PW.form=null;
  const pop=el("div","npop");pop.id="npop";
  ["keydown","keyup","keypress"].forEach((ev)=>pop.addEventListener(ev,(e)=>{e.stopPropagation();if(ev==="keydown"&&e.key==="Escape")notifyClose()}));
  pop.addEventListener("click",(e)=>e.stopPropagation());
  document.body.appendChild(pop);pwDraw()}
document.getElementById("nbtn").onclick=(e)=>{e.stopPropagation();notifyOpen()};
document.addEventListener("pointerdown",(e)=>{if(document.getElementById("npop")&&!e.target.closest("#npop,#nbtn"))notifyClose()});
