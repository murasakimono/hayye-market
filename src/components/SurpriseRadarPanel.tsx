import { useEffect, useState } from 'react';
import { CalendarHeart, Gift, Plus, Trash2, ExternalLink } from 'lucide-react';
import { api } from '../api';
import type { SurpriseRadarData } from '../types';

interface Props {
  onNotify: (msg: string) => void;
  onOpenProduct?: (id: number) => void;
}

export function SurpriseRadarPanel({ onNotify, onOpenProduct }: Props) {
  const [data, setData] = useState<SurpriseRadarData | null>(null);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [mmdd, setMmdd] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const r = await api.getSurpriseRadar();
      setData(r);
    } catch {}
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async () => {
    const t = title.trim();
    const d = mmdd.trim();
    if (!t || !/^\d{2}-\d{2}$/.test(d)) {
      onNotify('Başlık ve AA-GG formatında tarih gir (ör. 05-22).');
      return;
    }
    setSaving(true);
    try {
      await api.addSpecialDate({ title: t, date_mmdd: d, notify_days_before: 14, note: note.trim() });
      setTitle('');
      setMmdd('');
      setNote('');
      setAdding(false);
      await load();
      onNotify(`Özel gün eklendi: ${t}`);
    } catch (e: any) {
      onNotify(e?.message || 'Eklenemedi.');
    } finally {
      setSaving(false);
    }
  };

  if (!data) return null;

  return (
    <div className="mb-6 p-4 sm:p-5 rounded-3xl glass-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div
            className="w-9 h-9 rounded-2xl flex items-center justify-center"
            style={{ background: 'rgba(244,63,94,0.16)', color: '#FB7185' }}
          >
            <CalendarHeart className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-semibold flex items-center gap-2">
              🤫 Sessiz Sürpriz Radarı
              {data.is_admin && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/20 text-rose-300 border border-rose-400/30">
                  Sadece sen görüyorsun
                </span>
              )}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
              Yaklaşan özel günler &amp; partner istek listesindeki en iyi sürpriz fırsatları
            </div>
          </div>
        </div>
        <button
          onClick={() => setAdding((v) => !v)}
          className="px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
        >
          <Plus className="w-3.5 h-3.5" /> Özel Gün Ekle
        </button>
      </div>

      {adding && (
        <div
          className="p-3 rounded-2xl grid grid-cols-1 sm:grid-cols-4 gap-2"
          style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
        >
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Örn: İlayda Doğum Günü"
            className="px-3 py-2 rounded-xl text-xs bg-transparent focus:outline-none"
            style={{ border: '1px solid var(--border)', color: 'var(--ink)' }}
          />
          <input
            value={mmdd}
            onChange={(e) => setMmdd(e.target.value)}
            placeholder="AA-GG (ör: 05-22)"
            className="px-3 py-2 rounded-xl text-xs font-mono-num bg-transparent focus:outline-none"
            style={{ border: '1px solid var(--border)', color: 'var(--ink)' }}
          />
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Kısa not (opsiyonel)"
            className="px-3 py-2 rounded-xl text-xs bg-transparent focus:outline-none"
            style={{ border: '1px solid var(--border)', color: 'var(--ink)' }}
          />
          <button
            onClick={handleAdd}
            disabled={saving}
            className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            {saving ? 'Kaydediliyor...' : 'Kaydet'}
          </button>
        </div>
      )}

      {/* Special Dates Row */}
      {data.dates.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {data.dates.map((d) => (
            <div
              key={d.id}
              className="p-3 rounded-2xl flex items-center justify-between gap-2"
              style={{
                background: d.is_soon ? 'rgba(244,63,94,0.12)' : 'var(--surface-2)',
                border: `1px solid ${d.is_soon ? 'rgba(244,63,94,0.35)' : 'var(--border)'}`,
              }}
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{d.title}</div>
                <div className="text-[10px] font-mono-num" style={{ color: 'var(--muted)' }}>
                  {d.date_mmdd} {d.note ? `• ${d.note}` : ''}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className="px-2.5 py-1 rounded-full text-[11px] font-mono-num font-bold"
                  style={{
                    background: d.is_soon ? 'rgba(244,63,94,0.22)' : 'var(--bg)',
                    color: d.is_soon ? '#FDA4AF' : 'var(--accent)',
                  }}
                >
                  {d.days_left === 0 ? 'BUGÜN!' : `${d.days_left} gün`}
                </span>
                <button
                  onClick={async () => {
                    await api.deleteSpecialDate(d.id);
                    await load();
                    onNotify('Özel gün silindi.');
                  }}
                  className="p-1 rounded-lg opacity-60 hover:opacity-100 cursor-pointer"
                  title="Sil"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Admin-only Silent Partner Wishlist Picks */}
      {data.is_admin && data.partner_picks.length > 0 && (
        <div className="space-y-2 pt-1">
          <div className="text-[11px] font-semibold flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
            <Gift className="w-3.5 h-3.5 text-rose-400" />
            Partner İstek Listesinden Sürpriz Önerileri (Gizli)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {data.partner_picks.slice(0, 4).map((p) => (
              <div
                key={p.id}
                onClick={() => onOpenProduct?.(p.id)}
                className="p-2.5 rounded-2xl flex items-center gap-2.5 cursor-pointer hover:opacity-90 transition"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
              >
                {p.image_url ? (
                  <img src={p.image_url} alt={p.title} className="w-11 h-11 rounded-xl object-cover shrink-0" />
                ) : (
                  <div className="w-11 h-11 rounded-xl shrink-0 flex items-center justify-center bg-black/20">
                    <Gift className="w-4 h-4 opacity-50" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium truncate">{p.title}</div>
                  <div className="text-[11px] font-mono-num font-bold" style={{ color: 'var(--accent)' }}>
                    {p.best_new_try > 0 ? `${Math.round(p.best_new_try).toLocaleString('tr-TR')} ₺` : '—'}
                  </div>
                  <div className="text-[10px] truncate" style={{ color: 'var(--muted)' }}>
                    {p.reasons.slice(0, 2).join(' • ')}
                  </div>
                </div>
                {p.primary_url && (
                  <a
                    href={p.primary_url}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="p-1.5 rounded-lg opacity-60 hover:opacity-100"
                    title="Mağazada aç"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
