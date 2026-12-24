// Вид: иконки, волна голоса на кнопке, появление новых слов.
// Иконки — в стиле LifeOS: сетка 24, линия 1.8 (v4/src/ui/icons.js).
const icon = (d, size = 24, line = 1.8) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="${line}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const SPEAKER = '<path d="M4 9.8v4.4h3.4l4.6 3.8V6L7.4 9.8z"/>';
export const ICONS = {
  mic: icon('<rect x="9" y="3" width="6" height="11.5" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>'),
  done: icon('<path d="m5.5 12.6 4.2 4.2 8.8-9"/>', 24, 2.4),
  cancel: icon('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
  keys: icon('<rect x="3" y="6" width="18" height="12" rx="3"/><path d="M7 10h.01M10.3 10h.01M13.7 10h.01M17 10h.01M8.5 14.2h7"/>'),
  say: icon(`${SPEAKER}<path d="M15.5 9.2a4 4 0 0 1 0 5.6"/>`, 22),
  sound: icon(`${SPEAKER}<path d="M15.5 9.2a4 4 0 0 1 0 5.6M18 6.8a7.4 7.4 0 0 1 0 10.4"/>`),
  mute: icon(`${SPEAKER}<path d="m15.8 9.8 4.4 4.4M20.2 9.8l-4.4 4.4"/>`),
  feed: icon('<path d="M4.4 9.6A8 8 0 1 1 4 12"/><path d="M4 5v4.6h4.6M12 7.8V12l2.8 1.8"/>'),
  langs: icon('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.4 3.8 5.2 3.8 8.5s-1.3 6.1-3.8 8.5c-2.5-2.4-3.8-5.2-3.8-8.5S9.5 5.9 12 3.5z"/>'),
  split: icon('<rect x="5.5" y="3" width="13" height="18" rx="3.2"/><path d="M5.5 12h13"/>'),
  flip: icon('<path d="M8 19.5V5M4.5 8.5 8 5l3.5 3.5M16 4.5V19M12.5 15.5 16 19l3.5-3.5"/>'),
  bug: icon('<path d="M8.8 9.2a3.2 3.2 0 0 1 6.4 0"/><rect x="7" y="9.2" width="10" height="11" rx="5"/><path d="M12 12.5v7.7M7 14.5H3.5M17 14.5h3.5M7.6 11 4.8 8.8M16.4 11l2.8-2.2M7.8 17.8 5 19.8M16.2 17.8l2.8 2M9.8 6.3 8.6 4.3M14.2 6.3l1.2-2"/>'),
  up: icon('<path d="M12 19V5.5M6 11.5l6-6 6 6"/>'),
};

/** Знак приложения: синяя дуга — я, белая — собеседник, между ними голос. Он же на иконке. */
export const LOGO = '<svg class="logo" viewBox="0 0 120 120" fill="none" stroke-width="10" stroke-linecap="round" aria-hidden="true"><path class="arc-a" d="M43.1 23.7A40 40 0 0 0 43.1 96.3"/><path class="arc-b" d="M76.9 23.7A40 40 0 0 1 76.9 96.3"/><g><path d="M46 53v14"/><path d="M60 44v32"/><path d="M74 53v14"/></g></svg>';

export function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}
export const calm = matchMedia('(prefers-reduced-motion: reduce)'); // в телефоне включено «Уменьшение движения»
export const put = (node, text, lang) => { node.textContent = text; node.lang = lang; };

/** Текст растёт: показанные слова стоят на месте, новые проявляются в конце. Изменилось начало — меняется только то, что отличается. */
export function grow(node, text, lang) {
  const old = node.textContent, words = [...new Intl.Segmenter(lang, { granularity: 'word' }).segment(text)];
  let same = 0;
  while (same < old.length && old[same] === text[same]) same++;
  const next = same === text.length ? text.length : words.findLast((w) => w.index <= same)?.index ?? 0; // слово целиком: либо прежнее, либо новое
  let left = next;
  for (const part of [...node.childNodes]) {
    const size = part.textContent.length;
    if (!left) part.remove(); else if (size > left) part.textContent = part.textContent.slice(0, left);
    left = Math.max(0, left - size);
  }
  node.lang = lang;
  words.filter((w) => w.index >= next).forEach(({ segment }, i) => {
    const word = el('span', 'word', segment);
    word.style.animationDelay = `${Math.min(i * 28, 420)}ms`;
    node.append(word);
  });
}

/** Волна голоса, как в голосовом сообщении: расходится от кнопки в обе стороны. level — от 0 (тишина) до 1. */
export function wave(canvas) {
  const STEP = 6, WIDTH = 3, EVERY = 85; // шаг и толщина столбика, px; новый столбик раз в столько мс
  let bars = [], peak = 0, frame = 0, born = 0;
  function draw() {
    frame = requestAnimationFrame(draw);
    const now = performance.now(), dpr = Math.min(3, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if (now - born >= EVERY) { bars.unshift(peak); peak = 0; born = now - ((now - born) % EVERY); bars.length = Math.min(bars.length, Math.ceil(w / 2 / STEP) + 2); }
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const g = canvas.getContext('2d'), shift = calm.matches ? 1 : (now - born) / EVERY;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.fillStyle = getComputedStyle(canvas).color;
    bars.forEach((level, i) => {
      const x = (i + shift) * STEP, size = Math.max(WIDTH, level * h * (i ? 1 : shift)), far = x / (w / 2);
      g.globalAlpha = Math.max(0, Math.min(1, (1 - far) * 2.2)) * (level > 0.05 ? 0.95 : 0.5);
      for (const side of [-1, 1]) { g.beginPath(); g.roundRect(w / 2 + side * x - WIDTH / 2, (h - size) / 2, WIDTH, size, WIDTH / 2); g.fill(); }
    });
  }
  return {
    start() { cancelAnimationFrame(frame); bars = []; peak = 0; born = performance.now(); draw(); },
    push(level) { peak = Math.max(peak, level); },
    stop() { cancelAnimationFrame(frame); canvas.width = 0; },
  };
}
