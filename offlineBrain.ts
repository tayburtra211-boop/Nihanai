import type { SuggestedAction, ThemeMode } from '../types';
import { detectBengali } from './capabilities';

export interface OfflineResult {
  reply: string;
  suggestedAction?: SuggestedAction;
  switchTheme?: ThemeMode;
}

const PHRASE_BOOK: Record<string, string> = {
  hello: 'হ্যালো (Hello)',
  hi: 'হাই (Hi)',
  'thank you': 'ধন্যবাদ (Thank you)',
  thanks: 'ধন্যবাদ (Thanks)',
  'good morning': 'শুভ সকাল (Good morning)',
  'good night': 'শুভ রাত্রি (Good night)',
  'how are you': 'আপনি কেমন আছেন? (How are you?)',
  help: 'সাহায্য (Help)',
  yes: 'হ্যাঁ (Yes)',
  no: 'না (No)',
  sorry: 'দুঃখিত (Sorry)',
  water: 'পানি (Water)',
  food: 'খাবার (Food)',
  time: 'সময় (Time)',
  date: 'তারিখ (Date)',
};

// Safe arithmetic evaluator (no eval / Function constructor)
function evaluateSimpleMath(expr: string): number | null {
  const cleaned = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '');
  if (!/^[0-9+\-*/().]+$/.test(cleaned) || cleaned.length > 64) return null;

  const tokens = cleaned.match(/(\d+(?:\.\d+)?|[+\-*/()])/g);
  if (!tokens) return null;

  let pos = 0;
  const parseExpr = (): number => {
    let val = parseTerm();
    while (pos < tokens.length && (tokens[pos] === '+' || tokens[pos] === '-')) {
      const op = tokens[pos++];
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  };
  const parseTerm = (): number => {
    let val = parseFactor();
    while (pos < tokens.length && (tokens[pos] === '*' || tokens[pos] === '/')) {
      const op = tokens[pos++];
      const rhs = parseFactor();
      if (op === '/') {
        if (rhs === 0) throw new Error('Division by zero');
        val = val / rhs;
      } else {
        val = val * rhs;
      }
    }
    return val;
  };
  const parseFactor = (): number => {
    if (tokens[pos] === '(') {
      pos++;
      const val = parseExpr();
      if (tokens[pos] !== ')') throw new Error('Unmatched parenthesis');
      pos++;
      return val;
    }
    if (tokens[pos] === '-') {
      pos++;
      return -parseFactor();
    }
    const num = Number(tokens[pos++]);
    if (!Number.isFinite(num)) throw new Error('Invalid number');
    return num;
  };

  try {
    const result = parseExpr();
    if (pos !== tokens.length || !Number.isFinite(result)) return null;
    return Math.round(result * 1e6) / 1e6;
  } catch {
    return null;
  }
}

export function runOfflineCommand(
  rawText: string,
  preferredLang: 'auto' | 'bn' | 'en' = 'auto'
): OfflineResult {
  const text = rawText.trim();
  const lower = text.toLowerCase();
  const isBn = preferredLang === 'bn' || (preferredLang === 'auto' && detectBengali(text));

  // Greetings
  if (
    /^(hi|hello|hey|salam|assalamualaikum|good morning|good afternoon|good evening|good night)\b/.test(
      lower
    ) ||
    /(হ্যালো|হাই|সালাম|আসসালামু|শুভ সকাল|শুভ সন্ধ্যা|শুভ রাত্রি|কেমন আছ)/.test(text)
  ) {
    return {
      reply: isBn
        ? 'হ্যালো! আমি **NIHAN AI (অফলাইন মোড)**। ইন্টারনেট ছাড়াই আমি সময়, তারিখ, সহজ হিসাব, টাইমার, অ্যাপ নেভিগেশন এবং সাধারণ প্রশ্নের উত্তর দিতে পারি। আপনি কীভাবে সাহায্য চান?'
        : 'Hello! I am **NIHAN AI (Offline Mode)**. Without internet, I can help with time, date, simple math, timers, app navigation, and quick phrase lookups. How can I help?',
    };
  }

  // Time
  if (
    /\b(time|clock|what time)\b/.test(lower) ||
    /(সময়|কয়টা বাজে|কটা বাজে|এখন সময়)/.test(text)
  ) {
    const now = new Date();
    const formatted = now.toLocaleTimeString(isBn ? 'bn-BD' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    return {
      reply: isBn
        ? `এখন স্থানীয় সময়: **${formatted}**।`
        : `The current local time is **${formatted}**.`,
    };
  }

  // Date / Day
  if (
    /\b(date|today|day is it|calendar)\b/.test(lower) ||
    /(তারিখ|আজকের তারিখ|আজ কি বার|আজ কী বার)/.test(text)
  ) {
    const now = new Date();
    const formatted = now.toLocaleDateString(isBn ? 'bn-BD' : 'en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    return {
      reply: isBn ? `আজকের তারিখ: **${formatted}**।` : `Today is **${formatted}**.`,
    };
  }

  // Simple math
  const mathCandidate = lower
    .replace(/^(calculate|calc|compute|what is|হিসাব করো|হিসাব)\s*/i, '')
    .replace(/\?$/, '');
  const mathResult = evaluateSimpleMath(mathCandidate);
  if (mathResult !== null && /[+\-*/]/.test(mathCandidate)) {
    return {
      reply: isBn
        ? `হিসাবের ফলাফল: **${mathCandidate} = ${mathResult}**`
        : `Calculation result: **${mathCandidate} = ${mathResult}**`,
    };
  }

  // Timer requests (requires explicit user confirmation!)
  const timerMatchEn = lower.match(/(\d+)\s*(min|minute|minutes|sec|second|seconds)\b/);
  const timerMatchBn = text.match(/(\d+)\s*(মিনিট|সেকেন্ড)/);
  if (
    (/\b(timer|alarm|countdown|remind)\b/.test(lower) || /(টাইমার|অ্যালার্ম)/.test(text)) &&
    (timerMatchEn || timerMatchBn)
  ) {
    const qty = Number(timerMatchEn?.[1] || timerMatchBn?.[1] || 1);
    const isSeconds =
      (timerMatchEn && timerMatchEn[2].startsWith('sec')) ||
      (timerMatchBn && timerMatchBn[2] === 'সেকেন্ড');
    const seconds = Math.max(5, Math.min(86400, isSeconds ? qty : qty * 60));
    const label = isSeconds ? `${qty}-second Timer` : `${qty}-minute Timer`;
    return {
      reply: isBn
        ? `অফলাইন মোডে **${label}** সেট করার জন্য প্রস্তুত। শুরু করতে নিচের কনফার্ম বাটনে ট্যাপ করুন।`
        : `Ready to start a **${label}** locally. Tap **Review & confirm** below to start it.`,
      suggestedAction: {
        type: 'timer',
        label: `Start ${label}`,
        description: `Run a ${seconds}-second local countdown timer.`,
        payload: { seconds, title: label },
      },
    };
  }

  // Battery check
  if (/\bbattery\b/.test(lower) || /ব্যাটারি/.test(text)) {
    return {
      reply: isBn
        ? 'ব্যাটারি স্ট্যাটাস দেখতে নিচের বাটনে কনফার্ম করুন (সমর্থিত Chromium ব্রাউজারে কাজ করবে)।'
        : 'Confirm below to read your battery status (supported on Chromium browsers).',
      suggestedAction: {
        type: 'battery',
        label: 'Check Battery Status',
        description: 'Read current battery percentage and charging status.',
      },
    };
  }

  // Screen wake lock
  if (/\b(screen awake|wake lock|keep screen on)\b/.test(lower) || /স্ক্রিন অন/.test(text)) {
    return {
      reply: isBn
        ? 'স্ক্রিন অন রাখার (Wake Lock) জন্য নিচে কনফার্ম করুন।'
        : 'Confirm below to toggle Screen Wake Lock.',
      suggestedAction: {
        type: 'wakelock',
        label: 'Toggle Keep Screen Awake',
        description: 'Prevent the screen from sleeping while this tab is visible.',
      },
    };
  }

  // Theme switch
  if (/\b(light mode|light theme)\b/.test(lower) || /লাইট মোড/.test(text)) {
    return {
      reply: isBn ? 'লাইট মোড চালু করা হয়েছে।' : 'Switched to Light Mode.',
      switchTheme: 'light',
    };
  }
  if (/\b(dark mode|dark theme)\b/.test(lower) || /ডার্ক মোড/.test(text)) {
    return {
      reply: isBn ? 'ডার্ক মোড চালু করা হয়েছে।' : 'Switched to Dark Mode.',
      switchTheme: 'dark',
    };
  }

  // Navigation
  const navMap: Array<{ re: RegExp; tab: string; label: string }> = [
    { re: /\b(open|go to|show)\s+(hands[- ]?free|home|control home)\b|হ্যান্ডস-ফ্রি|হোম/, tab: 'control', label: 'Hands-Free Control' },
    { re: /\b(open|go to|show)\s+(intention|intent|calibration|training|bci|mapping)\b|ইন্টেনশন|ক্যালিব্রেশন|প্রশিক্ষণ/, tab: 'intention', label: 'Intention Engine' },
    { re: /\b(open|go to|show)\s+(dashboard|overview)\b|ড্যাশবোর্ড/, tab: 'dashboard', label: 'NIHAN AI Control Dashboard' },
    { re: /\b(open|go to|show)\s+(voice|mic|microphone|speech)\b|ভয়েস|মাইক/, tab: 'voice', label: 'Smart Voice Control Center' },
    { re: /\b(open|go to|show)\s+(chat|assistant)\b|চ্যাট|অ্যাসিস্ট্যান্ট/, tab: 'chat', label: 'AI Assistant Chat' },
    { re: /\b(open|go to|show)\s+(vision|camera|face|hand|eye|tracking)\b|ক্যামেরা|ট্র্যাকিং/, tab: 'vision', label: 'Human Control Center' },
    { re: /\b(open|go to|show)\s+(history|command center|logs)\b|হিস্ট্রি|ইতিহাস/, tab: 'history', label: 'Command Center' },
    { re: /\b(open|go to|show)\s+(automation|actions|device)\b|অটোমেশন/, tab: 'automation', label: 'Automation & Actions' },
    { re: /\b(open|go to|show)\s+(admin|admin settings|security)\b|অ্যাডমিন/, tab: 'admin', label: 'Admin Settings' },
    { re: /\b(open|go to|show)\s+(settings|preferences)\b|সেটিংস/, tab: 'settings', label: 'Settings' },
    { re: /\b(open|go to|show)\s+(help|apk|guide|install)\b|সাহায্য|হেল্প/, tab: 'help', label: 'Help & APK Guide' },
  ];
  for (const item of navMap) {
    if (item.re.test(lower) || item.re.test(text)) {
      return {
        reply: isBn
          ? `**${item.label}** খুলতে নিচে কনফার্ম করুন।`
          : `Confirm below to open **${item.label}**.`,
        suggestedAction: {
          type: 'navigate',
          label: `Open ${item.label}`,
          description: `Navigate to the ${item.label} screen.`,
          payload: { tab: item.tab },
        },
      };
    }
  }

  // Quick offline dictionary translation
  const translateMatch = lower.match(/^translate\s+(.+?)(?:\s+to\s+bengali|\s+to\s+bangla)?$/);
  if (translateMatch) {
    const phrase = translateMatch[1].trim().replace(/['"]/g, '');
    if (PHRASE_BOOK[phrase]) {
      return {
        reply: isBn
          ? `অফলাইন অনুবাদ: **${phrase}** → **${PHRASE_BOOK[phrase]}**\n\nপূর্ণ ও জটিল অনুবাদের জন্য ইন্টারনেট সংযোগে Gemini Online Mode ব্যবহার করুন।`
          : `Offline phrase lookup: **${phrase}** → **${PHRASE_BOOK[phrase]}**\n\nFor full sentence translation, switch back online to use Gemini AI.`,
      };
    }
  }

  // Help / Capabilities
  if (/\b(help|offline|what can you do|commands)\b/.test(lower) || /(কী করতে পারো|সাহায্য|অফলাইন)/.test(text)) {
    return {
      reply: isBn
        ? '### অফলাইন মোডে আমি যা পারি:\n- **সময় ও তারিখ:** "এখন সময় কত?", "আজকের তারিখ কী?"\n- **হিসাব:** "25 * 4 + 12"\n- **টাইমার:** "5 মিনিট টাইমার"\n- **অ্যাপ নেভিগেশন:** "ক্যামেরা খোলো", "সেটিংস খোলো"\n- **থিম পরিবর্তন:** "লাইট মোড" / "ডার্ক মোড"\n\n*ইন্টারনেট প্রয়োজন:* Gemini চ্যাট, বিস্তারিত লেখা, জটিল অনুবাদ এবং কোডিং।'
        : '### Available in Offline Mode:\n- **Time & Date:** "What time is it?", "Today\'s date"\n- **Simple Math:** "25 * 4 + 12"\n- **Timers:** "Set a 5 minute timer"\n- **Navigation:** "Open camera", "Open settings", "Open help"\n- **Theme:** "Light mode" / "Dark mode"\n- **Quick Phrases:** "translate thank you to bengali"\n\n*Requires Internet:* Full Gemini AI chat, long-form writing, coding, and sentence translation.',
    };
  }

  // Fallback honest message explaining online requirement
  return {
    reply: isBn
      ? 'আপনি বর্তমানে **অফলাইন মোডে** আছেন। পূর্ণাঙ্গ AI উত্তর, লেখালেখি বা অনুবাদের জন্য ইন্টারনেট সংযোগ ও **Gemini Online Mode** প্রয়োজন।\n\nএখন আপনি স্থানীয় কমান্ড ব্যবহার করতে পারেন — যেমন: **"এখন সময় কত?"**, **"আজকের তারিখ"**, **"120 / 4"**, **"5 মিনিট টাইমার"**, বা **"হেল্প"**।'
      : 'You are currently using **Offline Mode**. Full Gemini AI answers, writing, coding, and complex translation require an internet connection.\n\nTry local offline commands instead — e.g., **"What time is it?"**, **"Today\'s date"**, **"120 / 4"**, **"Set a 5 minute timer"**, **"Light mode"**, or **"Help"**.',
  };
}
