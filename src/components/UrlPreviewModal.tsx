import React, { useEffect, useState } from 'react';
import { Check, ExternalLink, Loader2, ShoppingBag, X } from 'lucide-react';
import { type FolderItem, fmtTry } from '../types';

export interface UrlPreviewData {
  ok: boolean;
  waf_site: boolean;
  url: string;
  store_name: string;
  title: string;
  price_try: number;
  image_url: string;
  note: string;
}

interface Props {
  open: boolean;
  loading: boolean;
  preview: UrlPreviewData | null;
  folders: FolderItem[];
  defaultFolderId: number;
  onCancel: () => void;
  onConfirm: (opts: { folderId: number; wishTag: string; personalNote: string }) => Promise<void>;
}

export const UrlPreviewModal: React.FC<Props> = ({
  open,
  loading,
  preview,
  folders,
  defaultFolderId,
  onCancel,
  onConfirm,
}) => {
  const [folderId, setFolderId] = useState<number>(defaultFolderId || 1);
  const [wishTag, setWishTag] = useState<string>('');
  const [personalNote, setPersonalNote] = useState<string>('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setFolderId(defaultFolderId || folders[0]?.id || 1);
      setWishTag('');
      setPersonalNote('');
    }
  }, [open, defaultFolderId, folders]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-t-3xl sm:rounded-3xl glass-card p-5 space-y-4 safe-bottom"
        style={{ background: 'var(--surface-solid)', border: '1px solid var(--border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="text-sm font-bold flex items-center gap-2">
            <ShoppingBag className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            Bu Ürünü Listene Ekleyeyim mi?
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-full cursor-pointer"
            style={{ background: 'var(--surface-2)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {loading || !preview ? (
          <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs" style={{ color: 'var(--muted)' }}>
            <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'var(--accent)' }} />
            <span>Link önizleniyor (fotoğraf & fiyat okunuyor)...</span>
          </div>
        ) : (
          <div className="space-y-3.5">
            {/* Preview Card */}
            <div className="p-3 rounded-2xl flex gap-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              {preview.image_url ? (
                <img src={preview.image_url} alt="" className="w-20 h-20 rounded-xl object-cover shrink-0" />
              ) : (
                <div
                  className="w-20 h-20 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: 'var(--bg)', color: 'var(--muted)' }}
                >
                  <ShoppingBag className="w-6 h-6 opacity-50" />
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-xs font-bold line-clamp-2">{preview.title}</div>
                <div className="text-[11px] flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
                  <span className="truncate">{preview.store_name}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </div>
                <div className="font-mono-num text-sm font-bold" style={{ color: 'var(--accent)' }}>
                  {preview.price_try > 0 ? fmtTry(preview.price_try) : 'Arka planda çekilecek'}
                </div>
              </div>
            </div>

            <div className="text-[11px] px-3 py-2 rounded-xl" style={{ background: 'var(--bg)', color: 'var(--muted)' }}>
              {preview.note}
            </div>

            {/* Folder Picker */}
            <div className="space-y-1">
              <label className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                Koleksiyon / Klasör
              </label>
              <select
                value={folderId}
                onChange={(e) => setFolderId(Number(e.target.value))}
                className="w-full rounded-xl px-3 py-2 text-xs"
                style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
              >
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Wish Tag */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                Öncelik Etiketi (opsiyonel)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'must', label: '🔥 Çok İstiyorum' },
                  { id: 'gift', label: '🎁 Hediye Fikri' },
                  { id: 'maybe', label: '🤔 Kararsızım' },
                ].map((t) => {
                  const act = wishTag === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setWishTag(act ? '' : t.id)}
                      className="px-3 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer transition"
                      style={{
                        background: act ? 'var(--accent)' : 'var(--surface-2)',
                        color: act ? 'var(--accent-ink)' : 'var(--muted)',
                        border: `1px solid ${act ? 'var(--accent)' : 'var(--border)'}`,
                      }}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Personal Note */}
            <input
              value={personalNote}
              onChange={(e) => setPersonalNote(e.target.value)}
              placeholder="Kısa not (örn. M beden, siyah renk, doğum günü fikri)..."
              className="w-full rounded-xl px-3 py-2 text-xs focus:outline-none"
              style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
            />

            {/* Actions */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={onCancel}
                className="py-2.5 rounded-2xl text-xs font-semibold cursor-pointer"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--muted)' }}
              >
                İptal
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  try {
                    await onConfirm({ folderId, wishTag, personalNote: personalNote.trim() });
                  } finally {
                    setSaving(false);
                  }
                }}
                className="py-2.5 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <Check className="w-4 h-4" />
                {saving ? 'Ekleniyor...' : 'Listeme Ekle'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
