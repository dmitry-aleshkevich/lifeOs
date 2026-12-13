/* ---------- этапы проекта (09.12 «части», 13.12 — панели, OPEN п. 88): колонка проекта делится на 2–5 этапов (p.parts [{id,name}], у задачи t.part) ----------
   Этап — панель: номер (✓ — всё сделано), название, «сделано/всего», полоска. Клик по шапке — свернуть / развернуть (помнит устройство),
   у свёрнутого под шапкой серым первые задачи. Двойной клик по названию — переименовать. Шапку можно тащить вверх-вниз — этап переезжает с задачами.
   Меню ⋯ в шапке проекта: разделить, добавить этап, свернуть / развернуть всё, убрать этапы; ⋯ этапа: переименовать, задача в этап, удалить */
const projParts=(pid)=>{const p=S.projects.find((x)=>x.id===pid);return p&&Array.isArray(p.parts)&&p.parts.length?p.parts:null};
const partOf=(t,parts)=>parts.some((x)=>x.id===t.part)?t.part:parts[0].id;
const partFk=(pid,id)=>"part:"+pid+":"+id;
let KSTF=null;   /* этап, в который только что бросили: мигает «+1» */
/* все задачи этапа (и сделанные — для «сделано/всего») */
const partAll=(pid,parts,id)=>S.tasks.filter((t)=>t.project===pid&&!t.link&&!t.archived&&!t.routine&&!t.tpl&&(t.type==="дела"||t.type==="работа")&&partOf(t,parts)===id);
function partRename(nm,pt){const i=el("input","pnin");i.type="text";i.value=pt.name;i.maxLength=40;nm.replaceWith(i);i.focus();i.select();
  let fin=false;const done=(ok)=>{if(fin)return;fin=true;const v=i.value.trim();if(ok&&v&&v!==pt.name){pushUndo();pt.name=v;logA("этап переименован: "+v);save()}render()};
  i.onpointerdown=(ev)=>ev.stopPropagation();i.onkeydown=(ev)=>{ev.stopPropagation();if(ev.key==="Enter")done(true);else if(ev.key==="Escape")done(false)};i.onblur=()=>done(true)}
function partsRender(c,pid,items,opt){const parts=projParts(pid);c.classList.add("kstcol");
  parts.forEach((pt,ix)=>{const its=items.filter((t)=>partOf(t,parts)===pt.id),fk=partFk(pid,pt.id),shut=kbFolded(fk);
    const all=partAll(pid,parts,pt.id),dn=all.filter((t)=>t.done).length,ok=all.length>0&&dn===all.length;
    const st=el("div","kstage"+(shut?" shut":"")+(ok?" ok":""));st.dataset.part=pt.id;
    if(KSTF&&KSTF.part===pt.id&&Date.now()-KSTF.at<1600)st.classList.add("flash");
    const h=el("div","part");h.dataset.part=pt.id;
    const ar=el("span","ar",shut?"›":"⌄"),num=el("span","num",ok?"✓":String(ix+1)),nm=el("span","pn",pt.name);nm.title="Двойной клик — переименовать";
    const bar=el("span","kbar"),bi=el("i");bi.style.width=(all.length?Math.round(dn/all.length*100):0)+"%";bar.appendChild(bi);
    h.append(ar,num,nm,el("span","c",dn+"/"+all.length),bar);
    if(st.classList.contains("flash"))h.appendChild(el("span","kbadge","+1"));
    const mb=button("kft kstm","⋯");mb.title="Этап";mb.setAttribute("aria-label","Меню этапа");
    mb.onclick=(e)=>{e.stopPropagation();const r=mb.getBoundingClientRect();popup(r.left,r.bottom+4,[
      ["Переименовать",()=>{const n=c.querySelector('.kstage[data-part="'+pt.id+'"] .pn');if(n)partRename(n,pt)}],
      ["＋ Задача в этот этап",()=>{const t=makeTask({name:"Новая задача",min:0},{project:pid,status:"",where:""});t.part=pt.id;if(shut)kbFold(fk,false);else render();
        const n2=document.querySelector('#view [data-cid="'+t.id+'"] .nm');if(n2)editName(n2,t,true)}],
      ...(parts.length>1?["-",["Удалить этап (задачи — в соседний)",()=>partDel(pid,pt)]]:[])])};
    h.appendChild(mb);
    let tm=null;   /* одиночный клик сворачивает с паузой — двойной успевает переименовать */
    h.onclick=(e)=>{if(swallow||e.target.closest("input,button"))return;e.stopPropagation();clearTimeout(tm);if(e.detail>1)return;tm=setTimeout(()=>kbFold(fk,!shut),260)};
    nm.ondblclick=(e)=>{e.stopPropagation();clearTimeout(tm);partRename(nm,pt)};
    wirePartDrag(h,st,c,pid);
    st.appendChild(h);
    if(shut){const open=all.filter((t)=>!t.done),src=open.length?open:all;
      if(src.length)st.appendChild(el("div","kprev",src.slice(0,2).map((t)=>t.name).join(" · ")+(src.length>2?" · +"+(src.length-2):"")))}
    else if(its.length)its.forEach((t)=>rowWithKids(st,t,opt));
    else st.appendChild(el("div","kempty","Пусто — перетащи сюда задачу"));
    c.appendChild(st)})}
function partDel(pid,pt){const p=S.projects.find((q)=>q.id===pid),parts=projParts(pid);if(!p||!parts||parts.length<2)return;pushUndo();
  const i=parts.indexOf(pt),to=parts[i?i-1:1].id;S.tasks.forEach((t)=>{if(t.project===pid&&partOf(t,parts)===pt.id)t.part=to});
  p.parts=parts.filter((q)=>q!==pt);logA("этап удалён: "+pt.name);save();render()}
function partsFoldAll(pid,v){const parts=projParts(pid);if(!parts)return;parts.forEach((pt)=>{KBF[partFk(pid,pt.id)]=v});write("lifeos.v4.kbfold",KBF);render()}
function partsMenu(pid,x,y){const p=S.projects.find((q)=>q.id===pid);if(!p)return;const parts=projParts(pid),items=[];
  const mk=(n)=>({id:"pt-"+uid(),name:"Этап "+n});
  if(!parts){[2,3,4,5].forEach((n)=>items.push(["⫶ Разделить на "+n+(n<5?" этапа":" этапов"),()=>{pushUndo();p.parts=Array.from({length:n},(_,i)=>mk(i+1));logA("проект «"+p.name+"» разделён на "+n);save();render()}]))}
  else{if(parts.length<5)items.push(["＋ Добавить этап",()=>{pushUndo();parts.push(mk(parts.length+1));save();render()}]);
    items.push(["Свернуть всё",()=>partsFoldAll(pid,true)],["Развернуть всё",()=>partsFoldAll(pid,false)]);
    items.push("-",["Убрать этапы",()=>{pushUndo();delete p.parts;S.tasks.forEach((t)=>{if(t.project===pid)delete t.part});logA("проект «"+p.name+"»: без этапов");save();render()}])}
  popup(x,y,items)}
/* куда бросили в колонке с этапами: этап под курсором (между этапами — тот, что выше) */
function stageAt(col,y){let s=null;col.querySelectorAll(".kstage").forEach((x)=>{if(x.getBoundingClientRect().top<=y)s=x});return s||col.querySelector(".kstage")}
function partAt(col,y){const s=stageAt(col,y);return s?s.dataset.part:null}
/* шапку этапа тащим вверх-вниз: на время все этапы складываются в строки, линия — куда встанет */
function wirePartDrag(h,st,col,pid){let P=null;
  h.addEventListener("pointerdown",(e)=>{if(e.target.closest("button,input")||(e.pointerType==="mouse"&&e.button!==0))return;e.stopPropagation();
    P={x:e.clientX,y:e.clientY,on:false};addEventListener("pointermove",move);addEventListener("pointerup",up);addEventListener("pointercancel",cancel)});
  const others=()=>[...col.querySelectorAll(".kstage")].filter((x)=>x!==st);
  const move=(e)=>{if(!P)return;
    if(!P.on){if(Math.hypot(e.clientX-P.x,e.clientY-P.y)<6)return;P.on=true;col.classList.add("kstdrag");st.classList.add("kstmove");document.body.classList.add("drag");
      try{getSelection().removeAllRanges()}catch{}
      const g=h.cloneNode(true);g.classList.add("kstghost");g.style.width=h.getBoundingClientRect().width+"px";document.body.appendChild(g);P.g=g;
      const ln=el("div","dropline");document.body.appendChild(ln);P.ln=ln}
    e.preventDefault();P.g.style.left=(e.clientX-20)+"px";P.g.style.top=(e.clientY-14)+"px";
    const os=others();let idx=os.length;for(let i=0;i<os.length;i++){const r=os[i].getBoundingClientRect();if(e.clientY<r.top+r.height/2){idx=i;break}}P.idx=idx;
    const ref=os[idx]||os[os.length-1];if(!ref){P.ln.hidden=true;return}const r=ref.getBoundingClientRect();
    P.ln.hidden=false;P.ln.style.left=r.left+"px";P.ln.style.width=r.width+"px";P.ln.style.top=(os[idx]?r.top-4:r.bottom+3)+"px"};
  const up=()=>end(true),cancel=()=>end(false);
  const end=(ok)=>{removeEventListener("pointermove",move);removeEventListener("pointerup",up);removeEventListener("pointercancel",cancel);
    if(!P)return;const p=P;P=null;if(!p.on)return;
    col.classList.remove("kstdrag");st.classList.remove("kstmove");document.body.classList.remove("drag");p.g.remove();p.ln.remove();swallow=true;setTimeout(()=>{swallow=false},60);
    if(!ok||p.idx===undefined)return;const pr=S.projects.find((q)=>q.id===pid),parts=projParts(pid);if(!pr||!parts)return;
    const me=parts.find((x)=>x.id===st.dataset.part),rest=parts.filter((x)=>x!==me),ord=rest.slice(0,p.idx).concat([me],rest.slice(p.idx));
    if(ord.every((x,i)=>x===parts[i])){render();return}
    pushUndo();pr.parts=ord;logA("этап «"+me.name+"» → место "+(p.idx+1));save();render()};
}
