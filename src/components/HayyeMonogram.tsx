import React, { useState } from 'react';
import { Volume2, VolumeX, X } from 'lucide-react';
import { api } from '../api';

export type MonogramMood = 'calm' | 'happy' | 'warning' | 'squint' | 'music';

interface Props {
  mood: MonogramMood;
  contextLine: string;
  confidence?: number;
}

export const HayyeMonogram: React.FC<Props> = ({ mood, contextLine, confidence = 65 }) => {
  const [tone, setTone] = useState<'sakin' | 'muhabir' | 'kanka' | 'off'>(() => {
    try { return (localStorage.getItem('hayye_voice_tone') as any) || 'sakin'; } catch { return 'sakin'; }
  });
  const [open, setOpen] = useState(false);
  const [spokenLine, setSpokenLine] = useState('');
  const [loading, setLoading] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  if (tone === 'off') {
    return (
      <button
        onClick={() => {
          setTone('sakin');
          try { localStorage.setItem('hayye_voice_tone', 'sakin'); } catch {}
        }}
        title="Hayye Canlı Monogram’ı Aç"
        className="fixed right-4 bottom-24 sm:bottom-20 z-30 w-9 h-9 rounded-full flex items-center justify-center text-xs opacity-50 hover:opacity-100 cursor-pointer"
        style={{ background: 'var(--surface)', border: '1px solid var(--border)', backdropFilter: 'blur(14px)' }}
      >
        H
      </button>
    );
  }

  const effectiveMood: MonogramMood = confidence < 50 ? 'squint' : mood;
  const ringColor =
    effectiveMood === 'warning'
      ? '#F43F5E'
      : effectiveMood === 'happy'
      ? '#10B981'
      : effectiveMood === 'music'
      ? '#A855F7'
      : 'var(--accent)';

  const handleTap = async () => {
    const next = !open;
    setOpen(next);
    if (next) {
      setSpokenLine(contextLine);
      if (tone !== 'sakin') {
        setLoading(true);
        try {
          const r = await api.rewriteVoice(contextLine, tone);
          if (r?.text) setSpokenLine(r.text);
        } catch {}
        setLoading(false);
      }
    }
  };

  const handleSpeak = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const u = new SpeechSynthesisUtterance(spokenLine || contextLine);
    u.lang = 'tr-TR';
    u.onend = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  };

  return (
    <div className="fixed right-4 bottom-24 sm:bottom-20 z-30 flex flex-col items-end gap-2">
      {/* Konuşma Balonu */}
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
              Hayye • {tone === 'sakin' ? 'Sakin' : tone === 'muhabir' ? 'Muhabir' : 'Hataylı Kanka'}
            </span>
            <div className="flex items-center gap-1">
              <button onClick={handleSpeak} className="p-1 rounded-full opacity-75 hover:opacity-100 cursor-pointer" title="Sesli dinle">
                {speaking ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
              <button onClick={() => setOpen(false)} className="p-1 rounded-full opacity-75 hover:opacity-100 cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="text-xs leading-relaxed" style={{ color: 'var(--ink)' }}>
            {loading ? 'Hayye düşünüyor...' : spokenLine || contextLine}
          </div>

          <div className="flex flex-wrap items-center gap-1 pt-1">
            {([
              { id: 'sakin', label: 'Sakin' },
              { id: 'muhabir', label: 'Muhabir' },
              { id: 'kanka', label: 'Kanka' },
              { id: 'off', label: 'Sustur' },
            ] as const).map((t) => (
              <button
                key={t.id}
                onClick={async () => {
                  setTone(t.id);
                  try { localStorage.setItem('hayye_voice_tone', t.id); } catch {}
                  if (t.id === 'off') { setOpen(false); return; }
                  if (t.id === 'sakin') { setSpokenLine(contextLine); return; }
                  setLoading(true);
                  const r = await api.rewriteVoice(contextLine, t.id).catch(() => null);
                  if (r?.text) setSpokenLine(r.text);
                  setLoading(false);
                }}
                className="px-2 py-0.5 rounded-full text-[10px] font-semibold cursor-pointer"
                style={{
                  background: tone === t.id ? 'var(--accent)' : 'var(--surface-2)',
                  color: tone === t.id ? 'var(--accent-ink)' : 'var(--muted)',
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 48px Sıvı Cam Canlı Monogram Küresi (Rive-uyumlu state girişi: mood, ringColor, confidence) */}
      <button
        onClick={handleTap}
        aria-label="Hayye Canlı Monogram"
        className={`relative w-12 h-12 rounded-full flex items-center justify-center cursor-pointer transition-transform hover:scale-105 active:scale-95 ${
          effectiveMood === 'happy' ? 'animate-bounce' : ''
        }`}
        style={{
          background: `radial-gradient(circle at 30% 25%, rgba(255,255,255,0.28), color-mix(in srgb, ${ringColor} 28%, #090C12) 70%)`,
          border: `1.5px solid ${ringColor}`,
          boxShadow: `0 8px 26px -6px ${ringColor}, inset 0 1px 2px rgba(255,255,255,0.35)`,
          backdropFilter: 'blur(16px)',
        }}
      >
        {/* İki göz çizgisi — duyguya göre şekil değiştirir */}
        <svg viewBox="0 0 36 36" className="w-8 h-8">
          {/* Hafif H monogram silüeti */}
          <path d="M10 10 V26 M26 10 V26 M10 18 H26" stroke="rgba(255,255,255,0.16)" strokeWidth="2" strokeLinecap="round" />
          {/* Göz çizgileri */}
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
