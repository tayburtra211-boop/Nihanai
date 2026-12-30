import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Eye,
  FlipHorizontal2,
  Hand,
  LayoutDashboard,
  Loader2,
  Mic,
  OctagonX,
  RefreshCw,
  ScanFace,
  Settings,
  ShieldCheck,
  Smartphone,
  Zap,
} from 'lucide-react';
import type {
  AppSettings,
  BrainMode,
  BrowserCapabilities,
  BrowserPermissions,
  IntentionCalibrationProfile,
  SuggestedAction,
  VoiceCommandEntry,
} from '../../types';
import type { VisionEngine } from '../../hooks/useVisionEngine';
import type { DeviceBridgeController } from '../../hooks/useDeviceBridge';
import { FaceTrackingModule } from './FaceTrackingModule';
import { HandGestureModule } from './HandGestureModule';
import { EyeTrackingModule } from './EyeTrackingModule';
import { VoiceControlModule } from './VoiceControlModule';
import { DeviceControlModule } from './DeviceControlModule';

type ControlSubView = 'dashboard' | 'voice' | 'hand' | 'eye' | 'face' | 'device';

interface HumanControlDashboardProps {
  engine: VisionEngine;
  initialSubView?: ControlSubView;
  subViewRequestKey?: number;
  gestureBanner?: { label: string; action: SuggestedAction } | null;
  onDismissGestureBanner?: () => void;
  capabilities: BrowserCapabilities;
  permissions: BrowserPermissions;
  settings: AppSettings;
  isOnline: boolean;
  effectiveOffline: boolean;
  geminiReady: boolean;
  isListening: boolean;
  interimTranscript: string;
  voiceError: string | null;
  ttsWarning: string | null;
  wakeStatus: 'off' | 'listening' | 'paused' | 'error' | 'unsupported';
  wakeError: string | null;
  isStreaming: boolean;
  isSpeaking: boolean;
  wakeLockActive: boolean;
  emergencySignal: number;
  lastVoiceEntry: VoiceCommandEntry | null;
  voiceHistory: VoiceCommandEntry[];
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onRefreshPermissions: () => void;
  onStartVoiceInput: () => void;
  onStopVoiceInput: () => void;
  onToggleWakePhrase: () => void;
  onSpeakText: (text: string, id?: string) => void;
  onStopSpeaking: () => void;
  onRunVoiceCommand: (text: string) => void;
  onRequestMicPermission: () => void;
  onDeleteVoiceHistoryItem: (id: string) => void;
  onClearVoiceHistory: () => void;
  onRequestActionConfirm: (action: SuggestedAction) => void;
  onEmergencyStop: () => void;
  onOpenSettings: () => void;
  onOpenChat: () => void;
  onOpenAutomation: () => void;
  onOpenIntention?: () => void;
  onAutoCalibrate: () => void;
  onCalibrateHand?: () => void;
  calibrationProfile?: IntentionCalibrationProfile;
  deviceBridge: DeviceBridgeController;
}

export function HumanControlDashboard({
  engine,
  initialSubView = 'dashboard',
  subViewRequestKey = 0,
  gestureBanner = null,
  onDismissGestureBanner,
  capabilities,
  permissions,
  settings,
  isOnline,
  effectiveOffline,
  geminiReady,
  isListening,
  interimTranscript,
  voiceError,
  ttsWarning,
  wakeStatus,
  wakeError,
  isStreaming,
  isSpeaking,
  wakeLockActive,
  emergencySignal,
  lastVoiceEntry,
  voiceHistory,
  onUpdateSettings,
  onRefreshPermissions,
  onStartVoiceInput,
  onStopVoiceInput,
  onToggleWakePhrase,
  onSpeakText,
  onStopSpeaking,
  onRunVoiceCommand,
  onRequestMicPermission,
  onDeleteVoiceHistoryItem,
  onClearVoiceHistory,
  onRequestActionConfirm,
  onEmergencyStop,
  onOpenSettings,
  onOpenChat,
  onOpenAutomation,
  onOpenIntention,
  onAutoCalibrate,
  onCalibrateHand,
  calibrationProfile,
  deviceBridge,
}: HumanControlDashboardProps) {
  const [subView, setSubView] = useState<ControlSubView>(initialSubView);
  useEffect(() => {
    setSubView(initialSubView);
  }, [initialSubView, subViewRequestKey]);

  const handleEmergencyStop = () => {
    engine.stopCamera();
    onDismissGestureBanner?.();
    onEmergencyStop();
  };
  void emergencySignal;

  const anyActive =
    engine.cameraActive ||
    isListening ||
    wakeStatus === 'listening' ||
    isStreaming ||
    wakeLockActive;

  const subTabs: Array<{
    id: ControlSubView | 'automation';
    label: string;
    short: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'dashboard', label: 'Dashboard', short: 'Hub', icon: LayoutDashboard },
    { id: 'voice', label: 'Voice', short: 'Voice', icon: Mic },
    { id: 'hand', label: 'Gestures', short: 'Hands', icon: Hand },
    { id: 'eye', label: 'Eye Track', short: 'Eyes', icon: Eye },
    { id: 'face', label: 'Face Track', short: 'Face', icon: ScanFace },
    { id: 'device', label: 'Device', short: 'Device', icon: Smartphone },
    { id: 'automation', label: 'Automation', short: 'Auto', icon: Zap },
  ];

  const faceSummary =
    engine.faceStatus.state === 'tracking' && engine.faceStatus.detected
      ? `${engine.faceStatus.yawDeg}° yaw · ${engine.faceStatus.rollDeg}° roll`
      : engine.faceStatus.state === 'searching'
      ? 'Searching'
      : engine.faceStatus.state === 'loading'
      ? 'Loading'
      : engine.faceStatus.state === 'error'
      ? 'Error'
      : 'Off';

  const handSummary =
    engine.handStatus.state === 'tracking' && engine.handStatus.detected
      ? engine.handStatus.handCursorActive
        ? `Cursor (${engine.handStatus.handedness})`
        : engine.handStatus.twoFingerActive
        ? `2-Finger Scroll`
        : engine.handStatus.gestureKey !== 'None'
        ? `${engine.handStatus.gestureLabel} (${engine.handStatus.confidencePct}%)`
        : `${engine.handStatus.handedness} hand`
      : engine.handStatus.state === 'searching'
      ? 'Searching'
      : engine.handStatus.state === 'loading'
      ? 'Loading'
      : engine.handStatus.state === 'error'
      ? 'Error'
      : 'Off';

  const eyeSummary =
    engine.eyeStatus.state === 'tracking' && engine.eyeStatus.detected
      ? `Est. ${engine.eyeStatus.direction}`
      : engine.eyeStatus.state === 'searching'
      ? 'Not detected'
      : engine.eyeStatus.state === 'loading'
      ? 'Loading'
      : engine.eyeStatus.state === 'error'
      ? 'Error'
      : 'Off';

  const voiceSummary = !capabilities.speechRecognition
    ? 'Unsupported'
    : isListening
    ? 'Listening'
    : wakeStatus === 'listening'
    ? 'Waiting (wake)'
    : wakeStatus === 'paused'
    ? 'Paused'
    : 'Standby';

  const showCameraPreview = subView === 'face' || subView === 'hand' || subView === 'eye';

  return (
    <div className="h-full overflow-y-auto px-4 py-5 lg:px-8 lg:py-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#11162C] dark:text-white">
              Human Control Center
            </h1>
            <p className="mt-1 text-sm text-[#4E567A] dark:text-indigo-muted">
              Six modular controls for voice, gestures, eye gaze estimate, face tracking, device sensors, and automation.
            </p>
          </div>

          <button
            type="button"
            onClick={handleEmergencyStop}
            className={`flex min-h-[46px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 text-sm font-semibold transition-colors ${
              anyActive
                ? 'bg-rose-600 text-white shadow-lg shadow-rose-900/30 hover:bg-rose-500'
                : 'border border-rose-500/35 bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white dark:bg-rose-950/35 dark:text-rose-200'
            }`}
          >
            <OctagonX className="h-5 w-5" />
            <span>Emergency Stop</span>
          </button>
        </div>

        {/* 6-Module Navigation Bar (horizontal scroll safe on narrow phones) */}
        <div className="overflow-x-auto pb-1">
          <div className="inline-flex min-w-full gap-1 rounded-2xl border border-violet-300/20 bg-white p-1 dark:border-violet-300/15 dark:bg-[#0c1229]">
            {subTabs.map((tab) => {
              const Icon = tab.icon;
              const active = subView === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() =>
                    tab.id === 'automation' ? onOpenAutomation() : setSubView(tab.id)
                  }
                  className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-violet-600 text-white'
                      : 'text-[#4E567A] hover:bg-violet-500/10 hover:text-[#11162C] dark:text-indigo-muted dark:hover:bg-white/5 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="sm:hidden">{tab.short}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {gestureBanner && (
          <div className="flex flex-col gap-3 rounded-2xl border border-violet-400/50 bg-violet-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:bg-[#151e44]">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-violet-600 dark:text-violet-300" />
              <div>
                <div className="text-sm font-semibold text-[#11162C] dark:text-white">
                  {gestureBanner.label} gesture ready
                </div>
                <p className="text-xs text-[#4E567A] dark:text-indigo-muted">
                  {gestureBanner.action.label}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onRequestActionConfirm(gestureBanner.action);
                  onDismissGestureBanner?.();
                }}
                className="min-h-[40px] rounded-xl bg-violet-600 px-4 text-xs font-medium text-white hover:bg-violet-500"
              >
                Review & Confirm
              </button>
              <button
                type="button"
                onClick={() => onDismissGestureBanner?.()}
                className="min-h-[40px] rounded-xl border border-violet-300/30 px-3 text-xs text-[#4E567A] hover:text-[#11162C] dark:text-indigo-muted dark:hover:text-white"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {engine.cameraError && (subView === 'dashboard' || showCameraPreview) && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:bg-rose-950/35 dark:text-rose-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
            <span>{engine.cameraError}</span>
          </div>
        )}

        {/* Unified Dashboard */}
        {subView === 'dashboard' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-7">
              <div className="relative overflow-hidden rounded-2xl border border-violet-300/20 bg-[#0b1024] dark:border-violet-300/18 dark:bg-[#050915]">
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
                        Live Camera Preview
                      </h2>
                      <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#94a3c8]">
                        Tap Start Camera below to grant permission. Video stays strictly on-device.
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

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={Boolean(engine.loadingStage)}
                    onClick={() =>
                      engine.cameraActive ? engine.stopCamera() : engine.startCamera()
                    }
                    className={`flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-sm font-medium text-white disabled:opacity-55 ${
                      engine.cameraActive
                        ? 'bg-rose-600 hover:bg-rose-500'
                        : 'bg-violet-600 hover:bg-violet-500'
                    }`}
                  >
                    {engine.cameraActive ? (
                      <>
                        <CameraOff className="h-4 w-4" />
                        <span>Stop Camera</span>
                      </>
                    ) : (
                      <>
                        <Camera className="h-4 w-4" />
                        <span>Start Camera</span>
                      </>
                    )}
                  </button>

                  {engine.cameraActive && (
                    <>
                      <button
                        type="button"
                        onClick={engine.flipCamera}
                        className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-violet-300/25 bg-white px-3 text-xs font-medium text-[#11162C] dark:bg-[#0e1530] dark:text-violet-100"
                      >
                        <RefreshCw className="h-4 w-4" />
                        <span>{engine.facingMode === 'user' ? 'Rear cam' : 'Front cam'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ cameraMirror: !settings.cameraMirror })
                        }
                        aria-label="Mirror camera preview"
                        className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border ${
                          settings.cameraMirror
                            ? 'border-violet-400/50 bg-violet-600/20 text-violet-700 dark:text-violet-100'
                            : 'border-violet-300/25 bg-white text-[#4E567A] dark:bg-[#0e1530] dark:text-indigo-muted'
                        }`}
                      >
                        <FlipHorizontal2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>

                <div className="font-mono text-xs text-[#4E567A] dark:text-indigo-muted tabular-nums">
                  {engine.cameraActive ? `${engine.fps} FPS` : 'Camera idle'}
                </div>
              </div>
            </div>

            <div className="space-y-3 lg:col-span-5">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
                <StatusCard
                  icon={ScanFace}
                  title="Face Tracking"
                  value={faceSummary}
                  tone={
                    engine.faceStatus.state === 'tracking' && engine.faceStatus.detected
                      ? 'ok'
                      : engine.faceStatus.state === 'error'
                      ? 'err'
                      : engine.faceStatus.state === 'searching'
                      ? 'warn'
                      : 'idle'
                  }
                  onOpen={() => setSubView('face')}
                />
                <StatusCard
                  icon={Hand}
                  title="Hand Gesture Control"
                  value={handSummary}
                  tone={
                    engine.handStatus.state === 'tracking' && engine.handStatus.detected
                      ? 'ok'
                      : engine.handStatus.state === 'error'
                      ? 'err'
                      : engine.handStatus.state === 'searching'
                      ? 'warn'
                      : 'idle'
                  }
                  onOpen={() => setSubView('hand')}
                />
                <StatusCard
                  icon={Eye}
                  title="Eye Tracking (Estimate)"
                  value={eyeSummary}
                  subtitle="Camera iris estimate · Not IR hardware"
                  tone={
                    engine.eyeStatus.state === 'tracking' && engine.eyeStatus.detected
                      ? 'ok'
                      : engine.eyeStatus.state === 'error'
                      ? 'err'
                      : engine.eyeStatus.state === 'searching'
                      ? 'warn'
                      : 'idle'
                  }
                  onOpen={() => setSubView('eye')}
                />
                <StatusCard
                  icon={Mic}
                  title="Voice Control"
                  value={voiceSummary}
                  subtitle={`Locale: ${settings.speechLocale}`}
                  tone={
                    !capabilities.speechRecognition
                      ? 'warn'
                      : isListening || wakeStatus === 'listening'
                      ? 'ok'
                      : 'idle'
                  }
                  onOpen={() => setSubView('voice')}
                />
                <StatusCard
                  icon={Smartphone}
                  title="Device Control"
                  value={
                    deviceBridge.status.activeTransport === 'android-accessibility'
                      ? 'Android Bridge'
                      : deviceBridge.status.activeTransport === 'windows-agent'
                      ? 'Windows Agent'
                      : wakeLockActive
                      ? 'Wake lock on'
                      : 'Browser Sandbox'
                  }
                  subtitle={
                    deviceBridge.status.activeTransport === 'browser-sandbox'
                      ? `${isOnline ? 'Online' : 'Offline'} · Tap to pair Android/Win`
                      : 'OS-wide bridge connected'
                  }
                  tone={
                    deviceBridge.status.activeTransport !== 'browser-sandbox' || wakeLockActive
                      ? 'ok'
                      : 'idle'
                  }
                  onOpen={() => setSubView('device')}
                />
                <StatusCard
                  icon={Zap}
                  title="AI Automation"
                  value="Open module"
                  subtitle="User-confirmed timers, alerts & notes"
                  tone="idle"
                  onOpen={onOpenAutomation}
                />
              </div>

              <div className="rounded-2xl border border-violet-300/20 bg-white p-4 dark:border-violet-300/15 dark:bg-[#0e1530]">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#11162C] dark:text-white">
                    Permission Settings
                  </h2>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={onRefreshPermissions}
                      aria-label="Refresh permissions"
                      className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg text-[#4E567A] hover:bg-violet-500/10 dark:text-indigo-muted"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={onOpenSettings}
                      className="flex min-h-[34px] items-center gap-1 rounded-lg px-2 text-xs text-violet-700 hover:bg-violet-500/10 dark:text-violet-300"
                    >
                      <Settings className="h-3.5 w-3.5" />
                      <span>All</span>
                    </button>
                  </div>
                </div>
                <dl className="mt-2 divide-y divide-violet-300/15 text-xs dark:divide-violet-300/10">
                  <div className="flex items-center justify-between py-2">
                    <dt className="text-[#4E567A] dark:text-indigo-muted">Camera</dt>
                    <dd className="capitalize text-[#11162C] dark:text-white">{permissions.camera}</dd>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <dt className="text-[#4E567A] dark:text-indigo-muted">Microphone</dt>
                    <dd className="capitalize text-[#11162C] dark:text-white">{permissions.microphone}</dd>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <dt className="text-[#4E567A] dark:text-indigo-muted">Notifications</dt>
                    <dd className="capitalize text-[#11162C] dark:text-white">{permissions.notifications}</dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        )}

        {showCameraPreview && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="relative overflow-hidden rounded-2xl border border-violet-300/20 bg-[#0b1024] dark:border-violet-300/18 dark:bg-[#050915]">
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
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
                      <Camera className="h-7 w-7 text-violet-300" />
                      <p className="mt-2 text-xs text-[#94a3c8]">Camera preview off</p>
                    </div>
                  )}
                  {engine.loadingStage && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#060a18]/85 p-4 text-center">
                      <Loader2 className="h-6 w-6 animate-spin text-violet-400" />
                      <p className="mt-2 text-xs text-white">{engine.loadingStage}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              {subView === 'face' && (
                <FaceTrackingModule
                  engine={engine}
                  settings={settings}
                  onUpdateSettings={onUpdateSettings}
                  onAutoCalibrate={onAutoCalibrate}
                />
              )}
              {subView === 'hand' && (
                <HandGestureModule
                  engine={engine}
                  settings={settings}
                  calibrationProfile={calibrationProfile}
                  gestureActionsEnabled={settings.gestureActionsEnabled}
                  onToggleGestureActions={(enabled) =>
                    onUpdateSettings({ gestureActionsEnabled: enabled })
                  }
                  onUpdateSettings={onUpdateSettings}
                  onCalibrateHand={onCalibrateHand || (() => engine.calibrateHand())}
                  onOpenIntentionMapping={onOpenIntention}
                />
              )}
              {subView === 'eye' && (
                <EyeTrackingModule
                  engine={engine}
                  settings={settings}
                  onUpdateSettings={onUpdateSettings}
                  onAutoCalibrate={onAutoCalibrate}
                />
              )}
            </div>
          </div>
        )}

        {subView === 'voice' && (
          <VoiceControlModule
            capabilities={capabilities}
            permissions={permissions}
            settings={settings}
            isOnline={isOnline}
            effectiveOffline={effectiveOffline}
            geminiReady={geminiReady}
            isListening={isListening}
            isProcessing={isStreaming}
            isSpeaking={isSpeaking}
            interimTranscript={interimTranscript}
            voiceError={voiceError}
            ttsWarning={ttsWarning}
            wakeStatus={wakeStatus}
            wakeError={wakeError}
            lastEntry={lastVoiceEntry}
            voiceHistory={voiceHistory}
            onStartListening={onStartVoiceInput}
            onStopListening={onStopVoiceInput}
            onToggleWakePhrase={onToggleWakePhrase}
            onChangeSpeechLocale={(speechLocale) => onUpdateSettings({ speechLocale })}
            onChangeBrainMode={(brainMode: BrainMode) => onUpdateSettings({ brainMode })}
            onToggleAutoSpeak={(autoSpeakReplies) => onUpdateSettings({ autoSpeakReplies })}
            onToggleContinuousVoice={(continuousVoiceEnabled) =>
              onUpdateSettings({ continuousVoiceEnabled })
            }
            onSpeakText={onSpeakText}
            onStopSpeaking={onStopSpeaking}
            onRunCommand={onRunVoiceCommand}
            onRequestMicPermission={onRequestMicPermission}
            onRefreshPermissions={onRefreshPermissions}
            onDeleteHistoryItem={onDeleteVoiceHistoryItem}
            onClearHistory={onClearVoiceHistory}
            onRequestAction={onRequestActionConfirm}
            onOpenChat={onOpenChat}
          />
        )}

        {subView === 'device' && (
          <DeviceControlModule
            capabilities={capabilities}
            permissions={permissions}
            wakeLockActive={wakeLockActive}
            isOnline={isOnline}
            deviceBridge={deviceBridge}
            onRefreshPermissions={onRefreshPermissions}
            onRequestAction={onRequestActionConfirm}
          />
        )}
      </div>
    </div>
  );
}

function StatusCard({
  icon: Icon,
  title,
  value,
  subtitle,
  tone,
  onOpen,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  value: string;
  subtitle?: string;
  tone: 'ok' | 'warn' | 'err' | 'idle';
  onOpen: () => void;
}) {
  const toneClass =
    tone === 'ok'
      ? 'text-emerald-700 dark:text-emerald-300'
      : tone === 'warn'
      ? 'text-amber-700 dark:text-amber-300'
      : tone === 'err'
      ? 'text-rose-700 dark:text-rose-300'
      : 'text-[#4E567A] dark:text-indigo-muted';

  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex min-h-[60px] w-full items-center justify-between gap-3 rounded-2xl border border-violet-300/20 bg-white p-3 text-left transition-colors hover:border-violet-400/50 hover:bg-violet-50/70 dark:border-violet-300/15 dark:bg-[#0e1530] dark:hover:bg-[#131d42]"
    >
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-600/15 text-violet-700 dark:bg-violet-600/20 dark:text-violet-300">
          <Icon className="h-[18px] w-[18px]" />
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-medium text-[#11162C] dark:text-white">{title}</div>
          {subtitle && (
            <div className="truncate text-[11px] text-[#4E567A] dark:text-indigo-muted">{subtitle}</div>
          )}
        </div>
      </div>
      <span className={`shrink-0 text-xs font-semibold ${toneClass}`}>{value}</span>
    </button>
  );
}
