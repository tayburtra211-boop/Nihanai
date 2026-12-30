import { AlertTriangle, Camera, CameraOff, Crosshair, ScanFace, Sparkles } from 'lucide-react';
import type { VisionEngine } from '../../hooks/useVisionEngine';
import type { AppSettings } from '../../types';

interface FaceTrackingModuleProps {
  engine: VisionEngine;
  settings?: AppSettings;
  onUpdateSettings?: (patch: Partial<AppSettings>) => void;
  onAutoCalibrate?: () => void;
}

function statusText(state: VisionEngine['faceStatus']['state'], detected: boolean) {
  switch (state) {
    case 'tracking':
      return {
        label: detected ? 'Tracking' : 'Searching',
        color: 'text-emerald-700 dark:text-emerald-300',
      };
    case 'searching':
      return { label: 'Searching for face', color: 'text-amber-700 dark:text-amber-300' };
    case 'loading':
      return { label: 'Loading model…', color: 'text-violet-700 dark:text-violet-300' };
    case 'error':
      return { label: 'Error', color: 'text-rose-700 dark:text-rose-300' };
    case 'unsupported':
      return { label: 'Unsupported', color: 'text-amber-700 dark:text-amber-300' };
    default:
      return { label: 'Off', color: 'text-indigo-500 dark:text-indigo-muted' };
  }
}

export function FaceTrackingModule({
  engine,
  settings,
  onUpdateSettings,
  onAutoCalibrate,
}: FaceTrackingModuleProps) {
  const s = engine.faceStatus;
  const badge = statusText(s.state, s.detected);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-indigo-200/80 bg-white p-4 shadow-sm dark:border-violet-300/15 dark:bg-[#0e1530] dark:shadow-none sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-600/12 text-violet-700 dark:bg-violet-600/20 dark:text-violet-300">
            <ScanFace className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-semibold text-indigo-950 dark:text-white">
                Face & Head Control
              </h2>
              <span className={`text-xs font-medium ${badge.color}`}>{badge.label}</span>
            </div>
            <p className="mt-0.5 text-xs text-indigo-700/80 dark:text-indigo-muted">
              Tracks face landmarks, yaw/pitch/roll head angles, smile-to-click, and blink cues on-device via MediaPipe FaceLandmarker.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 text-xs text-indigo-900 dark:border-violet-300/20 dark:bg-[#0a1026] dark:text-[#e4e9ff]">
            <input
              type="checkbox"
              checked={engine.enableFace}
              onChange={(e) => engine.toggleFaceModule(e.target.checked)}
              className="h-4 w-4 accent-violet-500"
            />
            <span>Active</span>
          </label>
          <button
            type="button"
            onClick={() =>
              engine.cameraActive
                ? engine.stopCamera()
                : engine.startCamera({ needFace: true, needHand: engine.enableHand })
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

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        <StatTile label="Face Detected" value={s.detected ? `Yes (${s.faceCount})` : 'No'} />
        <StatTile label="Head Yaw" value={s.detected ? `${s.yawDeg}°` : '—'} mono />
        <StatTile label="Head Pitch" value={s.detected ? `${s.pitchDeg}°` : '—'} mono />
        <StatTile label="Head Roll" value={s.detected ? `${s.rollDeg}°` : '—'} mono />
        <StatTile label="Smile Signal" value={s.detected ? `${s.smilePct}%` : '—'} mono />
        <StatTile label="Jaw Open" value={s.detected ? `${s.jawOpenPct}%` : '—'} mono />
        <StatTile
          label="Blink (L / R)"
          value={s.detected ? `${s.leftBlinkPct}% / ${s.rightBlinkPct}%` : '—'}
          mono
        />
      </div>

      {settings && onUpdateSettings && (
        <div className="space-y-4 rounded-2xl border border-indigo-200/80 bg-white p-4 shadow-sm dark:border-violet-300/15 dark:bg-[#0e1530] dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-indigo-950 dark:text-white">
                Head Movement, Tilt Roll & Expression Actions
              </h3>
              <p className="text-xs text-indigo-700/80 dark:text-indigo-muted">
                Use head yaw/pitch navigation, left/right head tilt shortcuts, and intentional smile click with built-in anti-repeat cooldowns.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onAutoCalibrate && (
                <button
                  type="button"
                  onClick={onAutoCalibrate}
                  disabled={engine.calibratingAuto}
                  className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-55 dark:bg-emerald-950/35 dark:text-emerald-200"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    {engine.calibratingAuto
                      ? `Calibrating ${engine.autoCalibrationPct}%`
                      : 'Calibrate Face & Gaze'}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={engine.calibrateCenter}
                disabled={!engine.cameraActive}
                className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 text-xs font-medium text-indigo-950 hover:bg-indigo-100 disabled:opacity-45 dark:border-violet-300/20 dark:bg-[#090f24] dark:text-white"
              >
                <Crosshair className="h-3.5 w-3.5" />
                <span>Recenter Neutral</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-3 text-xs font-medium text-indigo-950 dark:border-violet-300/15 dark:bg-[#090f24] dark:text-white">
              <span>Head Move Navigation</span>
              <input
                type="checkbox"
                checked={settings.headNavEnabled}
                onChange={(e) => onUpdateSettings({ headNavEnabled: e.target.checked })}
                className="h-4 w-4 accent-violet-600"
              />
            </label>

            <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-3 text-xs font-medium text-indigo-950 dark:border-violet-300/15 dark:bg-[#090f24] dark:text-white">
              <span>Head Tilt Roll Actions</span>
              <input
                type="checkbox"
                checked={settings.headTiltRollEnabled}
                onChange={(e) => onUpdateSettings({ headTiltRollEnabled: e.target.checked })}
                className="h-4 w-4 accent-violet-600"
              />
            </label>

            <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-3 text-xs font-medium text-indigo-950 dark:border-violet-300/15 dark:bg-[#090f24] dark:text-white">
              <span>Smile-to-Click</span>
              <input
                type="checkbox"
                checked={settings.smileActionEnabled}
                onChange={(e) => onUpdateSettings({ smileActionEnabled: e.target.checked })}
                className="h-4 w-4 accent-emerald-600"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="flex items-center justify-between text-xs text-indigo-700/80 dark:text-indigo-muted">
                <label htmlFor="head-nav-sens">Head Nav Sensitivity</label>
                <span className="font-mono font-semibold tabular-nums text-indigo-950 dark:text-white">
                  {settings.headNavSensitivity.toFixed(1)}x
                </span>
              </div>
              <input
                id="head-nav-sens"
                type="range"
                min="0.6"
                max="2.2"
                step="0.1"
                value={settings.headNavSensitivity}
                onChange={(e) =>
                  onUpdateSettings({ headNavSensitivity: Number(e.target.value) })
                }
                className="mt-1.5 w-full accent-violet-600"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs text-indigo-700/80 dark:text-indigo-muted">
                <label htmlFor="head-roll-thresh">Head Tilt Roll Threshold</label>
                <span className="font-mono font-semibold tabular-nums text-indigo-950 dark:text-white">
                  {settings.headRollThreshold}°
                </span>
              </div>
              <input
                id="head-roll-thresh"
                type="range"
                min="10"
                max="28"
                step="1"
                value={settings.headRollThreshold}
                onChange={(e) =>
                  onUpdateSettings({ headRollThreshold: Number(e.target.value) })
                }
                className="mt-1.5 w-full accent-violet-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="tilt-left-action"
                className="block text-[11px] font-medium text-indigo-700/80 dark:text-indigo-muted"
              >
                Tilt Head Left Action
              </label>
              <select
                id="tilt-left-action"
                value={settings.headTiltLeftAction}
                onChange={(e) =>
                  onUpdateSettings({
                    headTiltLeftAction: e.target.value as AppSettings['headTiltLeftAction'],
                  })
                }
                className="mt-1 min-h-[40px] w-full rounded-xl border border-indigo-200 bg-indigo-50/40 px-3 text-xs text-indigo-950 focus:border-violet-500 focus:outline-none dark:border-violet-300/20 dark:bg-[#090f24] dark:text-white"
              >
                <option value="prev_tab">Previous Tab / Back</option>
                <option value="scroll_up">Scroll Up</option>
                <option value="gaze_click">Click Under Cursor</option>
                <option value="none">Disabled</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="tilt-right-action"
                className="block text-[11px] font-medium text-indigo-700/80 dark:text-indigo-muted"
              >
                Tilt Head Right Action
              </label>
              <select
                id="tilt-right-action"
                value={settings.headTiltRightAction}
                onChange={(e) =>
                  onUpdateSettings({
                    headTiltRightAction: e.target.value as AppSettings['headTiltRightAction'],
                  })
                }
                className="mt-1 min-h-[40px] w-full rounded-xl border border-indigo-200 bg-indigo-50/40 px-3 text-xs text-indigo-950 focus:border-violet-500 focus:outline-none dark:border-violet-300/20 dark:bg-[#090f24] dark:text-white"
              >
                <option value="next_tab">Next Tab / Forward</option>
                <option value="scroll_down">Scroll Down</option>
                <option value="recenter_cursor">Recenter Cursor</option>
                <option value="none">Disabled</option>
              </select>
            </div>
          </div>
        </div>
      )}

      <p className="text-xs leading-relaxed text-indigo-700/80 dark:text-indigo-muted">
        Status detail:{' '}
        <span className="text-indigo-950 dark:text-[#dce4fc]">{s.confidenceLabel}</span> · Model:{' '}
        <span className="text-indigo-950 dark:text-[#dce4fc]">
          {engine.faceModelLoaded ? 'Loaded in browser memory' : 'Loads on first camera start'}
        </span>{' '}
        · Camera frames never leave your device.
      </p>
    </div>
  );
}

function StatTile({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-xl border border-indigo-200/80 bg-white p-3.5 shadow-sm dark:border-violet-300/12 dark:bg-[#0c132b] dark:shadow-none">
      <div className="text-[11px] text-indigo-600/80 dark:text-indigo-muted">{label}</div>
      <div
        className={`mt-1 text-base font-semibold text-indigo-950 dark:text-white ${
          mono ? 'font-mono tabular-nums' : ''
        }`}
      >
        {value}
      </div>
    </div>
  );
}
