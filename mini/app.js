/* Окошко фокуса на Mac (OPEN п. 143, INTEGRATION.md п. 0.17). Живёт внутри программы «LifeOS Фокус» (tools/mac-focus).
   Читает mac-view (фокус), bot-app (дела на сегодня) и bot-smoke (курение) — их пишет LifeOS. Пишет только mac-acts — свои нажатия. */
const $ = (id) => document.getElementById(id);
const native = (m) => { try { window.webkit.messageHandlers.life.postMessage(m); } catch { /* открыто в обычном браузере */ } };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('lifeos.mini.' + k)) ?? d; } catch { return d; } };
const store = (k, v) => { try { localStorage.setItem('lifeos.mini.' + k, JSON.stringify(v)); } catch { /* места нет */ } };
const dayOf = (ms) => { const d = new Date(ms - 4 * 36e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c);
const dur = (ms) => { const m = Math.round(ms / 6e4); return (m >= 60 ? Math.floor(m / 60) + ' ч ' : '') + (m % 60 || m < 60 ? (m % 60) + ' мин' : ''); };

let view = null;                      // mac-view
let today = null;                     // bot-app
let smoke = null;                     // bot-smoke: v2 — данные программы «Курение», hide — значок скрыт до (мс)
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
    if (a.act === 'later' || a.act === 'out') { if (cur && (cur.id === a.item || top === a.item)) cur = null; next = next.filter((y) => y.id !== a.item); return; }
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
    else if (a.act === 'add') { if (cur.dueAt) cur.dueAt = Math.max(cur.dueAt, a.at) + a.min * 6e4; else if (cur.endsAt) cur.endsAt = Math.max(cur.endsAt, cur.pausedAt || a.at) + a.min * 6e4; }
    else if (a.act === 'check') { const c = steps.find((x) => x.i === a.i); if (c) c.done = a.done; }
    else if (a.act === 'done') { const x = row(cur.id); if (x) x.done = true; const n = v.mode === 'day' ? steps.some((y) => y.id === (next[0] || {}).id && !y.done) && next[0] : next[0]; run(n && (row(n.id) || n), a.at); }
  });
  return { cur, next, list, steps, top, fin: cur ? null : v.fin, wait, mode: v.mode };
}
const text = (id, v) => { if ($(id).textContent !== v) $(id).textContent = v; };
const item = (cls, label, onDot, name, onName, right) => {
  const l = document.createElement('div'); l.className = 'item' + cls;
  if (onDot) { const d = document.createElement('button'); d.type = 'button'; d.className = 'dot'; d.setAttribute('aria-label', label); d.onclick = onDot; l.append(d); }
  const t = document.createElement(onName ? 'button' : 'div'); t.className = 'tx'; if (onName) { t.type = 'button'; t.title = 'Запустить: ' + name; t.onclick = onName; }
  const a = document.createElement('span'); a.textContent = name; t.append(a);
  if (right) { const b = document.createElement('small'); b.textContent = right; t.append(b); }
  l.append(t); return l;
};
/* ---- уведомления (20.12, п. 147 и 149): за 10 минут до дела, «Сейчас» — первое в ленте, «Ещё успеваешь» за час до «поздно», «Состоялось?», «Пора начинать вечер».
   Карточка через минуту без ответа становится строкой. Строка висит, пока не ответят: начать, сделано, позже, не сегодня ---- */
const plusDay = (day, n) => { const [y, m, d] = day.split('-').map(Number); return dayOf(new Date(y, m - 1, d + n, 12).getTime()); };
const msAt = (day, at) => { const [y, m, d] = day.split('-').map(Number), [h, mi] = at.split(':').map(Number); return new Date(y, m - 1, d, h < 4 ? h + 24 : h, mi).getTime(); };
/* дела на сегодня; LifeOS сегодня ещё не открывали — вчерашнее «Завтра» и есть сегодня. Сверху — свои ответы, которых он ещё не видел */
function todays() {
  const d = dayOf(now()), old = !!today && plusDay(today.day, 1) === d;
  if (!today || today.day !== d && !old) return { tasks: [], eve: null, quiet: false, old: true };
  const on = (t) => !t.done && (old ? t.where === 'tomorrow' || t.due === d : t.today === undefined ? t.type === 'дела' && t.where === 'today' : t.today);
  const all = (today.tasks || []).map((t) => ({ ...t, on: on(t) })), seen = new Set(today.seen || view && view.seen || []);   // свой ответ держим, пока его нет в самом bot-app: mac-view приходит раньше
  acts.forEach((a) => {
    const t = !seen.has(a.id) && all.find((x) => x.id === a.item);
    if (!t) return;
    if (a.act === 'later') { if (dayOf(a.at) === d) { t.at = a.time; t.on = true; } } else if (a.act === 'out') t.on = a.to === d; else if (a.act === 'tick' || a.act === 'done') t.on = false;
  });
  return { tasks: all.filter((t) => t.on), old, phase: today.phase, quiet: !old && (today.phase === 'evening' || today.phase === 'closed'),
    eve: today.eve && (old ? { ...today.eve, on: true, at: today.eve.usual, n: 0 } : today.eve) };
}
const HM = /^\d\d:\d\d$/, HOUR = 36e5;
const mins = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return (h < 4 ? h + 24 : h) * 60 + m; };
const hhmm = (m) => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const byTime = (a, b) => mins(a.at) - mins(b.at), score = (x) => (x.star ? 4 : 0) + ({ hi: 2, '': 1 }[x.prio || ''] || 0);
/* лента дня (20.12, п. 149): очередь и правила прислал LifeOS, сверху — свои ответы, которых он ещё не видел. Время считает тот же файл, что и в LifeOS
   (lane-core.js), в минутах дня: 00:30 — это 1470. LifeOS сегодня не открывали — очередь собираем сами: сначала по времени, потом по важности */
function laneNow(s) {
  const { tasks, eve, old } = todays(), d = dayOf(now()), n = mins(hm(now())), at = (v) => (HM.test(v || '') ? mins(v) : null), own = !old && today.lane;
  let list = own ? own.list.map((x) => ({ ...x, min: x.min || 15 })) : [...tasks.filter((t) => at(t.at) != null).sort(byTime), ...tasks.filter((t) => at(t.at) == null).sort((a, b) => score(b) - score(a))]
    .map((t) => ({ id: t.id, name: t.name, min: t.min || 15, star: t.star, daily: t.daily, fix: t.fix ? at(t.at) : null, till: t.fix ? null : at(t.till), from: t.fix ? null : at(t.at) }));
  const seen = new Set(today.seen || []);
  if (own) acts.forEach((a) => {
    const x = !seen.has(a.id) && dayOf(a.at) === d && ['tick', 'done', 'out', 'later'].includes(a.act) && list.find((y) => y.id === a.item);
    if (!x || a.act === 'out' && a.to === d) return;
    list = lnFree(lnHead(list.filter((y) => y !== x)));
    if (a.act !== 'later') return;
    const y = { ...x, front: 0, pin: null, from: null, after: '' }, go = mins(a.time), byHand = x.fix == null && a.k === 'after' && a.after;
    if (x.fix != null) y.fix = go; else if (a.k === '30') y.pin = a.from ? mins(a.from) : go; else { y.from = a.from ? mins(a.from) : byHand ? null : go; if (a.from && byHand) y.after = byHand; }
    list = lnPlace(list, y, byHand);
  });
  const c = s && s.cur, run = c && !c.pausedAt && list.find((x) => x.id === s.top || x.id === c.id) || null;
  if (run) run.min = Math.max(5, Math.ceil((run.rest || 0) + (c.endsAt ? Math.max(1, (c.endsAt - now()) / 6e4) : run.min)));
  const end = own ? own.end : eve && HM.test(eve.at || '') ? mins(eve.at) : 1440, miss = list.filter((x) => x !== run && !x.core && lnGone(x, n));
  const live = list.filter((x) => x === run || !miss.includes(x) && !lnStale(x, n));
  return { n, end, bed: eve && HM.test(eve.bed || '') ? mins(eve.bed) : 1560, run: run && run.id, list: live, miss, rows: lnFlow(n, live, run && run.id, end).rows.filter((r) => r.x && !r.cont) };
}
/* «Позже»: три ответа с готовым временем — как в LifeOS (v4/src/features/live.js, lvLaterAt) */
function laterOpts(x0, L) {
  const x = L.list.find((y) => y.id === x0.id) || x0, list = L.list.includes(x) ? L.list : [x, ...L.list], nx = L.rows.find((r) => r.x.id !== x.id), m30 = lnUp5(L.n + 30);
  return [['30', 'Через 30 минут'], ['after', 'После следующего'], ['eve', L.n < 1140 ? 'Вечером' : 'Через час']].map(([k, name]) => {
    const r = lnLater(L.n, list, L.run, L.end, x.id, k) || (k === '30' && x.till == null && m30 < L.bed ? lnLate30(L.n, list, L.run, L.end, x.id) : null), a = k === 'after' && (r ? list.find((y) => y.id === r.after) : nx && nx.x);
    return { k, name: a ? 'После «' + a.name + '»' : name, ...(r || { why: k === '30' && x.till == null ? 'уже ночь' : k === 'after' && !nx ? 'дальше пусто' : x.till != null && x.till < L.end ? 'не успеешь до ' + hhmm(x.till) : 'не влезет до вечера' }) };
  });
}
let memo = load('notes', {});
let menu = null;                       // раскрытый список ответов: { id, k: 'later' | 'out' }
const keep = (k, v) => { memo[k] = { ...memo[k], ...v }; store('notes', memo); };
/* что сейчас требует ответа. Порядок важности: созвон вот-вот · срок поджимает · текущее дело ленты · подошло время по плану · прошло без ответа */
const KIND = { miss: 0, plan: 1, now: 2, hot: 3, time: 4 };
function notices(s, L) {
  const n = now(), day = dayOf(n), { eve, quiet, old, phase } = todays(), out = [];
  if (memo.day !== day) memo = { day };
  const seen = new Set(view && view.seen || []), busy = new Set(acts.filter((a) => a.act === 'start' && !seen.has(a.id) && n - a.at < 13e4).map((a) => a.item));
  const cur = s && s.cur, talk = !!(cur && !cur.pausedAt), say = talk ? 'Сейчас идёт «' + cur.name + '»' : '', ms = (m) => msAt(day, hhmm(m)), len = (x) => (x.block > 1 ? x.block + ' ' + plural(x.block, 'дело', 'дела', 'дел') + ' · ' : '') + dur(x.min * 6e4);   // 25.12 (п. 175): блок — сколько в нём дел
  const put = (k, x, o) => { if (!busy.has(x.id) && !(cur && (cur.id === x.id || s.top === x.id)) && !out.some((y) => y.task.id === x.id)) out.push({ id: x.id + '@' + k, k, task: x, name: x.name, ok: x.block > 1 ? '▶ Начать блок' : '▶ Начать', until: n + HOUR, ...o }); };
  const inTime = (x) => (x.pin != null ? 'Отложено на ' : 'По плану в ') + hhmm(lnKey(x));   // pin: сам отложил «через 30 минут»
  /* за 10 минут: карточка с «Напомнить в …», в своё время — ещё раз. id один и тот же: ответ «не сейчас» помнится */
  const soon = (x, m, sub) => { const at = ms(m), left = Math.ceil((at - n) / 6e4), t = hhmm(m); put('time', x, { id: x.id + '@' + t, at, head: left > 0 ? 'Через ' + left + ' ' + plural(left, 'минуту', 'минуты', 'минут') + ' · ' + t : 'Начало в ' + t, sub: say || sub, side: 'в ' + t, later: left > 0 ? 'Напомнить в ' + t : '', until: left > 0 ? at : n + HOUR }); };
  L.list.filter((x) => x.fix != null && n >= ms(x.fix) - 6e5).forEach((x) => soon(x, x.fix, len(x)));
  if (!quiet) {
    L.list.filter((x) => x.till != null && L.n >= lnLast(x) - 60).forEach((x) => put('hot', x, { at: ms(lnLast(x) - 60), head: 'Ещё успеваешь', sub: 'Начать до ' + hhmm(lnLast(x)) + ', потом будет поздно', side: 'до ' + hhmm(lnLast(x)) }));
    L.rows.filter((r) => r.x.from != null && r.x.from > L.n - 5 && n >= ms(r.x.from) - 6e5 && (r.from === r.x.from || !talk && r === L.rows[0])).forEach((r) => soon(r.x, r.x.from, len(r.x)));
    /* первое в ленте: таймер не идёт — вот оно. Утром и пока LifeOS сегодня не открывали — только дела, у которых подошло своё время */
    const r = L.rows[0], x = r && r.x, k = x ? lnKey(x) : null;
    if (x && !talk && r.from <= L.n && (!old && phase === 'day' || k != null)) put('now', x, { id: x.id + '@' + (k != null ? hhmm(k) : 'now'), at: k != null ? ms(k) : 0, head: 'Сейчас', sub: x.till != null ? 'Начать не позже ' + hhmm(lnLast(x)) : (k != null && k <= L.n ? inTime(x) + ', ' : '') + len(x), side: 'сейчас', again: true });
    /* время по плану подошло, а идёт другое: показываем один раз, дальше дело ждёт в ленте */
    if (talk) L.list.filter((y) => y.fix == null && lnKey(y) != null && lnKey(y) <= L.n && L.n - lnKey(y) < 5).forEach((y) => put('plan', y, { at: ms(lnKey(y)), head: inTime(y), sub: say, once: true }));
    L.miss.forEach((y) => (y.fix != null ? put('miss', y, { id: y.id + '@miss' + y.fix, at: ms(y.fix), head: 'Было в ' + hhmm(y.fix), sub: 'Состоялось?', side: 'было в ' + hhmm(y.fix), again: true, met: true })
      : put('miss', y, { id: y.id + '@miss' + y.till, at: ms(y.till), head: (L.n < y.till ? 'Уже не успеть до ' : 'Не успел до ') + hhmm(y.till), sub: 'Завтра или прямо сейчас?', side: 'не успел', again: true })));
  }
  const free = (x) => n >= ((memo[x.id] || {}).until || 0) && !(memo[x.id] || {}).closed;
  // вечер ждёт, пока идёт таймер
  let dusk = null;
  if (eve && eve.on && HM.test(eve.at || '') && !talk && !acts.some((a) => a.act === 'evening' && !seen.has(a.id) && n - a.at < 18e5)) {
    const at = msAt(day, eve.at);
    if (n >= at && n < at + 108e5) dusk = { id: 'eve@' + eve.at, at, hm: eve.at, name: 'Пора начинать вечер', head: eve.at, sub: eve.n ? eve.n + ' ' + plural(eve.n, 'дело', 'дела', 'дел') + ', примерно ' + dur(eve.min * 6e4) : 'Закрыть день и отдыхать', side: 'в ' + eve.at, ok: 'Начать вечер', later: 'Через 15 минут', until: n + 9e5 };
  }
  const sm = smokeCard(n);
  const mine = out.filter(free).sort((a, b) => KIND[a.k] - KIND[b.k] || b.at - a.at), opened = (x) => (memo[x.id] || {}).open || 0, fresh = (x) => n - opened(x) < 6e4;
  /* «Сейчас» раскрывается, когда дело постояло первым минуту: пока отмечаешь подряд несколько, карточки не мелькают */
  const first = out.find((x) => x.k === 'now'), fid = first ? first.id : '';
  if ((memo.now || {}).id !== fid) { memo.now = { id: fid, at: n }; store('notes', memo); }
  const ripe = (x) => x.k !== 'now' || n - memo.now.at >= 6e4 || x.task.pin != null && n - x.at < 6e4;   // отложенное «через 30 минут» — ровно в своё время
  // раскрыта всегда одна карточка: подошёл момент или ещё ни разу не показана; без ответа — раз в час, когда таймер не идёт
  let card = mine.filter(fresh).sort((a, b) => opened(b) - opened(a))[0];
  if (!card) {
    card = mine.filter((x) => ripe(x) && (!opened(x) || opened(x) < x.at && n >= x.at)).pop();
    if (!card && !talk && n - (memo.last || 0) >= HOUR) { card = mine.filter((x) => x.again && opened(x) && n - opened(x) >= HOUR).sort((a, b) => opened(a) - opened(b))[0]; if (card) memo.last = n; }
    if (card) keep(card.id, { open: n });
  }
  const eveCard = dusk && free(dusk) ? dusk : null, smCard = sm && free(sm) ? sm : null;
  if (eveCard && !opened(eveCard)) keep(eveCard.id, { open: n });
  if (smCard && !opened(smCard)) keep(smCard.id, { open: n });
  [card, eveCard, smCard].forEach((x) => { if (x && (inside || menu && menu.id === x.id) && fresh(x)) memo[x.id].open = Math.max(memo[x.id].open, n - 5e4); });   // указатель на окошке — не сворачиваем под рукой
  if (menu && (!card || menu.id !== card.id)) menu = null;
  const rows = mine.filter((x) => x !== card && !x.once).reverse(), shown = rows.slice(0, 2), show = (x, fold) => ({ ...x, fold, menu: !fold && menu && menu.id === x.id ? menu.k : '', opts: !fold && menu && menu.id === x.id && menu.k === 'later' ? laterOpts(x.task, L) : null });
  return [...(card ? [show(card, false)] : []), ...(eveCard ? [show(eveCard, !fresh(eveCard))] : []), ...(smCard ? [show(smCard, !fresh(smCard))] : []), ...shown.map((x) => show(x, true)), ...(rows.length > 2 ? [{ id: 'more', more: rows.length - 2 }] : [])];
}
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; if (tag === 'button') e.type = 'button'; return e; };
const opt = (name, right, go) => { const b = el('button', 'opt'); b.append(el('span', '', name)); if (right) b.append(el('small', '', right)); if (go) b.onclick = go; else b.disabled = true; return b; };
const WD = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'], WD2 = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
/* ответы «Не сегодня»: другой день, без даты, «Жду», не нужно; у привычки — только пропустить */
function outOpts(x) {
  const d = dayOf(now()), wd = (i) => new Date(now() - 4 * HOUR + i * 864e5).getDay(), go = (to) => () => { menu = null; push({ act: 'out', item: x.task.id, to }); };
  if (x.task.daily) return [opt('Пропустить сегодня', 'завтра вернётся', go('del'))];
  const days = el('div', 'days');
  [2, 3, 4, 5, 6].forEach((i) => { const b = el('button', '', WD2[wd(i)]); b.title = WD[wd(i)]; b.setAttribute('aria-label', WD[wd(i)]); b.onclick = go(plusDay(d, i)); days.append(b); });
  return [opt('Завтра', WD[wd(1)], go(plusDay(d, 1))), days, opt('Без даты', 'в «Дела»', go('none')), opt('Жду кого-то', '', go('wait')), opt('Уже не нужно', '', go('del'))];
}
let notesKey = '';
function paintNotes(list) {
  const key = JSON.stringify(list);
  if (key === notesKey) return;
  notesKey = key;
  $('notes').replaceChildren(...list.map((x) => {
    if (x.more) { const b = el('button', 'note fold'); b.append(el('i'), el('span', '', 'Ещё ' + x.more + ' ' + plural(x.more, 'ждёт', 'ждут', 'ждут') + ' ответа'), el('small', '', 'открыть')); b.onclick = () => native({ app: 'open' }); return b; }
    const eve = x.task ? '' : x.smk ? ' smk' : ' eve', hide = () => { keep(x.id, x.task ? { until: x.until } : { closed: true }); menu = null; paint(); };
    if (x.fold) { const b = el('button', 'note fold' + eve); b.append(el('i'), el('span', '', x.name), el('small', '', x.side)); b.onclick = () => { keep(x.id, { open: now() }); paint(); }; return b; }
    const c = el('section', 'note' + eve), r = el('div', 'row'), b = el('div', 'btns'), no = el('button', 'ic', '×'), ok = el('button', 'ok', x.ok);
    if (x.smk) {   // курение: «Покурил» / «Взял жвачку» и «Пропущу» — события того же вида, что у телефона, LifeOS применит их один раз
      const tap = (key) => () => { keep(x.id, { closed: true }); menu = null; const d = smokeData(); if (d) push({ act: 'smoke', ev: skAct(d, key, now(), null, 'm').ev }); };
      no.title = 'Убрать напоминание'; no.setAttribute('aria-label', no.title); no.onclick = hide; ok.onclick = tap(x.smk === 'go' ? 'smoke' : 'gum');
      const skip = el('button', '', 'Пропущу'); skip.onclick = tap('skip'); b.append(ok, skip);
      r.append(el('span', '', x.head), no); c.append(r, el('b', '', x.name)); if (x.sub) c.append(el('p', '', x.sub)); c.append(b);
      return c;
    }
    no.title = x.task ? (x.later ? 'Спрятать до ' + hm(x.until) : 'Спрятать на час') : 'Убрать напоминание'; no.setAttribute('aria-label', no.title); no.onclick = hide;
    ok.onclick = () => {
      keep(x.id, x.task ? { until: now() + HOUR } : { closed: true }); menu = null;
      if (x.task) push({ act: 'start', item: x.task.id, name: x.task.name, min: x.task.min || 0 }); else { push({ act: 'evening' }); native({ app: 'open' }); }
    };
    if (x.later) { const l = el('button', '', x.later); l.onclick = () => { keep(x.id, { until: x.until, open: 0 }); menu = null; paint(); }; b.append(l, ok); }
    else {
      const say = (label, cls, a) => { const d = el('button', cls, label); d.onclick = () => { menu = null; push({ item: x.task.id, ...a }); }; return d; }, done = say(x.met ? '✓ Состоялось' : '✓ Сделано', x.met ? 'ok' : '', { act: 'tick' });
      if (x.met) b.append(done, say('Отменилось', '', { act: 'out', to: 'del' })); else if (x.task.block > 1) b.append(ok); else b.append(ok, done);   // блок из нескольких дел одной кнопкой не закрываем
    }
    r.append(el('span', '', x.head), no); c.append(r, el('b', '', x.name)); if (x.sub) c.append(el('p', '', x.sub)); c.append(b);
    if (x.task) {
      const a = el('div', 'btns'), mk = (k, label) => { const m = el('button', x.menu === k ? 'on' : '', label + (x.menu === k ? ' ▴' : ' ▾')); m.setAttribute('aria-expanded', x.menu === k ? 'true' : 'false'); m.onclick = () => { menu = x.menu === k ? null : { id: x.id, k }; keep(x.id, { open: now() }); paint(); }; return m; };
      /* время уже прошло: «Позже» не спросишь, вместо него сразу «Завтра» */
      const tom = el('button', '', 'Завтра'); tom.onclick = () => { menu = null; push({ act: 'out', item: x.task.id, to: x.task.daily ? 'del' : plusDay(dayOf(now()), 1) }); };
      a.append(x.k === 'miss' ? tom : mk('later', 'Позже'), mk('out', 'Не сегодня')); c.append(a);
      if (x.menu) { const box = el('div', 'opts'); box.append(...(x.menu === 'out' ? outOpts(x) : x.opts.map((o) => opt(o.name, o.m ? hhmm(o.m) : o.why, o.m ? () => { menu = null; push({ act: 'later', item: x.task.id, time: hhmm(o.m), k: o.k, after: o.after || undefined, from: o.from == null ? undefined : hhmm(o.from) }); } : null)))); c.append(box); }
    }
    return c;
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
  const s = gate ? null : shown(), c = s && s.cur, L = !gate && today ? laneNow(s) : null;
  const key = c ? c.id + ':' + c.startedAt : '';
  if (hiddenFor && c && !c.pausedAt && key !== hiddenFor) hiddenFor = '';
  const late = c && !c.pausedAt && clock(c).over, upKey = late ? c.id + ':' + (c.dueAt || c.endsAt) : '';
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
    [['over', k.over], ['soon', !!k.soon], ['paused', !!c.pausedAt], ['small', line]].forEach(([n, on]) => $('card').classList.toggle(n, on));
    text('pause', c.pausedAt ? '▶ Продолжить' : '❚❚ Пауза');
    $('add5').hidden = $('add15').hidden = c.dueAt ? !k.over : !c.endsAt;
    $('time').title = c.dueAt ? 'Осталось до ' + hm(c.dueAt) : '';
    text('size', big ? '▴' : '▾'); $('size').title = big ? 'Только ближайшие' : 'Весь список'; $('size').setAttribute('aria-label', $('size').title);
    paintRows(s);
    $('up').hidden = !late; $('steps').hidden = $('next').hidden = late && !big;
    if (late) text('upNext', s.next[0] ? 'Дальше: ' + s.next[0].name + (s.next[0].min ? ', ' + s.next[0].min + ' мин' : '') : 'Это последняя задача');
    const home = k.over ? $('extra') : $('buttons'), other = k.over ? $('buttons') : $('extra');   // время вышло: «Готово» в одном ряду с «+5» и «+15»
    if ($('done').parentNode !== home) { home.append($('done')); other.append($('write')); }
    const rest = s.list.filter((x) => !x.done && x.id !== s.top && x.id !== c.id).reduce((a, x) => a + (x.min || 0), 0);
    $('end').hidden = !big || !c.endsAt;
    text('endTime', 'в ' + (s.mode === 'day' && L && L.rows.length ? hhmm(Math.max(...L.rows.map((r) => r.to))) : hm(Math.max(now(), now() + c.endsAt - (c.pausedAt || now())) + rest * 6e4)));
    const st = offline ? 'Нет связи с облаком' : s.wait && now() - s.wait > 12000 ? 'LifeOS не отвечает. Открой его, и отметка применится' : '';
    text('status', st); $('status').hidden = !st;
  }
  $('noteHead').hidden = !c;
  if (note) text('noteHint', writing === 1 ? 'Enter: в «Сегодня». Можно «позвонить завтра в 9»' : offline || !uid ? 'Запомнил, отправлю, когда будет связь: ' + wrote : 'Записал: ' + wrote);
  if (fin) {
    text('finTitle', { morning: 'Утро готово', evening: 'Вечер готов' }[s.fin.mode] || 'Фокус закончен');
    text('finCount', s.fin.n + ' ' + plural(s.fin.n, 'задача', 'задачи', 'задач')); text('finTime', dur(s.fin.ms));
  }
  paintNotes(gate || !today ? [] : notices(s, L));
  const start = acts.length && acts[acts.length - 1];   // «Начать» из карточки, а LifeOS молчит: программа откроет его, если он закрыт
  if (s && start && start.act === 'start' && start.name && s.wait && woken !== start.id && now() - start.at > 10000 && now() - start.at < 6e4) { woken = start.id; native({ app: 'wake' }); }
  const any = $('notes').childElementCount > 0, top = gate ? $('gate') : note ? $('note') : card ? $('card') : fin ? $('fin') : null;
  const t = top && top.getBoundingClientRect(), r = any ? $('all').getBoundingClientRect() : t, list = todays().tasks;
  const m = {
    show: !!r, top: t ? Math.ceil(t.height) : 0, w: r ? Math.ceil(r.width) : 0, h: r ? Math.ceil(r.height) : 0, gate, hidden: !!c && !!hiddenFor, typing: gate || writing === 1,
    cur: c ? { name: c.name, startedAt: c.startedAt, endsAt: c.dueAt || c.endsAt, pausedAt: c.pausedAt || 0 } : null,
    next: (s && s.next || []).map((n) => n.name),
    left: list.length, timed: (L ? L.rows : []).filter((r) => r.from > L.n && lnKey(r.x) != null).map((r) => ({ name: r.x.name, at: hhmm(r.from) })).slice(0, 12),
  };
  m.desk = gate ? null : deskModel(s, L);
  const j = JSON.stringify(m);
  if (j !== sent) { sent = j; native(m); }
}
/* виджет на рабочем столе (23.12, п. 163): страница desk.html сама ничего не читает и не пишет, показывает то, что собрано здесь.
   Идёт таймер — он; не идёт — первое в ленте; ниже два следующих и курение */
function deskModel(s, L) {
  if (!today && !(s && s.cur)) return null;
  const c = s && s.cur, d = dayOf(now()), { phase, quiet } = todays(), o = { cur: null, first: null, rows: [], say: '', stale: false, status: '', smoke: deskSmoke(now()) };
  const lane = quiet || !L ? [] : L.rows.filter((r) => !c || r.x.id !== c.id && r.x.id !== s.top), row = (r) => ({ name: r.x.name, side: hhmm(r.from) });
  if (c) {
    o.cur = { id: c.id, name: c.name, startedAt: c.startedAt, endsAt: c.endsAt || 0, dueAt: c.dueAt || 0, pausedAt: c.pausedAt || 0 };
    o.rows = (s.mode === 'day' ? lane.map(row) : s.next.map((x) => ({ name: x.name, side: x.min ? x.min + ' мин' : '' }))).slice(0, 2);
  } else if (lane.length) {
    const r = lane[0]; o.first = { id: r.x.id, name: r.x.name, min: r.x.min, at: r.from > L.n ? hhmm(r.from) : '' }; o.rows = lane.slice(1, 3).map(row);
  } else if (today.day !== d && plusDay(today.day, 1) !== d) { o.stale = true; o.say = 'Открой LifeOS, чтобы увидеть дела'; }
  else o.say = phase === 'closed' ? 'День закрыт' : phase === 'evening' ? 'Идёт вечер' : 'На сегодня дел нет';
  o.status = offline ? 'Нет связи с облаком' : s && s.wait && now() - s.wait > 12000 ? 'LifeOS не отвечает. Открой его, и отметка применится' : '';
  return o;
}
function deskSmoke(n) {
  if (!smoke || +smoke.hide > n) return null;
  const d = smokeData(), s = d && skNow(d, n), st = s && s.st, pl = s && s.plan;
  if (!st) return null;
  if (st.k === 0) { const k = skCleanDays(d, s.day); return { name: s.gumOn ? 'Жвачка до ' + hm(s.lastGum + SK.gum * 6e4) : s.gumNext ? (s.gumNext <= n ? 'Пора жвачку' : 'Жвачка в ' + hm(s.gumNext)) : 'Без сигарет', side: k ? k + ' ' + skDays(k) : '' }; }
  const side = st.k === 'm' ? s.n + ' ' + skCig(s.n) : s.n + ' из ' + st.n;
  return { side, name: st.k === 'm' ? 'Курение сегодня' : s.gumOn ? 'Жвачка до ' + hm(s.lastGum + SK.gum * 6e4) : !s.wake || !pl ? 'Курение: день не начат' : !pl.k ? 'Курение: на сегодня всё'
    : pl.k === 'c' ? (pl.due ? 'Курение: можно' : 'Курение: можно в ' + hm(pl.next)) : pl.due ? 'Курение: пора жвачку' : 'Жвачка в ' + hm(pl.next) };
}
/* нажатие в виджете: id — то дело, которое он показывал. Оно уже сменилось — чужое не трогаем */
function deskAct(k, id) {
  const s = shown(), c = s && s.cur;
  if (gate) return;
  if (c) { if (c.id !== id) return; if (k === 'done') act('done'); else if (k === 'pause') window.mini.toggle(); else if (k === 'add') act('add', { min: 15 }); return; }
  const r = today && laneNow(s).rows.find((x) => x.x.id === id);
  if (r && k === 'start') push({ act: 'start', item: id, name: r.x.name, min: r.x.min || 0 }); else if (r && k === 'done') push({ act: 'tick', item: id });
}
/* 21.12: курение. Тот же расчёт, что в LifeOS (smoke-core.js, копию кладёт build_v4.py); свои нажатия, которых LifeOS ещё не видел, — поверх */
function smokeData() {
  const v = smoke && smoke.v2;
  if (!v || typeof skInit !== 'function') return null;
  const d = skInit(JSON.parse(JSON.stringify(v))), seen = new Set(view && view.seen || []);
  acts.filter((a) => a.act === 'smoke' && !seen.has(a.id)).forEach((a) => (a.ev || []).forEach((e) => skApply(d, e)));
  return d;
}
/* карточка «Можно курить» / «Пора жвачку» — один раз на шаг плана; в замер, пока не нажато «Проснулся» и когда значок в LifeOS скрыт — молчим */
function smokeCard(n) {
  if (!smoke || +smoke.hide > n) return null;
  const d = smokeData();
  if (!d) return null;
  const s = skNow(d, n), pl = s.plan, st = s.st;
  if (!st || st.k === 'm' || s.ask || s.gumOn) return null;
  const card = (k, step, name, sub) => ({ id: 'smk@' + s.day + ':' + step, at: n, smk: k, name, head: 'Курение', sub, side: k === 'go' ? 'можно' : 'жвачка', ok: k === 'go' ? 'Покурил' : 'Взял жвачку' });
  if (st.k === 0) return s.gumNext && s.gumNext <= n ? card('gum', 'z' + s.gumNext, 'Пора взять жвачку', 'Не жди, пока потянет') : null;
  if (!s.wake || s.lapse || !pl || !pl.k || !pl.due) return null;
  const next = pl.q[pl.i + 1] ? skHm(pl.k === 'c' ? n + pl.gap : pl.next + pl.gap) : '';
  if (pl.k === 'c') return card('go', pl.i, 'Можно курить', next ? 'Потом ' + (pl.q[pl.i + 1] === 'g' ? 'жвачка' : 'сигарета') + ' в ' + next : 'Это последняя на сегодня');
  return card('gum', pl.i, 'Пора жвачку', pl.nextC ? 'Сигарета в ' + skHm(pl.nextC) : 'Сигарет на сегодня больше нет');
}
function push(a) {
  const both = new Set(today && today.seen || view && view.seen || []), seen = new Set((view && view.seen || []).filter((id) => both.has(id)));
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
  desk: (k, id) => deskAct(k, id),
};

const sb = window.supabase?.createClient('https://grdmuoeqxdcovgmxahmv.supabase.co', 'sb_publishable_tf9GYeFiGu3cw6hbDzs1Pg_i5EujOM4');
const T = 'lifeos_docs';
let uid = null, pulling = false, pulledAt = 0, chan = null;
const take = (row) => { if (!row || !row.data) return; if (row.id === 'mac-view' && !(view && view.updatedAt > row.data.updatedAt)) view = row.data; if (row.id === 'bot-app' && !(today && today.updatedAt > row.data.updatedAt)) today = row.data;
  if (row.id === 'bot-smoke' && !(smoke && smoke.updatedAt > row.data.updatedAt)) smoke = row.data; };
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
    const r = await sb.from(T).select('id,data').in('id', ['mac-view', 'bot-app', 'bot-smoke']);
    if (r.error) throw r.error;
    (r.data || []).forEach(take); offline = false;
    if (load('unsent', false)) send();
  } catch { offline = true; } finally { pulling = false; paint(); }
}
function listen() {
  if (chan) return;
  chan = sb.channel('mini-' + uid);
  ['mac-view', 'bot-app', 'bot-smoke'].forEach((id) => chan.on('postgres_changes', { event: '*', schema: 'public', table: T, filter: 'id=eq.' + id }, (p) => { take(p.new); paint(); }));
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
