import { detectBengali } from './capabilities';

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string; message?: string }) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
}

export interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      length: number;
      [index: number]: {
        transcript: string;
        confidence: number;
      };
    };
  };
}

export function createSpeechRecognition(): SpeechRecognitionLike | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
  if (!Ctor) return null;
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

export function humanizeSpeechError(errorCode: string): string {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission was denied. Allow microphone access in your browser site settings and retry.';
    case 'no-speech':
      return 'No speech was detected. Please speak closer to the microphone and try again.';
    case 'audio-capture':
      return 'No microphone was found on this device.';
    case 'network':
      return 'Voice recognition requires an active internet connection in this browser.';
    case 'aborted':
      return 'Voice capture stopped.';
    default:
      return `Voice recognition error: ${errorCode}`;
  }
}

export function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' Code block omitted. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[#*_~>]+/g, '')
    .replace(/\n{2,}/g, '. ')
    .replace(/\n/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const seen = new Set<string>();
  return window.speechSynthesis.getVoices().filter((v) => {
    const id = `${v.voiceURI}\0${v.lang}\0${v.name}`;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

export function hasBengaliVoice(voices: SpeechSynthesisVoice[]): boolean {
  return voices.some((v) => v.lang.toLowerCase().startsWith('bn'));
}

export function pickBestVoice(
  text: string,
  voices: SpeechSynthesisVoice[],
  preferredVoiceURI?: string
): { voice: SpeechSynthesisVoice | null; isBengaliText: boolean; missingBengaliVoice: boolean } {
  const isBengaliText = detectBengali(text);

  if (preferredVoiceURI) {
    const manual = voices.find((v) => v.voiceURI === preferredVoiceURI);
    if (manual) {
      return {
        voice: manual,
        isBengaliText,
        missingBengaliVoice: isBengaliText && !manual.lang.toLowerCase().startsWith('bn'),
      };
    }
  }

  if (isBengaliText) {
    const bnVoice =
      voices.find((v) => v.lang.toLowerCase() === 'bn-bd') ||
      voices.find((v) => v.lang.toLowerCase() === 'bn-in') ||
      voices.find((v) => v.lang.toLowerCase().startsWith('bn'));
    if (bnVoice) {
      return { voice: bnVoice, isBengaliText: true, missingBengaliVoice: false };
    }
    return {
      voice: voices.find((v) => v.lang.toLowerCase().startsWith('en')) || voices[0] || null,
      isBengaliText: true,
      missingBengaliVoice: true,
    };
  }

  const enVoice =
    voices.find((v) => v.lang.toLowerCase() === 'en-us' && v.default) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en-us')) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
    voices[0] ||
    null;

  return { voice: enVoice, isBengaliText: false, missingBengaliVoice: false };
}

export function playTimerChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + i * 0.16 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.16 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.16);
      osc.stop(ctx.currentTime + i * 0.16 + 0.38);
    });
  } catch {
    // Ignore audio context restriction errors
  }
}
