/* Окошко фокуса на Mac (OPEN п. 143, INTEGRATION.md п. 0.17). Живёт внутри программы «LifeOS Фокус» (tools/mac-focus).
   Читает mac-view (фокус) и bot-app (дела на сегодня) — их пишет LifeOS. Пишет только mac-acts — свои нажатия. */
const $ = (id) => document.getElementById(id);
const native = (m) => { try { window.webkit.messageHandlers.life.postMessage(m); } catch { /* открыто в обычном браузере */ } };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('lifeos.mini.' + k)) ?? d; } catch { return d; } };
const store = (k, v) => { try { localStorage.setItem('lifeos.mini.' + k, JSON.stringify(v)); } catch { /* места нет */ } };
const now = () => Date.now();
const dayOf = (ms) => { const d = new Date(ms - 4 * 36e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c);
const dur = (ms) => { const m = Math.round(ms / 6e4); return (m >= 60 ? Math.floor(m / 60) + ' ч ' : '') + (m % 60 || m < 60 ? (m % 60) + ' мин' : ''); };

let view = null;                      // mac-view
let today = null;                     // bot-app
let acts = load('acts', []);          // свои нажатия
let small = load('small', false);
let big = load('big', false);           // «Весь список»
let writing = 0;                      // быстрая запись открыта; после Enter — когда закрыть
let wrote = '';
let wide = '';                        // время вышло: свёрнутое в строку окошко раскрыто, пока не свернёшь сам
let inside = false;                   // указатель на окошке: карточки не сворачиваются
let hiddenFor = '';                   // «×»: скрыто, пока таймер этой задачи не запустят заново
let gate = false, offline = false, sendTimer = 0;

/* то, что прислал LifeOS, плюс свои нажатия, которых он ещё не видел: окошко отвечает сразу, не дожидаясь облака */
function shown() {
  if (!view) return null;
  const v = view.day === dayOf(now()) ? view : { seen: view.seen, mode: '' };
  const seen = new Set(view.seen || []);
  let cur = v.cur && { ...v.cur }, steps = (v.steps || []).map((x) => ({ ...x })), next = (v.next || []).slice(), wait = 0, top = v.top;
  const list = (v.list || []).map((x) => ({ ...x }));
  const row = (id) => list.find((x) => x.id === id);
  const run = (n, at) => { cur = n ? { ...n, at, startedAt: at, endsAt: n.min ? at + n.min * 6e4 : 0, pausedAt: 0 } : null; top = n && n.id; steps = []; if (n) next = list.filter((x) => !x.done && x.id !== n.id).slice(0, 2); };
  acts.filter((a) => a.act !== 'new' && !seen.has(a.id) && now() - a.at < (a.act === 'start' || a.act === 'evening' ? 13e4 : 12 * 36e5) && dayOf(a.at) === dayOf(now())).forEach((a) => {
    wait = wait || a.at;
    if (a.act === 'tick' || a.act === 'untick') {
      const x = row(a.item), st = steps.find((y) => y.id === a.item);
      if (x) x.done = a.act === 'tick'; if (st) st.done = a.act === 'tick';
      next = next.filter((y) => y.id !== a.item);
      if (a.act === 'tick' && !st && cur && (cur.id === a.item || top === a.item)) cur = null;
      return;
    }
    if (a.act === 'start') { const x = row(a.item) || next.find((y) => y.id === a.item) || (a.name && { id: a.item, name: a.name, min: a.min || 0 }); if (x) run(x, a.at); return; }
    if (!cur || cur.id !== a.item) return;
    if (a.act === 'pause') cur.pausedAt = a.at;
    else if (a.act === 'resume') { const gap = a.at - cur.pausedAt; cur.startedAt += gap; if (cur.endsAt) cur.endsAt += gap; cur.pausedAt = 0; }
    else if (a.act === 'add') { if (cur.endsAt) cur.endsAt = Math.max(cur.endsAt, cur.pausedAt || a.at) + a.min * 6e4; }
    else if (a.act === 'check') { const c = steps.find((x) => x.i === a.i); if (c) c.done = a.done; }
    else if (a.act === 'done') { const x = row(cur.id); if (x) x.done = true; const n = next[0]; run(n && (row(n.id) || n), a.at); }
  });
  return { cur, next, list, steps, top, fin: cur ? null : v.fin, wait, mode: v.mode };
}
function clock(c) {
  const t = c.pausedAt || now(), spent = t - c.startedAt;
  if (!c.endsAt) return { text: mmss(spent), over: false, part: 0 };
  const left = c.endsAt - t;
  return { text: left < 0 ? '+' + mmss(-left) : mmss(left), over: left < 0, part: left < 0 ? 1 : Math.min(1, spent / Math.max(1, c.endsAt - c.startedAt)) };
}
const text = (id, v) => { if ($(id).textContent !== v) $(id).textContent = v; };
const hm = (ms) => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const item = (cls, label, onDot, name, onName, right) => {
  const l = document.createElement('div'); l.className = 'item' + cls;
  if (onDot) { const d = document.createElement('button'); d.type = 'button'; d.className = 'dot'; d.setAttribute('aria-label', label); d.onclick = onDot; l.append(d); }
  const t = document.createElement(onName ? 'button' : 'div'); t.className = 'tx'; if (onName) { t.type = 'button'; t.title = 'Запустить: ' + name; t.onclick = onName; }
  const a = document.createElement('span'); a.textContent = name; t.append(a);
  if (right) { const b = document.createElement('small'); b.textContent = right; t.append(b); }
  l.append(t); return l;
};
/* ---- уведомления (20.12, п. 147): карточка за 10 минут до дела и «Пора начинать вечер». Через минуту без ответа — строка ---- */
const plusDay = (day, n) => { const [y, m, d] = day.split('-').map(Number); return dayOf(new Date(y, m - 1, d + n, 12).getTime()); };
const msAt = (day, at) => { const [y, m, d] = day.split('-').map(Number), [h, mi] = at.split(':').map(Number); return new Date(y, m - 1, d, h < 4 ? h + 24 : h, mi).getTime(); };
/* дела на сегодня; LifeOS сегодня ещё не открывали — вчерашнее «Завтра» и есть сегодня */
function todays() {
  const d = dayOf(now()), old = !!today && plusDay(today.day, 1) === d;
  if (!today || today.day !== d && !old) return { tasks: [], eve: null };
  return { tasks: (today.tasks || []).filter((t) => t.type === 'дела' && !t.done && (t.where === 'today' && !old || t.where === 'tomorrow' && old)),
    eve: today.eve && (old ? { ...today.eve, on: true, at: today.eve.usual, n: 0 } : today.eve) };
}
const HM = /^\d\d:\d\d$/;
let memo = load('notes', {});
const keep = (k, v) => { memo[k] = { ...memo[k], ...v }; store('notes', memo); };
function notices(s) {
  const n = now(), day = dayOf(n), { tasks, eve } = todays(), out = [];
  if (memo.day !== day) memo = { day };
  const seen = new Set(view && view.seen || []), busy = new Set(acts.filter((a) => !seen.has(a.id) && a.act !== 'new').map((a) => a.item));
  const run = today && today.run && !today.run.pausedAt && today.run.id;
  tasks.filter((t) => HM.test(t.at || '')).forEach((t) => {
    const at = msAt(day, t.at), id = t.id + '@' + t.at;
    if (n < at - 6e5 || n > at + 36e5 || busy.has(t.id) || run === t.id || s && s.cur && (s.cur.id === t.id || s.top === t.id)) return;
    const m = Math.ceil((at - n) / 6e4);
    out.push({ id, at, hm: t.at, task: t, name: t.name, head: m > 0 ? 'Через ' + m + ' ' + plural(m, 'минуту', 'минуты', 'минут') + ' · ' + t.at : 'Начало в ' + t.at,
      sub: s && s.cur && !s.cur.pausedAt ? 'Сейчас идёт «' + s.cur.name + '»' : t.min ? dur(t.min * 6e4) : '', ok: '▶ Начать', later: m > 0 ? 'Напомнить в ' + t.at : 'Через 10 минут', until: m > 0 ? at : 0, gap: 6e5 });
  });
  // вечер ждёт, пока идёт таймер
  if (eve && eve.on && HM.test(eve.at || '') && !(s && s.cur && !s.cur.pausedAt) && !acts.some((a) => a.act === 'evening' && !seen.has(a.id) && n - a.at < 18e5)) {
    const at = msAt(day, eve.at);
    if (n >= at && n < at + 108e5) out.push({ id: 'eve@' + eve.at, at, hm: eve.at, name: 'Пора начинать вечер', head: eve.at, sub: eve.n ? eve.n + ' ' + plural(eve.n, 'дело', 'дела', 'дел') + ', примерно ' + dur(eve.min * 6e4) : 'Закрыть день и отдыхать', ok: 'Начать вечер', later: 'Через 15 минут', until: 0, gap: 9e5 });
  }
  return out.sort((a, b) => a.at - b.at).filter((x) => { const m = memo[x.id] || {}; return !m.closed && n >= (m.until || 0); }).slice(0, 3).map((x) => {
    if (!(memo[x.id] || {}).open) keep(x.id, { open: n });
    else if (inside && n - memo[x.id].open < 6e4) memo[x.id].open = Math.max(memo[x.id].open, n - 5e4);   // указатель на окошке — не сворачиваем под рукой
    return { ...x, fold: n - memo[x.id].open >= 6e4 };
  });
}
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; if (tag === 'button') e.type = 'button'; return e; };
let notesKey = '';
function paintNotes(list) {
  const key = JSON.stringify(list);
  if (key === notesKey) return;
  notesKey = key;
  $('notes').replaceChildren(...list.map((x) => {
    const eve = x.task ? '' : ' eve';
    if (x.fold) { const b = el('button', 'note fold' + eve); b.append(el('i'), el('span', '', x.name), el('small', '', 'в ' + x.hm)); b.onclick = () => { keep(x.id, { open: now() }); paint(); }; return b; }
    const c = el('section', 'note' + eve), r = el('div', 'row'), b = el('div', 'btns'), no = el('button', 'ic', '×'), later = el('button', '', x.later), ok = el('button', 'ok', x.ok);
    no.setAttribute('aria-label', 'Убрать напоминание'); no.onclick = () => { keep(x.id, { closed: true }); paint(); };
    later.onclick = () => { keep(x.id, { until: x.until > now() ? x.until : now() + x.gap, open: 0 }); paint(); };
    ok.onclick = () => {
      keep(x.id, { closed: true });
      if (x.task) push({ act: 'start', item: x.task.id, name: x.task.name, min: x.task.min || 0 }); else { push({ act: 'evening' }); native({ app: 'open' }); }
    };
    r.append(el('span', '', x.head), no); b.append(later, ok); c.append(r, el('b', '', x.name)); if (x.sub) c.append(el('p', '', x.sub)); c.append(b); return c;
  }));
}
let rowsKey = '', sent = '', woken = '';
function paintRows(s) {
  const key = JSON.stringify([big, s.steps, big ? s.list : s.next, s.top, s.cur.id]);
  if (key === rowsKey) return;
  rowsKey = key;
  // длинный чек-лист: шесть шагов начиная с первого несделанного
  const from = s.steps.length > 6 ? Math.max(0, Math.min(s.steps.findIndex((x) => !x.done), s.steps.length - 6)) : 0;
  $('steps').replaceChildren(...s.steps.slice(from, from + 6).map((x) => item(x.done ? ' done' : '', (x.done ? 'Снять отметку: ' : 'Сделано: ') + x.text,
    () => (x.id ? act(x.done ? 'untick' : 'tick', { item: x.id }) : act('check', { i: x.i, text: x.text, done: !x.done })), x.text)));
  const rows = big ? s.list.filter((x) => x.id !== s.top && x.id !== s.cur.id) : s.next;
  $('next').replaceChildren(...rows.map((x) => item(x.done ? ' done' : '', (x.done ? 'Снять отметку: ' : 'Сделано: ') + x.name,
    big ? () => act(x.done ? 'untick' : 'tick', { item: x.id }) : null, x.name, x.done ? null : () => act('start', { item: x.id }), !x.done && x.min ? x.min + ' мин' : '')));
}
function paint() {
  const s = gate ? null : shown(), c = s && s.cur;
  const key = c ? c.id + ':' + c.startedAt : '';
  if (hiddenFor && c && !c.pausedAt && key !== hiddenFor) hiddenFor = '';
  const late = c && !c.pausedAt && clock(c).over, upKey = late ? c.id + ':' + c.endsAt : '';
  if (upKey && load('up', '') !== upKey) { store('up', upKey); hiddenFor = ''; wide = upKey; }   // время вышло: скрытое или свёрнутое окошко показывается снова, один раз
  if (wide && wide !== upKey) wide = '';
  const line = small && !wide;
  if (writing > 1 && now() > writing) closeNote();
  const note = !gate && !!writing, card = !note && !!c && !hiddenFor, fin = !note && !c && !!s && !!s.fin && now() - s.fin.at < 5000;
  $('gate').hidden = !gate; $('card').hidden = !card; $('fin').hidden = !fin; $('note').hidden = !note;
  if (c) {
    const k = clock(c);
    text('name', c.name); text('time', k.text); text('noteName', c.name); text('noteTime', k.text);
    $('fill').style.width = (k.part * 100).toFixed(1) + '%';
    [['over', k.over], ['paused', !!c.pausedAt], ['small', line]].forEach(([n, on]) => $('card').classList.toggle(n, on));
    text('pause', c.pausedAt ? '▶ Продолжить' : '❚❚ Пауза');
    $('add5').hidden = $('add15').hidden = !c.endsAt;
    text('size', big ? '▴' : '▾'); $('size').title = big ? 'Только ближайшие' : 'Весь список'; $('size').setAttribute('aria-label', $('size').title);
    paintRows(s);
    $('up').hidden = !late; $('steps').hidden = $('next').hidden = late && !big;
    if (late) text('upNext', s.next[0] ? 'Дальше: ' + s.next[0].name + (s.next[0].min ? ', ' + s.next[0].min + ' мин' : '') : 'Это последняя задача');
    const home = k.over ? $('extra') : $('buttons'), other = k.over ? $('buttons') : $('extra');   // время вышло: «Готово» в одном ряду с «+5» и «+15»
    if ($('done').parentNode !== home) { home.append($('done')); other.append($('write')); }
    const rest = s.list.filter((x) => !x.done && x.id !== s.top && x.id !== c.id).reduce((a, x) => a + (x.min || 0), 0);
    $('end').hidden = !big || !c.endsAt;
    text('endTime', 'в ' + hm(Math.max(now(), now() + c.endsAt - (c.pausedAt || now())) + rest * 6e4));
    const st = offline ? 'Нет связи с облаком' : s.wait && now() - s.wait > 12000 ? 'LifeOS не отвечает. Открой его, и отметка применится' : '';
    text('status', st); $('status').hidden = !st;
  }
  $('noteHead').hidden = !c;
  if (note) text('noteHint', writing === 1 ? 'Enter: в «Сегодня». Можно «позвонить завтра в 9»' : offline || !uid ? 'Запомнил, отправлю, когда будет связь: ' + wrote : 'Записал: ' + wrote);
  if (fin) {
    text('finTitle', { morning: 'Утро готово', evening: 'Вечер готов' }[s.fin.mode] || 'Фокус закончен');
    text('finCount', s.fin.n + ' ' + plural(s.fin.n, 'задача', 'задачи', 'задач')); text('finTime', dur(s.fin.ms));
  }
  paintNotes(gate ? [] : notices(s));
  const start = acts.length && acts[acts.length - 1];   // «Начать» из карточки, а LifeOS молчит: программа откроет его, если он закрыт
  if (s && start && start.act === 'start' && start.name && s.wait && woken !== start.id && now() - start.at > 10000 && now() - start.at < 6e4) { woken = start.id; native({ app: 'wake' }); }
  const any = $('notes').childElementCount > 0, top = gate ? $('gate') : note ? $('note') : card ? $('card') : fin ? $('fin') : null;
  const t = top && top.getBoundingClientRect(), r = any ? $('all').getBoundingClientRect() : t, list = todays().tasks;
  const m = {
    show: !!r, top: t ? Math.ceil(t.height) : 0, w: r ? Math.ceil(r.width) : 0, h: r ? Math.ceil(r.height) : 0, gate, hidden: !!c && !!hiddenFor, typing: gate || writing === 1,
    cur: c ? { name: c.name, startedAt: c.startedAt, endsAt: c.endsAt, pausedAt: c.pausedAt || 0 } : null,
    next: (s && s.next || []).map((n) => n.name),
    left: list.length, timed: list.filter((t) => /^\d\d:\d\d$/.test(t.at || '')).sort((a, b) => a.at.localeCompare(b.at)).map((t) => ({ name: t.name, at: t.at })).slice(0, 12),
  };
  const j = JSON.stringify(m);
  if (j !== sent) { sent = j; native(m); }
}
function push(a) {
  const seen = new Set(view && view.seen || []);
  // применённое LifeOS больше не шлём; записи не теряем, даже если он долго закрыт
  acts = acts.filter((x) => !seen.has(x.id) && (x.act === 'new' || now() - x.at < 3 * 864e5));
  acts = acts.filter((x, i) => x.act === 'new' || i >= acts.length - 60);
  acts.push({ id: now().toString(36) + Math.random().toString(36).slice(2, 7), at: now(), ...a });
  store('acts', acts); store('unsent', true); paint(); send();
}
function act(kind, more) {
  const c = shown()?.cur;
  if (!c) return;
  push({ act: kind, item: c.id, ...more });
}
function openNote() { if (gate) return; writing = 1; $('noteText').value = load('draft', ''); $('noteText').hidden = false; paint(); $('noteText').focus(); }
function closeNote() { writing = 0; $('noteText').blur(); paint(); }
/* программа зовёт это из меню, по наведению и раз в несколько секунд, пока окошко скрыто */
window.mini = {
  act: (k, more) => act(k, more), note: () => (writing === 1 ? closeNote() : openNote()), toggle: () => act((shown()?.cur || {}).pausedAt ? 'resume' : 'pause'),
  inside: (on) => { inside = on; },
  hover: (on) => { document.body.classList.toggle('hover', on); paint(); },
  reveal: () => { hiddenFor = ''; small = false; store('small', small); paint(); },
  poke: () => { paint(); pull(); },
};

const sb = window.supabase?.createClient('https://grdmuoeqxdcovgmxahmv.supabase.co', 'sb_publishable_tf9GYeFiGu3cw6hbDzs1Pg_i5EujOM4');
const T = 'lifeos_docs';
let uid = null, pulling = false, pulledAt = 0, chan = null;
const take = (row) => { if (!row || !row.data) return; if (row.id === 'mac-view' && !(view && view.updatedAt > row.data.updatedAt)) view = row.data; if (row.id === 'bot-app' && !(today && today.updatedAt > row.data.updatedAt)) today = row.data; };
async function send() {
  clearTimeout(sendTimer);
  if (!uid) return;
  const n = acts.length && acts[acts.length - 1].id;
  try {
    const r = await sb.from(T).upsert({ user_id: uid, id: 'mac-acts', data: { schema: 1, updatedAt: now(), items: acts }, updated_at: new Date().toISOString() });
    if (r.error) throw r.error;
    offline = false;
    if (n === (acts.length && acts[acts.length - 1].id)) store('unsent', false);
  } catch { offline = true; sendTimer = setTimeout(send, 5000); }
  paint();
}
async function pull() {
  if (!sb || pulling || now() - pulledAt < 3000) return;
  pulling = true; pulledAt = now();
  try {
    const { data: a, error } = await sb.auth.getSession();
    if (error) throw error;
    if (!a.session) { uid = null; gate = true; return; }
    gate = false; uid = a.session.user.id; listen();
    const r = await sb.from(T).select('id,data').in('id', ['mac-view', 'bot-app']);
    if (r.error) throw r.error;
    (r.data || []).forEach(take); offline = false;
    if (load('unsent', false)) send();
  } catch { offline = true; } finally { pulling = false; paint(); }
}
function listen() {
  if (chan) return;
  chan = sb.channel('mini-' + uid);
  ['mac-view', 'bot-app'].forEach((id) => chan.on('postgres_changes', { event: '*', schema: 'public', table: T, filter: 'id=eq.' + id }, (p) => { take(p.new); paint(); }));
  chan.subscribe();
}
$('gate').onsubmit = async (e) => {
  e.preventDefault();
  const b = $('gate').querySelector('button'); b.disabled = true; $('gateError').textContent = '';
  try {
    const { error } = await sb.auth.signInWithPassword({ email: $('email').value.trim(), password: $('password').value });
    if (error) $('gateError').textContent = error.status === 400 ? 'Неверная почта или пароль.' : 'Не удалось войти. Проверь интернет.';
    else { $('password').value = ''; pulledAt = 0; await pull(); }
  } catch { $('gateError').textContent = 'Не удалось войти. Проверь интернет.'; }
  b.disabled = false; paint();
};
$('done').onclick = () => act('done');
$('pause').onclick = () => window.mini.toggle();
$('hide').onclick = () => { const c = shown()?.cur; if (c) hiddenFor = c.id + ':' + c.startedAt; paint(); };
$('size').onclick = () => { big = !big; store('big', big); paint(); };
$('add5').onclick = () => act('add', { min: 5 });
$('add15').onclick = () => act('add', { min: 15 });
$('write').onclick = openNote;
$('note').onsubmit = (e) => {
  e.preventDefault();
  const v = $('noteText').value.trim();
  if (writing !== 1) return;
  if (!v) { closeNote(); return; }
  wrote = v; $('noteText').value = ''; store('draft', ''); $('noteText').hidden = true; writing = now() + 1500; push({ act: 'new', name: v });
};
$('noteText').oninput = () => store('draft', $('noteText').value);   // Esc или случайное закрытие не теряют недописанное
$('noteText').onkeydown = (e) => { if (e.key === 'Escape') { e.preventDefault(); closeNote(); } };
$('card').ondblclick = (e) => { if (e.target.closest('button')) return; if (wide) { wide = ''; small = true; } else small = !small; store('small', small); paint(); };
if (!window.webkit?.messageHandlers?.life) { $('card').addEventListener('mouseenter', () => window.mini.hover(true)); document.addEventListener('mouseenter', () => window.mini.inside(true)); document.addEventListener('mouseleave', () => { window.mini.inside(false); window.mini.hover(false); }); }
paint(); pull();
setInterval(paint, 500);
setInterval(pull, 10000);
addEventListener('online', () => { pulledAt = 0; pull(); });
