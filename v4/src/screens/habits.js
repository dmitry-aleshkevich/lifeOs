/* ---------- привычки ---------- */
let habEdit=false,habArm=null;
/* правка времени/длительности сразу видна в сегодняшней задаче привычки (если она ещё не сделана) */
function habTaskSync(h){const t=S.tasks.find((x)=>x.habit===h.id&&x.hday===dayISO()&&!x.done);if(!t)return;if(h.at&&(habitSoon(h)||t.tm)){t.at=h.at;t.min=h.min||15}else{S.tasks=S.tasks.filter((x)=>x!==t);if(h.at&&S.habMade)S.habMade.ids=S.habMade.ids.filter((id)=>id!==h.id)}}   /* время сдвинули на потом — дело вернётся за час до него */
function renderHabits(v){ensureExtras();
  const col=xcol(),today=dayISO(),mon=mondayOf(today),days=[0,1,2,3,4,5,6].map((i)=>addDays(mon,i));
  const c=xcard("Эта неделя",fromISO(mon).getDate()+" "+MONN[fromISO(mon).getMonth()]+" – "+fromISO(days[6]).getDate()+" "+MONN[fromISO(days[6]).getMonth()]);
  const ed=habEdit?button("chipb on","Готово"):icoBtn("chipb","edit","Редактор");ed.id="habedit";ed.onclick=()=>{habEdit=!habEdit;habArm=null;render()};c.querySelector(".xh").appendChild(ed);
  const hd=el("div","hrow hhead");hd.appendChild(el("span","hname"));
  days.forEach((d)=>{const s=el("span","hd"+(d===today?" today":""));s.appendChild(document.createTextNode(WD[fromISO(d).getDay()]));s.appendChild(el("br"));s.appendChild(document.createTextNode(String(fromISO(d).getDate())));hd.appendChild(s)});
  {const sh=el("span","hd");if(!habEdit){sh.title="серия";sh.innerHTML=ico("flame",15)}hd.appendChild(sh)}c.appendChild(hd);
  S.habits.forEach((h,hi)=>{
    const wrap=el("div","hwrap");wrap.dataset.hid=h.id;
    const r=el("div","hrow");const nm=el("div","hname");
    if(habEdit&&!h.daily){const inp=el("input","hin");inp.type="text";inp.value=h.name;inp.maxLength=40;inp.setAttribute("aria-label","Название привычки");
      inp.onchange=()=>{const x=inp.value.trim();if(x){h.name=x;save()}else inp.value=h.name};nm.appendChild(inp)}
    else if(h.daily){const x=dailyText(today,h.daily);nm.appendChild(el("span",null,h.name));nm.appendChild(el("span","auto",x?"сегодня: "+x:"ответа на сегодня нет"))}
    else{nm.appendChild(el("span",null,h.name));if(h.auto){const au=el("span","auto");au.title="отмечается само";au.innerHTML=ico("auto",13);au.appendChild(el("span","sr","отмечается само"));nm.appendChild(au)}else if(h.days&&h.days.length||h.at)nm.appendChild(el("span","auto",[h.days&&h.days.length?PLAN_DAYS.filter((d)=>h.days.includes(d)).map((d)=>WD[d]).join(" / "):"",h.at?"в "+h.at:""].filter(Boolean).join(" · ")))}
    r.appendChild(nm);
    days.forEach((d)=>{const b=button("dot","✓");const on=habitDone(h.id,d),hit=habitHit(h,d),ap=habitApplies(h,d);
      b.classList.toggle("on",on);b.classList.toggle("td",d===today);b.classList.toggle("caught",hit&&!on);b.classList.toggle("off",!ap&&!on);if(hit&&!on)b.title="Засчитано: сделано позже, в свободный день";   /* отметка стоит только в тот день, когда сделал; пропущенный слот, закрытый позже, — бледный */b.disabled=d>today;b.dataset.d=d;b.setAttribute("aria-label",h.name+", "+WD[fromISO(d).getDay()]);
      if(h.daily){const x=dailyText(d,h.daily);b.title=x?fromISO(d).getDate()+" "+MONN[fromISO(d).getMonth()]+": "+x:"Ответа в этот день нет";if(!x)b.disabled=true}
      b.onclick=()=>{setHabit(h.id,d,!on);save();render()};r.appendChild(b)});
    const st=el("div","hend");
    if(habEdit){
      const up=button("ib","↑");up.disabled=hi===0;up.setAttribute("aria-label","Выше");up.onclick=()=>{[S.habits[hi-1],S.habits[hi]]=[S.habits[hi],S.habits[hi-1]];save();render()};
      const dn=button("ib","↓");dn.disabled=hi===S.habits.length-1;dn.setAttribute("aria-label","Ниже");dn.onclick=()=>{[S.habits[hi+1],S.habits[hi]]=[S.habits[hi],S.habits[hi+1]];save();render()};
      const x=button("ib danger",habArm===h.id?"Удалить?":null);if(habArm!==h.id)x.innerHTML=ico("trash",15);x.setAttribute("aria-label","Удалить привычку");
      x.onclick=()=>{if(habArm!==h.id){habArm=h.id;render();return}S.habits=S.habits.filter((q)=>q!==h);habArm=null;save();render()};
      st.append(up,dn);if(!h.daily)st.append(x)}
    else{const n=streakOf(h);st.className="hend streak"+(n?" hot":"");if(n){st.innerHTML=ico("flame",13);st.appendChild(document.createTextNode(" "+n))}else st.textContent="—";if(n)st.title="Серия: "+n+" дн"}
    r.appendChild(st);wrap.appendChild(r);
    if(habEdit&&!h.daily){const dr=el("div","hdays");dr.appendChild(el("span","muted","Дни:"));
      PLAN_DAYS.forEach((d)=>{const b=el("button","chipb"+((!h.days||!h.days.length||h.days.includes(d))?" on":""),WD[d]);b.type="button";b.dataset.day=d;
        b.onclick=()=>{const cur=new Set(h.days&&h.days.length?h.days:PLAN_ALL);cur.has(d)?cur.delete(d):cur.add(d);
          if(cur.size===0||cur.size===7)delete h.days;else h.days=PLAN_DAYS.filter((x)=>cur.has(x));save();render()};dr.appendChild(b)});
      if(!h.auto){const tw=el("span","htime");tw.appendChild(el("span","muted","Время:"));
        const ti=el("input","hin hat");ti.type="text";ti.maxLength=5;ti.placeholder="—";ti.value=h.at||"";ti.setAttribute("aria-label","Время привычки");ti.title="ЧЧ:ММ — за час до этого времени привычка встанет делом в «Сегодня»";
        ti.onchange=()=>{const m=/^(\d{1,2})[:.]?(\d{2})$/.exec(ti.value.trim());if(m&&+m[1]<24&&+m[2]<60)h.at=String(+m[1]).padStart(2,"0")+":"+m[2];else delete h.at;habTaskSync(h);save();render()};
        const mi=el("input","hin hmin");mi.type="number";mi.min=1;mi.max=600;mi.placeholder="мин";mi.value=h.at?(h.min||15):"";mi.disabled=!h.at;mi.setAttribute("aria-label","Длительность, минут");
        mi.onchange=()=>{const n=Math.round(+mi.value);if(n>0)h.min=n;else delete h.min;habTaskSync(h);save()};
        tw.append(ti,mi,el("span","muted","мин"));dr.appendChild(tw)}
      wrap.appendChild(dr)}
    c.appendChild(wrap)});
  if(habEdit){const f=el("form","hadd");f.autocomplete="off";const i=el("input","hin");i.type="text";i.id="newhab";i.maxLength=40;i.placeholder="Новая привычка";f.appendChild(i);
    const b=el("button","chipb on","Добавить");b.type="submit";f.appendChild(b);
    f.onsubmit=(e)=>{e.preventDefault();const x=i.value.trim();if(!x)return;S.habits.push({id:uid(),name:x});save();render()};c.appendChild(f)}
  col.appendChild(c);v.appendChild(col)}
