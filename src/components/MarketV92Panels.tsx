import React, { useEffect, useState } from 'react';
import { Award, Lock, Newspaper, RefreshCw, Unlock, Volume2, VolumeX } from 'lucide-react';
import { api } from '../api';
import { fmtTry } from '../types';

interface Props {
  onToast: (msg: string) => void;
  onOpenStock?: (sym: string) => void;
}

export const MorningPaperPanel: React.FC<Props> = ({ onToast, onOpenStock }) => {
  const [tone, setTone] = useState<'sakin' | 'muhabir' | 'kanka'>(() => {
    try { return (localStorage.getItem('hayye_voice_tone') as any) || 'muhabir'; } catch { return 'muhabir'; }
  });
  const [brief, setBrief] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  const load = async (t = tone) => {
    setBusy(true);
    try {
      const r = await api.getMarketBrief(t);
      setBrief(r.brief);
    } catch {}
    setBusy(false);
  };

  useEffect(() => {
    load(tone);
  }, [tone]);

  const toggleSpeak = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onToast('Bu tarayıcı sesli okumayı desteklemiyor.');
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    if (!brief) return;
    const text = `Hayye Sabah Gazetesi. ${brief.headline}. Piyasa havası ${brief.weather?.label || ''}. ${brief.karne_note || ''}`;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'tr-TR';
    u.rate = 1.02;
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  };

  return (
    <div className="p-5 sm:p-6 rounded-3xl glass-card space-y-5">
      {/* Gazete Başlık Şeridi (Masthead) */}
      <div className="pb-4 flex flex-wrap items-end justify-between gap-3" style={{ borderBottom: '1px solid var(--border-strong)' }}>
        <div>
          <div className="text-[10px] uppercase tracking-[0.22em]" style={{ color: 'var(--muted)' }}>
            HAYYE SABAH GAZETESİ • {brief?.brief_date || 'BUGÜN'} • 08:30 BÜLTENİ
          </div>
          <h2 className="font-editorial text-3xl sm:text-4xl leading-tight mt-1">
            {brief?.weather?.icon || '🗞️'} Günün Manşeti
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(['sakin', 'muhabir', 'kanka'] as const).map((t) => (
            <button
              key={t}
              onClick={() => {
                setTone(t);
                try { localStorage.setItem('hayye_voice_tone', t); } catch {}
              }}
              className="px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer"
              style={{
                background: tone === t ? 'var(--accent)' : 'var(--surface-2)',
                color: tone === t ? 'var(--accent-ink)' : 'var(--muted)',
              }}
            >
              {t === 'sakin' ? 'Sakin' : t === 'muhabir' ? 'Muhabir' : 'Hataylı Kanka'}
            </button>
          ))}
          <button
            onClick={toggleSpeak}
            className="px-3 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
            title="Ücretsiz Türkçe sesli okuma"
          >
            {speaking ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
            {speaking ? 'Durdur' : 'Dinle'}
          </button>
          <button
            onClick={async () => {
              setBusy(true);
              const r = await api.generateMarketBrief(tone).catch(() => null);
              if (r?.brief) setBrief(r.brief);
              setBusy(false);
              onToast('Sabah Gazetesi tazelendi ✓');
            }}
            className="p-1.5 rounded-full cursor-pointer"
            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
            title="Yeniden üret"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {!brief ? (
        <div className="py-10 text-center text-xs" style={{ color: 'var(--muted)' }}>Gazete hazırlanıyor...</div>
      ) : (
        <>
          {/* Büyük Manşet */}
          <div className="p-4 rounded-2xl" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            <div className="font-editorial text-2xl sm:text-3xl leading-snug">{brief.headline}</div>
            <div className="flex flex-wrap items-center gap-3 mt-3 text-xs font-mono-num" style={{ color: 'var(--muted)' }}>
              <span>{brief.weather?.icon} {brief.weather?.label}</span>
              {brief.bist100_close > 0 && <span>BIST 100: <strong style={{ color: 'var(--ink)' }}>{brief.bist100_close.toLocaleString('tr-TR')}</strong></span>}
              {brief.usd_try > 0 && <span>USD: <strong style={{ color: 'var(--ink)' }}>{brief.usd_try} ₺</strong></span>}
              {brief.gold_gram_try > 0 && <span>Altın: <strong style={{ color: 'var(--ink)' }}>{brief.gold_gram_try} ₺</strong></span>}
            </div>
          </div>

          {/* 2 Sütunlu Gazete Gövdesi */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
                Bugün Dikkat (En Fazla 3)
              </div>
              {(brief.attention || []).length === 0 ? (
                <div className="text-xs" style={{ color: 'var(--muted)' }}>Öne çıkan yeni Al etiketi yok.</div>
              ) : (
                brief.attention.map((a: any) => (
                  <div
                    key={a.symbol}
                    onClick={() => onOpenStock?.(a.symbol)}
                    className="p-3 rounded-2xl cursor-pointer hover:opacity-90 space-y-1"
                    style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono-num font-bold">{a.symbol} • {a.name}</span>
                      <span className="font-mono-num font-bold text-emerald-300">+{a.score} • %{a.confidence}</span>
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                      {fmtTry(a.price_try)} — {a.note}
                    </div>
                  </div>
                ))
              )}

              <div className="p-3 rounded-2xl text-xs" style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.22)' }}>
                <strong>📋 Karne Köşesi:</strong> {brief.karne_note}
              </div>
            </div>

            <div className="space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
                Takvim &amp; Hayye’nin Geri Kalanı
              </div>
              <div className="p-3.5 rounded-2xl space-y-1.5 text-xs" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                {(brief.calendar || []).length === 0 ? (
                  <div style={{ color: 'var(--muted)' }}>Bugün için takvim kaydı yok.</div>
                ) : (
                  brief.calendar.map((c: string, i: number) => <div key={i}>{c}</div>)
                )}
              </div>
              {brief.rest_of_hayye && (
                <div className="p-3.5 rounded-2xl space-y-1 text-xs" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                  <div className="font-semibold">🛍️ Takip &amp; Abonelik Özeti</div>
                  <div style={{ color: 'var(--muted)' }}>
                    {brief.rest_of_hayye.tracked_count} aktif ürün takibi • {brief.rest_of_hayye.sub_count} aktif abonelik
                  </div>
                  {(brief.rest_of_hayye.latest_titles || []).map((t: string, i: number) => (
                    <div key={i} className="text-[11px] truncate opacity-80">• {t}</div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export const ReportCardPanel: React.FC<Props> = ({ onToast }) => {
  const [rc, setRc] = useState<any>(null);

  const load = async () => {
    try {
      const r = await api.getMarketReportCard();
      setRc(r);
    } catch {}
  };

  useEffect(() => {
    load();
  }, []);

  if (!rc) return <div className="py-10 text-center text-xs" style={{ color: 'var(--muted)' }}>Karne yükleniyor...</div>;
  const curW = rc.weights?.[0];

  return (
    <div className="space-y-4">
      <div className="p-5 rounded-3xl glass-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl flex items-center justify-center" style={{ background: 'rgba(16,185,129,0.16)', color: 'var(--accent)' }}>
              <Award className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-bold">📋 Hayye Piyasa Karnesi (Değiştirilemez Kayıt)</div>
              <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                Toplam {rc.total_signals_logged} etiket kayda geçti • 20 iş günü dolan: {rc.evaluated_20d}
              </div>
            </div>
          </div>
          {curW && (
            <button
              onClick={async () => {
                try {
                  const r = await api.lockMarketWeights(!curW.locked);
                  await load();
                  onToast(r.locked ? 'Ağırlıklar kilitlendi 🔒' : 'Otomatik aylık ağırlık ayarı açıldı 🔓');
                } catch (e: any) {
                  onToast(e?.message || 'Sadece yönetici değiştirebilir.');
                }
              }}
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
            >
              {curW.locked ? <Lock className="w-3.5 h-3.5 text-amber-300" /> : <Unlock className="w-3.5 h-3.5 text-emerald-400" />}
              {curW.locked ? 'Ağırlık Kilitli' : 'Otomatik Ayar Açık'}
            </button>
          )}
        </div>

        {/* Ana Karne Metrikleri */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono-num">
          <div className="p-3.5 rounded-2xl" style={{ background: 'var(--surface-2)' }}>
            <div className="text-[10px]" style={{ color: 'var(--muted)' }}>CANLI AL İSABETİ (20G)</div>
            <div className="text-xl font-bold text-emerald-400 mt-1">
              {rc.al_hit_rate_pct !== null ? `%${rc.al_hit_rate_pct}` : 'Bekleniyor'}
            </div>
            <div className="text-[10px]" style={{ color: 'var(--muted)' }}>İlk 20 iş günü dolunca açılır</div>
          </div>
          <div className="p-3.5 rounded-2xl" style={{ background: 'var(--surface-2)' }}>
            <div className="text-[10px]" style={{ color: 'var(--muted)' }}>5 YILLIK BACKTEST ALFA</div>
            <div className="text-xl font-bold text-emerald-300 mt-1">+{rc.backtest_reference.avg_excess_vs_bist_pct} puan</div>
            <div className="text-[10px]" style={{ color: 'var(--muted)' }}>BIST 100 üstü / 20g (939 Al)</div>
          </div>
          <div className="p-3.5 rounded-2xl" style={{ background: 'var(--surface-2)' }}>
            <div className="text-[10px]" style={{ color: 'var(--muted)' }}>PPF RİSKSİZ EŞİK (20G)</div>
            <div className="text-xl font-bold text-sky-300 mt-1">%{rc.ppf_benchmark_20d_pct}</div>
            <div className="text-[10px]" style={{ color: 'var(--muted)' }}>Para Piyasası Fonu kıyası</div>
          </div>
          <div className="p-3.5 rounded-2xl" style={{ background: 'var(--surface-2)' }}>
            <div className="text-[10px]" style={{ color: 'var(--muted)' }}>SENİN TAHMİNLERİN</div>
            <div className="text-xl font-bold mt-1">{rc.user_predictions_count} iddia</div>
            <div className="text-[10px]" style={{ color: 'var(--muted)' }}>Kasa → Günün Piyasa İddiası</div>
          </div>
        </div>

        {/* Ağırlık Sürümleri */}
        <div className="space-y-2">
          <div className="text-xs font-bold flex items-center gap-1.5">
            <Newspaper className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} /> Ağırlık Tarihçesi (Fren: min 30 sonuç, max ±5 puan/ay)
          </div>
          {(rc.weights || []).map((w: any) => (
            <div key={w.version} className="p-3 rounded-2xl flex flex-wrap items-center justify-between gap-2 text-xs" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <span>
                <strong className="font-mono-num">v{w.version}</strong> • Teknik %{Math.round(w.tech_w * 100)} / Haber %{Math.round(w.news_w * 100)} / Temel %{Math.round(w.fund_w * 100)}
              </span>
              <span className="text-[11px]" style={{ color: 'var(--muted)' }}>{w.reason}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
