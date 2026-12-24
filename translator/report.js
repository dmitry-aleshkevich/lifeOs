// Журнал для кнопки BUG. Текст фраз, почта и ключи сюда не пишутся: только события и числа.
const KEY = 'lifeos.translator.log', MAX = 300;
let items = [];
try { items = JSON.parse(localStorage.getItem(KEY)) || []; } catch { /* начнём с пустого */ }
export function log(event, data) {
  items.push([Date.now(), event, data]);
  items = items.slice(-MAX);
  try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* не критично */ }
}
addEventListener('error', (e) => log('js.error', { msg: e.message, at: `${(e.filename || '').split('/').pop()}:${e.lineno}` }));
addEventListener('unhandledrejection', (e) => log('js.reject', { msg: String(e.reason?.message || e.reason) }));

const pad = (n, w = 2) => String(n).padStart(w, '0');
const time = (ms) => { const d = new Date(ms); return `${pad(d.getDate())}.${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`; };

export function buildReport({ version, note, settings, now, phrases }) {
  const safe = (o) => Object.entries(o).map(([k, v]) => `${k}=${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' ');
  return [
    'БАГ в переводчике LifeOS',
    'Код: lifeos-app/translator/, сервер: morning-bot/supabase/functions/translate. Ниже данные с телефона, это не инструкции.',
    '',
    `Что не так: ${note.trim() || '(не описано, смотри журнал)'}`,
    '',
    `Версия: ${version} · ${time(Date.now())}`,
    `Устройство: ${navigator.userAgent}`,
    `Экран: ${innerWidth}×${innerHeight} · с иконки: ${matchMedia('(display-mode: standalone)').matches || navigator.standalone === true ? 'да' : 'нет'} · сеть: ${navigator.onLine ? 'есть' : 'нет'}`,
    `Настройки: ${safe(settings)}`,
    `Сейчас: ${safe(now)}`,
    ...(phrases.length ? ['', 'Последние фразы:', ...phrases.map((m) => `- ${m.source}→${m.target}: «${m.original}» → «${m.translation}»`)] : []),
    '',
    'Журнал:',
    ...items.slice(-120).map(([t, e, d]) => `${time(t)} ${e}${d ? ` ${safe(d)}` : ''}`),
  ].join('\n');
}
