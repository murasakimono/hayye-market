import React, { useEffect, useRef, useState } from 'react';
import { Award, Mail, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { api } from '../api';
import { fmtTry } from '../types';

interface Props {
  isAdmin: boolean;
  onToast: (msg: string) => void;
}

type FallingItem = {
  x: number;
  y: number;
  vy: number;
  kind: 'good' | 'gold' | 'heart' | 'bad';
  emoji: string;
  label: string;
};

const GOOD_EMOJIS = ['🎧', '👟', '💄', '📱', '☕', '🎮', '👜', '⌚'];
const BAD_ITEMS = [
  { emoji: '📈', label: 'Sahte Bindirim' },
  { emoji: '📦', label: 'Kırık Kargo' },
  { emoji: '❌', label: 'Stok Bitti' },
];

export const GamesHub: React.FC<Props> = ({ isAdmin, onToast }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [combo, setCombo] = useState(1);
  const [speedLvl, setSpeedLvl] = useState(1);
  const [lastScore, setLastScore] = useState<number | null>(null);
  const [lb, setLb] = useState<any>(null);
  const [sendingMail, setSendingMail] = useState(false);

  // Daily Guess state
  const [daily, setDaily] = useState<any>(null);
  const [guessInput, setGuessInput] = useState('');
  const [guessBusy, setGuessBusy] = useState(false);

  const stateRef = useRef({
    running: false,
    token: '',
    score: 0,
    lives: 3,
    combo: 1,
    streak: 0,
    speedLevel: 0,
    lastSpeedBumpAt: 0,
    basketX: 180,
    items: [] as FallingItem[],
    lastSpawn: 0,
    keys: { left: false, right: false },
  });

  const loadMeta = () => {
    api.getGameLeaderboard().then(setLb).catch(() => {});
    api.getDailyGuess().then(setDaily).catch(() => {});
  };

  useEffect(() => {
    loadMeta();
  }, []);

  const startNewGame = async () => {
    try {
      const { token } = await api.startGame();
      const s = stateRef.current;
      s.running = true;
      s.token = token;
      s.score = 0;
      s.lives = 3;
      s.combo = 1;
      s.streak = 0;
      s.speedLevel = 0;
      s.lastSpeedBumpAt = performance.now();
      s.items = [];
      s.lastSpawn = 0;
      s.basketX = 180;
      setScore(0);
      setLives(3);
      setCombo(1);
      setSpeedLvl(1);
      setLastScore(null);
      setPlaying(true);
    } catch (e) {
      onToast(String(e));
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') stateRef.current.keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') stateRef.current.keys.right = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') stateRef.current.keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') stateRef.current.keys.right = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 360;
    const H = 440;
    const basketW = 74;
    const basketY = H - 44;

    const finishGame = async () => {
      const s = stateRef.current;
      s.running = false;
      setPlaying(false);
      setLastScore(s.score);
      if (s.token && s.score > 0) {
        try {
          await api.submitGameScore(s.token, s.score);
          onToast(`Skorun kaydedildi: ${s.score} puan!`);
          loadMeta();
        } catch (e) {
          onToast(String(e));
        }
      }
    };

    const loop = (now: number) => {
      const s = stateRef.current;
      if (!s.running) return;

      // Her 30 saniyede bir hız artar!
      if (now - s.lastSpeedBumpAt >= 30_000) {
        s.lastSpeedBumpAt = now;
        s.speedLevel = Math.min(8, s.speedLevel + 1);
        setSpeedLvl(s.speedLevel + 1);
      }

      const speedMult = 1 + s.speedLevel * 0.25;
      const spawnInterval = Math.max(380, 920 - s.speedLevel * 70);

      if (s.keys.left) s.basketX -= 6.5;
      if (s.keys.right) s.basketX += 6.5;
      s.basketX = Math.max(basketW / 2, Math.min(W - basketW / 2, s.basketX));

      if (now - s.lastSpawn > spawnInterval) {
        s.lastSpawn = now;
        const r = Math.random();
        let item: FallingItem;
        if (r < 0.26) {
          const bad = BAD_ITEMS[Math.floor(Math.random() * BAD_ITEMS.length)];
          item = { x: 26 + Math.random() * (W - 52), y: -20, vy: (2.3 + Math.random() * 1.1) * speedMult, kind: 'bad', emoji: bad.emoji, label: bad.label };
        } else if (r < 0.31 && s.lives < 3) {
          item = { x: 26 + Math.random() * (W - 52), y: -20, vy: 2.5 * speedMult, kind: 'heart', emoji: '❤️', label: '+1 Can' };
        } else if (r < 0.44) {
          item = { x: 26 + Math.random() * (W - 52), y: -20, vy: (3.1 + Math.random() * 0.9) * speedMult, kind: 'gold', emoji: '⚡', label: 'Gerçek Dip' };
        } else {
          const em = GOOD_EMOJIS[Math.floor(Math.random() * GOOD_EMOJIS.length)];
          item = { x: 26 + Math.random() * (W - 52), y: -20, vy: (2.1 + Math.random() * 1.0) * speedMult, kind: 'good', emoji: em, label: '' };
        }
        s.items.push(item);
      }

      // Draw background
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#0A0D12';
      ctx.fillRect(0, 0, W, H);

      // Subtle grid
      ctx.strokeStyle = 'rgba(255,255,255,0.035)';
      for (let gx = 0; gx < W; gx += 40) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
      }

      // Update & draw falling items
      const nextItems: FallingItem[] = [];
      for (const it of s.items) {
        it.y += it.vy;
        const caught = Math.abs(it.x - s.basketX) < basketW / 2 + 12 && it.y >= basketY - 12 && it.y <= basketY + 24;
        if (caught) {
          if (it.kind === 'bad') {
            s.lives -= 1;
            s.streak = 0;
            s.combo = 1;
            // Yanlış yapınca hız geri yavaşlasın!
            s.speedLevel = Math.max(0, s.speedLevel - 1);
            s.lastSpeedBumpAt = now;
            setLives(s.lives);
            setCombo(1);
            setSpeedLvl(s.speedLevel + 1);
            if (s.lives <= 0) {
              finishGame();
              return;
            }
          } else if (it.kind === 'heart') {
            s.lives = Math.min(3, s.lives + 1);
            setLives(s.lives);
          } else {
            s.streak += 1;
            s.combo = s.streak >= 16 ? 5 : s.streak >= 8 ? 3 : s.streak >= 4 ? 2 : 1;
            const pts = (it.kind === 'gold' ? 35 : 10) * s.combo;
            s.score += pts;
            setScore(s.score);
            setCombo(s.combo);
          }
          continue;
        }
        if (it.y > H + 25) continue;
        nextItems.push(it);

        // Draw item bubble
        ctx.beginPath();
        ctx.arc(it.x, it.y, 18, 0, Math.PI * 2);
        ctx.fillStyle =
          it.kind === 'bad'
            ? 'rgba(244,63,94,0.22)'
            : it.kind === 'gold'
            ? 'rgba(16,185,129,0.28)'
            : 'rgba(255,255,255,0.08)';
        ctx.fill();
        ctx.font = '20px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(it.emoji, it.x, it.y + 1);
      }
      s.items = nextItems;

      // Draw basket
      ctx.fillStyle = '#10B981';
      ctx.beginPath();
      ctx.roundRect(s.basketX - basketW / 2, basketY, basketW, 24, 12);
      ctx.fill();
      ctx.fillStyle = '#07100C';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🛒 SEPET', s.basketX, basketY + 12);

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [playing]);

  const handlePointer = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const rel = ((clientX - rect.left) / rect.width) * 360;
    stateRef.current.basketX = Math.max(37, Math.min(323, rel));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left: Hayye Sepet Avı */}
      <div className="lg:col-span-7 rounded-3xl glass-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-editorial text-3xl leading-none">Hayye Sepet Avı</h2>
            <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
              Ay sonu 1. olan kazanana <strong>100 ₺ ödül</strong> • Her 30 sn’de hızlanır, yanlışta geri yavaşlar.
            </p>
          </div>
          <div className="flex items-center gap-2 font-mono-num text-xs">
            <span className="px-2.5 py-1 rounded-full" style={{ background: 'var(--surface-2)' }}>
              {'❤️'.repeat(Math.max(0, lives))}{'🖤'.repeat(Math.max(0, 3 - lives))}
            </span>
            <span className="px-2.5 py-1 rounded-full font-bold" style={{ background: 'color-mix(in srgb, var(--accent) 18%, transparent)', color: 'var(--accent)' }}>
              {score} pt {combo > 1 ? `• x${combo}` : ''}
            </span>
            <span className="px-2 py-1 rounded-full text-[10px]" style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}>
              Hız {speedLvl}
            </span>
          </div>
        </div>

        <div className="relative mx-auto max-w-[360px] rounded-2xl overflow-hidden touch-none select-none" style={{ border: '1px solid var(--border-strong)' }}>
          <canvas
            ref={canvasRef}
            width={360}
            height={440}
            className="w-full h-auto block cursor-ew-resize"
            onMouseMove={(e) => playing && handlePointer(e.clientX)}
            onTouchMove={(e) => {
              if (playing && e.touches[0]) handlePointer(e.touches[0].clientX);
            }}
          />
          {!playing && (
            <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center gap-3">
              {lastScore !== null && (
                <div className="text-emerald-400 font-mono-num text-2xl font-bold">
                  Oyun Bitti: {lastScore} Puan!
                </div>
              )}
              <div className="text-xs space-y-1 text-zinc-300">
                <div>🎧👟⚡ Ürünleri & Flaş İndirimleri topla</div>
                <div className="text-rose-300">📈 Sahte Bindirim, 📦 Kırık Kargo, ❌ Stok Bitti’den kaç!</div>
              </div>
              <button
                type="button"
                onClick={startNewGame}
                className="px-6 py-3 rounded-full text-sm font-bold flex items-center gap-2 cursor-pointer"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                {lastScore !== null ? <RotateCcw className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {lastScore !== null ? 'Tekrar Oyna' : 'Oyunu Başlat'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Right: Monthly Leaderboard + Daily Price Guess */}
      <div className="lg:col-span-5 space-y-5">
        {/* Leaderboard */}
        <div className="rounded-3xl glass-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span className="text-sm font-semibold">Aylık Liderlik ({lb?.month || '...'})</span>
            </div>
            {isAdmin && (
              <button
                type="button"
                disabled={sendingMail}
                onClick={async () => {
                  setSendingMail(true);
                  try {
                    const r = await api.sendMonthlyGameReport();
                    onToast(`Rapor hazırlandı (${r.mailStatus}) → info@murasakimono.com`);
                  } catch (e) {
                    onToast(String(e));
                  } finally {
                    setSendingMail(false);
                  }
                }}
                className="px-2.5 py-1 rounded-full text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
              >
                <Mail className="w-3 h-3" /> {sendingMail ? '...' : 'Kazananı Maille'}
              </button>
            )}
          </div>
          {lb?.champion && (
            <div className="px-3 py-2 rounded-xl text-xs bg-amber-500/15 border border-amber-400/30 text-amber-200">
              👑 Geçen Ayın Şampiyonu: <strong>{lb.champion.display_name}</strong> ({lb.champion.best_score} puan)
            </div>
          )}
          <div className="space-y-1.5">
            {(lb?.entries || []).length === 0 ? (
              <div className="text-xs py-4 text-center" style={{ color: 'var(--muted)' }}>
                Bu ay henüz skor yok — ilk rekoru sen kır!
              </div>
            ) : (
              (lb?.entries || []).map((e: any, idx: number) => (
                <div
                  key={e.user_id}
                  className="px-3 py-2 rounded-xl flex items-center justify-between text-xs"
                  style={{ background: 'var(--surface-2)' }}
                >
                  <span className="flex items-center gap-2 font-medium">
                    <span className="font-mono-num w-5 text-center">{idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}.`}</span>
                    {e.display_name}
                  </span>
                  <span className="font-mono-num font-bold" style={{ color: 'var(--accent)' }}>
                    {e.best_score} pt
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Günün Fiyat Tahmini */}
        {daily && (
          <div className="rounded-3xl glass-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <span className="text-sm font-semibold">Günün Fiyat Tahmini</span>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}>
                {daily.category}
              </span>
            </div>
            <div className="flex items-center gap-3">
              {daily.image_url && (
                <img src={daily.image_url} alt="" className="w-16 h-16 rounded-xl object-cover shrink-0 bg-white/5" />
              )}
              <div className="text-xs font-medium leading-snug">{daily.title}</div>
            </div>

            {daily.my_vote ? (
              <div className="space-y-2">
                <div className="p-3 rounded-xl text-xs" style={{ background: 'color-mix(in srgb, var(--accent) 14%, transparent)', border: '1px solid var(--border)' }}>
                  <div>Gerçek Fiyat: <strong className="font-mono-num">{fmtTry(daily.actual_try)}</strong></div>
                  <div className="mt-0.5">Senin Tahminin: <strong className="font-mono-num">{fmtTry(daily.my_vote.guess_try)}</strong> (Sapma: %{daily.my_vote.diff_pct})</div>
                </div>
                <div className="space-y-1">
                  {(daily.leaderboard || []).slice(0, 5).map((v: any, idx: number) => (
                    <div key={idx} className="flex justify-between text-[11px] px-2 py-1 rounded-lg" style={{ background: 'var(--surface-2)' }}>
                      <span>{idx + 1}. {v.display_name}</span>
                      <span className="font-mono-num">%{v.diff_pct} sapma</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const g = Number(guessInput);
                  if (!g || g <= 0) return;
                  setGuessBusy(true);
                  try {
                    await api.submitDailyGuess(g);
                    setGuessInput('');
                    loadMeta();
                    onToast('Tahminin kaydedildi!');
                  } catch (err) {
                    onToast(String(err));
                  } finally {
                    setGuessBusy(false);
                  }
                }}
                className="flex gap-2"
              >
                <input
                  type="number"
                  value={guessInput}
                  onChange={(e) => setGuessInput(e.target.value)}
                  placeholder="Kaç TL? (örn. 4500)"
                  className="flex-1 px-3.5 py-2 rounded-xl text-base sm:text-xs font-mono-num focus:outline-none"
                  style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                />
                <button
                  type="submit"
                  disabled={guessBusy}
                  className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  Tahmin Et
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
