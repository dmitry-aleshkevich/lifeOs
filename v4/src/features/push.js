/* ---------- 26.12 (OPEN п. 177, макет mockups/blocks-push-v1.png) · iPhone зовёт сам: уведомления Web Push ----------
   Телефон зовёт, когда блоку пора, даже если LifeOS закрыт. Шлёт облачная функция lifeos-push (репозиторий бота) раз в минуту;
   здесь — подписка этого устройства, настройки и лист «Уведомления». Формат документов — INTEGRATION.md п. 0.19.
   S.push = {on:{block,fix,morn}, morn:"ЧЧ:ММ", subs?:[{id, ep, p256dh, auth, at, ua}]} — общее для устройств (os2).
   subs появляется с первой подпиской: пустой список здесь и первая запись с телефона при слиянии (core/merge.js) дали бы пустой.
   Какая запись в subs «моя», устройство помнит у себя: localStorage lifeos.v4.push = {id, ep, key, re, kc}
   (key — ключ отправителя, на который оформлена подписка; re — когда её чинили сами, kc — когда сверяли ключ).
   Показывает уведомление и открывает LifeOS по нажатию v4/sw.js. Кнопок в самом уведомлении нет: iPhone не даёт их сайтам.
   26.12 (п. 178, «Не пришло»): включить можно только на самом телефоне, а путь туда был длинный. Теперь телефон ведёт сам:
   лист открывается по ссылке …/v4/#push (её QR-код — в этом листе на Mac) и один раз сам в LifeOS со значка; во вкладке Safari — три шага
   до значка, со значка — одна кнопка «Включить уведомления». S.push.seen = {at, ua, app, can, perm, err?} — след телефона:
   как он открывал лист и чем кончилась попытка; по нему Mac говорит, что осталось, а в чате видно, где застряло. */
const WP_LK="lifeos.v4.push",WP_GO="lifeos.v4.pushGo",WP_ASK="lifeos.v4.pushAsk";
/* по этому адресу телефон открывает LifeOS сразу на листе «Уведомления» */
const WP_URL="https://dmitry-aleshkevich.github.io/lifeOs/v4/#push";
let WP_LOG=null,WP_ST={busy:false,err:"",ok:""},WP_HEAL=false,WP_SEEN=0;
const wpSet=()=>{if(!S.push||typeof S.push!=="object")S.push={on:{block:true,fix:true,morn:true},morn:"10:00"};
  if(!S.push.on||typeof S.push.on!=="object")S.push.on={block:true,fix:true,morn:true};return S.push};
const wpSubs=()=>S.push&&Array.isArray(S.push.subs)?S.push.subs.filter((x)=>x&&x.id):[];
const wpRec=(id,ep,k)=>({id,ep,p256dh:k.p256dh,auth:k.auth,at:NOW(),ua:wpDev()});
const wpOn=(k)=>!S.push||!S.push.on||S.push.on[k]!==false;
const wpMorn=()=>S.push&&hmOf(S.push.morn)!=null?S.push.morn:"10:00";
const wpMe=()=>{const m=read(WP_LK);return m&&m.id?m:null};
const wpMine=()=>{const me=wpMe();return me&&wpSubs().find((x)=>x.id===me.id)||null};
const wpCan=()=>"serviceWorker" in navigator&&!!navigator.serviceWorker&&"PushManager" in window&&"Notification" in window;
const wpApp=()=>navigator.standalone===true||matchMedia("(display-mode: standalone)").matches;   /* открыто со значка на экране «Домой» */
const wpPerm=()=>{try{return Notification.permission||""}catch(e){return ""}};
const wpTxt=(x,n)=>String(x||"").replace(/[{}"]/g,"").replace(/\s+/g," ").trim().slice(0,n||80);
const wpErr=(k,info)=>{const e=new Error(k);e.info=info||"";return e};
const wpDev=()=>{const u=navigator.userAgent||"";return /iPhone/.test(u)?"iPhone":/iPad/.test(u)||/Mac/.test(u)&&navigator.maxTouchPoints>1?"iPad":/Android/.test(u)?"телефон":/Mac/.test(u)?"Mac":"компьютер"};
const wpHere=()=>{const d=wpDev();return d==="телефон"?"этом телефоне":d==="компьютер"?"этом компьютере":"этом "+d};
const wpTz=()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||""}catch{return ""}};
const wpB64=(s)=>{const b=atob(String(s).replace(/-/g,"+").replace(/_/g,"/")),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a};
const wpPaint=()=>{if(UI.bkSh&&UI.bkSh.k==="push")bkPaint(true)};
const wpIdle=()=>{WP_ST={busy:false,err:"",ok:""}};
const wpOpen=()=>{if(!WP_ST.busy)wpIdle();if(!CAN_KEYS()){if(wpApp())write(WP_ASK,NOW());wpSeen()}bkShOpen({k:"push"})};   /* лист открывают заново — вчерашнее «отправлено» или ошибка уже не к месту */
/* след телефона в общих настройках. Подписка оформлена и ошибки нет — след не нужен: о телефоне говорит сама подписка */
function wpSeen(err){if(CAN_KEYS()||!S)return;const was=S.push&&S.push.seen;
  if(!err&&wpMine()){if(was){delete S.push.seen;save()}return}
  const o={at:NOW(),ua:wpDev(),app:wpApp(),can:wpCan(),perm:wpPerm()};if(err)o.err=wpTxt(err,140);
  if(was&&!o.err&&!was.err&&was.app===o.app&&was.can===o.can&&was.perm===o.perm&&NOW()-(was.at||0)<6e5)return;   /* то же самое записано только что */
  wpSet().seen=o;save()}

/* ---------- витрина push-cfg: пишет только приложение (sync/bot.js) ---------- */
function wpTpl(B){const its=(B.items||[]).filter((x)=>x&&x.id&&x.name),ps=its.map((x)=>+x.min>0?+x.min:15),solo=!its.length&&!B.take;
  const o={id:B.id,name:String(B.name).slice(0,80),days:(B.days||[]).filter((d)=>d>=0&&d<=6),at:hmOf(B.at)!=null?B.at:"",n:solo?1:its.length,min:solo?+B.min||30:ps.reduce((a,x)=>a+x,0),take:B.take||""};
  if(ps.length>1)o.parts=ps;return o}
function wpDoc(now){const P=S.push||{};
  return {schema:1,updatedAt:now,tz:wpTz(),on:{block:wpOn("block"),fix:wpOn("fix"),morn:wpOn("morn")},morn:wpMorn(),
    subs:wpSubs().filter((x)=>x.ep&&x.p256dh&&x.auth).slice(-6).map((x)=>({id:x.id,ep:x.ep,p256dh:x.p256dh,auth:x.auth})),
    blocks:bkOn()?S.blocks.filter((B)=>B&&B.id&&B.name).slice(0,30).map(wpTpl):[]}}

/* ---------- подписка этого устройства ---------- */
const WP_WHY={perm:"Уведомления запрещены. Разреши их: «Настройки» → «Уведомления» → LifeOS, потом включи здесь снова.",
  key:"Отправитель ещё не запущен: нужна одна команда на Mac, она в чате LifeOS.",
  sub:"Не получилось оформить подписку. Попробуй ещё раз.",
  test:"Подписка оформлена, но проверочное уведомление не ушло. Напиши об этом в чат LifeOS."};
/* оформляет подписку и записывает её в S.push.subs; новая подписка — новый id (старый отправитель мог записать в «недействительные») */
async function wpSubscribe(){
  let key="";try{key=await window.lifeosPush.key()}catch(e){}if(!key)throw new Error("key");
  let sub=null;
  try{await navigator.serviceWorker.register("sw.js");const reg=await navigator.serviceWorker.ready,me=wpMe();sub=await reg.pushManager.getSubscription();
    if(sub&&!(me&&me.key===key&&me.ep===sub.endpoint)){try{await sub.unsubscribe()}catch(e){}sub=null}
    if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:wpB64(key)})}catch(e){console.error(e);throw wpErr("sub","Причина: "+(wpTxt([e&&e.name,e&&e.message].filter(Boolean).join(": "))||"неизвестна"))}
  const j=sub.toJSON(),k=j&&j.keys||{};if(!j||!j.endpoint||!k.p256dh||!k.auth)throw wpErr("sub","Причина: iPhone вернул пустую подписку");
  const old=wpMe(),same=old&&old.ep===j.endpoint&&old.key===key&&wpMine(),id=same?old.id:"d"+uid(),P=wpSet();
  P.subs=wpSubs().filter((x)=>x.id!==id&&x.ep!==j.endpoint&&!(old&&x.id===old.id)).slice(-5);
  P.subs.push(wpRec(id,j.endpoint,k));delete P.seen;
  write(WP_LK,{id,ep:j.endpoint,key,re:old&&old.re||0});save();
  return {ep:j.endpoint,p256dh:k.p256dh,auth:k.auth}}
/* не ушло — к причине добавляем, что ответила служба уведомлений: по этим словам в чате сразу видно, что чинить */
async function wpTest(s){let r=null;try{r=await window.lifeosPush.test(s)}catch(e){}if(r&&r.ok)return;
  const i=r?[r.status||"",String(r.why||"").replace(/[{}"]/g,"").slice(0,60)].filter(Boolean).join(" "):"";throw wpErr("test",i?"Ответ службы: "+i:"")}
const wpWhy=(e)=>{const m=WP_WHY[e&&e.message]||WP_WHY.sub;return e&&e.info?m+" "+e.info+".":m};
const WP_ERR={perm:"разрешение не дано",key:"отправитель не отвечает",sub:"подписка не оформилась",test:"проверочное уведомление не ушло"};
const wpFail=(e)=>{WP_ST={busy:false,err:wpWhy(e),ok:""};wpSeen([WP_ERR[e&&e.message]||WP_ERR.sub,e&&e.info].filter(Boolean).join(". "))};
/* зовётся прямо из нажатия: iPhone спрашивает разрешение только так, до любых ожиданий */
function wpEnable(){if(WP_ST.busy)return;
  let ask;try{ask=Notification.permission==="granted"?"granted":Notification.requestPermission()}catch(e){ask="denied"}
  WP_ST={busy:true,err:"",ok:""};wpPaint();
  Promise.resolve(ask).then(async(p)=>{if(p!=="granted")throw new Error("perm");
    const s=await wpSubscribe();logA("уведомления на "+wpDev()+" включены");render();wpPaint();
    await wpTest(s);WP_ST={busy:false,err:"",ok:"Проверочное уведомление отправлено"};wpPaint()})
    .catch((e)=>{wpFail(e);wpPaint()})}
async function wpDisable(){if(WP_ST.busy)return;const me=wpMe();WP_ST={busy:true,err:"",ok:""};wpPaint();
  try{const reg=await navigator.serviceWorker.getRegistration(),sub=reg&&await reg.pushManager.getSubscription();if(sub)await sub.unsubscribe()}catch(e){}
  wpDrop(me);logA("уведомления на "+wpDev()+" выключены");render();wpPaint()}
function wpDrop(me){if(me&&wpMine())S.push.subs=wpSubs().filter((x)=>x.id!==me.id);try{localStorage.removeItem(WP_LK)}catch(e){}wpIdle();save()}
function wpAgain(){const s=wpMine();if(!s||WP_ST.busy)return;WP_ST={busy:true,err:"",ok:""};wpPaint();
  wpTest({ep:s.ep,p256dh:s.p256dh,auth:s.auth}).then(()=>{WP_ST={busy:false,err:"",ok:"Проверочное уведомление отправлено"};wpSeen()},wpFail).then(wpPaint)}
/* подписка пропала (значок удаляли, iPhone её отозвал, сменился ключ отправителя): разрешение есть — оформляем заново молча, нет — честно говорим */
async function wpHeal(){const me=wpMe();if(!me||!wpCan()||!window.lifeosPush||WP_ST.busy||WP_HEAL)return;WP_HEAL=true;
  try{if(Notification.permission==="granted"&&NOW()-(me.re||0)>864e5){
      write(WP_LK,Object.assign({},me,{re:NOW()}));
      try{const reg=await navigator.serviceWorker.getRegistration(),sub=reg&&await reg.pushManager.getSubscription();if(sub)await sub.unsubscribe()}catch(e){}
      try{await wpSubscribe();write(WP_LK,Object.assign({},wpMe(),{re:NOW()}));wpIdle();render();wpPaint();return}catch(e){}}
    wpDrop(me);render();wpPaint();note("Уведомления на "+wpHere()+" выключились. Включи заново: «Блоки» → колокольчик")}
  finally{WP_HEAL=false}}
/* при открытии и при возвращении в LifeOS: подписка на месте? */
async function wpCheck(){const me=wpMe();if(!me||!wpCan()||!window.lifeosPush||WP_ST.busy||WP_HEAL)return;WP_SEEN=NOW();
  let sub=null;try{const reg=await navigator.serviceWorker.register("sw.js");sub=await reg.pushManager.getSubscription()}catch(e){return}
  const live=!!sub&&sub.endpoint===me.ep&&Notification.permission==="granted";
  if(live&&!wpMine()){   /* подписка на устройстве жива, а запись о ней из общих настроек пропала (слияние правок, копия) — возвращаем запись */
    const j=sub.toJSON(),k=j&&j.keys||{};
    if(k.p256dh&&k.auth){const P=wpSet();P.subs=wpSubs().filter((x)=>x.id!==me.id&&x.ep!==me.ep).slice(-5);P.subs.push(wpRec(me.id,me.ep,k));save();render();wpPaint();return}}
  else if(live){   /* всё на месте. Раз в сутки сверяем ключ отправителя: сменился — старая подписка ему не подойдёт, оформляем заново */
    if(NOW()-(me.kc||0)<864e5)return;
    let key="";try{key=await window.lifeosPush.key()}catch(e){}if(!key)return;
    if(key===me.key){const m=wpMe();if(m)write(WP_LK,Object.assign({},m,{kc:NOW()}));return}}
  wpHeal()}
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&NOW()-WP_SEEN>6e5)wpCheck()});
/* журнал отправителя: «недействительные» подписки и что слали последним */
function wpLogIn(d){WP_LOG=d&&typeof d==="object"?d:null;const me=wpMe();
  if(me&&WP_LOG&&Array.isArray(WP_LOG.dead)&&WP_LOG.dead.includes(me.id)&&wpMine())wpHeal();else wpPaint()}
/* лист «Уведомления» открывается сам, чтобы не искать колокольчик: по ссылке #push и один раз в LifeOS со значка на телефоне, пока там ничего не включали.
   Второй раз сам не выскакивает: метка lifeos.v4.pushAsk на этом устройстве. Зовётся, когда вход сделан и дела из облака на месте */
function wpAuto(){if(!S||UI.bkSh)return;let go=false;try{go=sessionStorage.getItem(WP_GO)==="1";sessionStorage.removeItem(WP_GO)}catch(e){}
  if(!go&&!CAN_KEYS()&&wpApp()&&wpCan()&&window.lifeosPush&&!wpMe()&&!wpMine()&&!read(WP_ASK))go=true;
  if(go){closePop();wpOpen()}}
if(window.claude)setTimeout(async()=>{try{const db=await window.claude.use("db");
  db.collection().doc("push-log").onSnapshot((s)=>{if(s&&s.exists)try{wpLogIn(s.data())}catch(e){console.error(e)}});wpCheck();wpAuto()}catch{}},0);
else setTimeout(wpAuto,0);

/* нажали на уведомление: LifeOS открывается на «Дне», там карточка этого блока */
function wpGo(){UI.view="home";UI.open=null;closePop();if(S){render();scrollTo(0,0)}}
if(location.hash==="#now"){UI.view="home";UI.open=null;try{history.replaceState(null,"",location.pathname+location.search)}catch(e){}}
/* …/v4/#push — открыть лист «Уведомления». Метку помнит вкладка: она должна пережить вход в облако и перезагрузку на новую версию */
if(location.hash==="#push"){UI.view="home";UI.open=null;try{sessionStorage.setItem(WP_GO,"1");history.replaceState(null,"",location.pathname+location.search)}catch(e){}}
try{if(navigator.serviceWorker)navigator.serviceWorker.addEventListener("message",(e)=>{if(e.data&&e.data.lifeos==="now")wpGo()})}catch(e){}

/* ---------- лист «Уведомления» ---------- */
function wpSw(on,label,f,off){const b=button("pu-sw");b.setAttribute("role","switch");b.setAttribute("aria-checked",on?"true":"false");b.setAttribute("aria-label",label);b.disabled=!!off;b.onclick=lnDo(()=>{if(!off)f(!on)});return b}
function wpRow(title,sub,sw,cls){const r=el("div","pu-r"),t=el("div");t.append(el("b",null,title));if(sub!=null){const s=el("small",cls||null);if(typeof sub==="string")s.textContent=sub;else s.append(sub);t.append(s)}r.append(t);if(sw)r.append(sw);return r}
const wpFlip=(k)=>(v)=>{wpSet().on[k]=!!v;logA("уведомления: "+k+" "+(v?"вкл":"выкл"));save();render();wpPaint()};
function wpLast(){const l=WP_LOG&&Array.isArray(WP_LOG.sent)?WP_LOG.sent.filter((x)=>x&&x.at&&x.title):[],x=l[l.length-1];if(!x)return "";
  const d=dayOf(x.at),t=new Date(x.at),hm=pad2(t.getHours())+":"+pad2(t.getMinutes());
  return "Последний раз звал "+(d===dayISO()?"сегодня":d===dayOf(NOW()-864e5)?"вчера":d.slice(8)+"."+d.slice(5,7))+" в "+hm+": «"+String(x.title).slice(0,60)+"»."}
/* шаги до значка: вкладка Safari на телефоне */
function wpSteps(lead,list){const f=document.createDocumentFragment(),ol=el("ol","pu-steps");list.forEach((x)=>ol.append(el("li",null,x)));f.append(lead,ol);return f}
/* Mac, телефон ещё не подключён: что телефон уже сделал сам (след S.push.seen) и что осталось */
function wpTrail(){const s=S.push&&S.push.seen;if(!s||!s.at)return "Наведи камеру iPhone на код: LifeOS откроется в Safari и сам подскажет, что нажать.";
  const d=dayOf(s.at),t=new Date(s.at),w=(d===dayISO()?"сегодня":d===dayOf(NOW()-864e5)?"вчера":d.slice(8)+"."+d.slice(5,7))+" в "+pad2(t.getHours())+":"+pad2(t.getMinutes());
  if(s.perm==="denied")return "На телефоне уведомления для LifeOS запрещены. Разреши их там: «Настройки» → «Уведомления» → LifeOS, потом включи в LifeOS ещё раз.";
  if(s.err)return "Телефон пробовал включить уведомления "+w+" — не вышло: "+s.err+". Напиши об этом в чат LifeOS.";
  if(!s.app)return "Телефон открывал LifeOS в Safari "+w+". Осталось там же: «Поделиться» → «На экран „Домой“», потом открыть LifeOS со значка.";
  if(!s.can)return "Телефон открывал LifeOS со значка "+w+", но этот значок не даёт уведомления: удали его и поставь заново из Safari.";
  return "Телефон открывал LifeOS со значка "+w+", уведомления ещё не включены: нажми там «Включить уведомления»."}
/* Включить можно только на телефоне. На Mac — и в окне LifeOS из Dock тоже — переключателя нет: там зовёт окошко «LifeOS Фокус»,
   а лист показывает, подключён ли телефон, и QR-код, чтобы его подключить. Переключатель на Mac виден, только если этот Mac уже подписан: чтобы выключить */
function wpSh(sh){const mine=wpMine(),cloud=!!window.lifeosPush,phone=!CAN_KEYS(),app=wpApp(),can=cloud&&wpCan()&&phone,no=!mine&&wpPerm()==="denied",box=el("div","bk-list pu-list");
  const me=()=>{const st=WP_ST.busy?"секунду…":WP_ST.err||(mine?WP_ST.ok||"включено":no?WP_WHY.perm:"выключено");
    box.append(wpRow("Звать на "+wpHere(),st,wpSw(!!mine,"Звать на "+wpHere(),(v)=>v?wpEnable():wpDisable(),WP_ST.busy),WP_ST.err||no?"bad":mine&&WP_ST.ok?"good":""))};
  sh.append(el("h3",null,"Уведомления"),el("p",null,"Телефон зовёт, когда блоку пора. LifeOS для этого открывать не нужно."));
  if(phone&&(mine||can))me();
  else if(phone){   /* телефон, включить здесь нельзя: одно дело на экране — как дойти до значка; настройки ниже не показываем */
    box.append(wpRow("Звать на "+wpHere(),!cloud?"Нужен вход в облако LifeOS.":
      app?"iPhone не даёт этому значку уведомления. Удали значок LifeOS с экрана «Домой» и поставь заново: в Safari «Поделиться» → «На экран „Домой“». Дела лежат в облаке: после входа они вернутся."
        :wpSteps("iPhone пускает уведомления только из значка на экране «Домой». Один раз:",["Нажми «Поделиться» — квадрат со стрелкой внизу Safari. Не видно — сначала «⋯».","Выбери «На экран „Домой“» и «Добавить».","Открой LifeOS с нового значка и войди: он сам предложит включить."])));
    sh.append(box);return}
  else{const ph=wpSubs().filter((x)=>!mine||x.id!==mine.id),when=(x)=>{const d=dayOf(x.at||0);return d.slice(8)+"."+d.slice(5,7)},mac=" На Mac зовёт окошко «LifeOS Фокус».";
    if(ph.length)box.append(wpRow("Телефон подключён",ph.map((x)=>(x.ua||"устройство")+" — с "+when(x)).join(", ")+"."+mac));
    else{const q=smQr(WP_URL,"QR-код: открыть LifeOS на телефоне");q.classList.add("pu-qr");box.append(wpRow("Телефон ещё не подключён",wpTrail()+mac,q))}
    if(mine)me()}
  box.append(wpRow("Блоку пора","и один повтор через 20 минут",wpSw(wpOn("block"),"Блоку пора",wpFlip("block"))),
    wpRow("Созвон через 10 минут","дела со временем «ровно»",wpSw(wpOn("fix"),"Созвон через 10 минут",wpFlip("fix"))));
  {const w=el("span","pu-at"),i=el("input","pu-time");i.type="time";i.value=wpMorn();i.setAttribute("aria-label","Во сколько утром");
    i.onchange=()=>{if(hmOf(i.value)==null)return;wpSet().morn=i.value;logA("уведомления: утро в "+i.value);save();render()};w.append("в ",i);
    box.append(wpRow("Утром: день собран",w,wpSw(wpOn("morn"),"Утром: день собран",wpFlip("morn"))))}
  sh.append(box);
  if(!mine&&can){sh.append(bkGo("bell","Включить уведомления",wpEnable,WP_ST.busy));   /* телефон, ещё не включено: одна большая кнопка под пальцем */
    if(!app&&WP_ST.err)sh.append(el("p","bk-hint","Из вкладки браузера телефон может не дать уведомления. Тогда поставь значок: «Поделиться» → «На экран „Домой“» — и включи из него."))}
  if(mine&&cloud){const a=el("div","bk-foot"),b=icoTxt(button("lv-b"),"bell","Проверить",16);b.disabled=WP_ST.busy;b.onclick=lnDo(wpAgain);a.append(b);sh.append(a)}
  sh.append(el("p","bk-hint","Ночью и после начала вечера телефон молчит. Ответил на Mac — телефон не зовёт."));
  {const l=wpLast();if(l)sh.append(el("p","bk-hint pu-last",l))}}
