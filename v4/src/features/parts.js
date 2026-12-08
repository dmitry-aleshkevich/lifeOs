/* ---------- 09.12: части проекта — колонка проекта делится на 2–5 частей (p.parts [{id,name}], у задачи t.part) ----------
   Без частей разделителей нет. Часть — тонкая линия с названием: ▾/▸ сворачивает (помнит устройство), двойной клик — переименовать.
   Меню ⋯ в шапке проекта: разделить, добавить часть, удалить часть (задачи — в соседнюю), убрать разделение */
const projParts=(pid)=>{const p=S.projects.find((x)=>x.id===pid);return p&&Array.isArray(p.parts)&&p.parts.length?p.parts:null};
const partOf=(t,parts)=>parts.some((x)=>x.id===t.part)?t.part:parts[0].id;
function partsRender(c,pid,items,opt){const parts=projParts(pid);
  parts.forEach((pt)=>{const its=items.filter((t)=>partOf(t,parts)===pt.id),fk="part:"+pid+":"+pt.id,shut=kbFolded(fk);
    const h=el("div","part"+(shut?" shut":""));h.dataset.part=pt.id;
    const ar=el("span","ar",shut?"▸":"▾"),nm=el("span","pn",pt.name);nm.title="Двойной клик — переименовать";
    h.append(ar,nm,el("span","c",String(its.length)));
    let tm=null;   /* одиночный клик сворачивает с паузой — двойной успевает переименовать */
    h.onclick=(e)=>{if(swallow||e.target.closest("input"))return;e.stopPropagation();clearTimeout(tm);if(e.detail>1)return;tm=setTimeout(()=>kbFold(fk,!shut),260)};
    nm.ondblclick=(e)=>{e.stopPropagation();clearTimeout(tm);const i=el("input","pnin");i.type="text";i.value=pt.name;i.maxLength=40;nm.replaceWith(i);i.focus();i.select();
      let fin=false;const done=(ok)=>{if(fin)return;fin=true;const v=i.value.trim();if(ok&&v&&v!==pt.name){pushUndo();pt.name=v;logA("часть переименована: "+v);save()}render()};
      i.onkeydown=(ev)=>{ev.stopPropagation();if(ev.key==="Enter")done(true);else if(ev.key==="Escape")done(false)};i.onblur=()=>done(true)};
    c.appendChild(h);if(!shut)its.forEach((t)=>rowWithKids(c,t,opt))})}
function partsMenu(pid,x,y){const p=S.projects.find((q)=>q.id===pid);if(!p)return;const parts=projParts(pid),items=[];
  const mk=(n)=>({id:"pt-"+uid(),name:"Часть "+n});
  if(!parts){[2,3,4,5].forEach((n)=>items.push(["⫶ Разделить на "+n,()=>{pushUndo();p.parts=Array.from({length:n},(_,i)=>mk(i+1));logA("проект «"+p.name+"» разделён на "+n);save();render()}]))}
  else{if(parts.length<5)items.push(["＋ Добавить часть",()=>{pushUndo();parts.push(mk(parts.length+1));save();render()}]);
    if(parts.length>1)parts.forEach((pt,i)=>items.push(["Удалить «"+pt.name+"»",()=>{pushUndo();const to=parts[i?i-1:1].id;
      S.tasks.forEach((t)=>{if(t.project===pid&&partOf(t,parts)===pt.id)t.part=to});p.parts=parts.filter((q)=>q!==pt);save();render()}]));
    items.push("-",["Убрать разделение",()=>{pushUndo();delete p.parts;S.tasks.forEach((t)=>{if(t.project===pid)delete t.part});logA("проект «"+p.name+"»: без частей");save();render()}])}
  popup(x,y,items)}
/* куда бросили в колонке проекта с частями: последняя линия части выше курсора */
function partAt(col,y){let id=null;col.querySelectorAll(".part").forEach((h)=>{if(h.getBoundingClientRect().top<y)id=h.dataset.part});return id||(col.querySelector(".part")||{}).dataset?.part||null}
