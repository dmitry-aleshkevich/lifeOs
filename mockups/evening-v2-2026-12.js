/* Макет «Вечер и утро сценарно» поверх нынешнего вечера (OPEN п. 51, круг «Завтра» — п. 50), 11.12.2026.
   Не код приложения: скрипт подставляется в настоящую сборку v4/build.html с демо-данными и рисует новые экраны
   её же стилями и иконками. Картинки: mockups/evening-v2-1…4.png. Перерисовать:
   ~/.venvs/lifeos/bin/python mockups/evening-v2-shoot.py */
(function(){
const H=(h,m=0)=>h*60+m,f=(n)=>(+n).toFixed(2);
const I=(n,s)=>ico(n,s||16);
const css=`
.mk-ov{position:fixed;inset:0;z-index:60;background:var(--bg);color:var(--ink);overflow:hidden;padding:26px 34px 22px;display:flex;flex-direction:column;gap:16px;font-size:14px}
.mk-top{display:flex;align-items:center;gap:20px}
.mk-ttl h2{margin:0;font-size:24px;display:flex;align-items:center;gap:10px}.mk-ttl h2 .ico{color:#B9A3FF}
.mk-ttl small{display:block;color:var(--muted);font-size:13px;margin-top:3px}
.mk-steps{display:flex;align-items:center;margin:0 auto}
.mk-st{display:flex;align-items:center;gap:8px;color:var(--muted);font-weight:700;font-size:14px}
.mk-st i{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:var(--surface-3);font-style:normal;font-size:13px}
.mk-st.on{color:var(--ink)}.mk-st.on i{background:#B9A3FF;color:#14101f}
.mk-st+.mk-st::before{content:"";width:26px;height:1.5px;background:var(--line);margin:0 8px}
.mk-hb{display:flex;align-items:center;gap:8px}
.mk-pill{border:1.5px solid var(--line);border-radius:999px;padding:6px 12px;font-weight:800;font-size:12.5px;color:var(--muted);display:inline-flex;align-items:center;gap:6px}
.mk-today{display:flex;align-items:center;gap:18px;color:var(--muted);font-size:13px;border-top:1px solid var(--line);border-bottom:1px solid var(--line);padding:10px 2px}
.mk-today b{color:var(--ink);font-weight:800}.mk-today .icl,.mk-num{display:inline-flex;align-items:center;gap:6px}
.mk-today .sp{margin-left:auto}
.mk-cols{display:grid;grid-template-columns:1fr 1.1fr 392px;gap:22px;flex:1;min-height:0}
.mk-col{display:flex;flex-direction:column;gap:8px;min-height:0}
.mk-lab{font-size:11.5px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);font-weight:800;margin:2px 0 4px}
.mk-gh{display:flex;justify-content:space-between;font-weight:800;font-size:13px;color:#c9cfcd;margin:8px 2px 2px}
.mk-gh span{color:var(--muted)}
.mk-c{display:flex;align-items:center;gap:10px;background:var(--surface);border-radius:14px;padding:9px 10px 9px 12px;position:relative;min-height:52px}
.mk-c::before{content:"";width:3px;align-self:stretch;border-radius:3px;background:var(--done);flex:none}
.mk-c.w::before{background:var(--work)}
.mk-c .tx{flex:1;min-width:0}.mk-c b{display:block;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mk-c small{display:block;color:var(--muted);font-size:12.5px;margin-top:2px}.mk-c small em{font-style:normal;color:var(--accent)}
.mk-c.dim{opacity:.55}.mk-c.hov{box-shadow:0 0 0 1.5px #ffffff22;background:var(--surface-3)}
.mk-acts{display:flex;gap:6px}
.mk-ib{width:32px;height:32px;border-radius:10px;display:grid;place-items:center;background:#ffffff10;color:var(--ink)}
.mk-ib.st{color:var(--accent)}.mk-ib.imp{color:var(--accent)}
.mk-tag{font-size:12px;font-weight:800;color:var(--muted);display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:999px;background:#ffffff0c;white-space:nowrap}
.mk-tag.st{color:var(--accent);background:color-mix(in srgb,var(--accent) 14%,transparent)}
.mk-more{border:1.5px dashed #ffffff1c;border-radius:14px;padding:11px 14px;color:var(--muted);font-size:13px;display:flex;align-items:center;gap:8px}
.mk-in{display:flex;align-items:center;gap:10px;background:var(--surface);border-radius:16px;padding:0 8px 0 16px;height:50px;color:var(--muted);font-size:14.5px}
.mk-in .sp{margin-left:auto}.mk-mic{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:var(--surface-3);color:var(--ink)}
.mk .pk{margin:0;gap:10px}.mk .pk-row{grid-template-columns:1fr}.mk .pk-slot{min-height:50px}
.mk .pk-slot .mk-t,.mk-t{margin-left:auto;color:var(--muted);font-size:12.5px;font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums}
.mk .pk-slot .pk-nm small{display:block;color:var(--muted);font-weight:600;font-size:12px;margin-top:1px}
.mk-tim{font-weight:800;font-size:12.5px;background:#ffffff10;border-radius:8px;padding:4px 8px;font-variant-numeric:tabular-nums;color:var(--ink)}
.mk-tim.no{background:none;color:var(--muted);font-weight:700}
.mk-sum{display:flex;align-items:center;gap:8px;background:color-mix(in srgb,var(--done) 9%,transparent);border-radius:14px;padding:11px 14px;color:#c9cfcd;font-size:13px}
.mk-sum b{color:var(--ink)}.mk-sum .ok{color:var(--done);font-weight:800;display:inline-flex;align-items:center;gap:5px}
.mk-dialw{background:var(--surface-2);border:1px solid var(--line);border-radius:28px;padding:16px 18px;display:flex;flex-direction:column;gap:6px}
.mk-tg{display:flex;gap:8px}.mk-seg{display:flex;background:#ffffff0a;border-radius:999px;padding:3px}
.mk-seg span{padding:5px 12px;border-radius:999px;font-weight:800;font-size:12.5px;color:var(--muted);display:grid;place-items:center}
.mk-seg span.on{background:var(--ink);color:#111}
.mk-dial{display:grid;place-items:center;margin:-4px 0 -6px}
.mk-row{display:flex;align-items:center;gap:10px;padding:8px 6px;border-radius:12px;font-size:14px}
.mk-row .ico{color:#e8c547}.mk-row.sl .ico{color:#9aa3c7}.mk-row b{margin-left:auto;font-weight:800;display:inline-flex;align-items:center;gap:6px}
.mk-row b .ico{color:var(--muted)}
.mk-row.btn{background:#ffffff0c;font-weight:800;justify-content:center}.mk-row.btn .ico{color:var(--ink)}
.mk-dst{display:flex;justify-content:space-between;border-top:1px solid var(--line);padding:10px 4px 0;margin-top:4px}
.mk-dst div{display:flex;flex-direction:column;font-size:12px;color:var(--muted)}.mk-dst b{font-size:18px;color:var(--ink)}.mk-dst .ok b{color:var(--done)}
.mk-bot{display:flex;align-items:center;gap:14px;border-top:1px solid var(--line);padding-top:14px}
.mk-bot .h{color:var(--muted);font-size:13px;display:inline-flex;align-items:center;gap:8px}
.mk-go{margin-left:auto;display:inline-flex;align-items:center;gap:10px;background:#B9A3FF;color:#14101f;border-radius:999px;padding:12px 22px;font-weight:800;font-size:15px}
.mk-go kbd{font:inherit;font-size:12px;background:#14101f22;border-radius:6px;padding:2px 7px}
.mk-go.gh{background:#ffffff10;color:var(--ink)}
/* шаги 2–5 */
.mk-board{display:grid;grid-template-columns:1fr 1fr;gap:20px;flex:1;min-height:0}
.mk-pn{background:var(--surface-2);border:1px solid var(--line);border-radius:28px;padding:18px 20px;display:flex;flex-direction:column;gap:10px;min-height:0}
.mk-ph{display:flex;align-items:center;gap:10px}.mk-ph h3{margin:0;font-size:18px}.mk-ph i{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:#B9A3FF;color:#14101f;font-style:normal;font-weight:800;font-size:13px}
.mk-ph small{margin-left:auto;color:var(--muted);font-size:12.5px}
.mk-box{background:var(--surface);border-radius:16px;padding:12px 14px;display:flex;align-items:center;gap:12px}
.mk-box .tx{flex:1;min-width:0}.mk-box .tx small{display:block;color:var(--muted);font-size:12px}.mk-box .tx b{font-size:14.5px}
.mk-cnt{display:flex;align-items:center;gap:10px}.mk-cnt span{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:var(--surface-3);font-weight:800;font-size:18px}
.mk-cnt b{font-size:34px;min-width:34px;text-align:center;font-variant-numeric:tabular-nums}
.mk-chk{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}
.mk-chk span{font-size:12px;font-weight:800;padding:3px 9px;border-radius:999px;display:inline-flex;align-items:center;gap:4px}
.mk-chk .ok{background:color-mix(in srgb,var(--done) 14%,transparent);color:var(--done)}
.mk-chk .bad{background:#ff8f8618;color:#ff8f86}.mk-chk .wait{background:#ffffff0c;color:var(--muted)}
.mk-yn{display:flex;gap:6px}.mk-yn span{padding:7px 12px;border-radius:999px;font-weight:800;font-size:12.5px;background:#ffffff10;display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
.mk-yn span.on{background:color-mix(in srgb,var(--done) 16%,transparent);color:var(--done);box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--done) 45%,transparent)}
.mk-hab{display:flex;align-items:center;gap:8px;background:var(--surface);border-radius:14px;padding:7px 8px 7px 14px;font-weight:700}
.mk-hab .sp{margin-left:auto;display:flex;gap:6px}
.mk-q{display:flex;gap:12px;background:var(--surface);border-radius:16px;padding:13px 14px}
.mk-q>.ico{flex:none;color:#B9A3FF;margin-top:2px}.mk-q .tx{flex:1}.mk-q p{margin:0 0 9px;font-weight:700;line-height:1.4}
.mk-q .fld{display:flex;align-items:center;background:var(--bg);border-radius:12px;padding:0 6px 0 12px;height:42px;font-weight:600}.mk-q .fld .mk-mic{margin-left:auto;width:30px;height:30px}
.mk-q .hint{color:var(--muted);font-size:12px;margin-top:6px}
.mk-pf{margin-top:auto;display:flex;align-items:center;gap:10px;padding-top:6px}.mk-pf .h{color:var(--muted);font-size:12.5px}
.mk-pf .mk-go{padding:9px 18px;font-size:14px}
.mk-fin{display:flex;align-items:center;gap:10px;background:#ff8f8612;border-radius:16px;padding:12px 14px}.mk-fin .dot{width:9px;height:9px;border-radius:50%;background:#ff8f86}
.mk-fin small{display:block;color:var(--muted);font-size:12px}
.mk-li{display:flex;align-items:center;gap:10px;background:var(--surface);border-radius:12px;padding:9px 12px;font-size:14px}.mk-li b{margin-left:auto;font-variant-numeric:tabular-nums}
.mk-note{color:var(--muted);font-size:12px;border-top:1px dashed #ffffff1c;padding-top:8px}
.mk-card{background:linear-gradient(135deg,#231d36,#181b1b 70%);border:1px solid #B9A3FF40;border-radius:20px;padding:14px 18px;display:flex;flex-direction:column;gap:8px}
.mk-card .t{display:flex;align-items:center;font-weight:800;font-size:15px}.mk-card .t span{margin-left:auto;color:var(--accent);display:inline-flex;align-items:center;gap:5px;font-size:13.5px}
.mk-card .n{display:grid;grid-template-columns:repeat(4,1fr)}.mk-card .n b{font-size:24px;font-variant-numeric:tabular-nums}.mk-card .n small{display:flex;align-items:center;gap:4px;color:var(--muted);font-size:12px}
.mk-card .b{color:#d9d2ff;font-size:13px;display:flex;align-items:center;gap:6px}
.mk-tm{background:#ffffff08;border-radius:14px;padding:10px 14px;font-size:13px;line-height:1.5;color:#c9cfcd}.mk-tm b{color:var(--ink)}
.mk-rt{display:flex;align-items:center;gap:10px;background:var(--surface);border-radius:12px;padding:7px 12px;font-size:14px}.mk-rt i{width:18px;height:18px;border-radius:50%;border:1.8px solid #ffffff40}.mk-rt span{margin-left:auto;color:var(--muted);font-size:12.5px}
/* Главная: сообщение бота */
.mk-tgm{position:fixed;right:28px;bottom:26px;width:330px;z-index:70;display:flex;flex-direction:column;gap:8px}
.mk-tgl{font-size:11.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);font-weight:800;display:flex;align-items:center;gap:6px}
.mk-bub{background:#1d2733;border-radius:18px 18px 18px 6px;padding:12px 14px;box-shadow:0 14px 40px #0009;border:1px solid #ffffff12}
.mk-bub .who{color:#6fb3f2;font-weight:800;font-size:13px;margin-bottom:4px}.mk-bub p{margin:0;line-height:1.45;font-size:14px}
.mk-bub .tm{float:right;color:#8aa0b5;font-size:11.5px;margin:6px 0 0 10px}
.mk-kb{display:block;text-align:center;background:#2b3a4b;border-radius:10px;padding:9px;font-weight:700;margin-top:10px;color:#cfe6ff}
.mk-bub.late{background:#161b20;border-style:dashed;box-shadow:none;opacity:.85}.mk-bub.late p{color:#9fb0c0;font-size:13px}
/* утро */
.mk-badge{display:inline-flex;align-items:center;gap:5px;background:#B9A3FF24;color:#cbbcff;font-weight:800;font-size:12px;border-radius:999px;padding:3px 10px;margin-left:8px;vertical-align:middle}
.mk-memo{display:flex;align-items:center;gap:10px;background:#B9A3FF12;border:1px solid #B9A3FF30;border-radius:16px;padding:11px 14px;color:#d9d2ff;font-size:13.5px;margin:-4px 0 14px}
`;
function style(){if(document.getElementById("mkcss"))return;const s=document.createElement("style");s.id="mkcss";s.textContent=css;document.head.appendChild(s)}

/* ---------- круг «Завтра» (как в mockups/day-dial-final: выбор Дмитрия по п. 50) ---------- */
const pt=(C,r,a)=>{a*=Math.PI/180;return[C+r*Math.cos(a),C+r*Math.sin(a)]};
function arcD(C,r,a0,a1){while(a1<=a0)a1+=360;const L=a1-a0>180?1:0,[x0,y0]=pt(C,r,a0),[x1,y1]=pt(C,r,a1);return`M${f(x0)} ${f(y0)}A${r} ${r} 0 ${L} 1 ${f(x1)} ${f(y1)}`}
const tx=(x,y,s,o={})=>`<text x="${f(x)}" y="${f(y)}" text-anchor="${o.a||"middle"}" font-size="${o.fs||11.5}" font-weight="${o.w||600}" fill="${o.c||"#8f9896"}" font-family="-apple-system,system-ui,sans-serif">${s}</text>`;
const icg=(n,x,y,s,col,fill)=>`<g transform="translate(${f(x-s/2)} ${f(y-s/2)}) scale(${s/24})" color="${col}" fill="${fill||"none"}" stroke="${fill?"none":col}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${ICO[n]}</g>`;
const COL={wk:"#4C8DF0",dl:"#6FD49B",sc:"#e8c547"};
function dialTomorrow(W){const C=W/2,R=W*.37,SW=22,IW=15,A=(m)=>m/1440*360-90,g=.6;
  const arc=(a,b,w,attr)=>`<path d="${arcD(C,R,A(a)+g,A(b)-g)}" fill="none" stroke-width="${w}" ${attr}/>`;
  let h=`<defs><pattern id="mkhz" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#9aa3c7" opacity=".05"/><rect width="1.5" height="6" fill="#9aa3c7" opacity=".3"/></pattern></defs>`;
  h+=`<circle cx="${C}" cy="${C}" r="${R}" fill="none" stroke="#ffffff0b" stroke-width="${SW}"/>`;
  h+=arc(H(2),H(10),SW,`stroke="url(#mkhz)"`);
  [[H(10),H(10,45),"sc",1],[H(10,45),H(12,45),"wk",0,1],[H(13),H(13,30),"wk"],[H(13,30),H(13,45),"dl"],[H(17),H(17,20),"dl"],[H(1),H(2),"sc",1]]
    .forEach(([a,b,c,full,star])=>{h+=arc(a,b,full?SW:IW,`stroke="${COL[c]}"`);if(star){const[sx,sy]=pt(C,R,(A(a)+A(b))/2);h+=icg("starF",sx,sy,11,"#101212","#101212")}});
  /* Цветокор без времени — пунктир там, куда его поставит «Собрать день» */
  h+=`<path d="${arcD(C,R,A(H(14,15))+g,A(H(16,15))-g)}" fill="none" stroke="#4C8DF0" stroke-width="${IW}" opacity=".18"/>`;
  for(let k=0;k<24;k++){const a=A(k*60),big=k%3==0,r1=R+SW/2+3,[x1,y1]=pt(C,r1,a),[x2,y2]=pt(C,r1+(big?6:3),a);
    h+=`<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${big?"#ffffff33":"#ffffff1c"}" stroke-width="1.2"/>`;
    if(k%6==0){const[x,y]=pt(C,R+SW/2+19,a);h+=tx(x,y+4,String(k).padStart(2,"0"),{c:"#c9cfcd",w:650})}}
  [[H(2),"moon"],[H(10),"sun"]].forEach(([m,ic])=>{const[x,y]=pt(C,R,A(m));h+=`<circle cx="${f(x)}" cy="${f(y)}" r="14" fill="#262b2b" stroke="#181b1b" stroke-width="3.5"/>`+icg(ic,x,y,14,"#e8c547")});
  h+=tx(C,C-38,"ВТОРНИК, 15",{fs:11,w:800,c:"#8f9896"})+icg("starF",C,C-14,20,"#F0703C","#F0703C")
    +tx(C,C+16,"Монтаж АПК:",{fs:17,w:800,c:"#f1f4f3"})+tx(C,C+37,"чистовой",{fs:17,w:800,c:"#f1f4f3"})+tx(C,C+58,"10:45 · 2 ч",{fs:12.5,w:700,c:"#c9cfcd"});
  return`<svg viewBox="0 0 ${W} ${W}" width="${W}" height="${W}">${h}</svg>`}

/* ---------- общие куски ---------- */
const steps=(on)=>`<div class="mk-steps">${["Завтра","Отметить","Агент","Финансы","Итог"].map((s,i)=>`<span class="mk-st${i===on?" on":""}"><i>${i+1}</i>${s}</span>`).join("")}</div>`;
const head=(on)=>`<div class="mk-top"><div class="mk-ttl"><h2>${I("moon",24)}Закрыть день</h2><small>понедельник, 14 декабря · 22:10</small></div>${steps(on)}
  <div class="mk-hb"><span class="mk-pill">${I("clock",14)}≈ 7 мин</span><button class="chipb icob" title="Все дела">${I("list",17)}</button><button class="chipb icob" title="Пауза: вечер сохранится">${I("pause",17)}</button></div></div>`;
const todayRow=`<div class="mk-today">Сегодня:<span class="mk-num">${I("starF",14)}<b>2/3</b></span><span class="mk-num">${I("work",15)}<b>4 ч 20</b></span><span class="mk-num">${I("habits",15)}<b>5/7</b></span><span class="mk-num">${I("cig",15)}<b>8/10</b></span><span class="sp">итог дня — на последнем шаге</span></div>`;
const cand=(nm,meta,w,right,cls)=>`<div class="mk-c${w?" w":""}${cls?" "+cls:""}"><div class="tx"><b>${nm}</b><small>${meta}</small></div>${right||""}</div>`;
const tag=(t,ic,st)=>`<span class="mk-tag${st?" st":""}">${ic?I(ic,13):""}${t}</span>`;
const acts=`<div class="mk-acts"><span class="mk-ib st" title="Главное">${I("starF",16)}</span><span class="mk-ib imp" title="Важное">${I("imp",16)}</span><span class="mk-ib" title="На завтра">${I("next",16)}</span><span class="mk-ib" title="Не завтра">${I("close",16)}</span></div>`;
const plus=`<span class="mk-ib" title="Взять на завтра">${I("plus",16)}</span>`;

function step1(){return`<div class="mk-ov mk">${head(0)}${todayRow}
 <div class="mk-cols">
  <div class="mk-col"><div class="mk-lab">Собрано за тебя</div>
   <div class="mk-gh">Не успел сегодня<span>3</span></div>
   ${cand("Сценарий ролика","Работа · 1 ч · <em>переносишь 3-й день</em>",1,acts,"hov")}
   ${cand("Оплатить аренду","Дела · 10 мин · срок завтра",0,tag("важное","imp"),"dim")}
   ${cand("Цветокор","Работа · Eronika · 2 ч",1,tag("завтра","next"),"dim")}
   <div class="mk-gh">Срок и дата<span>3</span></div>
   ${cand("Монтаж АПК: чистовой","Работа · 2 ч · дедлайн 18.12",1,tag("главное","starF",1),"dim")}
   ${cand("Созвон Eronika","завтра в 13:00 · 30 мин",1,tag("завтра","next"),"dim")}
   ${cand("Забрать посылку","Дела · 20 мин · на завтра",0,tag("завтра","next"),"dim")}
   <div class="mk-gh">Агент предлагает<span>2</span></div>
   ${cand("Wedding: напомнить подрядчику","5 мин · «Жду» уже 4 дня",1,plus)}
   ${cand("Зал","1 ч 30 · не был 4 дня",0,plus)}
   <div class="mk-more">${I("list",15)}Ещё 14 в «Делах» и «Работе» — поиск</div>
  </div>
  <div class="mk-col"><div class="mk-lab">Завтра · вторник, 15 декабря</div>
   <div class="mk-in">${I("plus",17)}Что ещё завтра? Скажи или напиши — агент разложит<span class="sp mk-mic">${I("mic",17)}</span></div>
   <section class="pk"><div class="pk-top"><h4>Тройка завтра</h4></div>
    <div class="pk-row">
     <button class="pk-slot star"><span class="pk-ic">★</span><span class="pk-nm">Монтаж АПК: чистовой<small>Работа · 2 ч</small></span><span class="mk-t">10:45</span></button>
     <button class="pk-slot"><span class="pk-ic">◆</span><span class="pk-nm">Оплатить аренду<small>Дела · 10 мин · срок завтра</small></span><span class="mk-t">13:30</span></button>
     <button class="pk-slot empty"><span class="pk-ic">${I("imp",14)}</span><span class="pk-nm">важное — нажми ◆ у задачи слева</span></button>
    </div></section>
   <div class="mk-gh">Остальное<span>3</span></div>
   ${cand("Созвон Eronika","Работа · 30 мин · время стоит",1,`<span class="mk-tim">13:00</span>`)}
   ${cand("Цветокор","Работа · 2 ч",1,`<span class="mk-tim no">без времени</span>`)}
   ${cand("Забрать посылку","Дела · 20 мин",0,`<span class="mk-tim">17:00</span>`)}
   <div class="mk-sum">Дел на <b>5 ч</b> · запас <b>9 ч 15</b><span class="ok" style="margin-left:auto">${I("check",15)}влезает</span></div>
  </div>
  <div class="mk-col"><div class="mk-dialw">
   <div class="mk-tg"><div class="mk-seg"><span class="on">${I("clock",15)}</span><span>${I("sun",15)}</span></div><div class="mk-seg"><span>Сегодня</span><span class="on">Завтра</span></div></div>
   <div class="mk-dial">${dialTomorrow(330)}</div>
   <div class="mk-row sl">${I("moon",17)}Сон<b>02:00–10:00 ${I("edit",14)}</b></div>
   <div class="mk-row">${I("sun",17)}Утро<b>Дом · 45 ${I("next",13)}</b></div>
   <div class="mk-row">${I("moon",17)}Вечер<b>01:00 · 60 ${I("next",13)}</b></div>
   <div class="mk-row btn">${I("auto",16)}Собрать день · Цветокор → 14:15</div>
   <div class="mk-dst"><div><b>11 ч 15</b>окна</div><div><b>2 ч</b>без времени</div><div class="ok"><b>9 ч 15</b>запас</div></div>
  </div></div>
 </div>
 <div class="mk-bot"><span class="h">${I("pause",15)}Пауза — вечер сохранится, плашка вернёт сюда</span><span class="mk-go">Дальше: отметить день ${I("next",16)}<kbd>Enter</kbd></span></div>
</div>`}

function board(){return`<div class="mk-ov mk"><div class="mk-board">
 <div class="mk-pn"><div class="mk-ph"><i>2</i><h3>Отметить день</h3><small>подставлено из бота и таймеров — проверь</small></div>
  <div class="mk-box"><div class="mk-cnt"><span>−</span><b>8</b><span>+</span></div><div class="tx"><b class="mk-num">${I("cig",16)}Сигарет сегодня</b><small>потолок 10 · из бота 7, одну добавил сам</small>
   <div class="mk-chk"><span class="ok">${I("check",12)}до завтрака</span><span class="bad">${I("close",12)}перед залом</span><span class="wait">перед сном — впереди</span></div></div></div>
  <div class="mk-box"><span style="color:#6FD49B">${I("spark",18)}</span><div class="tx"><small>Крутое сегодня</small><b>«Закончить черновой монтаж»</b></div><div class="mk-yn"><span class="on">${I("check",13)}Сделал</span><span>Нет</span></div></div>
  <div class="mk-box"><span style="color:#ff8f86">${I("ban",18)}</span><div class="tx"><small>Тупое сегодня</small><b>«Залипать в шортсы»</b></div><div class="mk-yn"><span class="on">${I("check",13)}Удержался</span><span>Сорвался</span></div></div>
  <div class="mk-gh">Привычки без ответа<span>3</span></div>
  ${["Чтение 20 мин","Растяжка","Креатин"].map((n)=>`<div class="mk-hab">${n}<span class="sp"><span class="mk-ib" title="Сделал">${I("check",15)}</span><span class="mk-ib" title="Нет">${I("close",15)}</span><span class="mk-ib" title="Не считать">${I("minusC",15)}</span></span></div>`).join("")}
  <div class="mk-pf"><span class="h">Enter — всё верно</span><span class="mk-go" style="margin-left:auto">Дальше ${I("next",15)}</span></div></div>
 <div class="mk-pn"><div class="mk-ph"><i>3</i><h3>Агент спрашивает</h3><small>2–3 вопроса, если есть повод · можно пропустить</small></div>
  <div class="mk-q">${I("spark",18)}<div class="tx"><p>«Сценарий ролика» переносишь третий день. Взять на завтра первый шаг — «набросать структуру», 25 минут — в важное?</p><div class="mk-yn"><span class="on">${I("imp",13)}Да, в важное</span><span>Убрать из планов</span><span>Оставить</span></div></div></div>
  <div class="mk-q">${I("spark",18)}<div class="tx"><p>Ложишься на 40 минут позже плана четыре дня подряд. Держим 02:00 или честно ставим 02:30?</p><div class="mk-yn"><span class="on">Держим 02:00</span><span>Ставлю 02:30</span></div></div></div>
  <div class="mk-q">${I("spark",18)}<div class="tx"><p>Что сегодня было лучшим?</p><div class="fld">закончил черновой монтаж за один заход<span class="mk-mic">${I("mic",15)}</span></div><div class="hint">записка встретит тебя утром</div></div></div>
  <div class="mk-pf"><span class="h">ответы сразу меняют завтра</span><span class="mk-go gh" style="margin-left:auto">Пропустить</span><span class="mk-go" style="margin-left:0">Дальше ${I("next",15)}</span></div></div>
 <div class="mk-pn"><div class="mk-ph"><i>4</i><h3>Финансы</h3><small>шаг есть, только если замера за день нет</small></div>
  <div class="mk-fin"><span class="dot"></span><div><b>Сегодня замера ещё нет</b><small>последний — вчера в 23:04</small></div><span class="mk-go" style="padding:9px 16px;font-size:13.5px">${I("wallet",15)}Сделать замер</span></div>
  <div class="mk-gh">Завтра по плану</div>
  <div class="mk-li">Аренда<b>12 000 000 ₫</b>${tag("в тройке","imp",1)}</div>
  <div class="mk-li">Spotify<b>59 000 ₫</b>${tag("подписка")}</div>
  <div class="mk-gh">Декабрь</div>
  <div class="mk-li">потрачено из плана месяца<b>62 %</b></div>
  <div class="mk-note">Кнопка открывает замер Finance. Остатки принимает чат Finance — здесь только статус.</div>
  <div class="mk-pf"><span class="mk-go gh" style="margin-left:auto">Пропустить</span><span class="mk-go" style="margin-left:0">Дальше ${I("next",15)}</span></div></div>
 <div class="mk-pn"><div class="mk-ph"><i>5</i><h3>Итог</h3><small>награда и завтра одним взглядом</small></div>
  <div class="mk-card"><div class="t">Понедельник, 14 декабря<span>${I("flame",15)}5 вечеров подряд</span></div>
   <div class="n"><div><b>2/3</b><small>${I("starF",12)}тройка</small></div><div><b>4 ч 20</b><small>${I("work",12)}работа</small></div><div><b>5/7</b><small>${I("habits",12)}привычки</small></div><div><b>8/10</b><small>${I("cig",12)}сигарет</small></div></div>
   <div class="b">${I("spark",14)}Лучшее: закончил черновой монтаж за один заход</div></div>
  <div class="mk-tm"><b>Завтра:</b> подъём 10:00 · утро «Дом», 45 мин · ★ монтаж АПК в 10:45 · ◆ аренда, структура сценария</div>
  <div class="mk-gh">Вечерняя рутина с 01:00 — бот напомнит<span>33 мин</span></div>
  ${[["Душ",10],["Зубы",3],["Чтение",20]].map(([n,m])=>`<div class="mk-rt"><i></i>${n}<span>${m} мин</span></div>`).join("")}
  <div class="mk-pf"><span class="h">последняя галочка рутины — «лёг»</span><span class="mk-go" style="margin-left:auto">${I("moon",16)}Закрыть день</span></div></div>
</div></div>`}

/* ---------- демо-данные ---------- */
function seed(){try{dayRoll()}catch(e){}S.tasks=[];let i=0;
  const mk=(n,m,o)=>{const t=task({name:n,min:m},Object.assign({type:"дела",where:"today",ord:i++},o));S.tasks.push(t);return t};
  [["Стакан воды",0],["Зубы",3],["Лицо в лёд",2],["Зарядка",15],["Душ",10],["Позавтракать",15]].forEach(([n,m])=>mk(n,m,{routine:"morning"}));
  [["Душ",10],["Зубы",3],["Чтение",20]].forEach(([n,m])=>mk(n,m,{routine:"evening"}));
  const a=mk("Монтаж АПК: черновой",120,{type:"работа"});a.done=true;a.doneAt=NOW()-3*36e5;a.spent=110*6e4;
  const b=mk("Оплатить аренду",10,{});const c=mk("Сценарий ролика",60,{type:"работа"});
  const f2=mk("Созвон Eronika",30,{type:"работа"});f2.done=true;f2.doneAt=NOW()-5*36e5;
  const day=dayISO();a.pick={day,star:1,at:1};c.pick={day,at:2};b.pick={day,at:3};
  S.morningOnly=true;S.day.phase="day";S.day.evening=false;UI.view="home";save();render()}
function hideNoise(){const s=document.getElementById("smq");if(s)s.style.display="none"}

/* 1 — Главная в 22:10: та же плашка вечера, теперь на всех экранах и с одной кнопкой «Закрыть день»; бот зовёт одним сообщением */
function shotHome(){style();UI.view="tasks";render();paintDnb();const w=document.getElementById("dnb");UI.view="home";render();
  w.hidden=false;const v=document.getElementById("view");v.parentNode.insertBefore(w,v);
  w.classList.remove("thin","t-calm","t-warm","t-hot","t-go");w.classList.add("t-note","tn");
  w.querySelector(".re .ds").textContent="Завтра ещё не решено · 7 минут: завтра, отметки, итог";
  let g=w.querySelector("#evb");if(!g){g=button("evb dgo");g.id="evb";w.querySelector(".re").appendChild(g)}g.classList.add("icl");g.innerHTML=ico("moon",15)+"<span>Закрыть день</span>";
  hideNoise();const tg=document.createElement("div");tg.className="mk-tgm";
  tg.innerHTML=`<div class="mk-tgl">${I("chat",13)}Telegram · бот LifeOS</div>
   <div class="mk-bub"><div class="who">LifeOS</div><p>🌙 Закрываем день? 7 минут: завтра, отметки, итог.</p><span class="mk-kb">Открыть вечер ↗</span><span class="tm">22:00</span><div style="clear:both"></div></div>
   <div class="mk-bub late"><p>23:30 — только если день не закрыт: свои вопросы (крутое и тупое, сигареты, привычки) одним сообщением.</p></div>`;
  document.body.appendChild(tg);window.paintDnb=()=>{}}
function shotStep1(){style();hideNoise();document.querySelectorAll(".mk-tgm,.mk-ov").forEach((x)=>x.remove());const o=document.createElement("div");o.innerHTML=step1();document.body.appendChild(o.firstElementChild)}
function shotBoard(){style();hideNoise();document.querySelectorAll(".mk-tgm,.mk-ov").forEach((x)=>x.remove());const o=document.createElement("div");o.innerHTML=board();document.body.appendChild(o.firstElementChild)}
/* 4 — утро: настоящий экран утра; тройка и версия утра стоят со вчера */
function morningPrep(){document.querySelectorAll(".mk-tgm,.mk-ov").forEach((x)=>x.remove());const dn=document.getElementById("dnb");if(dn)dn.hidden=true;
  S.tasks=S.tasks.filter((t)=>t.routine||t.done);let i=50;const tm="2026-12-15";
  const mk=(n,m,o)=>{const t=task({name:n,min:m},Object.assign({type:"работа",where:"tomorrow",ord:i++},o));S.tasks.push(t);return t};
  mk("Монтаж АПК: чистовой",120,{at:"10:45"}).pick={day:tm,star:1,at:1};
  mk("Оплатить аренду",10,{type:"дела",at:"13:30"}).pick={day:tm,at:2};
  mk("Сценарий: набросать структуру",25,{}).pick={day:tm,at:3};
  mk("Созвон Eronika",30,{at:"13:00"});mk("Цветокор",120,{});mk("Забрать посылку",20,{type:"дела",at:"17:00"});
  scenInit();const sc=S.scen.find((x)=>x.kind==="morning");if(sc){sc.versions[0].name="Дом · 45";if(!sc.versions.some((v)=>v.id==="fast"))sc.versions.unshift({id:"fast",name:"Быстрое · 20"})}
  S.day.phase="closed";S.day.closedAt=NOW();save()}
function shotMorning(){style();S.day.scen={morning:(S.scen.find((x)=>x.kind==="morning").versions.find((v)=>/Дом/.test(v.name))||{}).id};S.day.pkNo={all:1};render();hideNoise();
  const m=document.querySelector(".mscr");if(!m)return"no morning";m.classList.add("mk");
  const h=m.querySelector(".mh");const sub=document.createElement("p");sub.className="muted";sub.style.margin="-4px 0 12px";sub.textContent="вторник, 15 декабря · план со вчера · день закрыт в 22:17";h.after(sub);
  const ch=m.querySelector("#scchips");if(ch){const b=document.createElement("span");b.className="mk-badge";b.innerHTML=ico("moon",12)+"выбрано вечером";ch.appendChild(b)}
  const st=[...m.querySelectorAll(".hub-step")].find((x)=>/Важное/.test(x.textContent));
  if(st){st.firstChild.textContent="2 · Тройка ";const b=document.createElement("span");b.className="mk-badge";b.innerHTML=ico("moon",12)+"решено вчера";st.appendChild(b)}
  m.querySelectorAll(".pk-slot[data-pid]").forEach((s)=>{const t=S.tasks.find((x)=>x.id===s.dataset.pid);if(t&&t.at){const x=document.createElement("span");x.className="mk-t";x.textContent=t.at;s.appendChild(x)}});
  const pk=m.querySelector(".pk");if(pk){const n=document.createElement("div");n.className="mk-memo";n.innerHTML=ico("spark",16)+"<span>Вчерашняя записка: «лучшее — закончил черновой монтаж за один заход»</span>";pk.after(n)}
  return"ok"}
window.MK={seed,shotHome,shotStep1,shotBoard,morningPrep,shotMorning};
})();
