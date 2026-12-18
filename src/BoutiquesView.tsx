import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Plus, Search, Sparkles, Star, Trash2, X, Store, Loader2 } from 'lucide-react';
import { api } from './api';
import type { BoutiqueDropItem, BoutiqueItem } from './types';

interface Props {
  onTrackUrl: (url: string) => Promise<void> | void;
  onToast: (msg: string) => void;
}

const CATEGORIES = [
  'Tümü',
  '⭐ Favorilerim',
  'Streetwear',
  'Alt / Grunge',
  'Giyim / Butik',
  'Aksesuar',
  'Sneaker',
  'Ekipman',
];

function platformColor(platform: string) {
  switch (platform) {
    case 'Shopify':
      return { bg: 'rgba(16,185,129,0.12)', border: 'rgba(16,185,129,0.3)', text: '#34d399' };
    case 'ikas':
      return { bg: 'rgba(139,92,246,0.14)', border: 'rgba(139,92,246,0.34)', text: '#c4b5fd' };
    case 'Ticimax':
      return { bg: 'rgba(56,189,248,0.12)', border: 'rgba(56,189,248,0.3)', text: '#7dd3fc' };
    default:
      return { bg: 'rgba(148,163,184,0.12)', border: 'rgba(148,163,184,0.25)', text: '#cbd5e1' };
  }
}

export const BoutiquesView: React.FC<Props> = ({ onTrackUrl, onToast }) => {
  const [boutiques, setBoutiques] = useState<BoutiqueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('Tümü');
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newCat, setNewCat] = useState('Streetwear');
  const [newNote, setNewNote] = useState('');
  const [adding, setAdding] = useState(false);

  const [editingNoteDomain, setEditingNoteDomain] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const [previewStore, setPreviewStore] = useState<BoutiqueItem | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewItems, setPreviewItems] = useState<BoutiqueDropItem[]>([]);
  const [previewError, setPreviewError] = useState('');
  const [trackingDropUrl, setTrackingDropUrl] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const r = await api.getBoutiques();
      setBoutiques(r.boutiques || []);
    } catch (e: any) {
      onToast(String(e?.message || 'Butikler yüklenemedi'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return boutiques
      .filter((b) => {
        if (category === '⭐ Favorilerim' && !b.is_favorite) return false;
        if (category !== 'Tümü' && category !== '⭐ Favorilerim' && b.category !== category) return false;
        if (q) {
          const hay = `${b.name} ${b.domain} ${b.category} ${b.platform} ${b.note}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => Number(b.is_favorite) - Number(a.is_favorite) || a.name.localeCompare(b.name, 'tr'));
  }, [boutiques, query, category]);

  const handleToggleFav = async (b: BoutiqueItem) => {
    const next = !b.is_favorite;
    setBoutiques((prev) => prev.map((x) => (x.domain === b.domain ? { ...x, is_favorite: next } : x)));
    try {
      await api.saveBoutiquePref({ domain: b.domain, is_favorite: next });
    } catch {
      setBoutiques((prev) => prev.map((x) => (x.domain === b.domain ? { ...x, is_favorite: !next } : x)));
    }
  };

  const handleSaveNote = async (domain: string) => {
    const clean = noteDraft.trim();
    setBoutiques((prev) => prev.map((x) => (x.domain === domain ? { ...x, note: clean } : x)));
    setEditingNoteDomain(null);
    try {
      await api.saveBoutiquePref({ domain, note: clean });
      onToast('Butik notu kaydedildi.');
    } catch {
      onToast('Not kaydedilemedi.');
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUrl.trim()) return;
    setAdding(true);
    try {
      const r = await api.addBoutique({ name: newName.trim(), url: newUrl.trim(), category: newCat, note: newNote.trim() });
      onToast(`Eklendi (${r.platform} algılandı)`);
      setNewName('');
      setNewUrl('');
      setNewNote('');
      setShowAdd(false);
      await load();
    } catch (err: any) {
      onToast(String(err?.message || 'Eklenemedi'));
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (b: BoutiqueItem) => {
    if (!b.id) return;
    try {
      await api.deleteBoutique(b.id);
      setBoutiques((prev) => prev.filter((x) => x.id !== b.id));
      onToast(`${b.name} silindi.`);
    } catch {
      onToast('Silinemedi.');
    }
  };

  const handlePreviewDrops = async (b: BoutiqueItem) => {
    setPreviewStore(b);
    setPreviewItems([]);
    setPreviewError('');
    setPreviewLoading(true);
    try {
      const r = await api.previewBoutiqueDrops(b.url);
      if (r.ok && r.items?.length) {
        setPreviewItems(r.items);
      } else {
        setPreviewError(r.error || 'Son ürünler alınamadı.');
      }
    } catch (err: any) {
      setPreviewError(String(err?.message || 'Önizleme hatası'));
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleTrackDrop = async (url: string) => {
    setTrackingDropUrl(url);
    try {
      await onTrackUrl(url);
    } finally {
      setTrackingDropUrl(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Üst Başlık & Kontroller */}
      <div
        className="card"
        style={{
          padding: 18,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 12,
                background: 'linear-gradient(135deg, rgba(16,185,129,0.2), rgba(139,92,246,0.22))',
                border: '1px solid rgba(16,185,129,0.32)',
                display: 'grid',
                placeItems: 'center',
                color: '#6ee7b7',
              }}
            >
              <Store size={19} />
            </div>
            <div>
              <div style={{ fontSize: 17, fontWeight: 700, letterSpacing: '-0.01em' }}>
                Butikler & Mağazalar Rehberi
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {boutiques.length} mağaza kayıtlı · Shopify & ikas sitelerinde siteye gitmeden son drop'lara bakıp tek tıkla takibe alabilirsin.
              </div>
            </div>
          </div>

          <button
            className="btn-primary"
            style={{ padding: '8px 14px', fontSize: 12.5, display: 'inline-flex', alignItems: 'center', gap: 6 }}
            onClick={() => setShowAdd((v) => !v)}
          >
            <Plus size={14} /> Mağaza Ekle
          </button>
        </div>

        {/* Arama + Kategori Filtreleri */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: '1 1 220px', minWidth: 200 }}>
            <Search size={14} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', opacity: 0.55 }} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Butik, domain veya altyapı ara (ör. weswear, ikas, shopify)..."
              style={{ width: '100%', paddingLeft: 32, height: 36, fontSize: 12.5 }}
            />
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {CATEGORIES.map((c) => {
              const active = category === c;
              return (
                <button
                  key={c}
                  onClick={() => setCategory(c)}
                  style={{
                    padding: '6px 11px',
                    borderRadius: 999,
                    fontSize: 11.5,
                    fontWeight: active ? 700 : 500,
                    background: active ? 'var(--accent)' : 'rgba(255,255,255,0.04)',
                    color: active ? '#04120c' : 'var(--text-muted)',
                    border: active ? '1px solid transparent' : '1px solid var(--border)',
                    cursor: 'pointer',
                  }}
                >
                  {c}
                </button>
              );
            })}
          </div>
        </div>

        {/* Yeni Mağaza Ekleme Formu */}
        {showAdd && (
          <form
            onSubmit={handleAdd}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
              gap: 8,
              padding: 12,
              borderRadius: 12,
              background: 'rgba(255,255,255,0.025)',
              border: '1px solid var(--border)',
            }}
          >
            <input
              type="text"
              placeholder="Mağaza adı (opsiyonel)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              style={{ height: 36, fontSize: 12.5 }}
            />
            <input
              type="text"
              placeholder="Site linki (ör. weswearshop.com)"
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              required
              style={{ height: 36, fontSize: 12.5 }}
            />
            <select value={newCat} onChange={(e) => setNewCat(e.target.value)} style={{ height: 36, fontSize: 12.5 }}>
              {CATEGORIES.filter((c) => c !== 'Tümü' && c !== '⭐ Favorilerim').map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Kısa not (ör. kalıbı bol)"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              style={{ height: 36, fontSize: 12.5 }}
            />
            <button type="submit" className="btn-primary" disabled={adding} style={{ height: 36, fontSize: 12.5 }}>
              {adding ? 'Ekleniyor...' : 'Kaydet'}
            </button>
          </form>
        )}
      </div>

      {/* Canlı Drop Önizleme Paneli */}
      {previewStore && (
        <div
          className="card"
          style={{
            padding: 16,
            border: '1px solid rgba(16,185,129,0.35)',
            background: 'linear-gradient(180deg, rgba(16,185,129,0.06), rgba(15,23,42,0.5))',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={16} color="#34d399" />
              <strong style={{ fontSize: 14 }}>{previewStore.name} — Son Ürünler / Drop Önizleme</strong>
            </div>
            <button
              onClick={() => setPreviewStore(null)}
              style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
            >
              <X size={16} />
            </button>
          </div>

          {previewLoading && (
            <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
              <Loader2 size={18} className="spin" style={{ display: 'inline', marginRight: 6 }} />
              {previewStore.name} ürünleri çekiliyor...
            </div>
          )}

          {!previewLoading && previewError && (
            <div style={{ padding: 12, fontSize: 12.5, color: '#fbbf24', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <span>{previewError}</span>
              <button className="btn-secondary" style={{ fontSize: 11.5, padding: '5px 10px' }} onClick={() => api.openExternal(previewStore.url)}>
                Siteyi Aç
              </button>
            </div>
          )}

          {!previewLoading && previewItems.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 10 }}>
              {previewItems.map((it) => (
                <div
                  key={it.url}
                  style={{
                    borderRadius: 12,
                    overflow: 'hidden',
                    border: '1px solid var(--border)',
                    background: 'rgba(15,23,42,0.55)',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <div style={{ height: 150, background: '#0b101b', position: 'relative' }}>
                    {it.image_url ? (
                      <img src={it.image_url} alt={it.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', color: 'var(--text-muted)', fontSize: 11 }}>
                        Görsel yok
                      </div>
                    )}
                    {!it.in_stock && (
                      <span
                        style={{
                          position: 'absolute',
                          top: 6,
                          right: 6,
                          fontSize: 10,
                          fontWeight: 700,
                          padding: '2px 7px',
                          borderRadius: 999,
                          background: 'rgba(239,68,68,0.88)',
                          color: '#fff',
                        }}
                      >
                        Tükendi
                      </span>
                    )}
                  </div>
                  <div style={{ padding: 9, display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.3, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {it.title}
                    </div>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: '#34d399', marginTop: 'auto' }}>
                      {it.price_try > 0 ? `${Math.round(it.price_try).toLocaleString('tr-TR')} ₺` : 'Fiyat sitede'}
                    </div>
                    <div style={{ display: 'flex', gap: 5 }}>
                      <button
                        className="btn-primary"
                        disabled={trackingDropUrl === it.url}
                        onClick={() => handleTrackDrop(it.url)}
                        style={{ flex: 1, padding: '5px 8px', fontSize: 11 }}
                      >
                        {trackingDropUrl === it.url ? '...' : '+ Takibe Al'}
                      </button>
                      <button
                        className="btn-secondary"
                        onClick={() => api.openExternal(it.url)}
                        style={{ padding: '5px 8px', fontSize: 11 }}
                        title="Mağazada aç"
                      >
                        <ExternalLink size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Mağaza Kartları Gridi */}
      {loading ? (
        <div style={{ padding: 36, textAlign: 'center', color: 'var(--text-muted)' }}>Mağazalar yükleniyor...</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(235px, 1fr))', gap: 11 }}>
          {filtered.map((b) => {
            const pc = platformColor(b.platform);
            const canPreview = b.platform === 'Shopify' || b.platform === 'ikas';
            const cleanHost = b.domain.split('/')[0];
            return (
              <div
                key={b.domain}
                className="card"
                style={{
                  padding: 13,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 9,
                  border: b.is_favorite ? '1px solid rgba(250,204,21,0.38)' : '1px solid var(--border)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 10,
                      background: 'rgba(255,255,255,0.06)',
                      border: '1px solid var(--border)',
                      display: 'grid',
                      placeItems: 'center',
                      overflow: 'hidden',
                      flexShrink: 0,
                    }}
                  >
                    <img
                      src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(cleanHost)}&sz=128`}
                      alt={b.name}
                      style={{ width: 24, height: 24, objectFit: 'contain', borderRadius: 4 }}
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {b.name}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {b.domain}
                    </div>
                  </div>
                  <button
                    onClick={() => handleToggleFav(b)}
                    title={b.is_favorite ? 'Favorilerden çıkar' : 'Favoriye ekle'}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      color: b.is_favorite ? '#facc15' : 'var(--text-muted)',
                      padding: 4,
                    }}
                  >
                    <Star size={15} fill={b.is_favorite ? '#facc15' : 'none'} />
                  </button>
                </div>

                {/* Rozetler */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
                  <span
                    style={{
                      fontSize: 10.5,
                      padding: '2px 7px',
                      borderRadius: 999,
                      background: 'rgba(255,255,255,0.05)',
                      color: 'var(--text-muted)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    {b.category}
                  </span>
                  <span
                    style={{
                      fontSize: 10.5,
                      fontWeight: 600,
                      padding: '2px 7px',
                      borderRadius: 999,
                      background: pc.bg,
                      color: pc.text,
                      border: `1px solid ${pc.border}`,
                    }}
                  >
                    {b.platform}{b.platform === 'Shopify' || b.platform === 'ikas' || b.platform === 'Ticimax' ? ' ✓' : ''}
                  </span>
                </div>

                {/* Kişisel Not */}
                {editingNoteDomain === b.domain ? (
                  <div style={{ display: 'flex', gap: 4 }}>
                    <input
                      type="text"
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="Notun (ör. kalıbı bol)..."
                      style={{ flex: 1, height: 28, fontSize: 11.5, padding: '0 8px' }}
                      onKeyDown={(e) => e.key === 'Enter' && handleSaveNote(b.domain)}
                      autoFocus
                    />
                    <button className="btn-primary" style={{ padding: '0 8px', height: 28, fontSize: 11 }} onClick={() => handleSaveNote(b.domain)}>
                      ✓
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      setEditingNoteDomain(b.domain);
                      setNoteDraft(b.note || '');
                    }}
                    style={{
                      textAlign: 'left',
                      background: 'transparent',
                      border: 'none',
                      padding: 0,
                      fontSize: 11.5,
                      color: b.note ? '#e2e8f0' : 'var(--text-muted)',
                      opacity: b.note ? 0.92 : 0.6,
                      cursor: 'pointer',
                    }}
                  >
                    {b.note ? `📝 ${b.note}` : '+ Kısa not ekle'}
                  </button>
                )}

                {/* Aksiyonlar */}
                <div style={{ display: 'flex', gap: 6, marginTop: 'auto', paddingTop: 4 }}>
                  <button
                    className="btn-secondary"
                    style={{ flex: 1, padding: '6px 9px', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
                    onClick={() => api.openExternal(b.url)}
                  >
                    <ExternalLink size={12} /> Mağazaya Git
                  </button>
                  {canPreview && (
                    <button
                      className="btn-primary"
                      style={{ padding: '6px 9px', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      onClick={() => handlePreviewDrops(b)}
                      title="Son eklenen ürünleri siteye gitmeden gör"
                    >
                      <Sparkles size={12} /> Drop
                    </button>
                  )}
                  {b.is_custom && b.id && (
                    <button
                      className="btn-secondary"
                      style={{ padding: '6px 8px', color: '#f87171' }}
                      onClick={() => handleDelete(b)}
                      title="Özel mağazayı sil"
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
