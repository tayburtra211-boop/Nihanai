import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = 'gemini-helium';

// ── Secure Admin Auth & Runtime Policy State ─────────────────────────────────
type ThinkingLevel = 'minimal' | 'low' | 'medium';

interface AdminRuntimeConfig {
  geminiEnabled: boolean;
  allowActionIntent: boolean;
  maxMessageLength: number;
  thinkingLevel: ThinkingLevel;
}

const adminConfig: AdminRuntimeConfig = {
  geminiEnabled: true,
  allowActionIntent: true,
  maxMessageLength: 6000,
  thinkingLevel: 'low',
};

const runtimeStats = {
  startedAt: new Date().toISOString(),
  chatRequests: 0,
  chatErrors: 0,
  intentChecks: 0,
};

let claimedPasscodeSalt: string | null = null;
let claimedPasscodeHash: Buffer | null = null;

const adminSessions = new Map<string, { expiresAt: number }>();
const ADMIN_SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_WINDOW_MS = 60 * 1000;

function getEnvAdminPasscode(): string {
  return process.env.ADMIN_PASSCODE?.trim() || '';
}

function hashPasscode(passcode: string, saltHex: string): Buffer {
  return crypto.scryptSync(passcode, saltHex, 64);
}

function verifyPasscodeConstantTime(candidate: string, expectedPlainOrHash: { plain?: string; salt?: string; hash?: Buffer }): boolean {
  if (expectedPlainOrHash.plain !== undefined) {
    const a = crypto.createHash('sha256').update(candidate).digest();
    const b = crypto.createHash('sha256').update(expectedPlainOrHash.plain).digest();
    return crypto.timingSafeEqual(a, b);
  }
  if (expectedPlainOrHash.salt && expectedPlainOrHash.hash) {
    const derived = hashPasscode(candidate, expectedPlainOrHash.salt);
    if (derived.length !== expectedPlainOrHash.hash.length) return false;
    return crypto.timingSafeEqual(derived, expectedPlainOrHash.hash);
  }
  return false;
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

function checkLoginRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) return { allowed: true, retryAfterSec: 0 };
  if (entry.count >= MAX_LOGIN_ATTEMPTS) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
  }
  return { allowed: true, retryAfterSec: 0 };
}

function recordFailedLogin(ip: string): void {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearLoginAttempts(ip: string): void {
  loginAttempts.delete(ip);
}

function issueAdminSession(): { token: string; expiresAt: string } {
  const now = Date.now();
  for (const [key, sess] of adminSessions.entries()) {
    if (sess.expiresAt <= now) adminSessions.delete(key);
  }
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = now + ADMIN_SESSION_TTL_MS;
  adminSessions.set(token, { expiresAt });
  return { token, expiresAt: new Date(expiresAt).toISOString() };
}

function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (typeof auth !== 'string' || !auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  return token || null;
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Admin sign-in required.' });
    return;
  }
  const session = adminSessions.get(token);
  if (!session || session.expiresAt <= Date.now()) {
    if (session) adminSessions.delete(token);
    res.status(401).json({ error: 'Admin session expired. Please sign in again.' });
    return;
  }
  next();
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function buildSystemInstruction(language: string): string {
  const langRule =
    language === 'bn'
      ? 'Always respond in clear, natural Bengali (বাংলা) using Bengali script unless the user explicitly requests English or technical code identifiers.'
      : language === 'en'
      ? 'Always respond in clear, concise English unless the user explicitly requests Bengali.'
      : 'Detect the user message language automatically. If the user writes in Bengali (বাংলা) or Banglish, reply in natural Bengali (বাংলা). If the user writes in English, reply in English.';

  return [
    'You are NIHAN AI, a calm, capable, bilingual (Bengali & English) personal AI assistant inside the NIHAN AI – AI Human Control System web application.',
    langRule,
    'Be direct, helpful, well-structured, and concise so replies sound natural when spoken aloud via text-to-speech.',
    'When referring to app capabilities, be strictly honest about browser limitations: you run in a web browser (such as Android Chrome or desktop Chrome). You cannot silently toggle OS Wi-Fi/Bluetooth/flashlight, read SMS/call logs, or control external native apps without user action.',
    'When the user asks to perform a supported browser action (like showing a notification, copying text, starting a timer, keeping the screen awake, vibrating the phone, entering fullscreen, checking battery status, sharing text, opening a URL, or switching app tabs like Vision/History/Automation/Settings), explain briefly that they can confirm it using the action suggestion button below your reply.',
    'Avoid unnecessary jargon, emojis, or robotic status prefixes.',
  ].join('\n');
}

interface IncomingHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

interface SuggestedAction {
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
    | 'download_notes';
  label: string;
  description: string;
  payload?: Record<string, string | number | boolean>;
}

function formatErrorResponse(err: unknown): { status: number; message: string; code?: string } {
  const rawMessage =
    err instanceof Error ? err.message : typeof err === 'string' ? err : 'Unexpected server error.';
  const lower = rawMessage.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('invalid api key') || lower.includes('api key not valid')) {
    return {
      status: 400,
      code: 'API_KEY_INVALID',
      message: 'The configured Gemini API key appears invalid. Please verify it in Settings > Secrets.',
    };
  }
  if (lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      code: 'PERMISSION_DENIED',
      message: 'Access to the Gemini API was denied. Please check your key in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      message: 'Gemini API rate limit or quota exceeded. Please wait a moment or check your API plan in Settings > Secrets.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: 'The requested Gemini model was not found. Please contact the app administrator.',
    };
  }
  if (lower.includes('fetch failed') || lower.includes('econnreset') || lower.includes('etimedout')) {
    return {
      status: 503,
      code: 'NETWORK_ERROR',
      message: 'Could not reach the Gemini service due to a network error. Please retry.',
    };
  }
  return {
    status: 500,
    code: 'GEMINI_ERROR',
    message: rawMessage.slice(0, 320),
  };
}

function sanitizeHistory(raw: unknown): IncomingHistoryItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(-16)
    .filter(
      (item): item is IncomingHistoryItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        (item.role === 'user' || item.role === 'assistant') &&
        typeof item.content === 'string' &&
        item.content.trim().length > 0
    )
    .map((item) => ({
      role: item.role,
      content: item.content.trim().slice(0, 4000),
    }));
}

function buildConversationInput(history: IncomingHistoryItem[], message: string) {
  if (history.length === 0) {
    return message;
  }
  const steps = history.map((turn) =>
    turn.role === 'user'
      ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: turn.content }] }
      : { type: 'model_output' as const, content: [{ type: 'text' as const, text: turn.content }] }
  );
  steps.push({ type: 'user_input' as const, content: [{ type: 'text' as const, text: message }] });
  return steps;
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      const isTransient =
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('unavailable') ||
        msg.includes('timeout') ||
        msg.includes('econnreset');
      if (!isTransient || attempt === maxAttempts) break;
      await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
    }
  }
  throw lastError;
}

const app = express();
app.use(express.json({ limit: '1mb' }));

// Serve exact installed MediaPipe WASM files locally for reliable version matching
const mediapipeWasmDir = path.resolve(__dirname, 'node_modules/@mediapipe/tasks-vision/wasm');
if (fs.existsSync(mediapipeWasmDir)) {
  app.use('/mediapipe-wasm', express.static(mediapipeWasmDir));
}

// Health and capability endpoint (never exposes secrets)
app.get('/api/health', (_req: Request, res: Response) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const geminiConfigured = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
  res.json({
    ok: true,
    geminiConfigured,
    geminiEnabled: adminConfig.geminiEnabled,
    allowActionIntent: adminConfig.allowActionIntent,
    maxMessageLength: adminConfig.maxMessageLength,
    thinkingLevel: adminConfig.thinkingLevel,
    model: GEMINI_MODEL,
    timestamp: new Date().toISOString(),
  });
});

// ── Admin Settings Endpoints (Server-Side Auth Only) ─────────────────────────
app.get('/api/admin/status', (_req: Request, res: Response) => {
  const envConfigured = Boolean(getEnvAdminPasscode());
  res.json({
    envConfigured,
    claimed: Boolean(claimedPasscodeHash),
    setupRequired: !envConfigured && !claimedPasscodeHash,
  });
});

// One-time bootstrap setup when ADMIN_PASSCODE env var is unset and no hash exists yet
app.post('/api/admin/setup', (req: Request, res: Response) => {
  if (getEnvAdminPasscode()) {
    res.status(403).json({
      error: 'Admin passcode is managed via server environment (ADMIN_PASSCODE). Sign in instead.',
    });
    return;
  }
  if (claimedPasscodeHash) {
    res.status(403).json({
      error: 'Admin passcode has already been claimed. Sign in instead.',
    });
    return;
  }

  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
  if (passcode.length < 6 || passcode.length > 128) {
    res.status(400).json({ error: 'Choose an admin passcode between 6 and 128 characters.' });
    return;
  }

  const salt = crypto.randomBytes(16).toString('hex');
  claimedPasscodeSalt = salt;
  claimedPasscodeHash = hashPasscode(passcode, salt);

  const session = issueAdminSession();
  res.status(201).json({
    ...session,
    persistedViaEnv: false,
  });
});

app.post('/api/admin/login', (req: Request, res: Response) => {
  const ip = getClientIp(req);
  const limit = checkLoginRateLimit(ip);
  if (!limit.allowed) {
    res.status(429).json({
      error: `Too many failed attempts. Try again in ${limit.retryAfterSec}s.`,
      retryAfterSec: limit.retryAfterSec,
    });
    return;
  }

  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
  if (!passcode) {
    res.status(400).json({ error: 'Enter the admin passcode.' });
    return;
  }

  const envPasscode = getEnvAdminPasscode();
  let valid = false;
  if (envPasscode) {
    // Configured process.env ADMIN_PASSCODE always overrides any claimed fallback hash
    valid = verifyPasscodeConstantTime(passcode, { plain: envPasscode });
  } else if (claimedPasscodeSalt && claimedPasscodeHash) {
    valid = verifyPasscodeConstantTime(passcode, {
      salt: claimedPasscodeSalt,
      hash: claimedPasscodeHash,
    });
  } else {
    res.status(400).json({
      error: 'No admin passcode configured yet. Complete first-run setup or set ADMIN_PASSCODE in Secrets.',
    });
    return;
  }

  if (!valid) {
    recordFailedLogin(ip);
    res.status(401).json({ error: 'Invalid admin passcode.' });
    return;
  }

  clearLoginAttempts(ip);
  const session = issueAdminSession();
  res.json({
    ...session,
    persistedViaEnv: Boolean(envPasscode),
  });
});

app.post('/api/admin/logout', (req: Request, res: Response) => {
  const token = extractBearerToken(req);
  if (token) adminSessions.delete(token);
  res.json({ ok: true });
});

app.get('/api/admin/overview', requireAdminAuth, (_req: Request, res: Response) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const geminiConfigured = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
  res.json({
    config: { ...adminConfig },
    server: {
      model: GEMINI_MODEL,
      geminiConfigured,
      envAdminConfigured: Boolean(getEnvAdminPasscode()),
      startedAt: runtimeStats.startedAt,
      uptimeSeconds: Math.floor(process.uptime()),
      activeAdminSessions: adminSessions.size,
      chatRequests: runtimeStats.chatRequests,
      chatErrors: runtimeStats.chatErrors,
      intentChecks: runtimeStats.intentChecks,
    },
  });
});

app.patch('/api/admin/config', requireAdminAuth, (req: Request, res: Response) => {
  const body = req.body || {};

  if (typeof body.geminiEnabled === 'boolean') {
    adminConfig.geminiEnabled = body.geminiEnabled;
  }
  if (typeof body.allowActionIntent === 'boolean') {
    adminConfig.allowActionIntent = body.allowActionIntent;
  }
  if (typeof body.maxMessageLength === 'number' && Number.isFinite(body.maxMessageLength)) {
    adminConfig.maxMessageLength = Math.max(500, Math.min(6000, Math.round(body.maxMessageLength)));
  }
  if (body.thinkingLevel === 'minimal' || body.thinkingLevel === 'low' || body.thinkingLevel === 'medium') {
    adminConfig.thinkingLevel = body.thinkingLevel;
  }

  res.json({ ok: true, config: { ...adminConfig } });
});

// Streaming SSE chat endpoint using @google/genai Interactions API
app.post('/api/chat/stream', async (req: Request, res: Response) => {
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  const language =
    req.body?.language === 'bn' || req.body?.language === 'en' ? req.body.language : 'auto';
  const history = sanitizeHistory(req.body?.history);

  if (!message) {
    res.status(400).json({ error: 'Message cannot be empty.' });
    return;
  }
  if (message.length > adminConfig.maxMessageLength) {
    res.status(400).json({
      error: `Message is too long (maximum ${adminConfig.maxMessageLength.toLocaleString()} characters).`,
    });
    return;
  }
  if (!adminConfig.geminiEnabled) {
    res.status(503).json({
      code: 'ADMIN_DISABLED',
      error: 'Gemini online chat is temporarily paused by Admin Settings. Use Offline Mode or re-enable it in Admin Settings.',
    });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      code: 'MISSING_API_KEY',
      error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }

  runtimeStats.chatRequests += 1;

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  let clientClosed = false;
  req.on('close', () => {
    clientClosed = true;
  });

  const sendEvent = (event: string, data: unknown) => {
    if (!clientClosed && !res.writableEnded) {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    }
  };

  try {
    const stream = await withRetry(() =>
      ai.interactions.create({
        model: GEMINI_MODEL,
        input: buildConversationInput(history, message),
        system_instruction: buildSystemInstruction(language),
        generation_config: {
          thinking_level: adminConfig.thinkingLevel,
        },
        stream: true,
        store: false,
      })
    );

    let fullText = '';
    for await (const event of stream) {
      if (clientClosed) break;
      if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
        fullText += event.delta.text;
        sendEvent('delta', { text: event.delta.text });
      }
    }

    if (!clientClosed) {
      if (!fullText.trim()) {
        sendEvent('error', {
          code: 'EMPTY_RESPONSE',
          message: 'Gemini returned an empty response. Please try again.',
        });
      } else {
        sendEvent('done', { text: fullText });
      }
    }
  } catch (err) {
    runtimeStats.chatErrors += 1;
    console.error('[NIHAN AI] /api/chat/stream error:', err);
    const formatted = formatErrorResponse(err);
    sendEvent('error', { code: formatted.code, message: formatted.message });
  } finally {
    if (!res.writableEnded) {
      res.end();
    }
  }
});

// Non-streaming fallback endpoint
app.post('/api/chat', async (req: Request, res: Response) => {
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  const language =
    req.body?.language === 'bn' || req.body?.language === 'en' ? req.body.language : 'auto';
  const history = sanitizeHistory(req.body?.history);

  if (!message) {
    res.status(400).json({ error: 'Message cannot be empty.' });
    return;
  }
  if (message.length > adminConfig.maxMessageLength) {
    res.status(400).json({
      error: `Message is too long (maximum ${adminConfig.maxMessageLength.toLocaleString()} characters).`,
    });
    return;
  }
  if (!adminConfig.geminiEnabled) {
    res.status(503).json({
      code: 'ADMIN_DISABLED',
      error: 'Gemini online chat is temporarily paused by Admin Settings.',
    });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      code: 'MISSING_API_KEY',
      error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }

  runtimeStats.chatRequests += 1;

  try {
    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: GEMINI_MODEL,
        input: buildConversationInput(history, message),
        system_instruction: buildSystemInstruction(language),
        generation_config: {
          thinking_level: adminConfig.thinkingLevel,
        },
        store: false,
      })
    );
    res.json({
      text: interaction.output_text?.trim() || '',
      model: GEMINI_MODEL,
    });
  } catch (err) {
    runtimeStats.chatErrors += 1;
    console.error('[NIHAN AI] /api/chat error:', err);
    const formatted = formatErrorResponse(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

// Structured intent detection for user-confirmed device actions
app.post('/api/action-intent', async (req: Request, res: Response) => {
  if (!adminConfig.geminiEnabled || !adminConfig.allowActionIntent) {
    res.json({ action: null });
    return;
  }
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (!message || message.length > 2000) {
    res.json({ action: null });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.json({ action: null });
    return;
  }

  runtimeStats.intentChecks += 1;

  try {
    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      input: `Analyze this user command (may be English or Bengali) and determine if it explicitly requests a browser-safe action. If not, return {"hasAction": false}.\n\nUser message: "${message}"`,
      system_instruction:
        'You classify whether a user wants to trigger one of these browser-safe actions requiring explicit confirmation: "notify" (show notification with payload.title/body), "timer" (countdown timer with payload.seconds), "vibrate" (vibrate phone), "wakelock" (keep screen awake), "fullscreen" (toggle fullscreen), "battery" (check battery level), "share" (share text with payload.text), "copy" (copy text with payload.text), "open_url" (only valid https:// URL explicitly requested in payload.url), "navigate" (switch app tab: payload.tab must be one of "control", "dashboard", "chat", "voice", "history", "vision", "automation", "settings", "admin", "help"), or "download_notes" (export conversation notes). Only set hasAction=true when the user clearly asks to perform one of these actions.',
      generation_config: {
        thinking_level: 'minimal',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            hasAction: { type: 'boolean' },
            type: {
              type: 'string',
              enum: [
                'notify',
                'copy',
                'timer',
                'vibrate',
                'wakelock',
                'fullscreen',
                'battery',
                'share',
                'open_url',
                'navigate',
                'download_notes',
              ],
            },
            label: { type: 'string' },
            description: { type: 'string' },
            title: { type: 'string' },
            body: { type: 'string' },
            text: { type: 'string' },
            seconds: { type: 'number' },
            url: { type: 'string' },
            tab: { type: 'string' },
          },
          required: ['hasAction'],
        },
      },
      store: false,
    });

    const rawJson = interaction.output_text?.trim();
    if (!rawJson) {
      res.json({ action: null });
      return;
    }

    const parsed = JSON.parse(rawJson) as {
      hasAction?: boolean;
      type?: SuggestedAction['type'];
      label?: string;
      description?: string;
      title?: string;
      body?: string;
      text?: string;
      seconds?: number;
      url?: string;
      tab?: string;
    };

    if (!parsed.hasAction || !parsed.type) {
      res.json({ action: null });
      return;
    }

    // Validate URL strictly for safety
    if (parsed.type === 'open_url') {
      const candidate = parsed.url?.trim() || '';
      if (!/^https:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(candidate)) {
        res.json({ action: null });
        return;
      }
    }

    const validTabs = ['control', 'dashboard', 'chat', 'voice', 'history', 'vision', 'automation', 'settings', 'admin', 'help'];
    if (parsed.type === 'navigate' && (!parsed.tab || !validTabs.includes(parsed.tab))) {
      res.json({ action: null });
      return;
    }

    const payload: Record<string, string | number | boolean> = {};
    if (parsed.title) payload.title = parsed.title.slice(0, 120);
    if (parsed.body) payload.body = parsed.body.slice(0, 300);
    if (parsed.text) payload.text = parsed.text.slice(0, 1000);
    if (typeof parsed.seconds === 'number' && parsed.seconds > 0 && parsed.seconds <= 86400) {
      payload.seconds = Math.round(parsed.seconds);
    }
    if (parsed.url) payload.url = parsed.url.slice(0, 500);
    if (parsed.tab) payload.tab = parsed.tab;

    const action: SuggestedAction = {
      type: parsed.type,
      label: (parsed.label || 'Confirm action').slice(0, 60),
      description: (parsed.description || 'Review and confirm before running this browser action.').slice(0, 200),
      payload,
    };

    res.json({ action });
  } catch (err) {
    console.warn('[NIHAN AI] /api/action-intent skipped:', err instanceof Error ? err.message : err);
    res.json({ action: null });
  }
});

// Multimodal AI Human Intention Interpretation endpoint (Gemini Interactions API)
app.post('/api/intention-interpret', async (req: Request, res: Response) => {
  if (!adminConfig.geminiEnabled) {
    res.status(503).json({
      code: 'ADMIN_DISABLED',
      error: 'Gemini online interpretation is paused by Admin Settings. Offline local rules remain active.',
    });
    return;
  }

  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  const language =
    req.body?.language === 'bn' || req.body?.language === 'en' ? req.body.language : 'auto';
  const context = req.body?.multimodalContext && typeof req.body.multimodalContext === 'object'
    ? req.body.multimodalContext
    : {};
  const customRules = Array.isArray(req.body?.customRules)
    ? req.body.customRules.slice(0, 20)
    : [];
  const recentHistory = Array.isArray(req.body?.recentHistory)
    ? req.body.recentHistory
        .slice(-6)
        .filter(
          (item: unknown): item is { role?: string; text?: string } =>
            Boolean(item) && typeof item === 'object'
        )
        .map((item: { role?: string; text?: string }) => ({
          role: typeof item.role === 'string' ? item.role.slice(0, 20) : 'user',
          text: typeof item.text === 'string' ? item.text.slice(0, 240) : '',
        }))
        .filter((item: { text: string }) => item.text.length > 0)
    : [];

  if (!text && !context.handGesture && !context.hoveredTarget) {
    res.status(400).json({ error: 'Provide a command or active multimodal context.' });
    return;
  }
  if (text.length > adminConfig.maxMessageLength) {
    res.status(400).json({
      error: `Input is too long (maximum ${adminConfig.maxMessageLength.toLocaleString()} characters).`,
    });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      code: 'MISSING_API_KEY',
      error: 'Gemini API key is not configured.',
    });
    return;
  }

  runtimeStats.intentChecks += 1;

  const validActionKinds = [
    'gaze_click',
    'scroll_down',
    'scroll_up',
    'recenter_cursor',
    'open_tab',
    'go_home',
    'prev_tab',
    'next_tab',
    'set_theme',
    'stop_control',
    'toggle_fullscreen',
    'toggle_wakelock',
    'notify',
    'speak_phrase',
    'run_ai_prompt',
    'os_home',
    'os_back',
    'os_recents',
    'os_scroll_down',
    'os_scroll_up',
    'os_click',
    'os_type_text',
    'os_switch_window',
    'none',
  ] as const;

  const validTabs = [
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

  const langGuide =
    language === 'bn'
      ? 'Respond in Bengali (বাংলা) for spokenReply and clear concise English/Bengali for interpretedIntent/reasoning.'
      : language === 'en'
      ? 'Respond in concise English for spokenReply, interpretedIntent, and reasoning.'
      : 'Match the user language (Bengali if input is Bengali/Banglish, otherwise English) for spokenReply.';

  try {
    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: GEMINI_MODEL,
        input: JSON.stringify({
          voiceOrTextInput: text,
          recentConversationContext: recentHistory,
          liveMultimodalSignals: context,
          userConfiguredRules: customRules,
        }),
        system_instruction: [
          'You are the NIHAN AI Human Intention Recognition Interpreter.',
          'Combine the user voice/text command (English or Bengali, including indirect requests and contextual follow-ups referencing recentConversationContext) with live camera signals (eye gaze direction, blinks, head tilt/yaw/pitch/rollDeg, hand gesture, custom hand pose, and currently hovered UI element) to infer what hands-free action they intend.',
          langGuide,
          'Supported actionKind values:',
          '- gaze_click: click the hovered UI target or current cursor position (great for deictic phrases like "open this", "click", "এটা খোলো", "do that again")',
          '- scroll_down / scroll_up: scroll current page (optional numeric pixels in actionValue like "360")',
          '- recenter_cursor: recenter/calibrate gaze, head & hand cursor',
          '- open_tab: navigate inside app; actionValue MUST be one of: control, intention, dashboard, chat, voice, history, vision, automation, settings, admin, help',
          '- go_home: return to the Home Control Menu',
          '- prev_tab / next_tab: step backward or forward through tabs',
          '- set_theme: change UI theme; actionValue MUST be "dark" or "light" (great for indirect hints like "too bright" or "আলো কমাও")',
          '- stop_control: stop camera & voice control immediately',
          '- toggle_fullscreen: toggle fullscreen mode',
          '- toggle_wakelock: toggle keep screen awake',
          '- notify: show browser notification (actionValue = message)',
          '- speak_phrase: speak a short reply aloud (actionValue = phrase)',
          '- run_ai_prompt: if user asks a general knowledge question rather than a control action (actionValue = prompt)',
          '- os_home / os_back / os_recents / os_scroll_down / os_scroll_up / os_click / os_type_text / os_switch_window: explicit OS-level Android/Windows bridge actions when explicitly requested',
          '- none: if ambiguous, impossible in browser without device bridge, or unsafe',
          'Return an honest confidencePct (0-100) reflecting how certain the intent is. Never fabricate OS execution without the authorized bridge.',
        ].join('\n'),
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              interpretedIntent: { type: 'string' },
              actionKind: { type: 'string', enum: [...validActionKinds] },
              actionValue: { type: 'string' },
              confidencePct: { type: 'number' },
              reasoning: { type: 'string' },
              spokenReply: { type: 'string' },
            },
            required: ['interpretedIntent', 'actionKind', 'confidencePct', 'reasoning', 'spokenReply'],
          },
        },
        store: false,
      })
    );

    const raw = interaction.output_text?.trim();
    if (!raw) throw new Error('Empty AI interpretation response.');

    const parsed = JSON.parse(raw) as {
      interpretedIntent?: string;
      actionKind?: string;
      actionValue?: string;
      confidencePct?: number;
      reasoning?: string;
      spokenReply?: string;
    };

    let actionKind = validActionKinds.includes(parsed.actionKind as (typeof validActionKinds)[number])
      ? (parsed.actionKind as (typeof validActionKinds)[number])
      : 'none';
    let actionValue = typeof parsed.actionValue === 'string' ? parsed.actionValue.trim().slice(0, 500) : '';

    if (actionKind === 'open_tab' && !validTabs.includes(actionValue)) {
      actionKind = 'none';
      actionValue = '';
    }
    if (actionKind === 'set_theme' && actionValue !== 'dark' && actionValue !== 'light') {
      actionValue = 'dark';
    }

    const confidencePct = Math.max(
      0,
      Math.min(100, Math.round(typeof parsed.confidencePct === 'number' ? parsed.confidencePct : 50))
    );

    res.json({
      interpretedIntent: (parsed.interpretedIntent || 'Interpreted command').slice(0, 140),
      actionKind,
      actionValue,
      confidencePct,
      reasoning: (parsed.reasoning || '').slice(0, 320),
      spokenReply: (parsed.spokenReply || parsed.interpretedIntent || '').slice(0, 320),
      source: 'gemini',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[NIHAN AI] /api/intention-interpret error:', err);
    const formatted = formatErrorResponse(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

async function startServer() {
  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
      plugins: [
        {
          name: 'disable-vite-client-hmr-ws',
          transform(code, id) {
            if (id.includes('vite/dist/client/client.mjs') || id.includes('/@vite/client')) {
              return code.replace(
                /const transport = normalizeModuleRunnerTransport\(\(\(\) => \{[\s\S]*?\}\)\(\)\);/,
                `const transport = normalizeModuleRunnerTransport({
  async connect() {},
  async disconnect() {},
  async send() {},
  async invoke() { return undefined; }
});`
              );
            }
          },
        },
      ],
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (req: Request, res: Response) => {
        if (req.path.startsWith('/api/')) {
          res.status(404).json({ error: 'API route not found.' });
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NIHAN AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NIHAN AI server:', err);
  process.exit(1);
});
