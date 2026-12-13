/** Text helpers for the buddy brain: normalising speech and reading numbers. */

/** Lower-case, unify apostrophes, drop punctuation, single spaces. Keeps + - * / for maths. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/×/g, ' times ')
    .replace(/÷/g, ' divided by ')
    .replace(/(\d)\s*([+*/x-])\s*(\d)/g, '$1 $2 $3')
    .replace(/[^a-z0-9'+*/.\- ]+/g, ' ')
    .replace(/(^|\s)'|'(\s|$)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const SMALL: Record<string, number> = {
  zero: 0,
  oh: 0,
  none: 0,
  one: 1,
  won: 1,
  two: 2,
  to: 2,
  too: 2,
  three: 3,
  four: 4,
  for: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  ate: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
};
const TENS: Record<string, number> = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};
// Homophones only count as numbers when that's clearly what was meant (see parseNumber).
const HOMOPHONES = new Set(['oh', 'none', 'won', 'to', 'too', 'for', 'ate']);

/**
 * Reads a number at the start of `words` ("12", "twenty one", "a hundred and five").
 * Returns the value and how many words it used, or null.
 */
export function parseNumber(
  words: string[],
  allowHomophones = false,
): { value: number; used: number } | null {
  const w0 = words[0];
  if (w0 === undefined) return null;
  if (/^-?\d+(\.\d+)?$/.test(w0)) return { value: Number(w0), used: 1 };
  let i = 0;
  let total = 0;
  let any = false;
  if (words[i] === 'a' && words[i + 1] === 'hundred') i++;
  const small = (w: string | undefined): number | undefined =>
    w !== undefined && (allowHomophones || !HOMOPHONES.has(w)) ? SMALL[w] : undefined;
  for (;;) {
    const w = words[i];
    if (w === undefined) break;
    if (TENS[w] !== undefined) {
      total += TENS[w]!;
      any = true;
      i++;
      const u = small(words[i]);
      if (u !== undefined && u > 0 && u < 10) {
        total += u;
        i++;
      }
    } else if (small(w) !== undefined) {
      total += small(w)!;
      any = true;
      i++;
    } else if (w === 'hundred' && (any || words[i - 1] === 'a')) {
      total = (any ? total : 1) * 100;
      any = true;
      i++;
      if (words[i] === 'and') i++;
      continue;
    } else break;
    if (words[i] !== 'hundred') break;
  }
  return any ? { value: total, used: i } : null;
}

/** Finds the first number anywhere in a sentence. */
export function findNumber(text: string, allowHomophones = false): number | null {
  const words = text.split(' ');
  for (let i = 0; i < words.length; i++) {
    const n = parseNumber(words.slice(i), allowHomophones);
    if (n) return n.value;
  }
  return null;
}

/** True if any of the phrases appears as whole words in the text. */
export function has(text: string, ...phrases: string[]): boolean {
  const t = ` ${text} `;
  return phrases.some((p) => t.includes(` ${p} `));
}

/** Number to friendly text (integers as-is, otherwise up to 2 decimals). */
export function say(n: number): string {
  if (Number.isInteger(n)) return String(n);
  return String(Math.round(n * 100) / 100);
}
