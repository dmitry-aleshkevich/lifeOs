/* время таймера: одно и то же в окошке (app.js) и в виджете на рабочем столе (desk.js) */
const now = () => Date.now();
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const hm = (ms) => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
function clock(c) {
  const t = c.pausedAt || now(), spent = t - c.startedAt;
  if (c.dueAt) {   // 22.12 (п. 160): «успеть до» — отсчёт до срока, пауза его не держит
    const left = c.dueAt - now(), s = Math.ceil(Math.abs(left) / 1000), h = Math.floor(s / 3600), hms = h ? h + ':' + mmss((s % 3600) * 1000).padStart(5, '0') : mmss(s * 1000);
    return { text: (left < 0 ? '+' : '') + hms, over: left <= 0, soon: left > 0 && left <= 9e5, part: left <= 0 ? 1 : Math.max(0, Math.min(1, spent / Math.max(1, spent + left))) };
  }
  if (!c.endsAt) return { text: mmss(spent), over: false, part: 0 };
  const left = c.endsAt - t;
  return { text: left < 0 ? '+' + mmss(-left) : mmss(left), over: left < 0, part: left < 0 ? 1 : Math.min(1, spent / Math.max(1, c.endsAt - c.startedAt)) };
}
