import { useEffect, useState } from 'react';
import {
  AppWindow,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BatteryCharging,
  CheckCircle2,
  Compass,
  Crosshair,
  Home,
  Keyboard,
  Layers,
  Laptop,
  Maximize2,
  MousePointerClick,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sun,
  Terminal,
  Wifi,
} from 'lucide-react';
import type {
  BrowserCapabilities,
  BrowserPermissions,
  DeviceCommand,
  SuggestedAction,
  WindowsAgentPermissions,
} from '../../types';
import type { DeviceBridgeController } from '../../hooks/useDeviceBridge';

interface DeviceControlModuleProps {
  capabilities: BrowserCapabilities;
  permissions: BrowserPermissions;
  wakeLockActive: boolean;
  isOnline: boolean;
  deviceBridge: DeviceBridgeController;
  onRefreshPermissions: () => void;
  onRequestAction: (action: SuggestedAction) => void;
}

export function DeviceControlModule({
  capabilities,
  permissions,
  wakeLockActive,
  isOnline,
  deviceBridge,
  onRefreshPermissions,
  onRequestAction,
}: DeviceControlModuleProps) {
  const { status } = deviceBridge;
  const [networkInfo, setNetworkInfo] = useState<string>('Unknown');
  const [motionState, setMotionState] = useState<string>('Not requested');
  const [motionTilt, setMotionTilt] = useState<{ beta: number; gamma: number } | null>(null);

  // Windows Desktop Agent pairing form (kept in React memory only)
  const [agentUrlInput, setAgentUrlInput] = useState(status.windowsAgentUrl);
  const [agentTokenInput, setAgentTokenInput] = useState('');
  const [agentBusy, setAgentBusy] = useState(false);

  // Authorized OS text input & quick-click target
  const [osTextInput, setOsTextInput] = useState('');
  const [showSetupGuide, setShowSetupGuide] = useState(false);
  const [bridgeFeedback, setBridgeFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    const nav = navigator as unknown as {
      connection?: {
        effectiveType?: string;
        downlink?: number;
        addEventListener?: Function;
        removeEventListener?: Function;
      };
    };
    const readConn = () => {
      if (!isOnline) {
        setNetworkInfo('Offline');
      } else if (nav.connection?.effectiveType) {
        const speed = nav.connection.downlink ? ` · ~${nav.connection.downlink} Mbps` : '';
        setNetworkInfo(`${nav.connection.effectiveType.toUpperCase()}${speed}`);
      } else {
        setNetworkInfo('Online (speed API unavailable)');
      }
    };
    readConn();
    nav.connection?.addEventListener?.('change', readConn);
    return () => {
      nav.connection?.removeEventListener?.('change', readConn);
    };
  }, [isOnline]);

  useEffect(() => {
    if (motionState !== 'Active') return;
    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (typeof e.beta === 'number' && typeof e.gamma === 'number') {
        setMotionTilt({
          beta: Math.round(e.beta),
          gamma: Math.round(e.gamma),
        });
      }
    };
    window.addEventListener('deviceorientation', handleOrientation);
    return () => window.removeEventListener('deviceorientation', handleOrientation);
  }, [motionState]);

  const requestOrientationSensor = async () => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setMotionState('Unsupported in this browser');
      return;
    }
    const devOri = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof devOri.requestPermission === 'function') {
      try {
        const perm = await devOri.requestPermission();
        setMotionState(perm === 'granted' ? 'Active' : 'Permission denied');
      } catch {
        setMotionState('Permission request failed');
      }
    } else {
      setMotionState('Active');
    }
  };

  const handleConnectWindows = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agentTokenInput.trim()) {
      setBridgeFeedback({ ok: false, msg: 'Paste the Pairing Token printed by the Windows agent.' });
      return;
    }
    setAgentBusy(true);
    setBridgeFeedback(null);
    try {
      const res = await deviceBridge.connectWindowsAgent(agentUrlInput, agentTokenInput);
      if (res.winState === 'connected') {
        setBridgeFeedback({ ok: true, msg: 'Windows Desktop Agent paired and ready.' });
      } else {
        setBridgeFeedback({
          ok: false,
          msg: res.winError || 'Could not pair with Windows Desktop Agent.',
        });
      }
    } finally {
      setAgentBusy(false);
    }
  };

  const runOsCommand = async (cmd: DeviceCommand) => {
    setBridgeFeedback(null);
    const res = await deviceBridge.dispatchDeviceCommand(cmd, onRequestAction);
    if (res.detail && !res.pendingConfirmation) {
      setBridgeFeedback({ ok: res.ok, msg: res.detail });
    }
  };

  const toggleWindowsCap = async (key: keyof WindowsAgentPermissions) => {
    try {
      await deviceBridge.setWindowsPermissions({
        [key]: !status.windowsPermissions[key],
      });
    } catch (err) {
      setBridgeFeedback({
        ok: false,
        msg: err instanceof Error ? err.message : 'Unable to update agent permission.',
      });
    }
  };

  const transportLabel =
    status.activeTransport === 'android-accessibility'
      ? 'Android Accessibility Connected'
      : status.activeTransport === 'windows-agent'
      ? 'Windows Desktop Agent Connected'
      : 'Browser Sandbox (No OS Control)';

  const transportTone =
    status.activeTransport === 'browser-sandbox'
      ? 'border-amber-400/50 bg-amber-50 text-amber-900 dark:border-amber-400/30 dark:bg-amber-950/25 dark:text-amber-100'
      : 'border-emerald-400/50 bg-emerald-50 text-emerald-950 dark:border-emerald-400/30 dark:bg-emerald-950/25 dark:text-emerald-100';

  const bridgeConnected = status.activeTransport !== 'browser-sandbox';

  return (
    <div className="space-y-4">
      {/* Unified OS Bridge Header & Honest Transport State */}
      <div className="rounded-2xl border border-indigo-200/80 bg-white p-4 space-y-3 dark:border-violet-300/15 dark:bg-[#0e1530]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-600/15 text-violet-700 dark:bg-violet-600/20 dark:text-violet-300">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#11162C] dark:text-white">
                Device-Wide Control Bridge & Sensors
              </h2>
              <p className="mt-0.5 text-xs text-[#4E567A] dark:text-indigo-muted">
                Unifies Voice, Eye Gaze, and Hand Gestures across Browser Sandbox, Android Accessibility, and Windows Desktop.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              deviceBridge.refreshStatus();
              onRefreshPermissions();
            }}
            className="flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-[#f8f7ff] px-3.5 text-xs font-medium text-[#11162C] hover:bg-indigo-50 dark:border-violet-300/20 dark:bg-[#0a1026] dark:text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh Status</span>
          </button>
        </div>

        <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${transportTone}`}>
          <div className="flex items-center gap-2 font-semibold">
            {bridgeConnected ? (
              <ShieldCheck className="h-4 w-4 shrink-0" />
            ) : (
              <ShieldAlert className="h-4 w-4 shrink-0" />
            )}
            <span>Active Transport: {transportLabel}</span>
          </div>
          <span className="font-mono text-[11px] tabular-nums opacity-85">
            {status.lastCheckedAt
              ? `Checked ${new Date(status.lastCheckedAt).toLocaleTimeString()}`
              : 'Checking…'}
          </span>
        </div>

        {bridgeFeedback && (
          <div
            className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs ${
              bridgeFeedback.ok
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-400/30 dark:bg-emerald-950/30 dark:text-emerald-100'
                : 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-400/30 dark:bg-rose-950/30 dark:text-rose-100'
            }`}
          >
            {bridgeFeedback.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <ShieldAlert className="h-4 w-4 shrink-0" />
            )}
            <span>{bridgeFeedback.msg}</span>
          </div>
        )}
      </div>

      {/* Android Accessibility & Windows Desktop Agent Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Android Accessibility Service Panel */}
        <section className="rounded-2xl border border-indigo-200/80 bg-white p-4 space-y-3 dark:border-violet-300/15 dark:bg-[#0e1530]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-violet-600 dark:text-violet-300" />
              <h3 className="text-sm font-semibold text-[#11162C] dark:text-white">
                Android Accessibility Service
              </h3>
            </div>
            <span
              className={`text-xs font-semibold ${
                status.androidServiceConnected
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : status.androidNativeDetected
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-[#4E567A] dark:text-indigo-muted'
              }`}
            >
              {status.androidServiceConnected
                ? 'Connected'
                : status.androidNativeDetected
                ? 'Disabled in Settings'
                : 'Web Browser Mode'}
            </span>
          </div>

          <dl className="divide-y divide-indigo-100 text-xs dark:divide-violet-300/10">
            <div className="flex items-center justify-between py-2">
              <dt className="text-[#4E567A] dark:text-indigo-muted">Native APK Plugin</dt>
              <dd className="font-medium text-[#11162C] dark:text-white">
                {status.androidNativeDetected ? 'NihanDeviceBridge Ready' : 'Not detected (WebView/Browser)'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-[#4E567A] dark:text-indigo-muted">Accessibility Service</dt>
              <dd className="font-medium text-[#11162C] dark:text-white">
                {status.androidServiceConnected
                  ? 'Enabled & Running'
                  : status.androidServiceEnabled
                  ? 'Enabled (Waiting bind)'
                  : 'Off'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-[#4E567A] dark:text-indigo-muted">Draw Overlay Permission</dt>
              <dd className="font-medium text-[#11162C] dark:text-white">
                {status.androidNativeDetected
                  ? status.androidOverlayGranted
                    ? 'Granted'
                    : 'Not granted'
                  : 'Requires APK'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-[#4E567A] dark:text-indigo-muted">Foreground App</dt>
              <dd className="max-w-[58%] truncate font-mono text-[11px] text-[#11162C] dark:text-white">
                {status.androidForegroundPackage || '—'}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!status.androidNativeDetected}
              onClick={() => deviceBridge.openAndroidAccessibilitySettings()}
              className="flex min-h-[42px] flex-1 items-center justify-center rounded-xl bg-violet-600 px-3 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-45"
            >
              Open Accessibility Settings
            </button>
            <button
              type="button"
              disabled={!status.androidNativeDetected}
              onClick={() => deviceBridge.openAndroidOverlaySettings()}
              className="flex min-h-[42px] items-center justify-center rounded-xl border border-indigo-200 px-3 text-xs font-medium text-[#11162C] hover:bg-indigo-50 disabled:opacity-45 dark:border-violet-300/20 dark:text-white dark:hover:bg-white/5"
            >
              Overlay Permission
            </button>
          </div>
          {!status.androidNativeDetected && (
            <p className="text-[11px] leading-relaxed text-[#4E567A] dark:text-indigo-muted">
              Running inside a normal browser. Compile the Capacitor APK with <code className="font-mono">android-templates/</code> to activate native Home, Back, Recents, Scroll, Tap & Text Input across Android apps.
            </p>
          )}
        </section>

        {/* Windows Desktop Agent Panel */}
        <section className="rounded-2xl border border-indigo-200/80 bg-white p-4 space-y-3 dark:border-violet-300/15 dark:bg-[#0e1530]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Laptop className="h-4 w-4 text-violet-600 dark:text-violet-300" />
              <h3 className="text-sm font-semibold text-[#11162C] dark:text-white">
                Windows Desktop Agent
              </h3>
            </div>
            <span
              className={`text-xs font-semibold ${
                status.windowsStatus === 'connected'
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : status.windowsStatus === 'auth_error' || status.windowsStatus === 'unreachable'
                  ? 'text-rose-700 dark:text-rose-300'
                  : 'text-[#4E567A] dark:text-indigo-muted'
              }`}
            >
              {status.windowsStatus === 'connected'
                ? 'Paired & Live'
                : status.windowsStatus === 'auth_error'
                ? 'Invalid Token'
                : status.windowsStatus === 'unreachable'
                ? 'Unreachable'
                : 'Disconnected'}
            </span>
          </div>

          <form onSubmit={handleConnectWindows} className="space-y-2.5">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="win-agent-url"
                  className="block text-[11px] font-medium text-[#4E567A] dark:text-indigo-muted"
                >
                  Local Agent URL
                </label>
                <input
                  id="win-agent-url"
                  type="url"
                  value={agentUrlInput}
                  onChange={(e) => setAgentUrlInput(e.target.value)}
                  placeholder="http://127.0.0.1:47621"
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-indigo-200 bg-[#f8f7ff] px-3 font-mono text-xs text-[#11162C] focus:border-violet-500 focus:outline-none dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
                />
              </div>
              <div>
                <label
                  htmlFor="win-agent-token"
                  className="block text-[11px] font-medium text-[#4E567A] dark:text-indigo-muted"
                >
                  Pairing Token (Memory Only)
                </label>
                <input
                  id="win-agent-token"
                  type="password"
                  value={agentTokenInput}
                  onChange={(e) => setAgentTokenInput(e.target.value)}
                  placeholder="Paste terminal token"
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-indigo-200 bg-[#f8f7ff] px-3 font-mono text-xs text-[#11162C] focus:border-violet-500 focus:outline-none dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={agentBusy}
                className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-3 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-55"
              >
                <Terminal className="h-3.5 w-3.5" />
                <span>{agentBusy ? 'Connecting…' : status.windowsStatus === 'connected' ? 'Re-pair Agent' : 'Connect Agent'}</span>
              </button>
              {status.windowsStatus === 'connected' && (
                <button
                  type="button"
                  onClick={() => {
                    deviceBridge.disconnectWindowsAgent();
                    setAgentTokenInput('');
                  }}
                  className="flex min-h-[42px] items-center justify-center rounded-xl border border-rose-300 bg-rose-50 px-3 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-400/30 dark:bg-rose-950/30 dark:text-rose-200"
                >
                  Disconnect
                </button>
              )}
            </div>
          </form>

          {status.lastError && (
            <p className="text-[11px] text-rose-700 dark:text-rose-300">{status.lastError}</p>
          )}

          {status.windowsStatus === 'connected' ? (
            <div className="space-y-2.5 border-t border-indigo-100 pt-2.5 dark:border-violet-300/10">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#4E567A] dark:text-indigo-muted">Foreground Window</span>
                <span className="max-w-[60%] truncate font-medium text-[#11162C] dark:text-white">
                  {status.windowsForegroundWindow || 'Desktop'}
                </span>
              </div>

              <label className="flex min-h-[42px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-emerald-400/40 bg-emerald-50 px-3 text-xs font-medium text-emerald-950 dark:border-emerald-400/30 dark:bg-emerald-950/25 dark:text-emerald-100">
                <span className="flex items-center gap-2">
                  <Crosshair className="h-4 w-4 text-emerald-600 dark:text-emerald-300" />
                  <span>Forward Eye/Head Gaze Pointer to Windows Cursor</span>
                </span>
                <input
                  type="checkbox"
                  checked={deviceBridge.forwardGazePointer}
                  onChange={(e) => deviceBridge.setForwardGazePointer(e.target.checked)}
                  className="h-4 w-4 accent-emerald-600"
                />
              </label>

              {status.windowsList.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[11px] font-medium text-[#4E567A] dark:text-indigo-muted">
                    Open Windows (tap to switch with confirmation)
                  </div>
                  <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
                    {status.windowsList.slice(0, 8).map((win) => (
                      <button
                        key={win.handle}
                        type="button"
                        onClick={() =>
                          runOsCommand({
                            action: 'os_switch_window',
                            source: 'manual',
                            handle: Number(win.handle),
                            query: win.title,
                            label: `Switch Window: ${win.title.slice(0, 36)}`,
                            description: `Bring "${win.title}" to the foreground on Windows.`,
                          })
                        }
                        className="flex min-h-[36px] w-full items-center justify-between gap-2 rounded-lg border border-indigo-200/70 bg-[#f8f7ff] px-2.5 text-left text-xs hover:border-violet-400 dark:border-violet-300/15 dark:bg-[#080d1f]"
                      >
                        <span className="flex min-w-0 items-center gap-1.5">
                          <AppWindow className="h-3.5 w-3.5 shrink-0 text-violet-600 dark:text-violet-300" />
                          <span className="truncate text-[#11162C] dark:text-white">{win.title}</span>
                        </span>
                        <span className="shrink-0 text-[10px] font-semibold text-violet-700 dark:text-violet-300">
                          {win.active ? 'Active' : 'Focus'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-[11px] leading-relaxed text-[#4E567A] dark:text-indigo-muted">
              Start <code className="font-mono">node windows-agent/nihan-desktop-agent.mjs</code> on Windows 10/11 and enter the displayed loopback token.
            </p>
          )}
        </section>
      </div>

      {/* Unified OS Navigation & Authorized Input Pad */}
      <section className="rounded-2xl border border-indigo-200/80 bg-white p-4 space-y-3 dark:border-violet-300/15 dark:bg-[#0e1530]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#11162C] dark:text-white">
              Device-Wide Action Console (Voice · Gaze · Hand · Manual)
            </h3>
            <p className="text-xs text-[#4E567A] dark:text-indigo-muted">
              Clicks, typing, window switches, and app launches always open a confirmation dialog first.
            </p>
          </div>
          <span className="font-mono text-[11px] text-[#4E567A] dark:text-indigo-muted">
            {bridgeConnected ? status.activeTransport : 'Requires Android APK or Windows Agent'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <OsActionBtn
            icon={Home}
            label="Home / Desktop"
            disabled={!bridgeConnected}
            onClick={() =>
              runOsCommand({
                action: 'os_home',
                source: 'manual',
                label: 'System Home / Show Desktop',
                confirmed: true,
              })
            }
          />
          <OsActionBtn
            icon={ArrowLeft}
            label="System Back"
            disabled={!bridgeConnected}
            onClick={() =>
              runOsCommand({
                action: 'os_back',
                source: 'manual',
                label: 'System Back Navigation',
                confirmed: true,
              })
            }
          />
          <OsActionBtn
            icon={Layers}
            label="Recent Apps"
            disabled={!bridgeConnected}
            onClick={() =>
              runOsCommand({
                action: 'os_recents',
                source: 'manual',
                label: 'Recent Apps / Task View',
                confirmed: true,
              })
            }
          />
          <OsActionBtn
            icon={ArrowDown}
            label="OS Scroll Down"
            disabled={!bridgeConnected}
            onClick={() =>
              runOsCommand({
                action: 'os_scroll',
                source: 'manual',
                direction: 'down',
                amount: 340,
                label: 'System Scroll Down',
                confirmed: true,
              })
            }
          />
          <OsActionBtn
            icon={ArrowUp}
            label="OS Scroll Up"
            disabled={!bridgeConnected}
            onClick={() =>
              runOsCommand({
                action: 'os_scroll',
                source: 'manual',
                direction: 'up',
                amount: 340,
                label: 'System Scroll Up',
                confirmed: true,
              })
            }
          />
          <OsActionBtn
            icon={MousePointerClick}
            label="OS Click (Confirm)"
            disabled={!bridgeConnected}
            onClick={() =>
              runOsCommand({
                action: 'os_click',
                source: 'manual',
                button: 'left',
                label: 'Authorized System Click',
                description: 'Perform a mouse click or center tap on the connected OS.',
              })
            }
          />
        </div>

        {/* Authorized Text Input Bar */}
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={osTextInput}
            onChange={(e) => setOsTextInput(e.target.value)}
            placeholder="Text for authorized input into focused Android/Windows field…"
            className="min-h-[42px] flex-1 rounded-xl border border-indigo-200 bg-[#f8f7ff] px-3 text-xs text-[#11162C] focus:border-violet-500 focus:outline-none dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
          />
          <button
            type="button"
            disabled={!bridgeConnected || !osTextInput.trim()}
            onClick={() =>
              runOsCommand({
                action: 'os_type_text',
                source: 'manual',
                text: osTextInput.trim(),
                label: `Type Text: "${osTextInput.trim().slice(0, 28)}"`,
                description: 'Insert this text into the active input field outside NIHAN AI.',
              })
            }
            className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-45"
          >
            <Keyboard className="h-4 w-4" />
            <span>Confirm & Type Text</span>
          </button>
        </div>
      </section>

      {/* Permission Management Matrix (Web + Native Android + Windows Agent) */}
      <section className="rounded-2xl border border-indigo-200/80 bg-white p-4 space-y-3 dark:border-violet-300/15 dark:bg-[#0e1530]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#11162C] dark:text-white">
            Permission Management
          </h3>
          <span className="text-xs text-[#4E567A] dark:text-indigo-muted">
            Web APIs + Native Bridge Scopes
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs">
          <div className="flex items-center justify-between rounded-xl border border-indigo-200/70 bg-[#f8f7ff] px-3 py-2.5 dark:border-violet-300/15 dark:bg-[#080d1f]">
            <span className="text-[#4E567A] dark:text-indigo-muted">Camera</span>
            <span className="font-semibold capitalize text-[#11162C] dark:text-white">
              {permissions.camera}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-indigo-200/70 bg-[#f8f7ff] px-3 py-2.5 dark:border-violet-300/15 dark:bg-[#080d1f]">
            <span className="text-[#4E567A] dark:text-indigo-muted">Microphone</span>
            <span className="font-semibold capitalize text-[#11162C] dark:text-white">
              {permissions.microphone}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-indigo-200/70 bg-[#f8f7ff] px-3 py-2.5 dark:border-violet-300/15 dark:bg-[#080d1f]">
            <span className="text-[#4E567A] dark:text-indigo-muted">Notifications</span>
            <span className="font-semibold capitalize text-[#11162C] dark:text-white">
              {permissions.notifications}
            </span>
          </div>
        </div>

        {status.windowsStatus === 'connected' && (
          <div className="space-y-2 border-t border-indigo-100 pt-3 dark:border-violet-300/10">
            <div className="text-xs font-medium text-[#4E567A] dark:text-indigo-muted">
              Windows Desktop Agent Permissions (live enforced by agent)
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {(
                [
                  ['allowPointer', 'Mouse Move'],
                  ['allowClick', 'Mouse Click'],
                  ['allowScroll', 'Wheel Scroll'],
                  ['allowKeyboard', 'Keyboard Input'],
                  ['allowWindowNav', 'Window & Apps'],
                ] as Array<[keyof WindowsAgentPermissions, string]>
              ).map(([permKey, label]) => (
                <label
                  key={permKey}
                  className="flex min-h-[40px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-indigo-200/70 bg-[#f8f7ff] px-3 text-xs font-medium text-[#11162C] dark:border-violet-300/15 dark:bg-[#080d1f] dark:text-white"
                >
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={status.windowsPermissions[permKey]}
                    onChange={() => toggleWindowsCap(permKey)}
                    className="h-4 w-4 accent-violet-600"
                  />
                </label>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Preserved Browser Telemetry & Sandbox Controls */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-violet-300/20 bg-white p-3.5 dark:border-violet-300/12 dark:bg-[#0c132b]">
          <div className="flex items-center gap-2 text-[11px] text-[#4E567A] dark:text-indigo-muted">
            <Wifi className="h-3.5 w-3.5" />
            <span>Network Connection</span>
          </div>
          <div className="mt-1 text-sm font-semibold text-[#11162C] dark:text-white">
            {networkInfo}
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-violet-300/20 bg-white p-3.5 dark:border-violet-300/12 dark:bg-[#0c132b]">
          <div>
            <div className="flex items-center gap-2 text-[11px] text-[#4E567A] dark:text-indigo-muted">
              <Compass className="h-3.5 w-3.5" />
              <span>Orientation Sensor</span>
            </div>
            <div className="mt-1 text-sm font-semibold text-[#11162C] dark:text-white">
              {motionState === 'Active' && motionTilt
                ? `Tilt ${motionTilt.beta}° / ${motionTilt.gamma}°`
                : motionState}
            </div>
          </div>
          <button
            type="button"
            onClick={
              motionState === 'Active'
                ? () => {
                    setMotionState('Paused');
                    setMotionTilt(null);
                  }
                : requestOrientationSensor
            }
            className="min-h-[38px] rounded-lg border border-violet-300/30 px-3 text-xs font-medium text-violet-700 hover:bg-violet-500/10 dark:text-violet-200"
          >
            {motionState === 'Active' ? 'Stop' : 'Enable'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <ControlBtn
          icon={Sun}
          title={wakeLockActive ? 'Release Screen Wake Lock' : 'Keep Screen Awake'}
          support={capabilities.wakeLock ? 'Supported' : 'Unsupported'}
          disabled={!capabilities.wakeLock}
          onClick={() =>
            onRequestAction({
              type: 'wakelock',
              label: wakeLockActive ? 'Release Screen Wake Lock' : 'Keep Screen Awake',
              description: wakeLockActive
                ? 'Allow the display to turn off normally.'
                : 'Prevent the screen from sleeping while this app is visible.',
            })
          }
        />
        <ControlBtn
          icon={Maximize2}
          title="Toggle Fullscreen"
          support={capabilities.fullscreen ? 'Supported' : 'Unsupported'}
          disabled={!capabilities.fullscreen}
          onClick={() =>
            onRequestAction({
              type: 'fullscreen',
              label: 'Toggle Fullscreen Mode',
              description: 'Enter or exit browser fullscreen mode.',
            })
          }
        />
        <ControlBtn
          icon={Smartphone}
          title="Haptic Vibration"
          support={capabilities.vibrate ? 'Android Chrome' : 'Unsupported'}
          disabled={!capabilities.vibrate}
          onClick={() =>
            onRequestAction({
              type: 'vibrate',
              label: 'Trigger Device Vibration',
              description: 'Send a short vibration confirmation pulse.',
            })
          }
        />
        <ControlBtn
          icon={BatteryCharging}
          title="Check Battery Level"
          support={capabilities.battery ? 'Chromium API' : 'Unsupported'}
          disabled={!capabilities.battery}
          onClick={() =>
            onRequestAction({
              type: 'battery',
              label: 'Read Battery Status',
              description: 'Check battery percentage and charging status.',
            })
          }
        />
      </div>

      {/* Unified OS Command Audit Trail */}
      {deviceBridge.commandAudit.length > 0 && (
        <section className="rounded-2xl border border-indigo-200/80 bg-white p-4 space-y-2.5 dark:border-violet-300/15 dark:bg-[#0e1530]">
          <h3 className="text-sm font-semibold text-[#11162C] dark:text-white">
            Unified Device Command History
          </h3>
          <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1 text-xs">
            {deviceBridge.commandAudit.map((entry) => (
              <div
                key={entry.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-indigo-200/60 bg-[#f8f7ff] px-3 py-2 dark:border-violet-300/12 dark:bg-[#080d1f]"
              >
                <div className="min-w-0">
                  <div className="font-medium text-[#11162C] dark:text-white">
                    {entry.label} <span className="text-[11px] opacity-75">({entry.source} → {entry.transport})</span>
                  </div>
                  <div className="text-[11px] text-[#4E567A] dark:text-indigo-muted">
                    {entry.detail}
                  </div>
                </div>
                <span
                  className={`shrink-0 font-mono text-[11px] tabular-nums ${
                    entry.ok
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {new Date(entry.timestamp).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Collapsible Setup & Testing Instructions */}
      <div className="rounded-2xl border border-indigo-200/80 bg-white p-4 dark:border-violet-300/15 dark:bg-[#0e1530]">
        <button
          type="button"
          onClick={() => setShowSetupGuide((s) => !s)}
          className="flex w-full items-center justify-between text-left text-xs font-semibold text-[#11162C] dark:text-white"
        >
          <span>Installation & Testing Instructions (Android Accessibility & Windows Agent)</span>
          <span className="text-violet-700 dark:text-violet-300">
            {showSetupGuide ? 'Hide' : 'Show'}
          </span>
        </button>

        {showSetupGuide && (
          <div className="mt-3 grid grid-cols-1 gap-3 border-t border-indigo-100 pt-3 text-xs leading-relaxed text-[#4E567A] sm:grid-cols-2 dark:border-violet-300/10 dark:text-indigo-muted">
            <div className="space-y-1">
              <div className="font-semibold text-[#11162C] dark:text-white">
                Android Accessibility Setup
              </div>
              <ol className="ml-4 list-decimal space-y-1">
                <li>Run <code className="font-mono">npm run build:android</code> &amp; <code className="font-mono">npx cap sync android</code>.</li>
                <li>Copy <code className="font-mono">android-templates/*.java</code>, <code className="font-mono">AndroidManifest.xml</code>, and <code className="font-mono">nihan_accessibility_service.xml</code> into the Android project.</li>
                <li>Build the APK in Android Studio, install on phone, then tap <strong>Open Accessibility Settings</strong> above and enable <strong>NIHAN AI</strong>.</li>
              </ol>
            </div>
            <div className="space-y-1">
              <div className="font-semibold text-[#11162C] dark:text-white">
                Windows Desktop Agent Testing
              </div>
              <ol className="ml-4 list-decimal space-y-1">
                <li>Run <code className="font-mono">node windows-agent/nihan-desktop-agent.mjs</code> (or <code className="font-mono">windows-agent/start-agent.bat</code>) on Windows.</li>
                <li>Copy the Pairing Token shown in the terminal into the form above and click <strong>Connect Agent</strong>.</li>
                <li>Test voice commands (<code className="font-mono">go home</code>, <code className="font-mono">type hello</code>, <code className="font-mono">recent apps</code>), gaze pointer forwarding, or hand gesture rules.</li>
              </ol>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function OsActionBtn({
  icon: Icon,
  label,
  disabled,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-indigo-200/80 bg-[#f8f7ff] px-2.5 text-xs font-medium text-[#11162C] hover:border-violet-400 hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-violet-300/15 dark:bg-[#080d1f] dark:text-white dark:hover:bg-[#151e40]"
    >
      <Icon className="h-3.5 w-3.5 shrink-0 text-violet-600 dark:text-violet-300" />
      <span className="truncate">{label}</span>
    </button>
  );
}

function ControlBtn({
  icon: Icon,
  title,
  support,
  disabled,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  support: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex min-h-[66px] w-full items-center justify-between gap-3 rounded-xl border border-violet-300/20 bg-white p-3.5 text-left transition-colors hover:border-violet-400/50 hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-violet-300/15 dark:bg-[#0e1530] dark:hover:bg-[#151e40]"
    >
      <div className="flex items-center gap-3">
        <Icon className="h-5 w-5 shrink-0 text-violet-600 dark:text-violet-300" />
        <span className="text-sm font-medium text-[#11162C] dark:text-white">{title}</span>
      </div>
      <span className="shrink-0 text-[11px] font-medium text-[#4E567A] dark:text-indigo-muted">
        {support}
      </span>
    </button>
  );
}
