/* ---------- версии дня (LifeCore): таймлайны рядом, у каждой свои дни недели; «Применить к сегодня/завтра» ---------- */
const DV={px:26,open:""};   /* px — высота часа; open — раскрытый блок */
const dtMin=(at)=>{const [h,m]=String(at||"0:0").split(":").map(Number);let x=h*60+(m||0);if(x<240)x+=1440;return x};   /* день с 04:00 до 04:00 */
const dtAt=(m)=>{m=((m%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0")};
const dtCopyBlock=(b)=>Object.assign({},b,{id:"b-"+uid(),pre:b.pre.map((k)=>planKid(k.name,k.min)),post:b.post.map((k)=>planKid(k.name,k.min))});
function renderPlan(v){ensureDayTpl();
  const mins=(x)=>Math.max(0,Math.min(240,Math.round(+x||0)));
  const wrap=el("div","dtv");
  S.dayTpl.forEach((ver)=>{
    const col=el("div","dtcol");col.dataset.vid=ver.id;
    const hd=el("div","dthd");
    const nm=el("input","hin dtnm");nm.type="text";nm.value=ver.name;nm.maxLength=40;nm.setAttribute("aria-label","Название версии дня");
    nm.onchange=()=>{const x=nm.value.trim();if(x){ver.name=x;save()}else nm.value=ver.name};hd.appendChild(nm);
    const cp=el("button","ib","⧉");cp.type="button";cp.dataset.a="dtcopy";cp.title="Копия версии";cp.setAttribute("aria-label","Копия версии");
    cp.onclick=()=>{pushUndo();const i=S.dayTpl.indexOf(ver);S.dayTpl.splice(i+1,0,{id:"dt-"+uid(),name:ver.name+" (копия)",days:[],blocks:ver.blocks.map(dtCopyBlock)});save();render()};
    const dl=el("button","ib danger","🗑");dl.type="button";dl.dataset.a="dtdel";dl.title="Удалить версию";dl.setAttribute("aria-label","Удалить версию");
    dl.onclick=()=>{if(S.dayTpl.length<2)return;pushUndo();S.dayTpl=S.dayTpl.filter((x)=>x!==ver);save();render()};
    hd.append(cp,dl);col.appendChild(hd);
    /* дни недели: каждый день принадлежит одной версии */
    const dr=el("div","hdays");PLAN_DAYS.forEach((d)=>{const bt=el("button","chipb"+(ver.days.includes(d)?" on":""),WD[d]);bt.type="button";bt.dataset.day=d;
      bt.onclick=()=>{pushUndo();if(ver.days.includes(d))ver.days=ver.days.filter((x)=>x!==d);else{S.dayTpl.forEach((x)=>{x.days=x.days.filter((y)=>y!==d)});ver.days.push(d)}save();render()};dr.appendChild(bt)});
    col.appendChild(dr);
    const ap=el("div","dtap");[["today","Применить к сегодня"],["tomorrow","Применить к завтра"]].forEach(([k,l])=>{const b=el("button","chipb on",l);b.type="button";b.dataset.a="dtapply";b.dataset.which=k;
      b.onclick=()=>{dayTplApply(ver.id,k);render();note(k==="today"?"Блоки на сегодня заменены":"Блоки на завтра расставлены")};ap.appendChild(b)});col.appendChild(ap);
    /* таймлайн 04:00 → 04:00 */
    const tl=el("div","dttl");tl.style.height=(24*DV.px)+"px";
    for(let h=0;h<24;h++){const hh=(4+h)%24;const r=el("div","dth");r.style.top=(h*DV.px)+"px";r.style.height=DV.px+"px";r.appendChild(el("span",null,String(hh).padStart(2,"0")));tl.appendChild(r)}
    const place=(blk,b)=>{const top=(dtMin(b.at)-240)/60*DV.px;blk.style.top=top+"px";blk.style.height=Math.max(20,b.min/60*DV.px)+"px"};
    ver.blocks.forEach((b)=>{
      const blk=el("div","dtb"+(DV.open===b.id?" open":""));blk.dataset.bid=b.id;place(blk,b);
      const lab=el("div","dtl");lab.appendChild(el("b",null,b.name));lab.appendChild(el("small",null,b.at+" · "+b.min+" мин"));blk.appendChild(lab);
      const rz=el("div","dtrz");blk.appendChild(rz);
      /* перенос по вертикали и растяжение за нижний край, шаг 15 минут */
      const drag=(mode)=>(e)=>{if(e.button)return;e.preventDefault();e.stopPropagation();const y0=e.clientY,a0=dtMin(b.at),m0=b.min;let moved=false;
        const mv=(ev)=>{const dm=Math.round((ev.clientY-y0)/DV.px*60/15)*15;if(Math.abs(ev.clientY-y0)>3)moved=true;
          if(mode==="move"){const x=Math.max(240,Math.min(240+1440-15,a0+dm));b.at=dtAt(x)}else b.min=Math.max(15,Math.min(480,m0+dm));
          place(blk,b);lab.querySelector("small").textContent=b.at+" · "+b.min+" мин"};
        const up=()=>{document.removeEventListener("pointermove",mv);document.removeEventListener("pointerup",up);
          if(moved){save();render()}else if(mode==="move"){DV.open=DV.open===b.id?"":b.id;render()}};
        document.addEventListener("pointermove",mv);document.addEventListener("pointerup",up)};
      lab.addEventListener("pointerdown",drag("move"));rz.addEventListener("pointerdown",drag("size"));
      tl.appendChild(blk)});
    col.appendChild(tl);
    /* правка раскрытого блока */
    const ob=ver.blocks.find((b)=>b.id===DV.open);
    if(ob){const ed=el("div","dted");const r=el("div","plr");
      const bn=el("input","hin plnm");bn.type="text";bn.value=ob.name;bn.maxLength=40;bn.setAttribute("aria-label","Название блока");bn.onchange=()=>{const x=bn.value.trim();if(x){ob.name=x;save();render()}else bn.value=ob.name};
      const at=el("input","hin plat");at.type="time";at.value=ob.at||"";at.setAttribute("aria-label","Начало");at.onchange=()=>{if(/^\d\d:\d\d$/.test(at.value)){ob.at=at.value;save();render()}else at.value=ob.at||""};
      const mn=el("input","hin plmn");mn.type="number";mn.min=5;mn.max=480;mn.value=ob.min;mn.setAttribute("aria-label","Минуты");mn.onchange=()=>{ob.min=Math.max(5,Math.min(480,Math.round(+mn.value||30)));save();render()};
      const x=el("button","ib danger","🗑");x.type="button";x.dataset.a="dtblkdel";x.setAttribute("aria-label","Удалить блок");x.onclick=()=>{pushUndo();ver.blocks=ver.blocks.filter((b)=>b!==ob);DV.open="";save();render()};
      r.append(bn,at,mn,el("span","muted","мин"),x);ed.appendChild(r);
      [["pre","До"],["post","После"]].forEach(([side,label])=>{const row=el("div","plk");row.appendChild(el("span","muted",label));
        ob[side].forEach((k,ki)=>{const e=el("div","plki");const kn=el("input","hin");kn.type="text";kn.value=k.name;kn.maxLength=40;kn.onchange=()=>{const y=kn.value.trim();if(y){k.name=y;save()}else kn.value=k.name};
          const km=el("input","hin plmn");km.type="number";km.min=0;km.max=240;km.value=k.min;km.onchange=()=>{k.min=mins(km.value);save()};
          const kx=el("button","ib","×");kx.type="button";kx.setAttribute("aria-label","Убрать");kx.onclick=()=>{ob[side].splice(ki,1);save();render()};e.append(kn,km,el("span","muted","мин"),kx);row.appendChild(e)});
        const f=el("form","plad");f.autocomplete="off";const i=el("input","hin");i.type="text";i.placeholder="+ "+label.toLowerCase()+" (Название 10м)";f.appendChild(i);
        f.onsubmit=(ev)=>{ev.preventDefault();const raw=i.value.trim();if(!raw)return;const q=parseQuick(raw);ob[side].push(planKid(q.name,q.min||10));save();render()};row.appendChild(f);ed.appendChild(row)});
      col.appendChild(ed)}
    const ab=el("button","chipb","＋ Блок");ab.type="button";ab.dataset.a="dtblk";
    ab.onclick=()=>{const b=dtB("Новый блок","12:00",30);ver.blocks.push(b);DV.open=b.id;save();render()};col.appendChild(ab);
    wrap.appendChild(col)});
  const add=el("button","chipb on","＋ Версия дня");add.type="button";add.id="pladd";
  add.onclick=()=>{S.dayTpl.push({id:"dt-"+uid(),name:"Новый день",days:[],blocks:[]});save();render()};
  const top=el("div","dtbar");top.appendChild(el("span","muted","Версия дня: блоки LifeCore по времени. Дни недели справа от названия задают, какая версия ставится сама."));top.appendChild(add);
  v.appendChild(top);v.appendChild(wrap)}
