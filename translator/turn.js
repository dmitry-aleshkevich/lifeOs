// Очередь говорящего: когда отправлять сказанное на перевод и когда он закончил.
// Чистая логика без сети и микрофона: на входе громкость и то, что расслышал сервер.
import { createVad } from './vad.js?v=4';
const PAUSE_MS = 300, LONG_PAUSE_MS = 700; // короткая пауза — переводим всё сказанное, запись идёт дальше; после 20 с речи — на паузе подлиннее: запись большая
const FORCE_MS = 4000, AGAIN_MS = 2000;    // паузы всё нет (говорит без остановки или вокруг шумно) — переводим и так; уже есть перевод — проверяем чаще, вдруг он договорил
// Сколько молчать, чтобы запись кончилась сама
const END_MS = 1600;   // перевод готов, мысль закончена
const LATE_MS = 2500;  // перевод ещё в пути — микрофон больше не держим
const WAIT_MS = 3500;  // оборвал на полуслове — ждём продолжения
const EMPTY_MS = 8000; // так ничего и не сказал
const NOISE_RANGE = 30; // дБ: в тихом месте речь громче фона больше чем на 30 дБ
const enough = (r) => !r ? LATE_MS : !r.original ? EMPTY_MS : r.done === false ? WAIT_MS : END_MS;

const plain = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const words = (lang, s) => [...new Intl.Segmenter(lang, { granularity: 'word' }).segment(s)].filter((x) => x.isWordLike).length;

export function createTurn(lang) {
  const vad = createVad();
  let v = { now: 0, heard: 0, voice: 0, loud: 0, quiet: true, clear: false, range: 0, low: 0, high: 0 }, alive = false;
  let sent = 0, answered = 0, at = 0, result = null; // сколько черновиков ушло, номер последнего ответа; at — докуда дошёл последний черновик, result — его ответ
  let said = { original: '', translation: '' }, count = 0, since = 0, till = 0; // что расслышано: since — с какого момента нет новых слов, till — докуда проверено
  const noisy = () => !v.quiet && !v.clear; // звук есть, а голос от шума не отличить
  const fresh = () => v.heard > at || (noisy() && v.now - at >= PAUSE_MS); // возможно, есть речь, которой нет в последнем черновике
  const paused = (end, ms) => v.clear && end > at && v.now - end >= ms;
  const turn = {
    get said() { return said; },
    get drafts() { return sent; },
    get covered() { return sent > 0 && !fresh(); }, // последний черновик покрывает всё, что сказано
    get nothing() { return alive && !v.heard && v.quiet; }, // в комнате тихо, никто не говорил (alive — измеритель вообще получает звук)
    get info() { return { heard: (v.heard / 1000).toFixed(1), db: `${Math.round(v.low)}..${Math.round(v.high)}` }; },
    hear(db, ms) { alive ||= db > -119; v = vad(db, ms); },
    due() {
      const ms = v.now > 20_000 ? LONG_PAUSE_MS : PAUSE_MS;
      return paused(v.voice, ms) || paused(v.heard, ms) || (fresh() && v.now - at >= Math.max(result?.original ? AGAIN_MS : FORCE_MS, v.now / 4));
    },
    /** Черновик ушёл. Возвращает функцию, в которую надо отдать ответ сервера. */
    draft() {
      const n = ++sent, end = at = v.now;
      result = null;
      return (r) => {
        if (n === sent) result = r;
        if (n < answered) return; // более поздний ответ уже пришёл
        answered = n;
        turn.learn(r, end);
      };
    },
    learn(r, end = v.now) {
      const c = words(lang, r.original);
      if (c > count) since = end;
      if (c) said = plain(r.original) === plain(said.original) ? { ...r, translation: said.translation } : r; // слова те же — перевод на экране не дёргаем
      count = Math.max(count, c);
      till = Math.max(till, end);
    },
    /** Сколько тишины уже прошло из нужной, 0…1: кольцо на кнопке показывает, что запись сейчас кончится сама. Паузы между словами не в счёт. */
    get rest() { return v.heard && v.clear ? Math.max(0, Math.min(1, ((v.now - v.heard) / enough(fresh() ? null : result) - 0.3) / 0.7)) : 0; },
    /** Закончил ли. silence — замолчал. same — вокруг шумно, но новых слов в записи больше нет. */
    over() {
      if (v.heard ? v.clear && v.now - v.heard >= enough(fresh() ? null : result) : v.now >= EMPTY_MS && turn.nothing) return 'silence';
      const still = till - since;
      // в тихом месте громкий звук после последнего ответа — это он заговорил снова: ждём следующий ответ. В шуме так не различить
      return still >= enough(said) && (v.loud <= till || v.range < NOISE_RANGE || still >= WAIT_MS) ? 'same' : null;
    },
  };
  return turn;
}
