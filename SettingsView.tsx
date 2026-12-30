import { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Camera,
  CheckCircle2,
  Mic,
  Moon,
  RefreshCw,
  Sun,
  Trash2,
  Volume2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  AppSettings,
  BrowserCapabilities,
  BrowserPermissions,
  PermissionStateLabel,
  ServerHealth,
} from '../types';
import { hasBengaliVoice } from '../lib/speech';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  settings: AppSettings;
  capabilities: BrowserCapabilities;
  permissions: BrowserPermissions;
  health: ServerHealth;
  voices: SpeechSynthesisVoice[];
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onRefreshStatus: () => void;
  onTestVoice: (sampleText: string) => void;
  onClearAllHistory: () => void;
}

function PermissionText({ state }: { state: PermissionStateLabel }) {
  if (state === 'granted')
    return <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300">Granted</span>;
  if (state === 'denied')
    return <span className="text-xs font-medium text-rose-700 dark:text-rose-300">Denied</span>;
  if (state === 'unsupported')
    return <span className="text-xs font-medium text-amber-700 dark:text-amber-300">Unsupported</span>;
  if (state === 'prompt')
    return <span className="text-xs font-medium text-violet-700 dark:text-violet-200">Ask when used</span>;
  return <span className="text-xs font-medium text-[#4E567A] dark:text-indigo-muted">Unknown</span>;
}

export function SettingsView({
  settings,
  capabilities,
  permissions,
  health,
  voices,
  onUpdateSettings,
  onRefreshStatus,
  onTestVoice,
  onClearAllHistory,
}: SettingsViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const bnVoiceAvailable = hasBengaliVoice(voices);

  const capabilityRows = [
    { name: 'Gemini Server Chat', supported: health.online && health.geminiConfigured, note: health.geminiConfigured ? `Model: ${health.model}` : 'GEMINI_API_KEY missing in Secrets' },
    { name: 'Offline Local Mode', supported: true, note: 'Time, date, math, timers, navigation & phrasebook' },
    { name: 'Voice Input (SpeechRecognition)', supported: capabilities.speechRecognition, note: capabilities.speechRecognition ? 'Supported (Chromium / Android Chrome)' : 'Unavailable in this browser' },
    { name: 'Text-to-Speech (English)', supported: capabilities.speechSynthesis && voices.some((v) => v.lang.toLowerCase().startsWith('en')), note: `${voices.length} device voice(s) detected` },
    { name: 'Text-to-Speech (Bengali বাংলা)', supported: bnVoiceAvailable, note: bnVoiceAvailable ? 'Bengali voice pack installed' : 'No Bengali voice installed on this device' },
    { name: 'Wake Phrase Listener', supported: capabilities.speechRecognition, note: 'Active tab only — no background OS wake' },
    { name: 'Camera Tracking (Face / Hand)', supported: capabilities.mediaDevices && capabilities.secureContext, note: capabilities.webgl ? 'WebGL acceleration available' : 'CPU fallback mode' },
    { name: 'Eye Gaze Estimation', supported: capabilities.mediaDevices && capabilities.secureContext, note: 'Camera iris estimate (not IR hardware)' },
    { name: 'Notifications API', supported: capabilities.notifications, note: permissions.notifications },
    { name: 'Device Vibration', supported: capabilities.vibrate, note: capabilities.vibrate ? 'Android Chrome supported' : 'Desktop / iOS unsupported' },
    { name: 'Screen Wake Lock', supported: capabilities.wakeLock, note: 'Keeps display awake during sessions' },
    { name: 'Native Share Sheet', supported: capabilities.share, note: 'Web Share API' },
    { name: 'Battery Status API', supported: capabilities.battery, note: 'Chromium-only API' },
  ];

  return (
    <div className="h-full overflow-y-auto px-4 py-5 lg:px-8 lg:py-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#11162C] dark:text-white">
              Settings
            </h1>
            <p className="mt-1 text-sm text-[#4E567A] dark:text-indigo-muted">
              Appearance, Hybrid AI Mode, PWA install, hardware permissions, and bilingual voice options.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={onRefreshStatus}
              className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-violet-300/25 bg-white px-3.5 text-xs font-medium text-violet-800 hover:bg-violet-50 dark:border-violet-300/20 dark:bg-[#0e1530] dark:text-violet-100 dark:hover:bg-violet-500/15"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Appearance & Hybrid AI Mode */}
        <section className="rounded-2xl border border-violet-300/20 bg-white p-5 space-y-4 dark:border-violet-300/15 dark:bg-[#0e1530]">
          <h2 className="text-sm font-semibold text-[#11162C] dark:text-white">
            Appearance & Hybrid AI Mode
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="text-xs font-medium text-[#4E567A] dark:text-indigo-muted">Theme</div>
              <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-xl bg-violet-100/80 p-1 dark:bg-[#080d1f]">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ theme: 'dark' })}
                  className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors ${
                    settings.theme === 'dark'
                      ? 'bg-violet-600 text-white'
                      : 'text-[#4E567A] hover:text-[#11162C] dark:text-indigo-muted dark:hover:text-white'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                  <span>Dark</span>
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ theme: 'light' })}
                  className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors ${
                    settings.theme === 'light'
                      ? 'bg-violet-600 text-white'
                      : 'text-[#4E567A] hover:text-[#11162C] dark:text-indigo-muted dark:hover:text-white'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" />
                  <span>Light</span>
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="brain-mode" className="block text-xs font-medium text-[#4E567A] dark:text-indigo-muted">
                AI Processing Mode
              </label>
              <select
                id="brain-mode"
                value={settings.brainMode}
                onChange={(e) =>
                  onUpdateSettings({ brainMode: e.target.value as AppSettings['brainMode'] })
                }
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-violet-300/25 bg-[#f8f7ff] px-3 text-sm text-[#11162C] focus:border-violet-500 focus:outline-none dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
              >
                <option value="auto">Hybrid Auto (Online Gemini, Offline fallback)</option>
                <option value="online">Online Only (Gemini AI)</option>
                <option value="offline">Offline Only (Local commands)</option>
              </select>
            </div>
          </div>
        </section>

        {/* Connection & Permissions */}
        <section className="rounded-2xl border border-violet-300/20 bg-white p-5 dark:border-violet-300/15 dark:bg-[#0e1530]">
          <h2 className="text-sm font-semibold text-[#11162C] dark:text-white">
            Connection & Permissions
          </h2>

          <div className="mt-4 divide-y divide-violet-300/15 dark:divide-violet-300/10">
            <div className="flex items-center justify-between gap-3 py-3">
              <div className="flex items-center gap-3">
                {health.online && health.geminiConfigured ? (
                  <Wifi className="h-4 w-4 text-emerald-500" />
                ) : (
                  <WifiOff className="h-4 w-4 text-rose-500" />
                )}
                <div>
                  <div className="text-sm font-medium text-[#11162C] dark:text-white">
                    Gemini Backend Connection
                  </div>
                  <div className="text-xs text-[#4E567A] dark:text-indigo-muted">
                    {!health.checked
                      ? 'Checking...'
                      : !health.online
                      ? 'Offline or unreachable'
                      : health.geminiConfigured
                      ? `Connected · ${health.model}`
                      : 'Online · GEMINI_API_KEY not configured in Settings > Secrets'}
                  </div>
                </div>
              </div>
              <span
                className={`text-xs font-medium ${
                  health.online && health.geminiConfigured
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-amber-700 dark:text-amber-300'
                }`}
              >
                {health.online && health.geminiConfigured ? 'Ready' : 'Action needed'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 py-3">
              <div className="flex items-center gap-3">
                <Mic className="h-4 w-4 text-violet-600 dark:text-violet-300" />
                <div>
                  <div className="text-sm font-medium text-[#11162C] dark:text-white">Microphone</div>
                  <div className="text-xs text-[#4E567A] dark:text-indigo-muted">Used for voice input and optional wake phrase</div>
                </div>
              </div>
              <PermissionText state={permissions.microphone} />
            </div>

            <div className="flex items-center justify-between gap-3 py-3">
              <div className="flex items-center gap-3">
                <Camera className="h-4 w-4 text-violet-600 dark:text-violet-300" />
                <div>
                  <div className="text-sm font-medium text-[#11162C] dark:text-white">Camera</div>
                  <div className="text-xs text-[#4E567A] dark:text-indigo-muted">Requested explicitly when starting Human Control</div>
                </div>
              </div>
              <PermissionText state={permissions.camera} />
            </div>

            <div className="flex items-center justify-between gap-3 py-3">
              <div className="flex items-center gap-3">
                <Bell className="h-4 w-4 text-violet-600 dark:text-violet-300" />
                <div>
                  <div className="text-sm font-medium text-[#11162C] dark:text-white">Notifications</div>
                  <div className="text-xs text-[#4E567A] dark:text-indigo-muted">Used for timers and confirmed alerts</div>
                </div>
              </div>
              <PermissionText state={permissions.notifications} />
            </div>
          </div>

          {(permissions.microphone === 'denied' || permissions.camera === 'denied') && (
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-400/35 bg-rose-50 p-3 text-xs text-rose-800 dark:bg-rose-500/10 dark:text-rose-100">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
              <span>
                One or more permissions were blocked. Open the lock/site-settings icon in your browser address bar to reset Microphone or Camera permissions, then tap Refresh.
              </span>
            </div>
          )}
        </section>

        {/* Language & Speech Settings */}
        <section className="rounded-2xl border border-violet-300/20 bg-white p-5 space-y-5 dark:border-violet-300/15 dark:bg-[#0e1530]">
          <h2 className="text-sm font-semibold text-[#11162C] dark:text-white">Language & Voice</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="resp-lang" className="block text-xs font-medium text-[#4E567A] dark:text-indigo-muted">
                AI Response Language
              </label>
              <select
                id="resp-lang"
                value={settings.responseLanguage}
                onChange={(e) =>
                  onUpdateSettings({
                    responseLanguage: e.target.value as AppSettings['responseLanguage'],
                  })
                }
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-violet-300/25 bg-[#f8f7ff] px-3 text-sm text-[#11162C] focus:border-violet-500 focus:outline-none dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
              >
                <option value="auto">Auto-detect (Bengali / English)</option>
                <option value="bn">Bengali (বাংলা)</option>
                <option value="en">English</option>
              </select>
            </div>

            <div>
              <label htmlFor="speech-locale" className="block text-xs font-medium text-[#4E567A] dark:text-indigo-muted">
                Voice Input Recognition Language
              </label>
              <select
                id="speech-locale"
                value={settings.speechLocale}
                onChange={(e) =>
                  onUpdateSettings({
                    speechLocale: e.target.value as AppSettings['speechLocale'],
                  })
                }
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-violet-300/25 bg-[#f8f7ff] px-3 text-sm text-[#11162C] focus:border-violet-500 focus:outline-none dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
              >
                <option value="bn-BD">বাংলা (Bangladesh — bn-BD)</option>
                <option value="bn-IN">বাংলা (India — bn-IN)</option>
                <option value="en-US">English (US — en-US)</option>
                <option value="en-GB">English (UK — en-GB)</option>
              </select>
            </div>
          </div>

          <div className="border-t border-violet-300/15 pt-4 space-y-4 dark:border-violet-300/10">
            <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-[#11162C] dark:text-white">Auto-speak AI replies</div>
                <div className="text-xs text-[#4E567A] dark:text-indigo-muted">
                  Automatically read completed responses aloud via browser text-to-speech.
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.autoSpeakReplies}
                disabled={!capabilities.speechSynthesis}
                onChange={(e) => onUpdateSettings({ autoSpeakReplies: e.target.checked })}
                className="h-5 w-5 accent-violet-500"
              />
            </label>

            <div>
              <label htmlFor="tts-voice" className="block text-xs font-medium text-[#4E567A] dark:text-indigo-muted">
                Preferred Text-to-Speech Voice
              </label>
              <select
                id="tts-voice"
                value={settings.ttsVoiceURI}
                onChange={(e) => onUpdateSettings({ ttsVoiceURI: e.target.value })}
                disabled={!capabilities.speechSynthesis}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-violet-300/25 bg-[#f8f7ff] px-3 text-sm text-[#11162C] focus:border-violet-500 focus:outline-none disabled:opacity-50 dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
              >
                <option value="">Automatic (match Bengali or English text)</option>
                {voices.map((v, idx) => (
                  <option key={`${v.voiceURI}-${v.lang}-${v.name}-${idx}`} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="flex justify-between text-xs text-[#4E567A] dark:text-indigo-muted">
                  <span>Speech Rate</span>
                  <span className="font-mono text-[#11162C] dark:text-white tabular-nums">{settings.ttsRate.toFixed(1)}×</span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={1.6}
                  step={0.1}
                  value={settings.ttsRate}
                  onChange={(e) => onUpdateSettings({ ttsRate: Number(e.target.value) })}
                  className="mt-2 w-full accent-violet-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-[#4E567A] dark:text-indigo-muted">
                  <span>Speech Pitch</span>
                  <span className="font-mono text-[#11162C] dark:text-white tabular-nums">{settings.ttsPitch.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min={0.7}
                  max={1.4}
                  step={0.1}
                  value={settings.ttsPitch}
                  onChange={(e) => onUpdateSettings({ ttsPitch: Number(e.target.value) })}
                  className="mt-2 w-full accent-violet-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!capabilities.speechSynthesis}
                onClick={() => onTestVoice('Hello, NIHAN AI voice output is ready.')}
                className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-violet-300/25 bg-violet-50 px-3.5 text-xs font-medium text-violet-800 hover:bg-violet-100 disabled:opacity-40 dark:border-violet-300/20 dark:bg-[#141c3c] dark:text-violet-100 dark:hover:bg-violet-500/20"
              >
                <Volume2 className="h-4 w-4" />
                <span>Test English Voice</span>
              </button>
              <button
                type="button"
                disabled={!capabilities.speechSynthesis}
                onClick={() => onTestVoice('হ্যালো, আমি নিহান এআই। বাংলা ভয়েস পরীক্ষা সফল হয়েছে।')}
                className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-violet-300/25 bg-violet-50 px-3.5 text-xs font-medium text-violet-800 hover:bg-violet-100 disabled:opacity-40 dark:border-violet-300/20 dark:bg-[#141c3c] dark:text-violet-100 dark:hover:bg-violet-500/20"
              >
                <Volume2 className="h-4 w-4" />
                <span className="font-bengali">বাংলা ভয়েস পরীক্ষা</span>
              </button>
            </div>
          </div>
        </section>

        {/* Wake Phrase */}
        <section className="rounded-2xl border border-violet-300/20 bg-white p-5 space-y-4 dark:border-violet-300/15 dark:bg-[#0e1530]">
          <h2 className="text-sm font-semibold text-[#11162C] dark:text-white">Wake-Up Phrase</h2>

          <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-[#11162C] dark:text-white">Enable Wake Phrase Listener</div>
              <div className="text-xs text-[#4E567A] dark:text-indigo-muted">
                {capabilities.speechRecognition
                  ? 'Listens only while this browser tab stays open and active.'
                  : 'Not supported in this browser (requires Chrome / Android Chrome).'}
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.wakePhraseEnabled}
              disabled={!capabilities.speechRecognition}
              onChange={(e) => onUpdateSettings({ wakePhraseEnabled: e.target.checked })}
              className="h-5 w-5 accent-violet-500"
            />
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="wake-phrase" className="block text-xs font-medium text-[#4E567A] dark:text-indigo-muted">
                Wake Phrase
              </label>
              <input
                id="wake-phrase"
                type="text"
                value={settings.wakePhrase}
                onChange={(e) => onUpdateSettings({ wakePhrase: e.target.value })}
                placeholder="hey nihan"
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-violet-300/25 bg-[#f8f7ff] px-3 text-sm text-[#11162C] focus:border-violet-500 focus:outline-none dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="wake-locale" className="block text-xs font-medium text-[#4E567A] dark:text-indigo-muted">
                Wake Detection Language
              </label>
              <select
                id="wake-locale"
                value={settings.wakePhraseLocale}
                onChange={(e) =>
                  onUpdateSettings({
                    wakePhraseLocale: e.target.value as AppSettings['wakePhraseLocale'],
                  })
                }
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-violet-300/25 bg-[#f8f7ff] px-3 text-sm text-[#11162C] focus:border-violet-500 focus:outline-none dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
              >
                <option value="en-US">English (en-US)</option>
                <option value="bn-BD">বাংলা (bn-BD)</option>
                <option value="bn-IN">বাংলা (bn-IN)</option>
              </select>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-[#4E567A] dark:text-indigo-muted">
            Note: Web browsers cannot listen in the background or when the phone screen is locked. Continuous wake detection uses standard browser SpeechRecognition and automatically pauses while you dictate or while NIHAN AI speaks.
          </p>
        </section>

        {/* Browser Capability Matrix */}
        <section className="rounded-2xl border border-violet-300/20 bg-white p-5 dark:border-violet-300/15 dark:bg-[#0e1530]">
          <h2 className="text-sm font-semibold text-[#11162C] dark:text-white">Browser Capability Status</h2>
          <p className="mt-1 text-xs text-[#4E567A] dark:text-indigo-muted">
            Detected live for your current browser environment{capabilities.isAndroidChrome ? ' (Android Chrome)' : ''}.
          </p>

          <div className="mt-4 divide-y divide-violet-300/15 dark:divide-violet-300/10">
            {capabilityRows.map((row) => (
              <div key={row.name} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <div className="text-[#11162C] dark:text-[#e7ecff]">{row.name}</div>
                  <div className="text-[11px] text-[#4E567A] dark:text-indigo-muted">{row.note}</div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5 text-xs font-medium">
                  {row.supported ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                      <span className="text-emerald-700 dark:text-emerald-300">Supported</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                      <span className="text-amber-700 dark:text-amber-200">Limited / No</span>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Local Storage Data */}
        <section className="rounded-2xl border border-violet-300/20 bg-white p-5 dark:border-violet-300/15 dark:bg-[#0e1530]">
          <h2 className="text-sm font-semibold text-[#11162C] dark:text-white">Local Data</h2>
          <p className="mt-1 text-xs text-[#4E567A] dark:text-indigo-muted">
            Conversation history and settings are saved locally in this browser for offline access.
          </p>

          <div className="mt-4">
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="flex min-h-[42px] items-center gap-2 rounded-xl border border-rose-400/35 bg-rose-50 px-4 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:bg-rose-500/10 dark:text-rose-200 dark:hover:bg-rose-500/20"
              >
                <Trash2 className="h-4 w-4" />
                <span>Clear All Conversation History</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-rose-700 dark:text-rose-200">Delete all saved conversations permanently?</span>
                <button
                  type="button"
                  onClick={() => {
                    onClearAllHistory();
                    setConfirmClear(false);
                  }}
                  className="min-h-[38px] rounded-lg bg-rose-600 px-3 text-xs font-medium text-white hover:bg-rose-500"
                >
                  Yes, Delete All
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="min-h-[38px] rounded-lg border border-violet-300/25 px-3 text-xs text-[#4E567A] dark:text-indigo-muted"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
