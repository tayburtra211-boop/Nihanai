import type { BrowserCapabilities, BrowserPermissions, PermissionStateLabel } from '../types';

export function detectBrowserCapabilities(): BrowserCapabilities {
  if (typeof window === 'undefined') {
    return {
      speechRecognition: false,
      speechSynthesis: false,
      mediaDevices: false,
      webgl: false,
      notifications: false,
      clipboard: false,
      share: false,
      vibrate: false,
      wakeLock: false,
      fullscreen: false,
      battery: false,
      permissionsApi: false,
      secureContext: false,
      isAndroidChrome: false,
    };
  }

  const win = window as unknown as Record<string, unknown>;
  const nav = navigator as unknown as Record<string, unknown>;

  let webgl = false;
  try {
    const canvas = document.createElement('canvas');
    webgl = Boolean(
      canvas.getContext('webgl2') ||
        canvas.getContext('webgl') ||
        canvas.getContext('experimental-webgl')
    );
  } catch {
    webgl = false;
  }

  const ua = navigator.userAgent || '';
  const isAndroidChrome = /Android/i.test(ua) && /Chrome\//i.test(ua) && !/Edg|OPR/i.test(ua);

  return {
    speechRecognition: Boolean(win.SpeechRecognition || win.webkitSpeechRecognition),
    speechSynthesis: typeof window.speechSynthesis !== 'undefined',
    mediaDevices: Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
    webgl,
    notifications: 'Notification' in window,
    clipboard: Boolean(navigator.clipboard && typeof navigator.clipboard.writeText === 'function'),
    share: typeof nav.share === 'function',
    vibrate: typeof nav.vibrate === 'function',
    wakeLock: 'wakeLock' in navigator,
    fullscreen: Boolean(document.documentElement && document.documentElement.requestFullscreen),
    battery: typeof nav.getBattery === 'function',
    permissionsApi: Boolean(navigator.permissions && navigator.permissions.query),
    secureContext: Boolean(window.isSecureContext),
    isAndroidChrome,
  };
}

export async function queryBrowserPermissions(): Promise<BrowserPermissions> {
  const result: BrowserPermissions = {
    microphone: 'unknown',
    camera: 'unknown',
    notifications: 'unsupported',
  };

  if (typeof window === 'undefined') return result;

  if ('Notification' in window) {
    if (Notification.permission === 'granted') result.notifications = 'granted';
    else if (Notification.permission === 'denied') result.notifications = 'denied';
    else result.notifications = 'prompt';
  }

  if (!navigator.mediaDevices?.getUserMedia) {
    result.microphone = 'unsupported';
    result.camera = 'unsupported';
    return result;
  }

  if (navigator.permissions?.query) {
    const mapState = (state: PermissionState): PermissionStateLabel => {
      if (state === 'granted' || state === 'denied' || state === 'prompt') return state;
      return 'unknown';
    };

    try {
      const mic = await navigator.permissions.query({ name: 'microphone' as PermissionName });
      result.microphone = mapState(mic.state);
    } catch {
      result.microphone = 'prompt';
    }

    try {
      const cam = await navigator.permissions.query({ name: 'camera' as PermissionName });
      result.camera = mapState(cam.state);
    } catch {
      result.camera = 'prompt';
    }
  } else {
    result.microphone = 'prompt';
    result.camera = 'prompt';
  }

  return result;
}

export function detectBengali(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text);
}
