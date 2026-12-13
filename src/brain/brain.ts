import type { CharacterSpec } from '../gen/types';
import { partName } from '../gen/parts';
import { rngFromString, type Rng } from '../rng';
import {
  ANIMAL_SOUNDS,
  COLOR_MIX,
  FACTS,
  JOKES,
  OPPOSITES,
  QUIZ,
  RIDDLES,
  STORIES,
  UNKIND,
  WOULD_YOU_RATHER,
} from './content';
import { findNumber, has, normalize, parseNumber, say } from './text';

/**
 * The buddy brain: a scripted, offline, kid-safe chat partner. It understands a set of
 * everyday questions and runs a few talk games. No AI model and nothing leaves the
 * phone: everything here is plain rules and the lists in content.ts.
 */

/** Something the buddy does while it answers. */
export type BuddyAction =
  'dance' | 'wave' | 'spin' | 'jump' | 'shy' | 'yawn' | 'nod' | 'sing' | 'stretch' | 'giggle';

export interface Reply {
  text: string;
  action?: BuddyAction;
  /** Quick replies to show as tappable chips. */
  chips?: string[];
}

export interface BrainContext {
  spec: CharacterSpec;
  /** The buddy's display name (nickname if set). */
  name: string;
  now: Date;
  /** When the player found this buddy (ms), if owned. */
  foundAt?: number;
  /** How many buddies the player owns. */
  buddies: number;
  /** Random source (tests pass a seeded one). */
  rng?: Rng;
}

type Game =
  | { kind: 'riddle'; i: number; tries: number }
  | { kind: 'quiz'; i: number; score: number; asked: number }
  | { kind: 'guess'; n: number; tries: number }
  | { kind: 'rps'; wins: number; losses: number }
  | { kind: 'wyr' };

export const START_CHIPS = [
  'Tell me a joke',
  'Let’s play a game',
  'What’s your name?',
  'Tell me a story',
];
const PLAY_CHIPS = ['Rock paper scissors', 'Guess my number', 'Riddle', 'Quiz'];

/** Colour name for a hex colour (by hue / lightness). */
export function colorName(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return 'rainbow';
  const v = parseInt(m[1]!, 16);
  const r = ((v >> 16) & 255) / 255,
    g = ((v >> 8) & 255) / 255,
    b = (v & 255) / 255;
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d < 0.08) return l > 0.85 ? 'white' : l < 0.2 ? 'black' : 'grey';
  const raw = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const h = (raw * 60 + 360) % 360;
  if (h < 15 || h >= 335) return l > 0.75 ? 'pink' : 'red';
  if (h < 45) return l < 0.4 ? 'brown' : l > 0.8 ? 'peach' : 'orange';
  if (h < 70) return 'yellow';
  if (h < 160) return l > 0.8 ? 'mint green' : 'green';
  if (h < 200) return 'turquoise';
  if (h < 255) return l > 0.8 ? 'sky blue' : 'blue';
  if (h < 290) return l > 0.78 ? 'lilac' : 'purple';
  return 'pink';
}

const FOODS = [
  'strawberries',
  'pancakes',
  'cookies',
  'noodles',
  'apple slices',
  'pizza',
  'muffins',
  'blueberries',
];
const ANIMALS = [
  'bunnies',
  'penguins',
  'otters',
  'puppies',
  'kittens',
  'pandas',
  'ducklings',
  'hedgehogs',
];
const GAMES = ['hide and seek', 'tag', 'puzzles', 'building blocks', 'dress up', 'hopscotch'];
const SONGS = ['the spinny song', 'the blind box boogie', 'the happy hum', 'the wiggle waltz'];

/** The buddy's personality, worked out from its look (same buddy = same answers). */
export function personality(s: CharacterSpec): {
  color: string;
  food: string;
  animal: string;
  game: string;
  song: string;
  thing: string | null;
  home: string;
  hobby: string;
} {
  const r = rngFromString(`brain|${s.seed}|${s.generatorVersion}`);
  const pick = <T>(a: T[]): T => a[Math.floor(r() * a.length)]!;
  const t = new Set(s.tags);
  const food =
    s.accessory === 'icecream'
      ? 'ice cream'
      : s.accessory === 'lollipop'
        ? 'lollipops'
        : t.has('sweet')
          ? 'cupcakes'
          : t.has('ocean')
            ? 'seaweed crisps'
            : t.has('space')
              ? 'moon cheese'
              : pick(FOODS);
  const hobby = t.has('music')
    ? 'playing music'
    : t.has('sporty')
      ? 'skateboarding'
      : t.has('art')
        ? 'taking photos'
        : t.has('space')
          ? 'looking at the stars'
          : t.has('school')
            ? 'reading books'
            : t.has('magic')
              ? 'doing magic tricks'
              : t.has('sleepy')
                ? 'napping'
                : t.has('ocean')
                  ? 'swimming'
                  : pick(['dancing', 'drawing', 'collecting shiny pebbles', 'singing', 'bouncing']);
  return {
    color: colorName(s.palette.outfit),
    food,
    animal: pick(ANIMALS),
    game: pick(GAMES),
    song: pick(SONGS),
    thing: s.accessory !== 'none' ? partName('accessory', s.accessory).toLowerCase() : null,
    home: partName('scene', s.scene).toLowerCase(),
    hobby,
  };
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export class Brain {
  private game: Game | null = null;
  private used = new Map<string, Set<number>>();
  private lastFallback = -1;

  /** True while a talk game is waiting for the player's answer. */
  get inGame(): boolean {
    return this.game !== null;
  }

  reset(): void {
    this.game = null;
  }

  /** A fresh item from a list, avoiding repeats until all were used. */
  private fresh(key: string, n: number, rng: Rng): number {
    let set = this.used.get(key);
    if (!set || set.size >= n) {
      set = new Set();
      this.used.set(key, set);
    }
    let i = Math.floor(rng() * n);
    while (set.has(i)) i = (i + 1) % n;
    set.add(i);
    return i;
  }

  greeting(ctx: BrainContext): Reply {
    return {
      text: `Hi! I’m ${ctx.name}. Ask me anything, or say “let’s play”!`,
      action: 'wave',
      chips: START_CHIPS,
    };
  }

  reply(input: string, ctx: BrainContext): Reply {
    const rng = ctx.rng ?? Math.random;
    const t = normalize(input);
    if (!t) return { text: 'I didn’t catch that. Can you say it again?', chips: START_CHIPS };

    if (UNKIND.some((w) => has(t, w)))
      return { text: 'Hmm, let’s use kind words. Kind words make me happy!', action: 'shy' };

    // Feelings first: a gentle answer and a nudge to a grown-up when it matters.
    if (
      has(
        t,
        'scared',
        'afraid',
        'scary',
        'hurt',
        'hurts',
        'hurting',
        'lonely',
        'crying',
        'cry',
        'nightmare',
        'worried',
        'hit me',
        'mean to me',
      ) ||
      /\bbull(y|ied|ies|ying)\b/.test(t)
    )
      return {
        text: 'I’m sorry you feel that way. You’re not alone. Please tell a grown-up you trust — they can help. I’m here with you too!',
        action: 'nod',
      };
    if (has(t, 'sad', 'upset', 'grumpy', 'angry', 'mad'))
      return {
        text: 'Aww. Big hug! Want to hear a joke? Sometimes a giggle helps.',
        action: 'nod',
        chips: ['Tell me a joke', 'Tell me a story'],
      };

    // Stop a game.
    if (this.game && has(t, 'stop', 'quit', 'end game', 'no more', 'something else', 'enough')) {
      this.game = null;
      return { text: 'Okay! That was fun. What next?', chips: START_CHIPS };
    }
    if (this.game) {
      const g = this.inGameReply(t, rng);
      if (g) return g;
    }

    return this.intent(t, ctx, rng);
  }

  private inGameReply(t: string, rng: Rng): Reply | null {
    const g = this.game!;
    if (g.kind === 'riddle') {
      const r = RIDDLES[g.i]!;
      if (has(t, 'give up', 'i give up', 'tell me', "i don't know", 'dunno', 'no idea')) {
        this.game = null;
        return {
          text: `It’s ${r.say.toLowerCase()} Want another riddle?`,
          chips: ['Another riddle', 'Tell me a joke'],
        };
      }
      if (r.a.some((a) => has(t, a) || t.includes(a))) {
        this.game = null;
        return {
          text: `Yes! ${r.say} You’re so clever! Want another one?`,
          action: 'dance',
          chips: ['Another riddle', 'Quiz'],
        };
      }
      if (has(t, 'another', 'next', 'riddle')) return null;
      g.tries++;
      if (g.tries >= 2) {
        this.game = null;
        return {
          text: `Good try! The answer is… ${r.say} Want another?`,
          chips: ['Another riddle', 'Tell me a joke'],
        };
      }
      return { text: 'Hmm, not quite! Try again, or say “I give up”.', chips: ['I give up'] };
    }
    if (g.kind === 'quiz') {
      const q = QUIZ[g.i]!;
      const right = q.a.some((a) => has(t, a));
      g.asked++;
      if (right) g.score++;
      const lead = right ? `Correct! ${q.say}` : `Nice try! It’s ${q.say.toLowerCase()}`;
      if (g.asked >= 3) {
        const score = g.score;
        this.game = null;
        return {
          text: `${lead} You got ${score} out of 3! ${score === 3 ? 'Perfect score!' : 'Great job!'}`,
          action: score >= 2 ? 'dance' : 'nod',
          chips: ['Quiz', 'Riddle', 'Tell me a joke'],
        };
      }
      g.i = this.fresh('quiz', QUIZ.length, rng);
      return { text: `${lead} Next one: ${QUIZ[g.i]!.q}`, action: right ? 'jump' : undefined };
    }
    if (g.kind === 'guess') {
      const n = findNumber(t, true);
      if (n === null) return { text: 'Say a number from 1 to 10!' };
      g.tries++;
      if (n === g.n) {
        this.game = null;
        return {
          text: `Yes! It was ${g.n}! You got it in ${g.tries} ${g.tries === 1 ? 'try' : 'tries'}!`,
          action: 'dance',
          chips: ['Guess my number', 'Rock paper scissors'],
        };
      }
      return { text: n < g.n ? `Higher than ${say(n)}!` : `Lower than ${say(n)}!` };
    }
    if (g.kind === 'rps') {
      const moves = ['rock', 'paper', 'scissors'] as const;
      const you = moves.find((m) => has(t, m) || (m === 'scissors' && has(t, 'scissor')));
      if (!you)
        return { text: 'Say rock, paper or scissors!', chips: ['Rock', 'Paper', 'Scissors'] };
      const me = moves[Math.floor(rng() * 3)]!;
      const beats: Record<string, string> = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
      let res: string;
      let action: BuddyAction | undefined;
      if (you === me) res = 'It’s a tie!';
      else if (beats[you] === me) {
        g.wins++;
        res = 'You win!';
        action = 'shy';
      } else {
        g.losses++;
        res = 'I win!';
        action = 'dance';
      }
      return {
        text: `I picked ${me}. ${res} You ${g.wins}, me ${g.losses}. Again?`,
        action,
        chips: ['Rock', 'Paper', 'Scissors', 'Stop'],
      };
    }
    if (g.kind === 'wyr') {
      this.game = null;
      return {
        text: 'Great choice! I think I’d pick the same. Want another one?',
        action: 'nod',
        chips: ['Would you rather', 'Let’s play a game'],
      };
    }
    return null;
  }

  private intent(t: string, ctx: BrainContext, rng: Rng): Reply {
    const p = personality(ctx.spec);
    const name = ctx.name;

    // --- Games and activities ---
    if (has(t, 'rock paper scissors', 'rock paper scissor', 'rps')) {
      this.game = { kind: 'rps', wins: 0, losses: 0 };
      return {
        text: 'Rock, paper, scissors… shoot! Say your pick!',
        action: 'nod',
        chips: ['Rock', 'Paper', 'Scissors'],
      };
    }
    if (
      has(
        t,
        'guess my number',
        'guess the number',
        'guessing game',
        'guess a number',
        'number game',
      )
    ) {
      this.game = { kind: 'guess', n: 1 + Math.floor(rng() * 10), tries: 0 };
      return { text: 'I’m thinking of a number from 1 to 10. Guess!', action: 'nod' };
    }
    if (has(t, 'riddle', 'riddles', 'another riddle')) {
      const i = this.fresh('riddle', RIDDLES.length, rng);
      this.game = { kind: 'riddle', i, tries: 0 };
      return { text: RIDDLES[i]!.q, chips: ['I give up'] };
    }
    if (has(t, 'quiz', 'trivia', 'ask me a question', 'test me')) {
      const i = this.fresh('quiz', QUIZ.length, rng);
      this.game = { kind: 'quiz', i, score: 0, asked: 0 };
      return { text: `Quiz time! Three questions. First: ${QUIZ[i]!.q}` };
    }
    if (has(t, 'would you rather')) {
      this.game = { kind: 'wyr' };
      return { text: WOULD_YOU_RATHER[this.fresh('wyr', WOULD_YOU_RATHER.length, rng)]! };
    }
    if (has(t, 'play', 'game', 'games', 'bored')) {
      return { text: 'Yay, let’s play! Pick a game:', action: 'jump', chips: PLAY_CHIPS };
    }
    if (has(t, 'joke', 'jokes', 'funny', 'make me laugh'))
      return {
        text: JOKES[this.fresh('joke', JOKES.length, rng)]!,
        action: 'giggle',
        chips: ['Another joke', 'Riddle'],
      };
    if (has(t, 'story', 'stories', 'bedtime'))
      return {
        text: STORIES[this.fresh('story', STORIES.length, rng)]!.replace(/\{name\}/g, name)
          .replace(/\{home\}/g, p.home)
          .replace(/\{thing\}/g, p.thing ?? 'big smile'),
        action: 'nod',
        chips: ['Another story', 'Tell me a joke'],
      };
    if (has(t, 'fact', 'facts', 'tell me something', 'teach me', 'did you know'))
      return {
        text: `Did you know? ${FACTS[this.fresh('fact', FACTS.length, rng)]}`,
        chips: ['Another fact', 'Quiz'],
      };
    if (has(t, 'sing', 'song', 'music'))
      return {
        text: `This one is called ${p.song}! La la la…`,
        action: 'sing',
        chips: ['Dance!', 'Tell me a joke'],
      };

    // --- About the buddy ---
    if (has(t, 'your name', 'who are you', 'what are you called', 'what is your name'))
      return { text: `I’m ${name}! Nice to meet you!`, action: 'wave' };
    if (has(t, 'how old', 'your age', 'birthday')) {
      const days = ctx.foundAt
        ? Math.max(0, Math.floor((ctx.now.getTime() - ctx.foundAt) / 86400000))
        : null;
      return {
        text:
          days === null
            ? 'I’m brand new! Open a box and maybe you’ll find me.'
            : days === 0
              ? 'We met today, so today is my birthday!'
              : `We met ${days} ${days === 1 ? 'day' : 'days'} ago. In buddy years I’m forever little!`,
        action: 'giggle',
      };
    }
    if (has(t, 'how are you', 'how do you feel', 'are you ok', 'are you okay', 'how is it going'))
      return {
        text: 'I feel super spinny! How are you?',
        action: 'jump',
        chips: ['I’m happy!', 'I’m sad'],
      };
    if (has(t, 'where do you live', 'where are you from', 'your home', 'where is your home'))
      return { text: `I live in the ${p.home}! It’s my favourite place.`, action: 'nod' };
    if (has(t, 'favourite', 'favorite', 'like best', 'love best'))
      return this.favourite(t, p, name);
    if (has(t, 'what do you like', 'what do you like to do', 'hobby', 'for fun'))
      return { text: `I love ${p.hobby}! And playing with you, of course.`, action: 'dance' };
    if (has(t, 'are you real', 'are you a robot', 'are you alive', 'are you a toy', 'what are you'))
      return {
        text: `I’m ${name}, a spin buddy! A toy made of code, vinyl dreams and lots of giggles.`,
        action: 'giggle',
      };
    if (has(t, 'how many buddies', 'how many friends', 'my collection'))
      return {
        text:
          ctx.buddies === 0
            ? 'You haven’t found any buddies yet. Let’s open a box!'
            : `You have ${ctx.buddies} ${ctx.buddies === 1 ? 'buddy' : 'buddies'}! Keep collecting!`,
        action: 'jump',
      };

    // --- Knowledge ---
    if (has(t, 'time') && has(t, 'what', 'tell')) return { text: `It’s ${this.time(ctx.now)}.` };
    if (has(t, 'day', 'date', 'today') && has(t, 'what', 'which', 'tell'))
      return {
        text: `Today is ${WEEKDAYS[ctx.now.getDay()]}, ${MONTHS[ctx.now.getMonth()]} ${ctx.now.getDate()}.`,
      };
    if (has(t, 'weather', 'raining', 'sunny', 'snowing'))
      return { text: `I can’t see outside, but in the ${p.home} it’s always perfect for playing!` };
    const math = this.math(t);
    if (math) return math;
    const count = /count (?:to|up to) (.+)/.exec(t);
    if (count) {
      const n = parseNumber(count[1]!.split(' '), true)?.value;
      if (n !== undefined) {
        const to = Math.min(20, Math.max(1, Math.round(n)));
        const nums = Array.from({ length: to }, (_, i) => i + 1).join(', ');
        return {
          text: `${nums}!${n > 20 ? ' Phew, that’s as high as I go today!' : ''}`,
          action: 'jump',
        };
      }
    }
    if (has(t, 'count backwards', 'countdown', 'count down', 'blast off'))
      return { text: '10, 9, 8, 7, 6, 5, 4, 3, 2, 1… blast off!', action: 'jump' };
    const spell = /(?:how do you spell|spell) ([a-z]+)/.exec(t);
    if (spell && spell[1]!.length <= 12)
      return {
        text: `${spell[1]!.toUpperCase().split('').join(', ')}. ${spell[1]}!`,
        action: 'nod',
      };
    const opp = /opposite of ([a-z]+)/.exec(t);
    if (opp) {
      const w = opp[1]!;
      const o = OPPOSITES[w] ?? Object.keys(OPPOSITES).find((k) => OPPOSITES[k] === w);
      if (o) return { text: `The opposite of ${w} is ${o}!` };
    }
    const animal = Object.keys(ANIMAL_SOUNDS).find((a) => has(t, a) || has(t, `${a}s`));
    if (animal && has(t, 'say', 'sound', 'noise', 'go'))
      return { text: `A ${animal} says ${ANIMAL_SOUNDS[animal]}`, action: 'giggle' };
    if (has(t, 'mix', 'make') && has(t, 'colour', 'color', 'and')) {
      for (const [a, b, c] of COLOR_MIX)
        if (has(t, a) && has(t, b))
          return { text: `${a[0]!.toUpperCase()}${a.slice(1)} and ${b} make ${c}!` };
    }

    // --- Moves ---
    if (has(t, 'dance', 'dancing', 'boogie', 'wiggle'))
      return { text: 'Watch my moves!', action: 'dance' };
    if (has(t, 'jump', 'hop', 'bounce')) return { text: 'Boing!', action: 'jump' };
    if (has(t, 'wave', 'hello', 'hi', 'hey', 'hiya', 'good morning', 'good afternoon', 'howdy'))
      return {
        text: `Hi there! It’s me, ${name}! What shall we do?`,
        action: 'wave',
        chips: START_CHIPS,
      };
    if (has(t, 'spin', 'change your face', 'new face', 'turn around'))
      return { text: 'Wheee!', action: 'spin' };
    if (has(t, 'stretch', 'exercise', 'yoga'))
      return { text: 'Reach up high… and stretch! Ahh, that feels good.', action: 'stretch' };
    if (has(t, 'good night', 'goodnight', 'sleep', 'sleepy', 'tired', 'nap'))
      return { text: 'Yawn… Sweet dreams! See you tomorrow.', action: 'yawn' };
    if (has(t, 'bye', 'goodbye', 'see you', 'see ya'))
      return { text: 'Bye bye! Come back and play soon!', action: 'wave' };
    if (has(t, 'thank you', 'thanks', 'thank'))
      return { text: 'You’re welcome! You’re the best!', action: 'nod' };
    if (has(t, 'love you', 'like you', 'cute', 'pretty', 'cool', 'best friend', 'awesome'))
      return { text: 'Aww, you’re making me blush! You’re my favourite!', action: 'shy' };

    if (has(t, 'happy', 'great', 'good', 'fine', 'awesome', 'excited'))
      return { text: 'Yay! That makes me happy too!', action: 'dance' };

    // --- Don't know ---
    const fallbacks = [
      'Hmm, I don’t know that one yet! Want to hear a joke instead?',
      'Ooh, good question! I’m still learning. Shall we play a game?',
      'I’m not sure! But I know lots of riddles and fun facts.',
      'That’s a puzzler! Ask a grown-up, and then tell me too!',
    ];
    this.lastFallback = (this.lastFallback + 1) % fallbacks.length;
    return { text: fallbacks[this.lastFallback]!, action: 'nod', chips: START_CHIPS };
  }

  private favourite(t: string, p: ReturnType<typeof personality>, name: string): Reply {
    if (has(t, 'colour', 'color'))
      return { text: `${p.color[0]!.toUpperCase()}${p.color.slice(1)}! Can you tell?` };
    if (has(t, 'food', 'eat', 'snack', 'treat'))
      return { text: `I love ${p.food}! Yum yum!`, action: 'giggle' };
    if (has(t, 'animal', 'pet'))
      return { text: `${p.animal[0]!.toUpperCase()}${p.animal.slice(1)}! They’re so cute.` };
    if (has(t, 'game'))
      return { text: `I love ${p.game}! But talking with you is great too.`, chips: PLAY_CHIPS };
    if (has(t, 'song', 'music'))
      return {
        text: `${p.song[0]!.toUpperCase()}${p.song.slice(1)}! Want me to sing it?`,
        chips: ['Sing a song'],
      };
    if (has(t, 'place')) return { text: `The ${p.home}! That’s where I live.` };
    if (has(t, 'toy', 'thing'))
      return {
        text: p.thing ? `My ${p.thing}! I take it everywhere.` : `My smile! I take it everywhere.`,
      };
    return { text: `${name}’s favourite thing is you! And ${p.food}.`, action: 'shy' };
  }

  private time(d: Date): string {
    const h = d.getHours();
    const m = d.getMinutes();
    const h12 = h % 12 === 0 ? 12 : h % 12;
    const part = h < 12 ? 'in the morning' : h < 17 ? 'in the afternoon' : 'in the evening';
    return m === 0 ? `${h12} o’clock ${part}` : `${h12}:${String(m).padStart(2, '0')} ${part}`;
  }

  private math(t: string): Reply | null {
    const words = t
      .replace(/^(what is|what's|whats|how much is|can you do|calculate|work out)\s+/, '')
      .split(' ');
    const a = parseNumber(words, true);
    if (!a) return null;
    const rest = words.slice(a.used);
    const ops: [string[], (x: number, y: number) => number | null, string][] = [
      [['plus', 'add', '+', 'and'], (x, y) => x + y, 'plus'],
      [['minus', 'take away', '-', 'subtract'], (x, y) => x - y, 'minus'],
      [['times', 'multiplied by', 'x', '*', 'multiply by'], (x, y) => x * y, 'times'],
      [['divided by', '/', 'over', 'divide by'], (x, y) => (y === 0 ? null : x / y), 'divided by'],
    ];
    for (const [names, fn, word] of ops) {
      for (const n of names) {
        const nw = n.split(' ');
        if (nw.every((w, i) => rest[i] === w)) {
          const b = parseNumber(rest.slice(nw.length), true);
          if (!b) return null;
          if (Math.abs(a.value) > 10000 || Math.abs(b.value) > 10000)
            return { text: 'Whoa, those numbers are too big for my little head!' };
          const r = fn(a.value, b.value);
          if (r === null)
            return {
              text: 'You can’t share things into zero groups. That one’s a trick!',
              action: 'giggle',
            };
          return { text: `${say(a.value)} ${word} ${say(b.value)} is ${say(r)}!`, action: 'nod' };
        }
      }
    }
    return null;
  }
}
