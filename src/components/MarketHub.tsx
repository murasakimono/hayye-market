import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Compass,
  Eye,
  Plus,
  RefreshCw,
  Scale,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { api } from '../api';
import { fmtTry } from '../types';
import { IpoRunwayPanel, FundsPanel, MarketNewsPanel } from './MarketV91Panels';
import { MorningPaperPanel, ReportCardPanel } from './MarketV92Panels';
import { PusulaChart } from './PusulaChart';

interface Props {
  onToast: (msg: string) => void;
}

function labelColor(label: string) {
  if (label === 'Al') return { bg: 'rgba(16,185,129,0.2)', fg: '#34D399', ring: '#10B981' };
  if (label === 'Sat') return { bg: 'rgba(244,63,94,0.2)', fg: '#FDA4AF', ring: '#F43F5E' };
  return { bg: 'rgba(148,163,184,0.16)', fg: '#CBD5E1', ring: '#64748B' };
}

export const MarketHub: React.FC<Props> = ({ onToast }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [onlyMine, setOnlyMine] = useState(false);
  const [addSym, setAddSym] = useState('');
  const [selectedSym, setSelectedSym] = useState<string | null>(null);
  const [view, setView] = useState<'pusula' | 'pist' | 'fonlar' | 'haber' | 'gazete' | 'karne'>('pusula');
  const [dossier, setDossier] = useState<any>(null);
  const [dossierLoading, setDossierLoading] = useState(false);
  const [showFullCalc, setShowFullCalc] = useState(false);
  const [disclaimerAck, setDisclaimerAck] = useState<boolean>(() => {
    try { return localStorage.getItem('hayye_market_disclaimer_v9') === '1'; } catch { return false; }
  });

  const loadOverview = async () => {
    setLoading(true);
    try {
      const r = await api.getMarketOverview();
      setData(r);
    } catch {}
    setLoading(false);
  };

  const openDossier = async (sym: string) => {
    setSelectedSym(sym);
    setShowFullCalc(false);
    setDossierLoading(true);
    try {
      const r = await api.getMarketInstrument(sym);
      setDossier(r);
    } catch (e: any) {
      onToast(e?.message || 'Dosya yüklenemedi.');
    }
    setDossierLoading(false);
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    onToast('BIST 100 verileri Yahoo Finance üzerinden güncelleniyor (~10 sn)...');
    try {
      const r = await api.refreshMarketData();
      await loadOverview();
      if (selectedSym) await openDossier(selectedSym);
      onToast(`✓ ${r.scored} hisse puanlandı (BIST 100: ${Math.round(r.bist100_close).toLocaleString('tr-TR')})`);
    } catch (e: any) {
      onToast(e?.message || 'Güncelleme başarısız.');
    }
    setRefreshing(false);
  };

  const handleAddSymbol = async () => {
    const s = addSym.trim().toUpperCase();
    if (s.length < 2) return;
    try {
      const r = await api.toggleMarketWatch(s, 'add');
      setAddSym('');
      await loadOverview();
      onToast(`${r.symbol} izleme listene eklendi ✓`);
    } catch (e: any) {
      onToast(e?.message || 'Eklenemedi.');
    }
  };

  // --- DOSYA EKRANI (Tek Hisse: Terazi + Mum Grafik + Etiket Şeridi) ---
  if (selectedSym) {
    const ev = dossier?.evaluation;
    const inst = dossier?.instrument;
    const bars: any[] = dossier?.bars || [];
    const sigHist: any[] = dossier?.signal_history || [];
    const lc = labelColor(ev?.label || 'Alma');

    // Terazi eğim açısı (-14° Sat .. +14° Al)
    const tiltDeg = Math.max(-14, Math.min(14, ((ev?.score || 0) / 70) * 14));

    // Mum grafiği SVG ölçekleme
    const chartW = 680;
    const chartH = 220;
    const highs = bars.map((b) => Number(b.high || b.close));
    const lows = bars.map((b) => Number(b.low || b.close));
    const maxP = highs.length ? Math.max(...highs) : 100;
    const minP = lows.length ? Math.min(...lows) : 0;
    const span = Math.max(0.01, maxP - minP);
    const yOf = (p: number) => 16 + ((maxP - p) / span) * (chartH - 32);

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            onClick={() => { setSelectedSym(null); setDossier(null); }}
            className="px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Pusula’ya Dön
          </button>
          {inst && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={async () => {
                  const r = await api.toggleMarketWatch(inst.symbol);
                  await openDossier(inst.symbol);
                  await loadOverview();
                  onToast(r.watched ? `${inst.symbol} izlemeye alındı ✓` : `${inst.symbol} izlemeden çıkarıldı.`);
                }}
                className="px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                style={{
                  background: inst.watched ? 'var(--accent)' : 'var(--surface-2)',
                  color: inst.watched ? 'var(--accent-ink)' : 'var(--ink)',
                  border: '1px solid var(--border)',
                }}
              >
                <Eye className="w-3.5 h-3.5" /> {inst.watched ? 'İzleniyor ✓' : 'İzlemeye Al'}
              </button>
              <button
                onClick={async () => {
                  const r = await api.openPaperTrade(inst.symbol, 10000);
                  await loadOverview();
                  onToast(`🧪 Sanal Portföy: 10.000 ₺ ile ${r.shares} adet ${r.symbol} (${r.entry_price_try} ₺) alındı!`);
                }}
                className="px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                style={{ background: 'rgba(56,189,248,0.16)', color: '#7DD3FC', border: '1px solid rgba(56,189,248,0.35)' }}
              >
                <Wallet className="w-3.5 h-3.5" /> 10.000 ₺ Sanal Al
              </button>
            </div>
          )}
        </div>

        {dossierLoading || !ev ? (
          <div className="rounded-3xl glass-card py-16 text-center text-xs" style={{ color: 'var(--muted)' }}>
            Dosya yükleniyor...
          </div>
        ) : (
          <>
            {/* KATMAN 1: TERAZİ (Üstte) */}
            <div className="p-5 rounded-3xl glass-card space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono-num text-2xl font-bold">{inst.symbol}</span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full" style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}>
                      {inst.sector}
                    </span>
                    {inst.katilim_ok && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        Katılım Uygun
                      </span>
                    )}
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 text-zinc-400">
                      15 dk gecikmeli / gün sonu
                    </span>
                  </div>
                  <div className="text-xs mt-1" style={{ color: 'var(--muted)' }}>{inst.name}</div>
                </div>
                <div className="text-right">
                  <div className="flex items-center justify-end gap-2">
                    <span className="text-[10px] uppercase tracking-wider opacity-60">tahmin</span>
                    <span
                      className="px-3.5 py-1 rounded-full text-sm font-bold"
                      style={{ background: lc.bg, color: lc.fg, border: `1px solid ${lc.ring}` }}
                    >
                      {ev.label} • {ev.score >= 0 ? `+${ev.score}` : ev.score}
                    </span>
                  </div>
                  <div className="font-mono-num text-xl font-bold mt-1">{fmtTry(ev.price_try)}</div>
                  <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                    {ev.confidence_ready && ev.confidence != null
                      ? `%${ev.confidence} güven`
                      : `Ölçülüyor (${Math.min(20, ev.maturity_days || 0)}/20 gün)`}
                    {ev.regime === 'storm' ? ' • ⛈️ Fırtına Freni (+45)' : ''}
                  </div>
                </div>
              </div>

              {/* Fiziksel Terazi SVG — Dinamik Eşik + Çakışmasız Etiketler */}
              <div className="py-2 flex flex-col items-center gap-2">
                {(() => {
                  const buyTh = ev.buy_threshold ?? (ev.regime === 'storm' ? 45 : 35);
                  const sellTh = ev.sell_threshold ?? -35;
                  return (
                    <>
                      <svg viewBox="0 0 360 116" className="w-full max-w-[420px] h-auto overflow-visible">
                        {/* Merkez direk */}
                        <line x1="180" y1="30" x2="180" y2="82" stroke="rgba(255,255,255,0.22)" strokeWidth="3" />
                        <polygon points="164,84 196,84 180,72" fill="rgba(255,255,255,0.22)" />
                        {/* Eğilen kol */}
                        <g transform={`rotate(${tiltDeg} 180 34)`}>
                          <line x1="40" y1="34" x2="320" y2="34" stroke={lc.ring} strokeWidth="4" strokeLinecap="round" />
                          <circle cx="180" cy="34" r="6" fill={lc.ring} />
                          {/* Teknik ağırlık */}
                          <circle cx={180 + (ev.tech_score / 100) * 120} cy="52" r="14" fill="rgba(16,185,129,0.28)" stroke="#10B981" strokeWidth="2" />
                          <text x={180 + (ev.tech_score / 100) * 120} y="55" textAnchor="middle" fill="#E2E8F0" fontSize="9" fontWeight="700">
                            T:{ev.tech_score}
                          </text>
                          {/* Haber ağırlık — sadece haber varsa küre çiz */}
                          {ev.has_news && (
                            <>
                              <circle cx={180 + (ev.news_score / 100) * 120} cy="16" r="10" fill="rgba(56,189,248,0.25)" stroke="#38BDF8" strokeWidth="1.5" />
                              <text x={180 + (ev.news_score / 100) * 120} y="19" textAnchor="middle" fill="#BAE6FD" fontSize="8">
                                H:{ev.news_score}
                              </text>
                            </>
                          )}
                        </g>
                        {/* Kirişin 16px altında çakışmasız eşik yazıları */}
                        <text x="36" y="106" fill="#FDA4AF" fontSize="11" fontWeight="700">
                          SAT ({sellTh})
                        </text>
                        <text x="324" y="106" textAnchor="end" fill="#34D399" fontSize="11" fontWeight="700">
                          AL (+{buyTh})
                        </text>
                      </svg>
                      <div className="flex flex-wrap items-center justify-center gap-2 text-[11px]" style={{ color: 'var(--muted)' }}>
                        <span>Teknik: <strong style={{ color: 'var(--ink)' }}>{ev.tech_score}</strong></span>
                        <span>•</span>
                        <span>{ev.has_news ? `Haber: ${ev.news_score}` : 'Haber yok (ağırlık dağıtıldı)'}</span>
                        <span>•</span>
                        <span>{ev.has_fundamentals ? `Temel: ${ev.fund_score}` : 'Temel: veri yok'}</span>
                      </div>
                    </>
                  );
                })()}
              </div>

              {/* 3 Cümlelik Gerekçe + Ne Olursa Döner? */}
              <div className="space-y-1.5 text-xs leading-relaxed">
                {(ev.reasons || []).map((r: string, i: number) => (
                  <div key={i} className="flex items-start gap-2">
                    <span style={{ color: 'var(--accent)' }}>•</span>
                    <span>{r}</span>
                  </div>
                ))}
              </div>

              <div
                className="p-3 rounded-2xl text-xs flex flex-wrap items-center justify-between gap-2"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
              >
                <span>
                  <strong style={{ color: 'var(--accent)' }}>Ne olursa döner?</strong> {ev.flip_condition}
                </span>
                <button
                  onClick={() => setShowFullCalc((v) => !v)}
                  className="text-[11px] underline opacity-80 hover:opacity-100 cursor-pointer"
                >
                  {showFullCalc ? 'Hesabı gizle' : 'Hesabın tamamı'}
                </button>
              </div>

              {showFullCalc && ev.breakdown && (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-[11px] font-mono-num">
                  {[
                    { k: 'Trend (35)', v: ev.breakdown.trend },
                    { k: 'Göreli Güç (20)', v: ev.breakdown.rel_strength },
                    { k: 'Momentum (15)', v: ev.breakdown.momentum },
                    { k: 'Hacim (15)', v: ev.breakdown.volume },
                    { k: 'Yapı/Risk (15)', v: ev.breakdown.structure },
                  ].map((b) => (
                    <div key={b.k} className="p-2 rounded-xl" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
                      <div style={{ color: 'var(--muted)' }}>{b.k}</div>
                      <div className="text-sm font-bold mt-0.5" style={{ color: b.v >= 0 ? '#34D399' : '#FDA4AF' }}>
                        {b.v >= 0 ? `+${b.v}` : b.v}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* KATMAN 2: MUM GRAFİĞİ + DESTEK/DİRENÇ + SMA50/200 */}
            {bars.length > 0 && (
              <div className="p-5 rounded-3xl glass-card space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold flex items-center gap-1.5">
                    <Activity className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                    Günlük Mum Grafiği (Son {bars.length} İşlem Günü • Bölünme Düzeltmeli)
                  </span>
                  <div className="flex flex-wrap gap-3 font-mono-num text-[11px]" style={{ color: 'var(--muted)' }}>
                    {ev.indicators?.sma50 && <span className="text-amber-300">SMA50: {ev.indicators.sma50} ₺</span>}
                    {ev.indicators?.sma200 && <span className="text-sky-300">SMA200: {ev.indicators.sma200} ₺</span>}
                    {ev.indicators?.support60 && <span className="text-emerald-300">Destek: {ev.indicators.support60} ₺</span>}
                    {ev.indicators?.resist60 && <span className="text-rose-300">Direnç: {ev.indicators.resist60} ₺</span>}
                  </div>
                </div>
                <div className="w-full overflow-x-auto no-scrollbar">
                  <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full min-w-[480px] h-56">
                    {/* Destek & Direnç çizgileri */}
                    {ev.indicators?.support60 && (
                      <line x1="0" y1={yOf(ev.indicators.support60)} x2={chartW} y2={yOf(ev.indicators.support60)} stroke="rgba(16,185,129,0.35)" strokeDasharray="4 4" />
                    )}
                    {ev.indicators?.resist60 && (
                      <line x1="0" y1={yOf(ev.indicators.resist60)} x2={chartW} y2={yOf(ev.indicators.resist60)} stroke="rgba(244,63,94,0.35)" strokeDasharray="4 4" />
                    )}
                    {/* Mumlar */}
                    {bars.map((b, i) => {
                      const step = chartW / Math.max(1, bars.length);
                      const cx = i * step + step / 2;
                      const up = Number(b.close) >= Number(b.open);
                      const col = up ? '#10B981' : '#F43F5E';
                      const yH = yOf(Number(b.high));
                      const yL = yOf(Number(b.low));
                      const yO = yOf(Number(b.open));
                      const yC = yOf(Number(b.close));
                      const bw = Math.max(2, step * 0.62);
                      return (
                        <g key={b.bar_date}>
                          <line x1={cx} y1={yH} x2={cx} y2={yL} stroke={col} strokeWidth="1" />
                          <rect x={cx - bw / 2} y={Math.min(yO, yC)} width={bw} height={Math.max(1.5, Math.abs(yC - yO))} fill={col} rx="0.6" />
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {/* KATMAN 3: GEÇMİŞ ETİKET ŞERİDİ */}
                {sigHist.length > 0 && (
                  <div className="pt-2 space-y-1.5">
                    <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                      Geçmiş Hayye Etiket Şeridi ({sigHist.length} kayıt)
                    </div>
                    <div className="flex gap-1 overflow-x-auto no-scrollbar">
                      {sigHist.map((s) => {
                        const sc = labelColor(s.label);
                        return (
                          <div
                            key={s.signal_date}
                            title={`${s.signal_date}: ${s.label} (${s.score >= 0 ? '+' : ''}${s.score}) • ${s.price_try} ₺`}
                            className="h-5 min-w-[20px] flex-1 rounded-md flex items-center justify-center text-[9px] font-bold"
                            style={{ background: sc.bg, color: sc.fg, border: `1px solid ${sc.ring}` }}
                          >
                            {s.label === 'Al' ? 'A' : s.label === 'Sat' ? 'S' : '·'}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* v9.1: KAP / HABER İĞNELERİ & TEMEL ORANLAR */}
                {(dossier?.fundamentals || (dossier?.news && dossier.news.length > 0)) && (
                  <div className="pt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {dossier?.fundamentals && (
                      <div className="p-3 rounded-2xl space-y-1.5" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                        <div className="text-[11px] font-bold">📊 Temel Oranlar ({dossier.fundamentals.period})</div>
                        <div className="grid grid-cols-3 gap-2 font-mono-num text-[11px]">
                          <div><span style={{ color: 'var(--muted)' }}>F/K:</span> <strong>{dossier.fundamentals.pe_ratio ? Number(dossier.fundamentals.pe_ratio).toFixed(1) : '—'}</strong></div>
                          <div><span style={{ color: 'var(--muted)' }}>PD/DD:</span> <strong>{dossier.fundamentals.pb_ratio ? Number(dossier.fundamentals.pb_ratio).toFixed(2) : '—'}</strong></div>
                          <div><span style={{ color: 'var(--muted)' }}>ROE:</span> <strong>{dossier.fundamentals.roe_pct ? `%${dossier.fundamentals.roe_pct}` : '—'}</strong></div>
                        </div>
                      </div>
                    )}
                    {dossier?.news && dossier.news.length > 0 && (
                      <div className="p-3 rounded-2xl space-y-1.5" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                        <div className="text-[11px] font-bold">📌 İlgili KAP &amp; Ekonomi Haberleri ({dossier.news.length})</div>
                        <div className="space-y-1 max-h-28 overflow-y-auto">
                          {dossier.news.slice(0, 5).map((n: any) => (
                            <div key={n.id} className="text-[11px] flex items-center justify-between gap-2">
                              <span className="truncate">
                                {Number(n.direction) > 0.1 ? '🟢' : Number(n.direction) < -0.1 ? '🔴' : '⚪'} {n.title}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}

        <div className="text-center text-[11px] opacity-60 pt-2">
          Hayye’nin etiketleri kişisel analiz amaçlı tahmindir, yatırım tavsiyesi değildir.
        </div>
      </div>
    );
  }

  // --- ANA PUSULA EKRANI ---
  const stocks: any[] = data?.stocks || [];
  const visibleStocks = onlyMine ? stocks.filter((s) => s.watched || s.in_portfolio) : stocks;
  const candidates: any[] = data?.candidates || [];
  const warming: any[] = data?.warming || [];
  const paperTrades: any[] = data?.paper_trades || [];

  return (
    <div className="space-y-5">
      {/* Piyasa Alt Ekran Seçici (mobilde tek satır yatay kaydırılabilir) */}
      <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {[
          { id: 'pusula', label: '🧭 Pusula & Adaylar' },
          { id: 'gazete', label: '🗞️ Sabah Gazetesi' },
          { id: 'pist', label: '🛫 Halka Arz Pisti' },
          { id: 'karne', label: '📋 Karne' },
          { id: 'fonlar', label: '🏦 TEFAS Fonlar' },
          { id: 'haber', label: '📰 Haber & KAP (AI)' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setView(t.id as any)}
            className="shrink-0 whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition"
            style={{
              background: view === t.id ? 'var(--accent)' : 'var(--surface-2)',
              color: view === t.id ? 'var(--accent-ink)' : 'var(--ink)',
              border: '1px solid var(--border)',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {view === 'gazete' && <MorningPaperPanel onToast={onToast} onOpenStock={(sym) => openDossier(sym)} />}
      {view === 'karne' && <ReportCardPanel onToast={onToast} />}
      {view === 'pist' && <IpoRunwayPanel onToast={onToast} />}
      {view === 'fonlar' && <FundsPanel onToast={onToast} />}
      {view === 'haber' && <MarketNewsPanel onToast={onToast} onOpenStock={(sym) => openDossier(sym)} />}

      {view === 'pusula' && (
        <>
      {/* Tek Seferlik Uyarı Kartı */}
      {!disclaimerAck && (
        <div
          className="p-4 rounded-3xl flex flex-wrap items-center justify-between gap-3"
          style={{ background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.35)' }}
        >
          <div className="flex items-start gap-2.5 text-xs max-w-2xl">
            <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <span>
              <strong>Yatırım Tavsiyesi Değildir:</strong> Hayye Piyasa etiketleri kural tabanlı deterministik tahminlerdir.
              Geçmiş isabet gelecek garantisi değildir; veriler 15 dk gecikmeli / gün sonu olabilir.
            </span>
          </div>
          <button
            onClick={() => {
              setDisclaimerAck(true);
              try { localStorage.setItem('hayye_market_disclaimer_v9', '1'); } catch {}
            }}
            className="px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer"
            style={{ background: 'var(--ink)', color: 'var(--bg)' }}
          >
            Anladım
          </button>
        </div>
      )}

      {/* Üst Kontrol & Durum Çubuğu */}
      <div className="p-4 sm:p-5 rounded-3xl glass-card flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-2xl flex items-center justify-center"
            style={{ background: 'rgba(16,185,129,0.16)', color: 'var(--accent)' }}
          >
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-bold flex items-center gap-2 flex-wrap">
              Pusula — BIST 100 &amp; İzlediklerim
              <span
                className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold"
                style={{
                  background: data?.regime === 'storm' ? 'rgba(244,63,94,0.2)' : 'rgba(16,185,129,0.16)',
                  color: data?.regime === 'storm' ? '#FDA4AF' : 'var(--accent)',
                }}
              >
                {data?.regime === 'storm' ? '⛈️ Fırtına Rejimi (Al ≥ +45)' : '☀️ Normal Rejim (Al ≥ +35)'}
              </span>
            </div>
            <div className="text-[11px] font-mono-num flex flex-wrap items-center gap-1.5" style={{ color: 'var(--muted)' }}>
              <span>
                BIST 100: {data?.bist100_close ? Math.round(data.bist100_close).toLocaleString('tr-TR') : '—'} •{' '}
                {data?.scored_count || 0}/{data?.total_count || 0} hisse puanlı • 20 iş günü ufuk
              </span>
              {data?.latest_signal_date && (() => {
                const ageDays = Math.floor((Date.now() - Date.parse(`${data.latest_signal_date}T15:30:00Z`)) / 86400_000);
                const stale = Number.isFinite(ageDays) && ageDays >= 3;
                return (
                  <span
                    className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                    style={{
                      background: stale ? 'rgba(245,158,11,0.2)' : 'var(--surface-2)',
                      color: stale ? '#FCD34D' : 'var(--muted)',
                    }}
                  >
                    {stale ? `⚠️ Bayat veri · Son kapanış: ${data.latest_signal_date}` : `Son kapanış: ${data.latest_signal_date}`}
                  </span>
                );
              })()}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-full px-3 py-1" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            <input
              value={addSym}
              onChange={(e) => setAddSym(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddSymbol()}
              placeholder="Hisse (THYAO)"
              className="w-32 bg-transparent text-xs font-mono-num focus:outline-none uppercase"
              style={{ color: 'var(--ink)' }}
            />
            <button onClick={handleAddSymbol} className="p-1 cursor-pointer" title="İzlemeye Ekle">
              <Plus className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            </button>
          </div>
          <button
            onClick={() => setOnlyMine((v) => !v)}
            className="px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
            style={{
              background: onlyMine ? 'var(--accent)' : 'var(--surface-2)',
              color: onlyMine ? 'var(--accent-ink)' : 'var(--ink)',
              border: '1px solid var(--border)',
            }}
          >
            {onlyMine ? '✓ Sadece Benimkiler' : 'Sadece Benimkiler'}
          </button>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            style={{ background: 'var(--ink)', color: 'var(--bg)' }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Taranıyor...' : 'BIST Tara'}
          </button>
        </div>
      </div>

      {/* Sektör Yığılma Uyarısı */}
      {data?.sector_warning && (
        <div
          className="p-3.5 rounded-2xl text-xs flex items-center gap-2"
          style={{ background: 'rgba(244,63,94,0.12)', border: '1px solid rgba(244,63,94,0.35)', color: '#FDA4AF' }}
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{data.sector_warning}</span>
        </div>
      )}

      {/* 1. PUSULA KOORDİNAT ALANI (Telefon-Öncelikli, ResizeObserver, Grafik | Liste, Bottom Sheet) */}
      {loading ? (
        <div className="p-8 rounded-3xl glass-card text-center text-xs" style={{ color: 'var(--muted)' }}>
          Pusula yükleniyor...
        </div>
      ) : data?.scored_count === 0 ? (
        <div className="p-8 rounded-3xl glass-card text-center space-y-3">
          <div className="text-xs" style={{ color: 'var(--muted)' }}>
            Henüz BIST mum verileri çekilmedi. İlk taramayı başlatmak için tek tıkla:
          </div>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="px-5 py-2.5 rounded-full text-xs font-bold cursor-pointer"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            {refreshing ? 'BIST 100 Çekiliyor...' : '⚡ İlk BIST 100 Taramasını Başlat'}
          </button>
        </div>
      ) : (
        <PusulaChart
          stocks={visibleStocks}
          buyThreshold={data?.buy_threshold ?? (data?.regime === 'storm' ? 45 : 35)}
          sellThreshold={data?.sell_threshold ?? -35}
          regime={data?.regime || 'normal'}
          onOpenDossier={(sym) => openDossier(sym)}
        />
      )}

      {/* 2. ADAYLAR (En Fazla 5) & ISINANLAR (3) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 p-4 sm:p-5 rounded-3xl glass-card space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-emerald-400" /> BIST 100 Adayları (En Fazla 5)
            </span>
            <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
              Aynı sektörden max 2 • Spekülatif seriler elenir
            </span>
          </div>
          {candidates.length === 0 ? (
            <div className="text-xs py-4 text-center space-y-1" style={{ color: 'var(--muted)' }}>
              <div>Şu an tüm koşulları sağlayan yeni aday yok.</div>
              {data?.candidate_summary && (
                <div className="text-[11px] font-mono-num">
                  Al eşiğinde (≥+{data?.buy_threshold || 35}): {data.candidate_summary.buy_count} hisse
                  {data.candidate_summary.speculative_filtered > 0 ? ` · ${data.candidate_summary.speculative_filtered} spekülatif elendi` : ''}
                  {data.candidate_summary.already_watched > 0 ? ` · ${data.candidate_summary.already_watched} zaten izlemede` : ''}
                  {data.candidate_summary.max_score > -900 ? ` · En yüksek puan: ${data.candidate_summary.max_score}` : ''}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {candidates.map((c) => (
                <div
                  key={c.symbol}
                  onClick={() => openDossier(c.symbol)}
                  className="p-3 rounded-2xl flex flex-wrap items-center justify-between gap-2 cursor-pointer hover:opacity-95"
                  style={{ background: 'var(--surface-2)', border: '1px solid rgba(16,185,129,0.28)' }}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num font-bold text-sm">{c.symbol}</span>
                      <span className="text-xs" style={{ color: 'var(--muted)' }}>{c.name}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold">
                        Al +{c.score}{c.confidence != null ? ` • %${c.confidence}` : ''}
                      </span>
                    </div>
                    <div className="text-[11px] mt-0.5 line-clamp-1" style={{ color: 'var(--muted)' }}>
                      {c.reasons?.[0] || c.flip_condition}
                    </div>
                  </div>
                  <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                    <span className="font-mono-num text-xs font-bold">{fmtTry(c.price_try)}</span>
                    <button
                      onClick={async () => {
                        await api.toggleMarketWatch(c.symbol, 'add');
                        await loadOverview();
                        onToast(`${c.symbol} izlemeye alındı ✓`);
                      }}
                      className="px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer"
                      style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                    >
                      İzle
                    </button>
                    <button
                      onClick={async () => {
                        await api.dismissMarketCandidate(c.id);
                        await loadOverview();
                        onToast(`${c.symbol} 10 günlüğüne geçildi.`);
                      }}
                      className="px-2.5 py-1 rounded-full text-[11px] cursor-pointer"
                      style={{ background: 'var(--bg)', color: 'var(--muted)', border: '1px solid var(--border)' }}
                    >
                      Geç
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Isınanlar + Sanal Portföy */}
        <div className="lg:col-span-5 space-y-4">
          <div className="p-4 rounded-3xl glass-card space-y-2.5">
            <div className="text-sm font-bold flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-amber-400" /> Isınanlar (Al Eşiğine Yaklaşan 3 Hisse)
            </div>
            {warming.length === 0 ? (
              <div className="text-xs py-2" style={{ color: 'var(--muted)' }}>Henüz ısınan hisse yok.</div>
            ) : (
              warming.map((w) => (
                <div
                  key={w.symbol}
                  onClick={() => openDossier(w.symbol)}
                  className="p-2.5 rounded-2xl flex items-center justify-between cursor-pointer hover:opacity-90"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                >
                  <div>
                    <span className="font-mono-num text-xs font-bold">{w.symbol}</span>{' '}
                    <span className="text-[11px]" style={{ color: 'var(--muted)' }}>{w.sector}</span>
                  </div>
                  <div className="font-mono-num text-xs">
                    <span className="text-amber-300 font-bold">+{w.score}</span> • {fmtTry(w.price_try)}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="p-4 rounded-3xl glass-card space-y-2.5">
            <div className="text-sm font-bold flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-sky-400" /> 🧪 Sanal Portföy (Kağıt İşlem)
            </div>
            {paperTrades.length === 0 ? (
              <div className="text-xs" style={{ color: 'var(--muted)' }}>
                Herhangi bir hissenin Dosya ekranından <strong>10.000 ₺ Sanal Al</strong> diyerek modeli risksiz test edebilirsin.
              </div>
            ) : (
              <div className="space-y-2">
                {paperTrades.slice(0, 6).map((pt) => (
                  <div
                    key={pt.id}
                    className="p-2.5 rounded-2xl flex items-center justify-between gap-2 text-xs"
                    style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                  >
                    <div>
                      <span className="font-mono-num font-bold">{pt.symbol}</span>{' '}
                      <span className="text-[10px]" style={{ color: 'var(--muted)' }}>
                        {pt.entry_price_try} → {pt.current_price_try} ₺
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className="font-mono-num font-bold"
                        style={{ color: pt.live_pnl_try >= 0 ? '#34D399' : '#FDA4AF' }}
                      >
                        {pt.live_pnl_try >= 0 ? '+' : ''}{fmtTry(pt.live_pnl_try)} ({pt.live_pnl_pct}%)
                      </span>
                      {pt.status === 'open' && (
                        <button
                          onClick={async () => {
                            const r = await api.closePaperTrade(pt.id);
                            await loadOverview();
                            onToast(`${pt.symbol} sanal pozisyon kapatıldı (${r.pnl_pct}%).`);
                          }}
                          className="px-2 py-0.5 rounded-lg text-[10px] cursor-pointer"
                          style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}
                        >
                          Kapat
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="text-center text-[11px] opacity-60">
        Hayye’nin etiketleri kişisel analiz amaçlı tahmindir, yatırım tavsiyesi değildir.
      </div>
        </>
      )}
    </div>
  );
};
