const HINTS={
  list:"Нажми на карточку — раскроется; на название — правка текста. Сверху и снизу поле «Новая задача».",
  timeline:"Раскладка по времени начала. Перетащи задачу со склада на час — получит время; тяни нижний край — длительность.",
  kanban:"Сверху доска статусов, снизу проекты. Задача — как тикет: перетащил в статус — она на доске, вернул в проект — ушла с неё.",
  calendar:"Месяц или неделя. Справа склад — задачи без даты: перетащи на день. «+» на дне — новая задача.",
};

/* значки боковой панели (11.12, набор «В — цветные плашки»): свои, сетка 24×24, линия 1.8; цвет раздела — в theme.css (--nc) */
const NAV_ICO=(()=>{const I=(d)=>'<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+d+'</svg>';
  return{home:I('<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/>'),
    "дела":I('<rect x="4" y="4" width="16" height="16" rx="4.5"/><path d="m8.5 12.2 2.4 2.4 4.8-5"/>'),
    "работа":I('<rect x="3.5" y="7.5" width="17" height="12" rx="3"/><path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5M3.5 12.5h17"/>'),
    wb:I('<rect x="3.5" y="5" width="17" height="14" rx="3"/><path d="M7.5 9.8h.01M12 9.8h.01M16.5 9.8h.01M7.5 14.5h9"/>'),
    scen:I('<path d="M5 20V5"/><path d="M5 5h11l-2 3.5 2 3.5H5"/>'),
    habits:I('<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4.5v4h-4"/><path d="m9 12 2 2 4-4"/>'),
    stats:I('<path d="M4 20h16"/><rect x="5.5" y="12" width="3" height="5" rx="1"/><rect x="10.5" y="8" width="3" height="9" rx="1"/><rect x="15.5" y="4.5" width="3" height="12.5" rx="1"/>'),
    map:I('<path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14"/>')}})();
function seg(host,items,cur,pick){
  host.innerHTML="";const nav=host.id==="viewSeg";
  items.forEach(([k,label])=>{const b=el("button",null,label);if(nav&&NAV_ICO[k]){b.innerHTML=NAV_ICO[k]+"<span>"+label+"</span>";b.title=label}b.setAttribute("aria-pressed",k===cur);b.onclick=()=>pick(k);host.appendChild(b)});
}
