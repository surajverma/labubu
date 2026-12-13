import { describe, expect, it } from 'vitest';
import { resample, shiftVoice, timeStretch } from '../src/audio/pitch';

const SR = 16000;
function tone(hz: number, secs: number): Float32Array {
  const x = new Float32Array(Math.round(SR * secs));
  for (let i = 0; i < x.length; i++) x[i] = 0.5 * Math.sin((2 * Math.PI * hz * i) / SR);
  return x;
}
/** Frequency from rising zero crossings, ignoring the ends. */
function freq(x: Float32Array): number {
  const a = Math.floor(x.length * 0.15),
    b = Math.floor(x.length * 0.85);
  let n = 0;
  for (let i = a + 1; i < b; i++) if (x[i - 1]! < 0 && x[i]! >= 0) n++;
  return n / ((b - a) / SR);
}

describe('voice pitch shifter', () => {
  it('time-stretch keeps pitch and changes length', () => {
    const x = tone(220, 1);
    const y = timeStretch(x, SR, 1.4);
    expect(y.length).toBeCloseTo(x.length * 1.4, -1);
    expect(freq(y)).toBeGreaterThan(210);
    expect(freq(y)).toBeLessThan(230);
  });

  it('resample changes pitch and length together', () => {
    const y = resample(tone(200, 1), 1.5);
    expect(y.length).toBeCloseTo(SR / 1.5, -1);
    expect(freq(y)).toBeCloseTo(300, -1);
  });

  it('deep voice: lower pitch, same speed', () => {
    const x = tone(200, 1.2);
    const y = shiftVoice(x, SR, 0.72, 1);
    expect(Math.abs(y.length - x.length) / x.length).toBeLessThan(0.03);
    expect(freq(y)).toBeGreaterThan(134);
    expect(freq(y)).toBeLessThan(154);
  });

  it('funny voice: higher pitch, a little quicker', () => {
    const x = tone(200, 1.2);
    const y = shiftVoice(x, SR, 1.6, 1.15);
    expect(Math.abs(y.length - x.length / 1.15) / x.length).toBeLessThan(0.03);
    expect(freq(y)).toBeGreaterThan(305);
    expect(freq(y)).toBeLessThan(335);
  });

  it('stays clean (no blow-ups)', () => {
    const y = shiftVoice(tone(180, 1), SR, 0.72, 1);
    let peak = 0;
    for (const v of y) peak = Math.max(peak, Math.abs(v));
    expect(peak).toBeLessThan(0.75);
    expect(peak).toBeGreaterThan(0.3);
  });
});
