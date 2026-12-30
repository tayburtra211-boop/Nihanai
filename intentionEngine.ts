import type {
  CustomTrainedPose,
  HeadTiltCondition,
  IntentionCalibrationProfile,
  IntentionInterpretationResult,
  IntentionRule,
  IntentionSignalSnapshot,
} from '../types';
import { detectBengali } from './capabilities';

export interface Landmark3D {
  x: number;
  y: number;
  z?: number;
}

/**
 * Converts 21 MediaPipe hand landmarks into a translation- and scale-invariant
 * 63-element unit vector so personal custom hand poses match accurately
 * regardless of distance from camera or hand position in frame.
 */
export function normalizeHandLandmarks(landmarks: Landmark3D[] | undefined | null): number[] | null {
  if (!landmarks || landmarks.length < 21) return null;
  const wrist = landmarks[0];
  if (!wrist) return null;

  const raw: number[] = new Array(63);
  let sumSq = 0;
  for (let i = 0; i < 21; i++) {
    const pt = landmarks[i];
    const dx = pt.x - wrist.x;
    const dy = pt.y - wrist.y;
    const dz = (pt.z || 0) - (wrist.z || 0);
    const base = i * 3;
    raw[base] = dx;
    raw[base + 1] = dy;
    raw[base + 2] = dz;
    sumSq += dx * dx + dy * dy + dz * dz;
  }

  const norm = Math.sqrt(sumSq);
  if (norm < 1e-5) return null;
  for (let i = 0; i < 63; i++) {
    raw[i] = raw[i] / norm;
  }
  return raw;
}

export function averageLandmarkVectors(samples: number[][]): number[] {
  const acc = new Array<number>(63).fill(0);
  if (samples.length === 0) return acc;

  let validCount = 0;
  for (const vec of samples) {
    if (vec.length !== 63) continue;
    validCount += 1;
    for (let i = 0; i < 63; i++) {
      acc[i] += vec[i];
    }
  }
  if (validCount === 0) return acc;

  let sumSq = 0;
  for (let i = 0; i < 63; i++) {
    acc[i] /= validCount;
    sumSq += acc[i] * acc[i];
  }
  const norm = Math.sqrt(sumSq) || 1;
  for (let i = 0; i < 63; i++) {
    acc[i] /= norm;
  }
  return acc;
}

export function cosineSimilarityPct(a: number[], b: number[]): number {
  if (a.length !== 63 || b.length !== 63) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < 63; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  if (denom < 1e-6) return 0;
  const cosine = Math.max(0, Math.min(1, dot / denom));
  return Math.round(cosine * 100);
}

export function findBestCustomPose(
  vector: number[] | null,
  poses: CustomTrainedPose[]
): { pose: CustomTrainedPose; confidencePct: number } | null {
  if (!vector || poses.length === 0) return null;
  let best: { pose: CustomTrainedPose; confidencePct: number } | null = null;
  for (const pose of poses) {
    const score = cosineSimilarityPct(vector, pose.vector);
    if (!best || score > best.confidencePct) {
      best = { pose, confidencePct: score };
    }
  }
  return best;
}

export function getRelativeHeadTilt(
  yawDeg: number,
  pitchDeg: number,
  calibration: IntentionCalibrationProfile
): Exclude<HeadTiltCondition, 'any'> | 'center' {
  const dyaw = yawDeg - calibration.neutralYaw;
  const dpitch = pitchDeg - calibration.neutralPitch;
  const yawThresh = Math.max(5, calibration.yawThreshold);
  const pitchThresh = Math.max(5, calibration.pitchThreshold);

  if (Math.abs(dyaw) >= yawThresh && Math.abs(dyaw) >= Math.abs(dpitch)) {
    return dyaw < 0 ? 'left' : 'right';
  }
  if (Math.abs(dpitch) >= pitchThresh) {
    return dpitch < 0 ? 'up' : 'down';
  }
  return 'center';
}

export interface EvaluatedIntentionMatch {
  matchedRule: IntentionRule | null;
  confidencePct: number;
  specificity: number;
  activeCueSummary: string;
}

export function evaluateIntentionRules(
  rules: IntentionRule[],
  signals: IntentionSignalSnapshot,
  calibration: IntentionCalibrationProfile
): EvaluatedIntentionMatch {
  const headTilt = getRelativeHeadTilt(signals.headYawDeg, signals.headPitchDeg, calibration);

  let winner: EvaluatedIntentionMatch = {
    matchedRule: null,
    confidencePct: 0,
    specificity: 0,
    activeCueSummary: '',
  };

  for (const rule of rules) {
    if (!rule.enabled) continue;
    const cond = rule.condition;

    let specificity = 0;
    const weights: number[] = [];
    const cueParts: string[] = [];

    // 1. Custom Trained Pose (if required)
    if (cond.customPoseId) {
      specificity += 2;
      if (signals.customPoseId !== cond.customPoseId || signals.customPoseConfidencePct < 70) {
        continue;
      }
      weights.push(signals.customPoseConfidencePct);
      cueParts.push(signals.customPoseName || 'Custom Pose');
    }

    // 2. Built-in MediaPipe Hand Gesture (if required)
    if (cond.handGesture && cond.handGesture !== 'any') {
      specificity += 1;
      if (signals.handGesture !== cond.handGesture || signals.handConfidencePct < 58) {
        continue;
      }
      weights.push(signals.handConfidencePct);
      cueParts.push(cond.handGesture.replace(/_/g, ' '));
    }

    // 3. Head Tilt (if required)
    if (cond.headTilt !== 'any') {
      specificity += 1;
      if (headTilt !== cond.headTilt) continue;
      const degMargin =
        cond.headTilt === 'left' || cond.headTilt === 'right'
          ? Math.abs(signals.headYawDeg - calibration.neutralYaw) / Math.max(5, calibration.yawThreshold)
          : Math.abs(signals.headPitchDeg - calibration.neutralPitch) / Math.max(5, calibration.pitchThreshold);
      weights.push(Math.min(98, Math.round(72 + Math.min(1, degMargin - 1) * 24)));
      cueParts.push(`Head ${cond.headTilt}`);
    }

    // 4. Eye Gaze Direction (if required)
    if (cond.eyeGaze !== 'any') {
      specificity += 1;
      if (signals.eyeDirection !== cond.eyeGaze) continue;
      weights.push(84);
      cueParts.push(`Gaze ${cond.eyeGaze}`);
    }

    // 5. Blink pattern (if required)
    if (cond.blinkPattern !== 'any') {
      specificity += 1;
      if (cond.blinkPattern === 'eyes_closed') {
        if (!signals.eyesClosed) continue;
        weights.push(88);
        cueParts.push('Eyes closed');
      } else if (cond.blinkPattern === 'double_blink') {
        if (!signals.doubleBlinkRecent) continue;
        weights.push(90);
        cueParts.push('Double blink');
      }
    }

    // 6. Facial expression cue (if required)
    if (cond.facialCue !== 'any') {
      specificity += 1;
      if (cond.facialCue === 'smile') {
        if (signals.smilePct < 45) continue;
        weights.push(Math.min(99, signals.smilePct));
        cueParts.push('Smile');
      } else if (cond.facialCue === 'jaw_open') {
        if (signals.jawOpenPct < 42) continue;
        weights.push(Math.min(99, signals.jawOpenPct));
        cueParts.push('Mouth open');
      }
    }

    if (specificity === 0 || weights.length === 0) continue;

    const avgConfidence = Math.round(weights.reduce((s, n) => s + n, 0) / weights.length);

    if (
      specificity > winner.specificity ||
      (specificity === winner.specificity && avgConfidence > winner.confidencePct)
    ) {
      winner = {
        matchedRule: rule,
        confidencePct: avgConfidence,
        specificity,
        activeCueSummary: cueParts.join(' + '),
      };
    }
  }

  return winner;
}

/**
 * Honest deterministic offline bilingual (Bengali + English) multimodal intent interpreter.
 */
export function interpretOfflineIntention(
  rawText: string,
  rules: IntentionRule[],
  signals: IntentionSignalSnapshot,
  preferredLang: 'auto' | 'bn' | 'en' = 'auto'
): IntentionInterpretationResult {
  const text = rawText.trim();
  const lower = text.toLowerCase();
  const isBn = preferredLang === 'bn' || (preferredLang === 'auto' && detectBengali(text));
  const now = new Date().toISOString();

  // Check if user mentioned a custom rule name directly
  const matchingRule = rules.find(
    (r) =>
      r.name.toLowerCase().includes(lower) ||
      (r.nameBn && text.includes(r.nameBn)) ||
      (lower.length >= 4 && r.action.label.toLowerCase().includes(lower))
  );
  if (matchingRule && lower.length >= 3) {
    return {
      interpretedIntent: `Trigger custom intention rule "${matchingRule.name}"`,
      actionKind: matchingRule.action.kind,
      actionValue: matchingRule.action.value || '',
      confidencePct: 86,
      reasoning: `Matched user-defined rule "${matchingRule.name}" offline.`,
      spokenReply: isBn
        ? `"${matchingRule.nameBn || matchingRule.name}" অ্যাকশন শনাক্ত করা হয়েছে।`
        : `Matched rule "${matchingRule.name}".`,
      source: 'offline',
      timestamp: now,
    };
  }

  // Confirm / Agree ("confirm", "yes", "নিশ্চিত করো", "কনফার্ম", "হ্যাঁ")
  if (
    /\b(confirm|approve|proceed|go ahead)\b/.test(lower) ||
    /(নিশ্চিত করো|কনফার্ম করো|হ্যাঁ করো|এগিয়ে যাও)/.test(text)
  ) {
    return {
      interpretedIntent: 'Confirm or click active selection',
      actionKind: 'gaze_click',
      actionValue: signals.hoveredTarget || '',
      confidencePct: 86,
      reasoning: 'Confirmation phrase mapped to active target selection offline.',
      spokenReply: isBn ? 'নির্বাচন নিশ্চিত করা হচ্ছে।' : 'Confirming active selection.',
      source: 'offline',
      timestamp: now,
    };
  }

  // Context-aware deictic click ("open this", "click", "এটা খোলো", "ক্লিক")
  if (
    /\b(click|tap|select|press|open this|choose this)\b/.test(lower) ||
    /(এটা খোলো|এখানে ক্লিক|ক্লিক করো|সিলেক্ট)/.test(text)
  ) {
    const targetInfo = signals.hoveredTarget
      ? ` on hovered target "${signals.hoveredTarget}"`
      : ' at current gaze coordinates';
    return {
      interpretedIntent: `Click hovered UI control${targetInfo}`,
      actionKind: 'gaze_click',
      actionValue: signals.hoveredTarget || '',
      confidencePct: signals.hoveredTarget ? 93 : 82,
      reasoning: signals.hoveredTarget
        ? `Combined voice command with live gaze hover target "${signals.hoveredTarget}".`
        : 'Voice command requested click at current gaze cursor.',
      spokenReply: isBn
        ? signals.hoveredTarget
          ? `"${signals.hoveredTarget}" বাটনে ক্লিক করা হচ্ছে।`
          : 'বর্তমান গেজ কার্সার অবস্থানে ক্লিক করা হচ্ছে।'
        : signals.hoveredTarget
        ? `Clicking "${signals.hoveredTarget}".`
        : 'Clicking at current gaze cursor.',
      source: 'offline',
      timestamp: now,
    };
  }

  // Backward / Previous tab
  if (
    /\b(previous tab|prev tab|go back|navigate back|back tab)\b/.test(lower) ||
    /(আগের পেজ|আগের মেনু|পিছনে যাও|ব্যাক করো)/.test(text)
  ) {
    return {
      interpretedIntent: 'Navigate to previous tab',
      actionKind: 'prev_tab',
      actionValue: '',
      confidencePct: 90,
      reasoning: 'Backward tab navigation intent matched offline.',
      spokenReply: isBn ? 'আগের ট্যাবে ফিরে যাওয়া হচ্ছে।' : 'Navigating to previous tab.',
      source: 'offline',
      timestamp: now,
    };
  }

  // Forward / Next tab
  if (
    /\b(next tab|go forward|navigate forward|next page)\b/.test(lower) ||
    /(পরের পেজ|পরের মেনু|সামনে যাও)/.test(text)
  ) {
    return {
      interpretedIntent: 'Navigate to next tab',
      actionKind: 'next_tab',
      actionValue: '',
      confidencePct: 90,
      reasoning: 'Forward tab navigation intent matched offline.',
      spokenReply: isBn ? 'পরের ট্যাবে যাওয়া হচ্ছে।' : 'Navigating to next tab.',
      source: 'offline',
      timestamp: now,
    };
  }

  // Home menu
  if (
    /\b(home menu|go home|main screen|control home)\b/.test(lower) ||
    /(হোম মেনু|মূল পাতা|হোমে যাও)/.test(text)
  ) {
    return {
      interpretedIntent: 'Return to Home Control Menu',
      actionKind: 'go_home',
      actionValue: 'control',
      confidencePct: 94,
      reasoning: 'Home menu navigation command recognized offline.',
      spokenReply: isBn ? 'হোম মেনুতে যাওয়া হচ্ছে।' : 'Opening Home Menu.',
      source: 'offline',
      timestamp: now,
    };
  }

  // Theme dark / light
  if (
    /\b(dark mode|night mode|too bright|dim screen)\b/.test(lower) ||
    /(ডার্ক মোড|অন্ধকার মোড|আলো কমাও)/.test(text)
  ) {
    return {
      interpretedIntent: 'Switch to Dark Mode',
      actionKind: 'set_theme',
      actionValue: 'dark',
      confidencePct: 90,
      reasoning: 'Indirect or direct dark theme request detected offline.',
      spokenReply: isBn ? 'ডার্ক মোড চালু করা হয়েছে।' : 'Switched to dark mode.',
      source: 'offline',
      timestamp: now,
    };
  }

  if (/\b(light mode|day mode)\b/.test(lower) || /(লাইট মোড|সাদা থিম)/.test(text)) {
    return {
      interpretedIntent: 'Switch to Light Mode',
      actionKind: 'set_theme',
      actionValue: 'light',
      confidencePct: 90,
      reasoning: 'Light theme request detected offline.',
      spokenReply: isBn ? 'লাইট মোড চালু করা হয়েছে।' : 'Switched to light mode.',
      source: 'offline',
      timestamp: now,
    };
  }

  if (/\b(scroll down|move down|page down)\b/.test(lower) || /(নিচে নামো|নিচে যাও|নিচে স্ক্রল)/.test(text)) {
    return {
      interpretedIntent: 'Scroll page downward',
      actionKind: 'scroll_down',
      actionValue: '360',
      confidencePct: 92,
      reasoning: 'Direct scroll-down intent detected offline.',
      spokenReply: isBn ? 'স্ক্রিন নিচে নামানো হচ্ছে।' : 'Scrolling down.',
      source: 'offline',
      timestamp: now,
    };
  }

  if (/\b(scroll up|move up|page up)\b/.test(lower) || /(উপরে উঠো|উপরে যাও|উপরে স্ক্রল)/.test(text)) {
    return {
      interpretedIntent: 'Scroll page upward',
      actionKind: 'scroll_up',
      actionValue: '360',
      confidencePct: 92,
      reasoning: 'Direct scroll-up intent detected offline.',
      spokenReply: isBn ? 'স্ক্রিন উপরে তোলা হচ্ছে।' : 'Scrolling up.',
      source: 'offline',
      timestamp: now,
    };
  }

  if (/\b(recenter|calibrate|center cursor)\b/.test(lower) || /(ক্যালিব্রেট|রিসেন্টার|মাঝে আনো)/.test(text)) {
    return {
      interpretedIntent: 'Recenter head & gaze cursor calibration',
      actionKind: 'recenter_cursor',
      actionValue: '',
      confidencePct: 94,
      reasoning: 'Calibration recenter command recognized offline.',
      spokenReply: isBn ? 'গেজ কার্সার মাঝখানে আনা হয়েছে।' : 'Gaze cursor recentered.',
      source: 'offline',
      timestamp: now,
    };
  }

  if (/\b(stop|halt|pause|turn off|emergency)\b/.test(lower) || /(বন্ধ করো|থামাও|স্টপ|সব বন্ধ)/.test(text)) {
    return {
      interpretedIntent: 'Stop camera & hands-free control',
      actionKind: 'stop_control',
      actionValue: '',
      confidencePct: 91,
      reasoning: 'Stop-control safety command recognized offline.',
      spokenReply: isBn ? 'হ্যান্ডস-ফ্রি কন্ট্রোল বন্ধ করা হচ্ছে।' : 'Stopping hands-free control.',
      source: 'offline',
      timestamp: now,
    };
  }

  if (/\b(fullscreen|full screen)\b/.test(lower) || /(ফুলস্ক্রিন|বড় স্ক্রিন)/.test(text)) {
    return {
      interpretedIntent: 'Toggle fullscreen display',
      actionKind: 'toggle_fullscreen',
      actionValue: '',
      confidencePct: 90,
      reasoning: 'Fullscreen command recognized offline.',
      spokenReply: isBn ? 'ফুলস্ক্রিন মোড পরিবর্তন করা হচ্ছে।' : 'Toggling fullscreen mode.',
      source: 'offline',
      timestamp: now,
    };
  }

  if (/\b(keep screen|wake lock|stay awake)\b/.test(lower) || /(স্ক্রিন অন|জেগে রাখো)/.test(text)) {
    return {
      interpretedIntent: 'Toggle Screen Wake Lock',
      actionKind: 'toggle_wakelock',
      actionValue: '',
      confidencePct: 89,
      reasoning: 'Screen wake lock command recognized offline.',
      spokenReply: isBn ? 'স্ক্রিন ওয়েক লক পরিবর্তন করা হচ্ছে।' : 'Toggling screen wake lock.',
      source: 'offline',
      timestamp: now,
    };
  }

  const navTargets: Array<{ re: RegExp; tab: string; label: string }> = [
    { re: /\b(chat|assistant)\b|চ্যাট|অ্যাসিস্ট্যান্ট|কথা বলব/, tab: 'chat', label: 'AI Assistant' },
    { re: /\b(voice|mic)\b|ভয়েস|মাইক/, tab: 'voice', label: 'Voice Center' },
    { re: /\b(intention|brain|rules)\b|ইন্টেনশন|নিয়ম/, tab: 'intention', label: 'Intention Engine' },
    { re: /\b(dashboard|hub)\b|ড্যাশবোর্ড/, tab: 'dashboard', label: 'Control Dashboard' },
    { re: /\b(vision|camera|track|hand|face|gesture)\b|ক্যামেরা|ট্র্যাক|হাত|মুখ/, tab: 'vision', label: 'Tracking Modules' },
    { re: /\b(automation|bridge|windows|android)\b|ব্রিজ|উইন্ডোজ|অটোমেশন/, tab: 'automation', label: 'Device Bridge' },
    { re: /\b(history)\b|ইতিহাস/, tab: 'history', label: 'History' },
    { re: /\b(settings|preferences)\b|সেটিংস/, tab: 'settings', label: 'Settings' },
    { re: /\b(help|apk)\b|হেল্প|সাহায্য/, tab: 'help', label: 'Help & APK' },
    { re: /\b(home|control)\b|হোম/, tab: 'control', label: 'Home Menu' },
  ];
  for (const nav of navTargets) {
    if (nav.re.test(lower) || nav.re.test(text)) {
      return {
        interpretedIntent: `Open ${nav.label}`,
        actionKind: 'open_tab',
        actionValue: nav.tab,
        confidencePct: 88,
        reasoning: `Offline navigation intent mapped to "${nav.tab}".`,
        spokenReply: isBn ? `${nav.label} খোলা হচ্ছে।` : `Opening ${nav.label}.`,
        source: 'offline',
        timestamp: now,
      };
    }
  }

  return {
    interpretedIntent: 'No built-in device intention matched offline',
    actionKind: 'none',
    actionValue: '',
    confidencePct: 24,
    reasoning:
      'Offline intent engine could not confidently map this natural phrase to a device action. Connect online for Gemini AI intent interpretation or forward as an AI chat prompt.',
    spokenReply: isBn
      ? 'অফলাইনে এই নির্দেশটি নির্দিষ্ট কোনো ডিভাইস অ্যাকশনে মেলেনি। অনলাইনে Gemini দিয়ে চেষ্টা করুন অথবা AI চ্যাটে পাঠান।'
      : 'No offline device action matched with sufficient confidence. Connect online for Gemini interpretation or send to AI chat.',
    source: 'offline',
    timestamp: now,
  };
}
