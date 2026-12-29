// Ready-to-use Capacitor configuration for packaging Nihan AI as an Android APK.
// See ANDROID_BUILD.md or the in-app Help & APK tab for full build commands.

const config = {
  appId: 'com.nihanai.hybridcontrol',
  appName: 'Nihan AI',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#070B19',
    webContentsDebuggingEnabled: false,
    captureInput: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1800,
      launchAutoHide: true,
      launchFadeOutDuration: 350,
      backgroundColor: '#070B19',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#070B19',
      overlaysWebView: false,
    },
  },
};

export default config;
