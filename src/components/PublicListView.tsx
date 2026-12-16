import React, { useEffect, useState } from 'react';
import { ExternalLink, Gift, ShoppingBag, Check } from 'lucide-react';
import { api } from '../api';
import { fmtTry } from '../types';

interface Props {
  code: string;
}

export const PublicListView: React.FC<Props> = ({ code }) => {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [claimingId, setClaimingId] = useState<number | null>(null);

  const load = () => {
    api
      .getPublicList(code)
      .then(setData)
      .catch((e) => setError(String(e instanceof Error ? e.message : e)));
  };

  useEffect(() => {
    load();
  }, [code]);

  const handleClaim = async (pid: number) => {
    setClaimingId(pid);
    try {
      await api.claimPublicListItem(code, pid, 'Bir Arkadaş');
      load();
    } finally {
      setClaimingId(null);
    }
  };

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-center" style={{ background: '#080A0D', color: '#F5F2EB' }}>
        <div className="max-w-sm space-y-3">
          <div className="font-editorial text-3xl">Liste Bulunamadı</div>
          <p className="text-xs text-zinc-400">{error}</p>
          <a href="/" className="inline-block px-4 py-2 rounded-full text-xs font-semibold bg-emerald-500 text-black">
            Hayye Market’e Git
          </a>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center text-xs" style={{ background: '#080A0D', color: '#8F96A3' }}>
        İstek listesi yükleniyor...
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 sm:p-8 safe-top safe-bottom" style={{ background: '#080A0D', color: '#F5F2EB' }}>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4" style={{ borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
          <div className="flex items-center gap-3">
            <img src="/hayye-icon.png" alt="" className="w-10 h-10 rounded-xl" />
            <div>
              <h1 className="font-editorial text-3xl leading-none">{data.title}</h1>
              <p className="text-xs mt-1 text-zinc-400">
                {data.owner_name} tarafından paylaşıldı • “Ben Alıyorum” dersen liste sahibine sürpriz bozulmaz, diğer arkadaşlar çift hediye almaz.
              </p>
            </div>
          </div>
          <a href="/" className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white/10 hover:bg-white/15">
            Hayye Market
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {(data.items || []).map((it: any) => (
            <div key={it.id} className="rounded-3xl overflow-hidden flex flex-col" style={{ background: '#11141A', border: '1px solid rgba(255,255,255,0.09)' }}>
              <div className="relative aspect-[4/3] bg-white/5">
                {it.image_url ? (
                  <img src={it.image_url} alt={it.title} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center opacity-20">
                    <ShoppingBag className="w-10 h-10" />
                  </div>
                )}
                {it.wish_tag && (
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-black/70 text-white">
                    {it.wish_tag}
                  </span>
                )}
                {it.claimed && (
                  <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500 text-black">
                    🎁 Alındı (Rezerve)
                  </span>
                )}
              </div>
              <div className="p-4 flex-1 flex flex-col gap-2">
                <div className="text-sm font-semibold line-clamp-2">{it.title}</div>
                {it.personal_note && <p className="text-xs italic text-zinc-400">“{it.personal_note}”</p>}
                <div className="font-mono-num text-base font-bold text-emerald-400">
                  {it.best_new_try > 0 ? fmtTry(it.best_new_try) : 'Fiyat güncel değil'}
                </div>
                <div className="mt-auto pt-2 flex gap-2">
                  <a
                    href={it.primary_url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 bg-white/10"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Mağaza
                  </a>
                  <button
                    type="button"
                    disabled={it.claimed || claimingId === it.id}
                    onClick={() => handleClaim(it.id)}
                    className="flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                    style={{
                      background: it.claimed ? 'rgba(16,185,129,0.2)' : '#F43F5E',
                      color: it.claimed ? '#6EE7B7' : '#fff',
                    }}
                  >
                    {it.claimed ? <><Check className="w-3.5 h-3.5" /> Rezerve</> : <><Gift className="w-3.5 h-3.5" /> Ben Alıyorum</>}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
