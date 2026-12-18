import React, { useEffect, useState } from 'react';
import { Calculator, ExternalLink, Landmark, Newspaper, PlaneTakeoff, RefreshCw } from 'lucide-react';
import { api } from '../api';
import { fmtTry } from '../types';

interface Props {
  onToast: (msg: string) => void;
  onOpenStock?: (sym: string) => void;
}

const STAGES = [
  { id: 'taslak', title: '1. Taslak', color: '#94A3B8' },
  { id: 'spk_onay', title: '2. SPK Onayı', color: '#38BDF8' },
  { id: 'talep', title: '3. Talep Toplama', color: '#10B981' },
  { id: 'islem', title: '4. İşlem Görüyor', color: '#F59E0B' },
];

export const IpoRunwayPanel: React.FC<Props> = ({ onToast }) => {
  const [ipos, setIpos] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  // Mini Tavan & Lot Hesaplayıcı
  const [calcOpen, setCalcOpen] = useState(false);
  const [ipoPrice, setIpoPrice] = useState('35');
  const [totalLotsM, setTotalLotsM] = useState('40'); // milyon lot
  const [participantsM, setParticipantsM] = useState('2.5'); // milyon kişi

  const load = async () => {
    try {
      const r = await api.getMarketIpos();
      setIpos(r.items || []);
    } catch {}
  };

  useEffect(() => {
    load();
  }, []);

  const handleRefresh = async () => {
    setBusy(true);
    try {
      const r = await api.refreshMarketIpos();
      await load();
      onToast(`Halka Arz Pisti güncellendi (${r.count} kayıt).`);
    } catch (e: any) {
      onToast(e?.message || 'Halka arz taraması başarısız.');
    }
    setBusy(false);
  };

  const p = Math.max(0.1, Number(ipoPrice.replace(',', '.')) || 0);
  const lots = Math.max(0.1, Number(totalLotsM.replace(',', '.')) || 0) * 1_000_000;
  const people = Math.max(0.1, Number(participantsM.replace(',', '.')) || 1) * 1_000_000;
  const estLot = Math.max(1, Math.floor((lots * 0.7) / people)); // %70 bireysel varsayımı
  const estCost = estLot * p;
  const tavanProfit = (n: number) => Math.round(estCost * (Math.pow(1.1, n) - 1));

  return (
    <div className="space-y-4">
      <div className="p-4 sm:p-5 rounded-3xl glass-card flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl flex items-center justify-center" style={{ background: 'rgba(16,185,129,0.16)', color: 'var(--accent)' }}>
            <PlaneTakeoff className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-bold">🛫 Halka Arz Pisti (Taslak → SPK → Talep → İşlem)</div>
            <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
              Aktif talep toplama tarihleri otomatik 🌊 Para Nehri’ne de akar.
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setCalcOpen((v) => !v)}
            className="px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            style={{ background: calcOpen ? 'var(--accent)' : 'var(--surface-2)', color: calcOpen ? 'var(--accent-ink)' : 'var(--ink)', border: '1px solid var(--border)' }}
          >
            <Calculator className="w-3.5 h-3.5" /> Tavan &amp; Lot Hesapla
          </button>
          <button
            onClick={handleRefresh}
            disabled={busy}
            className="px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            style={{ background: 'var(--ink)', color: 'var(--bg)' }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} /> Yenile
          </button>
        </div>
      </div>

      {/* Tavan & Kişi Başı Lot Hesaplayıcı */}
      {calcOpen && (
        <div className="p-4 rounded-3xl glass-card space-y-3">
          <div className="text-xs font-bold">🧮 Halka Arz Tavan &amp; Kişi Başı Lot Simülatörü (%70 Bireysel Pay)</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="text-[11px] space-y-1">
              <span style={{ color: 'var(--muted)' }}>Arz Fiyatı (₺)</span>
              <input value={ipoPrice} onChange={(e) => setIpoPrice(e.target.value)} className="w-full px-3 py-1.5 rounded-xl font-mono-num text-xs bg-transparent" style={{ border: '1px solid var(--border)', color: 'var(--ink)' }} />
            </label>
            <label className="text-[11px] space-y-1">
              <span style={{ color: 'var(--muted)' }}>Toplam Lot (Milyon)</span>
              <input value={totalLotsM} onChange={(e) => setTotalLotsM(e.target.value)} className="w-full px-3 py-1.5 rounded-xl font-mono-num text-xs bg-transparent" style={{ border: '1px solid var(--border)', color: 'var(--ink)' }} />
            </label>
            <label className="text-[11px] space-y-1">
              <span style={{ color: 'var(--muted)' }}>Tahmini Katılımcı (Milyon)</span>
              <input value={participantsM} onChange={(e) => setParticipantsM(e.target.value)} className="w-full px-3 py-1.5 rounded-xl font-mono-num text-xs bg-transparent" style={{ border: '1px solid var(--border)', color: 'var(--ink)' }} />
            </label>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs font-mono-num">
            <div className="p-2.5 rounded-2xl" style={{ background: 'var(--surface-2)' }}>
              <div className="text-[10px]" style={{ color: 'var(--muted)' }}>Kişi Başı</div>
              <div className="font-bold text-emerald-300">{estLot} Lot ({fmtTry(estCost)})</div>
            </div>
            {[3, 5, 7, 10].map((t) => (
              <div key={t} className="p-2.5 rounded-2xl" style={{ background: 'var(--surface-2)' }}>
                <div className="text-[10px]" style={{ color: 'var(--muted)' }}>{t}. Tavan Kâr</div>
                <div className="font-bold text-emerald-400">+{fmtTry(tavanProfit(t))}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4 Aşamalı Yatay Pist */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
        {STAGES.map((st) => {
          const list = ipos.filter((i) => i.stage === st.id);
          return (
            <div key={st.id} className="p-3.5 rounded-3xl glass-card space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold" style={{ color: st.color }}>{st.title}</span>
                <span className="text-[10px] font-mono-num px-2 py-0.5 rounded-full" style={{ background: 'var(--surface-2)' }}>{list.length}</span>
              </div>
              {list.length === 0 ? (
                <div className="text-[11px] py-6 text-center opacity-50">Bu aşamada kayıt yok</div>
              ) : (
                <div className="space-y-2">
                  {list.map((ip) => (
                    <div key={ip.id} className="p-3 rounded-2xl space-y-1.5" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                      <div className="flex items-start justify-between gap-1.5">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold leading-snug line-clamp-2">{ip.company}</div>
                          {ip.symbol && <span className="font-mono-num text-[10px] text-emerald-300 font-bold">{ip.symbol}</span>}
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold shrink-0 bg-emerald-500/15 text-emerald-300">
                          {ip.label}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]" style={{ color: 'var(--muted)' }}>
                        {ip.demand_end && <span>📅 {ip.demand_end}</span>}
                        {ip.katilim_ok ? <span className="text-emerald-300">✓ Katılım</span> : null}
                      </div>
                      {ip.prospectus_url && (
                        <a href={ip.prospectus_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[10px] underline opacity-75 hover:opacity-100">
                          İzahname &amp; Detay <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const FundsPanel: React.FC<Props> = () => {
  const [funds, setFunds] = useState<any[]>([]);
  const [onlyKatilim, setOnlyKatilim] = useState(false);

  useEffect(() => {
    api.getMarketFunds().then((r) => setFunds(r.items || [])).catch(() => {});
  }, []);

  const visible = funds.filter((f) => !onlyKatilim || f.katilim_ok);

  return (
    <div className="p-4 sm:p-5 rounded-3xl glass-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl flex items-center justify-center" style={{ background: 'rgba(56,189,248,0.16)', color: '#38BDF8' }}>
            <Landmark className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-bold">🏦 TEFAS Popüler Fonlar</div>
            <div className="text-[11px]" style={{ color: 'var(--muted)' }}>Hisse, Yabancı Teknoloji, Katılım, PPF ve Altın fonları</div>
          </div>
        </div>
        <button
          onClick={() => setOnlyKatilim((v) => !v)}
          className="px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
          style={{ background: onlyKatilim ? 'var(--accent)' : 'var(--surface-2)', color: onlyKatilim ? 'var(--accent-ink)' : 'var(--ink)', border: '1px solid var(--border)' }}
        >
          {onlyKatilim ? '✓ Sadece Katılım Fonları' : 'Katılım Filtresi'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {visible.map((f) => (
          <div key={f.symbol} className="p-3.5 rounded-2xl space-y-1.5" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            <div className="flex items-center justify-between">
              <span className="font-mono-num font-bold text-sm">{f.symbol}</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: 'var(--bg)', color: 'var(--muted)' }}>
                {f.sector}
              </span>
            </div>
            <div className="text-xs line-clamp-2" style={{ color: 'var(--ink)' }}>{f.name}</div>
            <div className="flex items-center justify-between pt-1 text-[10px]" style={{ color: 'var(--muted)' }}>
              <span>{f.katilim_ok ? '🟢 Katılım Uygun' : 'TEFAS'}</span>
              <a href={`https://www.tefas.gov.tr/FonAnaliz.aspx?FonKod=${f.symbol}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">
                TEFAS Kartı <ExternalLink className="w-2.5 h-2.5" />
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const MarketNewsPanel: React.FC<Props> = ({ onToast, onOpenStock }) => {
  const [news, setNews] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const r = await api.getMarketNews();
      setNews(r.items || []);
    } catch {}
  };

  useEffect(() => {
    load();
  }, []);

  const handleRefresh = async () => {
    setBusy(true);
    try {
      const r = await api.refreshMarketNews();
      await load();
      onToast(`Haberler tazelendi: ${r.inserted} yeni haber (${r.ai_classified} Workers AI ile sınıflandırıldı).`);
    } catch (e: any) {
      onToast(e?.message || 'Haber yenilenemedi.');
    }
    setBusy(false);
  };

  return (
    <div className="p-4 sm:p-5 rounded-3xl glass-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl flex items-center justify-center" style={{ background: 'rgba(168,85,247,0.16)', color: '#C084FC' }}>
            <Newspaper className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-bold">📰 KAP &amp; Ekonomi Haber Akışı (Workers AI + Kural Tablosu)</div>
            <div className="text-[11px]" style={{ color: 'var(--muted)' }}>5 günlük yarı ömürle hisse haber puanına otomatik işlenir</div>
          </div>
        </div>
        <button
          onClick={handleRefresh}
          disabled={busy}
          className="px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          style={{ background: 'var(--ink)', color: 'var(--bg)' }}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} /> Haberleri Tara
        </button>
      </div>

      {news.length === 0 ? (
        <div className="text-xs py-6 text-center" style={{ color: 'var(--muted)' }}>
          Henüz haber çekilmedi — sağ üstten “Haberleri Tara”ya basabilirsin.
        </div>
      ) : (
        <div className="space-y-2">
          {news.map((n) => {
            const dir = Number(n.direction || 0);
            const pillCol = dir > 0.15 ? '#34D399' : dir < -0.15 ? '#FDA4AF' : '#94A3B8';
            return (
              <div key={n.id} className="p-3 rounded-2xl flex flex-wrap items-start justify-between gap-2" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                <div className="space-y-1 flex-1 min-w-[200px]">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {n.symbol && (
                      <button
                        onClick={() => onOpenStock?.(n.symbol)}
                        className="px-2 py-0.5 rounded-full text-[10px] font-mono-num font-bold cursor-pointer bg-emerald-500/20 text-emerald-300"
                      >
                        {n.symbol}
                      </button>
                    )}
                    <span className="text-[10px] font-semibold" style={{ color: pillCol }}>
                      {dir > 0.15 ? '▲ Pozitif' : dir < -0.15 ? '▼ Negatif' : '● Nötr'}
                    </span>
                    <span className="text-[10px]" style={{ color: 'var(--muted)' }}>
                      {n.source} • {n.classifier === 'workers_ai' ? '🤖 Workers AI' : '⚖️ Kural'}
                    </span>
                  </div>
                  <div className="text-xs font-medium leading-snug">{n.title}</div>
                </div>
                {n.url && (
                  <a href={n.url} target="_blank" rel="noreferrer" className="p-1.5 rounded-lg opacity-70 hover:opacity-100">
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
