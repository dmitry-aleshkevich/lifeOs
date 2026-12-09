/* ---------- Главная · виджеты как на Mac: размеры S/M/L/XL, режим «Изменить», перетаскивание, галерея, счётчики ---------- */
const HW_SIZES=["S","M","L","XL"];
const HW={
  pk:{t:"Тройка дня",size:"M",make:()=>hPicks("all")},
  fin:{t:"Финансы",size:"XL",make:()=>finBox()},
  days:{t:"Мои дни",size:"M",make:()=>hDays()},
  hab:{t:"Привычки",size:"S",make:(w)=>hHabits(w)},
  year:{t:"Привычки · год",size:"L",make:()=>hYear()},
  now:{t:"Сейчас",size:"S",make:()=>hNow()},
  cal:{t:"Календарь",size:"S",make:()=>hCal()},
  cnt:{t:"Счётчик",size:"S",many:true,make:(w)=>hCounter(w)}};
function hwList(){if(!S.home||!Array.isArray(S.home.ws)){
    S.home={ws:[["cnt","S",{name:"Новый год",date:(new Date(NOW()).getFullYear()+1)+"-01-01"}],["now","S"],["cal","S"],["prog","M"],["pk","M"],["days","M"],["hab","S"],["year","M"],["fin","XL"]]
      .map(([kind,size,cfg],i)=>({id:"w"+i,kind,size,cfg:cfg||null}))}}
  /* один раз у всех: «Календарь» S рядом с «Сейчас» (убрать можно через «Изменить»; второй раз не добавляется) */
  if(!S.home.calAdded){S.home.calAdded=true;if(!S.home.ws.some((w)=>w.kind==="cal")){const i=S.home.ws.findIndex((w)=>w.kind==="now");S.home.ws.splice(i<0?S.home.ws.length:i+1,0,{id:"w"+Date.now().toString(36),kind:"cal",size:"S",cfg:null})}save()}
  /* 10.12: «Три дела · Дела» и «· Работа» → одна «Тройка дня» */
  if(!S.home.pk1){S.home.pk1=true;const i=S.home.ws.findIndex((w)=>w.kind==="pkd"||w.kind==="pkw");
    if(i>=0&&!S.home.ws.some((w)=>w.kind==="pk"))S.home.ws.splice(i,0,{id:"w"+Date.now().toString(36)+"p",kind:"pk",size:"M",cfg:null});
    save()}
  S.home.ws=S.home.ws.filter((w)=>HW[w.kind]);return S.home.ws}
function hwSave(){save();render()}
function renderHomeGrid(grid){const ws=hwList(),edit=!!UI.homeEdit;grid.classList.toggle("hedit",edit);
  ws.forEach((w,i)=>{let b,gh=null;try{gh=!edit&&HW_EMPTY[w.kind]&&HW_EMPTY[w.kind].e()?HW_EMPTY[w.kind]:null}catch(e){gh=null}
    try{b=gh?hGhost(gh):HW[w.kind].make(w)}catch(e){b=hBox(HW[w.kind].t,"")}
    b.classList.add("hw","hs-"+(gh?"S":w.size));b.dataset.wid=w.id;
    if(edit){b.draggable=true;
      const c=el("div","hw-ctl");HW_SIZES.forEach((s)=>{const x=button("hw-sz"+(s===w.size?" on":""),s);x.onclick=(e)=>{e.stopPropagation();w.size=s;hwSave()};c.appendChild(x)});
      const l=button("hw-mv","‹"),r=button("hw-mv","›");l.title="Левее";r.title="Правее";
      l.onclick=(e)=>{e.stopPropagation();if(i>0){ws.splice(i-1,0,ws.splice(i,1)[0]);hwSave()}};
      r.onclick=(e)=>{e.stopPropagation();if(i<ws.length-1){ws.splice(i+1,0,ws.splice(i,1)[0]);hwSave()}};
      c.prepend(l);c.appendChild(r);
      const del=button("hw-del","✕");del.title="Убрать виджет";del.onclick=(e)=>{e.stopPropagation();ws.splice(i,1);hwSave()};
      b.append(c,del);
      b.ondragstart=(e)=>{e.dataTransfer.setData("text/plain",w.id);b.classList.add("drag")};
      b.ondragend=()=>b.classList.remove("drag");
      b.ondragover=(e)=>e.preventDefault();
      b.ondrop=(e)=>{e.preventDefault();const id=e.dataTransfer.getData("text/plain"),f=ws.findIndex((x)=>x.id===id);if(f<0||f===i)return;ws.splice(i,0,ws.splice(f,1)[0]);hwSave()};
      b.addEventListener("click",(e)=>{if(!e.target.closest(".hw-ctl,.hw-del,.cnt-gear"))e.stopPropagation()},true)}
    grid.appendChild(b)});
  if(edit){const g=el("div","hw-gal");g.appendChild(el("b",null,"＋ Добавить виджет"));
    Object.keys(HW).forEach((k)=>{if(!HW[k].many&&ws.some((w)=>w.kind===k))return;const x=button("hw-add",HW[k].t);
      x.onclick=()=>{const w={id:"w"+Date.now().toString(36),kind:k,size:HW[k].size,cfg:k==="cnt"?{name:"Новый счётчик",date:addDays(dayISO(),30)}:null};ws.push(w);save();render();if(k==="cnt")setTimeout(()=>cntEdit(w),0)};g.appendChild(x)});
    grid.appendChild(g)}}
/* 08.12: виджет без данных — маленькая пунктирная плитка S с действием; данные появились — снова своего размера (размер в «Изменить» не меняется) */
const hasPick=(type)=>pickList(type,dayISO()).length>0,pickGo=(type)=>(b)=>{const r=b.getBoundingClientRect();pickChoose(type,"star",r.left,r.bottom+6)};
const HW_EMPTY={
  prog:{e:()=>!progEnsure().some((p)=>!p.done),ic:"＋",t:"Программа",h:"напиши в чате, чему научиться",go:()=>progAdd()},
  pk:{e:()=>!hasPick("all"),ic:"★",t:"Тройка дня",h:"выбрать главное на сегодня",go:pickGo("all")},
  fin:{e:()=>!FIN_DOC,ic:"₫",t:"Финансы",h:"после первого замера"},
  hab:{e:()=>!(S.habits||[]).length,ic:"✓",t:"Привычки",h:"добавить первую",go:()=>{UI.view="habits";render()}},
  year:{e:()=>!(S.habits||[]).length||!Object.values(S.habitLog||{}).some((a)=>Array.isArray(a)&&a.length),ic:"◎",t:"Год привычек",h:"с первой отметки",go:()=>{UI.view="habits";render()}}};
function hGhost(g){const b=el("div","hbox hghost"+(g.work?" work":""));b.append(el("span","hg-ic",g.ic),el("b",null,g.t),el("small",null,g.h));
  if(g.go){b.classList.add("go");b.onclick=(e)=>{if(UI.homeEdit)return;e.stopPropagation();g.go(b)}}return b}
function hwEditBtn(){const b=button("hw-edit"+(UI.homeEdit?" on":""),UI.homeEdit?"Готово":"Изменить");b.onclick=()=>{UI.homeEdit=!UI.homeEdit;render()};return b}

/* «Сейчас»: задача с таймером и следующая по времени */
function hNow(){const t=S.tasks.find((x)=>x.tm&&x.tm.run&&!x.done),b=hBox("Сейчас","","hnow");
  if(t){const l=leftOf(t),m=Math.max(0,Math.round((l||0)/1000)),s=el("div","hn-t");s.textContent=Math.floor(m/60)+":"+String(m%60).padStart(2,"0");
    const n=el("b","hn-n");n.textContent=t.name;b.append(n,s)}
  else b.appendChild(el("div","hn-e","Таймер не идёт"));
  const nx=homeNext();if(nx){const d=el("small","hn-x");d.textContent="Дальше · "+nx;b.appendChild(d)}
  return b}
/* календарь месяца: сегодня — кружок, точки — запланированные траты (оранжевая) и подписки (синяя) из bot-finance; нажатие — Итоги → месяц вперёд */
const MONTHS_RU=["Январь","Февраль","Март","Апрель","Май","Июнь","Июль","Август","Сентябрь","Октябрь","Ноябрь","Декабрь"];
function hCal(){const t=dayISO(),d0=fromISO(t),y=d0.getFullYear(),mo=d0.getMonth(),pre=y+"-"+pad2(mo+1)+"-";
  const b=hBox(MONTHS_RU[mo],"","hcal"),g=el("div","hc-g"),pl=new Set(),sb=new Set();
  if(FIN_DOC){(FIN_DOC.planned||[]).forEach((x)=>{if(x&&x.day&&x.day.startsWith(pre))pl.add(x.day)});(FIN_DOC.subs||[]).forEach((x)=>{if(x&&x.day&&x.day.startsWith(pre))sb.add(x.day)})}
  ["п","в","с","ч","п","с","в"].forEach((n)=>g.appendChild(el("i","hc-h",n)));
  const off=(new Date(y,mo,1).getDay()+6)%7,n=new Date(y,mo+1,0).getDate();
  for(let i=0;i<off;i++)g.appendChild(el("i","hc-e"));
  for(let k=1;k<=n;k++){const day=pre+pad2(k),c=el("i","hc-d"+(day===t?" t":"")+(pl.has(day)?" p":"")+(sb.has(day)?" s":""),String(k));c.dataset.day=day;g.appendChild(c)}
  b.appendChild(g);
  const nx=FIN_DOC?finEvents(FIN_DOC,31).slice(0,3):[];
  if(nx.length){const l=el("div","hc-nx");nx.forEach((x)=>l.appendChild(el("small",null,dm(x.day)+" · "+x.name)));b.appendChild(l)}
  b.onclick=()=>{if(!UI.homeEdit){UI.view="stats";render()}};return b}
/* привычки за год: клетка — день, яркость — доля сделанных */
function hYear(){const b=hBox("Привычки · год","","hyear"),g=el("div","yr"),today=dayISO(),hs=S.habits||[];
  const end=fromISO(today),start=addDays(today,-(52*7+end.getDay()));let full=0;
  for(let i=0;i<53*7;i++){const d=addDays(start,i),c=el("i");
    if(d>today)c.className="f";else{const ap=hs.filter((h)=>habitApplies(h,d)),hit=ap.filter((h)=>habitHit(h,d)).length,f=ap.length?hit/ap.length:0;
      c.className=f>=1?"l3":f>=.5?"l2":f>0?"l1":"";if(f>=1)full++;if(d===today)c.classList.add("t");c.title=d+": "+hit+" из "+ap.length}
    g.appendChild(c)}
  b.querySelector(".hb-h small")?.remove();b.querySelector(".hb-h").appendChild(el("small",null,"полных дней "+full));
  b.appendChild(g);b.onclick=()=>{if(!UI.homeEdit){UI.view="habits";render()}};return b}

/* ---------- счётчики ---------- */
const CNT_VIEWS=[["auto","Сам"],["cubes","Кубики"],["ring","Кольцо"],["seg","Сегменты"],["year","Год"],["dots","Точки"],["bar","Полоса"],["num","Число"]];
const DAYMS=864e5;
function cntCalc(c){const now=NOW(),tgt=fromISO(c.date).getTime();
  if(c.up){const passed=Math.max(0,now-tgt),goal=(+c.goal||0)*DAYMS,tot=goal||Math.max(passed,DAYMS);
    return{up:true,left:passed,total:tot,f:goal?Math.min(1,passed/goal):1,days:Math.floor(passed/DAYMS),totDays:Math.round(tot/DAYMS)}}
  const from=c.from?fromISO(c.from).getTime():(c.made||now-30*DAYMS),tot=Math.max(DAYMS,tgt-from),left=Math.max(0,tgt-now);
  return{left,total:tot,f:Math.min(1,Math.max(0,1-left/tot)),days:Math.ceil(left/DAYMS),totDays:Math.round(tot/DAYMS)}}
function cntText(k){if(k.up)return k.days+" дн"+(k.totDays&&k.f<1?" из "+k.totDays:"");
  const d=Math.floor(k.left/DAYMS),h=Math.floor(k.left%DAYMS/36e5);return d>=100?d+" дн":d+" дн "+h+" ч"}
function cntAuto(k){return k.totDays<=8?"ring":k.totDays<=45?"seg":k.totDays>200?"year":"cubes"}
function cntRing(f,big,small,color,seg){const r=46,C=2*Math.PI*r;let a='<circle cx="60" cy="60" r="46" fill="none" stroke="'+color+'" stroke-opacity=".2" stroke-width="11"/>';
  if(seg){const n=Math.min(seg,60),g=n>30?2:4;a="";for(let i=0;i<n;i++){const L=C/n-g;a+='<circle cx="60" cy="60" r="46" fill="none" stroke="'+color+'" stroke-opacity="'+(i<Math.round(f*n)?1:.2)+'" stroke-width="11" stroke-dasharray="'+L.toFixed(2)+" "+(C-L).toFixed(2)+'" stroke-dashoffset="'+(-i*C/n).toFixed(2)+'" transform="rotate(-90 60 60)"/>'}}
  else if(f>0)a+='<circle cx="60" cy="60" r="46" fill="none" stroke="'+color+'" stroke-width="11" stroke-linecap="round" stroke-dasharray="'+(C*f).toFixed(1)+" "+C.toFixed(1)+'" transform="rotate(-90 60 60)"/>';
  const w=el("div","cnt-ring");w.innerHTML='<svg viewBox="0 0 120 120" width="120" height="120">'+a+'<text x="60" y="62" text-anchor="middle" fill="var(--ink)" font-size="20" font-weight="700">'+big+'</text><text x="60" y="80" text-anchor="middle" fill="var(--muted)" font-size="10">'+small+'</text></svg>';return w}
function hCounter(w){const c=w.cfg||(w.cfg={name:"Счётчик",date:addDays(dayISO(),30)});if(!c.made)c.made=NOW();
  const k=cntCalc(c),col=c.color||"#65b96a",v=c.view&&c.view!=="auto"?c.view:cntAuto(k),left=k.days<=7&&!k.up&&k.days>0;
  const b=hBox((c.up?"↑ ":"")+c.name,"","hcnt v-"+v+(left?" soon":""));const ac=left?"#f0913a":col;b.style.setProperty("--cc",ac);
  const h=b.querySelector(".hb-h"),gear=button("cnt-gear","⚙");gear.title="Настроить счётчик";gear.onclick=(e)=>{e.stopPropagation();cntEdit(w)};h.appendChild(gear);
  const txt=cntText(k);
  if(v==="ring"||v==="seg")b.appendChild(cntRing(k.f,k.up?k.days+" дн":Math.floor(k.left/DAYMS)>=1?k.days+" дн":Math.ceil(k.left/36e5)+" ч",k.up?"прошло":"осталось",ac,v==="seg"?k.totDays:0));
  else if(v==="num"){const n=el("div","cnt-num");n.append(document.createTextNode(String(k.days)),el("span",null,k.up?" дн прошло":" дн"));b.appendChild(n)}
  else{b.appendChild(el("div","cnt-txt",txt));
    if(v==="bar"){const r=el("div","cnt-bar"),i=el("i");i.style.width=(k.f*100).toFixed(1)+"%";r.appendChild(i);b.appendChild(r)}
    else{const n=Math.min(k.totDays,v==="year"?371:400),done=Math.round(k.f*n),g=el("div","cnt-cells "+(v==="year"?"yr":v==="dots"?"dots":"cubes"));
      if(v==="cubes"){const per=+c.per||19;g.style.gridTemplateColumns="repeat("+per+",minmax(0,14px))"}
      for(let i=0;i<n;i++)g.appendChild(el("i",i<done?"p":null));b.appendChild(g)}}
  return b}
function cntEdit(w){closePop();const c=w.cfg,p=el("div","pop cntpop");
  const row=(lab,inp)=>{const r=el("label","cp-r");r.append(el("span",null,lab),inp);p.appendChild(r);return inp};
  const inp=(type,val)=>{const i=el("input");i.type=type;i.value=val==null?"":val;return i};
  p.appendChild(el("b",null,"Счётчик"));
  const nm=row("Название",inp("text",c.name)),dt=row(c.up?"Начало":"Дата",inp("date",c.date)),
    up=row("Отсчёт вверх",inp("checkbox")),fr=row("Отсчёт от",inp("date",c.from||"")),gl=row("Цель, дней",inp("number",c.goal||""));
  up.checked=!!c.up;
  const vs=el("select");CNT_VIEWS.forEach(([v,t])=>{const o=el("option",null,t);o.value=v;vs.appendChild(o)});vs.value=c.view||"auto";row("Вид",vs);
  const pr=row("Кубиков в строке",inp("number",c.per||19));pr.min=3;pr.max=40;
  const cl=row("Цвет",inp("color",c.color||"#65b96a"));
  const sync=()=>{fr.parentNode.hidden=up.checked;gl.parentNode.hidden=!up.checked;pr.parentNode.hidden=vs.value!=="cubes"&&vs.value!=="auto"};up.onchange=sync;vs.onchange=sync;sync();
  const ok=button("cp-ok","Сохранить"),cancel=button("cp-no","Отмена");const bt=el("div","cp-b");bt.append(cancel,ok);p.appendChild(bt);
  p.style.cssText="position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:400;width:300px;padding:14px";
  p.addEventListener("click",(e)=>e.stopPropagation());document.body.appendChild(p);nm.focus();
  const shut=()=>{p.remove();document.removeEventListener("pointerdown",out,true)},out=(e)=>{if(!p.contains(e.target))shut()};
  setTimeout(()=>document.addEventListener("pointerdown",out,true),0);
  cancel.onclick=shut;
  ok.onclick=()=>{if(!dt.value)return;Object.assign(c,{name:nm.value.trim()||"Счётчик",date:dt.value,up:up.checked,from:fr.value||"",goal:+gl.value||0,view:vs.value,per:Math.max(3,Math.min(40,+pr.value||19)),color:cl.value});shut();hwSave()}}
