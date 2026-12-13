import { describe, expect, it } from 'vitest';
import { loudenVoice } from '../src/audio/loudness';

const SR = 16000;
function speechy(amp: number, secs = 1.5): Float32Array {
  // Syllable-like bursts of a 220 Hz tone with harmonics, separated by short gaps.
  const x = new Float32Array(Math.round(SR * secs));
  for (let i = 0; i < x.length; i++) {
    const t = i / SR;
    const env = Math.max(0, Math.sin(t * Math.PI * 5)) ** 2;
    x[i] =
      amp *
      env *
      (Math.sin(2 * Math.PI * 220 * t) +
        0.5 * Math.sin(2 * Math.PI * 440 * t) +
        0.3 * Math.sin(2 * Math.PI * 660 * t));
  }
  return x;
}
const db = (x: Float32Array): number => {
  let s = 0,
    c = 0;
  for (const v of x)
    if (Math.abs(v) > 1e-4) {
      s += v * v;
      c++;
    }
  return 10 * Math.log10(s / Math.max(1, c));
};
const peak = (x: Float32Array): number => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

describe('voice loudness', () => {
  it('brings a quiet phrase up a lot', () => {
    const x = speechy(0.02);
    const y = loudenVoice(x, SR);
    expect(db(y) - db(x)).toBeGreaterThan(18);
    expect(peak(y)).toBeLessThanOrEqual(0.94 + 1e-6);
  });

  it('is louder than plain peak normalisation', () => {
    // Real speech has sharp consonant peaks well above its average level.
    const x = speechy(0.1);
    for (let k = 1200; k < x.length; k += 4000)
      for (let i = 0; i < 24; i++) x[k + i] = 0.6 * (i % 2 ? -1 : 1);
    const p = peak(x);
    const norm = x.map((v) => (v * 0.85) / p);
    const y = loudenVoice(x, SR);
    expect(db(y)).toBeGreaterThan(db(norm) + 3);
  });

  it('never clips, even with a loud spike', () => {
    const x = speechy(0.1);
    x[8000] = 0.99;
    const y = loudenVoice(x, SR);
    expect(peak(y)).toBeLessThanOrEqual(0.94 + 1e-6);
  });

  it('handles silence and tiny clips', () => {
    expect(peak(loudenVoice(new Float32Array(500), SR))).toBe(0);
    expect(loudenVoice(new Float32Array(3), SR).length).toBe(3);
  });
});
