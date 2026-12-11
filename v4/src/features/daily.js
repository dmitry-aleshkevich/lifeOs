/* ---------- две привычки с меняющимся содержанием «крутое / тупое» (с 11.12 бот их не спрашивает; ответы из бота — старые) ----------
   S.daily[день][cool|dumb] = {text, at, hide?}; отметка — обычная отметка привычки q-cool / q-dumb. */
const DQ={cool:{id:"q-cool",name:"Делать крутое",ask:"Что лучшее ты можешь сегодня для себя сделать?"},
  dumb:{id:"q-dumb",name:"Не делать тупое",ask:"Что самое тупое ты можешь сегодня сделать?"}};
const dailyOf=(day,k)=>(((S.daily||{})[day]||{})[k])||null;
const dailyText=(day,k)=>{const x=dailyOf(day,k);return x&&x.text||""};
/* две постоянные привычки появляются вместе с первым ответом и стоят первыми */
function dailyHabits(){
  const missing=Object.keys(DQ).filter((k)=>!S.habits.some((h)=>h.daily===k));if(!missing.length)return;
  const mine=Object.keys(DQ).map((k)=>S.habits.find((h)=>h.daily===k)||{id:DQ[k].id,name:DQ[k].name,daily:k});
  S.habits=mine.concat(S.habits.filter((h)=>!h.daily))}
function dailyPut(day,k,patch){S.daily=S.daily||{};const d=S.daily[day]||(S.daily[day]={});d[k]=Object.assign({text:"",at:0},d[k],patch);return d[k]}
function dailySet(day,k,text,at){
  ensureExtras();const x=dailyPut(day,k,{text:String(text||"").replace(/\s+/g," ").trim().slice(0,200),at:at||NOW()});delete x.hide;
  if(x.text)dailyHabits();else setHabit(DQ[k].id,day,false)}
