const LANGS = [
  ['ru', 'Русский'], ['en', 'Английский'], ['es', 'Испанский'], ['de', 'Немецкий'], ['fr', 'Французский'],
  ['it', 'Итальянский'], ['pt', 'Португальский'], ['pl', 'Польский'], ['uk', 'Украинский'], ['tr', 'Турецкий'],
  ['ar', 'Арабский'], ['he', 'Иврит'], ['ka', 'Грузинский'], ['hy', 'Армянский'], ['kk', 'Казахский'],
  ['sr', 'Сербский'], ['el', 'Греческий'], ['zh', 'Китайский'], ['ja', 'Японский'], ['ko', 'Корейский'],
  ['th', 'Тайский'], ['vi', 'Вьетнамский'], ['id', 'Индонезийский'], ['hi', 'Хинди'],
];
const HINT = 'Нажми и говори. Нажми ещё раз, чтобы перевести. Можно и удерживать.';
const MAX_SECONDS = 120;
const HOLD_MS = 400;

const $ = (id) => document.getElementById(id);
const [langA, langB, feed, mic, statusEl, voiceBtn, textEl] = ['langA', 'langB', 'feed', 'mic', 'status', 'voice', 'text'].map($);

const load = (k, d) => { try { return JSON.parse(localStorage.getItem(`lifeos.translator.${k}`)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(`lifeos.translator.${k}`, JSON.stringify(v)); } catch { /* не критично */ } };

let history = load('history', []);
let voiceOn = load('voice', true);
let state = 'idle'; // idle | starting | recording | busy
let rec = null;
let ctx = null;
let playing = null;
let playToken = 0;

function setStatus(text, error = false) {
  statusEl.textContent = text;
  statusEl.classList.toggle('error', error);
}
function setState(next) {
  state = next;
  mic.classList.toggle('rec', next === 'recording');
  mic.disabled = next === 'busy';
  mic.setAttribute('aria-label', next === 'recording' ? 'Закончить и перевести' : 'Говорить');
}

// ---------- языки ----------
for (const sel of [langA, langB]) for (const [code, name] of LANGS) sel.add(new Option(name, code));
const langs = load('langs', ['ru', 'en']);
langA.value = langs[0];
langB.value = langs[1];
let prev = [langA.value, langB.value];
function onLang() {
  // выбрали одинаковые: меняем местами
  if (langA.value === langB.value) {
    if (langA.value !== prev[0]) langB.value = prev[0]; else langA.value = prev[1];
  }
  prev = [langA.value, langB.value];
  save('langs', prev);
}
langA.onchange = langB.onchange = onLang;

// ---------- лента ----------
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}
function addMessage(m) {
  feed.querySelector('.empty')?.remove();
  const box = el('article', `msg ${m.side}`);
  const original = el('p', 'original', m.original);
  original.lang = m.source; original.dir = 'auto';
  const translation = el('p', 'translation', m.translation);
  translation.lang = m.target; translation.dir = 'auto';
  const play = el('button', '', 'Озвучить');
  play.type = 'button';
  play.onclick = () => { if (state === 'idle') speak(m); };
  box.append(original, translation, play);
  feed.append(box);
  feed.scrollTop = feed.scrollHeight;
}
function renderEmpty() {
  feed.replaceChildren(el('p', 'empty', 'Говорите по очереди на любом из двух языков. Приложение само поймёт, на каком, и переведёт на другой.'));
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
  const { data, error } = await sb.functions.invoke('translate', { body: { mode, ...body } });
  if (!error && data?.ok) return data;
  if (error?.name === 'FunctionsFetchError') throw new Error('Нет связи. Проверь интернет.');
  const code = (data ?? await error?.context?.json?.().catch(() => null))?.error;
  if (code === 'auth') { showGate(true); throw new Error('Войди ещё раз.'); }
  throw new Error(ERRORS[code] || 'Сервер переводчика не ответил. Попробуй ещё раз.');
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
  setStatus(HINT);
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
  setStatus('Озвучиваю…');
  let note = HINT;
  try {
    const { audio } = await post('speak', { text: m.translation });
    const buf = await ctx.decodeAudioData(Uint8Array.from(atob(audio), (c) => c.charCodeAt(0)).buffer);
    if (token !== playToken) return;
    playing = ctx.createBufferSource();
    playing.buffer = buf;
    playing.connect(ctx.destination);
    playing.start();
  } catch (e) {
    if (token !== playToken) return;
    console.warn(e);
    // запасной вариант: системный голос
    if (window.speechSynthesis) {
      const u = new SpeechSynthesisUtterance(m.translation);
      u.lang = m.target;
      speechSynthesis.speak(u);
      note = 'Голос Google недоступен, читаю системным голосом.';
    } else note = 'Не удалось озвучить перевод.';
  }
  if (state === 'idle') setStatus(note);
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
async function run(makeInput) {
  setState('busy');
  setStatus('Перевожу…');
  const [a, b] = prev;
  let message = null;
  try {
    const r = await post('translate', { a, b, ...(await makeInput()) });
    if (!r.original || !r.translation) throw new Error('Не расслышал речь. Попробуй ещё раз.');
    message = { ...r, side: r.source === a ? 'a' : 'b' };
    history = [...history, message].slice(-200);
    save('history', history);
    addMessage(message);
    setStatus(HINT);
  } catch (e) {
    setStatus(e.message, true);
  }
  setState('idle');
  if (message && voiceOn) speak(message);
  return Boolean(message);
}

// ---------- запись ----------
async function startRecording() {
  if (state !== 'idle') return;
  unlockAudio();
  stopPlayback();
  setState('starting');
  setStatus('Включаю микрофон…');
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
    const timer = setInterval(() => {
      meter.getFloatTimeDomainData(samples);
      mic.style.setProperty('--level', Math.min(1, Math.max(...samples) * 3).toFixed(2));
      const s = Math.floor((performance.now() - began) / 1000);
      setStatus(`Слушаю… ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
      if (s >= MAX_SECONDS) stopRecording();
    }, 80);
    recorder.onstop = () => {
      clearInterval(timer);
      source.disconnect();
      stream.getTracks().forEach((t) => t.stop());
      audioMode('playback');
      rec = null;
      run(async () => {
        const { wav, peak, seconds } = await toWav(new Blob(chunks, { type: recorder.mimeType }))
          .catch(() => { throw new Error('Запись слишком короткая. Попробуй ещё раз.'); });
        if (seconds < 0.3) throw new Error('Запись слишком короткая. Попробуй ещё раз.');
        if (peak < 0.005) throw new Error('Тишина в записи. Проверь микрофон.');
        return { audio: await toBase64(wav) };
      });
    };
    recorder.start();
    rec = recorder;
    setState('recording');
  } catch (e) {
    stream?.getTracks().forEach((t) => t.stop());
    audioMode('playback');
    setState('idle');
    const text = { NotAllowedError: 'Нет доступа к микрофону. Разреши его в настройках браузера.', NotFoundError: 'Микрофон не найден.' }[e.name];
    setStatus(text || e.message, true);
  }
}
function stopRecording() {
  if (state === 'recording' && rec?.state === 'recording') rec.stop();
}

// Короткое нажатие: запись до следующего нажатия. Удержание: запись до отпускания.
let pressedAt = 0;
function press() {
  if (state === 'recording') { pressedAt = 0; stopRecording(); return; }
  if (state !== 'idle') return;
  pressedAt = performance.now();
  startRecording();
}
function release() {
  if (pressedAt && performance.now() - pressedAt > HOLD_MS) stopRecording();
  pressedAt = 0;
}
mic.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  mic.setPointerCapture?.(e.pointerId);
  press();
});
mic.addEventListener('pointerup', release);
mic.addEventListener('pointercancel', release);
mic.addEventListener('contextmenu', (e) => e.preventDefault());

const ownsSpace = (t) => t !== mic && t.closest?.('input, select, button');
addEventListener('keydown', (e) => {
  if (e.target === mic && e.code === 'Enter' && !e.repeat) { e.preventDefault(); press(); pressedAt = 0; return; }
  if (e.code !== 'Space' || ownsSpace(e.target)) return;
  e.preventDefault();
  if (!e.repeat) press();
});
addEventListener('keyup', (e) => {
  if (e.code !== 'Space' || ownsSpace(e.target)) return;
  e.preventDefault();
  release();
});

// ---------- остальное ----------
$('form').onsubmit = async (e) => {
  e.preventDefault();
  const text = textEl.value.trim();
  if (!text || state !== 'idle') return;
  unlockAudio();
  stopPlayback();
  if (await run(() => ({ text })) && textEl.value.trim() === text) textEl.value = '';
};
function renderVoice() {
  voiceBtn.textContent = voiceOn ? 'Озвучка вкл' : 'Озвучка выкл';
  voiceBtn.setAttribute('aria-pressed', voiceOn);
}
voiceBtn.onclick = () => {
  voiceOn = !voiceOn;
  save('voice', voiceOn);
  renderVoice();
  if (!voiceOn) stopPlayback();
};
$('clear').onclick = () => {
  if (history.length && !confirm('Удалить всю переписку?')) return;
  history = [];
  save('history', history);
  stopPlayback();
  renderEmpty();
};

renderVoice();
if (history.length) history.forEach(addMessage); else renderEmpty();
setStatus(HINT);
audioMode('playback');
if (sb) sb.auth.getSession().then(({ data }) => showGate(!data.session));
else setStatus('Не загрузилась библиотека входа. Проверь интернет и обнови страницу.', true);
