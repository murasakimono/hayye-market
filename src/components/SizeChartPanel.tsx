import React, { useState } from 'react';
import { Ruler } from 'lucide-react';

interface Props {
  title: string;
  url: string;
  folderName: string;
}

const CLOTHING_ROWS = [
  { size: 'XS', tr: '34', chest: '82–86', waist: '64–68', hip: '88–92' },
  { size: 'S', tr: '36', chest: '86–90', waist: '68–72', hip: '92–96' },
  { size: 'M', tr: '38–40', chest: '90–96', waist: '72–78', hip: '96–102' },
  { size: 'L', tr: '42', chest: '96–102', waist: '78–84', hip: '102–108' },
  { size: 'XL', tr: '44', chest: '102–108', waist: '84–90', hip: '108–114' },
  { size: 'XXL', tr: '46', chest: '108–114', waist: '90–96', hip: '114–120' },
];

const SHOE_ROWS = [
  { eu: '36', cm: '22.8', us: '5.5' },
  { eu: '37', cm: '23.5', us: '6.5' },
  { eu: '38', cm: '24.1', us: '7' },
  { eu: '39', cm: '24.8', us: '7.5' },
  { eu: '40', cm: '25.5', us: '8' },
  { eu: '41', cm: '26.2', us: '8.5' },
  { eu: '42', cm: '26.8', us: '9' },
  { eu: '43', cm: '27.5', us: '10' },
  { eu: '44', cm: '28.2', us: '10.5' },
  { eu: '45', cm: '28.8', us: '11.5' },
];

function brandFitHint(text: string): string | null {
  const s = text.toLowerCase();
  if (s.includes('zara')) return 'Zara kalıbı genelde dar/fit kesimdir; arada kalırsan 1 beden büyük tercih et.';
  if (s.includes('bershka') || s.includes('pullandbear') || s.includes('pull&bear'))
    return 'Bershka / Pull&Bear genç & oversize kesim ağırlıklıdır; boxy/oversize yazıyorsa tam bedenin veya 1 beden küçük olabilir.';
  if (s.includes('stradivarius')) return 'Stradivarius alt giyimde (jean/pantolon) bel kısmı hafif dar kalıp olabilir.';
  if (s.includes('nike') || s.includes('jordan')) return 'Nike ayakkabılar yarım numara dar kalıptır; taraklı ayakta +0.5 / +1 numara rahat olur.';
  if (s.includes('adidas')) return 'Adidas kalıpları genelde tam numaradır (Samba/Gazelle gibi ince modellerde +0.5 önerilir).';
  if (s.includes('new balance')) return 'New Balance 530/9060/2002R tam kalıp ve rahattır.';
  if (s.includes('weswear') || s.includes('boxy') || s.includes('oversize'))
    return 'Boxy / Oversize kesim — omuz düşük ve geniş durur; normal fit istiyorsan 1 beden küçük bakabilirsin.';
  return null;
}

export function isFashionProduct(title: string, url: string, folderName: string, hasSizes: boolean): boolean {
  if (hasSizes) return true;
  const hay = `${title} ${url} ${folderName}`.toLowerCase();
  return /kazak|tişört|t-shirt|sweat|hoodie|ceket|mont|kaban|pantolon|jean|elbise|etek|gömlek|ayakkabı|sneaker|bot|çizme|terlik|giyim|inditex|zara|bershka|stradivarius|pullandbear|massimo|oysho|mango|h&m|nike|adidas|weswear|flaw|beymen|boyner|mavi|lcw/.test(
    hay
  );
}

export const SizeChartPanel: React.FC<Props> = ({ title, url, folderName }) => {
  const isShoe = /ayakkabı|sneaker|bot|çizme|nike|adidas|new balance|terlik|loafer/i.test(`${title} ${url}`);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'clothes' | 'shoes'>(isShoe ? 'shoes' : 'clothes');
  const fitHint = brandFitHint(`${title} ${url} ${folderName}`);

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-4 py-3 flex items-center justify-between text-xs font-semibold cursor-pointer"
      >
        <span className="flex items-center gap-1.5">
          <Ruler className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
          📏 Beden Tablosu & Kalıp Rehberi
        </span>
        <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
          {open ? 'Gizle ▲' : 'Göster ▼'}
        </span>
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-3" style={{ borderTop: '1px solid var(--border)' }}>
          {fitHint && (
            <div
              className="mt-3 p-2.5 rounded-xl text-[11px] leading-relaxed"
              style={{ background: 'color-mix(in srgb, var(--accent) 12%, transparent)', color: 'var(--accent)' }}
            >
              💡 {fitHint}
            </div>
          )}

          <div className="flex gap-1.5 pt-2">
            <button
              type="button"
              onClick={() => setTab('clothes')}
              className="px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer"
              style={{
                background: tab === 'clothes' ? 'var(--ink)' : 'var(--bg)',
                color: tab === 'clothes' ? 'var(--bg)' : 'var(--muted)',
              }}
            >
              👕 Giyim (cm)
            </button>
            <button
              type="button"
              onClick={() => setTab('shoes')}
              className="px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer"
              style={{
                background: tab === 'shoes' ? 'var(--ink)' : 'var(--bg)',
                color: tab === 'shoes' ? 'var(--bg)' : 'var(--muted)',
              }}
            >
              👟 Ayakkabı (EU/cm)
            </button>
          </div>

          {tab === 'clothes' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-[11px] font-mono-num text-left">
                <thead>
                  <tr style={{ color: 'var(--muted)', borderBottom: '1px solid var(--border)' }}>
                    <th className="py-1.5 pr-2">Beden</th>
                    <th className="py-1.5 pr-2">TR</th>
                    <th className="py-1.5 pr-2">Göğüs</th>
                    <th className="py-1.5 pr-2">Bel</th>
                    <th className="py-1.5">Basen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {CLOTHING_ROWS.map((r) => (
                    <tr key={r.size}>
                      <td className="py-1.5 pr-2 font-bold" style={{ color: 'var(--accent)' }}>{r.size}</td>
                      <td className="py-1.5 pr-2">{r.tr}</td>
                      <td className="py-1.5 pr-2">{r.chest}</td>
                      <td className="py-1.5 pr-2">{r.waist}</td>
                      <td className="py-1.5">{r.hip}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[11px] font-mono-num text-left">
                <thead>
                  <tr style={{ color: 'var(--muted)', borderBottom: '1px solid var(--border)' }}>
                    <th className="py-1.5 pr-3">EU / TR</th>
                    <th className="py-1.5 pr-3">Ayak (cm)</th>
                    <th className="py-1.5">US</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {SHOE_ROWS.map((r) => (
                    <tr key={r.eu}>
                      <td className="py-1.5 pr-3 font-bold" style={{ color: 'var(--accent)' }}>{r.eu}</td>
                      <td className="py-1.5 pr-3">{r.cm} cm</td>
                      <td className="py-1.5">{r.us}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
