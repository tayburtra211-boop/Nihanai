import {
  AlertTriangle,
  Camera,
  CameraOff,
  Crosshair,
  Hand,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import type { VisionEngine } from '../../hooks/useVisionEngine';
import type {
  AppSettings,
  HandGestureKey,
  HandMappedAction,
  IntentionCalibrationProfile,
} from '../../types';
import { DEFAULT_HAND_GESTURE_MAP } from '../../lib/storage';

interface HandGestureModuleProps {
  engine: VisionEngine;
  settings: AppSettings;
  calibrationProfile?: IntentionCalibrationProfile;
  gestureActionsEnabled: boolean;
  onToggleGestureActions: (enabled: boolean) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onCalibrateHand: () => void;
  onOpenIntentionMapping?: () => void;
}

const GESTURE_CARDS: Array<{
  key: HandGestureKey;
  title: string;
  hint: string;
}> = [
  { key: 'Open_Palm', title: 'Open Palm', hint: 'Hold all fingers open' },
  { key: 'Closed_Fist', title: 'Closed Fist', hint: 'Close fingers into fist' },
  { key: 'Pointing_Up', title: 'Index Finger Pointing', hint: 'Point index finger to aim' },
  { key: 'Thumbs_Up', title: 'Thumbs Up', hint: 'Raise thumb upright' },
  { key: 'Swipe_Left', title: 'Swipe Left', hint: 'Brisk horizontal swipe left' },
  { key: 'Swipe_Right', title: 'Swipe Right', hint: 'Brisk horizontal swipe right' },
  { key: 'Two_Fingers', title: 'Two Fingers', hint: 'Raise index + middle & move up/down' },
];

const MAPPED_ACTION_OPTIONS: Array<{ value: HandMappedAction; label: string }> = [
  { value: 'pause_stop', label: 'Pause or Stop' },
  { value: 'select_click', label: 'Select / Click' },
  { value: 'cursor_move', label: 'Cursor Movement' },
  { value: 'confirm_action', label: 'Confirm Active Dialog' },
  { value: 'nav_backward', label: 'Navigate Backward' },
  { value: 'nav_forward', label: 'Navigate Forward' },
  { value: 'scroll_two_fingers', label: 'Two-Finger Smooth Scroll' },
  { value: 'scroll_up', label: 'Step Scroll Up' },
  { value: 'scroll_down', label: 'Step Scroll Down' },
  { value: 'recenter_cursor', label: 'Recenter Cursor' },
  { value: 'go_home', label: 'Go to Home Menu' },
  { value: 'none', label: 'Disabled' },
];

export function HandGestureModule({
  engine,
  settings,
  calibrationProfile,
  gestureActionsEnabled,
  onToggleGestureActions,
  onUpdateSettings,
  onCalibrateHand,
  onOpenIntentionMapping,
}: HandGestureModuleProps) {
  const s = engine.handStatus;

  const badge =
    s.state === 'tracking'
      ? {
          label: s.gestureKey !== 'None' ? s.gestureLabel : 'Hand detected',
          color: 'text-emerald-700 dark:text-emerald-300',
        }
      : s.state === 'searching'
      ? { label: 'Searching for hand', color: 'text-amber-700 dark:text-amber-300' }
      : s.state === 'loading'
      ? { label: 'Loading model…', color: 'text-violet-700 dark:text-violet-300' }
      : s.state === 'error'
      ? { label: 'Error', color: 'text-rose-700 dark:text-rose-300' }
      : { label: 'Off', color: 'text-indigo-500 dark:text-indigo-muted' };

  const modeSummary = s.handCursorActive
    ? 'Index Cursor'
    : s.twoFingerActive
    ? `2-Finger Scroll${s.twoFingerScrollDir ? ` (${s.twoFingerScrollDir})` : ''}`
    : s.swipeDirection !== 'none'
    ? `Swipe ${s.swipeDirection}`
    : s.detected
    ? 'Standard Gesture'
    : 'Idle';

  const handleMapChange = (key: HandGestureKey, action: HandMappedAction) => {
    onUpdateSettings({
      handGestureMap: {
        ...settings.handGestureMap,
        [key]: action,
      },
    });
  };

  const handleResetDefaults = () => {
    onUpdateSettings({
      handGestureMap: { ...DEFAULT_HAND_GESTURE_MAP },
      gestureMinConfidence: 0.62,
      gestureHoldMs: 650,
      swipeSensitivity: 1.2,
      handCursorSensitivity: 1.6,
      handCursorEnabled: true,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-indigo-200/80 bg-white p-4 shadow-sm dark:border-violet-300/15 dark:bg-[#0e1530] dark:shadow-none sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-600/12 text-violet-700 dark:bg-violet-600/20 dark:text-violet-300">
            <Hand className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-base font-semibold text-indigo-950 dark:text-white">
                Real-Time Hand Gesture Control
              </h2>
              <span className={`text-xs font-medium ${badge.color}`}>{badge.label}</span>
            </div>
            <p className="mt-0.5 text-xs text-indigo-700/80 dark:text-indigo-muted">
              Detects Left & Right hands, 7 configurable hand gestures, index finger pointing cursor, two-finger scroll, and left/right swipes on-device.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onCalibrateHand}
            disabled={!engine.cameraActive || engine.handCalibrating}
            className="flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-400/50 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 dark:bg-emerald-950/35 dark:text-emerald-200"
          >
            <Crosshair className="h-4 w-4" />
            <span>
              {engine.handCalibrating
                ? `Calibrating ${engine.handCalibrationPct}%`
                : 'Calibrate Hand'}
            </span>
          </button>

          <label className="flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 text-xs text-indigo-900 dark:border-violet-300/20 dark:bg-[#0a1026] dark:text-[#e4e9ff]">
            <input
              type="checkbox"
              checked={engine.enableHand}
              onChange={(e) => engine.toggleHandModule(e.target.checked)}
              className="h-4 w-4 accent-violet-500"
            />
            <span>Active</span>
          </label>

          <button
            type="button"
            onClick={() =>
              engine.cameraActive
                ? engine.stopCamera()
                : engine.startCamera({ needFace: engine.enableFace, needHand: true })
            }
            className={`flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-medium text-white ${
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
                <span>Allow & Start</span>
              </>
            )}
          </button>
        </div>
      </div>

      {s.error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-900 dark:border-rose-400/35 dark:bg-rose-950/35 dark:text-rose-100">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{s.error}</span>
        </div>
      )}

      {/* Live readout */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-indigo-200/80 bg-white p-3.5 shadow-sm dark:border-violet-300/12 dark:bg-[#0c132b] dark:shadow-none">
          <div className="text-[11px] text-indigo-600/80 dark:text-indigo-muted">Detected Gesture</div>
          <div className="mt-1 truncate text-sm font-semibold text-indigo-950 dark:text-white">
            {s.gestureLabel}
          </div>
        </div>
        <div className="rounded-xl border border-indigo-200/80 bg-white p-3.5 shadow-sm dark:border-violet-300/12 dark:bg-[#0c132b] dark:shadow-none">
          <div className="text-[11px] text-indigo-600/80 dark:text-indigo-muted">Confidence</div>
          <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-indigo-950 dark:text-white">
            {s.detected ? `${s.confidencePct}%` : '—'}
          </div>
        </div>
        <div className="rounded-xl border border-indigo-200/80 bg-white p-3.5 shadow-sm dark:border-violet-300/12 dark:bg-[#0c132b] dark:shadow-none">
          <div className="text-[11px] text-indigo-600/80 dark:text-indigo-muted">Active Hands</div>
          <div className="mt-1 text-sm font-semibold text-indigo-950 dark:text-white">
            {s.detected
              ? `${s.handedness} (${s.handCount})`
              : 'None'}
          </div>
        </div>
        <div className="rounded-xl border border-indigo-200/80 bg-white p-3.5 shadow-sm dark:border-violet-300/12 dark:bg-[#0c132b] dark:shadow-none">
          <div className="text-[11px] text-indigo-600/80 dark:text-indigo-muted">Left / Right</div>
          <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-indigo-950 dark:text-white">
            {s.leftHandDetected ? 'L✓' : 'L–'} / {s.rightHandDetected ? 'R✓' : 'R–'}
          </div>
        </div>
        <div className="rounded-xl border border-indigo-200/80 bg-white p-3.5 shadow-sm dark:border-violet-300/12 dark:bg-[#0c132b] dark:shadow-none">
          <div className="text-[11px] text-indigo-600/80 dark:text-indigo-muted">Mode</div>
          <div className="mt-1 truncate text-sm font-semibold text-violet-700 dark:text-violet-300">
            {modeSummary}
          </div>
        </div>
        <div className="rounded-xl border border-indigo-200/80 bg-white p-3.5 shadow-sm dark:border-violet-300/12 dark:bg-[#0c132b] dark:shadow-none">
          <div className="text-[11px] text-indigo-600/80 dark:text-indigo-muted">Calibration</div>
          <div className="mt-1 text-sm font-semibold text-indigo-950 dark:text-white">
            {calibrationProfile?.handCalibratedAt ? 'Calibrated' : 'Default center'}
          </div>
        </div>
      </div>

      {/* Controls, Sliders & Hold-Lock */}
      <div className="space-y-4 rounded-2xl border border-indigo-200/80 bg-white p-4 shadow-sm dark:border-violet-300/15 dark:bg-[#0e1530] dark:shadow-none">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-3.5 dark:border-violet-300/15 dark:bg-[#090f24]">
            <div className="flex items-start gap-2.5 py-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-violet-600 dark:text-violet-300" />
              <div>
                <div className="text-xs font-semibold text-indigo-950 dark:text-white">
                  Enable Gesture & Swipe Actions
                </div>
                <div className="text-[11px] text-indigo-700/80 dark:text-indigo-muted">
                  Uses anti-repeat hold lock to prevent accidental triggers.
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={gestureActionsEnabled}
              onChange={(e) => onToggleGestureActions(e.target.checked)}
              className="h-5 w-5 shrink-0 accent-violet-500"
            />
          </label>

          <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-3.5 dark:border-violet-300/15 dark:bg-[#090f24]">
            <div className="py-2">
              <div className="text-xs font-semibold text-indigo-950 dark:text-white">
                Index Finger Cursor Movement
              </div>
              <div className="text-[11px] text-indigo-700/80 dark:text-indigo-muted">
                Aim cursor directly with your index fingertip while pointing.
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.handCursorEnabled}
              onChange={(e) => onUpdateSettings({ handCursorEnabled: e.target.checked })}
              className="h-5 w-5 shrink-0 accent-amber-500"
            />
          </label>
        </div>

        {gestureActionsEnabled && s.holdProgressPct > 0 && (
          <div>
            <div className="mb-1 flex justify-between text-[11px] text-violet-800 dark:text-violet-200">
              <span>Holding {s.customPoseName || s.gestureLabel}</span>
              <span className="font-mono tabular-nums">{s.holdProgressPct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-indigo-100 dark:bg-[#080d1f]">
              <div
                className="h-full bg-violet-500 transition-all duration-100"
                style={{ width: `${s.holdProgressPct}%` }}
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <div className="flex items-center justify-between text-xs text-indigo-700/80 dark:text-indigo-muted">
              <label htmlFor="gesture-min-conf">Min Confidence</label>
              <span className="font-mono font-semibold tabular-nums text-indigo-950 dark:text-white">
                {Math.round(settings.gestureMinConfidence * 100)}%
              </span>
            </div>
            <input
              id="gesture-min-conf"
              type="range"
              min="0.45"
              max="0.90"
              step="0.03"
              value={settings.gestureMinConfidence}
              onChange={(e) =>
                onUpdateSettings({ gestureMinConfidence: Number(e.target.value) })
              }
              className="mt-1.5 w-full accent-violet-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs text-indigo-700/80 dark:text-indigo-muted">
              <label htmlFor="gesture-hold-ms">Hold Anti-Repeat Delay</label>
              <span className="font-mono font-semibold tabular-nums text-indigo-950 dark:text-white">
                {settings.gestureHoldMs}ms
              </span>
            </div>
            <input
              id="gesture-hold-ms"
              type="range"
              min="350"
              max="1500"
              step="50"
              value={settings.gestureHoldMs}
              onChange={(e) =>
                onUpdateSettings({ gestureHoldMs: Number(e.target.value) })
              }
              className="mt-1.5 w-full accent-violet-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs text-indigo-700/80 dark:text-indigo-muted">
              <label htmlFor="swipe-sens">Swipe Sensitivity</label>
              <span className="font-mono font-semibold tabular-nums text-indigo-950 dark:text-white">
                {settings.swipeSensitivity.toFixed(1)}x
              </span>
            </div>
            <input
              id="swipe-sens"
              type="range"
              min="0.6"
              max="2.0"
              step="0.1"
              value={settings.swipeSensitivity}
              onChange={(e) =>
                onUpdateSettings({ swipeSensitivity: Number(e.target.value) })
              }
              className="mt-1.5 w-full accent-cyan-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs text-indigo-700/80 dark:text-indigo-muted">
              <label htmlFor="hand-cursor-sens">Cursor & Scroll Speed</label>
              <span className="font-mono font-semibold tabular-nums text-indigo-950 dark:text-white">
                {settings.handCursorSensitivity.toFixed(1)}x
              </span>
            </div>
            <input
              id="hand-cursor-sens"
              type="range"
              min="0.8"
              max="2.6"
              step="0.1"
              value={settings.handCursorSensitivity}
              onChange={(e) =>
                onUpdateSettings({ handCursorSensitivity: Number(e.target.value) })
              }
              className="mt-1.5 w-full accent-amber-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-indigo-100 pt-3 dark:border-violet-300/10">
          <span className="text-xs text-[#4E567A] dark:text-[#9AA8CC]">
            {s.customPoseName
              ? `Custom trained match: ${s.customPoseName} (${s.customPoseConfidencePct}%)`
              : 'Customize each gesture action below or train personal hand poses.'}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3 text-xs font-medium text-indigo-900 hover:bg-indigo-50 dark:border-violet-300/20 dark:bg-[#090f24] dark:text-indigo-muted dark:hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Defaults</span>
            </button>
            {onOpenIntentionMapping && (
              <button
                type="button"
                onClick={onOpenIntentionMapping}
                className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-violet-600/12 px-3 text-xs font-medium text-violet-800 hover:bg-violet-600/20 dark:text-violet-200"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Multimodal Rules & Train</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Configurable 7-Gesture Mapping Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {GESTURE_CARDS.map((g) => {
          const isLive =
            s.detected &&
            (s.gestureKey === g.key ||
              (g.key === 'Swipe_Left' && s.swipeDirection === 'left') ||
              (g.key === 'Swipe_Right' && s.swipeDirection === 'right') ||
              (g.key === 'Two_Fingers' && s.twoFingerActive));
          const currentAction = settings.handGestureMap[g.key] || 'none';
          return (
            <div
              key={g.key}
              className={`rounded-xl border p-3.5 transition-colors ${
                isLive
                  ? 'border-violet-500 bg-violet-50 dark:border-violet-400/60 dark:bg-violet-600/20'
                  : 'border-indigo-200/80 bg-white dark:border-violet-300/12 dark:bg-[#0c132b]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-semibold text-indigo-950 dark:text-white">
                    {g.title}
                  </span>
                  <div className="text-[11px] text-indigo-600/80 dark:text-indigo-muted">
                    {g.hint}
                  </div>
                </div>
                <span
                  className={`text-[11px] font-medium ${
                    isLive
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-indigo-500 dark:text-indigo-muted'
                  }`}
                >
                  {isLive ? 'Active now' : 'Ready'}
                </span>
              </div>

              <div className="mt-2.5">
                <label
                  htmlFor={`map-${g.key}`}
                  className="sr-only"
                >
                  Action for {g.title}
                </label>
                <select
                  id={`map-${g.key}`}
                  value={currentAction}
                  onChange={(e) =>
                    handleMapChange(g.key, e.target.value as HandMappedAction)
                  }
                  className="min-h-[38px] w-full rounded-xl border border-indigo-200 bg-indigo-50/50 px-2.5 text-xs text-indigo-950 focus:border-violet-500 focus:outline-none dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
                >
                  {MAPPED_ACTION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
