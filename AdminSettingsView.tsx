import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { AdminRuntimeConfig, AppSettings, ThinkingLevel } from '../types';
import { apiUrl } from '../lib/api';

interface AdminStatusResponse {
  envConfigured: boolean;
  claimed: boolean;
  setupRequired: boolean;
}

interface AdminOverviewResponse {
  config: AdminRuntimeConfig;
  server: {
    model: string;
    geminiConfigured: boolean;
    envAdminConfigured: boolean;
    startedAt: string;
    uptimeSeconds: number;
    activeAdminSessions: number;
    chatRequests: number;
    chatErrors: number;
    intentChecks: number;
  };
}

interface AdminSettingsViewProps {
  settings: AppSettings;
  adminToken: string | null;
  onAdminTokenChange: (token: string | null) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onRefreshHealth: () => void;
  onClearAllHistory: () => void;
  onClearVoiceHistory: () => void;
}

function formatUptime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m ${seconds % 60}s`;
  const hours = Math.floor(mins / 60);
  return `${hours}h ${mins % 60}m`;
}

export function AdminSettingsView({
  settings,
  adminToken,
  onAdminTokenChange,
  onUpdateSettings,
  onRefreshHealth,
  onClearAllHistory,
  onClearVoiceHistory,
}: AdminSettingsViewProps) {
  const isBn = settings.uiLanguage === 'bn';

  const [status, setStatus] = useState<AdminStatusResponse | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);

  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [draftConfig, setDraftConfig] = useState<AdminRuntimeConfig | null>(null);
  const [confirmReset, setConfirmReset] = useState<'none' | 'chats' | 'voice'>('none');

  const fetchStatus = useCallback(async () => {
    setLoadingStatus(true);
    setStatusError(null);
    try {
      const res = await fetch(apiUrl('/api/admin/status'), { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as AdminStatusResponse;
      setStatus(data);
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? err.message
          : isBn
          ? 'অ্যাডমিন স্ট্যাটাস লোড করা যায়নি।'
          : 'Could not reach the admin server endpoint.'
      );
    } finally {
      setLoadingStatus(false);
    }
  }, [isBn]);

  const fetchOverview = useCallback(
    async (token: string) => {
      setLoadingOverview(true);
      setAuthError(null);
      try {
        const res = await fetch(apiUrl('/api/admin/overview'), {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        if (res.status === 401) {
          onAdminTokenChange(null);
          setOverview(null);
          setDraftConfig(null);
          setAuthError(
            isBn
              ? 'সেশন শেষ হয়েছে। আবার সাইন ইন করুন।'
              : 'Admin session expired. Please sign in again.'
          );
          return;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as AdminOverviewResponse;
        setOverview(data);
        setDraftConfig(data.config);
      } catch (err) {
        setAuthError(
          err instanceof Error ? err.message : 'Failed to load server overview.'
        );
      } finally {
        setLoadingOverview(false);
      }
    },
    [isBn, onAdminTokenChange]
  );

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    if (adminToken) {
      fetchOverview(adminToken);
    } else {
      setOverview(null);
      setDraftConfig(null);
    }
  }, [adminToken, fetchOverview]);

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passcode.trim().length < 6) {
      setAuthError(
        isBn
          ? 'অন্তত ৬ অক্ষরের পাসকোড দিন।'
          : 'Choose a passcode with at least 6 characters.'
      );
      return;
    }
    if (passcode !== confirmPasscode) {
      setAuthError(isBn ? 'দুইটি পাসকোড মেলেনি।' : 'Passcodes do not match.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch(apiUrl('/api/admin/setup'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcode.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Setup failed (HTTP ${res.status}).`);
      }
      setPasscode('');
      setConfirmPasscode('');
      onAdminTokenChange(data.token);
      setNotice(
        isBn
          ? 'অ্যাডমিন পাসকোড সেট হয়েছে। সার্ভার রিস্টার্টের পর ধরে রাখতে Secrets-এ ADMIN_PASSCODE যুক্ত করুন।'
          : 'Admin passcode claimed for this server session. Set ADMIN_PASSCODE in Secrets to persist across restarts.'
      );
      fetchStatus();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Setup failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!passcode.trim()) {
      setAuthError(isBn ? 'পাসকোড লিখুন।' : 'Enter your admin passcode.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch(apiUrl('/api/admin/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcode.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Sign-in failed (HTTP ${res.status}).`);
      }
      setPasscode('');
      onAdminTokenChange(data.token);
      setNotice(null);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid passcode.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    if (adminToken) {
      try {
        await fetch(apiUrl('/api/admin/logout'), {
          method: 'POST',
          headers: { Authorization: `Bearer ${adminToken}` },
        });
      } catch {
        // Clear local memory token regardless
      }
    }
    onAdminTokenChange(null);
    setOverview(null);
    setDraftConfig(null);
    setNotice(null);
  };

  const handleSaveConfig = async (patch: Partial<AdminRuntimeConfig>) => {
    if (!adminToken) return;
    setSavingConfig(true);
    setAuthError(null);
    setNotice(null);
    try {
      const res = await fetch(apiUrl('/api/admin/config'), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(patch),
      });
      if (res.status === 401) {
        onAdminTokenChange(null);
        setAuthError(isBn ? 'সেশন শেষ হয়েছে।' : 'Session expired. Please sign in again.');
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setDraftConfig(data.config);
      setOverview((prev) => (prev ? { ...prev, config: data.config } : prev));
      setNotice(isBn ? 'সার্ভার সেটিংস সংরক্ষিত হয়েছে।' : 'Server settings saved and enforced.');
      onRefreshHealth();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not update settings.');
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-4 py-5 lg:px-8 lg:py-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#11162C] dark:text-white">
              {isBn ? 'অ্যাডমিন সেটিংস' : 'Admin Settings'}
            </h1>
            <p className="mt-1 text-sm text-[#4E567A] dark:text-[#9AA8CC]">
              {isBn
                ? 'সার্ভার-যাচাইকৃত সুরক্ষিত কন্ট্রোল প্যানেল। সেশন টোকেন শুধু মেমোরিতে থাকে।'
                : 'Server-verified controls for Gemini availability, safety limits, and live request counts. Session tokens stay strictly in memory.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {adminToken && (
              <>
                <button
                  type="button"
                  onClick={() => fetchOverview(adminToken)}
                  disabled={loadingOverview}
                  className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3.5 text-xs font-medium text-[#11162C] hover:bg-indigo-50 dark:border-violet-300/20 dark:bg-[#0d142c] dark:text-violet-100 dark:hover:bg-white/5"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingOverview ? 'animate-spin' : ''}`} />
                  <span>{isBn ? 'রিফ্রেশ' : 'Refresh'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 text-xs font-medium text-white hover:bg-rose-500"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>{isBn ? 'লক করুন' : 'Lock Panel'}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {loadingStatus && (
          <div className="flex items-center gap-2 rounded-2xl border border-indigo-200/80 bg-white p-5 text-sm text-[#4E567A] dark:border-violet-300/15 dark:bg-[#0d142c] dark:text-[#9AA8CC]">
            <Loader2 className="h-4 w-4 animate-spin text-violet-500" />
            <span>{isBn ? 'অ্যাডমিন স্ট্যাটাস যাচাই হচ্ছে...' : 'Checking server admin status...'}</span>
          </div>
        )}

        {statusError && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-rose-400/40 bg-rose-50 p-4 text-sm text-rose-800 dark:bg-rose-950/30 dark:text-rose-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
            <div className="space-y-1">
              <div className="font-semibold">{isBn ? 'অ্যাডমিন সার্ভার সংযুক্ত নয়' : 'Admin endpoint unreachable'}</div>
              <p className="text-xs">{statusError}</p>
              <button
                type="button"
                onClick={fetchStatus}
                className="mt-1 inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-rose-600 px-3 text-xs font-medium text-white hover:bg-rose-500"
              >
                {isBn ? 'আবার চেষ্টা করুন' : 'Retry'}
              </button>
            </div>
          </div>
        )}

        {authError && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-400/40 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:bg-rose-950/30 dark:text-rose-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
            <span>{authError}</span>
          </div>
        )}

        {notice && (
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-400/40 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{notice}</span>
          </div>
        )}

        {/* Locked / First-Run Setup States */}
        {!loadingStatus && !statusError && !adminToken && status && (
          <section className="rounded-2xl border border-indigo-200/80 bg-white p-6 dark:border-violet-300/15 dark:bg-[#0d142c]">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-600/12 text-violet-700 dark:bg-violet-500/18 dark:text-violet-300">
                {status.setupRequired ? (
                  <KeyRound className="h-5 w-5" />
                ) : (
                  <Lock className="h-5 w-5" />
                )}
              </div>
              <div>
                <h2 className="text-base font-semibold text-[#11162C] dark:text-white">
                  {status.setupRequired
                    ? isBn
                      ? 'প্রথমবার অ্যাডমিন পাসকোড সেট করুন'
                      : 'First-Run Admin Setup'
                    : isBn
                    ? 'অ্যাডমিন সাইন ইন'
                    : 'Admin Sign In'}
                </h2>
                <p className="text-xs text-[#4E567A] dark:text-[#9AA8CC]">
                  {status.setupRequired
                    ? isBn
                      ? 'সার্ভারে এখনো ADMIN_PASSCODE সেট করা হয়নি। নিরাপদ অ্যাক্সেসের জন্য একটি পাসকোড তৈরি করুন।'
                      : 'No ADMIN_PASSCODE secret is set yet. Claim a one-time passcode on the server to unlock Admin Settings.'
                    : status.envConfigured
                    ? isBn
                      ? 'সার্ভারের ADMIN_PASSCODE সিক্রেট দিয়ে সাইন ইন করুন।'
                      : 'Protected by server environment ADMIN_PASSCODE.'
                    : isBn
                    ? 'আগে সেট করা অ্যাডমিন পাসকোড দিয়ে সাইন ইন করুন।'
                    : 'Enter the claimed server admin passcode to continue.'}
                </p>
              </div>
            </div>

            <form
              onSubmit={status.setupRequired ? handleSetup : handleLogin}
              className="mt-5 max-w-md space-y-4"
            >
              <div>
                <label
                  htmlFor="admin-passcode"
                  className="block text-xs font-medium text-[#4E567A] dark:text-[#9AA8CC]"
                >
                  {isBn ? 'অ্যাডমিন পাসকোড' : 'Admin passcode'}
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="admin-passcode"
                    type={showPasscode ? 'text' : 'password'}
                    autoComplete={status.setupRequired ? 'new-password' : 'current-password'}
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder={isBn ? 'কমপক্ষে ৬ অক্ষর' : 'At least 6 characters'}
                    className="min-h-[44px] w-full rounded-xl border border-indigo-200 bg-[#f8f7ff] pl-3.5 pr-11 text-sm text-[#11162C] focus:border-violet-500 focus:outline-none dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode((v) => !v)}
                    aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                    className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#4E567A] hover:bg-indigo-100 dark:text-[#9AA8CC] dark:hover:bg-white/10"
                  >
                    {showPasscode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {status.setupRequired && (
                <div>
                  <label
                    htmlFor="admin-passcode-confirm"
                    className="block text-xs font-medium text-[#4E567A] dark:text-[#9AA8CC]"
                  >
                    {isBn ? 'পাসকোড নিশ্চিত করুন' : 'Confirm passcode'}
                  </label>
                  <input
                    id="admin-passcode-confirm"
                    type={showPasscode ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPasscode}
                    onChange={(e) => setConfirmPasscode(e.target.value)}
                    placeholder={isBn ? 'পাসকোড আবার লিখুন' : 'Re-enter passcode'}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-indigo-200 bg-[#f8f7ff] px-3.5 text-sm text-[#11162C] focus:border-violet-500 focus:outline-none dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 text-sm font-medium text-white transition-colors hover:bg-violet-500 disabled:opacity-60"
              >
                {authBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShieldCheck className="h-4 w-4" />
                )}
                <span>
                  {status.setupRequired
                    ? isBn
                      ? 'পাসকোড সেট ও আনলক করুন'
                      : 'Set Passcode & Unlock'
                    : isBn
                    ? 'সাইন ইন করুন'
                    : 'Unlock Admin Settings'}
                </span>
              </button>
            </form>
          </section>
        )}

        {/* Authenticated Admin Console */}
        {adminToken && overview && draftConfig && (
          <div className="space-y-5">
            {/* Live Server Overview */}
            <section className="rounded-2xl border border-indigo-200/80 bg-white p-5 dark:border-violet-300/15 dark:bg-[#0d142c]">
              <h2 className="text-sm font-semibold text-[#11162C] dark:text-white">
                {isBn ? 'সার্ভারের বাস্তব তথ্য' : 'Live Server Overview'}
              </h2>
              <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
                <div>
                  <div className="text-xs text-[#4E567A] dark:text-[#9AA8CC]">
                    {isBn ? 'Gemini মডেল' : 'Gemini model'}
                  </div>
                  <div className="mt-1 font-mono text-sm font-semibold text-[#11162C] dark:text-white">
                    {overview.server.model}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#4E567A] dark:text-[#9AA8CC]">
                    {isBn ? 'API কী স্ট্যাটাস' : 'API key'}
                  </div>
                  <div
                    className={`mt-1 text-sm font-semibold ${
                      overview.server.geminiConfigured
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {overview.server.geminiConfigured
                      ? isBn
                        ? 'কনফিগার করা আছে'
                        : 'Configured'
                      : isBn
                      ? 'সেট করা নেই'
                      : 'Missing'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#4E567A] dark:text-[#9AA8CC]">
                    {isBn ? 'সার্ভার আপটাইম' : 'Server uptime'}
                  </div>
                  <div className="mt-1 text-sm font-semibold text-[#11162C] tabular-nums dark:text-white">
                    {formatUptime(overview.server.uptimeSeconds)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#4E567A] dark:text-[#9AA8CC]">
                    {isBn ? 'চ্যাট রিকোয়েস্ট' : 'Chat requests'}
                  </div>
                  <div className="mt-1 text-sm font-semibold text-[#11162C] tabular-nums dark:text-white">
                    {overview.server.chatRequests}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#4E567A] dark:text-[#9AA8CC]">
                    {isBn ? 'ব্যর্থ রিকোয়েস্ট' : 'Failed requests'}
                  </div>
                  <div className="mt-1 text-sm font-semibold text-[#11162C] tabular-nums dark:text-white">
                    {overview.server.chatErrors}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#4E567A] dark:text-[#9AA8CC]">
                    {isBn ? 'অ্যাকশন-ইনটেন্ট চেক' : 'Intent checks'}
                  </div>
                  <div className="mt-1 text-sm font-semibold text-[#11162C] tabular-nums dark:text-white">
                    {overview.server.intentChecks}
                  </div>
                </div>
              </div>
              {!overview.server.envAdminConfigured && (
                <p className="mt-4 border-t border-indigo-100 pt-3 text-xs text-amber-800 dark:border-violet-300/10 dark:text-amber-200">
                  {isBn
                    ? 'স্থায়ী সুরক্ষার জন্য Settings → Secrets-এ ADMIN_PASSCODE যুক্ত করুন।'
                    : 'Add ADMIN_PASSCODE in Settings > Secrets so your admin passcode persists across server restarts.'}
                </p>
              )}
            </section>

            {/* Enforced Server Runtime Policies */}
            <section className="rounded-2xl border border-indigo-200/80 bg-white p-5 space-y-4 dark:border-violet-300/15 dark:bg-[#0d142c]">
              <h2 className="text-sm font-semibold text-[#11162C] dark:text-white">
                {isBn ? 'Gemini রানটাইম নীতিমালা' : 'Enforced Gemini Runtime Controls'}
              </h2>

              <div className="divide-y divide-indigo-100 dark:divide-violet-300/10">
                <label className="flex cursor-pointer items-center justify-between gap-4 py-3">
                  <div>
                    <div className="text-sm font-medium text-[#11162C] dark:text-white">
                      {isBn ? 'Gemini অনলাইন চ্যাট চালু রাখুন' : 'Enable Gemini online chat'}
                    </div>
                    <div className="text-xs text-[#4E567A] dark:text-[#9AA8CC]">
                      {isBn
                        ? 'বন্ধ করলে সব চ্যাট অফলাইন মোডে কাজ করবে।'
                        : 'When paused, /api/chat routes return maintenance notice and users can continue offline.'}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={draftConfig.geminiEnabled}
                    disabled={savingConfig}
                    onChange={(e) => handleSaveConfig({ geminiEnabled: e.target.checked })}
                    className="h-5 w-5 accent-violet-600"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-4 py-3">
                  <div>
                    <div className="text-sm font-medium text-[#11162C] dark:text-white">
                      {isBn ? 'AI অ্যাকশন-ইনটেন্ট শনাক্তকরণ' : 'Enable AI action-intent detection'}
                    </div>
                    <div className="text-xs text-[#4E567A] dark:text-[#9AA8CC]">
                      {isBn
                        ? 'টাইমার বা নেভিগেশন সাজেশন তৈরি করতে সাহায্য করে (সবসময় ইউজার কনফার্মেশন লাগে)।'
                        : 'Suggests browser-safe timers or navigation buttons (still always requires user confirmation).'}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={draftConfig.allowActionIntent}
                    disabled={savingConfig}
                    onChange={(e) => handleSaveConfig({ allowActionIntent: e.target.checked })}
                    className="h-5 w-5 accent-violet-600"
                  />
                </label>

                <div className="grid grid-cols-1 gap-4 py-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="admin-thinking"
                      className="block text-xs font-medium text-[#4E567A] dark:text-[#9AA8CC]"
                    >
                      {isBn ? 'Gemini থিংকিং লেভেল' : 'Gemini thinking level'}
                    </label>
                    <select
                      id="admin-thinking"
                      value={draftConfig.thinkingLevel}
                      disabled={savingConfig}
                      onChange={(e) =>
                        handleSaveConfig({ thinkingLevel: e.target.value as ThinkingLevel })
                      }
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-indigo-200 bg-[#f8f7ff] px-3 text-sm text-[#11162C] focus:border-violet-500 focus:outline-none dark:border-violet-300/20 dark:bg-[#080d1f] dark:text-white"
                    >
                      <option value="minimal">Minimal (fastest)</option>
                      <option value="low">Low (balanced default)</option>
                      <option value="medium">Medium (deeper reasoning)</option>
                    </select>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs text-[#4E567A] dark:text-[#9AA8CC]">
                      <span>{isBn ? 'সর্বোচ্চ মেসেজ দৈর্ঘ্য' : 'Max message length'}</span>
                      <span className="font-mono font-medium text-[#11162C] tabular-nums dark:text-white">
                        {draftConfig.maxMessageLength}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={500}
                      max={6000}
                      step={500}
                      value={draftConfig.maxMessageLength}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          maxMessageLength: Number(e.target.value),
                        })
                      }
                      onMouseUp={() =>
                        handleSaveConfig({ maxMessageLength: draftConfig.maxMessageLength })
                      }
                      onTouchEnd={() =>
                        handleSaveConfig({ maxMessageLength: draftConfig.maxMessageLength })
                      }
                      onBlur={() =>
                        handleSaveConfig({ maxMessageLength: draftConfig.maxMessageLength })
                      }
                      className="mt-3 w-full accent-violet-600"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Local Safety & Data Maintenance */}
            <section className="rounded-2xl border border-indigo-200/80 bg-white p-5 space-y-4 dark:border-violet-300/15 dark:bg-[#0d142c]">
              <h2 className="text-sm font-semibold text-[#11162C] dark:text-white">
                {isBn ? 'সুরক্ষা ও লোকাল ডেটা' : 'Safety & Local Data Maintenance'}
              </h2>

              <label className="flex cursor-pointer items-center justify-between gap-4 py-1">
                <div>
                  <div className="text-sm font-medium text-[#11162C] dark:text-white">
                    {isBn ? 'হ্যান্ড জেসচার অ্যাকশন সাজেশন' : 'Gesture action suggestions'}
                  </div>
                  <div className="text-xs text-[#4E567A] dark:text-[#9AA8CC]">
                    {isBn
                      ? 'সব অ্যাকশন চালানোর আগে ইউজার কনফার্মেশন বাধ্যতামূলক।'
                      : 'Allows hand gestures to propose confirmed browser actions.'}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.gestureActionsEnabled}
                  onChange={(e) =>
                    onUpdateSettings({ gestureActionsEnabled: e.target.checked })
                  }
                  className="h-5 w-5 accent-violet-600"
                />
              </label>

              <div className="flex flex-wrap gap-2.5 border-t border-indigo-100 pt-4 dark:border-violet-300/10">
                {confirmReset === 'none' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setConfirmReset('chats')}
                      className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-4 text-xs font-medium text-rose-700 hover:bg-rose-600 hover:text-white dark:border-rose-400/30 dark:bg-rose-950/30 dark:text-rose-200"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{isBn ? 'সব চ্যাট মুছুন' : 'Clear all chats'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset('voice')}
                      className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-4 text-xs font-medium text-rose-700 hover:bg-rose-600 hover:text-white dark:border-rose-400/30 dark:bg-rose-950/30 dark:text-rose-200"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{isBn ? 'ভয়েস হিস্ট্রি মুছুন' : 'Clear voice history'}</span>
                    </button>
                  </>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#11162C] dark:text-white">
                    <span>
                      {confirmReset === 'chats'
                        ? isBn
                          ? 'সব সংরক্ষিত চ্যাট স্থায়ীভাবে মুছে ফেলতে নিশ্চিত করুন।'
                          : 'Confirm permanently clearing all saved chats?'
                        : isBn
                        ? 'সব ভয়েস কমান্ড হিস্ট্রি মুছে ফেলতে নিশ্চিত করুন।'
                        : 'Confirm clearing all voice command history?'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirmReset === 'chats') onClearAllHistory();
                        else onClearVoiceHistory();
                        setConfirmReset('none');
                        setNotice(
                          isBn ? 'নির্বাচিত লোকাল ডেটা মুছে ফেলা হয়েছে।' : 'Selected local data cleared.'
                        );
                      }}
                      className="min-h-[36px] rounded-lg bg-rose-600 px-3 font-medium text-white hover:bg-rose-500"
                    >
                      {isBn ? 'হ্যাঁ, মুছুন' : 'Confirm'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset('none')}
                      className="min-h-[36px] rounded-lg border border-indigo-200 px-3 font-medium text-[#4E567A] dark:border-violet-300/20 dark:text-[#9AA8CC]"
                    >
                      {isBn ? 'বাতিল' : 'Cancel'}
                    </button>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
