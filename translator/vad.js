// Есть ли сейчас речь. На вход громкость раз в несколько десятков мс, сам звук сюда не попадает.
// Каждый раз заново смотрим на последние 8 с: между самым тихим и самым громким проводим черту, выше неё — речь.
// Поэтому слитная фраза без единой паузы находится, как только после неё стало тихо.
const WINDOW_MS = 8000;
const MIN_RANGE = 10;  // дБ: голос громче фона меньше чем на 10 дБ — паузы не различить
const SAME_VOICE = 10; // тише самой громкой речи не больше чем на 10 дБ — похоже, это снова он, а не голоса вокруг
const BLIP_MS = 100;   // щелчок короче этого — не речь
const WINDOW_HALF_MS = 40; // громкость измерена за последние 85 мс, её середина — чуть раньше
const FLOOR_DB = -75;  // первые мгновения микрофон отдаёт нули, они не должны сдвигать черту
const QUIET_DB = -55;  // тише этого — просто тихая комната, речи нет
export function createVad() {
  const frames = [];
  let now = 0, heard = 0, voice = 0, loud = 0, top = -Infinity;
  const lastAbove = (edge, before) => { // когда в последний раз было громче черты дольше щелчка
    let run = 0, end = before;
    for (const f of frames) { run = f.db > edge ? run + f.ms : 0; if (run >= BLIP_MS) end = Math.max(end, f.end); }
    return end;
  };
  const quietest = (from, to) => { // самое тихое место между from и to: там фразу можно разделить, не разрезав слово
    const near = frames.filter((f) => f.end >= from && f.end <= to), sum = near.map((f, i) => (near[i - 1] ?? f).db + 2 * f.db + (near[i + 1] ?? f).db);
    return near.length ? near.at(sum.lastIndexOf(Math.min(...sum))).end - WINDOW_HALF_MS : to;
  };
  return (db, ms) => {
    now += ms;
    frames.push({ db: Math.max(db, FLOOR_DB), ms, end: now });
    while (now - frames[0].end > WINDOW_MS) frames.shift();
    const sorted = frames.map((f) => f.db).sort((a, b) => a - b);
    const low = sorted[Math.floor(sorted.length * 0.1)], high = sorted[Math.max(0, sorted.length - 3)], range = high - low;
    const quiet = high <= QUIET_DB, clear = !quiet && range >= MIN_RANGE;
    top = Math.max(top, high);
    loud = lastAbove(top - SAME_VOICE, loud);
    if (clear) {
      heard = lastAbove(low + range * 0.4, heard);
      voice = lastAbove(low + Math.max(range * 0.4, Math.min(15, range * 0.6)), voice);
    }
    // now — мс от начала записи. Когда кончилось (0 — ещё не было): heard — любая речь, даже тихий конец фразы; voice — уверенный голос, громче шума вокруг;
    // loud — звук, такой же громкий, как сама речь. quiet — в комнате тихо; clear — голос отличим от фона
    return { now, heard, voice, loud, quiet, clear, range, low, high, quietest };
  };
}
