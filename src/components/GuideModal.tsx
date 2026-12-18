import React, { useEffect, useState } from 'react';
import { Bell, Gift, Share2, Smartphone, Sparkles, X, Check, Copy, ExternalLink } from 'lucide-react';
import { api } from '../api';

interface Props {
  open: boolean;
  onClose: () => void;
  role?: string;
}

export const GuideModal: React.FC<Props> = ({ open, onClose, role = 'user' }) => {
  const [copied, setCopied] = useState(false);
  const [ntfyTopic, setNtfyTopic] = useState('');
  const [ntfyCopied, setNtfyCopied] = useState(false);
  const [ntfyMsg, setNtfyMsg] = useState<string | null>(null);
  const [ntfyBusy, setNtfyBusy] = useState(false);
  const [ntfyPrefs, setNtfyPrefs] = useState<Record<string, boolean>>({
    price_drop: true,
    target_hit: true,
    low_stock: true,
    subscriptions: true,
    watch_size: true,
    morning_brief: true,
    rate_alert: true,
    partner_events: true,
    quiet_hours: true,
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    api.getMyNtfy().then((r) => setNtfyTopic(r.topic || '')).catch(() => {});
    api.getNtfyPrefs().then(setNtfyPrefs).catch(() => {});
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const isPartner = role === 'partner';
  const isAdmin = role === 'admin';
  const shortcutUrlTemplate = 'https://hayyemarket.com/?share_url=';

  const copyTemplate = () => {
    navigator.clipboard?.writeText(shortcutUrlTemplate).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[88dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 space-y-4 safe-bottom"
        style={{ background: 'var(--surface-solid)', border: '1px solid var(--border)', color: 'var(--ink)' }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img src="/icon-192.png" alt="" className="w-9 h-9 rounded-xl" />
            <div>
              <h2 className="font-editorial text-2xl leading-none">Hayye Market’e Hoş Geldin</h2>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>
                1 dakikalık hızlı başlangıç rehberi
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
            style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs leading-relaxed">
          {/* Step 1: Add to Home Screen (iOS + Android) */}
          <div className="p-3.5 rounded-2xl flex gap-3" style={{ background: 'color-mix(in srgb, var(--accent) 10%, var(--surface-2))', border: '1px solid color-mix(in srgb, var(--accent) 30%, transparent)' }}>
            <Smartphone className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
            <div className="space-y-1.5">
              <div className="font-semibold text-sm">1. Telefonun Ana Ekranına Uygulama Gibi Ekle</div>
              <p style={{ color: 'var(--muted)' }}>
                <strong style={{ color: 'var(--ink)' }}>iPhone / iPad (Safari):</strong> Alttaki <strong>Paylaş (↑)</strong> butonuna bas → aşağı kaydır → <strong>“Ana Ekrana Ekle”</strong> → <strong>Ekle</strong>.
              </p>
              <p style={{ color: 'var(--muted)' }}>
                <strong style={{ color: 'var(--ink)' }}>Android (Chrome):</strong> Sağ üstteki <strong>⋮ (Üç Nokta)</strong> menüsüne bas → <strong>“Ana ekrana ekle / Uygulamayı yükle”</strong>.
              </p>
            </div>
          </div>

          {/* Step 2: Collect anything */}
          <div className="p-3.5 rounded-2xl flex gap-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            <Sparkles className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
            <div>
              <div className="font-semibold text-sm">2. Beğendiğin Her Şeyi Tek Yerde Topla</div>
              <p className="mt-1" style={{ color: 'var(--muted)' }}>
                Trendyol, Hepsiburada, Zara, Sephora, Sahibinden ya da herhangi bir butikte beğendiğin ürünün linkini yukarıdaki arama kutusuna yapıştırıp <strong>Ekle</strong>’ye bas. Listende sadece senin ürünlerin görünür.
              </p>
            </div>
          </div>

          {/* Step 3: Share shortcut */}
          <div className="p-3.5 rounded-2xl flex gap-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            <Share2 className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-sm">3. Paylaş Menüsünden 1 Tıkla Ürün At</div>
              <p className="mt-1" style={{ color: 'var(--muted)' }}>
                Android’de uygulamayı yükledikten sonra Paylaş menüsünde <strong>Hayye Market</strong> direkt çıkar. iPhone/iPad için 30 saniyelik Kestirme kurabilirsin:
              </p>
              <div className="mt-2 p-2.5 rounded-xl text-[11px] space-y-1" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
                <ol className="list-decimal list-inside space-y-0.5" style={{ color: 'var(--muted)' }}>
                  <li><strong>Kestirmeler (Shortcuts)</strong> → <strong>+</strong> → üstteki <strong>(i)</strong>’den <strong>“Paylaşma Sayfasında Göster”</strong>i aç.</li>
                  <li><strong>“URL’leri Aç”</strong> eylemini ekle ve şu ön ek + <em>Kestirme Girişi</em>ni birleştir:</li>
                </ol>
                <div className="flex items-center gap-2 pt-1">
                  <code className="flex-1 truncate px-2 py-1 rounded-lg text-[10px]" style={{ background: 'var(--surface-2)', color: 'var(--accent)' }}>
                    {shortcutUrlTemplate}
                  </code>
                  <button
                    type="button"
                    onClick={copyTemplate}
                    className="px-2.5 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                    style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                  >
                    {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copied ? 'Kopyalandı' : 'Kopyala'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Step 3.5: Kişiye Özel ntfy Push Bildirim Kurulumu */}
          <div className="p-3.5 rounded-2xl flex gap-3" style={{ background: 'color-mix(in srgb, var(--accent-2) 12%, var(--surface-2))', border: '1px solid color-mix(in srgb, var(--accent-2) 32%, transparent)' }}>
            <Bell className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--accent-2)' }} />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="font-semibold text-sm">4. Anlık Telefon Bildirimi Kur (ntfy — Ücretsiz, 30 Sn)</div>
              <ol className="list-decimal list-inside space-y-0.5 text-[11px]" style={{ color: 'var(--muted)' }}>
                <li>App Store / Google Play’den ücretsiz <strong>ntfy</strong> uygulamasını indir ve bildirim iznini ver.</li>
                <li>ntfy içinde <strong>+</strong> butonuna bas → aşağıdaki <strong>sana özel gizli konunu</strong> yapıştır → <strong>Subscribe</strong> de.</li>
                <li><em>iPhone ipucu:</em> ntfy ayarlarında <strong>Instant Delivery</strong>’yi açık bırak; bildirimler saniyesinde düşer.</li>
              </ol>
              {ntfyTopic && (
                <div className="p-2.5 rounded-xl space-y-2" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 truncate px-2 py-1 rounded-lg text-[11px] font-mono-num" style={{ background: 'var(--surface-2)', color: 'var(--accent)' }}>
                      {ntfyTopic}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(ntfyTopic).catch(() => {});
                        setNtfyCopied(true);
                        setTimeout(() => setNtfyCopied(false), 2000);
                      }}
                      className="px-2.5 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                      style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                    >
                      {ntfyCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {ntfyCopied ? 'Kopyalandı' : 'Kopyala'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={ntfyBusy}
                      onClick={async () => {
                        setNtfyBusy(true);
                        setNtfyMsg(null);
                        try {
                          const r = await api.testMyNtfy();
                          setNtfyMsg(r.ok ? '✅ Test bildirimi gönderildi! Telefonunu kontrol et.' : `❌ ${r.error || 'Hata'}`);
                        } catch (e) {
                          setNtfyMsg(`❌ ${String(e)}`);
                        } finally {
                          setNtfyBusy(false);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer disabled:opacity-50"
                      style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                    >
                      {ntfyBusy ? 'Gönderiliyor...' : '🔔 Test Bildirimi Gönder'}
                    </button>
                    <a
                      href={`https://ntfy.sh/${ntfyTopic}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1"
                      style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                    >
                      Web’de Aç <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  {ntfyMsg && <div className="text-[11px] font-semibold">{ntfyMsg}</div>}
                  <div className="pt-2 flex flex-wrap gap-1.5" style={{ borderTop: '1px solid var(--border)' }}>
                    {(
                      [
                        { k: 'price_drop', l: '📉 Fiyat Düşüşü' },
                        { k: 'target_hit', l: '🎯 Hedef Fiyat' },
                        { k: 'low_stock', l: '⚠️ Az Stok' },
                        { k: 'watch_size', l: '👗 Beden Stoğu' },
                        { k: 'subscriptions', l: '📦 Abonelik' },
                        { k: 'morning_brief', l: '🗞️ Sabah Gazetesi' },
                        { k: 'rate_alert', l: '💰 Kur Alarmı' },
                        { k: 'partner_events', l: '🎟️ Etkinlik/Partner' },
                        { k: 'quiet_hours', l: '🌙 Sessiz (00–08)' },
                      ] as const
                    ).map((item) => {
                      const on = ntfyPrefs[item.k] !== false;
                      return (
                        <button
                          key={item.k}
                          type="button"
                          onClick={async () => {
                            const next = { ...ntfyPrefs, [item.k]: !on };
                            setNtfyPrefs(next);
                            await api.saveNtfyPrefs(next).catch(() => {});
                          }}
                          className="px-2.5 py-1 rounded-full text-[10px] font-semibold cursor-pointer"
                          style={{
                            background: on ? 'color-mix(in srgb, var(--accent) 22%, transparent)' : 'var(--surface-2)',
                            color: on ? 'var(--accent)' : 'var(--muted)',
                            border: `1px solid ${on ? 'var(--accent)' : 'var(--border)'}`,
                          }}
                        >
                          {item.l} {on ? '✓' : '○'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Step 4: Role-specific tip */}
          {(isPartner || isAdmin) && (
            <div className="p-3.5 rounded-2xl flex gap-3" style={{ background: 'rgba(244,63,94,0.08)', border: '1px solid rgba(244,63,94,0.25)' }}>
              <Gift className="w-5 h-5 shrink-0 mt-0.5 text-rose-400" />
              <div>
                <div className="font-semibold text-sm text-rose-300">
                  4. {isPartner ? '🎁 Metehan’a Hediye İpucu Yolla' : '🎁 Ortak Pano & Hediye İpuçları'}
                </div>
                <p className="mt-1" style={{ color: 'var(--muted)' }}>
                  {isPartner
                    ? 'Çok beğendiğin bir üründe “🎁 Metehan’a Yolla” butonuna bas — ürün Metehan’ın ekranında hemen özel Hediye İpucu rozetiyle görünür!'
                    : 'Partner hesabından gelen 🎁 Hediye İpuçlarını ve ortak bilet/ürün oylamalarını tek bakışta takip edebilirsin.'}
                </p>
              </div>
            </div>
          )}

          {/* Feature Tour — Tüm Özellikler */}
          <div className="p-3.5 rounded-2xl space-y-2" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            <div className="font-semibold text-sm">🚀 Hayye Market’te Neler Var?</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]" style={{ color: 'var(--muted)' }}>
              <div><strong style={{ color: 'var(--ink)' }}>📡 Süper Keşfet:</strong> 7 Telegram kanalı (Enes Özen, DH, Oyun, Kozmetik), BİM/A101/ŞOK Aktüel ve <strong>✈️ Uçuş & Vizesiz Tatil Radarı</strong>.</div>
              <div><strong style={{ color: 'var(--ink)' }}>💰 Kasa & Yaşam:</strong> Canlı Altın/Gümüş/Döviz/Kripto, kişisel portföyün, <strong>🎯 Günün Piyasa İddiası</strong>, <strong>📦 Abonelik Bekçisi</strong> ve <strong>🧾 Kargo Merkezi</strong>.</div>
              <div><strong style={{ color: 'var(--ink)' }}>💬 Grup & Sürpriz Liste:</strong> Profil fotoğrafı (PP) & durum balonu, sürprizli hediye listesi linki, <strong>🏆 Aylık En İyi Av</strong> oylaması ve A/B anketleri.</div>
              <div><strong style={{ color: 'var(--ink)' }}>🎮 Oyun Salonu (100 ₺ Ödül):</strong> Hayye Sepet Avı’nda ayın 1.si ol, 100 ₺ ödülü kap + Günün Fiyat Tahmini!</div>
              <div><strong style={{ color: 'var(--ink)' }}>📷 SS’ten Ürün Bul:</strong> Arama çubuğundaki kamera simgesine bas, ekran görüntüsünden ürünü otomatik bul.</div>
              <div><strong style={{ color: 'var(--ink)' }}>🥙 Hatay Döneri Modu:</strong> Üstteki <code>TRY</code> butonuna basarak fiyatları Dolar, Gram Altın veya Hatay Döneri cinsinden gör!</div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-3 rounded-2xl text-sm font-semibold cursor-pointer"
          style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
        >
          Anladım, Başlayalım
        </button>
      </div>
    </div>
  );
};
