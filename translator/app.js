import { UI, LANGS } from './strings.js?v=9';
import { log, buildReport } from './report.js?v=9';
import { createTurn } from './turn.js?v=9';
import { prepare, attach } from './capture.js?v=9';
import { ICONS, LOGO, el, put, grow, wave, calm } from './look.js?v=9';

const VERSION = '2026-12-25.3';
const MAX_SECONDS = 120;
const HOLD_MS = 400;
const TALK_GAP = 2 * 3600_000; // молчали дольше двух часов — это новый разговор, прежний остаётся в «Ленте»
const $ = (id) => document.getElementById(id);
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(`lifeos.translator.${k}`)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(`lifeos.translator.${k}`, JSON.stringify(v)); } catch { /* не критично */ } };

/* Сторона 0 — я, сторона 1 — собеседник. Сторона задаёт язык ввода, поэтому язык нигде не угадываем.
   mode: idle → starting → recording → busy → idle, или idle → typing → busy → idle.
   active — кто вводит; draft — перевод того, что уже сказано, пока человек говорит.
   split — экран пополам, телефон на столе: reader — чья половина раскрыта (null — поровну), bottom — кто сидит у нижнего края.
   Без split оба смотрят с одной стороны: сверху разговор, внизу кнопка каждого языка. */
const langs = load('langs', ['ru', 'en']);
const sexes = load('sexes', ['', '']);
const S = { mode: 'idle', active: null, reader: null, bottom: 0, message: null, draft: null, error: null };
let history = load('history', []);
let split = load('split', false);
let eager = load('eager', false); // 25.12: переводить по ходу речи — только если включить: запросов в 4–5 раз больше. Вслух — только кнопкой у фразы
let rec = null, take = null, ctx = null, playing = null, playToken = 0;
let phrase = 0; // номер фразы: у каждой своё место на экране и свой размер текста, пока она растёт, они не меняются
log('open', { v: VERSION });

// ---------- половины ----------
const setIcon = (node, name) => { if (node.dataset.icon !== name || !node.firstChild) { node.dataset.icon = name; node.innerHTML = ICONS[name]; } };
document.querySelectorAll('[data-icon]').forEach((node) => setIcon(node, node.dataset.icon));
document.querySelector('#login .logo').outerHTML = LOGO;
const halves = [0, 1].map((side) => {
  const root = el('section', `half s${side}`);
  root.innerHTML = `<div class="text"><div><p class="own" dir="auto"></p><p class="sub" dir="auto"></p></div></div><p class="note" role="status" dir="auto"></p>
    <div class="row"><button type="button" class="mic main"><canvas></canvas><b class="time"></b><i class="disc"><svg class="ring" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" pathLength="1"/></svg><i></i></i><span></span></button><button type="button" class="keys"></button><button type="button" class="play">${ICONS.say}</button></div>`;
  const q = (s) => root.querySelector(s);
  const h = { root, text: q('.text'), own: q('.own'), sub: q('.sub'), note: q('.note'), mic: q('.mic'), micIcon: q('.disc i'), micText: q('.mic span'), time: q('.time'), wave: wave(q('canvas')), keys: q('.keys'), play: q('.play') };
  $('table').append(root);
  new ResizeObserver(() => { if (split) fit(h); }).observe(h.text);
  h.text.onclick = () => { if (S.mode === 'idle' && S.message) { S.reader = S.reader === null ? side : null; render(); } };
  h.keys.onclick = (e) => { if (S.mode === 'recording') cancelRecording(); else if (!late(side, e)) openComposer(side); };
  h.play.onclick = () => { if (S.mode === 'idle' && S.message) speak(S.message); };
  bindMic(h.mic, side);
  return h;
});
const SIZES = { open: [30, 22], even: [30, 22], mini: [18] }, SHARE = { open: 2.6 / 3.6, even: 1 / 2, mini: 1 / 3.6 }; // доли — как flex-grow в style.css
function fit(h) { // крупно, а перевод не влез — один раз мельче, дальше прокрутка. Обратно не увеличиваем: фразу уже читают
  const kind = ['open', 'mini'].find((x) => h.root.classList.contains(x)) ?? 'even', key = `${h.phrase} ${kind} ${innerWidth}x${innerHeight}`;
  if (h.key !== key) Object.assign(h, { key, step: 0 });
  // половина раскрывается плавно, а размер текста нужен сразу для раскрытой
  const both = halves[0].root.offsetHeight + halves[1].root.offsetHeight, room = h.text.clientHeight + both * SHARE[kind] - h.root.offsetHeight;
  while (h.own.style.fontSize = `${SIZES[kind][h.step]}px`, h.step < SIZES[kind].length - 1 && h.own.offsetHeight > room + 1) h.step++;
}
const pen = el('canvas').getContext('2d');
function sizeNames() { // ширина названий языков — чтобы оба поместились в кнопки одним размером
  pen.font = `700 17px ${getComputedStyle(document.body).fontFamily}`;
  $('table').style.setProperty('--k', (Math.max(...langs.map((l) => pen.measureText(UI[l].name).width)) / 17 + 0.1).toFixed(2));
}
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function status(side) { // что происходит, словами стороны side
  const ui = UI[langs[side]], mine = S.active === side;
  if (S.mode === 'busy') return ui.busy;
  if (S.mode === 'idle') return '';
  return !mine ? ui.other : S.mode === 'starting' ? '…' : ui.listen; // «Слушаю» — только когда микрофон уже включён
}
function render() {
  const m = S.draft ?? S.message, working = S.mode !== 'idle';
  const live = ['starting', 'recording'].includes(S.mode) ? S.active : null; // чья кнопка сейчас — полоса записи
  $('table').classList.toggle('one', !split);
  $('table').dataset.live = live ?? '';
  $('chat').hidden = split;
  halves.forEach((h, side) => {
    const ui = UI[langs[side]], mine = S.active === side;
    h.root.classList.toggle('flip', split && S.bottom !== side);
    h.root.classList.toggle('open', split && S.reader === side);
    h.root.classList.toggle('mini', split && S.reader !== null && S.reader !== side);
    h.root.classList.toggle('live', live === side);
    h.root.classList.toggle('aside', !split && live === 1 - side);
    h.root.lang = langs[side];
    const same = m && (side === m.from);
    const hint = !m && !working && !S.error; // разговора ещё нет: каждому — подсказка на его языке
    const next = h.phrase !== phrase && (S.draft || !working); // прежняя фраза стоит нетронутой, пока у новой не появились слова: её ещё могут читать
    if (next) h.phrase = phrase;
    const set = S.draft || !next ? grow : put; // показанное стоит, новое проявляется в конце
    set(h.own, m ? (same ? m.original : m.translation) : hint ? ui.hint : '', m ? (same ? m.source : m.target) : langs[side]);
    set(h.sub, m ? (same ? m.translation : m.original) : hint ? ui.after : '', m ? (same ? m.target : m.source) : langs[side]);
    let note = '';
    if (S.error) note = side === 0 ? S.error : S.active === 1 ? ui.retry : '';
    if (working) note = status(side);
    put(h.note, note, langs[side]);
    h.note.classList.toggle('error', Boolean(S.error) && !working);
    const recording = mine && S.mode === 'recording';
    h.mic.classList.toggle('rec', recording);
    h.mic.disabled = working && !(mine ? recording || S.mode === 'starting' : S.mode === 'recording' && S.draft); // перевод уже виден — собеседник может отвечать
    h.mic.classList.toggle('wait', mine && (S.mode === 'starting' || S.mode === 'busy'));
    setIcon(h.micIcon, recording ? 'done' : 'mic');
    put(h.micText, split ? ui.speak : ui.name, langs[side]);
    h.mic.ariaLabel = recording ? ui.done : null;
    h.keys.disabled = working && !recording;
    setIcon(h.keys, recording ? 'cancel' : 'keys'); // во время записи — выбросить её
    h.keys.setAttribute('aria-label', recording ? ui.cancel : `${LANGS[langs[side]]}: написать`);
    h.play.hidden = S.reader !== side;
    h.play.disabled = working;
    h.play.setAttribute('aria-label', 'Повторить вслух');
    if (split) fit(h);
    if (next) h.text.scrollTop = 0;
    if (S.draft && S.reader === 1 - side) h.text.scrollTop = h.text.scrollHeight; // говорящему важны последние слова: верно ли расслышано
  });
  if (split) place = null; else renderChat();
  $('split').setAttribute('aria-pressed', split);
  $('swap').hidden = !split;
  for (const id of ['openFeed', 'openSetup', 'openMoney', 'swap', 'split']) $(id).disabled = working;
}

// ---------- разговор на одном экране ----------
const dots = () => { const d = el('span', 'dots'); d.append(el('i'), el('i'), el('i')); return d; };
function bubble(m, live = false) { // live — фраза ещё растёт
  const box = el('article', `msg ${m.side}`), translation = el('p', 'own'), foot = el('div', 'foot'), original = el('p', 'sub');
  original.dir = translation.dir = 'auto';
  foot.append(original);
  if (live) foot.append(dots()); // точки на месте кнопки, чтобы потом ничего не сдвинулось
  else {
    const play = el('button', 'say');
    play.type = 'button';
    play.innerHTML = ICONS.say;
    play.setAttribute('aria-label', 'Озвучить');
    play.onclick = () => { if (S.mode === 'idle') speak(m); };
    foot.append(play);
  }
  box.append(translation, foot); // сначала перевод: длинную фразу читают с него
  write(box, m, live ? grow : put);
  return box;
}
function write(box, m, how = grow) {
  how(box.querySelector('.own'), m.translation, m.target);
  how(box.querySelector('.sub'), m.original, m.source);
}
function currentTalk() {
  let next = Date.now(), from = history.length;
  while (from > 0 && next - (history[from - 1].at ?? 0) <= TALK_GAP) next = history[--from].at;
  return history.slice(from);
}
const lastPhrase = () => { const m = currentTalk().at(-1); return m && langs.includes(m.source) && langs.includes(m.target) ? { from: m.side === 'b' ? 1 : 0, ...m } : null; };
let drawn = null, shown = null; // какой разговор уже нарисован; какой черновик сейчас на экране
let place = null;               // место фразы, которую сейчас говорят или читают: phrase — её номер, at — где она в разговоре, top — куда прокручен разговор
const rows = () => [...document.querySelectorAll('#talk .msg, #draft .msg')];
/* Фраза стоит на месте и растёт вниз: собеседник читает начало, пока говорят конец. Новая встаёт в верхней трети, над ней — столько прежних, сколько там помещается.
   Не влезла до низа — один раз поднимаем её к верхнему краю. Дальше листают пальцем, сам экран больше не двигается. */
function renderChat() {
  const list = currentTalk(), key = `${list.length} ${list.at(-1)?.at}`, chat = $('chat'), box = $('status'), parts = [$('talk'), $('draft'), box];
  const was = rows().map((e) => e.getBoundingClientRect().top), first = place === null, old = $('draft').firstElementChild;
  parts.forEach((x) => x.getAnimations().forEach((a) => a.cancel())); // место считаем без незаконченного движения
  if (key !== drawn) {
    drawn = key;
    $('talk').replaceChildren(...list.map((m) => bubble(m)));
    if (old && !S.draft && list.length) { // черновик стал готовой фразой: его слова переносим как есть (Safari иначе чуть сдвигает буквы), последние проявляются
      const last = $('talk').lastElementChild;
      for (const part of ['.own', '.sub']) last.querySelector(part).replaceChildren(...[...old.querySelector(part).childNodes].map((word) => Object.assign(word, { className: '' })));
      write(last, list.at(-1));
    }
  }
  if (S.draft !== shown) {
    if (S.draft && old && S.mode !== 'idle') write(old, S.draft); else $('draft').replaceChildren(...(S.draft ? [bubble(S.draft, S.mode !== 'idle')] : []));
    shown = S.draft;
  }
  const note = (side, cls, ...content) => { // строка вместо фразы: подсказка, «Слушаю…», ошибка
    const p = el('div', `msg ${side ? 'b' : 'a'} ${cls}`);
    p.lang = langs[side];
    p.append(...content.map((x, i) => { if (typeof x !== 'string') return x; const line = el('p', i ? 'sub' : 'own', x); line.dir = 'auto'; return line; }));
    return p;
  };
  const lines = [], hello = !list.length && !S.draft && !S.error && S.mode === 'idle';
  if (S.mode !== 'idle' && S.mode !== 'typing') { if (!S.draft) lines.push(note(S.active, 'now', ...[S.mode === 'starting' ? '' : status(S.active).replace('…', '')].filter(Boolean), dots())); }
  else if (S.error) lines.push(...(S.active === 1 ? [note(1, 'error', UI[langs[1]].retry)] : []), note(0, 'error', S.error));
  else if (hello) { // начало разговора: каждому — подсказка на его языке, над его кнопкой
    const logo = el('div', 'hello');
    logo.innerHTML = LOGO;
    lines.push(logo, ...[1, 0].map((side) => note(side, 'hint', UI[langs[side]].hint, UI[langs[side]].after)));
  }
  box.replaceChildren(...lines);

  const css = getComputedStyle(chat), pad = parseFloat(css.paddingTop), view = chat.clientHeight, all = [...rows(), ...lines];
  const top = (e) => e.offsetTop - chat.offsetTop - pad, bottom = (e) => top(e) + pad + e.offsetHeight + parseFloat(css.paddingBottom);
  const now = all[S.draft ? rows().length - 1 : lines.length ? all.length - lines.length : all.length - 1];
  if (hello || !now) {
    place = { phrase, at: 0, top: 0 };
    chat.style.removeProperty('--room');
    chat.scrollTop = 0;
  }
  else {
    const same = place?.phrase === phrase, still = same && Math.abs(chat.scrollTop - place.top) < 8; // still — разговор не листали
    if (!same) { // новая фраза
      const third = view * 0.35, above = all.slice(0, all.indexOf(now)).find((e) => top(now) - top(e) <= third);
      place = { phrase, top: Math.max(0, above ? top(above) : top(now) - third) };
    } else place.top = Math.max(0, place.top + top(now) - place.at); // над ней что-то изменилось — сама она остаётся на месте
    if ((!same || still) && bottom(now) > place.top + view) place.top = Math.max(place.top, top(now)); // не влезла — поднимаем к верхнему краю
    if (S.error) place.top = Math.max(place.top, bottom(all.at(-1)) - view); // ошибку должно быть видно
    const to = !same || still || S.error ? place.top : chat.scrollTop + top(now) - place.at;
    place.at = top(now);
    // пустое место снизу: фразе есть куда расти. +2 — размеры округлены: впритык прокрутка упиралась в край, и фраза дрожала на 1 px
    chat.style.setProperty('--room', `${place.top ? Math.max(0, place.top + view - bottom(all.at(-1)) + 2) : 0}px`);
    chat.scrollTop = to;
  }
  // остальное не прыгает, а съезжает
  const is = rows().map((e) => e.getBoundingClientRect().top), i = Math.min(was.length, is.length) - 1, shift = i < 0 || first || calm.matches ? 0 : was[i] - is[i];
  if (Math.abs(shift) > 2) for (const part of parts) part.animate([{ transform: `translateY(${shift}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
new ResizeObserver(() => { if (!split && place) { place = null; renderChat(); } }).observe($('chat'));

// ---------- сервер ----------
// Ключ Gemini лежит только в облачной функции translate (репозиторий morning-bot). Она пускает вошедшего в LifeOS.
const sb = window.supabase?.createClient('https://grdmuoeqxdcovgmxahmv.supabase.co', 'sb_publishable_tf9GYeFiGu3cw6hbDzs1Pg_i5EujOM4');
const ERRORS = {
  limit: 'Дневной лимит переводов исчерпан.', credits: 'На счёте Gemini кончились деньги. Пополни его на aistudio.google.com.', busy: 'Лимит запросов Google исчерпан. Подожди немного.',
  timeout: 'Google не ответил вовремя. Попробуй ещё раз.', format: 'Не удалось разобрать ответ. Повтори фразу.',
  payload: 'Слишком длинная фраза.', 'no-key': 'На сервере нет ключа Gemini.', 'bad-key': 'Google не принял ключ на сервере.',
};
const showGate = (on) => { $('gate').hidden = !on; };
const LIMIT_MS = { ping: 10_000, translate: 30_000, speak: 45_000, usage: 10_000 };
async function post(mode, body) {
  const began = performance.now();
  const ms = () => Math.round(performance.now() - began);
  let timer;
  const { data, error } = await Promise.race([
    sb.functions.invoke('translate', { body: { mode, ...body } }),
    new Promise((ok) => { timer = setTimeout(() => ok({ data: { error: 'timeout' } }), LIMIT_MS[mode]); }),
  ]).finally(() => clearTimeout(timer));
  if (!error && data?.ok) { log(`${mode}.ok`, { ms: ms(), ...(data.t && { srv: data.t.join('/') }), ...(data.backup && { backup: 1 }) }); return data; }
  const reply = data ?? await error?.context?.json?.().catch(() => null);
  log(`${mode}.fail`, { ms: ms(), error: reply?.error ?? error?.name ?? '?', http: error?.context?.status ?? '', google: reply?.google ?? '' });
  if (error?.name === 'FunctionsFetchError') throw new Error('Нет связи. Проверь интернет.');
  if (reply?.error === 'auth') { showGate(true); throw new Error('Войди ещё раз.'); }
  throw new Error(ERRORS[reply?.error] || 'Сервер переводчика не ответил. Попробуй ещё раз.');
}
$('login').onsubmit = async (e) => {
  e.preventDefault();
  const button = e.submitter ?? $('login').querySelector('button');
  button.disabled = true;
  $('gateError').textContent = '';
  const { error } = await sb.auth.signInWithPassword({ email: $('email').value.trim(), password: $('password').value });
  button.disabled = false;
  if (error) { $('gateError').textContent = error.status === 400 ? 'Неверная почта или пароль.' : 'Не удалось войти. Проверь интернет.'; return; }
  $('password').value = '';
  showGate(false);
};
const toBase64 = (blob) => new Promise((ok, fail) => {
  const r = new FileReader();
  r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1));
  r.onerror = () => fail(new Error('Не удалось прочитать запись.'));
  r.readAsDataURL(blob);
});

// ---------- звук ----------
function unlockAudio() { // вызывать из нажатия, иначе браузер не даст проиграть звук
  ctx ??= new AudioContext();
  prepare(ctx);
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
/* 25.12 (п. 172): после звонка или другого приложения айфон усыпляет звук страницы, и resume() его не будит. Запись при этом идёт,
   но страница не слышит ни речи, ни пауз: перевода по ходу нет, сама запись не кончается. Проверяем, идут ли у звука часы; стоят — берём новый. */
let deaf = false; // прошлая запись не услышала ни звука
const ticking = async (c) => {
  const from = c.currentTime, till = performance.now() + 700;
  while (performance.now() < till) {
    if (c.state === 'running' && c.currentTime > from) return true;
    await new Promise((ok) => setTimeout(ok, 20));
  }
  return false;
};
async function liveAudio() {
  if (!deaf && await ticking(ctx)) return;
  log('audio.new', { why: deaf ? 'deaf' : 'asleep', was: ctx.state });
  deaf = false;
  ctx.close().catch(() => {});
  ctx = new AudioContext();
  ctx.resume().catch(() => {});
  await ticking(ctx);
}
function audioMode(type) { // iPhone: громкий динамик и звук даже в беззвучном режиме
  try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { /* не поддерживается */ }
}
function stopPlayback() {
  playToken++;
  try { playing?.stop(); } catch { /* уже остановлен */ }
  playing = null;
  window.speechSynthesis?.cancel();
}
async function speak(m) {
  unlockAudio();
  stopPlayback();
  const token = playToken;
  try {
    const { audio } = await post('speak', { text: m.translation });
    const buf = await ctx.decodeAudioData(Uint8Array.from(atob(audio), (c) => c.charCodeAt(0)).buffer);
    if (token !== playToken) return;
    playing = ctx.createBufferSource();
    playing.buffer = buf;
    playing.connect(ctx.destination);
    playing.start();
    log('play', { sec: buf.duration.toFixed(1), ctx: ctx.state });
  } catch (e) {
    if (token !== playToken) return;
    log('play.system', { msg: e.message, can: Boolean(window.speechSynthesis) });
    if (!window.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(m.translation); // запасной вариант: системный голос
    u.lang = m.target;
    speechSynthesis.speak(u);
  }
}

// Любой звук → WAV 16 кГц моно, который Google точно принимает
async function toWav(src) {
  const rate = 16000;
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(src.duration * rate)), rate);
  const node = off.createBufferSource();
  node.buffer = src;
  node.connect(off.destination);
  node.start();
  const pcm = (await off.startRendering()).getChannelData(0);
  const v = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); str(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, pcm.length * 2, true);
  let peak = 0;
  pcm.forEach((x, i) => {
    peak = Math.max(peak, Math.abs(x));
    v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true);
  });
  return { wav: new Blob([v], { type: 'audio/wav' }), peak };
}

// ---------- перевод ----------
function ask(side, input) {
  const other = 1 - side;
  return post('translate', { a: langs[0], b: langs[1], from: langs[side], ...(sexes[side] && { me: sexes[side] }), ...(sexes[other] && { you: sexes[other] }), ...input });
}
const message = (side, r) => ({ source: langs[side], target: langs[1 - side], original: r.original, translation: r.translation, side: side ? 'b' : 'a', from: side });
function keep(side, r) { // фраза попадает в разговор
  const m = { ...message(side, r), at: Date.now() };
  history = [...history, m].slice(-200);
  save('history', history);
  Object.assign(S, { mode: 'idle', message: m, draft: null, reader: 1 - side });
  return m;
}
async function run(side, getReply) {
  Object.assign(S, { mode: 'busy', active: side, error: null });
  render();
  try {
    const r = await getReply();
    if (!r.original || !r.translation) throw new Error('Не расслышал речь. Попробуй ещё раз.');
    keep(side, r);
  } catch (e) {
    log('fail', { side, msg: e.message });
    Object.assign(S, { mode: 'idle', error: e.message, draft: S.draft && { ...S.draft } }); // что успели перевести, остаётся на экране
  }
  render();
  return !S.error;
}

// ---------- запись ----------
/* Пока человек говорит, на паузах всё сказанное уходит переводиться, а запись идёт дальше. Вместе со звуком сервер получает то, что уже на экране,
   и только дописывает: собеседник читает начало, пока говорят конец. Замолчал — последний ответ покрывает всю речь, он и есть готовый перевод. Правила — в turn.js. */
function question(t, sound, end, whole = false) { // sound — звук с начала записи до места end; whole — запись кончилась, это она вся
  const got = t.turn.draft(end), { original, translation } = t.turn.said;
  t.last = (async () => {
    const { wav, peak } = await sound;
    if (peak < 0.005) throw new Error('Не расслышал речь. Говори ближе к телефону.'); // в тишине модель выдумывает слова
    if (whole) log('send', { sec: (end / 1000).toFixed(1), peak: peak.toFixed(3) });
    got(await ask(t.side, { audio: await toBase64(wav), ...(translation && { shown: { original, translation } }) }));
    log('heard', { upto: (end / 1000).toFixed(1), words: t.turn.said.original.split(/\s+/).length, ...(t.turn.said.done === false && { done: 0 }) });
  })();
  t.last.catch(() => got(null));
  return t.last;
}
function sendDraft(t, copy, end) {
  const sound = toWav(copy.buffer(copy.seconds() - (t.turn.now - end) / 1000));
  question(t, sound, end).then(() => {
    if (take !== t || t.dropped || !['recording', 'busy'].includes(S.mode) || !t.turn.said.translation) return;
    S.draft = message(t.side, t.turn.said);
    if (split) S.reader = 1 - t.side; // половина собеседника раскрывается с первых слов
    render();
  }, () => { /* в конце спросим ещё раз */ });
}
async function startRecording(side) {
  unlockAudio();
  stopPlayback();
  keepAwake();
  post('ping').catch(() => { /* сервер просыпается и проверяет вход, пока человек говорит */ });
  const turn = createTurn(langs[side], !eager), t = take = { side, turn, last: null, why: 'tap', dropped: false, before: { reader: S.reader, place, phrase } };
  phrase++;
  Object.assign(S, { mode: 'starting', active: side, draft: null, error: null });
  render();
  const pressed = performance.now();
  let stream;
  try {
    if (!navigator.mediaDevices) throw new Error('Микрофон доступен только по HTTPS.');
    audioMode('play-and-record');
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    await liveAudio();
    const canCopy = await prepare(ctx);
    const recorder = new MediaRecorder(stream);
    const chunks = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    const source = ctx.createMediaStreamSource(stream);
    const copy = canCopy ? attach(ctx, source) : null;
    // громкость меряем только в полосе голоса: гул улицы и мотоциклов ниже
    const meter = new AnalyserNode(ctx, { fftSize: 4096 });
    source.connect(new BiquadFilterNode(ctx, { type: 'highpass', frequency: 200 })).connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 3400 })).connect(meter);
    const samples = new Float32Array(meter.fftSize);
    const began = performance.now(), { mic, time, wave: sound } = halves[side];
    let last = began;
    sound.start();
    const timer = setInterval(() => {
      if (recorder.state !== 'recording') return;
      const now = performance.now(), sec = (now - began) / 1000;
      meter.getFloatTimeDomainData(samples);
      const rms = Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length);
      const db = 20 * Math.log10(rms + 1e-6);
      turn.hear(db, Math.min(200, now - last));
      last = now;
      sound.push(Math.max(0, Math.min(1, (db + 55) / 45)) ** 1.6);
      mic.style.setProperty('--rest', held ? 0 : turn.rest.toFixed(2));
      if (time.textContent !== clock(sec)) time.textContent = clock(sec);
      if (sec >= MAX_SECONDS) { stopRecording('limit'); return; }
      const end = copy && turn.due();
      if (end) sendDraft(t, copy, end);
      const over = held ? null : turn.over(); // кнопку держат: закончит отпускание
      if (over) stopRecording(over);
    }, 50);
    recorder.onstop = () => {
      clearInterval(timer);
      sound.stop();
      time.textContent = '';
      mic.style.removeProperty('--rest');
      source.disconnect();
      copy?.stop();
      stream.getTracks().forEach((x) => x.stop());
      if (t.why !== 'next') audioMode('playback');
      rec = null;
      const sec = (performance.now() - began) / 1000, covered = turn.stop();
      deaf = sec > 1 && turn.deaf;
      log('rec.stop', { side, why: t.dropped ? 'cancel' : t.why, sec: sec.toFixed(1), ...turn.info, drafts: turn.drafts, copy: copy ? copy.seconds().toFixed(1) : 'нет' });
      if (t.dropped) { // запись выбросили — экран возвращается, каким был
        ({ place, phrase } = t.before);
        halves.forEach((h) => { h.phrase = null; });
        Object.assign(S, { mode: 'idle', draft: null, reader: t.before.reader });
        render();
        return;
      }
      const finish = async () => { // перевести то, чего ещё нет на экране
        if (sec < 0.3) throw new Error('Запись слишком короткая. Попробуй ещё раз.');
        if (t.why === 'same' || (covered && await t.last.then(() => true, () => false))) return turn.said;
        const sound = toWav(copy && !turn.deaf && copy.seconds() > sec * 0.8 ? copy.buffer() : await decode(new Blob(chunks, { type: recorder.mimeType })));
        await question(t, sound, turn.now, true);
        return turn.said;
      };
      if (t.why === 'next') { // собеседник прочитал перевод и уже отвечает
        const m = keep(side, turn.said);
        finish().then((r) => { // конец фразы мог быть ещё в пути: тогда дополняем её
          if (r.original === m.original) return;
          Object.assign(m, { original: r.original, translation: r.translation });
          save('history', history);
          drawn = null;
          render();
        }, () => { /* останется то, что уже было на экране */ });
        startRecording(1 - side);
        return;
      }
      run(side, finish);
    };
    recorder.start();
    rec = recorder;
    S.mode = 'recording';
    log('rec.start', { side, lang: langs[side], wait: Math.round(began - pressed), ctx: ctx.state, rate: ctx.sampleRate });
    render();
    if (t.dropped) recorder.stop();
  } catch (e) {
    stream?.getTracks().forEach((x) => x.stop());
    audioMode('playback');
    log('mic.fail', { name: e.name, msg: e.message });
    const text = { NotAllowedError: 'Нет доступа к микрофону. Разреши его в настройках браузера.', NotFoundError: 'Микрофон не найден.' }[e.name];
    Object.assign(S, { mode: 'idle', error: text || e.message });
    render();
  }
}
const decode = async (blob) => {
  try { return await ctx.decodeAudioData(await blob.arrayBuffer()); } catch (e) {
    log('wav.fail', { msg: e.message, type: blob.type });
    throw new Error('Запись слишком короткая. Попробуй ещё раз.');
  }
};
let ended = null; // запись кончилась сама: когда и где была её полоса
function stopRecording(why = 'tap') {
  if (S.mode !== 'recording' || rec?.state !== 'recording') return;
  take.why = why;
  if (why === 'silence' || why === 'same') ended = { at: performance.now(), box: halves[S.active].mic.getBoundingClientRect() };
  rec.stop();
}
// Палец шёл к ✓ или ✕, а запись кончилась сама и кнопки вернулись на места: опоздавшее нажатие ничего не включает
function late(side, e) {
  if (!ended || performance.now() - ended.at > (side === S.active ? 700 : 400)) return false; // собеседнику ждать меньше: он мог нажать и всерьёз
  const { left, right, top, bottom } = ended.box, x = e.clientX, y = e.clientY;
  return e.type === 'click' && !e.detail ? side === S.active : x > left && x < right && y > top && y < bottom;
}
function cancelRecording() {
  if (S.mode !== 'recording' && S.mode !== 'starting') return;
  take.dropped = true;
  stopRecording();
}

// Короткое нажатие: запись, пока человек не замолчит или не нажмёт ещё раз. Удержание: до отпускания, тишина не считается.
let held = null; // какую кнопку сейчас держат и с какого момента
function press(side, e) {
  if (S.mode === 'recording' && S.active === side) { stopRecording(); return; }
  const reply = S.mode === 'recording' && S.draft;
  if (!reply && (S.mode !== 'idle' || late(side, e))) return;
  held = { side, at: performance.now() };
  if (reply) stopRecording('next'); else startRecording(side);
}
function release(side) {
  if (held?.side !== side) return;
  const long = performance.now() - held.at > HOLD_MS;
  held = null;
  if (long && S.active === side) stopRecording('release'); // микрофон ещё не включился — запись пойдёт как по нажатию
}
function bindMic(button, side) {
  button.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || button.disabled) return;
    try { button.setPointerCapture(e.pointerId); } catch { /* не страшно */ }
    press(side, e);
  });
  button.addEventListener('pointerup', () => release(side));
  button.addEventListener('pointercancel', () => release(side));
  button.addEventListener('click', (e) => { if (e.detail === 0) { press(side, e); held = null; } }); // клавиатура
  button.addEventListener('contextmenu', (e) => e.preventDefault());
}

// Пока приложение открыто, экран не гаснет (просим по нажатию и после возвращения в приложение)
let lock = null;
async function keepAwake() {
  if (!navigator.wakeLock || (lock && !lock.released)) return;
  try { lock = await navigator.wakeLock.request('screen'); } catch (e) { log('wake.fail', { msg: e.message }); }
}
addEventListener('click', keepAwake);
document.addEventListener('visibilitychange', () => {
  log(document.visibilityState);
  if (document.visibilityState === 'visible') keepAwake();
});

// ---------- клавиатура ----------
// Клавиатура телефона всегда у нижнего края, поэтому кто пишет, тот и сидит внизу: телефон разворачивают к нему.
const composer = $('composer'), textEl = $('text');
let bottomBefore = 0;
function openComposer(side) {
  if (S.mode !== 'idle') return;
  stopPlayback();
  const ui = UI[langs[side]];
  bottomBefore = S.bottom;
  put($('turn'), !split || S.bottom === side ? ui.name : ui.turn, langs[side]);
  const m = S.message ?? lastPhrase(), mine = m?.side === (side ? 'b' : 'a'); // на что отвечаем
  put($('reply'), m ? (mine ? m.original : m.translation) : '', langs[side]);
  $('reply').className = m ? `msg ${m.side}` : '';
  $('typeCancel').textContent = ui.cancel;
  $('typeSend').textContent = ui.send;
  textEl.placeholder = `${ui.name}…`;
  textEl.lang = langs[side];
  textEl.dir = 'auto';
  composer.className = `s${side}`;
  composer.hidden = false;
  Object.assign(S, { mode: 'typing', active: side, draft: null, error: null, ...(split && { bottom: side }) });
  placeComposer();
  textEl.focus(); // сразу в нажатии, иначе айфон не покажет клавиатуру
  log('type.open', { side });
  render();
}
function placeComposer() {
  const v = window.visualViewport;
  if (composer.hidden || !v) return;
  composer.style.height = `${v.height}px`;
  composer.style.top = `${v.offsetTop}px`;
}
visualViewport?.addEventListener('resize', placeComposer);
visualViewport?.addEventListener('scroll', placeComposer);
function closeComposer() {
  textEl.blur();
  composer.hidden = true;
  scrollTo(0, 0);
}
$('typeCancel').onclick = () => {
  closeComposer();
  textEl.value = '';
  Object.assign(S, { mode: 'idle', bottom: bottomBefore });
  render();
};
composer.onsubmit = async (e) => {
  e.preventDefault();
  const text = textEl.value.trim();
  if (!text || S.mode !== 'typing') return;
  unlockAudio();
  closeComposer();
  log('type.send', { side: S.active, len: text.length });
  const side = S.active;
  phrase++;
  if (await run(side, () => ask(side, { text }))) textEl.value = ''; // при ошибке набранное остаётся
};
textEl.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) composer.requestSubmit(); });

// ---------- полоса посередине ----------
document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });
$('swap').onclick = () => { S.bottom = 1 - S.bottom; render(); };
$('split').onclick = () => {
  split = !split;
  save('split', split);
  Object.assign(S, { reader: null, error: null, message: S.message ?? lastPhrase() });
  render();
};
const clockOf = new Intl.DateTimeFormat('ru', { hour: '2-digit', minute: '2-digit' }), dayOf = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long' });
function when(at) {
  if (!at) return 'Раньше';
  const day = (ms) => new Date(ms).setHours(0, 0, 0, 0), ago = Math.round((day(Date.now()) - day(at)) / 864e5);
  return `${['Сегодня', 'Вчера'][ago] ?? dayOf.format(at)}, ${clockOf.format(at)}`;
}
function renderFeed() { // все разговоры подряд; между ними — когда начался следующий
  const rows = history.flatMap((m, i) => [...(!i || (m.at ?? 0) - (history[i - 1].at ?? 0) > TALK_GAP ? [el('h3', '', when(m.at))] : []), bubble(m)]);
  $('feed').replaceChildren(...(rows.length ? rows : [el('p', 'muted', 'Здесь появятся все фразы разговора.')]));
  $('clear').hidden = !rows.length;
}
$('openFeed').onclick = () => { renderFeed(); $('feedBox').showModal(); $('feed').scrollTop = $('feed').scrollHeight; };
$('clear').onclick = () => {
  if (!history.length || !confirm('Удалить всю переписку?')) return;
  history = [];
  save('history', history);
  phrase++;
  Object.assign(S, { message: null, draft: null, reader: null });
  stopPlayback();
  renderFeed();
  render();
};
[0, 1].forEach((side) => {
  const lang = $(`lang${side}`), sex = $(`sex${side}`);
  for (const [value, text] of [['m', 'Он'], ['f', 'Она'], ['', 'Не важно']]) {
    const label = el('label'), input = Object.assign(el('input'), { type: 'radio', name: `sex${side}`, value });
    input.onchange = () => { sexes[side] = value; save('sexes', sexes); };
    label.append(input, el('span', '', text));
    sex.append(label);
  }
  for (const [code, name] of Object.entries(LANGS)) lang.add(new Option(name, code));
  lang.onchange = () => {
    const other = 1 - side;
    if (lang.value === langs[other]) langs[other] = langs[side]; // выбрали язык другой стороны — меняемся
    langs[side] = lang.value;
    save('langs', langs);
    $(`lang${other}`).value = langs[other];
    sizeNames();
    phrase++;
    Object.assign(S, { message: null, draft: null, reader: null, error: null });
    render();
  };
});
$('openSetup').onclick = () => {
  [0, 1].forEach((side) => { $(`lang${side}`).value = langs[side]; document.querySelector(`[name=sex${side}][value="${sexes[side]}"]`).checked = true; });
  $('eager').checked = eager;
  $('setup').showModal();
};

$('eager').onchange = () => { eager = $('eager').checked; save('eager', eager); };

// ---------- расход ----------
const usd = (x) => x > 0 && x < 0.01 ? 'меньше 0,01 $' : `${x.toFixed(2).replace('.', ',')} $`;
const requests = new Intl.PluralRules('ru'), times = (n) => `${n} ${{ one: 'запрос', few: 'запроса' }[requests.select(n)] ?? 'запросов'}`;
function drawMoney({ today, days, balance }) {
  const back = (n) => new Date(Date.parse(today) - n * 864e5).toISOString().slice(0, 10), known = Object.keys(days).sort();
  const sum = (list) => list.reduce((a, d) => ({ n: a.n + (days[d]?.n ?? 0), usd: a.usd + (days[d]?.usd ?? 0) }), { n: 0, usd: 0 });
  $('moneyLeft').textContent = balance ? usd(balance.left) : '—';
  $('moneyAt').textContent = balance ? `от суммы, вписанной ${dayOf.format(Date.parse(balance.at))}` : 'впиши остаток ниже, дальше посчитаю сам';
  $('moneyDays').replaceChildren(...[['Сегодня', [today]], ['Вчера', [back(1)]], ['За 30 дней', known.filter((d) => d > back(30))]].map(([name, list]) => {
    const row = el('div'), s = sum(list), blank = known[0] === undefined || list.every((d) => d < known[0]); // до начала учёта — прочерк, а не ноль
    row.append(el('dt', '', name), ...(blank && name !== 'Сегодня' ? [el('dd', '', 'нет данных')] : [el('dd', 'n', times(s.n)), el('dd', '', usd(s.usd))]));
    return row;
  }));
}
async function money(balance) {
  $('moneyNote').textContent = 'Считаю…';
  try {
    drawMoney(await post('usage', balance === undefined ? {} : { balance }));
    $('moneyNote').textContent = '';
    return true;
  } catch (e) { $('moneyNote').textContent = e.message; return false; }
}
$('openMoney').onclick = () => { $('moneyLeft').textContent = '…'; $('moneyAt').textContent = ''; $('moneyDays').replaceChildren(); $('money').showModal(); $('money').focus(); money(); };
$('moneyForm').onsubmit = async (e) => {
  e.preventDefault();
  const text = $('moneySum').value.replace(',', '.').replace(/[$\s]/g, ''), n = Number(text);
  if (!text || !(n >= 0 && n <= 10_000)) { $('moneyNote').textContent = 'Впиши число, например 4,50.'; return; }
  if (await money(n)) { $('moneySum').value = ''; $('moneySum').blur(); }
};

// ---------- BUG ----------
let snapshot = null;
function report() {
  return buildReport({
    version: VERSION, note: $('bugNote').value,
    settings: { langs: langs.join('-'), sexes, eager, split },
    now: snapshot, phrases: $('bugPhrases').checked ? history.slice(-3) : [],
  });
}
const showReport = () => { $('bugPreview').textContent = report(); };
$('openBug').onclick = () => {
  const { mode, active, reader, bottom, error } = S;
  snapshot = { mode, active, reader, bottom, error, audio: ctx?.state ?? 'нет', focus: document.hasFocus() };
  cancelRecording();
  $('bugStatus').textContent = '';
  $('bugShare').hidden = !navigator.share;
  showReport();
  $('bug').showModal();
};
$('bugNote').oninput = $('bugPhrases').onchange = showReport;
$('bugCopy').onclick = async () => {
  showReport();
  try {
    await navigator.clipboard.writeText($('bugPreview').textContent);
    $('bugStatus').textContent = 'Скопировано. Вставь в чат Claude Code.';
  } catch {
    getSelection().selectAllChildren($('bugPreview'));
    $('bugStatus').textContent = 'Скопировать не удалось. Текст ниже выделен, скопируй его вручную.';
  }
};
$('bugShare').onclick = () => {
  showReport();
  navigator.share({ text: $('bugPreview').textContent }).catch((e) => {
    if (e.name !== 'AbortError') $('bugStatus').textContent = 'Отправить не удалось. Нажми «Скопировать».';
  });
};

// Полоса над страницей: айфон читает её цвет один раз при запуске, поэтому при смене темы ставим новый
const light = matchMedia('(prefers-color-scheme: light)');
function paintBar() {
  document.querySelectorAll('meta[name=theme-color]').forEach((m) => m.remove());
  document.head.append(Object.assign(document.createElement('meta'), { name: 'theme-color', content: light.matches ? '#eef1f3' : '#101212' }));
}
light.addEventListener('change', paintBar);

audioMode('playback');
if (split) S.message = lastPhrase();
sizeNames();
render();
document.addEventListener('touchstart', () => {}, { passive: true }); // без этого айфон не показывает нажатое состояние кнопок
if (sb) sb.auth.getSession().then(({ data }) => { showGate(!data.session); if (data.session) post('ping').catch(() => {}); });
else { S.error = 'Не загрузилась библиотека входа. Проверь интернет и обнови страницу.'; render(); }
