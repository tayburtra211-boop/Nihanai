import type {
  ActionAuditItem,
  AppSettings,
  ConversationSession,
  CustomTrainedPose,
  HandGestureMap,
  IntentionCalibrationProfile,
  IntentionRule,
  VoiceCommandEntry,
} from '../types';

const SESSIONS_KEY = 'nihan_ai_sessions_v1';
const SETTINGS_KEY = 'nihan_ai_settings_v1';
const AUDIT_KEY = 'nihan_ai_action_audit_v1';
const VOICE_HISTORY_KEY = 'nihan_ai_voice_history_v1';
const INTENTION_RULES_KEY = 'nihan_ai_intention_rules_v1';
const CUSTOM_POSES_KEY = 'nihan_ai_custom_poses_v1';
const CALIBRATION_KEY = 'nihan_ai_calibration_v1';

export const DEFAULT_HAND_GESTURE_MAP: HandGestureMap = {
  Open_Palm: 'pause_stop',
  Closed_Fist: 'select_click',
  Pointing_Up: 'cursor_move',
  Thumbs_Up: 'confirm_action',
  Swipe_Left: 'nav_backward',
  Swipe_Right: 'nav_forward',
  Two_Fingers: 'scroll_two_fingers',
};

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  uiLanguage: 'en',
  brainMode: 'auto',
  responseLanguage: 'auto',
  speechLocale: 'bn-BD',
  autoSpeakReplies: false,
  ttsVoiceURI: '',
  ttsRate: 1.0,
  ttsPitch: 1.0,
  wakePhraseEnabled: false,
  wakePhrase: 'hey nihan',
  wakePhraseLocale: 'en-US',
  continuousVoiceEnabled: false,
  gestureActionsEnabled: true,
  handCursorEnabled: true,
  gestureMinConfidence: 0.62,
  gestureHoldMs: 650,
  swipeSensitivity: 1.2,
  handCursorSensitivity: 1.6,
  handGestureMap: { ...DEFAULT_HAND_GESTURE_MAP },
  headNavEnabled: false,
  headNavSensitivity: 1.2,
  headTiltRollEnabled: true,
  headRollThreshold: 16,
  headTiltLeftAction: 'prev_tab',
  headTiltRightAction: 'next_tab',
  smileActionEnabled: false,
  cameraMirror: true,
  gazeCursorEnabled: true,
  gazeCursorSize: 'large',
  pointerMode: 'fusion',
  blinkClickEnabled: true,
  blinkClickMode: 'double',
  dwellClickEnabled: true,
  dwellTimeMs: 650,
  gazeScrollEnabled: true,
  gazeScrollSpeed: 1.5,
  cursorSensitivity: 1.6,
  eyeFatigueReminderMins: 20,
  lowPowerVision: typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || ''),
};

export const DEFAULT_CALIBRATION_PROFILE: IntentionCalibrationProfile = {
  neutralYaw: 0,
  neutralPitch: 0,
  neutralHoriz: 0,
  neutralVert: 0,
  blinkThreshold: 0.55,
  yawThreshold: 12,
  pitchThreshold: 10,
  calibratedAt: null,
  handNeutralX: 0.5,
  handNeutralY: 0.5,
  handSpanScale: 1.0,
  handCalibratedAt: null,
};

export const DEFAULT_INTENTION_RULES: IntentionRule[] = [
  {
    id: 'rule_palm_chat',
    name: 'Open Palm -> Open AI Assistant',
    nameBn: 'খোলা হাত -> AI চ্যাট খুলুন',
    enabled: true,
    requireConfirm: true,
    holdMs: 1100,
    condition: {
      handGesture: 'Open_Palm',
      headTilt: 'any',
      eyeGaze: 'any',
      blinkPattern: 'any',
      facialCue: 'any',
    },
    action: { kind: 'open_tab', label: 'Switch to AI Assistant Chat', value: 'chat' },
  },
  {
    id: 'rule_fist_fullscreen',
    name: 'Closed Fist -> Toggle Fullscreen',
    nameBn: 'মুঠো হাত -> ফুলস্ক্রিন পরিবর্তন',
    enabled: true,
    requireConfirm: true,
    holdMs: 1100,
    condition: {
      handGesture: 'Closed_Fist',
      headTilt: 'any',
      eyeGaze: 'any',
      blinkPattern: 'any',
      facialCue: 'any',
    },
    action: { kind: 'toggle_fullscreen', label: 'Toggle Fullscreen Mode' },
  },
  {
    id: 'rule_thumbs_notify',
    name: 'Thumbs Up -> Confirmation Alert',
    nameBn: 'থাম্বস আপ -> নোটিফিকেশন পাঠান',
    enabled: true,
    requireConfirm: true,
    holdMs: 1100,
    condition: {
      handGesture: 'Thumbs_Up',
      headTilt: 'any',
      eyeGaze: 'any',
      blinkPattern: 'any',
      facialCue: 'any',
    },
    action: { kind: 'notify', label: 'Send Confirmation Notification', value: 'Thumbs Up intention confirmed.' },
  },
  {
    id: 'rule_point_wakelock',
    name: 'Pointing Up -> Keep Screen Awake',
    nameBn: 'উপরে আঙুল -> স্ক্রিন অন রাখুন',
    enabled: true,
    requireConfirm: true,
    holdMs: 1100,
    condition: {
      handGesture: 'Pointing_Up',
      headTilt: 'any',
      eyeGaze: 'any',
      blinkPattern: 'any',
      facialCue: 'any',
    },
    action: { kind: 'toggle_wakelock', label: 'Toggle Keep Screen Awake' },
  },
  {
    id: 'rule_combo_victory_smile',
    name: 'Victory + Smile -> Speak Bengali/English Greeting',
    nameBn: 'ভিক্টরি + হাসি -> শুভেচ্ছা বলুন',
    enabled: true,
    requireConfirm: false,
    holdMs: 950,
    condition: {
      handGesture: 'Victory',
      headTilt: 'any',
      eyeGaze: 'any',
      blinkPattern: 'any',
      facialCue: 'smile',
    },
    action: {
      kind: 'speak_phrase',
      label: 'Speak Status Greeting',
      value: 'Nihan AI intention confirmed and active.',
    },
  },
  {
    id: 'rule_combo_palm_left_scroll',
    name: 'Open Palm + Gaze Left -> Scroll Down',
    nameBn: 'খোলা হাত + বামে তাকানো -> নিচে স্ক্রল',
    enabled: true,
    requireConfirm: false,
    holdMs: 900,
    condition: {
      handGesture: 'Open_Palm',
      headTilt: 'any',
      eyeGaze: 'Left',
      blinkPattern: 'any',
      facialCue: 'any',
    },
    action: { kind: 'scroll_down', label: 'Scroll Down' },
  },
  {
    id: 'rule_combo_head_up_recenter',
    name: 'Thumbs Down -> Stop Hands-Free Control',
    nameBn: 'থাম্বস ডাউন -> কন্ট্রোল বন্ধ করুন',
    enabled: true,
    requireConfirm: true,
    holdMs: 1100,
    condition: {
      handGesture: 'Thumbs_Down',
      headTilt: 'any',
      eyeGaze: 'any',
      blinkPattern: 'any',
      facialCue: 'any',
    },
    action: { kind: 'stop_control', label: 'Stop Camera & Voice Control' },
  },
];

export function loadSessions(): ConversationSession[] {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (s): s is ConversationSession =>
        Boolean(s) && typeof s.id === 'string' && Array.isArray(s.messages)
    );
  } catch {
    return [];
  }
}

export function saveSessions(sessions: ConversationSession[]): void {
  try {
    const trimmed = sessions.slice(0, 40);
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      return {
        ...DEFAULT_SETTINGS,
        handGestureMap: { ...DEFAULT_HAND_GESTURE_MAP },
      };
    }
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      handGestureMap: {
        ...DEFAULT_HAND_GESTURE_MAP,
        ...(parsed?.handGestureMap && typeof parsed.handGestureMap === 'object' ? parsed.handGestureMap : {}),
      },
    };
  } catch {
    return {
      ...DEFAULT_SETTINGS,
      handGestureMap: { ...DEFAULT_HAND_GESTURE_MAP },
    };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function loadActionAudit(): ActionAuditItem[] {
  try {
    const raw = localStorage.getItem(AUDIT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, 100);
  } catch {
    return [];
  }
}

export function saveActionAudit(items: ActionAuditItem[]): void {
  try {
    localStorage.setItem(AUDIT_KEY, JSON.stringify(items.slice(0, 100)));
  } catch {
    // Ignore storage errors
  }
}

export function loadVoiceHistory(): VoiceCommandEntry[] {
  try {
    const raw = localStorage.getItem(VOICE_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (v): v is VoiceCommandEntry =>
          Boolean(v) && typeof v.id === 'string' && typeof v.transcript === 'string'
      )
      .slice(0, 60);
  } catch {
    return [];
  }
}

export function saveVoiceHistory(items: VoiceCommandEntry[]): void {
  try {
    localStorage.setItem(VOICE_HISTORY_KEY, JSON.stringify(items.slice(0, 60)));
  } catch {
    // Ignore storage errors
  }
}

export function loadIntentionRules(): IntentionRule[] {
  try {
    const raw = localStorage.getItem(INTENTION_RULES_KEY);
    if (!raw) return DEFAULT_INTENTION_RULES.map((r) => ({ ...r, condition: { ...r.condition }, action: { ...r.action } }));
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return DEFAULT_INTENTION_RULES.map((r) => ({ ...r, condition: { ...r.condition }, action: { ...r.action } }));
    }
    return parsed.filter(
      (r): r is IntentionRule =>
        Boolean(r) && typeof r.id === 'string' && Boolean(r.condition) && Boolean(r.action)
    );
  } catch {
    return DEFAULT_INTENTION_RULES.map((r) => ({ ...r, condition: { ...r.condition }, action: { ...r.action } }));
  }
}

export function saveIntentionRules(rules: IntentionRule[]): void {
  try {
    localStorage.setItem(INTENTION_RULES_KEY, JSON.stringify(rules.slice(0, 60)));
  } catch {
    // Ignore storage errors
  }
}

export function loadCustomPoses(): CustomTrainedPose[] {
  try {
    const raw = localStorage.getItem(CUSTOM_POSES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (p): p is CustomTrainedPose =>
        Boolean(p) && typeof p.id === 'string' && Array.isArray(p.vector) && p.vector.length === 63
    );
  } catch {
    return [];
  }
}

export function saveCustomPoses(poses: CustomTrainedPose[]): void {
  try {
    localStorage.setItem(CUSTOM_POSES_KEY, JSON.stringify(poses.slice(0, 30)));
  } catch {
    // Ignore storage errors
  }
}

export function loadCalibrationProfile(): IntentionCalibrationProfile {
  try {
    const raw = localStorage.getItem(CALIBRATION_KEY);
    if (!raw) return { ...DEFAULT_CALIBRATION_PROFILE };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_CALIBRATION_PROFILE, ...parsed };
  } catch {
    return { ...DEFAULT_CALIBRATION_PROFILE };
  }
}

export function saveCalibrationProfile(profile: IntentionCalibrationProfile): void {
  try {
    localStorage.setItem(CALIBRATION_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage errors
  }
}

export function exportSessionsAsMarkdown(sessions: ConversationSession[]): string {
  const lines: string[] = [
    '# NIHAN AI Conversation History',
    `Exported: ${new Date().toISOString()}`,
    '',
  ];

  for (const session of sessions) {
    lines.push(`## ${session.title}`);
    lines.push(`Updated: ${new Date(session.updatedAt).toLocaleString()}`);
    lines.push('');
    for (const msg of session.messages) {
      const roleLabel = msg.role === 'user' ? 'You' : 'NIHAN AI';
      lines.push(`**${roleLabel}** (${new Date(msg.timestamp).toLocaleTimeString()}):`);
      lines.push(msg.content);
      lines.push('');
    }
    lines.push('---');
    lines.push('');
  }

  return lines.join('\n');
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
