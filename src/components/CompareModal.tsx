import React, { useMemo, useState } from 'react';
import { Scale, Sparkles, X } from 'lucide-react';
import { type MarketRates, type ProductDetail, fmtTry } from '../types';

interface Props {
  open: boolean;
  onClose: () => void;
  products: ProductDetail[];
  rates: MarketRates;
}

function extractTechSpecs(p: ProductDetail): { label: string; value: string }[] {
  const txt = `${p.title} ${p.model_code || ''} ${p.offers.map((o) => o.store_name).join(' ')}`;
  const specs: { label: string; value: string }[] = [];

  const cpu = txt.match(/\b(M[1-5]\s*(?:Pro|Max|Ultra)?|i[3579]-\d{4,5}[A-Z]{0,2}|Ryzen\s*[3579]\s*\d{4}[A-Z]{0,2}|RTX\s*\d{4}(?:\s*Ti|\s*Super)?|RX\s*\d{4}(?:\s*XT)?|Snapdragon\s*\d+(?:\s*Gen\s*\d)?|A1[5-9]\s*(?:Pro|Bionic)?)\b/i);
  if (cpu) specs.push({ label: 'İşlemci / GPU', value: cpu[0] });

  const ram = txt.match(/\b(\d{1,3}\s*GB\s*(?:RAM|DDR[45]|LPDDR\d\w*))\b/i);
  if (ram) specs.push({ label: 'RAM / Bellek', value: ram[0] });

  const storage = txt.match(/\b(\d{2,4}\s*(?:GB|TB)\s*(?:SSD|NVMe|M\.2|UFS)?)\b/i);
  if (storage && (!ram || storage[0] !== ram[0])) specs.push({ label: 'Depolama', value: storage[0] });

  const screen = txt.match(/\b(\d{1,2}(?:[.,]\d)?\s*(?:"|inç|inch)|(?:120|144|165|240|360)\s*Hz|OLED|AMOLED|QLED|IPS|Mini[\s-]?LED|4K|2K|QHD|FHD)\b/gi);
  if (screen && screen.length > 0) {
    const uniq = Array.from(new Set(screen.map((s) => s.trim()))).slice(0, 3);
    specs.push({ label: 'Ekran / Panel', value: uniq.join(' • ') });
  }

  const power = txt.match(/\b(\d{2,4}\s*(?:W|Watt|mAh|ml|L|Litre|Bar|Pa))\b/i);
  if (power) specs.push({ label: 'Güç / Kapasite', value: power[0] });

  const conn = txt.match(/\b(Wi-Fi\s*[567]E?|Bluetooth\s*5\.\d|ANC|5G|USB-C|Thunderbolt\s*\d|MagSafe|IP6[78])\b/gi);
  if (conn && conn.length > 0) {
    specs.push({ label: 'Bağlantı / Özellik', value: Array.from(new Set(conn)).slice(0, 3).join(' • ') });
  }

  if (p.model_code) specs.push({ label: 'Model Kodu', value: p.model_code });
  if (p.sizes.length > 0) {
    const inStock = p.sizes.filter((s) => s.in_stock).length;
    specs.push({ label: 'Beden Stoğu', value: `${inStock}/${p.sizes.length} stokta` });
  }

  return specs;
}

export const CompareModal: React.FC<Props> = ({ open, onClose, products, rates }) => {
  const [idA, setIdA] = useState<number>(() => products[0]?.id || 0);
  const [idB, setIdB] = useState<number>(() => products[1]?.id || products[0]?.id || 0);

  const prodA = useMemo(() => products.find((p) => p.id === idA) || products[0] || null, [products, idA]);
  const prodB = useMemo(() => products.find((p) => p.id === idB) || products[1] || products[0] || null, [products, idB]);

  if (!open) return null;

  const goldRate = Math.max(100, rates.gold_gram_try || 6000);
  const specsA = prodA ? extractTechSpecs(prodA) : [];
  const specsB = prodB ? extractTechSpecs(prodB) : [];
  const allSpecLabels = Array.from(new Set([...specsA.map((s) => s.label), ...specsB.map((s) => s.label)]));

  const cheaperA = prodA && prodB && prodA.best_new_try > 0 && prodB.best_new_try > 0 && prodA.best_new_try < prodB.best_new_try;
  const cheaperB = prodA && prodB && prodA.best_new_try > 0 && prodB.best_new_try > 0 && prodB.best_new_try < prodA.best_new_try;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl h-[92dvh] sm:h-auto sm:max-h-[90vh] rounded-t-3xl sm:rounded-3xl glass-card p-5 overflow-y-auto space-y-4"
        style={{ background: 'var(--surface-solid)', border: '1px solid var(--border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="text-sm font-bold flex items-center gap-2">
            <Scale className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            Yan Yana 2 Ürün Karşılaştırıcı
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full cursor-pointer" style={{ background: 'var(--surface-2)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>

        {products.length < 2 ? (
          <div className="py-10 text-center text-xs" style={{ color: 'var(--muted)' }}>
            Karşılaştırma yapabilmek için listende en az 2 ürün olmalı.
          </div>
        ) : (
          <>
            {/* Selectors */}
            <div className="grid grid-cols-2 gap-3">
              <select
                value={prodA?.id || ''}
                onChange={(e) => setIdA(Number(e.target.value))}
                className="w-full rounded-xl px-3 py-2 text-xs"
                style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title.slice(0, 48)}
                  </option>
                ))}
              </select>
              <select
                value={prodB?.id || ''}
                onChange={(e) => setIdB(Number(e.target.value))}
                className="w-full rounded-xl px-3 py-2 text-xs"
                style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title.slice(0, 48)}
                  </option>
                ))}
              </select>
            </div>

            {/* Product Cards */}
            {prodA && prodB && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { p: prodA, win: cheaperA },
                    { p: prodB, win: cheaperB },
                  ].map(({ p, win }, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-2xl space-y-2"
                      style={{
                        background: 'var(--surface-2)',
                        border: `1px solid ${win ? 'var(--accent)' : 'var(--border)'}`,
                      }}
                    >
                      {p.image_url && (
                        <img src={p.image_url} alt="" className="w-full h-32 object-cover rounded-xl" />
                      )}
                      <div className="text-xs font-bold line-clamp-2">{p.title}</div>
                      <div className="flex items-baseline justify-between gap-1">
                        <span className="font-mono-num text-base font-bold" style={{ color: win ? 'var(--accent)' : 'var(--ink)' }}>
                          {fmtTry(p.best_new_try)}
                        </span>
                        {win && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                            Daha Ucuz
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-mono-num space-y-0.5" style={{ color: 'var(--muted)' }}>
                        <div>≈ {(p.best_new_try / goldRate).toFixed(2)} gr Altın • {(p.best_new_try / 200).toFixed(1)} 🥙</div>
                        <div>{p.offers.length} satıcı • {p.discount_verdict.badge}</div>
                        {p.best_used_try ? <div>2. El En Ucuz: {fmtTry(p.best_used_try)}</div> : null}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Price Diff Banner */}
                {prodA.best_new_try > 0 && prodB.best_new_try > 0 && (
                  <div
                    className="p-3 rounded-2xl text-xs text-center font-semibold"
                    style={{ background: 'color-mix(in srgb, var(--accent) 12%, transparent)', color: 'var(--accent)' }}
                  >
                    Fiyat Farkı: {fmtTry(Math.abs(prodA.best_new_try - prodB.best_new_try))} (
                    {(Math.abs(prodA.best_new_try - prodB.best_new_try) / 200).toFixed(1)} 🥙 Hatay Döneri)
                  </div>
                )}

                {/* Extracted Tech Specs Table */}
                <div className="rounded-2xl p-3.5 space-y-2" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                  <div className="text-xs font-bold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                    Otomatik Çıkarılan Teknik Özellikler
                  </div>
                  {allSpecLabels.length === 0 ? (
                    <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                      Bu iki ürün başlığında teknik donanım (GB, Hz, Watt, işlemci vb.) etiketi bulunamadı; fiyat ve satıcı kıyaslaması yukarıda.
                    </div>
                  ) : (
                    <div className="divide-y divide-white/5 text-xs">
                      {allSpecLabels.map((lbl) => {
                        const va = specsA.find((x) => x.label === lbl)?.value || '—';
                        const vb = specsB.find((x) => x.label === lbl)?.value || '—';
                        return (
                          <div key={lbl} className="py-2 grid grid-cols-3 gap-2 items-center">
                            <span className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                              {lbl}
                            </span>
                            <span className="font-mono-num text-[11px]">{va}</span>
                            <span className="font-mono-num text-[11px]">{vb}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
