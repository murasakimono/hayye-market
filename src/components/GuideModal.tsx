import React, { useState } from 'react';
import { Gift, Share2, Smartphone, Sparkles, X, Check, Copy } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
  isPartner?: boolean;
}

export const GuideModal: React.FC<Props> = ({ open, onClose, isPartner }) => {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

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
        className="w-full sm:max-w-lg max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 space-y-4 safe-bottom"
        style={{ background: 'var(--surface-solid)', border: '1px solid var(--border)', color: 'var(--ink)' }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img src="/hayye-icon.png" alt="" className="w-9 h-9 rounded-xl" />
            <div>
              <h2 className="font-editorial text-2xl leading-none">Hayye Market Rehberi</h2>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>
                Yeni başlayanlar için 1 dakikalık hızlı kullanım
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
          <div className="p-3.5 rounded-2xl flex gap-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            <Sparkles className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
            <div>
              <div className="font-semibold text-sm">1. Beğendiğin Her Şeyi Tek Yerde Topla</div>
              <p className="mt-1" style={{ color: 'var(--muted)' }}>
                Sadece indirim kovalamak için değil — Trendyol, Zara, Sephora, Sahibinden ya da herhangi bir butikte beğendiğin her şeyi kendi listende gözünün önünde tut. Kategorisi ne olursa olsun hepsi tek yerde, derli toplu durur.
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl flex gap-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            <Smartphone className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
            <div>
              <div className="font-semibold text-sm">2. iPhone / iPad’e Uygulama Gibi Ekle</div>
              <p className="mt-1" style={{ color: 'var(--muted)' }}>
                Safari’de <strong>hayyemarket.com</strong> açıkken alttaki <strong>Paylaş (↑)</strong> butonuna bas → <strong>“Ana Ekrana Ekle”</strong> de. Artık normal uygulama gibi tam ekran açılır.
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl flex gap-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            <Share2 className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-sm">3. Link Yapıştır veya Paylaş Menüsünden Direkt At</div>
              <p className="mt-1" style={{ color: 'var(--muted)' }}>
                Herhangi bir uygulamadaki ürün linkini kopyalayıp yukarıdaki arama kutusuna yapıştırıp <strong>Ekle</strong>’ye basman yeterli.
              </p>
              <div className="mt-2 p-2.5 rounded-xl text-[11px] space-y-1.5" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
                <div className="font-semibold" style={{ color: 'var(--ink)' }}>
                  iPhone / iPad “Paylaş → Hayye’ye Ekle” Kestirmesi (30 sn):
                </div>
                <ol className="list-decimal list-inside space-y-0.5" style={{ color: 'var(--muted)' }}>
                  <li>iPhone’da <strong>Kestirmeler (Shortcuts)</strong> uygulamasını aç → <strong>+</strong> (Yeni Kestirme).</li>
                  <li>Üstteki <strong>(i)</strong> butonundan <strong>“Paylaşma Sayfasında Göster”</strong>i aç (URL + Metin).</li>
                  <li><strong>“URL’leri Aç”</strong> eylemini ekle ve adres kısmına şu ön eki + <em>Kestirme Girişi</em>ni koy:</li>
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

          <div className="p-3.5 rounded-2xl flex gap-3" style={{ background: 'rgba(244,63,94,0.08)', border: '1px solid rgba(244,63,94,0.25)' }}>
            <Gift className="w-5 h-5 shrink-0 mt-0.5 text-rose-400" />
            <div>
              <div className="font-semibold text-sm text-rose-300">
                4. {isPartner ? '🎁 Metehan’a Hediye İpucu Yolla' : '🎁 Hediye İpucu & Ortak Pano'}
              </div>
              <p className="mt-1" style={{ color: 'var(--muted)' }}>
                {isPartner
                  ? 'Çok beğendiğin bir üründe “🎁 Metehan’a Yolla” butonuna bas — ürün Metehan’ın ekranında hemen özel Hediye İpucu rozetiyle görünür!'
                  : 'Beğendiğin ürünlerde Al / Bekle / Pas oyu verebilir, Partner hesabından gelen 🎁 Hediye İpuçlarını tek bakışta görebilirsin.'}
              </p>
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
