import { sfx } from '../audio/sfx';
import { canListen, listenOnce, speak, stopListening, stopSpeaking } from '../audio/speech';
import type { VoiceId } from '../audio/voice';
import {
  Brain,
  START_CHIPS,
  type BrainContext,
  type BuddyAction,
  type Reply,
} from '../brain/brain';
import type { App } from './app';
import { h, icon } from './dom';

type ChatState = 'idle' | 'listening' | 'speaking';

/**
 * "Chat with your buddy": tap the mic and ask something, or tap a suggestion, or type.
 * The scripted brain answers; the buddy speaks it in its own voice and acts it out.
 */
export class BuddyChat {
  readonly el: HTMLElement;
  /** Speech bubble shown near the buddy. */
  readonly bubble: HTMLElement;
  private bubbleText = h('p', null);
  private youEl = h('div', { class: 'chat-you', 'aria-live': 'polite' });
  private chipsEl = h('div', { class: 'chat-chips' });
  private input: HTMLInputElement;
  private micBtn: HTMLButtonElement;
  private brain = new Brain();
  private st: ChatState = 'idle';
  private speakT = 0;
  private hearOk = false;
  private openNow = false;
  private seq = 0;

  constructor(
    private app: App,
    private deps: {
      context(): BrainContext;
      voice(): VoiceId;
      act(a: BuddyAction): void;
      onOpen(open: boolean): void;
    },
  ) {
    this.bubble = h('div', { class: 'chat-bubble', 'aria-live': 'polite' }, this.bubbleText);
    this.input = h('input', {
      type: 'text',
      placeholder: 'Type to your buddy…',
      'aria-label': 'Type a message to your buddy',
      enterkeyhint: 'send',
      maxlength: '120',
    }) as HTMLInputElement;
    this.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.send();
    });
    this.micBtn = h(
      'button',
      {
        class: 'chat-mic',
        'aria-label': 'Tap and talk to your buddy',
        onclick: () => void this.listen(),
      },
      icon('mic', 30),
    ) as HTMLButtonElement;
    this.el = h(
      'div',
      { class: 'chat' },
      this.youEl,
      this.chipsEl,
      h(
        'div',
        { class: 'row chat-row' },
        h(
          'button',
          { class: 'iconbtn', 'aria-label': 'Close chat', onclick: () => this.close() },
          icon('close', 20),
        ),
        h(
          'div',
          { class: 'chat-input' },
          this.input,
          h(
            'button',
            { class: 'send', 'aria-label': 'Send', onclick: () => this.send() },
            icon('send', 20),
          ),
        ),
        this.micBtn,
      ),
    );
    this.el.style.display = 'none';
    this.bubble.style.display = 'none';
  }

  get isOpen(): boolean {
    return this.openNow;
  }

  async open(): Promise<void> {
    if (this.openNow) return;
    const g = this.app.game;
    if (!g.save.seen.includes('chat-intro')) {
      const ok = await this.app.confirm(
        'Chat with your buddy!',
        'Ask questions, hear jokes and play talking games. Tap the microphone and speak, or tap a bubble. Your phone’s speech service turns your words into text — on some phones that service is run by Google. Spin Buddies never saves or sends what you say.',
        'Let’s chat',
      );
      if (!ok) return;
      g.save.seen.push('chat-intro');
      g.changed('seen');
    }
    this.openNow = true;
    this.hearOk = await canListen();
    this.micBtn.style.display = this.hearOk ? '' : 'none';
    this.el.style.display = '';
    this.deps.onOpen(true);
    sfx.hold('chat', 0.25);
    this.brain.reset();
    this.show(this.brain.greeting(this.deps.context()));
  }

  close(): void {
    if (!this.openNow) return;
    this.openNow = false;
    this.seq++;
    void stopListening();
    void stopSpeaking();
    this.st = 'idle';
    this.el.style.display = 'none';
    this.bubble.style.display = 'none';
    this.micBtn.classList.remove('on');
    sfx.hold('chat', null);
    this.deps.onOpen(false);
  }

  /** Mouth movement while the buddy speaks (text-to-speech has no audio meter). */
  level(dt: number): number {
    if (this.st !== 'speaking') return 0;
    this.speakT += dt;
    const t = this.speakT;
    return 0.35 + 0.45 * Math.abs(Math.sin(t * 10.5)) * (0.6 + 0.4 * Math.sin(t * 3.3));
  }

  private async listen(): Promise<void> {
    if (this.st === 'listening') {
      await stopListening();
      return;
    }
    await stopSpeaking();
    this.st = 'listening';
    this.micBtn.classList.add('on');
    this.youEl.textContent = '🎤 Listening…';
    sfx.hold('chat', 0.05);
    const my = ++this.seq;
    let heard = '';
    try {
      heard = await listenOnce();
    } catch (e) {
      if ((e as Error).message === 'mic-denied')
        this.app.toast('I need the microphone to hear you — allow it in your phone’s settings.');
      else console.warn('listen', e);
    }
    if (my !== this.seq) return;
    this.micBtn.classList.remove('on');
    this.st = 'idle';
    sfx.hold('chat', 0.25);
    if (!heard.trim()) {
      this.youEl.textContent = 'I didn’t hear anything. Tap the mic and try again!';
      return;
    }
    this.ask(heard);
  }

  private send(): void {
    const v = this.input.value.trim();
    if (!v) return;
    this.input.value = '';
    this.input.blur();
    this.ask(v);
  }

  /** Ask the brain and answer. */
  ask(text: string): void {
    this.youEl.textContent = `You: “${text}”`;
    this.app.tap();
    this.show(this.brain.reply(text, this.deps.context()));
  }

  private show(r: Reply): void {
    this.bubbleText.textContent = r.text;
    this.bubble.style.display = '';
    this.bubble.classList.remove('pop');
    void this.bubble.offsetWidth;
    this.bubble.classList.add('pop');
    const chips = r.chips ?? (this.brain.inGame ? [] : START_CHIPS);
    this.chipsEl.replaceChildren(
      ...chips.map((c) => h('button', { class: 'chip-btn', onclick: () => this.ask(c) }, c)),
    );
    if (r.action) this.deps.act(r.action);
    const my = ++this.seq;
    this.st = 'speaking';
    this.speakT = 0;
    const done = (): void => {
      if (my === this.seq && this.st === 'speaking') this.st = 'idle';
    };
    void speak(r.text, this.deps.voice()).finally(done);
    // Some speech engines never report the end: stop the mouth after a fair estimate.
    window.setTimeout(done, 1200 + r.text.split(' ').length * 380);
  }
}
