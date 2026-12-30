import { Check, Copy, Download, ShieldAlert, Smartphone, Wifi, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { PWAInstallButton } from './PWAInstallButton';

const ANDROID_PERMISSIONS = `<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.RECORD_AUDIO" />
<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
<uses-permission android:name="android.permission.VIBRATE" />
<uses-permission android:name="android.permission.WAKE_LOCK" />
<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />`;

function SnippetBlock({ title, code }: { title: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore copy error
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-violet-300/20 bg-[#0b1024] dark:border-violet-300/15">
      <div className="flex items-center justify-between border-b border-violet-300/10 bg-[#121938] px-3 py-1.5">
        <span className="text-[11px] font-medium text-violet-200">{title}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex min-h-[28px] items-center gap-1 rounded px-2 text-[11px] text-violet-200 hover:bg-white/10"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-[12px] leading-relaxed text-violet-100">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function HelpView() {
  return (
    <div className="h-full overflow-y-auto px-4 py-5 lg:px-8 lg:py-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#11162C] dark:text-white">
              Help, PWA & Android APK Guide
            </h1>
            <p className="mt-1 text-sm text-[#4E567A] dark:text-indigo-muted">
              Install NIHAN AI as an app, understand Online vs Offline modes, and package for Android using Capacitor.
            </p>
          </div>
          <PWAInstallButton />
        </div>

        {/* PWA Installation Guide */}
        <section className="rounded-2xl border border-violet-300/20 bg-white p-5 space-y-3 dark:border-violet-300/15 dark:bg-[#0e1530]">
          <div className="flex items-center gap-2.5">
            <Download className="h-5 w-5 text-violet-600 dark:text-violet-300" />
            <h2 className="text-base font-semibold text-[#11162C] dark:text-white">
              How to Install the PWA
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs leading-relaxed">
            <div className="rounded-xl border border-violet-300/15 bg-[#f7f6ff] p-3.5 dark:bg-[#0a1026]">
              <div className="font-semibold text-[#11162C] dark:text-white">Android Chrome</div>
              <ol className="mt-2 ml-4 list-decimal space-y-1 text-[#4E567A] dark:text-indigo-muted">
                <li>Open NIHAN AI in Chrome over HTTPS.</li>
                <li>Tap <strong>Install App</strong> if shown, or tap the 3-dot menu (⋮).</li>
                <li>Select <strong>Add to Home screen</strong> / <strong>Install app</strong>.</li>
              </ol>
            </div>
            <div className="rounded-xl border border-violet-300/15 bg-[#f7f6ff] p-3.5 dark:bg-[#0a1026]">
              <div className="font-semibold text-[#11162C] dark:text-white">Desktop Chrome / Edge</div>
              <ol className="mt-2 ml-4 list-decimal space-y-1 text-[#4E567A] dark:text-indigo-muted">
                <li>Click the install icon in the right side of the address bar.</li>
                <li>Or click the <strong>Install App</strong> button in Settings / Help.</li>
                <li>Launch NIHAN AI from your desktop or taskbar.</li>
              </ol>
            </div>
            <div className="rounded-xl border border-violet-300/15 bg-[#f7f6ff] p-3.5 dark:bg-[#0a1026]">
              <div className="font-semibold text-[#11162C] dark:text-white">iPhone / iPad Safari</div>
              <ol className="mt-2 ml-4 list-decimal space-y-1 text-[#4E567A] dark:text-indigo-muted">
                <li>Tap the <strong>Share</strong> icon in Safari.</li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>Confirm by tapping <strong>Add</strong>.</li>
              </ol>
            </div>
          </div>
        </section>

        {/* Online vs Offline vs Native Matrix */}
        <section className="rounded-2xl border border-violet-300/20 bg-white p-5 space-y-4 dark:border-violet-300/15 dark:bg-[#0e1530]">
          <h2 className="text-base font-semibold text-[#11162C] dark:text-white">
            Online AI vs Offline Mode vs Native Android
          </h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs leading-relaxed">
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-50 p-3.5 dark:bg-emerald-950/25">
              <div className="flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
                <Wifi className="h-4 w-4" />
                <span>Requires Internet (Online)</span>
              </div>
              <ul className="mt-2 ml-4 list-disc space-y-1 text-emerald-900/90 dark:text-emerald-100/90">
                <li>Full Gemini AI chat & Q&A</li>
                <li>Long-form writing & coding</li>
                <li>Full Bengali/English translation</li>
                <li>AI action-intent detection</li>
                <li>First-time MediaPipe model download</li>
              </ul>
            </div>

            <div className="rounded-xl border border-violet-500/25 bg-violet-50 p-3.5 dark:bg-violet-950/30">
              <div className="flex items-center gap-1.5 font-semibold text-violet-800 dark:text-violet-300">
                <WifiOff className="h-4 w-4" />
                <span>Works Offline (Local)</span>
              </div>
              <ul className="mt-2 ml-4 list-disc space-y-1 text-violet-900/90 dark:text-violet-100/90">
                <li>App shell & saved history</li>
                <li>Time, date & greetings (BN/EN)</li>
                <li>Simple math calculator</li>
                <li>Local timers & theme switching</li>
                <li>Quick bilingual phrase lookups</li>
              </ul>
            </div>

            <div className="rounded-xl border border-amber-500/25 bg-amber-50 p-3.5 dark:bg-amber-950/25">
              <div className="flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-300">
                <ShieldAlert className="h-4 w-4" />
                <span>Needs Native Android / HW</span>
              </div>
              <ul className="mt-2 ml-4 list-disc space-y-1 text-amber-900/90 dark:text-amber-100/90">
                <li>Background / screen-off wake word</li>
                <li>Wi-Fi, Bluetooth, Flashlight toggles</li>
                <li>Reading SMS, calls, or contacts</li>
                <li>Controlling third-party Android apps</li>
                <li>True infrared (IR) eye tracking</li>
              </ul>
            </div>
          </div>
        </section>

        {/* Android APK Packaging Guide */}
        <section className="rounded-2xl border border-violet-300/20 bg-white p-5 space-y-4 dark:border-violet-300/15 dark:bg-[#0e1530]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Smartphone className="h-5 w-5 text-violet-600 dark:text-violet-300" />
              <h2 className="text-base font-semibold text-[#11162C] dark:text-white">
                Android APK Packaging Guide (Capacitor)
              </h2>
            </div>
            <span className="rounded-lg border border-amber-400/40 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 dark:border-amber-400/30 dark:bg-amber-950/40 dark:text-amber-200">
              Prepared · APK not yet built
            </span>
          </div>

          <p className="text-xs leading-relaxed text-[#4E567A] dark:text-indigo-muted">
            <strong>Nihan AI</strong> is pre-configured with <code className="font-mono text-violet-700 dark:text-violet-200">capacitor.config.ts</code>, generated app icons and splash screens in <code className="font-mono text-violet-700 dark:text-violet-200">resources/</code>, Android back navigation, and reference permission templates in <code className="font-mono text-violet-700 dark:text-violet-200">android-templates/</code>. An APK has <strong>not</strong> been compiled yet because Android Studio / Gradle are not present in this web environment.
          </p>

          <p className="text-xs leading-relaxed text-[#4E567A] dark:text-indigo-muted">
            <strong>Security note:</strong> Never embed <code className="font-mono">GEMINI_API_KEY</code> inside the APK. Host the Express backend on HTTPS and set <code className="font-mono text-violet-700 dark:text-violet-200">VITE_API_BASE_URL</code> in <code className="font-mono">.env.production</code> before building. Offline local commands continue working without internet.
          </p>

          <SnippetBlock
            title="1. Install Capacitor, generate icons/splash & create Android project"
            code={`npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/splash-screen @capacitor/status-bar @capacitor/app
npm install -D @capacitor/assets
npm run cap:assets
npm run build:android
npx cap add android
npx @capacitor/assets generate --android
npm run cap:sync
npm run cap:open`}
          />

          <SnippetBlock
            title="2. Merge android-templates/AndroidManifest.xml permissions"
            code={ANDROID_PERMISSIONS}
          />

          <p className="text-xs leading-relaxed text-[#4E567A] dark:text-indigo-muted">
            3. Copy <code className="font-mono text-violet-700 dark:text-violet-200">android-templates/MainActivity.java</code>, <code className="font-mono text-violet-700 dark:text-violet-200">NihanAccessibilityService.java</code>, and <code className="font-mono text-violet-700 dark:text-violet-200">NihanDeviceBridgePlugin.java</code> into <code className="font-mono">android/app/src/main/java/com/nihanai/hybridcontrol/</code>, and copy <code className="font-mono text-violet-700 dark:text-violet-200">nihan_accessibility_service.xml</code> into <code className="font-mono">android/app/src/main/res/xml/</code>. Then in Android Studio choose <strong>Build → Build Bundle(s) / APK(s) → Build APK(s)</strong> (or <strong>Generate Signed Bundle / APK</strong>). See <code className="font-mono text-violet-700 dark:text-violet-200">ANDROID_BUILD.md</code> for the complete guide.
          </p>
        </section>

        {/* Device-Wide OS Bridges (Android Accessibility & Windows Desktop Agent) */}
        <section className="rounded-2xl border border-violet-300/20 bg-white p-5 space-y-4 dark:border-violet-300/15 dark:bg-[#0e1530]">
          <h2 className="text-base font-semibold text-[#11162C] dark:text-white">
            Device-Wide Control Bridges (Android & Windows)
          </h2>
          <p className="text-xs leading-relaxed text-[#4E567A] dark:text-indigo-muted">
            Standard browsers are sandboxed and cannot control other apps or the OS pointer directly. Connect one of the native bridges below inside <strong>Track Modules → Device</strong> to route Voice, Eye Gaze, and Hand Gestures across your device:
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-violet-300/20 bg-[#f7f6ff] p-4 space-y-2 text-xs dark:border-violet-300/15 dark:bg-[#0a1026]">
              <div className="font-semibold text-[#11162C] dark:text-white">
                Android Accessibility Service (Native APK)
              </div>
              <ol className="ml-4 list-decimal space-y-1 text-[#4E567A] dark:text-indigo-muted">
                <li>Build & install the Capacitor APK with the <code className="font-mono">android-templates/</code> Java & XML files.</li>
                <li>Open <strong>Track Modules → Device → Open Accessibility Settings</strong>.</li>
                <li>Enable <strong>NIHAN AI Hands-Free Control</strong> in Android Settings.</li>
                <li>Home, Back, Recents, Scroll, Authorized Tap, and Text Input activate immediately.</li>
              </ol>
            </div>

            <div className="rounded-xl border border-violet-300/20 bg-[#f7f6ff] p-4 space-y-2 text-xs dark:border-violet-300/15 dark:bg-[#0a1026]">
              <div className="font-semibold text-[#11162C] dark:text-white">
                Windows Desktop Agent (Node.js)
              </div>
              <ol className="ml-4 list-decimal space-y-1 text-[#4E567A] dark:text-indigo-muted">
                <li>Run <code className="font-mono">node windows-agent/nihan-desktop-agent.mjs</code> (or double-click <code className="font-mono">start-agent.bat</code>) on Windows 10/11.</li>
                <li>Copy the random Pairing Token printed in the terminal (bound to <code className="font-mono">127.0.0.1:47621</code>).</li>
                <li>Paste the token in <strong>Track Modules → Device → Connect Agent</strong>.</li>
                <li>Mouse pointer forwarding, window switching, scrolling, and confirmed typing/clicks work live.</li>
              </ol>
            </div>
          </div>

          <SnippetBlock
            title="Start & test Windows Desktop Agent (zero extra installs, Node.js >= 18)"
            code={`node windows-agent/nihan-desktop-agent.mjs`}
          />
        </section>
      </div>
    </div>
  );
}
