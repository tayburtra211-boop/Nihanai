import type {
  DeviceCommand,
  DeviceCommandAction,
  DeviceCommandSource,
  WindowsAgentPermissions,
  WindowsWindowInfo,
} from '../types';

export const DEFAULT_WINDOWS_AGENT_URL = 'http://127.0.0.1:47621';

interface CapacitorNihanBridgePlugin {
  getStatus: () => Promise<{
    platform?: string;
    available?: boolean;
    serviceEnabled?: boolean;
    serviceConnected?: boolean;
    overlayGranted?: boolean;
    foregroundPackage?: string;
  }>;
  openAccessibilitySettings: () => Promise<void>;
  openOverlaySettings: () => Promise<void>;
  executeCommand: (args: Record<string, unknown>) => Promise<{
    ok?: boolean;
    action?: string;
    foregroundPackage?: string;
  }>;
}

export function getCapacitorDeviceBridge(): CapacitorNihanBridgePlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as {
    Capacitor?: { Plugins?: { NihanDeviceBridge?: CapacitorNihanBridgePlugin } };
  }).Capacitor;
  return cap?.Plugins?.NihanDeviceBridge || null;
}

/**
 * Only allow loopback addresses for the local Windows Desktop Agent so
 * pairing tokens are never sent to external hosts.
 */
export function isValidLoopbackAgentUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return (
      parsed.protocol === 'http:' &&
      (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost')
    );
  } catch {
    return false;
  }
}

export function isSensitiveDeviceCommand(action: DeviceCommandAction): boolean {
  return (
    action === 'os_click' ||
    action === 'os_type_text' ||
    action === 'os_key_press' ||
    action === 'os_switch_window' ||
    action === 'os_open_app'
  );
}

export async function queryAndroidBridgeStatus() {
  const plugin = getCapacitorDeviceBridge();
  if (!plugin) {
    return {
      detected: false,
      serviceEnabled: false,
      serviceConnected: false,
      overlayGranted: false,
      foregroundPackage: '',
    };
  }
  try {
    const res = await plugin.getStatus();
    return {
      detected: true,
      serviceEnabled: Boolean(res?.serviceEnabled),
      serviceConnected: Boolean(res?.serviceConnected),
      overlayGranted: Boolean(res?.overlayGranted),
      foregroundPackage: String(res?.foregroundPackage || ''),
    };
  } catch {
    return {
      detected: true,
      serviceEnabled: false,
      serviceConnected: false,
      overlayGranted: false,
      foregroundPackage: '',
    };
  }
}

export async function executeAndroidBridgeCommand(cmd: DeviceCommand) {
  const plugin = getCapacitorDeviceBridge();
  if (!plugin) {
    throw new Error('Android native Capacitor bridge is unavailable in this browser.');
  }
  const res = await plugin.executeCommand({
    action: cmd.action,
    direction: cmd.direction || 'down',
    normX: typeof cmd.normX === 'number' ? cmd.normX : 0.5,
    normY: typeof cmd.normY === 'number' ? cmd.normY : 0.5,
    text: cmd.text || '',
    confirmed: Boolean(cmd.confirmed),
  });
  return {
    ok: Boolean(res?.ok),
    foregroundPackage: String(res?.foregroundPackage || ''),
  };
}

export async function queryWindowsAgentStatus(
  agentUrl: string,
  token: string
): Promise<{
  ok: boolean;
  authError?: boolean;
  platform: string | null;
  workerReady: boolean;
  foregroundWindow: string;
  windows: WindowsWindowInfo[];
  permissions?: WindowsAgentPermissions;
  error?: string;
}> {
  if (!isValidLoopbackAgentUrl(agentUrl)) {
    return {
      ok: false,
      platform: null,
      workerReady: false,
      foregroundWindow: '',
      windows: [],
      error: 'Agent URL must use http://127.0.0.1 or http://localhost.',
    };
  }
  const cleanUrl = agentUrl.trim().replace(/\/+$/, '');
  const res = await fetch(`${cleanUrl}/status`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token.trim()}`,
    },
  });
  if (res.status === 401 || res.status === 403) {
    return {
      ok: false,
      authError: true,
      platform: null,
      workerReady: false,
      foregroundWindow: '',
      windows: [],
      error: 'Invalid or missing Pairing Token from Windows Desktop Agent.',
    };
  }
  if (!res.ok) {
    return {
      ok: false,
      platform: null,
      workerReady: false,
      foregroundWindow: '',
      windows: [],
      error: `Agent HTTP ${res.status}`,
    };
  }
  const data = await res.json();
  return {
    ok: Boolean(data.ok),
    platform: typeof data.platform === 'string' ? data.platform : null,
    workerReady: Boolean(data.workerReady),
    foregroundWindow: String(data.foregroundWindow || ''),
    windows: Array.isArray(data.windows) ? data.windows : [],
    permissions: data.permissions,
    error: typeof data.error === 'string' ? data.error : undefined,
  };
}

export async function updateWindowsAgentPermissions(
  agentUrl: string,
  token: string,
  patch: Partial<WindowsAgentPermissions>
): Promise<WindowsAgentPermissions | null> {
  if (!isValidLoopbackAgentUrl(agentUrl)) {
    throw new Error('Agent URL must use http://127.0.0.1 or http://localhost.');
  }
  const cleanUrl = agentUrl.trim().replace(/\/+$/, '');
  const res = await fetch(`${cleanUrl}/permissions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token.trim()}`,
    },
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Failed to update permissions (HTTP ${res.status}).`);
  }
  const data = await res.json();
  return data.permissions || null;
}

export async function executeWindowsAgentCommand(
  agentUrl: string,
  token: string,
  cmd: DeviceCommand
) {
  if (!isValidLoopbackAgentUrl(agentUrl)) {
    throw new Error('Agent URL must use http://127.0.0.1 or http://localhost.');
  }
  const cleanUrl = agentUrl.trim().replace(/\/+$/, '');
  const res = await fetch(`${cleanUrl}/command`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token.trim()}`,
    },
    body: JSON.stringify({
      action: cmd.action,
      direction: cmd.direction,
      amount: cmd.amount,
      normX: cmd.normX,
      normY: cmd.normY,
      button: cmd.button,
      text: cmd.text,
      key: cmd.key,
      handle: cmd.handle,
      query: cmd.query,
      app: cmd.app,
      confirmed: Boolean(cmd.confirmed),
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error || `Windows Agent HTTP ${res.status}`);
  }
  return body as { ok: boolean; foregroundWindow?: string; error?: string };
}

/**
 * Shared bilingual (English + Bengali) command parser mapping voice or text
 * intent into the unified OS-wide DeviceCommand schema.
 */
export function parseVoiceDeviceCommand(
  rawText: string,
  source: DeviceCommandSource = 'voice'
): DeviceCommand | null {
  const text = rawText.trim();
  const lower = text.toLowerCase();
  if (!text) return null;

  // Home / Desktop
  if (
    /\b(go home|android home|press home|home button|show desktop)\b/.test(lower) ||
    /(হোম বাটন|হোমে যাও|ডেস্কটপে যাও)/.test(text)
  ) {
    return {
      action: 'os_home',
      source,
      label: 'System Home / Show Desktop',
      description: 'Return to Android Home screen or Windows Desktop.',
    };
  }

  // System Back
  if (
    /\b(system back|android back|press back|go back)\b/.test(lower) ||
    /(সিস্টেম ব্যাক|পিছনে যাও|ব্যাক বাটন)/.test(text)
  ) {
    return {
      action: 'os_back',
      source,
      label: 'System Back',
      description: 'Trigger Android Back or Windows browser/explorer Back.',
    };
  }

  // Recent Apps / Switcher
  if (
    /\b(recent apps|recents|task view|show windows|alt tab)\b/.test(lower) ||
    /(রিসেন্ট অ্যাপ|সব উইন্ডো দেখাও|অ্যাপ বদলাও)/.test(text)
  ) {
    return {
      action: 'os_recents',
      source,
      label: 'Recent Apps / Window Switcher',
      description: 'Open Android Recent Apps or Windows Task View.',
    };
  }

  // Explicit system-wide click (always requires confirmation unless already authorized)
  if (
    /\b(system click|desktop click|os click|double click)\b/.test(lower) ||
    /(ডেস্কটপ ক্লিক|সিস্টেম ক্লিক)/.test(text)
  ) {
    return {
      action: 'os_click',
      source,
      button: lower.includes('double') ? 'double' : 'left',
      label: lower.includes('double') ? 'OS Double Click' : 'OS Authorized Click',
      description: 'Click at the active pointer position on the connected OS.',
    };
  }

  // System-wide text input: "type hello world" or "লিখো আমার নাম..."
  const typeMatch =
    text.match(/^(?:type|input text|dictate)\s+(.+)$/i) ||
    text.match(/^(?:লিখো|টাইপ করো)\s+(.+)$/);
  if (typeMatch && typeMatch[1]) {
    const typed = typeMatch[1].trim().slice(0, 500);
    return {
      action: 'os_type_text',
      source,
      text: typed,
      label: `Type Text: "${typed.slice(0, 32)}${typed.length > 32 ? '…' : ''}"`,
      description: 'Insert authorized text into the currently focused field on Android or Windows.',
    };
  }

  // Switch active Windows window: "switch window chrome" / "focus notepad"
  const switchMatch = text.match(/^(?:switch window|focus window|focus)\s+(.+)$/i);
  if (switchMatch && switchMatch[1]) {
    const query = switchMatch[1].trim().slice(0, 100);
    return {
      action: 'os_switch_window',
      source,
      query,
      label: `Focus Window: ${query}`,
      description: `Bring window matching "${query}" to the foreground on Windows.`,
    };
  }

  // Open allowlisted Windows application
  const openAppMatch =
    text.match(
      /^open\s+(notepad|calculator|calc|explorer|paint|chrome|edge|settings|terminal)\b/i
    ) || text.match(/^(নোটপ্যাড|ক্যালকুলেটর|সেটিংস|ক্রোম)\s*খোলো/);
  if (openAppMatch && openAppMatch[1]) {
    const rawApp = openAppMatch[1].toLowerCase();
    const bnMap: Record<string, string> = {
      নোটপ্যাড: 'notepad',
      ক্যালকুলেটর: 'calc',
      সেটিংস: 'settings',
      ক্রোম: 'chrome',
    };
    const app = bnMap[rawApp] || rawApp;
    return {
      action: 'os_open_app',
      source,
      app,
      label: `Open App: ${app}`,
      description: `Launch "${app}" on the connected Windows Desktop Agent.`,
    };
  }

  // System scroll
  if (/\b(system scroll down|os scroll down)\b/.test(lower)) {
    return {
      action: 'os_scroll',
      source,
      direction: 'down',
      amount: 340,
      label: 'System Scroll Down',
      description: 'Scroll the active OS screen downward.',
    };
  }
  if (/\b(system scroll up|os scroll up)\b/.test(lower)) {
    return {
      action: 'os_scroll',
      source,
      direction: 'up',
      amount: 340,
      label: 'System Scroll Up',
      description: 'Scroll the active OS screen upward.',
    };
  }

  return null;
}
