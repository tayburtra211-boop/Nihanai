import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Brain,
  Camera,
  CameraOff,
  CheckCircle2,
  Cpu,
  Crosshair,
  Eye,
  Hand,
  Loader2,
  Mic,
  MicOff,
  Play,
  Plus,
  RotateCcw,
  Save,
  ScanFace,
  Send,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import type {
  AppSettings,
  BlinkCondition,
  BrowserCapabilities,
  CustomTrainedPose,
  EyeGazeCondition,
  FacialCueCondition,
  HeadTiltCondition,
  IntentionActionKind,
  IntentionCalibrationProfile,
  IntentionInterpretationResult,
  IntentionRule,
  UiLanguage,
} from '../types';
import type { VisionEngine } from '../hooks/useVisionEngine';
import {
  averageLandmarkVectors,
  findBestCustomPose,
  interpretOfflineIntention,
} from '../lib/intentionEngine';
import { DEFAULT_CALIBRATION_PROFILE, DEFAULT_INTENTION_RULES } from '../lib/storage';
import { apiUrl } from '../lib/api';
import { BciIntegrationModule } from './BciIntegrationModule';

type IntentionSubTab = 'live' | 'mapping' | 'training' | 'bci';

interface IntentionEngineViewProps {
  engine: VisionEngine;
  settings: AppSettings;
  capabilities: BrowserCapabilities;
  isOnline: boolean;
  effectiveOffline: boolean;
  isListening: boolean;
  interimTranscript: string;
  intentionRules: IntentionRule[];
  customPoses: CustomTrainedPose[];
  calibrationProfile: IntentionCalibrationProfile;
  onUpdateRules: (rules: IntentionRule[]) => void;
  onUpdateCustomPoses: (poses: CustomTrainedPose[]) => void;
  onUpdateCalibration: (profile: IntentionCalibrationProfile) => void;
  onExecuteIntentionAction: (
    kind: IntentionActionKind,
    value: string,
    label: string,
    requireConfirm: boolean
  ) => void;
  onToggleMic: () => void;
  onSpeakText: (text: string) => void;
  onNotify: (msg: string, kind?: 'info' | 'error') => void;
  recentHistory?: Array<{ role: 'user' | 'assistant'; text: string }>;
}

const HAND_OPTIONS = [
  { id: 'any', label: 'Any hand gesture', labelBn: 'যেকোনো হাত' },
  { id: 'Open_Palm', label: 'Open Palm', labelBn: 'খোলা হাত' },
  { id: 'Closed_Fist', label: 'Closed Fist', labelBn: 'মুঠো হাত' },
  { id: 'Thumbs_Up', label: 'Thumbs Up', labelBn: 'থাম্বস আপ' },
  { id: 'Thumbs_Down', label: 'Thumbs Down', labelBn: 'থাম্বস ডাউন' },
  { id: 'Pointing_Up', label: 'Pointing Up', labelBn: 'উপরে আঙুল' },
  { id: 'Victory', label: 'Victory / Peace', labelBn: 'ভিক্টরি' },
  { id: 'ILoveYou', label: 'I Love You Sign', labelBn: 'আই লাভ ইউ' },
];

const ACTION_OPTIONS: Array<{ id: IntentionActionKind; label: string; labelBn: string; needsValue: boolean; placeholder: string }> = [
  { id: 'gaze_click', label: 'Click Item Under Gaze Cursor', labelBn: 'গেজ কার্সারে ক্লিক', needsValue: false, placeholder: '' },
  { id: 'scroll_down', label: 'Scroll Down', labelBn: 'নিচে স্ক্রল', needsValue: false, placeholder: '' },
  { id: 'scroll_up', label: 'Scroll Up', labelBn: 'উপরে স্ক্রল', needsValue: false, placeholder: '' },
  { id: 'recenter_cursor', label: 'Recenter Gaze Cursor', labelBn: 'কার্সার মাঝখানে আনুন', needsValue: false, placeholder: '' },
  { id: 'open_tab', label: 'Switch App Screen', labelBn: 'অ্যাপের স্ক্রিন খুলুন', needsValue: true, placeholder: 'chat, voice, vision, control, dashboard, settings' },
  { id: 'go_home', label: 'Open Home Menu', labelBn: 'হোম মেনু খুলুন', needsValue: false, placeholder: '' },
  { id: 'prev_tab', label: 'Previous Tab / Back', labelBn: 'আগের পেজ', needsValue: false, placeholder: '' },
  { id: 'next_tab', label: 'Next Tab / Forward', labelBn: 'পরের পেজ', needsValue: false, placeholder: '' },
  { id: 'set_theme', label: 'Set Dark or Light Theme', labelBn: 'থিম পরিবর্তন (dark / light)', needsValue: true, placeholder: 'dark or light' },
  { id: 'speak_phrase', label: 'Speak Bengali/English Phrase', labelBn: 'ভয়েস উত্তর বলুন', needsValue: true, placeholder: 'Hello from NIHAN AI' },
  { id: 'run_ai_prompt', label: 'Ask Gemini / Offline AI Prompt', labelBn: 'AI প্রম্পট চালান', needsValue: true, placeholder: 'Summarize current date and time' },
  { id: 'notify', label: 'Show Browser Notification', labelBn: 'নোটিফিকেশন দেখান', needsValue: true, placeholder: 'Custom alert message' },
  { id: 'toggle_fullscreen', label: 'Toggle Fullscreen', labelBn: 'ফুলস্ক্রিন পরিবর্তন', needsValue: false, placeholder: '' },
  { id: 'toggle_wakelock', label: 'Toggle Keep Screen Awake', labelBn: 'স্ক্রিন অন রাখুন', needsValue: false, placeholder: '' },
  { id: 'stop_control', label: 'Stop Camera & Voice Control', labelBn: 'কন্ট্রোল বন্ধ করুন', needsValue: false, placeholder: '' },
  { id: 'os_home', label: 'OS: Android Home / Win Desktop', labelBn: 'OS: হোম / ডেস্কটপ', needsValue: false, placeholder: '' },
  { id: 'os_back', label: 'OS: System Back Navigation', labelBn: 'OS: সিস্টেম ব্যাক', needsValue: false, placeholder: '' },
  { id: 'os_recents', label: 'OS: Recent Apps / Task View', labelBn: 'OS: রিসেন্ট অ্যাপ / উইন্ডো', needsValue: false, placeholder: '' },
  { id: 'os_scroll_down', label: 'OS: System Scroll Down', labelBn: 'OS: সিস্টেম নিচে স্ক্রল', needsValue: false, placeholder: '' },
  { id: 'os_scroll_up', label: 'OS: System Scroll Up', labelBn: 'OS: সিস্টেম উপরে স্ক্রল', needsValue: false, placeholder: '' },
  { id: 'os_click', label: 'OS: Authorized System Click', labelBn: 'OS: সিস্টেম ক্লিক (অনুমোদিত)', needsValue: false, placeholder: '' },
  { id: 'os_type_text', label: 'OS: Authorized Type Text', labelBn: 'OS: টেক্সট টাইপ (অনুমোদিত)', needsValue: true, placeholder: 'Text to type into active OS field' },
  { id: 'os_switch_window', label: 'OS: Switch Windows App', labelBn: 'OS: উইন্ডো পরিবর্তন', needsValue: true, placeholder: 'Chrome, Notepad, Explorer...' },
];

export function IntentionEngineView({
  engine,
  settings,
  capabilities,
  isOnline,
  effectiveOffline,
  isListening,
  interimTranscript,
  intentionRules,
  customPoses,
  calibrationProfile,
  onUpdateRules,
  onUpdateCustomPoses,
  onUpdateCalibration,
  onExecuteIntentionAction,
  onToggleMic,
  onSpeakText,
  onNotify,
  recentHistory = [],
}: IntentionEngineViewProps) {
  const lang: UiLanguage = settings.uiLanguage || 'en';
  const [subTab, setSubTab] = useState<IntentionSubTab>('live');

  // AI Intent Interpreter state
  const [intentInput, setIntentInput] = useState('');
  const [interpreting, setInterpreting] = useState(false);
  const [intentError, setIntentError] = useState<string | null>(null);
  const [lastInterpretation, setLastInterpretation] =
    useState<IntentionInterpretationResult | null>(null);

  // Rule builder state
  const [newRuleName, setNewRuleName] = useState('');
  const [newHand, setNewHand] = useState('Open_Palm');
  const [newCustomPoseId, setNewCustomPoseId] = useState('');
  const [newHeadTilt, setNewHeadTilt] = useState<HeadTiltCondition>('any');
  const [newEyeGaze, setNewEyeGaze] = useState<EyeGazeCondition>('any');
  const [newBlink, setNewBlink] = useState<BlinkCondition>('any');
  const [newFacialCue, setNewFacialCue] = useState<FacialCueCondition>('any');
  const [newActionKind, setNewActionKind] = useState<IntentionActionKind>('gaze_click');
  const [newActionValue, setNewActionValue] = useState('');
  const [newRequireConfirm, setNewRequireConfirm] = useState(true);
  const [newHoldMs, setNewHoldMs] = useState(1000);

  // Personal Pose Trainer state
  const [poseName, setPoseName] = useState('');
  const [poseSamples, setPoseSamples] = useState<number[][]>([]);
  const [poseThreshold, setPoseThreshold] = useState(82);
  const [trainerMsg, setTrainerMsg] = useState<string | null>(null);

  const signals = engine.signalSnapshot;

  // Live similarity preview for current samples being trained
  const draftPosePreviewPct = useMemo(() => {
    if (poseSamples.length === 0) return 0;
    const liveVec = engine.captureHandSample();
    if (!liveVec) return 0;
    const avg = averageLandmarkVectors(poseSamples);
    const hit = findBestCustomPose(liveVec, [
      {
        id: 'draft',
        name: 'Draft',
        samplesCount: poseSamples.length,
        vector: avg,
        thresholdPct: poseThreshold,
        createdAt: '',
      },
    ]);
    return hit?.confidencePct || 0;
  }, [engine, poseSamples, poseThreshold]);

  const handleInterpretIntent = async (rawOverride?: string) => {
    const query = (rawOverride ?? intentInput).trim();
    if (!query && !signals.hoveredTarget && signals.handGesture === 'None') {
      setIntentError(
        lang === 'bn'
          ? 'কমান্ড লিখুন অথবা ক্যামেরা চালু করে ইশারা করুন।'
          : 'Enter a voice/text command or start camera tracking for multimodal context.'
      );
      return;
    }

    setIntentError(null);
    setInterpreting(true);

    try {
      if (effectiveOffline || !isOnline) {
        const res = interpretOfflineIntention(
          query || 'open this',
          intentionRules,
          signals,
          settings.responseLanguage
        );
        setLastInterpretation(res);
        if (settings.autoSpeakReplies && res.spokenReply) {
          onSpeakText(res.spokenReply);
        }
        return;
      }

      const response = await fetch(apiUrl('/api/intention-interpret'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: query,
          language: settings.responseLanguage,
          recentHistory,
          multimodalContext: signals,
          customRules: intentionRules
            .filter((r) => r.enabled)
            .slice(0, 15)
            .map((r) => ({ name: r.name, actionKind: r.action.kind, actionValue: r.action.value || '' })),
        }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || `HTTP ${response.status}`);
      }

      const data = (await response.json()) as IntentionInterpretationResult;
      setLastInterpretation(data);
      if (settings.autoSpeakReplies && data.spokenReply) {
        onSpeakText(data.spokenReply);
      }
    } catch (err) {
      // Automatic fallback to deterministic offline interpreter if online call fails
      if (settings.brainMode === 'auto') {
        const offlineRes = interpretOfflineIntention(
          query || 'open this',
          intentionRules,
          signals,
          settings.responseLanguage
        );
        setLastInterpretation(offlineRes);
        onNotify(
          lang === 'bn'
            ? 'অনলাইন সার্ভার পাওয়া যায়নি — অফলাইন ইন্টেন্ট ইঞ্জিন ব্যবহার করা হয়েছে।'
            : 'Online Gemini unavailable — interpreted using offline intention rules.'
        );
      } else {
        setIntentError(err instanceof Error ? err.message : 'Unable to interpret intention.');
      }
    } finally {
      setInterpreting(false);
    }
  };

  const handleAddRule = () => {
    const selectedAction = ACTION_OPTIONS.find((a) => a.id === newActionKind);
    const ruleLabel = newRuleName.trim() || `${newCustomPoseId ? 'Custom Pose' : newHand.replace(/_/g, ' ')} -> ${selectedAction?.label || newActionKind}`;
    const hasCondition =
      newHand !== 'any' ||
      Boolean(newCustomPoseId) ||
      newHeadTilt !== 'any' ||
      newEyeGaze !== 'any' ||
      newBlink !== 'any' ||
      newFacialCue !== 'any';

    if (!hasCondition) {
      onNotify('Select at least one gesture, gaze, head tilt, or expression condition.', 'error');
      return;
    }

    const newRule: IntentionRule = {
      id: `rule_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: ruleLabel,
      enabled: true,
      requireConfirm: newRequireConfirm,
      holdMs: newHoldMs,
      condition: {
        handGesture: newCustomPoseId ? 'any' : newHand,
        customPoseId: newCustomPoseId || undefined,
        headTilt: newHeadTilt,
        eyeGaze: newEyeGaze,
        blinkPattern: newBlink,
        facialCue: newFacialCue,
      },
      action: {
        kind: newActionKind,
        label: selectedAction?.label || newActionKind,
        value: newActionValue.trim() || undefined,
      },
    };

    onUpdateRules([newRule, ...intentionRules]);
    setNewRuleName('');
    setNewActionValue('');
    onNotify(`Saved rule: ${newRule.name}`);
  };

  const handleCapturePoseSample = () => {
    if (!engine.cameraActive) {
      setTrainerMsg(
        lang === 'bn'
          ? 'নমুনা নেওয়ার আগে ক্যামেরা চালু করুন।'
          : 'Start the camera first so MediaPipe can read your hand landmarks.'
      );
      return;
    }
    const sample = engine.captureHandSample();
    if (!sample) {
      setTrainerMsg(
        lang === 'bn'
          ? 'ক্যামেরার সামনে হাত রাখুন এবং আবার চেষ্টা করুন।'
          : 'No hand landmarks detected right now. Hold your hand clearly in frame and try again.'
      );
      return;
    }
    setPoseSamples((prev) => [...prev.slice(-7), sample]);
    setTrainerMsg(null);
  };

  const handleSaveCustomPose = () => {
    const cleanName = poseName.trim();
    if (!cleanName) {
      setTrainerMsg('Enter a name for your custom hand gesture.');
      return;
    }
    if (poseSamples.length < 2) {
      setTrainerMsg('Capture at least 2 hand landmark samples for reliable accuracy.');
      return;
    }
    const avgVector = averageLandmarkVectors(poseSamples);
    const created: CustomTrainedPose = {
      id: `pose_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      samplesCount: poseSamples.length,
      vector: avgVector,
      thresholdPct: poseThreshold,
      createdAt: new Date().toISOString(),
    };
    onUpdateCustomPoses([created, ...customPoses]);
    setPoseName('');
    setPoseSamples([]);
    setTrainerMsg(null);
    onNotify(`Trained custom gesture "${created.name}" (${created.samplesCount} samples).`);
  };

  const subTabs: Array<{ id: IntentionSubTab; label: string; labelBn: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'live', label: 'AI Fusion', labelBn: 'এআই ফিউশন', icon: Brain },
    { id: 'mapping', label: 'Gesture Mapping', labelBn: 'জেসচার ম্যাপ', icon: SlidersHorizontal },
    { id: 'training', label: 'Calibrate & Train', labelBn: 'ক্যালিব্রেশন', icon: Crosshair },
    { id: 'bci', label: 'BCI & OS Bridges', labelBn: 'বিসিআই ও ওএস', icon: Cpu },
  ];

  const selectedActionMeta = ACTION_OPTIONS.find((a) => a.id === newActionKind);

  return (
    <div data-control-scroll="true" className="h-full overflow-y-auto px-4 py-5 lg:px-8 lg:py-6">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Header */}
        <section className="flex flex-col gap-3 rounded-2xl border border-indigo-200/80 bg-white p-5 sm:flex-row sm:items-center sm:justify-between dark:border-violet-300/15 dark:bg-[#0d142c]">
          <div>
            <h1
              className="text-2xl font-semibold tracking-tight text-[#11162C] dark:text-white"
              style={{ textWrap: 'balance' }}
            >
              {lang === 'bn'
                ? 'AI মানব-ইচ্ছা শনাক্তকরণ ও কন্ট্রোল ইঞ্জিন'
                : 'AI Human Intention Recognition & Control'}
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#4E567A] sm:text-sm dark:text-[#9AA8CC]">
              {lang === 'bn'
                ? 'চোখের দৃষ্টি, পলক, মাথার নড়াচড়া, হাতের ইশারা, কাস্টম প্রশিক্ষণ এবং বাংলা/ইংরেজি ভয়েস একত্র করে সঠিক ইচ্ছা বুঝুন।'
                : 'Fuses eye gaze, blink patterns, head pose, hand gestures, personal trained poses, and Bengali/English commands with real recognition confidence.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => (engine.cameraActive ? engine.stopCamera() : engine.startCamera())}
              disabled={Boolean(engine.loadingStage)}
              className={`flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-xs font-semibold text-white disabled:opacity-55 ${
                engine.cameraActive ? 'bg-rose-600 hover:bg-rose-500' : 'bg-violet-600 hover:bg-violet-500'
              }`}
            >
              {engine.cameraActive ? <CameraOff className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
              <span>
                {engine.cameraActive
                  ? lang === 'bn'
                    ? 'ক্যামেরা বন্ধ'
                    : 'Stop Camera'
                  : lang === 'bn'
                  ? 'ক্যামেরা চালু করুন'
                  : 'Start Camera'}
              </span>
            </button>
          </div>
        </section>

        {/* Sub-tab Navigation */}
        <div className="overflow-x-auto pb-1">
          <div className="inline-flex min-w-full gap-1 rounded-2xl border border-indigo-200/80 bg-white p-1 dark:border-violet-300/15 dark:bg-[#0d142c]">
            {subTabs.map((tab) => {
              const Icon = tab.icon;
              const active = subTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSubTab(tab.id)}
                  className={`flex min-h-[42px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-violet-600 text-white'
                      : 'text-[#4E567A] hover:bg-indigo-50 hover:text-[#11162C] dark:text-[#9AA8CC] dark:hover:bg-white/5 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{lang === 'bn' ? tab.labelBn : tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* SUB-TAB 1: LIVE MULTIMODAL FUSION & AI INTERPRETER */}
        {subTab === 'live' && (
          <div className="space-y-5">
            {/* Live Multimodal Signal Fusion Matrix */}
            <section className="rounded-2xl border border-indigo-200/80 bg-white p-5 space-y-4 dark:border-violet-300/15 dark:bg-[#0d142c]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-violet-600 dark:text-violet-300" />
                  <h2 className="text-sm font-semibold text-[#11162C] dark:text-white">
                    {lang === 'bn' ? 'লাইভ মাল্টিমোডাল সিগন্যাল ও কনফিডেন্স' : 'Live Multimodal Signals & Real Confidence'}
                  </h2>
                </div>
                <span className="font-mono text-xs text-[#4E567A] tabular-nums dark:text-[#9AA8CC]">
                  {engine.cameraActive ? `${engine.fps} FPS` : 'Camera off'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <SignalTile
                  icon={Hand}
                  label={lang === 'bn' ? 'হাতের ইশারা' : 'Hand Gesture'}
                  value={signals.handGesture !== 'None' ? signals.handGesture.replace(/_/g, ' ') : 'None'}
                  confidence={signals.handConfidencePct}
                />
                <SignalTile
                  icon={Sparkles}
                  label={lang === 'bn' ? 'কাস্টম পোজ' : 'Custom Pose'}
                  value={signals.customPoseName || '—'}
                  confidence={signals.customPoseConfidencePct}
                />
                <SignalTile
                  icon={ScanFace}
                  label={lang === 'bn' ? 'মাথার অবস্থান' : 'Head Tilt'}
                  value={`${signals.headTilt} (${signals.headYawDeg}°/${signals.headPitchDeg}°)`}
                />
                <SignalTile
                  icon={Eye}
                  label={lang === 'bn' ? 'চোখ ও পলক' : 'Gaze & Blink'}
                  value={signals.eyesClosed ? 'Closed' : signals.eyeDirection}
                />
                <SignalTile
                  icon={Activity}
                  label={lang === 'bn' ? 'অভিব্যক্তি' : 'Expression'}
                  value={`Smile ${signals.smilePct}% · Jaw ${signals.jawOpenPct}%`}
                />
                <SignalTile
                  icon={Crosshair}
                  label={lang === 'bn' ? 'হোভার টার্গেট' : 'Hovered UI'}
                  value={signals.hoveredTarget || '—'}
                />
              </div>

              {engine.intentionHold && (
                <div className="rounded-xl border border-violet-400/40 bg-violet-50 p-3.5 dark:bg-violet-950/30">
                  <div className="flex items-center justify-between text-xs font-medium text-violet-900 dark:text-violet-100">
                    <span>
                      Holding intention: <strong>{engine.intentionHold.ruleName}</strong> ({engine.intentionHold.cueSummary})
                    </span>
                    <span className="font-mono tabular-nums">
                      {engine.intentionHold.confidencePct}% conf · {engine.intentionHold.progressPct}%
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-violet-200 dark:bg-[#080d1f]">
                    <div
                      className="h-full bg-violet-600 transition-all duration-100"
                      style={{ width: `${engine.intentionHold.progressPct}%` }}
                    />
                  </div>
                </div>
              )}
            </section>

            {/* AI Intent Interpretation Engine (Online Gemini + Offline Bilingual) */}
            <section className="rounded-2xl border border-indigo-200/80 bg-white p-5 space-y-4 dark:border-violet-300/15 dark:bg-[#0d142c]">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-[#11162C] dark:text-white">
                    {lang === 'bn' ? 'AI ইচ্ছা বিশ্লেষণ ইঞ্জিন' : 'AI Intent Interpretation Engine'}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#4E567A] dark:text-[#9AA8CC]">
                    {lang === 'bn'
                      ? 'আপনার কথা (বাংলা/ইংরেজি) + বর্তমান দৃষ্টি ও হাতের ইশারা একসাথে বিশ্লেষণ করে সঠিক কাজ নির্ধারণ করে।'
                      : 'Combines your Bengali/English speech or text with live gaze hover target and camera gestures.'}
                  </p>
                </div>
                <span className="text-xs font-medium text-[#4E567A] dark:text-[#9AA8CC]">
                  {effectiveOffline || !isOnline ? 'Offline Rules Active' : 'Online Gemini Ready'}
                </span>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={intentInput}
                  onChange={(e) => setIntentInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleInterpretIntent();
                  }}
                  placeholder={
                    lang === 'bn'
                      ? 'লিখুন বা বলুন — যেমন: "এটা খোলো", "নিচে নামো", "Open voice center"'
                      : 'Type or speak — e.g. "Open what I am looking at", "এটা খোলো", "Keep screen awake"'
                  }
                  className="min-h-[44px] flex-1 rounded-xl border border-indigo-200 bg-[#f8f7ff] px-3.5 text-sm text-[#11162C] focus:border-violet-500 focus:outline-none dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
                />

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={onToggleMic}
                    disabled={!capabilities.speechRecognition}
                    className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-medium disabled:opacity-50 ${
                      isListening
                        ? 'bg-emerald-600 text-white'
                        : 'border border-indigo-200 bg-white text-[#11162C] dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white'
                    }`}
                  >
                    {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                    <span>{isListening ? 'Stop' : 'Mic'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleInterpretIntent()}
                    disabled={interpreting}
                    className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-violet-600 px-4 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-60"
                  >
                    {interpreting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    <span>{lang === 'bn' ? 'বিশ্লেষণ' : 'Interpret'}</span>
                  </button>
                </div>
              </div>

              {(isListening || interimTranscript) && (
                <div className="rounded-xl border border-emerald-400/35 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-950 dark:bg-emerald-950/30 dark:text-emerald-100">
                  Listening: {interimTranscript || 'Speak Bengali or English command…'}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {[
                  'Open what I am looking at',
                  'এটা খোলো',
                  'Scroll down / নিচে নামো',
                  'Switch to AI Assistant chat',
                  'স্ক্রিন অন রাখো',
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => {
                      setIntentInput(sample);
                      handleInterpretIntent(sample);
                    }}
                    className="min-h-[34px] rounded-xl border border-indigo-200/80 bg-indigo-50/70 px-3 text-xs text-[#11162C] hover:border-violet-400 dark:border-violet-300/15 dark:bg-[#080d1f] dark:text-[#d6def7]"
                  >
                    {sample}
                  </button>
                ))}
              </div>

              {intentError && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900 dark:border-rose-400/35 dark:bg-rose-950/30 dark:text-rose-100">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  <span>{intentError}</span>
                </div>
              )}

              {lastInterpretation && (
                <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/60 p-4 space-y-2.5 dark:border-violet-300/20 dark:bg-[#080d1f]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#11162C] dark:text-white">
                      {lastInterpretation.interpretedIntent}
                    </span>
                    <span className="font-mono text-xs font-semibold tabular-nums text-violet-700 dark:text-violet-300">
                      {lastInterpretation.confidencePct}% confidence · {lastInterpretation.source}
                    </span>
                  </div>
                  <p className="text-xs text-[#4E567A] dark:text-[#9AA8CC]">
                    {lastInterpretation.reasoning}
                  </p>
                  {lastInterpretation.spokenReply && (
                    <div className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs text-[#11162C] dark:bg-[#0d142c] dark:text-violet-100">
                      <span>{lastInterpretation.spokenReply}</span>
                      <button
                        type="button"
                        onClick={() => onSpeakText(lastInterpretation.spokenReply)}
                        aria-label="Speak response"
                        className="p-1 text-violet-600 hover:text-violet-500 dark:text-violet-300"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                  {lastInterpretation.actionKind !== 'none' && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          onExecuteIntentionAction(
                            lastInterpretation.actionKind as IntentionActionKind,
                            lastInterpretation.actionValue,
                            lastInterpretation.interpretedIntent,
                            true
                          )
                        }
                        className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-500"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>
                          Execute: {lastInterpretation.actionKind}
                          {lastInterpretation.actionValue ? ` (${lastInterpretation.actionValue})` : ''}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        )}

        {/* SUB-TAB 2: CUSTOMIZABLE GESTURE & COMBINATION MAPPING */}
        {subTab === 'mapping' && (
          <div className="space-y-5">
            {/* Create New Combination / Custom Mapping Rule */}
            <section className="rounded-2xl border border-indigo-200/80 bg-white p-5 space-y-4 dark:border-violet-300/15 dark:bg-[#0d142c]">
              <h2 className="text-sm font-semibold text-[#11162C] dark:text-white">
                {lang === 'bn'
                  ? 'নতুন জেসচার বা কম্বিনেশন রুল তৈরি করুন'
                  : 'Create Custom Gesture / Multimodal Combination Rule'}
              </h2>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#4E567A] dark:text-[#9AA8CC]">
                    Rule Name
                  </label>
                  <input
                    type="text"
                    value={newRuleName}
                    onChange={(e) => setNewRuleName(e.target.value)}
                    placeholder="e.g. Peace + Smile -> Scroll Down"
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-indigo-200 bg-[#f8f7ff] px-3 text-xs text-[#11162C] dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#4E567A] dark:text-[#9AA8CC]">
                    Built-in Hand Gesture
                  </label>
                  <select
                    value={newHand}
                    onChange={(e) => setNewHand(e.target.value)}
                    disabled={Boolean(newCustomPoseId)}
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-indigo-200 bg-[#f8f7ff] px-2.5 text-xs text-[#11162C] disabled:opacity-50 dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
                  >
                    {HAND_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {lang === 'bn' ? opt.labelBn : opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#4E567A] dark:text-[#9AA8CC]">
                    Custom Trained Hand Pose (Optional)
                  </label>
                  <select
                    value={newCustomPoseId}
                    onChange={(e) => setNewCustomPoseId(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-indigo-200 bg-[#f8f7ff] px-2.5 text-xs text-[#11162C] dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
                  >
                    <option value="">None (use built-in gesture)</option>
                    {customPoses.map((pose) => (
                      <option key={pose.id} value={pose.id}>
                        {pose.name} ({pose.thresholdPct}% match)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#4E567A] dark:text-[#9AA8CC]">
                    Head Movement Combo
                  </label>
                  <select
                    value={newHeadTilt}
                    onChange={(e) => setNewHeadTilt(e.target.value as HeadTiltCondition)}
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-indigo-200 bg-[#f8f7ff] px-2.5 text-xs text-[#11162C] dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
                  >
                    <option value="any">Any head pose</option>
                    <option value="left">Head turned Left</option>
                    <option value="right">Head turned Right</option>
                    <option value="up">Head tilted Up</option>
                    <option value="down">Head tilted Down</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#4E567A] dark:text-[#9AA8CC]">
                    Eye Gaze Direction Combo
                  </label>
                  <select
                    value={newEyeGaze}
                    onChange={(e) => setNewEyeGaze(e.target.value as EyeGazeCondition)}
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-indigo-200 bg-[#f8f7ff] px-2.5 text-xs text-[#11162C] dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
                  >
                    <option value="any">Any eye gaze</option>
                    <option value="Left">Looking Left</option>
                    <option value="Right">Looking Right</option>
                    <option value="Up">Looking Up</option>
                    <option value="Down">Looking Down</option>
                    <option value="Center">Looking Center</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#4E567A] dark:text-[#9AA8CC]">
                    Blink / Facial Cue Combo
                  </label>
                  <div className="mt-1 grid grid-cols-2 gap-2">
                    <select
                      value={newBlink}
                      onChange={(e) => setNewBlink(e.target.value as BlinkCondition)}
                      className="min-h-[40px] w-full rounded-xl border border-indigo-200 bg-[#f8f7ff] px-2 text-xs text-[#11162C] dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
                    >
                      <option value="any">Any blink</option>
                      <option value="eyes_closed">Eyes closed</option>
                      <option value="double_blink">Double blink</option>
                    </select>
                    <select
                      value={newFacialCue}
                      onChange={(e) => setNewFacialCue(e.target.value as FacialCueCondition)}
                      className="min-h-[40px] w-full rounded-xl border border-indigo-200 bg-[#f8f7ff] px-2 text-xs text-[#11162C] dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
                    >
                      <option value="any">Any face</option>
                      <option value="smile">Smile</option>
                      <option value="jaw_open">Mouth open</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#4E567A] dark:text-[#9AA8CC]">
                    Assigned Action
                  </label>
                  <select
                    value={newActionKind}
                    onChange={(e) => setNewActionKind(e.target.value as IntentionActionKind)}
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-indigo-200 bg-[#f8f7ff] px-2.5 text-xs text-[#11162C] dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
                  >
                    {ACTION_OPTIONS.map((act) => (
                      <option key={act.id} value={act.id}>
                        {lang === 'bn' ? act.labelBn : act.label}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedActionMeta?.needsValue && (
                  <div>
                    <label className="block text-[11px] font-medium text-[#4E567A] dark:text-[#9AA8CC]">
                      Action Parameter
                    </label>
                    <input
                      type="text"
                      value={newActionValue}
                      onChange={(e) => setNewActionValue(e.target.value)}
                      placeholder={selectedActionMeta.placeholder}
                      className="mt-1 min-h-[40px] w-full rounded-xl border border-indigo-200 bg-[#f8f7ff] px-3 text-xs text-[#11162C] dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-end gap-3">
                  <div className="flex-1 min-w-[110px]">
                    <div className="flex justify-between text-[11px] text-[#4E567A] dark:text-[#9AA8CC]">
                      <span>Hold time</span>
                      <span className="font-mono">{(newHoldMs / 1000).toFixed(1)}s</span>
                    </div>
                    <input
                      type="range"
                      min={500}
                      max={2000}
                      step={100}
                      value={newHoldMs}
                      onChange={(e) => setNewHoldMs(Number(e.target.value))}
                      className="mt-2 w-full accent-violet-600"
                    />
                  </div>

                  <label className="flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-indigo-200 px-3 text-xs dark:border-violet-300/20">
                    <input
                      type="checkbox"
                      checked={newRequireConfirm}
                      onChange={(e) => setNewRequireConfirm(e.target.checked)}
                      className="h-4 w-4 accent-violet-600"
                    />
                    <span>Confirm first</span>
                  </label>

                  <button
                    type="button"
                    onClick={handleAddRule}
                    className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-violet-600 px-4 text-xs font-semibold text-white hover:bg-violet-500"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add Rule</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Saved Intention Rules List */}
            <section className="rounded-2xl border border-indigo-200/80 bg-white p-5 space-y-3 dark:border-violet-300/15 dark:bg-[#0d142c]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#11162C] dark:text-white">
                  Configured Intention Rules ({intentionRules.length})
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateRules(DEFAULT_INTENTION_RULES);
                    onNotify('Restored default gesture intention rules.');
                  }}
                  className="flex min-h-[34px] items-center gap-1 rounded-lg border border-indigo-200 px-3 text-xs text-[#4E567A] hover:text-[#11162C] dark:border-violet-300/20 dark:text-[#9AA8CC]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset Defaults</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {intentionRules.map((rule) => {
                  const cues: string[] = [];
                  if (rule.condition.customPoseId) {
                    const pose = customPoses.find((p) => p.id === rule.condition.customPoseId);
                    cues.push(`Pose: ${pose?.name || 'Custom'}`);
                  } else if (rule.condition.handGesture !== 'any') {
                    cues.push(rule.condition.handGesture.replace(/_/g, ' '));
                  }
                  if (rule.condition.headTilt !== 'any') cues.push(`Head: ${rule.condition.headTilt}`);
                  if (rule.condition.eyeGaze !== 'any') cues.push(`Gaze: ${rule.condition.eyeGaze}`);
                  if (rule.condition.blinkPattern !== 'any') cues.push(rule.condition.blinkPattern.replace(/_/g, ' '));
                  if (rule.condition.facialCue !== 'any') cues.push(rule.condition.facialCue);

                  return (
                    <div
                      key={rule.id}
                      className="flex flex-col gap-3 rounded-xl border border-indigo-200/70 bg-indigo-50/40 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-violet-300/15 dark:bg-[#080d1f]"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#11162C] dark:text-white">
                            {lang === 'bn' && rule.nameBn ? rule.nameBn : rule.name}
                          </span>
                          <span className="font-mono text-[11px] text-violet-700 dark:text-violet-300">
                            {cues.join(' + ')}
                          </span>
                        </div>
                        <p className="text-xs text-[#4E567A] dark:text-[#9AA8CC]">
                          Action: <strong>{rule.action.label}</strong>
                          {rule.action.value ? ` (${rule.action.value})` : ''} · Hold {(rule.holdMs / 1000).toFixed(1)}s ·{' '}
                          {rule.requireConfirm ? 'Confirmation required' : 'Direct UI control'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            onExecuteIntentionAction(
                              rule.action.kind,
                              rule.action.value || '',
                              rule.action.label,
                              rule.requireConfirm
                            )
                          }
                          className="min-h-[36px] rounded-lg border border-indigo-200 bg-white px-3 text-xs font-medium text-[#11162C] hover:bg-indigo-50 dark:border-violet-300/20 dark:bg-[#0d142c] dark:text-white"
                        >
                          Test
                        </button>
                        <input
                          type="checkbox"
                          aria-label={`Toggle ${rule.name}`}
                          checked={rule.enabled}
                          onChange={(e) =>
                            onUpdateRules(
                              intentionRules.map((r) =>
                                r.id === rule.id ? { ...r, enabled: e.target.checked } : r
                              )
                            )
                          }
                          className="h-4 w-4 accent-violet-600"
                        />
                        <button
                          type="button"
                          aria-label={`Delete ${rule.name}`}
                          onClick={() =>
                            onUpdateRules(intentionRules.filter((r) => r.id !== rule.id))
                          }
                          className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-rose-600 hover:bg-rose-500/10 dark:text-rose-300"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* SUB-TAB 3: PERSONAL CALIBRATION & CUSTOM POSE TRAINING */}
        {subTab === 'training' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Personal Calibration Card */}
            <section className="rounded-2xl border border-indigo-200/80 bg-white p-5 space-y-4 lg:col-span-5 dark:border-violet-300/15 dark:bg-[#0d142c]">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#11162C] dark:text-white">
                  {lang === 'bn' ? 'ব্যক্তিগত ক্যালিব্রেশন' : 'Personal Gaze & Head Calibration'}
                </h2>
                {calibrationProfile.calibratedAt && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Calibrated
                  </span>
                )}
              </div>

              <p className="text-xs leading-relaxed text-[#4E567A] dark:text-[#9AA8CC]">
                Look naturally at the center of your screen with your head relaxed, then capture your personal zero baseline.
              </p>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/50 p-3 dark:border-violet-300/12 dark:bg-[#080d1f]">
                  <div className="text-[#4E567A] dark:text-[#9AA8CC]">Neutral Yaw / Pitch</div>
                  <div className="mt-1 font-mono font-semibold tabular-nums text-[#11162C] dark:text-white">
                    {calibrationProfile.neutralYaw}° / {calibrationProfile.neutralPitch}°
                  </div>
                </div>
                <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/50 p-3 dark:border-violet-300/12 dark:bg-[#080d1f]">
                  <div className="text-[#4E567A] dark:text-[#9AA8CC]">Live Head Tilt</div>
                  <div className="mt-1 font-mono font-semibold capitalize text-[#11162C] dark:text-white">
                    {signals.headTilt}
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!engine.cameraActive}
                  onClick={() => {
                    const updated = engine.captureCalibrationBaseline(calibrationProfile);
                    onUpdateCalibration(updated);
                    onNotify('Saved personal neutral gaze and head calibration.');
                  }}
                  className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-3 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
                >
                  <Crosshair className="h-4 w-4" />
                  <span>Capture Neutral Baseline</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onUpdateCalibration({ ...DEFAULT_CALIBRATION_PROFILE });
                    onNotify('Calibration reset to default.');
                  }}
                  className="flex min-h-[42px] items-center justify-center rounded-xl border border-indigo-200 px-3 text-xs font-medium text-[#4E567A] dark:border-violet-300/20 dark:text-[#9AA8CC]"
                >
                  Reset
                </button>
              </div>

              <div className="space-y-3 border-t border-indigo-100 pt-3 dark:border-violet-300/10">
                <div>
                  <div className="flex justify-between text-xs text-[#4E567A] dark:text-[#9AA8CC]">
                    <span>Blink Sensitivity Cutoff</span>
                    <span className="font-mono tabular-nums text-[#11162C] dark:text-white">
                      {Math.round(calibrationProfile.blinkThreshold * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.35}
                    max={0.75}
                    step={0.05}
                    value={calibrationProfile.blinkThreshold}
                    onChange={(e) =>
                      onUpdateCalibration({
                        ...calibrationProfile,
                        blinkThreshold: Number(e.target.value),
                      })
                    }
                    className="mt-1.5 w-full accent-violet-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs text-[#4E567A] dark:text-[#9AA8CC]">
                    <span>Head Yaw Turn Threshold</span>
                    <span className="font-mono tabular-nums text-[#11162C] dark:text-white">
                      {calibrationProfile.yawThreshold}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={6}
                    max={25}
                    step={1}
                    value={calibrationProfile.yawThreshold}
                    onChange={(e) =>
                      onUpdateCalibration({
                        ...calibrationProfile,
                        yawThreshold: Number(e.target.value),
                      })
                    }
                    className="mt-1.5 w-full accent-violet-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs text-[#4E567A] dark:text-[#9AA8CC]">
                    <span>Head Pitch Nod Threshold</span>
                    <span className="font-mono tabular-nums text-[#11162C] dark:text-white">
                      {calibrationProfile.pitchThreshold}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={20}
                    step={1}
                    value={calibrationProfile.pitchThreshold}
                    onChange={(e) =>
                      onUpdateCalibration({
                        ...calibrationProfile,
                        pitchThreshold: Number(e.target.value),
                      })
                    }
                    className="mt-1.5 w-full accent-violet-600"
                  />
                </div>
              </div>
            </section>

            {/* Personal Hand Pose Training Studio */}
            <section className="rounded-2xl border border-indigo-200/80 bg-white p-5 space-y-4 lg:col-span-7 dark:border-violet-300/15 dark:bg-[#0d142c]">
              <h2 className="text-sm font-semibold text-[#11162C] dark:text-white">
                {lang === 'bn'
                  ? 'পার্সোনাল হ্যান্ড জেসচার ট্রেনিং মোড'
                  : 'Personal Custom Hand Gesture Trainer (21-Landmark Similarity)'}
              </h2>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="relative overflow-hidden rounded-xl border border-indigo-200/80 bg-[#0b1024] dark:border-violet-300/18">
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
                    {!engine.cameraActive && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
                        <Camera className="h-6 w-6 text-violet-300" />
                        <p className="mt-2 text-xs text-[#9AA8CC]">Start camera to record custom hand poses.</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#4E567A] dark:text-[#9AA8CC]">
                      Custom Gesture Name
                    </label>
                    <input
                      type="text"
                      value={poseName}
                      onChange={(e) => setPoseName(e.target.value)}
                      placeholder="e.g. Two-Finger Pinch, Flat Salute"
                      className="mt-1 min-h-[40px] w-full rounded-xl border border-indigo-200 bg-[#f8f7ff] px-3 text-xs text-[#11162C] dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-[#4E567A] dark:text-[#9AA8CC]">
                      <span>Match Threshold</span>
                      <span className="font-mono tabular-nums">{poseThreshold}%</span>
                    </div>
                    <input
                      type="range"
                      min={72}
                      max={95}
                      step={1}
                      value={poseThreshold}
                      onChange={(e) => setPoseThreshold(Number(e.target.value))}
                      className="mt-1.5 w-full accent-violet-600"
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#4E567A] dark:text-[#9AA8CC]">
                    <span>Captured samples: <strong className="text-[#11162C] dark:text-white">{poseSamples.length}</strong> / 5</span>
                    {poseSamples.length > 0 && (
                      <span className="font-mono text-emerald-700 dark:text-emerald-300">
                        Live match: {draftPosePreviewPct}%
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleCapturePoseSample}
                      className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-600/10 px-3 text-xs font-semibold text-violet-800 hover:bg-violet-600/20 dark:text-violet-200"
                    >
                      <Hand className="h-4 w-4" />
                      <span>Capture Sample</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveCustomPose}
                      className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      <Save className="h-4 w-4" />
                      <span>Save Pose</span>
                    </button>
                  </div>

                  {trainerMsg && (
                    <p className="text-xs text-rose-700 dark:text-rose-300">{trainerMsg}</p>
                  )}
                </div>
              </div>

              {/* Saved Custom Poses */}
              <div className="border-t border-indigo-100 pt-3 dark:border-violet-300/10">
                <h3 className="text-xs font-semibold text-[#11162C] dark:text-white">
                  Saved Personal Gestures ({customPoses.length})
                </h3>
                {customPoses.length === 0 ? (
                  <p className="mt-1 text-xs text-[#4E567A] dark:text-[#9AA8CC]">
                    No custom hand poses trained yet. Record 2–5 samples above, then bind any action to your gesture.
                  </p>
                ) : (
                  <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {customPoses.map((pose) => {
                      const isMatchedNow = signals.customPoseId === pose.id;
                      return (
                        <div
                          key={pose.id}
                          className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                            isMatchedNow
                              ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30'
                              : 'border-indigo-200/70 bg-indigo-50/40 dark:border-violet-300/12 dark:bg-[#080d1f]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-[#11162C] dark:text-white">
                              {pose.name}
                            </div>
                            <div className="text-[11px] text-[#4E567A] dark:text-[#9AA8CC]">
                              {pose.samplesCount} samples · ≥{pose.thresholdPct}%
                              {isMatchedNow ? ` · Live ${signals.customPoseConfidencePct}%` : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setNewCustomPoseId(pose.id);
                                setNewRuleName(`${pose.name} -> Action`);
                                setSubTab('mapping');
                              }}
                              className="min-h-[32px] rounded-lg bg-violet-600/15 px-2.5 text-[11px] font-medium text-violet-800 dark:text-violet-200"
                            >
                              Bind
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${pose.name}`}
                              onClick={() =>
                                onUpdateCustomPoses(customPoses.filter((p) => p.id !== pose.id))
                              }
                              className="flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg text-rose-600 hover:bg-rose-500/10 dark:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {/* SUB-TAB 4: BCI & NATIVE BRIDGES */}
        {subTab === 'bci' && <BciIntegrationModule lang={lang} onNotify={onNotify} />}
      </div>
    </div>
  );
}

function SignalTile({
  icon: Icon,
  label,
  value,
  confidence,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  confidence?: number;
}) {
  return (
    <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/50 p-3 dark:border-violet-300/12 dark:bg-[#080d1f]">
      <div className="flex items-center gap-1.5 text-[11px] text-[#4E567A] dark:text-[#9AA8CC]">
        <Icon className="h-3.5 w-3.5 text-violet-600 dark:text-violet-300" />
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-1 truncate text-xs font-semibold text-[#11162C] dark:text-white">
        {value}
      </div>
      {typeof confidence === 'number' && (
        <div className="mt-1 font-mono text-[11px] tabular-nums text-emerald-700 dark:text-emerald-300">
          {confidence > 0 ? `${confidence}% conf` : '—'}
        </div>
      )}
    </div>
  );
}
