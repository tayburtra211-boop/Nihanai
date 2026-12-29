import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Brain,
  Camera,
  CheckCircle2,
  HelpCircle,
  History,
  Home,
  KeyRound,
  LayoutDashboard,
  MessageSquare,
  Mic,
  Moon,
  OctagonX,
  Settings,
  SlidersHorizontal,
  Sun,
  Wifi,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import type {
  ActionAuditItem,
  ActiveTimer,
  AppSettings,
  AppTab,
  BrainMode,
  BrowserPermissions,
  ChatMessage,
  ConversationSession,
  CustomTrainedPose,
  DeviceCommand,
  DeviceCommandAction,
  DeviceCommandSource,
  HandMappedAction,
  IntentionActionKind,
  IntentionCalibrationProfile,
  IntentionInterpretationResult,
  IntentionRule,
  ServerHealth,
  SuggestedAction,
  VoiceCommandEntry,
} from './types';
import {
  detectBengali,
  detectBrowserCapabilities,
  queryBrowserPermissions,
} from './lib/capabilities';
import {
  exportSessionsAsMarkdown,
  loadActionAudit,
  loadCalibrationProfile,
  loadCustomPoses,
  loadIntentionRules,
  loadSessions,
  loadSettings,
  loadVoiceHistory,
  saveActionAudit,
  saveCalibrationProfile,
  saveCustomPoses,
  saveIntentionRules,
  saveSessions,
  saveSettings,
  saveVoiceHistory,
  triggerFileDownload,
} from './lib/storage';
import {
  createSpeechRecognition,
  getAvailableVoices,
  humanizeSpeechError,
  pickBestVoice,
  playTimerChime,
  stripMarkdownForSpeech,
  type SpeechRecognitionLike,
} from './lib/speech';
import { runOfflineCommand } from './lib/offlineBrain';
import { apiUrl } from './lib/api';
import { parseVoiceDeviceCommand } from './lib/deviceBridge';
import {
  UnifiedCommandArbiter,
  shouldRouteToMultimodalIntent,
  stepTabDirection,
} from './lib/humanControlEngine';
import { interpretOfflineIntention } from './lib/intentionEngine';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useAndroidBackNavigation } from './hooks/useAndroidBackNavigation';
import { useVisionEngine } from './hooks/useVisionEngine';
import { useDeviceBridge } from './hooks/useDeviceBridge';
import { NihanLogo } from './components/NihanLogo';
import { SplashScreen } from './components/SplashScreen';
import { GazeCursorOverlay } from './components/GazeCursorOverlay';
import {
  HandsFreeControlHome,
  type ControlActionLog,
} from './components/HandsFreeControlHome';
import { DashboardHome, type VisionTargetView } from './components/DashboardHome';
import { AdminSettingsView } from './components/AdminSettingsView';
import { ChatView } from './components/ChatView';
import { HistoryView } from './components/HistoryView';
import { HumanControlDashboard } from './components/vision/HumanControlDashboard';
import { VoiceControlModule } from './components/vision/VoiceControlModule';
import { AutomationView } from './components/AutomationView';
import { SettingsView } from './components/SettingsView';
import { HelpView } from './components/HelpView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ActionConfirmModal } from './components/ActionConfirmModal';
import { IntentionEngineView } from './components/IntentionEngineView';

function createSession(): ConversationSession {
  const now = new Date().toISOString();
  return {
    id: `sess_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: 'New conversation',
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

function makeTitle(text: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'New conversation';
  return cleaned.length > 48 ? `${cleaned.slice(0, 48)}…` : cleaned;
}

export default function App() {
  const capabilities = useMemo(() => detectBrowserCapabilities(), []);
  const deviceBridge = useDeviceBridge();

  const [activeTab, setActiveTab] = useState<AppTab>('control');
  const [visionTargetView, setVisionTargetView] = useState<VisionTargetView>('dashboard');
  const [visionRequestKey, setVisionRequestKey] = useState<number>(0);
  const [controlBusy, setControlBusy] = useState(false);
  const [clickCount, setClickCount] = useState(0);
  const [controlLog, setControlLog] = useState<ControlActionLog[]>([]);
  const [gestureBanner, setGestureBanner] = useState<{
    label: string;
    action: SuggestedAction;
  } | null>(null);
  // Admin Bearer session token kept strictly in JS/React memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [sessions, setSessions] = useState<ConversationSession[]>(() => {
    const loaded = loadSessions();
    return loaded.length > 0 ? loaded : [createSession()];
  });
  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    const loaded = loadSessions();
    return loaded.length > 0 ? loaded[0].id : '';
  });
  const [auditLog, setAuditLog] = useState<ActionAuditItem[]>(() => loadActionAudit());
  const [voiceHistory, setVoiceHistory] = useState<VoiceCommandEntry[]>(() => loadVoiceHistory());
  const [intentionRules, setIntentionRules] = useState<IntentionRule[]>(() => loadIntentionRules());
  const [customPoses, setCustomPoses] = useState<CustomTrainedPose[]>(() => loadCustomPoses());
  const [calibrationProfile, setCalibrationProfile] = useState<IntentionCalibrationProfile>(() =>
    loadCalibrationProfile()
  );
  const intentionTriggeredRef = useRef<
    ((rule: IntentionRule, confidencePct: number, cueSummary: string) => void) | null
  >(null);
  const arbiterRef = useRef<UnifiedCommandArbiter>(new UnifiedCommandArbiter());
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const pendingActionRef = useRef<{ action: SuggestedAction; sourceMessageId?: string } | null>(null);
  const gestureBannerRef = useRef(gestureBanner);
  gestureBannerRef.current = gestureBanner;
  const stopHandsFreeControlRef = useRef<(() => void) | null>(null);
  const handleConfirmActionRef = useRef<((action: SuggestedAction) => void) | null>(null);
  const handleScrollByRef = useRef<((deltaY: number) => void) | null>(null);
  const handleHandMappedActionRef = useRef<
    ((action: HandMappedAction, gestureLabel: string, handedness: string, confidencePct: number) => void) | null
  >(null);
  const handleHeadNavigateRef = useRef<((dir: 'left' | 'right' | 'up' | 'down') => void) | null>(null);
  const handleHeadTiltRollRef = useRef<((dir: 'left' | 'right', rollDeg: number) => void) | null>(null);
  const handleSmileActionRef = useRef<((smilePct: number) => void) | null>(null);
  const voiceSessionActiveRef = useRef(false);
  const voiceRestartTimerRef = useRef<number | null>(null);
  const startVoiceInputRef = useRef<(() => void) | null>(null);

  // Ensure activeSessionId always points to a valid session
  useEffect(() => {
    if (!activeSessionId || !sessions.some((s) => s.id === activeSessionId)) {
      setActiveSessionId(sessions[0].id);
    }
  }, [activeSessionId, sessions]);

  // Persist local data
  useEffect(() => {
    saveSessions(sessions);
  }, [sessions]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveActionAudit(auditLog);
  }, [auditLog]);

  useEffect(() => {
    saveVoiceHistory(voiceHistory);
  }, [voiceHistory]);

  useEffect(() => {
    saveIntentionRules(intentionRules);
  }, [intentionRules]);

  useEffect(() => {
    saveCustomPoses(customPoses);
  }, [customPoses]);

  useEffect(() => {
    saveCalibrationProfile(calibrationProfile);
  }, [calibrationProfile]);

  // Sync light/dark theme class on <html> and mobile browser theme-color
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', settings.theme === 'dark');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', settings.theme === 'dark' ? '#070B19' : '#F4F3FF');
    }
  }, [settings.theme]);

  const isOnline = useOnlineStatus();

  // Server health & permissions
  const [health, setHealth] = useState<ServerHealth>({
    checked: false,
    online: false,
    geminiConfigured: false,
    model: 'gemini-helium',
    lastCheckedAt: null,
  });

  const [permissions, setPermissions] = useState<BrowserPermissions>({
    microphone: 'unknown',
    camera: 'unknown',
    notifications: 'unsupported',
  });

  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const refreshHealth = useCallback(async () => {
    try {
      const res = await fetch(apiUrl('/api/health'), { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setHealth({
        checked: true,
        online: Boolean(data.ok),
        geminiConfigured: Boolean(data.geminiConfigured),
        geminiEnabled: data.geminiEnabled !== false,
        allowActionIntent: data.allowActionIntent !== false,
        maxMessageLength: typeof data.maxMessageLength === 'number' ? data.maxMessageLength : 6000,
        thinkingLevel: data.thinkingLevel || 'low',
        model: data.model || 'gemini-helium',
        lastCheckedAt: new Date().toISOString(),
      });
    } catch (err) {
      setHealth({
        checked: true,
        online: false,
        geminiConfigured: false,
        model: 'gemini-helium',
        lastCheckedAt: new Date().toISOString(),
        error: err instanceof Error ? err.message : 'Network error',
      });
    }
  }, []);

  const refreshPermissions = useCallback(async () => {
    const perms = await queryBrowserPermissions();
    setPermissions(perms);
  }, []);

  useEffect(() => {
    refreshHealth();
    refreshPermissions();
  }, [refreshHealth, refreshPermissions]);

  // Re-check Gemini server health automatically when network comes back online
  useEffect(() => {
    if (isOnline) {
      refreshHealth();
    }
  }, [isOnline, refreshHealth]);

  // Load TTS voices cleanly
  useEffect(() => {
    if (!capabilities.speechSynthesis) return;
    const syncVoices = () => setVoices(getAvailableVoices());
    syncVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', syncVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', syncVoices);
    };
  }, [capabilities.speechSynthesis]);

  // Streaming chat state
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const lastUserPromptRef = useRef<{ text: string; viaVoice: boolean } | null>(null);

  // Voice input state
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const dictationRef = useRef<SpeechRecognitionLike | null>(null);
  const activeVoiceTabRef = useRef<AppTab>('chat');

  const recordVoiceEntry = useCallback((entry: VoiceCommandEntry) => {
    setVoiceHistory((prev) => [entry, ...prev].slice(0, 60));
  }, []);

  // Wake phrase state
  const [wakeStatus, setWakeStatus] = useState<
    'off' | 'listening' | 'paused' | 'error' | 'unsupported'
  >(capabilities.speechRecognition ? 'off' : 'unsupported');
  const [wakeError, setWakeError] = useState<string | null>(null);
  const wakeRecRef = useRef<SpeechRecognitionLike | null>(null);
  const wakeRestartTimerRef = useRef<number | null>(null);

  // TTS state
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [ttsWarning, setTtsWarning] = useState<string | null>(null);
  const isSpeakingRef = useRef(false);

  // Automation / confirmation modal / timers / wake lock / toast
  const [pendingAction, setPendingAction] = useState<{
    action: SuggestedAction;
    sourceMessageId?: string;
  } | null>(null);
  pendingActionRef.current = pendingAction;
  const [actionBusy, setActionBusy] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const wakeLockSentinelRef = useRef<WakeLockSentinel | null>(null);
  const [timers, setTimers] = useState<ActiveTimer[]>([]);
  const [emergencySignal, setEmergencySignal] = useState(0);
  const [fatigueDismissedAtSec, setFatigueDismissedAtSec] = useState(0);
  const [toast, setToast] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);

  const showToast = useCallback((text: string, kind: 'info' | 'error' = 'info') => {
    setToast({ text, kind });
  }, []);

  const recordControlEvent = useCallback(
    (label: string, source: ControlActionLog['source'], ok = true) => {
      const entry: ControlActionLog = {
        id: `ctl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        label,
        source,
        ok,
        timestamp: new Date().toISOString(),
      };
      setControlLog((prev) => [entry, ...prev].slice(0, 30));
    },
    []
  );

  // Real click execution at gaze cursor coordinates
  const executeGazeClick = useCallback(
    (
      screenX: number,
      screenY: number,
      source: 'blink' | 'voice' | 'gesture' = 'blink',
      reasonLabel?: string
    ) => {
      if (typeof document === 'undefined') return false;
      const el = document.elementFromPoint(screenX, screenY);
      const clickable = el?.closest(
        'button, a, input, select, textarea, [role="button"], [data-gaze-target]'
      ) as HTMLElement | null;
      if (clickable && !clickable.hasAttribute('disabled')) {
        const label =
          clickable.getAttribute('aria-label') ||
          clickable.textContent?.replace(/\s+/g, ' ').trim().slice(0, 40) ||
          clickable.tagName.toLowerCase();
        clickable.click();
        if (capabilities.vibrate) {
          try {
            navigator.vibrate(30);
          } catch {
            // Ignore vibration restrictions
          }
        }
        setClickCount((n) => n + 1);
        recordControlEvent(`${reasonLabel || 'Clicked'} "${label}"`, source, true);
        showToast(`${reasonLabel || 'Clicked'}: ${label}`);
        return true;
      }
      recordControlEvent('No clickable target under cursor', source, false);
      showToast('Aim the gaze cursor over a button before clicking.', 'error');
      return false;
    },
    [capabilities.vibrate, recordControlEvent, showToast]
  );

  const visionEngine = useVisionEngine({
    mediaDevicesSupported: capabilities.mediaDevices,
    secureContext: capabilities.secureContext,
    webglSupported: capabilities.webgl,
    mirror: settings.cameraMirror,
    gestureActionsEnabled: settings.gestureActionsEnabled,
    handCursorEnabled: settings.handCursorEnabled,
    gestureMinConfidence: settings.gestureMinConfidence,
    gestureHoldMs: settings.gestureHoldMs,
    swipeSensitivity: settings.swipeSensitivity,
    handCursorSensitivity: settings.handCursorSensitivity,
    handGestureMap: settings.handGestureMap,
    headNavEnabled: settings.headNavEnabled,
    headNavSensitivity: settings.headNavSensitivity,
    headTiltRollEnabled: settings.headTiltRollEnabled,
    headRollThreshold: settings.headRollThreshold,
    smileActionEnabled: settings.smileActionEnabled,
    gazeCursorEnabled: settings.gazeCursorEnabled,
    pointerMode: settings.pointerMode,
    blinkClickEnabled: settings.blinkClickEnabled,
    blinkClickMode: settings.blinkClickMode,
    cursorSensitivity: settings.cursorSensitivity,
    dwellClickEnabled: settings.dwellClickEnabled,
    dwellTimeMs: settings.dwellTimeMs,
    gazeScrollEnabled: settings.gazeScrollEnabled,
    gazeScrollSpeed: settings.gazeScrollSpeed,
    lowPowerVision: settings.lowPowerVision,
    gazeCursorSize: settings.gazeCursorSize,
    intentionRules,
    customPoses,
    calibrationProfile,
    onPermissionChange: refreshPermissions,
    onGestureActionSuggested: (label, action) => {
      setGestureBanner({ label, action });
      recordControlEvent(`Gesture ready: ${label}`, 'gesture', true);
      showToast(`${label} gesture detected — tap to confirm action.`);
    },
    onIntentionMatched: (rule, confidencePct, cueSummary) => {
      intentionTriggeredRef.current?.(rule, confidencePct, cueSummary);
    },
    onHandGestureAction: (gestureKey, action, handedness, confidencePct) => {
      handleHandMappedActionRef.current?.(action, gestureKey.replace(/_/g, ' '), handedness, confidencePct);
    },
    onSwipeGesture: (direction, action, handedness) => {
      handleHandMappedActionRef.current?.(
        action,
        direction === 'left' ? 'Swipe Left' : direction === 'right' ? 'Swipe Right' : `Swipe ${direction}`,
        handedness,
        92
      );
    },
    onHeadNavigate: (direction) => {
      handleHeadNavigateRef.current?.(direction);
    },
    onHeadTiltRoll: (direction, rollDeg) => {
      handleHeadTiltRollRef.current?.(direction, rollDeg);
    },
    onSmileAction: (smilePct) => {
      handleSmileActionRef.current?.(smilePct);
    },
    onBlinkClick: (x, y, reason) => {
      const gate = arbiterRef.current.tryAcquire('gaze_click', 'eye', 450);
      if (!gate.allowed) return;
      executeGazeClick(
        x,
        y,
        'blink',
        reason === 'dwell' ? 'Dwell-clicked' : 'Blink-clicked'
      );
    },
    onPointerNormalized: (normX, normY) => {
      if (deviceBridge.forwardGazePointer) {
        deviceBridge.sendGazePointerToDesktop(normX, normY);
      }
    },
  });

  const handleAutoCalibrateEyes = useCallback(async () => {
    const startCal = () => {
      showToast(
        settings.uiLanguage === 'bn'
          ? 'স্ক্রিনের মাঝখানে সোজা তাকিয়ে থাকুন — ক্যালিব্রেট হচ্ছে…'
          : 'Look straight at the center of your screen — calibrating…'
      );
      visionEngine.autoCalibrateEyes((updated) => {
        setCalibrationProfile(updated);
        recordControlEvent('Eye tracking auto-calibrated', 'system', true);
        showToast(
          settings.uiLanguage === 'bn'
            ? 'চোখ সফলভাবে ক্যালিব্রেট হয়েছে!'
            : 'Eyes calibrated! Ready for smooth hands-free control.'
        );
      });
    };

    if (!visionEngine.cameraActive) {
      const ok = await visionEngine.startCamera({
        needFace: true,
        needHand: visionEngine.enableHand,
      });
      if (ok) {
        window.setTimeout(startCal, 280);
      }
      return;
    }

    startCal();
  }, [recordControlEvent, settings.uiLanguage, showToast, visionEngine]);

  const handleCalibrateHand = useCallback(async () => {
    const startHandCal = () => {
      showToast(
        settings.uiLanguage === 'bn'
          ? 'হাত ক্যামেরার মাঝখানে স্থির রাখুন — ক্যালিব্রেট হচ্ছে…'
          : 'Hold your hand comfortably in center frame — calibrating…'
      );
      visionEngine.calibrateHand((updated) => {
        setCalibrationProfile(updated);
        recordControlEvent('Hand neutral calibration updated', 'gesture', true);
        showToast(
          settings.uiLanguage === 'bn'
            ? 'হাতের ক্যালিব্রেশন সম্পন্ন হয়েছে!'
            : 'Hand calibrated! Pointing cursor & swipes tuned.'
        );
      });
    };

    if (!visionEngine.cameraActive) {
      const ok = await visionEngine.startCamera({
        needFace: visionEngine.enableFace,
        needHand: true,
      });
      if (ok) {
        window.setTimeout(startHandCal, 320);
      }
      return;
    }

    startHandCal();
  }, [recordControlEvent, settings.uiLanguage, showToast, visionEngine]);

  const handleScrollBy = useCallback(
    (deltaY: number) => {
      const candidates = [
        document.querySelector('[data-control-scroll="true"]') as HTMLElement | null,
        document.querySelector('main [class*="overflow-y-auto"]') as HTMLElement | null,
        document.querySelector('main > div > div') as HTMLElement | null,
        document.querySelector('main > div') as HTMLElement | null,
      ];
      const container = candidates.find(
        (el): el is HTMLElement => Boolean(el && el.scrollHeight > el.clientHeight + 8)
      );
      if (container) {
        container.scrollBy({ top: deltaY, behavior: 'smooth' });
      } else {
        window.scrollBy({ top: deltaY, behavior: 'smooth' });
      }
      recordControlEvent(deltaY > 0 ? 'Scrolled down' : 'Scrolled up', 'voice', true);
    },
    [recordControlEvent]
  );

  const handleRequestFullscreenToggle = useCallback(async () => {
    if (!capabilities.fullscreen) {
      showToast('Fullscreen API is not supported in this browser.', 'error');
      return;
    }
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        recordControlEvent('Exited fullscreen', 'system', true);
      } else {
        await document.documentElement.requestFullscreen();
        recordControlEvent('Entered fullscreen', 'system', true);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Fullscreen toggle failed.', 'error');
    }
  }, [capabilities.fullscreen, recordControlEvent, showToast]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Monitor countdown timers
  useEffect(() => {
    if (timers.length === 0) return;
    const interval = window.setInterval(() => {
      const now = Date.now();
      const finished = timers.filter((t) => now >= t.endsAt);
      if (finished.length > 0) {
        setTimers((prev) => prev.filter((t) => now < t.endsAt));
        playTimerChime();
        for (const f of finished) {
          showToast(`Timer complete: ${f.label}`);
          if ('Notification' in window && Notification.permission === 'granted') {
            try {
              new Notification('NIHAN AI Timer', { body: `${f.label} has finished.` });
            } catch {
              // Ignore notification error
            }
          }
        }
      }
    }, 500);
    return () => window.clearInterval(interval);
  }, [timers, showToast]);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) || sessions[0],
    [sessions, activeSessionId]
  );

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const effectiveOffline =
    settings.brainMode === 'offline' ||
    (settings.brainMode === 'auto' &&
      (!isOnline || (health.checked && (!health.online || !health.geminiConfigured))));

  // Text-to-speech playback
  const stopSpeaking = useCallback(() => {
    if (capabilities.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMessageId(null);
    isSpeakingRef.current = false;
  }, [capabilities.speechSynthesis]);

  const speakText = useCallback(
    (text: string, messageId?: string) => {
      if (!capabilities.speechSynthesis) {
        setTtsWarning('Text-to-speech is not supported in this browser.');
        return;
      }

      window.speechSynthesis.cancel();
      const clean = stripMarkdownForSpeech(text);
      if (!clean) return;

      const available = voices.length > 0 ? voices : getAvailableVoices();
      const { voice, missingBengaliVoice } = pickBestVoice(
        clean,
        available,
        settings.ttsVoiceURI
      );

      if (missingBengaliVoice) {
        setTtsWarning(
          'No Bengali (বাংলা) TTS voice pack was found on this device. Install a Bengali voice in Android/OS Speech settings for natural pronunciation.'
        );
      } else {
        setTtsWarning(null);
      }

      const utterance = new SpeechSynthesisUtterance(clean);
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
      } else {
        utterance.lang = detectBengali(clean) ? 'bn-BD' : 'en-US';
      }
      utterance.rate = settings.ttsRate;
      utterance.pitch = settings.ttsPitch;

      isSpeakingRef.current = true;
      setSpeakingMessageId(messageId || 'preview');

      utterance.onend = () => {
        isSpeakingRef.current = false;
        setSpeakingMessageId(null);
      };
      utterance.onerror = () => {
        isSpeakingRef.current = false;
        setSpeakingMessageId(null);
      };

      window.speechSynthesis.speak(utterance);
    },
    [capabilities.speechSynthesis, settings.ttsPitch, settings.ttsRate, settings.ttsVoiceURI, voices]
  );

  // Append or update message helper
  const appendMessage = useCallback(
    (sessionId: string, message: ChatMessage, updateTitleFrom?: string) => {
      setSessions((prev) =>
        prev.map((sess) => {
          if (sess.id !== sessionId) return sess;
          const nextTitle =
            sess.messages.length === 0 && updateTitleFrom
              ? makeTitle(updateTitleFrom)
              : sess.title;
          return {
            ...sess,
            title: nextTitle,
            updatedAt: new Date().toISOString(),
            messages: [...sess.messages, message],
          };
        })
      );
    },
    []
  );

  const attachActionToMessage = useCallback(
    (sessionId: string, messageId: string, action: SuggestedAction) => {
      setSessions((prev) =>
        prev.map((sess) => {
          if (sess.id !== sessionId) return sess;
          return {
            ...sess,
            messages: sess.messages.map((m) =>
              m.id === messageId ? { ...m, suggestedAction: action } : m
            ),
          };
        })
      );
    },
    []
  );

  // Send message via SSE streaming Gemini endpoint
  const sendMessage = useCallback(
    async (rawText: string, viaVoice = false) => {
      const text = rawText.trim();
      if (!text || isStreaming) return;

      // Instant local hands-free device control commands (Bengali & English, works offline!)
      const lower = text.toLowerCase();
      if (/\b(stop control|stop camera|stop tracking|emergency stop)\b/.test(lower) || /(কন্ট্রোল বন্ধ|ক্যামেরা বন্ধ|সব বন্ধ করো)/.test(text)) {
        arbiterRef.current.triggerEmergencyStop(1800);
        voiceSessionActiveRef.current = false;
        visionEngine.stopCamera();
        stopSpeaking();
        setGestureBanner(null);
        recordControlEvent('Stopped hands-free control', 'voice', true);
        showToast('Hands-free control stopped.');
        return;
      }
      if (/\b(start control|start camera|start tracking)\b/.test(lower) || /(কন্ট্রোল চালু|ক্যামেরা চালু)/.test(text)) {
        arbiterRef.current.clearEmergencyStop();
        visionEngine.startCamera();
        recordControlEvent('Started camera tracking', 'voice', true);
        return;
      }

      // Unified OS-wide command parsing (Android Accessibility / Windows Desktop Agent)
      const osCmd = parseVoiceDeviceCommand(text, 'voice');
      if (osCmd) {
        const res = await deviceBridge.dispatchDeviceCommand(osCmd, (action) =>
          setPendingAction({ action })
        );
        if (res.pendingConfirmation) {
          recordControlEvent(`OS action confirmation opened: ${osCmd.label}`, 'voice', true);
          showToast(`Confirm OS action: ${osCmd.label}`);
        } else {
          recordControlEvent(`${osCmd.label}: ${res.detail}`, 'voice', res.ok);
          showToast(res.detail, res.ok ? 'info' : 'error');
        }
        return;
      }

      // Multimodal AI Intent Control Engine for contextual / indirect Bengali & English commands
      if (shouldRouteToMultimodalIntent(text, visionEngine.hoveredTargetLabel)) {
        const recentHistory = activeSession.messages
          .filter((m) => !m.error)
          .slice(-6)
          .map((m) => ({ role: m.role, text: m.content.slice(0, 220) }));

        let intentResult: IntentionInterpretationResult | null = null;
        if (!effectiveOffline && isOnline) {
          try {
            const resp = await fetch(apiUrl('/api/intention-interpret'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                text,
                language: settings.responseLanguage,
                recentHistory,
                multimodalContext: visionEngine.signalSnapshot,
                customRules: intentionRules
                  .filter((r) => r.enabled)
                  .slice(0, 15)
                  .map((r) => ({
                    name: r.name,
                    actionKind: r.action.kind,
                    actionValue: r.action.value || '',
                  })),
              }),
            });
            if (resp.ok) {
              intentResult = (await resp.json()) as IntentionInterpretationResult;
            }
          } catch {
            // Fall through gracefully to offline intention engine
          }
        }
        if (!intentResult) {
          intentResult = interpretOfflineIntention(
            text,
            intentionRules,
            visionEngine.signalSnapshot,
            settings.responseLanguage
          );
        }

        if (intentResult && intentResult.actionKind !== 'none' && intentResult.confidencePct >= 62) {
          if (intentResult.actionKind !== 'run_ai_prompt') {
            if (viaVoice) {
              recordVoiceEntry({
                id: `voc_${Date.now()}`,
                transcript: text,
                response: intentResult.spokenReply || intentResult.interpretedIntent,
                language: detectBengali(text) ? 'bn' : 'en',
                mode: intentResult.source,
                timestamp: new Date().toISOString(),
              });
            }
            if ((settings.autoSpeakReplies || viaVoice) && intentResult.spokenReply) {
              speakText(intentResult.spokenReply);
            }
            const needsConfirm =
              intentResult.actionKind === 'os_click' ||
              intentResult.actionKind === 'os_type_text' ||
              intentResult.actionKind === 'os_switch_window';
            intentionTriggeredRef.current?.(
              {
                id: `intent_${Date.now()}`,
                name: intentResult.interpretedIntent,
                enabled: true,
                requireConfirm: needsConfirm,
                holdMs: 0,
                condition: {
                  handGesture: 'any',
                  headTilt: 'any',
                  eyeGaze: 'any',
                  blinkPattern: 'any',
                  facialCue: 'any',
                },
                action: {
                  kind: intentResult.actionKind,
                  label: intentResult.interpretedIntent,
                  value: intentResult.actionValue,
                },
              },
              intentResult.confidencePct,
              intentResult.source === 'gemini' ? 'Gemini Intent' : 'Offline Intent'
            );
            return;
          }
        }
      }

      const sessionId = activeSession.id;
      const priorHistory = activeSession.messages
        .filter((m) => !m.error)
        .slice(-14)
        .map((m) => ({ role: m.role, content: m.content }));

      lastUserPromptRef.current = { text, viaVoice };
      setChatError(null);
      stopSpeaking();

      const userMsg: ChatMessage = {
        id: `msg_${Date.now()}_u`,
        role: 'user',
        content: text,
        timestamp: new Date().toISOString(),
        language: detectBengali(text) ? 'bn' : 'en',
        viaVoice,
      };
      appendMessage(sessionId, userMsg, text);

      const handleOfflineReply = (prefixNotice?: string) => {
        const res = runOfflineCommand(text, settings.responseLanguage);
        if (res.switchTheme) {
          updateSettings({ theme: res.switchTheme });
        }
        const finalReply = prefixNotice ? `${prefixNotice}\n\n${res.reply}` : res.reply;
        const assistantId = `msg_${Date.now()}_off`;
        const replyLang = detectBengali(finalReply) ? 'bn' : 'en';
        appendMessage(sessionId, {
          id: assistantId,
          role: 'assistant',
          content: finalReply,
          timestamp: new Date().toISOString(),
          language: replyLang,
          source: 'offline',
          suggestedAction: res.suggestedAction,
        });
        if (viaVoice) {
          recordVoiceEntry({
            id: assistantId,
            transcript: text,
            response: finalReply,
            language: detectBengali(text) ? 'bn' : replyLang,
            mode: 'offline',
            timestamp: new Date().toISOString(),
            suggestedAction: res.suggestedAction,
          });
        }
        if (settings.autoSpeakReplies || viaVoice) {
          speakText(res.reply, assistantId);
        }
      };

      // Use local Offline AI Mode when selected or when auto-fallback detects no connection
      if (effectiveOffline) {
        handleOfflineReply();
        return;
      }

      setIsStreaming(true);
      setStreamingText('');

      const controller = new AbortController();
      abortRef.current = controller;

      // Kick off lightweight structured intent detection in parallel (never executes automatically!)
      const intentPromise = fetch(apiUrl('/api/action-intent'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text }),
        signal: controller.signal,
      })
        .then((r) => (r.ok ? r.json() : { action: null }))
        .then((d) => (d?.action as SuggestedAction | null) || null)
        .catch(() => null);

      let accumulated = '';
      let streamFailed = false;

      try {
        const res = await fetch(apiUrl('/api/chat/stream'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            history: priorHistory,
            language: settings.responseLanguage,
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(errBody.error || `Server error (HTTP ${res.status}).`);
        }

        if (!res.body) {
          throw new Error('Streaming response body unavailable.');
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const chunks = buffer.split('\n\n');
          buffer = chunks.pop() || '';

          for (const chunk of chunks) {
            const lines = chunk.split('\n');
            let eventType = 'message';
            let dataRaw = '';
            for (const line of lines) {
              if (line.startsWith('event:')) eventType = line.slice(6).trim();
              else if (line.startsWith('data:')) dataRaw += line.slice(5).trim();
            }
            if (!dataRaw) continue;
            let parsed: Record<string, unknown> = {};
            try {
              parsed = JSON.parse(dataRaw);
            } catch {
              continue;
            }
            if (eventType === 'delta' && typeof parsed.text === 'string') {
              accumulated += parsed.text;
              setStreamingText(accumulated);
            } else if (eventType === 'error') {
              streamFailed = true;
              throw new Error(
                typeof parsed.message === 'string'
                  ? parsed.message
                  : 'Gemini returned an error.'
              );
            }
          }
        }

        const finalContent = accumulated.trim();
        if (!finalContent) {
          throw new Error('No reply received from Gemini. Please try again.');
        }

        const assistantId = `msg_${Date.now()}_a`;
        const replyLang = detectBengali(finalContent) ? 'bn' : 'en';
        const assistantMsg: ChatMessage = {
          id: assistantId,
          role: 'assistant',
          content: finalContent,
          timestamp: new Date().toISOString(),
          language: replyLang,
          source: 'gemini',
        };
        appendMessage(sessionId, assistantMsg);

        if (viaVoice) {
          recordVoiceEntry({
            id: assistantId,
            transcript: text,
            response: finalContent,
            language: detectBengali(text) ? 'bn' : replyLang,
            mode: 'gemini',
            timestamp: new Date().toISOString(),
          });
        }

        if (settings.autoSpeakReplies || viaVoice) {
          speakText(finalContent, assistantId);
        }

        const suggested = await intentPromise;
        if (suggested) {
          attachActionToMessage(sessionId, assistantId, suggested);
          if (viaVoice) {
            setVoiceHistory((prev) =>
              prev.map((item) =>
                item.id === assistantId ? { ...item, suggestedAction: suggested } : item
              )
            );
          }
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          if (accumulated.trim()) {
            appendMessage(sessionId, {
              id: `msg_${Date.now()}_a`,
              role: 'assistant',
              content: accumulated.trim(),
              timestamp: new Date().toISOString(),
              language: detectBengali(accumulated) ? 'bn' : 'en',
              source: 'gemini',
            });
          }
        } else if (settings.brainMode === 'auto' && !accumulated.trim()) {
          // Automatic graceful fallback to Offline AI Mode on network/server failure
          const isBn =
            settings.responseLanguage === 'bn' ||
            (settings.responseLanguage === 'auto' && detectBengali(text));
          const notice = isBn
            ? '*ইন্টারনেট বা Gemini সার্ভারে সংযোগ করা যায়নি — স্বয়ংক্রিয়ভাবে অফলাইন মোডে উত্তর দেওয়া হলো:*'
            : '*Gemini could not be reached — switched automatically to Offline Mode:*';
          handleOfflineReply(notice);
          showToast('Switched to Offline Mode for this reply.');
        } else {
          const message =
            err instanceof Error ? err.message : 'Unable to reach Gemini right now.';
          setChatError(message);
          if (!streamFailed || !accumulated.trim()) {
            appendMessage(sessionId, {
              id: `msg_${Date.now()}_e`,
              role: 'assistant',
              content: message,
              timestamp: new Date().toISOString(),
              error: true,
            });
          }
        }
      } finally {
        abortRef.current = null;
        setIsStreaming(false);
        setStreamingText('');
      }
    },
    [
      activeSession,
      appendMessage,
      attachActionToMessage,
      deviceBridge,
      effectiveOffline,
      intentionRules,
      isOnline,
      isStreaming,
      recordControlEvent,
      recordVoiceEntry,
      settings.autoSpeakReplies,
      settings.brainMode,
      settings.responseLanguage,
      showToast,
      speakText,
      stopSpeaking,
      updateSettings,
      visionEngine,
    ]
  );

  const handleStopStreaming = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const handleRetryLast = useCallback(() => {
    const last = lastUserPromptRef.current;
    if (!last || isStreaming) return;
    sendMessage(last.text, last.viaVoice);
  }, [isStreaming, sendMessage]);

  const handleNewChat = useCallback(() => {
    abortRef.current?.abort();
    stopSpeaking();
    setChatError(null);
    const fresh = createSession();
    setSessions((prev) => [fresh, ...prev]);
    setActiveSessionId(fresh.id);
    setActiveTab('chat');
  }, [stopSpeaking]);

  // Single-utterance or continuous voice input
  const stopVoiceInput = useCallback(() => {
    voiceSessionActiveRef.current = false;
    if (voiceRestartTimerRef.current) {
      window.clearTimeout(voiceRestartTimerRef.current);
      voiceRestartTimerRef.current = null;
    }
    try {
      dictationRef.current?.stop();
    } catch {
      // Ignore stop error
    }
    dictationRef.current = null;
    setIsListening(false);
    setInterimTranscript('');
  }, []);

  const handleRequestMicPermission = useCallback(async () => {
    setVoiceError(null);
    if (!capabilities.secureContext) {
      setVoiceError('Microphone requires HTTPS (or localhost). Open this app over HTTPS on Android Chrome.');
      return;
    }
    if (!capabilities.mediaDevices) {
      setVoiceError('This browser does not support microphone access (getUserMedia).');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      await refreshPermissions();
      showToast('Microphone permission granted.');
    } catch (err) {
      await refreshPermissions();
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        setVoiceError(
          'Microphone permission was denied. In Android Chrome: tap the address-bar lock/tune icon → Permissions → Microphone → Allow.'
        );
      } else if (err instanceof DOMException && err.name === 'NotFoundError') {
        setVoiceError('No microphone was detected on this device.');
      } else {
        setVoiceError(
          err instanceof Error ? err.message : 'Unable to request microphone permission.'
        );
      }
    }
  }, [capabilities.mediaDevices, capabilities.secureContext, refreshPermissions, showToast]);

  const startVoiceInput = useCallback(() => {
    if (!capabilities.speechRecognition) {
      setVoiceError(
        'Speech recognition is not supported in this browser. Try Android Chrome or desktop Chrome.'
      );
      return;
    }

    arbiterRef.current.clearEmergencyStop();
    voiceSessionActiveRef.current = true;
    activeVoiceTabRef.current = activeTab;
    stopSpeaking();
    setVoiceError(null);
    setInterimTranscript('');

    if (voiceRestartTimerRef.current) {
      window.clearTimeout(voiceRestartTimerRef.current);
      voiceRestartTimerRef.current = null;
    }

    // Pause wake listener cleanly so the microphone isn't contested
    if (wakeRecRef.current) {
      try {
        wakeRecRef.current.abort();
      } catch {
        // Ignore
      }
      wakeRecRef.current = null;
    }

    const rec = createSpeechRecognition();
    if (!rec) {
      setVoiceError('Unable to initialize SpeechRecognition in this browser.');
      return;
    }

    rec.lang = settings.speechLocale;
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    let finalTranscript = '';
    let hadFatalMicError = false;

    rec.onstart = () => {
      setIsListening(true);
      setVoiceError(null);
    };

    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const text = res[0]?.transcript || '';
        if (res.isFinal) finalTranscript += `${text} `;
        else interim += text;
      }
      setInterimTranscript((finalTranscript + interim).trim());
    };

    rec.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        hadFatalMicError = true;
        voiceSessionActiveRef.current = false;
      }
      if (event.error !== 'aborted' && event.error !== 'no-speech') {
        setVoiceError(humanizeSpeechError(event.error));
      }
      setIsListening(false);
      refreshPermissions();
    };

    rec.onend = () => {
      setIsListening(false);
      dictationRef.current = null;
      refreshPermissions();
      const spoken = finalTranscript.trim();
      setInterimTranscript('');
      if (spoken) {
        // Stay inside Control Home / Smart Voice / Intention / Vision when voice was started there
        if (
          activeVoiceTabRef.current !== 'voice' &&
          activeVoiceTabRef.current !== 'vision' &&
          activeVoiceTabRef.current !== 'control' &&
          activeVoiceTabRef.current !== 'intention'
        ) {
          setActiveTab('chat');
        }
        sendMessage(spoken, true);
      }

      if (
        !hadFatalMicError &&
        voiceSessionActiveRef.current &&
        settingsRef.current.continuousVoiceEnabled &&
        !arbiterRef.current.isEmergencyStopped() &&
        document.visibilityState === 'visible' &&
        !isSpeakingRef.current
      ) {
        voiceRestartTimerRef.current = window.setTimeout(() => {
          if (voiceSessionActiveRef.current && !isSpeakingRef.current && !arbiterRef.current.isEmergencyStopped()) {
            startVoiceInputRef.current?.();
          }
        }, 420);
      }
    };

    dictationRef.current = rec;
    try {
      rec.start();
    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : 'Failed to start microphone.');
      setIsListening(false);
      voiceSessionActiveRef.current = false;
    }
  }, [
    activeTab,
    capabilities.speechRecognition,
    refreshPermissions,
    sendMessage,
    settings.speechLocale,
    stopSpeaking,
  ]);

  startVoiceInputRef.current = startVoiceInput;

  // Resume continuous voice automatically once TTS playback completes
  useEffect(() => {
    if (
      !speakingMessageId &&
      voiceSessionActiveRef.current &&
      settings.continuousVoiceEnabled &&
      !isListening &&
      !arbiterRef.current.isEmergencyStopped() &&
      document.visibilityState === 'visible'
    ) {
      const t = window.setTimeout(() => {
        if (voiceSessionActiveRef.current && !isSpeakingRef.current && !arbiterRef.current.isEmergencyStopped()) {
          startVoiceInputRef.current?.();
        }
      }, 360);
      return () => window.clearTimeout(t);
    }
  }, [isListening, settings.continuousVoiceEnabled, speakingMessageId]);

  const handleToggleVoiceInput = useCallback(() => {
    if (isListening || voiceSessionActiveRef.current) stopVoiceInput();
    else startVoiceInput();
  }, [isListening, startVoiceInput, stopVoiceInput]);

  // Wake-up phrase continuous listener (honest active-tab-only implementation)
  useEffect(() => {
    if (!capabilities.speechRecognition) {
      setWakeStatus('unsupported');
      return;
    }

    if (!settings.wakePhraseEnabled) {
      setWakeStatus('off');
      setWakeError(null);
      if (wakeRestartTimerRef.current) {
        window.clearTimeout(wakeRestartTimerRef.current);
        wakeRestartTimerRef.current = null;
      }
      if (wakeRecRef.current) {
        try {
          wakeRecRef.current.abort();
        } catch {
          // Ignore
        }
        wakeRecRef.current = null;
      }
      return;
    }

    // Pause while user is dictating, generating, or speaking via TTS
    if (isListening || isStreaming || speakingMessageId) {
      setWakeStatus('paused');
      if (wakeRecRef.current) {
        try {
          wakeRecRef.current.abort();
        } catch {
          // Ignore
        }
        wakeRecRef.current = null;
      }
      return;
    }

    let cancelled = false;
    const targetPhrase = settings.wakePhrase.trim().toLowerCase();
    if (!targetPhrase) {
      setWakeStatus('off');
      return;
    }

    const startWakeLoop = () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      const rec = createSpeechRecognition();
      if (!rec) {
        setWakeStatus('unsupported');
        return;
      }

      rec.lang = settings.wakePhraseLocale;
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        if (!cancelled) {
          setWakeStatus('listening');
          setWakeError(null);
        }
      };

      rec.onresult = (event) => {
        if (cancelled || isSpeakingRef.current) return;
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = (event.results[i][0]?.transcript || '').toLowerCase().trim();
          const idx = transcript.indexOf(targetPhrase);
          if (idx >= 0) {
            const after = transcript.slice(idx + targetPhrase.length).trim();
            try {
              rec.abort();
            } catch {
              // Ignore
            }
            wakeRecRef.current = null;
            if (after.length >= 3 && event.results[i].isFinal) {
              setActiveTab('chat');
              sendMessage(after, true);
            } else {
              showToast(`Wake phrase "${settings.wakePhrase}" heard — listening.`);
              window.setTimeout(() => startVoiceInput(), 180);
            }
            return;
          }
        }
      };

      rec.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setWakeStatus('error');
          setWakeError(humanizeSpeechError(event.error));
          cancelled = true;
          updateSettings({ wakePhraseEnabled: false });
          refreshPermissions();
        } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
          setWakeError(humanizeSpeechError(event.error));
        }
      };

      rec.onend = () => {
        wakeRecRef.current = null;
        if (!cancelled && document.visibilityState === 'visible') {
          wakeRestartTimerRef.current = window.setTimeout(startWakeLoop, 450);
        }
      };

      wakeRecRef.current = rec;
      try {
        rec.start();
      } catch {
        setWakeStatus('paused');
      }
    };

    startWakeLoop();

    return () => {
      cancelled = true;
      if (wakeRestartTimerRef.current) {
        window.clearTimeout(wakeRestartTimerRef.current);
        wakeRestartTimerRef.current = null;
      }
      if (wakeRecRef.current) {
        try {
          wakeRecRef.current.abort();
        } catch {
          // Ignore
        }
        wakeRecRef.current = null;
      }
    };
  }, [
    capabilities.speechRecognition,
    isListening,
    isStreaming,
    refreshPermissions,
    sendMessage,
    settings.wakePhrase,
    settings.wakePhraseEnabled,
    settings.wakePhraseLocale,
    showToast,
    speakingMessageId,
    startVoiceInput,
    updateSettings,
  ]);

  // Execute confirmed browser actions
  const logAudit = useCallback(
    (action: SuggestedAction, status: ActionAuditItem['status'], detail: string) => {
      setAuditLog((prev) => [
        {
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          actionType: action.type,
          label: action.label,
          status,
          detail,
          timestamp: new Date().toISOString(),
        },
        ...prev,
      ]);
    },
    []
  );

  const handleConfirmAction = useCallback(
    async (action: SuggestedAction) => {
      const sourceMessageId = pendingAction?.sourceMessageId;
      setActionBusy(true);

      try {
        switch (action.type) {
          case 'notify': {
            if (!capabilities.notifications) throw new Error('Notifications API not supported.');
            let perm = Notification.permission;
            if (perm === 'default') perm = await Notification.requestPermission();
            refreshPermissions();
            if (perm !== 'granted') throw new Error('Notification permission was denied.');
            new Notification(String(action.payload?.title || 'NIHAN AI'), {
              body: String(action.payload?.body || 'Action confirmed.'),
            });
            logAudit(action, 'executed', 'Browser notification displayed.');
            showToast('Notification sent.');
            break;
          }
          case 'copy': {
            if (!capabilities.clipboard) throw new Error('Clipboard API not available.');
            const text = String(action.payload?.text || '');
            await navigator.clipboard.writeText(text);
            logAudit(action, 'executed', `Copied ${text.length} character(s) to clipboard.`);
            showToast('Copied to clipboard.');
            break;
          }
          case 'timer': {
            const seconds = Math.max(5, Math.min(86400, Number(action.payload?.seconds) || 60));
            const label = String(action.payload?.title || `${Math.round(seconds / 60) || 1}-min Timer`);
            setTimers((prev) => [
              {
                id: `tmr_${Date.now()}`,
                label,
                totalSeconds: seconds,
                endsAt: Date.now() + seconds * 1000,
              },
              ...prev,
            ]);
            logAudit(action, 'executed', `Started timer "${label}" for ${seconds}s.`);
            showToast(`Timer started (${seconds}s).`);
            setActiveTab('automation');
            break;
          }
          case 'vibrate': {
            if (!capabilities.vibrate) throw new Error('Vibration API not supported on this device.');
            navigator.vibrate([120, 60, 80]);
            logAudit(action, 'executed', 'Haptic vibration pulse triggered.');
            showToast('Device vibrated.');
            break;
          }
          case 'wakelock': {
            if (!capabilities.wakeLock) throw new Error('Screen Wake Lock API not supported.');
            if (wakeLockSentinelRef.current) {
              await wakeLockSentinelRef.current.release();
              wakeLockSentinelRef.current = null;
              setWakeLockActive(false);
              logAudit(action, 'executed', 'Screen wake lock released.');
              showToast('Screen wake lock released.');
            } else {
              const sentinel = await navigator.wakeLock.request('screen');
              wakeLockSentinelRef.current = sentinel;
              setWakeLockActive(true);
              sentinel.addEventListener('release', () => {
                setWakeLockActive(false);
                wakeLockSentinelRef.current = null;
              });
              logAudit(action, 'executed', 'Screen wake lock acquired.');
              showToast('Screen will stay awake while tab is visible.');
            }
            break;
          }
          case 'fullscreen': {
            if (!capabilities.fullscreen) throw new Error('Fullscreen API not supported.');
            if (document.fullscreenElement) {
              await document.exitFullscreen();
              logAudit(action, 'executed', 'Exited fullscreen mode.');
              showToast('Exited fullscreen.');
            } else {
              await document.documentElement.requestFullscreen();
              logAudit(action, 'executed', 'Entered fullscreen mode.');
              showToast('Entered fullscreen.');
            }
            break;
          }
          case 'battery': {
            const nav = navigator as unknown as {
              getBattery?: () => Promise<{ level: number; charging: boolean }>;
            };
            if (typeof nav.getBattery !== 'function') {
              throw new Error('Battery Status API is not supported in this browser.');
            }
            const battery = await nav.getBattery();
            const pct = Math.round(battery.level * 100);
            const detail = `Battery: ${pct}% (${battery.charging ? 'Charging' : 'On battery'}).`;
            logAudit(action, 'executed', detail);
            showToast(detail);
            break;
          }
          case 'share': {
            if (!capabilities.share) throw new Error('Web Share API not supported.');
            await navigator.share({
              title: 'NIHAN AI',
              text: String(action.payload?.text || 'Shared from NIHAN AI'),
            });
            logAudit(action, 'executed', 'Native share sheet completed.');
            break;
          }
          case 'open_url': {
            logAudit(action, 'executed', `User opened link: ${String(action.payload?.url || '')}`);
            showToast('Link opened in a new tab.');
            break;
          }
          case 'navigate': {
            const tab = String(action.payload?.tab || 'chat') as AppTab;
            if (
              [
                'control',
                'intention',
                'dashboard',
                'chat',
                'voice',
                'history',
                'vision',
                'automation',
                'settings',
                'admin',
                'help',
              ].includes(tab)
            ) {
              setActiveTab(tab);
              logAudit(action, 'executed', `Switched view to ${tab}.`);
            }
            break;
          }
          case 'download_notes': {
            const md = exportSessionsAsMarkdown(sessions);
            triggerFileDownload(
              `nihan-ai-history-${new Date().toISOString().slice(0, 10)}.md`,
              md,
              'text/markdown;charset=utf-8'
            );
            logAudit(action, 'executed', 'Exported Markdown conversation history.');
            showToast('Notes downloaded.');
            break;
          }
          case 'device_command': {
            const p = action.payload || {};
            const cmd: DeviceCommand = {
              action: String(p.action || 'os_click') as DeviceCommandAction,
              source: (String(p.source || 'manual') as DeviceCommandSource),
              label: action.label,
              description: action.description,
              direction: p.direction ? (String(p.direction) as 'up' | 'down' | 'left' | 'right') : undefined,
              normX: typeof p.normX === 'number' ? p.normX : undefined,
              normY: typeof p.normY === 'number' ? p.normY : undefined,
              button: p.button ? (String(p.button) as 'left' | 'right' | 'double') : undefined,
              text: typeof p.text === 'string' ? p.text : undefined,
              key: typeof p.key === 'string' ? p.key : undefined,
              handle: typeof p.handle === 'number' ? p.handle : undefined,
              query: typeof p.query === 'string' ? p.query : undefined,
              app: typeof p.app === 'string' ? p.app : undefined,
              amount: typeof p.amount === 'number' ? p.amount : undefined,
              confirmed: true,
            };
            const res = await deviceBridge.dispatchDeviceCommand(cmd);
            if (!res.ok) {
              throw new Error(res.detail);
            }
            logAudit(action, 'executed', res.detail);
            recordControlEvent(`${cmd.label} executed`, cmd.source === 'voice' ? 'voice' : 'gesture', true);
            showToast(res.detail);
            break;
          }
        }

        if (sourceMessageId) {
          setSessions((prev) =>
            prev.map((sess) => ({
              ...sess,
              messages: sess.messages.map((m) =>
                m.id === sourceMessageId ? { ...m, actionExecuted: true } : m
              ),
            }))
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Action failed.';
        logAudit(action, 'failed', msg);
        showToast(msg, 'error');
      } finally {
        setActionBusy(false);
        setPendingAction(null);
      }
    },
    [capabilities, deviceBridge, logAudit, pendingAction, recordControlEvent, refreshPermissions, sessions, showToast]
  );

  const handleCancelAction = useCallback(() => {
    if (pendingAction) {
      logAudit(pendingAction.action, 'cancelled', 'User cancelled before execution.');
    }
    setPendingAction(null);
  }, [logAudit, pendingAction]);

  const { goBack, canGoBack } = useAndroidBackNavigation({
    activeTab,
    hasModalOpen: Boolean(pendingAction),
    onCloseModal: handleCancelAction,
    onNavigateTab: setActiveTab,
    onAtRootBack: () => showToast('Press back again to exit Nihan AI.'),
  });

  const handleEmergencyStop = useCallback(async () => {
    arbiterRef.current.triggerEmergencyStop(1800);
    // 1. Abort Gemini streaming
    abortRef.current?.abort();
    // 2. Stop voice dictation
    stopVoiceInput();
    // 3. Disable wake phrase listener
    if (settings.wakePhraseEnabled) {
      updateSettings({ wakePhraseEnabled: false });
    }
    if (wakeRecRef.current) {
      try {
        wakeRecRef.current.abort();
      } catch {
        // Ignore
      }
      wakeRecRef.current = null;
    }
    // 4. Stop text-to-speech playback
    stopSpeaking();
    // 5. Release screen wake lock if held
    if (wakeLockSentinelRef.current) {
      try {
        await wakeLockSentinelRef.current.release();
      } catch {
        // Ignore
      }
      wakeLockSentinelRef.current = null;
      setWakeLockActive(false);
    }
    // 6. Clear pending confirmation modal
    setPendingAction(null);
    // 7. Signal camera & MediaPipe vision modules to shut down immediately
    visionEngine.stopCamera();
    setGestureBanner(null);
    setEmergencySignal((n) => n + 1);
    refreshPermissions();
    recordControlEvent('Emergency Stop activated', 'system', true);
    showToast('Emergency Stop activated: camera, voice, TTS, and wake lock halted.');
  }, [
    recordControlEvent,
    refreshPermissions,
    settings.wakePhraseEnabled,
    showToast,
    stopSpeaking,
    stopVoiceInput,
    updateSettings,
    visionEngine,
  ]);

  const startHandsFreeControl = useCallback(async () => {
    arbiterRef.current.clearEmergencyStop();
    setControlBusy(true);
    try {
      const ok = await visionEngine.startCamera();
      if (ok) {
        recordControlEvent('Hands-free camera control started', 'system', true);
      } else {
        recordControlEvent('Camera start failed or denied', 'system', false);
      }
      if (capabilities.speechRecognition && !isListening) {
        startVoiceInput();
      }
    } finally {
      setControlBusy(false);
    }
  }, [capabilities.speechRecognition, isListening, recordControlEvent, startVoiceInput, visionEngine]);

  const stopHandsFreeControl = useCallback(() => {
    arbiterRef.current.triggerEmergencyStop(1800);
    visionEngine.stopCamera();
    stopVoiceInput();
    stopSpeaking();
    setGestureBanner(null);
    recordControlEvent('Hands-free control stopped', 'system', true);
    showToast('Hands-free control stopped.');
  }, [recordControlEvent, showToast, stopSpeaking, stopVoiceInput, visionEngine]);

  stopHandsFreeControlRef.current = stopHandsFreeControl;
  handleConfirmActionRef.current = handleConfirmAction;
  handleScrollByRef.current = handleScrollBy;

  const executeIntentionAction = useCallback(
    (
      kind: IntentionActionKind,
      value: string,
      label: string,
      requireConfirm: boolean,
      confidencePct?: number
    ) => {
      const confNote = typeof confidencePct === 'number' ? ` (${confidencePct}% conf)` : '';
      const validTabs: AppTab[] = [
        'control',
        'intention',
        'dashboard',
        'chat',
        'voice',
        'history',
        'vision',
        'automation',
        'settings',
        'admin',
        'help',
      ];

      const requestConfirm = (action: SuggestedAction) => {
        setGestureBanner({ label: `${label}${confNote}`, action });
        setPendingAction({ action });
        recordControlEvent(`Intention ready: ${label}${confNote}`, 'gesture', true);
        showToast(`${label}${confNote} — confirm action.`);
      };

      switch (kind) {
        case 'gaze_click': {
          executeGazeClick(
            visionEngine.cursorPosRef.current.x,
            visionEngine.cursorPosRef.current.y,
            'gesture'
          );
          break;
        }
        case 'scroll_down': {
          const px = Math.max(120, Math.min(900, Number(value) || 340));
          handleScrollBy(px);
          break;
        }
        case 'scroll_up': {
          const px = Math.max(120, Math.min(900, Number(value) || 340));
          handleScrollBy(-px);
          break;
        }
        case 'recenter_cursor': {
          visionEngine.calibrateCenter();
          recordControlEvent(`Cursor recentered${confNote}`, 'gesture', true);
          showToast('Gaze cursor recentered.');
          break;
        }
        case 'open_tab': {
          const targetTab = (validTabs.includes(value as AppTab) ? value : 'chat') as AppTab;
          if (requireConfirm) {
            requestConfirm({
              type: 'navigate',
              label,
              description: `Multimodal intention matched${confNote}. Confirm to open "${targetTab}".`,
              payload: { tab: targetTab },
            });
          } else {
            setActiveTab(targetTab);
            recordControlEvent(`Opened ${targetTab}${confNote}`, 'gesture', true);
            showToast(`Switched to ${targetTab}`);
          }
          break;
        }
        case 'go_home': {
          setActiveTab('control');
          recordControlEvent(`Opened Home Menu${confNote}`, 'gesture', true);
          showToast('Returned to Home Menu.');
          break;
        }
        case 'prev_tab': {
          setActiveTab((cur) => stepTabDirection(cur, 'prev'));
          recordControlEvent(`Previous screen${confNote}`, 'gesture', true);
          showToast('Navigated backward.');
          break;
        }
        case 'next_tab': {
          setActiveTab((cur) => stepTabDirection(cur, 'next'));
          recordControlEvent(`Next screen${confNote}`, 'gesture', true);
          showToast('Navigated forward.');
          break;
        }
        case 'set_theme': {
          const nextTheme = value === 'light' ? 'light' : 'dark';
          updateSettings({ theme: nextTheme });
          recordControlEvent(`Theme switched to ${nextTheme}${confNote}`, 'voice', true);
          showToast(`Switched to ${nextTheme} mode.`);
          break;
        }
        case 'toggle_fullscreen': {
          if (requireConfirm) {
            requestConfirm({
              type: 'fullscreen',
              label,
              description: `Intention matched${confNote}. Confirm to toggle fullscreen display.`,
            });
          } else {
            handleRequestFullscreenToggle();
          }
          break;
        }
        case 'toggle_wakelock': {
          requestConfirm({
            type: 'wakelock',
            label,
            description: `Intention matched${confNote}. Confirm to toggle Screen Wake Lock.`,
          });
          break;
        }
        case 'notify': {
          requestConfirm({
            type: 'notify',
            label,
            description: `Intention matched${confNote}. Confirm to send browser notification.`,
            payload: { title: 'NIHAN AI Intention', body: value || label },
          });
          break;
        }
        case 'speak_phrase': {
          const phrase = value || 'Nihan AI intention confirmed.';
          speakText(phrase);
          recordControlEvent(`Spoke "${phrase}"${confNote}`, 'gesture', true);
          showToast(`Speaking: ${phrase}`);
          break;
        }
        case 'run_ai_prompt': {
          const prompt = value || label;
          setActiveTab('chat');
          sendMessage(prompt, false);
          recordControlEvent(`AI prompt triggered${confNote}`, 'gesture', true);
          break;
        }
        case 'stop_control': {
          stopHandsFreeControl();
          break;
        }
        case 'os_home':
        case 'os_back':
        case 'os_recents':
        case 'os_scroll_down':
        case 'os_scroll_up':
        case 'os_click':
        case 'os_type_text':
        case 'os_switch_window': {
          const osActionMap: Record<string, DeviceCommandAction> = {
            os_home: 'os_home',
            os_back: 'os_back',
            os_recents: 'os_recents',
            os_scroll_down: 'os_scroll',
            os_scroll_up: 'os_scroll',
            os_click: 'os_click',
            os_type_text: 'os_type_text',
            os_switch_window: 'os_switch_window',
          };
          const mappedAction = osActionMap[kind];
          const normX = Math.max(0, Math.min(1, visionEngine.cursorPosRef.current.x / Math.max(1, window.innerWidth)));
          const normY = Math.max(0, Math.min(1, visionEngine.cursorPosRef.current.y / Math.max(1, window.innerHeight)));
          const cmd: DeviceCommand = {
            action: mappedAction,
            source: 'hand',
            label: `${label}${confNote}`,
            direction: kind === 'os_scroll_down' ? 'down' : kind === 'os_scroll_up' ? 'up' : undefined,
            amount: 340,
            normX: kind === 'os_click' ? normX : undefined,
            normY: kind === 'os_click' ? normY : undefined,
            button: 'left',
            text: kind === 'os_type_text' ? value : undefined,
            query: kind === 'os_switch_window' ? value : undefined,
            confirmed: !requireConfirm,
          };
          void deviceBridge
            .dispatchDeviceCommand(cmd, (action) => requestConfirm(action))
            .then((res) => {
              if (!res.pendingConfirmation) {
                recordControlEvent(`${label}${confNote}: ${res.detail}`, 'gesture', res.ok);
                showToast(res.detail, res.ok ? 'info' : 'error');
              }
            });
          break;
        }
      }
    },
    [
      deviceBridge,
      executeGazeClick,
      handleRequestFullscreenToggle,
      handleScrollBy,
      recordControlEvent,
      sendMessage,
      showToast,
      speakText,
      stopHandsFreeControl,
      updateSettings,
      visionEngine,
    ]
  );

  // Sync unified hand, head & smile callbacks with arbiter arbitration
  useEffect(() => {
    handleHandMappedActionRef.current = (action, gestureLabel, handedness, confidencePct) => {
      const gate = arbiterRef.current.tryAcquire(
        action,
        'hand',
        Math.max(450, settingsRef.current.gestureHoldMs || 650)
      );
      if (!gate.allowed) return;

      switch (action) {
        case 'pause_stop':
          stopHandsFreeControlRef.current?.();
          break;
        case 'select_click':
          executeGazeClick(
            visionEngine.cursorPosRef.current.x,
            visionEngine.cursorPosRef.current.y,
            'gesture',
            `${gestureLabel} (${handedness}, ${confidencePct}%)`
          );
          break;
        case 'confirm_action':
          if (pendingActionRef.current) {
            handleConfirmActionRef.current?.(pendingActionRef.current.action);
          } else if (gestureBannerRef.current) {
            setPendingAction({ action: gestureBannerRef.current.action });
            setGestureBanner(null);
          } else {
            executeGazeClick(
              visionEngine.cursorPosRef.current.x,
              visionEngine.cursorPosRef.current.y,
              'gesture',
              `Confirmed (${gestureLabel})`
            );
          }
          break;
        case 'nav_backward':
          setActiveTab((cur) => stepTabDirection(cur, 'prev'));
          recordControlEvent(`${gestureLabel} (${handedness}) -> Previous`, 'gesture', true);
          showToast(`${gestureLabel}: Previous screen`);
          break;
        case 'nav_forward':
          setActiveTab((cur) => stepTabDirection(cur, 'next'));
          recordControlEvent(`${gestureLabel} (${handedness}) -> Next`, 'gesture', true);
          showToast(`${gestureLabel}: Next screen`);
          break;
        case 'scroll_up':
          handleScrollByRef.current?.(-340);
          break;
        case 'scroll_down':
          handleScrollByRef.current?.(340);
          break;
        case 'recenter_cursor':
          visionEngine.calibrateCenter();
          recordControlEvent(`${gestureLabel}: Cursor recentered`, 'gesture', true);
          showToast('Cursor recentered.');
          break;
        case 'go_home':
          setActiveTab('control');
          recordControlEvent(`${gestureLabel}: Home Menu`, 'gesture', true);
          showToast('Opened Home Menu.');
          break;
      }
    };

    handleHeadNavigateRef.current = (dir) => {
      const actionKey =
        dir === 'left'
          ? 'prev_tab'
          : dir === 'right'
          ? 'next_tab'
          : dir === 'up'
          ? 'scroll_up'
          : 'scroll_down';
      const gate = arbiterRef.current.tryAcquire(actionKey, 'head', 750);
      if (!gate.allowed) return;
      if (dir === 'left') {
        setActiveTab((cur) => stepTabDirection(cur, 'prev'));
        recordControlEvent('Head turn left -> Previous screen', 'gesture', true);
        showToast('Head Left: Previous screen');
      } else if (dir === 'right') {
        setActiveTab((cur) => stepTabDirection(cur, 'next'));
        recordControlEvent('Head turn right -> Next screen', 'gesture', true);
        showToast('Head Right: Next screen');
      } else if (dir === 'up') {
        handleScrollByRef.current?.(-280);
      } else {
        handleScrollByRef.current?.(280);
      }
    };

    handleHeadTiltRollRef.current = (dir, rollDeg) => {
      const action =
        dir === 'left'
          ? settingsRef.current.headTiltLeftAction
          : settingsRef.current.headTiltRightAction;
      if (!action || action === 'none') return;
      const gate = arbiterRef.current.tryAcquire(action, 'head', 900);
      if (!gate.allowed) return;
      if (action === 'prev_tab') {
        setActiveTab((cur) => stepTabDirection(cur, 'prev'));
        recordControlEvent(`Head tilt ${rollDeg}° -> Previous`, 'gesture', true);
        showToast('Head tilt left: Previous screen');
      } else if (action === 'next_tab') {
        setActiveTab((cur) => stepTabDirection(cur, 'next'));
        recordControlEvent(`Head tilt ${rollDeg}° -> Next`, 'gesture', true);
        showToast('Head tilt right: Next screen');
      } else if (action === 'scroll_up') {
        handleScrollByRef.current?.(-320);
      } else if (action === 'scroll_down') {
        handleScrollByRef.current?.(320);
      } else if (action === 'gaze_click') {
        executeGazeClick(
          visionEngine.cursorPosRef.current.x,
          visionEngine.cursorPosRef.current.y,
          'gesture',
          `Head tilt (${rollDeg}°)`
        );
      } else if (action === 'recenter_cursor') {
        visionEngine.calibrateCenter();
        showToast('Cursor recentered.');
      }
    };

    handleSmileActionRef.current = (smilePct) => {
      const gate = arbiterRef.current.tryAcquire('gaze_click', 'face', 1100);
      if (!gate.allowed) return;
      executeGazeClick(
        visionEngine.cursorPosRef.current.x,
        visionEngine.cursorPosRef.current.y,
        'gesture',
        `Smile-clicked (${smilePct}%)`
      );
    };
  }, [executeGazeClick, recordControlEvent, showToast, visionEngine]);

  useEffect(() => {
    intentionTriggeredRef.current = (rule, confidencePct, cueSummary) => {
      executeIntentionAction(
        rule.action.kind,
        rule.action.value || '',
        `${rule.name} (${cueSummary})`,
        rule.requireConfirm,
        confidencePct
      );
    };
  }, [executeIntentionAction]);

  const openVisionModule = useCallback((view: VisionTargetView) => {
    setVisionTargetView(view);
    setVisionRequestKey((n) => n + 1);
    setActiveTab('vision');
  }, []);

  const navItems: Array<{
    id: AppTab;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'control', label: 'Home Menu', shortLabel: 'Home', icon: Home },
    { id: 'intention', label: 'Intention Engine', shortLabel: 'Intent', icon: Brain },
    { id: 'voice', label: 'Voice Center', shortLabel: 'Voice', icon: Mic },
    { id: 'vision', label: 'Track Modules', shortLabel: 'Track', icon: Camera },
    { id: 'chat', label: 'AI Assistant', shortLabel: 'Chat', icon: MessageSquare },
    { id: 'automation', label: 'Device Actions', shortLabel: 'Actions', icon: Zap },
    { id: 'dashboard', label: 'Overview Hub', shortLabel: 'Hub', icon: LayoutDashboard },
    { id: 'history', label: 'History', shortLabel: 'History', icon: History },
    { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: SlidersHorizontal },
    { id: 'admin', label: 'Admin Settings', shortLabel: 'Admin', icon: KeyRound },
    { id: 'help', label: 'Help & APK', shortLabel: 'Help', icon: HelpCircle },
  ];

  const isConnected =
    isOnline && health.online && health.geminiConfigured && health.geminiEnabled !== false;
  const totalMessageCount = useMemo(
    () => sessions.reduce((acc, s) => acc + s.messages.length, 0),
    [sessions]
  );
  const toggleTheme = () =>
    updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' });

  const fatigueThresholdSec =
    settings.eyeFatigueReminderMins > 0 ? settings.eyeFatigueReminderMins * 60 : Infinity;
  const eyeFatigueDue =
    visionEngine.cameraActive &&
    settings.eyeFatigueReminderMins > 0 &&
    visionEngine.eyeActiveSeconds - fatigueDismissedAtSec >= fatigueThresholdSec;

  return (
    <div className="ambient-navy flex h-[100dvh] w-full overflow-hidden bg-[#f4f3ff] text-[#171233] dark:bg-[#070B19] dark:text-[#F1F5FF]">
      <SplashScreen />
      <GazeCursorOverlay
        visible={
          visionEngine.cursorActive &&
          (settings.gazeCursorEnabled || settings.handCursorEnabled)
        }
        x={visionEngine.cursorPos.x}
        y={visionEngine.cursorPos.y}
        cursorSize={settings.gazeCursorSize}
        progressPct={visionEngine.actionProgressPct}
        progressMode={visionEngine.actionProgressMode}
        scrollDir={visionEngine.gazeScrollDir}
        clickPulseId={visionEngine.clickPulseId}
        hoveredLabel={visionEngine.hoveredTargetLabel}
        bindCursorElement={visionEngine.bindCursorElement}
      />
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between overflow-y-auto border-r border-indigo-200/80 bg-white/90 p-4 backdrop-blur-md dark:border-violet-300/12 dark:bg-[#090f24]/90 lg:flex">
        <div>
          <div className="flex items-center justify-between gap-2 px-2 py-1.5">
            <div className="flex min-w-0 items-center gap-3">
              <NihanLogo size={34} />
              <div className="min-w-0">
                <div className="truncate text-[15px] font-semibold tracking-tight text-indigo-950 dark:text-white">
                  NIHAN AI
                </div>
                <div className="truncate text-[11px] text-indigo-600/80 dark:text-indigo-muted">
                  Hybrid Human Control
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${settings.theme === 'dark' ? 'light' : 'dark'} mode`}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-indigo-200/80 text-indigo-700 transition-colors hover:bg-indigo-100 dark:border-violet-300/15 dark:text-violet-200 dark:hover:bg-white/10"
            >
              {settings.theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>

          <nav className="mt-4 space-y-1 pb-4" aria-label="Primary navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-violet-600/12 text-violet-900 ring-1 ring-violet-500/30 dark:bg-violet-600/20 dark:text-white dark:ring-violet-400/35'
                      : 'text-indigo-700/80 hover:bg-indigo-100/70 hover:text-indigo-950 dark:text-indigo-muted dark:hover:bg-white/5 dark:hover:text-white'
                  }`}
                >
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 ${
                      active ? 'text-violet-700 dark:text-violet-300' : ''
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Real status summary & PWA install */}
        <div className="space-y-2.5">
          <PWAInstallButton compact />

          <div className="space-y-2 rounded-2xl border border-indigo-200/80 bg-indigo-50/60 p-3.5 text-xs dark:border-violet-300/12 dark:bg-[#0d142e]">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-indigo-700/80 dark:text-indigo-muted">
                {effectiveOffline ? (
                  <WifiOff className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                ) : (
                  <Wifi className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                )}
                <span>Mode</span>
              </span>
              <span
                className={
                  effectiveOffline
                    ? 'font-medium text-amber-700 dark:text-amber-300'
                    : 'font-medium text-emerald-700 dark:text-emerald-300'
                }
              >
                {effectiveOffline ? 'Offline AI' : isConnected ? 'Online Gemini' : 'Checking'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-indigo-700/80 dark:text-indigo-muted">
                <Mic className="h-3.5 w-3.5 text-violet-600 dark:text-violet-300" />
                <span>Microphone</span>
              </span>
              <span className="capitalize text-indigo-950 dark:text-[#d6def7]">
                {permissions.microphone}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-indigo-700/80 dark:text-indigo-muted">
                <Camera className="h-3.5 w-3.5 text-violet-600 dark:text-violet-300" />
                <span>Camera</span>
              </span>
              <span className="capitalize text-indigo-950 dark:text-[#d6def7]">
                {permissions.camera}
              </span>
            </div>

            {timers.length > 0 && (
              <div className="border-t border-indigo-200/70 pt-2 tabular-nums text-violet-800 dark:border-violet-300/10 dark:text-violet-200">
                {timers.length} active timer{timers.length > 1 ? 's' : ''}
              </div>
            )}

            <button
              type="button"
              onClick={handleEmergencyStop}
              className="mt-1 flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-600 hover:text-white dark:border-rose-400/35 dark:bg-rose-950/35 dark:text-rose-200"
            >
              <OctagonX className="h-3.5 w-3.5" />
              <span>Emergency Stop</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar (compact 54px) */}
        <header className="pt-safe flex h-[54px] shrink-0 items-center justify-between border-b border-indigo-200/80 bg-white/95 px-3 backdrop-blur-md dark:border-violet-300/12 dark:bg-[#090f24]/95 lg:hidden">
          <div className="flex min-w-0 items-center gap-1.5">
            {canGoBack && (
              <button
                type="button"
                onClick={goBack}
                aria-label="Go back"
                className="flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-xl text-indigo-800 transition-colors hover:bg-indigo-100/80 dark:text-violet-100 dark:hover:bg-white/10"
              >
                <ArrowLeft className="h-[18px] w-[18px]" />
              </button>
            )}
            <NihanLogo size={26} />
            <span className="truncate text-sm font-semibold tracking-tight text-indigo-950 dark:text-white">
              NIHAN AI
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {activeTab !== 'control' && (
              <button
                type="button"
                onClick={() => setActiveTab('control')}
                aria-label="Open Home Menu"
                className="flex min-h-[38px] items-center gap-1 rounded-xl bg-violet-600/12 px-2.5 text-xs font-semibold text-violet-800 hover:bg-violet-600/20 dark:bg-violet-600/25 dark:text-violet-100"
              >
                <Home className="h-3.5 w-3.5" />
                <span>Home</span>
              </button>
            )}
            <button
              type="button"
              onClick={refreshHealth}
              className="flex min-h-[38px] items-center gap-1 rounded-lg px-2 text-[11px] font-medium hover:bg-indigo-100/70 dark:hover:bg-white/5"
              aria-label="Refresh connection status"
            >
              {effectiveOffline ? (
                <>
                  <WifiOff className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  <span className="text-amber-700 dark:text-amber-300">Offline</span>
                </>
              ) : isConnected ? (
                <>
                  <Wifi className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-emerald-700 dark:text-emerald-300">Online</span>
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  <span className="text-amber-700 dark:text-amber-300">
                    {!health.checked ? '...' : 'Setup'}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${settings.theme === 'dark' ? 'light' : 'dark'} mode`}
              className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl text-indigo-700 transition-colors hover:bg-indigo-100/70 dark:text-indigo-muted dark:hover:bg-white/5 dark:hover:text-white"
            >
              {settings.theme === 'dark' ? (
                <Sun className="h-[18px] w-[18px]" />
              ) : (
                <Moon className="h-[18px] w-[18px]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('help')}
              aria-label="Open Help and APK Guide"
              className={`flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl transition-colors ${
                activeTab === 'help'
                  ? 'bg-violet-600/15 text-violet-800 dark:bg-violet-600/25 dark:text-violet-100'
                  : 'text-indigo-700 hover:bg-indigo-100/70 dark:text-indigo-muted dark:hover:bg-white/5 dark:hover:text-white'
              }`}
            >
              <HelpCircle className="h-[18px] w-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              aria-label="Open Settings"
              className={`flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl transition-colors ${
                activeTab === 'settings'
                  ? 'bg-violet-600/15 text-violet-800 dark:bg-violet-600/25 dark:text-violet-100'
                  : 'text-indigo-700 hover:bg-indigo-100/70 dark:text-indigo-muted dark:hover:bg-white/5 dark:hover:text-white'
              }`}
            >
              <Settings className="h-[18px] w-[18px]" />
            </button>
          </div>
        </header>

        {/* Active View */}
        <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden pb-[62px] lg:pb-0">
          {eyeFatigueDue && (
            <div className="shrink-0 border-b border-emerald-400/40 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-950 dark:bg-emerald-950/50 dark:text-emerald-100">
              <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
                <span>
                  {settings.uiLanguage === 'bn'
                    ? `চোখের বিশ্রামের সময় হয়েছে (${settings.eyeFatigueReminderMins} মিনিট পূর্ণ) — ২০ সেকেন্ড দূরের কিছু দেখুন।`
                    : `Eye break reminder (${settings.eyeFatigueReminderMins} min reached) — rest your eyes for 20 seconds looking 20 ft away.`}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFatigueDismissedAtSec(visionEngine.eyeActiveSeconds);
                    }}
                    className="rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                  >
                    {settings.uiLanguage === 'bn' ? 'বিরতি নিয়েছি' : 'Acknowledge'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      visionEngine.stopCamera();
                      setFatigueDismissedAtSec(0);
                    }}
                    className="rounded-lg border border-emerald-500/40 px-2.5 py-1 text-[11px] font-medium hover:bg-emerald-100 dark:hover:bg-emerald-900/40"
                  >
                    {settings.uiLanguage === 'bn' ? 'ক্যামেরা বন্ধ' : 'Pause Camera'}
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-hidden">
          {activeTab === 'control' && (
            <HandsFreeControlHome
              engine={visionEngine}
              settings={settings}
              capabilities={capabilities}
              permissions={permissions}
              deviceTransport={deviceBridge.status.activeTransport}
              isOnline={isOnline}
              isListening={isListening}
              interimTranscript={interimTranscript}
              voiceError={voiceError}
              controlBusy={controlBusy}
              clickCount={clickCount}
              lastAction={controlLog[0] || null}
              actionHistory={controlLog}
              onStartControl={startHandsFreeControl}
              onStopControl={stopHandsFreeControl}
              onAutoCalibrate={handleAutoCalibrateEyes}
              onToggleMic={handleToggleVoiceInput}
              onUpdateSettings={updateSettings}
              onChangeUiLanguage={(uiLanguage) => updateSettings({ uiLanguage })}
              onScrollBy={handleScrollBy}
              onRequestFullscreen={handleRequestFullscreenToggle}
              onOpenChat={() => setActiveTab('chat')}
              onOpenVoice={() => setActiveTab('voice')}
              onOpenAutomation={() => setActiveTab('automation')}
              onOpenIntention={() => setActiveTab('intention')}
              onOpenVisionModule={openVisionModule}
              onRefreshPermissions={() => {
                refreshHealth();
                refreshPermissions();
              }}
              onRunCommand={(cmd) => sendMessage(cmd, true)}
            />
          )}

          {activeTab === 'intention' && (
            <IntentionEngineView
              engine={visionEngine}
              settings={settings}
              capabilities={capabilities}
              isOnline={isOnline}
              effectiveOffline={effectiveOffline}
              isListening={isListening}
              interimTranscript={interimTranscript}
              intentionRules={intentionRules}
              customPoses={customPoses}
              calibrationProfile={calibrationProfile}
              onUpdateRules={setIntentionRules}
              onUpdateCustomPoses={setCustomPoses}
              onUpdateCalibration={setCalibrationProfile}
              onExecuteIntentionAction={(kind, value, label, reqConfirm) =>
                executeIntentionAction(kind, value, label, reqConfirm)
              }
              onToggleMic={handleToggleVoiceInput}
              onSpeakText={(text) => speakText(text)}
              onNotify={(msg, kind) => showToast(msg, kind)}
              recentHistory={activeSession.messages
                .filter((m) => !m.error)
                .slice(-6)
                .map((m) => ({ role: m.role, text: m.content.slice(0, 220) }))}
            />
          )}

          {activeTab === 'dashboard' && (
            <DashboardHome
              settings={settings}
              capabilities={capabilities}
              permissions={permissions}
              health={health}
              isOnline={isOnline}
              effectiveOffline={effectiveOffline}
              isListening={isListening}
              wakeStatus={wakeStatus}
              isStreaming={isStreaming}
              sessionCount={sessions.length}
              messageCount={totalMessageCount}
              voiceCount={voiceHistory.length}
              auditCount={auditLog.length}
              adminUnlocked={Boolean(adminToken)}
              onChangeUiLanguage={(uiLanguage) => updateSettings({ uiLanguage })}
              onChangeBrainMode={(brainMode) => updateSettings({ brainMode })}
              onRefreshStatus={() => {
                refreshHealth();
                refreshPermissions();
              }}
              onOpenChat={() => setActiveTab('chat')}
              onOpenVoice={() => setActiveTab('voice')}
              onOpenIntention={() => setActiveTab('intention')}
              onOpenVisionModule={openVisionModule}
              onOpenSettings={() => setActiveTab('settings')}
              onOpenHistory={() => setActiveTab('history')}
              onOpenAdmin={() => setActiveTab('admin')}
              onOpenAutomation={() => setActiveTab('automation')}
              onEmergencyStop={handleEmergencyStop}
            />
          )}

          {activeTab === 'chat' && (
            <ChatView
              messages={activeSession.messages}
              isStreaming={isStreaming}
              streamingText={streamingText}
              errorMessage={chatError}
              settings={settings}
              capabilities={capabilities}
              health={health}
              isOnline={isOnline}
              effectiveOffline={effectiveOffline}
              isListening={isListening}
              interimTranscript={interimTranscript}
              voiceError={voiceError}
              wakeStatus={wakeStatus}
              wakeError={wakeError}
              speakingMessageId={speakingMessageId}
              ttsWarning={ttsWarning}
              onSendMessage={sendMessage}
              onStopStreaming={handleStopStreaming}
              onNewChat={handleNewChat}
              onToggleVoiceInput={handleToggleVoiceInput}
              onToggleWakePhrase={() =>
                updateSettings({ wakePhraseEnabled: !settings.wakePhraseEnabled })
              }
              onChangeSpeechLocale={(speechLocale) => updateSettings({ speechLocale })}
              onChangeResponseLanguage={(responseLanguage) =>
                updateSettings({ responseLanguage })
              }
              onChangeBrainMode={(brainMode: BrainMode) => updateSettings({ brainMode })}
              onSpeakMessage={(msg) => speakText(msg.content, msg.id)}
              onStopSpeaking={stopSpeaking}
              onReviewAction={(action, messageId) =>
                setPendingAction({ action, sourceMessageId: messageId })
              }
              onRetryLast={handleRetryLast}
            />
          )}

          {activeTab === 'voice' && (
            <VoiceControlModule
              capabilities={capabilities}
              permissions={permissions}
              settings={settings}
              isOnline={isOnline}
              effectiveOffline={effectiveOffline}
              geminiReady={isConnected}
              isListening={isListening}
              isProcessing={isStreaming}
              isSpeaking={Boolean(speakingMessageId)}
              interimTranscript={interimTranscript}
              voiceError={voiceError}
              ttsWarning={ttsWarning}
              wakeStatus={wakeStatus}
              wakeError={wakeError}
              lastEntry={voiceHistory[0] || null}
              voiceHistory={voiceHistory}
              onStartListening={startVoiceInput}
              onStopListening={stopVoiceInput}
              onToggleWakePhrase={() =>
                updateSettings({ wakePhraseEnabled: !settings.wakePhraseEnabled })
              }
              onChangeSpeechLocale={(speechLocale) => updateSettings({ speechLocale })}
              onChangeBrainMode={(brainMode: BrainMode) => updateSettings({ brainMode })}
              onToggleAutoSpeak={(autoSpeakReplies) => updateSettings({ autoSpeakReplies })}
              onToggleContinuousVoice={(continuousVoiceEnabled) =>
                updateSettings({ continuousVoiceEnabled })
              }
              onSpeakText={(text, id) => speakText(text, id)}
              onStopSpeaking={stopSpeaking}
              onRunCommand={(text) => sendMessage(text, true)}
              onRequestMicPermission={handleRequestMicPermission}
              onRefreshPermissions={refreshPermissions}
              onDeleteHistoryItem={(id) =>
                setVoiceHistory((prev) => prev.filter((item) => item.id !== id))
              }
              onClearHistory={() => {
                setVoiceHistory([]);
                showToast('Voice command history cleared.');
              }}
              onRequestAction={(action) => setPendingAction({ action })}
              onOpenChat={() => setActiveTab('chat')}
            />
          )}

          {activeTab === 'history' && (
            <HistoryView
              sessions={sessions}
              activeSessionId={activeSession.id}
              auditLog={auditLog}
              onSelectSession={(id) => {
                setActiveSessionId(id);
                setActiveTab('chat');
              }}
              onNewChat={handleNewChat}
              onDeleteSession={(id) => {
                setSessions((prev) => {
                  const next = prev.filter((s) => s.id !== id);
                  return next.length > 0 ? next : [createSession()];
                });
              }}
              onClearAudit={() => setAuditLog([])}
            />
          )}

          {activeTab === 'vision' && (
            <HumanControlDashboard
              engine={visionEngine}
              initialSubView={visionTargetView}
              subViewRequestKey={visionRequestKey}
              gestureBanner={gestureBanner}
              onDismissGestureBanner={() => setGestureBanner(null)}
              capabilities={capabilities}
              permissions={permissions}
              settings={settings}
              isOnline={isOnline}
              effectiveOffline={effectiveOffline}
              geminiReady={isConnected}
              isListening={isListening}
              interimTranscript={interimTranscript}
              voiceError={voiceError}
              ttsWarning={ttsWarning}
              wakeStatus={wakeStatus}
              wakeError={wakeError}
              isStreaming={isStreaming}
              isSpeaking={Boolean(speakingMessageId)}
              wakeLockActive={wakeLockActive}
              emergencySignal={emergencySignal}
              lastVoiceEntry={voiceHistory[0] || null}
              voiceHistory={voiceHistory}
              onUpdateSettings={updateSettings}
              onRefreshPermissions={refreshPermissions}
              onStartVoiceInput={startVoiceInput}
              onStopVoiceInput={stopVoiceInput}
              onToggleWakePhrase={() =>
                updateSettings({ wakePhraseEnabled: !settings.wakePhraseEnabled })
              }
              onSpeakText={(text, id) => speakText(text, id)}
              onStopSpeaking={stopSpeaking}
              onRunVoiceCommand={(text) => sendMessage(text, true)}
              onRequestMicPermission={handleRequestMicPermission}
              onDeleteVoiceHistoryItem={(id) =>
                setVoiceHistory((prev) => prev.filter((item) => item.id !== id))
              }
              onClearVoiceHistory={() => {
                setVoiceHistory([]);
                showToast('Voice command history cleared.');
              }}
              onRequestActionConfirm={(action) => setPendingAction({ action })}
              onEmergencyStop={handleEmergencyStop}
              onOpenSettings={() => setActiveTab('settings')}
              onOpenChat={() => setActiveTab('chat')}
              onOpenAutomation={() => setActiveTab('automation')}
              onOpenIntention={() => setActiveTab('intention')}
              onAutoCalibrate={handleAutoCalibrateEyes}
              onCalibrateHand={handleCalibrateHand}
              calibrationProfile={calibrationProfile}
              deviceBridge={deviceBridge}
            />
          )}

          {activeTab === 'automation' && (
            <AutomationView
              capabilities={capabilities}
              wakeLockActive={wakeLockActive}
              timers={timers}
              onCancelTimer={(id) => setTimers((prev) => prev.filter((t) => t.id !== id))}
              onRequestAction={(action) => setPendingAction({ action })}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              settings={settings}
              capabilities={capabilities}
              permissions={permissions}
              health={health}
              voices={voices}
              onUpdateSettings={updateSettings}
              onRefreshStatus={() => {
                refreshHealth();
                refreshPermissions();
              }}
              onTestVoice={(sample) => speakText(sample)}
              onClearAllHistory={() => {
                const fresh = createSession();
                setSessions([fresh]);
                setActiveSessionId(fresh.id);
                showToast('Conversation history cleared.');
              }}
            />
          )}

          {activeTab === 'admin' && (
            <AdminSettingsView
              settings={settings}
              adminToken={adminToken}
              onAdminTokenChange={setAdminToken}
              onUpdateSettings={updateSettings}
              onRefreshHealth={refreshHealth}
              onClearAllHistory={() => {
                const fresh = createSession();
                setSessions([fresh]);
                setActiveSessionId(fresh.id);
                setAuditLog([]);
                showToast('Conversation history and audit log cleared.');
              }}
              onClearVoiceHistory={() => {
                setVoiceHistory([]);
                showToast('Voice command history cleared.');
              }}
            />
          )}

          {activeTab === 'help' && <HelpView />}
          </div>
        </main>

        {/* Mobile Bottom Tab Bar (58px + safe area) */}
        <nav
          aria-label="Mobile navigation"
          className="pb-safe fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-indigo-200/80 bg-white/95 backdrop-blur-md dark:border-violet-300/12 dark:bg-[#090f24]/95 lg:hidden"
        >
          {navItems.slice(0, 5).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[58px] flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
                  active
                    ? 'text-violet-700 dark:text-violet-300'
                    : 'text-indigo-600/75 dark:text-indigo-muted'
                }`}
              >
                <Icon className={`h-[19px] w-[19px] ${active ? 'text-violet-700 dark:text-violet-300' : ''}`} />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Explicit action confirmation modal */}
      <ActionConfirmModal
        action={pendingAction?.action || null}
        onCancel={handleCancelAction}
        onConfirm={handleConfirmAction}
        busy={actionBusy}
      />

      {/* Non-intrusive toast notification */}
      {toast && (
        <div
          role="status"
          className={`fixed right-4 top-16 z-50 flex max-w-sm items-center gap-2.5 rounded-xl border px-4 py-3 text-xs shadow-xl lg:top-4 ${
            toast.kind === 'error'
              ? 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-400/40 dark:bg-[#2a1020] dark:text-rose-100'
              : 'border-indigo-200 bg-white text-indigo-950 dark:border-violet-400/35 dark:bg-[#141d42] dark:text-white'
          }`}
        >
          <CheckCircle2
            className={`h-4 w-4 shrink-0 ${
              toast.kind === 'error'
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          />
          <span className="flex-1">{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="p-0.5 text-indigo-500 hover:text-indigo-900 dark:text-indigo-muted dark:hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
