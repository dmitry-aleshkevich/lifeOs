/* ---------- 12.12 (OPEN п. 78) · временные теги: «Байк», «Переезд» — тема на время, поперёк проектов и разделов ----------
   S.tags [{id,name,done?}], у задачи t.tags [id]. Тег виден плашкой «#Байк» на карточке; нажал — все задачи с тегом.
   Тема закончилась — «Тег закончен»: плашки пропадают, задачи остаются, тег можно вернуть. Секторы внутри проекта — это части проекта (features/parts.js). */
const tagAll=()=>Array.isArray(S.tags)?S.tags:(S.tags=[]);
const tagById=(id)=>tagAll().find((g)=>g.id===id);
const tagsOf=(t)=>(Array.isArray(t.tags)?t.tags:[]).map(tagById).filter((g)=>g&&!g.done);
function tagFind(name){const n=String(name||"").trim().replace(/^#/,"").toLowerCase();return n?tagAll().find((g)=>g.name.toLowerCase()===n):null}
function tagMake(name){const nm=String(name||"").trim().replace(/^#/,"").slice(0,30);if(!nm)return null;
  const old=tagFind(nm);if(old){delete old.done;return old}const g={id:"tg-"+uid(),name:nm};tagAll().push(g);return g}
function tagSet(t,g,on){const a=new Set(Array.isArray(t.tags)?t.tags:[]);on?a.add(g.id):a.delete(g.id);if(a.size)t.tags=[...a];else delete t.tags}
function tagToggle(t,g){pushUndo();const on=!(t.tags||[]).includes(g.id);tagSet(t,g,on);logA((on?"тег #":"снят тег #")+g.name+" "+nmq(t));save();render()}
/* пункты меню задачи: живые теги галочками, «Новый тег…» */
function tagMenuItems(t){const cur=new Set(t.tags||[]),list=tagAll().filter((g)=>!g.done||cur.has(g.id)).map((g)=>[(cur.has(g.id)?"✓ ":"    ")+"#"+g.name,()=>tagToggle(t,g)]);
  if(list.length)list.push("-");
  list.push(["＋ Новый тег…",()=>{const v=prompt("Тег (на время: Байк, Переезд):","");if(!v||!v.trim())return;pushUndo();const g=tagMake(v);if(!g)return;tagSet(t,g,true);logA("тег #"+g.name+" "+nmq(t));save();render()}]);
  return list}
/* нажали плашку: задачи с тегом (несделанные сверху), «Тег закончен» */
function tagPop(g,x,y){const ts=S.tasks.filter((t)=>(t.tags||[]).includes(g.id)&&!t.archived).sort((a,b)=>(a.done-b.done)||((a.ord||0)-(b.ord||0)));
  const items=ts.slice(0,14).map((t)=>[(t.done?"✓ ":"    ")+t.name,()=>{UI.sys=t.type==="работа"?"работа":"дела";UI.view="tasks";UI.open=t.id;render()}]);
  items.push("-",["Переименовать…",()=>{const v=prompt("Тег:",g.name);if(v&&v.trim()){pushUndo();g.name=v.trim().replace(/^#/,"").slice(0,30);save();render()}}],
    ["Тег закончен — убрать плашки",()=>{pushUndo();g.done=true;logA("тег закончен #"+g.name);save();render();note("#"+g.name+" закончен · Cmd+Z вернёт")}]);
  popup(x,y,items)}
{const o=cardBase;cardBase=function(t,opt){const li=o.apply(this,arguments),gs=tagsOf(t);if(!gs.length||!li)return li;
  let meta=li.querySelector(".meta");if(!meta){meta=el("div","meta");const tx=li.querySelector(".txt");if(!tx)return li;tx.appendChild(meta)}
  gs.forEach((g)=>{const c=button("chip tagc","#"+g.name);c.dataset.tag=g.id;c.title="Задачи с тегом";
    c.onclick=(e)=>{e.stopPropagation();const r=c.getBoundingClientRect();tagPop(g,r.left,r.bottom+4)};meta.appendChild(c)});
  return li}}
