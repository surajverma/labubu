/**
 * Pitch and speed change for a recorded clip, done independently: a buddy can talk higher
 * or lower without sounding slowed-down or sped-up. Pure functions (unit-tested).
 *
 * Method: WSOLA time-stretch (overlap-add of short windows, each nudged to line up with
 * the previous one so the waveform stays continuous), then resampling, which multiplies
 * both pitch and speed by the same factor and cancels the stretch.
 */

/** Time-stretches `x` so the result is about `factor` times as long, at the same pitch. */
export function timeStretch(x: Float32Array, sampleRate: number, factor: number): Float32Array {
  if (Math.abs(factor - 1) < 1e-3) return x.slice();
  const W = Math.max(64, Math.round(sampleRate * 0.03) & ~1);
  const Hs = W >> 1;
  const Ha = Hs / factor;
  const tol = Math.round(sampleRate * 0.008);
  const outLen = Math.max(1, Math.round(x.length * factor));
  const out = new Float32Array(outLen + W);
  const norm = new Float32Array(outLen + W);
  const win = new Float32Array(W);
  for (let i = 0; i < W; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / W);
  const at = (i: number): number => (i >= 0 && i < x.length ? x[i]! : 0);

  let nat = 0; // where the previous frame "naturally" continues in the input
  for (let k = 0; k * Hs < outLen; k++) {
    const target = Math.round(k * Ha);
    let best = target;
    if (k > 0) {
      // Find the offset whose start looks most like the natural continuation.
      let bestC = -Infinity;
      for (let d = -tol; d <= tol; d += 2) {
        const p = target + d;
        if (p < 0 || p + Hs >= x.length) continue;
        let c = 0;
        for (let i = 0; i < Hs; i += 4) c += at(p + i) * at(nat + i);
        if (c > bestC) {
          bestC = c;
          best = p;
        }
      }
    }
    const o = k * Hs;
    for (let i = 0; i < W; i++) {
      out[o + i]! += at(best + i) * win[i]!;
      norm[o + i]! += win[i]!;
    }
    nat = best + Hs;
  }
  const res = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) res[i] = norm[i]! > 1e-3 ? out[i]! / norm[i]! : 0;
  return res;
}

/** Linear-interpolation resample: reads `x` at `rate` samples per output sample. */
export function resample(x: Float32Array, rate: number): Float32Array {
  const n = Math.max(1, Math.floor((x.length - 1) / rate));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = i * rate;
    const j = Math.floor(p);
    const f = p - j;
    out[i] = x[j]! * (1 - f) + (x[j + 1] ?? 0) * f;
  }
  return out;
}

/**
 * Changes pitch by `pitch` (2 = an octave up) and speed by `speed` (1 = same length,
 * 1.2 = 20% quicker), independently.
 */
export function shiftVoice(
  x: Float32Array,
  sampleRate: number,
  pitch: number,
  speed: number,
): Float32Array {
  if (Math.abs(pitch - 1) < 1e-3 && Math.abs(speed - 1) < 1e-3) return x.slice();
  const stretched = timeStretch(x, sampleRate, pitch / speed);
  return Math.abs(pitch - 1) < 1e-3 ? stretched : resample(stretched, pitch);
}
