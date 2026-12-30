import { useEffect, useState } from 'react';
import { NihanLogo } from './NihanLogo';

export function SplashScreen() {
  const [phase, setPhase] = useState<'visible' | 'fading' | 'done'>(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return 'done';
    }
    return 'visible';
  });

  useEffect(() => {
    if (phase === 'done') return;
    const fadeTimer = window.setTimeout(() => setPhase('fading'), 480);
    const doneTimer = window.setTimeout(() => setPhase('done'), 840);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [phase]);

  if (phase === 'done') return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#070B19] text-white transition-opacity duration-300 ${
        phase === 'fading' ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div className="relative flex h-28 w-28 items-center justify-center">
        <span className="orb-active-ring absolute inset-0 rounded-full border border-violet-400/45" />
        <div className="relative rounded-3xl bg-[#101733] p-4 shadow-2xl shadow-violet-900/50 ring-1 ring-violet-400/30">
          <NihanLogo size={56} />
        </div>
      </div>

      <h1 className="mt-5 text-2xl font-semibold tracking-tight text-white">Nihan AI</h1>
      <p className="mt-1 text-xs tracking-wide text-violet-200/80">
        Hybrid Human Control System
      </p>
    </div>
  );
}
