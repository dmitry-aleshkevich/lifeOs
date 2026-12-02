/* ---------- версии дня (LifeCore): колонки как в «Неделе», задачи — обычные карточки; «Применить к сегодня/завтра» ---------- */
function renderPlan(v){ensureDayTpl();
  const PX=WK.px;
  const bar=el("div","dtbar");bar.appendChild(el("span","muted","Версии дня: двигай и растягивай задачи как обычно. Дни недели у версии — какая ставится сама."));
  const add=el("button","chipb on","＋ Версия дня");add.type="button";add.id="pladd";
  add.onclick=()=>{S.dayTpl.push({id:"dt-"+uid(),name:"Новый день",days:[]});save();render()};bar.appendChild(add);v.appendChild(bar);
  const wrap=el("div","wkv dtv");
  const all=S.dayTpl.map((ver)=>dtTasks(ver).filter((t)=>!t.link&&railMin(t.at)!==null).map((t)=>({t,a:railMin(t.at),z:railMin(t.at)+Math.max(t.min||15,10)})));
  const h0=Math.min(8,...all.flat().map((e)=>Math.floor(e.a/60))),h1=Math.max(28,...all.flat().map((e)=>Math.ceil(e.z/60)));
  S.dayTpl.forEach((ver,vi)=>{
    const col=el("div","dtcol");col.dataset.vid=ver.id;
    const hd=el("div","dthd");
    const nm=el("input","hin dtnm");nm.type="text";nm.value=ver.name;nm.maxLength=40;nm.setAttribute("aria-label","Название версии дня");
    nm.onchange=()=>{const x=nm.value.trim();if(x){ver.name=x;save()}else nm.value=ver.name};hd.appendChild(nm);
    const cp=el("button","ib","⧉");cp.type="button";cp.dataset.a="dtcopy";cp.title="Копия версии";cp.setAttribute("aria-label","Копия версии");
    cp.onclick=()=>{pushUndo();S.dayTpl.splice(S.dayTpl.indexOf(ver)+1,0,dtClone(ver,ver.name+" (копия)"));save();render()};
    const dl=el("button","ib danger","🗑");dl.type="button";dl.dataset.a="dtdel";dl.title="Удалить версию";dl.setAttribute("aria-label","Удалить версию");
    dl.onclick=()=>{if(S.dayTpl.length<2)return;pushUndo();S.tasks=S.tasks.filter((t)=>t.tplVer!==ver.id);S.dayTpl=S.dayTpl.filter((x)=>x!==ver);save();render()};
    hd.append(cp,dl);col.appendChild(hd);
    /* дни недели: каждый день принадлежит одной версии */
    const dr=el("div","hdays");PLAN_DAYS.forEach((d)=>{const bt=el("button","chipb"+(ver.days.includes(d)?" on":""),WD[d]);bt.type="button";bt.dataset.day=d;
      bt.onclick=()=>{pushUndo();if(ver.days.includes(d))ver.days=ver.days.filter((x)=>x!==d);else{S.dayTpl.forEach((x)=>{x.days=x.days.filter((y)=>y!==d)});ver.days.push(d)}save();render()};dr.appendChild(bt)});
    col.appendChild(dr);
    const ap=el("div","dtap");[["today","Применить к сегодня"],["tomorrow","Применить к завтра"]].forEach(([k,l])=>{const b=el("button","chipb on",l);b.type="button";b.dataset.a="dtapply";b.dataset.which=k;
      b.onclick=()=>{dayTplApply(ver.id,k);render();note(k==="today"?"Блоки на сегодня заменены":"Блоки на завтра расставлены")};ap.appendChild(b)});col.appendChild(ap);
    /* та же колонка, что день в «Неделе» */
    const g=el("div","dtgrid"),ax=el("div","wkax");ax.style.height=((h1-h0)*PX)+"px";
    for(let x=h0;x<h1;x++){const s=el("span",null,String(x%24).padStart(2,"0"));s.style.top=((x-h0)*PX)+"px";ax.appendChild(s)}g.appendChild(ax);
    const tl=el("div","tl wkc");tl.dataset.date="tpl:"+ver.id;tl.dataset.h0=h0;tl.dataset.h1=h1;tl.dataset.px=PX;tl.style.height=((h1-h0)*PX)+"px";tl.style.backgroundSize="100% "+PX+"px";
    wkFillCol(tl,all[vi].sort((x,y)=>x.a-y.a||y.z-x.z),h0,PX,"дела");g.appendChild(tl);col.appendChild(g);
    const ab=el("button","chipb","＋ Задача");ab.type="button";ab.dataset.a="dtblk";
    ab.onclick=()=>{const p=dtAdd(ver,"Новая задача","12:00",30);UI.ropen=p.id;save();render()};col.appendChild(ab);
    wrap.appendChild(col)});
  v.appendChild(wrap)}
