import React, { useEffect, useState } from 'react';
import { Calendar, Camera, ExternalLink, Flame, Heart, Layers, Lock, MapPin, Plus, RefreshCw, Sparkles, Star, Trash2, X } from 'lucide-react';
import { api } from './api';
import type { ProductDetail } from './types';

interface Props {
  products: ProductDetail[];
  isAdmin: boolean;
  onClose: () => void;
  onToast: (msg: string) => void;
  onRefreshProducts: () => Promise<void>;
  initialTab?: 'swipe' | 'outfits' | 'decode' | 'drops' | 'mall' | 'partner_taste';
}

const SLOTS = [
  { id: 'outer', label: '🧥 Dış Giyim' },
  { id: 'top', label: '👕 Üst' },
  { id: 'bottom', label: '👖 Alt' },
  { id: 'shoes', label: '👟 Ayakkabı' },
  { id: 'acc', label: '🎒 Aksesuar' },
] as const;

export const StyleStudioModal: React.FC<Props> = ({
  products,
  isAdmin,
  onClose,
  onToast,
  onRefreshProducts,
  initialTab = 'swipe',
}) => {
  const [tab, setTab] = useState<'swipe' | 'outfits' | 'decode' | 'drops' | 'mall' | 'partner_taste'>(
    initialTab === 'partner_taste' && !isAdmin ? 'swipe' : initialTab
  );
  const [loading, setLoading] = useState(false);

  // N2: Butik Kaydır
  const [deck, setDeck] = useState<any[]>([]);
  const [taste, setTaste] = useState<any>(null);
  const [matches, setMatches] = useState<any[]>([]);
  const [voting, setVoting] = useState(false);

  // N3: Kombin Stüdyosu
  const [outfits, setOutfits] = useState<any[]>([]);
  const [outfitName, setOutfitName] = useState('');
  const [outfitOccasion, setOutfitOccasion] = useState('Günlük');
  const [pickedSlots, setPickedSlots] = useState<Record<string, ProductDetail | null>>({
    outer: null,
    top: null,
    bottom: null,
    shoes: null,
    acc: null,
  });

  // N5: İlayda'nın Zevki (Admin-only)
  const [partnerTaste, setPartnerTaste] = useState<any>(null);

  // N4: Kombini Çöz
  const [decodePieces, setDecodePieces] = useState<any[]>([]);
  const [decoding, setDecoding] = useState(false);

  // N7: Drop Takvimi
  const [drops, setDrops] = useState<any[]>([]);
  const [dBrand, setDBrand] = useState('');
  const [dTitle, setDTitle] = useState('');
  const [dDate, setDDate] = useState('');
  const [dUrl, setDUrl] = useState('');
  const [dropsBusy, setDropsBusy] = useState(false);

  // N9: AVM Modu
  const [selectedMall, setSelectedMall] = useState('Zorlu Center');
  const [mallList, setMallList] = useState<string[]>(['Zorlu Center', 'İstinyePark', 'Akasya', 'Cevahir', 'Vadistanbul']);
  const [mallItems, setMallItems] = useState<any[]>([]);

  const loadTab = async (t: string) => {
    setLoading(true);
    try {
      if (t === 'swipe') {
        const [d, m] = await Promise.all([api.getSwipeDeck(), api.getSwipeMatches()]);
        setDeck(d.deck || []);
        setTaste(d.taste || null);
        setMatches(m.matches || []);
      } else if (t === 'outfits') {
        const r = await api.getOutfits();
        setOutfits(r.outfits || []);
      } else if (t === 'drops') {
        const r = await api.getDrops();
        setDrops(r.drops || []);
      } else if (t === 'mall') {
        const r = await api.getMallMode(selectedMall);
        setMallList(r.malls || mallList);
        setMallItems(r.items || []);
      } else if (t === 'partner_taste' && isAdmin) {
        const r = await api.getAdminPartnerTaste();
        setPartnerTaste(r);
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

  const currentCard = deck[0] || null;

  const handleVote = async (decision: 'pass' | 'like' | 'super') => {
    if (!currentCard || voting) return;
    setVoting(true);
    try {
      const r = await api.voteSwipe({
        item_key: currentCard.item_key,
        store_host: currentCard.store_host,
        title: currentCard.title,
        price_try: currentCard.price_try,
        image_url: currentCard.image_url,
        url: currentCard.url,
        tags: currentCard.tags || [],
        decision,
      });
      setDeck((prev) => prev.slice(1));
      if (r.match) {
        onToast('💘 EŞLEŞME! İkiniz de bu ürünü beğendiniz!');
      } else if (decision === 'super') {
        onToast(r.tracked ? '⭐ Süper beğeni — Galerine takibe eklendi!' : '⭐ Süper beğeni kaydedildi!');
        if (r.tracked) onRefreshProducts().catch(() => {});
      }
    } catch (e: any) {
      onToast(String(e?.message || 'Oylama hatası'));
    } finally {
      setVoting(false);
    }
  };

  const handleCreateOutfit = async (e: React.FormEvent) => {
    e.preventDefault();
    const items = Object.entries(pickedSlots)
      .filter(([, p]) => Boolean(p))
      .map(([slot, p]) => ({
        product_id: p!.id,
        slot,
        title: p!.display_name || p!.title,
        image_url: p!.image_url || '',
        price_try: Number(p!.best_new_try || 0),
      }));
    if (!outfitName.trim() || items.length === 0) {
      onToast('Kombin adı gir ve en az 1 parça seç.');
      return;
    }
    await api.createOutfit({ name: outfitName.trim(), occasion: outfitOccasion, items });
    setOutfitName('');
    setPickedSlots({ outer: null, top: null, bottom: null, shoes: null, acc: null });
    onToast('🧥 Kombin kaydedildi ✓');
    await loadTab('outfits');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90dvh] rounded-3xl overflow-hidden flex flex-col shadow-2xl"
        style={{ background: 'var(--surface-solid)', border: '1px solid var(--border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 flex items-center justify-between gap-2" style={{ borderBottom: '1px solid var(--border)' }}>
          <div className="font-bold text-sm sm:text-base flex items-center gap-2">
            <Sparkles className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            Stil Stüdyosu — Butik Kaydır &amp; Kombinler
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full cursor-pointer" style={{ background: 'var(--surface-2)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar" style={{ borderBottom: '1px solid var(--border)' }}>
          <button
            onClick={() => setTab('swipe')}
            className="px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
            style={{ background: tab === 'swipe' ? 'var(--accent)' : 'var(--surface-2)', color: tab === 'swipe' ? 'var(--accent-ink)' : 'var(--ink)' }}
          >
            <Flame className="w-3.5 h-3.5" /> Butik Kaydır {matches.length > 0 ? `(${matches.length} 💘)` : ''}
          </button>
          <button
            onClick={() => setTab('outfits')}
            className="px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
            style={{ background: tab === 'outfits' ? 'var(--accent)' : 'var(--surface-2)', color: tab === 'outfits' ? 'var(--accent-ink)' : 'var(--ink)' }}
          >
            <Layers className="w-3.5 h-3.5" /> Kombinler ({outfits.length})
          </button>
          <button
            onClick={() => setTab('decode')}
            className="px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
            style={{ background: tab === 'decode' ? 'var(--accent)' : 'var(--surface-2)', color: tab === 'decode' ? 'var(--accent-ink)' : 'var(--ink)' }}
          >
            <Camera className="w-3.5 h-3.5" /> Kombini Çöz
          </button>
          <button
            onClick={() => setTab('drops')}
            className="px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
            style={{ background: tab === 'drops' ? 'var(--accent)' : 'var(--surface-2)', color: tab === 'drops' ? 'var(--accent-ink)' : 'var(--ink)' }}
          >
            <Calendar className="w-3.5 h-3.5" /> Drop Takvimi
          </button>
          <button
            onClick={() => setTab('mall')}
            className="px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
            style={{ background: tab === 'mall' ? 'var(--accent)' : 'var(--surface-2)', color: tab === 'mall' ? 'var(--accent-ink)' : 'var(--ink)' }}
          >
            <MapPin className="w-3.5 h-3.5" /> AVM Modu
          </button>
          {isAdmin && (
            <button
              onClick={() => setTab('partner_taste')}
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
              style={{
                background: tab === 'partner_taste' ? 'rgba(236,72,153,0.28)' : 'var(--surface-2)',
                color: tab === 'partner_taste' ? '#f9a8d4' : 'var(--ink)',
                border: tab === 'partner_taste' ? '1px solid rgba(236,72,153,0.5)' : '1px solid transparent',
              }}
            >
              <Lock className="w-3.5 h-3.5" /> İlayda’nın Zevki
            </button>
          )}
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto overscroll-y-contain flex-1 space-y-4">
          {loading && <div className="text-xs text-center py-10" style={{ color: 'var(--muted)' }}>Yükleniyor...</div>}

          {/* N2: BUTİK KAYDIR */}
          {!loading && tab === 'swipe' && (
            <div className="space-y-4">
              {currentCard ? (
                <div className="max-w-sm mx-auto rounded-3xl overflow-hidden shadow-xl" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                  <div className="relative aspect-[4/5] bg-black/30">
                    <img src={currentCard.image_url} alt={currentCard.title} className="w-full h-full object-cover" />
                    <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                      <span className="px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-black/70 text-white backdrop-blur-md">
                        {currentCard.store_label}
                      </span>
                      {currentCard.partner_liked && (
                        <span className="px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-rose-500 text-white">
                          💘 Partnerin beğendi!
                        </span>
                      )}
                    </div>
                    <div className="absolute bottom-0 inset-x-0 p-4 bg-gradient-to-t from-black/90 via-black/60 to-transparent text-white">
                      <div className="text-sm font-bold leading-snug line-clamp-2">{currentCard.title}</div>
                      <div className="flex items-center justify-between mt-1.5">
                        <span className="font-mono-num text-lg font-extrabold text-emerald-300">
                          {Number(currentCard.price_try).toLocaleString('tr-TR')} ₺
                        </span>
                        <button
                          onClick={() => api.openExternal(currentCard.url)}
                          className="text-[11px] px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 flex items-center gap-1 cursor-pointer"
                        >
                          Ürüne Git <ExternalLink className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="p-3.5 grid grid-cols-3 gap-2.5">
                    <button
                      disabled={voting}
                      onClick={() => handleVote('pass')}
                      className="py-2.5 rounded-2xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                      style={{ background: 'rgba(244,63,94,0.15)', color: '#FDA4AF', border: '1px solid rgba(244,63,94,0.35)' }}
                    >
                      <X className="w-4 h-4" /> Pas
                    </button>
                    <button
                      disabled={voting}
                      onClick={() => handleVote('super')}
                      className="py-2.5 rounded-2xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                      style={{ background: 'rgba(245,158,11,0.18)', color: '#FCD34D', border: '1px solid rgba(245,158,11,0.4)' }}
                      title="Beğen + Galerine takibe al"
                    >
                      <Star className="w-4 h-4" /> Takip Et
                    </button>
                    <button
                      disabled={voting}
                      onClick={() => handleVote('like')}
                      className="py-2.5 rounded-2xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                      style={{ background: 'rgba(16,185,129,0.2)', color: '#6EE7B7', border: '1px solid rgba(16,185,129,0.4)' }}
                    >
                      <Heart className="w-4 h-4" /> Beğen
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-center py-10 space-y-3">
                  <div className="text-xs" style={{ color: 'var(--muted)' }}>Bu destedeki tüm butik ürünlerini gördün!</div>
                  <button
                    onClick={() => loadTab('swipe')}
                    className="px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Yeni Deste Çek
                  </button>
                </div>
              )}

              {taste && taste.like_count > 0 && (
                <div className="p-3 rounded-2xl text-[11px] flex flex-wrap items-center gap-2" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                  <span className="font-bold">🧠 Zevk Profilin ({taste.like_count} beğeni):</span>
                  {(taste.top_stores || []).map((s: string) => (
                    <span key={s} className="px-2 py-0.5 rounded-full" style={{ background: 'var(--bg)' }}>{s}</span>
                  ))}
                  {(taste.top_tags || []).map((t: string) => (
                    <span key={t} className="px-2 py-0.5 rounded-full" style={{ background: 'color-mix(in srgb, var(--accent) 16%, transparent)', color: 'var(--accent)' }}>#{t}</span>
                  ))}
                </div>
              )}

              {matches.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-bold">💘 Ortak Eşleşmeler ({matches.length})</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {matches.map((m) => (
                      <div key={m.id} onClick={() => api.openExternal(m.url)} className="p-2.5 rounded-2xl flex items-center gap-2.5 cursor-pointer" style={{ background: 'var(--surface-2)', border: '1px solid rgba(236,72,153,0.35)' }}>
                        {m.image_url && <img src={m.image_url} alt="" className="w-12 h-12 rounded-xl object-cover shrink-0" />}
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold truncate">{m.title}</div>
                          <div className="text-[11px] font-mono-num" style={{ color: 'var(--accent)' }}>{m.price_try} ₺ · {m.store_host}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* N3: KOMBİN STÜDYOSU */}
          {!loading && tab === 'outfits' && (
            <div className="space-y-5">
              <form onSubmit={handleCreateOutfit} className="p-4 rounded-2xl space-y-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} /> Yeni Kombin Oluştur (Galerindeki ürünlerden seç)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input value={outfitName} onChange={(e) => setOutfitName(e.target.value)} placeholder="Kombin adı (ör. Akşam Yemeği)" className="px-3 py-2 rounded-xl text-xs sm:col-span-2" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }} required />
                  <select value={outfitOccasion} onChange={(e) => setOutfitOccasion(e.target.value)} className="px-3 py-2 rounded-xl text-xs" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
                    <option value="Günlük">Günlük</option>
                    <option value="Date / Akşam">Date / Akşam</option>
                    <option value="Konser / Sahne">Konser / Sahne</option>
                    <option value="Staj / Okul">Staj / Okul</option>
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  {SLOTS.map((sl) => (
                    <div key={sl.id} className="space-y-1">
                      <div className="text-[10.5px] font-semibold" style={{ color: 'var(--muted)' }}>{sl.label}</div>
                      <select
                        value={pickedSlots[sl.id]?.id || ''}
                        onChange={(e) => {
                          const p = products.find((x) => String(x.id) === e.target.value) || null;
                          setPickedSlots((prev) => ({ ...prev, [sl.id]: p }));
                        }}
                        className="w-full px-2 py-1.5 rounded-xl text-[11px]"
                        style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}
                      >
                        <option value="">— Seçme —</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {(p.display_name || p.title).slice(0, 32)} ({p.best_new_try || 0}₺)
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
                <button type="submit" className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer" style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}>
                  🧥 Kombini Kaydet
                </button>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {outfits.length === 0 ? (
                  <div className="col-span-full text-xs text-center py-8" style={{ color: 'var(--muted)' }}>
                    Henüz kombin oluşturmadın. Galerindeki parçalardan ilk kombini yukarıdan kur!
                  </div>
                ) : (
                  outfits.map((o) => (
                    <div key={o.id} className="p-4 rounded-2xl space-y-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold">{o.name}</div>
                          <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                            {o.occasion} · <strong className="font-mono-num" style={{ color: 'var(--accent)' }}>{Number(o.live_total_try).toLocaleString('tr-TR')} ₺</strong>
                            {o.outfit_drop_pct >= 5 && (
                              <span className="ml-1.5 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold text-[10px]">
                                🔥 Kombin -%{o.outfit_drop_pct} düştü!
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          onClick={async () => { await api.deleteOutfit(o.id); await loadTab('outfits'); }}
                          className="text-rose-400 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {(o.items || []).map((it: any) => (
                          <div
                            key={it.id}
                            onClick={() => it.url && api.openExternal(it.url)}
                            className="rounded-xl overflow-hidden cursor-pointer"
                            style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}
                          >
                            <div className="aspect-square bg-black/20">
                              {it.image_url ? <img src={it.image_url} alt="" className="w-full h-full object-cover" /> : null}
                            </div>
                            <div className="p-1.5">
                              <div className="text-[10px] font-semibold truncate">{it.title}</div>
                              <div className="text-[10px] font-mono-num" style={{ color: 'var(--accent)' }}>{it.price_try} ₺</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* N4: KOMBİNİ ÇÖZ (Workers AI Vision) */}
          {!loading && tab === 'decode' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl space-y-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                <div className="text-xs font-bold">📸 Fotoğraftan Kombini Parça Parça Çöz (Workers AI Vision)</div>
                <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                  Instagram / Pinterest / TikTok kombin ekran görüntüsü yükle; AI üst, alt, ayakkabı ve aksesuarları tek tek çıkarıp Trendyol &amp; Akakçe arama linklerini üretsin.
                </div>
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer" style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}>
                  <Camera className="w-4 h-4" />
                  {decoding ? 'AI Çözümlüyor (~5 sn)...' : 'Kombin Fotoğrafı Seç'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={decoding}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setDecoding(true);
                      try {
                        const b64 = await new Promise<string>((res, rej) => {
                          const fr = new FileReader();
                          fr.onload = () => res(String(fr.result || ''));
                          fr.onerror = rej;
                          fr.readAsDataURL(file);
                        });
                        const r = await api.decodeOutfitImage(b64);
                        setDecodePieces(r.pieces || []);
                        onToast(`✓ ${(r.pieces || []).length} parça ayrıştırıldı!`);
                      } catch (err: any) {
                        onToast(String(err?.message || 'Çözümlenemedi'));
                      } finally {
                        setDecoding(false);
                      }
                    }}
                  />
                </label>
              </div>
              {decodePieces.length > 0 && (
                <div className="space-y-2">
                  {decodePieces.map((pc, idx) => (
                    <div key={idx} className="p-3 rounded-2xl flex flex-wrap items-center justify-between gap-2" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                      <div>
                        <div className="text-xs font-bold">{pc.name} {pc.color ? `(${pc.color})` : ''}</div>
                        <div className="text-[10.5px]" style={{ color: 'var(--muted)' }}>Sorgu: {pc.search_query}</div>
                      </div>
                      <div className="flex items-center gap-1.5 text-[10.5px] font-semibold">
                        <button onClick={() => api.openExternal(pc.links.trendyol)} className="px-2.5 py-1 rounded-lg cursor-pointer" style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}>Trendyol ↗</button>
                        <button onClick={() => api.openExternal(pc.links.akakce)} className="px-2.5 py-1 rounded-lg cursor-pointer" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>Akakçe ↗</button>
                        <button onClick={() => api.openExternal(pc.links.google)} className="px-2.5 py-1 rounded-lg cursor-pointer" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>Google ↗</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* N7: DROP TAKVİMİ */}
          {!loading && tab === 'drops' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold">🚀 Drop &amp; Collab Takvimi (Wunder, Lowera, Flaw, Void + Özel Droplar)</div>
                <button
                  disabled={dropsBusy}
                  onClick={async () => {
                    setDropsBusy(true);
                    try {
                      const r = await api.refreshDrops();
                      onToast(`✓ ${r.added} yeni drop tarandı`);
                      await loadTab('drops');
                    } finally {
                      setDropsBusy(false);
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${dropsBusy ? 'animate-spin' : ''}`} /> Dropları Tara
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!dBrand.trim() || !dTitle.trim()) return;
                  await api.addDrop({ brand: dBrand.trim(), title: dTitle.trim(), drop_date: dDate, url: dUrl.trim() });
                  setDBrand(''); setDTitle(''); setDDate(''); setDUrl('');
                  onToast('Drop takvime eklendi ✓');
                  await loadTab('drops');
                }}
                className="grid grid-cols-2 sm:grid-cols-5 gap-2"
              >
                <input value={dBrand} onChange={(e) => setDBrand(e.target.value)} placeholder="Marka (SNKRS TR)" className="px-2.5 py-1.5 rounded-xl text-xs" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }} required />
                <input value={dTitle} onChange={(e) => setDTitle(e.target.value)} placeholder="Ürün / Collab" className="px-2.5 py-1.5 rounded-xl text-xs" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }} required />
                <input value={dDate} onChange={(e) => setDDate(e.target.value)} type="date" className="px-2.5 py-1.5 rounded-xl text-xs" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }} />
                <input value={dUrl} onChange={(e) => setDUrl(e.target.value)} placeholder="Link (opsiyonel)" className="px-2.5 py-1.5 rounded-xl text-xs" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }} />
                <button type="submit" className="px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--accent)' }}>+ Ekle</button>
              </form>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {drops.map((d) => (
                  <div key={d.id} className="p-2.5 rounded-2xl flex items-center gap-2.5" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                    {d.image_url && <img src={d.image_url} alt="" className="w-12 h-12 rounded-xl object-cover shrink-0" />}
                    <div className="min-w-0 flex-1 cursor-pointer" onClick={() => d.url && api.openExternal(d.url)}>
                      <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--accent)' }}>{d.brand} · {d.drop_date || 'Yakında'}</div>
                      <div className="text-xs font-semibold truncate">{d.title}</div>
                      {d.price_try > 0 && <div className="text-[11px] font-mono-num" style={{ color: 'var(--muted)' }}>{d.price_try} ₺</div>}
                    </div>
                    <button onClick={async () => { await api.deleteDrop(d.id); await loadTab('drops'); }} className="text-rose-400 p-1 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* N9: AVM MODU */}
          {!loading && tab === 'mall' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold">🏬 Hangi AVM'desin?</span>
                <select
                  value={selectedMall}
                  onChange={async (e) => {
                    const next = e.target.value;
                    setSelectedMall(next);
                    const r = await api.getMallMode(next);
                    setMallItems(r.items || []);
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                >
                  {mallList.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
                <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
                  {mallItems.length} takip ürünün bu AVM'de denenebilir!
                </span>
              </div>
              {mallItems.length === 0 ? (
                <div className="text-xs text-center py-8" style={{ color: 'var(--muted)' }}>
                  {selectedMall} mağazalarıyla eşleşen alınmamış takip ürünün bulunamadı.
                </div>
              ) : (
                <div className="space-y-2">
                  {mallItems.map((it) => (
                    <div key={it.id} onClick={() => it.url && api.openExternal(it.url)} className="p-3 rounded-2xl flex items-center gap-3 cursor-pointer" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                      {it.image_url && <img src={it.image_url} alt="" className="w-12 h-12 rounded-xl object-cover shrink-0" />}
                      <div className="min-w-0 flex-1">
                        <div className="text-[10.5px] font-bold" style={{ color: 'var(--accent)' }}>{it.brand} · {it.price_try > 0 ? `${it.price_try} ₺` : ''}</div>
                        <div className="text-xs font-semibold truncate">{it.title}</div>
                        <div className="flex flex-wrap gap-2 mt-0.5 text-[10.5px]" style={{ color: 'var(--muted)' }}>
                          {it.size_hint && <span>🏷️ Bedenin: <strong>{it.size_hint}</strong></span>}
                          {it.personal_note && <span>📝 {it.personal_note}</span>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* N5: İLAYDA'NIN ZEVKİ — STRICT ADMIN-ONLY! */}
          {!loading && tab === 'partner_taste' && isAdmin && partnerTaste && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl space-y-2" style={{ background: 'rgba(236,72,153,0.1)', border: '1px solid rgba(236,72,153,0.35)' }}>
                <div className="text-xs font-bold text-pink-300 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" /> Sadece Sana Özel Gizli Hediye &amp; Zevk Panosu ({partnerTaste.partner?.name || 'İlayda'})
                </div>
                <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                  Bu sekme ve API ucu yalnız yönetici hesabına açıktır; İlayda'nın ekranında hiçbir zaman görünmez.
                </div>
                <div className="flex flex-wrap gap-2 pt-1 text-xs font-mono-num">
                  <span className="px-2.5 py-1 rounded-full" style={{ background: 'var(--bg)' }}>
                    Medyan Fiyat: <strong>{partnerTaste.median_price_try} ₺</strong>
                  </span>
                  {partnerTaste.size_profile?.top_size && <span className="px-2.5 py-1 rounded-full" style={{ background: 'var(--bg)' }}>Üst: <strong>{partnerTaste.size_profile.top_size}</strong></span>}
                  {partnerTaste.size_profile?.bottom_size && <span className="px-2.5 py-1 rounded-full" style={{ background: 'var(--bg)' }}>Alt: <strong>{partnerTaste.size_profile.bottom_size}</strong></span>}
                  {partnerTaste.size_profile?.shoe_size && <span className="px-2.5 py-1 rounded-full" style={{ background: 'var(--bg)' }}>Ayakkabı: <strong>{partnerTaste.size_profile.shoe_size}</strong></span>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl space-y-2" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                  <div className="text-xs font-bold">🏷️ En Çok Baktığı Markalar</div>
                  <div className="flex flex-wrap gap-1.5">
                    {(partnerTaste.top_brands || []).map((b: any) => (
                      <span key={b.name} className="px-2.5 py-1 rounded-full text-[11px]" style={{ background: 'var(--bg)' }}>
                        {b.name} ({b.score})
                      </span>
                    ))}
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl space-y-2" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                  <div className="text-xs font-bold">🎨 Stil &amp; Renk İpuçları</div>
                  <div className="flex flex-wrap gap-1.5">
                    {(partnerTaste.top_tags || []).map((t: any) => (
                      <span key={t.tag} className="px-2.5 py-1 rounded-full text-[11px]" style={{ background: 'color-mix(in srgb, var(--accent) 16%, transparent)', color: 'var(--accent)' }}>
                        #{t.tag} ({t.count})
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {(partnerTaste.gift_ideas || []).length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-bold">🎁 Alınmamış İstek Listesi Hediye Adayları</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {partnerTaste.gift_ideas.map((g: any) => (
                      <div key={g.id} onClick={() => g.url && api.openExternal(g.url)} className="p-2.5 rounded-2xl flex items-center gap-2.5 cursor-pointer" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                        {g.image_url && <img src={g.image_url} alt="" className="w-12 h-12 rounded-xl object-cover shrink-0" />}
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold truncate">{g.title}</div>
                          <div className="text-[11px] font-mono-num" style={{ color: 'var(--accent)' }}>
                            {g.price_try} ₺ · {g.store} {g.reserved ? '· 🎁 Ayırdın' : ''}
                          </div>
                          {g.note && <div className="text-[10px] truncate" style={{ color: 'var(--muted)' }}>📝 {g.note}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
