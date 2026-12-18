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
let hiddenFor = '';                   // «×»: скрыто, пока таймер этой задачи не запустят заново
let gate = false, offline = false, sendTimer = 0;

/* то, что прислал LifeOS, плюс свои нажатия, которых он ещё не видел: окошко отвечает сразу, не дожидаясь облака */
function shown() {
  if (!view || view.day !== dayOf(now())) return null;
  const seen = new Set(view.seen || []);
  let cur = view.cur && { ...view.cur }, next = (view.next || []).slice(), fin = view.fin, wait = 0;
  acts.filter((a) => !seen.has(a.id) && now() - a.at < 12 * 36e5).forEach((a) => {
    if (!cur || cur.id !== a.item) return;
    wait = wait || a.at;
    if (a.act === 'pause') cur.pausedAt = a.at;
    else if (a.act === 'resume') { const gap = a.at - cur.pausedAt; cur.startedAt += gap; if (cur.endsAt) cur.endsAt += gap; cur.pausedAt = 0; }
    else if (a.act === 'done') {
      const n = next.shift();
      cur = n ? { ...n, at: a.at, startedAt: a.at, endsAt: n.min ? a.at + n.min * 6e4 : 0, pausedAt: 0 } : null;
    }
  });
  return { cur, next, fin: cur ? null : fin, wait, mode: view.mode };
}
function clock(c) {
  const t = c.pausedAt || now(), spent = t - c.startedAt;
  if (!c.endsAt) return { text: mmss(spent), over: false, part: 0 };
  const left = c.endsAt - t;
  return { text: left < 0 ? '+' + mmss(-left) : mmss(left), over: left < 0, part: left < 0 ? 1 : Math.min(1, spent / Math.max(1, c.endsAt - c.startedAt)) };
}
const text = (id, v) => { if ($(id).textContent !== v) $(id).textContent = v; };
let nextKey = '', sent = '';
function paint() {
  const s = gate ? null : shown(), c = s && s.cur;
  const key = c ? c.id + ':' + c.startedAt : '';
  if (hiddenFor && c && !c.pausedAt && key !== hiddenFor) hiddenFor = '';
  const card = !!c && !hiddenFor, fin = !c && !!s && !!s.fin && now() - s.fin.at < 5000;
  $('gate').hidden = !gate; $('card').hidden = !card; $('fin').hidden = !fin;
  if (c) {
    const k = clock(c);
    text('name', c.name); text('time', k.text);
    $('fill').style.width = (k.part * 100).toFixed(1) + '%';
    $('card').classList.toggle('over', k.over); $('card').classList.toggle('paused', !!c.pausedAt); $('card').classList.toggle('small', small);
    text('pause', c.pausedAt ? '▶ Продолжить' : '❚❚ Пауза');
    const nk = JSON.stringify(s.next);
    if (nk !== nextKey) {
      nextKey = nk;
      $('next').replaceChildren(...s.next.map((n) => { const l = document.createElement('div'), a = document.createElement('span'), b = document.createElement('span'); l.className = 'line'; a.textContent = n.name; b.textContent = n.min ? n.min + ' мин' : ''; l.append(a, b); return l; }));
    }
    const st = offline ? 'Нет связи с облаком' : s.wait && now() - s.wait > 12000 ? 'LifeOS не отвечает. Открой его, и отметка применится' : '';
    text('status', st); $('status').hidden = !st;
  }
  if (fin) {
    text('finTitle', { morning: 'Утро готово', evening: 'Вечер готов' }[s.fin.mode] || 'Фокус закончен');
    text('finCount', s.fin.n + ' ' + plural(s.fin.n, 'задача', 'задачи', 'задач')); text('finTime', dur(s.fin.ms));
  }
  const el = gate ? $('gate') : card ? $('card') : fin ? $('fin') : null, r = el && el.getBoundingClientRect();
  const list = today && today.day === dayOf(now()) ? (today.tasks || []).filter((t) => t.type === 'дела' && t.where === 'today' && !t.done) : [];
  const m = {
    show: !!el, w: r ? Math.ceil(r.width) : 0, h: r ? Math.ceil(r.height) : 0, gate, hidden: !!c && !!hiddenFor,
    cur: c ? { name: c.name, startedAt: c.startedAt, endsAt: c.endsAt, pausedAt: c.pausedAt || 0 } : null,
    next: (s && s.next || []).map((n) => n.name),
    left: list.length, timed: list.filter((t) => /^\d\d:\d\d$/.test(t.at || '')).sort((a, b) => a.at.localeCompare(b.at)).map((t) => ({ name: t.name, at: t.at })).slice(0, 12),
  };
  const j = JSON.stringify(m);
  if (j !== sent) { sent = j; native(m); }
}
function act(kind) {
  const s = shown(), c = s && s.cur;
  if (!c) return;
  acts.push({ id: now().toString(36) + Math.random().toString(36).slice(2, 7), at: now(), act: kind, item: c.id });
  acts = acts.slice(-20); store('acts', acts); store('unsent', true);
  paint(); send();
}
/* программа зовёт это из меню, по наведению и раз в несколько секунд, пока окошко скрыто */
window.mini = {
  act, toggle: () => act((shown()?.cur || {}).pausedAt ? 'resume' : 'pause'),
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
$('card').ondblclick = (e) => { if (e.target.closest('button')) return; small = !small; store('small', small); paint(); };
if (!window.webkit?.messageHandlers?.life) { document.addEventListener('mouseenter', () => window.mini.hover(true)); document.addEventListener('mouseleave', () => window.mini.hover(false)); }
paint(); pull();
setInterval(paint, 500);
setInterval(pull, 10000);
addEventListener('online', () => { pulledAt = 0; pull(); });
