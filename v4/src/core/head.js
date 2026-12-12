"use strict";
const V1="lifeos.v1", V2="lifeos.v2b";
const read=(k)=>{try{const s=localStorage.getItem(k);return s?JSON.parse(s):null}catch{return null}};
/* запись в localStorage: write — значение как JSON, writeRaw — строка как есть (переполнение и приватный режим молча пропускаются) */
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{try{dropBackups(0);localStorage.setItem(k,JSON.stringify(v))}catch{}}};   /* не хватило места — копии уступают живым данным */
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
