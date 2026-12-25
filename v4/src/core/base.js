/* ---------- база: одна задача, одна форма (ARCHITECTURE.md §4) ---------- */
function task(src,over){
  return Object.assign({
    id:String(src.id||Math.random().toString(36).slice(2)),
    name:String(src.name||""), desc:String(src.note||src.desc||""),
    check:Array.isArray(src.check)?src.check:[],
    type:"дела", project:src.project||"", routine:"",
    where:src.where||"", ord:0,
    at:src.at||"", due:src.due||"", min:Number(src.min)||0,
    spent:+src.spent||0, sessions:+src.sessions||0, acc:+src.acc||0,
    done:!!src.done, doneAt:+src.doneAt||0, tm:null, archived:false,
    status:src.done?"done":"", stage:"", waitUntil:src.waitUntil||"",
    link:src.link||"", rel:src.rel||"",
  },over);
}
function migrate(v1){
  const out=[], add=(t)=>{t.ord=out.length;out.push(t)};
  (v1.tasks||[]).forEach((t)=>add(task(t,{type:"дела",where:t.where||"today"})));
  ["morning","evening"].forEach((k)=>((v1.routines||{})[k]||[]).forEach((t)=>add(task(t,{type:"дела",routine:k,where:"today"}))));
  ((v1.work||{}).tasks||[]).forEach((t)=>add(task(t,{type:"работа",status:t.status||"",stage:t.stage||"",
    where:"",link:t.parent||"",rel:t.parent?"post":""})));
  const pj=(v1.projects||[]).map((p)=>({id:p.id,name:p.name,color:p.color||"gray",type:p.kind==="work"?"работа":"дела"}))
    .concat(((v1.work||{}).projects||[]).map((p)=>({id:p.id,name:p.name,color:p.color||"gray",type:"работа"})));
  return {v:2,migratedAt:Date.now(),projects:pj,tasks:out};
}

let S=null;
const UI=(()=>{const u={sys:"дела",env:"list",view:"tasks"},r=read("lifeos.v2b.ui")||{};if(!r.view&&matchMedia("(max-width:600px)").matches)u.view="home";   /* 21.12: телефон впервые — сразу «День» */if(["home","tasks","habits","stats","plan","scen","map","prog"].includes(r.view))u.view=r.view;
  if(r.sys==="дела"||r.sys==="работа")u.sys=r.sys;if(["list","kanban","timeline","calendar"].includes(r.env))u.env=r.env;return u})();
const ENVBY=(()=>{const e=read("lifeos.v2b.envby")||{};if(!e[UI.sys])e[UI.sys]=UI.env;return e})();
const setEnvBy=(sys,env)=>{ENVBY[sys]=env;write("lifeos.v2b.envby",ENVBY)};
const proj=(id)=>{const p=S.projects.find((x)=>x.id===id)||null;return p&&p.type===UI.sys&&(UI.sys==="работа"||!/^работа$/i.test(p.name))?p:null};
/* шаг оболочки: рисуется внутри блока родителя, а не отдельной задачей на таймлайне */
const ownTime=(t)=>!!(t.at&&!t.aa);   /* свой час у шага: живёт на таймлайне сам, не внутри блока родителя */
/* «живая» задача: не в архиве, не шаблон (tpl/tplVer), не рутина, не ссылка-копия. Единое место вместо повторов фильтров. */
const live=(t)=>!t.archived&&!t.routine&&!t.tpl&&!t.tplVer&&!t.link;
const boxKid=(t)=>{if(!t.link)return false;const p=byId(t.link);if(!(p&&p.box))return false;if(ownTime(t))return false;
  return !(t.tm&&t.tm.run&&!/^\d{1,2}:\d\d$/.test(String(p.at||"")))};   /* идущий шаг оболочки без времени показываем сам */
/* длина блока оболочки на таймлайне: только шаги без своего времени */
const blockMin=(t)=>t.box?S.tasks.filter((k)=>k.link===t.id&&!ownTime(k)).reduce((a,k)=>a+(k.min>0?k.min:10),0):t.min;
const boxRun=(t)=>!!(t.box&&S.tasks.some((k)=>k.link===t.id&&k.tm&&k.tm.run&&!k.done));
/* шаги оболочки: тонкие полоски внутри блока родителя */
function boxSegs(slot,t,k){if(!t.box)return;let cur=0;
  S.tasks.filter((x)=>x.link===t.id&&!ownTime(x)).forEach((x)=>{const m=x.min>0?x.min:10,g=el("div","kseg"+(x.done?" done":"")+(x.tm&&x.tm.run?" run":""));
    g.style.top=(cur*k)+"px";g.style.height=(m*k)+"px";g.title=x.name+" · "+m+" мин";g.appendChild(el("span",null,x.name));slot.appendChild(g);cur+=m})}
/* 09.12: минутка — задача на 1 мин (Дела или Работа, верхнего уровня): живёт в виджете «⚡ Минутка» и колонке канбана, из списков, фокуса и плана скрыта */
const isMinT=(t)=>!!t&&t.min===1&&!t.link&&!t.routine&&!t.tpl&&!t.tplVer&&(t.type==="дела"||t.type==="работа");
const MZ_PL={"дом":"🏠","комп":"💻","путь":"🚶"};
const placeOf=(t)=>MZ_PL[t.place]?t.place:t.type==="работа"?"комп":"дом";
const mine=()=>S.tasks.filter((t)=>t.type===UI.sys&&!t.routine&&!t.tplVer&&(!t.tpl||CORE.show&&!/^bki?:/.test(t.tpl)));   /* рутины живут в своих группах «Утро»/«Вечер»; блоки дня и их постоянные дела — только в ленте */

