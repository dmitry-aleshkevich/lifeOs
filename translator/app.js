import { UI, LANGS } from './strings.js?v=3';
import { log, buildReport } from './report.js?v=3';

const VERSION = '2026-12-18.3';
const MAX_SECONDS = 120;
const HOLD_MS = 400;
const $ = (id) => document.getElementById(id);
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(`lifeos.translator.${k}`)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(`lifeos.translator.${k}`, JSON.stringify(v)); } catch { /* не критично */ } };

/* Сторона 0 — я, сторона 1 — собеседник. Сторона задаёт язык ввода, поэтому язык нигде не угадываем.
   mode: idle → starting → recording → busy → idle, или idle → typing → busy → idle.
   active — кто вводит; reader — чья половина раскрыта (null — экран пополам); bottom — кто сидит у нижнего края. */
const langs = load('langs', ['ru', 'en']);
const sexes = load('sexes', ['', '']);
const S = { mode: 'idle', active: null, reader: null, bottom: 0, message: null, error: null };
let history = load('history', []);
let voiceOn = load('voice', true);
let rec = null, dropped = false, ctx = null, playing = null, playToken = 0;
log('open', { v: VERSION });

// ---------- половины ----------
const icon = (d) => `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONS = {
  mic: icon('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  stop: icon('<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>'),
  keys: icon('<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8"/>'),
  play: icon('<path d="M4 10v4h4l5 4V6L8 10zM17 9a4 4 0 0 1 0 6"/>'),
};
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}
const halves = [0, 1].map((side) => {
  const root = el('section', `half s${side}`);
  root.innerHTML = `<div class="text"><div><p class="own" dir="auto"></p><p class="sub" dir="auto"></p></div></div><p class="note" role="status" dir="auto"></p>
    <div class="row"><button type="button" class="mic main"><i></i><span></span></button><button type="button" class="keys">${ICONS.keys}</button><button type="button" class="play">${ICONS.play}</button></div>`;
  const q = (s) => root.querySelector(s);
  const h = { root, text: q('.text'), own: q('.own'), sub: q('.sub'), note: q('.note'), mic: q('.mic'), micIcon: q('.mic i'), micText: q('.mic span'), keys: q('.keys'), play: q('.play') };
  $('table').append(root);
  new ResizeObserver(() => fit(h)).observe(h.text);
  h.text.onclick = () => { if (S.mode === 'idle' && S.message) { S.reader = S.reader === null ? side : null; render(); } };
  h.keys.onclick = () => openComposer(side);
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
const put = (node, text, lang) => { node.textContent = text; node.lang = lang; };
function render() {
  const m = S.message, working = S.mode !== 'idle';
  halves.forEach((h, side) => {
    const ui = UI[langs[side]], mine = S.active === side;
    h.root.classList.toggle('flip', S.bottom !== side);
    h.root.classList.toggle('open', S.reader === side);
    h.root.classList.toggle('mini', S.reader !== null && S.reader !== side);
    h.root.lang = langs[side];
    const same = m && (side === m.from);
    put(h.own, m ? (same ? m.original : m.translation) : '', m ? (same ? m.source : m.target) : '');
    put(h.sub, m ? (same ? m.translation : m.original) : '', m ? (same ? m.target : m.source) : '');
    let note = m ? '' : ui.hint;
    if (S.error) note = side === 0 ? S.error : S.active === 1 ? ui.retry : note;
    if (working) note = S.mode === 'busy' ? ui.busy : mine ? ui.listen : ui.other;
    put(h.note, note, langs[side]);
    h.note.classList.toggle('error', Boolean(S.error) && !working);
    const recording = mine && S.mode === 'recording';
    h.mic.classList.toggle('rec', recording);
    h.mic.disabled = working && !(mine && (S.mode === 'recording' || S.mode === 'starting'));
    h.micIcon.innerHTML = recording ? ICONS.stop : ICONS.mic;
    put(h.micText, recording ? ui.done : ui.speak, langs[side]);
    h.keys.disabled = working;
    h.keys.setAttribute('aria-label', `${LANGS[langs[side]]}: написать`);
    h.play.hidden = S.reader !== side;
    h.play.disabled = working;
    h.play.setAttribute('aria-label', 'Повторить вслух');
    fit(h);
  });
  $('openSetup').textContent = `${langs[0].toUpperCase()} ⇄ ${langs[1].toUpperCase()}`;
  $('voice').textContent = voiceOn ? 'Звук вкл' : 'Звук выкл';
  $('voice').setAttribute('aria-pressed', voiceOn);
  for (const id of ['openFeed', 'openSetup', 'swap']) $(id).disabled = working;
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
async function post(mode, body) {
  const began = performance.now();
  const ms = () => Math.round(performance.now() - began);
  let timer;
  const { data, error } = await Promise.race([
    sb.functions.invoke('translate', { body: { mode, ...body } }),
    new Promise((ok) => { timer = setTimeout(() => ok({ data: { error: 'timeout' } }), 60_000); }),
  ]).finally(() => clearTimeout(timer));
  if (!error && data?.ok) { log(`${mode}.ok`, { ms: ms(), tries: data.tries ?? 1 }); return data; }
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

// Любой формат браузера → WAV 16 кГц моно, который Google точно принимает
async function toWav(blob) {
  const src = await ctx.decodeAudioData(await blob.arrayBuffer());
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
  return { wav: new Blob([v], { type: 'audio/wav' }), peak, seconds: src.duration };
}

// ---------- перевод ----------
async function run(side, makeInput) {
  Object.assign(S, { mode: 'busy', active: side, error: null });
  render();
  const other = 1 - side;
  try {
    const body = { a: langs[0], b: langs[1], from: langs[side], ...(sexes[side] && { me: sexes[side] }), ...(sexes[other] && { you: sexes[other] }), ...(await makeInput()) };
    const r = await post('translate', body);
    if (!r.original || !r.translation) throw new Error('Не расслышал речь. Попробуй ещё раз.');
    const m = { source: langs[side], target: langs[other], original: r.original, translation: r.translation, side: side ? 'b' : 'a' };
    history = [...history, m].slice(-200);
    save('history', history);
    Object.assign(S, { mode: 'idle', message: { ...m, from: side }, reader: other });
    if (voiceOn) speak(m);
  } catch (e) {
    log('fail', { side, msg: e.message });
    Object.assign(S, { mode: 'idle', error: e.message });
  }
  render();
  return !S.error;
}

// ---------- запись ----------
async function startRecording(side) {
  unlockAudio();
  stopPlayback();
  keepAwake();
  dropped = false;
  Object.assign(S, { mode: 'starting', active: side, error: null });
  render();
  let stream;
  try {
    if (!navigator.mediaDevices) throw new Error('Микрофон доступен только по HTTPS.');
    audioMode('play-and-record');
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    const recorder = new MediaRecorder(stream);
    const chunks = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    const meter = ctx.createAnalyser();
    const source = ctx.createMediaStreamSource(stream);
    source.connect(meter);
    const samples = new Float32Array(meter.fftSize);
    const began = performance.now();
    const { mic, note } = halves[side];
    const timer = setInterval(() => {
      meter.getFloatTimeDomainData(samples);
      mic.style.setProperty('--level', Math.min(1, Math.max(...samples) * 3).toFixed(2));
      const s = Math.floor((performance.now() - began) / 1000);
      const text = `${UI[langs[side]].listen} ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      if (note.textContent !== text) note.textContent = text;
      if (s >= MAX_SECONDS) stopRecording();
    }, 80);
    recorder.onstop = () => {
      clearInterval(timer);
      source.disconnect();
      stream.getTracks().forEach((t) => t.stop());
      audioMode('playback');
      rec = null;
      if (dropped) { log('rec.drop'); S.mode = 'idle'; render(); return; }
      run(side, async () => {
        const { wav, peak, seconds } = await toWav(new Blob(chunks, { type: recorder.mimeType }))
          .catch((e) => { log('wav.fail', { msg: e.message, type: recorder.mimeType }); throw new Error('Запись слишком короткая. Попробуй ещё раз.'); });
        log('rec.stop', { side, sec: seconds.toFixed(1), peak: peak.toFixed(3), kb: Math.round(wav.size / 1024), type: recorder.mimeType });
        if (seconds < 0.3) throw new Error('Запись слишком короткая. Попробуй ещё раз.');
        if (peak < 0.005) throw new Error('Тишина в записи. Проверь микрофон.');
        return { audio: await toBase64(wav) };
      });
    };
    recorder.start();
    rec = recorder;
    S.mode = 'recording';
    log('rec.start', { side, lang: langs[side], ctx: ctx.state });
    render();
    if (dropped) recorder.stop();
  } catch (e) {
    stream?.getTracks().forEach((t) => t.stop());
    audioMode('playback');
    log('mic.fail', { name: e.name, msg: e.message });
    const text = { NotAllowedError: 'Нет доступа к микрофону. Разреши его в настройках браузера.', NotFoundError: 'Микрофон не найден.' }[e.name];
    Object.assign(S, { mode: 'idle', error: text || e.message });
    render();
  }
}
function stopRecording() {
  if (S.mode === 'recording' && rec?.state === 'recording') rec.stop();
}

// Короткое нажатие: запись до следующего нажатия. Удержание: до отпускания. Вторая сторона в это время молчит.
let pressedAt = 0;
function press(side) {
  if (S.mode === 'recording' && S.active === side) { pressedAt = 0; stopRecording(); return; }
  if (S.mode !== 'idle') return;
  pressedAt = performance.now();
  startRecording(side);
}
function release() {
  if (pressedAt && performance.now() - pressedAt > HOLD_MS) stopRecording();
  pressedAt = 0;
}
function bindMic(button, side) {
  button.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || button.disabled) return;
    try { button.setPointerCapture(e.pointerId); } catch { /* не страшно */ }
    press(side);
  });
  button.addEventListener('pointerup', () => { if (S.active === side) release(); });
  button.addEventListener('pointercancel', () => { if (S.active === side) release(); });
  button.addEventListener('click', (e) => { if (e.detail === 0) { press(side); pressedAt = 0; } }); // клавиатура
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
  put($('turn'), S.bottom === side ? ui.name : ui.turn, langs[side]);
  $('typeCancel').textContent = ui.cancel;
  $('typeSend').textContent = ui.send;
  textEl.placeholder = `${ui.name}…`;
  textEl.lang = langs[side];
  textEl.dir = 'auto';
  composer.className = `s${side}`;
  composer.hidden = false;
  Object.assign(S, { mode: 'typing', active: side, error: null, bottom: side });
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
  if (await run(S.active, () => ({ text }))) textEl.value = ''; // при ошибке набранное остаётся
};
textEl.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) composer.requestSubmit(); });

// ---------- полоса посередине ----------
document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });
$('swap').onclick = () => { S.bottom = 1 - S.bottom; render(); };
$('voice').onclick = () => {
  voiceOn = !voiceOn;
  save('voice', voiceOn);
  if (!voiceOn) stopPlayback();
  render();
};
function renderFeed() {
  $('feed').replaceChildren(...(history.length ? history.map((m) => {
    const box = el('article', `msg ${m.side}`);
    const original = el('p', 'sub'), translation = el('p', 'own');
    put(original, m.original, m.source);
    put(translation, m.translation, m.target);
    original.dir = translation.dir = 'auto';
    const play = el('button', '', 'Озвучить');
    play.type = 'button';
    play.onclick = () => speak(m);
    box.append(original, translation, play);
    return box;
  }) : [el('p', 'muted', 'Здесь появятся все фразы разговора.')]));
}
$('openFeed').onclick = () => { renderFeed(); $('feedBox').showModal(); $('feed').scrollTop = $('feed').scrollHeight; };
$('clear').onclick = () => {
  if (!history.length || !confirm('Удалить всю переписку?')) return;
  history = [];
  save('history', history);
  Object.assign(S, { message: null, reader: null });
  stopPlayback();
  renderFeed();
  render();
};
[0, 1].forEach((side) => {
  const lang = $(`lang${side}`), sex = $(`sex${side}`);
  for (const [code, name] of Object.entries(LANGS)) lang.add(new Option(name, code));
  lang.onchange = () => {
    const other = 1 - side;
    if (lang.value === langs[other]) langs[other] = langs[side]; // выбрали язык другой стороны — меняемся
    langs[side] = lang.value;
    save('langs', langs);
    $(`lang${other}`).value = langs[other];
    Object.assign(S, { message: null, reader: null, error: null });
    render();
  };
  sex.onchange = () => { sexes[side] = sex.value; save('sexes', sexes); };
});
$('openSetup').onclick = () => {
  [0, 1].forEach((side) => { $(`lang${side}`).value = langs[side]; $(`sex${side}`).value = sexes[side]; });
  $('setup').showModal();
};

// ---------- BUG ----------
let snapshot = null;
function report() {
  return buildReport({
    version: VERSION, note: $('bugNote').value,
    settings: { langs: langs.join('-'), sexes, voice: voiceOn },
    now: snapshot, phrases: $('bugPhrases').checked ? history.slice(-3) : [],
  });
}
const showReport = () => { $('bugPreview').textContent = report(); };
$('openBug').onclick = () => {
  const { mode, active, reader, bottom, error } = S;
  snapshot = { mode, active, reader, bottom, error, audio: ctx?.state ?? 'нет', focus: document.hasFocus() };
  if (mode === 'recording' || mode === 'starting') { dropped = true; stopRecording(); }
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
render();
if (sb) sb.auth.getSession().then(({ data }) => showGate(!data.session));
else { S.error = 'Не загрузилась библиотека входа. Проверь интернет и обнови страницу.'; render(); }
