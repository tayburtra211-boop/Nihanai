import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  Cpu,
  Eye,
  Hand,
  History,
  KeyRound,
  Lock,
  MessageSquare,
  Mic,
  OctagonX,
  RefreshCw,
  ScanFace,
  ShieldCheck,
  SlidersHorizontal,
  Unlock,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import type {
  AppSettings,
  BrainMode,
  BrowserCapabilities,
  BrowserPermissions,
  ServerHealth,
  UiLanguage,
} from '../types';

export type VisionTargetView = 'dashboard' | 'voice' | 'hand' | 'eye' | 'face' | 'device';

interface DashboardHomeProps {
  settings: AppSettings;
  capabilities: BrowserCapabilities;
  permissions: BrowserPermissions;
  health: ServerHealth;
  isOnline: boolean;
  effectiveOffline: boolean;
  isListening: boolean;
  wakeStatus: 'off' | 'listening' | 'paused' | 'error' | 'unsupported';
  isStreaming: boolean;
  sessionCount: number;
  messageCount: number;
  voiceCount: number;
  auditCount: number;
  adminUnlocked: boolean;
  onChangeUiLanguage: (lang: UiLanguage) => void;
  onChangeBrainMode: (mode: BrainMode) => void;
  onRefreshStatus: () => void;
  onOpenChat: () => void;
  onOpenVoice: () => void;
  onOpenIntention: () => void;
  onOpenVisionModule: (module: VisionTargetView) => void;
  onOpenSettings: () => void;
  onOpenHistory: () => void;
  onOpenAdmin: () => void;
  onOpenAutomation: () => void;
  onEmergencyStop: () => void;
}

const COPY = {
  en: {
    heading: 'NIHAN AI Control Dashboard',
    subtitle: 'Unified hub for AI chat, voice, camera tracking, permissions, history, and admin controls.',
    openAssistant: 'Open Assistant',
    emergencyStop: 'Emergency Stop',
    refresh: 'Refresh',
    liveStatus: 'Live System Status',
    networkLabel: 'Network & AI',
    cameraLabel: 'Camera',
    micLabel: 'Microphone',
    recordsLabel: 'Saved Activity',
    onlineGemini: 'Online Gemini',
    offlineMode: 'Offline Local',
    adminPaused: 'Paused by Admin',
    keyMissing: 'API Key Missing',
    checking: 'Checking',
    blockedTitle: 'Permission Action Needed',
    blockedBody:
      'Camera or Microphone access is blocked in this browser. Open your browser site settings (lock icon in the address bar), set permission to Allow, and tap Refresh.',
    insecureBody:
      'This browser context is not HTTPS. Camera and microphone features require HTTPS (or localhost) to function.',
    sectionsTitle: 'Control Modules',
    quickModeHint: 'Switch mode directly',
    modeAuto: 'Auto',
    modeOnline: 'Online',
    modeOffline: 'Offline',
    openLabel: 'Open',
    cards: {
      ai: {
        title: 'AI Control Center',
        desc: 'Bilingual Gemini chat, Q&A, translation, and offline local fallback.',
      },
      voice: {
        title: 'Voice Control',
        desc: 'Bengali & English speech recognition, live transcript, and TTS replies.',
      },
      eye: {
        title: 'Eye Tracking',
        desc: 'Front-camera iris gaze estimation. Not infrared eye-tracking hardware.',
      },
      hand: {
        title: 'Hand Gesture Control',
        desc: 'Detect open palm, fist, thumbs up, and pointing with safe confirmation.',
      },
      face: {
        title: 'Face Tracking',
        desc: 'On-device MediaPipe face detection and head pose tracking via camera.',
      },
      mode: {
        title: 'Online / Offline Mode',
        desc: 'Switch between Hybrid Auto, Gemini Online, or local Offline AI.',
      },
      gemini: {
        title: 'Gemini AI Settings',
        desc: 'Language preference, model readiness, speech voice, and reply controls.',
      },
      permissions: {
        title: 'Device Permissions',
        desc: 'Camera, microphone, and notification status with browser recovery tips.',
      },
      history: {
        title: 'Activity History',
        desc: 'Review saved chats, voice commands, and confirmed action logs.',
      },
      admin: {
        title: 'Admin Settings',
        desc: 'Protected server controls, Gemini toggle, limits, and live request counts.',
      },
    },
    states: {
      granted: 'Granted',
      prompt: 'Ask when used',
      denied: 'Denied',
      unsupported: 'Unsupported',
      unknown: 'Not checked',
      listening: 'Listening',
      waitingWake: 'Wake listening',
      standby: 'Ready',
      paused: 'Paused',
      locked: 'Locked',
      unlocked: 'Unlocked',
      gesturesOn: 'Actions on',
      gesturesOff: 'View only',
      irisEstimate: 'Camera estimate',
      processing: 'Responding',
    },
    automationLink: 'Device Automation & Timers',
  },
  bn: {
    heading: 'NIHAN AI কন্ট্রোল ড্যাশবোর্ড',
    subtitle: 'AI চ্যাট, ভয়েস, ক্যামেরা ট্র্যাকিং, পারমিশন, হিস্ট্রি ও অ্যাডমিন নিয়ন্ত্রণের মূল কেন্দ্র।',
    openAssistant: 'অ্যাসিস্ট্যান্ট খুলুন',
    emergencyStop: 'জরুরি স্টপ',
    refresh: 'রিফ্রেশ',
    liveStatus: 'রিয়েল-টাইম সিস্টেম স্ট্যাটাস',
    networkLabel: 'নেটওয়ার্ক ও AI',
    cameraLabel: 'ক্যামেরা',
    micLabel: 'মাইক্রোফোন',
    recordsLabel: 'সংরক্ষিত ডেটা',
    onlineGemini: 'অনলাইন Gemini',
    offlineMode: 'অফলাইন লোকাল',
    adminPaused: 'অ্যাডমিন দ্বারা বন্ধ',
    keyMissing: 'API কী নেই',
    checking: 'যাচাই চলছে',
    blockedTitle: 'পারমিশন সেটিংস ঠিক করুন',
    blockedBody:
      'এই ব্রাউজারে ক্যামেরা বা মাইক্রোফোন ব্লক করা আছে। অ্যাড্রেস বারের লক/সাইট সেটিংস আইকন থেকে Allow সিলেক্ট করে রিফ্রেশ ট্যাপ করুন।',
    insecureBody:
      'এই পেজটি HTTPS নয়। ক্যামেরা ও মাইক্রোফোন ব্যবহারের জন্য HTTPS (অথবা localhost) প্রয়োজন।',
    sectionsTitle: 'কন্ট্রোল মডিউলসমূহ',
    quickModeHint: 'সরাসরি মোড পরিবর্তন করুন',
    modeAuto: 'অটো',
    modeOnline: 'অনলাইন',
    modeOffline: 'অফলাইন',
    openLabel: 'খুলুন',
    cards: {
      ai: {
        title: 'AI কন্ট্রোল সেন্টার',
        desc: 'বাংলা ও ইংরেজি Gemini চ্যাট, প্রশ্নোত্তর, অনুবাদ এবং অফলাইন সহায়তা।',
      },
      voice: {
        title: 'ভয়েস কন্ট্রোল',
        desc: 'বাংলা ও ইংরেজি ভয়েস কমান্ড, লাইভ ট্রান্সক্রিপ্ট এবং ভয়েস উত্তর।',
      },
      eye: {
        title: 'আই ট্র্যাকিং',
        desc: 'ফ্রন্ট ক্যামেরা ভিত্তিক আইরিস অনুমান। এটি ইনফ্রারেড হার্ডওয়্যার নয়।',
      },
      hand: {
        title: 'হ্যান্ড জেসচার কন্ট্রোল',
        desc: 'হাতের ইশারা শনাক্ত করে নিরাপদ কনফার্মেশনের মাধ্যমে অ্যাকশন চালান।',
      },
      face: {
        title: 'ফেস ট্র্যাকিং',
        desc: 'ডিভাইসেই MediaPipe দিয়ে ক্যামেরায় মুখ শনাক্ত ও হেড-পোজ ট্র্যাকিং।',
      },
      mode: {
        title: 'অনলাইন / অফলাইন মোড',
        desc: 'হাইব্রিড অটো, Gemini অনলাইন অথবা লোকাল অফলাইন AI মোড নির্বাচন করুন।',
      },
      gemini: {
        title: 'Gemini AI সেটিংস',
        desc: 'উত্তরের ভাষা, মডেল স্ট্যাটাস, স্পিচ ভয়েস ও অডিও সেটিংস পরিচালনা করুন।',
      },
      permissions: {
        title: 'ডিভাইস পারমিশন',
        desc: 'ক্যামেরা, মাইক্রোফোন ও নোটিফিকেশন পারমিশন এবং সমাধানের নির্দেশিকা।',
      },
      history: {
        title: 'অ্যাক্টিভিটি হিস্ট্রি',
        desc: 'সংরক্ষিত চ্যাট, ভয়েস কমান্ড এবং নিশ্চিতকৃত অ্যাকশনের তালিকা দেখুন।',
      },
      admin: {
        title: 'অ্যাডমিন সেটিংস',
        desc: 'সুরক্ষিত সার্ভার কন্ট্রোল, Gemini টগল, সীমা ও লাইভ রিকোয়েস্ট সংখ্যা।',
      },
    },
    states: {
      granted: 'অনুমোদিত',
      prompt: 'ব্যবহারে চাইবে',
      denied: 'ব্লক করা',
      unsupported: 'অসমর্থিত',
      unknown: 'যাচাই হয়নি',
      listening: 'শুনছে',
      waitingWake: 'ওয়েক ওয়ার্ড',
      standby: 'প্রস্তুত',
      paused: 'বিরতি',
      locked: 'লক করা',
      unlocked: 'আনলক করা',
      gesturesOn: 'অ্যাকশন চালু',
      gesturesOff: 'শুধু দেখা',
      irisEstimate: 'ক্যামেরা অনুমান',
      processing: 'উত্তর দিচ্ছে',
    },
    automationLink: 'ডিভাইস অটোমেশন ও টাইমার',
  },
} as const;

type StatusTone = 'ok' | 'warn' | 'err' | 'muted';

function toneClasses(tone: StatusTone): string {
  if (tone === 'ok') return 'text-emerald-700 dark:text-emerald-300';
  if (tone === 'warn') return 'text-amber-700 dark:text-amber-300';
  if (tone === 'err') return 'text-rose-700 dark:text-rose-300';
  return 'text-[#4E567A] dark:text-[#9AA8CC]';
}

export function DashboardHome({
  settings,
  capabilities,
  permissions,
  health,
  isOnline,
  effectiveOffline,
  isListening,
  wakeStatus,
  isStreaming,
  sessionCount,
  messageCount,
  voiceCount,
  auditCount,
  adminUnlocked,
  onChangeUiLanguage,
  onChangeBrainMode,
  onRefreshStatus,
  onOpenChat,
  onOpenVoice,
  onOpenIntention,
  onOpenVisionModule,
  onOpenSettings,
  onOpenHistory,
  onOpenAdmin,
  onOpenAutomation,
  onEmergencyStop,
}: DashboardHomeProps) {
  const lang = settings.uiLanguage || 'en';
  const t = COPY[lang];

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const permLabel = (state: BrowserPermissions['camera']) => t.states[state] || t.states.unknown;
  const permTone = (state: BrowserPermissions['camera']): StatusTone =>
    state === 'granted' ? 'ok' : state === 'denied' ? 'err' : state === 'unsupported' ? 'warn' : 'muted';

  const geminiPausedByAdmin = health.online && health.geminiEnabled === false;
  const aiStatus = !health.checked
    ? { label: t.checking, tone: 'muted' as StatusTone }
    : effectiveOffline
    ? { label: t.offlineMode, tone: 'warn' as StatusTone }
    : geminiPausedByAdmin
    ? { label: t.adminPaused, tone: 'warn' as StatusTone }
    : !health.online
    ? { label: t.offlineMode, tone: 'warn' as StatusTone }
    : !health.geminiConfigured
    ? { label: t.keyMissing, tone: 'err' as StatusTone }
    : { label: t.onlineGemini, tone: 'ok' as StatusTone };

  const voiceStatus = !capabilities.speechRecognition
    ? { label: t.states.unsupported, tone: 'warn' as StatusTone }
    : isListening
    ? { label: t.states.listening, tone: 'ok' as StatusTone }
    : wakeStatus === 'listening'
    ? { label: t.states.waitingWake, tone: 'ok' as StatusTone }
    : permissions.microphone === 'denied'
    ? { label: t.states.denied, tone: 'err' as StatusTone }
    : { label: t.states.standby, tone: 'muted' as StatusTone };

  const cameraReady = capabilities.mediaDevices && capabilities.secureContext;
  const cameraStatus = !cameraReady
    ? { label: t.states.unsupported, tone: 'warn' as StatusTone }
    : permissions.camera === 'denied'
    ? { label: t.states.denied, tone: 'err' as StatusTone }
    : permissions.camera === 'granted'
    ? { label: t.states.granted, tone: 'ok' as StatusTone }
    : { label: t.states.prompt, tone: 'muted' as StatusTone };

  const hasPermissionWarning =
    permissions.camera === 'denied' || permissions.microphone === 'denied' || !capabilities.secureContext;

  const totalRecords = messageCount + voiceCount + auditCount;
  const clockLocale = lang === 'bn' ? 'bn-BD' : 'en-US';
  const formattedTime = now.toLocaleTimeString(clockLocale, { hour: '2-digit', minute: '2-digit' });
  const formattedDate = now.toLocaleDateString(clockLocale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const anyActive = isListening || isStreaming || wakeStatus === 'listening';

  return (
    <div className="h-full overflow-y-auto px-4 py-5 lg:px-8 lg:py-6">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Top Hero Header & Language Switch */}
        <section className="rounded-2xl border border-indigo-200/80 bg-white p-5 sm:p-6 dark:border-violet-300/15 dark:bg-[#0d142c]">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4E567A] dark:text-[#9AA8CC] tabular-nums">
                <span>{formattedDate}</span>
                <span aria-hidden="true">·</span>
                <span>{formattedTime}</span>
                <span aria-hidden="true">·</span>
                <span className={toneClasses(aiStatus.tone)}>{aiStatus.label}</span>
              </div>
              <h1
                className="text-2xl font-semibold tracking-tight text-[#11162C] sm:text-3xl dark:text-white"
                style={{ textWrap: 'balance' }}
              >
                {t.heading}
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-[#4E567A] dark:text-[#9AA8CC]">
                {t.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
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

              <button
                type="button"
                onClick={onOpenChat}
                className="flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl bg-violet-600 px-4 text-sm font-medium text-white transition-colors hover:bg-violet-500"
              >
                <MessageSquare className="h-4 w-4 shrink-0" />
                <span>{t.openAssistant}</span>
              </button>

              <button
                type="button"
                onClick={onEmergencyStop}
                className={`flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-sm font-medium transition-colors ${
                  anyActive
                    ? 'bg-rose-600 text-white hover:bg-rose-500'
                    : 'border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white dark:border-rose-400/35 dark:bg-rose-950/35 dark:text-rose-200'
                }`}
              >
                <OctagonX className="h-4 w-4 shrink-0" />
                <span>{t.emergencyStop}</span>
              </button>
            </div>
          </div>

          {/* Honest Real-Time Status Strip (single-level hairline divider, zero fake metrics) */}
          <div className="mt-5 grid grid-cols-2 gap-4 border-t border-indigo-200/70 pt-4 sm:grid-cols-4 dark:border-violet-300/12">
            <div>
              <div className="text-xs text-[#4E567A] dark:text-[#9AA8CC]">{t.networkLabel}</div>
              <div className={`mt-1 text-sm font-semibold ${toneClasses(aiStatus.tone)}`}>
                {aiStatus.label}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#4E567A] dark:text-[#9AA8CC]">{t.cameraLabel}</div>
              <div className={`mt-1 text-sm font-semibold ${toneClasses(cameraStatus.tone)}`}>
                {cameraStatus.label}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#4E567A] dark:text-[#9AA8CC]">{t.micLabel}</div>
              <div className={`mt-1 text-sm font-semibold ${toneClasses(voiceStatus.tone)}`}>
                {voiceStatus.label}
              </div>
            </div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs text-[#4E567A] dark:text-[#9AA8CC]">{t.recordsLabel}</div>
                <div className="mt-1 text-sm font-semibold text-[#11162C] tabular-nums dark:text-white">
                  {totalRecords}
                </div>
              </div>
              <button
                type="button"
                onClick={onRefreshStatus}
                aria-label={t.refresh}
                className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl text-[#4E567A] transition-colors hover:bg-indigo-100/80 hover:text-[#11162C] dark:text-[#9AA8CC] dark:hover:bg-white/10 dark:hover:text-white"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Permission & Security Context Guidance */}
        {hasPermissionWarning && (
          <section className="flex flex-col gap-3 rounded-2xl border border-amber-400/40 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-amber-400/25 dark:bg-amber-950/25">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-300" />
              <div className="text-xs leading-relaxed text-amber-950 dark:text-amber-100">
                <div className="font-semibold">{t.blockedTitle}</div>
                <p className="mt-0.5">
                  {!capabilities.secureContext ? t.insecureBody : t.blockedBody}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenSettings}
              className="min-h-[40px] shrink-0 whitespace-nowrap rounded-xl border border-amber-500/40 bg-white px-4 text-xs font-medium text-amber-900 hover:bg-amber-100 dark:bg-[#0d142c] dark:text-amber-100 dark:hover:bg-amber-900/30"
            >
              {t.cards.permissions.title}
            </button>
          </section>
        )}

        {/* 10 Clickable & Functional Dashboard Modules */}
        <section aria-label={t.sectionsTitle} className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#11162C] dark:text-white">
              {t.sectionsTitle}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenIntention}
                className="flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-violet-600/10 px-3 text-xs font-medium text-violet-700 transition-colors hover:bg-violet-600/20 dark:text-violet-200"
              >
                <Brain className="h-3.5 w-3.5 shrink-0" />
                <span>{lang === 'bn' ? 'ইন্টেনশন ও ক্যালিব্রেশন' : 'Intention & Calibration'}</span>
              </button>
              <button
                type="button"
                onClick={onOpenAutomation}
                className="flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-xs font-medium text-violet-700 transition-colors hover:bg-violet-500/10 dark:text-violet-300"
              >
                <Zap className="h-3.5 w-3.5 shrink-0" />
                <span>{t.automationLink}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
            {/* 1. AI Control Center */}
            <DashboardCard
              icon={Cpu}
              indexLabel="01"
              title={t.cards.ai.title}
              description={t.cards.ai.desc}
              statusText={isStreaming ? t.states.processing : aiStatus.label}
              statusTone={isStreaming ? 'ok' : aiStatus.tone}
              meta={`${sessionCount} ${lang === 'bn' ? 'চ্যাট' : 'chats'} · ${messageCount} ${lang === 'bn' ? 'বার্তা' : 'msgs'}`}
              openLabel={t.openLabel}
              onClick={onOpenChat}
            />

            {/* 2. Voice Control */}
            <DashboardCard
              icon={Mic}
              indexLabel="02"
              title={t.cards.voice.title}
              description={t.cards.voice.desc}
              statusText={voiceStatus.label}
              statusTone={voiceStatus.tone}
              meta={`${settings.speechLocale} · ${voiceCount} ${lang === 'bn' ? 'কমান্ড' : 'cmds'}`}
              openLabel={t.openLabel}
              onClick={onOpenVoice}
            />

            {/* 3. Eye Tracking */}
            <DashboardCard
              icon={Eye}
              indexLabel="03"
              title={t.cards.eye.title}
              description={t.cards.eye.desc}
              statusText={cameraReady ? t.states.irisEstimate : t.states.unsupported}
              statusTone={cameraReady && permissions.camera !== 'denied' ? 'muted' : 'warn'}
              meta={`${t.cameraLabel}: ${permLabel(permissions.camera)}`}
              openLabel={t.openLabel}
              onClick={() => onOpenVisionModule('eye')}
            />

            {/* 4. Hand Gesture Control */}
            <DashboardCard
              icon={Hand}
              indexLabel="04"
              title={t.cards.hand.title}
              description={t.cards.hand.desc}
              statusText={
                !cameraReady
                  ? t.states.unsupported
                  : settings.gestureActionsEnabled
                  ? t.states.gesturesOn
                  : t.states.gesturesOff
              }
              statusTone={
                !cameraReady || permissions.camera === 'denied'
                  ? 'warn'
                  : settings.gestureActionsEnabled
                  ? 'ok'
                  : 'muted'
              }
              meta={`${t.cameraLabel}: ${permLabel(permissions.camera)}`}
              openLabel={t.openLabel}
              onClick={() => onOpenVisionModule('hand')}
            />

            {/* 5. Face Tracking */}
            <DashboardCard
              icon={ScanFace}
              indexLabel="05"
              title={t.cards.face.title}
              description={t.cards.face.desc}
              statusText={cameraStatus.label}
              statusTone={cameraStatus.tone}
              meta={capabilities.webgl ? 'WebGL' : 'CPU'}
              openLabel={t.openLabel}
              onClick={() => onOpenVisionModule('face')}
            />

            {/* 6. Online / Offline Mode (interactive direct switcher) */}
            <article className="flex min-h-[168px] flex-col justify-between rounded-2xl border border-indigo-200/80 bg-white p-4 transition-colors dark:border-violet-300/15 dark:bg-[#0d142c]">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-600/12 text-violet-700 dark:bg-violet-500/18 dark:text-violet-300">
                    {effectiveOffline ? <WifiOff className="h-5 w-5" /> : <Wifi className="h-5 w-5" />}
                  </div>
                  <div className="text-right text-xs font-medium">
                    <span className={toneClasses(isOnline ? 'ok' : 'warn')}>
                      {isOnline ? (lang === 'bn' ? 'ইন্টারনেট আছে' : 'Internet on') : (lang === 'bn' ? 'অফলাইন' : 'No internet')}
                    </span>
                  </div>
                </div>
                <div className="mt-3 text-xs text-[#4E567A] tabular-nums dark:text-[#9AA8CC]">
                  06 · {t.quickModeHint}
                </div>
                <h3 className="mt-0.5 text-base font-semibold text-[#11162C] dark:text-white">
                  {t.cards.mode.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#4E567A] dark:text-[#9AA8CC]">
                  {t.cards.mode.desc}
                </p>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-1 rounded-xl bg-indigo-100/80 p-1 dark:bg-[#080d1f]">
                {(
                  [
                    { id: 'auto', label: t.modeAuto },
                    { id: 'online', label: t.modeOnline },
                    { id: 'offline', label: t.modeOffline },
                  ] as Array<{ id: BrainMode; label: string }>
                ).map((mode) => {
                  const active = settings.brainMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => onChangeBrainMode(mode.id)}
                      className={`min-h-[38px] whitespace-nowrap rounded-lg px-2 text-xs font-medium transition-colors ${
                        active
                          ? 'bg-violet-600 text-white'
                          : 'text-indigo-800 hover:text-indigo-950 dark:text-[#9AA8CC] dark:hover:text-white'
                      }`}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>
            </article>

            {/* 7. Gemini AI Settings */}
            <DashboardCard
              icon={SlidersHorizontal}
              indexLabel="07"
              title={t.cards.gemini.title}
              description={t.cards.gemini.desc}
              statusText={
                geminiPausedByAdmin
                  ? t.adminPaused
                  : health.geminiConfigured
                  ? health.model
                  : t.keyMissing
              }
              statusTone={
                geminiPausedByAdmin ? 'warn' : health.geminiConfigured ? 'ok' : 'err'
              }
              meta={`${lang === 'bn' ? 'ভাষা' : 'Lang'}: ${settings.responseLanguage.toUpperCase()}`}
              openLabel={t.openLabel}
              onClick={onOpenSettings}
            />

            {/* 8. Device Permissions */}
            <DashboardCard
              icon={ShieldCheck}
              indexLabel="08"
              title={t.cards.permissions.title}
              description={t.cards.permissions.desc}
              statusText={
                permissions.camera === 'denied' || permissions.microphone === 'denied'
                  ? t.states.denied
                  : permissions.camera === 'granted' && permissions.microphone === 'granted'
                  ? t.states.granted
                  : t.states.prompt
              }
              statusTone={
                permissions.camera === 'denied' || permissions.microphone === 'denied'
                  ? 'err'
                  : permissions.camera === 'granted' && permissions.microphone === 'granted'
                  ? 'ok'
                  : 'muted'
              }
              meta={`${t.cameraLabel}: ${permLabel(permissions.camera)} · ${t.micLabel}: ${permLabel(permissions.microphone)}`}
              openLabel={t.openLabel}
              onClick={onOpenSettings}
            />

            {/* 9. Activity History */}
            <DashboardCard
              icon={History}
              indexLabel="09"
              title={t.cards.history.title}
              description={t.cards.history.desc}
              statusText={`${totalRecords}`}
              statusTone="muted"
              meta={`${sessionCount} ${lang === 'bn' ? 'চ্যাট' : 'chats'} · ${auditCount} ${lang === 'bn' ? 'অ্যাকশন' : 'actions'}`}
              openLabel={t.openLabel}
              onClick={onOpenHistory}
            />

            {/* 10. Admin Settings */}
            <DashboardCard
              icon={adminUnlocked ? Unlock : KeyRound}
              indexLabel="10"
              title={t.cards.admin.title}
              description={t.cards.admin.desc}
              statusText={adminUnlocked ? t.states.unlocked : t.states.locked}
              statusTone={adminUnlocked ? 'ok' : 'warn'}
              meta={
                <span className="inline-flex items-center gap-1">
                  <Lock className="h-3 w-3" />
                  <span>{lang === 'bn' ? 'সার্ভার সুরক্ষিত' : 'Server protected'}</span>
                </span>
              }
              openLabel={t.openLabel}
              onClick={onOpenAdmin}
            />
          </div>
        </section>
      </div>
    </div>
  );
}

function DashboardCard({
  icon: Icon,
  indexLabel,
  title,
  description,
  statusText,
  statusTone,
  meta,
  openLabel,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  indexLabel: string;
  title: string;
  description: string;
  statusText: string;
  statusTone: StatusTone;
  meta: React.ReactNode;
  openLabel: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex min-h-[168px] w-full flex-col justify-between rounded-2xl border border-indigo-200/80 bg-white p-4 text-left transition-colors hover:border-violet-400/70 hover:bg-violet-50/50 focus-visible:outline-2 focus-visible:outline-violet-500 dark:border-violet-300/15 dark:bg-[#0d142c] dark:hover:border-violet-400/45 dark:hover:bg-[#121b3b]"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-600/12 text-violet-700 transition-colors group-hover:bg-violet-600 group-hover:text-white dark:bg-violet-500/18 dark:text-violet-300 dark:group-hover:bg-violet-500 dark:group-hover:text-white">
            <Icon className="h-5 w-5" />
          </div>
          <span className={`text-right text-xs font-semibold tabular-nums ${toneClasses(statusTone)}`}>
            {statusText}
          </span>
        </div>

        <div className="mt-3 text-xs text-[#4E567A] tabular-nums dark:text-[#9AA8CC]">
          {indexLabel}
        </div>
        <h3 className="mt-0.5 text-base font-semibold text-[#11162C] dark:text-white">
          {title}
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-[#4E567A] dark:text-[#9AA8CC]">
          {description}
        </p>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-indigo-100 pt-3 text-xs dark:border-violet-300/10">
        <span className="truncate text-[#4E567A] tabular-nums dark:text-[#9AA8CC]">{meta}</span>
        <span className="inline-flex shrink-0 items-center gap-1 font-medium text-violet-700 dark:text-violet-300">
          <span>{openLabel}</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
    </button>
  );
}
