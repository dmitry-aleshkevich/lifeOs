/* «Курение» на телефоне (OPEN п. 132): отдельная страница с иконкой. Расчёт и панель — core.js (собирается из v4/src/features/smoke-core.js).
   Читает bot-smoke (пишет LifeOS), пишет только smoke-phone — свои события. Без сети нажатия лежат в телефоне и уходят позже. INTEGRATION.md п. 0.13. */
const $ = (id) => document.getElementById(id);
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('lifeos.smoke.' + k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem('lifeos.smoke.' + k, JSON.stringify(v)); return true; } catch { return false; } };
const now = () => Date.now() + (window.__off || 0);

let base = load('base', null);      // последнее, что прислал LifeOS (bot-smoke.v2)
let mine = load('mine', []);        // события этого телефона
let unsent = load('unsent', false);
let crave = load('crave', null);
let d = null;
let syncing = false, again = false, timer = 0;

function rebuild() { // данные LifeOS + свои события, которых он ещё не видел
  d = skInit(JSON.parse(JSON.stringify(base || {})));
  mine.slice().sort((a, b) => a.at - b.at).forEach((e) => skApply(d, e));
}
function paint() { skPaint($('panel'), skView(d, now(), crave), tap); }
function setStatus(t) { if ($('status').textContent !== t) $('status').textContent = t; }

function tap(key) {
  key = skMore(key);
  if (!key) return;
  const r = skAct(d, key, now(), crave, 'f');
  crave = r.c; save('crave', crave);
  if (r.ev.length) {
    mine.push(...r.ev); unsent = true;
    if (!save('mine', mine)) setStatus('Память телефона полна: отметка может потеряться');
    save('unsent', true);
    r.ev.forEach((e) => skApply(d, e));
    clearTimeout(timer); timer = setTimeout(sync, 400);
  }
  paint();
}

const sb = window.supabase?.createClient('https://grdmuoeqxdcovgmxahmv.supabase.co', 'sb_publishable_tf9GYeFiGu3cw6hbDzs1Pg_i5EujOM4');
const T = 'lifeos_docs';
const showGate = (on) => { $('gate').hidden = !on; };

async function sync() {
  if (syncing) { again = true; return; }
  const offline = () => setStatus(unsent ? 'Нет связи. Отметки сохранены в телефоне' : 'Нет связи');
  if (!sb || navigator.onLine === false) { offline(); return; }
  syncing = true;
  try {
    const { data: auth, error: ae } = await sb.auth.getSession();
    if (ae) throw ae;
    if (!auth.session) { showGate(true); return; }
    showGate(false);
    const r = await sb.from(T).select('id,data').in('id', ['bot-smoke', 'smoke-phone']);
    if (r.error) throw r.error;
    const doc = (id) => (r.data || []).find((x) => x.id === id)?.data;
    const v2 = doc('bot-smoke')?.v2, remote = doc('smoke-phone')?.events || [];
    if (v2) { base = v2; save('base', base); }
    const have = new Set(mine.map((e) => e.id)), there = new Set(remote.map((e) => e.id));
    remote.forEach((e) => { if (!have.has(e.id)) mine.push(e); });
    // LifeOS уже взял событие и оно старше двух недель — больше не храним
    mine = mine.filter((e) => e.at > now() - 14 * 864e5 || !base?.seen?.[e.id]);
    save('mine', mine);
    const sent = mine.length;
    if (mine.some((e) => !there.has(e.id))) {
      const w = await sb.from(T).upsert({ user_id: auth.session.user.id, id: 'smoke-phone', data: { schema: 1, updatedAt: Date.now(), events: [...mine] }, updated_at: new Date().toISOString() });
      if (w.error) throw w.error;
    }
    if (mine.length === sent) { unsent = false; save('unsent', false); } else again = true;
    rebuild(); paint();
    setStatus(unsent ? 'Отправляю…' : 'Сохранено');
  } catch (e) { console.warn(e); offline(); } finally {
    syncing = false;
    if (again) { again = false; clearTimeout(timer); timer = setTimeout(sync, 400); }
  }
}

$('login').onsubmit = async (e) => {
  e.preventDefault();
  const button = $('login').querySelector('button');
  button.disabled = true; $('gateError').textContent = '';
  try {
    const { error } = await sb.auth.signInWithPassword({ email: $('email').value.trim(), password: $('password').value });
    if (error) $('gateError').textContent = error.status === 400 ? 'Неверная почта или пароль.' : 'Не удалось войти. Проверь интернет.';
    else { $('password').value = ''; showGate(false); sync(); }
  } catch { $('gateError').textContent = 'Не удалось войти. Проверь интернет.'; }
  button.disabled = false;
};

rebuild(); paint(); sync();
setInterval(paint, 1000);
setInterval(() => { if (!document.hidden) sync(); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { paint(); sync(); } });
['online', 'pageshow'].forEach((n) => addEventListener(n, sync));
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
