/* ---------- «🎤 Перепланировать»: сказал или написал, что изменилось → ИИ предлагает операции → превью → «Применить» ----------
   Ключ модели в приложении не лежит: запрос уходит в облачную функцию ai-plan (window.lifeosAiPlan из cloud.html).
   Модель только предлагает; пишется после «Применить», отмена — Cmd+Z (одним шагом). Формат — INTEGRATION.md п. 0.14. */
const AI={last:null,busy:false,rec:null};
const AI_ERR={auth:"Нужно войти в облачную версию заново",limit:"Лимит запросов на сегодня исчерпан",busy:"Модель занята, попробуй через минуту",model:"Модель не найдена: проверь GEMINI_MODEL",
  "no-key":"На сервере нет ключа Gemini",format:"Модель ответила не в том формате, повтори","bad-key":"Google не принял ключ Gemini: перезапиши секрет GEMINI_PLANNER",timeout:"Модель не ответила за 45 секунд, повтори",payload:"Не получилось собрать запрос",server:"Ошибка сервера, повтори"};
const aiHm=(ms)=>{const d=new Date(ms);return dayOf(ms)+" "+pad2(d.getHours())+":"+pad2(d.getMinutes())};
/* что видит модель: незакрытые задачи Дел и Работы; programs/таймер — защищены от удаления */
/* привычки на сегодня — ассистент может отметить («зубы почистил») */
const aiHabits=()=>{const d=dayISO();return(S.habits||[]).filter((h)=>h&&h.id&&habitApplies(h,d)).slice(0,100).map((h)=>({id:h.id,name:String(h.name||"").slice(0,60),done:habitDone(h.id,d)}))};
function aiTasks(){
  const today=dayISO(),tm=addDays(today,1);
  return S.tasks.filter((t)=>(t.type==="дела"||t.type==="работа")&&!t.done&&live(t)).slice(0,300).map((t)=>({
    id:t.id,name:String(t.name||"").slice(0,80),type:t.type,day:t.due||(t.type==="дела"?(t.where==="today"?today:t.where==="tomorrow"?tm:""):""),
    at:t.at||"",min:t.min||0,status:t.type==="работа"?(t.status||""):"",project:t.project||"",prio:t.prio||"",protected:!!(t.prog||(t.tm&&t.tm.run)||t.sc)}))}
let AI_REF={};   /* 12.12 (п. 58): новый проект из ассистента — ref из ответа → id созданного проекта */
const aiPrj=(id)=>id?(S.projects||[]).find((p)=>p.id===(AI_REF[id]||id)):null;
const aiProjects=()=>(S.projects||[]).filter((p)=>p&&p.id&&p.name&&!p.archived).slice(0,200).map((p)=>({id:p.id,name:String(p.name).slice(0,60),type:p.type||""}));
function aiDayWhere(day){const today=dayISO();return day===today?"today":day===addDays(today,1)?"tomorrow":"backlog"}
/* применяем одним шагом отмены; удаление — вместе с шагами, без вопросов */
function aiApply(ops){
  pushUndo();BATCH=true;let n=0;const after=[];AI_REF={};
  try{ops.forEach((o)=>{
    if(o.op==="project"){const name=String(o.name||"").trim().slice(0,40),type=o.type==="работа"?"работа":"дела";if(!name||!o.ref)return;
      const old=planProjFind(name,type);if(old){AI_REF[o.ref]=old.id;return}   /* тёзка того же раздела — не дублируем */
      if(!Array.isArray(S.projects))S.projects=[];const cols=["blue","orange","violet","green","yellow","gray"];
      const np={id:"p"+Date.now().toString(36)+Math.random().toString(36).slice(2,5),name,color:cols[S.projects.length%cols.length],type};
      S.projects.push(np);AI_REF[o.ref]=np.id;logA("проект (ИИ): "+name);n++;return}
    if(o.op==="move"){const t=byId(o.id);if(!t||t.done)return;
      const pj=aiPrj(o.project);if(pj){if(pj.type&&pj.type!==t.type){t.type=pj.type;if(pj.type==="работа"&&!t.status)t.status="todo"}t.project=pj.id}
      if(o.day)dueSync(t,o.day);if(o.at){t.at=o.at;delete t.aa}const mn=o.min||(o.useGuess?o.guess:0);if(mn)t.min=mn;n++}
    else if(o.op==="create"){const pj=aiPrj(o.project),ty=pj&&pj.type?pj.type:o.type==="работа"?"работа":"дела";
      /* 12.12: назван проект, а день нет — задача ложится внутрь проекта (Работа: без статуса, Дела: «Дела»), дальше Дмитрий раскладывает сам */
      const inside=!!pj&&!o.day&&!o.at,day=inside?"":o.day||(ty==="дела"?dayISO():"");
      const ctx=inside?(ty==="дела"?{type:ty,where:"backlog"}:{type:ty,where:"",status:""}):ty==="дела"?{type:ty,where:aiDayWhere(day)}:{type:ty,where:"today",status:"todo"};if(pj)ctx.project=pj.id;
      const t=makeTask({name:o.name,min:o.min||(o.useGuess?o.guess:0)||0,at:o.at||""},ctx);
      if(t){if(day)dueSync(t,day);if(ty==="дела"&&!inside)t.where=aiDayWhere(day);if(inside&&ty==="работа")t.status="";n++}}
    else if(o.op==="done"){const t=byId(o.id);if(t&&!t.done){after.push(()=>complete(t));n++}}
    else if(o.op==="start"){const t=byId(o.id);if(t&&!t.done){after.push(()=>startT(t));n++}}
    else if(o.op==="habit"){const h=(S.habits||[]).find((x)=>x.id===o.habit);if(h){setHabit(h.id,dayISO(),true);logA("привычка (ИИ): "+h.name);n++}}
    else if(o.op==="delete"){const t=byId(o.id);if(!t||t.prog||(t.tm&&t.tm.run))return;
      logA("удалена ИИ "+nmq(t));S.tasks=S.tasks.filter((x)=>x!==t&&x.link!==t.id);n++}})}
  finally{BATCH=false;AI_REF={}}
  logA("ИИ-план: "+n+" операций");save();render();after.forEach((f)=>{try{f()}catch(e){console.error(e)}});return n}
function aiOpText(o){if(o.op==="project")return aiOpText0(o);const nw=o.project&&AI_NEW(o.project),pj=nw?null:aiPrj(o.project);return aiOpText0(o)+(pj?" · 📁 "+pj.name:nw?" · 📁 "+nw:"")}
/* превью до «Применить»: имя нового проекта по ref из того же ответа */
let AI_PREV=[];const AI_NEW=(ref)=>{const x=AI_PREV.find((o)=>o.op==="project"&&o.ref===ref);return x?x.name:""};
function aiOpText0(o){
  const t=o.id?byId(o.id):null,nm=t?t.name:o.name||"";
  if(o.op==="project")return "＋ Новый проект: "+nm+(o.type==="работа"?" · работа":" · дела");
  if(o.op==="delete")return "🗑 Удалить: "+nm;
  if(o.op==="done")return "✓ Сделано: "+nm;
  if(o.op==="start")return "▶ Запустить: "+nm;
  if(o.op==="habit"){const h=(S.habits||[]).find((x)=>x.id===o.habit);return "✓ Привычка: "+(h?h.name:o.habit)}
  if(o.op==="create"){const p=[o.day&&o.day!==dayISO()?o.day.slice(8)+"."+o.day.slice(5,7):"",o.at||"",o.min?o.min+" мин":""].filter(Boolean);return "＋ "+nm+(p.length?" · "+p.join(" · "):"")}
  const was=t?[t.due&&t.due!==dayISO()?t.due.slice(8)+"."+t.due.slice(5,7):"",t.at||""].filter(Boolean).join(" "):"";
  const to=[o.day?(o.day===dayISO()?"сегодня":o.day.slice(8)+"."+o.day.slice(5,7)):"",o.at||"",o.min?o.min+" мин":""].filter(Boolean).join(" · ");
  return nm+" → "+to+(was?"  (было "+was+")":"")}
function aiClose(){const p=document.getElementById("aipop");if(p)p.remove();if(AI.rec){try{AI.rec.stop()}catch{}AI.rec=null}}
function aiShell(title){
  aiClose();const pop=el("div","npop plpop aipop");pop.id="aipop";
  const h=el("div","nph");h.appendChild(el("b","",title));const x=button("fbx","×");x.setAttribute("aria-label","Закрыть");x.onclick=aiClose;h.appendChild(x);pop.appendChild(h);
  pop.addEventListener("click",(e)=>e.stopPropagation());
  pop.addEventListener("keydown",(e)=>{if(e.key==="Escape"){e.stopPropagation();aiClose()}});
  document.body.appendChild(pop);return pop}
function aiAsk(prev){
  const pop=aiShell("Ассистент");
  const ta=el("textarea","hin ait");ta.rows=4;ta.placeholder=prev?"Что поправить?":"Например: зал переносится на 17:00, спланируй дела между 17 и 22 · почту сделал · что у меня сегодня?";
  ta.style.cssText="width:100%;box-sizing:border-box;resize:vertical";pop.appendChild(ta);
  const f=el("div","plf"),go=el("button","chipb on","Отправить"),no=el("button","chipb","Отмена");go.type=no.type="button";go.id="aigo";no.onclick=aiClose;
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(SR){const mic=icoLabel(el("button","chipb"),"🎤 Говорить");mic.type="button";mic.id="aimic";
    mic.onclick=()=>{if(AI.rec){try{AI.rec.stop()}catch{}return}
      const r=new SR();r.lang="ru-RU";r.continuous=true;r.interimResults=false;AI.rec=r;mic.textContent="● Идёт запись… нажми, чтобы закончить";mic.classList.add("on");
      r.onresult=(e)=>{let s="";for(let i=e.resultIndex;i<e.results.length;i++)if(e.results[i].isFinal)s+=e.results[i][0].transcript+" ";if(s)ta.value=(ta.value?ta.value.trim()+" ":"")+s.trim()};
      r.onend=()=>{AI.rec=null;icoLabel(mic,"🎤 Говорить");mic.classList.remove("on")};r.onerror=()=>{};try{r.start()}catch{AI.rec=null}};
    f.appendChild(mic)}
  else pop.appendChild(el("div","npn","Диктовка в этом браузере недоступна: нажми 🎤 на клавиатуре телефона и надиктуй в поле."));
  go.onclick=()=>{const txt=ta.value.trim();if(!txt){ta.focus();return}aiRun(txt,prev)};
  f.append(go,no);pop.appendChild(f);setTimeout(()=>{ta.focus();if(AI.autoMic){AI.autoMic=false;const m=document.getElementById("aimic");if(m)m.click()}},0)}
async function aiRun(txt,prev){
  if(AI.busy)return;
  if(typeof window.lifeosAiPlan!=="function"){aiClose();note("ИИ-план работает только в облачной версии (с входом в аккаунт)");return}
  AI.busy=true;const pop=aiShell("Ассистент");pop.appendChild(el("div","npn","Думаю…"));
  let res;
  try{res=await Promise.race([new Promise((ok)=>setTimeout(()=>ok({ok:false,error:"timeout"}),60000)),window.lifeosAiPlan({text:prev?txt+"\n(Это правка к предыдущему предложению: "+prev.summary+")":txt,now:aiHm(NOW()),day:dayISO(),tasks:aiTasks(),projects:aiProjects(),habits:aiHabits()})])}
  catch(e){res={ok:false,error:"server"}}
  AI.busy=false;
  if(!res||!res.ok){aiClose();note(AI_ERR[res&&res.error]||"Не получилось, повтори");return}
  AI.last={text:txt,summary:res.summary||"",ops:res.ops||[]};aiPreview()}
function aiPreview(){
  const r=AI.last;AI_PREV=r.ops||[];const ans=!r.ops.length&&!!r.summary,pop=aiShell(ans?"Ассистент":"Предложение");
  if(r.summary){const s=el("div","npn"+(ans?" aians":""));s.textContent=r.summary;pop.appendChild(s)}
  const ok=el("button","chipb on","Применить");ok.type="button";ok.id="aiok";const chk=[];
  r.ops.forEach((o,i)=>{const row=el("label","npr");row.dataset.i=i;const c=el("input");c.type="checkbox";c.checked=o.op!=="delete"||o.explicit===true;
    c.onchange=()=>paint();chk.push(c);row.append(c,icoLabel(el("span"),aiOpText(o),14));pop.appendChild(row);
    /* длительность не названа: спрашиваем, взять ли оценку модели; по умолчанию — без времени */
    if(o.guess&&!o.min&&o.op!=="delete"){o.useGuess=false;const g=el("button","chipb aiguess");g.type="button";
      const gp=()=>{icoLabel(g,o.useGuess?"⏱ "+o.guess+" мин ✓ (нажми — без времени)":"⏱ Без времени · предположить "+o.guess+" мин?");g.classList.toggle("on",o.useGuess)};gp();
      g.onclick=(e)=>{e.preventDefault();o.useGuess=!o.useGuess;gp()};pop.appendChild(g)}});
  if(!r.ops.length&&!r.summary)pop.appendChild(el("div","npn","Менять нечего."));
  if(ans){ok.textContent="Понятно";ok.onclick=aiClose;const f=el("div","plf"),more=el("button","chipb","Спросить ещё");more.type="button";more.onclick=()=>aiAsk();f.append(ok,more);pop.appendChild(f);return}
  const paint=()=>{const n=chk.filter((c)=>c.checked).length;ok.textContent="Применить"+(n?" ("+n+")":"");ok.disabled=!n};paint();
  ok.onclick=()=>{const ops=r.ops.filter((o,i)=>chk[i].checked);aiClose();const n=aiApply(ops);note("Готово: "+n+" · Cmd+Z вернёт")};
  const f=el("div","plf"),fix=el("button","chipb","Поправить"),no=el("button","chipb","Отмена");fix.type=no.type="button";
  fix.onclick=()=>aiAsk(r);no.onclick=aiClose;f.append(ok,fix,no);pop.appendChild(f)}
/* 10.12 (OPEN п. 42): кнопки «Перепланировать» нет — ассистент живёт в поле «Новая задача».
   Короткая строка — обычная задача; длинная (больше 6 слов), вопрос или команда — ассистенту (с превью). Без облака — всегда задача */
const AI_CMD=/^(перенеси|перенести|спланируй|распланируй|расставь|удали|убери|отметь|запусти|начинаю|сделал|сделала|что у меня|что сегодня|что завтра|сколько|когда|какие|покажи)/i;
function aiWants(txt){const s=String(txt||"").trim();if(!s||typeof window.lifeosAiPlan!=="function")return false;
  return s.split(/\s+/).length>6||/\?\s*$/.test(s)||AI_CMD.test(s)}
function aiVoice(){if(typeof window.lifeosAiPlan!=="function"){note("Ассистент работает только в облачной версии (с входом в аккаунт)");return}AI.autoMic=true;aiAsk()}
/* маленькая круглая кнопка ✦ в боковой панели под меню, на любом экране: открывает ассистента. Без облака её нет */
/* голосовое из Telegram (документ bot-inbox, INTEGRATION п. 0.14): бот расшифровал, а превью и «Применить» — здесь.
   Берём новые за сутки по id, один раз; занято (окно открыто или идёт запрос) — подождём следующего сигнала */
function aiInboxApply(doc){
  if(!doc||!Array.isArray(doc.items)||typeof window.lifeosAiPlan!=="function"||!S)return;
  S.aiSeen=S.aiSeen||{};
  const fresh=doc.items.filter((x)=>x&&x.id&&typeof x.text==="string"&&x.text.trim()&&!S.aiSeen[x.id]&&NOW()-(+x.at||0)<864e5).sort((a,b)=>a.at-b.at);
  if(!fresh.length||AI.busy||document.getElementById("aipop"))return;
  fresh.forEach((x)=>{S.aiSeen[x.id]=+x.at||NOW()});
  const old=NOW()-7*864e5;Object.keys(S.aiSeen).forEach((k)=>{if(S.aiSeen[k]<old)delete S.aiSeen[k]});
  save();const txt=fresh.map((x)=>x.text.trim()).join(". ");
  logA("голосовое из Telegram → ассистент");note("🎤 Из Telegram: «"+(txt.length>60?txt.slice(0,60)+"…":txt)+"»");aiRun(txt)}
function aiPaint(){let b=document.getElementById("aifab");
  if(!b){b=button("aifab","");b.id="aifab";b.title="Ассистент: перепланировать, спросить, отметить";b.setAttribute("aria-label","Ассистент");
    b.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 17v4M17 19h4"/></svg>';
    b.onclick=(e)=>{e.stopPropagation();if(document.getElementById("aipop")){aiClose();return}aiVoiceOff();aiAsk(null)};document.body.appendChild(b)}
  b.hidden=typeof window.lifeosAiPlan!=="function"}
const aiVoiceOff=()=>{AI.autoMic=false};
document.addEventListener("pointerdown",(e)=>{if(document.getElementById("aipop")&&!e.target.closest("#aipop,.qmic,#aifab"))aiClose()});
