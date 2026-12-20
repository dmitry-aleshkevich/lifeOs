/* ---------- 13.12 (задание планировщика, п. 6) · «Карандаш»: мысль, которая не задача ----------
   «надо бы в банк», «может, купить…» — записано, чтобы не забыть, но в планы и счётчики не идёт.
   S.pencil [{id,text,at,src}]. На Главной в шапке — кнопка-карандаш с числом: список, «В задачи», «Убрать», поле «Записать». */
const pencilAll=()=>Array.isArray(S.pencil)?S.pencil:(S.pencil=[]);
function pencilAdd(text,src){const s=String(text||"").trim().slice(0,300);if(!s)return null;const x={id:"pn-"+uid(),text:s,at:NOW()};if(src)x.src=src;pencilAll().unshift(x);return x}
function pencilToTask(x){const t=makeTask({name:x.text.slice(0,200),min:0,at:""},{type:"дела",where:"backlog"});S.pencil=pencilAll().filter((y)=>y!==x);logA("из карандаша в задачи: "+x.text);return t}
function pencilPop(btn){closePop();const p=el("div","pop pnpop");p.appendChild(icoTxt(el("b"),"note","Карандаш",15));
  p.appendChild(el("small","pn-h","Мысли, которые пока не задачи"));
  const inp=el("input","pn-in");inp.type="text";inp.placeholder="Записать мысль…";inp.maxLength=300;
  inp.onkeydown=(e)=>{e.stopPropagation();if(e.key==="Enter"&&inp.value.trim()){pushUndo();pencilAdd(inp.value);save();render();const b=document.querySelector(".pn-btn");if(b)pencilPop(b)}else if(e.key==="Escape")closePop()};
  p.appendChild(inp);
  const l=pencilAll();if(!l.length)p.appendChild(el("div","pn-e","Пусто"));
  l.slice(0,30).forEach((x)=>{const r=el("div","pn-r");r.appendChild(el("span",null,x.text));
    const go=icoBtn("pn-go","plus","В задачи",14),dl=icoBtn("pn-x","close","Убрать",14);
    go.onclick=(e)=>{e.stopPropagation();pencilToTask(x);save();render();note(HOME_DAY()?"Теперь это дело без даты, в «Делах»":"В задачах: склад Дел")};
    dl.onclick=(e)=>{e.stopPropagation();pushUndo();S.pencil=pencilAll().filter((y)=>y!==x);save();render();const b=document.querySelector(".pn-btn");if(b)pencilPop(b)};
    r.append(go,dl);p.appendChild(r)});
  p.addEventListener("click",(e)=>e.stopPropagation());document.body.appendChild(p);
  const r=btn.getBoundingClientRect();p.style.top=(r.bottom+6)+"px";p.style.left=Math.max(8,r.right-320)+"px";setTimeout(()=>inp.focus(),0);
  const out=(e)=>{if(!p.isConnected||!p.contains(e.target)&&!e.target.closest(".pn-btn")){p.remove();document.removeEventListener("pointerdown",out,true)}};
  setTimeout(()=>document.addEventListener("pointerdown",out,true),0)}
function pencilBtn(){const n=pencilAll().length,pb=icoBtn("pn-btn","note","Карандаш"+(n?": "+n:""),16);
  if(n)pb.appendChild(el("em","pn-n",String(n)));pb.onclick=(e)=>{e.stopPropagation();pencilPop(pb)};return pb}
function pencilPair(b){const w=el("span","hw-pair");w.append(pencilBtn(),b);return w}   /* 20.12 (п. 149): на «Дне» кнопка одна, без «Виджетов» — screens/day.js */
