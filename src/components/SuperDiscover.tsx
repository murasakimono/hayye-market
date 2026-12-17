import React, { useEffect, useState } from 'react';
import { ExternalLink, Flame, Plus, Send, ShoppingBag, Store, Trash2 } from 'lucide-react';
import { api } from '../api';
import { fmtTry } from '../types';

interface Props {
  isAdmin: boolean;
  onToast: (msg: string) => void;
  onProductAdded: () => void;
  controlledSub?: 'telegram' | 'flights' | 'aktuel' | 'dh';
}

export const SuperDiscover: React.FC<Props> = ({ isAdmin, onToast, onProductAdded, controlledSub }) => {
  const [internalSub, setInternalSub] = useState<'telegram' | 'flights' | 'aktuel' | 'dh'>('telegram');
  const sub = controlledSub ?? internalSub;
  const setSub = setInternalSub;
  const [tgDeals, setTgDeals] = useState<any[]>([]);
  const [tgChannels, setTgChannels] = useState<any[]>([]);
  const [aktuel, setAktuel] = useState<any[]>([]);
  const [dhDeals, setDhDeals] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // Flight Radar & Ticket Comparator
  const [flightCity, setFlightCity] = useState('Tümü');
  const [visaFreeOnly, setVisaFreeOnly] = useState(false);
  const [tripFrom, setTripFrom] = useState('İstanbul');
  const [tripTo, setTripTo] = useState('Antalya');
  const [tripDate, setTripDate] = useState(() => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));

  // Admin add channel
  const [newCh, setNewCh] = useState('');
  const [newLabel, setNewLabel] = useState('');

  const loadSub = async (target: 'telegram' | 'flights' | 'aktuel' | 'dh') => {
    setLoading(true);
    try {
      if (target === 'telegram' || target === 'flights') {
        const [d, ch] = await Promise.all([api.getTelegramDeals(), api.getTelegramChannels()]);
        setTgDeals(d);
        setTgChannels(ch);
      } else if (target === 'aktuel') {
        setAktuel(await api.getAktuelCatalogs());
      } else {
        setDhDeals(await api.getDonanimHaberDeals());
      }
    } catch {} finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSub(sub);
  }, [sub]);

  return (
    <div className="space-y-4">
      {!controlledSub && (
      <div className="flex flex-wrap items-center gap-2">
        {([
          { id: 'telegram', label: '📡 Telegram İndirimleri (7 Kanal)', icon: Send },
          { id: 'flights', label: '✈️ Uçuş & Vizesiz Tatil Radarı', icon: Send },
          { id: 'aktuel', label: '🛒 BİM / A101 / ŞOK Aktüel', icon: Store },
          { id: 'dh', label: '🔥 DonanımHaber Sıcak Fırsatlar', icon: Flame },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSub(t.id)}
            className="px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer transition"
            style={
              sub === t.id
                ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                : { background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }
            }
          >
            {t.label}
          </button>
        ))}
      </div>
      )}

      {/* Uçuş & Vizesiz Tatil Radarı + Hızlı Bilet Arama */}
      {sub === 'flights' && (
        <div className="space-y-4">
          {/* Hızlı Uçak & Otobüs Bileti Karşılaştırıcı */}
          <div className="p-4 rounded-3xl glass-card space-y-3">
            <div className="text-xs font-bold">🎫 Hızlı Uçak & Otobüs Bileti Karşılaştır (Enuygun • Obilet • Turna • Skyscanner)</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                value={tripFrom}
                onChange={(e) => setTripFrom(e.target.value)}
                placeholder="Nereden (örn. İstanbul)"
                className="px-3 py-2 rounded-xl text-xs"
                style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
              />
              <input
                value={tripTo}
                onChange={(e) => setTripTo(e.target.value)}
                placeholder="Nereye (örn. Hatay, Antalya, Londra)"
                className="px-3 py-2 rounded-xl text-xs"
                style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
              />
              <input
                type="date"
                value={tripDate}
                onChange={(e) => setTripDate(e.target.value)}
                className="px-3 py-2 rounded-xl text-xs"
                style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                {
                  label: '✈️ Enuygun Uçak',
                  url: `https://www.enuygun.com/ucak-bileti/`,
                },
                {
                  label: '🚌 Enuygun Otobüs',
                  url: `https://www.enuygun.com/otobus-bileti/`,
                },
                {
                  label: '🚌 Obilet Otobüs/Uçak',
                  url: `https://www.obilet.com/otobus-bileti`,
                },
                {
                  label: '✈️ Turna.com',
                  url: `https://www.turna.com/ucak-bileti`,
                },
                {
                  label: '🌍 Google Flights',
                  url: `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights from ${tripFrom} to ${tripTo} on ${tripDate}`)}`,
                },
                {
                  label: '🔎 Skyscanner',
                  url: `https://www.skyscanner.com.tr/`,
                },
              ].map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => api.openExternal(s.url)}
                  className="px-3 py-1.5 rounded-full text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                >
                  {s.label} <ExternalLink className="w-3 h-3" />
                </button>
              ))}
            </div>
          </div>

          {/* @ucuz_ucak Dip Fiyat & Vizesiz Akışı */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {['Tümü', 'İstanbul', 'Antalya', 'İzmir', 'Ankara', 'Adana'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setFlightCity(c)}
                  className="px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer"
                  style={{
                    background: flightCity === c ? 'var(--ink)' : 'var(--surface-2)',
                    color: flightCity === c ? 'var(--bg)' : 'var(--muted)',
                  }}
                >
                  {c}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setVisaFreeOnly((v) => !v)}
              className="px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer"
              style={{
                background: visaFreeOnly ? 'rgba(16,185,129,0.25)' : 'var(--surface-2)',
                color: visaFreeOnly ? '#6EE7B7' : 'var(--muted)',
                border: `1px solid ${visaFreeOnly ? '#10B981' : 'var(--border)'}`,
              }}
            >
              🟢 Sadece Vizesiz
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {tgDeals
              .filter((d) => d.channel === 'ucuz_ucak')
              .filter((d) => flightCity === 'Tümü' || String(d.title || '').toLowerCase().includes(flightCity.toLowerCase()))
              .filter((d) => !visaFreeOnly || /vizesiz/i.test(String(d.title || '')))
              .map((d) => (
                <div key={d.id} className="p-4 rounded-2xl glass-card flex flex-col justify-between gap-2.5">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="px-2 py-0.5 rounded-full font-bold bg-sky-500/20 text-sky-300">✈️ @ucuz_ucak</span>
                      {/vizesiz/i.test(String(d.title || '')) && (
                        <span className="px-2 py-0.5 rounded-full font-bold bg-emerald-500/20 text-emerald-300">🟢 Vizesiz</span>
                      )}
                    </div>
                    <div className="text-xs font-semibold leading-snug">{d.title}</div>
                  </div>
                  <div className="flex items-center justify-between pt-2" style={{ borderTop: '1px solid var(--border)' }}>
                    <span className="font-mono-num text-sm font-bold" style={{ color: 'var(--accent)' }}>
                      {d.price_try > 0 ? fmtTry(d.price_try) : 'Dip Fırsat'}
                    </span>
                    <button
                      type="button"
                      onClick={() => api.openExternal(d.url || 'https://t.me/s/ucuz_ucak')}
                      className="px-3 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      style={{ background: 'var(--ink)', color: 'var(--bg)' }}
                    >
                      İncele <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Telegram Channels */}
      {sub === 'telegram' && (
        <div className="space-y-4">
          {isAdmin && (
            <div className="p-3.5 rounded-2xl glass-card flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span style={{ color: 'var(--muted)' }}>Bağlı Kanallar:</span>
                {tgChannels.map((c) => (
                  <span key={c.username} className="px-2.5 py-1 rounded-full flex items-center gap-1.5" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                    @{c.username}
                    {c.username !== 'enesozen' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await api.deleteTelegramChannel(c.username);
                          loadSub('telegram');
                        }}
                        className="opacity-60 hover:opacity-100 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </span>
                ))}
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newCh.trim()) return;
                  try {
                    await api.addTelegramChannel(newCh.trim(), newLabel.trim() || newCh.trim());
                    setNewCh(''); setNewLabel('');
                    onToast('Telegram kanalı eklendi ve tarandı!');
                    loadSub('telegram');
                  } catch (err) {
                    onToast(String(err));
                  }
                }}
                className="flex flex-wrap gap-1.5"
              >
                <input
                  value={newCh}
                  onChange={(e) => setNewCh(e.target.value)}
                  placeholder="@kanaladi"
                  className="px-3 py-1.5 rounded-full text-base sm:text-xs w-32 focus:outline-none"
                  style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                />
                <input
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Etiket"
                  className="px-3 py-1.5 rounded-full text-base sm:text-xs w-32 focus:outline-none"
                  style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  + Kanal Ekle
                </button>
              </form>
            </div>
          )}

          {loading ? (
            <div className="py-10 text-center text-xs" style={{ color: 'var(--muted)' }}>
              Telegram indirim kanalları canlı taranıyor...
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {tgDeals.map((d) => (
                <div key={d.id} className="rounded-3xl glass-card overflow-hidden flex flex-col">
                  {d.image_url && (
                    <div className="aspect-[16/10] bg-white/5 overflow-hidden">
                      <img src={d.image_url} alt="" className="w-full h-full object-cover" />
                    </div>
                  )}
                  <div className="p-4 flex-1 flex flex-col gap-2">
                    <div className="flex items-center justify-between text-[10px]" style={{ color: 'var(--muted)' }}>
                      <span>✈️ {d.channel_label || `@${d.channel}`}</span>
                      {d.price_try > 0 && (
                        <span className="font-mono-num text-sm font-bold" style={{ color: 'var(--accent)' }}>
                          {fmtTry(d.price_try)}
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-medium leading-snug line-clamp-3">{d.title}</div>
                    <div className="mt-auto pt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => api.openExternal(d.url)}
                        className="flex-1 py-2 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                        style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                      >
                        <ExternalLink className="w-3 h-3" /> İncele
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.trackFromCandidate(1, {
                            title: d.title.slice(0, 90),
                            price_try: d.price_try || 0,
                            store_name: d.channel_label || `@${d.channel}`,
                            url: d.url,
                            image_url: d.image_url || '',
                            source: 'telegram',
                            offer_count: 1,
                          });
                          onProductAdded();
                          onToast('Telegram fırsatı listene eklendi!');
                        }}
                        className="flex-1 py-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                        style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                      >
                        <Plus className="w-3 h-3" /> Listeme Al
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* BİM / A101 / ŞOK Aktüel */}
      {sub === 'aktuel' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {aktuel.map((a) => (
            <div key={a.id} className="rounded-3xl glass-card overflow-hidden flex flex-col">
              {a.image_url ? (
                <div className="aspect-[4/3] bg-white/5 overflow-hidden">
                  <img src={a.image_url} alt={a.title} className="w-full h-full object-cover" />
                </div>
              ) : (
                <div className="h-28 flex items-center justify-center text-3xl font-editorial" style={{ background: 'var(--surface-2)' }}>
                  {a.market}
                </div>
              )}
              <div className="p-4 flex-1 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold" style={{ background: 'color-mix(in srgb, var(--accent) 18%, transparent)', color: 'var(--accent)' }}>
                    {a.market} • {a.day_label}
                  </span>
                </div>
                <div className="text-sm font-semibold leading-snug">{a.title}</div>
                <button
                  type="button"
                  onClick={() => api.openExternal(a.url)}
                  className="mt-auto py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                >
                  <ShoppingBag className="w-3.5 h-3.5" /> Kataloğu Aç
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* DonanımHaber Sıcak Fırsatlar */}
      {sub === 'dh' && (
        <div className="space-y-2">
          {loading ? (
            <div className="py-10 text-center text-xs" style={{ color: 'var(--muted)' }}>
              DonanımHaber Sıcak Fırsatlar çekiliyor...
            </div>
          ) : (
            dhDeals.map((d, idx) => (
              <div key={idx} className="p-3.5 rounded-2xl glass-card flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold line-clamp-2">{d.title}</div>
                  <div className="text-[10px] mt-0.5" style={{ color: 'var(--muted)' }}>
                    🔥 DonanımHaber • {d.posted_at}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {d.price_try > 0 && (
                    <span className="font-mono-num text-xs font-bold" style={{ color: 'var(--accent)' }}>
                      {fmtTry(d.price_try)}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => api.openExternal(d.url)}
                    className="px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer"
                    style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                  >
                    Aç ↗
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
