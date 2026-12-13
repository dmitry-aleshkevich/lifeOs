/* ---------- 13.12 · копии данных на этом компьютере ----------
   Раз в день, при первой загрузке, состояние как есть (до разовых переделок при старте) кладётся в
   localStorage «lifeos.v4.bak.ГГГГ-ММ-ДД»; хранятся 3 последние. Переделки данных (флажки вида S.rtHab) остаются там, где были.
   14.12 (аудит Б5): копия любого размера (не влезает — уступают старые), вернуть — «Ещё» → «Восстановить из копии». */
const BAK_PREFIX="lifeos.v4.bak.",BAK_KEEP=3,PRE_KEY="lifeos.v2b.prerestore",BROKEN_KEY="lifeos.v2b.broken";
function backupKeys(){const a=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith(BAK_PREFIX))a.push(k)}return a.sort()}
function dropBackups(keep){try{const a=backupKeys();a.slice(0,Math.max(0,a.length-keep)).forEach((k)=>localStorage.removeItem(k))}catch{}}
/* строка → состояние или null, если это не наши данные */
function parseState(raw){try{const s=JSON.parse(raw);return s&&s.v===2&&Array.isArray(s.tasks)?s:null}catch{return null}}
function backupState(){try{const raw=localStorage.getItem(V2);if(!raw||!parseState(raw))return;const d=new Date(),k=BAK_PREFIX+d.getFullYear()+"-"+pad2(d.getMonth()+1)+"-"+pad2(d.getDate());
  if(localStorage.getItem(k)!=null)return;
  for(let keep=BAK_KEEP-1;keep>=0;keep--){dropBackups(keep);try{localStorage.setItem(k,raw);return}catch{}}
  setTimeout(()=>note("Мало места: сегодняшняя копия данных не сделана"),1500)}catch{}}
/* копии, которые можно прочитать: новые сверху */
function backupList(){const keys=backupKeys().reverse();if(localStorage.getItem(PRE_KEY))keys.unshift(PRE_KEY);
  return keys.map((k)=>{const s=parseState(localStorage.getItem(k));if(!s)return null;
    const name=k===PRE_KEY?"До восстановления":k.slice(BAK_PREFIX.length).split("-").reverse().join(".");return {k,name,n:s.tasks.length}}).filter(Boolean)}
/* скачать файлом: текущее (в том числе несохранённое) или переданную строку */
function downloadState(raw,name){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([raw||window.LIFEOS_UNSAVED||localStorage.getItem(V2)||""],{type:"application/json"}));
  a.download=name||"lifeos-"+dayISO()+".json";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function saveWarn(on){const o=document.getElementById("saveWarn");if(!on){if(o)o.remove();return}if(o||!document.body)return;
  const n=el("div");n.id="saveWarn";n.setAttribute("role","alert");
  n.style.cssText="position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:600;display:flex;gap:12px;align-items:center;background:#c0392b;color:#fff;font:600 14px system-ui;padding:10px 16px;border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.4)";
  const b=button(null,"Скачать копию");b.style.cssText="border:0;border-radius:8px;padding:6px 12px;background:#fff;color:#c0392b;font:700 13px system-ui;cursor:pointer";b.onclick=()=>downloadState();
  n.append(el("span",null,"Не сохранено — в браузере нет места"),b);document.body.appendChild(n)}
/* вернуть копию: текущее откладывается в «До восстановления»; с облаком — копия сразу уходит и туда (иначе облако вернуло бы новое) */
async function restoreBackup(k){const raw=localStorage.getItem(k),s=parseState(raw);if(!s)return false;
  const cur=window.LIFEOS_UNSAVED||localStorage.getItem(V2);
  if(parseState(cur)){try{dropBackups(1);localStorage.setItem(PRE_KEY,cur)}catch{}}
  SAVE_OFF=true;
  try{if(window.lifeosRestore)await window.lifeosRestore(s);else localStorage.setItem(V2,raw)}
  catch{SAVE_OFF=false;note("Не получилось восстановить: нет связи с облаком или нет места");return false}
  location.reload();return true}
function restoreOpen(x,y){const list=backupList();if(!list.length){note("Копий пока нет");return}
  popup(x,y,list.map((c)=>[c.name+" · задач: "+c.n,()=>{if(confirm("Восстановить копию «"+c.name+"» (задач: "+c.n+")? Текущее состояние отложится в «До восстановления»."))restoreBackup(c.k)}]))}
