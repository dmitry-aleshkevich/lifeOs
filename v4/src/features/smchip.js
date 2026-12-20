/* ---------- 21.12 · «Курение» на любом экране (слово Дмитрия: «визуально, чтоб я понимал, когда курить, когда не курить, прям в LifeOS на любом экране, с возможностью временно скрыть») ----------
   Значок: на Mac — кружок в левой полосе над чатом, в узком окне — слева внизу, на телефоне — полоска над нижним меню (как мини-плеер).
   Состояние — features/smoke-core.js (skNow, skView): кольцо наполняется к следующей сигарете; «можно» — мягкий зелёный, «ждём» — спокойный серый, красного нет.
   Нажатие — та же панель программы (skPaint, те же кнопки, что в виджете) и «Скрыть на 1 ч / 3 ч / до утра».
   Скрыто — S.smHide (мс, до которого): общее для Mac и телефона; окошко на Mac видит его в bot-smoke.hide (INTEGRATION п. 0.13).
   Напоминание — карточка у значка один раз на шаг плана: «Можно курить», «Пора жвачку». Без звука, через минуту сворачивается в значок.
   Замер (до начала плана) — без напоминаний: курить можно всегда, значок показывает, сколько отмечено сегодня. */
const SKC_SAID="lifeos.v4.smsaid";
const skcHidden=()=>!!(S&&+S.smHide>NOW());
const skcMin=(ms)=>{const m=Math.max(1,Math.ceil(ms/6e4));return m<60?m+" мин":Math.floor(m/60)+" ч"+(m%60?" "+String(m%60).padStart(2,"0"):"")};
/* что показать: k — состояние, t — коротко (на кружке), title и sub — полоской на телефоне и в подсказке, ring — доля пути к следующей сигарете */
function skcInfo(now){const p=typeof smokeOf==="function"&&S?smokeOf():null;if(!p||p.paused)return null;
  const d=smD(p),s=skNow(d,now),st=s.st,pl=s.plan,V=skView(d,now,SM_C);let k,t,title,sub="",ring=null;
  if(SM_C){k="crave";t=V.big;title="Хочу курить";sub="обычно отпускает за 5 минут";ring=V.bar}
  else if(s.gumOn){k="chew";t=V.big;title="Жвачка";sub="жуй медленно, без кофе и еды";ring=V.bar}
  else if(s.ask){k="ask";t="?";title=V.mid||"Сколько было сигарет?";sub=(V.title?V.title+" · ":"")+"ответь примерно"}
  else if(s.lapse){k="lapse";t="держись";title="Следующую не курим";sub="чистые дни остаются в счёте"}
  else if(st.k==="m"){k="m";t=String(s.n);title="Замер · "+s.n+" "+skCig(s.n)+" сегодня";sub="кури как обычно, отмечай каждую"}
  else if(st.k===0){const due=s.gumNext&&s.gumNext<=now;k=due?"gum":"zero";t=due?"жвачка":V.big;title=due?"Пора взять жвачку":"Без сигарет · "+V.big;sub=due?"не жди, пока потянет":V.lines[0]||"";ring=due?null:V.bar}
  else if(!s.wake){k="wake";t="утро";title="Доброе утро";sub="нажми «Проснулся» — план пойдёт от этой минуты"}
  else if(!pl||!pl.k){k="done";t="всё";title="План на сегодня выполнен";sub="дальше до утра без сигарет"}
  else if(pl.due&&pl.k==="c"){k="go";t="можно";title="Можно курить";sub=V.lines[0]||""}
  else if(pl.due){k="gum";t="жвачка";title="Пора жвачку";sub=pl.nextC?"сигарета в "+skHm(pl.nextC):""}
  else{const at=pl.nextC||pl.next;k="wait";t=skcMin(at-now);title=(pl.nextC?"Сигарета через ":"Жвачка через ")+t;
    sub=(pl.nextC?"в "+skHm(at):"сигарет на сегодня больше нет")+(pl.k==="g"&&pl.nextC?" · сначала жвачка в "+skHm(pl.next):"");ring=V.bar==null?null:V.bar}
  return{p,k,t,title,sub,ring,step:s.day+":"+(pl?pl.i:"-")+":"+k}}
const SKC_ICO={wait:"ban",done:"ban",zero:"ban",lapse:"ban",wake:"sun",crave:"wind"};
function skcPaint(){if(!document.body)return;let w=document.getElementById("skc");const x=S?skcInfo(NOW()):null,show=!!x&&!skcHidden();
  document.body.classList.toggle("skc-on",show);
  if(!show){if(w)w.remove();skcClose();sknClose();return}
  if(!w){w=document.createElement("button");w.type="button";w.id="skc";w.className="skc";
    w.innerHTML='<span class="skc-r"><svg class="skc-ring" viewBox="0 0 36 36" aria-hidden="true"><circle class="tr" cx="18" cy="18" r="15.5"/><circle class="pr" cx="18" cy="18" r="15.5" pathLength="100"/></svg><i></i></span><span class="skc-tx"><b></b><small></small></span><span class="skc-v"></span>';
    w.onclick=(e)=>{e.stopPropagation();skcOpen()};document.body.appendChild(w)}
  if(w.dataset.k!==x.k){w.dataset.k=x.k;w.querySelector(".skc-r i").innerHTML=ico(SKC_ICO[x.k]||"cig",15)}
  const put=(sel,v)=>{const n=w.querySelector(sel);if(n.textContent!==v)n.textContent=v};put(".skc-tx b",x.title);put(".skc-tx small",x.sub);put(".skc-v",x.t);
  const pr=w.querySelector(".pr"),f=x.ring==null?(x.k==="go"||x.k==="gum"?100:0):Math.round(Math.max(0,Math.min(1,x.ring))*100);if(pr.dataset.f!==String(f)){pr.dataset.f=f;pr.setAttribute("stroke-dasharray",f+" 100")}
  const lab="Курение: "+x.title+(x.sub?" · "+x.sub:"");if(w.title!==lab){w.title=lab;w.setAttribute("aria-label",lab)}skcPlace(w)}
/* Mac (≥1100): кружок сразу под значками левой полосы — внизу полосы живёт меню «Баг / Идея», оно раскрывается вверх */
function skcPlace(w){let t="";if(innerWidth>=1100){const b=[...document.querySelectorAll("#viewSeg button")].filter((x)=>x.offsetParent).pop();if(b)t=Math.round(b.getBoundingClientRect().bottom+18)+"px"}if(w.style.top!==t)w.style.top=t}
/* панель и напоминание на Mac — справа от кружка, по его высоте, не выходя за экран */
function skcNear(o){if(innerWidth<1100)return;const c=document.getElementById("skc");if(!c)return;const r=c.getBoundingClientRect();o.style.top=Math.max(12,Math.min(r.top-8,innerHeight-o.offsetHeight-12))+"px";o.style.bottom="auto"}
/* ---------- панель у значка ---------- */
function skcClose(){const o=document.getElementById("skpop");if(o)o.remove();removeEventListener("pointerdown",skcOut,true)}
function skcOut(e){const o=document.getElementById("skpop");if(o&&!o.contains(e.target)&&!e.target.closest("#skc"))skcClose()}
function skcUntilMorning(now){const d=new Date(now);if(d.getHours()>=4)d.setDate(d.getDate()+1);d.setHours(4,0,0,0);return d.getTime()}
function skcHide(ms){pushUndo();S.smHide=ms;save();skcClose();sknClose();render();note("Значок курения скрыт до "+skHm(ms)+(dayOf(ms)!==dayOf(NOW())?" утра":"")+". Вернуть — в виджете «Курение»")}
function skcShowAgain(){pushUndo();S.smHide=0;save();render()}
function skcOpen(){if(document.getElementById("skpop")){skcClose();return}sknClose();const x=skcInfo(NOW());if(!x)return;
  const w=el("div","skpop");w.id="skpop";const h=el("div","sk-host");w.appendChild(h);smTick(h);
  const f=el("div","skpop-f"),now=NOW(),hb=(t,ms)=>{const b=button("skpop-h",t);b.onclick=(e)=>{e.stopPropagation();skcHide(ms)};return b};
  f.append(icoTxt(el("span","skpop-l"),"eyeOff","Скрыть",14),hb("на 1 ч",now+36e5),hb("на 3 ч",now+3*36e5),hb("до утра",skcUntilMorning(now)));
  const pg=button("skpop-p","Программа");pg.title="Открыть программу «Бросить курить»";pg.onclick=(e)=>{e.stopPropagation();skcClose();progOpen(x.p)};f.appendChild(pg);
  w.appendChild(f);document.body.appendChild(w);skcNear(w);setTimeout(()=>addEventListener("pointerdown",skcOut,true),0)}
addEventListener("keydown",(e)=>{if(e.key==="Escape"&&document.getElementById("skpop")){e.stopPropagation();skcClose()}},true);
/* ---------- напоминание: один раз на шаг плана ---------- */
function sknClose(){const o=document.getElementById("skn");if(o){clearTimeout(o._t);o.remove()}}
function sknShow(x){sknClose();const w=el("div","skn");w.id="skn";w.dataset.k=x.k;w.setAttribute("role","status");
  const tx=el("div","skn-tx");tx.append(el("b",null,x.title),el("small",null,x.sub));w.appendChild(tx);
  const r=el("div","skn-b"),B=(t,k,main)=>{const b=button("lv-b"+(main?" main":""),t);b.onclick=(e)=>{e.stopPropagation();sknClose();smAct(x.p,k)};r.appendChild(b)};
  if(x.k==="go"){B("Покурил","smoke",1);B("Пропущу","skip")}else{B("Взял жвачку","gum",1);B("Пропущу","skip")}
  const cl=button("skn-x","");cl.innerHTML=ico("close",16);cl.title="Закрыть";cl.setAttribute("aria-label","Закрыть");cl.onclick=(e)=>{e.stopPropagation();sknClose()};
  w.append(r,cl);document.body.appendChild(w);skcNear(w);w._t=setTimeout(sknClose,60000)}
function sknCheck(){const x=skcInfo(NOW());if(!x||skcHidden()||!(x.k==="go"||x.k==="gum"))return;
  let said="";try{said=localStorage.getItem(SKC_SAID)||""}catch{}if(said===x.step)return;try{localStorage.setItem(SKC_SAID,x.step)}catch{}
  if(document.getElementById("skpop"))return;
  /* панель курения и так видна целиком (виджет на «Дне», страница программы) — карточка не нужна, кружок и так зелёный */
  const v=[...document.querySelectorAll("#view .sk-host")].some((h)=>{const r=h.getBoundingClientRect();return r.height>0&&r.top>=0&&r.bottom<=innerHeight});
  if(!v)sknShow(x)}
/* SKC_H — было ли скрыто на прошлой секунде: время «скрыть» вышло — перерисовать экран, чтобы и в виджете ушла строка «Значок скрыт» */
let SKC_H=null;
setInterval(()=>{if(!S)return;try{const h=skcHidden();if(SKC_H===true&&!h){SKC_H=h;render();return}SKC_H=h;skcPaint();sknCheck()}catch(e){console.error(e)}},1000);
