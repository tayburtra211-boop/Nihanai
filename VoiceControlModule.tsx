import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Ear,
  History,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Play,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  AppSettings,
  BrainMode,
  BrowserCapabilities,
  BrowserPermissions,
  SuggestedAction,
  VoiceCommandEntry,
} from '../../types';
import { detectBengali } from '../../lib/capabilities';
import { MessageContent } from '../MessageContent';

interface VoiceControlModuleProps {
  capabilities: BrowserCapabilities;
  permissions: BrowserPermissions;
  settings: AppSettings;
  isOnline: boolean;
  effectiveOffline: boolean;
  geminiReady: boolean;
  isListening: boolean;
  isProcessing: boolean;
  isSpeaking: boolean;
  interimTranscript: string;
  voiceError: string | null;
  ttsWarning: string | null;
  wakeStatus: 'off' | 'listening' | 'paused' | 'error' | 'unsupported';
  wakeError: string | null;
  lastEntry: VoiceCommandEntry | null;
  voiceHistory: VoiceCommandEntry[];
  onStartListening: () => void;
  onStopListening: () => void;
  onToggleWakePhrase: () => void;
  onChangeSpeechLocale: (locale: AppSettings['speechLocale']) => void;
  onChangeBrainMode: (mode: BrainMode) => void;
  onToggleAutoSpeak: (enabled: boolean) => void;
  onToggleContinuousVoice?: (enabled: boolean) => void;
  onSpeakText: (text: string, id?: string) => void;
  onStopSpeaking: () => void;
  onRunCommand: (text: string) => void;
  onRequestMicPermission: () => void;
  onRefreshPermissions: () => void;
  onDeleteHistoryItem: (id: string) => void;
  onClearHistory: () => void;
  onRequestAction: (action: SuggestedAction) => void;
  onOpenChat: () => void;
}

const QUICK_OFFLINE_COMMANDS = [
  { label: 'What time is it?', tag: 'Offline', text: 'What time is it?' },
  { label: 'আজকের তারিখ কী?', tag: 'বাংলা · Offline', text: 'আজকের তারিখ কী?' },
  { label: '25 * 4 + 12', tag: 'Math · Offline', text: '25 * 4 + 12' },
  { label: 'Set 1 min timer', tag: 'Action · Offline', text: 'Set a 1 minute timer' },
  { label: 'Open Human Control', tag: 'Nav · Offline', text: 'Open camera' },
  { label: 'লাইট / ডার্ক মোড', tag: 'Theme · Offline', text: 'Light mode' },
];

const QUICK_GEMINI_COMMANDS = [
  { label: 'Explain AI simply', tag: 'Gemini', text: 'Explain artificial intelligence in 2 simple sentences.' },
  { label: 'বাংলায় অভিবাদন', tag: 'বাংলা · Gemini', text: 'আমাকে বাংলায় একটি অনুপ্রেরণামূলক বার্তা দাও।' },
];

const EQ_DELAYS = [0, 0.14, 0.28, 0.1, 0.22];

export function VoiceControlModule({
  capabilities,
  permissions,
  settings,
  isOnline,
  effectiveOffline,
  geminiReady,
  isListening,
  isProcessing,
  isSpeaking,
  interimTranscript,
  voiceError,
  ttsWarning,
  wakeStatus,
  wakeError,
  lastEntry,
  voiceHistory,
  onStartListening,
  onStopListening,
  onToggleWakePhrase,
  onChangeSpeechLocale,
  onChangeBrainMode,
  onToggleAutoSpeak,
  onToggleContinuousVoice,
  onSpeakText,
  onStopSpeaking,
  onRunCommand,
  onRequestMicPermission,
  onRefreshPermissions,
  onDeleteHistoryItem,
  onClearHistory,
  onRequestAction,
  onOpenChat,
}: VoiceControlModuleProps) {
  const [historyQuery, setHistoryQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [customInput, setCustomInput] = useState('');

  const filteredHistory = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return voiceHistory;
    return voiceHistory.filter(
      (item) =>
        item.transcript.toLowerCase().includes(q) ||
        item.response.toLowerCase().includes(q)
    );
  }, [historyQuery, voiceHistory]);

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard may be unavailable in insecure contexts
    }
  };

  const micStateLabel = !capabilities.speechRecognition
    ? 'Speech recognition unavailable'
    : isListening
    ? 'Listening… speak now'
    : isProcessing
    ? effectiveOffline
      ? 'Running offline command…'
      : 'Thinking with Gemini…'
    : isSpeaking
    ? 'Speaking response…'
    : wakeStatus === 'listening'
    ? `Waiting for "${settings.wakePhrase}"`
    : effectiveOffline
    ? 'Ready (Offline Mode)'
    : 'Tap microphone to speak';

  const orbRingColor = isListening
    ? 'border-rose-400/70 dark:border-rose-400/65'
    : isSpeaking
    ? 'border-emerald-400/70 dark:border-emerald-400/60'
    : isProcessing
    ? 'border-violet-400/70'
    : 'border-amber-400/60';

  const micButtonClasses = !capabilities.speechRecognition
    ? 'from-slate-400 to-slate-500 dark:from-slate-700 dark:to-slate-800 cursor-not-allowed opacity-70'
    : isListening
    ? 'from-rose-500 via-fuchsia-500 to-violet-600 shadow-rose-500/40'
    : isSpeaking
    ? 'from-emerald-500 via-teal-500 to-violet-600 shadow-emerald-500/35'
    : isProcessing
    ? 'from-violet-500 via-indigo-500 to-purple-600 shadow-violet-500/35'
    : effectiveOffline
    ? 'from-amber-500 via-violet-600 to-indigo-700 shadow-amber-500/25'
    : 'from-violet-500 via-purple-600 to-indigo-700 shadow-violet-600/35 hover:brightness-110';

  return (
    <div className="h-full overflow-y-auto px-4 py-5 lg:px-8 lg:py-6">
      <div className="mx-auto max-w-5xl space-y-5">
        {/* Top Title + Online/Offline & Permission Bar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-indigo-950 dark:text-white">
              Smart Voice Control Center
            </h1>
            <p className="mt-1 text-sm text-indigo-700/80 dark:text-indigo-muted">
              Speak in বাংলা or English with live transcription, spoken AI replies, and offline local command support.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Online / Offline Status Pill */}
            <div
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium ${
                effectiveOffline
                  ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-400/35 dark:bg-amber-500/12 dark:text-amber-200'
                  : geminiReady
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-400/35 dark:bg-emerald-500/12 dark:text-emerald-200'
                  : 'border-indigo-200 bg-white text-indigo-700 dark:border-violet-300/20 dark:bg-[#0e1530] dark:text-indigo-muted'
              }`}
            >
              {effectiveOffline ? (
                <>
                  <WifiOff className="h-3.5 w-3.5" />
                  <span>{isOnline ? 'Offline Mode' : 'No Internet · Offline'}</span>
                </>
              ) : (
                <>
                  <Wifi className="h-3.5 w-3.5" />
                  <span>{geminiReady ? 'Online · Gemini' : 'Online · Local'}</span>
                </>
              )}
            </div>

            {/* Mic Permission Indicator */}
            <button
              type="button"
              onClick={onRefreshPermissions}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors ${
                permissions.microphone === 'granted'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-400/35 dark:bg-emerald-500/12 dark:text-emerald-200'
                  : permissions.microphone === 'denied'
                  ? 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-400/35 dark:bg-rose-950/40 dark:text-rose-200'
                  : 'border-indigo-200 bg-white text-indigo-700 dark:border-violet-300/20 dark:bg-[#0e1530] dark:text-indigo-muted'
              }`}
              title="Refresh microphone permission status"
            >
              {permissions.microphone === 'denied' ? (
                <MicOff className="h-3.5 w-3.5" />
              ) : (
                <Mic className="h-3.5 w-3.5" />
              )}
              <span className="capitalize">Mic: {permissions.microphone}</span>
              <RefreshCw className="h-3 w-3 opacity-70" />
            </button>
          </div>
        </div>

        {/* Browser Support & Permission Warnings */}
        {!capabilities.speechRecognition && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-300/80 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-100">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="space-y-1">
              <div className="font-semibold text-amber-950 dark:text-amber-50">
                Voice Recognition Unsupported in This Browser
              </div>
              <p className="leading-relaxed">
                This browser does not provide the Web Speech API (<code>SpeechRecognition</code>). Open NIHAN AI in <strong>Android Chrome</strong> or desktop Chrome/Edge for live microphone commands. You can still type or tap the quick commands below to test Offline Mode and Gemini replies.
              </p>
            </div>
          </div>
        )}

        {!capabilities.secureContext && (
          <div className="flex items-start gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-900 dark:border-rose-400/35 dark:bg-rose-950/35 dark:text-rose-100">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
            <div>
              <div className="font-semibold">HTTPS Required for Microphone Access</div>
              <p className="mt-0.5 leading-relaxed">
                Android Chrome blocks microphone permissions on insecure HTTP pages. Open this app via HTTPS or localhost.
              </p>
            </div>
          </div>
        )}

        {capabilities.speechRecognition &&
          (permissions.microphone === 'denied' || permissions.microphone === 'prompt') && (
            <div
              className={`flex flex-col gap-3 rounded-2xl border p-4 text-xs sm:flex-row sm:items-center sm:justify-between ${
                permissions.microphone === 'denied'
                  ? 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-400/35 dark:bg-rose-950/35 dark:text-rose-100'
                  : 'border-indigo-200 bg-indigo-50/70 text-indigo-900 dark:border-violet-300/20 dark:bg-[#0e1530] dark:text-[#d8e0f7]'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <ShieldAlert
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    permissions.microphone === 'denied'
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-violet-600 dark:text-violet-300'
                  }`}
                />
                <div>
                  <div className="font-semibold">
                    {permissions.microphone === 'denied'
                      ? 'Microphone Permission Blocked'
                      : 'Allow Microphone Access'}
                  </div>
                  <p className="mt-0.5 leading-relaxed opacity-90">
                    {permissions.microphone === 'denied'
                      ? 'On Android Chrome: tap the lock/tune icon in the address bar → Permissions → Microphone → Allow, then reload.'
                      : 'Tap "Request Mic Permission" to let Android Chrome prompt you before speaking.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onRequestMicPermission}
                className="flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-4 text-xs font-medium text-white hover:bg-violet-500"
              >
                <Mic className="h-3.5 w-3.5" />
                <span>Request Mic Permission</span>
              </button>
            </div>
          )}

        {/* Main Hero Voice Stage */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="rounded-3xl border border-indigo-200/80 bg-white p-6 shadow-sm dark:border-violet-300/15 dark:bg-[#0e1530] dark:shadow-none lg:col-span-6">
            {/* Brain mode & Speech Locale Row */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className="inline-flex rounded-xl border border-indigo-200 bg-indigo-50/70 p-0.5 text-[11px] font-medium dark:border-violet-300/15 dark:bg-[#090f24]"
                role="group"
                aria-label="AI Brain Mode"
              >
                {(['auto', 'online', 'offline'] as BrainMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onChangeBrainMode(mode)}
                    className={`min-h-[34px] rounded-lg px-2.5 capitalize transition-colors ${
                      settings.brainMode === mode
                        ? 'bg-violet-600 text-white'
                        : 'text-indigo-700 hover:text-indigo-950 dark:text-indigo-muted dark:hover:text-white'
                    }`}
                  >
                    {mode === 'auto' ? 'Hybrid' : mode}
                  </button>
                ))}
              </div>

              <select
                value={settings.speechLocale}
                onChange={(e) =>
                  onChangeSpeechLocale(e.target.value as AppSettings['speechLocale'])
                }
                aria-label="Voice recognition language"
                className="min-h-[36px] rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 text-xs font-medium text-indigo-950 focus:border-violet-500 focus:outline-none dark:border-violet-300/20 dark:bg-[#090f24] dark:text-white"
              >
                <option value="bn-BD">বাংলা (Bangladesh)</option>
                <option value="bn-IN">বাংলা (India)</option>
                <option value="en-US">English (US)</option>
                <option value="en-GB">English (UK)</option>
              </select>
            </div>

            {/* Large Animated Microphone Button */}
            <div className="my-7 flex flex-col items-center">
              <div className="relative flex h-44 w-44 items-center justify-center sm:h-48 sm:w-48">
                {/* Animated expanding rings when active */}
                {(isListening || isSpeaking || isProcessing) && (
                  <>
                    <span
                      className={`orb-active-ring absolute inset-2 rounded-full border-2 ${orbRingColor}`}
                      aria-hidden="true"
                    />
                    <span
                      className={`orb-active-ring-delay absolute inset-2 rounded-full border-2 ${orbRingColor}`}
                      aria-hidden="true"
                    />
                  </>
                )}

                {/* Subtle outer ring */}
                <span
                  className={`absolute inset-4 rounded-full border border-violet-300/40 dark:border-violet-400/25 ${
                    isProcessing ? 'orb-spin border-t-violet-500 border-r-indigo-400' : ''
                  }`}
                  aria-hidden="true"
                />

                <button
                  type="button"
                  disabled={!capabilities.speechRecognition || isProcessing}
                  onClick={isListening ? onStopListening : onStartListening}
                  aria-label={isListening ? 'Stop Listening' : 'Start Listening'}
                  className={`relative flex h-32 w-32 flex-col items-center justify-center rounded-full bg-gradient-to-br text-white shadow-xl transition-transform active:scale-95 sm:h-36 sm:w-36 ${micButtonClasses}`}
                >
                  {isProcessing ? (
                    <Loader2 className="h-12 w-12 animate-spin" />
                  ) : isListening ? (
                    <div className="flex items-center gap-1.5" aria-hidden="true">
                      {EQ_DELAYS.map((delay, idx) => (
                        <span
                          key={idx}
                          className="voice-eq-bar h-9 w-1.5 rounded-full bg-white"
                          style={{ animationDelay: `${delay}s` }}
                        />
                      ))}
                    </div>
                  ) : capabilities.speechRecognition ? (
                    <Mic className="h-12 w-12" />
                  ) : (
                    <MicOff className="h-12 w-12" />
                  )}
                </button>
              </div>

              <div
                className={`mt-2 text-sm font-semibold ${
                  isListening
                    ? 'text-rose-600 dark:text-rose-300'
                    : isSpeaking
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : isProcessing
                    ? 'text-violet-700 dark:text-violet-300'
                    : 'text-indigo-950 dark:text-white'
                }`}
                aria-live="polite"
              >
                {micStateLabel}
              </div>
              <p className="mt-0.5 text-center text-xs text-indigo-600/80 dark:text-indigo-muted">
                {effectiveOffline
                  ? 'Local commands active: time, date, math, timers & navigation'
                  : 'Connected to Gemini AI for full Bengali & English answers'}
              </p>
            </div>

            {/* Explicit Controls: Start Listening / Stop Listening / Voice Response */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <button
                type="button"
                disabled={!capabilities.speechRecognition || isListening || isProcessing}
                onClick={onStartListening}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-violet-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Mic className="h-4 w-4 shrink-0" />
                <span>Start Listening</span>
              </button>

              <button
                type="button"
                disabled={!isListening && !isSpeaking}
                onClick={() => {
                  if (isListening) onStopListening();
                  if (isSpeaking) onStopSpeaking();
                }}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 dark:border-rose-400/35 dark:bg-rose-950/35 dark:text-rose-200"
              >
                <Square className="h-3.5 w-3.5 shrink-0 fill-current" />
                <span>Stop Listening</span>
              </button>

              <button
                type="button"
                disabled={!capabilities.speechSynthesis}
                onClick={() => {
                  if (isSpeaking) {
                    onStopSpeaking();
                  } else if (lastEntry?.response) {
                    onSpeakText(lastEntry.response, lastEntry.id);
                  } else {
                    onToggleAutoSpeak(!settings.autoSpeakReplies);
                  }
                }}
                className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-3 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                  isSpeaking
                    ? 'border-emerald-400 bg-emerald-600 text-white hover:bg-emerald-500'
                    : 'border-indigo-200 bg-indigo-50/70 text-indigo-900 hover:bg-indigo-100 dark:border-violet-300/20 dark:bg-[#090f24] dark:text-violet-100 dark:hover:bg-violet-600/20'
                }`}
              >
                {isSpeaking ? (
                  <VolumeX className="h-4 w-4 shrink-0" />
                ) : (
                  <Volume2 className="h-4 w-4 shrink-0" />
                )}
                <span>{isSpeaking ? 'Stop Voice' : 'Voice Response'}</span>
              </button>
            </div>

            {/* Auto-Speak, Continuous Mic & Wake Phrase toggles */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-indigo-100 pt-3.5 text-xs dark:border-violet-300/10">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex min-h-[38px] cursor-pointer items-center gap-2 text-indigo-800 dark:text-[#d6def7]">
                  <input
                    type="checkbox"
                    checked={settings.autoSpeakReplies}
                    disabled={!capabilities.speechSynthesis}
                    onChange={(e) => onToggleAutoSpeak(e.target.checked)}
                    className="h-4 w-4 accent-violet-600"
                  />
                  <span>Auto-speak replies</span>
                </label>

                {onToggleContinuousVoice && (
                  <label className="flex min-h-[38px] cursor-pointer items-center gap-2 text-indigo-800 dark:text-[#d6def7]">
                    <input
                      type="checkbox"
                      checked={settings.continuousVoiceEnabled}
                      disabled={!capabilities.speechRecognition}
                      onChange={(e) => onToggleContinuousVoice(e.target.checked)}
                      className="h-4 w-4 accent-emerald-600"
                    />
                    <span>Continuous listening</span>
                  </label>
                )}
              </div>

              <button
                type="button"
                disabled={!capabilities.speechRecognition}
                onClick={onToggleWakePhrase}
                className={`flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors disabled:opacity-45 ${
                  wakeStatus === 'listening'
                    ? 'border-violet-400 bg-violet-100 text-violet-900 dark:border-violet-400/50 dark:bg-violet-600/25 dark:text-violet-100'
                    : 'border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50 dark:border-violet-300/20 dark:bg-[#090f24] dark:text-indigo-muted dark:hover:text-white'
                }`}
              >
                <Ear className="h-3.5 w-3.5" />
                <span>
                  {wakeStatus === 'listening'
                    ? `Wake ON ("${settings.wakePhrase}")`
                    : 'Enable Wake Phrase'}
                </span>
              </button>
            </div>

            {wakeError && (
              <p className="mt-2 text-xs text-rose-600 dark:text-rose-300">{wakeError}</p>
            )}
          </div>

          {/* Right Column: Live Transcript + Spoken AI Response + Quick Test Input */}
          <div className="flex flex-col gap-4 lg:col-span-6">
            {/* Voice Error Notice */}
            {voiceError && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-900 dark:border-rose-400/35 dark:bg-rose-950/35 dark:text-rose-100">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <span>{voiceError}</span>
              </div>
            )}

            {ttsWarning && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300/80 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-100">
                <VolumeX className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>{ttsWarning}</span>
              </div>
            )}

            {/* Live Recognized Speech Card */}
            <div className="rounded-2xl border border-indigo-200/80 bg-white p-4 shadow-sm dark:border-violet-300/15 dark:bg-[#0e1530] dark:shadow-none">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-300">
                  {isListening ? 'Live Recognized Speech' : 'Last Spoken Command'}
                </span>
                {(interimTranscript || lastEntry?.transcript) && (
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        isListening ? interimTranscript : lastEntry?.transcript || '',
                        'live'
                      )
                    }
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-indigo-600 hover:bg-indigo-100 dark:text-indigo-muted dark:hover:bg-white/10"
                  >
                    {copiedId === 'live' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              <div
                className={`mt-2 min-h-[60px] rounded-xl border p-3 text-sm ${
                  isListening
                    ? 'border-rose-300 bg-rose-50/60 text-indigo-950 dark:border-rose-400/35 dark:bg-rose-950/20 dark:text-white'
                    : 'border-indigo-100 bg-indigo-50/50 text-indigo-900 dark:border-violet-300/10 dark:bg-[#090f24] dark:text-[#e4e9ff]'
                } ${
                  detectBengali(interimTranscript || lastEntry?.transcript || '')
                    ? 'font-bengali'
                    : ''
                }`}
                aria-live="polite"
              >
                {isListening ? (
                  interimTranscript ? (
                    <>
                      <span>{interimTranscript}</span>
                      <span className="ml-1 inline-block h-4 w-0.5 animate-pulse bg-rose-500 align-middle" />
                    </>
                  ) : (
                    <span className="text-indigo-500 dark:text-indigo-muted">
                      Listening for বাংলা or English speech…
                    </span>
                  )
                ) : lastEntry ? (
                  lastEntry.transcript
                ) : (
                  <span className="text-indigo-500 dark:text-indigo-muted">
                    No command spoken yet. Tap Start Listening or use a quick command below.
                  </span>
                )}
              </div>

              {/* Manual Command Fallback Input (helpful on unsupported browsers or noisy rooms) */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmed = customInput.trim();
                  if (!trimmed || isProcessing) return;
                  onRunCommand(trimmed);
                  setCustomInput('');
                }}
                className="mt-3 flex gap-2"
              >
                <input
                  type="text"
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  placeholder="Type a voice command to test (English / বাংলা)…"
                  className="min-h-[42px] flex-1 rounded-xl border border-indigo-200 bg-indigo-50/40 px-3 text-xs text-indigo-950 placeholder:text-indigo-400 focus:border-violet-500 focus:outline-none dark:border-violet-300/20 dark:bg-[#090f24] dark:text-white dark:placeholder:text-indigo-muted/70"
                />
                <button
                  type="submit"
                  disabled={!customInput.trim() || isProcessing}
                  className="min-h-[42px] shrink-0 rounded-xl bg-violet-600 px-4 text-xs font-medium text-white hover:bg-violet-500 disabled:opacity-40"
                >
                  Run
                </button>
              </form>
            </div>

            {/* Spoken AI Response Card */}
            <div className="flex-1 rounded-2xl border border-indigo-200/80 bg-white p-4 shadow-sm dark:border-violet-300/15 dark:bg-[#0e1530] dark:shadow-none">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-muted">
                    AI Voice Response
                  </span>
                  {lastEntry && (
                    <span
                      className={`text-[11px] font-medium ${
                        lastEntry.mode === 'gemini'
                          ? 'text-violet-700 dark:text-violet-300'
                          : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {lastEntry.mode === 'gemini' ? 'Gemini · Online' : 'Local · Offline'}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {lastEntry && capabilities.speechSynthesis && (
                    <button
                      type="button"
                      onClick={() =>
                        isSpeaking
                          ? onStopSpeaking()
                          : onSpeakText(lastEntry.response, lastEntry.id)
                      }
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 text-[11px] font-medium text-indigo-800 hover:bg-indigo-100 dark:border-violet-300/20 dark:bg-[#090f24] dark:text-violet-200"
                    >
                      {isSpeaking ? (
                        <>
                          <VolumeX className="h-3.5 w-3.5" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5" />
                          <span>Speak</span>
                        </>
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onOpenChat}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-violet-700 hover:bg-violet-50 dark:text-violet-300 dark:hover:bg-violet-600/15"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span>Chat</span>
                  </button>
                </div>
              </div>

              <div className="mt-3 text-sm leading-relaxed text-indigo-950 dark:text-[#edf2ff]">
                {isProcessing ? (
                  <div className="flex items-center gap-2 py-4 text-xs text-violet-700 dark:text-violet-300">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>
                      {effectiveOffline
                        ? 'Processing local command…'
                        : 'Generating response from Gemini…'}
                    </span>
                  </div>
                ) : lastEntry ? (
                  <>
                    <MessageContent content={lastEntry.response} />
                    {lastEntry.suggestedAction && (
                      <button
                        type="button"
                        onClick={() => onRequestAction(lastEntry.suggestedAction!)}
                        className="mt-3 inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-violet-400/50 bg-violet-600/10 px-3.5 text-xs font-semibold text-violet-800 hover:bg-violet-600 hover:text-white dark:bg-violet-600/20 dark:text-violet-100"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        <span>Review & Confirm: {lastEntry.suggestedAction.label}</span>
                      </button>
                    )}
                  </>
                ) : (
                  <p className="py-3 text-xs text-indigo-600/80 dark:text-indigo-muted">
                    NIHAN AI replies appear here and can be read aloud automatically using browser Text-to-Speech.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Quick Offline & Online Voice Commands */}
        <div className="space-y-2.5">
          <h2 className="text-sm font-semibold text-indigo-950 dark:text-white">
            Quick Voice Commands (Tap to Run)
          </h2>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[...QUICK_OFFLINE_COMMANDS, ...QUICK_GEMINI_COMMANDS].map((cmd) => (
              <button
                key={cmd.label}
                type="button"
                disabled={isProcessing}
                onClick={() => onRunCommand(cmd.text)}
                className="flex min-h-[60px] flex-col items-start justify-between rounded-2xl border border-indigo-200/80 bg-white p-3 text-left transition-colors hover:border-violet-400 hover:bg-violet-50/60 disabled:opacity-45 dark:border-violet-300/15 dark:bg-[#0e1530] dark:hover:border-violet-400/40 dark:hover:bg-[#131d42]"
              >
                <span className="text-[11px] font-medium text-violet-700 dark:text-violet-300">
                  {cmd.tag}
                </span>
                <span
                  className={`mt-1 text-xs font-medium text-indigo-950 dark:text-white ${
                    detectBengali(cmd.label) ? 'font-bengali' : ''
                  }`}
                >
                  {cmd.label}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Voice Command History */}
        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-violet-600 dark:text-violet-300" />
              <h2 className="text-sm font-semibold text-indigo-950 dark:text-white">
                Voice Command History ({voiceHistory.length})
              </h2>
            </div>

            <div className="flex items-center gap-2">
              {voiceHistory.length > 0 && (
                <>
                  <div className="relative flex-1 sm:w-56">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-indigo-400 dark:text-indigo-muted" />
                    <input
                      type="search"
                      value={historyQuery}
                      onChange={(e) => setHistoryQuery(e.target.value)}
                      placeholder="Filter voice history…"
                      className="min-h-[36px] w-full rounded-xl border border-indigo-200 bg-white pl-8 pr-2.5 text-xs text-indigo-950 placeholder:text-indigo-400 focus:border-violet-500 focus:outline-none dark:border-violet-300/18 dark:bg-[#0e1530] dark:text-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={onClearHistory}
                    className="min-h-[36px] shrink-0 rounded-xl border border-rose-300 bg-rose-50 px-3 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-400/25 dark:bg-transparent dark:text-rose-200 dark:hover:bg-rose-500/10"
                  >
                    Clear
                  </button>
                </>
              )}
            </div>
          </div>

          {filteredHistory.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-indigo-200/80 bg-white px-6 py-10 text-center dark:border-violet-300/15 dark:bg-[#0d142c]">
              <Mic className="h-7 w-7 text-violet-500/60 dark:text-violet-300/60" />
              <p className="mt-2.5 text-sm font-medium text-indigo-950 dark:text-white">
                {historyQuery ? 'No matching voice commands' : 'No voice command history yet'}
              </p>
              <p className="mt-1 max-w-sm text-xs text-indigo-600/80 dark:text-indigo-muted">
                Commands spoken here or in the Assistant Chat are saved locally on your device.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-indigo-100 overflow-hidden rounded-2xl border border-indigo-200/80 bg-white shadow-sm dark:divide-violet-300/10 dark:border-violet-300/15 dark:bg-[#0e1530] dark:shadow-none">
              {filteredHistory.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-2.5 px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span
                        className={`font-semibold ${
                          item.mode === 'gemini'
                            ? 'text-violet-700 dark:text-violet-300'
                            : 'text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {item.mode === 'gemini' ? 'Gemini' : 'Offline'}
                      </span>
                      <span className="text-indigo-500 dark:text-indigo-muted">
                        {item.language === 'bn' ? 'বাংলা' : 'EN'}
                      </span>
                      <span className="tabular-nums text-indigo-500 dark:text-indigo-muted/80">
                        {new Date(item.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <div
                      className={`mt-1 text-sm font-medium text-indigo-950 dark:text-white ${
                        detectBengali(item.transcript) ? 'font-bengali' : ''
                      }`}
                    >
                      “{item.transcript}”
                    </div>
                    <p
                      className={`mt-0.5 line-clamp-2 text-xs text-indigo-700/80 dark:text-indigo-muted ${
                        detectBengali(item.response) ? 'font-bengali' : ''
                      }`}
                    >
                      {item.response.replace(/\*\*/g, '').replace(/###?\s*/g, '')}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {capabilities.speechSynthesis && (
                      <button
                        type="button"
                        onClick={() => onSpeakText(item.response, item.id)}
                        aria-label="Play spoken response"
                        className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-indigo-200 text-indigo-700 hover:bg-indigo-50 dark:border-violet-300/18 dark:text-violet-200 dark:hover:bg-violet-600/20"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={() => onRunCommand(item.transcript)}
                      aria-label="Run command again"
                      className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-indigo-200 text-indigo-700 hover:bg-indigo-50 disabled:opacity-40 dark:border-violet-300/18 dark:text-violet-200 dark:hover:bg-violet-600/20"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteHistoryItem(item.id)}
                      aria-label="Delete voice command entry"
                      className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl text-indigo-500 hover:bg-rose-50 hover:text-rose-700 dark:text-indigo-muted dark:hover:bg-rose-500/15 dark:hover:text-rose-200"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
