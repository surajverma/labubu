import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { isNative } from '../platform';
import type { VoiceId } from './voice';

/**
 * Hearing and speaking for buddy chat. On the phone: Android's speech recogniser and
 * text-to-speech (through Capacitor plugins). In a browser: the Web Speech API where it
 * exists. Spin Buddies itself never stores or sends audio or text anywhere.
 */

type WebRec = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: unknown) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
};
type WebRecCtor = new () => WebRec;

function webRecognizer(): WebRecCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: WebRecCtor;
    webkitSpeechRecognition?: WebRecCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function lang(): string {
  const l = navigator.language || 'en-US';
  return l.toLowerCase().startsWith('en') ? l : 'en-US';
}

/** Can this device turn speech into text? */
export async function canListen(): Promise<boolean> {
  if (isNative) {
    try {
      return (await SpeechRecognition.available()).available;
    } catch {
      return false;
    }
  }
  return webRecognizer() !== null;
}

let webRec: WebRec | null = null;

/**
 * Listens for one sentence. Resolves with what was heard ('' if nothing), or rejects if
 * the microphone is not allowed.
 */
export async function listenOnce(): Promise<string> {
  if (isNative) {
    const perm = await SpeechRecognition.checkPermissions();
    if (perm.speechRecognition !== 'granted') {
      const req = await SpeechRecognition.requestPermissions();
      if (req.speechRecognition !== 'granted') throw new Error('mic-denied');
    }
    const r = await SpeechRecognition.start({
      language: lang(),
      maxResults: 3,
      partialResults: false,
      popup: false,
    });
    return r.matches?.[0] ?? '';
  }
  const Ctor = webRecognizer();
  if (!Ctor) return '';
  return new Promise((resolve, reject) => {
    const rec = new Ctor();
    webRec = rec;
    rec.lang = lang();
    rec.interimResults = false;
    rec.maxAlternatives = 3;
    let heard = '';
    rec.onresult = (e) => {
      heard = e.results[0]?.[0]?.transcript ?? '';
    };
    rec.onerror = (e) => {
      const err = (e as { error?: string }).error;
      if (err === 'not-allowed' || err === 'service-not-allowed') reject(new Error('mic-denied'));
    };
    rec.onend = () => {
      webRec = null;
      resolve(heard);
    };
    rec.start();
  });
}

export async function stopListening(): Promise<void> {
  if (isNative) await SpeechRecognition.stop().catch(() => {});
  webRec?.stop();
}

/** Text-to-speech settings per buddy voice (Android TTS can change pitch and speed). */
const TTS_VOICE: Record<VoiceId, { pitch: number; rate: number }> = {
  normal: { pitch: 1.2, rate: 1.0 },
  funny: { pitch: 1.75, rate: 1.1 },
  robot: { pitch: 0.85, rate: 0.9 },
  deep: { pitch: 0.65, rate: 0.95 },
};

/** Speaks `text` in the buddy's voice; resolves when it finishes. */
export async function speak(text: string, voice: VoiceId): Promise<void> {
  const v = TTS_VOICE[voice];
  // Speech engines read emoji names aloud; keep only words.
  const clean = text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').trim();
  if (!clean) return;
  try {
    await TextToSpeech.speak({
      text: clean,
      lang: lang(),
      pitch: v.pitch,
      rate: v.rate,
      volume: 1,
      category: 'playback',
    });
  } catch (e) {
    console.warn('tts', e);
  }
}

export async function stopSpeaking(): Promise<void> {
  await TextToSpeech.stop().catch(() => {});
}
