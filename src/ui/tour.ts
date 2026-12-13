import { APP } from '../config';
import type { App } from './app';
import { h } from './dom';

/**
 * First-launch guided tour. The guide buddy talks in a speech bubble and spotlights one
 * thing at a time; each step moves on when the player actually does it (spin, go to
 * Boxes, open a box, visit the Book). Never blocks: everything stays tappable, and
 * "Skip" ends it for good.
 */

interface Step {
  /** Screen the step belongs to (the bubble hides elsewhere). */
  screen: string;
  target: string;
  text: string;
}

const STEPS: Step[] = [
  {
    screen: 'home',
    target: '[data-tour=spin]',
    text: `Hi, I’m ${APP.mascotName}! Tap Spin! — or swipe me up — to try on a new face.`,
  },
  {
    screen: 'home',
    target: '#tabbar [data-tab=box]',
    text: 'Fun, right? Every buddy comes in a blind box. Tap Boxes!',
  },
  {
    screen: 'box',
    target: '[data-tour=open]',
    text: 'You have free boxes waiting. Open your first one — who will it be?',
  },
  {
    screen: 'box',
    target: '#tabbar [data-tab=book]',
    text: 'Your very first buddy! Everyone you find lives in your Book.',
  },
];

let active = false;
export function tourActive(): boolean {
  return active;
}

export function startTourIfNew(app: App): void {
  const s = app.game.save;
  const forced = new URLSearchParams(location.search).has('tour');
  if (!forced && (s.seen.includes('tour') || s.collection.length > 0 || navigator.webdriver))
    return;
  active = true;
  new Tour(app).run();
}

class Tour {
  private step = 0;
  private root = h('div', { id: 'coach', 'aria-live': 'polite' });
  private ring = h('div', { class: 'coach-ring' });
  private bubble: HTMLElement;
  private textEl = h('p', null);
  private timer = 0;
  private waitUntil = 0;
  private offGame: (() => void) | null = null;
  private shownStep = -1;
  private skipBtn = h('button', { class: 'btn ghost small' }, 'Skip tour');

  constructor(private app: App) {
    this.bubble = h(
      'div',
      { class: 'coach-bubble', role: 'dialog', 'aria-label': `${APP.mascotName} says` },
      h('div', { class: 'coach-who' }, `${APP.mascotName} says`),
      this.textEl,
      h('div', { class: 'row', style: 'justify-content:flex-end' }, this.skipBtn),
    );
    this.skipBtn.onclick = () => this.finish(this.step < STEPS.length - 1);
    this.root.append(this.ring, this.bubble);
  }

  run(): void {
    document.body.append(this.root);
    this.offGame = this.app.game.on((reason) => this.onGame(reason));
    this.timer = window.setInterval(() => this.update(), 150);
    window.addEventListener('resize', this.update);
    this.update();
  }

  private onGame(reason: string): void {
    if (this.step === 0 && reason === 'spin') this.advance(1.4);
    else if (this.step === 2 && reason === 'box') this.advance(0, '.reveal');
  }

  private waitFor: string | null = null;

  /** Moves to the next step after `delay` s (and, optionally, once `selector` exists). */
  private advance(delay: number, selector?: string): void {
    this.step++;
    this.waitUntil = performance.now() + delay * 1000;
    this.waitFor = selector ?? null;
    this.hide();
    if (this.step >= STEPS.length) this.finish(false);
  }

  private hide(): void {
    this.root.classList.remove('on');
  }

  private update = (): void => {
    if (!active) return;
    const st = STEPS[this.step];
    if (!st) return;
    const cur = this.app.currentId;
    // Step-specific progress the game doesn't announce.
    if (this.step === 1 && cur === 'box') return this.advance(0.5);
    if (this.step === 3 && cur === 'collection') return this.finish(false);
    if (this.step === 3 && cur === 'detail') return this.finish(false);
    const wrongScreen = cur !== st.screen;
    const waiting =
      performance.now() < this.waitUntil ||
      (this.waitFor !== null && !document.querySelector(this.waitFor));
    const target = document.querySelector<HTMLElement>(st.target);
    const visible =
      target && target.offsetParent !== null && !target.closest('.hidden') && !this.app.hasModal;
    if (wrongScreen || waiting || !visible) return this.hide();
    if (this.waitFor) {
      // Give the reveal a moment to sink in before talking.
      this.waitFor = null;
      this.waitUntil = performance.now() + 1600;
      return this.hide();
    }
    this.place(target, st);
  };

  private place(target: HTMLElement, st: Step): void {
    const r = target.getBoundingClientRect();
    const pad = 8;
    Object.assign(this.ring.style, {
      left: `${r.left - pad}px`,
      top: `${r.top - pad}px`,
      width: `${r.width + pad * 2}px`,
      height: `${r.height + pad * 2}px`,
      borderRadius: `${Math.min(r.height / 2 + pad, 26)}px`,
    });
    if (this.shownStep !== this.step) {
      this.textEl.textContent = st.text;
      this.skipBtn.textContent = this.step === STEPS.length - 1 ? 'Got it' : 'Skip tour';
      this.shownStep = this.step;
    }
    const vh = window.innerHeight;
    const vw = window.innerWidth;
    const bw = Math.min(320, vw - 24);
    this.bubble.style.width = `${bw}px`;
    const left = Math.max(12, Math.min(vw - bw - 12, r.left + r.width / 2 - bw / 2));
    this.bubble.style.left = `${left}px`;
    const below = r.top < vh * 0.4;
    this.bubble.classList.toggle('below', below);
    if (below) {
      this.bubble.style.top = `${r.bottom + pad + 14}px`;
      this.bubble.style.bottom = '';
    } else {
      this.bubble.style.top = '';
      this.bubble.style.bottom = `${vh - r.top + pad + 14}px`;
    }
    // Arrow points at the target's centre.
    this.bubble.style.setProperty('--arrow-x', `${r.left + r.width / 2 - left}px`);
    this.root.classList.add('on');
  }

  private finish(skipped: boolean): void {
    active = false;
    clearInterval(this.timer);
    window.removeEventListener('resize', this.update);
    this.offGame?.();
    this.root.remove();
    const g = this.app.game;
    if (!g.save.seen.includes('tour')) g.save.seen.push('tour');
    g.changed('seen');
    if (!skipped) this.app.toast('Have fun collecting! Spin, open boxes and fill your Book.');
  }
}
