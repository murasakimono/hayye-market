import React, { useEffect, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Coins,
  CreditCard,
  ExternalLink,
  Plus,
  RefreshCw,
  Trash2,
  TrendingDown,
  TrendingUp,
  Truck,
  Wallet,
} from 'lucide-react';
import { api } from '../api';
import { fmtTry } from '../types';
import { V8FinanceAddons } from './V8FinanceAddons';
import { V8AutomationPanel } from './V8AutomationPanel';
import { MarketHub } from './MarketHub';

interface Props {
  onToast: (msg: string) => void;
}

const ASSET_OPTIONS = [
  { code: 'GRA', name: 'Gram Altın', unit: 'gr' },
  { code: 'CEYREKALTIN', name: 'Çeyrek Altın', unit: 'adet' },
  { code: 'CUMHURIYETALTINI', name: 'Cumhuriyet Altını', unit: 'adet' },
  { code: 'GUMUS', name: 'Gram Gümüş', unit: 'gr' },
  { code: 'USD', name: 'ABD Doları', unit: '$' },
  { code: 'EUR', name: 'Euro', unit: '€' },
  { code: 'GBP', name: 'Sterlin', unit: '£' },
  { code: 'BTC', name: 'Bitcoin', unit: 'BTC' },
  { code: 'ETH', name: 'Ethereum', unit: 'ETH' },
];

const CARRIERS = [
  { id: 'hepsijet', label: 'HepsiJet' },
  { id: 'yurtici', label: 'Yurtiçi Kargo' },
  { id: 'aras', label: 'Aras Kargo' },
  { id: 'mng', label: 'MNG Kargo' },
  { id: 'trendyol', label: 'Trendyol Express' },
  { id: 'kolaygelsin', label: 'Kolay Gelsin' },
  { id: 'surat', label: 'Sürat Kargo' },
  { id: 'ptt', label: 'PTT Kargo' },
];

const CARGO_STEPS = ['Kargoya Verildi', 'Transferde', 'Dağıtımda', 'Teslim Edildi'];

export const VaultFinanceHub: React.FC<Props> = ({ onToast }) => {
  const [sub, setSub] = useState<'market' | 'finance' | 'subs' | 'cargo' | 'river' | 'autopilot'>('market');

  // Finance + Portfolio + Predictions
  const [port, setPort] = useState<any>(null);
  const [preds, setPreds] = useState<any>(null);
  const [assetCode, setAssetCode] = useState('GRA');
  const [qty, setQty] = useState('');
  const [avgCost, setAvgCost] = useState('');
  const [portNote, setPortNote] = useState('');

  // Subscriptions
  const [subs, setSubs] = useState<any>(null);
  const [subName, setSubName] = useState('');
  const [subCat, setSubCat] = useState('Dijital');
  const [subAmt, setSubAmt] = useState('');
  const [subCycle, setSubCycle] = useState<'monthly' | 'quarterly' | 'yearly'>('monthly');
  const [subDay, setSubDay] = useState('1');
  const [subCard, setSubCard] = useState('');

  // Cargo
  const [cargos, setCargos] = useState<any[]>([]);
  const [carrier, setCarrier] = useState('hepsijet');
  const [trackNo, setTrackNo] = useState('');
  const [cargoLabel, setCargoLabel] = useState('');
  const [cargoBusy, setCargoBusy] = useState(false);

  const loadAll = () => {
    api.getPortfolio().then(setPort).catch(() => {});
    api.getMarketPredictions().then(setPreds).catch(() => {});
    api.getSubscriptions().then(setSubs).catch(() => {});
    api.getCargoList().then(setCargos).catch(() => {});
  };

  useEffect(() => {
    loadAll();
  }, []);

  return (
    <div className="space-y-6">
      {/* Sub-navigation (mobilde tek satır yatay kaydırılabilir) */}
      <div className="flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {[
          { id: 'market', label: '🧭 Piyasa (BIST & Pusula)', icon: TrendingUp },
          { id: 'finance', label: '💰 Altın, Döviz & Portföy', icon: Coins },
          { id: 'subs', label: `📦 Abonelik Bekçisi${subs?.items?.length ? ` (${subs.items.length})` : ''}`, icon: CreditCard },
          { id: 'cargo', label: `🧾 Kargo Merkezi${cargos.length ? ` (${cargos.length})` : ''}`, icon: Truck },
          { id: 'river', label: '🌊 Para Nehri & Kuponlar', icon: Wallet },
          { id: 'autopilot', label: '🤖 Otopilot, Kurallar & Push', icon: Coins },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSub(t.id as any)}
            className="shrink-0 whitespace-nowrap px-4 py-2 rounded-full text-xs font-semibold cursor-pointer transition"
            style={{
              background: sub === t.id ? 'var(--ink)' : 'var(--surface-2)',
              color: sub === t.id ? 'var(--bg)' : 'var(--muted)',
              border: '1px solid var(--border)',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 0. v9.0: HAYYE PİYASA (BIST 100, Pusula, Dosya/Terazi, Sanal Portföy) */}
      {sub === 'market' && <MarketHub onToast={onToast} />}

      {/* 1. PİYASA, PORTFÖY & GÜNÜN İDDİASI */}
      {sub === 'finance' && (
        <div className="space-y-6">
          {/* Canlı Piyasa Bandı */}
          <div className="rounded-3xl glass-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Coins className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                  Canlı Piyasa (Altın • Gümüş • Döviz • Kripto)
                </h3>
                <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                  Spot piyasa (Kapalıçarşı’dan %1–3 farklı olabilir) • Son: {port?.updated_at ? String(port.updated_at).slice(0, 16).replace('T', ' ') : 'Yükleniyor...'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  api.getPortfolio().then(setPort);
                  onToast('Piyasa verileri tazelendi.');
                }}
                className="px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
              >
                <RefreshCw className="w-3.5 h-3.5" /> Yenile
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {(port?.assets || []).map((a: any) => {
                const up = Number(a.change_pct || 0) >= 0;
                return (
                  <div
                    key={a.code}
                    className="p-3 rounded-2xl space-y-1"
                    style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                  >
                    <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--muted)' }}>
                      <span className="font-semibold truncate">{a.name}</span>
                      <span
                        className="font-mono-num font-bold flex items-center text-[10px]"
                        style={{ color: up ? '#10B981' : '#F43F5E' }}
                      >
                        {up ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                        {Math.abs(Number(a.change_pct || 0)).toFixed(2)}%
                      </span>
                    </div>
                    <div className="font-mono-num text-sm font-bold">{fmtTry(a.selling)}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Kişisel Portföy / Föy Takibi */}
          <div className="rounded-3xl glass-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Wallet className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                  Kişisel Portföy / Föyüm (Sadece Sana Özel)
                </h3>
                <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                  Altın, gümüş, döviz ve kripto varlıklarını gir; anlık toplamını ve kâr/zararını gör.
                </p>
              </div>
              {port && (
                <div className="text-right">
                  <div className="font-mono-num text-xl font-bold">{fmtTry(port.total_value_try || 0)}</div>
                  {port.total_cost_try > 0 && (
                    <div
                      className="text-[11px] font-mono-num font-semibold"
                      style={{ color: port.total_pnl_try >= 0 ? '#10B981' : '#F43F5E' }}
                    >
                      {port.total_pnl_try >= 0 ? '+' : ''}
                      {fmtTry(port.total_pnl_try)} ({port.total_pnl_pct >= 0 ? '+' : ''}
                      {Number(port.total_pnl_pct || 0).toFixed(1)}%)
                    </div>
                  )}
                </div>
              )}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const q = Number(qty.replace(',', '.'));
                if (!q || q <= 0) return onToast('Miktar gir (örn. 5.5)');
                const opt = ASSET_OPTIONS.find((x) => x.code === assetCode);
                await api.addPortfolioHolding({
                  asset_code: assetCode,
                  asset_name: opt?.name || assetCode,
                  quantity: q,
                  avg_cost_try: Number(avgCost.replace(',', '.')) || 0,
                  note: portNote,
                });
                setQty('');
                setAvgCost('');
                setPortNote('');
                loadAll();
                onToast('Portföye eklendi.');
              }}
              className="grid grid-cols-1 sm:grid-cols-5 gap-2"
            >
              <select
                value={assetCode}
                onChange={(e) => setAssetCode(e.target.value)}
                className="rounded-xl px-3 py-2 text-xs"
                style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
              >
                {ASSET_OPTIONS.map((o) => (
                  <option key={o.code} value={o.code}>
                    {o.name} ({o.unit})
                  </option>
                ))}
              </select>
              <input
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                placeholder="Miktar (örn. 10)"
                className="rounded-xl px-3 py-2 text-xs"
                style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
              />
              <input
                value={avgCost}
                onChange={(e) => setAvgCost(e.target.value)}
                placeholder="Birim Alış Maliyeti ₺ (ops.)"
                className="rounded-xl px-3 py-2 text-xs"
                style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
              />
              <input
                value={portNote}
                onChange={(e) => setPortNote(e.target.value)}
                placeholder="Not (örn. Ziraat / Fiziki)"
                className="rounded-xl px-3 py-2 text-xs"
                style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <Plus className="w-3.5 h-3.5" /> Ekle
              </button>
            </form>

            {(port?.items || []).length > 0 && (
              <div className="space-y-2">
                {port.items.map((h: any) => (
                  <div
                    key={h.id}
                    className="p-3 rounded-2xl flex flex-wrap items-center justify-between gap-3"
                    style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                  >
                    <div>
                      <div className="text-xs font-bold">
                        {h.asset_name} • <span className="font-mono-num">{h.quantity}</span>
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                        Birim: {fmtTry(h.live_price_try)}
                        {h.avg_cost_try > 0 ? ` • Maliyet: ${fmtTry(h.avg_cost_try)}` : ''}
                        {h.note ? ` • ${h.note}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div className="font-mono-num text-sm font-bold">{fmtTry(h.value_try)}</div>
                        {h.cost_try > 0 && (
                          <div
                            className="text-[10px] font-mono-num font-semibold"
                            style={{ color: h.pnl_try >= 0 ? '#10B981' : '#F43F5E' }}
                          >
                            {h.pnl_try >= 0 ? '+' : ''}
                            {fmtTry(h.pnl_try)} ({h.pnl_pct >= 0 ? '+' : ''}
                            {Number(h.pnl_pct).toFixed(1)}%)
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.deletePortfolioHolding(h.id);
                          loadAll();
                        }}
                        className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Günün Piyasa İddiası */}
          <div className="rounded-3xl glass-card p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-2">
                🎯 Günün Piyasa İddiası ({preds?.date || 'Bugün'})
              </h3>
              <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                Grupça yön tahmini yap — bakalım kimin piyasa kâhinliği daha güçlü!
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(preds?.markets || []).map((m: any) => {
                const upPct = m.total > 0 ? Math.round((m.up / m.total) * 100) : 50;
                return (
                  <div
                    key={m.code}
                    className="p-3.5 rounded-2xl space-y-2.5"
                    style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{m.label}</span>
                      <span className="text-[10px]" style={{ color: 'var(--muted)' }}>
                        {m.total} oy
                      </span>
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                      {m.question}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await api.voteMarketPrediction(m.code, 'up');
                          api.getMarketPredictions().then(setPreds);
                          onToast(`${m.label} için Yükselir oyu verildi!`);
                        }}
                        className="py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                        style={{
                          background: m.my_vote === 'up' ? 'rgba(16,185,129,0.28)' : 'var(--bg)',
                          color: m.my_vote === 'up' ? '#6EE7B7' : 'var(--ink)',
                          border: `1px solid ${m.my_vote === 'up' ? '#10B981' : 'var(--border)'}`,
                        }}
                      >
                        <TrendingUp className="w-3.5 h-3.5" /> Yükselir ({m.up})
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.voteMarketPrediction(m.code, 'down');
                          api.getMarketPredictions().then(setPreds);
                          onToast(`${m.label} için Düşer oyu verildi!`);
                        }}
                        className="py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                        style={{
                          background: m.my_vote === 'down' ? 'rgba(244,63,94,0.28)' : 'var(--bg)',
                          color: m.my_vote === 'down' ? '#FDA4AF' : 'var(--ink)',
                          border: `1px solid ${m.my_vote === 'down' ? '#F43F5E' : 'var(--border)'}`,
                        }}
                      >
                        <TrendingDown className="w-3.5 h-3.5" /> Düşer ({m.down})
                      </button>
                    </div>
                    {m.total > 0 && (
                      <div className="h-1.5 rounded-full overflow-hidden flex bg-rose-500/40">
                        <div className="h-full bg-emerald-400" style={{ width: `${upPct}%` }} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 2. ABONELİK & SABİT GİDER BEKÇİSİ */}
      {sub === 'subs' && (
        <div className="rounded-3xl glass-card p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-2">
                <CreditCard className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                Abonelik & Sabit Gider Bekçisi
              </h3>
              <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                Aylık ve yıllık aboneliklerini tek yerde takip et; ödeme günlerini kaçırma.
              </p>
            </div>
            {subs && (
              <div className="text-right">
                <div className="font-mono-num text-lg font-bold">{fmtTry(subs.monthly_total_try || 0)} / ay</div>
                <div className="text-[11px] font-mono-num" style={{ color: 'var(--muted)' }}>
                  Yıllık: {fmtTry(subs.yearly_total_try || 0)}
                </div>
              </div>
            )}
          </div>

          {subs?.upcoming?.length > 0 && (
            <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-400/35 text-xs text-amber-200">
              ⏰ Yaklaşan ödemeler (5 gün içinde):{' '}
              {subs.upcoming.map((u: any) => `${u.name} (${u.days_left === 0 ? 'Bugün' : `${u.days_left} gün`})`).join(' • ')}
            </div>
          )}

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const amt = Number(subAmt.replace(',', '.'));
              if (!subName.trim() || !amt) return onToast('Abonelik adı ve tutar gir.');
              await api.addSubscription({
                name: subName.trim(),
                category: subCat,
                amount_try: amt,
                billing_cycle: subCycle,
                billing_day: Number(subDay) || 1,
                card_name: subCard.trim(),
              });
              setSubName('');
              setSubAmt('');
              setSubCard('');
              api.getSubscriptions().then(setSubs);
              onToast('Abonelik eklendi.');
            }}
            className="grid grid-cols-1 sm:grid-cols-6 gap-2"
          >
            <input
              value={subName}
              onChange={(e) => setSubName(e.target.value)}
              placeholder="Ad (Spotify, Suno, TurkNet...)"
              className="sm:col-span-2 rounded-xl px-3 py-2 text-xs"
              style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
            />
            <input
              value={subAmt}
              onChange={(e) => setSubAmt(e.target.value)}
              placeholder="Tutar ₺"
              className="rounded-xl px-3 py-2 text-xs"
              style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
            />
            <select
              value={subCycle}
              onChange={(e) => setSubCycle(e.target.value as any)}
              className="rounded-xl px-3 py-2 text-xs"
              style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
            >
              <option value="monthly">Aylık</option>
              <option value="quarterly">3 Aylık</option>
              <option value="yearly">Yıllık</option>
            </select>
            <input
              type="number"
              min={1}
              max={31}
              value={subDay}
              onChange={(e) => setSubDay(e.target.value)}
              placeholder="Gün (1-31)"
              className="rounded-xl px-3 py-2 text-xs"
              style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              <Plus className="w-3.5 h-3.5" /> Ekle
            </button>
          </form>

          <div className="space-y-2">
            {(subs?.items || []).map((s: any) => (
              <div
                key={s.id}
                className="p-3 rounded-2xl flex flex-wrap items-center justify-between gap-2"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
              >
                <div>
                  <div className="text-xs font-bold">{s.name}</div>
                  <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                    {s.renewal_date ? `Yenileme: ${s.renewal_date}` : `Her ayın ${s.billing_day}. günü`} • {s.billing_cycle === 'yearly' ? 'Yıllık' : s.billing_cycle === 'quarterly' ? '3 Aylık' : 'Aylık'}
                    {s.card_name ? ` • ${s.card_name}` : ''} •{' '}
                    <span style={{ color: s.days_left <= 3 ? '#F59E0B' : 'var(--muted)' }}>
                      {s.days_left === 0 ? 'Bugün çekiliyor' : `${s.days_left} gün kaldı`}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono-num text-sm font-bold">{fmtTry(s.amount_try)}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.deleteSubscription(s.id);
                      api.getSubscriptions().then(setSubs);
                    }}
                    className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
            {(subs?.items || []).length === 0 && (
              <div className="text-center py-6 text-xs" style={{ color: 'var(--muted)' }}>
                Henüz abonelik eklenmedi. Yukarıdan Spotify, TurkNet, iCloud vb. ekleyebilirsin.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. KARGO TAKİP MERKEZİ */}
      {sub === 'cargo' && (
        <div className="rounded-3xl glass-card p-5 space-y-5">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Truck className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              Kargo Takip Merkezi (Tek Ekran)
            </h3>
            <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
              Firmayı seç ve takip kodunu gir; açık firmalarda canlı durumu otomatik çeker, WAF/CAPTCHA isteyenlerde tek tık takip sayfası açar.
            </p>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!trackNo.trim()) return onToast('Takip numarası gir.');
              setCargoBusy(true);
              try {
                const res = await api.addCargo({
                  carrier,
                  tracking_no: trackNo.trim(),
                  label: cargoLabel.trim(),
                });
                setTrackNo('');
                setCargoLabel('');
                api.getCargoList().then(setCargos);
                onToast(res.live_checked ? `Canlı durum çekildi: ${res.status}` : 'Kargo eklendi.');
              } finally {
                setCargoBusy(false);
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-4 gap-2"
          >
            <select
              value={carrier}
              onChange={(e) => setCarrier(e.target.value)}
              className="rounded-xl px-3 py-2 text-xs"
              style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
            >
              {CARRIERS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            <input
              value={trackNo}
              onChange={(e) => setTrackNo(e.target.value)}
              placeholder="Takip Kodu"
              className="rounded-xl px-3 py-2 text-xs font-mono-num"
              style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
            />
            <input
              value={cargoLabel}
              onChange={(e) => setCargoLabel(e.target.value)}
              placeholder="Ürün Adı (örn. Kulaklık)"
              className="rounded-xl px-3 py-2 text-xs"
              style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
            />
            <button
              type="submit"
              disabled={cargoBusy}
              className="px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              <Plus className="w-3.5 h-3.5" /> {cargoBusy ? 'Sorgulanıyor...' : 'Kargoyu Ekle'}
            </button>
          </form>

          <div className="space-y-2.5">
            {cargos.map((c: any) => {
              const cObj = CARRIERS.find((x) => x.id === c.carrier);
              return (
                <div
                  key={c.id}
                  className="p-4 rounded-2xl space-y-2.5"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold flex items-center gap-2">
                        <span>{c.label || c.tracking_no}</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/20 text-emerald-300">
                          {c.last_status}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono-num mt-0.5" style={{ color: 'var(--muted)' }}>
                        {cObj?.label || c.carrier} • {c.tracking_no}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          const r = await api.refreshCargo(c.id);
                          api.getCargoList().then(setCargos);
                          onToast(r.live_checked ? `Güncellendi: ${r.status}` : 'Firma canlı sorguda doğrulama istedi.');
                        }}
                        className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                        style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}
                      >
                        <RefreshCw className="w-3 h-3" /> Sorgula
                      </button>
                      <button
                        type="button"
                        onClick={() => api.openExternal(c.track_url)}
                        className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                        style={{ background: 'var(--ink)', color: 'var(--bg)' }}
                      >
                        Takip Et <ExternalLink className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.deleteCargo(c.id);
                          api.getCargoList().then(setCargos);
                        }}
                        className="p-1.5 rounded-xl text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {c.last_detail && (
                    <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                      {c.last_detail}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {CARGO_STEPS.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={async () => {
                          await api.updateCargoStatus(c.id, st);
                          api.getCargoList().then(setCargos);
                        }}
                        className="px-2.5 py-1 rounded-full text-[10px] font-semibold cursor-pointer"
                        style={{
                          background: c.last_status === st ? 'var(--accent)' : 'var(--bg)',
                          color: c.last_status === st ? 'var(--accent-ink)' : 'var(--muted)',
                          border: '1px solid var(--border)',
                        }}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
            {cargos.length === 0 && (
              <div className="text-center py-6 text-xs" style={{ color: 'var(--muted)' }}>
                Takip edilen kargo yok. Yukarıdan takip kodunu girerek tek ekranda toplayabilirsin.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. v8.0-b: PARA NEHRİ & AKILLI KUPON CÜZDANI */}
      {sub === 'river' && <V8FinanceAddons onToast={onToast} />}

      {/* 5. v8.0-c & v8.0-d: SEPET OTOPİLOTU, DOĞAL DİLLE KURALLAR, TELEGRAM BOT & WEB PUSH */}
      {sub === 'autopilot' && <V8AutomationPanel onToast={onToast} />}
    </div>
  );
};
