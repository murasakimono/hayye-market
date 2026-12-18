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
  rot: number;
  vrot: number;
  kind: 'good' | 'gold' | 'heart' | 'bad';
  emoji: string;
  label: string;
};

type FloatFx = {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
};

const GOOD_ITEMS = [
  { emoji: '🎧', label: '%30 Dip' },
  { emoji: '👟', label: 'Fırsat' },
  { emoji: '📱', label: 'Flaş' },
  { emoji: '💄', label: 'İndirim' },
  { emoji: '🎮', label: 'Kelepir' },
  { emoji: '⌚', label: 'Ucuz' },
  { emoji: '👜', label: 'Kampanya' },
];
const BAD_ITEMS = [
  { emoji: '💣', label: 'Sahte İndirim' },
  { emoji: '💸', label: 'Kargo Tuzağı' },
  { emoji: '🔥', label: 'Şişirme' },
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
    basketX: 200,
    prevBasketX: 200,
    items: [] as FallingItem[],
    fx: [] as FloatFx[],
    shake: 0,
    flashColor: '',
    flashAlpha: 0,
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
      s.fx = [];
      s.shake = 0;
      s.flashAlpha = 0;
      s.lastSpawn = 0;
      s.basketX = 200;
      s.prevBasketX = 200;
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

    const W = 400;
    const H = 480;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const basketW = 86;
    const basketH = 38;
    const basketY = H - 56;

    const finishGame = async () => {
      const s = stateRef.current;
      s.running = false;
      setPlaying(false);
      setLastScore(s.score);
      if (s.token && s.score > 0) {
        try {
          await api.submitGameScore(s.token, s.score);
          onToast(`Oyun bitti! Skorun kaydedildi: ${s.score} puan`);
          loadMeta();
        } catch (e) {
          onToast(String(e));
        }
      }
    };

    const loseLife = (now: number, x: number, y: number, reason: string) => {
      const s = stateRef.current;
      s.lives -= 1;
      s.streak = 0;
      s.combo = 1;
      // Yanlış yapınca hız geri yavaşlar
      s.speedLevel = Math.max(0, s.speedLevel - 1);
      s.lastSpeedBumpAt = now;
      s.shake = 10;
      s.flashColor = 'rgba(244,63,94,0.32)';
      s.flashAlpha = 1;
      s.fx.push({ x, y, vy: -1.4, text: `${reason} -1 ❤️`, color: '#FDA4AF', life: 1 });
      setLives(s.lives);
      setCombo(1);
      setSpeedLvl(s.speedLevel + 1);
      if (s.lives <= 0) {
        finishGame();
        return true;
      }
      return false;
    };

    const drawBasket = (cx: number, cy: number, tilt: number, glow: boolean) => {
      ctx.save();
      ctx.translate(cx, cy + basketH / 2);
      ctx.rotate(tilt);

      // Soft floor shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(0, basketH / 2 + 4, basketW * 0.46, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Curved metallic handle
      ctx.strokeStyle = glow ? '#6EE7B7' : '#94A3B8';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, -basketH / 2 + 2, 24, Math.PI, 0);
      ctx.stroke();

      // Trapezoid woven basket body
      const topW = basketW / 2;
      const botW = basketW * 0.36;
      const topY = -basketH / 2;
      const botY = basketH / 2;
      const grad = ctx.createLinearGradient(0, topY, 0, botY);
      grad.addColorStop(0, glow ? '#34D399' : '#10B981');
      grad.addColorStop(1, '#065F46');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-topW, topY);
      ctx.lineTo(topW, topY);
      ctx.lineTo(botW, botY);
      ctx.lineTo(-botW, botY);
      ctx.closePath();
      ctx.fill();

      // Woven basket ribs
      ctx.strokeStyle = 'rgba(5, 20, 14, 0.38)';
      ctx.lineWidth = 1.6;
      for (let rx = -24; rx <= 24; rx += 12) {
        ctx.beginPath();
        ctx.moveTo(rx, topY + 4);
        ctx.lineTo(rx * 0.78, botY - 3);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-topW + 5, 0);
      ctx.lineTo(topW - 5, 0);
      ctx.stroke();

      // Top rim highlight
      ctx.fillStyle = '#A7F3D0';
      ctx.beginPath();
      ctx.roundRect(-topW - 3, topY - 4, basketW + 6, 8, 4);
      ctx.fill();

      ctx.restore();
    };

    const loop = (now: number) => {
      const s = stateRef.current;
      if (!s.running) return;

      // Her 30 saniyede bir hız artar
      if (now - s.lastSpeedBumpAt >= 30_000) {
        s.lastSpeedBumpAt = now;
        s.speedLevel = Math.min(8, s.speedLevel + 1);
        setSpeedLvl(s.speedLevel + 1);
        s.fx.push({ x: W / 2, y: 80, vy: -0.7, text: `⚡ HIZ SEVİYE ${s.speedLevel + 1}`, color: '#FCD34D', life: 1.2 });
      }

      const speedMult = 1 + s.speedLevel * 0.24;
      const spawnInterval = Math.max(440, 1020 - s.speedLevel * 75);

      s.prevBasketX = s.basketX;
      if (s.keys.left) s.basketX -= 7.2;
      if (s.keys.right) s.basketX += 7.2;
      s.basketX = Math.max(basketW / 2 + 6, Math.min(W - basketW / 2 - 6, s.basketX));
      const tilt = Math.max(-0.18, Math.min(0.18, (s.basketX - s.prevBasketX) * 0.018));

      if (now - s.lastSpawn > spawnInterval) {
        s.lastSpawn = now;
        const r = Math.random();
        let item: FallingItem;
        const x = 36 + Math.random() * (W - 72);
        if (r < 0.28) {
          const bad = BAD_ITEMS[Math.floor(Math.random() * BAD_ITEMS.length)];
          item = { x, y: -26, vy: (2.35 + Math.random() * 1.15) * speedMult, rot: 0, vrot: (Math.random() - 0.5) * 0.04, kind: 'bad', emoji: bad.emoji, label: bad.label };
        } else if (r < 0.33 && s.lives < 3) {
          item = { x, y: -26, vy: 2.4 * speedMult, rot: 0, vrot: 0, kind: 'heart', emoji: '❤️', label: '+1 Can' };
        } else if (r < 0.45) {
          item = { x, y: -26, vy: (2.9 + Math.random() * 0.9) * speedMult, rot: 0, vrot: 0, kind: 'gold', emoji: '⚡', label: 'Süper Dip' };
        } else {
          const g = GOOD_ITEMS[Math.floor(Math.random() * GOOD_ITEMS.length)];
          item = { x, y: -26, vy: (2.05 + Math.random() * 0.95) * speedMult, rot: 0, vrot: 0, kind: 'good', emoji: g.emoji, label: g.label };
        }
        s.items.push(item);
      }

      ctx.save();
      if (s.shake > 0.3) {
        ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
        s.shake *= 0.85;
      }

      // Rich night-market gradient background
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#070B12');
      bg.addColorStop(1, '#0F172A');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Floor lane line
      ctx.strokeStyle = 'rgba(16,185,129,0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(16, H - 14);
      ctx.lineTo(W - 16, H - 14);
      ctx.stroke();

      // Update & draw falling items
      const nextItems: FallingItem[] = [];
      for (const it of s.items) {
        it.y += it.vy;
        it.rot += it.vrot;
        const caught = Math.abs(it.x - s.basketX) < basketW / 2 + 16 && it.y >= basketY - 14 && it.y <= basketY + basketH;
        if (caught) {
          if (it.kind === 'bad') {
            if (loseLife(now, it.x, basketY - 10, it.label)) {
              ctx.restore();
              return;
            }
          } else if (it.kind === 'heart') {
            s.lives = Math.min(3, s.lives + 1);
            setLives(s.lives);
            s.flashColor = 'rgba(16,185,129,0.22)';
            s.flashAlpha = 0.8;
            s.fx.push({ x: it.x, y: basketY - 10, vy: -1.3, text: '+1 ❤️ CAN!', color: '#6EE7B7', life: 1 });
          } else {
            s.streak += 1;
            s.combo = s.streak >= 16 ? 5 : s.streak >= 8 ? 3 : s.streak >= 4 ? 2 : 1;
            const pts = (it.kind === 'gold' ? 35 : 10) * s.combo;
            s.score += pts;
            setScore(s.score);
            setCombo(s.combo);
            s.flashColor = it.kind === 'gold' ? 'rgba(245,158,11,0.22)' : 'rgba(16,185,129,0.16)';
            s.flashAlpha = 0.65;
            s.fx.push({
              x: it.x,
              y: basketY - 10,
              vy: -1.3,
              text: `+${pts}${s.combo > 1 ? ` x${s.combo}` : ''}`,
              color: it.kind === 'gold' ? '#FCD34D' : '#6EE7B7',
              life: 1,
            });
          }
          continue;
        }

        // Good / Gold item missed -> lose 1 life!
        if (it.y > H - 10) {
          if (it.kind === 'good' || it.kind === 'gold') {
            if (loseLife(now, Math.max(52, Math.min(W - 52, it.x)), H - 36, 'Kaçırdın!')) {
              ctx.restore();
              return;
            }
          }
          continue;
        }
        nextItems.push(it);

        // Draw crisp item pill card
        ctx.save();
        ctx.translate(it.x, it.y);
        ctx.rotate(it.rot);

        const isBad = it.kind === 'bad';
        const isGold = it.kind === 'gold';
        const isHeart = it.kind === 'heart';
        const ringColor = isBad ? '#F43F5E' : isGold ? '#F59E0B' : isHeart ? '#EC4899' : '#10B981';
        const fillBg = isBad ? 'rgba(136,19,55,0.88)' : isGold ? 'rgba(120,53,15,0.9)' : 'rgba(15,23,42,0.92)';

        ctx.shadowColor = ringColor;
        ctx.shadowBlur = isBad || isGold ? 14 : 8;
        ctx.fillStyle = fillBg;
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = isBad ? 2.4 : 1.8;
        ctx.beginPath();
        ctx.roundRect(-28, -24, 56, 48, 14);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;

        ctx.font = '22px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(it.emoji, 0, -5);

        ctx.fillStyle = isBad ? '#FECDD3' : isGold ? '#FDE68A' : '#E2E8F0';
        ctx.font = 'bold 9px sans-serif';
        ctx.fillText(it.label.slice(0, 11), 0, 15);
        ctx.restore();
      }
      s.items = nextItems;

      // Draw illustrated basket
      drawBasket(s.basketX, basketY, tilt, s.flashAlpha > 0.1 && s.flashColor.includes('16,185'));

      // Draw floating score / hit FX
      s.fx = s.fx.filter((f) => {
        f.y += f.vy;
        f.life -= 0.024;
        if (f.life <= 0) return false;
        ctx.save();
        ctx.globalAlpha = Math.min(1, f.life);
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
        return true;
      });

      // Screen impact flash
      if (s.flashAlpha > 0.02) {
        ctx.fillStyle = s.flashColor;
        ctx.globalAlpha = s.flashAlpha;
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
        s.flashAlpha *= 0.86;
      }

      ctx.restore();
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [playing]);

  const handlePointer = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const rel = ((clientX - rect.left) / rect.width) * 400;
    stateRef.current.basketX = Math.max(49, Math.min(351, rel));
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

        <div className="relative mx-auto max-w-[400px] rounded-2xl overflow-hidden touch-none select-none" style={{ border: '1px solid var(--border-strong)' }}>
          <canvas
            ref={canvasRef}
            width={400}
            height={480}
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
              <div className="text-xs space-y-1.5 text-zinc-200">
                <div>🟢 <strong>Yeşil &amp; Altın</strong> fırsatları sepetle yakala (kaçırırsan <strong>-1 ❤️</strong>)</div>
                <div className="text-rose-300">🔴 <strong>💣 Sahte İndirim, 💸 Kargo Tuzağı, 🔥 Şişirme</strong>’den kaç!</div>
                <div className="text-[11px] text-zinc-400">3 can biterse oyun biter • 30 sn’de hız artar, hata yapınca yavaşlar</div>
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
