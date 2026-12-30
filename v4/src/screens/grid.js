/* ---------- 30.12 (OPEN п. 192, макет ~/dev/lifeos-role/page5) · экран «День» сеткой ----------
   Час — строка, минуты идут слева направо; справа склад. Виды: «Сейчас» (весь день и крупно те часы, на которых стоит белая область), «Сегодня», «Завтра», «Неделя».
   Дело таскают за середину, за край — дольше или короче. Телефон: день сверху вниз, склад — нижним листом, перетаскивание после удержания.
   Прежний «День» («Сейчас» + лента, screens/day.js) — по кнопке в «⋯», помнит устройство (lifeos.v4.dayview). Данные и действия — features/grid.js. */
/* автотесты прежнего вида сами ничего не включают: в них сетка только по lifeos.v4.dayview = "grid" */
const GRID_ON=()=>{const v=read("lifeos.v4.dayview");return v?v==="grid":!navigator.webdriver};
const GD=Object.assign({v:"today",day:"",wk:0,tab:"all",fold:0,pop:null,foc:null,inp:"",sheet:0,ask:0,win:null,span:null,fit:0,hide:0},read("lifeos.v4.gridui")||{});
const gdKeep=()=>write("lifeos.v4.gridui",{v:GD.v==="day"?"today":GD.v,hide:GD.hide,span:GD.span});
const GDR={id:null,on:0};let GD_ROOT=null,GD_MUTE=0;
const gdPhone=()=>innerWidth<860,gdEsc=(s)=>String(s).replace(/[&<>"']/g,(c)=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const GD_I={store:'<rect x="4" y="4.500" width="16" height="5" rx="1.500"/><path d="M5.500 9.500V19h13V9.500M10 13h4"/>',wide:'<path d="M14 6l6 6-6 6M20 12H9M4 5v14"/>',up:'<path d="M12 19V5M6 11l6-6 6 6" stroke-width="2.400"/>',tri:'<path d="M8.500 5.800v12.400L18.500 12z" fill="currentColor"/>'};
const gdIc=(n,s)=>GD_I[n]?'<svg class="ico" viewBox="0 0 24 24" width="'+(s||20)+'" height="'+(s||20)+'" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+GD_I[n]+'</svg>':ico(n,s||20);
const gdQ=(s)=>GD_ROOT?GD_ROOT.querySelector(s):null,gdQA=(s)=>GD_ROOT?[...GD_ROOT.querySelectorAll(s)]:[];
const gdShown=()=>GD.v==="tom"?dlTom():GD.v==="day"&&GD.day?GD.day:dayISO(),gdTarget=()=>GD.v==="week"||GD.v==="now"||gdShown()<dayISO()?dayISO():gdShown();
const gdMon=()=>addDays(mondayOf(dayISO()),GD.wk*7),gdWeek=()=>[0,1,2,3,4,5,6].map((i)=>addDays(gdMon(),i));

/* ---------- сетка: общий расчёт ---------- */
const GD_LX=58,GD_G=6;
const gdSpan=(l,d)=>[Math.min(10,d===dayISO()?Math.floor(planNow()/60):10,...l.map((x)=>Math.floor(x.t/60))),Math.max(Math.ceil(GD_LIM()/60),...l.map((x)=>Math.ceil((x.t+x.m)/60)))];
/* дело по часам: куски строк, целые часы подряд — один высокий блок */
function gdSegs(t,m,a,b){const P=[],q=t/60,e=(t+m)/60;for(let h=Math.floor(q);h<e-1e-6;h++){if(h<a||h>=b)continue;const x0=Math.max(q,h)-h,x1=Math.min(e,h+1)-h,full=x0<1e-3&&x1>.999,p=P[P.length-1];if(full&&p&&p.full)p.l++;else P.push({h,x0,x1,l:1,full})}return P}
/* помещается ли название в две строки мелким шрифтом */
const gdFits=(n,w)=>{let l=1,c=0;for(const z of n.split(" ")){const k=z.length*6.7;if(k>w)return false;if(c&&c+3+k>w){l++;c=k}else c+=(c?3:0)+k}return l<3};
const gdBox=(p,a,k,W,cl)=>"left:"+(GD_LX+p.x0*(W-GD_LX)+1.5)+"px;top:"+((p.h-a)*k+(cl?(k-GD_G)/2:0))+"px;width:"+((p.x1-p.x0)*(W-GD_LX)-3)+"px;height:"+(cl?(k-GD_G)/2:p.l*k-GD_G)+"px";
const gdCls=(x)=>(x.done?" g-dn":"")+(x.lt?" g-lt":"")+(x.virt?" g-vt":"")+(x.run?" g-run":"")+(x.id===GDR.id?(GDR.ed?" g-rs":" g-mv"):"");
/* края тянутся у обычного дела: у блока и у дела с шагами длину считают их части, у начатого — таймер */
const gdEdge=(x)=>!x.done&&!x.virt&&!x.lt&&!x.cont&&x.part==null&&!x.x.bk&&!x.x.box&&!x.run&&!x.x.tm;
const gdHead=(l)=>{const r=l.find((x)=>x.run)||l.find((x)=>!x.done&&!x.lt&&!x.virt);return r&&r.id};
const gdLbl=(x)=>gdEsc(x.n)+", "+lnTm(x.t)+", "+gdMin(x.m);
function gdRows(l,o){const {a,b,W,k,d}=o,H=(b-a)*k,X=W-GD_LX,td=d===dayISO(),NM=planNow(),now=td?NM/60:-1,nh=Math.floor(now),nx=td&&gdHead(l);let s="";
  for(let h=a;h<b;h++)s+='<div class="g-rw'+(h===nh?" g-cur":"")+'" style="top:'+(h-a)*k+"px;height:"+(k-GD_G)+'px"><em>'+lnTm(h*60)+"</em></div>";
  [.25,.5,.75].forEach((q)=>{s+='<i class="g-vl" style="left:'+(GD_LX+q*X)+'px"></i>'});
  l.forEach((x)=>{const P=gdSegs(x.t,x.m,a,b),big=P.slice().sort((p,q)=>(q.x1-q.x0)*q.l-(p.x1-p.x0)*p.l)[0],e=x.t+x.m,ed=gdEdge(x);
    P.forEach((p,i)=>{const w=(p.x1-p.x0)*X-3,tall=p.l>1,sm=w<118||w<175&&!tall&&x.n.length*8.2+44>w,only=sm&&!gdFits(x.n,w-48);let t="";
      if(p===big)t=only?"<q>"+x.e+"</q>":sm?"<q>"+x.e+"</q><b>"+gdEsc(x.n)+"</b>":"<b>"+(x.done?ico("check",14):"")+"<q>"+x.e+"</q>"+gdEsc(x.n)+"</b><i>"+(x.pin&&!x.done?ico("pin",12):"")+(x.lt?"ждёт решения":w>172||tall?lnTm(x.t)+" – "+lnTm(e)+(tall?" · "+gdMin(x.m):""):gdMin(x.m))+"</i>";
      else if(w>86)t="<i>"+(P.indexOf(big)<i?"до "+lnTm(e):"с "+lnTm(x.t))+"</i>";
      s+='<button type="button" class="g-tk'+gdCls(x)+(tall?" g-tall":"")+(sm?" g-sm":"")+(only||p!==big?" g-em":"")+(x.id===nx?" g-nx":"")+'" data-a="item" data-v="'+x.id+'" data-id="'+x.id+'" aria-label="'+gdLbl(x)+'"'+(p===big?"":' tabindex="-1"')+' style="--c:'+x.c+";"+gdBox(p,a,k,W,x.cl)+'">'+t+(ed?(i?"":'<u class="g-ed g-l" data-ed="s"></u>')+(i<P.length-1?"":'<u class="g-ed g-r" data-ed="e"></u>')+(tall?'<u class="g-ed g-b" data-ed="e"></u>':""):"")+"</button>"})});
  if(now>=a&&now<b){const x=GD_LX+(now-nh)*X,rt=now-nh<.16;s+='<i class="g-nl" style="left:'+(x-1.5)+"px;top:"+((nh-a)*k-4)+"px;height:"+(k-GD_G+8)+'px"></i><span class="g-nc" style="'+(rt?"left:"+(x+7)+"px":"right:"+(W-x+8)+"px")+";top:"+((nh-a)*k+(k-GD_G)/2-11)+'px">'+lnTm(NM)+"</span>"}
  return '<div class="g-mm">'+[0,15,30,45].map((m)=>'<em style="left:'+(GD_LX+m/60*X+(m?0:12))+'px">:'+pad2(m)+"</em>").join("")+'</div><div class="g-brd g-rows" data-day="'+d+'" data-g="'+[a,b,k,W].join()+'" style="height:'+H+"px;width:"+W+'px">'+s+"</div>"}
/* мелкие дела подряд складываются в один блок с эмодзи */
function gdGroup(l,px,lim){lim=lim||17;const G=[];l.forEach((x)=>{const p=G[G.length-1],sm=x.m*px<lim&&!x.pin&&!x.virt&&!x.lt;if(sm&&p&&p.ids&&x.t-p.t-p.m<=10&&x.t>=p.t+p.m&&p.done===x.done&&!p.run&&!x.run){p.ids.push(x.id);p.m=x.t+x.m-p.t;p.es.push(x.e);p.ns.push(x)}else G.push(sm?Object.assign({},x,{ids:[x.id],es:[x.e],ns:[x]}):x)});return G}
function gdCol2(l,o){const {a,b,px,lab,d}=o,y=(t)=>(t-a*60)*px,td=d===dayISO(),NM=planNow(),nx=td&&gdHead(l);let s="",bot=-9;
  for(let h=Math.ceil(a);h<b;h++){s+='<i class="g-hl" style="top:'+y(h*60)+'px"></i>';if(lab&&!(td&&Math.abs(h*60-NM)*px<23))s+='<em class="g-ht" style="top:'+Math.max(0,y(h*60)-8)+'px">'+lnTm(h*60)+"</em>"}
  (o.grp?gdGroup(l,px,o.lim):l).forEach((x)=>{if(x.t+x.m<=a*60||x.t>=b*60)return;const g=x.ids&&x.ids.length>1;let top=Math.max(y(x.t),0)+1,h=Math.max(y(Math.min(x.t+x.m,b*60))-top-1,15);if(top<bot+1){h=Math.max(15,h-(bot+1-top));top=bot+1}bot=top+h;
    const big=h>=38,sm2=o.slim&&x.n.length>13&&h<60,cut=o.slim&&!big&&!g&&x.n.length*7.4+24>o.cw-18,mx=o.cw?Math.max(1,Math.floor((o.cw-(o.slim?34:112))/19)):9,gn=g&&"<q>"+(x.es.length>mx+1?x.es.slice(0,mx).join("")+"</q><i>+"+(x.es.length-mx)+"</i><q>":x.es.join(""))+"</q>",ed=!g&&!o.win&&gdEdge(x);
    s+='<button type="button" class="g-vk'+gdCls(x)+(big&&!g?" g-big"+(h<58?" g-ol":""):"")+(cut?" g-em":"")+(x.id===nx||g&&x.ids.includes(nx)?" g-nx":"")+'" data-a="'+(g?"grp":"item")+'" data-v="'+(g?x.ids.join():x.id)+'"'+(g?"":' data-id="'+x.id+'"')+' aria-label="'+(g?x.ids.length+" "+gdPl(x.ids.length,"дело","дела","дел")+", "+lnTm(x.t):gdLbl(x))+'" style="--c:'+x.c+";top:"+top+"px;height:"+h+"px;font-size:"+(h<19?12:o.fs)+"px;border-radius:"+Math.min(9,h/2.6)+'px">'
      +(g?gn:cut?"<q>"+x.e+"</q><i>"+lnTm(x.t)+"</i>":"<b>"+(o.slim&&big&&o.cw<96?"":"<q>"+x.e+"</q>")+gdEsc(x.n)+"</b>")
      +(big&&!sm2&&!g||!o.slim?"<i>"+(x.pin&&!x.done&&!o.slim&&!g?ico("pin",12):"")+(x.lt&&!o.slim?"ждёт решения":o.slim?lnTm(x.t):big?lnTm(x.t)+" – "+lnTm(x.t+x.m):gdMin(x.m))+"</i>":"")
      +(ed?(h<30?"":'<u class="g-ed g-t" data-ed="s"></u>')+'<u class="g-ed g-b" data-ed="e"'+(h<24?' style="height:5px"':"")+"></u>":"")+"</button>"});
  if(td&&NM>=a*60&&NM<b*60)s+='<i class="g-nh" style="top:'+(y(NM)-1)+'px"></i>'+(lab?'<span class="g-nc" style="left:0;top:'+(y(NM)-11)+'px">'+lnTm(NM)+"</span>":"");
  if(o.win)s+='<i class="g-win" style="top:'+y(o.win[0])+"px;height:"+(o.win[1]-o.win[0])*px+'px"><u data-w="t"></u><u data-w="b"></u></i>';
  return '<div class="g-brd g-col'+(lab?" g-lab":"")+(o.win?' g-ov" data-a="winto':"")+'" data-day="'+d+'" data-g="'+[a,b,px].join()+'" style="height:'+(b-a)*60*px+'px">'+s+"</div>"}

/* ---------- что ждёт ответа: одно дело за раз ---------- */
/* прошедшее без ответа, со вчера, «что успел» — те же вопросы, что в прежнем виде (features/live.js) */
function gdAsks(){if(S.day.phase!=="day"||lnLive())return null;const rows=lvAskRows(),lost=gdPlan(dayISO()).wait.filter((x)=>x.core&&!rows.some((r)=>r.t===x.t)).map((x)=>({r:{id:x.id,k:"lost"},t:x.t})),all=[...rows,...lost];if(!all.length)return null;
  const old=rows.filter(({r})=>!r.k);return old.length>1?{many:old.length,k:S.day.ask.k}:{row:all[0],n:all.length,k:all[0].r.k||S.day.ask.k}}
function gdWait(){const q=gdAsks();if(!q)return "";
  if(q.many)return '<div class="g-wt" style="--c:#93a6ba"><u></u><span><b>'+(q.k==="left"?"Со вчера осталось "+q.many+" "+gdPl(q.many,"дело","дела","дел"):"Что успел, пока тебя не было?")+'</b></span><div><button type="button" data-a="ask">'+(q.k==="left"?"Разобрать":"Отметить")+"</button></div></div>";
  const t=q.row.t,v=' data-v="'+t.id+'"',day=q.k==="left"||q.k==="back";return '<div class="g-wt" style="--c:'+gdCol(t)+'"><u></u><span><b>'+gdEsc(gdName(t))+"</b> "+(q.k==="left"?"осталось со вчера":q.k==="back"?"успел?":"ждёт решения")+(q.n>1?", и ещё "+(q.n-1):"")+'</span><div><button type="button" data-a="done"'+v+'>Сделано</button><button type="button" data-a="'+(day?"keep":"later")+'"'+v+">"+(day?"Сегодня":"Позже")+'</button><button type="button" data-a="away"'+v+">Не сегодня</button></div></div>"}
const gdFoldB=(l,h)=>{const n=l.filter((x)=>x.done&&x.t+x.m<=h*60).length+gdPlan(dayISO()).items.filter((x)=>x.off).length;return n||GD.fold?'<button type="button" class="g-fold" data-a="fold" aria-expanded="'+!!GD.fold+'">'+ico("check",16)+"<span>"+(GD.fold?"Свернуть прошедшее":"До "+lnTm(h*60)+" сделано "+n+" "+gdPl(n,"дело","дела","дел"))+"</span>"+ico("chev",16)+"</button>":""};
/* белая область: откуда и сколько часов показано крупно */
function gdWin(hh){const [a0,b]=gdSpan(gdSort(gdPlan(dayISO()).items),dayISO());if(hh)GD.fit=Math.min(4,Math.max(2,Math.floor(hh/93)/2));const s=Math.min(8,Math.max(1,GD.span||GD.fit||4));return {s,a:Math.round(Math.max(a0,Math.min(b-s,GD.win==null?Math.floor(planNow()/30)/2:GD.win))*12)/12,a0,b}}
/* ov — показать, как будет (перетаскивание) */
function gdBoard(W,H,ov){const ph=gdPhone();if(GD.v==="week")return gdWeekV(W,H,ov);
  const day=dayISO(),d=GD.v==="now"?day:gdShown(),l=gdSort(gdPlan(d,ov).items),td=d===day,[a0,b]=gdSpan(l,d),nh=Math.floor(planNow()/60),top=td?gdWait():"",th=top?(ph?104:60):0;
  if(GD.v==="now"){if(ph)return top+'<div class="g-bx">'+gdCol2(l,{a:a0,b,px:3.4,lab:1,d,fs:15,grp:1,lim:16})+"</div>";
    const hh=H-th-30,w=gdWin(hh),far=planNow()<w.a*60||planNow()>=(w.a+w.s)*60;
    return top+'<div class="g-duo"><div class="g-bx">'+gdCol2(l,{a:a0,b,px:Math.max(.5,hh/((b-a0)*60)),lab:1,d,fs:13.5,grp:1,cw:(W-14)/2.7-65,win:[w.a*60,(w.a+w.s)*60]})+'</div><div class="g-bx">'+gdCol2(l,{a:w.a,b:w.a+w.s,px:hh/w.s/60,lab:1,d,fs:15,grp:1,lim:13})+(far?'<button type="button" class="g-tn2" data-a="tonow">К '+lnTm(planNow())+"</button>":"")+"</div></div>"}
  const a=td&&!GD.fold?Math.max(a0,nh):a0,fo=td&&nh>a0?gdFoldB(l,nh):"";
  if(ph)return top+fo+'<div class="g-bx">'+gdCol2(l,{a,b,px:1.5,lab:1,d,fs:15,grp:1})+"</div>";
  return top+fo+gdRows(l,{a,b,W,d,k:Math.max(50,Math.min(92,(H-th-(fo?44:0)-22)/(b-a)))})}
const gdWkSpan=()=>{const L=gdWeek().flatMap((d)=>gdSort(gdPlan(d).items));return [Math.min(10,...L.map((x)=>Math.floor(x.t/60))),Math.ceil(GD_LIM()/60)]};
function gdWeekV(W,H,ov){const D=gdWeek(),day=dayISO(),[a,b]=gdWkSpan(),n=b-a;
  if(gdPhone())return '<div class="g-wl">'+D.map((d)=>{const l=gdSort(gdPlan(d).items).filter((x)=>x.virt!=="eve"),k=l.filter((x)=>!x.done&&!x.virt&&(x.pin||x.hold)).map((x)=>x.n+" "+lnTm(x.t)).join(", "),f=l.filter((x)=>!x.done&&!x.virt).length;return '<button type="button" data-a="open" data-v="'+d+'" class="'+(d<day?"g-ps":d===day?"g-td":"")+'"><span><b>'+lnCap1(WD2[fromISO(d).getDay()])+" "+fromISO(d).getDate()+"</b><em>"+(d<day?"":gdFreeN(d))+'</em></span><i class="g-st">'+l.map((x)=>'<u style="--c:'+x.c+";left:"+(x.t/60-a)/n*100+"%;width:"+x.m/60/n*100+'%"></u>').join("")+"</i><small>"+(gdEsc(k)||(d<day?"сделано "+l.length:f?f+" "+gdPl(f,"дело","дела","дел")+" без точного времени":"дел пока нет"))+"</small></button>"}).join("")+"</div>";
  const px=Math.max(.62,(H-84)/(n*60));
  return '<div class="g-bx g-wk"><div class="g-wh"><span></span>'+D.map((d)=>'<button type="button" data-a="open" data-v="'+d+'" class="'+(d===day?"g-td":"")+'">'+lnCap1(WD2[fromISO(d).getDay()])+"<b>"+fromISO(d).getDate()+"</b><em>"+(d<day?"":"свободно "+Math.round(gdFree(d)/60)+" ч")+"</em></button>").join("")+'</div><div class="g-wb"><div class="g-wax" style="height:'+n*60*px+'px">'+Array.from({length:n},(_,i)=>'<em class="g-ht" style="top:'+Math.max(0,i*60*px-8)+'px">'+lnTm((a+i)*60)+"</em>").join("")+"</div>"
    +D.map((d)=>'<div class="'+(d===day?"g-td":d<day?"g-ps":"")+'">'+gdCol2(gdSort(gdPlan(d,ov&&(ov.d===d||ov.from===d)?ov:null).items).filter((x)=>x.virt!=="eve"),{a,b,px,d,fs:13,slim:1,grp:1,cw:(W-56)/7-6})+"</div>").join("")+"</div></div>"}

/* ---------- склад ---------- */
const gdOverL=()=>{const d=gdTarget();return gdPlan(d).over.filter((x)=>!x.virt)};
const gdStN=()=>gdIdle().length+gdOverL().length;
function gdStore(){const work=gdWorkIdle().length,wt=gdWaits().length,P=gdTabs();if(GD.tab!=="all"&&!(GD.tab==="work"&&work)&&!(GD.tab==="wait"&&wt)&&!P.some((p)=>p.id===GD.tab))GD.tab="all";
  const l=gdStock(GD.tab),t0=gdTarget(),ov=GD.tab==="all"?gdOverL():[],own=P.some((p)=>p.id===GD.tab),
    row=(t,o)=>{const s=o?null:gdNear(t,t0),v=' data-v="'+t.id+'"';return '<div class="g-wr'+(t.id===GDR.id?" g-off":"")+'" data-id="'+t.id+'" style="--c:'+gdCol(t)+'"><button type="button" class="g-nm" data-a="item"'+v+"><u></u><q>"+(t.bk?"🧱":gdEmo(t))+"</q><b>"+gdEsc(t.bk?bkName(t):gdName(t))+"</b><em>"+gdMin(lnLen(t))+"</em></button>"+(s?'<button type="button" class="g-qk" data-a="quick"'+v+' aria-label="Поставить '+gdEsc(gdName(t))+" "+gdWhen(s,t0)+'">'+gdWhen(s,t0)+"</button>":"")+"</div>"};
  const n=l.length+ov.length;
  return '<header><h2>Склад</h2>'+(own?'<button type="button" class="g-rb" data-a="edcat" aria-label="Изменить вкладку">'+ico("edit",18)+"</button>":"")+"<em>"+n+" "+gdPl(n,"дело","дела","дел")+"</em>"+(gdPhone()?'<button type="button" class="g-rb" data-a="sheet" aria-label="Закрыть склад">'+ico("close",20)+"</button>":'<button type="button" class="g-rb" data-a="hide" aria-label="Спрятать склад" title="Спрятать склад">'+gdIc("wide")+"</button>")+'</header><div class="g-chips">'
    +[["all","Все",""],...P.map((p)=>[p.id,p.name,gdPc(p)]),...(work?[["work","Работа","var(--pc-blue)"]]:[]),...(wt?[["wait","Жду","#93a6ba"]]:[])].map(([k,n,c])=>'<button type="button" data-a="tab" data-v="'+k+'"'+(c?' style="--c:'+c+'"':"")+' aria-pressed="'+(GD.tab===k)+'">'+gdEsc(n)+"</button>").join("")+'<button type="button" class="g-ad" data-a="addcat" aria-label="Новая вкладка" title="Новая вкладка">'+ico("plus",18)+'</button></div><div class="g-wl2 g-sc" data-k="st">'
    +(ov.length?'<p class="g-gh2">'+(t0===dayISO()?"Сегодня уже не влезает":"В этот день не влезает")+"</p>"+ov.map((x)=>row(x.x,1)).join("")+(l.length?'<p class="g-gh2">Без даты</p>':""):"")+(l.map((t)=>row(t)).join("")||(ov.length?"":'<p class="g-mt">Пусто. Закинь сюда всё, что крутится в голове.</p>'))
    +'</div><form class="g-inp"><input id="gdinp" autocomplete="off" enterkeyhint="done" placeholder="Закинуть новое" aria-label="Закинуть новое" value="'+gdEsc(GD.inp)+'"><button aria-label="Добавить">'+gdIc("up")+"</button></form>"}

/* ---------- карточки ---------- */
const GD_COLS=["orange","yellow","green","aqua","blue","violet","red","gray"];
/* дело сетки по id: своё место в видимом дне, иначе где бы оно ни стояло */
function gdFind(id){const days=GD.v==="week"?gdWeek():[GD.v==="now"?dayISO():gdShown()];for(const d of [...days,dayISO()]){const x=gdPlan(d).items.find((y)=>y.id===id);if(x)return Object.assign({d},x)}return null}
function gdPopH(){const p=GD.pop;if(!p)return "";let h="";
  if(p.k==="cat")h="<h3>"+(p.id?"Вкладка":"Новая вкладка")+'</h3><input id="gdcn" class="g-fld" maxlength="40" autocomplete="off" placeholder="Название" value="'+gdEsc(p.n)+'"><div class="g-dots">'+GD_COLS.map((c)=>'<button type="button" data-a="color" data-v="'+c+'" style="--c:var(--pc-'+c+')" aria-label="Цвет" aria-pressed="'+(c===p.c)+'"></button>').join("")+'</div><button type="button" class="g-btn g-w" data-a="savecat">'+(p.id?"Сохранить":"Создать")+"</button>"+(p.id?'<button type="button" class="g-lnk" data-a="delcat">'+(p.arm?"Точно удалить? Дела останутся":"Удалить вкладку")+"</button>":"");
  else if(p.k==="grp")h="<h3>Мелкие дела</h3><div class=\"g-gl\">"+p.ids.map(gdFind).filter(Boolean).map((x)=>'<button type="button" data-a="item" data-v="'+x.id+'" style="--c:'+x.c+'"><u></u><q>'+x.e+"</q><b>"+gdEsc(x.n)+"</b><em>"+lnTm(x.t)+", "+gdMin(x.m)+"</em></button>").join("")+"</div>";
  else{const g=gdFind(p.id),t=byId(p.id),day=dayISO();
    if(g&&g.virt)h='<div class="g-hd2"><span class="g-eb">'+g.e+'</span><b class="g-tn">'+gdEsc(g.n)+"</b></div><p>"+(g.virt==="hab"?"Привычка, встанет сама":"Появится само в этот день")+", "+lnTm(g.t)+" – "+lnTm(g.t+g.m)+'</p><button type="button" class="g-btn" data-a="'+(g.virt==="hab"?"gohab":g.virt==="bk"?"gobk":"goscen")+'">'+(g.virt==="hab"?"Открыть привычки":g.virt==="bk"?"Открыть блоки":"Открыть расписание")+"</button>";
    else if(!t){GD.pop=null;return ""}
    else{const v=' data-v="'+t.id+'"',self=lvSelf(t)||!!t.tpl,T=gdTabs(),m=t.done?t.min||15:t.min||lnLen(t),B=(a,n,c,i)=>'<button type="button" class="g-btn'+(c?" "+c:"")+'" data-a="'+a+'"'+v+">"+(i?gdIc(i,18):"")+n+"</button>",t0=gdTarget(),run=!!(g&&g.run),
        head='<div class="g-hd2"><button type="button" class="g-eb" data-a="emo" aria-label="Сменить значок" aria-expanded="'+!!p.em+'">'+gdEmo(t)+'</button><input id="gdtn" class="g-tn" autocomplete="off" aria-label="Название" value="'+gdEsc(t.name)+'"></div>'+(p.em?'<div class="g-eg">'+GD_EMS.map((e)=>'<button type="button" data-a="setemo" data-v="'+e+'">'+e+"</button>").join("")+"</div>":""),
        at=g&&!g.done?g.t:hmOf(t.at)!=null?lnAt(t):null,fx=lvFixed(t),
        opt=(t.box?'<div class="g-op"><span>Длится '+gdMin(lnLen(t))+", по шагам</span></div>":'<div class="g-op"><span>Длится '+gdMin(m)+'</span><button type="button" data-a="dur" data-v="'+t.id+'|-1" aria-label="Короче">−</button><button type="button" data-a="dur" data-v="'+t.id+'|1" aria-label="Дольше">+</button></div>')
          +(g&&!run?'<label class="g-op"><span>Начало</span><input id="gdti" type="time" step="300" value="'+lnTm(at)+'"></label><button type="button" class="g-op" role="switch" aria-checked="'+fx+'" data-a="pin"'+v+"><span>"+ico("pin",16)+"Ровно в "+lnTm(at)+'</span><i class="g-tg"></i></button>':"")
          +(t.type==="дела"&&!self&&T.length?'<div class="g-chips g-cc">'+T.map((c)=>'<button type="button" data-a="cat" data-v="'+t.id+"|"+c.id+'" style="--c:'+gdPc(c)+'" aria-pressed="'+(c.id===t.project)+'">'+gdEsc(c.name)+"</button>").join("")+"</div>":""),
        foot='<div class="g-ft"><button type="button" class="g-lnk" data-a="full"'+v+'>Открыть полностью</button><button type="button" class="g-lnk" data-a="menu"'+v+">Ещё</button>"+(self?"":'<button type="button" class="g-lnk" data-a="del"'+v+">Удалить</button>")+"</div>";
      if(t.done)h=head+"<p>Сделано"+(g&&!g.off?", "+lnTm(g.t)+" – "+lnTm(g.t+g.m):"")+"</p>"+B("undone","Вернуть в дела")+foot;
      else if(!g){const s=waitOn(t)?null:gdNear(t,t0),o=gdOverL().some((x)=>x.id===t.id);h=head+"<p>"+(waitOn(t)?"Жду ответа":o?"Не влезает в день":"На складе")+"</p>"+(s?B("quick","Поставить "+gdWhen(s,t0),"g-w"):"")+'<div class="g-r3">'+B("start","Начать")+(self?B("away","Пропустить"):B("tom",t0===day?"Завтра":"Сегодня"))+B("done","Сделано")+"</div>"+opt+foot}
      else if(g.d===day)h=head+"<p>"+lnTm(g.t)+" – "+lnTm(g.t+g.m)+(t.till?", успеть до "+t.till:"")+(g.why?", "+gdEsc(g.why):"")+"</p>"+B("start",run?"К делу":t.tm&&!t.tm.off?"Продолжить":"Начать","g-w","tri")+'<div class="g-r3">'+B("done","Сделано")+B("later","Позже")+B("away",self?"Пропустить":"Не сегодня")+"</div>"+opt+foot;
      else h=head+"<p>"+lnCap1(gdDn(g.d))+", "+lnTm(g.t)+" – "+lnTm(g.t+g.m)+'</p><div class="g-r3 g-r2">'+B("tom","На сегодня")+B("away","На склад")+"</div>"+opt+foot}}
  return '<div class="g-scrim" data-a="close"></div><section class="g-pop" role="dialog" aria-label="Карточка">'+h+"</section>"}
function gdPopSet(){const e=gdQ(".g-pop"),p=GD.pop;if(!e||gdPhone())return;const w=e.offsetWidth,h=e.offsetHeight,r=p.r,side=r.left>innerWidth-420;let x=side?r.left-w-12:Math.min(r.left+8,innerWidth-w-16),y=side?r.top-20:r.bottom+8;if(y+h>innerHeight-14)y=side?innerHeight-h-14:r.top-h-8;if(y<14)y=Math.max(14,innerHeight-h-14);e.style.left=Math.max(14,x)+"px";e.style.top=y+"px"}

/* ---------- сборка ---------- */
function gdTitle(){const s=(d)=>fromISO(d).getDate()+" "+MONN[fromISO(d).getMonth()];if(GD.v==="week"){const a=gdMon(),b=addDays(a,6);return a.slice(5,7)===b.slice(5,7)?fromISO(a).getDate()+" – "+s(b):gdPhone()?[a,b].map((d)=>fromISO(d).getDate()+" "+MONN[fromISO(d).getMonth()].slice(0,3)).join(" – "):s(a)+" – "+s(b)}
  const d=GD.v==="now"?dayISO():gdShown(),w=fromISO(d).getDay();return lnCap1((gdPhone()||innerWidth<1700?WD2:WDF)[w])+", "+s(d)}
function gdGo(){const p=gdPlan(dayISO()),run=lnLive();
  if(run){const st=lnStep(run);return '<button type="button" class="g-go g-on" data-a="start" data-v="'+run.id+'">'+gdIc("pause")+"<b>"+gdEsc(gdName(st))+'</b><em data-gdt="'+st.id+'">'+(st.tm?dlTimerTxt(st):"")+"</em></button>"}
  const n=gdSort(p.items).find((x)=>!x.done&&!x.lt&&!x.virt);
  if(n)return '<button type="button" class="g-go" data-a="start" data-v="'+n.id+'">'+gdIc("tri")+"<b>"+gdEsc(n.n)+"</b><em>"+(n.t<=p.now+2?"сейчас":"в "+lnTm(n.t))+"</em></button>";
  return p.now>=p.end?'<button type="button" class="g-go" data-a="eve">'+ico("moon",18)+"<b>Начать вечер</b></button>":'<span class="g-fr">На сегодня всё</span>'}
const gdSeg=()=>'<div class="g-seg" role="group" aria-label="Вид">'+[["now","Сейчас"],["today","Сегодня"],["tom","Завтра"],["week","Неделя"]].map(([k,n])=>'<button type="button" data-a="view" data-v="'+k+'" aria-pressed="'+(GD.v===k)+'">'+n+"</button>").join("")+"</div>";
const gdRight=()=>GD.v==="week"?'<span class="g-ar"><button type="button" class="g-rb g-fl" data-a="wk" data-v="-1" aria-label="Неделя назад">'+ico("chev",20)+'</button><button type="button" class="g-rb" data-a="wk" data-v="1" aria-label="Неделя вперёд">'+ico("chev",20)+"</button></span>":gdShown()!==dayISO()&&GD.v!=="now"?'<span class="g-fr">'+(gdShown()>dayISO()?gdFreeN(gdShown()):"")+"</span>":gdPhone()?"":gdGo();
const gdRoom=(b)=>{const c=getComputedStyle(b);return [b.clientWidth-parseFloat(c.paddingLeft)-parseFloat(c.paddingRight),b.clientHeight-parseFloat(c.paddingTop)-parseFloat(c.paddingBottom)]};
function gdFill(ov){const b=gdQ(".g-bd");if(!b)return;const y=b.scrollTop,[W,H]=gdRoom(b),z=b.querySelector(".g-day");z.innerHTML=gdBoard(W,H,ov);b.scrollTop=y}
/* высота экрана: до низа окна, на телефоне — до нижнего меню и полоски «Не курю» */
function gdSize(){const r=GD_ROOT;if(!r||!r.isConnected)return;const H=innerHeight,box=(id)=>{const e=document.getElementById(id),b=e&&e.getBoundingClientRect();return b&&b.height&&b.top<H?b:null},sk=innerWidth<1100&&box("skc"),nav=innerWidth<=600&&box("viewSeg");
  const end=Math.min(H-(innerWidth>=1100?20:nav?0:12),nav?nav.top:H,sk?sk.top-6:H),top=r.getBoundingClientRect().top+scrollY,set=(h)=>{r.style.height=Math.max(320,h)+"px"};set(end-top);
  if(innerWidth>600){const o=document.documentElement.scrollHeight-H;if(o>0&&o<40)r.style.marginBottom=-o+"px"}}
function gdScreen(v){GD_C={};gdTipOff();const ys=GD_YS,foc=GD_FOC,ph=gdPhone(),k=GD.v+gdShown()+GD.wk,r=el("div","gd "+(ph?"g-phn":"g-dsk")+(GD.hide&&!ph?" g-nost":""));
  const low=GD.v==="now"||GD.v==="today"||GD.v==="day"&&gdShown()===dayISO();
  r.innerHTML='<main><div class="g-top"><h1>'+gdTitle()+"</h1>"+(ph?gdRight()+'<button type="button" class="g-rb" data-a="more" aria-label="Ещё">'+ico("more",20)+"</button>"+gdSeg():gdSeg()+gdRight()+(GD.hide?'<button type="button" class="g-btn g-sb" data-a="hide">'+gdIc("store")+"Склад, "+gdStN()+"</button>":"")+'<button type="button" class="g-rb" data-a="more" aria-label="Ещё" title="Ещё">'+ico("more",20)+"</button>")+'</div><div class="g-sc g-bd" data-k="'+k+'"><div class="g-day"></div><div class="g-qd"></div></div></main>'
    +(ph?'<div class="g-low">'+(low?gdGo():"")+'<button type="button" class="g-btn g-sb" data-a="sheet">'+gdIc("store")+"Склад, "+gdStN()+"</button></div>"+(GD.sheet?'<div class="g-scrim g-dk" data-a="close"></div><aside class="g-sh">'+gdStore()+"</aside>":""):GD.hide?"":"<aside>"+gdStore()+"</aside>")+gdPopH();
  GD_ROOT=r;v.appendChild(r);
  if(low){const q=dailyBanners();if(q)r.querySelector(".g-qd").appendChild(q)}
  gdSize();gdFill();gdWire(r);
  const bd=gdQ(".g-bd");if(ph&&GD.v==="now"&&!(k in ys)){const b=gdQ(".g-brd"),g=b.dataset.g.split(",").map(Number);bd.scrollTop=b.offsetTop+(planNow()-g[0]*60)*g[2]-50}
  gdQA(".g-sc").forEach((e)=>{if(ys[e.dataset.k])e.scrollTop=ys[e.dataset.k];e.addEventListener("scroll",()=>{GD_YS[e.dataset.k]=e.scrollTop},{passive:true})});gdPopSet();
  if(foc){const e=document.getElementById(foc.id);if(e&&r.contains(e)){e.focus();if(e.type==="text")try{e.setSelectionRange(foc.a,foc.b)}catch{}}}GD_FOC=null;
  if(GD.ask)gdAskOpen(r);if(LN_DLG)lnRebPaint();bkPaint();gdFocPaint()}
const GD_YS={};let GD_FOC=null;
/* перед общей перерисовкой запоминаем, в каком поле печатают */
{const rd=render;render=function(){const a=document.activeElement;GD_FOC=a&&/^gd(inp|cn|tn|ti)$/.test(a.id||"")?{id:a.id,a:a.selectionStart,b:a.selectionEnd}:null;rd();if(!GD_ROOT||!GD_ROOT.isConnected){gdTipOff();gdFocPaint()}}}
/* «Со вчера осталось» — тот же список с ответами, что в прежнем виде */
function gdAskOpen(r){const c=S.day.phase==="day"?lvAskCard():null;if(!c){GD.ask=0;return}const w=el("div","g-askv"),x=icoBtn("g-rb g-askx","close","Закрыть",20);x.onclick=()=>{GD.ask=0;render()};w.append(x,c);w.onclick=(e)=>{if(e.target===w){GD.ask=0;render()}e.stopPropagation()};r.appendChild(w)}

/* ---------- нажатия ---------- */
const gdRect=(e)=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom}},gdT=(v)=>byId(v);
const GDO={
  view:(v)=>{GD.pop=null;GD.v=v;GD.day="";GD.wk=0;GD.win=null;gdKeep();render()},
  winto:()=>{const o=gdQ(".g-ov");if(!o)return;const g=o.dataset.g.split(",").map(Number),w=gdWin();GD.win=g[0]+(GDR.y-o.getBoundingClientRect().top)/g[2]/60-w.s/2;gdFill()},tonow:()=>{GD.win=null;gdFill()},
  open:(v)=>{GD.pop=null;const d=dayISO();GD.v=v===d?"today":v===dlTom()?"tom":"day";GD.day=v;render()},wk:(v)=>{GD.wk=Math.max(-8,Math.min(60,GD.wk+ +v));render()},
  tab:(v)=>{GD.tab=v;render()},fold:()=>{GD.fold=GD.fold?0:1;render()},hide:()=>{GD.hide=GD.hide?0:1;gdKeep();render()},sheet:()=>{GD.sheet=GD.sheet?0:1;GD.pop=null;render()},ask:()=>{GD.ask=1;render()},
  item:(v,e)=>{const g=gdFind(v),t=byId(v),r=gdRect(e);if(g&&g.virt==="eve"){popup(r.left+20,r.bottom+4,[["Начать вечер",eclStart,null,{ic:"moon"}],"-",...lnEveItems()]);return}
    if(t&&t.bk&&!t.done){bkMenu(t,r.left+20,Math.min(r.bottom+4,innerHeight-260));return}const n=document.getElementById("note2");if(n)n.remove();GD.pop={k:"item",id:v,r};render()},
  grp:(v,e)=>{GD.pop={k:"grp",ids:v.split(","),r:gdRect(e)};render()},close:()=>{GD.pop=null;GD.sheet=0;render()},
  emo:()=>{GD.pop.em=GD.pop.em?0:1;render()},setemo:(v)=>{const t=byId(GD.pop.id);if(!t)return;pushUndo();t.em=v;GD.pop.em=0;save();render()},
  quick:(v)=>{const t=byId(v),s=t&&gdNear(t,gdTarget());if(s){GD.pop=null;gdPut(v,s.d,s.t)}},
  tom:(v)=>{const t=byId(v),g=gdFind(v),d=g?(g.d===dayISO()?dlTom():dayISO()):gdTarget()===dayISO()?dlTom():dayISO(),s=t&&gdNear(t,d);GD.pop=null;if(s)gdPut(v,s.d,s.t)},
  done:(v)=>{GD.pop=null;gdMark(byId(v))},undone:(v)=>{const t=byId(v);GD.pop=null;pushUndo();reopen(t);save();render();gdSay("Вернул: "+gdName(t))},
  later:(v)=>{const t=byId(v),g=gdFind(v);GD.pop=null;gdLater(t,Math.max(planNow(),g?g.t+g.m:0))},away:(v)=>{GD.pop=null;gdAway(byId(v))},
  keep:(v)=>{const q=lvAskRows().find((x)=>x.t.id===v);if(q){q.r.v="today";lvAskApply([q]);gdSay(gdName(q.t)+": сегодня")}},
  del:(v,e)=>{const t=byId(v),n=gdName(t),r=gdRect(e);GD.pop=null;delTask(t,{clientX:r.left,clientY:r.top-90});if(!byId(v))gdSay("Удалил: "+n);else render()},
  dur:(v)=>{const [id,s]=v.split("|"),t=byId(id),up=+s>0;if(!t)return;const m0=t.min||15,step=m0<30||m0===30&&!up?5:15;if(t.tm&&!t.tm.sw){pushUndo();addT(t,up?5:Math.max(-5,1-Math.floor((leftOf(t)||0)/6e4)));t.min=Math.max(5,m0+(up?5:-5));save();render();return}
    pushUndo();const was=gdOvers();t.min=Math.min(480,Math.max(5,m0+(up?step:-step)));save();render();const o=gdOuts(was);if(o)gdSay(o.slice(2))},
  pin:(v)=>{const t=byId(v),g=gdFind(v);if(!g)return;const on=!lvFixed(t),hm=lnTm(g.t);gdTx(()=>{if(on){lnUnhold(t.id);lnRulePut(t,"fix",hm)}else{lnRulePut(t,"from",hm);if(g.d===dayISO()){lnOffLine(t.id);lnHold(t.id,"at",hm)}}});logA("сетка: "+(on?"ровно ":"не ровно ")+nmq(t));save();render()},
  cat:(v)=>{const [id,c]=v.split("|"),t=byId(id);pushUndo();t.project=t.project===c?"":c;save();render()},
  addcat:(_,e)=>{GD.pop={k:"cat",id:"",n:"",c:GD_COLS[gdTabs().length%GD_COLS.length],r:gdRect(e)};render();const i=document.getElementById("gdcn");if(i)i.focus()},
  edcat:(_,e)=>{const p=S.projects.find((x)=>x.id===GD.tab);if(p){GD.pop={k:"cat",id:p.id,n:p.name,c:p.color||"gray",r:gdRect(e)};render()}},
  color:(v)=>{GD.pop.c=v;render()},savecat:()=>{if(gdTabSave(GD.pop)){GD.pop=null;render()}else{const i=document.getElementById("gdcn");if(i)i.focus()}},
  delcat:()=>{if(!GD.pop.arm){GD.pop.arm=1;render();return}gdTabDel(GD.pop.id);GD.pop=null;render()},
  start:(v)=>{const t=byId(v);if(t)gdStart(t)},eve:()=>eclStart(),full:(v)=>{GD.pop=null;GD.sheet=0;UI.open=null;hOpenTask(byId(v))},menu:(v,e)=>{const r=gdRect(e);taskMenu(byId(v),r.left,r.top-40)},
  gohab:()=>{GD.pop=null;UI.view="habits";render()},goscen:()=>{GD.pop=null;UI.view="scen";render()},gobk:()=>{GD.pop=null;render();bkShOpen({k:"list"})},
  more:(_,e)=>{const r=gdRect(e),n=pencilAll().length;popup(r.right-250,r.bottom+6,[["Записать мысль"+(n?", "+n:""),()=>{const b=gdQ("[data-a=more]");if(b)pencilPop(b)},null,{ic:"note"}],["Перестроить день",lnRebOpen,null,{ic:"auto"}],["Закрыть день",eclStart,null,{ic:"moon"}],["Уведомления на телефон",wpOpen,null,{ic:"bell"}],["Дела со временем — в Google Календарь",gcalDay,null,{ic:"calPlus"}],"-",["Прежний вид «Дня»",()=>{write("lifeos.v4.dayview","lane");render()},null,{ic:"list"}]])},
};
function gdSubmit(){const i=document.getElementById("gdinp");if(i)GD.inp=i.value;if(!GD.inp.trim())return;const s=GD.inp;GD.inp="";if(!gdAdd(s,GD.tab)){GD.inp=s;return}const j=document.getElementById("gdinp");if(j){j.value="";if(CAN_KEYS())j.focus()}}
function gdWire(r){
  r.addEventListener("click",(e)=>{if(e.target.closest(".g-qd,.g-askv"))return;closePop();e.stopPropagation();if(Date.now()-GD_MUTE<350)return;const b=e.target.closest("[data-a]");if(b&&!b.disabled)GDO[b.dataset.a](b.dataset.v,b)});
  r.addEventListener("submit",(e)=>{e.preventDefault();gdSubmit()});
  r.addEventListener("input",(e)=>{if(e.target.id==="gdinp")GD.inp=e.target.value;if(e.target.id==="gdcn"&&GD.pop)GD.pop.n=e.target.value});
  r.addEventListener("change",(e)=>{const t=GD.pop&&GD.pop.k==="item"&&byId(GD.pop.id);if(!t)return;
    if(e.target.id==="gdtn"){const n=e.target.value.trim();if(n&&n!==t.name){pushUndo();t.name=n;save();gdFill()}}
    if(e.target.id==="gdti"&&e.target.value){const g=gdFind(t.id),a=dlM(hmOf(e.target.value));if(!g)return;GD.pop=null;const was=gdOvers();gdTx(()=>{lnUnhold(t.id);lnRulePut(t,"fix",heroHM(a))});save();render();gdSay(gdName(t)+": ровно в "+t.at+gdOuts(was))}});
  r.addEventListener("pointerdown",gdDown);
  r.addEventListener("wheel",(e)=>{if(!e.target.closest(".g-duo")||GD.pop||GDR.on)return;e.preventDefault();const w=gdWin();if(e.ctrlKey){const s=Math.min(8,Math.max(1,w.s*(1+e.deltaY*.01)));GD.win=w.a+(w.s-s)/2;GD.span=s}else GD.win=Math.max(w.a0,Math.min(w.b-w.s,(GD.win==null?w.a:GD.win)+e.deltaY/220));gdTipOff();gdFill()},{passive:false});
  r.addEventListener("pointerover",gdOver);r.addEventListener("pointerleave",gdTipOff);
  r.addEventListener("contextmenu",(e)=>{if(GDR.c&&GDR.tch){e.preventDefault();return}const n=e.target.closest("[data-id]"),t=n&&byId(n.dataset.id);if(t&&!GDR.on&&e.button===2){e.preventDefault();taskMenu(t,e.clientX,e.clientY)}})}
document.addEventListener("keydown",(e)=>{if(!GD_ROOT||!GD_ROOT.isConnected&&!GD.foc)return;
  if(e.key==="Escape"){gdTipOff();if(GDR.on){e.stopPropagation();gdDrop(null)}else if(document.querySelector(".pop"))return;else if(GD.foc){e.stopPropagation();GD.foc=null;render()}else if(GD.ask){e.stopPropagation();GD.ask=0;render()}else if(GD.pop||GD.sheet){e.stopPropagation();GDO.close()}}
  if(e.key==="Enter"&&e.target.id==="gdcn"){e.preventDefault();GDO.savecat()}if(e.key==="Enter"&&e.target.id==="gdtn")e.target.blur()},true);
let GD_RZ=0;addEventListener("resize",()=>{if(!GD_ROOT||!GD_ROOT.isConnected||DL_DRAG.on)return;const a=document.activeElement;if(gdPhone()&&a&&/^gd/.test(a.id||""))return;cancelAnimationFrame(GD_RZ);GD_RZ=requestAnimationFrame(render)});
/* линия «сейчас» едет сама; таймер на белой кнопке тикает */
let GD_MIN=-1;setInterval(()=>{if(!S||!GD_ROOT||!GD_ROOT.isConnected)return;const t=gdQ("[data-gdt]"),x=t&&byId(t.dataset.gdt);if(x&&x.tm){const v=dlTimerTxt(x);if(t.textContent!==v)t.textContent=v}
  const n=planNow();if(n===GD_MIN)return;GD_MIN=n;const a=document.activeElement;if(DL_DRAG.on||GDR.c||GDR.pan||GD.pop||GD.ask||document.querySelector(".pop")||a&&GD_ROOT.contains(a)&&/INPUT|TEXTAREA/.test(a.tagName))return;render()},1000);

/* ---------- перетаскивание: мышью сразу, пальцем после удержания ---------- */
function gdSpot(x,y){const day=dayISO();
  for(const b of gdQA(".g-wl button")){const q=b.getBoundingClientRect(),t=byId(GDR.id);if(t&&b.dataset.v>=day&&y>=q.top&&y<=q.bottom){const s=gdNear(t,b.dataset.v);return s&&s.d===b.dataset.v?{d:s.d,m:s.t+GDR.off,st:5,b}:null}}
  for(const b of gdQA(".g-brd")){const r=b.getBoundingClientRect(),g=b.dataset.g.split(",").map(Number);if(b.dataset.day<day||x<r.left-4||x>r.right+4||y<r.top-4||y>r.bottom+4)continue;return {d:b.dataset.day,m:gdAt(b,x,y),st:b.classList.contains("g-rows")||g[2]>2?5:15,b}}return null}
const gdAt=(b,x,y)=>{const r=b.getBoundingClientRect(),g=b.dataset.g.split(",").map(Number);return b.classList.contains("g-rows")?(g[0]+Math.min(g[1]-g[0]-1,Math.max(0,Math.floor((y-r.top)/g[2]))))*60+Math.min(60,Math.max(0,(x-r.left-GD_LX)/(r.width-GD_LX)*60)):g[0]*60+(y-r.top)/g[2]};
const gdInside=(x,y)=>{const a=gdQ("aside");if(!a)return false;const r=a.getBoundingClientRect();return x>r.left&&y>r.top};
function gdDown(e){GDR.y=e.clientY;if(e.button||GD.pop||GD.ask||document.querySelector(".pop")||e.target.closest(".g-qk,.g-qd"))return;gdTipOff();
  if(e.target.closest(".g-ov")){const w=gdWin(),g=gdQ(".g-ov").dataset.g.split(",").map(Number);GDR.pan={y:e.clientY,w,px:g[2]*60,k:e.target.dataset.w,pid:e.pointerId,on:0};return}
  const n=e.target.closest("[data-id]");if(!n)return;const t=byId(n.dataset.id),g=t&&gdFind(t.id);if(!t||t.done||g&&(g.virt||g.run))return;
  Object.assign(GDR,{c:t.id,g0:g,x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY,tch:e.pointerType!=="mouse",pid:e.pointerId,ed:e.target.dataset.ed||null});const s=g&&!n.classList.contains("g-wr")&&gdSpot(e.clientX,e.clientY);GDR.off=s&&s.d===g.d?Math.max(0,Math.min(g.m,s.m-g.t)):0;
  if(GDR.tch)GDR.h=setTimeout(gdBegin,380)}
function gdBegin(){const t=byId(GDR.c);if(!t||!GD_ROOT.isConnected){GDR.c=null;return}DL_DRAG.on=true;DL_DRAG.pend=false;GDR.on=1;GDR.id=t.id;const g0=GDR.g0,b=document.body;if(GDR.ed){const z=gdQ('.g-brd:not(.g-ov)[data-day="'+g0.d+'"]');GDR.at0=z?gdAt(z,GDR.x0,GDR.y0):0}GDR.res=null;GDR.k=null;
  const g=el("div","g-drag");g.style.setProperty("--c",gdCol(t));g.innerHTML="<u></u><q>"+(t.bk?"🧱":gdEmo(t))+"</q><b>"+gdEsc(t.bk?bkName(t):gdName(t))+"</b><em></em>";b.appendChild(g);GDR.g=g;b.classList.add("g-dgg");
  const N=gdQA('[data-id="'+t.id+'"]');if(GDR.ed)b.classList.add(N[0]&&N[0].classList.contains("g-tk")?"g-dgx":"g-dgy");N.forEach((n)=>n.classList.add(n.classList.contains("g-wr")?"g-off":GDR.ed?"g-rs":"g-mv"));
  if(GDR.tch){if(navigator.vibrate)navigator.vibrate(12);gdQA("aside.g-sh,.g-dk").forEach((n)=>n.classList.add("g-gone"))}else getSelection().removeAllRanges();gdMove(GDR.x,GDR.y)}
function gdMove(px,py){GDR.x=px;GDR.y=py;const t=byId(GDR.id),g=GDR.g;if(!t){gdDrop(null);return}const pos=()=>{g.style.transform="translate("+Math.min(innerWidth-g.offsetWidth-8,Math.max(8,px+(GDR.tch?-g.offsetWidth/2:12)))+"px,"+Math.max(8,py+(GDR.tch?-74:14))+"px)"};pos();requestAnimationFrame(()=>GDR.g===g&&pos());
  const bd=gdQ(".g-bd"),r=bd.getBoundingClientRect();if(px>r.left&&px<r.right){if(py>r.bottom-46)bd.scrollTop+=9;else if(py<r.top+34)bd.scrollTop-=9}
  if(GDR.ed)return gdStretch(t,px,py);
  const back=!GDR.tch&&gdInside(px,py),s=back?null:gdSpot(px,py),at=s&&Math.max(0,Math.round((s.m-GDR.off)/s.st)*s.st),k=back?"b":s?s.d+at:"";if(k===GDR.k)return;GDR.k=k;
  let o=null,ov=null;if(s&&!((lvSelf(t)||t.tpl)&&s.d!==dayISO())){ov={id:t.id,d:s.d,t:at,from:GDR.g0&&GDR.g0.d};o=gdPlan(s.d,ov).items.find((x)=>x.id===t.id)||null}
  GDR.res=back?{b:1}:o?{d:s.d,t:o.pin||s.d!==dayISO()?o.t:at}:null;g.querySelector("em").textContent=back?(GDR.g0?"на склад":""):o?lnTm(o.t):s?"нет места":"";
  if(!GDR.tch)gdFill(o?ov:null);gdGhost(o&&Object.assign({d:s.d},o))}
/* край дела: конец упирается в дела с точным временем, начало — в соседа */
function gdStretch(t,px,py){const x=GDR.g0,b=gdQ('.g-brd:not(.g-ov)[data-day="'+x.d+'"]');if(!b)return;const st=b.classList.contains("g-rows")||+b.dataset.g.split(",")[2]>2?5:15,P=gdPlan(x.d),end=x.t+x.m,m=Math.round(((GDR.ed==="e"?end:x.t)+gdAt(b,px,py)-GDR.at0)/st)*st,o=P.items.filter((q)=>q.id!==x.id);let a=x.t,e=end;
  if(GDR.ed==="e")e=Math.max(x.t+5,Math.min(m,x.t+480,Math.max(P.end,end),...o.filter((q)=>(q.pin||q.hold)&&q.t>=end).map((q)=>q.t)));
  else a=Math.min(end-5,Math.max(m,end-480,x.d===dayISO()?Math.min(x.t,planNow()):300,...o.filter((q)=>q.t<x.t).map((q)=>q.t+q.m)));
  const k=a+"-"+e;if(k===GDR.k)return;GDR.k=k;const ov=GDR.ed==="e"?{id:t.id,d:x.d,m:e-a,only:1}:{id:t.id,d:x.d,t:a,m:e-a},n=gdPlan(x.d,ov).items.find((q)=>q.id===t.id);
  GDR.g.querySelector("em").textContent=n?lnTm(n.t)+" – "+lnTm(n.t+e-a)+", "+gdMin(e-a):"нет места";GDR.res=n?{ed:GDR.ed,d:x.d,t:a,m:e-a}:null;if(!GDR.tch&&n)gdFill(ov);else gdGhost(n&&Object.assign({d:x.d},n))}
/* пунктир: куда встанет */
function gdGhost(o){gdQA(".g-gh").forEach((n)=>n.remove());gdQA(".g-wl button").forEach((b)=>b.classList.toggle("g-hit",!!o&&b.dataset.v===o.d));if(!o||!o.d)return;
  gdQA('.g-brd[data-day="'+o.d+'"]').forEach((b)=>{const g=b.dataset.g.split(",").map(Number),h=b.classList.contains("g-rows")?gdSegs(o.t,o.m,g[0],g[1]).map((p,i)=>'<div class="g-gh" style="'+gdBox(p,g[0],g[2],g[3])+'">'+(i?"":"<b>"+gdEsc(o.n)+"</b><i>"+lnTm(o.t)+" – "+lnTm(o.t+o.m)+"</i>")+"</div>").join(""):o.t+o.m<=g[0]*60||o.t>=g[1]*60?"":'<div class="g-gh g-v" style="top:'+(o.t-g[0]*60)*g[2]+"px;height:"+Math.max(16,o.m*g[2])+'px"></div>';b.insertAdjacentHTML("beforeend",h)})}
function gdDrop(res){clearTimeout(GDR.h);const id=GDR.id,was=GDR.on,had=GDR.g0;if(GDR.g)GDR.g.remove();document.body.classList.remove("g-dgg","g-dgx","g-dgy");Object.assign(GDR,{id:null,on:0,c:null,g:null,k:null,res:null,ed:null,g0:null});if(!was)return;GD_MUTE=Date.now();DL_DRAG.on=false;DL_DRAG.pend=false;const t=byId(id);
  if(!res||!t){render();return}
  if(res.b){if(had)gdAway(t);else render();return}
  if(res.ed==="e"){gdLen(id,res.m,gdName(t)+": "+lnTm(res.t)+" – "+lnTm(res.t+res.m));return}
  GD.sheet=0;if(!gdPut(id,res.d,res.t,res.m,res.ed?gdName(t)+": "+lnTm(res.t)+" – "+lnTm(res.t+res.m):""))render()}
addEventListener("pointermove",(e)=>{const p=GDR.pan;if(p&&e.pointerId===p.pid){const dy=(e.clientY-p.y)/p.px;if(!p.on&&Math.abs(e.clientY-p.y)<4)return;p.on=1;document.body.classList.add("g-dgg");
    if(p.k==="t"){const a=Math.max(p.w.a0,Math.min(p.w.a+p.w.s-1,p.w.a+dy));GD.span=Math.min(8,p.w.a+p.w.s-a);GD.win=p.w.a+p.w.s-GD.span}else if(p.k==="b"){GD.win=p.w.a;GD.span=Math.min(8,Math.max(1,Math.min(p.w.b-p.w.a,p.w.s+dy)))}else GD.win=p.w.a+dy;gdFill();return}
  if(!GDR.c||e.pointerId!==GDR.pid)return;if(GDR.on)return gdMove(e.clientX,e.clientY);GDR.x=e.clientX;GDR.y=e.clientY;const far=Math.hypot(e.clientX-GDR.x0,e.clientY-GDR.y0);if(GDR.tch){if(far>9){clearTimeout(GDR.h);GDR.c=null}}else if(far>5)gdBegin()});
const gdPanEnd=()=>{const p=GDR.pan;GDR.pan=null;if(p&&p.on){GD.win=gdWin().a;GD_MUTE=Date.now();document.body.classList.remove("g-dgg");gdKeep()}};
addEventListener("pointerup",(e)=>{gdPanEnd();if(e.pointerId===GDR.pid&&GDR.c)gdDrop(GDR.res)});addEventListener("pointercancel",()=>{gdPanEnd();if(GDR.c)gdDrop(null)});addEventListener("blur",()=>{if(GDR.on)gdDrop(null)});
document.addEventListener("touchmove",(e)=>{if(GDR.on)e.preventDefault()},{passive:false});

/* ---------- подсказки ---------- */
let GD_TIP=null;function gdTipOff(){if(GD_TIP)GD_TIP.remove();GD_TIP=null}
function gdOver(e){if(e.pointerType!=="mouse"||GDR.on)return;
  {const w=e.target.closest(".g-wr"),id=w&&w.dataset.id;if(id!==GDR.hv){GDR.hv=id;const t=id&&!GD.pop&&byId(id),s=t&&w.querySelector(".g-qk")&&gdNear(t,gdTarget());gdGhost(s?{id,n:gdName(t),m:lnLen(t),d:s.d,t:s.t}:null)}}
  const n=e.target.closest(".g-tk,.g-vk");if(GD_TIP&&GD_TIP.n===n)return;gdTipOff();if(!n||GDR.pan||GD.pop)return;const b=n.querySelector("b"),g=n.dataset.a==="grp";if(!g&&!n.classList.contains("g-em")&&b&&b.scrollWidth<=b.clientWidth+1&&b.scrollHeight<=b.clientHeight+2)return;
  const l=n.dataset.v.split(",").map(gdFind).filter(Boolean),t=el("div","g-tip");t.innerHTML=l.map((x)=>"<p><q>"+x.e+"</q><b>"+gdEsc(x.n)+"</b><em>"+(g?lnTm(x.t):lnTm(x.t)+" – "+lnTm(x.t+x.m))+"</em></p>").join("");document.body.appendChild(t);t.n=n;GD_TIP=t;const r=n.getBoundingClientRect(),y=r.top-t.offsetHeight-8;t.style.left=Math.max(8,Math.min(innerWidth-t.offsetWidth-8,r.left+r.width/2-t.offsetWidth/2))+"px";t.style.top=(y<8?Math.min(innerHeight-t.offsetHeight-8,r.bottom+8):y)+"px"}

/* ---------- одно дело на весь экран ---------- */
function gdFocPaint(){let w=document.getElementById("gdf");const t=GD.foc&&S&&byId(GD.foc);if(!t||t.done||!t.tm||UI.view!=="home"||!HOME_DAY()||!GRID_ON()||S.day.phase==="evening"||S.day.phase==="closed"){if(w)w.remove();if(!t||t.done||!t.tm)GD.foc=null;return}
  const top=lvTop(t)||t,b=bkOf(top),ks=b?bkKids(b):top!==t?kidsOf(top):[],i=ks.indexOf(b?top:t),run=!!t.tm.run,nx=i>=0&&ks.slice(i+1).find((k)=>!k.done),c=lnCalc(),q=nx?null:c.rows.find((y)=>y.x&&y.x.id!==(b||top).id),key=[t.id,run,t.name,nx?nx.id:q?q.x.id:"",i,ks.length].join();
  if(!w){w=el("section","g-focus");w.id="gdf";w.setAttribute("aria-label","Одно дело");document.body.appendChild(w)}
  if(FS.id){FS.id=null;fsPaint()}   /* один экран фокуса, не два */
  if(w.dataset.k!==key){w.dataset.k=key;w.style.setProperty("--c",gdCol(b||top));
    w.innerHTML='<header><button type="button" class="g-lnk" data-f="leave">К дню</button>'+(ks.length?"<em>"+gdEsc(b?bkName(b):gdName(top))+", "+(i+1)+" из "+ks.length+"</em>":"")+'</header><div class="g-mid"><h1>'+gdEsc(gdName(t))+'</h1><div class="g-tl"><i></i></div><p class="g-tm"></p></div><footer><p>'+(nx?"Дальше: "+gdEsc(gdName(nx)):q?"Дальше: "+gdEsc(q.x.t.bk?bkName(q.x.t):gdName(q.x.t))+(q.x.fix!=null?" в "+lnTm(q.x.fix):""):"")+'</p><div class="g-fb"><button type="button" class="g-btn g-sq" data-f="pp" aria-label="'+(run?"Пауза":"Продолжить")+'">'+gdIc(run?"pause":"tri",22)+"</button>"+(t.tm.sw?"":'<button type="button" class="g-btn" data-f="plus">+5 мин</button>')+'<button type="button" class="g-btn g-w" data-f="fin">'+ico("check",20)+"Готово</button></div></footer>";
    w.onclick=(e)=>{e.stopPropagation();const f=e.target.closest("[data-f]");if(!f)return;const x=byId(GD.foc);if(!x)return;if(f.dataset.f==="leave"){GD.foc=null;render()}else if(f.dataset.f==="pp"){toggleT(x);save();render()}else if(f.dataset.f==="plus"){addT(x,5);render()}else gdFin()}}
  const d=dueOf(t),l=showLeft(t),sp=spentOf(t),bar=w.querySelector(".g-tl");bar.hidden=!!t.tm.sw;bar.firstChild.style.width=(l<=0?100:Math.min(100,sp/(sp+l)*100)).toFixed(1)+"%";w.querySelector(".g-tm").textContent=!t.tm.sw&&l<=0?"Время прошло, можно доделать":dlTimerTxt(t)+(d?" до "+t.till:"")}
setInterval(()=>{if(GD.foc)gdFocPaint()},500);
