/* ---------- два вопроса дня: ответы из бота (bot-daily) и две привычки с меняющимся содержанием (INTEGRATION.md п. 0.11) ----------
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
/* ответы бота: берётся только более новый, чем уже есть */
function dailyApply(doc){
  if(!doc||!doc.days||!S||!S.day)return;let ch=false;
  Object.entries(doc.days).forEach(([day,v])=>{if(!/^\d{4}-\d\d-\d\d$/.test(day))return;
    Object.keys(DQ).forEach((k)=>{const x=v&&v[k];if(!x||!(+x.at>0)||typeof x.text!=="string"||!x.text.trim())return;
      let mine=dailyOf(day,k);if(!mine||mine.at<+x.at){dailySet(day,k,x.text,+x.at);logA("ответ из бота: "+DQ[k].name);ch=true;mine=dailyOf(day,k)}
      /* итог от бота («сделал / удержался»): берётся только более новый, становится отметкой привычки */
      if(typeof x.done==="boolean"&&+x.doneAt>(mine.doneAt||0)){dailyPut(day,k,{doneAt:+x.doneAt});setHabit(DQ[k].id,day,x.done);logA("итог из бота: "+DQ[k].name);ch=true}})});
  if(ch){save();render()}}
