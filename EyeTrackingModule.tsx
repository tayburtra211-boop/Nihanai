import { useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  Crosshair,
  Eye,
  RotateCcw,
  Sparkles,
  Sun,
} from 'lucide-react';
import type {
  AppSettings,
  BlinkClickMode,
  GazeCursorSize,
  PointerMode,
} from '../../types';
import type { VisionEngine } from '../../hooks/useVisionEngine';

interface EyeTrackingModuleProps {
  engine: VisionEngine;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onAutoCalibrate: () => void;
}

const DWELL_PRESETS = [
  { ms: 350, en: 'Fast (350ms)', bn: 'দ্রুত (350ms)' },
  { ms: 650, en: 'Balanced (650ms)', bn: 'সুষম (650ms)' },
  { ms: 1200, en: 'Safe (1200ms)', bn: 'নিরাপদ (1200ms)' },
];

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function EyeTrackingModule({
  engine,
  settings,
  onUpdateSettings,
  onAutoCalibrate,
}: EyeTrackingModuleProps) {
  const s = engine.eyeStatus;
  const bn = settings.uiLanguage === 'bn';
  const [practiceClicks, setPracticeClicks] = useState(0);

  const badge =
    s.state === 'tracking' && s.detected
      ? { label: `${bn ? 'দিক' : 'Estimate'}: ${s.direction}`, color: 'text-emerald-700 dark:text-emerald-300' }
      : s.state === 'searching'
      ? { label: bn ? 'চোখ খুঁজে পাওয়া যায়নি' : 'No eyes detected', color: 'text-amber-700 dark:text-amber-300' }
      : s.state === 'loading'
      ? { label: bn ? 'মডেল লোড হচ্ছে…' : 'Loading model…', color: 'text-violet-700 dark:text-violet-300' }
      : s.state === 'error'
      ? { label: bn ? 'ত্রুটি' : 'Error', color: 'text-rose-700 dark:text-rose-300' }
      : { label: bn ? 'বন্ধ' : 'Off', color: 'text-indigo-500 dark:text-indigo-muted' };

  const lightText =
    engine.lightingStatus === 'dim'
      ? bn
        ? 'আলো কম — মুখের সামনে একটু বেশি আলো আনুন'
        : 'Low light — face a brighter light source for steadier iris tracking'
      : engine.lightingStatus === 'bright'
      ? bn
        ? 'অতিরিক্ত উজ্জ্বল আলো — সরাসরি ঝলক কমান'
        : 'Very bright backlight/glare — soften direct light'
      : engine.lightingStatus === 'good'
      ? bn
        ? 'আলো ভালো আছে'
        : 'Lighting is balanced'
      : bn
      ? 'ক্যামেরা চালু হলে আলো যাচাই হবে'
      : 'Starts when camera runs';

  const faceHintText =
    engine.facePositionHint === 'move_closer'
      ? bn
        ? 'ক্যামেরার আরেকটু কাছে আসুন'
        : 'Move a little closer to the camera'
      : engine.facePositionHint === 'move_back'
      ? bn
        ? 'ক্যামেরা থেকে সামান্য দূরে সরুন'
        : 'Move slightly farther from the camera'
      : engine.facePositionHint === 'center_face'
      ? bn
        ? 'মুখ ক্যামেরার মাঝখানে রাখুন'
        : 'Center your face inside the camera frame'
      : engine.facePositionHint === 'good'
      ? bn
        ? 'মুখের অবস্থান সঠিক'
        : 'Face distance & alignment look good'
      : bn
      ? 'ক্যামেরায় মুখ দেখা যাচ্ছে না'
      : 'No face visible in camera frame';

  const accuracyLabel =
    engine.accuracyStatus === 'recalibrate'
      ? { text: bn ? 'রিসেন্টার / ক্যালিব্রেট প্রয়োজন' : 'Recalibration recommended', tone: 'text-amber-700 dark:text-amber-300' }
      : engine.accuracyStatus === 'fair'
      ? { text: bn ? 'মোটামুটি' : 'Fair', tone: 'text-amber-700 dark:text-amber-300' }
      : engine.accuracyStatus === 'good'
      ? { text: bn ? 'ভালো ও স্থির' : 'Steady', tone: 'text-emerald-700 dark:text-emerald-300' }
      : { text: bn ? 'অপেক্ষমাণ' : 'Idle', tone: 'text-[#4E567A] dark:text-[#9AA8CC]' };

  return (
    <div className="space-y-4">
      {/* Header + 1-Tap Auto-Calibrate + Camera Toggle */}
      <div className="flex flex-col gap-3 rounded-2xl border border-indigo-200/80 bg-white p-4 shadow-sm dark:border-violet-300/15 dark:bg-[#0e1530] dark:shadow-none sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-600/12 text-violet-700 dark:bg-violet-600/20 dark:text-violet-300">
            <Eye className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-base font-semibold text-indigo-950 dark:text-white">
                {bn ? 'স্মার্ট আই কন্ট্রোল ও ক্যালিব্রেশন' : 'Smart Eye Control & Calibration'}
              </h2>
              <span className={`text-xs font-medium ${badge.color}`}>{badge.label}</span>
            </div>
            <p className="mt-0.5 text-xs text-indigo-700/80 dark:text-indigo-muted">
              {bn
                ? '১-ট্যাপ ক্যালিব্রেশন, স্মুথ কার্সার (1€ ফিল্টার), ডুয়েল-ক্লিক (300–2000ms), স্মার্ট ব্লিঙ্ক এবং আই-স্ক্রল।'
                : 'Low-latency 1€ smoothed gaze pointer, adjustable dwell-click (300–2000ms), natural-blink filtering, and gaze scrolling.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onAutoCalibrate}
            disabled={engine.calibratingAuto}
            className="flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" />
            <span>
              {engine.calibratingAuto
                ? `${bn ? 'ক্যালিব্রেট হচ্ছে' : 'Calibrating'} ${engine.autoCalibrationPct}%`
                : bn
                ? '১-ট্যাপ অটো ক্যালিব্রেট'
                : '1-Tap Auto-Calibrate'}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              engine.cameraActive
                ? engine.stopCamera()
                : engine.startCamera({ needFace: true, needHand: engine.enableHand })
            }
            className={`flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-medium text-white ${
              engine.cameraActive
                ? 'bg-rose-600 hover:bg-rose-500'
                : 'bg-violet-600 hover:bg-violet-500'
            }`}
          >
            {engine.cameraActive ? (
              <>
                <CameraOff className="h-4 w-4" />
                <span>{bn ? 'বন্ধ করুন' : 'Stop Camera'}</span>
              </>
            ) : (
              <>
                <Camera className="h-4 w-4" />
                <span>{bn ? 'ক্যামেরা চালু' : 'Start Camera'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Automatic Recalibration Prompt when tracking drifts */}
      {engine.cameraActive && engine.accuracyStatus === 'recalibrate' && (
        <div className="flex flex-col gap-2.5 rounded-2xl border border-amber-400/60 bg-amber-50 p-3.5 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between dark:border-amber-400/35 dark:bg-amber-500/12 dark:text-amber-100">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <div className="font-semibold">
                {bn ? 'ট্র্যাকিং নির্ভুলতা কমে গেছে' : 'Tracking drift detected'}
              </div>
              <p className="mt-0.5">
                {bn
                  ? 'স্ক্রিনের মাঝখানে তাকিয়ে ১-ট্যাপ অটো ক্যালিব্রেট চাপুন।'
                  : 'Look straight at the center of your screen and tap Recalibrate Now.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onAutoCalibrate}
            className="flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3.5 text-xs font-semibold text-white hover:bg-amber-500"
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span>{bn ? 'এখনই ক্যালিব্রেট' : 'Recalibrate Now'}</span>
          </button>
        </div>
      )}

      {/* Live Lighting & Face Position Guidance */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-indigo-200/80 bg-white p-3.5 dark:border-violet-300/15 dark:bg-[#0c132b]">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#4E567A] dark:text-[#9AA8CC]">
            <Sun className="h-3.5 w-3.5 text-amber-500" />
            <span>{bn ? 'আলোর অবস্থা' : 'Ambient Lighting'}</span>
          </div>
          <div className="mt-1 text-xs font-semibold text-indigo-950 dark:text-white">
            {lightText}
          </div>
        </div>

        <div className="rounded-xl border border-indigo-200/80 bg-white p-3.5 dark:border-violet-300/15 dark:bg-[#0c132b]">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#4E567A] dark:text-[#9AA8CC]">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
            <span>{bn ? 'মুখের অবস্থান' : 'Face Position'}</span>
          </div>
          <div className="mt-1 text-xs font-semibold text-indigo-950 dark:text-white">
            {faceHintText}
          </div>
        </div>

        <div className="rounded-xl border border-indigo-200/80 bg-white p-3.5 dark:border-violet-300/15 dark:bg-[#0c132b]">
          <div className="flex items-center justify-between text-[11px] font-medium text-[#4E567A] dark:text-[#9AA8CC]">
            <span>{bn ? 'ট্র্যাকিং স্থিতি' : 'Tracking Stability'}</span>
            <span className="font-mono tabular-nums">{engine.cameraActive ? `${engine.fps} FPS` : '—'}</span>
          </div>
          <div className={`mt-1 text-xs font-semibold ${accuracyLabel.tone}`}>
            {accuracyLabel.text}
          </div>
        </div>
      </div>

      {/* Customizable Beginner-Friendly Controls */}
      <div className="space-y-4 rounded-2xl border border-indigo-200/80 bg-white p-4 shadow-sm dark:border-violet-300/15 dark:bg-[#0e1530] dark:shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-indigo-950 dark:text-white">
            {bn ? 'সহজ কাস্টমাইজেশন সেটিংস' : 'Easy Eye Control Customization'}
          </h3>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-indigo-900 dark:text-[#e4e9ff]">
            <input
              type="checkbox"
              checked={engine.enableEye}
              onChange={(e) => engine.toggleEyeModule(e.target.checked)}
              className="h-4 w-4 accent-violet-500"
            />
            <span>{bn ? 'আই ট্র্যাকিং চালু' : 'Eye Module Active'}</span>
          </label>
        </div>

        {/* Row 1: Primary Feature Toggles */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/50 px-3 text-xs font-medium text-indigo-950 dark:border-violet-300/15 dark:bg-[#080d1f] dark:text-white">
            <span>{bn ? 'গেজ কার্সার' : 'Gaze Cursor'}</span>
            <input
              type="checkbox"
              checked={settings.gazeCursorEnabled}
              onChange={(e) => onUpdateSettings({ gazeCursorEnabled: e.target.checked })}
              className="h-4 w-4 accent-violet-600"
            />
          </label>

          <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/50 px-3 text-xs font-medium text-indigo-950 dark:border-violet-300/15 dark:bg-[#080d1f] dark:text-white">
            <span>{bn ? 'তাকিয়ে ক্লিক (Dwell)' : 'Dwell-to-Click'}</span>
            <input
              type="checkbox"
              checked={settings.dwellClickEnabled}
              onChange={(e) => onUpdateSettings({ dwellClickEnabled: e.target.checked })}
              className="h-4 w-4 accent-emerald-600"
            />
          </label>

          <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/50 px-3 text-xs font-medium text-indigo-950 dark:border-violet-300/15 dark:bg-[#080d1f] dark:text-white">
            <span>{bn ? 'চোখ দিয়ে স্ক্রল' : 'Eye Gaze Scroll'}</span>
            <input
              type="checkbox"
              checked={settings.gazeScrollEnabled}
              onChange={(e) => onUpdateSettings({ gazeScrollEnabled: e.target.checked })}
              className="h-4 w-4 accent-sky-600"
            />
          </label>

          <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/50 px-3 text-xs font-medium text-indigo-950 dark:border-violet-300/15 dark:bg-[#080d1f] dark:text-white">
            <span>{bn ? 'বড় গেজ কার্সার' : 'Large Gaze Ring'}</span>
            <input
              type="checkbox"
              checked={settings.gazeCursorSize === 'large'}
              onChange={(e) =>
                onUpdateSettings({
                  gazeCursorSize: (e.target.checked ? 'large' : 'standard') as GazeCursorSize,
                })
              }
              className="h-4 w-4 accent-violet-600"
            />
          </label>

          <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/50 px-3 text-xs font-medium text-indigo-950 dark:border-violet-300/15 dark:bg-[#080d1f] dark:text-white">
            <span className="flex items-center gap-1">
              <BatteryCharging className="h-3.5 w-3.5 text-emerald-500" />
              <span>{bn ? 'ব্যাটারি সেভার' : 'Battery Saver'}</span>
            </span>
            <input
              type="checkbox"
              checked={settings.lowPowerVision}
              onChange={(e) => onUpdateSettings({ lowPowerVision: e.target.checked })}
              className="h-4 w-4 accent-emerald-600"
            />
          </label>

          <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/50 px-3 text-xs font-medium text-indigo-950 dark:border-violet-300/15 dark:bg-[#080d1f] dark:text-white">
            <span>{bn ? 'ব্লিঙ্ক ক্লিক' : 'Blink-to-Click'}</span>
            <input
              type="checkbox"
              checked={settings.blinkClickEnabled}
              onChange={(e) => onUpdateSettings({ blinkClickEnabled: e.target.checked })}
              className="h-4 w-4 accent-violet-600"
            />
          </label>
        </div>

        {/* Row 2: Pointer Mode, Smart Blink Selector & Fatigue Timer */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="eye-pointer-mode" className="block text-[11px] font-medium text-[#4E567A] dark:text-[#9AA8CC]">
              {bn ? 'কার্সার চালানোর ধরন' : 'Pointer Tracking Mode'}
            </label>
            <select
              id="eye-pointer-mode"
              value={settings.pointerMode}
              onChange={(e) => onUpdateSettings({ pointerMode: e.target.value as PointerMode })}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-indigo-200 bg-[#f8f7ff] px-3 text-xs text-[#11162C] focus:border-violet-500 focus:outline-none dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
            >
              <option value="fusion">{bn ? 'মাথা + চোখ (সবচেয়ে স্থির)' : 'Head + Eye Fusion (Steadiest)'}</option>
              <option value="eye">{bn ? 'শুধু চোখ (হাই রেসপন্স)' : 'Eye Gaze Only'}</option>
              <option value="head">{bn ? 'শুধু মাথা (হ্যান্ডস-ফ্রি)' : 'Head Pose Only'}</option>
            </select>
          </div>

          <div>
            <label htmlFor="eye-blink-mode" className="block text-[11px] font-medium text-[#4E567A] dark:text-[#9AA8CC]">
              {bn ? 'স্মার্ট ব্লিঙ্ক ক্লিক (স্বাভাবিক পলক বাদ দেয়)' : 'Smart Blink Trigger'}
            </label>
            <select
              id="eye-blink-mode"
              value={settings.blinkClickMode}
              onChange={(e) => onUpdateSettings({ blinkClickMode: e.target.value as BlinkClickMode })}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-indigo-200 bg-[#f8f7ff] px-3 text-xs text-[#11162C] focus:border-violet-500 focus:outline-none dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
            >
              <option value="double">{bn ? 'ডাবল ব্লিঙ্ক (সবচেয়ে নিরাপদ)' : 'Intentional Double Blink (Safest)'}</option>
              <option value="instant">{bn ? 'তাৎক্ষণিক জোরালো ব্লিঙ্ক' : 'Fast Firm Blink (Instant)'}</option>
              <option value="long">{bn ? 'লম্বা ব্লিঙ্ক (০.৪ সেকেন্ড)' : 'Sustained Blink (0.4s Hold)'}</option>
              <option value="off">{bn ? 'বন্ধ (শুধু ডুয়েল ক্লিক)' : 'Off (Dwell Click Only)'}</option>
            </select>
          </div>

          <div>
            <label htmlFor="eye-fatigue-mins" className="block text-[11px] font-medium text-[#4E567A] dark:text-[#9AA8CC]">
              {bn ? 'চোখের বিশ্রাম রিমাইন্ডার' : 'Eye Rest Reminder'}
            </label>
            <select
              id="eye-fatigue-mins"
              value={settings.eyeFatigueReminderMins}
              onChange={(e) => onUpdateSettings({ eyeFatigueReminderMins: Number(e.target.value) })}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-indigo-200 bg-[#f8f7ff] px-3 text-xs text-[#11162C] focus:border-violet-500 focus:outline-none dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
            >
              <option value={0}>{bn ? 'বন্ধ' : 'Off'}</option>
              <option value={10}>{bn ? 'প্রতি ১০ মিনিটে' : 'Every 10 minutes'}</option>
              <option value={20}>{bn ? 'প্রতি ২০ মিনিটে (২০-২০-২০ নিয়ম)' : 'Every 20 min (20-20-20 rule)'}</option>
              <option value={30}>{bn ? 'প্রতি ৩০ মিনিটে' : 'Every 30 minutes'}</option>
            </select>
          </div>
        </div>

        {/* Row 3: Sliders for Speed (1x-3x), Dwell Click (300-2000ms), Scroll Speed (1x-3x) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-3 dark:border-violet-300/10 dark:bg-[#080d1f]">
            <div className="flex justify-between text-xs font-medium text-[#11162C] dark:text-white">
              <span>{bn ? 'কার্সারের গতি (১x–৩x)' : 'Cursor Speed'}</span>
              <span className="font-mono tabular-nums text-violet-700 dark:text-violet-300">
                {settings.cursorSensitivity.toFixed(2)}×
              </span>
            </div>
            <input
              type="range"
              min={1.0}
              max={3.0}
              step={0.1}
              value={Math.max(1.0, Math.min(3.0, settings.cursorSensitivity))}
              onChange={(e) => onUpdateSettings({ cursorSensitivity: Number(e.target.value) })}
              className="mt-2.5 w-full accent-violet-600"
            />
          </div>

          <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-3 dark:border-violet-300/10 dark:bg-[#080d1f]">
            <div className="flex justify-between text-xs font-medium text-[#11162C] dark:text-white">
              <span>{bn ? 'তাকিয়ে ক্লিক সময়' : 'Dwell Click Speed'}</span>
              <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                {settings.dwellTimeMs} ms
              </span>
            </div>
            <input
              type="range"
              min={300}
              max={2000}
              step={50}
              value={settings.dwellTimeMs}
              onChange={(e) => onUpdateSettings({ dwellTimeMs: Number(e.target.value) })}
              className="mt-2 w-full accent-emerald-600"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {DWELL_PRESETS.map((p) => (
                <button
                  key={p.ms}
                  type="button"
                  onClick={() => onUpdateSettings({ dwellTimeMs: p.ms, dwellClickEnabled: true })}
                  className={`rounded-lg px-2 py-1 text-[10px] font-medium transition-colors ${
                    settings.dwellTimeMs === p.ms
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white text-indigo-800 hover:bg-emerald-50 dark:bg-[#10183a] dark:text-[#cbd5f5]'
                  }`}
                >
                  {bn ? p.bn : p.en}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-3 dark:border-violet-300/10 dark:bg-[#080d1f]">
            <div className="flex justify-between text-xs font-medium text-[#11162C] dark:text-white">
              <span>{bn ? 'আই-স্ক্রল গতি' : 'Gaze Scroll Speed'}</span>
              <span className="font-mono tabular-nums text-sky-700 dark:text-sky-300">
                {settings.gazeScrollSpeed.toFixed(1)}×
              </span>
            </div>
            <input
              type="range"
              min={1.0}
              max={3.0}
              step={0.2}
              value={settings.gazeScrollSpeed}
              onChange={(e) => onUpdateSettings({ gazeScrollSpeed: Number(e.target.value) })}
              className="mt-2.5 w-full accent-sky-600"
            />
            <p className="mt-1.5 text-[11px] text-[#4E567A] dark:text-[#9AA8CC]">
              {bn ? 'স্ক্রিনের একদম উপরে/নিচে তাকালে অটো স্ক্রল হবে' : 'Look at top or bottom 13% edge to scroll'}
            </p>
          </div>
        </div>
      </div>

      {/* Live Safe Practice Pad + Eye Fatigue Active Clock */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
        <div className="rounded-2xl border border-indigo-200/80 bg-white p-4 dark:border-violet-300/15 dark:bg-[#0e1530] sm:col-span-8">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-indigo-950 dark:text-white">
              {bn ? 'সহজ প্র্যাকটিস বাটন (হ্যান্ডস-ফ্রি পরীক্ষা)' : 'Practice Target Pad'}
            </h3>
            <span className="font-mono text-xs font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
              {practiceClicks} {bn ? 'বার ক্লিক হয়েছে' : 'test clicks'}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#4E567A] dark:text-[#9AA8CC]">
            {bn
              ? 'যেকোনো বাটনের ওপর চোখ স্থির রাখুন (Dwell) অথবা দুইবার পলক ফেলুন।'
              : 'Hold your gaze steady over a button to test Dwell-Click, or use your selected Blink trigger.'}
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2.5">
            <button
              type="button"
              data-gaze-target="true"
              onClick={() => setPracticeClicks((n) => n + 1)}
              className="min-h-[54px] rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 text-xs font-semibold text-indigo-950 hover:border-emerald-500 hover:bg-emerald-50 dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
            >
              {bn ? 'টেস্ট ক্লিক ১' : 'Test Target A'}
            </button>
            <button
              type="button"
              data-gaze-target="true"
              onClick={() => setPracticeClicks((n) => n + 1)}
              className="min-h-[54px] rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 text-xs font-semibold text-indigo-950 hover:border-emerald-500 hover:bg-emerald-50 dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
            >
              {bn ? 'টেস্ট ক্লিক ২' : 'Test Target B'}
            </button>
            <button
              type="button"
              data-gaze-target="true"
              onClick={onAutoCalibrate}
              className="min-h-[54px] rounded-xl border border-emerald-400/40 bg-emerald-50 px-3 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 dark:bg-emerald-950/30 dark:text-emerald-200"
            >
              {bn ? 'রিসেন্টার ও ক্যালিব্রেট' : 'Recenter Eyes'}
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-indigo-200/80 bg-white p-4 dark:border-violet-300/15 dark:bg-[#0e1530] sm:col-span-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-medium text-[#4E567A] dark:text-[#9AA8CC]">
              <Clock className="h-4 w-4 text-violet-500" />
              <span>{bn ? 'সক্রিয় আই-টাইম' : 'Active Eye Time'}</span>
            </span>
            <button
              type="button"
              onClick={engine.resetEyeTimer}
              aria-label="Reset active eye timer"
              className="rounded-lg border border-indigo-200 px-2 py-1 text-[11px] text-indigo-700 hover:bg-indigo-50 dark:border-violet-300/20 dark:text-[#9AA8CC]"
            >
              {bn ? 'রিসেট' : 'Reset'}
            </button>
          </div>
          <div className="my-2 font-mono text-2xl font-semibold tabular-nums text-indigo-950 dark:text-white">
            {formatDuration(engine.eyeActiveSeconds)}
          </div>
          <p className="text-[11px] text-[#4E567A] dark:text-[#9AA8CC]">
            {settings.eyeFatigueReminderMins > 0
              ? bn
                ? `${settings.eyeFatigueReminderMins} মিনিট পর চোখের বিশ্রামের রিমাইন্ডার দেবে`
                : `20-20-20 rest reminder every ${settings.eyeFatigueReminderMins} min`
              : bn
              ? 'চোখের বিশ্রাম রিমাইন্ডার বন্ধ আছে'
              : 'Fatigue rest alerts paused'}
          </p>
        </div>
      </div>

      {/* Bengali & Beginner Quick Instructions */}
      <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/60 p-4 dark:border-violet-300/15 dark:bg-[#0b122b]">
        <h3 className="text-xs font-semibold text-indigo-950 dark:text-white">
          {bn ? 'সহজ বাংলা নির্দেশিকা (নতুনদের জন্য)' : 'Quick Start Guide & বাংলা নির্দেশিকা'}
        </h3>
        <ol className="mt-2 ml-4 list-decimal space-y-1 text-xs leading-relaxed text-indigo-900/90 dark:text-[#cbd5f5]">
          <li>
            {bn
              ? 'প্রথমে ক্যামেরার সামনে সোজা বসুন, মুখে পর্যাপ্ত আলো রাখুন এবং "১-ট্যাপ অটো ক্যালিব্রেট" চাপুন।'
              : 'স্ক্রিনের মাঝখানে সোজা তাকিয়ে "1-Tap Auto-Calibrate" চাপুন — ১ সেকেন্ডের মধ্যে আপনার চোখ ও মাথা সেট হয়ে যাবে।'}
          </li>
          <li>
            {bn
              ? 'যেকোনো বাটনে কার্সার নিয়ে অল্প সময় স্থির থাকলেই (Dwell Click) অটো ক্লিক হবে — ভুল ক্লিক এড়াতে সাধারণ চোখের পলক বাদ দেওয়া হয়।'
              : 'কোনো বাটনে কার্সার রেখে স্থির থাকলে (Dwell) নিজে থেকেই ক্লিক হবে, অথবা ডাবল ব্লিঙ্ক / জোরালো ব্লিঙ্ক ব্যবহার করতে পারবেন।'}
          </li>
          <li>
            {bn
              ? 'পাতা নিচে বা উপরে নিতে স্ক্রিনের একদম নিচের বা উপরের প্রান্তে তাকান। চোখ ক্লান্ত মনে হলে বিরতি নিন।'
              : 'স্ক্রিনের একদম উপরে বা নিচের প্রান্তে তাকালে পেজ অটোমেটিক স্ক্রল হবে। অ্যান্ড্রয়েডে ব্যাটারি বাঁচাতে Battery Saver চালু রাখুন।'}
          </li>
        </ol>
      </div>

      {s.error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-900 dark:border-rose-400/35 dark:bg-rose-950/35 dark:text-rose-100">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{s.error}</span>
        </div>
      )}

      {/* Raw Sensor Readout */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-indigo-200/80 bg-white p-3.5 shadow-sm dark:border-violet-300/12 dark:bg-[#0c132b] dark:shadow-none">
          <div className="text-[11px] text-indigo-600/80 dark:text-indigo-muted">
            {bn ? 'আইরিস সিগন্যাল' : 'Iris Landmarks'}
          </div>
          <div className="mt-1 text-base font-semibold text-indigo-950 dark:text-white">
            {s.detected ? (bn ? 'পাওয়া গেছে' : 'Detected') : bn ? 'পাওয়া যায়নি' : 'Not detected'}
          </div>
        </div>
        <div className="rounded-xl border border-indigo-200/80 bg-white p-3.5 shadow-sm dark:border-violet-300/12 dark:bg-[#0c132b] dark:shadow-none">
          <div className="text-[11px] text-indigo-600/80 dark:text-indigo-muted">
            {bn ? 'দিক অনুমান' : 'Estimated Direction'}
          </div>
          <div className="mt-1 text-base font-semibold text-indigo-950 dark:text-white">
            {s.detected ? s.direction : bn ? 'নেই' : 'Unavailable'}
          </div>
        </div>
        <div className="rounded-xl border border-indigo-200/80 bg-white p-3.5 shadow-sm dark:border-violet-300/12 dark:bg-[#0c132b] dark:shadow-none">
          <div className="text-[11px] text-indigo-600/80 dark:text-indigo-muted">
            {bn ? 'অফসেট (X / Y)' : 'Horizontal / Vertical'}
          </div>
          <div className="mt-1 font-mono text-base font-semibold tabular-nums text-indigo-950 dark:text-white">
            {s.detected ? `${s.horizontalOffset} / ${s.verticalOffset}` : '—'}
          </div>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-indigo-200/80 bg-white p-3.5 shadow-sm dark:border-violet-300/12 dark:bg-[#0c132b] dark:shadow-none">
          <div>
            <div className="text-[11px] text-indigo-600/80 dark:text-indigo-muted">
              {bn ? 'মোট পলক (Blink)' : 'Detected Blinks'}
            </div>
            <div className="mt-1 font-mono text-base font-semibold tabular-nums text-indigo-950 dark:text-white">
              {s.blinks}
            </div>
          </div>
          <button
            type="button"
            onClick={engine.resetBlinks}
            aria-label="Reset blink count"
            className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-indigo-200 text-indigo-600 hover:text-indigo-950 dark:border-violet-300/20 dark:text-indigo-muted dark:hover:text-white"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Honest Android & browser limitation notice */}
      <div className="rounded-2xl border border-amber-300/80 bg-amber-50 p-4 dark:border-amber-400/30 dark:bg-amber-500/10">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="space-y-1 text-xs leading-relaxed text-amber-900 dark:text-amber-100">
            <div className="font-semibold text-amber-950 dark:text-amber-50">
              {bn ? 'ক্যামেরা ও ব্রাউজার সীমাবদ্ধতা' : 'Browser & Android Eye Tracking Scope'}
            </div>
            <p>
              {bn
                ? 'এই সিস্টেম স্ট্যান্ডার্ড ফ্রন্ট ক্যামেরা এবং MediaPipe ব্যবহার করে; ইনফ্রারেড আই-ট্র্যাকার নয়। পর্যাপ্ত আলো ও স্থির মাথা সবচেয়ে ভালো ফল দেয়।'
                : 'Uses your standard front camera and on-device MediaPipe landmarks (not dedicated IR hardware). Head + Eye fusion provides the smoothest accuracy on Android phones and laptops.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
