/* ---------- журнал времени (для «Итогов») и сон ---------- */
function logT(t,ms){if(!S.log)S.log=[];S.log.push({d:dayISO(),ms:Math.max(0,Math.round(ms)),p:t.routine?"_routine":(t.project||""),f:0});if(S.log.length>800)S.log.splice(0,S.log.length-800)}
function logDone(t){if(!S.log)S.log=[];S.log.push({d:dayISO(),ms:0,p:t.routine?"_routine":(t.project||""),f:1})}
const habitApplies=(h,iso)=>h.daily?!!dailyText(iso,h.daily):!h.days||!h.days.length||h.days.includes(fromISO(iso).getDay());
const habitDone=(hid,iso)=>((S.habitLog||{})[iso]||[]).includes(hid);
function setHabit(hid,iso,on){S.habitLog=S.habitLog||{};const a=new Set(S.habitLog[iso]||[]);on?a.add(hid):a.delete(hid);if(a.size)S.habitLog[iso]=[...a];else delete S.habitLog[iso]}
function autoHabit(kind,iso){const h=(S.habits||[]).find((x)=>x.auto===kind);if(h)setHabit(h.id,iso,true)}
function streakOf(h){let iso=dayISO(),n=0;if(!habitDone(h.id,iso))iso=addDays(iso,-1);
  for(let i=0;i<400;i++){if(habitApplies(h,iso)){if(habitDone(h.id,iso))n++;else break}iso=addDays(iso,-1)}return n}
function bedMark(){const d=new Date(NOW()),m=d.getHours()*60+d.getMinutes();S.bedAt=NOW();if(m>=18*60||m<=165)autoHabit("sleep",dayISO())}
function wakeMark(){const d=new Date(NOW()),m=d.getHours()*60+d.getMinutes();
  if(m>=4*60&&m<=10*60+15)autoHabit("wake",dayISO());
  if(S.bedAt&&NOW()-S.bedAt<20*36e5){S.sleep=S.sleep||{};S.sleep[dayOf(S.bedAt)]={bed:S.bedAt,wake:NOW()}}S.bedAt=0}

/* утренняя и вечерняя рутина — привычки, которые отмечаются сами, когда все пункты рутины за сегодня сделаны */
function routineHabits(){
  if(!S||!Array.isArray(S.habits)||!S.day||!S.day.iso)return;let ch=false;
  if(!S.rtHab){S.rtHab=1;HABITS_RT.forEach((h)=>{if(!S.habits.some((x)=>x.auto===h.auto))S.habits.push(Object.assign({},h))});ch=true}
  ["morning","evening"].forEach((k)=>{const h=S.habits.find((x)=>x.auto===k);if(!h)return;
    const it=rItems(k),ok=it.length>0&&it.every((t)=>t.done),was=((S.habitLog||{})[S.day.iso]||[]).includes(h.id);
    if(ok!==was){setHabit(h.id,S.day.iso,ok);ch=true}});
  if(ch)save()}
