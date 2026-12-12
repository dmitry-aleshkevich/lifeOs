/* ---------- 13.12 · копия данных на этом компьютере ----------
   Раз в день, при первой загрузке, состояние как есть (до разовых переделок при старте) кладётся в
   localStorage «lifeos.v4.bak.ГГГГ-ММ-ДД»; хранятся 3 последние. Переделки данных (флажки вида S.rtHab) остаются
   там, где были. Вернуть копию — в консоли браузера: localStorage.setItem("lifeos.v2b",localStorage.getItem("lifeos.v4.bak.<дата>")) и перезагрузить. */
const BAK_PREFIX="lifeos.v4.bak.",BAK_KEEP=3,BAK_MAX=1200000;
function backupKeys(){const a=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith(BAK_PREFIX))a.push(k)}return a.sort()}
function dropBackups(keep){try{const a=backupKeys();a.slice(0,Math.max(0,a.length-keep)).forEach((k)=>localStorage.removeItem(k))}catch{}}
function backupState(){try{const raw=localStorage.getItem(V2);if(!raw||raw.length>BAK_MAX)return;const d=new Date(),k=BAK_PREFIX+d.getFullYear()+"-"+pad2(d.getMonth()+1)+"-"+pad2(d.getDate());
  if(localStorage.getItem(k)!=null)return;dropBackups(BAK_KEEP-1);localStorage.setItem(k,raw)}catch{}}
