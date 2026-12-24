const VIEWS={home:renderHome,habits:renderHabits,stats:renderStats,plan:renderPlan,scen:renderScenTabs,map:renderMap,prog:renderProgPage,wb:renderWorkBeta};
function boot(){
  const v1=read(V1);
  if(!v1){document.getElementById("view").innerHTML=
    '<div class="empty">Данные v1 не найдены в этом браузере. Открой сначала рабочую версию и дождись загрузки задач.</div>';return}
  S=migrate(v1);S.seedMorning=true;S.morningOnly=false;save();render();
}
function fromBeta(){const b=read("lifeos.v2");if(!(b&&b.v===2&&Array.isArray(b.tasks)))return false;
  S=JSON.parse(JSON.stringify(b));S.tasks.forEach((t)=>{if(t.tm===undefined)t.tm=null});save();
  ["ui","fold","ckshow","focus"].forEach((k)=>{const x=localStorage.getItem("lifeos.v2."+k);if(x!=null){writeRaw("lifeos.v2b."+k,x)}});return true}
function seedMorning(){
  if(S.seedMorning)return;S.seedMorning=true;
  if(S.tasks.some((t)=>t.routine==="morning")){save();return}
  [["Душ 🚿",10],["Почистить зубы 🪥",0],["Выпить воды 💧",0],["Одеться 👕",0],["Заварить чай 🫖",5],["Лёд на лицо 🥶",2],["Зарядка 🏋️",15],["Приготовить завтрак 🍳",15],["Позавтракать 🍳",20],["Выход из дома 💼",0]]
    .forEach(([n,m],i)=>{const t=task({name:n,min:m},{routine:"morning",where:"today"});t.ord=i+1;S.tasks.push(t)});save()}
function start(){
  initFocusBtn();
  backupState();   /* копия данных ДО любых разовых переделок этой загрузки */
  const raw=localStorage.getItem(V2),v2=raw==null?null:parseState(raw);
  if(raw!=null&&!v2){brokenStart(raw);return}   /* 14.12 (аудит Б3): есть, но не читается — старьём из Beta 2 / v1 не затираем */
  if(v2){S=v2;S.tasks.forEach((t)=>{if(t.tm===undefined)t.tm=null});ensureExtras();seedMorning();if(S.morningOnly===undefined){S.morningOnly=true;save()}render();return}
  if(fromBeta()){ensureExtras();seedMorning();if(S.morningOnly===undefined)S.morningOnly=true;save();render();return}
  boot();
}
/* порядок: сырую строку откладываем → облако (оно свежее копий) → свежая копия → спрашиваем. Без связи с облаком ничего не трогаем */
async function brokenStart(raw){
  try{localStorage.setItem(BROKEN_KEY,raw)}catch{}
  const v=document.getElementById("view");v.innerHTML='<div class="empty">Данные не читаются — восстанавливаю…</div>';
  if(window.lifeosRecover){try{if(await window.lifeosRecover()){location.reload();return}}catch{brokenAsk(raw,"Нет связи с облаком.");return}}
  const c=backupList().find((x)=>x.k!==PRE_KEY);
  if(c){try{localStorage.setItem(V2,localStorage.getItem(c.k));try{localStorage.setItem("lifeos.v2b.restored",c.name)}catch{}location.reload();return}catch{}}
  brokenAsk(raw,"Копий нет.")}
function brokenAsk(raw,why){
  const v=document.getElementById("view");v.innerHTML="";const w=el("div","empty");
  w.appendChild(el("p",null,"Данные LifeOS в этом браузере не читаются. "+why+" Ничего не перезаписано."));
  const add=(t,f)=>{const b=button("chipb",t);b.style.margin="4px";b.onclick=f;w.appendChild(b)};
  add("Попробовать снова",()=>location.reload());
  add("Скачать испорченный файл",()=>downloadState(raw,"lifeos-broken-"+dayISO()+".txt"));
  backupList().forEach((c)=>add("Копия "+c.name+" · задач: "+c.n,()=>restoreBackup(c.k)));
  add("Начать с пустого дня",()=>{if(!confirm("Начать с пустого дня? Нечитаемые данные будут заменены."))return;
    localStorage.setItem(V2,JSON.stringify(migrate({})));location.reload()});
  v.appendChild(w)}
start();
{const r=localStorage.getItem("lifeos.v2b.restored");if(r){localStorage.removeItem("lifeos.v2b.restored");note("Данные не читались — взята копия от "+r)}}
