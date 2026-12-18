import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, BarChart3, Compass, Eye, List, X } from 'lucide-react';
import { fmtTry } from '../types';

export interface PusulaStock {
  id: number;
  symbol: string;
  name: string;
  sector: string;
  label: string;
  score: number;
  momentum?: number;
  tech_score: number;
  news_score: number;
  fund_score: number;
  confidence: number | null;
  confidence_ready?: boolean;
  maturity_days?: number;
  price_try: number;
  watched: boolean;
  in_portfolio: boolean;
  is_candidate: boolean;
  reasons: string[];
  flip_condition?: string;
  trail?: Array<{ date: string; score: number }>;
}

interface Props {
  stocks: PusulaStock[];
  buyThreshold: number;
  sellThreshold: number;
  regime: string;
  onOpenDossier: (symbol: string) => void;
}

function labelStyle(label: string) {
  if (label === 'Al') return { ring: '#10B981', bg: 'rgba(16,185,129,0.18)', fg: '#34D399', glyph: '▲' };
  if (label === 'Sat') return { ring: '#F43F5E', bg: 'rgba(244,63,94,0.18)', fg: '#FDA4AF', glyph: '▼' };
  return { ring: '#94A3B8', bg: 'rgba(148,163,184,0.14)', fg: '#CBD5E1', glyph: '●' };
}

export const PusulaChart: React.FC<Props> = ({
  stocks,
  buyThreshold,
  sellThreshold,
  regime,
  onOpenDossier,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [boxWidth, setBoxWidth] = useState<number>(() =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? 360 : 720
  );
  const isMobile = boxWidth < 640;

  // <640px varsayılan Liste, masaüstünde Grafik
  const [viewMode, setViewMode] = useState<'chart' | 'list'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? 'list' : 'chart'
  );
  const [showAllTrails, setShowAllTrails] = useState(false);
  const [selectedSym, setSelectedSym] = useState<string | null>(null);
  const [sheetExpanded, setSheetExpanded] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const w = Math.round(entries[0]?.contentRect?.width || 0);
      if (w > 200) setBoxWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const priced = useMemo(() => stocks.filter((s) => s.price_try > 0), [stocks]);
  const sortedList = useMemo(() => [...priced].sort((a, b) => b.score - a.score), [priced]);
  const selectedStock = useMemo(
    () => priced.find((s) => s.symbol === selectedSym) || null,
    [priced, selectedSym]
  );

  // 1 SVG birimi = 1 CSS pikseli -> yazılar asla küçülmez!
  const W = Math.max(300, boxWidth);
  const H = isMobile ? Math.min(Math.round((typeof window !== 'undefined' ? window.innerHeight : 700) * 0.58), 420) : 400;
  const padL = 28;
  const padR = 24;
  const padT = 30;
  const padB = 30;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const xOf = (score: number) => {
    const clamped = Math.max(-100, Math.min(100, score));
    return padL + ((clamped + 100) / 200) * innerW;
  };
  const yOf = (mom: number) => {
    const clamped = Math.max(-30, Math.min(30, mom));
    return padT + ((30 - clamped) / 60) * innerH;
  };

  const zeroX = xOf(0);
  const zeroY = yOf(0);
  const buyX = xOf(buyThreshold);
  const sellX = xOf(sellThreshold);

  // Açgözlü çakışmasız etiket yerleştirme (en az 2 px boşluk)
  const placedPoints = useMemo(() => {
    const boxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
    const overlaps = (b: { x1: number; y1: number; x2: number; y2: number }) =>
      boxes.some((o) => !(b.x2 + 2 < o.x1 || b.x1 > o.x2 + 2 || b.y2 + 2 < o.y1 || b.y1 > o.y2 + 2));

    // Öncelik: seçili -> takip/portföy -> aday -> yüksek puan
    const ordered = [...priced].sort((a, b) => {
      const pa = (a.symbol === selectedSym ? 1000 : 0) + (a.watched || a.in_portfolio ? 200 : 0) + (a.is_candidate ? 100 : 0) + Math.abs(a.score);
      const pb = (b.symbol === selectedSym ? 1000 : 0) + (b.watched || b.in_portfolio ? 200 : 0) + (b.is_candidate ? 100 : 0) + Math.abs(b.score);
      return pb - pa;
    });

    return ordered.map((s) => {
      const cx = xOf(s.score);
      const cy = yOf(s.momentum ?? 0);
      const isWatch = s.watched || s.in_portfolio;
      const isSel = s.symbol === selectedSym;
      const wantLabel = !isMobile || isSel || isWatch || s.is_candidate;
      let labelPos: { x: number; y: number; anchor: 'start' | 'end' | 'middle' } | null = null;

      if (wantLabel) {
        const lw = s.symbol.length * 6.8 + 4;
        const lh = 13;
        const candidates: Array<{ x: number; y: number; anchor: 'start' | 'end' | 'middle'; box: { x1: number; y1: number; x2: number; y2: number } }> = [
          { x: cx + 9, y: cy + 4, anchor: 'start', box: { x1: cx + 8, y1: cy - 7, x2: cx + 8 + lw, y2: cy + 6 } },
          { x: cx - 9, y: cy + 4, anchor: 'end', box: { x1: cx - 8 - lw, y1: cy - 7, x2: cx - 8, y2: cy + 6 } },
          { x: cx, y: cy - 10, anchor: 'middle', box: { x1: cx - lw / 2, y1: cy - 10 - lh, x2: cx + lw / 2, y2: cy - 8 } },
          { x: cx, y: cy + 18, anchor: 'middle', box: { x1: cx - lw / 2, y1: cy + 7, x2: cx + lw / 2, y2: cy + 7 + lh } },
        ];
        for (const c of candidates) {
          if (c.box.x1 < 4 || c.box.x2 > W - 4 || c.box.y1 < 14 || c.box.y2 > H - 14) continue;
          if (!overlaps(c.box)) {
            boxes.push(c.box);
            labelPos = { x: c.x, y: c.y, anchor: c.anchor };
            break;
          }
        }
      }
      return { stock: s, cx, cy, labelPos };
    });
  }, [priced, W, H, isMobile, selectedSym]);

  return (
    <div ref={containerRef} className="p-4 sm:p-5 rounded-3xl glass-card space-y-3">
      {/* Başlık tek satır + Grafik | Liste anahtarı */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Compass className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
          <span className="text-sm font-bold truncate">Pusula — Puan &amp; Momentum</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {viewMode === 'chart' && (
            <button
              onClick={() => setShowAllTrails((v) => !v)}
              className="px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
              style={{
                background: showAllTrails ? 'rgba(16,185,129,0.2)' : 'var(--surface-2)',
                color: showAllTrails ? '#34D399' : 'var(--muted)',
                border: '1px solid var(--border)',
              }}
              aria-label="5 günlük izleri göster"
            >
              <Eye className="w-3 h-3" />
              <span className="hidden sm:inline">İzler</span>
            </button>
          )}
          <div
            className="inline-flex rounded-full p-0.5 text-[11px] font-semibold"
            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
            role="tablist"
            aria-label="Pusula görünümü"
          >
            <button
              role="tab"
              aria-selected={viewMode === 'chart'}
              onClick={() => setViewMode('chart')}
              className="px-2.5 py-1 rounded-full flex items-center gap-1 cursor-pointer"
              style={{
                background: viewMode === 'chart' ? 'var(--accent)' : 'transparent',
                color: viewMode === 'chart' ? 'var(--accent-ink)' : 'var(--muted)',
              }}
            >
              <BarChart3 className="w-3 h-3" /> Grafik
            </button>
            <button
              role="tab"
              aria-selected={viewMode === 'list'}
              onClick={() => setViewMode('list')}
              className="px-2.5 py-1 rounded-full flex items-center gap-1 cursor-pointer"
              style={{
                background: viewMode === 'list' ? 'var(--accent)' : 'transparent',
                color: viewMode === 'list' ? 'var(--accent-ink)' : 'var(--muted)',
              }}
            >
              <List className="w-3 h-3" /> Liste
            </button>
          </div>
        </div>
      </div>

      {/* Lejant ayrı satırda, yatay kaydırılabilir — asla başlığın üstüne binmez */}
      <div
        className="flex items-center gap-3 text-[11px] overflow-x-auto whitespace-nowrap no-scrollbar pb-0.5"
        style={{ color: 'var(--muted)' }}
      >
        <span className="text-emerald-400 font-semibold">▲ Al (≥+{buyThreshold})</span>
        <span>● Alma</span>
        <span className="text-rose-400 font-semibold">▼ Sat (≤{sellThreshold})</span>
        <span>◯ Beyaz kenarlık = Takip</span>
        {regime === 'storm' && <span className="text-rose-300 font-semibold">⛈️ Fırtına Freni (+45)</span>}
      </div>

      {viewMode === 'list' ? (
        /* Liste Görünümü (390 px iPhone'da varsayılan + ekran okuyucu dostu) */
        <div className="space-y-1.5 max-h-[440px] overflow-y-auto pr-1">
          {sortedList.map((s) => {
            const st = labelStyle(s.label);
            const mom = s.momentum ?? 0;
            const barPct = Math.round(((Math.max(-100, Math.min(100, s.score)) + 100) / 200) * 100);
            return (
              <button
                key={s.symbol}
                onClick={() => {
                  setSelectedSym(s.symbol);
                  setSheetExpanded(false);
                }}
                className="w-full text-left p-2.5 rounded-2xl flex items-center justify-between gap-2.5 cursor-pointer hover:opacity-95"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num font-bold text-xs">{s.symbol}</span>
                    <span
                      className="text-[10px] px-2 py-0.5 rounded-full font-bold"
                      style={{ background: st.bg, color: st.fg }}
                    >
                      {st.glyph} {s.label}
                    </span>
                    {(s.watched || s.in_portfolio) && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/10 text-white">★</span>
                    )}
                  </div>
                  <div className="mt-1.5 h-1.5 w-full rounded-full overflow-hidden bg-white/10">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${barPct}%`, background: st.ring }}
                    />
                  </div>
                </div>
                <div className="text-right shrink-0 font-mono-num">
                  <div className="text-xs font-bold" style={{ color: st.fg }}>
                    {s.score >= 0 ? `+${s.score}` : s.score}
                  </div>
                  <div className="text-[10px] flex items-center justify-end gap-0.5" style={{ color: mom >= 0 ? '#34D399' : '#FDA4AF' }}>
                    {mom >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                    {mom >= 0 ? `+${mom}` : mom}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        /* 1:1 Piksel Ölçekli SVG Grafik (ResizeObserver) */
        <div
          className="relative w-full overflow-hidden rounded-2xl"
          style={{ background: 'rgba(6,10,16,0.78)', border: '1px solid var(--border)' }}
        >
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="w-full block select-none">
            {/* AL bölgesi arka planı */}
            <rect
              x={buyX}
              y={padT}
              width={Math.max(0, W - padR - buyX)}
              height={innerH}
              fill="rgba(16,185,129,0.07)"
            />
            {/* SAT bölgesi arka planı */}
            <rect
              x={padL}
              y={padT}
              width={Math.max(0, sellX - padL)}
              height={innerH}
              fill="rgba(244,63,94,0.06)"
            />

            {/* 4 Köşe Başlığı (12px yarı kalın soluk) */}
            <text x={W - padR - 6} y={padT + 14} textAnchor="end" fill="#34D399" fontSize="12" fontWeight="600" opacity="0.55">
              Güçleniyor
            </text>
            <text x={W - padR - 6} y={H - padB - 6} textAnchor="end" fill="#FBBF24" fontSize="12" fontWeight="600" opacity="0.45">
              Güçlü ama yoruluyor
            </text>
            <text x={padL + 6} y={padT + 14} textAnchor="start" fill="#38BDF8" fontSize="12" fontWeight="600" opacity="0.48">
              Toparlanıyor
            </text>
            <text x={padL + 6} y={H - padB - 6} textAnchor="start" fill="#FDA4AF" fontSize="12" fontWeight="600" opacity="0.48">
              Zayıf
            </text>

            {/* Merkez eksenler */}
            <line x1={zeroX} y1={padT} x2={zeroX} y2={H - padB} stroke="rgba(255,255,255,0.12)" />
            <line x1={padL} y1={zeroY} x2={W - padR} y2={zeroY} stroke="rgba(255,255,255,0.12)" />

            {/* Dinamik eşik kesikli çizgileri */}
            <line x1={buyX} y1={padT} x2={buyX} y2={H - padB} stroke="#10B981" strokeDasharray="4 4" opacity="0.55" />
            <text x={buyX + 3} y={H - 10} fill="#34D399" fontSize="10" fontWeight="600">
              +{buyThreshold}
            </text>
            <line x1={sellX} y1={padT} x2={sellX} y2={H - padB} stroke="#F43F5E" strokeDasharray="4 4" opacity="0.5" />
            <text x={sellX - 3} y={H - 10} textAnchor="end" fill="#FDA4AF" fontSize="10" fontWeight="600">
              {sellThreshold}
            </text>

            {/* Eksen yazıları (10px) */}
            <text x={W - padR} y={zeroY - 5} textAnchor="end" fill="#94A3B8" fontSize="10">
              Puan +100 →
            </text>
            <text x={padL} y={zeroY - 5} fill="#94A3B8" fontSize="10">
              ← -100
            </text>
            <text x={zeroX + 4} y={padT - 8} fill="#94A3B8" fontSize="10">
              ↑ Hızlanıyor (5g)
            </text>

            {/* 5 Günlük İzler */}
            {placedPoints.map(({ stock }) => {
              const showTrail = stock.symbol === selectedSym || showAllTrails;
              if (!showTrail || !stock.trail || stock.trail.length < 2) return null;
              const pts = stock.trail;
              return (
                <g key={`tr-${stock.symbol}`}>
                  {pts.slice(1).map((p, idx) => {
                    const prev = pts[idx];
                    const x1 = xOf(prev.score);
                    const y1 = yOf(idx === 0 ? 0 : prev.score - pts[Math.max(0, idx - 1)].score);
                    const x2 = xOf(p.score);
                    const y2 = yOf(p.score - prev.score);
                    const op = 0.15 + ((idx + 1) / pts.length) * 0.65;
                    return (
                      <line
                        key={idx}
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={labelStyle(stock.label).ring}
                        strokeWidth={stock.symbol === selectedSym ? 2.2 : 1.3}
                        opacity={op}
                      />
                    );
                  })}
                </g>
              );
            })}

            {/* Noktalar + 44×44 görünmez dokunma dairesi + çakışmasız etiketler */}
            {placedPoints.map(({ stock, cx, cy, labelPos }) => {
              const st = labelStyle(stock.label);
              const isWatch = stock.watched || stock.in_portfolio;
              const isSel = stock.symbol === selectedSym;
              const r = isSel ? 6 : 4.5;
              return (
                <g
                  key={stock.symbol}
                  onClick={() => {
                    setSelectedSym(stock.symbol);
                    setSheetExpanded(false);
                  }}
                  className="cursor-pointer"
                >
                  {/* Görünmez 44x44 dokunma hedefi */}
                  <circle cx={cx} cy={cy} r={22} fill="transparent" />
                  {stock.label === 'Al' ? (
                    <polygon
                      points={`${cx},${cy - r - 1.5} ${cx - r - 1},${cy + r} ${cx + r + 1},${cy + r}`}
                      fill={st.ring}
                      stroke={isWatch ? '#FFFFFF' : isSel ? '#F8FAFC' : st.ring}
                      strokeWidth={isWatch ? 2 : 1}
                    />
                  ) : stock.label === 'Sat' ? (
                    <polygon
                      points={`${cx},${cy + r + 1.5} ${cx - r - 1},${cy - r} ${cx + r + 1},${cy - r}`}
                      fill={st.ring}
                      stroke={isWatch ? '#FFFFFF' : isSel ? '#F8FAFC' : st.ring}
                      strokeWidth={isWatch ? 2 : 1}
                    />
                  ) : (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r}
                      fill={st.ring}
                      fillOpacity={isWatch || isSel ? 0.95 : 0.65}
                      stroke={isWatch ? '#FFFFFF' : st.ring}
                      strokeWidth={isWatch ? 2 : 1}
                    />
                  )}
                  {labelPos && (
                    <text
                      x={labelPos.x}
                      y={labelPos.y}
                      textAnchor={labelPos.anchor}
                      fill={isSel || isWatch ? '#F8FAFC' : '#CBD5E1'}
                      fontSize="11"
                      fontWeight={isSel || isWatch ? '700' : '600'}
                    >
                      {stock.symbol}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {/* Dokununca Alttan Açılan Sayfa (Bottom Sheet — %50 / %90, safe-area korumalı) */}
      {selectedStock && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs"
          onClick={() => setSelectedSym(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-t-3xl p-5 space-y-3.5 overflow-y-auto transition-all"
            style={{
              background: 'var(--surface-solid)',
              borderTop: '1px solid var(--border-strong)',
              maxHeight: sheetExpanded ? '90dvh' : '54dvh',
              paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 20px)',
            }}
          >
            {/* Üst tutamaç (yukarı çek / genişlet) */}
            <button
              onClick={() => setSheetExpanded((v) => !v)}
              aria-label="Sayfa yüksekliğini değiştir"
              className="mx-auto block w-12 h-1.5 rounded-full bg-white/20 cursor-pointer"
            />
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono-num text-xl font-bold">{selectedStock.symbol}</span>
                  <span
                    className="px-2.5 py-0.5 rounded-full text-xs font-bold"
                    style={{
                      background: labelStyle(selectedStock.label).bg,
                      color: labelStyle(selectedStock.label).fg,
                    }}
                  >
                    {labelStyle(selectedStock.label).glyph} {selectedStock.label} ({selectedStock.score >= 0 ? `+${selectedStock.score}` : selectedStock.score})
                  </span>
                </div>
                <div className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                  {selectedStock.name} • {selectedStock.sector}
                </div>
              </div>
              <button
                onClick={() => setSelectedSym(null)}
                aria-label="Kapat"
                className="p-1.5 rounded-full cursor-pointer"
                style={{ background: 'var(--surface-2)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs font-mono-num">
              <span className="font-bold text-base">{fmtTry(selectedStock.price_try)}</span>
              <span style={{ color: 'var(--muted)' }}>
                Güven:{' '}
                {selectedStock.confidence != null
                  ? `%${selectedStock.confidence}`
                  : `Ölçülüyor (${Math.min(20, selectedStock.maturity_days || 0)}/20 gün)`}
              </span>
              <span style={{ color: (selectedStock.momentum ?? 0) >= 0 ? '#34D399' : '#FDA4AF' }}>
                20g BIST'e göre: {(selectedStock.momentum ?? 0) >= 0 ? `+${selectedStock.momentum ?? 0}%` : `${selectedStock.momentum}%`}
              </span>
            </div>

            {/* 3 Cümle Gerekçe */}
            <div className="space-y-1 text-xs leading-relaxed">
              {(selectedStock.reasons || []).slice(0, 3).map((r, i) => (
                <div key={i} className="flex items-start gap-2">
                  <span style={{ color: 'var(--accent)' }}>•</span>
                  <span>{r}</span>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={() => {
                  const sym = selectedStock.symbol;
                  setSelectedSym(null);
                  onOpenDossier(sym);
                }}
                className="flex-1 py-2.5 rounded-2xl text-xs font-bold cursor-pointer"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                📊 Dosyayı &amp; Teraziyi Aç
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
