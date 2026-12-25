/* собрано build_v4.py из v4/src/features/lane-core.js — править там */
/* ---------- 20.12 (OPEN п. 149) · лента дня: чистый расчёт, без экрана и без данных LifeOS ----------
   Этот же файл build_v4.py кладёт окошку на Mac (mini/lane-core.js): время там и тут считается одинаково.
   Дело здесь — {id, min, …}. Время — минуты «дня LifeOS» (после полуночи больше 1440), порядок в списке — порядок очереди.
     fix — ровно в это время; till — успеть до; pin — место держим («через 30 минут»); from — не раньше (время из плана); ничего — по очереди;
     after — поставили «после такого-то»: from действует, пока то дело в очереди;
     parts — блок (25.12, п. 175): длины его дел по порядку. Блок, который целиком не помещается, встаёт частью: столько дел, сколько влезает
     до ближайшего занятого времени (строка с part — сколько дел в ней), остаток — дальше отдельной строкой (cont). */
const LN_TOL=15;   /* дело, стоящее позже в очереди, может подвинуть чужое «не раньше» не больше чем на столько */
const lnUp5=(m)=>Math.ceil(m/5)*5,lnAir=(x)=>x.min>=30?10:5,lnLast=(x)=>x.till-x.min;
const lnTm=(m)=>{m=((Math.round(m)%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0")};
/* rows: {x, from, to} — дело на своём месте (clash — накладывается, cont — остаток после созвона, why — почему поднято), {gap, from, to} — свободно;
   over: {x, late} — сегодня не влезает. run — id того, что делаешь сейчас: оно всегда первое */
function lnFlow(now,list,run,end){
  /* кто-то не успевает к сроку: вдруг помогает поставить срочные подряд, раньше всего остального */
  let used=false;const miss=(f)=>f.over.filter((o)=>o.x.till!=null).length,urg=()=>list.map((x,i)=>({x,i})).sort((p,q)=>(p.x.till!=null?0:1)-(q.x.till!=null?0:1)||(p.x.till!=null?lnLast(p.x)-lnLast(q.x):p.i-q.i)).map((y)=>y.x),
    two=(soft)=>{const a=lnPass(now,list,run,end,soft);if(a.soft)used=true;const n=miss(a);if(!n)return a;const b=lnPass(now,urg(),run,end,soft);if(b.soft)used=true;return miss(b)<n?b:a};
  /* 26.12: блок начинается в свободное время перед делом со временем (soft). Страховка: если так сегодня не влезает больше, чем без этого, — считаем как раньше */
  const s=two(true);if(!used)return s;
  const h=two(false),bad=(f)=>f.over.reduce((v,o)=>v+o.x.min+(o.x.till!=null?1e4:0),0);return bad(s)>bad(h)?h:s}
function lnPass(now,list,run,end,softOk){
  const rows=[],over=[],r=run&&list.find((x)=>x.id===run),late=new Set(),fr=(x)=>late.has(x)?x.pin:x.from||0;let t=now,rest=null,soft=false;
  const hard=list.filter((x)=>x.fix!=null&&x!==r).map((x)=>({x,at:x.fix})).sort((a,b)=>a.at-b.at);
  const put=(x,at,o)=>{rows.push(Object.assign({x,from:at,to:at+x.min},x.cont?{cont:true}:null,o));t=Math.max(t,lnUp5(at+x.min+lnAir(x)))};
  /* первое место, где дело длиной len помещается между жёсткими (после жёсткого — тоже воздух) */
  const slot=(z,len)=>{for(const h of hard){const e=lnUp5(h.at+h.x.min+lnAir(h.x));if(z+len>h.at&&z<e)z=e}return z};
  /* то, что делаешь сейчас; созвон разрезает его, остаток встаёт сразу после */
  if(r){const h=hard.find((y)=>y.at>now&&y.at<now+r.min);
    if(h){rows.push({x:r,from:now,to:h.at});rest=Object.assign({},r,{min:Math.max(5,r.min-(h.at-now)),cont:true,till:null,pin:null,from:null,fix:null,parts:null});t=h.at}else put(r,now)}
  /* созвон, который уже идёт */
  while(hard.length&&hard[0].at<=now){const h=hard.shift(),to=h.at+h.x.min;rows.push({x:h.x,from:now,to,clash:rows.length>0});if(!r)t=Math.max(t,lnUp5(to+lnAir(h.x)))}
  const q=list.filter((x)=>x!==r&&x.fix==null);if(rest)q.unshift(rest);
  /* «через 30 минут»: место держим, но созвон и срок важнее; до вечера не влезает — раньше, чем просили, всё равно не ставим */
  q.filter((x)=>x.pin!=null&&x.pin>t).sort((a,b)=>a.pin-b.pin).forEach((x)=>{const at=slot(Math.max(t,x.till!=null?Math.min(x.pin,lnLast(x)):x.pin),x.min);
    if(at+x.min<=end&&(x.till==null||at+x.min<=x.till)){hard.push({x,at});hard.sort((a,b)=>a.at-b.at);q.splice(q.indexOf(x),1)}else if(x.till==null)late.add(x)});
  /* успеют ли все «успеть до», если следующее свободное время — z */
  const allIn=(z,skip)=>{for(const d of q.filter((x)=>x!==skip&&x.till!=null&&slot(t,x.min)+x.min<=x.till).sort((a,b)=>lnLast(a)-lnLast(b))){z=slot(Math.max(z,fr(d)),d.min);if(z+d.min>d.till)return false;z=lnUp5(z+d.min+lnAir(d))}return true};
  let guard=0;while((hard.length||q.length)&&guard++<999){
    const h=hard[0],lim=h?h.at:Infinity;
    if(h&&t>=h.at){hard.shift();put(h.x,h.at,rows.some((p)=>p.to>h.at)?{clash:true}:null);continue}
    /* дело со временем из плана, стоящее в очереди раньше, держит своё место: перед ним — только то, что помещается, или срочное, которое после него уже не успеет */
    const near=(i,x)=>{const b=q.slice(0,i).filter((y)=>fr(y)>t&&t+x.min>fr(y)+LN_TOL).sort((c,d)=>fr(c)-fr(d));if(!b.length)return true;if(x.till==null)return false;
      let z=t;b.forEach((y)=>{z=lnUp5(slot(Math.max(z,fr(y)),y.min)+y.min+lnAir(y))});return slot(z,x.min)+x.min>x.till};
    const all=q.filter((x)=>fr(x)<=t&&t+x.min<=lim&&t+x.min<=end&&(x.till==null||t+x.min<=x.till)),can=all.filter((x)=>near(q.indexOf(x),x));
    const nx=Math.min(lim,...q.map(fr).filter((f)=>f>t)),ok=(c)=>allIn(lnUp5(t+c.min+lnAir(c)),c),urg=(l)=>l.filter((c)=>c.till!=null).sort((a,b)=>lnLast(a)-lnLast(b));
    /* порядок твой; меняем, только если иначе кто-то не успеет к своему сроку */
    let x=can[0],why="";
    if(x?!ok(x):nx<Infinity&&!allIn(nx,null)){const u=urg(can)[0],f=Math.min(...q.filter((c)=>c.till!=null&&fr(c)>t).map(fr)),w=f<Infinity&&allIn(f,null);
      const y=u&&u!==x&&ok(u)?u:can.find(ok)||(w?null:urg(all).find(ok)||u);if(y&&y!==x&&y.till!=null)why="поднял: иначе не успеешь до "+lnTm(y.till);x=y}
    /* блок целиком не помещается: ставим столько его дел, сколько влезает до жёсткого времени, вечера или дела со временем, стоящего в очереди раньше.
       Очередь при этом твоя: часть блока идёт раньше дел, которые стоят после него и просто помещаются целиком; срочное («успеть до») — важнее.
       Короткий блок (до 45 минут) не дробим, и кусок меньше 15 минут не ставим: проще сделать целиком потом.
       26.12: до вечера блок помещается, но мешает дело со временем, стоящее раньше («Зал не раньше 12:00» перед «Работой») — раньше лента показывала
       «свободно». Теперь блок от часа длиной начинается сразу (кусок от получаса), остаток идёт после того дела */
    {const big=(y,m)=>y.parts&&y.parts.length>1&&y.min>=m&&fr(y)<=t&&y.till==null;let s=q.find((y)=>big(y,45)&&!all.includes(y)),sf=false;
      if(!s&&softOk){s=q.find((y)=>big(y,60)&&!can.includes(y));sf=!!s}
      const i=s?q.indexOf(s):-1;
      if(s&&(!x||x.till==null&&!why&&q.indexOf(x)>i)){const lim2=Math.min(lim,end,...q.slice(0,i).filter((y)=>fr(y)>t).map((y)=>fr(y)+LN_TOL));let k=0,p=0;
        while(k<s.parts.length-1&&t+p+s.parts[k]<=lim2){p+=s.parts[k];k++}
        if(k&&p>=(sf?30:15)&&allIn(lnUp5(t+p+(p>=30?10:5)),null)){rows.push(Object.assign({x:s,from:t,to:t+p,part:k},s.cont?{cont:true}:null));q[i]=Object.assign({},s,{min:s.min-p,parts:s.parts.slice(k),cont:true,from:null,pin:null,after:""});t=lnUp5(t+p+(p>=30?10:5));if(sf)soft=true;continue}}}
    if(x){q.splice(q.indexOf(x),1);put(x,t,why?{why}:null);continue}
    if(nx<Infinity&&(nx<end||nx===lim)){if(nx-t>=15)rows.push({gap:true,from:t,to:nx});t=nx;continue}
    q.forEach((c)=>over.push({x:c,late:c.till!=null&&t+c.min>c.till&&c.till<end}));q.length=0}
  return soft?{rows,over,end:t,soft}:{rows,over,end:t}}
/* время прошло, а ответа нет: «ровно» — закончилось, «успеть до» — уже не влезает */
const lnGone=(x,now)=>x.fix!=null?now>=x.fix+x.min:x.till!=null&&now+x.min>x.till;
/* обед или зал, про которые забыли: через два часа после своего времени уходят из ленты в строку «Не отмечено» */
const lnStale=(x,now)=>!!x.core&&(x.fix!=null?now>=x.fix+x.min:x.from!=null&&now>=x.from+x.min+120);
/* своё время дела; место в очереди: after — сразу за этим делом, иначе по времени. Первым всегда стоит то, что делаешь или что на паузе (front 1) */
const lnKey=(x)=>x.fix!=null?x.fix:x.pin!=null?x.pin:x.from!=null?x.from:null;
function lnPlace(list,x,after){let i=after?list.findIndex((y)=>y.id===after)+1:0;
  if(!i){const k=lnKey(x);i=k==null?-1:list.findIndex((y)=>y.front!==1&&lnKey(y)!=null&&lnKey(y)>k);if(i<0)i=list.reduce((m,y,j)=>y.front===1||k!=null&&lnKey(y)!=null?j+1:m,0)}
  return [...list.slice(0,i),x,...list.slice(i)]}
/* того, после кого поставили, уже нет (сделано раньше, отложено): ждать нечего, дело просто следующее */
const lnFree=(l)=>l.map((x)=>x.after&&!l.some((y)=>y.id===x.after)?Object.assign({},x,{from:null,at:null,after:""}):x);
/* первое дело отложили или закончили — вперёд выходит то, что на паузе (front 2) */
function lnHead(list){const p=list.some((x)=>x.front===1)?null:list.find((x)=>x.front===2);return p?[Object.assign({},p,{front:1,from:null}),...list.filter((x)=>x!==p)]:list}
/* «Позже» на копии очереди: k — "30" (через полчаса), "after" (после ближайшего), "eve" (вечером).
   {m} — во сколько встанет (и встанет именно туда), from — какое время записать делу («не раньше»; нет — просто по очереди), after — за кем. Не влезает — null */
function lnLater(now,list,run,end,id,k){
  const x0=list.find((y)=>y.id===id);if(!x0)return null;
  const x=Object.assign({},x0,{pin:null,from:null,fix:null,front:0,after:""}),r=run===id?null:run,l=lnFree(lnHead(list.filter((y)=>y!==x0)));let after="";
  if(k==="30")x.pin=lnUp5(now+30);else if(k==="eve")x.from=Math.max(1200,lnUp5(now+60));
  else{const n=lnFlow(now,l,r,end).rows.find((y)=>y.x);if(!n)return null;after=n.x.id;if(n.x.fix!=null||n.from>now)x.from=lnUp5(n.to+lnAir(n.x))}
  /* место может быть занято: записываем делу то время, которое показали, и проверяем, что с ним оно там и останется */
  for(let i=0;i<6;i++){const f=lnFlow(now,lnPlace(l,x,after),r,end).rows,row=f.find((y)=>y.x===x),bef=after&&f.find((y)=>y.x&&y.x.id===after);
    if(!row||after&&!(bef&&row.from>=bef.to))return null;
    if(after||row.from===lnKey(x))return {m:row.from,from:lnKey(x),after};
    x[k==="30"?"pin":"from"]=row.from}
  return null}
/* «Через 30 минут», когда вечер уже забит: место просим через полчаса (from), а показываем, куда дело встанет на самом деле (m). Не встало никуда — уйдёт в «Не влезает» */
function lnLate30(now,list,run,end,id){const x0=list.find((y)=>y.id===id),m=lnUp5(now+30);if(!x0)return {m,from:m,after:""};
  const x=Object.assign({},x0,{pin:m,from:null,fix:null,front:0,after:""}),r=lnFlow(now,lnPlace(lnFree(lnHead(list.filter((y)=>y!==x0))),x,""),run===id?null:run,end).rows.find((y)=>y.x===x);
  return {m:r?r.from:m,from:m,after:""}}
/* «Перестроить»: порядок прежний, но главное и срочное, которым не хватило места, встают первыми — не влезает что-то другое */
function lnRebuild(now,list,run,end){let l=list;const need=(f)=>f.over.map((o)=>o.x).filter((x)=>!x.cont&&(x.star||x.till!=null&&lnLast(x)>=now));
  for(const x of need(lnFlow(now,list,run,end)).reverse()){const rest=l.filter((y)=>y!==x),i=rest.length&&(rest[0].id===run||rest[0].front===1)?1:0,n=[...rest.slice(0,i),x,...rest.slice(i)];if(!lnFlow(now,n,run,end).over.some((o)=>o.x===x))l=n}
  return l}
