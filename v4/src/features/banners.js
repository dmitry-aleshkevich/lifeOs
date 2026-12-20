/* плавающее окно «Дальше / Вечер» (как баннер в v1): тикает, сворачивается в пилюлю «–», на телефоне — полоска сверху */
const DNB={open:false,min:(()=>{const v=read("lifeos.v2b.dnb");return !!(v&&v.day===dayISO()&&v.min)})(),off:(()=>{const v=read("lifeos.v2b.dnb");return !!(v&&v.day===dayISO()&&v.off)})()};
const saveDnb=()=>{write("lifeos.v2b.dnb",{day:dayISO(),min:DNB.min,off:DNB.off})};
const hms=(ms)=>{const sec=Math.max(0,Math.floor(ms/1000)),h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s2=sec%60,p=(n)=>String(n).padStart(2,"0");return h?h+":"+p(m)+":"+p(s2):p(m)+":"+p(s2)};
/* вечер: баннер с 21:00 считает время до вечерней рутины (за час до отбоя из привычки «Отбой до ЧЧ:ММ», по умолчанию 02:00),
   тон зелёный → жёлтый → оранжевый → красный (запас: время до рутины минус длительность дел) → фиолетовый (рутина, счёт до отбоя) */
const BED_LEAD=60,BED_MAX=720;   /* отбой — от 23:00 до 09:00 (было до 04:00: дальше ручка не ставилась) */
const evDur=(m)=>{m=Math.max(0,Math.round(m));const h=Math.floor(m/60),r=m%60;return h?h+" ч"+(r?" "+r+" мин":""):r+" мин"};
function bedRel(){const h=(S.habits||[]).find((x)=>x.id==="sleep"),m=/(\d{1,2}):(\d{2})/.exec(h&&h.name||""),bm=m?(+m[1]%24)*60+(+m[2]):Number.isFinite(S.bedR)?(1260+S.bedR)%1440:120;return Math.min(BED_MAX,Math.max(120,(bm-21*60+1440)%1440))}
/* 08.12: булавка 🌙 — начало вечерней рутины в минутах от 21:00. Обычно за час до отбоя (01:00 при отбое 02:00);
   S.eve.def — своё обычное время, S.eve.day {d,m} — сдвиг только на сегодня. Пуш «🌙 Вечер» сдвигается на столько же */
function eveDef(){const d=S.eve&&S.eve.def;return Math.max(0,Math.min(bedRel()-15,Number.isFinite(d)?d:bedRel()-BED_LEAD))}
function eveRel(){const e=S.eve||{};return e.day&&e.day.d===dayISO()&&Number.isFinite(e.day.m)?Math.max(0,Math.min(bedRel()-15,e.day.m)):eveDef()}
const eveHm=(rel)=>{const v=(1260+rel)%1440;return pad2(Math.floor(v/60))+":"+pad2(v%60)};
const hmShift=(hm,d)=>{const m=/^(\d{1,2}):(\d\d)$/.exec(hm||"");if(!m)return hm;const v=((+m[1]*60+ +m[2]+d)%1440+1440)%1440;return pad2(Math.floor(v/60))+":"+pad2(v%60)};
/* пуш вечера: обычное время + сдвиг обычной булавки; на сегодня — разовое время (once), если булавку сдвинули только на сегодня */
function eveSyncPush(oldDef){const day=dayISO(),c=notifyCfg().evening,nd=eveDef();
  if(oldDef!==undefined&&oldDef!==nd){S.notify=Object.assign(notifyCfg(),{evening:{on:c.on,time:hmShift(c.time,nd-oldDef)}})}
  const cur=eveRel(),usual=notifyCfg().evening;
  setOnce("evening",day,cur!==nd&&usual.on?{time:hmShift(usual.time,cur-nd)}:null)}
function eveSet(kind,m){const old=eveDef();S.eve=Object.assign({},S.eve||{});
  if(kind==="day"){S.eve.day={d:dayISO(),m}}
  else if(kind==="def"){S.eve.def=m;delete S.eve.day}
  else{delete S.eve.def;delete S.eve.day}
  if(!Object.keys(S.eve).length)delete S.eve;
  eveSyncPush(old);logA("вечер с "+eveHm(eveRel())+(kind==="day"?" (сегодня)":kind==="def"?" (обычно)":" (по умолчанию)"));save();render()}
function evData(ph,items){
  const n=NOW(),b=new Date(n);if(b.getHours()<4)b.setDate(b.getDate()-1);b.setHours(21,0,0,0);
  const rel=n-b.getTime(),bedMs=bedRel()*6e4,routMs=eveRel()*6e4,toR=routMs-rel,toB=bedMs-rel;
  const todo=S.tasks.filter((t)=>t.type==="дела"&&!t.routine&&!t.done&&!t.link&&t.where==="today"&&!t.tpl);
  const left=todo.length,rest=todo.reduce((a,t)=>a+(t.min||10),0),inEv=ph==="evening";
  let tone,p,ms,lbl,head,over=false,slack=toR/6e4-rest;
  const bm=(1260+bedMs/6e4)%1440,bedAt=pad2(Math.floor(bm/60))+":"+pad2(bm%60);
  if(toB<=0){tone="hot";over=true;ms=-toB;p=0;lbl="🌙 Отбой был в "+bedAt;head="Пора спать"}
  else if(inEv||toR<=0){tone="go";ms=toB;p=Math.min(1,toB/Math.max(6e4,bedMs-routMs));lbl="🌙 До отбоя";head=inEv?"Вечерняя рутина":"Пора начинать вечер"}
  else{lbl="🌙 До вечерней рутины";ms=toR;p=Math.min(1,toR/Math.max(1,routMs));
    const lm=toR/6e4;
    if(lm<=30||slack<0)tone="hot";else if(lm<=90||slack<=30)tone="warm";else if(lm<=180)tone="note";else tone="calm";
    head=tone==="hot"?(slack<0&&lm>30?"Всего не успеть — выбери главное":"Закрывай начатое"):tone==="warm"?"Пора собираться, закрывай главное":tone==="note"?"Вечер приближается":"Можно спокойно работать"}
  const gap=!left||over||tone==="go"?"":(slack>=0?" · запас "+evDur(slack):" · не хватает "+evDur(-slack));
  const nLeft=items.filter((t)=>!t.done).length,sub=inEv?(nLeft?"осталось пунктов: "+nLeft:items.length?"все пункты сделаны":"в рутине нет пунктов")   /* 13.12: заголовок уже «Вечерняя рутина» — не повторяем */
    :(left?"Дел ещё на "+evDur(rest)+gap:"Дела закрыты — можно на вечернюю рутину")+(HOME_DAY()?"":" · важных "+pickStats("дела").done+" из 3");
  return {ms,lbl,over,late:tone==="hot",go:ph==="day",sub,tone,p,head,rest,slack,rel,routMs,bedMs}}
function evScale(e){
  const T=e.routMs/6e4,now=Math.max(0,Math.min(T,e.rel/6e4)),ns=T-Math.min(T,e.rest),pc=(v)=>(v/T*100).toFixed(2)+"%",nd=Math.max(ns,now);
  let tk="",lb="";for(let h=0;h*60<T;h++){if(h)tk+='<i class="tk" style="left:'+pc(h*60)+'"></i>';lb+='<span style="left:'+pc(h*60)+'">'+pad2(((21+h)%24))+':00</span>'}
  return '<div class="dtr"><b class="pa" style="width:'+pc(now)+'"></b>'+(ns>now?'<b class="fr" style="left:'+pc(now)+';width:'+pc(ns-now)+'"></b>':'')
    +(T-nd>0&&e.rest?'<b class="nd'+(e.slack<0?" ov":"")+'" style="left:'+pc(nd)+';width:'+pc(T-nd)+'"></b>':"")+tk+'<s class="nw" style="left:'+pc(now)+'"></s></div>'
    +'<div class="dlb">'+lb+'</div><div class="dlg"><span>прошло</span><span>свободно</span><span>нужно на дела</span></div>'}
function dnbData(){
  if(!S||!S.day||DNB.off)return null;   /* «×» — убрать окно до завтра */
  if(UI.eveView||(UI.view&&UI.view!=="tasks"&&(UI.view!=="home"||HOME_DAY())))return null;   /* 11.12: и на Главной — там кнопка «Закрыть день» */
  const ph=S.day.phase;if(ph==="closed"||morningOn())return null;
  let nx=null;
  /* 4.0: баннер «До · задача» убран — время до начала и опоздание видны на самой карточке */
  let ev=null;
  const items=rItems("evening");
  if(ph==="evening"||(ph==="day"&&isEvening()&&items.length)){
    ev=evData(ph,items)}
  return (nx||ev)?{nx,ev}:null}
function paintDnb(){
  let w=document.getElementById("dnb");
  if(!w){w=el("div","dnb");w.id="dnb";w.hidden=true;
    w.innerHTML='<div class="dln"></div><button class="dx" type="button" aria-label="Свернуть">–</button><button class="dc" type="button" aria-label="Убрать до завтра" title="Убрать до завтра">×</button><div class="dm" hidden></div>'
      +'<div class="dr rn" hidden><div class="dl"></div><div class="dt"></div></div>'
      +'<div class="dr re" hidden><div class="dl">До конца дня</div><div class="dt"></div><div class="ds"></div></div><div class="dsc"></div>';
    w.querySelector(".dx").onclick=(e)=>{e.stopPropagation();DNB.min=true;saveDnb();paintDnb()};
    w.querySelector(".dc").onclick=(e)=>{e.stopPropagation();DNB.off=true;saveDnb();paintDnb()};
    w.onclick=()=>{if(DNB.min){DNB.min=false;saveDnb();paintDnb()}else if(w.classList.contains("tn")){DNB.open=!DNB.open;paintDnb()}};
    document.body.appendChild(w)}
  const d=dnbData();
  if(!d||!d.ev){const g0=document.getElementById("evb");if(g0)g0.remove();const v0=document.getElementById("evv");if(v0)v0.remove()}
  if(!d){w.hidden=true;document.body.style.paddingTop="";return}
  w.hidden=false;w.classList.toggle("min",DNB.min);
  const rn=w.querySelector(".rn"),re=w.querySelector(".re"),dm=w.querySelector(".dm");
  rn.hidden=!d.nx||DNB.min;re.hidden=!d.ev||DNB.min;dm.hidden=!DNB.min;
  if(d.nx){const late=d.nx.dl<0;rn.classList.toggle("late",late);
    rn.querySelector(".dl").textContent=(late?"Опоздание · ":"До · ")+(d.nx.t.name||"задача");
    rn.querySelector(".dt").textContent=(late?"+":"")+hms(Math.abs(d.nx.dl))}
  if(d.ev){icoLabel(re.querySelector(".dl"),d.ev.lbl,14);re.querySelector(".dt").textContent=(d.ev.over?"+":"")+hms(d.ev.ms);re.querySelector(".ds").textContent=d.ev.sub;
    w.classList.toggle("late",d.ev.late);
    ["calm","note","warm","hot","go"].forEach((t)=>w.classList.toggle("t-"+t,d.ev.tone===t));
    w.classList.add("tn");w.classList.toggle("open",DNB.open);
    w.classList.toggle("thin",d.ev.tone==="calm"&&!DNB.open&&!DNB.min);
    re.querySelector(".ds").textContent=d.ev.head+" · "+d.ev.sub;
    w.querySelector(".dln").style.width=(d.ev.p*100).toFixed(1)+"%";
    if(DNB.open&&!DNB.min)w.querySelector(".dsc").innerHTML=evScale(d.ev);
    let g=re.querySelector("#evb");
    /* 11.12 (п. 51): «Закрыть день» — сценарий с таймерами; после паузы — «Продолжить вечер»; глаз — «Открыть вечер», только посмотреть */
    const lab=eclOpen()?"🌙 Продолжить вечер":HOME_DAY()?"🌙 Начать вечер":"🌙 Закрыть день";
    if(d.ev.go&&!g){g=button("evb dgo");g.id="evb";g.onclick=(e)=>{e.stopPropagation();eclStart()};re.appendChild(g);if(!HOME_DAY()){
      const vw=icoBtn("evv","eye","Открыть вечер — только посмотреть",15);vw.id="evv";vw.onclick=(e)=>{e.stopPropagation();UI.eveView=true;UI.eveStep="";render()};re.appendChild(vw)}}
    else if(!d.ev.go&&g){g.remove();const vw=re.querySelector("#evv");if(vw)vw.remove()}
    if(g&&g.isConnected&&g.dataset.l!==lab){g.dataset.l=lab;icoLabel(g,lab,15);g.title=eclOpen()?"Вернуться к шагу «"+((ECL.find((x)=>x[0]===S.day.close.k)||[])[1]||"")+"»":HOME_DAY()?"Что осталось и вечерняя рутина":"Завтра, отметки, итог · около 7 минут"}}
  else{w.classList.remove("late","tn","thin","open")}
  if(DNB.min)icoLabel(dm,(d.nx&&(d.nx.dl<0?"+":"")+hms(Math.abs(d.nx.dl)))||("🌙 "+(d.ev.over?"+":"")+hms(d.ev.ms)),13);
  /* на телефоне полоска занимает место сверху — сдвигаем содержимое */
  /* компьютер (4.0): полоса в потоке над содержимым, а не плавающая карточка */
  if(matchMedia("(min-width:1100px)").matches){const v=document.getElementById("view"),nb=document.getElementById("nowbar");if(v&&w.nextSibling!==(nb||v))v.parentNode.insertBefore(w,nb||v)}
  else if(w.parentNode!==document.body||w.nextSibling)document.body.appendChild(w);
  document.body.style.paddingTop=(!DNB.min&&matchMedia("(max-width:480px)").matches)?(w.offsetHeight+14)+"px":""}
setInterval(()=>{try{paintDnb()}catch{}},1000);
