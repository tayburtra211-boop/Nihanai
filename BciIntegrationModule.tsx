import { useCallback, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bluetooth,
  CheckCircle2,
  Cpu,
  Laptop,
  ShieldAlert,
  Smartphone,
  Unplug,
  Usb,
} from 'lucide-react';
import type { BciConnectionState, UiLanguage } from '../types';

interface BciIntegrationModuleProps {
  lang: UiLanguage;
  onNotify: (msg: string, kind?: 'info' | 'error') => void;
}

const INITIAL_BCI: BciConnectionState = {
  status: 'disconnected',
  transport: 'none',
  deviceName: null,
  serviceInfo: null,
  packetsReceived: 0,
  lastPacketAt: null,
  lastPayloadHex: null,
  error: null,
};

// Standard public BLE UUIDs used by common wearable EEG / UART headsets (Muse, OpenBCI Ganglion, Nordic UART)
const EEG_OPTIONAL_SERVICES = [
  'battery_service',
  'device_information',
  '0000fe8d-0000-1000-8000-00805f9b34fb', // Muse / InteraXon EEG service
  '6e400001-b5a3-f393-e0a9-e50e24dcca9e', // Nordic UART (OpenBCI / BLE bridges)
  '0000180f-0000-1000-8000-00805f9b34fb',
];

const WINDOWS_BRIDGE_SNIPPET = `// Optional Windows Companion WebSocket Bridge (Node.js - No Python)
// Run locally only if you want authorized cross-window actions on Windows.
// Install: npm i ws @nut-tree-fork/nut-js (or call PowerShell/Win32 SendInput)
import { WebSocketServer } from 'ws';
const wss = new WebSocketServer({ host: '127.0.0.1', port: 47290 });
wss.on('connection', (ws) => {
  ws.on('message', (raw) => {
    const intent = JSON.parse(raw.toString());
    console.log('Verified NIHAN Intent:', intent.actionKind, intent.confidencePct);
  });
});`;

const ANDROID_BRIDGE_SNIPPET = `// Android Native AccessibilityService Hook (Java/Kotlin)
// Required for tapping or scrolling outside the NIHAN AI WebView:
// 1. Extend android.accessibilityservice.AccessibilityService
// 2. Declare BIND_ACCESSIBILITY_SERVICE in AndroidManifest.xml
// 3. Dispatch gestures with dispatchGesture(GestureDescription, null, null)
// 4. Bridge WebView JS -> Capacitor Plugin after explicit user opt-in.`;

export function BciIntegrationModule({ lang, onNotify }: BciIntegrationModuleProps) {
  const [bci, setBci] = useState<BciConnectionState>(INITIAL_BCI);
  const [copiedBridge, setCopiedBridge] = useState<'win' | 'and' | null>(null);

  const bleDeviceRef = useRef<any>(null);
  const serialPortRef = useRef<any>(null);
  const serialReaderRef = useRef<ReadableStreamDefaultReader<Uint8Array> | null>(null);

  const navAny = typeof navigator !== 'undefined' ? (navigator as any) : null;
  const bleSupported = Boolean(navAny?.bluetooth?.requestDevice);
  const serialSupported = Boolean(navAny?.serial?.requestPort);
  const secure = typeof window !== 'undefined' ? window.isSecureContext : false;

  const disconnectHardware = useCallback(async () => {
    try {
      if (bleDeviceRef.current?.gatt?.connected) {
        bleDeviceRef.current.gatt.disconnect();
      }
      bleDeviceRef.current = null;
    } catch {
      // Ignore BLE cleanup error
    }
    try {
      await serialReaderRef.current?.cancel();
      serialReaderRef.current = null;
    } catch {
      // Ignore serial reader cancel
    }
    try {
      await serialPortRef.current?.close();
      serialPortRef.current = null;
    } catch {
      // Ignore serial port close
    }
    setBci(INITIAL_BCI);
  }, []);

  const connectBluetoothEeg = useCallback(async () => {
    if (!bleSupported || !secure) {
      setBci({
        ...INITIAL_BCI,
        status: 'unsupported',
        error: !secure
          ? 'Web Bluetooth requires HTTPS or localhost.'
          : 'Web Bluetooth API is not supported in this browser (use Chrome on Android/Windows/macOS).',
      });
      return;
    }

    setBci({
      ...INITIAL_BCI,
      status: 'connecting',
      transport: 'web-bluetooth',
    });

    try {
      const device = await navAny.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: EEG_OPTIONAL_SERVICES,
      });
      bleDeviceRef.current = device;

      const server = await device.gatt?.connect();
      if (!server) {
        throw new Error('Selected Bluetooth device does not expose a GATT server.');
      }

      const services = await server.getPrimaryServices().catch(() => []);
      const serviceSummary =
        services.length > 0
          ? `${services.length} GATT service(s) discovered`
          : 'Connected (no standard EEG GATT notification streams exposed)';

      device.addEventListener?.('gattserverdisconnected', () => {
        setBci((prev) => ({
          ...prev,
          status: 'disconnected',
          error: 'Bluetooth EEG device disconnected.',
        }));
      });

      // Subscribe to notifications on any notify-capable characteristics in discovered services
      let subscribedStreams = 0;
      for (const svc of services.slice(0, 4)) {
        const chars = await svc.getCharacteristics().catch(() => []);
        for (const ch of chars) {
          if (ch.properties?.notify) {
            try {
              await ch.startNotifications();
              subscribedStreams += 1;
              ch.addEventListener('characteristicvaluechanged', (ev: any) => {
                const view: DataView | undefined = ev?.target?.value;
                if (!view) return;
                const bytes = Array.from(new Uint8Array(view.buffer, view.byteOffset, Math.min(8, view.byteLength)));
                const hex = bytes.map((b) => b.toString(16).padStart(2, '0')).join(' ');
                setBci((prev) => ({
                  ...prev,
                  packetsReceived: prev.packetsReceived + 1,
                  lastPacketAt: new Date().toISOString(),
                  lastPayloadHex: hex || null,
                }));
              });
            } catch {
              // Characteristic refused notification
            }
          }
        }
      }

      setBci({
        status: 'connected',
        transport: 'web-bluetooth',
        deviceName: device.name || device.id || 'Bluetooth EEG Device',
        serviceInfo: `${serviceSummary}${subscribedStreams > 0 ? ` · ${subscribedStreams} active stream(s)` : ''}`,
        packetsReceived: 0,
        lastPacketAt: null,
        lastPayloadHex: null,
        error: null,
      });
      onNotify(`Connected BLE device: ${device.name || 'External Hardware'}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Bluetooth connection cancelled or failed.';
      setBci({
        ...INITIAL_BCI,
        status: msg.toLowerCase().includes('cancel') ? 'disconnected' : 'error',
        error: msg,
      });
    }
  }, [bleSupported, navAny, onNotify, secure]);

  const connectSerialEeg = useCallback(async () => {
    if (!serialSupported || !secure) {
      setBci({
        ...INITIAL_BCI,
        status: 'unsupported',
        error: !secure
          ? 'Web Serial requires HTTPS or localhost.'
          : 'Web Serial API is available on desktop Chrome/Edge (Windows/macOS/Linux), not mobile browsers.',
      });
      return;
    }

    setBci({
      ...INITIAL_BCI,
      status: 'connecting',
      transport: 'web-serial',
    });

    try {
      const port = await navAny.serial.requestPort();
      await port.open({ baudRate: 115200 });
      serialPortRef.current = port;
      const info = port.getInfo?.();

      setBci({
        status: 'connected',
        transport: 'web-serial',
        deviceName: info?.usbVendorId
          ? `USB Serial (VID:${info.usbVendorId.toString(16)} PID:${(info.usbProductId || 0).toString(16)})`
          : 'USB Serial EEG Hardware',
        serviceInfo: '115200 baud active stream',
        packetsReceived: 0,
        lastPacketAt: null,
        lastPayloadHex: null,
        error: null,
      });
      onNotify('Connected USB Serial BCI hardware.');

      if (port.readable) {
        const reader = port.readable.getReader();
        serialReaderRef.current = reader;
        (async () => {
          try {
            while (true) {
              const { value, done } = await reader.read();
              if (done) break;
              if (value && value.length > 0) {
                const chunk = value.slice(0, 8) as Uint8Array;
                const hex = Array.from(chunk)
                  .map((b) => b.toString(16).padStart(2, '0'))
                  .join(' ');
                setBci((prev) => ({
                  ...prev,
                  packetsReceived: prev.packetsReceived + 1,
                  lastPacketAt: new Date().toISOString(),
                  lastPayloadHex: hex,
                }));
              }
            }
          } catch {
            // Stream closed or disconnected
          }
        })();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'USB Serial connection cancelled or failed.';
      setBci({
        ...INITIAL_BCI,
        status: msg.toLowerCase().includes('no port selected') ? 'disconnected' : 'error',
        error: msg,
      });
    }
  }, [navAny, onNotify, serialSupported, secure]);

  const copySnippet = async (kind: 'win' | 'and', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedBridge(kind);
      window.setTimeout(() => setCopiedBridge(null), 2000);
    } catch {
      onNotify('Clipboard copy blocked by browser.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* Strict Honesty Policy Banner */}
      <div className="flex items-start gap-3 rounded-2xl border border-amber-400/45 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950 dark:border-amber-400/25 dark:bg-amber-950/25 dark:text-amber-100">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-300" />
        <div className="space-y-1">
          <div className="font-semibold">
            {lang === 'bn'
              ? 'সততা ও নিরাপত্তা নীতি: প্রকৃত EEG হার্ডওয়্যার ছাড়া চিন্তা পড়া হয় না'
              : 'Hardware Honesty Policy: Thoughts Are Never Read or Simulated'}
          </div>
          <p>
            {lang === 'bn'
              ? 'এই মডিউলটি ভবিষ্যৎ-প্রস্তুত Web Bluetooth ও Web Serial ইন্টারফেস ব্যবহার করে প্রকৃত বাহ্যিক EEG হেডসেট (যেমন Muse বা OpenBCI) সংযুক্ত করার জন্য তৈরি। কোনো হার্ডওয়্যার সংযুক্ত না থাকলে ভুয়া ব্রেইনওয়েভ বা চিন্তা পড়ার দাবি কখনোই দেখানো হয় না।'
              : 'This future-ready BCI module connects only to real compatible external EEG headsets via Web Bluetooth (BLE GATT) or USB Web Serial (e.g., OpenBCI / Muse / Nordic UART bridges). NIHAN AI never simulates fake brainwaves or claims to read thoughts without connected hardware and validated signal decoding.'}
          </p>
        </div>
      </div>

      {/* Live BCI Hardware Connection Card */}
      <section className="rounded-2xl border border-indigo-200/80 bg-white p-5 space-y-4 dark:border-violet-300/15 dark:bg-[#0d142c]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-600/12 text-violet-700 dark:bg-violet-600/20 dark:text-violet-300">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#11162C] dark:text-white">
                {lang === 'bn'
                  ? 'বাহ্যিক EEG / BCI হার্ডওয়্যার সংযোগ'
                  : 'External EEG / BCI Hardware Interface'}
              </h3>
              <p className="mt-0.5 text-xs text-[#4E567A] dark:text-[#9AA8CC]">
                {bci.status === 'connected'
                  ? `${bci.deviceName} · ${bci.serviceInfo}`
                  : lang === 'bn'
                  ? 'সংযুক্ত নয় — সামঞ্জস্যপূর্ণ EEG হেডসেট প্রয়োজন'
                  : 'Not Connected — External EEG Hardware Required'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {bci.status === 'connected' ? (
              <button
                type="button"
                onClick={disconnectHardware}
                className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-rose-600 px-4 text-xs font-medium text-white hover:bg-rose-500"
              >
                <Unplug className="h-4 w-4" />
                <span>{lang === 'bn' ? 'বিচ্ছিন্ন করুন' : 'Disconnect'}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={connectBluetoothEeg}
                  disabled={bci.status === 'connecting'}
                  className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-violet-600 px-4 text-xs font-medium text-white hover:bg-violet-500 disabled:opacity-55"
                >
                  <Bluetooth className="h-4 w-4" />
                  <span>{lang === 'bn' ? 'Bluetooth EEG যুক্ত করুন' : 'Pair Bluetooth EEG'}</span>
                </button>
                <button
                  type="button"
                  onClick={connectSerialEeg}
                  disabled={bci.status === 'connecting'}
                  className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-4 text-xs font-medium text-[#11162C] hover:bg-indigo-50 disabled:opacity-55 dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
                >
                  <Usb className="h-4 w-4" />
                  <span>{lang === 'bn' ? 'USB Serial যুক্ত করুন' : 'Connect USB Serial'}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {bci.error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900 dark:border-rose-400/35 dark:bg-rose-950/30 dark:text-rose-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>{bci.error}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/50 p-3 dark:border-violet-300/12 dark:bg-[#080d1f]">
            <div className="text-[11px] text-[#4E567A] dark:text-[#9AA8CC]">Web Bluetooth</div>
            <div className="mt-1 text-xs font-semibold text-[#11162C] dark:text-white">
              {bleSupported ? 'Browser Supported' : 'Unavailable'}
            </div>
          </div>
          <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/50 p-3 dark:border-violet-300/12 dark:bg-[#080d1f]">
            <div className="text-[11px] text-[#4E567A] dark:text-[#9AA8CC]">Web Serial (USB)</div>
            <div className="mt-1 text-xs font-semibold text-[#11162C] dark:text-white">
              {serialSupported ? 'Desktop Supported' : 'Desktop Chrome Only'}
            </div>
          </div>
          <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/50 p-3 dark:border-violet-300/12 dark:bg-[#080d1f]">
            <div className="text-[11px] text-[#4E567A] dark:text-[#9AA8CC]">Raw Packets</div>
            <div className="mt-1 font-mono text-xs font-semibold tabular-nums text-[#11162C] dark:text-white">
              {bci.packetsReceived}
            </div>
          </div>
          <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/50 p-3 dark:border-violet-300/12 dark:bg-[#080d1f]">
            <div className="text-[11px] text-[#4E567A] dark:text-[#9AA8CC]">Latest Frame Hex</div>
            <div className="mt-1 truncate font-mono text-xs text-[#11162C] dark:text-white">
              {bci.lastPayloadHex || '—'}
            </div>
          </div>
        </div>
      </section>

      {/* Native Android & Windows Integration Bridges */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-indigo-200/80 bg-white p-5 space-y-3 dark:border-violet-300/15 dark:bg-[#0d142c]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Laptop className="h-5 w-5 text-violet-600 dark:text-violet-300" />
              <h3 className="text-sm font-semibold text-[#11162C] dark:text-white">
                {lang === 'bn'
                  ? 'Windows নেটিভ কন্ট্রোল ব্রিজ (Node.js)'
                  : 'Windows Native Control Bridge (Node.js)'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => copySnippet('win', WINDOWS_BRIDGE_SNIPPET)}
              className="flex min-h-[34px] items-center gap-1 rounded-lg border border-indigo-200 px-2.5 text-xs font-medium text-[#11162C] hover:bg-indigo-50 dark:border-violet-300/20 dark:text-violet-100"
            >
              {copiedBridge === 'win' && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />}
              <span>{copiedBridge === 'win' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <p className="text-xs leading-relaxed text-[#4E567A] dark:text-[#9AA8CC]">
            {lang === 'bn'
              ? 'ব্রাউজার স্যান্ডবক্সের বাইরে Windows-এর মাউস বা কীবোর্ড শর্টকাট চালাতে লোকাল Node.js WebSocket ব্রিজ ব্যবহার করুন (কোনো Python বা Flask প্রয়োজন নেই)।'
              : 'Web browsers intentionally isolate OS-wide mouse and keyboard injection. Run a local Node.js WebSocket companion on 127.0.0.1:47290 when you need cross-app Windows cursor or hotkey automation.'}
          </p>
          <pre className="overflow-x-auto rounded-xl bg-[#070b1a] p-3 font-mono text-[11px] leading-relaxed text-indigo-100">
            {WINDOWS_BRIDGE_SNIPPET}
          </pre>
        </section>

        <section className="rounded-2xl border border-indigo-200/80 bg-white p-5 space-y-3 dark:border-violet-300/15 dark:bg-[#0d142c]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Smartphone className="h-5 w-5 text-emerald-600 dark:text-emerald-300" />
              <h3 className="text-sm font-semibold text-[#11162C] dark:text-white">
                {lang === 'bn'
                  ? 'Android AccessibilityService ও Capacitor'
                  : 'Android Native Accessibility & Capacitor'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => copySnippet('and', ANDROID_BRIDGE_SNIPPET)}
              className="flex min-h-[34px] items-center gap-1 rounded-lg border border-indigo-200 px-2.5 text-xs font-medium text-[#11162C] hover:bg-indigo-50 dark:border-violet-300/20 dark:text-violet-100"
            >
              {copiedBridge === 'and' && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />}
              <span>{copiedBridge === 'and' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <p className="text-xs leading-relaxed text-[#4E567A] dark:text-[#9AA8CC]">
            {lang === 'bn'
              ? 'NIHAN AI অ্যাপের ভেতরে গেজ, ব্লিঙ্ক ও ভয়েস সরাসরি কাজ করে। অন্য Android অ্যাপে ক্লিক করতে APK বিল্ডে AccessibilityService প্লাগইন যুক্ত করতে হবে।'
              : 'Inside NIHAN AI (Chrome or Capacitor APK), gaze cursor, blinks, hand gestures, and voice work directly. Controlling external Android apps requires explicitly enabling an AccessibilityService in your native Android build.'}
          </p>
          <pre className="overflow-x-auto rounded-xl bg-[#070b1a] p-3 font-mono text-[11px] leading-relaxed text-indigo-100">
            {ANDROID_BRIDGE_SNIPPET}
          </pre>
        </section>
      </div>
    </div>
  );
}
