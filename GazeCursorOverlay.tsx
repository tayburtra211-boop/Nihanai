import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { GazeCursorSize } from '../types';

interface GazeCursorOverlayProps {
  visible: boolean;
  x: number;
  y: number;
  cursorSize: GazeCursorSize;
  progressPct: number;
  progressMode: 'dwell' | 'blink' | null;
  scrollDir: 'up' | 'down' | null;
  clickPulseId: number;
  hoveredLabel: string | null;
  bindCursorElement?: (el: HTMLDivElement | null) => void;
}

export function GazeCursorOverlay({
  visible,
  x,
  y,
  cursorSize,
  progressPct,
  progressMode,
  scrollDir,
  clickPulseId,
  hoveredLabel,
  bindCursorElement,
}: GazeCursorOverlayProps) {
  const [pulsing, setPulsing] = useState(false);

  useEffect(() => {
    if (clickPulseId === 0) return;
    setPulsing(true);
    const id = window.setTimeout(() => setPulsing(false), 300);
    return () => window.clearTimeout(id);
  }, [clickPulseId]);

  if (!visible) return null;

  const size = cursorSize === 'large' ? 56 : 40;
  const half = size / 2;
  const stroke = cursorSize === 'large' ? 3.8 : 3;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedPct = Math.min(100, Math.max(0, progressPct));
  const dashOffset = circumference * (1 - clampedPct / 100);

  const ringStrokeColor =
    progressMode === 'blink' ? '#A855F7' : '#10B981';

  return (
    <div
      ref={bindCursorElement}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[90] will-change-transform"
      style={{
        marginLeft: `-${half}px`,
        marginTop: `-${half}px`,
        transform: `translate3d(${x}px, ${y}px, 0)`,
      }}
    >
      <div
        className="relative flex items-center justify-center"
        style={{ width: `${size}px`, height: `${size}px` }}
      >
        {/* Outer visual reticle & dwell/blink click arc */}
        <svg width={size} height={size} className="-rotate-90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.35)]">
          <circle
            cx={half}
            cy={half}
            r={radius}
            fill={
              pulsing
                ? 'rgba(16, 185, 129, 0.30)'
                : hoveredLabel
                ? 'rgba(16, 185, 129, 0.14)'
                : 'rgba(124, 58, 237, 0.14)'
            }
            stroke={
              hoveredLabel
                ? 'rgba(52, 211, 153, 0.92)'
                : scrollDir
                ? 'rgba(56, 189, 248, 0.9)'
                : 'rgba(167, 139, 250, 0.88)'
            }
            strokeWidth={2.2}
          />
          {clampedPct > 0 && (
            <circle
              cx={half}
              cy={half}
              r={radius}
              fill="none"
              stroke={ringStrokeColor}
              strokeWidth={stroke}
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              strokeLinecap="round"
            />
          )}
        </svg>

        {/* High-contrast center reticle dot */}
        <span
          className={`absolute rounded-full transition-transform duration-150 ${
            cursorSize === 'large' ? 'h-3 w-3' : 'h-2.5 w-2.5'
          } ${
            pulsing
              ? 'scale-150 bg-emerald-400'
              : hoveredLabel
              ? 'bg-emerald-400'
              : scrollDir
              ? 'bg-sky-400'
              : 'bg-violet-400'
          }`}
        />

        {/* Directional edge-scroll chevron */}
        {scrollDir === 'up' && (
          <div className="absolute -top-5 left-1/2 -translate-x-1/2 rounded-full bg-sky-600/90 p-0.5 text-white shadow">
            <ChevronUp className="h-3.5 w-3.5" />
          </div>
        )}
        {scrollDir === 'down' && (
          <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 rounded-full bg-sky-600/90 p-0.5 text-white shadow">
            <ChevronDown className="h-3.5 w-3.5" />
          </div>
        )}

        {/* Hovered element label directly beneath cursor */}
        {hoveredLabel && (
          <div
            className="absolute left-1/2 max-w-[180px] -translate-x-1/2 truncate rounded-lg bg-[#0d142c]/95 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200 shadow-lg ring-1 ring-emerald-400/45 whitespace-nowrap"
            style={{ top: `${size + 6}px` }}
          >
            {hoveredLabel}
          </div>
        )}
      </div>
    </div>
  );
}
