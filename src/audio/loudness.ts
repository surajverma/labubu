/**
 * Makes a recorded phrase loud and clear on a small phone speaker, without crackling:
 * removes rumble, brings speech up to a target loudness (not just the loudest peak), and
 * runs a look-ahead limiter so nothing clips. Pure function (unit-tested).
 */
export function loudenVoice(
  x: Float32Array,
  sampleRate: number,
  targetDb = -12,
  ceiling = 0.94,
): Float32Array {
  const n = x.length;
  const y = new Float32Array(n);
  // 1. One-pole high-pass at ~110 Hz: rumble and handling noise eat headroom.
  const a = Math.exp((-2 * Math.PI * 110) / sampleRate);
  let px = 0,
    py = 0;
  for (let i = 0; i < n; i++) {
    const v = x[i]!;
    py = a * (py + v - px);
    px = v;
    y[i] = py;
  }
  // 2. Loudness of the speech part only (20 ms frames within 35 dB of the loudest).
  const F = Math.max(1, Math.round(sampleRate * 0.02));
  const frames: number[] = [];
  for (let s = 0; s < n; s += F) {
    let sum = 0;
    const e = Math.min(n, s + F);
    for (let i = s; i < e; i++) sum += y[i]! * y[i]!;
    frames.push(Math.sqrt(sum / Math.max(1, e - s)));
  }
  const loudest = Math.max(1e-9, ...frames);
  const voiced = frames.filter((r) => r > loudest * 0.018);
  const rms = Math.sqrt(voiced.reduce((acc, r) => acc + r * r, 0) / Math.max(1, voiced.length));
  const target = Math.pow(10, targetDb / 20);
  const g = Math.min(12, Math.max(1, target / Math.max(1e-9, rms)));
  for (let i = 0; i < n; i++) y[i]! *= g;
  // 3. Look-ahead limiter on 64-sample blocks: each block's gain also covers the next
  //    block's peak; gain eases back up over ~25 ms.
  const B = 64;
  const blocks = Math.ceil(n / B);
  const want = new Float32Array(blocks);
  for (let b = 0; b < blocks; b++) {
    let pk = 0;
    for (let i = b * B, e = Math.min(n, i + B); i < e; i++) pk = Math.max(pk, Math.abs(y[i]!));
    want[b] = pk > ceiling ? ceiling / pk : 1;
  }
  const rel = Math.exp(-B / (sampleRate * 0.025));
  const gain = new Float32Array(blocks + 1);
  let cur = 1;
  for (let b = 0; b < blocks; b++) {
    const need = Math.min(want[b]!, want[b + 1] ?? 1);
    cur = need < cur ? need : need - (need - cur) * rel;
    gain[b] = cur;
  }
  gain[blocks] = cur;
  for (let b = 0; b < blocks; b++) {
    const g0 = b === 0 ? gain[0]! : Math.min(gain[b - 1]!, gain[b]!);
    const g1 = gain[b]!;
    for (let i = b * B, e = Math.min(n, i + B); i < e; i++) {
      const k = (i - b * B) / B;
      y[i]! *= g0 + (g1 - g0) * k;
    }
  }
  // Final safety: nothing over the ceiling.
  for (let i = 0; i < n; i++) y[i] = Math.max(-ceiling, Math.min(ceiling, y[i]!));
  return y;
}
