export type OrbState = 'idle' | 'waiting' | 'listening' | 'thinking' | 'speaking' | 'offline';

interface AssistantOrbProps {
  state: OrbState;
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}

const STATE_LABELS: Record<OrbState, string> = {
  idle: 'Ready',
  waiting: 'Waiting for wake phrase',
  listening: 'Listening…',
  thinking: 'Thinking…',
  speaking: 'Speaking…',
  offline: 'Offline Mode',
};

export function AssistantOrb({ state, size = 'lg', label }: AssistantOrbProps) {
  const dims =
    size === 'sm' ? 'h-12 w-12' : size === 'md' ? 'h-20 w-20' : 'h-28 w-28 sm:h-32 sm:w-32';

  const coreGradient =
    state === 'listening'
      ? 'from-rose-500 via-fuchsia-500 to-violet-600'
      : state === 'speaking'
      ? 'from-emerald-400 via-violet-500 to-indigo-600'
      : state === 'offline'
      ? 'from-amber-400 via-violet-500 to-indigo-700'
      : 'from-violet-400 via-purple-600 to-indigo-700';

  const showPulse = state === 'listening' || state === 'speaking' || state === 'thinking';

  return (
    <div className="flex flex-col items-center">
      <div className={`relative flex items-center justify-center ${dims}`}>
        {showPulse && (
          <div
            className={`orb-active-ring absolute inset-0 rounded-full border ${
              state === 'listening'
                ? 'border-rose-400/60'
                : state === 'speaking'
                ? 'border-emerald-400/55'
                : 'border-violet-400/55'
            }`}
            aria-hidden="true"
          />
        )}

        {/* Outer rotating orbital ring */}
        <div
          className={`orb-spin absolute inset-0 rounded-full border border-violet-400/35 ${
            state === 'thinking' ? 'border-t-violet-300 border-r-indigo-400 border-b-transparent' : ''
          }`}
          style={{
            background:
              'conic-gradient(from 0deg, rgba(167,139,250,0.32), rgba(79,70,229,0.08), rgba(167,139,250,0.32))',
            WebkitMaskImage: 'radial-gradient(closest-side, transparent 84%, black 85%)',
            maskImage: 'radial-gradient(closest-side, transparent 84%, black 85%)',
          }}
          aria-hidden="true"
        />

        {/* Inner glowing core */}
        <div
          className={`orb-breathe relative flex h-[72%] w-[72%] items-center justify-center rounded-full bg-gradient-to-br ${coreGradient} shadow-lg shadow-violet-700/35`}
        >
          <div className="h-[58%] w-[58%] rounded-full bg-white/20 backdrop-blur-sm" />
          <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.42),transparent_55%)]" />
        </div>
      </div>

      {label !== undefined ? (
        <span className="mt-2.5 text-xs font-medium text-[#4E567A] dark:text-[#b4c0e0]">
          {label}
        </span>
      ) : size !== 'sm' ? (
        <span className="mt-2.5 text-xs font-medium text-[#4E567A] dark:text-[#b4c0e0]">
          {STATE_LABELS[state]}
        </span>
      ) : null}
    </div>
  );
}
