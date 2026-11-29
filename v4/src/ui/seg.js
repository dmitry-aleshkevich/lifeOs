const HINTS={
  list:"Нажми на карточку — раскроется; на название — правка текста. Сверху и снизу поле «Новая задача».",
  timeline:"Раскладка по времени начала. Перетащи задачу со склада на час — получит время; тяни нижний край — длительность.",
  kanban:"Сверху доска статусов, снизу проекты. Задача — как тикет: перетащил в статус — она на доске, вернул в проект — ушла с неё.",
  calendar:"Месяц или неделя. Справа склад — задачи без даты: перетащи на день. «+» на дне — новая задача.",
};

/* значки боковой панели (4.0) */
const NAV_ICO=(()=>{const I=(d)=>'<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+d+'</svg>';
  return{home:I('<path d="M4 11l8-7 8 7M6 10v9h12v-9"/>'),"дела":I('<path d="M5 7h14M5 12h14M5 17h9"/>'),"работа":I('<path d="M4 8h16v11H4zM9 8V5h6v3"/>'),
    scen:I('<path d="M6 5h12v14H6zM9 9h6M9 13h6"/>'),habits:I('<path d="M12 21a9 9 0 119-9M8.5 12l2.5 2.5L16 9"/>'),stats:I('<path d="M5 19V11M12 19V5M19 19v-6"/>'),
    map:I('<path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14"/>')}})();
function seg(host,items,cur,pick){
  host.innerHTML="";const nav=host.id==="viewSeg";
  items.forEach(([k,label])=>{const b=el("button",null,label);if(nav&&NAV_ICO[k]){b.innerHTML=NAV_ICO[k]+"<span>"+label+"</span>";b.title=label}b.setAttribute("aria-pressed",k===cur);b.onclick=()=>pick(k);host.appendChild(b)});
}
