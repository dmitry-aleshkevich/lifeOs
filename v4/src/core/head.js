"use strict";
const V1="lifeos.v1", V2="lifeos.v2b";
const read=(k)=>{try{const s=localStorage.getItem(k);return s?JSON.parse(s):null}catch{return null}};
/* запись в localStorage: write — значение как JSON, writeRaw — строка как есть (переполнение и приватный режим молча пропускаются).
   14.12 (аудит Б2): задачи (V2) молча не теряем. Не влезло — старые копии уступают место (свежая остаётся), не влезло и так — плашка «не сохранено»,
   а несохранённое лежит в window.LIFEOS_UNSAVED: оттуда его берут облако и кнопка «Скачать копию» */
let SAVE_OFF=false;   /* восстанавливаем копию: старое состояние больше не пишется */
const write=(k,v)=>{if(SAVE_OFF)return;let j;try{j=JSON.stringify(v);if(k===V2)window.LIFEOS_UNSAVED=null;localStorage.setItem(k,j);if(k===V2)saveWarn(false)}
  catch{try{dropBackups(1);localStorage.setItem(k,j);if(k===V2)saveWarn(false)}catch{if(k===V2&&j){window.LIFEOS_UNSAVED=j;saveWarn(true);if(window.lifeosPushSoon)window.lifeosPushSoon()}}}};
const writeRaw=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
/* даты: «день» LifeOS — строка ГГГГ-ММ-ДД, новый день начинается в 04:00 */
const pad2=(n)=>String(n).padStart(2,"0");
/* 12.12 (OPEN п. 77, 79): важность задачи — вес для сортировки и класс для строки */
const prioW=(t)=>t&&t.prio==="hi"?1:t&&t.prio==="lo"?-1:0;
const prioCls=(t)=>t&&!t.done&&(t.prio==="hi"||t.prio==="lo")?" prio-"+t.prio:"";
const isoOf=(d)=>d.getFullYear()+"-"+pad2(d.getMonth()+1)+"-"+pad2(d.getDate());
const dayOf=(ts)=>isoOf(new Date(ts-4*36e5));
const fromISO=(k)=>{const [y,m,d]=k.split("-").map(Number);return new Date(y,m-1,d)};
const addDays=(k,n)=>{const d=fromISO(k);d.setDate(d.getDate()+n);return isoOf(d)};
const mondayOf=(k)=>{const d=fromISO(k);d.setDate(d.getDate()-(d.getDay()+6)%7);return isoOf(d)};
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!=null)n.textContent=x;return n};
/* кнопка, которая не отправляет форму */
const button=(c,x)=>{const b=el("button",c,x);b.type="button";return b};
const DL_DRAG={on:false,pend:false};   /* перетаскивание ручки круга дня: render() ждёт */
