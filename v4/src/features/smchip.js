/* ---------- «Не курю» на любом экране (21.12; 28.12 — под резкий ноль, OPEN п. 182) ----------
   Значок: на Mac — кружок в левой полосе над чатом, в узком окне — слева внизу, на телефоне — полоска над нижним меню (как мини-плеер).
   Состояние — features/smoke-core.js: кольцо наполняется до ближайшей отметки пути, внутри — сколько уже без сигарет. Красного нет.
   29.12: пока не нажата «Хочу бросить курить», значок серый и ждёт: «готов?», без кольца и карточек.
   Нажатие — та же панель программы (skPaint, те же кнопки, что в виджете) и «Скрыть на 1 ч / 3 ч / до утра».
   Скрыто — S.smHide (мс, до которого): общее для Mac и телефона; окошко на Mac видит его в bot-smoke.hide (INTEGRATION п. 0.13).
   Карточка у значка приходит сама (skTell): отметка пути, утренняя жвачка, «Пора жвачку», праздник. Каждая один раз, без звука, через минуту уходит сама; ответ не обязателен. */
const SKC_SAID="lifeos.v4.smsaid";
const skcHidden=()=>!!(S&&+S.smHide>NOW());
const skcMin=(ms)=>{const m=Math.max(1,Math.ceil(ms/6e4));return m<60?m+" мин":Math.floor(m/60)+" ч"+(m%60?" "+String(m%60).padStart(2,"0"):"")};
/* что показать: k — состояние, t — коротко (на кружке), title и sub — полоской на телефоне и в подсказке, ring — доля пути до ближайшей отметки */
function skcInfo(now){const p=typeof smokeOf==="function"&&S?smokeOf():null;if(!p||p.paused)return null;
  const d=smD(p),s=skNow(d,now),V=skView(d,now,SM_C);let k,t,title,sub="",ring=null;
  if(SM_C){k="crave";t=V.big;title="Потянуло";sub=V.mid;ring=V.bar}
  else if(!s.on){k="wait";t="готов?";title="Готов бросить?";sub="счёт пойдёт с нажатия"}
  else if(s.gumDue){k="gum";t="жвачка";title="Пора жвачку";sub="не жди, пока потянет"}
  else{k="zero";t=skShort(s.run);title="Не курю · "+skRun(s.run);sub=V.lines[0]||"";ring=V.bar}
  return{p,k,t,title,sub,ring}}
const SKC_ICO={zero:"ban",wait:"ban",crave:"wind"};
function skcPaint(){if(!document.body)return;let w=document.getElementById("skc");const x=S?skcInfo(NOW()):null,show=!!x&&!skcHidden();
  document.body.classList.toggle("skc-on",show);
  if(!show){if(w)w.remove();skcClose();sknClose();return}
  if(!w){w=document.createElement("button");w.type="button";w.id="skc";w.className="skc";
    w.innerHTML='<span class="skc-r"><svg class="skc-ring" viewBox="0 0 36 36" aria-hidden="true"><circle class="tr" cx="18" cy="18" r="15.5"/><circle class="pr" cx="18" cy="18" r="15.5" pathLength="100"/></svg><i></i></span><span class="skc-tx"><b></b><small></small></span><span class="skc-v"></span>';
    w.onclick=(e)=>{e.stopPropagation();skcOpen()};document.body.appendChild(w)}
  if(w.dataset.k!==x.k){w.dataset.k=x.k;w.querySelector(".skc-r i").innerHTML=ico(SKC_ICO[x.k]||"cig",15)}
  const put=(sel,v)=>{const n=w.querySelector(sel);if(n.textContent!==v)n.textContent=v};put(".skc-tx b",x.title);put(".skc-tx small",x.sub);put(".skc-v",x.t);
  const pr=w.querySelector(".pr"),f=x.ring==null?(x.k==="gum"?100:0):Math.round(Math.max(0,Math.min(1,x.ring))*100);if(pr.dataset.f!==String(f)){pr.dataset.f=f;pr.style.strokeDasharray=f+" 100"}
  const lab=x.title+(x.sub?" · "+x.sub:"");if(w.title!==lab){w.title=lab;w.setAttribute("aria-label",lab)}skcPlace(w)}
/* Mac (≥1100): кружок сразу под значками левой полосы — внизу полосы живёт меню «Баг / Идея», оно раскрывается вверх */
function skcPlace(w){let t="";if(innerWidth>=1100){const b=[...document.querySelectorAll("#viewSeg button")].filter((x)=>x.offsetParent).pop();if(b)t=Math.round(b.getBoundingClientRect().bottom+18)+"px"}if(w.style.top!==t)w.style.top=t}
/* панель на Mac — справа от кружка, по его высоте, не выходя за экран. Карточка — внизу слева (стили): у кружка она закрывала «Сделано» */
function skcNear(o){if(innerWidth<1100)return;const c=document.getElementById("skc");if(!c)return;const r=c.getBoundingClientRect();o.style.top=Math.max(12,Math.min(r.top-8,innerHeight-o.offsetHeight-12))+"px";o.style.bottom="auto"}
/* ---------- панель у значка ---------- */
function skcClose(){const o=document.getElementById("skpop");if(o)o.remove();removeEventListener("pointerdown",skcOut,true)}
function skcOut(e){const o=document.getElementById("skpop");if(o&&!o.contains(e.target)&&!e.target.closest("#skc"))skcClose()}
function skcUntilMorning(now){const d=new Date(now);if(d.getHours()>=4)d.setDate(d.getDate()+1);d.setHours(4,0,0,0);return d.getTime()}
function skcHide(ms){pushUndo();S.smHide=ms;save();skcClose();sknClose();render();note("Значок скрыт до "+skHm(ms)+(dayOf(ms)!==dayOf(NOW())?" утра":"")+". Вернуть — в виджете «Не курю»")}
function skcShowAgain(){pushUndo();S.smHide=0;save();render()}
function skcOpen(){if(document.getElementById("skpop")){skcClose();return}sknClose();const x=skcInfo(NOW());if(!x)return;
  const w=el("div","skpop");w.id="skpop";const h=el("div","sk-host");w.appendChild(h);smTick(h);
  const f=el("div","skpop-f"),now=NOW(),hb=(t,ms)=>{const b=button("skpop-h",t);b.onclick=(e)=>{e.stopPropagation();skcHide(ms)};return b};
  f.append(icoTxt(el("span","skpop-l"),"eyeOff","Скрыть",14),hb("на 1 ч",now+36e5),hb("на 3 ч",now+3*36e5),hb("до утра",skcUntilMorning(now)));
  const pg=button("skpop-p","Программа");pg.title="Открыть программу «Не курю»";pg.onclick=(e)=>{e.stopPropagation();skcClose();progOpen(x.p)};f.appendChild(pg);
  w.appendChild(f);document.body.appendChild(w);skcNear(w);setTimeout(()=>addEventListener("pointerdown",skcOut,true),0)}
addEventListener("keydown",(e)=>{if(e.key==="Escape"&&document.getElementById("skpop")){e.stopPropagation();skcClose()}},true);
/* ---------- карточка у значка: каждая один раз (id из skTell помнит это устройство), между двумя — не меньше 5 минут ---------- */
let SKN_AT=0;
function sknClose(){const o=document.getElementById("skn");if(o){clearTimeout(o._t);o.remove()}}
function sknShow(x){sknClose();const w=el("div","skn");w.id="skn";w.dataset.k=x.k;w.setAttribute("role","status");
  const tx=el("div","skn-tx");tx.append(el("b",null,x.b),el("small",null,x.s));w.appendChild(tx);
  if(x.k==="gum"){const r=el("div","skn-b"),b=button("lv-b main","Взял жвачку");b.onclick=(e)=>{e.stopPropagation();sknClose();const p=smokeOf();if(p)smAct(p,"gum")};r.appendChild(b);w.appendChild(r)}
  const cl=button("skn-x","");cl.innerHTML=ico("close",16);cl.title="Закрыть";cl.setAttribute("aria-label","Закрыть");cl.onclick=(e)=>{e.stopPropagation();sknClose()};
  w.appendChild(cl);document.body.appendChild(w);w._t=setTimeout(sknClose,60000)}
const sknSeen=()=>[...document.querySelectorAll("#view .sk-host")].some((h)=>{const r=h.getBoundingClientRect();return r.height>0&&r.top>=0&&r.bottom<=innerHeight});
function sknCheck(){const p=smokeOf(),now=NOW(),o=document.getElementById("skn");if(o&&o.dataset.k!=="mark"&&sknSeen())sknClose();
  if(!p||p.paused||skcHidden()||SM_C||document.hidden||now-SKN_AT<3e5||S.day&&S.day.phase==="closed"||document.getElementById("skpop"))return;
  let said=[];try{said=JSON.parse(localStorage.getItem(SKC_SAID))||[]}catch{}if(!Array.isArray(said))said=[];
  /* панель и так видна целиком (виджет на «Дне», страница программы) — подсказку про жвачку она уже показывает, карточкой приходят только отметки пути */
  const seen=sknSeen(),x=skTell(smD(p),now).find((y)=>!said.includes(y.id)&&!(seen&&y.k!=="mark"));if(!x)return;
  SKN_AT=now;try{localStorage.setItem(SKC_SAID,JSON.stringify(said.concat(x.id).slice(-40)))}catch{}
  sknShow(x)}
/* SKC_H — было ли скрыто на прошлой секунде: время «скрыть» вышло — перерисовать экран, чтобы и в виджете ушла строка «Значок скрыт» */
let SKC_H=null;
setInterval(()=>{if(!S)return;try{const h=skcHidden();if(SKC_H===true&&!h){SKC_H=h;render();return}SKC_H=h;skcPaint();sknCheck()}catch(e){console.error(e)}},1000);
