import type { AppTab } from '../types';

export type UnifiedInputSource = 'voice' | 'eye' | 'hand' | 'face' | 'head' | 'ai_intent' | 'manual';

export const TAB_ORDER: AppTab[] = [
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

export function stepTabDirection(current: AppTab, direction: 'prev' | 'next'): AppTab {
  const idx = TAB_ORDER.indexOf(current);
  if (idx === -1) return 'control';
  if (direction === 'next') {
    return TAB_ORDER[(idx + 1) % TAB_ORDER.length];
  }
  return TAB_ORDER[(idx - 1 + TAB_ORDER.length) % TAB_ORDER.length];
}

/**
 * Determines whether a voice/text utterance should be evaluated by the multimodal
 * AI Intention Control engine before falling back to general conversational Q&A.
 */
export function shouldRouteToMultimodalIntent(
  transcript: string,
  hoveredTarget?: string | null
): boolean {
  const trimmed = transcript.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();

  // Explicit or indirect device/UI control patterns in English & Bengali
  const controlPattern =
    /\b(click|tap|select|press|open this|choose this|confirm|scroll|move down|move up|page down|page up|next tab|previous tab|prev tab|go back|back|forward|home|home menu|recenter|calibrate|stop|halt|pause|turn off|emergency|dark mode|light mode|bright|dim|fullscreen|full screen|wake lock|keep screen|open chat|open voice|open dashboard|open vision|open settings|open intention|open automation|open history|open help)\b/i;

  const bnControlPattern =
    /(এটা খোলো|এখানে ক্লিক|ক্লিক|সিলেক্ট|নিশ্চিত|কনফার্ম|নিচে নাম|নিচে স্ক্রল|উপরে উঠ|উপরে স্ক্রল|আগের পেজ|পিছনে যাও|পরের পেজ|সামনে যাও|হোম মেনু|হোমে যাও|হোম|ক্যালিব্রেট|রিসেন্টার|বন্ধ করো|থামাও|স্টপ|ডার্ক মোড|লাইট মোড|আলো কমাও|ফুলস্ক্রিন|স্ক্রিন অন|চ্যাট খোলো|ভয়েস খোলো|সেটিংস খোলো|ড্যাশবোর্ড খোলো)/;

  if (controlPattern.test(lower) || bnControlPattern.test(trimmed)) {
    return true;
  }

  // Contextual deictic phrases when the user is looking/pointing at a target
  if (hoveredTarget && /\b(this|that|it|open|do it|run)\b/i.test(lower)) {
    return true;
  }
  if (hoveredTarget && /(এটা|ওটা|খোলো|চালাও)/.test(trimmed)) {
    return true;
  }

  return false;
}

export interface ArbitratedCommandRecord {
  actionKey: string;
  source: UnifiedInputSource;
  at: number;
}

/**
 * Coordinates simultaneous signals from Voice, Eye, Hand, Face, Head, and AI Intent
 * so the system:
 * 1) Always prioritizes Emergency Stop / Pause above cooldown locks,
 * 2) Prevents duplicate firing across modalities (e.g. blink + fist click within 450ms),
 * 3) Prevents rapid conflicting navigation steps (e.g. swipe left + head tilt right).
 */
export class UnifiedCommandArbiter {
  private emergencyStopUntil = 0;
  private lastActionMap = new Map<string, number>();
  private lastNavAt = 0;
  private lastClickAt = 0;
  private lastScrollAt = 0;
  private recentHistory: ArbitratedCommandRecord[] = [];

  triggerEmergencyStop(holdWindowMs = 1800): void {
    const now = Date.now();
    this.emergencyStopUntil = now + holdWindowMs;
    this.record('emergency_stop', 'manual', now);
  }

  clearEmergencyStop(): void {
    this.emergencyStopUntil = 0;
  }

  isEmergencyStopped(): boolean {
    return Date.now() < this.emergencyStopUntil;
  }

  tryAcquire(
    actionKey: string,
    source: UnifiedInputSource,
    cooldownMs = 700
  ): { allowed: boolean; reason?: string } {
    const now = Date.now();

    // Emergency Stop / Pause always executes immediately unless it's a duplicate from same burst
    if (actionKey === 'stop_control' || actionKey === 'pause_stop' || actionKey === 'emergency_stop') {
      const prev = this.lastActionMap.get('stop_control') || 0;
      if (now - prev < 500 && source !== 'manual') {
        return { allowed: false, reason: 'Stop already executed moments ago.' };
      }
      this.lastActionMap.set('stop_control', now);
      this.record(actionKey, source, now);
      return { allowed: true };
    }

    if (now < this.emergencyStopUntil && source !== 'manual') {
      return { allowed: false, reason: 'Ignored during emergency stop cooldown.' };
    }

    // Group conflict guard for clicks (eye blink + dwell + closed fist + voice)
    if (actionKey === 'gaze_click' || actionKey === 'select_click' || actionKey === 'confirm_action') {
      if (now - this.lastClickAt < 450) {
        return { allowed: false, reason: 'Prevented duplicate click across modalities.' };
      }
      this.lastClickAt = now;
    }

    // Group conflict guard for tab navigation (swipe left/right + head tilt roll + voice)
    if (
      actionKey === 'prev_tab' ||
      actionKey === 'next_tab' ||
      actionKey === 'nav_backward' ||
      actionKey === 'nav_forward' ||
      actionKey === 'go_home'
    ) {
      if (now - this.lastNavAt < 650) {
        return { allowed: false, reason: 'Prevented conflicting rapid navigation.' };
      }
      this.lastNavAt = now;
    }

    // Smooth continuous scroll throttle
    if (actionKey === 'scroll_up' || actionKey === 'scroll_down' || actionKey === 'scroll_two_fingers') {
      if (now - this.lastScrollAt < Math.min(cooldownMs, 260)) {
        return { allowed: false, reason: 'Scroll throttle active.' };
      }
      this.lastScrollAt = now;
    }

    const lastSame = this.lastActionMap.get(actionKey) || 0;
    if (now - lastSame < cooldownMs) {
      return { allowed: false, reason: `Cooldown active for ${actionKey}.` };
    }

    this.lastActionMap.set(actionKey, now);
    this.record(actionKey, source, now);
    return { allowed: true };
  }

  getRecentHistory(): ArbitratedCommandRecord[] {
    return [...this.recentHistory];
  }

  private record(actionKey: string, source: UnifiedInputSource, at: number): void {
    this.recentHistory.unshift({ actionKey, source, at });
    if (this.recentHistory.length > 20) {
      this.recentHistory.length = 20;
    }
  }
}
