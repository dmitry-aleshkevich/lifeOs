/* ---------- 11.12 (OPEN п. 53): один набор линейных иконок — сетка 24, линия 1.8, как в меню. Правила: эмодзи в интерфейсе нет
   (они остаются только в названиях задач); у кнопки-иконки всегда подсказка и скрытый текст; цифра с иконкой вместо фразы ---------- */
const ICF='fill="currentColor" stroke="none"';
const ICO={
 home:'<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/>',
 dela:'<rect x="4" y="4" width="16" height="16" rx="4.5"/><path d="m8.5 12.2 2.4 2.4 4.8-5"/>',
 work:'<rect x="3.5" y="7.5" width="17" height="12" rx="3"/><path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5M3.5 12.5h17"/>',
 habits:'<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4.5v4h-4"/><path d="m9 12 2 2 4-4"/>',
 stats:'<path d="M4 20h16"/><rect x="5.5" y="12" width="3" height="5" rx="1"/><rect x="10.5" y="8" width="3" height="9" rx="1"/><rect x="15.5" y="4.5" width="3" height="12.5" rx="1"/>',
 play:'<path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l10.6-6.8a.8.8 0 0 0 0-1.4L9.2 4.5A.8.8 0 0 0 8 5.2z" '+ICF+'/>',
 pause:'<rect x="6" y="5" width="4" height="14" rx="1.2" '+ICF+'/><rect x="14" y="5" width="4" height="14" rx="1.2" '+ICF+'/>',
 check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 edit:'<path d="M4 20h4.2L19 9.2a2.9 2.9 0 0 0-4.2-4.2L4 15.8z"/><path d="m13.5 6.5 4 4"/>',
 trash:'<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.9 12.3a1.5 1.5 0 0 0 1.5 1.2h6.2a1.5 1.5 0 0 0 1.5-1.2L17.5 7M10 11v5.5M14 11v5.5"/>',
 close:'<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
 back:'<path d="M19 12H5.5M11 6l-6 6 6 6"/>',
 next:'<path d="M5 12h13.5M13 6l6 6-6 6"/>',
 skip:'<path d="M5.5 5.5v13l9.5-6.5z"/><path d="M18.5 5.5v13"/>',
 clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
 cal:'<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
 calPlus:'<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/>',
 calOut:'<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4M9 15.2h6M12.8 13l2.2 2.2-2.2 2.2"/>',
 sun:'<circle cx="12" cy="12" r="3.8"/><path d="M12 3v1.8M12 19.2V21M3 12h1.8M19.2 12H21M5.6 5.6l1.3 1.3M17.1 17.1l1.3 1.3M5.6 18.4l1.3-1.3M17.1 6.9l1.3-1.3"/>',
 moon:'<path d="M19.5 14.6A7.8 7.8 0 0 1 9.4 4.5a7.8 7.8 0 1 0 10.1 10.1z"/>',
 star:'<path d="m12 3.6 2.55 5.17 5.7.83-4.13 4.02.98 5.68L12 16.6l-5.1 2.7.98-5.68L3.75 9.6l5.7-.83z"/>',
 starF:'<path d="m12 3.6 2.55 5.17 5.7.83-4.13 4.02.98 5.68L12 16.6l-5.1 2.7.98-5.68L3.75 9.6l5.7-.83z" fill="currentColor"/>',
 imp:'<path d="M12 3.6 20.4 12 12 20.4 3.6 12z"/>',
 list:'<path d="M10.5 7h9.5M10.5 12h9.5M10.5 17h9.5"/><path d="m4 7 1.3 1.3L7.8 5.8M4 12l1.3 1.3 2.5-2.5"/><circle cx="5.6" cy="17" r="1.3"/>',
 clip:'<path d="M20 11.2 12.1 19a5 5 0 0 1-7.1-7.1l8.6-8.6a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4L15.2 6.3"/>',
 link:'<path d="M10 14a4 4 0 0 0 5.66 0l2.83-2.83a4 4 0 0 0-5.66-5.66l-.7.7M14 10a4 4 0 0 0-5.66 0l-2.83 2.83a4 4 0 0 0 5.66 5.66l.7-.7"/>',
 note:'<path d="M6 3.5h8.5l4 4V20a.5.5 0 0 1-.5.5H6a.5.5 0 0 1-.5-.5V4a.5.5 0 0 1 .5-.5z"/><path d="M14 3.5V8h4.5M8.5 12.5h7M8.5 16h5"/>',
 mic:'<rect x="9" y="3" width="6" height="11.5" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
 spark:'<path d="M12 3c.9 4.7 3.1 7 8 8-4.9 1-7.1 3.3-8 8-.9-4.7-3.1-7-8-8 4.9-1 7.1-3.3 8-8z"/>',
 stTodo:'<circle cx="12" cy="12" r="8"/>',
 stDoing:'<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" '+ICF+'/>',
 stWait:'<path d="M7 3.5h10M7 20.5h10M8 3.5v2.3a4 4 0 0 0 1.6 3.2L12 11l2.4-2a4 4 0 0 0 1.6-3.2V3.5M8 20.5v-2.3a4 4 0 0 1 1.6-3.2L12 13l2.4 2a4 4 0 0 1 1.6 3.2v2.3"/>',
 stDone:'<circle cx="12" cy="12" r="8.5"/><path d="m8 12.3 2.8 2.8 5.2-5.6"/>',
 folder:'<path d="M3.5 6.5h5.6l2 2.4h9.4v9.6h-17z"/>',
 focus:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.2" '+ICF+'/>',
 bolt:'<path d="M13.5 2.5 5 13.5h6.2l-1 8 8.8-11.2h-6.4z"/>',
 eye:'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
 eyeOff:'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/><path d="M4 4l16 16"/>',
 auto:'<path d="M4.5 12a7.5 7.5 0 0 1 13-5.1M19.5 12a7.5 7.5 0 0 1-13 5.1"/><path d="M17.8 3.5v3.6h-3.6M6.2 20.5v-3.6h3.6"/>',
 info:'<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.3"/><circle cx="12" cy="7.9" r="1.1" '+ICF+'/>',
 flame:'<path d="M12 21.5a6.6 6.6 0 0 0 6.6-6.6c0-3.6-2.4-5.6-3.6-9.4-2.6 1.6-4 4-4.2 6.4-.9-.5-1.7-1.5-2-2.8C7.2 10.6 5.4 12.6 5.4 15a6.6 6.6 0 0 0 6.6 6.5z"/>',
 cig:'<rect x="2.5" y="13.5" width="15" height="4" rx="1"/><path d="M13 13.5v4M20.5 13.5v4M17.6 10.5c0-2.2 2-2.2 2-4.4M20.8 10.5c0-2.2 1.4-2.2 1.4-4.4"/>',
 ban:'<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>',
 minusC:'<circle cx="12" cy="12" r="8.5"/><path d="M8 12h8"/>',
 wind:'<path d="M3 8.5h10.5a2.8 2.8 0 1 0-2.8-2.8M3 12.5h15a2.8 2.8 0 1 1-2.8 2.8M3 16.5h7"/>',
 cup:'<path d="M4.5 9.5h11.5v4.5a5 5 0 0 1-5 5h-1.5a5 5 0 0 1-5-5z"/><path d="M16 11h1.6a2.4 2.4 0 0 1 0 4.8H16M8 3.5c0 1.6 1.2 1.6 1.2 3.2M11.8 3.5c0 1.6 1.2 1.6 1.2 3.2"/>',
 gym:'<path d="M7 7v10M17 7v10M4 9.5v5M20 9.5v5M7 12h10"/>',
 wallet:'<path d="M18 7.5V6a1.5 1.5 0 0 0-1.5-1.5h-11A2 2 0 0 0 3.5 6.5v11A2.5 2.5 0 0 0 6 20h12.5a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2H5.5a2 2 0 0 1-2-2"/><circle cx="16.5" cy="14" r="1.2" '+ICF+'/>',
 chat:'<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 3.5V17A2.5 2.5 0 0 1 4 14.5z"/>',
 bell:'<path d="M6 16v-5a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
 tune:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
 copy:'<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/>',
 qr:'<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2.5v2.5H14zM17.5 17.5H20V20h-2.5zM14 19.5h1.5M19.5 14H20"/>',
 send:'<path d="M5 12h13.5M13 6l6 6-6 6"/>',
 timeline:'<path d="M12 3v18M12 7h7M12 14h-7M12 19h5"/>',
 dial24:'<circle cx="12" cy="12" r="8"/>',
 dialAwake:'<path d="M8.2 19.4A8.2 8.2 0 1 1 15.8 19.4"/>',
 bed:'<path d="M3 18.5V6.5M3 14h18v4.5M21 14v-2.2A2.8 2.8 0 0 0 18.2 9H11v5"/><circle cx="7" cy="11" r="1.8"/>',
 wand:'<path d="M4 20 14.5 9.5"/><path d="m13 8 3 3"/><path d="M17.5 3v3.5M15.75 4.75h3.5M20.5 8.5v2M19.5 9.5h2M10 3.5v2M9 4.5h2"/>',
 flag:'<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
 late:'<path d="M3.5 6.5v11l7.5-5.5zM12 6.5v11l7.5-5.5z"/>',
 chev:'<path d="m7 10 5 5 5-5"/>',
 pin:'<path d="M9 4h6l-.8 6.2 3 2.8H6.8l3-2.8zM12 13v7"/>',
 toRight:'<path d="m10 6 6 6-6 6"/>',toLeft:'<path d="m14 6-6 6 6 6"/>',
 blocks:'<rect x="3.5" y="4.5" width="17" height="6" rx="2"/><rect x="3.5" y="13.5" width="8" height="6" rx="2"/><rect x="14.5" y="13.5" width="6" height="6" rx="2"/>',
 more:'<circle cx="6" cy="12" r="1.4" '+ICF+'/><circle cx="12" cy="12" r="1.4" '+ICF+'/><circle cx="18" cy="12" r="1.4" '+ICF+'/>'
};
/* иконка строкой (для innerHTML) и узлом */
function ico(n,s){return '<svg class="ico" viewBox="0 0 24 24" width="'+(s||16)+'" height="'+(s||16)+'" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(ICO[n]||"")+'</svg>'}
function icoEl(n,s,cls){const x=el("span","icw"+(cls?" "+cls:""));x.innerHTML=ico(n,s);return x}
/* кнопка-иконка: подсказка при наведении, aria-label и скрытый текст (его читают экранные читалки и тесты) */
function icoBtn(cls,n,label,s){const b=button((cls?cls+" ":"")+"icob");b.innerHTML=ico(n,s||17);b.title=label;b.setAttribute("aria-label",label);b.appendChild(el("span","sr",label));return b}
/* иконка + текст: в узел x кладёт иконку и подпись */
function icoTxt(x,n,txt,s){x.textContent="";x.classList.add("icl");x.insertAdjacentHTML("beforeend",ico(n,s||15));x.appendChild(el("span",null,txt));return x}
/* эмодзи в начале подписи → иконка (меню, кнопки, заголовки виджетов) */
const ICO_LEAD=[["🚭","cig"],["📅","cal"],["🎯","pin"],["🔥","flame"],["⚡","bolt"],["🗑","trash"],["👁","eye"],["🙈","eyeOff"],["✨","spark"],["🎤","mic"],["⏱","clock"],["⏰","clock"],
 ["⚙","tune"],["❚❚","pause"],["⏸","pause"],["▶","play"],["📝","note"],["🔗","link"],["💰","wallet"],["⟳","auto"],["☀️","sun"],["☀","sun"],["🌙","moon"],["💭","chat"],["🔔","bell"],
 ["⧉","copy"],["★","star"],["◆","imp"],["＋","plus"],["✓","check"],["✕","close"]];
function icoSplit(s){s=String(s==null?"":s);for(const [e,n] of ICO_LEAD)if(s.startsWith(e))return [n,s.slice(e.length).replace(/^[️\s]+/,"")];return [null,s]}
/* подпись с эмодзи в начале → узел с иконкой; без эмодзи — просто текст */
function icoLabel(x,s,sz){const [n,t]=icoSplit(s);if(!n){x.textContent=t;return x}return icoTxt(x,n,t,sz)}
/* минуты для шапок списков: 130 → «2 ч 10», 40 → «40 мин» */
const icoMin=(m)=>m>=60?Math.floor(m/60)+" ч"+(m%60?" "+pad2(m%60):""):m+" мин";
