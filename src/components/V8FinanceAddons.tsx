import React, { useEffect, useState } from 'react';
import { Copy, ExternalLink, RefreshCw, Ticket, Waves } from 'lucide-react';
import { api } from '../api';
import { fmtTry } from '../types';

interface Props {
  onToast: (msg: string) => void;
}

export const V8FinanceAddons: React.FC<Props> = ({ onToast }) => {
  const [river, setRiver] = useState<{
    next_30d_total_try: number;
    timeline: { id: string; kind: string; title: string; amount_try: number; date_iso: string; days_left: number; badge: string }[];
  } | null>(null);
  const [coupons, setCoupons] = useState<{
    user_stores: string[];
    matched_count: number;
    items: { id: string; code: string; store: string; summary: string; source: string; url: string; matched: boolean; posted_at: string }[];
  } | null>(null);
  const [onlyMatched, setOnlyMatched] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [r, c] = await Promise.all([api.getMoneyRiver(), api.getSmartCoupons()]);
      setRiver(r);
      setCoupons(c);
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const visibleCoupons = (coupons?.items || []).filter((c) => !onlyMatched || c.matched);

  return (
    <div className="space-y-5">
      {/* 🌊 PARA NEHRİ (60 Günlük Yatay Takvim Akışı) */}
      <div className="p-4 sm:p-5 rounded-3xl glass-card space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-2xl flex items-center justify-center"
              style={{ background: 'rgba(56,189,248,0.16)', color: '#38BDF8' }}
            >
              <Waves className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-semibold">🌊 Para Nehri (60 Günlük Akış)</div>
              <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                Önümüzdeki 30 günde sabit çıkış:{' '}
                <strong className="font-mono-num" style={{ color: 'var(--ink)' }}>
                  {fmtTry(river?.next_30d_total_try || 0)}
                </strong>
              </div>
            </div>
          </div>
          <button
            onClick={load}
            className="px-3 py-1.5 rounded-full text-xs flex items-center gap-1.5 cursor-pointer"
            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Yenile
          </button>
        </div>

        {!river?.timeline?.length ? (
          <div className="text-xs py-4 text-center" style={{ color: 'var(--muted)' }}>
            Önümüzdeki 60 günde planlı ödeme veya özel gün görünmüyor. Abonelikler sekmesinden ekleyebilirsin.
          </div>
        ) : (
          <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {river.timeline.map((t) => {
              const urgent = t.days_left <= 5;
              const isDate = t.kind === 'special_date';
              return (
                <div
                  key={t.id}
                  className="shrink-0 w-44 p-3 rounded-2xl flex flex-col justify-between gap-2"
                  style={{
                    background: isDate
                      ? 'rgba(244,63,94,0.12)'
                      : urgent
                      ? 'rgba(245,158,11,0.12)'
                      : 'var(--surface-2)',
                    border: `1px solid ${
                      isDate ? 'rgba(244,63,94,0.35)' : urgent ? 'rgba(245,158,11,0.38)' : 'var(--border)'
                    }`,
                  }}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-mono-num" style={{ color: 'var(--muted)' }}>
                      {t.date_iso}
                    </span>
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-mono-num font-bold"
                      style={{
                        background: urgent ? 'rgba(245,158,11,0.22)' : 'var(--bg)',
                        color: isDate ? '#FDA4AF' : urgent ? '#FCD34D' : 'var(--accent)',
                      }}
                    >
                      {t.days_left === 0 ? 'BUGÜN' : `${t.days_left}g`}
                    </span>
                  </div>
                  <div className="text-xs font-semibold truncate">{t.title}</div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span style={{ color: 'var(--muted)' }}>{t.badge}</span>
                    {t.amount_try > 0 && (
                      <strong className="font-mono-num" style={{ color: 'var(--ink)' }}>
                        {fmtTry(t.amount_try)}
                      </strong>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 🎟️ AKILLI KUPON CÜZDANI */}
      <div className="p-4 sm:p-5 rounded-3xl glass-card space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-2xl flex items-center justify-center"
              style={{ background: 'rgba(16,185,129,0.16)', color: 'var(--accent)' }}
            >
              <Ticket className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-semibold">🎟️ Akıllı Kupon Cüzdanı</div>
              <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                9 Telegram kanalı &amp; grup kodlarından mağazalarınla eşleşenler ({coupons?.matched_count || 0} eşleşme)
              </div>
            </div>
          </div>
          <button
            onClick={() => setOnlyMatched((v) => !v)}
            className="px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer"
            style={{
              background: onlyMatched ? 'var(--accent)' : 'var(--surface-2)',
              color: onlyMatched ? 'var(--accent-ink)' : 'var(--ink)',
              border: '1px solid var(--border)',
            }}
          >
            {onlyMatched ? '✓ Sadece Benim Mağazalarım' : 'Sadece Eşleşenleri Göster'}
          </button>
        </div>

        {!visibleCoupons.length ? (
          <div className="text-xs py-4 text-center" style={{ color: 'var(--muted)' }}>
            Şu an aktif eşleşen kupon kodu bulunmadı. Yeni Telegram taramaları otomatik eklenir.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {visibleCoupons.map((c) => (
              <div
                key={c.id}
                className="p-3 rounded-2xl flex flex-col justify-between gap-2"
                style={{
                  background: c.matched ? 'rgba(16,185,129,0.1)' : 'var(--surface-2)',
                  border: `1px solid ${c.matched ? 'rgba(16,185,129,0.35)' : 'var(--border)'}`,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold truncate">{c.store}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    {c.matched && (
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/20 text-emerald-300">
                        SENİN MAĞAZAN
                      </span>
                    )}
                    <span className="text-[10px]" style={{ color: 'var(--muted)' }}>
                      {c.source}
                    </span>
                  </div>
                </div>
                <div className="text-[11px] line-clamp-2" style={{ color: 'var(--muted)' }}>
                  {c.summary}
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <code
                    className="px-2.5 py-1 rounded-xl text-xs font-mono-num font-bold tracking-wider"
                    style={{ background: 'var(--bg)', color: 'var(--accent)', border: '1px dashed var(--border-strong)' }}
                  >
                    {c.code}
                  </code>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(c.code);
                        onToast(`Kupon kopyalandı: ${c.code}`);
                      }}
                      className="px-2.5 py-1 rounded-xl text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      style={{ background: 'var(--ink)', color: 'var(--bg)' }}
                    >
                      <Copy className="w-3 h-3" /> Kopyala
                    </button>
                    {c.url && (
                      <a
                        href={c.url}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 rounded-xl"
                        style={{ background: 'var(--bg)', color: 'var(--ink)' }}
                        title="Fırsata git"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
