import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

export type MonogramMood = 'calm' | 'happy' | 'warning' | 'squint' | 'music';

interface Props {
  mood: MonogramMood;
  contextLine: string;
  confidence?: number | null;
  onOpenMarket?: () => void;
}

export const HayyeMonogram: React.FC<Props> = ({ mood, contextLine, confidence = null, onOpenMarket }) => {
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [scrolling, setScrolling] = useState(false);
  const [pulseOnce, setPulseOnce] = useState(true);
  const holdTimer = useRef<number | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setPulseOnce(false), 2600);
    return () => window.clearTimeout(t);
  }, [mood]);

  useEffect(() => {
    let scrollTimer: number | null = null;
    const onScroll = () => {
      setScrolling(true);
      if (scrollTimer) window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(() => setScrolling(false), 380);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (scrollTimer) window.clearTimeout(scrollTimer);
    };
  }, []);

  if (dismissed) return null;

  const effectiveMood: MonogramMood = confidence != null && confidence < 50 ? 'squint' : mood;
  const ringColor =
    effectiveMood === 'warning'
      ? '#F43F5E'
      : effectiveMood === 'happy'
      ? '#10B981'
      : effectiveMood === 'music'
      ? '#A855F7'
      : 'var(--accent)';

  return (
    <div
      className={`fixed right-3 sm:right-4 z-30 flex flex-col items-end gap-2 transition-opacity duration-200 ${
        scrolling && !open ? 'opacity-25 sm:opacity-70 pointer-events-none' : 'opacity-90 hover:opacity-100'
      }`}
      style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 88px)' }}
    >
      {open && (
        <div
          className="w-72 sm:w-80 p-3.5 rounded-3xl shadow-2xl space-y-2.5"
          style={{
            background: 'var(--surface-solid)',
            border: `1px solid ${ringColor}`,
            boxShadow: '0 20px 50px -12px rgba(0,0,0,0.65)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold flex items-center gap-1.5" style={{ color: ringColor }}>
              <span className="w-2 h-2 rounded-full" style={{ background: ringColor }} />
              Hayye
            </span>
            <button
              onClick={() => setOpen(false)}
              aria-label="Hayye balonunu kapat"
              className="p-1 rounded-full opacity-75 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="text-xs leading-relaxed" style={{ color: 'var(--ink)' }}>
            {contextLine}
          </div>
          <div className="flex items-center justify-between gap-2 pt-1">
            {onOpenMarket && (
              <button
                onClick={() => {
                  setOpen(false);
                  onOpenMarket();
                }}
                className="px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                🧭 Piyasa Özetini Aç
              </button>
            )}
            <button
              onClick={() => setDismissed(true)}
              className="text-[10px] opacity-60 hover:opacity-100 cursor-pointer ml-auto"
              style={{ color: 'var(--muted)' }}
            >
              Bu oturumda gizle
            </button>
          </div>
        </div>
      )}

      {/* Mobilde 40px, masaüstünde 46px yarı saydam küre; uzun basınca gizlenir */}
      <button
        onClick={() => setOpen((v) => !v)}
        onPointerDown={() => {
          holdTimer.current = window.setTimeout(() => setDismissed(true), 750);
        }}
        onPointerUp={() => {
          if (holdTimer.current) window.clearTimeout(holdTimer.current);
        }}
        onPointerLeave={() => {
          if (holdTimer.current) window.clearTimeout(holdTimer.current);
        }}
        aria-label="Hayye Canlı Monogram"
        title="Hayye özeti (uzun bas: gizle)"
        className={`relative w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center cursor-pointer transition-transform hover:scale-105 active:scale-95 ${
          pulseOnce && effectiveMood === 'happy' ? 'motion-safe:animate-pulse' : ''
        }`}
        style={{
          background: `radial-gradient(circle at 30% 25%, rgba(255,255,255,0.24), color-mix(in srgb, ${ringColor} 24%, #090C12) 72%)`,
          border: `1.5px solid ${ringColor}`,
          boxShadow: `0 6px 22px -6px ${ringColor}, inset 0 1px 2px rgba(255,255,255,0.32)`,
          backdropFilter: 'blur(14px)',
        }}
      >
        <svg viewBox="0 0 36 36" className="w-7 h-7 sm:w-8 sm:h-8" aria-hidden="true">
          <path d="M10 10 V26 M26 10 V26 M10 18 H26" stroke="rgba(255,255,255,0.16)" strokeWidth="2" strokeLinecap="round" />
          {effectiveMood === 'warning' ? (
            <>
              <line x1="10" y1="15" x2="16" y2="17" stroke="#FFF" strokeWidth="2.4" strokeLinecap="round" />
              <line x1="26" y1="15" x2="20" y2="17" stroke="#FFF" strokeWidth="2.4" strokeLinecap="round" />
            </>
          ) : effectiveMood === 'squint' ? (
            <>
              <line x1="10" y1="18" x2="16" y2="18" stroke="#FFF" strokeWidth="2" strokeLinecap="round" />
              <line x1="20" y1="18" x2="26" y2="18" stroke="#FFF" strokeWidth="2" strokeLinecap="round" />
            </>
          ) : effectiveMood === 'happy' ? (
            <>
              <path d="M10 19 Q13 14 16 19" fill="none" stroke="#FFF" strokeWidth="2.3" strokeLinecap="round" />
              <path d="M20 19 Q23 14 26 19" fill="none" stroke="#FFF" strokeWidth="2.3" strokeLinecap="round" />
            </>
          ) : (
            <>
              <line x1="12" y1="14" x2="12" y2="21" stroke="#FFF" strokeWidth="2.5" strokeLinecap="round" />
              <line x1="24" y1="14" x2="24" y2="21" stroke="#FFF" strokeWidth="2.5" strokeLinecap="round" />
            </>
          )}
        </svg>
      </button>
    </div>
  );
};
