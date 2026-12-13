/* ---------- слияние правок с двух устройств (OPEN п. 28, 10.12) ----------
   Трёхстороннее слияние: base — то, что оба устройства видели в облаке последним; local — это устройство; remote — облако сейчас.
   Кто что поменял после base — то и остаётся. Списки объектов с id (задачи, проекты, программы…) сливаются по id:
   добавленное с любой стороны остаётся, удалённое удаляется, если другая сторона эту запись не меняла.
   Одно и то же поле поменяли оба — побеждает это устройство (local). Вызывает облако (cloud.html). */
function osCanon(v){if(Array.isArray(v))return "["+v.map(osCanon).join(",")+"]";
  if(v&&typeof v==="object")return "{"+Object.keys(v).filter((k)=>v[k]!==undefined).sort().map((k)=>JSON.stringify(k)+":"+osCanon(v[k])).join(",")+"}";
  return v===undefined?"null":JSON.stringify(v)}
const osEq=(a,b)=>a===b||osCanon(a)===osCanon(b);
const osObj=(v)=>!!v&&typeof v==="object"&&!Array.isArray(v);
const osIds=(a)=>Array.isArray(a)&&a.length>0&&a.every((x)=>osObj(x)&&(typeof x.id==="string"||typeof x.id==="number"));
function osMergeById(b,l,r){
  const bm=new Map((Array.isArray(b)?b:[]).filter(osObj).map((x)=>[String(x.id),x])),rm=new Map(r.map((x)=>[String(x.id),x])),lm=new Map(l.map((x)=>[String(x.id),x]));
  const out=[];
  l.forEach((x)=>{const id=String(x.id);
    if(rm.has(id)){const m=osMergeVal(bm.get(id),x,rm.get(id));if(m!==undefined)out.push(m)}
    else if(!bm.has(id)||!osEq(x,bm.get(id)))out.push(x)});           /* удалено в облаке — оставляем, только если здесь меняли */
  r.forEach((x,i)=>{const id=String(x.id);if(lm.has(id))return;
    if(bm.has(id)&&osEq(x,bm.get(id)))return;                          /* удалено здесь, в облаке не трогали — удаляем */
    let at=out.length;for(let j=i-1;j>=0;j--){const k=out.findIndex((y)=>String(y.id)===String(r[j].id));if(k>=0){at=k+1;break}}
    out.splice(at,0,x)});
  return out}
function osMergeVal(b,l,r){
  if(osEq(l,r))return l;if(osEq(l,b))return r;if(osEq(r,b))return l;
  if(osObj(l)&&osObj(r)){const o={},bb=osObj(b)?b:{};
    new Set([...Object.keys(l),...Object.keys(r)]).forEach((k)=>{const v=osMergeVal(bb[k],l[k],r[k]);if(v!==undefined)o[k]=v});return o}
  if(osIds(l)&&osIds(r))return osMergeById(b,l,r);
  if(Array.isArray(l)&&Array.isArray(r)&&(osIds(l)&&!r.length||osIds(r)&&!l.length)&&osIds(b))return osMergeById(b,l,r);
  return l}
function osMerge(base,local,remote){if(!remote)return local;if(!local)return remote;return osMergeVal(base||undefined,local,remote)}
/* подменить состояние на слитое без перезагрузки страницы */
function osReplace(s){if(!s||!Array.isArray(s.tasks))return;S=s;save();render()}
window.osMerge=osMerge;window.osReplace=osReplace;
/* 14.12 (аудит Б1): другая вкладка этого браузера записала задачи — берём их сразу, иначе следующее сохранение здесь затёрло бы её правки.
   Отмена (Cmd+Z) сбрасывается: старые снимки вернули бы состояние без чужой правки */
addEventListener("storage",(e)=>{if(e.key!==V2||!e.newValue||!S||SAVE_OFF)return;const s=parseState(e.newValue);if(!s)return;S=s;undo.length=0;render()});
