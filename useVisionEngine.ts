import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  BlinkClickMode,
  CustomTrainedPose,
  GazeCursorSize,
  HandGestureKey,
  HandGestureMap,
  HandMappedAction,
  IntentionCalibrationProfile,
  IntentionRule,
  IntentionSignalSnapshot,
  PointerMode,
  SuggestedAction,
  SwipeDirection,
} from '../types';
import {
  evaluateIntentionRules,
  findBestCustomPose,
  getRelativeHeadTilt,
  normalizeHandLandmarks,
} from '../lib/intentionEngine';
import { DEFAULT_CALIBRATION_PROFILE, DEFAULT_HAND_GESTURE_MAP } from '../lib/storage';

export type ModuleTrackingState =
  | 'off'
  | 'loading'
  | 'searching'
  | 'tracking'
  | 'unsupported'
  | 'error';

export type LightingStatus = 'unknown' | 'good' | 'dim' | 'bright';
export type FacePositionHint = 'no_face' | 'move_closer' | 'move_back' | 'center_face' | 'good';
export type AccuracyStatus = 'idle' | 'good' | 'fair' | 'recalibrate';
export type GazeClickReason = 'double' | 'long' | 'instant' | 'dwell';

export interface FaceTrackingStatus {
  state: ModuleTrackingState;
  detected: boolean;
  faceCount: number;
  yawDeg: number;
  pitchDeg: number;
  rollDeg: number;
  smilePct: number;
  leftBlinkPct: number;
  rightBlinkPct: number;
  jawOpenPct: number;
  confidenceLabel: string;
  error?: string;
}

export interface HandGestureStatus {
  state: ModuleTrackingState;
  detected: boolean;
  handCount: number;
  leftHandDetected: boolean;
  rightHandDetected: boolean;
  gestureKey: string;
  gestureLabel: string;
  confidencePct: number;
  handedness: string;
  holdProgressPct: number;
  swipeDirection: SwipeDirection;
  twoFingerActive: boolean;
  handCursorActive: boolean;
  twoFingerScrollDir: 'up' | 'down' | null;
  customPoseName?: string | null;
  customPoseConfidencePct?: number;
  error?: string;
}

export interface EyeTrackingStatus {
  state: ModuleTrackingState;
  detected: boolean;
  direction: 'Center' | 'Left' | 'Right' | 'Up' | 'Down' | 'Unavailable';
  horizontalOffset: number;
  verticalOffset: number;
  blinks: number;
  eyesClosed: boolean;
  qualityNote: string;
  error?: string;
}

export interface IntentionHoldState {
  ruleId: string;
  ruleName: string;
  cueSummary: string;
  confidencePct: number;
  progressPct: number;
}

export interface VisionEngineOptions {
  mediaDevicesSupported: boolean;
  secureContext: boolean;
  webglSupported: boolean;
  mirror: boolean;
  gestureActionsEnabled: boolean;
  handCursorEnabled?: boolean;
  gestureMinConfidence?: number;
  gestureHoldMs?: number;
  swipeSensitivity?: number;
  handCursorSensitivity?: number;
  handGestureMap?: HandGestureMap;
  headNavEnabled?: boolean;
  headNavSensitivity?: number;
  headTiltRollEnabled?: boolean;
  headRollThreshold?: number;
  smileActionEnabled?: boolean;
  gazeCursorEnabled: boolean;
  pointerMode: PointerMode;
  blinkClickEnabled: boolean;
  blinkClickMode: BlinkClickMode;
  cursorSensitivity: number;
  dwellClickEnabled?: boolean;
  dwellTimeMs?: number;
  gazeScrollEnabled?: boolean;
  gazeScrollSpeed?: number;
  lowPowerVision?: boolean;
  gazeCursorSize?: GazeCursorSize;
  intentionRules?: IntentionRule[];
  customPoses?: CustomTrainedPose[];
  calibrationProfile?: IntentionCalibrationProfile;
  onPermissionChange: () => void;
  onGestureActionSuggested: (gestureLabel: string, action: SuggestedAction) => void;
  onIntentionMatched?: (rule: IntentionRule, confidencePct: number, cueSummary: string) => void;
  onHandGestureAction?: (
    gestureKey: HandGestureKey,
    action: HandMappedAction,
    handedness: string,
    confidencePct: number
  ) => void;
  onSwipeGesture?: (
    direction: SwipeDirection,
    action: HandMappedAction,
    handedness: string
  ) => void;
  onHeadNavigate?: (direction: 'left' | 'right' | 'up' | 'down') => void;
  onHeadTiltRoll?: (direction: 'left' | 'right', rollDeg: number) => void;
  onSmileAction?: (smilePct: number) => void;
  onBlinkClick?: (screenX: number, screenY: number, reason: GazeClickReason) => void;
  onPointerNormalized?: (normX: number, normY: number) => void;
}

const FACE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const GESTURE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task';

export const GESTURE_LABELS: Record<string, string> = {
  Open_Palm: 'Open Palm',
  Closed_Fist: 'Closed Fist',
  Thumbs_Up: 'Thumbs Up',
  Thumbs_Down: 'Thumbs Down',
  Pointing_Up: 'Index Finger Pointing',
  Two_Fingers: 'Two Fingers',
  Victory: 'Two Fingers',
  Swipe_Left: 'Swipe Left',
  Swipe_Right: 'Swipe Right',
  Swipe_Up: 'Swipe Up',
  Swipe_Down: 'Swipe Down',
  ILoveYou: 'I Love You',
  None: 'None detected',
};

export const GESTURE_ACTION_MAP: Record<string, SuggestedAction> = {
  Open_Palm: {
    type: 'navigate',
    label: 'Switch to AI Assistant Chat',
    description: 'Detected Open Palm gesture held steady. Confirm to open the Assistant chat tab.',
    payload: { tab: 'chat' },
  },
  Closed_Fist: {
    type: 'fullscreen',
    label: 'Toggle Fullscreen Mode',
    description: 'Detected Closed Fist gesture held steady. Confirm to toggle fullscreen display.',
  },
  Thumbs_Up: {
    type: 'notify',
    label: 'Send Confirmation Notification',
    description: 'Detected Thumbs Up gesture held steady. Confirm to display a browser notification.',
    payload: {
      title: 'NIHAN AI',
      body: 'Thumbs Up gesture confirmed by user.',
    },
  },
  Pointing_Up: {
    type: 'wakelock',
    label: 'Toggle Keep Screen Awake',
    description: 'Detected Pointing Up gesture held steady. Confirm to toggle Screen Wake Lock.',
  },
};

const HOLD_DURATION_MS = 1200;
const SINGLE_HAND_BUILTIN_KEYS = new Set<string>([
  'Open_Palm',
  'Closed_Fist',
  'Pointing_Up',
  'Thumbs_Up',
  'Two_Fingers',
  'Swipe_Left',
  'Swipe_Right',
]);

function lmDist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function getActiveScrollTarget(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const candidates = [
    document.querySelector('[data-control-scroll="true"]') as HTMLElement | null,
    document.querySelector('main [class*="overflow-y-auto"]') as HTMLElement | null,
    document.querySelector('main > div > div') as HTMLElement | null,
    document.querySelector('main > div') as HTMLElement | null,
  ];
  for (const el of candidates) {
    if (el && el.scrollHeight > el.clientHeight + 8) {
      return el;
    }
  }
  return null;
}

function scrollActiveView(deltaY: number): void {
  const container = getActiveScrollTarget();
  if (container) {
    container.scrollTop += deltaY;
  } else if (typeof window !== 'undefined') {
    window.scrollBy(0, deltaY);
  }
}

function classifyHandWithLandmarks(
  landmarks: Array<{ x: number; y: number; z?: number }> | undefined,
  topName: string,
  topScore: number,
  minConfidence: number
): { key: string; confidence: number } {
  if (!landmarks || landmarks.length < 21) {
    return topScore >= minConfidence ? { key: topName, confidence: topScore } : { key: 'None', confidence: 0 };
  }

  const wrist = landmarks[0];
  const indexExt = lmDist(wrist, landmarks[8]) > lmDist(wrist, landmarks[6]) * 1.13;
  const middleExt = lmDist(wrist, landmarks[12]) > lmDist(wrist, landmarks[10]) * 1.13;
  const ringExt = lmDist(wrist, landmarks[16]) > lmDist(wrist, landmarks[14]) * 1.13;
  const pinkyExt = lmDist(wrist, landmarks[20]) > lmDist(wrist, landmarks[18]) * 1.13;
  const thumbExt = lmDist(landmarks[5], landmarks[4]) > lmDist(landmarks[5], landmarks[2]) * 1.08;
  const palmScale = Math.max(0.04, lmDist(wrist, landmarks[9]));

  // Index Finger Pointing (any direction, great for smooth hand cursor control)
  if (indexExt && !middleExt && !ringExt && !pinkyExt) {
    return { key: 'Pointing_Up', confidence: Math.max(topName === 'Pointing_Up' ? topScore : 0.86, 0.86) };
  }

  // Two Fingers (Index + Middle extended -> Scroll)
  if (indexExt && middleExt && !ringExt && !pinkyExt) {
    return { key: 'Two_Fingers', confidence: Math.max(topName === 'Victory' ? topScore : 0.87, 0.87) };
  }

  // Open Palm (Pause or Stop)
  if (indexExt && middleExt && ringExt && pinkyExt) {
    return { key: 'Open_Palm', confidence: Math.max(topName === 'Open_Palm' ? topScore : 0.84, 0.84) };
  }

  // Thumbs Up (Confirm)
  if (thumbExt && !indexExt && !middleExt && !ringExt && !pinkyExt && landmarks[4].y < landmarks[5].y - 0.02) {
    return { key: 'Thumbs_Up', confidence: Math.max(topName === 'Thumbs_Up' ? topScore : 0.84, 0.84) };
  }

  // Closed Fist (Select)
  if (!indexExt && !middleExt && !ringExt && !pinkyExt && lmDist(wrist, landmarks[8]) < palmScale * 1.12) {
    if (topName === 'Thumbs_Down' && topScore >= minConfidence) {
      return { key: 'Thumbs_Down', confidence: topScore };
    }
    return { key: 'Closed_Fist', confidence: Math.max(topName === 'Closed_Fist' ? topScore : 0.82, 0.82) };
  }

  if (topScore >= minConfidence && topName && topName !== 'None') {
    if (topName === 'Victory') return { key: 'Two_Fingers', confidence: topScore };
    return { key: topName, confidence: topScore };
  }

  return { key: 'None', confidence: 0 };
}

/**
 * Adaptive 1€ (One-Euro) low-pass filter: suppresses micro-jitter while
 * remaining instantaneous during deliberate eye/head saccades.
 */
class OneEuroFilter1D {
  private minCutoff: number;
  private beta: number;
  private dCutoff: number;
  private xPrev: number | null = null;
  private dxPrev = 0;

  constructor(minCutoff = 1.25, beta = 0.055, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
  }

  private alpha(cutoff: number, dtSec: number): number {
    const tau = 1.0 / (2 * Math.PI * cutoff);
    return 1.0 / (1.0 + tau / dtSec);
  }

  filter(x: number, dtSec: number): number {
    const dt = Math.max(0.008, Math.min(0.15, dtSec));
    if (this.xPrev === null) {
      this.xPrev = x;
      this.dxPrev = 0;
      return x;
    }
    const dx = (x - this.xPrev) / dt;
    const edx =
      this.alpha(this.dCutoff, dt) * dx +
      (1 - this.alpha(this.dCutoff, dt)) * this.dxPrev;
    this.dxPrev = edx;
    const cutoff = this.minCutoff + this.beta * Math.abs(edx);
    const a = this.alpha(cutoff, dt);
    const xHat = a * x + (1 - a) * this.xPrev;
    this.xPrev = xHat;
    return xHat;
  }

  reset(value?: number) {
    this.xPrev = typeof value === 'number' ? value : null;
    this.dxPrev = 0;
  }
}

function getBlendshape(
  categories: Array<{ categoryName: string; score: number }> | undefined,
  name: string
): number {
  if (!categories) return 0;
  const hit = categories.find((c) => c.categoryName === name);
  return hit ? hit.score : 0;
}

function trimmedMean(values: number[]): number {
  if (values.length === 0) return 0;
  if (values.length < 5) {
    return values.reduce((a, b) => a + b, 0) / values.length;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const sliced = sorted.slice(1, sorted.length - 1);
  return sliced.reduce((a, b) => a + b, 0) / sliced.length;
}

const INITIAL_FACE: FaceTrackingStatus = {
  state: 'off',
  detected: false,
  faceCount: 0,
  yawDeg: 0,
  pitchDeg: 0,
  rollDeg: 0,
  smilePct: 0,
  leftBlinkPct: 0,
  rightBlinkPct: 0,
  jawOpenPct: 0,
  confidenceLabel: 'Idle',
};

const INITIAL_HAND: HandGestureStatus = {
  state: 'off',
  detected: false,
  handCount: 0,
  leftHandDetected: false,
  rightHandDetected: false,
  gestureKey: 'None',
  gestureLabel: 'None detected',
  confidencePct: 0,
  handedness: '—',
  holdProgressPct: 0,
  swipeDirection: 'none',
  twoFingerActive: false,
  handCursorActive: false,
  twoFingerScrollDir: null,
};

const INITIAL_EYE: EyeTrackingStatus = {
  state: 'off',
  detected: false,
  direction: 'Unavailable',
  horizontalOffset: 0,
  verticalOffset: 0,
  blinks: 0,
  eyesClosed: false,
  qualityNote: 'Camera inactive',
};

const INITIAL_SIGNALS: IntentionSignalSnapshot = {
  handGesture: 'None',
  handConfidencePct: 0,
  customPoseId: null,
  customPoseName: null,
  customPoseConfidencePct: 0,
  headTilt: 'center',
  headYawDeg: 0,
  headPitchDeg: 0,
  rollDeg: 0,
  eyeDirection: 'Unavailable',
  eyesClosed: false,
  doubleBlinkRecent: false,
  smilePct: 0,
  jawOpenPct: 0,
  hoveredTarget: null,
};

export function useVisionEngine(options: VisionEngineOptions) {
  const {
    mediaDevicesSupported,
    secureContext,
    webglSupported,
    mirror,
    gestureActionsEnabled,
    handCursorEnabled = true,
    gestureMinConfidence = 0.62,
    gestureHoldMs = 650,
    swipeSensitivity = 1.2,
    handCursorSensitivity = 1.6,
    handGestureMap = DEFAULT_HAND_GESTURE_MAP,
    headNavEnabled = false,
    headNavSensitivity = 1.2,
    headTiltRollEnabled = true,
    headRollThreshold = 16,
    smileActionEnabled = false,
    gazeCursorEnabled,
    pointerMode,
    blinkClickEnabled,
    blinkClickMode,
    cursorSensitivity,
    dwellClickEnabled = true,
    dwellTimeMs = 650,
    gazeScrollEnabled = true,
    gazeScrollSpeed = 1.5,
    lowPowerVision = false,
    intentionRules = [],
    customPoses = [],
    calibrationProfile = DEFAULT_CALIBRATION_PROFILE,
    onPermissionChange,
    onGestureActionSuggested,
    onIntentionMatched,
    onHandGestureAction,
    onSwipeGesture,
    onHeadNavigate,
    onHeadTiltRoll,
    onSmileAction,
    onBlinkClick,
    onPointerNormalized,
  } = options;

  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [loadingStage, setLoadingStage] = useState<string | null>(null);

  const [enableFace, setEnableFace] = useState(true);
  const [enableHand, setEnableHand] = useState(true);
  const [enableEye, setEnableEye] = useState(true);

  const [faceModelLoaded, setFaceModelLoaded] = useState(false);
  const [handModelLoaded, setHandModelLoaded] = useState(false);

  const [faceStatus, setFaceStatus] = useState<FaceTrackingStatus>(INITIAL_FACE);
  const [handStatus, setHandStatus] = useState<HandGestureStatus>(INITIAL_HAND);
  const [eyeStatus, setEyeStatus] = useState<EyeTrackingStatus>(INITIAL_EYE);
  const [signalSnapshot, setSignalSnapshot] = useState<IntentionSignalSnapshot>(INITIAL_SIGNALS);
  const [intentionHold, setIntentionHold] = useState<IntentionHoldState | null>(null);
  const [fps, setFps] = useState(0);

  // Real hands-free gaze/head cursor & blink/dwell-to-click state
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number }>(() => ({
    x: typeof window !== 'undefined' ? window.innerWidth / 2 : 320,
    y: typeof window !== 'undefined' ? window.innerHeight / 2 : 240,
  }));
  const [cursorActive, setCursorActive] = useState(false);
  const [actionProgressPct, setActionProgressPct] = useState(0);
  const [actionProgressMode, setActionProgressMode] = useState<'dwell' | 'blink' | null>(null);
  const [gazeScrollDir, setGazeScrollDir] = useState<'up' | 'down' | null>(null);
  const [clickPulseId, setClickPulseId] = useState(0);
  const [hoveredTargetLabel, setHoveredTargetLabel] = useState<string | null>(null);
  const [calibrated, setCalibrated] = useState(Boolean(calibrationProfile.calibratedAt));

  // Auto calibration, ergonomics, lighting & accuracy drift telemetry
  const [calibratingAuto, setCalibratingAuto] = useState(false);
  const [autoCalibrationPct, setAutoCalibrationPct] = useState(0);
  const [lightingStatus, setLightingStatus] = useState<LightingStatus>('unknown');
  const [facePositionHint, setFacePositionHint] = useState<FacePositionHint>('no_face');
  const [accuracyStatus, setAccuracyStatus] = useState<AccuracyStatus>('idle');
  const [eyeActiveSeconds, setEyeActiveSeconds] = useState(0);

  // Hand calibration state
  const [handCalibrating, setHandCalibrating] = useState(false);
  const [handCalibrationPct, setHandCalibrationPct] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cursorElementRef = useRef<HTMLDivElement | null>(null);
  const lightCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastVideoTimeRef = useRef<number>(-1);
  const lastInferenceMsRef = useRef<number>(0);
  const lastUiSyncRef = useRef<number>(0);
  const lastProgressSyncRef = useRef<number>(0);
  const lastLightCheckMsRef = useRef<number>(0);
  const frameTimesRef = useRef<number[]>([]);

  const mediapipeRef = useRef<any>(null);
  const faceLandmarkerRef = useRef<any>(null);
  const gestureRecognizerRef = useRef<any>(null);

  const enableFaceRef = useRef(enableFace);
  const enableHandRef = useRef(enableHand);
  const enableEyeRef = useRef(enableEye);
  const mirrorRef = useRef(mirror);
  const gestureActionsEnabledRef = useRef(gestureActionsEnabled);
  const handCursorEnabledRef = useRef(handCursorEnabled);
  const gestureMinConfidenceRef = useRef(gestureMinConfidence);
  const gestureHoldMsRef = useRef(gestureHoldMs);
  const swipeSensitivityRef = useRef(swipeSensitivity);
  const handCursorSensitivityRef = useRef(handCursorSensitivity);
  const handGestureMapRef = useRef<HandGestureMap>(handGestureMap);
  const headNavEnabledRef = useRef(headNavEnabled);
  const headNavSensitivityRef = useRef(headNavSensitivity);
  const headTiltRollEnabledRef = useRef(headTiltRollEnabled);
  const headRollThresholdRef = useRef(headRollThreshold);
  const smileActionEnabledRef = useRef(smileActionEnabled);
  const gazeCursorEnabledRef = useRef(gazeCursorEnabled);
  const pointerModeRef = useRef(pointerMode);
  const blinkClickEnabledRef = useRef(blinkClickEnabled);
  const blinkClickModeRef = useRef(blinkClickMode);
  const cursorSensitivityRef = useRef(cursorSensitivity);
  const dwellClickEnabledRef = useRef(dwellClickEnabled);
  const dwellTimeMsRef = useRef(dwellTimeMs);
  const gazeScrollEnabledRef = useRef(gazeScrollEnabled);
  const gazeScrollSpeedRef = useRef(gazeScrollSpeed);
  const lowPowerVisionRef = useRef(lowPowerVision);
  const intentionRulesRef = useRef(intentionRules);
  const customPosesRef = useRef(customPoses);
  const calibrationProfileRef = useRef(calibrationProfile);
  const onGestureSuggestRef = useRef(onGestureActionSuggested);
  const onIntentionMatchedRef = useRef(onIntentionMatched);
  const onHandGestureActionRef = useRef(onHandGestureAction);
  const onSwipeGestureRef = useRef(onSwipeGesture);
  const onHeadNavigateRef = useRef(onHeadNavigate);
  const onHeadTiltRollRef = useRef(onHeadTiltRoll);
  const onSmileActionRef = useRef(onSmileAction);
  const onBlinkClickRef = useRef(onBlinkClick);
  const onPointerNormalizedRef = useRef(onPointerNormalized);

  const blinkActiveRef = useRef(false);
  const blinkStartMsRef = useRef(0);
  const blinkLongTriggeredRef = useRef(false);
  const blinkFreezeUntilRef = useRef(0);
  const lastBlinkReleaseMsRef = useRef(0);
  const lastDoubleBlinkDetectedMsRef = useRef(0);
  const lastClickFiredMsRef = useRef(0);
  const blinkCountRef = useRef(0);

  const lastRawPoseRef = useRef({
    yaw: calibrationProfile.neutralYaw,
    pitch: calibrationProfile.neutralPitch,
    horiz: calibrationProfile.neutralHoriz,
    vert: calibrationProfile.neutralVert,
  });
  const calibrationRef = useRef({
    yaw: calibrationProfile.neutralYaw,
    pitch: calibrationProfile.neutralPitch,
    horiz: calibrationProfile.neutralHoriz,
    vert: calibrationProfile.neutralVert,
  });

  // High-frequency pointer state (avoids per-frame React re-renders)
  const filterXRef = useRef(new OneEuroFilter1D(1.2, 0.055, 1.0));
  const filterYRef = useRef(new OneEuroFilter1D(1.2, 0.055, 1.0));
  const handFilterXRef = useRef(new OneEuroFilter1D(1.6, 0.08, 1.0));
  const handFilterYRef = useRef(new OneEuroFilter1D(1.6, 0.08, 1.0));
  const smoothCursorRef = useRef({ x: 0.5, y: 0.5 });
  const cursorPosRef = useRef({
    x: typeof window !== 'undefined' ? window.innerWidth / 2 : 320,
    y: typeof window !== 'undefined' ? window.innerHeight / 2 : 240,
  });
  const lastFrameTsRef = useRef(0);

  // Dwell click tracking
  const dwellRef = useRef<{
    target: HTMLElement | null;
    x: number;
    y: number;
    since: number;
    fired: boolean;
  }>({
    target: null,
    x: 0,
    y: 0,
    since: 0,
    fired: false,
  });

  // One-tap auto calibration accumulator
  const autoCalSessionRef = useRef<{
    active: boolean;
    startedAt: number;
    samples: Array<{
      yaw: number;
      pitch: number;
      horiz: number;
      vert: number;
      openBlink: number;
    }>;
    onComplete?: (profile: IntentionCalibrationProfile) => void;
  }>({
    active: false,
    startedAt: 0,
    samples: [],
  });

  // Hand calibration accumulator
  const handCalSessionRef = useRef<{
    active: boolean;
    startedAt: number;
    samples: Array<{ x: number; y: number; span: number }>;
    onComplete?: (profile: IntentionCalibrationProfile) => void;
  }>({
    active: false,
    startedAt: 0,
    samples: [],
  });

  // Swipe, two-finger scroll, head-nav & hand hold refs
  const swipeHistoryRef = useRef<Array<{ t: number; x: number; y: number }>>([]);
  const swipeCooldownUntilRef = useRef(0);
  const swipeDisplayUntilRef = useRef<{ dir: SwipeDirection; until: number }>({ dir: 'none', until: 0 });
  const handCursorActiveRef = useRef(false);
  const twoFingerPrevYRef = useRef<number | null>(null);
  const handHoldRef = useRef<{ key: string; since: number; triggered: boolean }>({
    key: '',
    since: 0,
    triggered: false,
  });
  const lastHeadNavMsRef = useRef(0);
  const lastHeadRollMsRef = useRef(0);
  const lastSmileMsRef = useRef(0);

  // Rolling real-frame accuracy / jitter / iris-loss monitor
  const accuracyHistoryRef = useRef<
    Array<{ irisOk: boolean; horiz: number; vert: number; extreme: boolean }>
  >([]);
  const currentLightRef = useRef<LightingStatus>('unknown');
  const lastScrollDirRef = useRef<'up' | 'down' | null>(null);
  const lastProgressKeyRef = useRef<string>('null:0');

  const lastHandVectorRef = useRef<number[] | null>(null);
  const lastHoveredLabelRef = useRef<string | null>(null);
  const holdRef = useRef<{ key: string; since: number; triggered: boolean }>({
    key: '',
    since: 0,
    triggered: false,
  });

  useEffect(() => {
    enableFaceRef.current = enableFace;
    if (!enableFace && !cameraActive) setFaceStatus(INITIAL_FACE);
    if (!enableFace && cameraActive) {
      setFaceStatus({ ...INITIAL_FACE, state: 'off', confidenceLabel: 'Module paused' });
    }
  }, [enableFace, cameraActive]);

  useEffect(() => {
    enableHandRef.current = enableHand;
    if (!enableHand && !cameraActive) setHandStatus(INITIAL_HAND);
    if (!enableHand && cameraActive) {
      setHandStatus({ ...INITIAL_HAND, state: 'off' });
    }
  }, [enableHand, cameraActive]);

  useEffect(() => {
    enableEyeRef.current = enableEye;
    if (!enableEye && !cameraActive) setEyeStatus(INITIAL_EYE);
    if (!enableEye && cameraActive) {
      setEyeStatus({
        ...INITIAL_EYE,
        state: 'off',
        blinks: blinkCountRef.current,
        qualityNote: 'Module paused',
      });
    }
  }, [enableEye, cameraActive]);

  useEffect(() => {
    mirrorRef.current = mirror;
  }, [mirror]);

  useEffect(() => {
    gestureActionsEnabledRef.current = gestureActionsEnabled;
  }, [gestureActionsEnabled]);

  useEffect(() => {
    handCursorEnabledRef.current = handCursorEnabled;
  }, [handCursorEnabled]);

  useEffect(() => {
    gestureMinConfidenceRef.current = gestureMinConfidence;
  }, [gestureMinConfidence]);

  useEffect(() => {
    gestureHoldMsRef.current = gestureHoldMs;
  }, [gestureHoldMs]);

  useEffect(() => {
    swipeSensitivityRef.current = swipeSensitivity;
  }, [swipeSensitivity]);

  useEffect(() => {
    handCursorSensitivityRef.current = handCursorSensitivity;
  }, [handCursorSensitivity]);

  useEffect(() => {
    handGestureMapRef.current = handGestureMap;
  }, [handGestureMap]);

  useEffect(() => {
    headNavEnabledRef.current = headNavEnabled;
  }, [headNavEnabled]);

  useEffect(() => {
    headNavSensitivityRef.current = headNavSensitivity;
  }, [headNavSensitivity]);

  useEffect(() => {
    headTiltRollEnabledRef.current = headTiltRollEnabled;
  }, [headTiltRollEnabled]);

  useEffect(() => {
    headRollThresholdRef.current = headRollThreshold;
  }, [headRollThreshold]);

  useEffect(() => {
    smileActionEnabledRef.current = smileActionEnabled;
  }, [smileActionEnabled]);

  useEffect(() => {
    gazeCursorEnabledRef.current = gazeCursorEnabled;
    if (!gazeCursorEnabled && !handCursorActiveRef.current) {
      setCursorActive(false);
      setActionProgressPct(0);
      setActionProgressMode(null);
      setGazeScrollDir(null);
    }
  }, [gazeCursorEnabled]);

  useEffect(() => {
    pointerModeRef.current = pointerMode;
  }, [pointerMode]);

  useEffect(() => {
    blinkClickEnabledRef.current = blinkClickEnabled;
  }, [blinkClickEnabled]);

  useEffect(() => {
    blinkClickModeRef.current = blinkClickMode;
  }, [blinkClickMode]);

  useEffect(() => {
    cursorSensitivityRef.current = cursorSensitivity;
  }, [cursorSensitivity]);

  useEffect(() => {
    dwellClickEnabledRef.current = dwellClickEnabled;
  }, [dwellClickEnabled]);

  useEffect(() => {
    dwellTimeMsRef.current = dwellTimeMs;
  }, [dwellTimeMs]);

  useEffect(() => {
    gazeScrollEnabledRef.current = gazeScrollEnabled;
    if (!gazeScrollEnabled) {
      lastScrollDirRef.current = null;
      setGazeScrollDir(null);
    }
  }, [gazeScrollEnabled]);

  useEffect(() => {
    gazeScrollSpeedRef.current = gazeScrollSpeed;
  }, [gazeScrollSpeed]);

  useEffect(() => {
    lowPowerVisionRef.current = lowPowerVision;
  }, [lowPowerVision]);

  useEffect(() => {
    intentionRulesRef.current = intentionRules;
  }, [intentionRules]);

  useEffect(() => {
    customPosesRef.current = customPoses;
  }, [customPoses]);

  useEffect(() => {
    calibrationProfileRef.current = calibrationProfile;
    calibrationRef.current = {
      yaw: calibrationProfile.neutralYaw,
      pitch: calibrationProfile.neutralPitch,
      horiz: calibrationProfile.neutralHoriz,
      vert: calibrationProfile.neutralVert,
    };
    setCalibrated(Boolean(calibrationProfile.calibratedAt));
  }, [calibrationProfile]);

  useEffect(() => {
    onGestureSuggestRef.current = onGestureActionSuggested;
  }, [onGestureActionSuggested]);

  useEffect(() => {
    onIntentionMatchedRef.current = onIntentionMatched;
  }, [onIntentionMatched]);

  useEffect(() => {
    onHandGestureActionRef.current = onHandGestureAction;
  }, [onHandGestureAction]);

  useEffect(() => {
    onSwipeGestureRef.current = onSwipeGesture;
  }, [onSwipeGesture]);

  useEffect(() => {
    onHeadNavigateRef.current = onHeadNavigate;
  }, [onHeadNavigate]);

  useEffect(() => {
    onHeadTiltRollRef.current = onHeadTiltRoll;
  }, [onHeadTiltRoll]);

  useEffect(() => {
    onSmileActionRef.current = onSmileAction;
  }, [onSmileAction]);

  useEffect(() => {
    onBlinkClickRef.current = onBlinkClick;
  }, [onBlinkClick]);

  useEffect(() => {
    onPointerNormalizedRef.current = onPointerNormalized;
  }, [onPointerNormalized]);

  // Eye fatigue protection active-usage timer (counts seconds only while camera + eye/cursor active)
  useEffect(() => {
    if (!cameraActive || (!enableEye && !gazeCursorEnabled)) return;
    const id = window.setInterval(() => {
      setEyeActiveSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [cameraActive, enableEye, gazeCursorEnabled]);

  const resetEyeTimer = useCallback(() => {
    setEyeActiveSeconds(0);
  }, []);

  const applyCursorTransform = useCallback((x: number, y: number) => {
    cursorPosRef.current = { x, y };
    if (cursorElementRef.current) {
      cursorElementRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }
  }, []);

  const bindCursorElement = useCallback(
    (el: HTMLDivElement | null) => {
      cursorElementRef.current = el;
      if (el) {
        el.style.transform = `translate3d(${cursorPosRef.current.x}px, ${cursorPosRef.current.y}px, 0)`;
      }
    },
    []
  );

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      ctx?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
    lastVideoTimeRef.current = -1;
    lastInferenceMsRef.current = 0;
    frameTimesRef.current = [];
    holdRef.current = { key: '', since: 0, triggered: false };
    handHoldRef.current = { key: '', since: 0, triggered: false };
    swipeHistoryRef.current = [];
    swipeCooldownUntilRef.current = 0;
    swipeDisplayUntilRef.current = { dir: 'none', until: 0 };
    handCursorActiveRef.current = false;
    twoFingerPrevYRef.current = null;
    handCalSessionRef.current = { active: false, startedAt: 0, samples: [] };
    blinkActiveRef.current = false;
    blinkLongTriggeredRef.current = false;
    blinkFreezeUntilRef.current = 0;
    dwellRef.current = { target: null, x: 0, y: 0, since: 0, fired: false };
    autoCalSessionRef.current = { active: false, startedAt: 0, samples: [] };
    accuracyHistoryRef.current = [];
    currentLightRef.current = 'unknown';
    lastScrollDirRef.current = null;
    lastProgressKeyRef.current = 'null:0';
    lastHandVectorRef.current = null;
    lastHoveredLabelRef.current = null;
    filterXRef.current.reset();
    filterYRef.current.reset();
    handFilterXRef.current.reset();
    handFilterYRef.current.reset();
    setFps(0);
    setCursorActive(false);
    setActionProgressPct(0);
    setActionProgressMode(null);
    setGazeScrollDir(null);
    setCalibratingAuto(false);
    setAutoCalibrationPct(0);
    setHandCalibrating(false);
    setHandCalibrationPct(0);
    setLightingStatus('unknown');
    setFacePositionHint('no_face');
    setAccuracyStatus('idle');
    setHoveredTargetLabel(null);
    setIntentionHold(null);
    setSignalSnapshot(INITIAL_SIGNALS);
    setCameraActive(false);
    setLoadingStage(null);
    setFaceStatus(INITIAL_FACE);
    setHandStatus(INITIAL_HAND);
    setEyeStatus({
      ...INITIAL_EYE,
      blinks: blinkCountRef.current,
    });
  }, []);

  // Re-attach live MediaStream whenever a view re-mounts <video>
  const bindVideoElement = useCallback((el: HTMLVideoElement | null) => {
    videoRef.current = el;
    if (el && streamRef.current && el.srcObject !== streamRef.current) {
      el.srcObject = streamRef.current;
      el.play().catch(() => {
        // Autoplay fallback handled by muted + playsInline
      });
    }
  }, []);

  const bindCanvasElement = useCallback((el: HTMLCanvasElement | null) => {
    canvasRef.current = el;
  }, []);

  const resetBlinks = useCallback(() => {
    blinkCountRef.current = 0;
    setEyeStatus((prev) => ({ ...prev, blinks: 0 }));
  }, []);

  const calibrateCenter = useCallback(() => {
    calibrationRef.current = { ...lastRawPoseRef.current };
    smoothCursorRef.current = { x: 0.5, y: 0.5 };
    filterXRef.current.reset(0.5);
    filterYRef.current.reset(0.5);
    accuracyHistoryRef.current = [];
    setAccuracyStatus('good');
    setCalibrated(true);
    if (typeof window !== 'undefined') {
      const cx = Math.round(window.innerWidth / 2);
      const cy = Math.round(window.innerHeight / 2);
      applyCursorTransform(cx, cy);
      setCursorPos({ x: cx, y: cy });
    }
  }, [applyCursorTransform]);

  const autoCalibrateEyes = useCallback(
    (onComplete?: (profile: IntentionCalibrationProfile) => void) => {
      autoCalSessionRef.current = {
        active: true,
        startedAt: performance.now(),
        samples: [],
        onComplete,
      };
      setCalibratingAuto(true);
      setAutoCalibrationPct(5);
    },
    []
  );

  const calibrateHand = useCallback(
    (onComplete?: (profile: IntentionCalibrationProfile) => void) => {
      handCalSessionRef.current = {
        active: true,
        startedAt: performance.now(),
        samples: [],
        onComplete,
      };
      setHandCalibrating(true);
      setHandCalibrationPct(5);
    },
    []
  );

  const captureHandSample = useCallback((): number[] | null => {
    return lastHandVectorRef.current ? [...lastHandVectorRef.current] : null;
  }, []);

  const captureCalibrationBaseline = useCallback(
    (prev: IntentionCalibrationProfile): IntentionCalibrationProfile => {
      const raw = lastRawPoseRef.current;
      calibrationRef.current = { ...raw };
      smoothCursorRef.current = { x: 0.5, y: 0.5 };
      filterXRef.current.reset(0.5);
      filterYRef.current.reset(0.5);
      accuracyHistoryRef.current = [];
      setAccuracyStatus('good');
      setCalibrated(true);
      if (typeof window !== 'undefined') {
        const cx = Math.round(window.innerWidth / 2);
        const cy = Math.round(window.innerHeight / 2);
        applyCursorTransform(cx, cy);
        setCursorPos({ x: cx, y: cy });
      }
      return {
        ...prev,
        neutralYaw: raw.yaw,
        neutralPitch: raw.pitch,
        neutralHoriz: raw.horiz,
        neutralVert: raw.vert,
        calibratedAt: new Date().toISOString(),
      };
    },
    [applyCursorTransform]
  );

  const withMutedMediaPipeInfoLogs = useCallback(async <T,>(fn: () => Promise<T>): Promise<T> => {
    const originalError = console.error;
    const isBenignMediaPipeInfo = (args: unknown[]): boolean => {
      const first = typeof args[0] === 'string' ? args[0] : '';
      return (
        first.startsWith('INFO:') ||
        first.includes('Created TensorFlow Lite XNNPACK delegate for CPU')
      );
    };
    console.error = (...args: unknown[]) => {
      if (isBenignMediaPipeInfo(args)) {
        console.info(...args);
        return;
      }
      originalError.apply(console, args);
    };
    try {
      return await fn();
    } finally {
      console.error = originalError;
    }
  }, []);

  const ensureModels = useCallback(
    async (needFace: boolean, needHand: boolean) => {
      try {
        if (!mediapipeRef.current) {
          setLoadingStage('Initializing MediaPipe Vision runtime...');
          mediapipeRef.current = await import('@mediapipe/tasks-vision');
        }
        const vision = mediapipeRef.current;
        const fileset = await vision.FilesetResolver.forVisionTasks('/mediapipe-wasm');

        if (needFace && !faceLandmarkerRef.current) {
          setLoadingStage('Loading Face & Iris tracking model...');
          setFaceStatus((prev) => ({ ...prev, state: 'loading', confidenceLabel: 'Loading model' }));
          setEyeStatus((prev) => ({ ...prev, state: 'loading', qualityNote: 'Loading iris model' }));
          await withMutedMediaPipeInfoLogs(async () => {
            if (webglSupported) {
              try {
                faceLandmarkerRef.current = await vision.FaceLandmarker.createFromOptions(fileset, {
                  baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate: 'GPU' },
                  runningMode: 'VIDEO',
                  numFaces: 1,
                  outputFaceBlendshapes: true,
                });
                return;
              } catch {
                // Fall back to CPU delegate gracefully
              }
            }
            faceLandmarkerRef.current = await vision.FaceLandmarker.createFromOptions(fileset, {
              baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate: 'CPU' },
              runningMode: 'VIDEO',
              numFaces: 1,
              outputFaceBlendshapes: true,
            });
          });
          setFaceModelLoaded(true);
        }

        if (needHand && !gestureRecognizerRef.current) {
          setLoadingStage('Loading Hand Gesture model...');
          setHandStatus((prev) => ({ ...prev, state: 'loading' }));
          await withMutedMediaPipeInfoLogs(async () => {
            if (webglSupported) {
              try {
                gestureRecognizerRef.current = await vision.GestureRecognizer.createFromOptions(fileset, {
                  baseOptions: { modelAssetPath: GESTURE_MODEL_URL, delegate: 'GPU' },
                  runningMode: 'VIDEO',
                  numHands: 2,
                });
                return;
              } catch {
                // Fall back to CPU delegate gracefully
              }
            }
            gestureRecognizerRef.current = await vision.GestureRecognizer.createFromOptions(fileset, {
              baseOptions: { modelAssetPath: GESTURE_MODEL_URL, delegate: 'CPU' },
              runningMode: 'VIDEO',
              numHands: 2,
            });
          });
          setHandModelLoaded(true);
        }

        setLoadingStage(null);
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to load MediaPipe model.';
        setLoadingStage(null);
        if (needFace && !faceLandmarkerRef.current) {
          setFaceStatus({
            ...INITIAL_FACE,
            state: 'error',
            confidenceLabel: 'Model load failed',
            error: msg,
          });
          setEyeStatus({
            ...INITIAL_EYE,
            state: 'error',
            qualityNote: 'Iris model failed to load',
            error: msg,
          });
        }
        if (needHand && !gestureRecognizerRef.current) {
          setHandStatus({ ...INITIAL_HAND, state: 'error', error: msg });
        }
        setCameraError(
          `Could not load tracking model (${msg}). Verify your internet connection for first-time MediaPipe model download.`
        );
        return false;
      }
    },
    [webglSupported, withMutedMediaPipeInfoLogs]
  );

  const runLoop = useCallback(() => {
    const stream = streamRef.current;
    if (!stream) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const vision = mediapipeRef.current;

    if (!video || video.readyState < 2 || !vision) {
      rafRef.current = requestAnimationFrame(runLoop);
      return;
    }

    const nowMs = performance.now();

    // Android CPU & battery saver: cap processing at ~26 FPS (~38ms min interval) when lowPowerVision is active
    if (lowPowerVisionRef.current && nowMs - lastInferenceMsRef.current < 38) {
      rafRef.current = requestAnimationFrame(runLoop);
      return;
    }

    if (video.currentTime === lastVideoTimeRef.current) {
      rafRef.current = requestAnimationFrame(runLoop);
      return;
    }
    lastVideoTimeRef.current = video.currentTime;
    lastInferenceMsRef.current = nowMs;

    const dtSec =
      lastFrameTsRef.current > 0
        ? Math.max(0.008, Math.min(0.15, (nowMs - lastFrameTsRef.current) / 1000))
        : 0.033;
    lastFrameTsRef.current = nowMs;

    frameTimesRef.current.push(nowMs);
    while (frameTimesRef.current.length > 0 && nowMs - frameTimesRef.current[0] > 1000) {
      frameTimesRef.current.shift();
    }

    const width = video.videoWidth || 480;
    const height = video.videoHeight || 360;
    const ctx = canvas ? canvas.getContext('2d') : null;
    if (canvas && (canvas.width !== width || canvas.height !== height)) {
      canvas.width = width;
      canvas.height = height;
    }

    if (ctx) {
      ctx.save();
      ctx.clearRect(0, 0, width, height);
      if (mirrorRef.current) {
        ctx.translate(width, 0);
        ctx.scale(-1, 1);
      }
    }

    const pushUi = nowMs - lastUiSyncRef.current >= 160;
    if (pushUi) {
      lastUiSyncRef.current = nowMs;
      setFps(frameTimesRef.current.length);
    }

    // Periodic lightweight ambient lighting check (~every 900ms using 24x18 canvas)
    if (nowMs - lastLightCheckMsRef.current >= 900 && typeof document !== 'undefined') {
      lastLightCheckMsRef.current = nowMs;
      try {
        if (!lightCanvasRef.current) {
          lightCanvasRef.current = document.createElement('canvas');
          lightCanvasRef.current.width = 24;
          lightCanvasRef.current.height = 18;
        }
        const lctx = lightCanvasRef.current.getContext('2d', { willReadFrequently: true });
        if (lctx) {
          lctx.drawImage(video, 0, 0, 24, 18);
          const pixels = lctx.getImageData(0, 0, 24, 18).data;
          let sumLuma = 0;
          const count = pixels.length / 4;
          for (let i = 0; i < pixels.length; i += 4) {
            sumLuma += pixels[i] * 0.299 + pixels[i + 1] * 0.587 + pixels[i + 2] * 0.114;
          }
          const avgLuma = sumLuma / Math.max(1, count);
          const nextLight: LightingStatus =
            avgLuma < 56 ? 'dim' : avgLuma > 228 ? 'bright' : 'good';
          if (currentLightRef.current !== nextLight) {
            currentLightRef.current = nextLight;
            setLightingStatus(nextLight);
          }
        }
      } catch {
        // Ignore security/readback quirks
      }
    }

    const wantFace = enableFaceRef.current;
    const wantEye = enableEyeRef.current;
    const wantHand = enableHandRef.current;
    const calProfile = calibrationProfileRef.current;

    let frameYaw = 0;
    let framePitch = 0;
    let frameRoll = 0;
    let frameSmile = 0;
    let frameJaw = 0;
    let frameEyesClosed = false;
    let frameDirection: EyeTrackingStatus['direction'] = 'Unavailable';
    let frameHandGesture = 'None';
    let frameHandConf = 0;
    let frameCustomPoseId: string | null = null;
    let frameCustomPoseName: string | null = null;
    let frameCustomPoseConf = 0;

    let nextProgressPct = 0;
    let nextProgressMode: 'dwell' | 'blink' | null = null;

    // 1. Face & Iris Detection
    if ((wantFace || wantEye) && faceLandmarkerRef.current) {
      try {
        const result = faceLandmarkerRef.current.detectForVideo(video, nowMs);
        const landmarks = result.faceLandmarks?.[0];
        const blendshapes = result.faceBlendshapes?.[0]?.categories;

        if (landmarks && landmarks.length > 0) {
          let minX = 1,
            minY = 1,
            maxX = 0,
            maxY = 0;
          for (let i = 0; i < landmarks.length; i += 4) {
            const p = landmarks[i];
            if (p.x < minX) minX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.x > maxX) maxX = p.x;
            if (p.y > maxY) maxY = p.y;
          }

          if (ctx) {
            if (wantFace) {
              const contours = vision.FaceLandmarker.FACE_LANDMARKS_CONTOURS || [];
              ctx.strokeStyle = 'rgba(139, 92, 246, 0.72)';
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              for (const conn of contours) {
                const a = landmarks[conn.start];
                const b = landmarks[conn.end];
                if (!a || !b) continue;
                ctx.moveTo(a.x * width, a.y * height);
                ctx.lineTo(b.x * width, b.y * height);
              }
              ctx.stroke();

              ctx.strokeStyle = 'rgba(196, 181, 253, 0.55)';
              ctx.lineWidth = 1.5;
              ctx.strokeRect(
                minX * width,
                minY * height,
                (maxX - minX) * width,
                (maxY - minY) * height
              );
            }

            if (wantEye) {
              const irisLinks = [
                ...(vision.FaceLandmarker.FACE_LANDMARKS_LEFT_IRIS || []),
                ...(vision.FaceLandmarker.FACE_LANDMARKS_RIGHT_IRIS || []),
              ];
              ctx.strokeStyle = '#34D399';
              ctx.lineWidth = 2;
              ctx.beginPath();
              for (const conn of irisLinks) {
                const a = landmarks[conn.start];
                const b = landmarks[conn.end];
                if (!a || !b) continue;
                ctx.moveTo(a.x * width, a.y * height);
                ctx.lineTo(b.x * width, b.y * height);
              }
              ctx.stroke();
            }
          }

          // Real face-position ergonomics guidance
          const boxWidth = maxX - minX;
          const centerX = (minX + maxX) / 2;
          const centerY = (minY + maxY) / 2;
          let posHint: FacePositionHint = 'good';
          if (boxWidth < 0.16) posHint = 'move_closer';
          else if (boxWidth > 0.68) posHint = 'move_back';
          else if (centerX < 0.24 || centerX > 0.76 || centerY < 0.18 || centerY > 0.82)
            posHint = 'center_face';

          const nose = landmarks[1];
          const leftCheek = landmarks[234];
          const rightCheek = landmarks[454];
          const forehead = landmarks[10];
          const chin = landmarks[152];
          const leftEyeOuter = landmarks[33];
          const rightEyeOuter = landmarks[263];
          const faceW = Math.max(0.01, rightCheek.x - leftCheek.x);
          const faceH = Math.max(0.01, chin.y - forehead.y);

          const rawYaw = ((nose.x - (leftCheek.x + rightCheek.x) / 2) / faceW) * 90;
          const yawDeg = Math.round(mirrorRef.current ? -rawYaw : rawYaw);
          const pitchDeg = Math.round(((nose.y - (forehead.y + chin.y) / 2) / faceH) * 90);
          const rawRoll =
            (Math.atan2(
              rightEyeOuter.y - leftEyeOuter.y,
              Math.max(0.01, rightEyeOuter.x - leftEyeOuter.x)
            ) *
              180) /
            Math.PI;
          const rollDeg = Math.round(mirrorRef.current ? -rawRoll : rawRoll);
          frameYaw = yawDeg;
          framePitch = pitchDeg;
          frameRoll = rollDeg;

          const smilePct = Math.round(
            ((getBlendshape(blendshapes, 'mouthSmileLeft') +
              getBlendshape(blendshapes, 'mouthSmileRight')) /
              2) *
              100
          );
          frameSmile = smilePct;
          const leftBlink = getBlendshape(blendshapes, 'eyeBlinkLeft');
          const rightBlink = getBlendshape(blendshapes, 'eyeBlinkRight');
          const minBlinkScore = Math.min(leftBlink, rightBlink);
          const maxBlinkScore = Math.max(leftBlink, rightBlink);
          const jawOpenPct = Math.round(getBlendshape(blendshapes, 'jawOpen') * 100);
          frameJaw = jawOpenPct;

          const blinkCutoff = Math.max(0.38, Math.min(0.75, calProfile.blinkThreshold || 0.55));
          const eyesClosed = leftBlink > blinkCutoff && rightBlink > blinkCutoff;
          frameEyesClosed = eyesClosed;

          // Target-lock freeze when blink onset starts so eyelid dip doesn't jerk the cursor
          if (!blinkActiveRef.current && maxBlinkScore > blinkCutoff * 0.84) {
            blinkFreezeUntilRef.current = nowMs + 220;
          }

          const lookLeft =
            (getBlendshape(blendshapes, 'eyeLookOutLeft') +
              getBlendshape(blendshapes, 'eyeLookInRight')) /
            2;
          const lookRight =
            (getBlendshape(blendshapes, 'eyeLookInLeft') +
              getBlendshape(blendshapes, 'eyeLookOutRight')) /
            2;
          const lookUp =
            (getBlendshape(blendshapes, 'eyeLookUpLeft') +
              getBlendshape(blendshapes, 'eyeLookUpRight')) /
            2;
          const lookDown =
            (getBlendshape(blendshapes, 'eyeLookDownLeft') +
              getBlendshape(blendshapes, 'eyeLookDownRight')) /
            2;

          const rawHoriz = lookRight - lookLeft;
          const horiz = mirrorRef.current ? -rawHoriz : rawHoriz;
          const vert = lookDown - lookUp;

          lastRawPoseRef.current = { yaw: yawDeg, pitch: pitchDeg, horiz, vert };
          const hasIrisLandmarks = landmarks.length >= 478;

          // 1A. Handle active One-Tap Auto-Calibration session
          if (autoCalSessionRef.current.active) {
            const elapsedCal = nowMs - autoCalSessionRef.current.startedAt;
            if (hasIrisLandmarks && !eyesClosed) {
              autoCalSessionRef.current.samples.push({
                yaw: yawDeg,
                pitch: pitchDeg,
                horiz,
                vert,
                openBlink: (leftBlink + rightBlink) / 2,
              });
            }
            const targetSamples = 9;
            const calPct = Math.min(
              100,
              Math.round((autoCalSessionRef.current.samples.length / targetSamples) * 100)
            );
            setAutoCalibrationPct(calPct);

            if (
              autoCalSessionRef.current.samples.length >= targetSamples ||
              (elapsedCal > 2200 && autoCalSessionRef.current.samples.length >= 3)
            ) {
              const sList = autoCalSessionRef.current.samples;
              const nYaw = Math.round(trimmedMean(sList.map((s) => s.yaw)));
              const nPitch = Math.round(trimmedMean(sList.map((s) => s.pitch)));
              const nHoriz = Number(trimmedMean(sList.map((s) => s.horiz)).toFixed(4));
              const nVert = Number(trimmedMean(sList.map((s) => s.vert)).toFixed(4));
              const openBase = trimmedMean(sList.map((s) => s.openBlink));
              const optimalBlink = Number(
                Math.max(0.48, Math.min(0.7, openBase + 0.36)).toFixed(2)
              );

              calibrationRef.current = {
                yaw: nYaw,
                pitch: nPitch,
                horiz: nHoriz,
                vert: nVert,
              };
              smoothCursorRef.current = { x: 0.5, y: 0.5 };
              filterXRef.current.reset(0.5);
              filterYRef.current.reset(0.5);
              accuracyHistoryRef.current = [];
              setAccuracyStatus('good');
              setCalibrated(true);
              if (typeof window !== 'undefined') {
                const cx = Math.round(window.innerWidth / 2);
                const cy = Math.round(window.innerHeight / 2);
                applyCursorTransform(cx, cy);
                setCursorPos({ x: cx, y: cy });
              }

              const updatedProfile: IntentionCalibrationProfile = {
                ...calibrationProfileRef.current,
                neutralYaw: nYaw,
                neutralPitch: nPitch,
                neutralHoriz: nHoriz,
                neutralVert: nVert,
                blinkThreshold: optimalBlink,
                calibratedAt: new Date().toISOString(),
              };

              const cb = autoCalSessionRef.current.onComplete;
              autoCalSessionRef.current = { active: false, startedAt: 0, samples: [] };
              setCalibratingAuto(false);
              setAutoCalibrationPct(0);
              cb?.(updatedProfile);
            } else if (elapsedCal > 2600) {
              autoCalSessionRef.current = { active: false, startedAt: 0, samples: [] };
              setCalibratingAuto(false);
              setAutoCalibrationPct(0);
            }
          }

          // 1B. Ultra-smooth One-Euro filtered cursor & micro-deadzone
          // Yields gracefully whenever Hand Index Pointing cursor is actively driving pointer
          let computedX = cursorPosRef.current.x;
          let computedY = cursorPosRef.current.y;
          const canDriveCursor =
            gazeCursorEnabledRef.current &&
            !handCursorActiveRef.current &&
            (pointerModeRef.current === 'head' || wantFace || (wantEye && hasIrisLandmarks));

          const cal = calibrationRef.current;
          const sens = Math.max(0.6, Math.min(3.0, cursorSensitivityRef.current));
          const dyaw = yawDeg - cal.yaw;
          const dpitch = pitchDeg - cal.pitch;
          const dhoriz = horiz - cal.horiz;
          const dvert = vert - cal.vert;

          const cursorFrozenForBlink = eyesClosed || nowMs < blinkFreezeUntilRef.current;

          if (canDriveCursor && typeof window !== 'undefined') {
            if (!cursorFrozenForBlink) {
              let normDeltaX = 0;
              let normDeltaY = 0;
              if (pointerModeRef.current === 'head') {
                normDeltaX = (dyaw / 18) * sens;
                normDeltaY = (dpitch / 14) * sens;
              } else if (pointerModeRef.current === 'eye') {
                normDeltaX = (dhoriz / 0.27) * sens;
                normDeltaY = (dvert / 0.23) * sens;
              } else {
                normDeltaX = ((dyaw / 22) * 0.62 + (dhoriz / 0.32) * 0.38) * sens;
                normDeltaY = ((dpitch / 17) * 0.62 + (dvert / 0.28) * 0.38) * sens;
              }

              const rawX = Math.max(0.02, Math.min(0.98, 0.5 + normDeltaX * 0.5));
              const rawY = Math.max(0.02, Math.min(0.98, 0.5 + normDeltaY * 0.5));

              const filteredX = filterXRef.current.filter(rawX, dtSec);
              const filteredY = filterYRef.current.filter(rawY, dtSec);

              // Micro-deadzone stabilizes pointer over targets so Dwell-Click never slips
              const deltaDist = Math.hypot(
                filteredX - smoothCursorRef.current.x,
                filteredY - smoothCursorRef.current.y
              );
              if (deltaDist >= 0.0024) {
                smoothCursorRef.current = { x: filteredX, y: filteredY };
              }

              computedX = Math.round(smoothCursorRef.current.x * window.innerWidth);
              computedY = Math.round(smoothCursorRef.current.y * window.innerHeight);
              applyCursorTransform(computedX, computedY);
              onPointerNormalizedRef.current?.(smoothCursorRef.current.x, smoothCursorRef.current.y);
            }

            if (pushUi) {
              setCursorPos({ x: computedX, y: computedY });
              setCursorActive(true);
            }
          }

          // 1B-extra. Head Movement Navigation, Head Tilt Roll Actions & Smile-to-Click
          if (wantFace && !autoCalSessionRef.current.active) {
            if (headNavEnabledRef.current && nowMs - lastHeadNavMsRef.current >= 780) {
              const navScale = Math.max(0.6, Math.min(2.2, headNavSensitivityRef.current || 1.2));
              const yawTrigger = Math.max(6, (calProfile.yawThreshold || 12) / navScale);
              const pitchTrigger = Math.max(5, (calProfile.pitchThreshold || 10) / navScale);
              if (Math.abs(dyaw) >= yawTrigger && Math.abs(dyaw) >= Math.abs(dpitch)) {
                lastHeadNavMsRef.current = nowMs;
                onHeadNavigateRef.current?.(dyaw < 0 ? 'left' : 'right');
              } else if (Math.abs(dpitch) >= pitchTrigger) {
                lastHeadNavMsRef.current = nowMs;
                onHeadNavigateRef.current?.(dpitch < 0 ? 'up' : 'down');
              }
            }

            if (headTiltRollEnabledRef.current && nowMs - lastHeadRollMsRef.current >= 950) {
              const rollThresh = Math.max(8, Math.min(30, headRollThresholdRef.current || 16));
              if (Math.abs(rollDeg) >= rollThresh) {
                lastHeadRollMsRef.current = nowMs;
                onHeadTiltRollRef.current?.(rollDeg < 0 ? 'left' : 'right', rollDeg);
              }
            }

            if (smileActionEnabledRef.current && smilePct >= 62 && nowMs - lastSmileMsRef.current >= 1400) {
              lastSmileMsRef.current = nowMs;
              onSmileActionRef.current?.(smilePct);
            }
          }

          // 1C. Fast Eye-Gaze Edge Scrolling (paused during blink or auto-calibrating)
          if (
            canDriveCursor &&
            gazeScrollEnabledRef.current &&
            !cursorFrozenForBlink &&
            !autoCalSessionRef.current.active &&
            typeof window !== 'undefined' &&
            typeof document !== 'undefined'
          ) {
            const normY = computedY / Math.max(1, window.innerHeight);
            let nextDir: 'up' | 'down' | null = null;
            let edgeStrength = 0;
            if (normY <= 0.13) {
              nextDir = 'up';
              edgeStrength = Math.max(0.35, Math.min(1, (0.13 - normY) / 0.11));
            } else if (normY >= 0.87) {
              nextDir = 'down';
              edgeStrength = Math.max(0.35, Math.min(1, (normY - 0.87) / 0.11));
            }

            if (nextDir) {
              const speedFactor = Math.max(0.5, Math.min(3.0, gazeScrollSpeedRef.current));
              const pxDelta =
                (nextDir === 'down' ? 1 : -1) * edgeStrength * speedFactor * dtSec * 620;
              scrollActiveView(pxDelta);
            }

            if (lastScrollDirRef.current !== nextDir) {
              lastScrollDirRef.current = nextDir;
              setGazeScrollDir(nextDir);
            }
          } else if (lastScrollDirRef.current !== null) {
            lastScrollDirRef.current = null;
            setGazeScrollDir(null);
          }

          // 1D. Smart Blink Detection & Blink-to-Click (ignores light/brief natural blinks)
          const LONG_BLINK_MS = 400;
          const INSTANT_FIRM_MIN_MS = 110;
          const INSTANT_SOFT_MIN_MS = 260;
          const DOUBLE_BLINK_WINDOW_MS = 700;
          const CLICK_COOLDOWN_MS = 950;
          const activeBlinkMode = blinkClickModeRef.current;

          if (wantEye || (blinkClickEnabledRef.current && activeBlinkMode !== 'off')) {
            if (eyesClosed && !blinkActiveRef.current) {
              blinkActiveRef.current = true;
              blinkStartMsRef.current = nowMs;
              blinkLongTriggeredRef.current = false;
              blinkCountRef.current += 1;

              if (
                lastBlinkReleaseMsRef.current > 0 &&
                nowMs - lastBlinkReleaseMsRef.current <= DOUBLE_BLINK_WINDOW_MS
              ) {
                lastDoubleBlinkDetectedMsRef.current = nowMs;
              }

              if (
                gazeCursorEnabledRef.current &&
                blinkClickEnabledRef.current &&
                activeBlinkMode === 'double' &&
                lastBlinkReleaseMsRef.current > 0 &&
                nowMs - lastBlinkReleaseMsRef.current <= DOUBLE_BLINK_WINDOW_MS &&
                nowMs - lastClickFiredMsRef.current >= CLICK_COOLDOWN_MS
              ) {
                lastBlinkReleaseMsRef.current = 0;
                lastClickFiredMsRef.current = nowMs;
                setClickPulseId((n) => n + 1);
                onBlinkClickRef.current?.(computedX, computedY, 'double');
              }
            } else if (eyesClosed && blinkActiveRef.current) {
              const heldMs = nowMs - blinkStartMsRef.current;

              if (
                gazeCursorEnabledRef.current &&
                blinkClickEnabledRef.current &&
                nowMs - lastClickFiredMsRef.current >= CLICK_COOLDOWN_MS
              ) {
                if (activeBlinkMode === 'long') {
                  if (heldMs >= 160) {
                    nextProgressMode = 'blink';
                    nextProgressPct = Math.min(100, Math.round((heldMs / LONG_BLINK_MS) * 100));
                  }
                  if (heldMs >= LONG_BLINK_MS && !blinkLongTriggeredRef.current) {
                    blinkLongTriggeredRef.current = true;
                    lastClickFiredMsRef.current = nowMs;
                    nextProgressPct = 0;
                    nextProgressMode = null;
                    setClickPulseId((n) => n + 1);
                    onBlinkClickRef.current?.(computedX, computedY, 'long');
                  }
                } else if (activeBlinkMode === 'instant') {
                  const isFirmIntentional = minBlinkScore >= 0.72 && heldMs >= INSTANT_FIRM_MIN_MS;
                  const isDeliberateHold = heldMs >= INSTANT_SOFT_MIN_MS;
                  if (heldMs >= 75 && !blinkLongTriggeredRef.current) {
                    nextProgressMode = 'blink';
                    nextProgressPct = Math.min(
                      100,
                      Math.round((heldMs / INSTANT_SOFT_MIN_MS) * 100)
                    );
                  }
                  if ((isFirmIntentional || isDeliberateHold) && !blinkLongTriggeredRef.current) {
                    blinkLongTriggeredRef.current = true;
                    lastClickFiredMsRef.current = nowMs;
                    nextProgressPct = 0;
                    nextProgressMode = null;
                    setClickPulseId((n) => n + 1);
                    onBlinkClickRef.current?.(computedX, computedY, 'instant');
                  }
                }
              }
            } else if (!eyesClosed && blinkActiveRef.current) {
              blinkActiveRef.current = false;
              const heldMs = nowMs - blinkStartMsRef.current;
              // Record clean blink release (ignoring ultra-short jitter <45ms) for double-blink
              if (heldMs >= 45 && heldMs <= 480) {
                lastBlinkReleaseMsRef.current = nowMs;
              }
              blinkLongTriggeredRef.current = false;
            }
          }

          // 1E. Adjustable Dwell-Click (300ms–2000ms) + Hovered Target Identification
          let hoveredLabelNow: string | null = null;
          let clickableTarget: HTMLElement | null = null;

          if (canDriveCursor && typeof document !== 'undefined') {
            const el = document.elementFromPoint(computedX, computedY);
            const candidate = el?.closest(
              'button, a, input, select, textarea, [role="button"], [data-gaze-target]'
            ) as HTMLElement | null;
            if (candidate && !candidate.hasAttribute('disabled')) {
              clickableTarget = candidate;
              hoveredLabelNow =
                candidate.getAttribute('aria-label') ||
                candidate.textContent?.replace(/\s+/g, ' ').trim().slice(0, 36) ||
                candidate.tagName.toLowerCase();
            }
          }

          if (
            canDriveCursor &&
            dwellClickEnabledRef.current &&
            !eyesClosed &&
            !autoCalSessionRef.current.active &&
            clickableTarget
          ) {
            const prevDwell = dwellRef.current;
            const movedDist = Math.hypot(computedX - prevDwell.x, computedY - prevDwell.y);
            if (prevDwell.target === clickableTarget || movedDist <= 34) {
              const elapsedDwell = nowMs - prevDwell.since;
              const targetMs = Math.max(300, Math.min(2000, dwellTimeMsRef.current || 650));
              if (!prevDwell.fired && elapsedDwell >= 95 && nextProgressMode !== 'blink') {
                nextProgressMode = 'dwell';
                nextProgressPct = Math.min(100, Math.round((elapsedDwell / targetMs) * 100));
              }
              if (
                elapsedDwell >= targetMs &&
                !prevDwell.fired &&
                nowMs - lastClickFiredMsRef.current >= CLICK_COOLDOWN_MS
              ) {
                prevDwell.fired = true;
                lastClickFiredMsRef.current = nowMs;
                nextProgressPct = 0;
                nextProgressMode = null;
                setClickPulseId((n) => n + 1);
                onBlinkClickRef.current?.(computedX, computedY, 'dwell');
              }
            } else {
              dwellRef.current = {
                target: clickableTarget,
                x: computedX,
                y: computedY,
                since: nowMs,
                fired: false,
              };
            }
          } else {
            dwellRef.current = { target: null, x: 0, y: 0, since: 0, fired: false };
          }

          // Smoothly push progress ring changes without flooding React when idle
          const progressKey = `${nextProgressMode}:${nextProgressPct}`;
          if (
            progressKey !== lastProgressKeyRef.current &&
            (nextProgressPct === 0 || nowMs - lastProgressSyncRef.current >= 42)
          ) {
            lastProgressKeyRef.current = progressKey;
            lastProgressSyncRef.current = nowMs;
            setActionProgressMode(nextProgressMode);
            setActionProgressPct(nextProgressPct);
          }

          // 1F. Real Frame-to-Frame Accuracy / Drift Monitoring
          const extremeOffset = Math.abs(dyaw) > 30 || Math.abs(dhoriz) > 0.34;
          accuracyHistoryRef.current.push({
            irisOk: hasIrisLandmarks,
            horiz,
            vert,
            extreme: extremeOffset,
          });
          if (accuracyHistoryRef.current.length > 24) {
            accuracyHistoryRef.current.shift();
          }

          let direction: EyeTrackingStatus['direction'] = 'Center';
          const relHoriz = horiz - calProfile.neutralHoriz;
          const relVert = vert - calProfile.neutralVert;
          if (Math.abs(relHoriz) > Math.abs(relVert) && Math.abs(relHoriz) > 0.16) {
            direction = relHoriz > 0 ? 'Right' : 'Left';
          } else if (Math.abs(relVert) > 0.16) {
            direction = relVert > 0 ? 'Down' : 'Up';
          }
          frameDirection = hasIrisLandmarks ? direction : 'Unavailable';

          if (pushUi) {
            setFacePositionHint(posHint);

            if (accuracyHistoryRef.current.length >= 10) {
              const hist = accuracyHistoryRef.current;
              const lostIris = hist.filter((h) => !h.irisOk).length;
              const extremeCount = hist.filter((h) => h.extreme).length;
              let jitterSum = 0;
              for (let i = 1; i < hist.length; i++) {
                jitterSum +=
                  Math.abs(hist[i].horiz - hist[i - 1].horiz) +
                  Math.abs(hist[i].vert - hist[i - 1].vert);
              }
              const avgJitter = jitterSum / (hist.length - 1);
              if (
                lostIris > hist.length * 0.45 ||
                extremeCount >= hist.length - 2 ||
                avgJitter > 0.14
              ) {
                setAccuracyStatus('recalibrate');
              } else if (
                lostIris > hist.length * 0.2 ||
                currentLightRef.current === 'dim' ||
                avgJitter > 0.085
              ) {
                setAccuracyStatus('fair');
              } else {
                setAccuracyStatus('good');
              }
            }

            if (hoveredLabelNow !== lastHoveredLabelRef.current) {
              lastHoveredLabelRef.current = hoveredLabelNow;
              setHoveredTargetLabel(hoveredLabelNow);
            }

            if (wantFace) {
              setFaceStatus({
                state: 'tracking',
                detected: true,
                faceCount: result.faceLandmarks.length,
                yawDeg,
                pitchDeg,
                rollDeg,
                smilePct,
                leftBlinkPct: Math.round(leftBlink * 100),
                rightBlinkPct: Math.round(rightBlink * 100),
                jawOpenPct,
                confidenceLabel: 'Face locked',
              });
            }
            if (wantEye) {
              setEyeStatus({
                state: hasIrisLandmarks ? 'tracking' : 'searching',
                detected: hasIrisLandmarks,
                direction: frameDirection,
                horizontalOffset: Math.round(relHoriz * 100),
                verticalOffset: Math.round(relVert * 100),
                blinks: blinkCountRef.current,
                eyesClosed,
                qualityNote: hasIrisLandmarks
                  ? 'Camera-based iris & blink tracking active'
                  : 'Iris landmarks unavailable on current frame',
              });
            }
          }
        } else if (pushUi) {
          setCursorActive(false);
          setActionProgressPct(0);
          setActionProgressMode(null);
          setGazeScrollDir(null);
          setFacePositionHint('no_face');
          setAccuracyStatus('recalibrate');
          lastScrollDirRef.current = null;
          lastProgressKeyRef.current = 'null:0';
          dwellRef.current = { target: null, x: 0, y: 0, since: 0, fired: false };
          lastHoveredLabelRef.current = null;
          setHoveredTargetLabel(null);
          if (wantFace) {
            setFaceStatus((prev) => ({
              ...prev,
              state: 'searching',
              detected: false,
              faceCount: 0,
              confidenceLabel: 'No face in frame',
            }));
          }
          if (wantEye) {
            setEyeStatus((prev) => ({
              ...prev,
              state: 'searching',
              detected: false,
              direction: 'Unavailable',
              eyesClosed: false,
              blinks: blinkCountRef.current,
              qualityNote: 'No eyes detected in frame',
            }));
          }
        }
      } catch (err) {
        if (pushUi) {
          const msg = err instanceof Error ? err.message : 'Face inference failed';
          if (wantFace) {
            setFaceStatus((prev) => ({ ...prev, state: 'error', detected: false, error: msg }));
          }
          if (wantEye) {
            setEyeStatus((prev) => ({
              ...prev,
              state: 'error',
              detected: false,
              direction: 'Unavailable',
              error: msg,
            }));
          }
        }
      }
    }

    // 2. Real-Time Hand Gesture, Left/Right Hands, Swipe, Index Pointing Cursor & Two-Finger Scroll
    let handDetectedNow = false;
    let handCountNow = 0;
    let leftHandNow = false;
    let rightHandNow = false;
    let handednessNow = '—';
    let handErrorMsg: string | null = null;
    let handHoldPct = 0;
    let swipeDirNow: SwipeDirection =
      swipeDisplayUntilRef.current.until > nowMs ? swipeDisplayUntilRef.current.dir : 'none';
    let twoFingerActiveNow = false;
    let handCursorActiveNow = false;
    let twoFingerScrollDirNow: 'up' | 'down' | null = null;

    if (wantHand && gestureRecognizerRef.current) {
      try {
        const result = gestureRecognizerRef.current.recognizeForVideo(video, nowMs);
        const hands = result.landmarks || [];
        const gestures = result.gestures || [];
        const handednesses = result.handednesses || [];

        if (hands.length > 0) {
          handDetectedNow = true;
          handCountNow = hands.length;

          const perHandLabels: string[] = [];
          const perHandClassified: Array<{ key: string; confidence: number; handedness: string; idx: number }> = [];
          const minConf = Math.max(0.4, Math.min(0.92, gestureMinConfidenceRef.current || 0.62));

          for (let hIdx = 0; hIdx < hands.length; hIdx++) {
            const rawHanded = handednesses[hIdx]?.[0]?.categoryName || '';
            const normHanded =
              rawHanded === 'Left' || rawHanded === 'Right'
                ? mirrorRef.current
                  ? rawHanded === 'Left'
                    ? 'Right'
                    : 'Left'
                  : rawHanded
                : 'Hand';
            if (normHanded === 'Left') leftHandNow = true;
            if (normHanded === 'Right') rightHandNow = true;
            perHandLabels.push(normHanded);

            const topG = gestures[hIdx]?.[0];
            const cls = classifyHandWithLandmarks(
              hands[hIdx],
              topG?.categoryName || 'None',
              topG?.score || 0,
              minConf
            );
            perHandClassified.push({ ...cls, handedness: normHanded, idx: hIdx });
          }

          handednessNow =
            leftHandNow && rightHandNow
              ? 'Left + Right'
              : perHandLabels[0] || '—';

          // Pick primary active hand (prefer Pointing_Up/Two_Fingers/recognized gesture, else first hand)
          const activeHandInfo =
            perHandClassified.find((h) => h.key !== 'None') || perHandClassified[0];
          const primaryHand = hands[activeHandInfo.idx];
          frameHandGesture = activeHandInfo.key;
          frameHandConf = Math.round(activeHandInfo.confidence * 100);

          if (ctx) {
            const connections = vision.GestureRecognizer.HAND_CONNECTIONS || [];
            hands.forEach((hand: Array<{ x: number; y: number }>, idx: number) => {
              const label = perHandLabels[idx];
              const strokeCol =
                label === 'Left' ? 'rgba(52, 211, 153, 0.92)' : 'rgba(34, 211, 238, 0.92)';
              ctx.strokeStyle = strokeCol;
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              for (const conn of connections) {
                const a = hand[conn.start];
                const b = hand[conn.end];
                if (!a || !b) continue;
                ctx.moveTo(a.x * width, a.y * height);
                ctx.lineTo(b.x * width, b.y * height);
              }
              ctx.stroke();

              ctx.fillStyle = label === 'Left' ? '#A7F3D0' : '#CFFAFE';
              for (const pt of hand) {
                ctx.beginPath();
                ctx.arc(pt.x * width, pt.y * height, 3.6, 0, Math.PI * 2);
                ctx.fill();
              }

              // Highlight index tip in cursor mode or two-finger tips during scroll
              const clsKey = perHandClassified[idx]?.key;
              if (clsKey === 'Pointing_Up' && hand[8]) {
                ctx.strokeStyle = '#F59E0B';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.arc(hand[8].x * width, hand[8].y * height, 9, 0, Math.PI * 2);
                ctx.stroke();
              } else if (clsKey === 'Two_Fingers' && hand[8] && hand[12]) {
                ctx.strokeStyle = '#A78BFA';
                ctx.lineWidth = 2.5;
                [hand[8], hand[12]].forEach((tip) => {
                  ctx.beginPath();
                  ctx.arc(tip.x * width, tip.y * height, 8, 0, Math.PI * 2);
                  ctx.stroke();
                });
              }
            });
          }

          // Hand Calibration session
          if (handCalSessionRef.current.active && primaryHand) {
            const elapsedHandCal = nowMs - handCalSessionRef.current.startedAt;
            const centerX = (primaryHand[0].x + primaryHand[9].x) / 2;
            const centerY = (primaryHand[0].y + primaryHand[9].y) / 2;
            const span = lmDist(primaryHand[0], primaryHand[9]);
            handCalSessionRef.current.samples.push({ x: centerX, y: centerY, span });
            const targetHandSamples = 7;
            setHandCalibrationPct(
              Math.min(100, Math.round((handCalSessionRef.current.samples.length / targetHandSamples) * 100))
            );
            if (
              handCalSessionRef.current.samples.length >= targetHandSamples ||
              (elapsedHandCal > 2000 && handCalSessionRef.current.samples.length >= 3)
            ) {
              const sList = handCalSessionRef.current.samples;
              const nx = Number(trimmedMean(sList.map((s) => s.x)).toFixed(3));
              const ny = Number(trimmedMean(sList.map((s) => s.y)).toFixed(3));
              const nSpan = Math.max(0.08, Math.min(0.45, trimmedMean(sList.map((s) => s.span))));
              const updatedProfile: IntentionCalibrationProfile = {
                ...calibrationProfileRef.current,
                handNeutralX: nx,
                handNeutralY: ny,
                handSpanScale: Number((0.18 / nSpan).toFixed(2)),
                handCalibratedAt: new Date().toISOString(),
              };
              const cb = handCalSessionRef.current.onComplete;
              handCalSessionRef.current = { active: false, startedAt: 0, samples: [] };
              setHandCalibrating(false);
              setHandCalibrationPct(0);
              cb?.(updatedProfile);
            } else if (elapsedHandCal > 2600) {
              handCalSessionRef.current = { active: false, startedAt: 0, samples: [] };
              setHandCalibrating(false);
              setHandCalibrationPct(0);
            }
          }

          // Custom landmark pose evaluation
          const handVector = normalizeHandLandmarks(primaryHand);
          lastHandVectorRef.current = handVector;
          const customHit = findBestCustomPose(handVector, customPosesRef.current);
          if (customHit && customHit.confidencePct >= customHit.pose.thresholdPct) {
            frameCustomPoseId = customHit.pose.id;
            frameCustomPoseName = customHit.pose.name;
            frameCustomPoseConf = customHit.confidencePct;
          }

          // 2A. Swipe Left / Right trajectory detection (suppressed during tight pointing cursor, two-finger scroll, or closed fist)
          const suppressSwipeForMode =
            frameHandGesture === 'Closed_Fist' ||
            (handCursorEnabledRef.current &&
              activeHandInfo.key === 'Pointing_Up' &&
              handGestureMapRef.current.Pointing_Up === 'cursor_move') ||
            (activeHandInfo.key === 'Two_Fingers' &&
              handGestureMapRef.current.Two_Fingers === 'scroll_two_fingers');

          if (suppressSwipeForMode) {
            swipeHistoryRef.current = [];
          } else {
            const wristX = (primaryHand[0].x + primaryHand[9].x) / 2;
            const wristY = (primaryHand[0].y + primaryHand[9].y) / 2;
            swipeHistoryRef.current.push({ t: nowMs, x: wristX, y: wristY });
            while (swipeHistoryRef.current.length > 0 && nowMs - swipeHistoryRef.current[0].t > 360) {
              swipeHistoryRef.current.shift();
            }

            if (
              swipeHistoryRef.current.length >= 4 &&
              nowMs >= swipeCooldownUntilRef.current
            ) {
              const firstPt = swipeHistoryRef.current[0];
              const lastPt = swipeHistoryRef.current[swipeHistoryRef.current.length - 1];
              const dtSwipe = Math.max(80, lastPt.t - firstPt.t);
              if (dtSwipe <= 380) {
                const rawDx = lastPt.x - firstPt.x;
                const dx = mirrorRef.current ? -rawDx : rawDx;
                const dy = lastPt.y - firstPt.y;
                const sens = Math.max(0.5, Math.min(2.2, swipeSensitivityRef.current || 1.2));
                const swipeThreshold = 0.22 / sens;
                if (Math.abs(dx) >= swipeThreshold && Math.abs(dx) > Math.abs(dy) * 1.45) {
                  const dir: SwipeDirection = dx > 0 ? 'right' : 'left';
                  swipeCooldownUntilRef.current = nowMs + 900;
                  swipeHistoryRef.current = [];
                  swipeDisplayUntilRef.current = { dir, until: nowMs + 950 };
                  swipeDirNow = dir;
                  const swipeKey: HandGestureKey = dir === 'left' ? 'Swipe_Left' : 'Swipe_Right';
                  frameHandGesture = swipeKey;
                  frameHandConf = 92;
                  const mapped = handGestureMapRef.current[swipeKey];
                  if (gestureActionsEnabledRef.current && mapped && mapped !== 'none') {
                    onSwipeGestureRef.current?.(dir, mapped, activeHandInfo.handedness);
                  }
                }
              }
            }
          }

          // 2B. Index Finger Pointing -> Smooth Hand Cursor Movement
          const pointerAction = handGestureMapRef.current.Pointing_Up;
          if (
            handCursorEnabledRef.current &&
            activeHandInfo.key === 'Pointing_Up' &&
            pointerAction === 'cursor_move' &&
            primaryHand[8] &&
            typeof window !== 'undefined'
          ) {
            handCursorActiveNow = true;
            const rawTipX = mirrorRef.current ? 1 - primaryHand[8].x : primaryHand[8].x;
            const rawTipY = primaryHand[8].y;
            const nHandX = mirrorRef.current
              ? 1 - (calProfile.handNeutralX ?? 0.5)
              : (calProfile.handNeutralX ?? 0.5);
            const nHandY = calProfile.handNeutralY ?? 0.5;
            const handSens = Math.max(0.8, Math.min(2.6, handCursorSensitivityRef.current || 1.6));
            const targetX = Math.max(0.02, Math.min(0.98, 0.5 + (rawTipX - nHandX) * handSens));
            const targetY = Math.max(0.02, Math.min(0.98, 0.5 + (rawTipY - nHandY) * handSens));
            const fx = handFilterXRef.current.filter(targetX, dtSec);
            const fy = handFilterYRef.current.filter(targetY, dtSec);
            const cx = Math.round(fx * window.innerWidth);
            const cy = Math.round(fy * window.innerHeight);
            applyCursorTransform(cx, cy);
            onPointerNormalizedRef.current?.(fx, fy);
            if (pushUi) {
              setCursorPos({ x: cx, y: cy });
              setCursorActive(true);
            }
            if (typeof document !== 'undefined') {
              const el = document.elementFromPoint(cx, cy);
              const candidate = el?.closest(
                'button, a, input, select, textarea, [role="button"], [data-gaze-target]'
              ) as HTMLElement | null;
              if (candidate && !candidate.hasAttribute('disabled')) {
                const lbl =
                  candidate.getAttribute('aria-label') ||
                  candidate.textContent?.replace(/\s+/g, ' ').trim().slice(0, 36) ||
                  candidate.tagName.toLowerCase();
                if (lbl !== lastHoveredLabelRef.current) {
                  lastHoveredLabelRef.current = lbl;
                  if (pushUi) setHoveredTargetLabel(lbl);
                }
              }
            }
          } else {
            handFilterXRef.current.reset();
            handFilterYRef.current.reset();
          }

          // 2C. Two Fingers -> Smooth Vertical Scroll
          const twoFingerAction = handGestureMapRef.current.Two_Fingers;
          if (
            gestureActionsEnabledRef.current &&
            activeHandInfo.key === 'Two_Fingers' &&
            twoFingerAction === 'scroll_two_fingers' &&
            primaryHand[8] &&
            primaryHand[12] &&
            typeof document !== 'undefined'
          ) {
            twoFingerActiveNow = true;
            const midY = (primaryHand[8].y + primaryHand[12].y) / 2;
            const prevY = twoFingerPrevYRef.current;
            if (prevY !== null) {
              const dyTwo = midY - prevY;
              if (Math.abs(dyTwo) > 0.005) {
                const scrollMult = Math.max(0.8, Math.min(2.6, handCursorSensitivityRef.current || 1.6));
                const pxScroll = dyTwo * 1500 * scrollMult;
                twoFingerScrollDirNow = pxScroll > 0 ? 'down' : 'up';
                scrollActiveView(pxScroll);
              }
            }
            twoFingerPrevYRef.current = midY;
          } else {
            twoFingerPrevYRef.current = null;
          }

          // 2D. Configurable Discrete Hand Gesture Hold & Anti-Repeat Dispatch
          const isBuiltInStaticKey =
            activeHandInfo.key === 'Open_Palm' ||
            activeHandInfo.key === 'Closed_Fist' ||
            activeHandInfo.key === 'Thumbs_Up' ||
            activeHandInfo.key === 'Two_Fingers' ||
            activeHandInfo.key === 'Pointing_Up';

          if (gestureActionsEnabledRef.current && isBuiltInStaticKey) {
            const gKey = activeHandInfo.key as HandGestureKey;
            const mappedAction = handGestureMapRef.current[gKey];
            const isContinuousMode =
              (gKey === 'Pointing_Up' && mappedAction === 'cursor_move') ||
              (gKey === 'Two_Fingers' && mappedAction === 'scroll_two_fingers');

            if (mappedAction && mappedAction !== 'none' && !isContinuousMode) {
              const targetHoldMs =
                mappedAction === 'pause_stop'
                  ? Math.min(550, Math.max(350, gestureHoldMsRef.current || 650))
                  : Math.max(350, Math.min(1600, gestureHoldMsRef.current || 650));

              if (handHoldRef.current.key !== `${gKey}:${mappedAction}`) {
                handHoldRef.current = {
                  key: `${gKey}:${mappedAction}`,
                  since: nowMs,
                  triggered: false,
                };
              } else {
                const elapsedHold = nowMs - handHoldRef.current.since;
                handHoldPct = Math.min(100, Math.round((elapsedHold / targetHoldMs) * 100));
                if (elapsedHold >= targetHoldMs && !handHoldRef.current.triggered) {
                  handHoldRef.current.triggered = true;
                  onHandGestureActionRef.current?.(
                    gKey,
                    mappedAction,
                    activeHandInfo.handedness,
                    frameHandConf
                  );
                }
              }
            } else {
              handHoldRef.current = { key: '', since: 0, triggered: false };
            }
          } else {
            handHoldRef.current = { key: '', since: 0, triggered: false };
          }
        } else {
          lastHandVectorRef.current = null;
          swipeHistoryRef.current = [];
          twoFingerPrevYRef.current = null;
          handHoldRef.current = { key: '', since: 0, triggered: false };
        }
      } catch (err) {
        handErrorMsg = err instanceof Error ? err.message : 'Hand inference failed';
        lastHandVectorRef.current = null;
      }
    } else {
      lastHandVectorRef.current = null;
      swipeHistoryRef.current = [];
      twoFingerPrevYRef.current = null;
    }

    handCursorActiveRef.current = handCursorActiveNow;

    // 3. Multimodal Intention Engine Evaluation (combos + custom trained poses + non-built-in cues)
    const snapshot: IntentionSignalSnapshot = {
      handGesture: frameHandGesture,
      handConfidencePct: frameHandConf,
      customPoseId: frameCustomPoseId,
      customPoseName: frameCustomPoseName,
      customPoseConfidencePct: frameCustomPoseConf,
      headTilt: getRelativeHeadTilt(frameYaw, framePitch, calProfile),
      headYawDeg: frameYaw,
      headPitchDeg: framePitch,
      rollDeg: frameRoll,
      eyeDirection: frameDirection,
      eyesClosed: frameEyesClosed,
      doubleBlinkRecent:
        lastDoubleBlinkDetectedMsRef.current > 0 &&
        nowMs - lastDoubleBlinkDetectedMsRef.current <= 1200,
      smilePct: frameSmile,
      jawOpenPct: frameJaw,
      hoveredTarget: lastHoveredLabelRef.current,
    };

    let holdPct = handHoldPct;
    let currentHoldState: IntentionHoldState | null = null;

    if (gestureActionsEnabledRef.current) {
      const rules = intentionRulesRef.current;
      // Exclude single-hand built-in rules already handled by configurable HandGestureMap unless combined with face/eye/custom cues
      const comboOrCustomRules = rules.filter((r) => {
        const c = r.condition;
        const hasExtraCue =
          Boolean(c.customPoseId) ||
          c.headTilt !== 'any' ||
          c.eyeGaze !== 'any' ||
          c.blinkPattern !== 'any' ||
          c.facialCue !== 'any';
        if (hasExtraCue) return true;
        return !SINGLE_HAND_BUILTIN_KEYS.has(c.handGesture);
      });

      if (comboOrCustomRules.length > 0) {
        const evalResult = evaluateIntentionRules(comboOrCustomRules, snapshot, calProfile);
        if (evalResult.matchedRule) {
          const rule = evalResult.matchedRule;
          const holdTargetMs = Math.max(400, rule.holdMs || HOLD_DURATION_MS);
          if (holdRef.current.key !== rule.id) {
            holdRef.current = { key: rule.id, since: nowMs, triggered: false };
          } else {
            const elapsed = nowMs - holdRef.current.since;
            holdPct = Math.max(holdPct, Math.min(100, Math.round((elapsed / holdTargetMs) * 100)));
            currentHoldState = {
              ruleId: rule.id,
              ruleName: rule.name,
              cueSummary: evalResult.activeCueSummary,
              confidencePct: evalResult.confidencePct,
              progressPct: holdPct,
            };
            if (elapsed >= holdTargetMs && !holdRef.current.triggered) {
              holdRef.current.triggered = true;
              onIntentionMatchedRef.current?.(
                rule,
                evalResult.confidencePct,
                evalResult.activeCueSummary
              );
            }
          }
        } else {
          holdRef.current = { key: '', since: 0, triggered: false };
        }
      } else {
        holdRef.current = { key: '', since: 0, triggered: false };
      }
    } else {
      holdRef.current = { key: '', since: 0, triggered: false };
    }

    if (pushUi) {
      setSignalSnapshot(snapshot);
      setIntentionHold(currentHoldState);
      if (!handDetectedNow && !gazeCursorEnabledRef.current) {
        setCursorActive(false);
      }
      if (wantHand && gestureRecognizerRef.current) {
        if (handErrorMsg) {
          setHandStatus({ ...INITIAL_HAND, state: 'error', error: handErrorMsg });
        } else if (handDetectedNow) {
          setHandStatus({
            state: 'tracking',
            detected: true,
            handCount: handCountNow,
            leftHandDetected: leftHandNow,
            rightHandDetected: rightHandNow,
            gestureKey: frameHandGesture,
            gestureLabel: GESTURE_LABELS[frameHandGesture] || frameHandGesture,
            confidencePct: frameHandConf,
            handedness: handednessNow,
            holdProgressPct: holdPct,
            swipeDirection: swipeDirNow,
            twoFingerActive: twoFingerActiveNow,
            handCursorActive: handCursorActiveNow,
            twoFingerScrollDir: twoFingerScrollDirNow,
            customPoseName: frameCustomPoseName,
            customPoseConfidencePct: frameCustomPoseConf,
          });
        } else {
          setHandStatus({
            ...INITIAL_HAND,
            state: 'searching',
          });
        }
      }
    }

    if (ctx) ctx.restore();
    rafRef.current = requestAnimationFrame(runLoop);
  }, [applyCursorTransform]);

  const startCamera = useCallback(
    async (opts?: {
      facing?: 'user' | 'environment';
      needFace?: boolean;
      needHand?: boolean;
    }) => {
      const targetFacing = opts?.facing || facingMode;
      const needFace = opts?.needFace ?? (enableFaceRef.current || enableEyeRef.current);
      const needHand = opts?.needHand ?? enableHandRef.current;

      if (!mediaDevicesSupported) {
        setCameraError('Camera API (getUserMedia) is not supported in this browser.');
        return false;
      }
      if (!secureContext) {
        setCameraError('Camera access requires HTTPS (secure context).');
        return false;
      }

      setCameraError(null);
      setLoadingStage('Requesting camera permission...');

      try {
        const useLowPower = lowPowerVisionRef.current;
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: targetFacing,
            width: { ideal: useLowPower ? 480 : 640 },
            height: { ideal: useLowPower ? 360 : 480 },
            frameRate: { ideal: useLowPower ? 24 : 30 },
          },
          audio: false,
        });

        onPermissionChange();
        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        setCameraActive(true);
        const ok = await ensureModels(needFace, needHand);
        if (ok && streamRef.current === stream && rafRef.current === null) {
          rafRef.current = requestAnimationFrame(runLoop);
        }
        return ok;
      } catch (err) {
        stopCamera();
        onPermissionChange();
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setCameraError(
            'Camera permission was denied. Enable Camera access in Android Chrome site settings and try again.'
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setCameraError('No camera was detected on this device.');
        } else if (name === 'NotReadableError' || name === 'TrackStartError') {
          setCameraError('Your camera is currently busy in another app or browser tab.');
        } else {
          setCameraError(err instanceof Error ? err.message : 'Unable to start camera.');
        }
        return false;
      }
    },
    [ensureModels, facingMode, mediaDevicesSupported, onPermissionChange, runLoop, secureContext, stopCamera]
  );

  const flipCamera = useCallback(async () => {
    const next = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(next);
    if (cameraActive) {
      stopCamera();
      await startCamera({ facing: next });
    }
  }, [cameraActive, facingMode, startCamera, stopCamera]);

  const toggleFaceModule = useCallback(
    async (enabled: boolean) => {
      setEnableFace(enabled);
      if (enabled && cameraActive) {
        await ensureModels(true, false);
        if (rafRef.current === null && streamRef.current) {
          rafRef.current = requestAnimationFrame(runLoop);
        }
      }
    },
    [cameraActive, ensureModels, runLoop]
  );

  const toggleHandModule = useCallback(
    async (enabled: boolean) => {
      setEnableHand(enabled);
      if (enabled && cameraActive) {
        await ensureModels(false, true);
        if (rafRef.current === null && streamRef.current) {
          rafRef.current = requestAnimationFrame(runLoop);
        }
      }
    },
    [cameraActive, ensureModels, runLoop]
  );

  const toggleEyeModule = useCallback(
    async (enabled: boolean) => {
      setEnableEye(enabled);
      if (enabled && cameraActive) {
        await ensureModels(true, false);
        if (rafRef.current === null && streamRef.current) {
          rafRef.current = requestAnimationFrame(runLoop);
        }
      }
    },
    [cameraActive, ensureModels, runLoop]
  );

  // Clean shutdown on unmount
  useEffect(() => {
    return () => {
      stopCamera();
      try {
        faceLandmarkerRef.current?.close?.();
        gestureRecognizerRef.current?.close?.();
      } catch {
        // Ignore teardown errors
      }
    };
  }, [stopCamera]);

  return {
    cameraActive,
    facingMode,
    cameraError,
    loadingStage,
    fps,
    enableFace,
    enableHand,
    enableEye,
    faceModelLoaded,
    handModelLoaded,
    faceStatus,
    handStatus,
    eyeStatus,
    signalSnapshot,
    intentionHold,
    cursorPos,
    cursorPosRef,
    cursorActive,
    blinkProgressPct: actionProgressMode === 'blink' ? actionProgressPct : 0,
    actionProgressPct,
    actionProgressMode,
    gazeScrollDir,
    clickPulseId,
    hoveredTargetLabel,
    calibrated,
    calibratingAuto,
    autoCalibrationPct,
    handCalibrating,
    handCalibrationPct,
    lightingStatus,
    facePositionHint,
    accuracyStatus,
    eyeActiveSeconds,
    bindVideoElement,
    bindCanvasElement,
    bindCursorElement,
    startCamera,
    stopCamera,
    flipCamera,
    toggleFaceModule,
    toggleHandModule,
    toggleEyeModule,
    resetBlinks,
    resetEyeTimer,
    calibrateCenter,
    autoCalibrateEyes,
    calibrateHand,
    captureHandSample,
    captureCalibrationBaseline,
  };
}

export type VisionEngine = ReturnType<typeof useVisionEngine>;
