// Очередь говорящего: когда отправлять сказанное на перевод и когда он закончил.
// Чистая логика без сети и микрофона: на входе громкость и то, что расслышал сервер.
// 24.12: показанный перевод не переписывается, сервер его только дописывает. Поэтому вопрос один за раз: следующему нужен ответ на прежний.
import { createVad } from './vad.js?v=8';
// Короткая пауза — переводим всё сказанное, запись идёт дальше. Вокруг шумно — ждём чуть дольше: тихий слог легко принять за паузу. После 20 с речи — ещё дольше: запись большая
const PAUSE_MS = 300, NOISE_PAUSE_MS = 400, LONG_PAUSE_MS = 700;
const CUT_MS = 200;                        // фразу делим через столько после последнего звука: ни конец слова, ни начало следующего не задеты
const FORCE_MS = 4000, AGAIN_MS = 2000;    // паузы всё нет: говорит без остановки — переводим до самого тихого места; вокруг шумно — проверяем чаще, вдруг он договорил
const YOUNG_MS = 1000, SLOW_MS = 4000;     // ответа ещё нет: спросили только что — заменяем вопрос более полным; спросили давно — спрашиваем ещё раз
// Сколько молчать, чтобы запись кончилась сама
const END_MS = 1600;   // перевод готов, мысль закончена
const LATE_MS = 2500;  // перевод ещё в пути — микрофон больше не держим
const WAIT_MS = 3500;  // оборвал на полуслове — ждём продолжения
const ONCE_MS = 2000;  // экономно: по ходу не спрашиваем, поэтому не знаем, закончена ли мысль
const ALONE_MS = 5000; // экономно и вокруг голоса: сам он молчит уже столько
const EMPTY_MS = 8000; // так ничего и не сказал
const NOISE_RANGE = 30; // дБ: в тихом месте речь громче фона больше чем на 30 дБ
const long = (r) => !r ? LATE_MS : !r.original ? EMPTY_MS : r.done === false ? WAIT_MS : END_MS;

const plain = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const words = (lang, s) => [...new Intl.Segmenter(lang, { granularity: 'word' }).segment(s)].filter((x) => x.isWordLike).length;

/** once — экономный режим (25.12, п. 173): один запрос на всю фразу, когда человек замолчал. */
export function createTurn(lang, once = false) {
  const enough = (r) => once ? ONCE_MS : long(r);
  const vad = createVad();
  let v = { now: 0, heard: 0, voice: 0, loud: 0, quiet: true, clear: false, range: 0, low: 0, high: 0 }, alive = false;
  let cut = 0, at = 0;                   // cut — последняя пауза, где фразу можно разделить; at — докуда дошёл последний вопрос
  let sent = 0, last = null, open = null, result = null, ended = false; // last — последний вопрос, open — он же, пока нет ответа, result — ответ на него
  let said = { original: '', translation: '' }, version = 0;                          // что на экране
  let count = 0, since = 0, till = 0;    // since — с какого момента нет новых слов, till — докуда проверено
  const noisy = () => !v.quiet && !v.clear; // звук есть, а голос от шума не отличить
  const fresh = () => v.heard > at || (noisy() && v.now - at >= PAUSE_MS); // возможно, есть речь, которой нет в последнем вопросе
  function learn(r, end) {
    const c = words(lang, r.original);
    if (c > count) since = end;
    if (c && plain(r.original) === plain(said.original)) said = { ...said, done: r.done }; // новых слов нет — на экране ничего не трогаем
    else if (c) { said = r; version++; }
    count = Math.max(count, c);
    till = Math.max(till, end);
  }
  const turn = {
    get now() { return v.now; },
    get said() { return said; },
    get drafts() { return sent; },
    get covered() { return sent > 0 && !fresh(); }, // последний вопрос покрывает всё, что сказано
    get nothing() { return alive && !v.heard && v.quiet; }, // в комнате тихо, никто не говорил (alive — измеритель вообще получает звук)
    get deaf() { return !alive; }, // измеритель не получил ни звука: у живого микрофона всегда есть хоть слабый шум
    get info() { return { heard: (v.heard / 1000).toFixed(1), db: `${Math.round(v.low)}..${Math.round(v.high)}` }; },
    hear(db, ms) {
      alive ||= db > -119;
      v = vad(db, ms);
      const noise = v.range < NOISE_RANGE, pause = v.now > 20_000 ? LONG_PAUSE_MS : noise ? NOISE_PAUSE_MS : PAUSE_MS;
      for (const end of [v.voice, v.heard]) if (v.clear && end > at && end + CUT_MS > cut && v.now - end >= pause) cut = noise ? v.quietest(end + 50, v.now - 50) : end + CUT_MS;
    },
    /** Пора ли переводить. Возвращает, до какого места записи (мс от начала), 0 — ещё рано. */
    due() {
      if (once) return 0;
      if (open && v.now - open.first >= YOUNG_MS && v.now - open.at < SLOW_MS) return 0;
      if (cut > at) return cut;
      const he = v.clear && v.loud > at; // это говорит он сам, а не голоса вокруг
      return fresh() && v.now - at >= Math.max(he || !said.original ? FORCE_MS : AGAIN_MS, v.now / 4) ? v.quietest(Math.max(at, v.now - 1500), v.now - 50) : 0;
    },
    /** Вопрос ушёл: звук с начала записи до end. Возвращает функцию, в которую надо отдать ответ, а при сбое — null. */
    draft(end = v.now) {
      const q = { first: v.now, at: v.now, replaced: false }, was = version;
      if (open && v.now - open.first < YOUNG_MS) { open.replaced = true; q.first = open.first; }
      open = last = q;
      at = end;
      result = null;
      sent++;
      return (r) => {
        if (q.replaced || was !== version || (ended && q !== last)) return; // спросили полнее или текст на экране уже другой: этот ответ к нему не подходит
        if (r) learn(r, end);
        if (q !== last && was === version) return; // новый вопрос ещё в силе, ждём его
        open = null;
        at = end;
        result = r;
      };
    },
    /** Запись кончилась: теперь нужен ответ только на последний вопрос. true — он покрывает всё, что сказано, больше спрашивать не надо. */
    stop() {
      ended = true;
      return turn.covered;
    },
    /** Сколько тишины уже прошло из нужной, 0…1: кольцо на кнопке показывает, что запись сейчас кончится сама. Паузы между словами не в счёт. */
    get rest() { return v.heard && v.clear ? Math.max(0, Math.min(1, ((v.now - v.heard) / enough(fresh() ? null : result) - 0.3) / 0.7)) : 0; },
    /** Закончил ли. silence — замолчал. same — вокруг шумно, но новых слов в записи больше нет. */
    over() {
      if (v.heard ? v.clear && v.now - v.heard >= enough(fresh() ? null : result) : v.now >= EMPTY_MS && turn.nothing) return 'silence';
      if (once) return v.heard && v.clear && v.now - v.loud >= ALONE_MS ? 'silence' : null;
      const still = till - since;
      // в тихом месте громкий звук после последнего ответа — это он заговорил снова: ждём следующий ответ. В шуме так не различить
      return still >= enough(said) && (v.loud <= till || v.range < NOISE_RANGE || still >= WAIT_MS) ? 'same' : null;
    },
  };
  return turn;
}
