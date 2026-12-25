// Копия звука с микрофона прямо во время записи: на паузе из неё собирается всё, что уже сказано.
// MediaRecorder отдаёт готовый файл только в конце, поэтому он остаётся запасным вариантом.
const code = `registerProcessor('capture', class extends AudioWorkletProcessor {
  constructor() {
    super();
    this.block = new Float32Array(1024);
    this.n = 0;
    this.on = true;
    this.port.onmessage = () => { this.on = false; };
  }
  process([input]) {
    if (input[0]) {
      this.block.set(input[0], this.n);
      this.n += input[0].length;
      if (this.n >= this.block.length) { this.port.postMessage(this.block.slice()); this.n = 0; }
    }
    return this.on;
  }
})`;
const loading = new WeakMap(); // у каждого звукового движка обработчик свой
/** Загрузить обработчик заранее. false — браузер так не умеет: перевод пойдёт только после конца записи. */
export function prepare(ctx) {
  if (!loading.has(ctx)) loading.set(ctx, (async () => {
    try {
      await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
      return true;
    } catch { return false; }
  })());
  return loading.get(ctx);
}
export function attach(ctx, source) {
  const blocks = [], node = new AudioWorkletNode(ctx, 'capture');
  let length = 0;
  node.port.onmessage = (e) => { blocks.push(e.data); length += e.data.length; };
  source.connect(node).connect(ctx.destination); // на выходе тишина, но без подключения к выходу узел не работает
  return {
    seconds: () => length / ctx.sampleRate,
    buffer(seconds = Infinity) { // с начала записи и до этого места
      const size = Math.max(1, Math.min(length, Math.round(seconds * ctx.sampleRate)));
      const all = new AudioBuffer({ length: size, sampleRate: ctx.sampleRate, numberOfChannels: 1 });
      let at = 0;
      for (const b of blocks) {
        if (at >= size) break;
        all.copyToChannel(b.subarray(0, size - at), 0, at);
        at += b.length;
      }
      return all;
    },
    stop() { node.port.postMessage('stop'); node.disconnect(); },
  };
}
