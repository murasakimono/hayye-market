import React, { useEffect, useState } from 'react';
import { Bell, Calendar, Check, Copy, ExternalLink, Gamepad2, Mail, Music, RefreshCw, Ruler, ShoppingCart, Smartphone, Trash2, Wallet, X } from 'lucide-react';
import { api } from './api';

interface Props {
  folders: Array<{ id: number; name: string }>;
  onClose: () => void;
  onToast: (msg: string) => void;
  initialTab?: 'calendar' | 'alerts' | 'grocery' | 'orders' | 'concert' | 'games' | 'budgets' | 'profile' | 'shortcut';
}

export const UnifiedHub: React.FC<Props> = ({ folders, onClose, onToast, initialTab = 'calendar' }) => {
  const [tab, setTab] = useState(initialTab);
  const [calItems, setCalItems] = useState<any[]>([]);
  const [notifs, setNotifs] = useState<any[]>([]);
  const [freebies, setFreebies] = useState<any[]>([]);
  const [steamDeals, setSteamDeals] = useState<any[]>([]);
  const [budgets, setBudgets] = useState<any[]>([]);
  const [bTitle, setBTitle] = useState('');
  const [bTarget, setBTarget] = useState('');
  const [bFolder, setBFolder] = useState<string>('');
  const [sizeProf, setSizeProf] = useState({ top_size: '', bottom_size: '', shoe_size: '' });
  const [storeSizes, setStoreSizes] = useState<Array<{ id: number; store_host: string; category: string; size_label: string; fit_note: string }>>([]);
  const [ssHost, setSsHost] = useState('');
  const [ssCat, setSsCat] = useState<'top' | 'bottom' | 'shoe'>('top');
  const [ssSize, setSsSize] = useState('');
  const [ssNote, setSsNote] = useState('');
  const [groceryItems, setGroceryItems] = useState<any[]>([]);
  const [grocerySummary, setGrocerySummary] = useState<{ active_count: number; split_total_try: number; single_markets: any[] }>({ active_count: 0, split_total_try: 0, single_markets: [] });
  const [gQuery, setGQuery] = useState('');
  const [gQty, setGQty] = useState('1');
  const [gBusy, setGBusy] = useState(false);
  // N10: Gmail Siparişler
  const [mailOrders, setMailOrders] = useState<any[]>([]);
  const [gmailConnected, setGmailConnected] = useState(false);
  const [hasGoogleSecret, setHasGoogleSecret] = useState(false);
  const [mailSyncing, setMailSyncing] = useState(false);
  // N11: Konser Hazırlığı
  const [concertArtist, setConcertArtist] = useState('');
  const [concertData, setConcertData] = useState<any>(null);
  const [concertBusy, setConcertBusy] = useState(false);
  const [rateAlerts, setRateAlerts] = useState<any[]>([]);
  const [raAsset, setRaAsset] = useState<'GOLD' | 'USD' | 'EUR'>('GOLD');
  const [raDir, setRaDir] = useState<'below' | 'above'>('below');
  const [raThresh, setRaThresh] = useState('');
  const [evds, setEvds] = useState<{ live: boolean; tufe_yoy_pct: number | null; monthly_pct: number | null; period: string } | null>(null);
  const [steamNote, setSteamNote] = useState('');
  const [tgCode, setTgCode] = useState<{ code: string; command: string } | null>(null);
  const [shortcut, setShortcut] = useState<{ api_key: string; endpoint: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const loadTab = async (t: string) => {
    setLoading(true);
    try {
      if (t === 'calendar') {
        const r = await api.getUnifiedCalendar();
        setCalItems(r.items || []);
      } else if (t === 'alerts') {
        const r = await api.getNotificationCenter();
        setNotifs(r.items || []);
      } else if (t === 'grocery') {
        const r = await api.getGroceryList();
        setGroceryItems(r.items || []);
        setGrocerySummary(r.summary || { active_count: 0, split_total_try: 0, single_markets: [] });
      } else if (t === 'orders') {
        const r = await api.getGmailOrders();
        setMailOrders(r.orders || []);
        setGmailConnected(Boolean(r.connected));
        setHasGoogleSecret(Boolean(r.has_google_secret));
      } else if (t === 'games') {
        const r = await api.getGameDeals();
        setFreebies(r.freebies || []);
        setSteamDeals(r.steam_deals || []);
        setSteamNote(r.steam_note || '');
      } else if (t === 'budgets') {
        const r = await api.getSharedBudgets();
        setBudgets(r.budgets || []);
      } else if (t === 'profile') {
        const [sp, ss, ra, ev] = await Promise.all([
          api.getSizeProfile(),
          api.getStoreSizes().catch(() => ({ ok: true, items: [] })),
          api.getRateAlerts(),
          api.getEvdsInflation().catch(() => null),
        ]);
        setSizeProf(sp.profile || { top_size: '', bottom_size: '', shoe_size: '' });
        setStoreSizes(ss.items || []);
        setRateAlerts(ra.alerts || []);
        if (ev) setEvds(ev);
      } else if (t === 'shortcut') {
        const r = await api.getShortcutKey();
        setShortcut({ api_key: r.api_key, endpoint: r.endpoint });
      }
    } catch (e: any) {
      onToast(String(e?.message || 'Yüklenemedi'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTab(tab);
  }, [tab]);

  const tabs = [
    { id: 'calendar', label: 'Takvim', icon: Calendar },
    { id: 'alerts', label: 'Bildirimler', icon: Bell },
    { id: 'grocery', label: 'Market', icon: ShoppingCart },
    { id: 'orders', label: 'Siparişler', icon: Mail },
    { id: 'concert', label: 'Konser', icon: Music },
    { id: 'games', label: 'Oyunlar', icon: Gamepad2 },
    { id: 'budgets', label: 'Bütçe', icon: Wallet },
    { id: 'profile', label: 'Beden & Kur', icon: Ruler },
    { id: 'shortcut', label: 'iOS Kestirme', icon: Smartphone },
  ] as const;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] rounded-3xl overflow-hidden flex flex-col shadow-2xl"
        style={{ background: 'var(--surface-solid)', border: '1px solid var(--border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: '1px solid var(--border)' }}>
          <div className="font-bold text-sm sm:text-base">✦ Hayye Merkez — Takvim, Bildirim, Oyun & Kestirme</div>
          <button onClick={onClose} className="p-1.5 rounded-full cursor-pointer" style={{ background: 'var(--surface-2)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar" style={{ borderBottom: '1px solid var(--border)' }}>
          {tabs.map((t) => {
            const Icon = t.icon;
            const act = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className="px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
                style={{
                  background: act ? 'var(--accent)' : 'var(--surface-2)',
                  color: act ? 'var(--accent-ink)' : 'var(--muted)',
                }}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {loading && <div className="text-xs text-center py-8" style={{ color: 'var(--muted)' }}>Yükleniyor...</div>}

          {/* 1. Birleşik Takvim (Z9: kronolojik + Bu Hafta / Bu Ay / Sonra gruplu) */}
          {!loading && tab === 'calendar' && (
            <div className="space-y-4">
              {calItems.length === 0 ? (
                <div className="text-xs text-center py-8" style={{ color: 'var(--muted)' }}>Yaklaşan takvim kaydı yok.</div>
              ) : (
                (['Bu Hafta', 'Bu Ay', 'Sonra'] as const).map((grp) => {
                  const grpItems = calItems.filter((x) => (x.group || 'Sonra') === grp);
                  if (grpItems.length === 0) return null;
                  return (
                    <div key={grp} className="space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider px-1" style={{ color: 'var(--accent)' }}>
                        {grp} ({grpItems.length})
                      </div>
                      {grpItems.map((it, i) => (
                        <div key={`${grp}-${i}`} className="p-3 rounded-2xl flex items-center justify-between gap-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{it.icon} {it.title}</div>
                            <div className="text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>{it.date} · {it.subtitle}</div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {it.ics_url && (
                              <button
                                onClick={() => api.openExternal(`https://hayyemarket.com${it.ics_url}`)}
                                className="px-2.5 py-1 rounded-lg text-[10.5px] font-semibold cursor-pointer"
                                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                              >
                                .ics Takvim
                              </button>
                            )}
                            {it.url && (
                              <button onClick={() => api.openExternal(it.url)} className="p-1.5 rounded-lg cursor-pointer" style={{ background: 'var(--bg)' }}>
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* 2. Bildirim Merkezi + Telegram Bot Bağlantısı */}
          {!loading && tab === 'alerts' && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-2xl space-y-2" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold">🤖 Telegram Botu (@HayyeMarketBot)</div>
                    <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                      Bota herhangi bir ürün linki atınca otomatik listene eklenir, indirim & stok bildirimleri gelir.
                    </div>
                  </div>
                  <button
                    onClick={async () => {
                      try {
                        const r = await api.createTelegramLinkCode();
                        setTgCode({ code: r.code, command: r.command });
                        onToast('10 dakikalık bağlama kodu üretildi ✓');
                      } catch (e: any) {
                        onToast(String(e?.message || 'Kod üretilemedi'));
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
                    style={{ background: '#229ED9', color: '#fff' }}
                  >
                    Telegram Bağla
                  </button>
                </div>
                {tgCode && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <code className="px-2.5 py-1 rounded-lg text-xs font-mono-num" style={{ background: 'var(--bg)' }}>
                      {tgCode.command}
                    </code>
                    <button
                      onClick={() => api.openExternal(`https://t.me/HayyeMarketBot?start=${encodeURIComponent(tgCode.code)}`)}
                      className="px-3 py-1 rounded-lg text-xs font-bold cursor-pointer"
                      style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                    >
                      @HayyeMarketBot’ta Aç & Bağla ↗
                    </button>
                    <button
                      onClick={() => { navigator.clipboard.writeText(tgCode.command); onToast('Komut kopyalandı'); }}
                      className="px-2.5 py-1 rounded-lg text-xs cursor-pointer"
                      style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}
                    >
                      Kopyala
                    </button>
                  </div>
                )}
              </div>

              {notifs.length === 0 ? (
                <div className="text-xs text-center py-6" style={{ color: 'var(--muted)' }}>Henüz kaydedilmiş bildirim geçmişi yok.</div>
              ) : (
                notifs.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => { if (n.url && n.url !== 'https://hayyemarket.com') api.openExternal(n.url); }}
                    className={`p-3 rounded-2xl space-y-0.5 ${n.url && n.url !== 'https://hayyemarket.com' ? 'cursor-pointer hover:opacity-90' : ''}`}
                    style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                      <span className="truncate">{n.title || `Bildirim (${n.category || 'genel'})`}</span>
                      <span className="text-[10px] font-mono-num shrink-0" style={{ color: 'var(--muted)' }}>
                        {String(n.sent_at || n.created_at || '').slice(0, 16).replace('T', ' ')}
                      </span>
                    </div>
                    {n.body && <div className="text-[11.5px]" style={{ color: 'var(--muted)' }}>{n.body}</div>}
                    <div className="text-[10px]" style={{ color: 'var(--muted)' }}>
                      Kanal: {n.channel || 'inapp'} · {n.category || 'genel'}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 2b. N12 Ev Market Sepeti (marketfiyati.org.tr · Hayye & BeGod ortak motor) */}
          {!loading && tab === 'grocery' && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!gQuery.trim()) return;
                  setGBusy(true);
                  try {
                    const r = await api.addGroceryItem({ query: gQuery.trim(), quantity: Number(gQty) || 1 });
                    setGQuery('');
                    setGQty('1');
                    onToast(r.best_price_try > 0 ? `✓ ${r.best_market}: ${r.best_price_try} ₺ bulundu` : 'Listeye eklendi ✓');
                    await loadTab('grocery');
                  } finally {
                    setGBusy(false);
                  }
                }}
                className="flex flex-wrap gap-2"
              >
                <input
                  value={gQuery}
                  onChange={(e) => setGQuery(e.target.value)}
                  placeholder="Ürün ekle (ör. süt 1l, 30lu yumurta, tavuk göğüs)..."
                  className="flex-1 min-w-[180px] px-3 py-2 rounded-xl text-xs"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                  required
                />
                <input
                  value={gQty}
                  onChange={(e) => setGQty(e.target.value)}
                  type="number"
                  step="0.5"
                  min="0.5"
                  className="w-16 px-2.5 py-2 rounded-xl text-xs font-mono-num"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                />
                <button
                  type="submit"
                  disabled={gBusy}
                  className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  {gBusy ? 'Aranıyor...' : '+ Sepete Ekle'}
                </button>
                <button
                  type="button"
                  disabled={gBusy}
                  onClick={async () => {
                    setGBusy(true);
                    try {
                      const r = await api.refreshGroceryAll();
                      onToast(`✓ ${r.updated} ürün marketfiyati.org.tr'den güncellendi`);
                      await loadTab('grocery');
                    } finally {
                      setGBusy(false);
                    }
                  }}
                  className="px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${gBusy ? 'animate-spin' : ''}`} />
                  Güncelle
                </button>
              </form>

              {grocerySummary.active_count > 0 && (
                <div className="p-3.5 rounded-2xl space-y-2" style={{ background: 'color-mix(in srgb, var(--accent) 10%, var(--surface-2))', border: '1px solid color-mix(in srgb, var(--accent) 30%, transparent)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold">🛒 Ev Market Sepeti ({grocerySummary.active_count} ürün · BİM/A101/ŞOK/Migros/Carrefour)</span>
                    <span className="font-mono-num font-bold text-sm" style={{ color: 'var(--accent)' }}>
                      En Ucuz Bölünmüş: {grocerySummary.split_total_try.toLocaleString('tr-TR')} ₺
                    </span>
                  </div>
                  {grocerySummary.single_markets.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 text-[10.5px] font-mono-num">
                      {grocerySummary.single_markets.map((m) => (
                        <span key={m.market} className="px-2 py-0.5 rounded-full" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
                          {m.market}: <strong>{m.total.toLocaleString('tr-TR')} ₺</strong> ({m.covered}/{m.total_items})
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2">
                {groceryItems.length === 0 ? (
                  <div className="text-xs text-center py-8" style={{ color: 'var(--muted)' }}>
                    Ortak ev market sepeti boş. Yukarıdan ürün ekle; BİM, A101, ŞOK, Migros ve CarrefourSA canlı fiyatları otomatik çekilsin!
                  </div>
                ) : (
                  groceryItems.map((it) => (
                    <div
                      key={it.id}
                      className={`p-3 rounded-2xl flex items-start justify-between gap-3 ${it.checked ? 'opacity-50' : ''}`}
                      style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <button
                          onClick={async () => {
                            await api.updateGroceryItem(it.id, { checked: !it.checked });
                            await loadTab('grocery');
                          }}
                          className="mt-0.5 w-5 h-5 rounded-md flex items-center justify-center shrink-0 cursor-pointer"
                          style={{
                            background: it.checked ? 'var(--accent)' : 'var(--bg)',
                            color: it.checked ? 'var(--accent-ink)' : 'transparent',
                            border: '1px solid var(--border)',
                          }}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className={`text-xs font-semibold ${it.checked ? 'line-through' : ''}`}>
                            {it.query} <span className="font-mono-num" style={{ color: 'var(--muted)' }}>×{it.quantity}</span>
                          </div>
                          {it.best_title && (
                            <div className="text-[10.5px] truncate" style={{ color: 'var(--muted)' }}>{it.best_title}</div>
                          )}
                          {Array.isArray(it.markets) && it.markets.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {it.markets.slice(0, 4).map((m: any, idx: number) => (
                                <span
                                  key={m.market}
                                  className="px-2 py-0.5 rounded-full text-[10px] font-mono-num"
                                  style={{
                                    background: idx === 0 ? 'color-mix(in srgb, var(--accent) 20%, transparent)' : 'var(--bg)',
                                    color: idx === 0 ? 'var(--accent)' : 'var(--muted)',
                                  }}
                                >
                                  {m.market} {m.price_try} ₺
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={async () => {
                          await api.deleteGroceryItem(it.id);
                          await loadTab('grocery');
                        }}
                        className="text-rose-400 p-1 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 2c. N10 Mailden Siparişler (Gmail OAuth) */}
          {!loading && tab === 'orders' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl flex flex-wrap items-center justify-between gap-2" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                <div>
                  <div className="text-xs font-bold">📬 Gmail Sipariş &amp; Kargo Otomatik Çekici</div>
                  <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                    Trendyol, Hepsiburada, Amazon, Zara ve kargo maillerini salt-okunur tarar.
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {gmailConnected ? (
                    <button
                      disabled={mailSyncing}
                      onClick={async () => {
                        setMailSyncing(true);
                        try {
                          const r = await api.syncGmailOrders();
                          onToast(`✓ ${r.synced} sipariş/kargo maili güncellendi`);
                          await loadTab('orders');
                        } catch (e: any) {
                          onToast(String(e?.message || 'Senkron hatası'));
                        } finally {
                          setMailSyncing(false);
                        }
                      }}
                      className="px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
                      style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                    >
                      {mailSyncing ? 'Taranıyor...' : '🔄 Mailden Çek'}
                    </button>
                  ) : (
                    <button
                      onClick={async () => {
                        const r = await api.getGmailAuthUrl();
                        if (r.auth_url) api.openExternal(r.auth_url);
                        else onToast(r.error || 'GOOGLE_CLIENT_ID bekleniyor.');
                      }}
                      className="px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
                      style={{ background: hasGoogleSecret ? '#EA4335' : 'var(--bg)', color: hasGoogleSecret ? '#fff' : 'var(--muted)', border: '1px solid var(--border)' }}
                    >
                      {hasGoogleSecret ? 'Gmail ile Bağlan' : 'Google Anahtarı Bekleniyor'}
                    </button>
                  )}
                </div>
              </div>
              {mailOrders.length === 0 ? (
                <div className="text-xs text-center py-8" style={{ color: 'var(--muted)' }}>
                  Henüz çekilmiş sipariş maili yok.
                </div>
              ) : (
                <div className="space-y-2">
                  {mailOrders.map((o) => (
                    <div key={o.id} className="p-3 rounded-2xl flex items-center justify-between gap-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold truncate">{o.store_name} · {o.title}</div>
                        <div className="text-[11px] font-mono-num" style={{ color: 'var(--muted)' }}>
                          {o.order_date} · <strong>{o.status}</strong>
                          {o.amount_try > 0 ? ` · ${o.amount_try} ₺` : ''}
                          {o.tracking_no ? ` · Kargo: ${o.cargo_company} ${o.tracking_no}` : ''}
                        </div>
                      </div>
                      <button onClick={async () => { await api.deleteGmailOrder(o.id); await loadTab('orders'); }} className="text-rose-400 p-1 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 2d. N11 Konser Hazırlığı (setlist.fm + Spotify Playlist) */}
          {!loading && tab === 'concert' && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!concertArtist.trim()) return;
                  setConcertBusy(true);
                  try {
                    const r = await api.getConcertPrep(concertArtist.trim());
                    setConcertData(r);
                  } catch (err: any) {
                    onToast(String(err?.message || 'Setlist alınamadı'));
                  } finally {
                    setConcertBusy(false);
                  }
                }}
                className="flex gap-2"
              >
                <input
                  value={concertArtist}
                  onChange={(e) => setConcertArtist(e.target.value)}
                  placeholder="Sanatçı / Grup adı (ör. Mor ve Ötesi, Duman, Arctic Monkeys)..."
                  className="flex-1 px-3 py-2 rounded-xl text-xs"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                  required
                />
                <button
                  type="submit"
                  disabled={concertBusy}
                  className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  {concertBusy ? 'Aranıyor...' : '🎸 Setlist Getir'}
                </button>
              </form>

              {concertData && (
                <div className="p-4 rounded-2xl space-y-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold">🎸 {concertData.artist}</div>
                      {concertData.venue && <div className="text-[11px]" style={{ color: 'var(--muted)' }}>{concertData.event_date} · {concertData.venue}</div>}
                    </div>
                    {concertData.songs?.length > 0 && (
                      <button
                        disabled={concertBusy}
                        onClick={async () => {
                          setConcertBusy(true);
                          try {
                            const r = await api.createConcertPlaylist(concertData.artist, concertData.songs);
                            onToast(`🎵 Spotify'da ${r.added_tracks} şarkılık özel liste oluşturuldu!`);
                            if (r.playlist_url) api.openExternal(r.playlist_url);
                          } catch (err: any) {
                            onToast(String(err?.message || 'Spotify listesi oluşturulamadı'));
                          } finally {
                            setConcertBusy(false);
                          }
                        }}
                        className="px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
                        style={{ background: '#1DB954', color: '#041208' }}
                      >
                        🎵 Spotify Playlist Oluştur
                      </button>
                    )}
                  </div>
                  {concertData.note && <div className="text-xs" style={{ color: 'var(--muted)' }}>ℹ️ {concertData.note}</div>}
                  {concertData.songs?.length > 0 && (
                    <ol className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs list-decimal list-inside">
                      {concertData.songs.map((sg: string, idx: number) => (
                        <li key={idx} className="px-2.5 py-1 rounded-lg truncate" style={{ background: 'var(--bg)' }}>{sg}</li>
                      ))}
                    </ol>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 3. Canlı Oyun Fırsatları (GamerPower + CheapShark) */}
          {!loading && tab === 'games' && (
            <div className="space-y-4">
              {freebies.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-bold" style={{ color: 'var(--accent)' }}>🎁 Ücretsiz Oyunlar & Eşantiyonlar (GamerPower)</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {freebies.map((g) => (
                      <div key={g.id} onClick={() => api.openExternal(g.url)} className="p-2.5 rounded-2xl flex items-center gap-3 cursor-pointer" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                        {g.image_url && <img src={g.image_url} alt="" className="w-16 h-12 rounded-lg object-cover shrink-0" />}
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold truncate">{g.title}</div>
                          <div className="text-[10.5px]" style={{ color: 'var(--muted)' }}>
                            {g.platform} · <span style={{ color: 'var(--accent)' }}>Ücretsiz ({g.worth})</span>
                            {g.end_date ? ` · Son: ${String(g.end_date).slice(0, 10)}` : ''}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {steamDeals.length > 0 ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <div className="text-xs font-bold">🔥 Steam Büyük İndirimler (CheapShark · ABD \$)</div>
                    {steamNote && <div className="text-[10px]" style={{ color: 'var(--muted)' }}>{steamNote}</div>}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {steamDeals.map((d) => (
                      <div key={d.id} onClick={() => api.openExternal(d.url)} className="p-2.5 rounded-2xl flex items-center gap-3 cursor-pointer" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                        {d.image_url && <img src={d.image_url} alt="" className="w-16 h-12 rounded-lg object-cover shrink-0" />}
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold truncate">{d.title}</div>
                          <div className="text-[11px] font-mono-num">
                            <strong style={{ color: 'var(--accent)' }}>{d.price_note || `~${d.price_try} ₺`}</strong>{' '}
                            <span style={{ color: 'var(--muted)' }}>(-%{d.discount_pct})</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                steamNote && (
                  <div className="p-3 rounded-2xl text-[11px]" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--muted)' }}>
                    ⚠️ {steamNote}
                  </div>
                )
              )}
            </div>
          )}

          {/* 4. Ortak Hedef Bütçeleri */}
          {!loading && tab === 'budgets' && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!bTitle.trim() || !Number(bTarget)) return;
                  await api.addSharedBudget({ title: bTitle.trim(), target_try: Number(bTarget), folder_id: bFolder ? Number(bFolder) : null });
                  setBTitle(''); setBTarget(''); setBFolder('');
                  onToast('Hedef bütçe eklendi ✓');
                  await loadTab('budgets');
                }}
                className="grid grid-cols-1 sm:grid-cols-4 gap-2"
              >
                <input value={bTitle} onChange={(e) => setBTitle(e.target.value)} placeholder="Örn. Mutfak Kurulumu" className="px-3 py-2 rounded-xl text-xs" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }} required />
                <input value={bTarget} onChange={(e) => setBTarget(e.target.value)} type="number" placeholder="Hedef ₺ (30000)" className="px-3 py-2 rounded-xl text-xs" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }} required />
                <select value={bFolder} onChange={(e) => setBFolder(e.target.value)} className="px-3 py-2 rounded-xl text-xs" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                  <option value="">Tüm Ürünler</option>
                  {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
                <button type="submit" className="px-3 py-2 rounded-xl text-xs font-bold cursor-pointer" style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}>+ Bütçe Ekle</button>
              </form>
              <div className="space-y-2.5">
                {budgets.map((b) => (
                  <div key={b.id} className="p-3.5 rounded-2xl space-y-2" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span>🏠 {b.title}</span>
                      <div className="flex items-center gap-2 font-mono-num">
                        <span>{Number(b.planned_try).toLocaleString('tr-TR')} / {Number(b.target_try).toLocaleString('tr-TR')} ₺ (%{b.pct})</span>
                        <button onClick={async () => { await api.deleteSharedBudget(b.id); await loadTab('budgets'); }} className="text-rose-400 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>
                    <div className="text-[10.5px] font-mono-num" style={{ color: 'var(--muted)' }}>
                      Planlanan: {Number(b.planned_try).toLocaleString('tr-TR')} ₺ · Alınan: <strong>{Number(b.spent_try || 0).toLocaleString('tr-TR')} ₺</strong>
                    </div>
                    <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg)' }}>
                      <div className="h-full rounded-full" style={{ width: `${Math.min(100, b.pct)}%`, background: b.pct > 95 ? '#F43F5E' : 'var(--accent)' }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. Kişisel Beden Profili + Altın/Döviz Alarmları */}
          {!loading && tab === 'profile' && (
            <div className="space-y-5">
              {/* F-2.1 Spotify Sanatçı Radarı + K-7.2 TCMB EVDS Canlı TÜFE */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl space-y-2" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                  <div className="text-xs font-bold">🎵 Spotify Sanatçı Radarı</div>
                  <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                    En çok dinlediğin 20 sanatçıyı tek tıkla Sahne konser radarına aktarır.
                  </div>
                  <button
                    onClick={async () => {
                      try {
                        const r = await api.getSpotifyAuthUrl();
                        if (r.auth_url) api.openExternal(r.auth_url);
                      } catch (e: any) {
                        onToast(String(e?.message || 'Spotify bağlantısı başlatılamadı'));
                      }
                    }}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
                    style={{ background: '#1DB954', color: '#041208' }}
                  >
                    Spotify ile Bağlan
                  </button>
                </div>
                <div className="p-4 rounded-2xl space-y-1.5" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                  <div className="text-xs font-bold">🏛️ TCMB EVDS Canlı Enflasyon (TÜFE)</div>
                  {evds ? (
                    evds.live && evds.tufe_yoy_pct != null ? (
                      <>
                        <div className="text-sm font-mono-num font-bold" style={{ color: 'var(--accent)' }}>
                          Yıllık %{evds.tufe_yoy_pct} · Aylık %{evds.monthly_pct}
                        </div>
                        <div className="text-[10.5px]" style={{ color: 'var(--muted)' }}>
                          Dönem: {evds.period} · Canlı TCMB EVDS ✓
                        </div>
                      </>
                    ) : (
                      <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                        Canlı EVDS verisi şu an alınamadı ({evds.period || 'bağlantı hatası'}).
                      </div>
                    )
                  ) : (
                    <div className="text-[11px]" style={{ color: 'var(--muted)' }}>EVDS verisi alınıyor...</div>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-2xl space-y-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                <div className="text-xs font-bold">📏 Kişisel Beden Profilim (Yeni ürün eklenince otomatik izlenir)</div>
                <div className="grid grid-cols-3 gap-2">
                  <input value={sizeProf.top_size} onChange={(e) => setSizeProf({ ...sizeProf, top_size: e.target.value })} placeholder="Üst (ör. L)" className="px-3 py-2 rounded-xl text-xs" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }} />
                  <input value={sizeProf.bottom_size} onChange={(e) => setSizeProf({ ...sizeProf, bottom_size: e.target.value })} placeholder="Alt (ör. 32 / M)" className="px-3 py-2 rounded-xl text-xs" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }} />
                  <input value={sizeProf.shoe_size} onChange={(e) => setSizeProf({ ...sizeProf, shoe_size: e.target.value })} placeholder="Ayakkabı (ör. 43)" className="px-3 py-2 rounded-xl text-xs" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }} />
                </div>
                <button
                  onClick={async () => { await api.saveSizeProfile(sizeProf); onToast('Beden profilin kaydedildi ✓'); }}
                  className="px-4 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  Profili Kaydet
                </button>
              </div>

              {/* N1: Mağaza Bazlı Beden Profili */}
              <div className="p-4 rounded-2xl space-y-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                <div className="text-xs font-bold">🏷️ Mağaza Bazlı Beden Profilim (Genel bedenden öncelikli çalışır)</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <input value={ssHost} onChange={(e) => setSsHost(e.target.value)} placeholder="Mağaza (zara.com)" className="px-3 py-2 rounded-xl text-xs" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }} />
                  <select value={ssCat} onChange={(e) => setSsCat(e.target.value as any)} className="px-3 py-2 rounded-xl text-xs" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
                    <option value="top">Üst Giyim</option>
                    <option value="bottom">Alt Giyim</option>
                    <option value="shoe">Ayakkabı</option>
                  </select>
                  <input value={ssSize} onChange={(e) => setSsSize(e.target.value)} placeholder="Beden (M / 38 / 43)" className="px-3 py-2 rounded-xl text-xs" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }} />
                  <input value={ssNote} onChange={(e) => setSsNote(e.target.value)} placeholder="Kalıp notu (Dar kalıp)" className="px-3 py-2 rounded-xl text-xs" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }} />
                </div>
                <button
                  onClick={async () => {
                    if (!ssHost.trim() || !ssSize.trim()) return;
                    await api.saveStoreSize({ store_host: ssHost.trim(), category: ssCat, size_label: ssSize.trim(), fit_note: ssNote.trim() });
                    setSsHost(''); setSsSize(''); setSsNote('');
                    onToast('Mağaza bedeni kaydedildi ✓');
                    await loadTab('profile');
                  }}
                  className="px-4 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  + Mağaza Bedeni Ekle
                </button>
                {storeSizes.length > 0 && (
                  <div className="space-y-1.5">
                    {storeSizes.map((s) => (
                      <div key={s.id} className="px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-xs" style={{ background: 'var(--bg)' }}>
                        <span>
                          <strong>{s.store_host}</strong> ({s.category === 'top' ? 'Üst' : s.category === 'bottom' ? 'Alt' : 'Ayakkabı'}) → <strong style={{ color: 'var(--accent)' }}>{s.size_label}</strong>
                          {s.fit_note ? <span style={{ color: 'var(--muted)' }}> · {s.fit_note}</span> : null}
                        </span>
                        <button onClick={async () => { await api.deleteStoreSize(s.id); await loadTab('profile'); }} className="text-rose-400 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-4 rounded-2xl space-y-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                <div className="text-xs font-bold">💰 Altın / Dolar / Euro Eşik Alarmı (ntfy)</div>
                <div className="flex flex-wrap gap-2">
                  <select value={raAsset} onChange={(e) => setRaAsset(e.target.value as any)} className="px-3 py-2 rounded-xl text-xs" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
                    <option value="GOLD">Gram Altın (₺)</option>
                    <option value="USD">Dolar (₺)</option>
                    <option value="EUR">Euro (₺)</option>
                  </select>
                  <select value={raDir} onChange={(e) => setRaDir(e.target.value as any)} className="px-3 py-2 rounded-xl text-xs" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
                    <option value="below">Altına inince</option>
                    <option value="above">Üstüne çıkınca</option>
                  </select>
                  <input type="number" step="0.1" value={raThresh} onChange={(e) => setRaThresh(e.target.value)} placeholder="Eşik ₺" className="px-3 py-2 rounded-xl text-xs w-28" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }} />
                  <button
                    onClick={async () => {
                      if (!Number(raThresh)) return;
                      await api.addRateAlert({ asset: raAsset, direction: raDir, threshold: Number(raThresh) });
                      setRaThresh('');
                      onToast('Kur alarmı eklendi ✓');
                      await loadTab('profile');
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
                    style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                  >
                    + Alarm Kur
                  </button>
                </div>
                <div className="space-y-1.5">
                  {rateAlerts.map((a) => (
                    <div key={a.id} className="px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-xs" style={{ background: 'var(--bg)' }}>
                      <span>{a.asset} {a.direction === 'above' ? '≥' : '≤'} <strong>{a.threshold} ₺</strong> {a.triggered ? '✓ Tetiklendi' : ''}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        {a.triggered ? (
                          <button
                            onClick={async () => { await api.rearmRateAlert(a.id); onToast('Alarm tekrar kuruldu ✓'); await loadTab('profile'); }}
                            className="px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer"
                            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                          >
                            Tekrar Kur
                          </button>
                        ) : null}
                        <button onClick={async () => { await api.deleteRateAlert(a.id); await loadTab('profile'); }} className="text-rose-400 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 6. iPhone Safari Kestirme (F-1.20) */}
          {!loading && tab === 'shortcut' && shortcut && (
            <div className="p-4 rounded-2xl space-y-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <div className="text-xs font-bold">⚡ iPhone / iPad Safari Paylaş Menüsü — "Hayye'ye Ekle" Kestirmesi</div>
              <div className="text-[11.5px] leading-relaxed" style={{ color: 'var(--muted)' }}>
                Apple <strong>Kestirmeler (Shortcuts)</strong> uygulamasında yeni kestirme aç → "Paylaş Sayfasında Göster"i aç (yalnız URL) → <strong>URL İçeriğini Al (POST · JSON)</strong> ekle:
              </div>
              <div className="space-y-2 text-xs font-mono-num">
                <div className="p-2.5 rounded-xl flex items-center justify-between gap-2" style={{ background: 'var(--bg)' }}>
                  <span className="truncate">URL: {shortcut.endpoint}</span>
                  <button onClick={() => { navigator.clipboard.writeText(shortcut.endpoint); onToast('Endpoint kopyalandı'); }} className="p-1 cursor-pointer"><Copy className="w-3.5 h-3.5" /></button>
                </div>
                <div className="p-2.5 rounded-xl flex items-center justify-between gap-2" style={{ background: 'var(--bg)' }}>
                  <span className="truncate">Header X-Shortcut-Key: {shortcut.api_key}</span>
                  <button onClick={() => { navigator.clipboard.writeText(shortcut.api_key); onToast('Anahtar kopyalandı'); }} className="p-1 cursor-pointer"><Copy className="w-3.5 h-3.5" /></button>
                </div>
                <div className="p-2.5 rounded-xl" style={{ background: 'var(--bg)' }}>
                  JSON Gövde: {`{"url": "<Kestirme Girişi>"}`}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={async () => {
                    const r = await api.rotateShortcutKey();
                    setShortcut({ api_key: r.api_key, endpoint: r.endpoint });
                    onToast('Kestirme anahtarı yenilendi ✓');
                  }}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}
                >
                  Anahtarı Yenile
                </button>
                <button
                  onClick={async () => {
                    try {
                      const data = await api.exportBackupJson();
                      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
                      const a = document.createElement('a');
                      a.href = URL.createObjectURL(blob);
                      a.download = `hayye-yedek-${new Date().toISOString().slice(0, 10)}.json`;
                      a.click();
                      onToast('Yerel JSON yedeği indirildi ✓');
                    } catch {
                      onToast('Yedek indirilemedi.');
                    }
                  }}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  💾 Yerel Yedek İndir (JSON)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
