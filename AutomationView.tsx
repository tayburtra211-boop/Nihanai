import { useEffect, useState } from 'react';
import {
  BatteryCharging,
  Bell,
  Clipboard,
  Download,
  ExternalLink,
  Maximize2,
  Share2,
  ShieldAlert,
  Smartphone,
  Sun,
  Timer,
  X,
} from 'lucide-react';
import type { ActiveTimer, BrowserCapabilities, SuggestedAction } from '../types';

interface AutomationViewProps {
  capabilities: BrowserCapabilities;
  wakeLockActive: boolean;
  timers: ActiveTimer[];
  onCancelTimer: (id: string) => void;
  onRequestAction: (action: SuggestedAction) => void;
}

export function AutomationView({
  capabilities,
  wakeLockActive,
  timers,
  onCancelTimer,
  onRequestAction,
}: AutomationViewProps) {
  const [now, setNow] = useState(Date.now());
  const [customNote, setCustomNote] = useState('');
  const [customUrl, setCustomUrl] = useState('https://');

  useEffect(() => {
    if (timers.length === 0) return;
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [timers.length]);

  const actions: Array<{
    id: string;
    title: string;
    description: string;
    supported: boolean;
    supportNote: string;
    icon: React.ComponentType<{ className?: string }>;
    action: SuggestedAction;
  }> = [
    {
      id: 'notify',
      title: 'Send Notification',
      description: 'Requests Notification permission and displays a real browser alert.',
      supported: capabilities.notifications,
      supportNote: capabilities.notifications ? 'Supported' : 'Not supported',
      icon: Bell,
      action: {
        type: 'notify',
        label: 'Send Browser Notification',
        description: 'Display a test notification from NIHAN AI.',
        payload: {
          title: 'NIHAN AI',
          body: customNote.trim() || 'Notification permission is working.',
        },
      },
    },
    {
      id: 'timer',
      title: '5-Minute Focus Timer',
      description: 'Starts a countdown with a chime sound and optional notification when complete.',
      supported: true,
      supportNote: 'Supported',
      icon: Timer,
      action: {
        type: 'timer',
        label: 'Start 5-Minute Focus Timer',
        description: 'Run a 300-second countdown timer inside NIHAN AI.',
        payload: { seconds: 300, title: 'Focus Timer' },
      },
    },
    {
      id: 'wakelock',
      title: wakeLockActive ? 'Release Screen Wake Lock' : 'Keep Screen Awake',
      description: 'Prevents the phone screen from dimming while using voice or vision tracking.',
      supported: capabilities.wakeLock,
      supportNote: capabilities.wakeLock ? 'Supported' : 'Not supported',
      icon: Sun,
      action: {
        type: 'wakelock',
        label: wakeLockActive ? 'Release Screen Wake Lock' : 'Keep Screen Awake',
        description: wakeLockActive
          ? 'Allow your screen to sleep normally again.'
          : 'Request Screen Wake Lock so the display stays on while this tab is visible.',
      },
    },
    {
      id: 'fullscreen',
      title: 'Toggle Fullscreen',
      description: 'Switch the NIHAN AI workspace into or out of fullscreen mode.',
      supported: capabilities.fullscreen,
      supportNote: capabilities.fullscreen ? 'Supported' : 'Not supported',
      icon: Maximize2,
      action: {
        type: 'fullscreen',
        label: 'Toggle Fullscreen Mode',
        description: 'Enter or exit browser fullscreen mode.',
      },
    },
    {
      id: 'vibrate',
      title: 'Haptic Vibration Pulse',
      description: 'Triggers a short vibration pattern on compatible Android devices.',
      supported: capabilities.vibrate,
      supportNote: capabilities.vibrate
        ? 'Supported (Android)'
        : 'Not supported on this device/browser',
      icon: Smartphone,
      action: {
        type: 'vibrate',
        label: 'Vibrate Device',
        description: 'Send a short confirmation haptic pulse (120ms, pause, 80ms).',
      },
    },
    {
      id: 'share',
      title: 'Native Share Sheet',
      description: 'Opens the Android/OS share sheet with your note text.',
      supported: capabilities.share,
      supportNote: capabilities.share ? 'Supported' : 'Not supported in this browser',
      icon: Share2,
      action: {
        type: 'share',
        label: 'Share via Device Sheet',
        description: 'Open your browser or device share menu.',
        payload: {
          text: customNote.trim() || 'Shared from NIHAN AI – AI Human Control System.',
        },
      },
    },
    {
      id: 'clipboard',
      title: 'Copy Note to Clipboard',
      description: 'Copies your text note safely into the device clipboard.',
      supported: capabilities.clipboard,
      supportNote: capabilities.clipboard ? 'Supported' : 'Not supported',
      icon: Clipboard,
      action: {
        type: 'copy',
        label: 'Copy Text to Clipboard',
        description: 'Copy the text below to your clipboard.',
        payload: {
          text: customNote.trim() || 'NIHAN AI note',
        },
      },
    },
    {
      id: 'battery',
      title: 'Read Battery Status',
      description: 'Reads battery percentage and charging state on supported Chromium browsers.',
      supported: capabilities.battery,
      supportNote: capabilities.battery ? 'Supported (Chromium)' : 'Not supported in this browser',
      icon: BatteryCharging,
      action: {
        type: 'battery',
        label: 'Check Device Battery',
        description: 'Read current battery level and charging status from the browser API.',
      },
    },
    {
      id: 'download',
      title: 'Export Session Notes',
      description: 'Downloads your saved conversation history as a Markdown file.',
      supported: true,
      supportNote: 'Supported',
      icon: Download,
      action: {
        type: 'download_notes',
        label: 'Download Conversation Notes',
        description: 'Save all local conversations as a .md file.',
      },
    },
  ];

  const validUrl = /^https:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(customUrl.trim());

  return (
    <div className="h-full overflow-y-auto px-4 py-5 lg:px-8 lg:py-6">
      <div className="mx-auto max-w-5xl space-y-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-indigo-950 dark:text-white">
            Device Automation
          </h1>
          <p className="mt-1 text-sm text-indigo-700/80 dark:text-indigo-muted">
            Permission-based, user-confirmed browser actions only. Every action opens a confirmation dialog before running.
          </p>
        </div>

        {/* Active timers */}
        {timers.length > 0 && (
          <div className="space-y-2">
            <h2 className="text-sm font-semibold text-indigo-950 dark:text-white">Active Timers</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {timers.map((t) => {
                const remainSec = Math.max(0, Math.ceil((t.endsAt - now) / 1000));
                const mm = String(Math.floor(remainSec / 60)).padStart(2, '0');
                const ss = String(remainSec % 60).padStart(2, '0');
                return (
                  <div
                    key={t.id}
                    className="flex items-center justify-between rounded-2xl border border-violet-300 bg-violet-50 px-4 py-3 dark:border-violet-400/35 dark:bg-[#121a3b]"
                  >
                    <div>
                      <div className="text-xs font-medium text-violet-700 dark:text-violet-200">
                        {t.label}
                      </div>
                      <div className="font-mono text-2xl font-semibold tabular-nums text-indigo-950 dark:text-white">
                        {mm}:{ss}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onCancelTimer(t.id)}
                      aria-label={`Cancel ${t.label}`}
                      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-indigo-600 hover:bg-rose-50 hover:text-rose-700 dark:text-indigo-muted dark:hover:bg-rose-500/15 dark:hover:text-rose-200"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Optional text / URL inputs for confirmed actions */}
        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-indigo-200/80 bg-white p-4 shadow-sm dark:border-violet-300/15 dark:bg-[#0e1530] dark:shadow-none sm:grid-cols-2">
          <div>
            <label
              htmlFor="auto-note"
              className="block text-xs font-medium text-indigo-700/85 dark:text-indigo-muted"
            >
              Note text (for Notification, Copy, or Share)
            </label>
            <input
              id="auto-note"
              type="text"
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="Write a message in English or বাংলা..."
              className="mt-1.5 min-h-[42px] w-full rounded-xl border border-indigo-200 bg-indigo-50/50 px-3 text-sm text-indigo-950 placeholder:text-indigo-400 focus:border-violet-500 focus:outline-none dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white dark:placeholder:text-indigo-muted/70 dark:focus:border-violet-400/55"
            />
          </div>

          <div>
            <label
              htmlFor="auto-url"
              className="block text-xs font-medium text-indigo-700/85 dark:text-indigo-muted"
            >
              Open HTTPS link (user-confirmed)
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="auto-url"
                type="url"
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                placeholder="https://example.com"
                className="min-h-[42px] flex-1 rounded-xl border border-indigo-200 bg-indigo-50/50 px-3 font-mono text-xs text-indigo-950 placeholder:text-indigo-400 focus:border-violet-500 focus:outline-none dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white dark:placeholder:text-indigo-muted/70 dark:focus:border-violet-400/55"
              />
              <button
                type="button"
                disabled={!validUrl}
                onClick={() =>
                  onRequestAction({
                    type: 'open_url',
                    label: 'Open External Website',
                    description: 'Opens this HTTPS link in a new browser tab after you confirm.',
                    payload: { url: customUrl.trim() },
                  })
                }
                className="flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 text-xs font-medium text-white hover:bg-violet-500 disabled:opacity-40"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Open</span>
              </button>
            </div>
          </div>
        </div>

        {/* Action cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {actions.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-indigo-200/80 bg-white p-4 shadow-sm dark:border-violet-300/15 dark:bg-[#0e1530] dark:shadow-none"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600/12 text-violet-700 dark:bg-violet-600/20 dark:text-violet-300">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span
                      className={`text-[11px] font-medium ${
                        item.supported
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {item.supportNote}
                    </span>
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-indigo-950 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-indigo-700/80 dark:text-indigo-muted">
                    {item.description}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!item.supported}
                  onClick={() => onRequestAction(item.action)}
                  className="mt-4 min-h-[42px] w-full rounded-xl border border-violet-300 bg-violet-50 text-xs font-medium text-violet-800 transition-colors hover:bg-violet-600 hover:text-white disabled:cursor-not-allowed disabled:border-indigo-200/70 disabled:bg-transparent disabled:text-indigo-400 dark:border-violet-400/30 dark:bg-violet-600/15 dark:text-violet-100 dark:disabled:border-violet-300/10 dark:disabled:text-indigo-muted/60"
                >
                  {item.supported ? 'Review & Run' : 'Unavailable in Browser'}
                </button>
              </div>
            );
          })}
        </div>

        {/* Honest Unsupported OS Controls disclosure */}
        <div className="rounded-2xl border border-amber-300/80 bg-amber-50 p-4 dark:border-amber-400/20 dark:bg-amber-500/8">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <h2 className="text-sm font-semibold text-amber-900 dark:text-amber-100">
                Unsupported OS Controls (Web Browser Sandbox)
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-amber-900/85 dark:text-amber-100/85">
                Standard web apps running in Android Chrome or desktop browsers cannot silently toggle Wi-Fi, Bluetooth, mobile data, airplane mode, system volume, or the hardware flashlight, nor can they read SMS messages, call logs, or automate third-party apps. NIHAN AI never simulates these actions.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
