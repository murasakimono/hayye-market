import React, { useEffect, useState } from 'react';
import { Bell, CreditCard, MapPin, Palette, Send, Server, Wallet, X } from 'lucide-react';
import { api } from '../api';
import { THEMES, applyThemeToDom } from '../themes';
import type { AlertSettings, HealthStatus } from '../types';

const TR_CITIES = [
  'İstanbul',
  'Ankara',
  'İzmir',
  'Hatay',
  'Adana',
  'Antalya',
  'Bursa',
  'Eskişehir',
  'Mersin',
  'Gaziantep',
  'Kocaeli',
  'Samsun',
  'Trabzon',
];

interface SettingsModalProps {
  onClose: () => void;
  onToast: (msg: string) => void;
  onThemeChange: (themeId: string) => void;
  isAdmin?: boolean;
  hasPartner?: boolean;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  onClose,
  onToast,
  onThemeChange,
  isAdmin = false,
  hasPartner = false,
}) => {
  const [settings, setSettings] = useState<AlertSettings>({
    discord_webhook: '',
    telegram_bot_token: '',
    telegram_chat_id: '',
    ntfy_topic: '',
    refresh_interval_min: 45,
    cloudflare_tunnel_url: 'https://hayyemarket.com',
    cloudflare_tunnel_token: '',
    cloudflare_worker_key: '',
    active_theme: 'obsidian-aurora',
    monthly_budget_try: 15000,
    user_cards: 'Bonus, World, Maximum',
    discover_keywords: '',
    discover_muted: '',
    discover_alerts_enabled: true,
    sound_enabled: true,
    auto_scan_enabled: true,
    event_city: 'İstanbul',
    event_radar_artists: '',
    event_blacklist: '',
  });
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [storeHealth, setStoreHealth] = useState<{ host: string; total: number; ok: number; waiting: number; health_pct: number; last_at: string; last_source: string }[]>([]);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    api.getAlertSettings().then(setSettings).catch(() => {});
    if (isAdmin) {
      api.getHealthStatus().then(setHealth).catch(() => {});
      api.getStoreHealth().then(setStoreHealth).catch(() => {});
    }
  }, [isAdmin]);

  const handleSave = async () => {
    await api.saveAlertSettings(settings);
    applyThemeToDom(settings.active_theme);
    onThemeChange(settings.active_theme);
    onToast('Ayarların kaydedildi ve tüm cihazlarına senkronlandı.');
    onClose();
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      await api.saveAlertSettings(settings);
      const msg = await api.testAlertChannels(settings);
      onToast(msg);
    } catch (e) {
      onToast(String(e));
    } finally {
      setTesting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl glass-card rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl"
        style={{ background: 'var(--surface-solid)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-5 sm:px-6 py-4 flex items-center justify-between"
          style={{ borderBottom: '1px solid var(--border)' }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center"
              style={{ background: 'color-mix(in srgb, var(--accent) 18%, transparent)', color: 'var(--accent)' }}
            >
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-semibold">Ayarlar, Tema & Bildirimler</div>
              <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                Tüm ayarların sadece kendi hesabına özel kaydedilir
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition"
            style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* 5 Atmospheric Themes */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--accent)' }}>
              <Palette className="w-4 h-4" />
              Tema Seçimi
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {THEMES.map((t) => {
                const active = settings.active_theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setSettings({ ...settings, active_theme: t.id });
                      applyThemeToDom(t.id);
                      onThemeChange(t.id);
                    }}
                    className="p-2.5 rounded-2xl text-left flex items-center gap-3 cursor-pointer transition"
                    style={{
                      background: 'var(--surface-2)',
                      border: active ? '1.5px solid var(--accent)' : '1px solid var(--border)',
                    }}
                  >
                    <div className="flex -space-x-1.5 shrink-0">
                      {t.swatch.map((c, i) => (
                        <span key={i} className="w-4 h-4 rounded-full ring-2 ring-black/20" style={{ background: c }} />
                      ))}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{t.name}</div>
                      <div className="text-[10px] truncate" style={{ color: 'var(--muted)' }}>
                        {t.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Budget & Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3" style={{ borderTop: '1px solid var(--border)' }}>
            <label className="space-y-1 block">
              <span className="text-[11px] flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
                <Wallet className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                {hasPartner ? 'Ortak Aylık Bütçe (₺)' : 'Aylık Bütçe Hedefi (₺)'}
              </span>
              <input
                type="number"
                value={settings.monthly_budget_try}
                onChange={(e) => setSettings({ ...settings, monthly_budget_try: Number(e.target.value) || 0 })}
                className="w-full rounded-xl px-3 py-2 font-mono-num text-xs focus:outline-none"
                style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-[11px] flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
                <CreditCard className="w-3.5 h-3.5" style={{ color: 'var(--accent-2)' }} />
                Kullandığın Kartlar
              </span>
              <input
                value={settings.user_cards}
                onChange={(e) => setSettings({ ...settings, user_cards: e.target.value })}
                placeholder="Bonus, World, Maximum, Enpara"
                className="w-full rounded-xl px-3 py-2 text-xs focus:outline-none"
                style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
              />
            </label>
          </div>

          {/* Event City & Artist Radar */}
          <div className="space-y-2.5 pt-3" style={{ borderTop: '1px solid var(--border)' }}>
            <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--accent)' }}>
              <MapPin className="w-3.5 h-3.5" />
              Etkinlik Şehri & Sanatçı Radarı
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="space-y-1 block">
                <span className="text-[11px] block" style={{ color: 'var(--muted)' }}>Şehrin</span>
                <select
                  value={settings.event_city || 'İstanbul'}
                  onChange={(e) => setSettings({ ...settings, event_city: e.target.value })}
                  className="w-full rounded-xl px-3 py-2 text-xs focus:outline-none"
                  style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                >
                  {TR_CITIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 block sm:col-span-2">
                <span className="text-[11px] block" style={{ color: 'var(--muted)' }}>Takip Ettiğin Sanatçılar (virgülle)</span>
                <input
                  value={settings.event_radar_artists}
                  onChange={(e) => setSettings({ ...settings, event_radar_artists: e.target.value })}
                  placeholder="Sevdiğin sanatçıları veya grupları yaz..."
                  className="w-full rounded-xl px-3 py-2 text-xs focus:outline-none"
                  style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                />
              </label>
            </div>
          </div>

          {/* Discover Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3" style={{ borderTop: '1px solid var(--border)' }}>
            <label className="space-y-1 block">
              <span className="text-[11px] block" style={{ color: 'var(--muted)' }}>İlgilendiğin Markalar / Kelimeler</span>
              <input
                value={settings.discover_keywords}
                onChange={(e) => setSettings({ ...settings, discover_keywords: e.target.value })}
                placeholder="nike, zara, sephora, kulaklık..."
                className="w-full rounded-xl px-3 py-2 text-xs focus:outline-none"
                style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-[11px] block" style={{ color: 'var(--muted)' }}>Gizlenecek Kategoriler</span>
              <input
                value={settings.discover_muted}
                onChange={(e) => setSettings({ ...settings, discover_muted: e.target.value })}
                placeholder="bebek bezi, deterjan..."
                className="w-full rounded-xl px-3 py-2 text-xs focus:outline-none"
                style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
              />
            </label>
          </div>

          {/* Notification Channels */}
          {isAdmin && storeHealth.length > 0 && (
            <div className="space-y-2 pt-3" style={{ borderTop: '1px solid var(--border)' }}>
              <div className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--accent)' }}>
                <Server className="w-3.5 h-3.5" /> Mağaza Tarama Sağlığı ({storeHealth.length} mağaza)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {storeHealth.map((s) => (
                  <div
                    key={s.host}
                    className="p-2.5 rounded-xl flex items-center justify-between gap-2 text-[11px]"
                    style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{s.host}</div>
                      <div className="text-[10px]" style={{ color: 'var(--muted)' }}>
                        {s.ok}/{s.total} ok • {s.last_source || 'bulut'}
                      </div>
                    </div>
                    <span
                      className="px-2 py-0.5 rounded-full font-mono-num text-[10px] font-bold shrink-0"
                      style={{
                        background: s.health_pct >= 80 ? 'rgba(16,185,129,0.2)' : 'rgba(245,158,11,0.2)',
                        color: s.health_pct >= 80 ? '#6EE7B7' : '#FCD34D',
                      }}
                    >
                      %{s.health_pct}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Notification Channels */}
          <div className="space-y-2.5 pt-3" style={{ borderTop: '1px solid var(--border)' }}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                Telefon Bildirimleri (Hedef Fiyat & İndirim)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const dump = await api.exportBackupJson();
                      const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
                      const u = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = u;
                      a.download = `hayye-yedek-${new Date().toISOString().slice(0, 10)}.json`;
                      a.click();
                      URL.revokeObjectURL(u);
                      onToast('💾 Yerel JSON yedeği indirildi ✓');
                    } catch (e) {
                      onToast(`Yedek alınamadı: ${String(e)}`);
                    }
                  }}
                  className="px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                >
                  💾 Yerel Yedek İndir
                </button>
                <button
                  type="button"
                  disabled={testing}
                  onClick={handleTest}
                  className="px-3 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                >
                  <Send className="w-3 h-3" />
                  {testing ? 'Gönderiliyor...' : 'Test Gönder'}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="space-y-1 block">
                <span className="text-[11px] block" style={{ color: 'var(--muted)' }}>ntfy.sh Konu Adı (Ücretsiz iPhone/Android)</span>
                <input
                  value={settings.ntfy_topic}
                  onChange={(e) => setSettings({ ...settings, ntfy_topic: e.target.value })}
                  placeholder="orn-hayye-bildirim-123"
                  className="w-full rounded-xl px-3 py-2 text-xs focus:outline-none"
                  style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-[11px] block" style={{ color: 'var(--muted)' }}>Discord Webhook URL (İsteğe bağlı)</span>
                <input
                  value={settings.discord_webhook}
                  onChange={(e) => setSettings({ ...settings, discord_webhook: e.target.value })}
                  placeholder="https://discord.com/api/webhooks/..."
                  className="w-full rounded-xl px-3 py-2 text-xs focus:outline-none"
                  style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-[11px] block" style={{ color: 'var(--muted)' }}>Telegram Bot Token</span>
                <input
                  value={settings.telegram_bot_token}
                  onChange={(e) => setSettings({ ...settings, telegram_bot_token: e.target.value })}
                  placeholder="123456:ABC..."
                  className="w-full rounded-xl px-3 py-2 text-xs focus:outline-none"
                  style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-[11px] block" style={{ color: 'var(--muted)' }}>Telegram Chat ID</span>
                <input
                  value={settings.telegram_chat_id}
                  onChange={(e) => setSettings({ ...settings, telegram_chat_id: e.target.value })}
                  placeholder="987654321"
                  className="w-full rounded-xl px-3 py-2 text-xs focus:outline-none"
                  style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                />
              </label>
            </div>
          </div>

          {/* Admin-only compact cloud & scraper health */}
          {isAdmin && (
            <div className="p-3.5 rounded-2xl flex flex-wrap items-center justify-between gap-2 text-xs" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <div className="flex items-center gap-2">
                <Server className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <span className="font-semibold">Altyapı (hayyemarket.com • D1)</span>
              </div>
              <div className="flex items-center gap-3 font-mono-num text-[11px]">
                <span style={{ color: health?.pc_online ? 'var(--accent)' : 'var(--muted)' }}>
                  PC Ev-IP: {health?.pc_online ? 'Çevrimiçi ✓' : 'Kapalı ○'}
                </span>
                <span style={{ color: health?.brave_online ? 'var(--accent)' : 'var(--muted)' }}>
                  Brave Kazıyıcı: {health?.brave_online ? 'Çevrimiçi ✓' : 'Kapalı ○'}
                </span>
              </div>
            </div>
          )}
        </div>

        <div
          className="px-5 sm:px-6 py-3.5 flex items-center justify-end gap-2 safe-bottom"
          style={{ borderTop: '1px solid var(--border)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full text-xs cursor-pointer"
            style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
          >
            Vazgeç
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-5 py-2 rounded-full text-xs font-semibold cursor-pointer"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            Kaydet
          </button>
        </div>
      </div>
    </div>
  );
};
