import { UI, LANGS } from './strings.js?v=4';
import { log, buildReport } from './report.js?v=4';
import { createTurn } from './turn.js?v=4';
import { prepare, attach } from './capture.js?v=4';
import { ICONS, LOGO, el, put, grow, wave, calm } from './look.js?v=4';

const VERSION = '2026-12-24.1';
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
let voiceOn = load('autoVoice', false); // 24.12: вслух — только если включить
let rec = null, take = null, ctx = null, playing = null, playToken = 0;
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
  new ResizeObserver(() => fit(h)).observe(h.text);
  h.text.onclick = () => { if (S.mode === 'idle' && S.message) { S.reader = S.reader === null ? side : null; render(); } };
  h.keys.onclick = (e) => { if (S.mode === 'recording') cancelRecording(); else if (!late(side, e)) openComposer(side); };
  h.play.onclick = () => { if (S.mode === 'idle' && S.message) speak(S.message); };
  bindMic(h.mic, side);
  return h;
});
function fit(h) { // текст как можно крупнее; не влез — прокрутка
  const open = h.root.classList.contains('open'), mini = h.root.classList.contains('mini');
  for (let size = mini ? 20 : open ? 46 : 32; size >= 18; size -= 2) {
    h.own.style.fontSize = `${size}px`;
    if (h.text.scrollHeight <= h.text.clientHeight + 1) break;
  }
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
    put(h.own, m ? (same ? m.original : m.translation) : hint ? ui.hint : '', m ? (same ? m.source : m.target) : langs[side]);
    put(h.sub, m ? (same ? m.translation : m.original) : hint ? ui.after : '', m ? (same ? m.target : m.source) : langs[side]);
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
    if (S.mode === 'starting' || S.mode === 'typing') h.text.scrollTop = 0; // новая фраза появится с начала
  });
  if (split) placed = null; else renderChat();
  setIcon($('voice').firstElementChild, voiceOn ? 'sound' : 'mute');
  $('voice').setAttribute('aria-pressed', voiceOn);
  $('split').setAttribute('aria-pressed', split);
  $('swap').hidden = !split;
  for (const id of ['openFeed', 'openSetup', 'swap', 'split']) $(id).disabled = working;
}

// ---------- разговор на одном экране ----------
const dots = () => { const d = el('span', 'dots'); d.append(el('i'), el('i'), el('i')); return d; };
function bubble(m, before) { // before — что из перевода уже было на экране: только у черновика
  const box = el('article', `msg ${m.side}`), translation = el('p', 'own'), foot = el('div', 'foot'), original = el('p', 'sub');
  if (before === undefined) put(translation, m.translation, m.target); else grow(translation, m.translation, m.target, before);
  put(original, m.original, m.source);
  original.dir = translation.dir = 'auto';
  const n = m.translation.length;
  translation.style.setProperty('--big', `${n <= 50 ? 34 : n <= 150 ? 29 : n <= 350 ? 24 : 20}px`); // последняя фраза — крупно
  foot.append(original);
  if (before === undefined) {
    const play = el('button', 'say');
    play.type = 'button';
    play.innerHTML = ICONS.say;
    play.setAttribute('aria-label', 'Озвучить');
    play.onclick = () => { if (S.mode === 'idle') speak(m); };
    foot.append(play);
  } else foot.append(dots()); // фраза ещё растёт: точки на месте кнопки, чтобы потом ничего не сдвинулось
  box.append(translation, foot); // сначала перевод: длинную фразу читают с него
  return box;
}
function currentTalk() {
  let next = Date.now(), from = history.length;
  while (from > 0 && next - (history[from - 1].at ?? 0) <= TALK_GAP) next = history[--from].at;
  return history.slice(from);
}
const lastPhrase = () => { const m = currentTalk().at(-1); return m && langs.includes(m.source) && langs.includes(m.target) ? { from: m.side === 'b' ? 1 : 0, ...m } : null; };
let drawn = null, shown = null; // какой разговор уже нарисован; какой черновик сейчас на экране
let placed = null, stage = ''; // куда мы сами прокрутили разговор и что тогда было на экране
const phrases = () => [...document.querySelectorAll('#talk .msg, #draft .msg')].map((e) => e.getBoundingClientRect().top);
function renderChat() {
  const list = currentTalk(), key = `${list.length} ${list.at(-1)?.at}`, chat = $('chat'), box = $('status'), was = phrases(), first = placed === null;
  const grows = shown && (S.draft || key !== drawn); // черновик подрос или стал готовой фразой
  if (key !== drawn) { drawn = key; $('talk').replaceChildren(...list.map((m) => bubble(m))); }
  if (S.draft !== shown) $('draft').replaceChildren(...(S.draft ? [bubble(S.draft, S.mode === 'idle' ? undefined : shown?.translation ?? '')] : []));
  shown = S.draft;
  const note = (side, cls, ...parts) => { // строка вместо фразы: подсказка, «Слушаю…», ошибка
    const p = el('div', `msg ${side ? 'b' : 'a'} ${cls}`);
    p.lang = langs[side];
    p.append(...parts.map((x, i) => { if (typeof x !== 'string') return x; const line = el('p', i ? 'sub' : 'own', x); line.dir = 'auto'; return line; }));
    return p;
  };
  const lines = [];
  if (S.mode !== 'idle' && S.mode !== 'typing') { if (!S.draft) lines.push(note(S.active, 'now', ...[S.mode === 'starting' ? '' : status(S.active).replace('…', '')].filter(Boolean), dots())); }
  else if (S.error) lines.push(...(S.active === 1 ? [note(1, 'error', UI[langs[1]].retry)] : []), note(0, 'error', S.error));
  else if (!list.length && !S.draft) { // начало разговора: каждому — подсказка на его языке, над его кнопкой
    const logo = el('div', 'hello');
    logo.innerHTML = LOGO;
    lines.push(logo, ...[1, 0].map((side) => note(side, 'hint', UI[langs[side]].hint, UI[langs[side]].after)));
  }
  box.replaceChildren(...lines);
  // длинную фразу показываем с начала; если её уже листают — не возвращаем
  const before = stage;
  stage = [key, Boolean(S.draft), box.textContent].join('|');
  if (first || (grows ? Math.abs(chat.scrollTop - placed) < 8 : stage !== before)) {
    const top = S.draft ? $('draft') : lines.length ? box : $('talk').lastElementChild;
    chat.scrollTop = top ? top.offsetTop - chat.offsetTop - parseFloat(getComputedStyle(chat).paddingTop) : 0; // ниже часов
    placed = chat.scrollTop;
  }
  // фраза подросла или добавилась новая — остальные не прыгают, а съезжают
  const now = phrases(), i = Math.min(was.length, now.length) - 1, shift = i < 0 || first || calm.matches ? 0 : was[i] - now[i];
  if (Math.abs(shift) > 2) for (const part of [$('talk'), $('draft'), box]) part.animate([{ transform: `translateY(${shift}px)` }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
}

// ---------- сервер ----------
// Ключ Gemini лежит только в облачной функции translate (репозиторий morning-bot). Она пускает вошедшего в LifeOS.
const sb = window.supabase?.createClient('https://grdmuoeqxdcovgmxahmv.supabase.co', 'sb_publishable_tf9GYeFiGu3cw6hbDzs1Pg_i5EujOM4');
const ERRORS = {
  limit: 'Дневной лимит переводов исчерпан.', busy: 'Лимит запросов Google исчерпан. Подожди немного.',
  timeout: 'Google не ответил вовремя. Попробуй ещё раз.', format: 'Не удалось разобрать ответ. Повтори фразу.',
  payload: 'Слишком длинная фраза.', 'no-key': 'На сервере нет ключа Gemini.', 'bad-key': 'Google не принял ключ на сервере.',
};
const showGate = (on) => { $('gate').hidden = !on; };
const LIMIT_MS = { ping: 10_000, translate: 30_000, speak: 45_000 };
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
    const m = keep(side, r);
    if (voiceOn) speak(m);
  } catch (e) {
    log('fail', { side, msg: e.message });
    Object.assign(S, { mode: 'idle', error: e.message, draft: S.draft && { ...S.draft } }); // что успели перевести, остаётся на экране
  }
  render();
  return !S.error;
}

// ---------- запись ----------
/* Пока человек говорит, на каждой паузе всё сказанное с начала уходит переводиться: черновик виден сразу, запись идёт дальше.
   Замолчал — последний черновик уже покрывает всю речь, он и есть готовый перевод, второй раз не спрашиваем. Правила — в turn.js. */
function sendDraft(t, copy) {
  const got = t.turn.draft();
  t.flying++;
  t.last = toWav(copy.buffer()).then(({ wav }) => toBase64(wav)).then((audio) => ask(t.side, { audio })).finally(() => { t.flying--; });
  t.last.then((r) => {
    got(r);
    if (take !== t || t.dropped || !['recording', 'busy'].includes(S.mode) || !t.turn.said.translation) return;
    S.draft = message(t.side, t.turn.said);
    render();
  }, () => { /* в конце спросим ещё раз */ });
}
async function startRecording(side) {
  unlockAudio();
  stopPlayback();
  keepAwake();
  post('ping').catch(() => { /* сервер просыпается и проверяет вход, пока человек говорит */ });
  const turn = createTurn(langs[side]), t = take = { side, turn, last: null, flying: 0, why: 'tap', dropped: false };
  Object.assign(S, { mode: 'starting', active: side, draft: null, error: null });
  render();
  const pressed = performance.now();
  let stream;
  try {
    if (!navigator.mediaDevices) throw new Error('Микрофон доступен только по HTTPS.');
    audioMode('play-and-record');
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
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
      if (copy && t.flying < 3 && turn.due()) sendDraft(t, copy);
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
      const sec = (performance.now() - began) / 1000, covered = turn.covered;
      log('rec.stop', { side, why: t.dropped ? 'cancel' : t.why, sec: sec.toFixed(1), ...turn.info, drafts: turn.drafts, copy: copy ? copy.seconds().toFixed(1) : 'нет' });
      if (t.dropped) { Object.assign(S, { mode: 'idle', draft: null }); render(); return; }
      if (t.why === 'next') { // собеседник прочитал перевод и уже отвечает
        const m = keep(side, turn.said);
        t.last.then(() => { // последний черновик мог быть ещё в пути: тогда дополняем фразу
          Object.assign(m, { original: turn.said.original, translation: turn.said.translation });
          save('history', history);
          drawn = null;
          render();
        }, () => { /* останется то, что уже было на экране */ });
        startRecording(1 - side);
        return;
      }
      run(side, async () => {
        if (sec < 0.3) throw new Error('Запись слишком короткая. Попробуй ещё раз.');
        if (t.why === 'same' || (covered && await t.last.then(() => true, () => false))) return turn.said;
        const { wav, peak } = await toWav(copy && copy.seconds() > sec * 0.8 ? copy.buffer() : await decode(new Blob(chunks, { type: recorder.mimeType })));
        if (peak < 0.005) throw new Error('Не расслышал речь. Говори ближе к телефону.');
        log('send', { kb: Math.round(wav.size / 1024), peak: peak.toFixed(3) });
        turn.learn(await ask(side, { audio: await toBase64(wav) }));
        return turn.said;
      });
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
  if (await run(side, () => ask(side, { text }))) textEl.value = ''; // при ошибке набранное остаётся
};
textEl.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) composer.requestSubmit(); });

// ---------- полоса посередине ----------
document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });
$('swap').onclick = () => { S.bottom = 1 - S.bottom; render(); };
$('voice').onclick = () => {
  voiceOn = !voiceOn;
  save('autoVoice', voiceOn);
  if (!voiceOn) stopPlayback();
  render();
};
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
    Object.assign(S, { message: null, draft: null, reader: null, error: null });
    render();
  };
});
$('openSetup').onclick = () => {
  [0, 1].forEach((side) => { $(`lang${side}`).value = langs[side]; document.querySelector(`[name=sex${side}][value="${sexes[side]}"]`).checked = true; });
  $('setup').showModal();
};

// ---------- BUG ----------
let snapshot = null;
function report() {
  return buildReport({
    version: VERSION, note: $('bugNote').value,
    settings: { langs: langs.join('-'), sexes, voice: voiceOn, split },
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

audioMode('playback');
if (split) S.message = lastPhrase();
sizeNames();
render();
document.addEventListener('touchstart', () => {}, { passive: true }); // без этого айфон не показывает нажатое состояние кнопок
if (sb) sb.auth.getSession().then(({ data }) => { showGate(!data.session); if (data.session) post('ping').catch(() => {}); });
else { S.error = 'Не загрузилась библиотека входа. Проверь интернет и обнови страницу.'; render(); }
