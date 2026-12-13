import { describe, expect, it } from 'vitest';
import { Brain, colorName, personality, type BrainContext } from '../src/brain/brain';
import { RIDDLES, QUIZ } from '../src/brain/content';
import { findNumber, normalize, parseNumber } from '../src/brain/text';
import { generateCharacter } from '../src/gen/generate';
import { rngFromString } from '../src/rng';

const spec = generateCharacter('BRAIN001', 2);
function ctx(extra: Partial<BrainContext> = {}): BrainContext {
  return {
    spec,
    name: 'Pip',
    now: new Date(2026, 11, 13, 15, 5),
    foundAt: new Date(2026, 11, 10, 9, 0).getTime(),
    buddies: 7,
    rng: rngFromString('test'),
    ...extra,
  };
}
const ask = (b: Brain, q: string, c = ctx()) => b.reply(q, c);

describe('brain text helpers', () => {
  it('normalises speech', () => {
    expect(normalize('  What’s YOUR name?! ')).toBe("what's your name");
    expect(normalize('5+5')).toBe('5 + 5');
    expect(normalize('6×7')).toBe('6 times 7');
  });
  it('reads numbers in words', () => {
    expect(parseNumber(['twenty', 'one'])!.value).toBe(21);
    expect(parseNumber(['a', 'hundred'])!.value).toBe(100);
    expect(parseNumber(['one', 'hundred', 'and', 'five'])!.value).toBe(105);
    expect(parseNumber(['42'])!.value).toBe(42);
    expect(parseNumber(['to'])).toBeNull();
    expect(parseNumber(['to'], true)!.value).toBe(2);
    expect(findNumber('is it seven')).toBe(7);
  });
  it('names colours', () => {
    expect(colorName('#ff0000')).toBe('red');
    expect(colorName('#3f8cff')).toBe('blue');
    expect(colorName('#5fd068')).toBe('green');
    expect(colorName('#ffffff')).toBe('white');
    expect(colorName('#ffc0cb')).toBe('pink');
  });
});

describe('buddy brain', () => {
  it('knows its name, even after a greeting', () => {
    const b = new Brain();
    expect(ask(b, 'hi what is your name').text).toContain('Pip');
    expect(ask(b, 'who are you').text).toContain('Pip');
  });

  it('greets and waves', () => {
    const r = ask(new Brain(), 'hello');
    expect(r.action).toBe('wave');
  });

  it('does maths', () => {
    const b = new Brain();
    expect(ask(b, 'what is 7 plus 5').text).toContain('is 12');
    expect(ask(b, "what's three times four").text).toContain('is 12');
    expect(ask(b, '10 minus 2').text).toContain('is 8');
    expect(ask(b, 'what is 9 divided by 2').text).toContain('is 4.5');
    expect(ask(b, 'what is 5 divided by 0').text).toMatch(/zero/);
    expect(ask(b, '6×7').text).toContain('is 42');
    expect(ask(b, 'what is twenty one plus one').text).toContain('is 22');
  });

  it('tells the time and date', () => {
    const b = new Brain();
    expect(ask(b, 'what time is it').text).toContain('3:05 in the afternoon');
    expect(ask(b, 'what day is it today').text).toContain('Sunday, December 13');
  });

  it('knows how long you have been friends', () => {
    expect(ask(new Brain(), 'how old are you').text).toContain('3 days');
    expect(ask(new Brain(), 'how old are you', ctx({ foundAt: undefined })).text).toMatch(
      /brand new/,
    );
  });

  it('has a stable personality from its look', () => {
    const a = personality(spec);
    const b = personality(generateCharacter('BRAIN001', 2));
    expect(a).toEqual(b);
    const r = ask(new Brain(), 'what is your favourite colour');
    expect(r.text.toLowerCase()).toContain(a.color.split(' ')[0]!);
    expect(ask(new Brain(), 'where do you live').text).toContain(a.home);
  });

  it('tells jokes without repeating until all were told', () => {
    const b = new Brain();
    const seen = new Set<string>();
    for (let i = 0; i < 10; i++) seen.add(ask(b, 'tell me a joke').text);
    expect(seen.size).toBe(10);
  });

  it('plays riddles: right answer', () => {
    const b = new Brain();
    const q = ask(b, 'tell me a riddle').text;
    const r = RIDDLES.find((x) => x.q === q)!;
    expect(b.inGame).toBe(true);
    const res = ask(b, `is it a ${r.a[0]}`);
    expect(res.text).toMatch(/^Yes!/);
    expect(b.inGame).toBe(false);
  });

  it('plays riddles: give up', () => {
    const b = new Brain();
    ask(b, 'riddle');
    expect(ask(b, 'I give up').text).toMatch(/^It’s/);
    expect(b.inGame).toBe(false);
  });

  it('runs a three-question quiz and scores it', () => {
    const b = new Brain();
    let q = ask(b, 'quiz').text;
    let last = '';
    for (let i = 0; i < 3; i++) {
      const item = QUIZ.find((x) => q.includes(x.q))!;
      last = ask(b, item.a[0]!).text;
      q = last;
    }
    expect(last).toContain('3 out of 3');
    expect(b.inGame).toBe(false);
  });

  it('plays guess my number to the end', () => {
    const b = new Brain();
    ask(b, 'guess my number');
    let r = '';
    for (let n = 1; n <= 10 && b.inGame; n++) r = ask(b, String(n)).text;
    expect(r).toMatch(/^Yes!/);
  });

  it('understands number words in the guessing game', () => {
    const b = new Brain();
    ask(b, "let's play guess my number");
    expect(ask(b, 'is it five').text).toMatch(/Higher|Lower|Yes/);
  });

  it('plays rock paper scissors and keeps score', () => {
    const b = new Brain();
    ask(b, 'rock paper scissors');
    const r = ask(b, 'rock');
    expect(r.text).toMatch(/I picked (rock|paper|scissors)/);
    expect(r.text).toMatch(/You \d, me \d/);
    expect(ask(b, 'stop').text).toMatch(/fun/);
    expect(b.inGame).toBe(false);
  });

  it('offers games when asked to play', () => {
    const r = ask(new Brain(), "let's play a game");
    expect(r.chips).toContain('Riddle');
  });

  it('moves: dance, sleep, sing', () => {
    expect(ask(new Brain(), 'can you dance').action).toBe('dance');
    expect(ask(new Brain(), 'good night').action).toBe('yawn');
    expect(ask(new Brain(), 'sing me a song').action).toBe('sing');
  });

  it('spells, counts, opposites, animal sounds, colours', () => {
    const b = new Brain();
    expect(ask(b, 'how do you spell cat').text).toBe('C, A, T. cat!');
    expect(ask(b, 'count to five').text).toBe('1, 2, 3, 4, 5!');
    expect(ask(b, 'count to 100').text).toContain('as high as I go');
    expect(ask(b, 'what is the opposite of hot').text).toContain('cold');
    expect(ask(b, 'what does a cow say').text).toContain('Moo');
    expect(ask(b, 'what colour do red and blue make').text).toContain('purple');
  });

  it('is gentle with feelings and points to a grown-up when it matters', () => {
    expect(ask(new Brain(), 'I am scared').text).toMatch(/grown-up/);
    expect(ask(new Brain(), 'someone is bullying me at school').text).toMatch(
      /not alone|grown-up|sorry/i,
    );
    expect(ask(new Brain(), "i'm sad").chips).toContain('Tell me a joke');
  });

  it('asks for kind words instead of repeating rude ones', () => {
    expect(ask(new Brain(), 'you are stupid').text).toMatch(/kind words/);
  });

  it('has friendly fallbacks for unknown questions', () => {
    const b = new Brain();
    const a = ask(b, 'what is the capital of mongolia').text;
    const c = ask(b, 'how do airplanes fly exactly').text;
    expect(a).not.toBe(c);
    expect(a.length).toBeGreaterThan(10);
  });

  it('never throws on odd input', () => {
    const b = new Brain();
    for (const s of [
      '',
      '   ',
      '???',
      'a'.repeat(500),
      '1 plus',
      'plus 2',
      'count to',
      'spell',
      '∞',
    ])
      expect(() => ask(b, s)).not.toThrow();
  });
});
