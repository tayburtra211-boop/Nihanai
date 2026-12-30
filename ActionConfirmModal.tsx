import { AlertCircle, ExternalLink, ShieldCheck, X } from 'lucide-react';
import type { SuggestedAction } from '../types';

interface ActionConfirmModalProps {
  action: SuggestedAction | null;
  onCancel: () => void;
  onConfirm: (action: SuggestedAction) => void;
  busy?: boolean;
}

export function ActionConfirmModal({
  action,
  onCancel,
  onConfirm,
  busy = false,
}: ActionConfirmModalProps) {
  if (!action) return null;

  const isExternalLink = action.type === 'open_url' && typeof action.payload?.url === 'string';
  const safeUrl =
    isExternalLink && /^https:\/\//.test(String(action.payload?.url))
      ? String(action.payload?.url)
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#040611]/80 p-4 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="action-confirm-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-indigo-200 bg-white p-5 shadow-2xl shadow-indigo-950/20 dark:border-violet-300/20 dark:bg-[#101733] dark:shadow-black/60">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-600/12 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 id="action-confirm-title" className="text-base font-semibold text-indigo-950 dark:text-white">
                {action.type === 'device_command' ? 'Confirm OS Device Action' : 'Confirm Browser Action'}
              </h2>
              <p className="text-xs text-indigo-600/80 dark:text-indigo-muted">
                {action.type === 'device_command'
                  ? 'Operating-system level action outside browser sandbox'
                  : 'Explicit permission required before running'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="flex min-h-[44px] min-w-[44px] -mr-2 -mt-2 items-center justify-center rounded-xl text-indigo-500 transition-colors hover:bg-indigo-100 hover:text-indigo-950 dark:text-indigo-muted dark:hover:bg-white/5 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-indigo-200/80 bg-indigo-50/70 p-4 dark:border-violet-300/15 dark:bg-[#0a1026]">
          <div className="text-sm font-semibold text-indigo-950 dark:text-white">{action.label}</div>
          <p className="mt-1 text-sm text-indigo-800/90 dark:text-[#c4cee8]">{action.description}</p>

          {action.payload && Object.keys(action.payload).length > 0 && (
            <dl className="mt-3 space-y-1.5 border-t border-indigo-200/70 pt-3 text-xs dark:border-violet-300/10">
              {Object.entries(action.payload).map(([k, v]) => (
                <div key={k} className="flex items-start justify-between gap-3">
                  <dt className="font-mono text-indigo-600 dark:text-indigo-muted">{k}</dt>
                  <dd className="max-w-[70%] break-all text-right font-mono text-violet-800 dark:text-violet-200">
                    {String(v)}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        <div className="mt-3 flex items-start gap-2 text-xs text-amber-800 dark:text-amber-200/90">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            {action.type === 'device_command'
              ? 'This sends a real OS command to your paired Android Accessibility Service or Windows Desktop Agent only after you confirm.'
              : 'NIHAN AI never runs device actions automatically. Nothing executes until you confirm.'}
          </span>
        </div>

        <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="min-h-[44px] rounded-xl border border-indigo-200 bg-transparent px-4 py-2.5 text-sm font-medium text-indigo-800 transition-colors hover:bg-indigo-50 disabled:opacity-50 dark:border-violet-300/20 dark:text-[#d8e0f5] dark:hover:bg-white/5"
          >
            Cancel
          </button>

          {safeUrl ? (
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onConfirm(action)}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-violet-500"
            >
              <span>Open Link</span>
              <ExternalLink className="h-4 w-4" />
            </a>
          ) : (
            <button
              type="button"
              onClick={() => onConfirm(action)}
              disabled={busy}
              className="min-h-[44px] rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-violet-500 disabled:opacity-50"
            >
              {busy ? 'Running...' : 'Confirm & Run'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
