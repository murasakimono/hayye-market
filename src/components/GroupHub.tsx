import React, { useEffect, useState } from 'react';
import { Copy, ExternalLink, Gift, HelpCircle, Plus, Share2, Trash2, Users } from 'lucide-react';
import { api } from '../api';
import { type FolderItem, fmtTry } from '../types';

interface Props {
  folders: FolderItem[];
  onToast: (msg: string) => void;
  onProductAdded: () => void;
}

export const GroupHub: React.FC<Props> = ({ folders, onToast, onProductAdded }) => {
  const [deals, setDeals] = useState<any[]>([]);
  const [polls, setPolls] = useState<any[]>([]);
  const [lists, setLists] = useState<any[]>([]);
  const [wall, setWall] = useState<any[]>([]);
  const [coupons, setCoupons] = useState<any[]>([]);
  const [couponFilter, setCouponFilter] = useState('Tümü');
  const [cpnTitle, setCpnTitle] = useState('');
  const [cpnCode, setCpnCode] = useState('');
  const [cpnBank, setCpnBank] = useState('Bankkart (Ziraat)');
  const [cpnDisc, setCpnDisc] = useState('');
  const [cpnExp, setCpnExp] = useState('');
  const [myStatus, setMyStatus] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // New group deal form
  const [dealTitle, setDealTitle] = useState('');
  const [dealPrice, setDealPrice] = useState('');
  const [dealUrl, setDealUrl] = useState('');
  const [dealNote, setDealNote] = useState('');

  // New poll form
  const [pollQ, setPollQ] = useState('');
  const [pollA, setPollA] = useState('');
  const [pollB, setPollB] = useState('');

  // New shared list form
  const [listTitle, setListTitle] = useState('');
  const [listFolderId, setListFolderId] = useState<string>('');

  const load = () => {
    api.getGroupDeals().then(setDeals).catch(() => {});
    api.getGroupPolls().then(setPolls).catch(() => {});
    api.getSharedLists().then(setLists).catch(() => {});
    api.getProfileWall().then(setWall).catch(() => {});
    api.getCoupons().then(setCoupons).catch(() => {});
  };

  const handleAvatarUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        const size = 128;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const min = Math.min(img.width, img.height);
        const sx = (img.width - min) / 2;
        const sy = (img.height - min) / 2;
        ctx.drawImage(img, sx, sy, min, min, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        setSavingProfile(true);
        try {
          await api.updateProfile({ avatar_data: dataUrl });
          onToast('Profil fotoğrafın güncellendi!');
          load();
        } finally {
          setSavingProfile(false);
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-6">
      {/* 0. Grup Durum Duvarı & Profil Ayarı (Avatar + Durum Balonu) */}
      <div className="rounded-3xl glass-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-sm font-bold flex items-center gap-2">
              💬 Grup Durum Duvarı & Profilin
            </div>
            <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
              Kısa durum balonu bırak, profil fotoğrafını (PP) ayarla.
            </div>
          </div>
          <label
            className="px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
          >
            {savingProfile ? 'Yükleniyor...' : '📷 Profil Fotoğrafı (PP) Seç'}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleAvatarUpload(f);
              }}
            />
          </label>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSavingProfile(true);
            try {
              await api.updateProfile({ status_text: myStatus.trim() });
              setMyStatus('');
              onToast('Durum balonun güncellendi!');
              load();
            } finally {
              setSavingProfile(false);
            }
          }}
          className="flex gap-2"
        >
          <input
            value={myStatus}
            onChange={(e) => setMyStatus(e.target.value)}
            placeholder="Kısa durum yaz (örn. Kadıköy’de kahvedeyim, İndirim arıyorum, Nöbetteyim)..."
            maxLength={80}
            className="flex-1 px-3.5 py-2 rounded-full text-xs focus:outline-none"
            style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
          />
          <button
            type="submit"
            disabled={savingProfile}
            className="px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            Paylaş
          </button>
        </form>

        {wall.length > 0 && (
          <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {wall.map((u: any) => (
              <div
                key={u.id}
                className="shrink-0 w-44 p-3 rounded-2xl space-y-1.5"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
              >
                <div className="flex items-center gap-2">
                  {u.avatar_data ? (
                    <img src={u.avatar_data} alt="" className="w-8 h-8 rounded-full object-cover shrink-0 border border-white/15" />
                  ) : (
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                      style={{ background: 'color-mix(in srgb, var(--accent) 22%, transparent)', color: 'var(--accent)' }}
                    >
                      {String(u.display_name || '?')[0].toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{u.display_name}</div>
                    <div className="text-[10px] truncate" style={{ color: 'var(--muted)' }}>
                      @{u.username}
                    </div>
                  </div>
                </div>
                <div className="text-[11px] leading-snug" style={{ color: u.status_text ? 'var(--ink)' : 'var(--muted)' }}>
                  {u.status_text ? `“${u.status_text}”` : 'Henüz durum yok'}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 1. Paylaşılabilir Sürprizli İstek Listesi */}
      <div className="rounded-3xl glass-card p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Gift className="w-4 h-4 text-rose-400" />
          Paylaşılabilir Sürprizli İstek Listesi Linki
        </div>
        <p className="text-xs" style={{ color: 'var(--muted)' }}>
          Seçtiğin bir koleksiyonu (veya tüm listeni) linke çevirip arkadaşlarına at. Biri “🎁 Ben Alıyorum” dediğinde diğerleri çift hediye almaz, senin sürprizin bozulmaz.
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const r = await api.createSharedList(
                listTitle.trim() || 'İstek Listem',
                listFolderId ? Number(listFolderId) : null
              );
              setListTitle('');
              navigator.clipboard?.writeText(r.url).catch(() => {});
              onToast(`Link oluşturuldu ve kopyalandı: ${r.url}`);
              load();
            } catch (err) {
              onToast(String(err));
            }
          }}
          className="flex flex-wrap gap-2"
        >
          <input
            value={listTitle}
            onChange={(e) => setListTitle(e.target.value)}
            placeholder="Liste adı (örn. Doğum Günü İsteklerim)"
            className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl text-base sm:text-xs focus:outline-none"
            style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
          />
          <select
            value={listFolderId}
            onChange={(e) => setListFolderId(e.target.value)}
            className="px-3 py-2 rounded-xl text-base sm:text-xs focus:outline-none"
            style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
          >
            <option value="">Tüm Ürünlerim</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer flex items-center gap-1"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            <Share2 className="w-3.5 h-3.5" /> Link Oluştur
          </button>
        </form>
        {lists.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {lists.map((l) => {
              const full = `https://hayyemarket.com/liste/${l.code}`;
              return (
                <div
                  key={l.code}
                  className="px-3 py-1.5 rounded-full text-xs flex items-center gap-2"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                >
                  <span className="font-medium">{l.title}</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(full).catch(() => {});
                      onToast(`Kopyalandı: ${full}`);
                    }}
                    className="text-[11px] flex items-center gap-1 cursor-pointer"
                    style={{ color: 'var(--accent)' }}
                  >
                    <Copy className="w-3 h-3" /> Kopyala
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.deleteSharedList(l.code);
                      load();
                    }}
                    className="opacity-60 hover:opacity-100 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 2. Gruba Pasla */}
        <div className="lg:col-span-7 rounded-3xl glass-card p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Users className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            Gruba Pasla (Arkadaş Fırsat Akışı)
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (dealTitle.trim().length < 2) return;
              try {
                await api.postGroupDeal({
                  title: dealTitle.trim(),
                  price_try: Number(dealPrice || 0),
                  url: dealUrl.trim(),
                  note: dealNote.trim(),
                });
                setDealTitle(''); setDealPrice(''); setDealUrl(''); setDealNote('');
                onToast('Fırsat gruba paslandı!');
                load();
              } catch (err) {
                onToast(String(err));
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-2"
          >
            <input
              value={dealTitle}
              onChange={(e) => setDealTitle(e.target.value)}
              placeholder="Ürün adı (örn. Samsung 990 Pro 2TB)"
              className="px-3 py-2 rounded-xl text-base sm:text-xs focus:outline-none"
              style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
            />
            <input
              type="number"
              value={dealPrice}
              onChange={(e) => setDealPrice(e.target.value)}
              placeholder="Fiyat (₺)"
              className="px-3 py-2 rounded-xl text-base sm:text-xs font-mono-num focus:outline-none"
              style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
            />
            <input
              value={dealUrl}
              onChange={(e) => setDealUrl(e.target.value)}
              placeholder="Ürün linki (https://...)"
              className="px-3 py-2 rounded-xl text-base sm:text-xs focus:outline-none"
              style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
            />
            <div className="flex gap-2">
              <input
                value={dealNote}
                onChange={(e) => setDealNote(e.target.value)}
                placeholder="Kısa not..."
                className="flex-1 px-3 py-2 rounded-xl text-base sm:text-xs focus:outline-none"
                style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer shrink-0"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                Pasla
              </button>
            </div>
          </form>

          <div className="space-y-2">
            {deals.length === 0 ? (
              <div className="text-xs py-6 text-center" style={{ color: 'var(--muted)' }}>
                Henüz gruba paslanan fırsat yok. İlk iyi fırsatı sen paylaş!
              </div>
            ) : (
              deals.map((d) => (
                <div key={d.id} className="p-3.5 rounded-2xl flex items-center justify-between gap-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{d.title}</div>
                    <div className="text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>
                      🔥 {d.author_name} önerdi {d.note ? `• “${d.note}”` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {d.price_try > 0 && (
                      <span className="font-mono-num text-xs font-bold" style={{ color: 'var(--accent)' }}>
                        {fmtTry(d.price_try)}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        await api.voteGroupDeal(d.id);
                        load();
                      }}
                      title="Aylık En İyi Av Yarışması için oyla"
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer flex items-center gap-1"
                      style={{
                        background: d.voted_by_me ? 'rgba(245,158,11,0.28)' : 'var(--bg)',
                        color: d.voted_by_me ? '#FCD34D' : 'var(--muted)',
                        border: `1px solid ${d.voted_by_me ? '#F59E0B' : 'var(--border)'}`,
                      }}
                    >
                      🔥 {d.votes_count || 0}
                    </button>
                    {d.url && (
                      <button
                        type="button"
                        onClick={() => api.openExternal(d.url)}
                        className="p-1.5 rounded-lg cursor-pointer"
                        style={{ background: 'var(--bg)' }}
                        title="Mağazaya Git"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        await api.trackFromCandidate(1, {
                          title: d.title,
                          price_try: d.price_try || 0,
                          store_name: d.store_name || `${d.author_name} Önerisi`,
                          url: d.url || '',
                          image_url: d.image_url || '',
                          source: 'group_deal',
                          offer_count: 1,
                        });
                        onProductAdded();
                        onToast('Kendi listene eklendi!');
                      }}
                      className="px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer flex items-center gap-1"
                      style={{ background: 'color-mix(in srgb, var(--accent) 18%, transparent)', color: 'var(--accent)' }}
                    >
                      <Plus className="w-3 h-3" /> Listeme
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* 3. Gruba Sor (A mı B mi Anketi) */}
        <div className="lg:col-span-5 rounded-3xl glass-card p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <HelpCircle className="w-4 h-4 text-blue-400" />
            Gruba Sor (A mı B mi?)
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!pollQ.trim() || !pollA.trim() || !pollB.trim()) return;
              try {
                await api.createGroupPoll({ question: pollQ.trim(), option_a: pollA.trim(), option_b: pollB.trim() });
                setPollQ(''); setPollA(''); setPollB('');
                onToast('Anket gruba açıldı!');
                load();
              } catch (err) {
                onToast(String(err));
              }
            }}
            className="space-y-2"
          >
            <input
              value={pollQ}
              onChange={(e) => setPollQ(e.target.value)}
              placeholder="Soru (örn. Hangi rengi alayım?)"
              className="w-full px-3 py-2 rounded-xl text-base sm:text-xs focus:outline-none"
              style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={pollA}
                onChange={(e) => setPollA(e.target.value)}
                placeholder="Seçenek A"
                className="px-3 py-2 rounded-xl text-base sm:text-xs focus:outline-none"
                style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
              />
              <input
                value={pollB}
                onChange={(e) => setPollB(e.target.value)}
                placeholder="Seçenek B"
                className="px-3 py-2 rounded-xl text-base sm:text-xs focus:outline-none"
                style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
              />
            </div>
            <button
              type="submit"
              className="w-full py-2 rounded-xl text-xs font-bold cursor-pointer"
              style={{ background: 'var(--accent-2)', color: '#fff' }}
            >
              Anket Aç
            </button>
          </form>

          <div className="space-y-2.5">
            {polls.map((p) => {
              const total = (p.count_a || 0) + (p.count_b || 0);
              const pctA = total ? Math.round((p.count_a / total) * 100) : 0;
              const pctB = total ? 100 - pctA : 0;
              return (
                <div key={p.id} className="p-3.5 rounded-2xl space-y-2" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                  <div className="text-xs font-semibold">{p.question}</div>
                  <div className="text-[10px]" style={{ color: 'var(--muted)' }}>
                    {p.author_name} sordu • {total} oy
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={async () => { await api.voteGroupPoll(p.id, 'A'); load(); }}
                      className="p-2 rounded-xl text-xs font-semibold cursor-pointer text-left"
                      style={{
                        background: p.my_choice === 'A' ? 'color-mix(in srgb, var(--accent) 22%, transparent)' : 'var(--bg)',
                        border: `1px solid ${p.my_choice === 'A' ? 'var(--accent)' : 'var(--border)'}`,
                      }}
                    >
                      <div className="truncate">A: {p.option_a}</div>
                      <div className="text-[10px] font-mono-num mt-0.5" style={{ color: 'var(--accent)' }}>%{pctA} ({p.count_a})</div>
                    </button>
                    <button
                      type="button"
                      onClick={async () => { await api.voteGroupPoll(p.id, 'B'); load(); }}
                      className="p-2 rounded-xl text-xs font-semibold cursor-pointer text-left"
                      style={{
                        background: p.my_choice === 'B' ? 'color-mix(in srgb, var(--accent-2) 22%, transparent)' : 'var(--bg)',
                        border: `1px solid ${p.my_choice === 'B' ? 'var(--accent-2)' : 'var(--border)'}`,
                      }}
                    >
                      <div className="truncate">B: {p.option_b}</div>
                      <div className="text-[10px] font-mono-num mt-0.5" style={{ color: 'var(--accent-2)' }}>%{pctB} ({p.count_b})</div>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4. Grup Kupon & Banka Kampanya Panosu (Bonus, World, Maximum, Paraf, Bankkart vb.) */}
      <div className="rounded-3xl glass-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-sm font-bold">🏷️ Grup Kupon & Banka Kampanya Panosu</div>
            <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
              Bonus, World, Maximum, Paraf (Halkbank), Bankkart (Ziraat), Axess ve site indirim kodlarını tek tıkla kopyala.
            </div>
          </div>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (cpnTitle.trim().length < 3) return;
            await api.addCoupon({
              title: cpnTitle.trim(),
              code: cpnCode.trim(),
              bank_or_site: cpnBank,
              discount_text: cpnDisc.trim(),
              expires_at: cpnExp,
            });
            setCpnTitle('');
            setCpnCode('');
            setCpnDisc('');
            setCpnExp('');
            onToast('Kupon/kampanya panoya eklendi!');
            load();
          }}
          className="grid grid-cols-1 sm:grid-cols-6 gap-2"
        >
          <select
            value={cpnBank}
            onChange={(e) => setCpnBank(e.target.value)}
            className="rounded-xl px-3 py-2 text-xs"
            style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
          >
            {[
              'Bankkart (Ziraat)',
              'Paraf (Halkbank)',
              'Bonus',
              'World',
              'Maximum',
              'Axess',
              'Trendyol',
              'Hepsiburada',
              'Amazon',
              'Yemeksepeti',
              'Genel',
            ].map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
          <input
            value={cpnTitle}
            onChange={(e) => setCpnTitle(e.target.value)}
            placeholder="Kampanya / Kupon başlığı"
            className="sm:col-span-2 rounded-xl px-3 py-2 text-xs"
            style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
          />
          <input
            value={cpnCode}
            onChange={(e) => setCpnCode(e.target.value.toUpperCase())}
            placeholder="KOD (opsiyonel)"
            className="rounded-xl px-3 py-2 text-xs font-mono-num"
            style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
          />
          <input
            type="date"
            value={cpnExp}
            onChange={(e) => setCpnExp(e.target.value)}
            className="rounded-xl px-3 py-2 text-xs"
            style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            + Ekle
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5">
          {['Tümü', 'Bankkart (Ziraat)', 'Paraf (Halkbank)', 'Bonus', 'World', 'Maximum', 'Trendyol', 'Hepsiburada', 'Amazon'].map(
            (f) => (
              <button
                key={f}
                type="button"
                onClick={() => setCouponFilter(f)}
                className="px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer"
                style={{
                  background: couponFilter === f ? 'var(--ink)' : 'var(--surface-2)',
                  color: couponFilter === f ? 'var(--bg)' : 'var(--muted)',
                }}
              >
                {f}
              </button>
            )
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {coupons
            .filter((c) => couponFilter === 'Tümü' || c.bank_or_site === couponFilter)
            .map((c) => (
              <div
                key={c.id}
                className="p-3.5 rounded-2xl flex flex-col justify-between gap-2"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300">
                      {c.bank_or_site}
                    </span>
                    {c.expires_at && (
                      <span className="text-[10px]" style={{ color: 'var(--muted)' }}>
                        Son: {c.expires_at}
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-bold">{c.title}</div>
                  {c.discount_text && (
                    <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                      {c.discount_text}
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  {c.code ? (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(c.code);
                        onToast(`Kod kopyalandı: ${c.code}`);
                      }}
                      className="px-3 py-1 rounded-lg font-mono-num text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      style={{ background: 'var(--bg)', border: '1px dashed var(--accent)', color: 'var(--accent)' }}
                    >
                      {c.code} <Copy className="w-3 h-3" />
                    </button>
                  ) : c.url ? (
                    <button
                      type="button"
                      onClick={() => api.openExternal(c.url)}
                      className="px-3 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      style={{ background: 'var(--ink)', color: 'var(--bg)' }}
                    >
                      Kampanyaya Git <ExternalLink className="w-3 h-3" />
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      await api.deleteCoupon(c.id);
                      load();
                    }}
                    className="p-1 rounded-lg opacity-60 hover:opacity-100 text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
};
