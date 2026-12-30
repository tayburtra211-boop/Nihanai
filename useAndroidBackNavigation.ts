import { useEffect, useRef } from 'react';
import type { AppTab } from '../types';

interface UseAndroidBackNavigationOptions {
  activeTab: AppTab;
  hasModalOpen: boolean;
  onCloseModal: () => void;
  onNavigateTab: (tab: AppTab) => void;
  onAtRootBack?: () => void;
}

interface CapacitorBackPlugin {
  addListener: (
    eventName: 'backButton',
    callback: (info: { canGoBack: boolean }) => void
  ) => Promise<{ remove: () => Promise<void> }> | { remove: () => void };
}

interface CapacitorWindow extends Window {
  Capacitor?: {
    Plugins?: {
      App?: CapacitorBackPlugin;
    };
  };
}

/**
 * Supports Android back button & gesture navigation in:
 * 1) Android Chrome / PWA / WebView (via History API popstate)
 * 2) Capacitor Android APK (via window.Capacitor.Plugins.App backButton event if installed)
 */
export function useAndroidBackNavigation({
  activeTab,
  hasModalOpen,
  onCloseModal,
  onNavigateTab,
  onAtRootBack,
}: UseAndroidBackNavigationOptions) {
  const tabStackRef = useRef<AppTab[]>(['control']);
  const lastExitAttemptRef = useRef<number>(0);
  const ignoringPopRef = useRef(false);

  // Keep refs fresh for event listeners without re-binding on every render
  const stateRef = useRef({
    activeTab,
    hasModalOpen,
    onCloseModal,
    onNavigateTab,
    onAtRootBack,
  });
  stateRef.current = {
    activeTab,
    hasModalOpen,
    onCloseModal,
    onNavigateTab,
    onAtRootBack,
  };

  // Track tab changes in history stack & browser history state
  useEffect(() => {
    const stack = tabStackRef.current;
    if (stack[stack.length - 1] !== activeTab) {
      if (activeTab === 'control') {
        tabStackRef.current = ['control'];
      } else {
        stack.push(activeTab);
        if (stack.length > 16) stack.shift();
      }
      if (!ignoringPopRef.current && typeof window !== 'undefined') {
        try {
          window.history.pushState({ nihanTab: activeTab }, '');
        } catch {
          // Ignore restricted history API contexts
        }
      }
    }
    ignoringPopRef.current = false;
  }, [activeTab]);

  // Core back handler shared between popstate and Capacitor hardware back button
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Seed initial root history entry once
    try {
      if (!window.history.state || !('nihanTab' in window.history.state)) {
        window.history.replaceState({ nihanTab: 'control', root: true }, '');
      }
    } catch {
      // Ignore
    }

    const handleBackAction = () => {
      const current = stateRef.current;

      // 1. Close confirmation modal first
      if (current.hasModalOpen) {
        current.onCloseModal();
        return;
      }

      // 2. Exit fullscreen mode if active
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
        return;
      }

      // 3. Navigate back through previously visited tabs
      const stack = tabStackRef.current;
      if (stack.length > 1) {
        stack.pop();
        const previousTab = stack[stack.length - 1] || 'control';
        ignoringPopRef.current = true;
        current.onNavigateTab(previousTab);
        return;
      }

      // 4. Return to home control tab if currently on another tab
      if (current.activeTab !== 'control') {
        tabStackRef.current = ['control'];
        ignoringPopRef.current = true;
        current.onNavigateTab('control');
        return;
      }

      // 5. At root: prompt user before leaving (double-back UX on Android)
      const now = Date.now();
      if (now - lastExitAttemptRef.current > 2200) {
        lastExitAttemptRef.current = now;
        current.onAtRootBack?.();
        try {
          window.history.pushState({ nihanTab: 'control' }, '');
        } catch {
          // Ignore
        }
      }
    };

    const onPopState = () => {
      handleBackAction();
    };

    window.addEventListener('popstate', onPopState);

    // Optional Capacitor native hardware back button listener (zero hard npm dependency)
    let capHandle: { remove: () => void | Promise<void> } | null = null;
    const capApp = (window as CapacitorWindow).Capacitor?.Plugins?.App;
    if (capApp && typeof capApp.addListener === 'function') {
      const maybePromise = capApp.addListener('backButton', () => {
        handleBackAction();
      });
      Promise.resolve(maybePromise)
        .then((handle) => {
          capHandle = handle;
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener('popstate', onPopState);
      if (capHandle && typeof capHandle.remove === 'function') {
        Promise.resolve(capHandle.remove()).catch(() => {});
      }
    };
  }, []);

  const goBack = () => {
    const current = stateRef.current;
    if (current.hasModalOpen) {
      current.onCloseModal();
      return;
    }
    const stack = tabStackRef.current;
    if (stack.length > 1) {
      stack.pop();
      const prev = stack[stack.length - 1] || 'control';
      ignoringPopRef.current = true;
      current.onNavigateTab(prev);
      return;
    }
    if (current.activeTab !== 'control') {
      tabStackRef.current = ['control'];
      ignoringPopRef.current = true;
      current.onNavigateTab('control');
    }
  };

  return { goBack, canGoBack: activeTab !== 'control' };
}
