import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  DeviceBridgeStatus,
  DeviceCommand,
  DeviceCommandAuditEntry,
  SuggestedAction,
  WindowsAgentPermissions,
} from '../types';
import {
  DEFAULT_WINDOWS_AGENT_URL,
  executeAndroidBridgeCommand,
  executeWindowsAgentCommand,
  getCapacitorDeviceBridge,
  isSensitiveDeviceCommand,
  queryAndroidBridgeStatus,
  queryWindowsAgentStatus,
  updateWindowsAgentPermissions,
} from '../lib/deviceBridge';

const DEFAULT_PERMS: WindowsAgentPermissions = {
  allowPointer: true,
  allowClick: true,
  allowScroll: true,
  allowKeyboard: true,
  allowWindowNav: true,
};

export function useDeviceBridge() {
  const [windowsToken, setWindowsToken] = useState('');
  const [forwardGazePointer, setForwardGazePointer] = useState(false);
  const [commandAudit, setCommandAudit] = useState<DeviceCommandAuditEntry[]>([]);
  const [status, setStatus] = useState<DeviceBridgeStatus>({
    activeTransport: 'browser-sandbox',
    androidNativeDetected: false,
    androidServiceEnabled: false,
    androidServiceConnected: false,
    androidOverlayGranted: false,
    androidForegroundPackage: '',
    windowsStatus: 'disconnected',
    windowsAgentUrl: DEFAULT_WINDOWS_AGENT_URL,
    windowsPlatform: null,
    windowsWorkerReady: false,
    windowsForegroundWindow: '',
    windowsList: [],
    windowsPermissions: DEFAULT_PERMS,
    lastError: null,
    lastCheckedAt: null,
  });

  const lastPointerSentMsRef = useRef(0);
  const statusRef = useRef(status);
  const tokenRef = useRef(windowsToken);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    tokenRef.current = windowsToken;
  }, [windowsToken]);

  const appendAudit = useCallback((entry: Omit<DeviceCommandAuditEntry, 'id' | 'timestamp'>) => {
    setCommandAudit((prev) => [
      {
        ...entry,
        id: `dev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
      },
      ...prev.slice(0, 29),
    ]);
  }, []);

  const refreshStatus = useCallback(
    async (overrideUrl?: string, overrideToken?: string) => {
      const targetUrl = (overrideUrl ?? statusRef.current.windowsAgentUrl).trim();
      const targetToken = (overrideToken ?? tokenRef.current).trim();

      const android = await queryAndroidBridgeStatus();

      let winResult: Awaited<ReturnType<typeof queryWindowsAgentStatus>> | null = null;
      let winState: DeviceBridgeStatus['windowsStatus'] = 'disconnected';
      let winError: string | null = null;

      if (targetToken) {
        try {
          winResult = await queryWindowsAgentStatus(targetUrl, targetToken);
          if (winResult.ok) {
            winState = 'connected';
            winError = winResult.error || null;
          } else if (winResult.authError) {
            winState = 'auth_error';
            winError = winResult.error || 'Pairing token rejected.';
          } else {
            winState = 'unreachable';
            winError = winResult.error || 'Windows Desktop Agent unreachable.';
          }
        } catch (err) {
          winState = 'unreachable';
          winError =
            err instanceof Error
              ? err.message
              : 'Could not reach Windows Desktop Agent on localhost.';
        }
      }

      const nextTransport: DeviceBridgeStatus['activeTransport'] =
        android.detected && android.serviceConnected
          ? 'android-accessibility'
          : winState === 'connected'
          ? 'windows-agent'
          : 'browser-sandbox';

      setStatus((prev) => ({
        ...prev,
        activeTransport: nextTransport,
        androidNativeDetected: android.detected,
        androidServiceEnabled: android.serviceEnabled,
        androidServiceConnected: android.serviceConnected,
        androidOverlayGranted: android.overlayGranted,
        androidForegroundPackage: android.foregroundPackage,
        windowsStatus: winState,
        windowsAgentUrl: targetUrl,
        windowsPlatform: winResult?.platform ?? null,
        windowsWorkerReady: winResult?.workerReady ?? false,
        windowsForegroundWindow: winResult?.foregroundWindow ?? '',
        windowsList: winResult?.windows ?? [],
        windowsPermissions: winResult?.permissions ?? prev.windowsPermissions,
        lastError: winError,
        lastCheckedAt: new Date().toISOString(),
      }));

      return { android, winState, winError };
    },
    []
  );

  // Initial Android native Capacitor probe
  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  // Periodic live window telemetry refresh while Windows Desktop Agent is connected
  useEffect(() => {
    if (status.windowsStatus !== 'connected') return;
    const id = window.setInterval(() => {
      refreshStatus();
    }, 3500);
    return () => window.clearInterval(id);
  }, [refreshStatus, status.windowsStatus]);

  const connectWindowsAgent = useCallback(
    async (agentUrl: string, token: string) => {
      setWindowsToken(token.trim());
      setStatus((prev) => ({
        ...prev,
        windowsAgentUrl: agentUrl.trim(),
        windowsStatus: 'connecting',
        lastError: null,
      }));
      return refreshStatus(agentUrl.trim(), token.trim());
    },
    [refreshStatus]
  );

  const disconnectWindowsAgent = useCallback(() => {
    setWindowsToken('');
    setForwardGazePointer(false);
    setStatus((prev) => ({
      ...prev,
      activeTransport:
        prev.androidNativeDetected && prev.androidServiceConnected
          ? 'android-accessibility'
          : 'browser-sandbox',
      windowsStatus: 'disconnected',
      windowsPlatform: null,
      windowsWorkerReady: false,
      windowsForegroundWindow: '',
      windowsList: [],
      lastError: null,
    }));
  }, []);

  const setWindowsPermissions = useCallback(
    async (patch: Partial<WindowsAgentPermissions>) => {
      if (statusRef.current.windowsStatus !== 'connected' || !tokenRef.current) return;
      const updated = await updateWindowsAgentPermissions(
        statusRef.current.windowsAgentUrl,
        tokenRef.current,
        patch
      );
      if (updated) {
        setStatus((prev) => ({ ...prev, windowsPermissions: updated }));
      }
    },
    []
  );

  const openAndroidAccessibilitySettings = useCallback(async () => {
    const plugin = getCapacitorDeviceBridge();
    if (!plugin) return false;
    await plugin.openAccessibilitySettings();
    window.setTimeout(() => refreshStatus(), 1200);
    return true;
  }, [refreshStatus]);

  const openAndroidOverlaySettings = useCallback(async () => {
    const plugin = getCapacitorDeviceBridge();
    if (!plugin) return false;
    await plugin.openOverlaySettings();
    window.setTimeout(() => refreshStatus(), 1200);
    return true;
  }, [refreshStatus]);

  const dispatchDeviceCommand = useCallback(
    async (
      cmd: DeviceCommand,
      onRequireConfirm?: (action: SuggestedAction) => void
    ): Promise<{ ok: boolean; pendingConfirmation?: boolean; detail: string }> => {
      const current = statusRef.current;

      // Never pretend browser-only code controls the entire OS
      if (current.activeTransport === 'browser-sandbox') {
        const msg =
          'Browser sandbox active: full OS control requires either the compiled Android APK with Accessibility Service enabled or the paired Windows Desktop Agent.';
        appendAudit({
          action: cmd.action,
          source: cmd.source,
          transport: 'browser-sandbox',
          label: cmd.label,
          ok: false,
          detail: msg,
        });
        return { ok: false, detail: msg };
      }

      // Always require explicit user confirmation before sensitive OS mutations
      if (isSensitiveDeviceCommand(cmd.action) && !cmd.confirmed) {
        if (onRequireConfirm) {
          onRequireConfirm({
            type: 'device_command',
            label: `OS Action: ${cmd.label}`,
            description:
              cmd.description ||
              `Authorize NIHAN AI to execute "${cmd.action}" via ${current.activeTransport}.`,
            payload: {
              action: cmd.action,
              source: cmd.source,
              transport: current.activeTransport,
              ...(cmd.direction ? { direction: cmd.direction } : {}),
              ...(typeof cmd.normX === 'number' ? { normX: Number(cmd.normX.toFixed(3)) } : {}),
              ...(typeof cmd.normY === 'number' ? { normY: Number(cmd.normY.toFixed(3)) } : {}),
              ...(cmd.button ? { button: cmd.button } : {}),
              ...(cmd.text ? { text: cmd.text } : {}),
              ...(cmd.key ? { key: cmd.key } : {}),
              ...(typeof cmd.handle === 'number' ? { handle: cmd.handle } : {}),
              ...(cmd.query ? { query: cmd.query } : {}),
              ...(cmd.app ? { app: cmd.app } : {}),
              ...(typeof cmd.amount === 'number' ? { amount: cmd.amount } : {}),
            },
          });
          return {
            ok: false,
            pendingConfirmation: true,
            detail: 'Awaiting user confirmation for sensitive OS action.',
          };
        }
        return {
          ok: false,
          detail: 'Sensitive OS action requires confirmation.',
        };
      }

      try {
        if (current.activeTransport === 'android-accessibility') {
          const res = await executeAndroidBridgeCommand(cmd);
          const detail = res.ok
            ? `Executed on Android (${res.foregroundPackage || 'system'}).`
            : 'Android Accessibility service rejected or could not complete command.';
          appendAudit({
            action: cmd.action,
            source: cmd.source,
            transport: 'android-accessibility',
            label: cmd.label,
            ok: res.ok,
            detail,
          });
          return { ok: res.ok, detail };
        }

        const res = await executeWindowsAgentCommand(
          current.windowsAgentUrl,
          tokenRef.current,
          cmd
        );
        const detail = res.ok
          ? `Executed on Windows${res.foregroundWindow ? ` (${res.foregroundWindow})` : ''}.`
          : res.error || 'Windows Desktop Agent returned failure.';
        appendAudit({
          action: cmd.action,
          source: cmd.source,
          transport: 'windows-agent',
          label: cmd.label,
          ok: Boolean(res.ok),
          detail,
        });
        return { ok: Boolean(res.ok), detail };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'OS command execution failed.';
        appendAudit({
          action: cmd.action,
          source: cmd.source,
          transport: current.activeTransport,
          label: cmd.label,
          ok: false,
          detail: msg,
        });
        return { ok: false, detail: msg };
      }
    },
    [appendAudit]
  );

  // Throttled real mouse forwarding when explicitly paired & enabled by user
  const sendGazePointerToDesktop = useCallback((normX: number, normY: number) => {
    const current = statusRef.current;
    if (
      current.activeTransport !== 'windows-agent' ||
      current.windowsStatus !== 'connected' ||
      !current.windowsPermissions.allowPointer ||
      !tokenRef.current
    ) {
      return;
    }
    const now = performance.now();
    if (now - lastPointerSentMsRef.current < 58) return;
    lastPointerSentMsRef.current = now;

    executeWindowsAgentCommand(current.windowsAgentUrl, tokenRef.current, {
      action: 'os_move_pointer',
      source: 'eye',
      label: 'Gaze Pointer Move',
      normX,
      normY,
      confirmed: false,
    }).catch(() => {
      // Drop silent frame errors gracefully; status poll tracks connection health
    });
  }, []);

  return {
    status,
    windowsTokenPresent: Boolean(windowsToken),
    forwardGazePointer,
    setForwardGazePointer,
    commandAudit,
    refreshStatus,
    connectWindowsAgent,
    disconnectWindowsAgent,
    setWindowsPermissions,
    openAndroidAccessibilitySettings,
    openAndroidOverlaySettings,
    dispatchDeviceCommand,
    sendGazePointerToDesktop,
  };
}

export type DeviceBridgeController = ReturnType<typeof useDeviceBridge>;
