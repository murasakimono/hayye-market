import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Armchair,
  ArrowLeft,
  Bath,
  Bed,
  Box,
  Check,
  Coffee,
  DoorOpen,
  Droplets,
  Edit3,
  ExternalLink,
  Flame,
  Flower2,
  Gift,
  Heart,
  HeartPulse,
  Home,
  Lamp,
  LayoutGrid,
  Link2,
  List,
  Package,
  Plug,
  Plus,
  RefreshCw,
  Scale,
  Search,
  Shirt,
  Snowflake,
  Sofa,
  Sparkles,
  Trash2,
  Tv,
  Utensils,
  Wrench,
  X,
} from 'lucide-react';
import { api } from '../api';
import { Sparkline } from './Sparkline';
import {
  type AuthUser,
  type CeyizCandidate,
  type CeyizItem,
  type CeyizPriority,
  type CeyizRoom,
  type CeyizSummary,
  type PricePoint,
  type ProductDetail,
  fmtTry,
} from '../types';

interface CeyizHubProps {
  currentUser: AuthUser;
  galleryProducts: ProductDetail[];
  onNotify: (msg: string) => void;
  onRefreshGallery: () => void;
}

const ROOM_ICONS: Array<{ key: string; label: string; Icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'utensils', label: 'Mutfak', Icon: Utensils },
  { key: 'sofa', label: 'Oturma', Icon: Sofa },
  { key: 'armchair', label: 'Salon', Icon: Armchair },
  { key: 'bed', label: 'Yatak', Icon: Bed },
  { key: 'bath', label: 'Banyo', Icon: Bath },
  { key: 'droplets', label: 'Tuvalet', Icon: Droplets },
  { key: 'door-open', label: 'Antre', Icon: DoorOpen },
  { key: 'home', label: 'Oda', Icon: Home },
  { key: 'wrench', label: 'Tamir', Icon: Wrench },
];

function getRoomIcon(key: string) {
  return ROOM_ICONS.find((r) => r.key === key)?.Icon || Home;
}

const PRIORITY_META: Record<CeyizPriority, { label: string; color: string; bg: string }> = {
  critical: { label: 'Çok Önemli', color: '#F43F5E', bg: 'rgba(244,63,94,0.14)' },
  important: { label: 'Önemli', color: '#F59E0B', bg: 'rgba(245,158,11,0.14)' },
  optional: { label: 'Keyfi', color: '#38BDF8', bg: 'rgba(56,189,248,0.14)' },
};

function stockBadge(c: CeyizCandidate) {
  if (c.stock_status === 'out_of_stock') {
    return { text: 'Tükendi', color: '#F43F5E', bg: 'rgba(244,63,94,0.14)' };
  }
  if (c.stock_status === 'low_stock') {
    return { text: c.stock_note || 'Son ürünler', color: '#F59E0B', bg: 'rgba(245,158,11,0.14)' };
  }
  if (c.scrape_status === 'waiting_brave') {
    return { text: 'Brave bekliyor', color: '#A78BFA', bg: 'rgba(167,139,250,0.14)' };
  }
  if (c.scrape_status === 'waiting_pc') {
    return { text: 'PC bekliyor', color: '#60A5FA', bg: 'rgba(96,165,250,0.14)' };
  }
  return null;
}

function formatQty(raw: string): string {
  return String(raw || '1').replace(/^(\d+)\.0+$/, '$1').trim();
}

function getItemVisual(
  title: string,
  subCategory: string
): { Icon: React.ComponentType<{ className?: string }>; tint: string; fg: string } {
  const s = `${title} ${subCategory}`.toLowerCase();
  if (/çay|kahve|espresso|semaver|cezve|kupa|mug|fincan|termos/.test(s)) {
    return { Icon: Coffee, tint: 'rgba(217,119,6,0.16)', fg: '#D97706' };
  }
  if (/buzdolab|donduruc|klima|vantilatör|buz kalıb/.test(s)) {
    return { Icon: Snowflake, tint: 'rgba(56,189,248,0.16)', fg: '#38BDF8' };
  }
  if (/fırın|ocak|tost|airfryer|mikrodalga|waffle|tencere|tava|düdüklü|sahan|nihale|borcam|kek|davlumbaz/.test(s)) {
    return { Icon: Flame, tint: 'rgba(244,63,94,0.15)', fg: '#F43F5E' };
  }
  if (/bulaşık|su arıt|çamaşır|kurutma|kettle|su ısıt|sürahi|bardak|sabun|duş|havlu|paspas|klozet|tuvalet|banyo/.test(s)) {
    return { Icon: Droplets, tint: 'rgba(14,165,233,0.16)', fg: '#0EA5E9' };
  }
  if (/televizyon|smart tv|soundbar|ses sistemi|projeksiyon|modem|wi-fi|priz|kablo|şarj/.test(s)) {
    return { Icon: Tv, tint: 'rgba(139,92,246,0.16)', fg: '#8B5CF6' };
  }
  if (/avize|lambader|abajur|lamba|aydınlat|ampul|fener|led|mum/.test(s)) {
    return { Icon: Lamp, tint: 'rgba(245,158,11,0.16)', fg: '#F59E0B' };
  }
  if (/koltuk|kanepe|çekyat|berjer|puf|sehpa|masa|sandalye|konsol|vitrin|tv ünitesi|kitaplık/.test(s)) {
    return { Icon: Sofa, tint: 'rgba(20,184,166,0.15)', fg: '#14B8A6' };
  }
  if (/yatak|baza|yorgan|yastık|nevresim|çarşaf|pike|alez|battaniye|komodin|gardırop|şifonyer/.test(s)) {
    return { Icon: Bed, tint: 'rgba(168,85,247,0.15)', fg: '#A855F7' };
  }
  if (/yemek|tabak|çatal|kaşık|bıçak|kahvaltı|salata|sosluk|pasta|tepsi|rende|süzgeç|mikser|blender|sıkacak|mutfak|sofra/.test(s)) {
    return { Icon: Utensils, tint: 'rgba(234,88,12,0.14)', fg: '#EA580C' };
  }
  if (/saksı|bitki|çiçek|vazo|dekor|koku|difüzör|tablo|ayna|saat/.test(s)) {
    return { Icon: Flower2, tint: 'rgba(236,72,153,0.15)', fg: '#EC4899' };
  }
  if (/süpürge|mop|vileda|temizlik|bez|kova|eldiven|utu|ütü|deterjan|tüy/.test(s)) {
    return { Icon: Sparkles, tint: 'rgba(16,185,129,0.15)', fg: '#10B981' };
  }
  if (/matkap|alet|tamir|çekiç|tornavida|merdiven|metre|bant|vida|dübel|maket/.test(s)) {
    return { Icon: Wrench, tint: 'rgba(100,116,139,0.18)', fg: '#94A3B8' };
  }
  if (/tartı/.test(s)) {
    return { Icon: Scale, tint: 'rgba(6,182,212,0.15)', fg: '#06B6D4' };
  }
  if (/ilk yardım|deprem|acil/.test(s)) {
    return { Icon: HeartPulse, tint: 'rgba(239,68,68,0.16)', fg: '#EF4444' };
  }
  if (/askı|elbise|bornoz|perde|halı|yolluk|kırlent|şal|örtü|önlük|terlik|dikiş/.test(s)) {
    return { Icon: Shirt, tint: 'rgba(217,70,239,0.14)', fg: '#D946EF' };
  }
  if (/pil|elektrik/.test(s)) {
    return { Icon: Plug, tint: 'rgba(234,179,8,0.15)', fg: '#EAB308' };
  }
  if (/saklama|kavanoz|baharat|kutu|hurç|düzenleyici|organizer|sepet|çöp|ekmek|valiz|kaşıklık/.test(s)) {
    return { Icon: Box, tint: 'rgba(120,113,108,0.16)', fg: '#A8A29E' };
  }
  return { Icon: Home, tint: 'rgba(99,102,241,0.14)', fg: '#818CF8' };
}

function bestCandidateCover(item: CeyizItem): string {
  const withImg = item.candidates.filter((c) => c.image_url);
  if (withImg.length === 0) return '';
  const mutual = withImg.find((c) => c.is_mutual);
  if (mutual) return mutual.image_url;
  const liked = withImg.find((c) => c.like_metehan || c.like_ilayda);
  if (liked) return liked.image_url;
  return withImg[0].image_url;
}

function bestCandidatePreview(item: CeyizItem): { price: number; mutual: boolean; count: number } {
  const count = item.candidates.length;
  if (count === 0) return { price: item.estimated_budget_try || 0, mutual: false, count: 0 };
  const mutual = item.candidates.some((c) => c.is_mutual);
  const priced = item.candidates.filter((c) => c.live_price_try > 0);
  if (priced.length === 0) return { price: item.estimated_budget_try || 0, mutual, count };
  const mutPriced = priced.filter((c) => c.is_mutual).sort((a, b) => a.live_price_try - b.live_price_try);
  if (mutPriced.length > 0) return { price: mutPriced[0].live_price_try, mutual: true, count };
  const liked = priced.filter((c) => c.like_metehan || c.like_ilayda).sort((a, b) => a.live_price_try - b.live_price_try);
  if (liked.length > 0) return { price: liked[0].live_price_try, mutual, count };
  return { price: Math.min(...priced.map((c) => c.live_price_try)), mutual, count };
}

export const CeyizHub: React.FC<CeyizHubProps> = ({
  currentUser,
  galleryProducts,
  onNotify,
  onRefreshGallery,
}) => {
  const [summary, setSummary] = useState<CeyizSummary | null>(null);
  const [rooms, setRooms] = useState<CeyizRoom[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  const [roomItems, setRoomItems] = useState<CeyizItem[]>([]);
  const [subCategories, setSubCategories] = useState<string[]>([]);
  const [roomLoading, setRoomLoading] = useState(false);

  // Filters inside a room
  const [searchQ, setSearchQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'missing' | 'purchased' | 'with_candidates'>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | CeyizPriority>('all');
  const [subFilter, setSubFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>(() => {
    try {
      return localStorage.getItem('hayye_ceyiz_view') === 'list' ? 'list' : 'grid';
    } catch {
      return 'grid';
    }
  });
  const toggleViewMode = (next: 'grid' | 'list') => {
    setViewMode(next);
    try { localStorage.setItem('hayye_ceyiz_view', next); } catch {}
  };

  // Modals
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [editingRoom, setEditingRoom] = useState<CeyizRoom | null>(null);
  const [roomNameInput, setRoomNameInput] = useState('');
  const [roomIconInput, setRoomIconInput] = useState('home');

  const [showItemAddModal, setShowItemAddModal] = useState(false);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemSub, setNewItemSub] = useState('');
  const [newItemSubCustom, setNewItemSubCustom] = useState('');
  const [newItemQty, setNewItemQty] = useState('1');
  const [newItemPriority, setNewItemPriority] = useState<CeyizPriority>('important');
  const [newItemEst, setNewItemEst] = useState('');

  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const selectedItem = useMemo(
    () => roomItems.find((i) => i.id === selectedItemId) || null,
    [roomItems, selectedItemId]
  );

  // Item detail edit state
  const [editItemMode, setEditItemMode] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editSub, setEditSub] = useState('');
  const [editQty, setEditQty] = useState('1');
  const [editPriority, setEditPriority] = useState<CeyizPriority>('important');
  const [editEst, setEditEst] = useState('');

  // Purchase modal / inline panel inside item detail
  const [showPurchaseBox, setShowPurchaseBox] = useState(false);
  const [purchaseCandId, setPurchaseCandId] = useState<number | null>(null);
  const [purchasePrice, setPurchasePrice] = useState('');
  const [purchaseIsGift, setPurchaseIsGift] = useState(false);
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [purchaseNote, setPurchaseNote] = useState('');

  // Candidate add form
  const [candTab, setCandTab] = useState<'url' | 'gallery' | 'manual'>('url');
  const [candUrl, setCandUrl] = useState('');
  const [candUrlNote, setCandUrlNote] = useState('');
  const [candGalleryPid, setCandGalleryPid] = useState<number | ''>('');
  const [candHideFromGallery, setCandHideFromGallery] = useState(true);
  const [candGalleryNote, setCandGalleryNote] = useState('');
  const [candManualTitle, setCandManualTitle] = useState('');
  const [candManualPrice, setCandManualPrice] = useState('');
  const [candManualStore, setCandManualStore] = useState('');
  const [candManualNote, setCandManualNote] = useState('');
  const [candBusy, setCandBusy] = useState(false);
  const [refreshingCandId, setRefreshingCandId] = useState<number | null>(null);

  const loadOverview = useCallback(async () => {
    try {
      const data = await api.getCeyizOverview();
      setSummary(data.summary);
      setRooms(data.rooms);
    } catch (e: any) {
      onNotify(e?.message || 'Çeyiz özeti yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  const loadRoomItems = useCallback(
    async (roomId: number) => {
      setRoomLoading(true);
      try {
        const data = await api.getCeyizRoomItems(roomId);
        setRoomItems(data.items);
        setSubCategories(data.sub_categories);
      } catch (e: any) {
        onNotify(e?.message || 'Oda ürünleri yüklenemedi.');
      } finally {
        setRoomLoading(false);
      }
    },
    [onNotify]
  );

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (selectedRoomId != null) {
      loadRoomItems(selectedRoomId);
    }
  }, [selectedRoomId, loadRoomItems]);

  useEffect(() => {
    if (!selectedItem) return;
    setEditTitle(selectedItem.title);
    setEditSub(selectedItem.sub_category);
    setEditQty(selectedItem.quantity_label);
    setEditPriority(selectedItem.priority);
    setEditEst(selectedItem.estimated_budget_try != null ? String(selectedItem.estimated_budget_try) : '');
    setEditItemMode(false);

    setPurchaseCandId(selectedItem.purchased_candidate_id);
    setPurchasePrice(selectedItem.purchased_price_try != null ? String(selectedItem.purchased_price_try) : '');
    setPurchaseIsGift(selectedItem.is_gift);
    setPurchaseDate(selectedItem.purchased_at || new Date().toISOString().slice(0, 10));
    setPurchaseNote(selectedItem.purchased_note || '');
    setShowPurchaseBox(false);
  }, [selectedItem]);

  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === selectedRoomId) || null,
    [rooms, selectedRoomId]
  );

  const filteredGrouped = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    const list = roomItems.filter((it) => {
      if (statusFilter === 'missing' && it.is_purchased) return false;
      if (statusFilter === 'purchased' && !it.is_purchased) return false;
      if (statusFilter === 'with_candidates' && it.candidates.length === 0) return false;
      if (priorityFilter !== 'all' && it.priority !== priorityFilter) return false;
      if (subFilter !== 'all' && it.sub_category !== subFilter) return false;
      if (q) {
        const hay = `${it.title} ${it.sub_category} ${it.candidates.map((c) => `${c.title} ${c.store_name}`).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const groups = new Map<string, CeyizItem[]>();
    for (const it of list) {
      const k = it.sub_category || 'Genel';
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k)!.push(it);
    }
    return [...groups.entries()];
  }, [roomItems, searchQ, statusFilter, priorityFilter, subFilter]);

  const openRoomCreate = () => {
    setEditingRoom(null);
    setRoomNameInput('');
    setRoomIconInput('home');
    setShowRoomModal(true);
  };

  const openRoomEdit = (room: CeyizRoom, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingRoom(room);
    setRoomNameInput(room.name);
    setRoomIconInput(room.icon || 'home');
    setShowRoomModal(true);
  };

  const saveRoom = async () => {
    const name = roomNameInput.trim();
    if (!name) return;
    try {
      if (editingRoom) {
        await api.updateCeyizRoom(editingRoom.id, { name, icon: roomIconInput });
        onNotify('Oda güncellendi.');
      } else {
        await api.createCeyizRoom({ name, icon: roomIconInput });
        onNotify('Yeni oda eklendi.');
      }
      setShowRoomModal(false);
      await loadOverview();
    } catch (e: any) {
      onNotify(e?.message || 'Oda kaydedilemedi.');
    }
  };

  const deleteRoom = async (room: CeyizRoom, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm(`"${room.name}" odasını ve içindeki ${room.total_items} kalemi silmek istediğine emin misin?`)) return;
    try {
      await api.deleteCeyizRoom(room.id);
      if (selectedRoomId === room.id) setSelectedRoomId(null);
      onNotify('Oda silindi.');
      await loadOverview();
    } catch (err: any) {
      onNotify(err?.message || 'Oda silinemedi.');
    }
  };

  const saveNewItem = async () => {
    if (!selectedRoomId || !newItemTitle.trim()) return;
    const finalSub = (newItemSubCustom.trim() || newItemSub.trim() || 'Genel').slice(0, 60);
    try {
      await api.createCeyizItem({
        room_id: selectedRoomId,
        sub_category: finalSub,
        title: newItemTitle.trim(),
        quantity_label: newItemQty.trim() || '1',
        priority: newItemPriority,
        estimated_budget_try: newItemEst ? Number(newItemEst) : null,
      });
      setShowItemAddModal(false);
      setNewItemTitle('');
      setNewItemSub('');
      setNewItemSubCustom('');
      setNewItemQty('1');
      setNewItemPriority('important');
      setNewItemEst('');
      onNotify('Kalem eklendi.');
      await Promise.all([loadRoomItems(selectedRoomId), loadOverview()]);
    } catch (e: any) {
      onNotify(e?.message || 'Kalem eklenemedi.');
    }
  };

  const saveItemEdit = async () => {
    if (!selectedItem || !editTitle.trim()) return;
    try {
      await api.updateCeyizItem(selectedItem.id, {
        title: editTitle.trim(),
        sub_category: editSub.trim() || 'Genel',
        quantity_label: editQty.trim() || '1',
        priority: editPriority,
        estimated_budget_try: editEst ? Number(editEst) : null,
      });
      setEditItemMode(false);
      onNotify('Kalem güncellendi.');
      if (selectedRoomId) await Promise.all([loadRoomItems(selectedRoomId), loadOverview()]);
    } catch (e: any) {
      onNotify(e?.message || 'Kalem güncellenemedi.');
    }
  };

  const deleteItem = async (item: CeyizItem) => {
    if (!window.confirm(`"${item.title}" kalemini silmek istediğine emin misin?`)) return;
    try {
      await api.deleteCeyizItem(item.id);
      if (selectedItemId === item.id) setSelectedItemId(null);
      onNotify('Kalem silindi.');
      if (selectedRoomId) await Promise.all([loadRoomItems(selectedRoomId), loadOverview()]);
    } catch (e: any) {
      onNotify(e?.message || 'Kalem silinemedi.');
    }
  };

  const quickTogglePurchased = async (item: CeyizItem, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!item.is_purchased) {
      // Open item detail directly into purchase box so user can optionally pick candidate / price / gift
      setSelectedItemId(item.id);
      setTimeout(() => setShowPurchaseBox(true), 50);
      return;
    }
    try {
      await api.purchaseCeyizItem(item.id, { is_purchased: false });
      onNotify('Tekrar eksik listesine alındı.');
      if (selectedRoomId) await Promise.all([loadRoomItems(selectedRoomId), loadOverview()]);
    } catch (err: any) {
      onNotify(err?.message || 'Güncellenemedi.');
    }
  };

  const submitPurchase = async (markAsPurchased: boolean, overrideCand?: CeyizCandidate) => {
    if (!selectedItem) return;
    try {
      const candId = overrideCand ? overrideCand.id : purchaseCandId;
      const priceVal = overrideCand
        ? overrideCand.live_price_try > 0
          ? overrideCand.live_price_try
          : null
        : purchaseIsGift
          ? null
          : purchasePrice
            ? Number(purchasePrice)
            : null;
      await api.purchaseCeyizItem(selectedItem.id, {
        is_purchased: markAsPurchased,
        purchased_candidate_id: markAsPurchased ? candId : null,
        purchased_price_try: markAsPurchased ? priceVal : null,
        is_gift: markAsPurchased ? purchaseIsGift : false,
        purchased_at: markAsPurchased ? purchaseDate : null,
        purchased_note: markAsPurchased ? purchaseNote.trim() : '',
      });
      setShowPurchaseBox(false);
      onNotify(markAsPurchased ? 'Alındı olarak işaretlendi! ✓' : 'Tekrar eksik listesine alındı.');
      if (selectedRoomId) await Promise.all([loadRoomItems(selectedRoomId), loadOverview()]);
    } catch (e: any) {
      onNotify(e?.message || 'Alındı kaydı başarısız.');
    }
  };

  const submitCandidate = async () => {
    if (!selectedItem) return;
    setCandBusy(true);
    try {
      if (candTab === 'url') {
        if (!candUrl.trim().startsWith('http')) {
          onNotify('Geçerli bir http/https ürün linki yapıştır.');
          setCandBusy(false);
          return;
        }
        const res = await api.addCeyizCandidate(selectedItem.id, {
          url: candUrl.trim(),
          note: candUrlNote.trim(),
        });
        setCandUrl('');
        setCandUrlNote('');
        onNotify(
          res.mode === 'brave'
            ? 'Eklendi — Brave kazıyıcı arka planda fiyatı çekecek.'
            : res.mode === 'pc'
              ? 'Eklendi — PC motoru fiyatı çekecek.'
              : 'Aday eklendi ve fiyat takibine alındı! ✓'
        );
      } else if (candTab === 'gallery') {
        if (!candGalleryPid) {
          onNotify('Galeriden bir ürün seç.');
          setCandBusy(false);
          return;
        }
        await api.addCeyizCandidate(selectedItem.id, {
          existing_product_id: Number(candGalleryPid),
          hide_from_gallery: candHideFromGallery,
          note: candGalleryNote.trim(),
        });
        setCandGalleryPid('');
        setCandGalleryNote('');
        if (candHideFromGallery) onRefreshGallery();
        onNotify('Galerideki ürün çeyize bağlandı! ✓');
      } else {
        if (!candManualTitle.trim()) {
          onNotify('Ürün adını yaz.');
          setCandBusy(false);
          return;
        }
        await api.addCeyizCandidate(selectedItem.id, {
          title: candManualTitle.trim(),
          manual_price_try: candManualPrice ? Number(candManualPrice) : null,
          store_name: candManualStore.trim(),
          note: candManualNote.trim(),
        });
        setCandManualTitle('');
        setCandManualPrice('');
        setCandManualStore('');
        setCandManualNote('');
        onNotify('Manuel aday eklendi! ✓');
      }
      if (selectedRoomId) await Promise.all([loadRoomItems(selectedRoomId), loadOverview()]);
    } catch (e: any) {
      onNotify(e?.message || 'Aday eklenemedi.');
    } finally {
      setCandBusy(false);
    }
  };

  const toggleLike = async (c: CeyizCandidate) => {
    try {
      const res = await api.toggleCeyizCandidateLike(c.id);
      if (res.is_mutual) onNotify('💘 Ortak Çeyiz Favorisi!');
      if (selectedRoomId) await loadRoomItems(selectedRoomId);
    } catch (e: any) {
      onNotify(e?.message || 'Beğeni güncellenemedi.');
    }
  };

  const refreshCand = async (c: CeyizCandidate) => {
    setRefreshingCandId(c.id);
    try {
      const res = await api.refreshCeyizCandidate(c.id);
      onNotify(
        res.price_try
          ? `Fiyat güncellendi: ${fmtTry(res.price_try)}`
          : res.queued_for
            ? `${res.queued_for === 'brave' ? 'Brave' : 'PC'} sırasına alındı.`
            : 'Güncelleme tamamlandı.'
      );
      if (selectedRoomId) await Promise.all([loadRoomItems(selectedRoomId), loadOverview()]);
    } catch (e: any) {
      onNotify(e?.message || 'Fiyat güncellenemedi.');
    } finally {
      setRefreshingCandId(null);
    }
  };

  const deleteCand = async (c: CeyizCandidate) => {
    if (!window.confirm(`"${c.title}" adayını silmek istediğine emin misin?`)) return;
    try {
      await api.deleteCeyizCandidate(c.id);
      onNotify('Aday silindi.');
      if (selectedRoomId) await Promise.all([loadRoomItems(selectedRoomId), loadOverview()]);
    } catch (e: any) {
      onNotify(e?.message || 'Aday silinemedi.');
    }
  };

  const overallPct =
    summary && summary.total_items > 0
      ? Math.round((summary.purchased_count / summary.total_items) * 100)
      : 0;

  if (loading) {
    return (
      <div className="py-16 text-center text-sm" style={{ color: 'var(--muted)' }}>
        Çeyiz listesi yükleniyor...
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-28 sm:pb-24">
      {/* OVERVIEW MODE */}
      {!activeRoom && summary && (
        <>
          <div
            className="glass-card rounded-3xl p-5 sm:p-6 space-y-5"
            style={{ border: '1px solid var(--border)' }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                  <h2 className="text-lg sm:text-xl font-bold">Ortak Ev & Çeyiz Panosu</h2>
                </div>
                <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
                  Yalnızca Metehan & İlayda görür · Eklenen ürün linkleri Galeriyi kalabalıklaştırmadan otomatik fiyat takibine alınır.
                </p>
              </div>
              <button
                type="button"
                onClick={openRoomCreate}
                className="px-4 py-2 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                style={{ background: 'var(--ink)', color: 'var(--bg)' }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Oda Ekle</span>
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>Genel İlerleme</span>
                <span className="font-mono-num">
                  {summary.purchased_count} / {summary.total_items} alındı (%{overallPct})
                </span>
              </div>
              <div className="h-3 rounded-full overflow-hidden" style={{ background: 'var(--surface-2)' }}>
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${overallPct}%` }}
                  transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                  className="h-full rounded-full"
                  style={{ background: 'linear-gradient(90deg, var(--accent), #10B981)' }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
              <div className="p-3 rounded-2xl" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                <div className="text-[11px]" style={{ color: 'var(--muted)' }}>Harcanan</div>
                <div className="text-base sm:text-lg font-bold font-mono-num mt-0.5">{fmtTry(summary.spent_try)}</div>
              </div>
              <div className="p-3 rounded-2xl" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                <div className="text-[11px]" style={{ color: 'var(--muted)' }}>Tahmini Kalan</div>
                <div className="text-base sm:text-lg font-bold font-mono-num mt-0.5">{fmtTry(summary.estimated_remaining_try)}</div>
              </div>
              <div className="p-3 rounded-2xl" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                <div className="text-[11px]" style={{ color: 'var(--muted)' }}>Hediye / Aileden</div>
                <div className="text-base sm:text-lg font-bold font-mono-num mt-0.5">{summary.gift_count}</div>
              </div>
              <div className="p-3 rounded-2xl" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                <div className="text-[11px]" style={{ color: 'var(--muted)' }}>Kayıtlı Aday</div>
                <div className="text-base sm:text-lg font-bold font-mono-num mt-0.5">{summary.candidate_count}</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {rooms.map((r) => {
              const Icon = getRoomIcon(r.icon);
              const pct = r.total_items > 0 ? Math.round((r.purchased_count / r.total_items) * 100) : 0;
              return (
                <motion.div
                  key={r.id}
                  whileHover={{ y: -2 }}
                  onClick={() => {
                    setSelectedRoomId(r.id);
                    setSearchQ('');
                    setStatusFilter('all');
                    setPriorityFilter('all');
                    setSubFilter('all');
                  }}
                  className="glass-card rounded-3xl p-4 sm:p-5 cursor-pointer transition flex flex-col justify-between gap-4"
                  style={{ border: '1px solid var(--border)' }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
                        style={{ background: 'color-mix(in srgb, var(--accent) 18%, transparent)', color: 'var(--accent)' }}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-sm truncate">{r.name}</div>
                        <div className="text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>
                          {r.total_items - r.purchased_count} eksik · {r.candidate_count} aday
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => openRoomEdit(r, e)}
                        className="p-1.5 rounded-full hover:opacity-80 cursor-pointer"
                        style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
                        title="Odayı düzenle"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => deleteRoom(r, e)}
                        className="p-1.5 rounded-full hover:opacity-80 cursor-pointer"
                        style={{ background: 'var(--surface-2)', color: 'var(--danger)' }}
                        title="Odayı sil"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span className="font-mono-num">
                        {r.purchased_count} / {r.total_items} alındı
                      </span>
                      <span className="font-mono-num" style={{ color: 'var(--accent)' }}>
                        %{pct}
                      </span>
                    </div>
                    <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--surface-2)' }}>
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${pct}%`,
                          background: pct === 100 ? '#10B981' : 'var(--accent)',
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] pt-1" style={{ color: 'var(--muted)' }}>
                      <span>Harcanan: <strong className="font-mono-num" style={{ color: 'var(--ink)' }}>{fmtTry(r.spent_try)}</strong></span>
                      <span>Tahmini: <strong className="font-mono-num" style={{ color: 'var(--ink)' }}>{fmtTry(r.estimated_remaining_try)}</strong></span>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </>
      )}

      {/* ROOM DETAIL MODE */}
      {activeRoom && (
        <div className="space-y-4">
          <div className="glass-card rounded-3xl p-4 sm:p-5 space-y-4" style={{ border: '1px solid var(--border)' }}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setSelectedRoomId(null)}
                  className="px-3 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Odalar</span>
                </button>
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-bold truncate">{activeRoom.name}</h2>
                  <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                    {activeRoom.purchased_count} / {activeRoom.total_items} alındı · Harcanan {fmtTry(activeRoom.spent_try)} · Tahmini kalan {fmtTry(activeRoom.estimated_remaining_try)}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNewItemSub(subCategories[0] || '');
                  setNewItemSubCustom('');
                  setShowItemAddModal(true);
                }}
                className="px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                style={{ background: 'var(--ink)', color: 'var(--bg)' }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Kalem / Kategori Ekle</span>
              </button>
            </div>

            <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--surface-2)' }}>
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${activeRoom.total_items > 0 ? Math.round((activeRoom.purchased_count / activeRoom.total_items) * 100) : 0}%`,
                  background: 'var(--accent)',
                }}
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
                <input
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="Kalem veya aday ürün ara..."
                  className="w-full pl-9 pr-3 py-2 rounded-full text-xs outline-none"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                />
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: 'Tümü' },
                    { id: 'missing', label: 'Eksikler' },
                    { id: 'purchased', label: 'Alınanlar' },
                    { id: 'with_candidates', label: 'Adayı Olanlar' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setStatusFilter(t.id)}
                    className="px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                    style={{
                      background: statusFilter === t.id ? 'var(--ink)' : 'var(--surface-2)',
                      color: statusFilter === t.id ? 'var(--bg)' : 'var(--muted)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    {t.label}
                  </button>
                ))}
                <div
                  className="ml-1 flex items-center p-0.5 rounded-full shrink-0"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                >
                  <button
                    type="button"
                    onClick={() => toggleViewMode('grid')}
                    className="p-1.5 rounded-full cursor-pointer transition"
                    style={{
                      background: viewMode === 'grid' ? 'var(--ink)' : 'transparent',
                      color: viewMode === 'grid' ? 'var(--bg)' : 'var(--muted)',
                    }}
                    title="Vitrin Kart Görünümü"
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleViewMode('list')}
                    className="p-1.5 rounded-full cursor-pointer transition"
                    style={{
                      background: viewMode === 'list' ? 'var(--ink)' : 'transparent',
                      color: viewMode === 'list' ? 'var(--bg)' : 'var(--muted)',
                    }}
                    title="Liste Görünümü"
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'critical', 'important', 'optional'] as const).map((p) => {
                const active = priorityFilter === p;
                const label = p === 'all' ? 'Tüm Öncelikler' : PRIORITY_META[p].label;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriorityFilter(p)}
                    className="px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer"
                    style={{
                      background: active
                        ? p === 'all'
                          ? 'var(--ink)'
                          : PRIORITY_META[p].bg
                        : 'var(--surface-2)',
                      color: active
                        ? p === 'all'
                          ? 'var(--bg)'
                          : PRIORITY_META[p].color
                        : 'var(--muted)',
                      border: active && p !== 'all' ? `1px solid ${PRIORITY_META[p].color}` : '1px solid var(--border)',
                    }}
                  >
                    {label}
                  </button>
                );
              })}
              {subCategories.length > 1 && (
                <>
                  <span className="mx-1 text-[11px]" style={{ color: 'var(--muted)' }}>|</span>
                  <button
                    type="button"
                    onClick={() => setSubFilter('all')}
                    className="px-2.5 py-1 rounded-full text-[11px] cursor-pointer"
                    style={{
                      background: subFilter === 'all' ? 'var(--accent)' : 'var(--surface-2)',
                      color: subFilter === 'all' ? '#fff' : 'var(--muted)',
                    }}
                  >
                    Tüm Alt Gruplar
                  </button>
                  {subCategories.map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => setSubFilter(sc)}
                      className="px-2.5 py-1 rounded-full text-[11px] cursor-pointer"
                      style={{
                        background: subFilter === sc ? 'var(--accent)' : 'var(--surface-2)',
                        color: subFilter === sc ? '#fff' : 'var(--muted)',
                      }}
                    >
                      {sc}
                    </button>
                  ))}
                </>
              )}
            </div>
          </div>

          {roomLoading ? (
            <div className="py-12 text-center text-sm" style={{ color: 'var(--muted)' }}>
              Kalemler yükleniyor...
            </div>
          ) : filteredGrouped.length === 0 ? (
            <div className="glass-card rounded-3xl p-8 text-center text-sm" style={{ color: 'var(--muted)' }}>
              Filtreye uyan kalem bulunamadı.
            </div>
          ) : (
            <div className="space-y-6">
              {filteredGrouped.map(([subName, items]) => (
                viewMode === 'grid' ? (
                  <section key={subName} className="space-y-3">
                    <div className="flex items-center gap-3 px-1">
                      <h3 className="text-xs sm:text-sm font-bold tracking-tight shrink-0">{subName}</h3>
                      <div className="h-px flex-1" style={{ background: 'var(--border-strong)' }} />
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-mono-num font-semibold shrink-0"
                        style={{ background: 'var(--surface-2)', color: 'var(--muted)', border: '1px solid var(--border)' }}
                      >
                        {items.filter((i) => i.is_purchased).length} / {items.length}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                      {items.map((item) => {
                        const pm = PRIORITY_META[item.priority];
                        const prev = bestCandidatePreview(item);
                        const coverUrl = bestCandidateCover(item);
                        const vis = getItemVisual(item.title, item.sub_category);
                        const VIcon = vis.Icon;
                        return (
                          <div
                            key={item.id}
                            onClick={() => setSelectedItemId(item.id)}
                            className={`glass-card rounded-2xl overflow-hidden cursor-pointer group flex flex-col transition duration-200 hover:-translate-y-0.5 ${item.is_purchased ? 'opacity-80' : ''}`}
                            style={{ border: '1px solid var(--border)' }}
                          >
                            {/* Visual Cover / Tinted Icon Badge */}
                            <div
                              className="relative h-28 sm:h-32 overflow-hidden flex items-center justify-center"
                              style={{
                                background: coverUrl
                                  ? 'var(--surface-2)'
                                  : `radial-gradient(circle at 50% 42%, ${vis.tint}, transparent 75%), var(--surface-2)`,
                              }}
                            >
                              {coverUrl ? (
                                <>
                                  <img
                                    src={coverUrl}
                                    alt={item.title}
                                    className="w-full h-full object-cover transition duration-300 group-hover:scale-105"
                                    referrerPolicy="no-referrer"
                                  />
                                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                                  <div className="absolute bottom-2 left-2.5 right-2.5 flex items-end justify-between gap-1">
                                    {prev.price > 0 ? (
                                      <span className="text-xs font-bold font-mono-num text-white drop-shadow">
                                        {fmtTry(prev.price)}
                                      </span>
                                    ) : <span />}
                                    {prev.mutual && (
                                      <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-pink-500/90 text-white">
                                        💘 Ortak
                                      </span>
                                    )}
                                  </div>
                                </>
                              ) : (
                                <div
                                  className="w-12 h-12 rounded-2xl flex items-center justify-center transition duration-200 group-hover:scale-110"
                                  style={{ background: vis.tint, color: vis.fg, border: `1px solid ${vis.tint}` }}
                                >
                                  <VIcon className="w-6 h-6" />
                                </div>
                              )}

                              {/* Top-Left Priority Pill */}
                              <span
                                className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[9px] font-bold backdrop-blur-md"
                                style={{ background: coverUrl ? 'rgba(0,0,0,0.55)' : pm.bg, color: coverUrl ? '#fff' : pm.color }}
                              >
                                {pm.label}
                              </span>

                              {/* Top-Right Check Button */}
                              <button
                                type="button"
                                onClick={(e) => quickTogglePurchased(item, e)}
                                className="absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center cursor-pointer transition backdrop-blur-md"
                                style={{
                                  background: item.is_purchased ? '#10B981' : 'rgba(0,0,0,0.28)',
                                  border: item.is_purchased ? '1px solid #10B981' : '1.5px solid rgba(255,255,255,0.65)',
                                  color: '#fff',
                                }}
                                title={item.is_purchased ? 'Alınmadı olarak işaretle' : 'Alındı olarak işaretle'}
                              >
                                {item.is_purchased && <Check className="w-3.5 h-3.5" />}
                              </button>
                            </div>

                            {/* Card Body */}
                            <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                              <div className={`text-xs sm:text-[13px] font-semibold leading-snug line-clamp-2 ${item.is_purchased ? 'line-through opacity-65' : ''}`}>
                                {item.title}
                              </div>

                              <div className="flex items-center justify-between gap-1.5 pt-0.5">
                                <span
                                  className="px-1.5 py-0.5 rounded-md text-[10px] font-mono-num shrink-0"
                                  style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
                                >
                                  {formatQty(item.quantity_label)}
                                </span>
                                {item.is_purchased ? (
                                  item.is_gift ? (
                                    <span className="text-[10px] font-semibold flex items-center gap-1" style={{ color: '#A78BFA' }}>
                                      <Gift className="w-3 h-3" /> Hediye
                                    </span>
                                  ) : item.purchased_price_try != null ? (
                                    <span className="text-[11px] font-bold font-mono-num" style={{ color: '#10B981' }}>
                                      ✓ {fmtTry(item.purchased_price_try)}
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-semibold" style={{ color: '#10B981' }}>✓ Alındı</span>
                                  )
                                ) : prev.count > 0 ? (
                                  <span className="text-[10px] font-semibold truncate" style={{ color: 'var(--accent)' }}>
                                    {!coverUrl && prev.price > 0 ? `${fmtTry(prev.price)} · ` : ''}{prev.count} aday
                                  </span>
                                ) : (
                                  <span className="text-[10px] group-hover:underline" style={{ color: 'var(--muted)' }}>
                                    Aday ekle +
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                ) : (
                <div key={subName} className="glass-card rounded-3xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
                  <div
                    className="px-4 py-2.5 flex items-center justify-between text-xs font-bold"
                    style={{ background: 'var(--surface-2)', borderBottom: '1px solid var(--border)' }}
                  >
                    <span>{subName}</span>
                    <span className="font-mono-num" style={{ color: 'var(--muted)' }}>
                      {items.filter((i) => i.is_purchased).length} / {items.length}
                    </span>
                  </div>
                  <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                    {items.map((item) => {
                      const pm = PRIORITY_META[item.priority];
                      const prev = bestCandidatePreview(item);
                      const coverUrl = bestCandidateCover(item);
                      const vis = getItemVisual(item.title, item.sub_category);
                      const VIcon = vis.Icon;
                      return (
                        <div
                          key={item.id}
                          onClick={() => setSelectedItemId(item.id)}
                          className="px-3.5 sm:px-4 py-3 flex items-center gap-3 cursor-pointer hover:bg-white/[0.03] transition"
                        >
                          <button
                            type="button"
                            onClick={(e) => quickTogglePurchased(item, e)}
                            className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition"
                            style={{
                              background: item.is_purchased ? '#10B981' : 'transparent',
                              border: item.is_purchased ? '1px solid #10B981' : '1.5px solid var(--border-strong)',
                              color: '#fff',
                            }}
                            title={item.is_purchased ? 'Alınmadı olarak işaretle' : 'Alındı olarak işaretle'}
                          >
                            {item.is_purchased && <Check className="w-3.5 h-3.5" />}
                          </button>

                          <div
                            className="w-9 h-9 rounded-xl overflow-hidden shrink-0 flex items-center justify-center"
                            style={{ background: vis.tint, color: vis.fg }}
                          >
                            {coverUrl ? (
                              <img src={coverUrl} alt={item.title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            ) : (
                              <VIcon className="w-4 h-4" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`text-xs sm:text-sm font-semibold ${item.is_purchased ? 'line-through opacity-60' : ''}`}
                              >
                                {item.title}
                              </span>
                              <span
                                className="px-1.5 py-0.5 rounded text-[10px] font-mono-num"
                                style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
                              >
                                {formatQty(item.quantity_label)}
                              </span>
                              <span
                                className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                                style={{ background: pm.bg, color: pm.color }}
                              >
                                {pm.label}
                              </span>
                              {prev.mutual && (
                                <span
                                  className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                                  style={{ background: 'rgba(236,72,153,0.16)', color: '#EC4899' }}
                                >
                                  💘 Ortak Favori
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-col items-end shrink-0 text-right">
                            {item.is_purchased ? (
                              item.is_gift ? (
                                <span className="text-[11px] font-semibold flex items-center gap-1" style={{ color: '#A78BFA' }}>
                                  <Gift className="w-3 h-3" /> Hediye
                                </span>
                              ) : item.purchased_price_try != null ? (
                                <span className="text-xs font-bold font-mono-num" style={{ color: '#10B981' }}>
                                  {fmtTry(item.purchased_price_try)}
                                </span>
                              ) : (
                                <span className="text-[11px] font-semibold" style={{ color: '#10B981' }}>Alındı</span>
                              )
                            ) : prev.price > 0 ? (
                              <span className="text-xs font-bold font-mono-num">{fmtTry(prev.price)}</span>
                            ) : null}
                            <span className="text-[10px]" style={{ color: 'var(--muted)' }}>
                              {prev.count > 0 ? `${prev.count} aday` : 'Aday ekle +'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                )
              ))}
            </div>
          )}
        </div>
      )}

      {/* ROOM CREATE / EDIT MODAL */}
      <AnimatePresence>
        {showRoomModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setShowRoomModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md glass-card rounded-3xl p-5 space-y-4"
              style={{ background: 'var(--surface-solid)', border: '1px solid var(--border)' }}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">{editingRoom ? 'Odayı Düzenle' : 'Yeni Oda / Bölüm Ekle'}</h3>
                <button type="button" onClick={() => setShowRoomModal(false)} className="p-1 rounded-full cursor-pointer" style={{ background: 'var(--surface-2)' }}>
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-2">
                <label className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>Oda Adı</label>
                <input
                  value={roomNameInput}
                  onChange={(e) => setRoomNameInput(e.target.value)}
                  placeholder="Örn: Çalışma Odası, Giyinme Odası..."
                  className="w-full px-3.5 py-2.5 rounded-2xl text-xs outline-none"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                />
              </div>
              <div className="space-y-2">
                <label className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>İkon</label>
                <div className="grid grid-cols-5 gap-2">
                  {ROOM_ICONS.map(({ key, label, Icon }) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setRoomIconInput(key)}
                      className="p-2 rounded-2xl flex flex-col items-center gap-1 text-[10px] cursor-pointer"
                      style={{
                        background: roomIconInput === key ? 'var(--accent)' : 'var(--surface-2)',
                        color: roomIconInput === key ? '#fff' : 'var(--muted)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowRoomModal(false)} className="px-4 py-2 rounded-full text-xs cursor-pointer" style={{ background: 'var(--surface-2)' }}>
                  İptal
                </button>
                <button type="button" onClick={saveRoom} className="px-4 py-2 rounded-full text-xs font-semibold cursor-pointer" style={{ background: 'var(--ink)', color: 'var(--bg)' }}>
                  Kaydet
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ITEM ADD MODAL */}
      <AnimatePresence>
        {showItemAddModal && activeRoom && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setShowItemAddModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md glass-card rounded-3xl p-5 space-y-3.5"
              style={{ background: 'var(--surface-solid)', border: '1px solid var(--border)' }}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">{activeRoom.name} — Yeni Kalem Ekle</h3>
                <button type="button" onClick={() => setShowItemAddModal(false)} className="p-1 rounded-full cursor-pointer" style={{ background: 'var(--surface-2)' }}>
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>Kalem Adı</label>
                <input
                  value={newItemTitle}
                  onChange={(e) => setNewItemTitle(e.target.value)}
                  placeholder="Örn: Projeksiyon Cihazı, Televizyon..."
                  className="w-full px-3.5 py-2.5 rounded-2xl text-xs outline-none"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>Alt Kategori (mevcut seç veya yeni yaz)</label>
                {subCategories.length > 0 && (
                  <select
                    value={newItemSub}
                    onChange={(e) => setNewItemSub(e.target.value)}
                    className="w-full px-3 py-2 rounded-2xl text-xs outline-none"
                    style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                  >
                    {subCategories.map((sc) => (
                      <option key={sc} value={sc}>{sc}</option>
                    ))}
                  </select>
                )}
                <input
                  value={newItemSubCustom}
                  onChange={(e) => setNewItemSubCustom(e.target.value)}
                  placeholder="Ya da yeni alt kategori adı yaz (ör. Elektronik & Görüntü)"
                  className="w-full px-3.5 py-2 rounded-2xl text-xs outline-none"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>Adet</label>
                  <input
                    value={newItemQty}
                    onChange={(e) => setNewItemQty(e.target.value)}
                    placeholder="1"
                    className="w-full px-3 py-2 rounded-2xl text-xs outline-none"
                    style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>Tahmini Bütçe (₺)</label>
                  <input
                    type="number"
                    value={newItemEst}
                    onChange={(e) => setNewItemEst(e.target.value)}
                    placeholder="Opsiyonel"
                    className="w-full px-3 py-2 rounded-2xl text-xs outline-none"
                    style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>Öncelik</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['critical', 'important', 'optional'] as CeyizPriority[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setNewItemPriority(p)}
                      className="py-2 rounded-2xl text-[11px] font-semibold cursor-pointer"
                      style={{
                        background: newItemPriority === p ? PRIORITY_META[p].bg : 'var(--surface-2)',
                        color: newItemPriority === p ? PRIORITY_META[p].color : 'var(--muted)',
                        border: newItemPriority === p ? `1px solid ${PRIORITY_META[p].color}` : '1px solid var(--border)',
                      }}
                    >
                      {PRIORITY_META[p].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setShowItemAddModal(false)} className="px-4 py-2 rounded-full text-xs cursor-pointer" style={{ background: 'var(--surface-2)' }}>
                  İptal
                </button>
                <button type="button" onClick={saveNewItem} className="px-4 py-2 rounded-full text-xs font-semibold cursor-pointer" style={{ background: 'var(--ink)', color: 'var(--bg)' }}>
                  Ekle
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ITEM DETAIL & CANDIDATES MODAL */}
      <AnimatePresence>
        {selectedItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-5"
            onClick={() => setSelectedItemId(null)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-3xl h-[92dvh] sm:h-auto sm:max-h-[90vh] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden"
              style={{ background: 'var(--surface-solid)', border: '1px solid var(--border)' }}
            >
              {/* Header */}
              <div className="px-4 sm:px-5 py-3.5 flex items-start justify-between gap-3" style={{ borderBottom: '1px solid var(--border)' }}>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold" style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}>
                      {selectedItem.sub_category}
                    </span>
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                      style={{ background: PRIORITY_META[selectedItem.priority].bg, color: PRIORITY_META[selectedItem.priority].color }}
                    >
                      {PRIORITY_META[selectedItem.priority].label}
                    </span>
                    {selectedItem.is_purchased && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold" style={{ background: 'rgba(16,185,129,0.18)', color: '#10B981' }}>
                        {selectedItem.is_gift ? '🎁 Hediye Geldi' : '✓ Alındı'}
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm sm:text-base font-bold mt-1">{selectedItem.title}</h3>
                  <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                    Adet: {formatQty(selectedItem.quantity_label)}
                    {selectedItem.estimated_budget_try ? ` · Tahmini: ${fmtTry(selectedItem.estimated_budget_try)}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditItemMode((v) => !v)}
                    className="p-2 rounded-full cursor-pointer"
                    style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
                    title="Kalemi düzenle"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteItem(selectedItem)}
                    className="p-2 rounded-full cursor-pointer"
                    style={{ background: 'var(--surface-2)', color: 'var(--danger)' }}
                    title="Kalemi sil"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedItemId(null)}
                    className="p-2 rounded-full cursor-pointer"
                    style={{ background: 'var(--surface-2)' }}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                {/* Inline Edit Panel */}
                {editItemMode && (
                  <div className="p-3.5 rounded-2xl space-y-2.5" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} placeholder="Kalem adı" className="px-3 py-2 rounded-xl text-xs outline-none" style={{ background: 'var(--surface-solid)', color: 'var(--ink)', border: '1px solid var(--border)' }} />
                      <input value={editSub} onChange={(e) => setEditSub(e.target.value)} placeholder="Alt kategori" className="px-3 py-2 rounded-xl text-xs outline-none" style={{ background: 'var(--surface-solid)', color: 'var(--ink)', border: '1px solid var(--border)' }} />
                      <input value={editQty} onChange={(e) => setEditQty(e.target.value)} placeholder="Adet" className="px-3 py-2 rounded-xl text-xs outline-none" style={{ background: 'var(--surface-solid)', color: 'var(--ink)', border: '1px solid var(--border)' }} />
                      <input type="number" value={editEst} onChange={(e) => setEditEst(e.target.value)} placeholder="Tahmini bütçe (₺)" className="px-3 py-2 rounded-xl text-xs outline-none" style={{ background: 'var(--surface-solid)', color: 'var(--ink)', border: '1px solid var(--border)' }} />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex gap-1.5">
                        {(['critical', 'important', 'optional'] as CeyizPriority[]).map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => setEditPriority(p)}
                            className="px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer"
                            style={{
                              background: editPriority === p ? PRIORITY_META[p].bg : 'var(--surface-solid)',
                              color: editPriority === p ? PRIORITY_META[p].color : 'var(--muted)',
                              border: `1px solid ${editPriority === p ? PRIORITY_META[p].color : 'var(--border)'}`,
                            }}
                          >
                            {PRIORITY_META[p].label}
                          </button>
                        ))}
                      </div>
                      <button type="button" onClick={saveItemEdit} className="px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer" style={{ background: 'var(--ink)', color: 'var(--bg)' }}>
                        Kaydet
                      </button>
                    </div>
                  </div>
                )}

                {/* Purchase Bar / Panel */}
                <div className="p-3.5 rounded-2xl space-y-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold">
                      {selectedItem.is_purchased ? (
                        <span style={{ color: '#10B981' }}>
                          {selectedItem.is_gift
                            ? `🎁 Aileden / Hediye geldi${selectedItem.purchased_note ? ` — ${selectedItem.purchased_note}` : ''}`
                            : `✓ Alındı${selectedItem.purchased_price_try ? ` · ${fmtTry(selectedItem.purchased_price_try)}` : ''}${selectedItem.purchased_note ? ` — ${selectedItem.purchased_note}` : ''}`}
                        </span>
                      ) : (
                        <span style={{ color: 'var(--muted)' }}>Henüz alınmadı</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowPurchaseBox((v) => !v)}
                      className="px-3 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer flex items-center gap-1"
                      style={{
                        background: selectedItem.is_purchased ? 'var(--surface-solid)' : '#10B981',
                        color: selectedItem.is_purchased ? 'var(--ink)' : '#fff',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <Check className="w-3 h-3" />
                      <span>{selectedItem.is_purchased ? 'Alım Bilgisini Düzenle' : 'Alındı Olarak İşaretle'}</span>
                    </button>
                  </div>

                  {showPurchaseBox && (
                    <div className="space-y-2.5 pt-2" style={{ borderTop: '1px solid var(--border)' }}>
                      {selectedItem.candidates.length > 0 && (
                        <select
                          value={purchaseCandId ?? ''}
                          onChange={(e) => {
                            const id = e.target.value ? Number(e.target.value) : null;
                            setPurchaseCandId(id);
                            const c = selectedItem.candidates.find((x) => x.id === id);
                            if (c && c.live_price_try > 0 && !purchaseIsGift) {
                              setPurchasePrice(String(Math.round(c.live_price_try)));
                            }
                          }}
                          className="w-full px-3 py-2 rounded-xl text-xs outline-none"
                          style={{ background: 'var(--surface-solid)', color: 'var(--ink)', border: '1px solid var(--border)' }}
                        >
                          <option value="">Listede olmayan / Mağazadan alındı</option>
                          {selectedItem.candidates.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.title} {c.live_price_try > 0 ? `(${fmtTry(c.live_price_try)})` : ''}
                            </option>
                          ))}
                        </select>
                      )}
                      <label className="flex items-center gap-2 text-xs cursor-pointer">
                        <input type="checkbox" checked={purchaseIsGift} onChange={(e) => setPurchaseIsGift(e.target.checked)} />
                        <span>🎁 Aileden / Hediye geldi (bütçe harcamasına eklenmez)</span>
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {!purchaseIsGift && (
                          <input
                            type="number"
                            value={purchasePrice}
                            onChange={(e) => setPurchasePrice(e.target.value)}
                            placeholder="Ödenen gerçek fiyat (₺)"
                            className="px-3 py-2 rounded-xl text-xs outline-none"
                            style={{ background: 'var(--surface-solid)', color: 'var(--ink)', border: '1px solid var(--border)' }}
                          />
                        )}
                        <input
                          type="date"
                          value={purchaseDate}
                          onChange={(e) => setPurchaseDate(e.target.value)}
                          className="px-3 py-2 rounded-xl text-xs outline-none"
                          style={{ background: 'var(--surface-solid)', color: 'var(--ink)', border: '1px solid var(--border)' }}
                        />
                      </div>
                      <input
                        value={purchaseNote}
                        onChange={(e) => setPurchaseNote(e.target.value)}
                        placeholder="Not (ör. Karaca mağazasından, İlayda'nın annesi aldı)"
                        className="w-full px-3 py-2 rounded-xl text-xs outline-none"
                        style={{ background: 'var(--surface-solid)', color: 'var(--ink)', border: '1px solid var(--border)' }}
                      />
                      <div className="flex items-center justify-between gap-2">
                        {selectedItem.is_purchased ? (
                          <button type="button" onClick={() => submitPurchase(false)} className="px-3 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer" style={{ color: 'var(--danger)' }}>
                            Alınmadı Yap
                          </button>
                        ) : <span />}
                        <button type="button" onClick={() => submitPurchase(true)} className="px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer" style={{ background: '#10B981', color: '#fff' }}>
                          Kaydet ✓
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Add Candidate Box */}
                <div className="p-3.5 rounded-2xl space-y-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {(
                      [
                        { id: 'url', label: 'Link Yapıştır (Fiyat Takipli)', Icon: Link2 },
                        { id: 'gallery', label: 'Galeriden Bağla', Icon: Package },
                        { id: 'manual', label: 'Manuel / Mağaza', Icon: Plus },
                      ] as const
                    ).map(({ id, label, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setCandTab(id)}
                        className="px-3 py-1.5 rounded-full text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer"
                        style={{
                          background: candTab === id ? 'var(--ink)' : 'var(--surface-solid)',
                          color: candTab === id ? 'var(--bg)' : 'var(--muted)',
                          border: '1px solid var(--border)',
                        }}
                      >
                        <Icon className="w-3 h-3" />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>

                  {candTab === 'url' && (
                    <div className="space-y-2">
                      <input
                        value={candUrl}
                        onChange={(e) => setCandUrl(e.target.value)}
                        placeholder="https://... (Trendyol, Hepsiburada, Amazon, Akakçe veya butik linki)"
                        className="w-full px-3 py-2 rounded-xl text-xs outline-none"
                        style={{ background: 'var(--surface-solid)', color: 'var(--ink)', border: '1px solid var(--border)' }}
                      />
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          value={candUrlNote}
                          onChange={(e) => setCandUrlNote(e.target.value)}
                          placeholder="Kısa not (ör. Mat siyah olanı çok iyi)"
                          className="flex-1 px-3 py-2 rounded-xl text-xs outline-none"
                          style={{ background: 'var(--surface-solid)', color: 'var(--ink)', border: '1px solid var(--border)' }}
                        />
                        <button
                          type="button"
                          disabled={candBusy}
                          onClick={submitCandidate}
                          className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0"
                          style={{ background: 'var(--accent)', color: '#fff' }}
                        >
                          {candBusy ? 'Çekiliyor...' : 'Ekle & Takip Et'}
                        </button>
                      </div>
                    </div>
                  )}

                  {candTab === 'gallery' && (
                    <div className="space-y-2">
                      <select
                        value={candGalleryPid}
                        onChange={(e) => setCandGalleryPid(e.target.value ? Number(e.target.value) : '')}
                        className="w-full px-3 py-2 rounded-xl text-xs outline-none"
                        style={{ background: 'var(--surface-solid)', color: 'var(--ink)', border: '1px solid var(--border)' }}
                      >
                        <option value="">Galeriden ürün seç...</option>
                        {galleryProducts.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.display_name || p.title} {p.best_new_try > 0 ? `(${fmtTry(p.best_new_try)})` : ''}
                          </option>
                        ))}
                      </select>
                      <label className="flex items-center gap-2 text-[11px] cursor-pointer">
                        <input type="checkbox" checked={candHideFromGallery} onChange={(e) => setCandHideFromGallery(e.target.checked)} />
                        <span>Ana Galeriden gizle, sadece Çeyiz&apos;de dursun</span>
                      </label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          value={candGalleryNote}
                          onChange={(e) => setCandGalleryNote(e.target.value)}
                          placeholder="Not (opsiyonel)"
                          className="flex-1 px-3 py-2 rounded-xl text-xs outline-none"
                          style={{ background: 'var(--surface-solid)', color: 'var(--ink)', border: '1px solid var(--border)' }}
                        />
                        <button
                          type="button"
                          disabled={candBusy}
                          onClick={submitCandidate}
                          className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0"
                          style={{ background: 'var(--accent)', color: '#fff' }}
                        >
                          Bağla
                        </button>
                      </div>
                    </div>
                  )}

                  {candTab === 'manual' && (
                    <div className="space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          value={candManualTitle}
                          onChange={(e) => setCandManualTitle(e.target.value)}
                          placeholder="Ürün / Marka / Model"
                          className="sm:col-span-2 px-3 py-2 rounded-xl text-xs outline-none"
                          style={{ background: 'var(--surface-solid)', color: 'var(--ink)', border: '1px solid var(--border)' }}
                        />
                        <input
                          type="number"
                          value={candManualPrice}
                          onChange={(e) => setCandManualPrice(e.target.value)}
                          placeholder="Fiyat (₺)"
                          className="px-3 py-2 rounded-xl text-xs outline-none"
                          style={{ background: 'var(--surface-solid)', color: 'var(--ink)', border: '1px solid var(--border)' }}
                        />
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          value={candManualStore}
                          onChange={(e) => setCandManualStore(e.target.value)}
                          placeholder="Mağaza (ör. IKEA, Karaca)"
                          className="sm:w-40 px-3 py-2 rounded-xl text-xs outline-none"
                          style={{ background: 'var(--surface-solid)', color: 'var(--ink)', border: '1px solid var(--border)' }}
                        />
                        <input
                          value={candManualNote}
                          onChange={(e) => setCandManualNote(e.target.value)}
                          placeholder="Not (opsiyonel)"
                          className="flex-1 px-3 py-2 rounded-xl text-xs outline-none"
                          style={{ background: 'var(--surface-solid)', color: 'var(--ink)', border: '1px solid var(--border)' }}
                        />
                        <button
                          type="button"
                          disabled={candBusy}
                          onClick={submitCandidate}
                          className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0"
                          style={{ background: 'var(--accent)', color: '#fff' }}
                        >
                          Ekle
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Candidate Cards List */}
                <div className="space-y-2.5">
                  <div className="text-xs font-bold">Beğenilen Adaylar ({selectedItem.candidates.length})</div>
                  {selectedItem.candidates.length === 0 ? (
                    <div className="p-6 text-center rounded-2xl text-xs" style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}>
                      Henüz aday ürün eklenmedi. Yukarıdan link yapıştırarak fiyat takibine alabilir veya mağazadan gördüğünüz ürünü manuel ekleyebilirsiniz.
                    </div>
                  ) : (
                    selectedItem.candidates.map((c) => {
                      const sb = stockBadge(c);
                      const sparkPoints: PricePoint[] = c.history.map((h) => ({
                        ts: h.ts,
                        price_try: h.price_try,
                        usd_rate: 0,
                        source: 'ceyiz',
                      }));
                      return (
                        <div
                          key={c.id}
                          className="p-3 rounded-2xl flex flex-col sm:flex-row gap-3"
                          style={{
                            background: c.is_mutual ? 'rgba(236,72,153,0.08)' : 'var(--surface-2)',
                            border: c.is_mutual ? '1px solid rgba(236,72,153,0.45)' : '1px solid var(--border)',
                          }}
                        >
                          <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 flex items-center justify-center" style={{ background: 'var(--surface-solid)' }}>
                            {c.image_url ? (
                              <img src={c.image_url} alt={c.title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            ) : (
                              <Package className="w-5 h-5" style={{ color: 'var(--muted)' }} />
                            )}
                          </div>

                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs font-bold leading-snug">{c.title}</div>
                                <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[10px]" style={{ color: 'var(--muted)' }}>
                                  <span>{c.store_name}</span>
                                  <span>·</span>
                                  <span>Ekleyen: {c.added_by}</span>
                                  {c.is_mutual && (
                                    <span className="px-1.5 py-0.5 rounded-full font-semibold" style={{ background: 'rgba(236,72,153,0.18)', color: '#EC4899' }}>
                                      💘 Ortak Favori
                                    </span>
                                  )}
                                  {sb && (
                                    <span className="px-1.5 py-0.5 rounded-full font-semibold" style={{ background: sb.bg, color: sb.color }}>
                                      {sb.text}
                                    </span>
                                  )}
                                  {c.price_drop_pct < 0 && (
                                    <span className="px-1.5 py-0.5 rounded-full font-semibold" style={{ background: 'rgba(16,185,129,0.16)', color: '#10B981' }}>
                                      %{c.price_drop_pct} düştü
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {sparkPoints.length >= 2 && <Sparkline points={sparkPoints} />}
                                {c.live_price_try > 0 && (
                                  <span className="text-sm font-bold font-mono-num">{fmtTry(c.live_price_try)}</span>
                                )}
                              </div>
                            </div>

                            {c.note && (
                              <div className="text-[11px] italic" style={{ color: 'var(--muted)' }}>
                                “{c.note}”
                              </div>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => (currentUser.role === 'admin' ? toggleLike(c) : undefined)}
                                  className={`px-2.5 py-1 rounded-full text-[10px] font-semibold flex items-center gap-1 ${currentUser.role === 'admin' ? 'cursor-pointer' : 'opacity-80 cursor-default'}`}
                                  style={{
                                    background: c.like_metehan ? 'rgba(236,72,153,0.18)' : 'var(--surface-solid)',
                                    color: c.like_metehan ? '#EC4899' : 'var(--muted)',
                                    border: `1px solid ${c.like_metehan ? '#EC4899' : 'var(--border)'}`,
                                  }}
                                >
                                  <Heart className="w-3 h-3" fill={c.like_metehan ? 'currentColor' : 'none'} />
                                  <span>Metehan</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => (currentUser.role === 'partner' ? toggleLike(c) : undefined)}
                                  className={`px-2.5 py-1 rounded-full text-[10px] font-semibold flex items-center gap-1 ${currentUser.role === 'partner' ? 'cursor-pointer' : 'opacity-80 cursor-default'}`}
                                  style={{
                                    background: c.like_ilayda ? 'rgba(236,72,153,0.18)' : 'var(--surface-solid)',
                                    color: c.like_ilayda ? '#EC4899' : 'var(--muted)',
                                    border: `1px solid ${c.like_ilayda ? '#EC4899' : 'var(--border)'}`,
                                  }}
                                >
                                  <Heart className="w-3 h-3" fill={c.like_ilayda ? 'currentColor' : 'none'} />
                                  <span>İlayda</span>
                                </button>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => submitPurchase(true, c)}
                                  className="px-2.5 py-1 rounded-full text-[10px] font-semibold cursor-pointer"
                                  style={{ background: 'rgba(16,185,129,0.16)', color: '#10B981' }}
                                >
                                  Bunu Aldık ✓
                                </button>
                                {c.product_id && (
                                  <button
                                    type="button"
                                    onClick={() => refreshCand(c)}
                                    disabled={refreshingCandId === c.id}
                                    className="p-1.5 rounded-full cursor-pointer disabled:opacity-50"
                                    style={{ background: 'var(--surface-solid)', color: 'var(--muted)' }}
                                    title="Fiyatı güncelle"
                                  >
                                    <RefreshCw className={`w-3 h-3 ${refreshingCandId === c.id ? 'animate-spin' : ''}`} />
                                  </button>
                                )}
                                {c.url && (
                                  <a
                                    href={c.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="p-1.5 rounded-full"
                                    style={{ background: 'var(--surface-solid)', color: 'var(--ink)' }}
                                    title="Mağazada aç"
                                  >
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={() => deleteCand(c)}
                                  className="p-1.5 rounded-full cursor-pointer"
                                  style={{ background: 'var(--surface-solid)', color: 'var(--danger)' }}
                                  title="Adayı sil"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
