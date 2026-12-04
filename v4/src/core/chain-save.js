/* Подзадачи — «оболочка»: задача с подзадачами (box) = последовательные шаги; её длительность — сумма шагов, шаги идут подряд от её начала.
   Прежние пред- и пост-задачи превращаются в обычные подзадачи: «до» первыми, собственное время задачи — средним шагом, «после» последними. */
const kidMin=(k)=>k.min>0?k.min:10;
function subNorm(){let ch=false;
  const parents=S.tasks.filter((t)=>!t.link&&!t.routine&&t.type!=="сценарий"&&hasKids(t));
  parents.forEach((P)=>{
    let ks=kidsOf(P);
    if(!P.box){ch=true;
      const pre=ks.filter((k)=>k.rel==="pre"),post=ks.filter((k)=>k.rel!=="pre");
      const M=task({name:"Основное",min:P.min>0?P.min:10},{type:P.type,where:P.where,project:P.project,status:P.status,tpl:P.tpl||"",tplDay:P.tplDay||"",link:P.id,rel:"post",archived:P.archived,tplVer:P.tplVer||"",due:P.due});
      M.done=P.done;M.doneAt=P.doneAt;M.spent=P.spent;M.acc=P.acc;M.sessions=P.sessions;M.tm=P.tm;P.tm=null;P.spent=0;P.acc=0;
      if(P.done)ks.forEach((k)=>{k.done=true;k.doneAt=k.doneAt||P.doneAt});
      const pm=(a)=>{const m=/^(\d{1,2}):(\d\d)$/.exec(String(a||""));return m?+m[1]*60+ +m[2]:null};
      const st=pm(P.at);if(st!==null&&pre.length){const v=Math.max(0,st-pre.reduce((a,k)=>a+kidMin(k),0));P.at=String(Math.floor(v/60)).padStart(2,"0")+":"+String(v%60).padStart(2,"0")}
      S.tasks=S.tasks.filter((k)=>k.link!==P.id);
      const i=S.tasks.indexOf(P);S.tasks.splice(i+1,0,...[...pre,M,...post].map((k)=>{k.rel="post";if(k.aa){k.at="";delete k.aa}return k}));
      P.box=1;ks=kidsOf(P)}
    /* новая «предзадача» у оболочки встаёт первой, но это тоже обычный шаг */
    const first=ks.find((k)=>k.rel!=="pre");
    ks.filter((k)=>k.rel==="pre").forEach((k)=>{ch=true;k.rel="post";S.tasks.splice(S.tasks.indexOf(k),1);S.tasks.splice(S.tasks.indexOf(first||P)+(first?0:1),0,k)});
    ks=kidsOf(P);
    if(!S.midRen)ks.forEach((k)=>{if(k.name===P.name){k.name="Основное";ch=true}});   /* прежний «средний шаг» с названием родителя */
    /* шаги переезжают вместе с родителем: проект, а у Дел — группа и колонка (кроме шагов со своим днём) */
    ks.forEach((k)=>{if((k.project||"")!==(P.project||"")){k.project=P.project;ch=true}
      if(P.type==="дела"&&!k.due&&((k.where||"")!==(P.where||"")||(k.col||"")!==(P.col||""))){k.where=P.where;if(P.col)k.col=P.col;else delete k.col;ch=true}});
    {const sum=ks.reduce((a,k)=>a+kidMin(k),0);if(P.min!==sum){P.min=sum;ch=true}}
    if(ks.length&&ks.every((k)=>k.done)){if(!P.done){P.done=true;P.doneAt=Math.max(...ks.map((k)=>k.doneAt||0))||NOW();ch=true}}
    else if(P.done&&ks.some((k)=>!k.done)){P.done=false;P.doneAt=0;ch=true}})
  S.midRen=1;
  /* оболочка без подзадач снова обычная задача */
  S.tasks.forEach((t)=>{if(t.box&&!hasKids(t)){delete t.box;ch=true;if(!(t.min>0))t.min=30}});return ch}
function chainSync(){
  try{subNorm()}catch(e){console.error(e)}
  const kids={},pd=(n)=>String(n).padStart(2,"0"),mn=(t,d)=>t.min>0?t.min:d,pm=(a)=>{if(!/^\d{1,2}:\d\d$/.test(String(a||"")))return null;const [h,m]=String(a).split(":").map(Number);return h*60+m};
  S.tasks.forEach((t)=>{if(t.aa&&!t.link){t.at="";delete t.aa}   /* вынули из цепочки — авто-время больше не нужно */
    if(t.link&&(t.rel==="pre"||t.rel==="post"))(kids[t.link]=kids[t.link]||[]).push(t)});
  const walk=(a,seen)=>{if(seen.has(a.id))return;seen.add(a.id);const ks=kids[a.id];if(!ks)return;
    const st=pm(a.at),has=st!==null,end=has?(a.box?st:st+mn(a,30)):0;
    const put=(k,v)=>{if(k.aa||!k.at){if(has&&v>=0&&v<1440){k.at=pd(Math.floor(v/60))+":"+pd(v%60);k.aa=1;if(a.due)k.due=a.due;return true}if(k.aa){k.at="";delete k.aa}}return false};
    let cur=st;const pre=ks.filter((k)=>k.rel==="pre"),post=ks.filter((k)=>k.rel==="post");
    for(let i=pre.length-1;i>=0;i--){const k=pre[i];if(has&&!(k.aa||!k.at)&&pm(k.at)!==null)cur=pm(k.at);else{cur-=mn(k,15);put(k,cur)}walk(k,seen)}
    cur=end;
    for(const k of post){if(has&&!(k.aa||!k.at)&&pm(k.at)!==null){walk(k,seen);continue}put(k,cur);cur+=mn(k,a.box?10:15);walk(k,seen)}};
  S.tasks.forEach((t)=>{if(!(t.link&&(t.rel==="pre"||t.rel==="post")))walk(t,new Set())})}
function save(){try{stuckMark()}catch{}try{pickRecord()}catch{}try{chainSync()}catch{}write(V2,S);try{botSync()}catch{}}
