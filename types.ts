export type AppTab =
  | 'control'
  | 'intention'
  | 'dashboard'
  | 'chat'
  | 'voice'
  | 'history'
  | 'vision'
  | 'automation'
  | 'settings'
  | 'admin'
  | 'help';

export type PointerMode = 'fusion' | 'head' | 'eye';

export type BlinkClickMode = 'double' | 'long' | 'instant' | 'off';

export type GazeCursorSize = 'standard' | 'large';

export type UiLanguage = 'en' | 'bn';

export type ResponseLanguage = 'auto' | 'bn' | 'en';

export type SpeechLocale = 'bn-BD' | 'bn-IN' | 'en-US' | 'en-GB';

export type ThemeMode = 'dark' | 'light';

export type BrainMode = 'auto' | 'online' | 'offline';

export type ThinkingLevel = 'minimal' | 'low' | 'medium';

export interface AdminRuntimeConfig {
  geminiEnabled: boolean;
  allowActionIntent: boolean;
  maxMessageLength: number;
  thinkingLevel: ThinkingLevel;
}

export type PermissionStateLabel = 'granted' | 'prompt' | 'denied' | 'unsupported' | 'unknown';

export interface SuggestedAction {
  type:
    | 'notify'
    | 'copy'
    | 'timer'
    | 'vibrate'
    | 'wakelock'
    | 'fullscreen'
    | 'battery'
    | 'share'
    | 'open_url'
    | 'navigate'
    | 'download_notes'
    | 'device_command';
  label: string;
  description: string;
  payload?: Record<string, string | number | boolean>;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  language?: 'bn' | 'en';
  source?: 'gemini' | 'offline';
  viaVoice?: boolean;
  error?: boolean;
  suggestedAction?: SuggestedAction | null;
  actionExecuted?: boolean;
}

export interface ConversationSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface ActionAuditItem {
  id: string;
  actionType: SuggestedAction['type'];
  label: string;
  status: 'executed' | 'cancelled' | 'failed';
  detail: string;
  timestamp: string;
}

export interface VoiceCommandEntry {
  id: string;
  transcript: string;
  response: string;
  language: 'bn' | 'en';
  mode: 'offline' | 'gemini';
  timestamp: string;
  viaWakePhrase?: boolean;
  suggestedAction?: SuggestedAction | null;
}

export type SwipeDirection = 'left' | 'right' | 'up' | 'down' | 'none';

export type HandGestureKey =
  | 'Open_Palm'
  | 'Closed_Fist'
  | 'Pointing_Up'
  | 'Thumbs_Up'
  | 'Swipe_Left'
  | 'Swipe_Right'
  | 'Two_Fingers';

export type HandMappedAction =
  | 'pause_stop'
  | 'select_click'
  | 'cursor_move'
  | 'confirm_action'
  | 'nav_backward'
  | 'nav_forward'
  | 'scroll_two_fingers'
  | 'scroll_up'
  | 'scroll_down'
  | 'recenter_cursor'
  | 'go_home'
  | 'none';

export type HandGestureMap = Record<HandGestureKey, HandMappedAction>;

export interface AppSettings {
  theme: ThemeMode;
  uiLanguage: UiLanguage;
  brainMode: BrainMode;
  responseLanguage: ResponseLanguage;
  speechLocale: SpeechLocale;
  autoSpeakReplies: boolean;
  ttsVoiceURI: string;
  ttsRate: number;
  ttsPitch: number;
  wakePhraseEnabled: boolean;
  wakePhrase: string;
  wakePhraseLocale: SpeechLocale;
  continuousVoiceEnabled: boolean;
  gestureActionsEnabled: boolean;
  handCursorEnabled: boolean;
  gestureMinConfidence: number;
  gestureHoldMs: number;
  swipeSensitivity: number;
  handCursorSensitivity: number;
  handGestureMap: HandGestureMap;
  headNavEnabled: boolean;
  headNavSensitivity: number;
  headTiltRollEnabled: boolean;
  headRollThreshold: number;
  headTiltLeftAction: 'prev_tab' | 'scroll_up' | 'gaze_click' | 'none';
  headTiltRightAction: 'next_tab' | 'scroll_down' | 'recenter_cursor' | 'none';
  smileActionEnabled: boolean;
  cameraMirror: boolean;
  gazeCursorEnabled: boolean;
  gazeCursorSize: GazeCursorSize;
  pointerMode: PointerMode;
  blinkClickEnabled: boolean;
  blinkClickMode: BlinkClickMode;
  dwellClickEnabled: boolean;
  dwellTimeMs: number;
  gazeScrollEnabled: boolean;
  gazeScrollSpeed: number;
  cursorSensitivity: number;
  eyeFatigueReminderMins: number;
  lowPowerVision: boolean;
}

export interface ServerHealth {
  checked: boolean;
  online: boolean;
  geminiConfigured: boolean;
  geminiEnabled?: boolean;
  allowActionIntent?: boolean;
  maxMessageLength?: number;
  thinkingLevel?: ThinkingLevel;
  model: string;
  lastCheckedAt: string | null;
  error?: string;
}

export interface BrowserPermissions {
  microphone: PermissionStateLabel;
  camera: PermissionStateLabel;
  notifications: PermissionStateLabel;
}

export interface BrowserCapabilities {
  speechRecognition: boolean;
  speechSynthesis: boolean;
  mediaDevices: boolean;
  webgl: boolean;
  notifications: boolean;
  clipboard: boolean;
  share: boolean;
  vibrate: boolean;
  wakeLock: boolean;
  fullscreen: boolean;
  battery: boolean;
  permissionsApi: boolean;
  secureContext: boolean;
  isAndroidChrome: boolean;
}

export interface ActiveTimer {
  id: string;
  label: string;
  endsAt: number;
  totalSeconds: number;
}

// ── AI Human Intention Recognition & Control Types ───────────────────────────
export type HeadTiltCondition = 'any' | 'left' | 'right' | 'up' | 'down';
export type EyeGazeCondition = 'any' | 'Left' | 'Right' | 'Up' | 'Down' | 'Center';
export type BlinkCondition = 'any' | 'eyes_closed' | 'double_blink';
export type FacialCueCondition = 'any' | 'smile' | 'jaw_open';

export type IntentionActionKind =
  | 'gaze_click'
  | 'scroll_down'
  | 'scroll_up'
  | 'recenter_cursor'
  | 'open_tab'
  | 'go_home'
  | 'prev_tab'
  | 'next_tab'
  | 'set_theme'
  | 'stop_control'
  | 'toggle_fullscreen'
  | 'toggle_wakelock'
  | 'notify'
  | 'speak_phrase'
  | 'run_ai_prompt'
  | 'os_home'
  | 'os_back'
  | 'os_recents'
  | 'os_scroll_down'
  | 'os_scroll_up'
  | 'os_click'
  | 'os_type_text'
  | 'os_switch_window';

export interface IntentionCondition {
  handGesture: string; // 'any' | 'Open_Palm' | 'Closed_Fist' | 'Thumbs_Up' | 'Thumbs_Down' | 'Pointing_Up' | 'Victory' | 'Two_Fingers' | 'Swipe_Left' | 'Swipe_Right'
  customPoseId?: string; // optional trained landmark pose id
  headTilt: HeadTiltCondition;
  eyeGaze: EyeGazeCondition;
  blinkPattern: BlinkCondition;
  facialCue: FacialCueCondition;
}

export interface IntentionRule {
  id: string;
  name: string;
  nameBn?: string;
  enabled: boolean;
  requireConfirm: boolean;
  holdMs: number;
  condition: IntentionCondition;
  action: {
    kind: IntentionActionKind;
    label: string;
    value?: string;
  };
}

export interface CustomTrainedPose {
  id: string;
  name: string;
  samplesCount: number;
  vector: number[];
  thresholdPct: number;
  createdAt: string;
}

export interface IntentionCalibrationProfile {
  neutralYaw: number;
  neutralPitch: number;
  neutralHoriz: number;
  neutralVert: number;
  blinkThreshold: number; // 0.35 .. 0.75 blendshape score
  yawThreshold: number;   // degrees e.g. 12
  pitchThreshold: number; // degrees e.g. 10
  calibratedAt: string | null;
  handNeutralX?: number;
  handNeutralY?: number;
  handSpanScale?: number;
  handCalibratedAt?: string | null;
}

export interface IntentionSignalSnapshot {
  handGesture: string;
  handConfidencePct: number;
  customPoseId: string | null;
  customPoseName: string | null;
  customPoseConfidencePct: number;
  headTilt: Exclude<HeadTiltCondition, 'any'> | 'center';
  headYawDeg: number;
  headPitchDeg: number;
  rollDeg?: number;
  eyeDirection: 'Center' | 'Left' | 'Right' | 'Up' | 'Down' | 'Unavailable';
  eyesClosed: boolean;
  doubleBlinkRecent: boolean;
  smilePct: number;
  jawOpenPct: number;
  hoveredTarget: string | null;
}

export interface IntentionInterpretationResult {
  interpretedIntent: string;
  actionKind: IntentionActionKind | 'none';
  actionValue: string;
  confidencePct: number;
  reasoning: string;
  spokenReply: string;
  source: 'gemini' | 'offline';
  timestamp: string;
}

export interface BciConnectionState {
  status: 'disconnected' | 'connecting' | 'connected' | 'unsupported' | 'error';
  transport: 'none' | 'web-bluetooth' | 'web-serial';
  deviceName: string | null;
  serviceInfo: string | null;
  packetsReceived: number;
  lastPacketAt: string | null;
  lastPayloadHex: string | null;
  error: string | null;
}

// ── Device-Wide OS Control Bridge (Android Accessibility + Windows Agent) ────
export type DeviceControlTransport =
  | 'browser-sandbox'
  | 'android-accessibility'
  | 'windows-agent';

export type DeviceCommandAction =
  | 'os_home'
  | 'os_back'
  | 'os_recents'
  | 'os_notifications'
  | 'os_scroll'
  | 'os_move_pointer'
  | 'os_click'
  | 'os_type_text'
  | 'os_key_press'
  | 'os_switch_window'
  | 'os_open_app';

export type DeviceCommandSource = 'voice' | 'eye' | 'hand' | 'manual';

export interface DeviceCommand {
  action: DeviceCommandAction;
  source: DeviceCommandSource;
  label: string;
  description?: string;
  direction?: 'up' | 'down' | 'left' | 'right';
  amount?: number;
  normX?: number;
  normY?: number;
  button?: 'left' | 'right' | 'double';
  text?: string;
  key?: string;
  handle?: number;
  query?: string;
  app?: string;
  confirmed?: boolean;
}

export interface WindowsAgentPermissions {
  allowPointer: boolean;
  allowClick: boolean;
  allowScroll: boolean;
  allowKeyboard: boolean;
  allowWindowNav: boolean;
}

export interface WindowsWindowInfo {
  handle: string;
  title: string;
  active: boolean;
}

export interface DeviceBridgeStatus {
  activeTransport: DeviceControlTransport;
  androidNativeDetected: boolean;
  androidServiceEnabled: boolean;
  androidServiceConnected: boolean;
  androidOverlayGranted: boolean;
  androidForegroundPackage: string;
  windowsStatus: 'disconnected' | 'connecting' | 'connected' | 'auth_error' | 'unreachable';
  windowsAgentUrl: string;
  windowsPlatform: string | null;
  windowsWorkerReady: boolean;
  windowsForegroundWindow: string;
  windowsList: WindowsWindowInfo[];
  windowsPermissions: WindowsAgentPermissions;
  lastError: string | null;
  lastCheckedAt: string | null;
}

export interface DeviceCommandAuditEntry {
  id: string;
  action: DeviceCommandAction;
  source: DeviceCommandSource;
  transport: DeviceControlTransport;
  label: string;
  ok: boolean;
  detail: string;
  timestamp: string;
}

