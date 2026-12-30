import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BatteryCharging,
  Brain,
  Camera,
  CameraOff,
  Crosshair,
  Eye,
  FlipHorizontal2,
  Hand,
  Loader2,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Play,
  RefreshCw,
  ScanFace,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Square,
  Zap,
} from 'lucide-react';
import type {
  AppSettings,
  BlinkClickMode,
  BrowserCapabilities,
  BrowserPermissions,
  DeviceControlTransport,
  GazeCursorSize,
  PointerMode,
  SpeechLocale,
  UiLanguage,
} from '../types';
import type { VisionEngine } from '../hooks/useVisionEngine';

export interface ControlActionLog {
  id: string;
  label: string;
  source: 'blink' | 'voice' | 'gesture' | 'system';
  ok: boolean;
  timestamp: string;
}

interface HandsFreeControlHomeProps {
  engine: VisionEngine;
  settings: AppSettings;
  capabilities: BrowserCapabilities;
  permissions: BrowserPermissions;
  deviceTransport?: DeviceControlTransport;
  isOnline: boolean;
  isListening: boolean;
  interimTranscript: string;
  voiceError: string | null;
  controlBusy: boolean;
  clickCount: number;
  lastAction: ControlActionLog | null;
  actionHistory: ControlActionLog[];
  onStartControl: () => void;
  onStopControl: () => void;
  onAutoCalibrate: () => void;
  onToggleMic: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onChangeUiLanguage: (lang: UiLanguage) => void;
  onScrollBy: (deltaY: number) => void;
  onRequestFullscreen: () => void;
  onOpenChat: () => void;
  onOpenVoice: () => void;
  onOpenAutomation: () => void;
  onOpenIntention: () => void;
  onOpenVisionModule: (view: 'face' | 'hand' | 'eye' | 'device') => void;
  onRefreshPermissions: () => void;
  onRunCommand: (text: string) => void;
}

const COPY = {
  en: {
    title: 'NIHAN Hands-Free Control',
    subtitle: 'Ultra-smooth eye gaze cursor, dwell & smart blink clicks, head pose, hand gestures, and Bengali/English voice commands.',
    startControl: 'Start Control',
    stopControl: 'Stop Control',
    starting: 'Starting…',
    recenter: 'Recenter',
    autoCalibrate: 'Auto-Calibrate',
    flipCam: 'Flip Cam',
    cameraTitle: 'Live Camera & Tracking',
    cameraIdleTitle: 'Control Ready',
    cameraIdleDesc: 'Tap Start Control to turn on smooth gaze cursor, dwell/blink click, and voice commands.',
    micListening: 'Listening',
    micStandby: 'Standby',
    micUnsupported: 'Unsupported',
    micDenied: 'Denied',
    camActive: 'Active',
    camOff: 'Off',
    camDenied: 'Denied',
    camUnsupported: 'Unsupported',
    cursorControls: 'Eye & Pointer Controls',
    gazeCursor: 'Gaze Cursor',
    dwellClick: 'Dwell Click',
    blinkClick: 'Blink Click',
    gazeScroll: 'Gaze Scroll',
    largeCursor: 'Large Ring',
    batterySaver: 'Battery Saver',
    doubleBlink: 'Double blink (Safest)',
    instantBlink: 'Fast firm blink',
    longBlink: 'Sustained blink (0.4s)',
    blinkOff: 'Off (Dwell only)',
    pointerFusion: 'Head + Eye',
    pointerHead: 'Head only',
    pointerEye: 'Eye only',
    sensitivity: 'Cursor speed',
    dwellTime: 'Dwell delay',
    voiceLang: 'Voice language',
    liveStatus: 'Live Sensor Status',
    cameraLabel: 'Camera',
    micLabel: 'Microphone',
    faceLabel: 'Head & Face',
    eyeLabel: 'Eye & Blink',
    handLabel: 'Hand Gesture',
    clicksLabel: 'Hands-Free Clicks',
    testPadTitle: 'Quick Hands-Free Targets',
    testPadDesc: 'Hold your gaze steady over any button to Dwell-Click, double-blink, or say "Click".',
    scrollDown: 'Scroll Down',
    scrollUp: 'Scroll Up',
    fullscreen: 'Fullscreen',
    assistant: 'AI Chat',
    voiceCenter: 'Voice Commands',
    automation: 'Device Actions',
    voiceExamplesTitle: 'Bengali & English Voice Commands',
    lastActionTitle: 'Latest Control Event',
    noEventsYet: 'No hands-free actions triggered yet.',
    permissionTitle: 'Permission / Browser Notice',
    scopeNoticeTitle: 'Browser & Android Control Scope',
    scopeNoticeBody:
      'Gaze cursor, dwell-click, smart blink-to-click, edge gaze scroll, hand gestures, and voice commands control this app directly inside Chrome / Android WebView (offline once MediaPipe models are cached). Full OS-wide mouse or third-party app control requires a native Android AccessibilityService or desktop helper — never simulated here.',
    voiceCmds: [
      { cmd: 'Click / ক্লিক', desc: 'Click item under gaze cursor' },
      { cmd: 'Scroll down / নিচে নামো', desc: 'Scroll the screen downward' },
      { cmd: 'Scroll up / উপরে উঠো', desc: 'Scroll the screen upward' },
      { cmd: 'Calibrate / ক্যালিব্রেট', desc: 'Auto-calibrate & recenter eyes' },
      { cmd: 'Stop control / কন্ট্রোল বন্ধ করো', desc: 'Shut down camera & mic' },
      { cmd: 'Time / এখন সময় কত?', desc: 'Offline local clock reply' },
    ],
  },
  bn: {
    title: 'NIHAN হ্যান্ডস-ফ্রি কন্ট্রোল',
    subtitle: 'চোখের স্মুথ গেজ কার্সার, তাকিয়ে ক্লিক (Dwell), স্মার্ট ব্লিঙ্ক, হাতের ইশারা এবং বাংলা/ইংরেজি ভয়েস কমান্ডে নিয়ন্ত্রণ।',
    startControl: 'কন্ট্রোল চালু করুন',
    stopControl: 'কন্ট্রোল বন্ধ করুন',
    starting: 'চালু হচ্ছে…',
    recenter: 'রিসেন্টার',
    autoCalibrate: 'অটো ক্যালিব্রেট',
    flipCam: 'ক্যামেরা ঘোরান',
    cameraTitle: 'লাইভ ক্যামেরা ও ট্র্যাকিং',
    cameraIdleTitle: 'কন্ট্রোলের জন্য প্রস্তুত',
    cameraIdleDesc: 'ক্যামেরা ট্র্যাকিং, স্মুথ গেজ কার্সার, ডুয়েল/ব্লিঙ্ক ক্লিক এবং ভয়েস কমান্ড চালু করতে Start Control চাপুন।',
    micListening: 'শুনছে',
    micStandby: 'প্রস্তুত',
    micUnsupported: 'অসমর্থিত',
    micDenied: 'ব্লক করা',
    camActive: 'চালু',
    camOff: 'বন্ধ',
    camDenied: 'ব্লক করা',
    camUnsupported: 'অসমর্থিত',
    cursorControls: 'চোখ ও কার্সার নিয়ন্ত্রণ',
    gazeCursor: 'গেজ কার্সার',
    dwellClick: 'তাকিয়ে ক্লিক',
    blinkClick: 'ব্লিঙ্ক ক্লিক',
    gazeScroll: 'চোখে স্ক্রল',
    largeCursor: 'বড় কার্সার',
    batterySaver: 'ব্যাটারি সেভার',
    doubleBlink: 'ডাবল ব্লিঙ্ক (নিরাপদ)',
    instantBlink: 'দ্রুত জোরালো ব্লিঙ্ক',
    longBlink: 'লম্বা ব্লিঙ্ক (0.4s)',
    blinkOff: 'বন্ধ (শুধু ডুয়েল)',
    pointerFusion: 'মাথা + চোখ',
    pointerHead: 'শুধু মাথা',
    pointerEye: 'শুধু চোখ',
    sensitivity: 'কার্সারের গতি',
    dwellTime: 'ক্লিকের সময়',
    voiceLang: 'ভয়েস ভাষা',
    liveStatus: 'লাইভ সেন্সর স্ট্যাটাস',
    cameraLabel: 'ক্যামেরা',
    micLabel: 'মাইক্রোফোন',
    faceLabel: 'মাথা ও মুখ',
    eyeLabel: 'চোখ ও পলক',
    handLabel: 'হাতের ইশারা',
    clicksLabel: 'মোট হ্যান্ডস-ফ্রি ক্লিক',
    testPadTitle: 'দ্রুত হ্যান্ডস-ফ্রি বাটন',
    testPadDesc: 'নিচের বাটনের ওপর চোখ স্থির রাখুন (Dwell), দুইবার পলক ফেলুন অথবা বলুন "ক্লিক"।',
    scrollDown: 'নিচে নামুন',
    scrollUp: 'উপরে উঠুন',
    fullscreen: 'ফুলস্ক্রিন',
    assistant: 'AI চ্যাট',
    voiceCenter: 'ভয়েস কমান্ড',
    automation: 'ডিভাইস অ্যাকশন',
    voiceExamplesTitle: 'বাংলা ও ইংরেজি ভয়েস কমান্ড',
    lastActionTitle: 'সর্বশেষ কন্ট্রোল ইভেন্ট',
    noEventsYet: 'এখনো কোনো হ্যান্ডস-ফ্রি অ্যাকশন চালানো হয়নি।',
    permissionTitle: 'পারমিশন ও ব্রাউজার তথ্য',
    scopeNoticeTitle: 'ব্রাউজার ও অ্যান্ড্রয়েড সীমাবদ্ধতা',
    scopeNoticeBody:
      'গেজ কার্সার, ডুয়েল ক্লিক, স্মার্ট ব্লিঙ্ক, আই-স্ক্রল, হ্যান্ড জেসচার ও ভয়েস কমান্ড সরাসরি এই অ্যাপের ভেতরেই কাজ করে (মডেল ক্যাশ হলে অফলাইনেও)। অন্য অ্যাপ বা পুরো ফোনের মাউস নিয়ন্ত্রণের জন্য নেটিভ Android AccessibilityService প্রয়োজন — এখানে কোনো ভুয়া কন্ট্রোল দেখানো হয় না।',
    voiceCmds: [
      { cmd: 'ক্লিক / Click', desc: 'কার্সারের নিচের বাটনে ক্লিক করুন' },
      { cmd: 'নিচে নামো / Scroll down', desc: 'স্ক্রিন নিচে স্ক্রল করুন' },
      { cmd: 'উপরে উঠো / Scroll up', desc: 'স্ক্রিন উপরে স্ক্রল করুন' },
      { cmd: 'ক্যালিব্রেট / Calibrate', desc: 'চোখ অটো ক্যালিব্রেট করুন' },
      { cmd: 'কন্ট্রোল বন্ধ করো / Stop control', desc: 'ক্যামেরা ও মাইক বন্ধ করুন' },
      { cmd: 'এখন সময় কত? / Time', desc: 'অফলাইনে স্থানীয় সময় জানুন' },
    ],
  },
} as const;

type Tone = 'ok' | 'warn' | 'err' | 'muted';

function toneText(tone: Tone): string {
  if (tone === 'ok') return 'text-emerald-700 dark:text-emerald-300';
  if (tone === 'warn') return 'text-amber-700 dark:text-amber-300';
  if (tone === 'err') return 'text-rose-700 dark:text-rose-300';
  return 'text-[#4E567A] dark:text-[#9AA8CC]';
}

export function HandsFreeControlHome({
  engine,
  settings,
  capabilities,
  permissions,
  deviceTransport = 'browser-sandbox',
  isOnline,
  isListening,
  interimTranscript,
  voiceError,
  controlBusy,
  clickCount,
  lastAction,
  actionHistory,
  onStartControl,
  onStopControl,
  onAutoCalibrate,
  onToggleMic,
  onUpdateSettings,
  onChangeUiLanguage,
  onScrollBy,
  onRequestFullscreen,
  onOpenChat,
  onOpenVoice,
  onOpenAutomation,
  onOpenIntention,
  onOpenVisionModule,
  onRefreshPermissions,
  onRunCommand,
}: HandsFreeControlHomeProps) {
  const lang = settings.uiLanguage || 'en';
  const t = COPY[lang];

  const anyRunning = engine.cameraActive || isListening;
  const cameraSupported = capabilities.mediaDevices && capabilities.secureContext;

  const camState: { label: string; tone: Tone } = !cameraSupported
    ? { label: t.camUnsupported, tone: 'warn' }
    : permissions.camera === 'denied'
    ? { label: t.camDenied, tone: 'err' }
    : engine.cameraActive
    ? { label: `${t.camActive} · ${engine.fps} FPS`, tone: 'ok' }
    : { label: t.camOff, tone: 'muted' };

  const micState: { label: string; tone: Tone } = !capabilities.speechRecognition
    ? { label: t.micUnsupported, tone: 'warn' }
    : permissions.microphone === 'denied'
    ? { label: t.micDenied, tone: 'err' }
    : isListening
    ? { label: t.micListening, tone: 'ok' }
    : { label: t.micStandby, tone: 'muted' };

  const faceState: { label: string; tone: Tone } =
    engine.faceStatus.state === 'tracking' && engine.faceStatus.detected
      ? {
          label: `${engine.faceStatus.yawDeg}° / ${engine.faceStatus.pitchDeg}° · ${engine.faceStatus.rollDeg}° roll`,
          tone: 'ok',
        }
      : engine.faceStatus.state === 'searching'
      ? { label: lang === 'bn' ? 'খুঁজছে' : 'Searching', tone: 'warn' }
      : engine.faceStatus.state === 'loading'
      ? { label: lang === 'bn' ? 'লোড হচ্ছে' : 'Loading', tone: 'warn' }
      : engine.faceStatus.state === 'error'
      ? { label: lang === 'bn' ? 'ত্রুটি' : 'Error', tone: 'err' }
      : { label: t.camOff, tone: 'muted' };

  const eyeState: { label: string; tone: Tone } =
    engine.eyeStatus.state === 'tracking' && engine.eyeStatus.detected
      ? {
          label: `${engine.eyeStatus.direction} · ${engine.eyeStatus.blinks}`,
          tone: 'ok',
        }
      : engine.eyeStatus.state === 'searching'
      ? { label: lang === 'bn' ? 'চোখ নেই' : 'No iris', tone: 'warn' }
      : engine.eyeStatus.state === 'loading'
      ? { label: lang === 'bn' ? 'লোড হচ্ছে' : 'Loading', tone: 'warn' }
      : engine.eyeStatus.state === 'error'
      ? { label: lang === 'bn' ? 'ত্রুটি' : 'Error', tone: 'err' }
      : { label: t.camOff, tone: 'muted' };

  const handState: { label: string; tone: Tone } =
    engine.handStatus.state === 'tracking' && engine.handStatus.detected
      ? {
          label: engine.handStatus.handCursorActive
            ? `${lang === 'bn' ? 'কার্সার' : 'Cursor'} · ${engine.handStatus.handedness}`
            : engine.handStatus.twoFingerActive
            ? lang === 'bn'
              ? '২-আঙুল স্ক্রল'
              : '2-Finger Scroll'
            : engine.handStatus.gestureKey !== 'None'
            ? `${engine.handStatus.gestureLabel} (${engine.handStatus.confidencePct}%) · ${engine.handStatus.handedness}`
            : `${engine.handStatus.handedness} ${lang === 'bn' ? 'হাত' : 'hand'}`,
          tone: 'ok',
        }
      : engine.handStatus.state === 'searching'
      ? { label: lang === 'bn' ? 'খুঁজছে' : 'Searching', tone: 'warn' }
      : engine.handStatus.state === 'loading'
      ? { label: lang === 'bn' ? 'লোড হচ্ছে' : 'Loading', tone: 'warn' }
      : engine.handStatus.state === 'error'
      ? { label: lang === 'bn' ? 'ত্রুটি' : 'Error', tone: 'err' }
      : { label: t.camOff, tone: 'muted' };

  const showError = Boolean(
    engine.cameraError ||
      voiceError ||
      permissions.camera === 'denied' ||
      permissions.microphone === 'denied' ||
      !cameraSupported
  );

  return (
    <div data-control-scroll="true" className="h-full overflow-y-auto px-4 py-5 lg:px-8 lg:py-6">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Top Control Bar */}
        <section className="flex flex-col gap-4 rounded-2xl border border-indigo-200/80 bg-white p-5 sm:flex-row sm:items-center sm:justify-between dark:border-violet-300/15 dark:bg-[#0d142c]">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#4E567A] dark:text-[#9AA8CC]">
              <span>{isOnline ? (lang === 'bn' ? 'অনলাইন' : 'Online') : (lang === 'bn' ? 'অফলাইন' : 'Offline')}</span>
              <span aria-hidden="true">·</span>
              <span className={toneText(camState.tone)}>
                {t.cameraLabel}: {camState.label}
              </span>
              <span aria-hidden="true">·</span>
              <span className={toneText(micState.tone)}>
                {t.micLabel}: {micState.label}
              </span>
            </div>
            <h1
              className="text-2xl font-semibold tracking-tight text-[#11162C] dark:text-white"
              style={{ textWrap: 'balance' }}
            >
              {t.title}
            </h1>
            <p className="max-w-2xl text-xs leading-relaxed text-[#4E567A] sm:text-sm dark:text-[#9AA8CC]">
              {t.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label="Interface language"
              className="inline-flex rounded-xl bg-indigo-100/80 p-1 dark:bg-[#080d1f]"
            >
              <button
                type="button"
                onClick={() => onChangeUiLanguage('en')}
                className={`min-h-[38px] whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors ${
                  lang === 'en'
                    ? 'bg-violet-600 text-white'
                    : 'text-indigo-800 hover:text-indigo-950 dark:text-[#9AA8CC] dark:hover:text-white'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => onChangeUiLanguage('bn')}
                className={`min-h-[38px] whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors ${
                  lang === 'bn'
                    ? 'bg-violet-600 text-white'
                    : 'text-indigo-800 hover:text-indigo-950 dark:text-[#9AA8CC] dark:hover:text-white'
                }`}
              >
                বাংলা
              </button>
            </div>

            {!anyRunning ? (
              <button
                type="button"
                onClick={onStartControl}
                disabled={controlBusy || Boolean(engine.loadingStage)}
                className="flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60"
              >
                {controlBusy || engine.loadingStage ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
                <span>{controlBusy || engine.loadingStage ? t.starting : t.startControl}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onStopControl}
                className="flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-xl bg-rose-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-rose-500"
              >
                <Square className="h-4 w-4" />
                <span>{t.stopControl}</span>
              </button>
            )}
          </div>
        </section>

        {/* Honest Permission / Error Banner */}
        {showError && (
          <div className="flex flex-col gap-2 rounded-2xl border border-rose-400/40 bg-rose-50 p-4 text-xs text-rose-900 sm:flex-row sm:items-center sm:justify-between dark:border-rose-400/30 dark:bg-rose-950/30 dark:text-rose-100">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <div className="space-y-1">
                <div className="font-semibold">{t.permissionTitle}</div>
                {engine.cameraError && <p>{engine.cameraError}</p>}
                {voiceError && <p>{voiceError}</p>}
                {!cameraSupported && (
                  <p>
                    {lang === 'bn'
                      ? 'ক্যামেরা ব্যবহারের জন্য HTTPS অথবা localhost প্রয়োজন।'
                      : 'Camera tracking requires HTTPS (or localhost) and a browser with getUserMedia support.'}
                  </p>
                )}
                {(permissions.camera === 'denied' || permissions.microphone === 'denied') && (
                  <p>
                    {lang === 'bn'
                      ? 'ব্রাউজারের অ্যাড্রেস বারের লক/সাইট সেটিংস থেকে Camera ও Microphone Allow করুন।'
                      : 'Open the lock / site-settings icon in your browser address bar, set Camera / Microphone to Allow, then refresh.'}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onRefreshPermissions}
              className="flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-rose-400/40 bg-white px-3.5 text-xs font-medium text-rose-800 hover:bg-rose-100 dark:bg-[#0d142c] dark:text-rose-100"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
            </button>
          </div>
        )}

        {/* Primary Split: Live Camera + Tracking / Cursor Controls */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Live Camera Viewport */}
          <div className="space-y-3 lg:col-span-7">
            <div className="relative overflow-hidden rounded-2xl border border-indigo-200/80 bg-[#0b1024] dark:border-violet-300/18 dark:bg-[#050915]">
              <div className="relative aspect-[4/3] w-full">
                <video
                  ref={engine.bindVideoElement}
                  playsInline
                  muted
                  className={`h-full w-full object-cover ${
                    settings.cameraMirror ? '-scale-x-100' : ''
                  } ${engine.cameraActive ? 'opacity-100' : 'opacity-0'}`}
                />
                <canvas
                  ref={engine.bindCanvasElement}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                />

                {!engine.cameraActive && !engine.loadingStage && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-400/30 bg-violet-600/20 text-violet-300">
                      <Camera className="h-7 w-7" />
                    </div>
                    <h2 className="mt-3 text-base font-semibold text-white">
                      {t.cameraIdleTitle}
                    </h2>
                    <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#9AA8CC]">
                      {t.cameraIdleDesc}
                    </p>
                  </div>
                )}

                {engine.loadingStage && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#060a18]/85 p-6 text-center backdrop-blur-sm">
                    <Loader2 className="h-7 w-7 animate-spin text-violet-400" />
                    <p className="mt-3 text-sm font-medium text-white">{engine.loadingStage}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Camera & Mic Action Row */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    engine.cameraActive ? engine.stopCamera() : engine.startCamera()
                  }
                  disabled={Boolean(engine.loadingStage)}
                  className={`flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-medium text-white disabled:opacity-55 ${
                    engine.cameraActive
                      ? 'bg-rose-600 hover:bg-rose-500'
                      : 'bg-violet-600 hover:bg-violet-500'
                  }`}
                >
                  {engine.cameraActive ? <CameraOff className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
                  <span>{engine.cameraActive ? (lang === 'bn' ? 'ক্যামেরা বন্ধ' : 'Stop Cam') : (lang === 'bn' ? 'ক্যামেরা চালু' : 'Start Cam')}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleMic}
                  disabled={!capabilities.speechRecognition}
                  className={`flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-medium transition-colors disabled:opacity-50 ${
                    isListening
                      ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                      : 'border border-indigo-200 bg-white text-[#11162C] hover:bg-indigo-50 dark:border-violet-300/20 dark:bg-[#0d142c] dark:text-violet-100'
                  }`}
                >
                  {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  <span>{isListening ? (lang === 'bn' ? 'মাইক বন্ধ' : 'Stop Mic') : (lang === 'bn' ? 'ভয়েস শুনুন' : 'Listen')}</span>
                </button>

                <button
                  type="button"
                  onClick={onAutoCalibrate}
                  disabled={engine.calibratingAuto}
                  className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-55 dark:bg-emerald-950/35 dark:text-emerald-200 dark:hover:bg-emerald-950/55"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>
                    {engine.calibratingAuto
                      ? `${engine.autoCalibrationPct}%`
                      : t.autoCalibrate}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={engine.calibrateCenter}
                  disabled={!engine.cameraActive}
                  className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3.5 text-xs font-medium text-[#11162C] hover:bg-indigo-50 disabled:opacity-50 dark:border-violet-300/20 dark:bg-[#0d142c] dark:text-violet-100"
                >
                  <Crosshair className="h-4 w-4" />
                  <span>{t.recenter}</span>
                </button>

                {engine.cameraActive && (
                  <>
                    <button
                      type="button"
                      onClick={engine.flipCamera}
                      aria-label={t.flipCam}
                      className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3 text-xs font-medium text-[#11162C] dark:border-violet-300/20 dark:bg-[#0d142c] dark:text-violet-100"
                    >
                      <RefreshCw className="h-4 w-4" />
                      <span className="hidden sm:inline">{t.flipCam}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ cameraMirror: !settings.cameraMirror })}
                      aria-label="Mirror camera preview"
                      className={`flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border ${
                        settings.cameraMirror
                          ? 'border-violet-500 bg-violet-600/15 text-violet-700 dark:text-violet-200'
                          : 'border-indigo-200 bg-white text-[#4E567A] dark:border-violet-300/20 dark:bg-[#0d142c] dark:text-[#9AA8CC]'
                      }`}
                    >
                      <FlipHorizontal2 className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Live Eye Guidance & Drift Recalibration Banner (shown only when needed) */}
            {engine.cameraActive &&
              (engine.accuracyStatus === 'recalibrate' ||
                engine.lightingStatus === 'dim' ||
                engine.lightingStatus === 'bright' ||
                (engine.facePositionHint !== 'good' && engine.facePositionHint !== 'no_face')) && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/70 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950 dark:border-amber-400/30 dark:bg-amber-950/25 dark:text-amber-100">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    <span>
                      {engine.lightingStatus === 'dim'
                        ? lang === 'bn'
                          ? 'আলো কম — মুখের সামনে একটু আলো আনুন।'
                          : 'Low light — face a brighter light source.'
                        : engine.lightingStatus === 'bright'
                        ? lang === 'bn'
                          ? 'আলো খুব বেশি — সরাসরি ঝলক কমান।'
                          : 'Strong glare detected — soften backlight.'
                        : engine.facePositionHint === 'move_closer'
                        ? lang === 'bn'
                          ? 'ক্যামেরার একটু কাছে আসুন।'
                          : 'Move slightly closer to the camera.'
                        : engine.facePositionHint === 'move_back'
                        ? lang === 'bn'
                          ? 'ক্যামেরা থেকে সামান্য দূরে সরুন।'
                          : 'Move slightly farther back.'
                        : engine.facePositionHint === 'center_face'
                        ? lang === 'bn'
                          ? 'মুখ ফ্রেমের মাঝখানে রাখুন।'
                          : 'Center your face in the frame.'
                        : lang === 'bn'
                        ? 'চোখের অবস্থান বদলেছে — আবার ক্যালিব্রেট করুন।'
                        : 'Tracking drifted — look center and tap Recalibrate.'}
                    </span>
                  </div>
                  {engine.accuracyStatus === 'recalibrate' && (
                    <button
                      type="button"
                      onClick={onAutoCalibrate}
                      className="rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-500"
                    >
                      {t.autoCalibrate}
                    </button>
                  )}
                </div>
              )}

            {/* Live Recognized Speech Line */}
            {(isListening || interimTranscript) && (
              <div className="rounded-xl border border-emerald-400/35 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-950 dark:bg-emerald-950/30 dark:text-emerald-100">
                <span className="font-semibold">{lang === 'bn' ? 'শোনা যাচ্ছে: ' : 'Heard: '}</span>
                <span>{interimTranscript || (lang === 'bn' ? 'কথা বলুন...' : 'Speak a command…')}</span>
              </div>
            )}
          </div>

          {/* Right Column: Live Sensor Status + Cursor & Blink Controls */}
          <div className="space-y-4 lg:col-span-5">
            {/* Live Tracking Status */}
            <section className="rounded-2xl border border-indigo-200/80 bg-white p-4 dark:border-violet-300/15 dark:bg-[#0d142c]">
              <h2 className="text-sm font-semibold text-[#11162C] dark:text-white">
                {t.liveStatus}
              </h2>
              <div className="mt-2 divide-y divide-indigo-100 text-xs dark:divide-violet-300/10">
                <StatusRow icon={ScanFace} label={t.faceLabel} value={faceState.label} tone={faceState.tone} onClick={() => onOpenVisionModule('face')} />
                <StatusRow icon={Eye} label={t.eyeLabel} value={eyeState.label} tone={eyeState.tone} onClick={() => onOpenVisionModule('eye')} />
                <StatusRow icon={Hand} label={t.handLabel} value={handState.label} tone={handState.tone} onClick={() => onOpenVisionModule('hand')} />
                <StatusRow icon={Mic} label={t.micLabel} value={micState.label} tone={micState.tone} onClick={onOpenVoice} />
                <StatusRow
                  icon={Smartphone}
                  label={lang === 'bn' ? 'OS ব্রিজ' : 'OS Bridge'}
                  value={
                    deviceTransport === 'android-accessibility'
                      ? 'Android Service'
                      : deviceTransport === 'windows-agent'
                      ? 'Windows Agent'
                      : lang === 'bn'
                      ? 'ব্রাউজার স্যান্ডবক্স'
                      : 'Browser Sandbox'
                  }
                  tone={deviceTransport === 'browser-sandbox' ? 'muted' : 'ok'}
                  onClick={() => onOpenVisionModule('device')}
                />
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-[#4E567A] dark:text-[#9AA8CC]">{t.clicksLabel}</span>
                  <span className="font-mono font-semibold text-[#11162C] tabular-nums dark:text-white">
                    {clickCount}
                  </span>
                </div>
              </div>
            </section>

            {/* Gaze Cursor, Dwell & Smart Blink Controls */}
            <section className="rounded-2xl border border-indigo-200/80 bg-white p-4 space-y-3.5 dark:border-violet-300/15 dark:bg-[#0d142c]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#11162C] dark:text-white">
                  {t.cursorControls}
                </h2>
                <button
                  type="button"
                  onClick={() => onOpenVisionModule('eye')}
                  className="text-[11px] font-medium text-violet-700 hover:underline dark:text-violet-300"
                >
                  {lang === 'bn' ? 'সব আই অপশন →' : 'All Eye Options →'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="flex min-h-[42px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-3 text-xs font-medium text-[#11162C] dark:border-violet-300/15 dark:bg-[#080d1f] dark:text-white">
                  <span>{t.gazeCursor}</span>
                  <input
                    type="checkbox"
                    checked={settings.gazeCursorEnabled}
                    onChange={(e) => onUpdateSettings({ gazeCursorEnabled: e.target.checked })}
                    className="h-4 w-4 accent-violet-600"
                  />
                </label>

                <label className="flex min-h-[42px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-3 text-xs font-medium text-[#11162C] dark:border-violet-300/15 dark:bg-[#080d1f] dark:text-white">
                  <span>{t.dwellClick}</span>
                  <input
                    type="checkbox"
                    checked={settings.dwellClickEnabled}
                    onChange={(e) => onUpdateSettings({ dwellClickEnabled: e.target.checked })}
                    className="h-4 w-4 accent-emerald-600"
                  />
                </label>

                <label className="flex min-h-[42px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-3 text-xs font-medium text-[#11162C] dark:border-violet-300/15 dark:bg-[#080d1f] dark:text-white">
                  <span>{t.blinkClick}</span>
                  <input
                    type="checkbox"
                    checked={settings.blinkClickEnabled}
                    onChange={(e) => onUpdateSettings({ blinkClickEnabled: e.target.checked })}
                    className="h-4 w-4 accent-violet-600"
                  />
                </label>

                <label className="flex min-h-[42px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-3 text-xs font-medium text-[#11162C] dark:border-violet-300/15 dark:bg-[#080d1f] dark:text-white">
                  <span>{t.gazeScroll}</span>
                  <input
                    type="checkbox"
                    checked={settings.gazeScrollEnabled}
                    onChange={(e) => onUpdateSettings({ gazeScrollEnabled: e.target.checked })}
                    className="h-4 w-4 accent-sky-600"
                  />
                </label>

                <label className="flex min-h-[42px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-3 text-xs font-medium text-[#11162C] dark:border-violet-300/15 dark:bg-[#080d1f] dark:text-white">
                  <span>{t.largeCursor}</span>
                  <input
                    type="checkbox"
                    checked={settings.gazeCursorSize === 'large'}
                    onChange={(e) =>
                      onUpdateSettings({
                        gazeCursorSize: (e.target.checked ? 'large' : 'standard') as GazeCursorSize,
                      })
                    }
                    className="h-4 w-4 accent-violet-600"
                  />
                </label>

                <label className="flex min-h-[42px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-3 text-xs font-medium text-[#11162C] dark:border-violet-300/15 dark:bg-[#080d1f] dark:text-white">
                  <span className="flex items-center gap-1">
                    <BatteryCharging className="h-3.5 w-3.5 text-emerald-500" />
                    <span>{t.batterySaver}</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.lowPowerVision}
                    onChange={(e) => onUpdateSettings({ lowPowerVision: e.target.checked })}
                    className="h-4 w-4 accent-emerald-600"
                  />
                </label>

                <label className="flex min-h-[42px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-3 text-xs font-medium text-[#11162C] dark:border-violet-300/15 dark:bg-[#080d1f] dark:text-white">
                  <span>{lang === 'bn' ? 'অবিরাম মাইক' : 'Continuous Mic'}</span>
                  <input
                    type="checkbox"
                    checked={settings.continuousVoiceEnabled}
                    onChange={(e) =>
                      onUpdateSettings({ continuousVoiceEnabled: e.target.checked })
                    }
                    className="h-4 w-4 accent-emerald-600"
                  />
                </label>

                <label className="flex min-h-[42px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-3 text-xs font-medium text-[#11162C] dark:border-violet-300/15 dark:bg-[#080d1f] dark:text-white">
                  <span>{lang === 'bn' ? 'হাত কার্সার' : 'Hand Cursor'}</span>
                  <input
                    type="checkbox"
                    checked={settings.handCursorEnabled}
                    onChange={(e) => onUpdateSettings({ handCursorEnabled: e.target.checked })}
                    className="h-4 w-4 accent-amber-500"
                  />
                </label>

                <label className="flex min-h-[42px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-3 text-xs font-medium text-[#11162C] dark:border-violet-300/15 dark:bg-[#080d1f] dark:text-white">
                  <span>{lang === 'bn' ? 'হাতের ইশারা' : 'Hand Gestures'}</span>
                  <input
                    type="checkbox"
                    checked={settings.gestureActionsEnabled}
                    onChange={(e) =>
                      onUpdateSettings({ gestureActionsEnabled: e.target.checked })
                    }
                    className="h-4 w-4 accent-violet-600"
                  />
                </label>

                <label className="flex min-h-[42px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-3 text-xs font-medium text-[#11162C] dark:border-violet-300/15 dark:bg-[#080d1f] dark:text-white">
                  <span>{lang === 'bn' ? 'মাথায় নেভিগেশন' : 'Head Nav'}</span>
                  <input
                    type="checkbox"
                    checked={settings.headNavEnabled}
                    onChange={(e) => onUpdateSettings({ headNavEnabled: e.target.checked })}
                    className="h-4 w-4 accent-violet-600"
                  />
                </label>

                <label className="flex min-h-[42px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-3 text-xs font-medium text-[#11162C] dark:border-violet-300/15 dark:bg-[#080d1f] dark:text-white">
                  <span>{lang === 'bn' ? 'মাথা কাত (Roll)' : 'Head Tilt Roll'}</span>
                  <input
                    type="checkbox"
                    checked={settings.headTiltRollEnabled}
                    onChange={(e) => onUpdateSettings({ headTiltRollEnabled: e.target.checked })}
                    className="h-4 w-4 accent-violet-600"
                  />
                </label>

                <label className="flex min-h-[42px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-3 text-xs font-medium text-[#11162C] dark:border-violet-300/15 dark:bg-[#080d1f] dark:text-white">
                  <span>{lang === 'bn' ? 'হাসি ক্লিক' : 'Smile Click'}</span>
                  <input
                    type="checkbox"
                    checked={settings.smileActionEnabled}
                    onChange={(e) => onUpdateSettings({ smileActionEnabled: e.target.checked })}
                    className="h-4 w-4 accent-emerald-600"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="pointer-mode" className="block text-[11px] font-medium text-[#4E567A] dark:text-[#9AA8CC]">
                    {lang === 'bn' ? 'পয়েন্টার মোড' : 'Pointer mode'}
                  </label>
                  <select
                    id="pointer-mode"
                    value={settings.pointerMode}
                    onChange={(e) =>
                      onUpdateSettings({ pointerMode: e.target.value as PointerMode })
                    }
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-indigo-200 bg-[#f8f7ff] px-2.5 text-xs text-[#11162C] focus:border-violet-500 focus:outline-none dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
                  >
                    <option value="fusion">{t.pointerFusion}</option>
                    <option value="head">{t.pointerHead}</option>
                    <option value="eye">{t.pointerEye}</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="blink-mode" className="block text-[11px] font-medium text-[#4E567A] dark:text-[#9AA8CC]">
                    {lang === 'bn' ? 'ব্লিঙ্ক ক্লিক মোড' : 'Smart blink trigger'}
                  </label>
                  <select
                    id="blink-mode"
                    value={settings.blinkClickMode}
                    onChange={(e) =>
                      onUpdateSettings({ blinkClickMode: e.target.value as BlinkClickMode })
                    }
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-indigo-200 bg-[#f8f7ff] px-2.5 text-xs text-[#11162C] focus:border-violet-500 focus:outline-none dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
                  >
                    <option value="double">{t.doubleBlink}</option>
                    <option value="instant">{t.instantBlink}</option>
                    <option value="long">{t.longBlink}</option>
                    <option value="off">{t.blinkOff}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <div className="flex justify-between text-[11px] text-[#4E567A] dark:text-[#9AA8CC]">
                    <span>{t.sensitivity}</span>
                    <span className="font-mono tabular-nums text-[#11162C] dark:text-white">
                      {settings.cursorSensitivity.toFixed(1)}×
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1.0}
                    max={3.0}
                    step={0.1}
                    value={Math.max(1.0, Math.min(3.0, settings.cursorSensitivity))}
                    onChange={(e) =>
                      onUpdateSettings({ cursorSensitivity: Number(e.target.value) })
                    }
                    className="mt-2 w-full accent-violet-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-[#4E567A] dark:text-[#9AA8CC]">
                    <span>{t.dwellTime}</span>
                    <span className="font-mono tabular-nums text-[#11162C] dark:text-white">
                      {settings.dwellTimeMs} ms
                    </span>
                  </div>
                  <input
                    type="range"
                    min={300}
                    max={2000}
                    step={50}
                    value={settings.dwellTimeMs}
                    onChange={(e) =>
                      onUpdateSettings({ dwellTimeMs: Number(e.target.value) })
                    }
                    className="mt-2 w-full accent-emerald-600"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="home-voice-locale" className="block text-[11px] font-medium text-[#4E567A] dark:text-[#9AA8CC]">
                  {t.voiceLang}
                </label>
                <select
                  id="home-voice-locale"
                  value={settings.speechLocale}
                  onChange={(e) =>
                    onUpdateSettings({ speechLocale: e.target.value as SpeechLocale })
                  }
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-indigo-200 bg-[#f8f7ff] px-2.5 text-xs text-[#11162C] focus:border-violet-500 focus:outline-none dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
                >
                  <option value="bn-BD">বাংলা (বাংলাদেশ)</option>
                  <option value="bn-IN">বাংলা (ভারত)</option>
                  <option value="en-US">English (US)</option>
                  <option value="en-GB">English (UK)</option>
                </select>
              </div>
            </section>
          </div>
        </div>

        {/* Interactive Hands-Free Targets Pad */}
        <section className="rounded-2xl border border-indigo-200/80 bg-white p-5 space-y-3 dark:border-violet-300/15 dark:bg-[#0d142c]">
          <div>
            <h2 className="text-sm font-semibold text-[#11162C] dark:text-white">
              {t.testPadTitle}
            </h2>
            <p className="mt-0.5 text-xs text-[#4E567A] dark:text-[#9AA8CC]">{t.testPadDesc}</p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-7">
            <TargetButton icon={ArrowDown} label={t.scrollDown} onClick={() => onScrollBy(320)} />
            <TargetButton icon={ArrowUp} label={t.scrollUp} onClick={() => onScrollBy(-320)} />
            <TargetButton icon={Maximize2} label={t.fullscreen} onClick={onRequestFullscreen} />
            <TargetButton
              icon={Brain}
              label={lang === 'bn' ? 'ইন্টেনশন ও ম্যাপ' : 'Intention Hub'}
              onClick={onOpenIntention}
            />
            <TargetButton icon={MessageSquare} label={t.assistant} onClick={onOpenChat} />
            <TargetButton icon={Mic} label={t.voiceCenter} onClick={onOpenVoice} />
            <TargetButton icon={Zap} label={t.automation} onClick={onOpenAutomation} />
          </div>
          {lastAction ? (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-indigo-100 pt-3 text-xs dark:border-violet-300/10">
              <span className={lastAction.ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}>
                {t.lastActionTitle}: <strong>{lastAction.label}</strong>
              </span>
              <span className="font-mono text-[11px] text-[#4E567A] tabular-nums dark:text-[#9AA8CC]">
                {new Date(lastAction.timestamp).toLocaleTimeString()} · {lastAction.source}
              </span>
            </div>
          ) : (
            <p className="border-t border-indigo-100 pt-3 text-xs text-[#4E567A] dark:border-violet-300/10 dark:text-[#9AA8CC]">
              {t.noEventsYet}
            </p>
          )}
        </section>

        {/* Voice Command Reference + Recent Events */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section className="rounded-2xl border border-indigo-200/80 bg-white p-5 space-y-3 lg:col-span-7 dark:border-violet-300/15 dark:bg-[#0d142c]">
            <h2 className="text-sm font-semibold text-[#11162C] dark:text-white">
              {t.voiceExamplesTitle}
            </h2>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {t.voiceCmds.map((item) => (
                <button
                  key={item.cmd}
                  type="button"
                  onClick={() => onRunCommand(item.cmd.split('/')[0].trim())}
                  className="flex min-h-[54px] flex-col justify-center rounded-xl border border-indigo-200/70 bg-indigo-50/50 px-3.5 py-2 text-left transition-colors hover:border-violet-400 hover:bg-violet-50 dark:border-violet-300/15 dark:bg-[#080d1f] dark:hover:border-violet-400/45"
                >
                  <span className="text-xs font-semibold text-[#11162C] dark:text-white">
                    {item.cmd}
                  </span>
                  <span className="mt-0.5 text-[11px] text-[#4E567A] dark:text-[#9AA8CC]">
                    {item.desc}
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-indigo-200/80 bg-white p-5 space-y-3 lg:col-span-5 dark:border-violet-300/15 dark:bg-[#0d142c]">
            <h2 className="text-sm font-semibold text-[#11162C] dark:text-white">
              {lang === 'bn' ? 'সাম্প্রতিক কন্ট্রোল লগ' : 'Recent Control Events'}
            </h2>
            {actionHistory.length === 0 ? (
              <p className="text-xs text-[#4E567A] dark:text-[#9AA8CC]">{t.noEventsYet}</p>
            ) : (
              <ul className="divide-y divide-indigo-100 text-xs dark:divide-violet-300/10">
                {actionHistory.slice(0, 6).map((evt) => (
                  <li key={evt.id} className="flex items-center justify-between gap-2 py-2">
                    <span className="truncate text-[#11162C] dark:text-white">{evt.label}</span>
                    <span className="shrink-0 font-mono text-[11px] text-[#4E567A] tabular-nums dark:text-[#9AA8CC]">
                      {evt.source}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Honest Browser & OS Scope Notice */}
        <section className="flex items-start gap-3 rounded-2xl border border-amber-300/70 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950 dark:border-amber-400/25 dark:bg-amber-950/20 dark:text-amber-100">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
          <div>
            <div className="font-semibold">{t.scopeNoticeTitle}</div>
            <p className="mt-0.5">{t.scopeNoticeBody}</p>
          </div>
        </section>
      </div>
    </div>
  );
}

function StatusRow({
  icon: Icon,
  label,
  value,
  tone,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  tone: Tone;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[42px] w-full items-center justify-between gap-3 py-1.5 text-left transition-colors hover:text-violet-700 dark:hover:text-violet-200"
    >
      <span className="flex items-center gap-2 text-[#4E567A] dark:text-[#9AA8CC]">
        <Icon className="h-4 w-4 shrink-0 text-violet-600 dark:text-violet-300" />
        <span>{label}</span>
      </span>
      <span className={`truncate font-medium tabular-nums ${toneText(tone)}`}>{value}</span>
    </button>
  );
}

function TargetButton({
  icon: Icon,
  label,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-gaze-target="true"
      onClick={onClick}
      className="flex min-h-[60px] flex-col items-center justify-center gap-1.5 rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-3 py-2.5 text-xs font-medium text-[#11162C] transition-colors hover:border-violet-500 hover:bg-violet-100/70 focus-visible:outline-2 focus-visible:outline-violet-500 dark:border-violet-300/15 dark:bg-[#080d1f] dark:text-white dark:hover:border-violet-400/60 dark:hover:bg-violet-600/20"
    >
      <Icon className="h-4 w-4 text-violet-700 dark:text-violet-300" />
      <span className="whitespace-nowrap">{label}</span>
    </button>
  );
}
