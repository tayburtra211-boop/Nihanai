# Nihan AI — Android APK Build Guide (Capacitor)

> **Build Status:** This project is **prepared and configured** for Android APK conversion with Capacitor, icons, splash screens, back navigation, Android permission templates, and performance optimizations. **An `.apk` file has NOT been compiled yet** because Android SDK / Gradle / Android Studio are not installed in this cloud web container. Follow the steps below on your computer to compile the actual APK.

---

## 1. What Is Already Prepared

- **App identity**: `Nihan AI` (`com.nihanai.hybridcontrol`) in `capacitor.config.ts` and `vite.config.ts` PWA manifest.
- **Generated Android icon & splash assets** (pure Node.js, zero Python):
  - `resources/icon.png` (1024×1024)
  - `resources/icon-foreground.png` (1024×1024 adaptive foreground safe zone)
  - `resources/icon-background.png` (1024×1024 `#070B19` adaptive background)
  - `resources/splash.png` & `resources/splash-dark.png` (1080×1080)
  - `public/splash-portrait.png` (720×1280 for PWA/WebView launch)
  - Regenerate anytime with: `npm run cap:assets`
- **Reference Android native files**:
  - `android-templates/AndroidManifest.xml` (internet, network state, camera, microphone, optional hardware features, HTTPS-only `usesCleartextTraffic="false"`)
  - `android-templates/MainActivity.java` (Bridges WebView `onPermissionRequest()` to Android runtime permission dialogs for camera & microphone)
- **Android back navigation**: `src/hooks/useAndroidBackNavigation.ts` handles modal dismissal, fullscreen exit, tab history stack, double-back exit notice, and Capacitor hardware back button events (`window.Capacitor.Plugins.App`), plus a mobile header Back button when navigating away from Chat.
- **Online Gemini + Offline Local AI**:
  - `src/lib/api.ts` supports `VITE_API_BASE_URL` so the standalone APK calls your hosted HTTPS Express backend while keeping `GEMINI_API_KEY` strictly on the server (never bundled inside the APK).
  - Offline local commands (time, date, greetings, math, timers, navigation, saved history) work with zero internet inside the APK.
- **Performance optimizations**:
  - Chunk splitting (`mediapipe`, `icons`, `react-vendor`) and `es2022` target in `vite.config.ts`.
  - Compositor-only launch splash screen (`src/components/SplashScreen.tsx`, skipped on `prefers-reduced-motion`).
  - Android WebView polish in `src/index.css` (`overscroll-behavior-y: contain`, disabled tap highlight flicker, `touch-action: manipulation`).
- **No Python or Flask** anywhere in the project.

---

## 2. Prerequisites (On Your Computer)

1. **Node.js 20+** and `npm`
2. **Android Studio** (latest stable, includes Android SDK & Gradle)
3. **JDK 17 or 21** (bundled with Android Studio)
4. **An Android phone** (with USB debugging enabled) or Android Emulator

---

## 3. Host the Secure Gemini Backend (Required for Online Gemini AI in APK)

Inside a standalone Capacitor APK, the web app loads from `https://localhost`, not from your Express server. Do **not** embed `GEMINI_API_KEY` in the APK.

1. Deploy this project's Node.js/Express server (`npm run build && npm start`) to an HTTPS host (e.g., Google Cloud Run, Render, Railway, or Fly.io) with `GEMINI_API_KEY` configured in that host's environment secrets.
2. Verify it responds at `https://your-backend.example.com/api/health`.
3. Create a `.env.production` file locally before building the APK:
   ```env
   VITE_API_BASE_URL="https://your-backend.example.com"
   ```
   *(If you skip this step, the APK will still open cleanly and Offline Local AI Mode will work, while Online Gemini chat will report it cannot reach the API server.)*

---

## 4. Install Capacitor & Generate the Android Project

From the project root in your local terminal:

```bash
# 1. Install dependencies (if not already installed)
npm install

# 2. Install Capacitor core, Android platform, and optional native plugins
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/splash-screen @capacitor/status-bar @capacitor/app
npm install -D @capacitor/assets

# 3. Regenerate icon & splash source PNGs (optional; already generated)
npm run cap:assets

# 4. Build the optimized production web bundle into dist/
npm run build:android

# 5. Add the Android native project
npx cap add android

# 6. Automatically generate all Android mipmap icons & splash drawables
npx @capacitor/assets generate --android
```

---

## 5. Apply Camera, Microphone & Accessibility Service Templates

Copy the prepared reference templates into the generated Android project:

1. Replace (or merge into) `android/app/src/main/AndroidManifest.xml` with `android-templates/AndroidManifest.xml`.
2. Copy all three native Java sources into `android/app/src/main/java/com/nihanai/hybridcontrol/`:
   - `android-templates/MainActivity.java`
   - `android-templates/NihanAccessibilityService.java`
   - `android-templates/NihanDeviceBridgePlugin.java`
3. Copy `android-templates/nihan_accessibility_service.xml` into `android/app/src/main/res/xml/nihan_accessibility_service.xml` and add the description string in `android/app/src/main/res/values/strings.xml`:
   ```xml
   <string name="nihan_accessibility_description">Enables user-authorized hands-free navigation (Home, Back, Recents, Scrolling, Clicking, and Text Input) from NIHAN AI.</string>
   ```
4. Sync the web build and plugins into Android:
   ```bash
   npm run cap:sync
   ```
5. After installing the APK on your phone, open **Track Modules → Device → Open Accessibility Settings** and enable **Nihan AI Control Service** so device-wide Android control activates.

---

## 6. Build the APK

### Option A — Android Studio (Recommended)
1. Open the Android project:
   ```bash
   npm run cap:open
   ```
2. Wait for Gradle Sync to complete.
3. For a **debug APK** (quick install/testing):
   - Menu: **Build → Build Bundle(s) / APK(s) → Build APK(s)**
   - Output: `android/app/build/outputs/apk/debug/app-debug.apk`
4. For a **signed release APK** (sharing / distribution):
   - Menu: **Build → Generate Signed Bundle / APK → APK**
   - Create or select your keystore, choose `release`, and finish.
   - Output: `android/app/build/outputs/apk/release/app-release.apk`

### Option B — Command Line (Gradle)
```bash
cd android
./gradlew assembleDebug
```
On Windows PowerShell:
```powershell
cd android
.\gradlew.bat assembleDebug
```

Install directly onto a connected Android phone via USB debugging:
```bash
adb install android/app/build/outputs/apk/debug/app-debug.apk
```

---

## 7. Notes & Troubleshooting

- **Microphone & Speech Recognition in WebView**: Android WebView supports `getUserMedia` once `MainActivity.java` handles `onPermissionRequest()`. Note that browser `SpeechRecognition` (Web Speech API) depends on Google Speech Services being installed and enabled on the phone. If unavailable on a specific device ROM, Nihan AI clearly reports it and keeps manual text chat working.
- **Camera, Face Tracking & Hand Gestures**: Require explicit runtime camera permission. MediaPipe WASM/model files download on first online use and are cached locally.
- **Eye Tracking**: Uses experimental browser-based front-camera gaze estimation only (not infrared eye tracking). See the in-app **Human Control** tab for honest device limitations.
- **CORS on Backend**: If your hosted Express server sits on a different domain than `https://localhost`, allow `Origin: https://localhost` and `https://capacitor://localhost` in Express CORS headers if needed.
- **Updating the App Later**: After editing web code, run:
  ```bash
  npm run build:android && npm run cap:sync
  ```
