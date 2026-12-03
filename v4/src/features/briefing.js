/* ---------- сводка фактов дня: текст, который можно вставить в чат (и позже отдать модели в боте) ----------
   Считает код, а не модель: зависшие задачи, сроки, нагрузка по проектам, важное, привычки, вчерашний итог. */
function briefingText(){
  const day=dayISO(),wd=["воскресенье","понедельник","вторник","среда","четверг","пятница","суббота"][fromISO(day).getDay()];
  const live=(t)=>!t.done&&!t.archived&&!t.routine&&!t.tplVer&&!t.link&&(t.type==="дела"||t.type==="работа");
  const nm=(t)=>t.name+(t.min>0?" ("+t.min+" мин)":"");
  const L=["Сводка LifeOS на "+day+", "+wd,""];
  const today=S.tasks.filter((t)=>live(t)&&(t.type==="дела"?t.where==="today"||t.due===day:["todo","doing"].includes(t.status)||t.due===day));
  L.push("СЕГОДНЯ В ПЛАНЕ: "+today.length+" задач, "+today.reduce((a,t)=>a+(t.min||0),0)+" мин");
  today.slice(0,15).forEach((t)=>L.push("- "+(t.at?t.at+" ":"")+nm(t)+" ["+t.type+"]"));
  const pk=["дела","работа"].map((ty)=>[ty,pickList(ty,day)]).filter(([,l])=>l.length);
  L.push("","ВАЖНОЕ СЕГОДНЯ: "+(pk.length?pk.map(([ty,l])=>ty+": "+l.map((t)=>(t.pick.star?"★ ":"◆ ")+t.name+(t.done?" ✓":"")).join("; ")).join(" | "):"не выбрано"));
  const stuck=S.tasks.filter((t)=>stuckActive(t)&&t.since&&daysSince(t.since,day)>=2).sort((a,b)=>a.since.localeCompare(b.since));
  L.push("","ЗАВИСШИЕ (в деле дольше 2 дней): "+(stuck.length?"":"нет"));
  stuck.forEach((t)=>L.push("- "+nm(t)+" — "+daysSince(t.since,day)+" дн. ["+t.type+"]"));
  const soon=S.tasks.filter((t)=>live(t)&&t.due&&t.due<=addDays(day,3)).sort((a,b)=>a.due.localeCompare(b.due));
  L.push("","СРОКИ (просрочено и ближайшие 3 дня): "+(soon.length?"":"нет"));
  soon.slice(0,12).forEach((t)=>L.push("- "+t.due+(t.due<day?" (просрочено)":"")+" "+nm(t)));
  const byP={};S.tasks.filter(live).forEach((t)=>{const p=S.projects.find((x)=>x.id===t.project),k=p?p.name+" ["+p.type+"]":"без проекта ["+t.type+"]";
    const o=byP[k]||(byP[k]={n:0,min:0});o.n++;o.min+=t.min||0});
  L.push("","НАГРУЗКА ПО ПРОЕКТАМ (открытые задачи, минуты):");
  Object.entries(byP).sort((a,b)=>b[1].min-a[1].min).slice(0,10).forEach(([k,o])=>L.push("- "+k+": "+o.n+" задач, "+o.min+" мин"));
  L.push("","ПРИВЫЧКИ (серия дней подряд, сегодня):");
  S.habits.filter((h)=>habitApplies(h,day)).forEach((h)=>L.push("- "+h.name+": серия "+streakOf(h)+", "+(habitDone(h.id,day)?"сделано":"не отмечено")));
  const dq=["cool","dumb"].map((k)=>[k,dailyText(day,k)]).filter(([,x])=>x);
  if(dq.length)L.push("",dq.map(([k,x])=>(k==="cool"?"Крутое на сегодня: ":"Тупое, чего не делать: ")+x).join("\n"));
  const y=addDays(day,-1),ys=((S.days||{})[y])||{};
  L.push("","ВЧЕРА: "+["dela","work"].map((k)=>ys[k]?(k==="dela"?"дела":"работа")+" — важных "+(ys[k].done||0)+" из "+(ys[k].picked||0):"").filter(Boolean).join("; ")||"данных нет");
  return L.join("\n")}
async function briefingCopy(){const txt=briefingText();
  try{await navigator.clipboard.writeText(txt)}catch{const a=document.createElement("textarea");a.value=txt;document.body.appendChild(a);a.select();try{document.execCommand("copy")}catch{}a.remove()}
  note("Сводка скопирована — вставь в чат")}
document.getElementById("bfbtn").onclick=briefingCopy;
