/* Виджет на рабочем столе Mac (23.12, OPEN п. 163). Данных не читает и не пишет: модель собирает app.js (deskModel), её передаёт программа «LifeOS Фокус»,
   нажатия уходят ей же и попадают в app.js (deskAct). Так у mac-acts остаётся один писатель. Сам считает только секунды таймера */
const $ = (id) => document.getElementById(id);
const native = (m) => { try { window.webkit.messageHandlers.life.postMessage(m); } catch { /* открыто в обычном браузере */ } };
const text = (id, v) => { if ($(id).textContent !== v) $(id).textContent = v; };
let m = null, was = '';
function button(id, label, k, item) { $(id).hidden = !label; text(id, label || ''); $(id).onclick = () => native(k === 'open' ? { app: 'open' } : { act: k, id: item }); }
function paint() {
  $('desk').hidden = !m;
  if (m) {
    const c = m.cur, f = m.first, k = c && clock(c), over = !!(k && k.over);
    text('label', c ? (over ? 'Время вышло' : c.pausedAt ? 'На паузе' : c.dueAt ? 'Сейчас, успеть до ' + hm(c.dueAt) : c.endsAt ? 'Сейчас, до ' + hm(c.endsAt) : 'Сейчас') : f ? (f.at ? 'Дальше в ' + f.at : 'Сейчас по плану') + (f.min ? ', ' + f.min + ' мин' : '') : 'LifeOS');
    text('name', c ? c.name : f ? f.name : m.say);
    $('time').hidden = !c; $('bar').hidden = !c || !(c.endsAt || c.dueAt);
    if (c) { text('time', k.text); $('fill').style.width = (k.part * 100).toFixed(1) + '%'; }
    $('main').className = c && c.pausedAt ? 'paused' : '';
    $('btns').hidden = !c && !f && !m.stale;
    if (c) { button('b1', 'Сделано', 'done', c.id); if (over) button('b2', 'Ещё 15 минут', 'add', c.id); else button('b2', c.pausedAt ? 'Продолжить' : 'Пауза', 'pause', c.id); }
    else if (f) { button('b1', 'Начать', 'start', f.id); button('b2', 'Сделано', 'done', f.id); } else { button('b1', 'Открыть LifeOS', 'open'); button('b2', ''); }
    const head = c || !f || !f.at ? 'Дальше' : 'Потом', key = head + JSON.stringify(m.rows);
    if (key !== was) { was = key; $('rows').replaceChildren(...(m.rows.length ? [Object.assign(document.createElement('div'), { className: 'g', textContent: head })] : []), ...m.rows.map((x) => { const r = document.createElement('div'), a = document.createElement('span'), b = document.createElement('small'); r.className = 'r'; a.textContent = x.name; b.textContent = x.side; r.append(a, b); return r; })); }
    text('status', m.status); $('status').hidden = !m.status;
    $('smoke').hidden = !m.smoke; if (m.smoke) { text('smName', m.smoke.name); text('smSide', m.smoke.side); $('smName').hidden = $('smSide').hidden = !!m.smoke.go; button('smGo', m.smoke.go, 'quit', 'smoke'); }
  }
  size();
}
let sent = '';
function size() { const r = m ? $('desk').getBoundingClientRect() : { width: 0, height: 0 }, j = Math.ceil(r.width) + 'x' + Math.ceil(r.height); if (j !== sent) { sent = j; native({ w: Math.ceil(r.width), h: Math.ceil(r.height) }); } }
window.desk = { set: (x) => { m = x; paint(); } };
native({ ready: true });
setInterval(paint, 500);
