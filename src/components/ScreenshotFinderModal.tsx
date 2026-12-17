import React, { useState } from 'react';
import { Camera, Search, Sparkles, X } from 'lucide-react';
import { api } from '../api';

interface Props {
  open: boolean;
  onClose: () => void;
  onSearchQuery: (q: string) => void;
  onProductAdded: () => void;
  onToast: (msg: string) => void;
}

export const ScreenshotFinderModal: React.FC<Props> = ({
  open,
  onClose,
  onSearchQuery,
  onProductAdded,
  onToast,
}) => {
  const [preview, setPreview] = useState<string>('');
  const [ocrLoading, setOcrLoading] = useState(false);
  const [detectedTitle, setDetectedTitle] = useState('');
  const [detectedPrice, setDetectedPrice] = useState('');
  const [geminiKey, setGeminiKey] = useState(() => {
    try { return localStorage.getItem('hayye_gemini_key') || ''; } catch { return ''; }
  });
  const [visionBusy, setVisionBusy] = useState(false);

  if (!open) return null;

  const handleFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      setPreview(dataUrl);
      setOcrLoading(true);
      try {
        // Compress slightly for fast OCR upload
        const img = new Image();
        img.src = dataUrl;
        await new Promise((res) => (img.onload = res));
        const maxW = 900;
        const scale = Math.min(1, maxW / Math.max(1, img.width));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        const ctx = c.getContext('2d');
        ctx?.drawImage(img, 0, 0, c.width, c.height);
        const compressed = c.toDataURL('image/jpeg', 0.82);

        const fd = new FormData();
        fd.append('base64Image', compressed);
        fd.append('language', 'tur');
        fd.append('isOverlayRequired', 'false');
        const r = await fetch('https://api.ocr.space/parse/image', {
          method: 'POST',
          headers: { apikey: 'helloworld' },
          body: fd,
        });
        const j = await r.json();
        const text = String(j?.ParsedResults?.[0]?.ParsedText || '').trim();
        if (text) {
          const lines = text
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter((l) => l.length >= 4 && !/^\d{1,2}:\d{2}$/.test(l) && !/sepete ekle|favori|kargo|satıcı/i.test(l));
          const priceM = text.match(/(\d{1,3}(?:\.\d{3})+|\d{2,5})(?:,\d{1,2})?\s*(?:TL|₺)/i);
          if (priceM) {
            const raw = priceM[1].replace(/\./g, '');
            setDetectedPrice(raw);
          }
          const bestLine = lines.find((l) => l.length >= 10 && !/^[\d.,\s₺TL%]+$/.test(l)) || lines[0] || '';
          if (bestLine) setDetectedTitle(bestLine.slice(0, 90));
        }
      } catch {
        // Manual fallback works smoothly
      } finally {
        setOcrLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl glass-card p-5 space-y-4 max-h-[92dvh] overflow-y-auto"
        style={{ background: 'var(--surface-solid)', border: '1px solid var(--border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="text-sm font-bold flex items-center gap-2">
            <Camera className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            Ekran Görüntüsünden Ürün Bul / Ekle
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full cursor-pointer" style={{ background: 'var(--surface-2)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs" style={{ color: 'var(--muted)' }}>
          Instagram, TikTok veya mağaza ekran görüntüsü yükle; ürün adını ve fiyatını otomatik okuyup canlı piyasada aratalım ya da direkt listene ekleyelim.
        </p>

        <label
          className="block w-full p-5 rounded-2xl border-2 border-dashed text-center cursor-pointer transition hover:opacity-90"
          style={{ borderColor: 'var(--border-strong)', background: 'var(--surface-2)' }}
        >
          {preview ? (
            <img src={preview} alt="Önizleme" className="max-h-52 mx-auto rounded-xl object-contain" />
          ) : (
            <div className="space-y-1.5 py-4">
              <Camera className="w-7 h-7 mx-auto" style={{ color: 'var(--accent)' }} />
              <div className="text-xs font-semibold">Ekran Görüntüsü Seç (iPhone / Galeri / PC)</div>
              <div className="text-[11px]" style={{ color: 'var(--muted)' }}>PNG, JPG, WEBP desteklenir</div>
            </div>
          )}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
            }}
          />
        </label>

        {ocrLoading && (
          <div className="text-xs text-center flex items-center justify-center gap-2" style={{ color: 'var(--accent)' }}>
            <Sparkles className="w-3.5 h-3.5 animate-pulse" /> Görüntüdeki ürün adı ve fiyat okunuyor...
          </div>
        )}

        <div className="space-y-2.5">
          {preview && (
            <div className="p-2.5 rounded-xl space-y-2" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <div className="text-[11px] font-semibold flex items-center justify-between">
                <span>✨ Yazısız Fotoğraftan AI Tanıma (Gemini Vision)</span>
                <a
                  href="https://lens.google.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline text-[10px]"
                  style={{ color: 'var(--accent)' }}
                >
                  Google Lens ↗
                </a>
              </div>
              <div className="flex gap-1.5">
                <input
                  type="password"
                  value={geminiKey}
                  onChange={(e) => {
                    setGeminiKey(e.target.value);
                    try { localStorage.setItem('hayye_gemini_key', e.target.value); } catch {}
                  }}
                  placeholder="Ücretsiz Gemini API key (1 kez girilir)"
                  className="flex-1 rounded-lg px-2.5 py-1.5 text-[11px] focus:outline-none"
                  style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                />
                <button
                  type="button"
                  disabled={visionBusy}
                  onClick={async () => {
                    setVisionBusy(true);
                    try {
                      const r = await api.identifyProductVision(preview, geminiKey);
                      if (r.ok && r.query) {
                        setDetectedTitle(r.query);
                        onToast(`AI tanıdı: ${r.query}`);
                      } else {
                        onToast(r.error || 'Tanınamadı');
                      }
                    } catch (e) {
                      onToast(String(e));
                    } finally {
                      setVisionBusy(false);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer shrink-0 disabled:opacity-50"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  {visionBusy ? 'Tanıyor...' : 'AI ile Tanı'}
                </button>
              </div>
            </div>
          )}
          <input
            value={detectedTitle}
            onChange={(e) => setDetectedTitle(e.target.value)}
            placeholder="Ürün adı (otomatik okunur veya elle düzenle)..."
            className="w-full rounded-xl px-3.5 py-2.5 text-xs focus:outline-none"
            style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
          />
          <input
            type="number"
            value={detectedPrice}
            onChange={(e) => setDetectedPrice(e.target.value)}
            placeholder="Gördüğün fiyat ₺ (opsiyonel)"
            className="w-full rounded-xl px-3.5 py-2.5 text-xs font-mono-num focus:outline-none"
            style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            disabled={!detectedTitle.trim()}
            onClick={() => {
              onSearchQuery(detectedTitle.trim());
              onClose();
            }}
            className="py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            <Search className="w-3.5 h-3.5" /> Piyasada Ara
          </button>
          <button
            type="button"
            disabled={!detectedTitle.trim()}
            onClick={async () => {
              await api.trackFromCandidate(1, {
                title: detectedTitle.trim(),
                price_try: Number(detectedPrice || 0),
                store_name: 'Ekran Görüntüsü',
                url: '',
                image_url: preview.length < 150000 ? preview : '',
                source: 'screenshot',
                offer_count: 1,
              });
              onProductAdded();
              onToast('Ekran görüntüsündeki ürün listene eklendi!');
              onClose();
            }}
            className="py-2.5 px-4 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-40"
            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
          >
            Direkt Listeme Ekle
          </button>
        </div>
      </div>
    </div>
  );
};
