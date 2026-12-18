import React, { useEffect, useState } from 'react';
import { BellRing, Bot, Copy, ExternalLink, Play, Plus, ShoppingCart, Sparkles, Trash2 } from 'lucide-react';
import { api } from '../api';
import { fmtTry } from '../types';

interface Props {
  onToast: (msg: string) => void;
}

const EXAMPLE_RULES = [
  'Zara ürünlerinde %20 düşerse bildir',
  'M beden stoğa gelirse bildir',
  'Sepet 5000 TL altına inerse haber ver',
  'Trendyol 1500 TL altına düşünce bildir',
];

export const V8AutomationPanel: React.FC<Props> = ({ onToast }) => {
  const [rules, setRules] = useState<any[]>([]);
  const [ruleInput, setRuleInput] = useState('');
  const [evalMatches, setEvalMatches] = useState<{ rule_id: number; prompt_text: string; detail: string }[] | null>(null);
  const [cartPlan, setCartPlan] = useState<any>(null);
  const [tgStatus, setTgStatus] = useState<any>(null);
  const [tgChatInput, setTgChatInput] = useState('');
  const [pushStatus, setPushStatus] = useState<any>(null);
  const [pushPerm, setPushPerm] = useState<string>(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported');

  const loadAll = async () => {
    try {
      const [r, cp, tg, ps] = await Promise.all([
        api.getRules(),
        api.getCartAutopilot(),
        api.getTelegramBotStatus(),
        api.getPushStatus(),
      ]);
      setRules(r);
      setCartPlan(cp);
      setTgStatus(tg);
      setTgChatInput(tg.chat_id || '');
      setPushStatus(ps);
    } catch {}
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleAddRule = async (txt?: string) => {
    const prompt = (txt ?? ruleInput).trim();
    if (prompt.length < 4) {
      onToast('En az 4 karakterlik bir kural cümlesi yaz.');
      return;
    }
    try {
      await api.addRule(prompt);
      setRuleInput('');
      await loadAll();
      onToast('Doğal dil kuralı eklendi ✓');
    } catch (e: any) {
      onToast(e?.message || 'Kural eklenemedi.');
    }
  };

  const urlB64ToUint8 = (b64: string) => {
    const pad = '='.repeat((4 - (b64.length % 4)) % 4);
    const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
  };

  const handleEnableWebPush = async () => {
    if (typeof Notification === 'undefined' || !('serviceWorker' in navigator)) {
      onToast('Bu tarayıcı yerel Web Push desteklemiyor. iPhone’da Safari → Ana Ekrana Ekle üzerinden açmalısın.');
      return;
    }
    const perm = await Notification.requestPermission();
    setPushPerm(perm);
    if (perm !== 'granted') {
      onToast('Bildirim izni verilmedi.');
      return;
    }
    try {
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager?.getSubscription().catch(() => null);
      const vapidPub = String(pushStatus?.vapid_public_key || '').trim();
      if (!sub && vapidPub && reg.pushManager) {
        sub = await reg.pushManager
          .subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8(vapidPub) })
          .catch(() => null);
      }
      const subJson = sub ? sub.toJSON() : null;
      await api.savePushSubscription({
        endpoint: subJson?.endpoint || `pwa-local://${navigator.userAgent.slice(0, 48)}`,
        keys: subJson?.keys,
        device_label: /iPhone|iPad/i.test(navigator.userAgent) ? 'iPhone / iPad Safari PWA' : 'Masaüstü Tarayıcı',
      });
      await reg.showNotification('Hayye Market Push Aktif! 🔔', {
        body: 'Gerçek VAPID Web Push etkinleştirildi — fiyat düşüşleri ve alarmlar doğrudan cihazına gelecek.',
        icon: '/icon-192.png',
        badge: '/badge-96.png',
      });
      await loadAll();
      onToast(subJson?.keys?.p256dh ? 'Gerçek VAPID Web Push etkinleştirildi ✓' : 'Yerel PWA bildirimleri etkinleştirildi ✓');
    } catch {
      onToast('Bildirim izni verildi! iPhone’da Ana Ekrana Ekle (PWA) üzerinden açmalısın.');
    }
  };

  return (
    <div className="space-y-5">
      {/* 🛒 SEPET OTOPİLOTU */}
      <div className="p-4 sm:p-5 rounded-3xl glass-card space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-2xl flex items-center justify-center"
              style={{ background: 'rgba(16,185,129,0.16)', color: 'var(--accent)' }}
            >
              <ShoppingCart className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-semibold">🛒 Sepet Otopilotu (Mağaza &amp; Kargo Optimizasyonu)</div>
              <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                Toplam {cartPlan?.store_count || 0} mağaza • Sepet toplamı:{' '}
                <strong className="font-mono-num" style={{ color: 'var(--ink)' }}>
                  {fmtTry(cartPlan?.total_cart_try || 0)}
                </strong>
              </div>
            </div>
          </div>
        </div>

        {!cartPlan?.plans?.length ? (
          <div className="text-xs py-3 text-center" style={{ color: 'var(--muted)' }}>
            Sepet planı oluşturmak için Galeri’de takip edilen ürün olmalı.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {cartPlan.plans.map((pl: any) => (
              <div
                key={pl.host}
                className="p-3.5 rounded-2xl space-y-2.5"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold">{pl.host}</div>
                  <div className="font-mono-num text-xs font-bold" style={{ color: 'var(--accent)' }}>
                    {fmtTry(pl.subtotal_try)} ({pl.items.length} ürün)
                  </div>
                </div>
                <div className="text-[11px]">
                  {pl.free_shipping_reached ? (
                    <span className="text-emerald-400 font-medium">✓ Ücretsiz kargo eşiği aşıldı</span>
                  ) : (
                    <span style={{ color: 'var(--muted)' }}>
                      Ücretsiz kargo için <strong>{fmtTry(pl.free_shipping_gap_try)}</strong> kaldı (eşik:{' '}
                      {fmtTry(pl.free_shipping_threshold)})
                    </span>
                  )}
                </div>
                {pl.matched_coupons?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {pl.matched_coupons.map((mc: any) => (
                      <button
                        key={mc.code}
                        onClick={() => {
                          navigator.clipboard?.writeText(mc.code);
                          onToast(`Kupon kopyalandı: ${mc.code}`);
                        }}
                        className="px-2 py-0.5 rounded-lg text-[10px] font-mono-num font-bold flex items-center gap-1 cursor-pointer"
                        style={{ background: 'rgba(16,185,129,0.18)', color: 'var(--accent)' }}
                      >
                        <Copy className="w-2.5 h-2.5" /> {mc.code}
                      </button>
                    ))}
                  </div>
                )}
                <div className="space-y-1 pt-1">
                  {pl.items.map((it: any) => (
                    <div key={it.id} className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="truncate">{it.title}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono-num" style={{ color: 'var(--muted)' }}>
                          {fmtTry(it.price_try)}
                        </span>
                        {it.url && (
                          <a href={it.url} target="_blank" rel="noreferrer" className="opacity-70 hover:opacity-100">
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 🧠 DOĞAL DİLLE KURALLAR */}
      <div className="p-4 sm:p-5 rounded-3xl glass-card space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-2xl flex items-center justify-center"
              style={{ background: 'rgba(168,85,247,0.16)', color: '#C084FC' }}
            >
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-semibold">🧠 Doğal Dille Kurallar</div>
              <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                Türkçe cümle yaz, Hayye otomatik kurala çevirsin ve fiyat/stok değişince uyarsın
              </div>
            </div>
          </div>
          <button
            onClick={async () => {
              const r = await api.evaluateRules();
              setEvalMatches(r.matches || []);
              onToast(`${r.evaluated_rules} kural tarandı — ${r.matches.length} eşleşme.`);
            }}
            className="px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
          >
            <Play className="w-3.5 h-3.5" /> Kuralları Test Et
          </button>
        </div>

        <div className="flex gap-2">
          <input
            value={ruleInput}
            onChange={(e) => setRuleInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddRule()}
            placeholder="Örn: Zara ürünlerinde %20 düşerse bildir"
            className="flex-1 px-3.5 py-2 rounded-2xl text-xs bg-transparent focus:outline-none"
            style={{ border: '1px solid var(--border)', color: 'var(--ink)' }}
          />
          <button
            onClick={() => handleAddRule()}
            className="px-4 py-2 rounded-2xl text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            <Plus className="w-3.5 h-3.5" /> Ekle
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {EXAMPLE_RULES.map((ex) => (
            <button
              key={ex}
              onClick={() => handleAddRule(ex)}
              className="px-2.5 py-1 rounded-full text-[10px] cursor-pointer hover:opacity-90"
              style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--muted)' }}
            >
              + {ex}
            </button>
          ))}
        </div>

        {rules.length > 0 && (
          <div className="space-y-2">
            {rules.map((r) => (
              <div
                key={r.id}
                className="p-3 rounded-2xl flex items-center justify-between gap-2"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium">{r.prompt_text}</div>
                  <div className="text-[10px]" style={{ color: 'var(--accent)' }}>
                    ⚡ {r.parsed?.summary || r.parsed?.trigger_type}
                  </div>
                </div>
                <button
                  onClick={async () => {
                    await api.deleteRule(r.id);
                    await loadAll();
                    onToast('Kural silindi.');
                  }}
                  className="p-1.5 rounded-lg opacity-60 hover:opacity-100 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {evalMatches && (
          <div
            className="p-3 rounded-2xl text-xs space-y-1"
            style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.3)' }}
          >
            <div className="font-semibold">Canlı Kural Taraması Sonucu:</div>
            {evalMatches.length === 0 ? (
              <div style={{ color: 'var(--muted)' }}>Şu an tetiklenen kural yok (fiyat/stok değişince otomatik çalışır).</div>
            ) : (
              evalMatches.map((m, idx) => (
                <div key={idx}>• {m.detail}</div>
              ))
            )}
          </div>
        )}
      </div>

      {/* 🤖 TELEGRAM BOTU + 📱 IPHONE YEREL WEB PUSH */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-3xl glass-card space-y-3">
          <div className="flex items-center gap-2">
            <Bot className="w-4 h-4 text-sky-400" />
            <span className="text-sm font-semibold">🤖 Telegram Botu (iOS Kestirmeler Aktif)</span>
          </div>
          <div className="text-[11px] leading-relaxed" style={{ color: 'var(--muted)' }}>
            Bota herhangi bir ürün linki at → anında takibe alıp <strong>Al / Bekle / Pas</strong> butonlarıyla yanıtlar.
            iPhone Kestirmeler de eskisi gibi çalışmaya devam eder.
          </div>
          <div className="text-[11px] font-mono-num p-2.5 rounded-xl" style={{ background: 'var(--surface-2)' }}>
            Webhook: <span style={{ color: 'var(--accent)' }}>{tgStatus?.webhook_url || 'https://hayyemarket.com/api/telegram/webhook'}</span>
            <br />
            Durum: {tgStatus?.bot_configured ? '✅ Bot Token Aktif' : '⏳ BotFather Token Bekliyor (Worker Secret: TELEGRAM_BOT_TOKEN)'}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={async () => {
                try {
                  const r = await api.createTelegramLinkCode();
                  setTgChatInput(r.command);
                  navigator.clipboard?.writeText(r.command).catch(() => {});
                  onToast(`10 dk geçerli kod kopyalandı: ${r.command}`);
                } catch (e: any) {
                  onToast(e?.message || 'Kod üretilemedi.');
                }
              }}
              className="flex-1 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              🔐 Tek Kullanımlık Bağlama Kodu Üret (10 dk)
            </button>
            {tgStatus?.linked && (
              <button
                onClick={async () => {
                  await api.linkTelegramManual('');
                  setTgChatInput('');
                  await loadAll();
                  onToast('Telegram bağlantısı kaldırıldı.');
                }}
                className="px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--danger)' }}
              >
                Bağlantıyı Kes
              </button>
            )}
          </div>
          {tgChatInput.startsWith('/start ') && (
            <div className="text-[11px] font-mono-num p-2.5 rounded-xl" style={{ background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.3)' }}>
              Bota gönder: <strong>{tgChatInput}</strong> (10 dakika geçerli)
            </div>
          )}
        </div>

        <div className="p-4 rounded-3xl glass-card space-y-3">
          <div className="flex items-center gap-2">
            <BellRing className="w-4 h-4 text-emerald-400" />
            <span className="text-sm font-semibold">📱 iPhone &amp; Tarayıcı Yerel Web Push (PWA)</span>
          </div>
          <div className="text-[11px] leading-relaxed" style={{ color: 'var(--muted)' }}>
            iPhone’da Safari → <strong>Ana Ekrana Ekle</strong> yaptıktan sonra tek dokunuşla yerel bildirimleri açabilirsin (<code>ntfy</code> de paralel çalışır).
          </div>
          <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
            İzin durumu: <strong style={{ color: 'var(--ink)' }}>{pushPerm}</strong> • Kayıtlı cihaz:{' '}
            <strong style={{ color: 'var(--ink)' }}>{pushStatus?.subscriptions?.length || 0}</strong>
          </div>
          <button
            onClick={handleEnableWebPush}
            className="w-full py-2 rounded-2xl text-xs font-semibold cursor-pointer"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            🔔 Yerel PWA Bildirimlerini Aç &amp; Test Et
          </button>
        </div>
      </div>
    </div>
  );
};
