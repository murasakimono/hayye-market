import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  Bot,
  Calendar,
  Camera,
  Check,
  Clock,
  Coins,
  Compass,
  CreditCard,
  ExternalLink,
  Flame,
  FolderPlus,
  Gamepad2,
  Gift,
  Globe,
  Heart,
  Home,
  Layers,
  LayoutGrid,
  Menu,
  Minus,
  Package,
  Palette,
  RefreshCw,
  Scale,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Sparkles,
  Square,
  Store,
  Ticket,
  Trash2,
  TrendingDown,
  Truck,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { api, isTauri } from './api';
import { BoutiquesView } from './BoutiquesView';
import { CeyizHub } from './components/CeyizHub';
import { UnifiedHub } from './UnifiedHub';
import { StyleStudioModal } from './StyleStudioModal';
import { AuthGate } from './components/AuthGate';
import { CompareModal } from './components/CompareModal';
import { GamesHub } from './components/GamesHub';
import { GroupHub } from './components/GroupHub';
import { GuideModal } from './components/GuideModal';
import { PublicListView } from './components/PublicListView';
import { ScreenshotFinderModal } from './components/ScreenshotFinderModal';
import { SizeChartPanel, isFashionProduct } from './components/SizeChartPanel';
import { SuperDiscover } from './components/SuperDiscover';
import { UrlPreviewModal, type UrlPreviewData } from './components/UrlPreviewModal';
import { VaultFinanceHub } from './components/VaultFinanceHub';
import { extractAmbientColor } from './colorExtract';
import { CommandPalette, PaletteIcons } from './components/CommandPalette';
import { OdometerPrice } from './components/OdometerPrice';
import { PriceChart } from './components/PriceChart';
import { SettingsModal } from './components/SettingsModal';
import {
  FREE_SHIPPING_THRESHOLDS,
  findPerfumeDupe,
  getCargoTrackUrl,
  getUpcomingCampaigns,
} from './data/campaigns';
import { sound } from './sound';
import { THEMES, applyThemeToDom } from './themes';
import { SurpriseRadarPanel } from './components/SurpriseRadarPanel';
import { HayyeMonogram, type MonogramMood } from './components/HayyeMonogram';
import {
  type AuthUser,
  type DiscoverArchiveItem,
  type DiscoverItem,
  type EventItem,
  type FolderItem,
  type HealthStatus,
  type InviteCode,
  type MarketRates,
  type ProductDetail,
  type SearchCandidate,
  type SniperWatch,
  type UsedAiAnalysis,
  fmtTry,
  fmtUsd,
} from './types';

type DockTab = 'discover' | 'boutiques' | 'stage' | 'gallery' | 'radar' | 'kasa' | 'group' | 'games' | 'shared' | 'ceyiz' | 'moodboard' | 'orders';
type DiscoverCategory = 'all' | 'personal' | 'flash' | 'tech' | 'fashion' | 'cosmetics' | 'home';
type StageCategory = 'all' | 'radar' | 'konser' | 'tiyatro' | 'standup' | 'tickets';
type CurrencyMode = 'TRY' | 'USD' | 'GOLD' | 'DONER';

function daysSince(iso: string | null): number {
  if (!iso) return 999;
  const ms = Date.now() - new Date(iso).getTime();
  return Math.max(0, Math.floor(ms / 86_400_000));
}

function voteLabel(v: string): { text: string; color: string; bg: string } {
  if (v === 'buy') return { text: 'Al', color: '#10B981', bg: 'rgba(16,185,129,0.18)' };
  if (v === 'wait') return { text: 'Bekle', color: '#F59E0B', bg: 'rgba(245,158,11,0.16)' };
  if (v === 'pass') return { text: 'Pas', color: '#F43F5E', bg: 'rgba(244,63,94,0.16)' };
  return { text: '—', color: 'var(--muted)', bg: 'var(--surface-2)' };
}

function inditexWaveHint(p: ProductDetail): { wave: string; advice: string } | null {
  // Y12: Sezon / SINT paneli yalnızca Inditex grubu mağazalarında gösterilir
  const isInditex = /zara\.com|bershka\.com|stradivarius\.com|pullandbear\.com|massimodutti\.com|oysho\.com/i.test(
    p.primary_url || ''
  );
  if (!isInditex) return null;
  const inStockCount = p.sizes.filter((s) => s.in_stock).length;
  const totalSizes = p.sizes.length;
  const drop = p.discount_verdict.pct_vs_avg;
  if (drop <= -40) {
    return {
      wave: '3. Dalga Final İndirim',
      advice: 'Maksimum indirim bandında — beden tükenmeden hemen değerlendir.',
    };
  }
  if (drop <= -18) {
    return {
      wave: '2. Dalga İndirim (%20–40)',
      advice:
        totalSizes > 0 && inStockCount <= 2
          ? 'Sadece 1–2 beden kaldı; sonraki dalgayı beklemek riskli.'
          : '2. dalgada; stok bolsa 2–3 hafta içinde ek düşüş gelebilir.',
    };
  }
  return {
    wave: 'Sezon / SINT İzleme (07:00–09:00)',
    advice:
      totalSizes > 0 && inStockCount === 0
        ? 'İade kaynaklı tekil beden stokları sabah 07:00–09:00 arasında düşer.'
        : 'Normal sezon fiyatı — hedef fiyat veya sezon başlangıcı için takipte.',
  };
}

export default function App() {
  const [rates, setRates] = useState<MarketRates>({
    usd_try: 35.2,
    eur_try: 38.4,
    gold_gram_try: 3050,
    updated_at: '',
  });
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [products, setProducts] = useState<ProductDetail[]>([]);
  const [discoverItems, setDiscoverItems] = useState<DiscoverItem[]>([]);
  const [archiveDeals, setArchiveDeals] = useState<DiscoverArchiveItem[]>([]);
  const [discoverLoading, setDiscoverLoading] = useState(false);
  const [discoverCat, setDiscoverCat] = useState<DiscoverCategory>('all');
  const [discoverQuery, setDiscoverQuery] = useState('');
  const [discoverMin, setDiscoverMin] = useState('');
  const [discoverMax, setDiscoverMax] = useState('');
  const [events, setEvents] = useState<EventItem[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [stageCat, setStageCat] = useState<StageCategory>('all');
  const [stageQuery, setStageQuery] = useState('');
  const [modalTab, setModalTab] = useState<'overview' | 'vault' | 'used'>('overview');
  const [travelRewardPct, setTravelRewardPct] = useState(12);
  const [travelServicePct, setTravelServicePct] = useState(7);
  const [travelTaxFree, setTravelTaxFree] = useState(false);
  const [activeTab, setActiveTab] = useState<DockTab>('gallery');
  const [showSecretOnly, setShowSecretOnly] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [modalAmbientGlow, setModalAmbientGlow] = useState('rgba(16, 185, 129, 0.22)');
  const [vaultDraft, setVaultDraft] = useState({
    cargo_company: 'HepsiJet',
    cargo_tracking_no: '',
    warranty_months: 24,
    receipt_note: '',
    batch_code: '',
    pao_months: 24,
    foreign_eur_price: '',
  });
  const [activeFolder, setActiveFolder] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [currency, setCurrency] = useState<CurrencyMode>('TRY');
  const [savedTotal, setSavedTotal] = useState<number>(0);
  const [activeTheme, setActiveTheme] = useState<string>('obsidian-aurora');
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const [monthlyBudget, setMonthlyBudget] = useState<number>(15000);
  const [userCards, setUserCards] = useState<string>('Bonus, World, Maximum');
  const [moodIds, setMoodIds] = useState<number[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('hayye_mood_ids') || '[]');
    } catch {
      return [];
    }
  });

  // Search & add
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [candidates, setCandidates] = useState<SearchCandidate[]>([]);
  const [showCandidates, setShowCandidates] = useState(false);
  const [pickingUrl, setPickingUrl] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [sniperWatches, setSniperWatches] = useState<SniperWatch[]>([]);
  const [sniperQuery, setSniperQuery] = useState('');
  const [sniperPlatform, setSniperPlatform] = useState('Sahibinden');
  const [sniperMaxPrice, setSniperMaxPrice] = useState('');
  const [authChecked, setAuthChecked] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [invites, setInvites] = useState<InviteCode[]>([]);
  const [registeredUsers, setRegisteredUsers] = useState<AuthUser[]>([]);
  const [ownerFilter, setOwnerFilter] = useState<'all' | 'mine' | 'partner'>('all');
  const [userCity, setUserCity] = useState<string>('İstanbul');
  const [badges, setBadges] = useState<string[]>([]);
  const [personalNoteInput, setPersonalNoteInput] = useState('');
  const [altOfferUrlInput, setAltOfferUrlInput] = useState('');
  const [altOfferBusy, setAltOfferBusy] = useState(false);
  const [findStoresBusy, setFindStoresBusy] = useState(false);
  const [storeCandidates, setStoreCandidates] = useState<Array<{ store_name: string; title: string; price_try: number; url: string }>>([]);
  const [showAllOffers, setShowAllOffers] = useState(false);
  const [showScreenshotFinder, setShowScreenshotFinder] = useState(false);
  const [showCompare, setShowCompare] = useState(false);
  const [showMobileDrawer, setShowMobileDrawer] = useState(false);
  const [discoverView, setDiscoverView] = useState<'showcase' | 'telegram' | 'flights' | 'aktuel' | 'dh'>('showcase');
  const [urlPreviewOpen, setUrlPreviewOpen] = useState(false);
  const [urlPreviewLoading, setUrlPreviewLoading] = useState(false);
  const [urlPreviewData, setUrlPreviewData] = useState<UrlPreviewData | null>(null);
  const [showAddEvent, setShowAddEvent] = useState(false);
  const [evUrl, setEvUrl] = useState('');
  const [evTitle, setEvTitle] = useState('');
  const [evVenue, setEvVenue] = useState('');
  const [evDate, setEvDate] = useState('');
  const [evCat, setEvCat] = useState<'konser' | 'tiyatro' | 'standup'>('konser');
  const [evBusy, setEvBusy] = useState(false);
  const [showGuide, setShowGuide] = useState<boolean>(() => {
    try {
      return !localStorage.getItem('hayye_guide_seen');
    } catch {
      return false;
    }
  });
  const searchRef = useRef<HTMLInputElement>(null);

  // Modals & tools
  const [showSettings, setShowSettings] = useState(false);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [refreshingId, setRefreshingId] = useState<number | null>(null);
  const [targetInput, setTargetInput] = useState('');
  const [listPriceInput, setListPriceInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [shippingCost, setShippingCost] = useState(0);
  const [installmentRate, setInstallmentRate] = useState(3.2);
  const [aiResult, setAiResult] = useState<Record<number, UsedAiAnalysis>>({});
  const [aiLoadingId, setAiLoadingId] = useState<number | null>(null);
  const [showManualUsed, setShowManualUsed] = useState(false);
  const [manualUsed, setManualUsed] = useState({
    platform: 'Sahibinden',
    title: '',
    price_try: '',
    city: 'İstanbul',
    seller_name: '',
    param_guvende: true,
    has_invoice_box: true,
    photo_count: 6,
    url: '',
  });
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  };

  const loadAll = async () => {
    try {
      const [f, p, sv, st] = await Promise.all([
        api.getFolders(),
        api.getProducts(),
        api.getSavedTotal(),
        api.getAlertSettings(),
      ]);
      setFolders(f);
      setProducts(p);
      setSavedTotal(sv);
      if (st?.active_theme) {
        setActiveTheme(st.active_theme);
        applyThemeToDom(st.active_theme);
      }
      if (st?.monthly_budget_try) setMonthlyBudget(st.monthly_budget_try);
      if (st?.user_cards) setUserCards(st.user_cards);
      if (st?.event_city) setUserCity(st.event_city);
      if (typeof st?.sound_enabled === 'boolean') {
        setSoundOn(st.sound_enabled);
        sound.enabled = st.sound_enabled;
      }
      api.getDiscoverArchive().then(setArchiveDeals).catch(() => {});
      api.getHealthStatus().then(setHealth).catch(() => {});
      api.getSniperWatches().then(setSniperWatches).catch(() => {});
      api.getBadges().then((r) => setBadges(r.badges || [])).catch(() => {});
      if (events.length === 0) {
        api.fetchLiveEvents().then(setEvents).catch(() => {});
      }
    } catch {
      applyThemeToDom(activeTheme);
    }
  };

  useEffect(() => {
    api
      .getAuthStatus()
      .then((st) => {
        setNeedsSetup(st.needs_setup);
        setCurrentUser(st.user);
        setAuthChecked(true);
        if (st.user) {
          loadAll();
        }
      })
      .catch(() => setAuthChecked(true));
    api.getMarketRates().then(setRates).catch(() => {});
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      loadAll();
    }, 30000);
    // Live SSE real-time sync (Tauri desktop local bridge)
    let es: EventSource | null = null;
    if (isTauri()) try {
      es = new EventSource('http://127.0.0.1:47821/api/events');
      es.onmessage = (ev) => {
        const msg = String(ev.data || '');
        if (msg.startsWith('events_updated')) {
          const parts = msg.split(':');
          api.fetchLiveEvents().then(setEvents).catch(() => {});
          notify(
            parts.length >= 3
              ? `✓ ${parts[1]}: ${parts[2]} canlı etkinlik çekilip Sahne'ye eklendi!`
              : 'Arka plan bilet taraması yeni etkinlikler yakaladı!'
          );
          return;
        }
        if (msg.startsWith('search_updated')) {
          const cnt = msg.split(':')[1] || '';
          api.getWebviewSearchResults().then((wv) => {
            if (wv.length > 0) {
              setCandidates((prev) => {
                const urls = new Set(prev.map((x) => x.url));
                const merged = [...wv.filter((x) => !urls.has(x.url)), ...prev];
                return merged.sort((a, b) => a.price_try - b.price_try);
              });
              if (cnt) notify(`✓ Dahili oturum araması ${cnt} canlı ürün çekti.`);
            }
          }).catch(() => {});
          return;
        }
        if (msg.startsWith('session_status:')) {
          const [, src, st, note] = msg.split(':');
          if (st === 'verified') notify(`✓ ${src} oturumu doğrulandı!`);
          else if (st === 'blocked') notify(`✕ ${src}: ${note || 'WAF engeli — Brave eklentisini kullan'}`);
          return;
        }
        if (msg.startsWith('webview_attention:')) {
          const site = msg.replace('webview_attention:', '');
          notify(`⚠ ${site} oturum/doğrulama istiyor — Ayarlar → Bağlı Hesaplar'dan 1 kez giriş yap.`);
          return;
        }
        sound.playChime();
        loadAll();
      };
    } catch {
      // Outside bridge
    }
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        sound.playClick();
        setShowPalette((v) => !v);
      }
      if (e.key === 'Escape') {
        setShowCandidates(false);
        setShowThemeMenu(false);
        setShowPalette(false);
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearInterval(timer);
      es?.close();
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // iPhone / Android Paylaş (Share Target / iOS Shortcut ?share_url=...) otomatik ürün yakalama
  useEffect(() => {
    if (!currentUser || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('share_url') || params.get('url') || params.get('share_text') || '';
    const match = raw.match(/https?:\/\/[^\s]+/i);
    if (!match) return;
    const sharedUrl = match[0].trim();
    window.history.replaceState({}, '', window.location.pathname);
    notify('Paylaşılan ürün listene ekleniyor...');
    api
      .trackFromUrl(activeFolder ?? 1, sharedUrl)
      .then(async (pid) => {
        await loadAll();
        setSelectedId(pid);
        notify('✓ Paylaşılan ürün listene eklendi!');
      })
      .catch((err) => notify(`Eklenemedi: ${String(err)}`));
  }, [currentUser?.id]);

  const selected = useMemo(
    () => products.find((p) => p.id === selectedId) ?? null,
    [products, selectedId]
  );

  useEffect(() => {
    if (selected) {
      setTargetInput(selected.target_price_try ? String(Math.round(selected.target_price_try)) : '');
      setNoteInput(selected.shared_note || '');
      setPersonalNoteInput(selected.personal_note || '');
      setStoreCandidates([]);
      setShowAllOffers(false);
      setVaultDraft({
        cargo_company: selected.cargo_company || 'HepsiJet',
        cargo_tracking_no: selected.cargo_tracking_no || '',
        warranty_months: selected.warranty_months || 24,
        receipt_note: selected.receipt_note || '',
        batch_code: selected.batch_code || '',
        pao_months: selected.pao_months || 24,
        foreign_eur_price: selected.foreign_eur_price ? String(selected.foreign_eur_price) : '',
      });
      extractAmbientColor(selected.image_url, selected.title).then(setModalAmbientGlow);
      // v10.8.0 Faz B: N6 Şikayetvar Karnesi + N1 Mağaza Bazlı Beden eşleşmesi
      setStoreComplaint(null);
      setMatchedStoreSize(null);
      try {
        const host = selected.primary_url ? new URL(selected.primary_url).hostname.replace(/^www\./, '').replace(/^m\./, '') : '';
        if (host) {
          api.getStoreComplaint(host).then((r) => setStoreComplaint(r.complaint || null)).catch(() => {});
          api.getStoreSizes().then((r) => {
            const hit = (r.items || []).find((x) => x.store_host === host || host.endsWith(x.store_host));
            if (hit) setMatchedStoreSize(hit);
          }).catch(() => {});
        }
      } catch {}
    }
  }, [selected?.id]);

  const toggleMood = (id: number) => {
    setMoodIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(-8);
      localStorage.setItem('hayye_mood_ids', JSON.stringify(next));
      return next;
    });
  };

  const handleSelectTheme = async (themeId: string) => {
    setActiveTheme(themeId);
    applyThemeToDom(themeId);
    setShowThemeMenu(false);
    try {
      await api.setActiveTheme(themeId);
      const t = THEMES.find((x) => x.id === themeId);
      notify(`Tema güncellendi: ${t?.name} (iPhone & Eklenti senkron)`);
    } catch {
      // Preview mode
    }
  };

  const loadDiscover = async () => {
    setDiscoverLoading(true);
    try {
      const items = await api.fetchDiscoverDeals();
      setDiscoverItems(items);
    } catch (err) {
      notify(String(err));
    } finally {
      setDiscoverLoading(false);
    }
  };

  const loadEvents = async () => {
    setEventsLoading(true);
    try {
      const list = await api.fetchLiveEvents();
      setEvents(list);
    } catch (err) {
      notify(String(err));
    } finally {
      setEventsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'discover' && discoverItems.length === 0 && !discoverLoading) {
      loadDiscover();
    }
    if (activeTab === 'stage' && events.length === 0 && !eventsLoading) {
      loadEvents();
    }
  }, [activeTab]);

  // Mobil PWA: Uygulamaya geri dönünce (Kestirme sonrası) otomatik yenile + Aşağı çekip yenile (Pull-to-Refresh)
  const triggerSoftRefresh = async (showToast = false) => {
    const now = Date.now();
    if (!showToast && now - lastAutoRefreshRef.current < 2500) return;
    lastAutoRefreshRef.current = now;
    setManualRefreshing(true);
    try {
      await loadAll();
      if (showToast) notify('Liste güncellendi ✓');
    } finally {
      setManualRefreshing(false);
    }
  };

  useEffect(() => {
    // ?spotify=ok&count=N veya ?p=<id> deep-link yakala
    const sp = new URLSearchParams(window.location.search);
    const spot = sp.get('spotify');
    if (spot) {
      if (spot === 'ok') {
        const cnt = sp.get('count') || '0';
        notify(`🎵 Spotify'dan ${cnt} sanatçı Sahne radarına eklendi ✓`);
      } else if (spot !== 'cancel') {
        notify(`Spotify bağlantısı tamamlanamadı (${spot}).`);
      }
      sp.delete('spotify');
      sp.delete('count');
      const clean = `${window.location.pathname}${sp.toString() ? `?${sp.toString()}` : ''}`;
      window.history.replaceState({}, '', clean);
    }
    const gm = sp.get('gmail');
    if (gm) {
      notify(gm === 'ok' ? '📬 Gmail bağlandı! Hayye Merkez → Siparişler sekmesinden çekebilirsin ✓' : `Gmail bağlantısı tamamlanamadı (${gm}).`);
      sp.delete('gmail');
      const clean = `${window.location.pathname}${sp.toString() ? `?${sp.toString()}` : ''}`;
      window.history.replaceState({}, '', clean);
    }
    const deepPid = Number(sp.get('p') || 0);
    if (deepPid > 0) {
      setSelectedId(deepPid);
      sp.delete('p');
      const clean = `${window.location.pathname}${sp.toString() ? `?${sp.toString()}` : ''}`;
      window.history.replaceState({}, '', clean);
    }

    const onVisible = () => {
      if (document.visibilityState === 'visible') triggerSoftRefresh(false);
    };
    const onFocus = () => triggerSoftRefresh(false);
    const onTouchStart = (e: TouchEvent) => {
      // N-3: Herhangi bir modal açıkken pull-to-refresh devre dışı
      if (document.querySelector('.fixed.inset-0')) {
        pullStartYRef.current = null;
        return;
      }
      if (window.scrollY <= 2 && e.touches.length === 1) {
        pullStartYRef.current = e.touches[0].clientY;
      } else {
        pullStartYRef.current = null;
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (pullStartYRef.current == null || e.touches.length !== 1) return;
      const dy = e.touches[0].clientY - pullStartYRef.current;
      if (dy > 12 && window.scrollY <= 2) {
        setPullDist(Math.min(90, dy));
      } else {
        setPullDist(0);
      }
    };
    const onTouchEnd = () => {
      if (pullStartYRef.current != null) {
        setPullDist((prev) => {
          if (prev >= 68) triggerSoftRefresh(true);
          return 0;
        });
      }
      pullStartYRef.current = null;
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onFocus);
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, []);

  // N-2: Kuyrukta bekleyen ürün varsa ilk 2 dk 4 sn'de bir, sonra 30 sn'de bir yokla; arka planda duraklat
  useEffect(() => {
    const hasPending = products.some(
      (p) => p.last_scrape_status === 'waiting_brave' || p.last_scrape_status === 'waiting_pc'
    );
    if (!hasPending) return;
    let ticks = 0;
    let timer: number | null = null;
    const scheduleNext = () => {
      const delay = ticks < 30 ? 4000 : 30000;
      timer = window.setTimeout(async () => {
        if (document.visibilityState === 'visible') {
          ticks++;
          await loadAll().catch(() => {});
        }
        scheduleNext();
      }, delay);
    };
    scheduleNext();
    return () => {
      if (timer != null) window.clearTimeout(timer);
    };
  }, [products]);

  const handleEventVote = async (
    eventId: string,
    who: 'metehan' | 'ilayda',
    vote: string,
    ticketBought?: boolean | null
  ) => {
    try {
      sound.playClick();
      await api.setEventVote(eventId, who, vote, ticketBought);
      setEvents((prev) =>
        prev.map((ev) =>
          ev.id === eventId
            ? {
                ...ev,
                vote_metehan: who === 'metehan' ? vote : ev.vote_metehan,
                vote_ilayda: who === 'ilayda' ? vote : ev.vote_ilayda,
                ticket_bought:
                  ticketBought !== undefined && ticketBought !== null ? ticketBought : ev.ticket_bought,
              }
            : ev
        )
      );
    } catch (err) {
      notify(String(err));
    }
  };

  const filteredEvents = useMemo(() => {
    const q = stageQuery.trim().toLowerCase();
    return events.filter((ev) => {
      if (stageCat === 'radar' && !ev.matches_radar) return false;
      if (stageCat === 'tickets' && !ev.ticket_bought) return false;
      if (stageCat === 'konser' && !['concert', 'festival', 'konser'].includes(ev.category.toLowerCase())) return false;
      if (stageCat === 'tiyatro' && !['theater', 'tiyatro'].includes(ev.category.toLowerCase())) return false;
      if (stageCat === 'standup' && !['standup', 'stand-up'].includes(ev.category.toLowerCase())) return false;
      if (q && !(ev.title + ' ' + ev.venue + ' ' + ev.source).toLowerCase().includes(q)) return false;
      return true;
    });
  }, [events, stageCat, stageQuery]);

  const radarEventCount = useMemo(
    () => events.filter((ev) => ev.matches_radar).length,
    [events]
  );

  const filteredDiscover = useMemo(() => {
    const q = discoverQuery.trim().toLowerCase();
    const minV = discoverMin.trim() ? Number(discoverMin) : null;
    const maxV = discoverMax.trim() ? Number(discoverMax) : null;
    return discoverItems.filter((d) => {
      if (discoverCat === 'personal' && !d.matches_personal) return false;
      if (discoverCat === 'flash' && !(d.is_flash_error || d.drop_pct >= 25)) return false;
      if (
        discoverCat !== 'all' &&
        discoverCat !== 'personal' &&
        discoverCat !== 'flash' &&
        d.category !== discoverCat
      ) {
        return false;
      }
      if (q && !(d.title + ' ' + d.brand).toLowerCase().includes(q)) return false;
      if (minV !== null && Number.isFinite(minV) && d.price_try < minV) return false;
      if (maxV !== null && Number.isFinite(maxV) && d.price_try > maxV) return false;
      return true;
    });
  }, [discoverItems, discoverCat, discoverQuery, discoverMin, discoverMax]);

  const handleDiscoverRangeSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = discoverQuery.trim();
    if (!q) return;
    setDiscoverLoading(true);
    sound.playClick();
    try {
      const live = await api.searchLiveTr(q);
      const minV = discoverMin.trim() ? Number(discoverMin) : 0;
      const maxV = discoverMax.trim() ? Number(discoverMax) : 99_999_999;
      const mapped: DiscoverItem[] = live
        .filter((c) => c.price_try >= minV && c.price_try <= maxV)
        .map((c, i) => ({
          id: `live-${Date.now()}-${i}`,
          title: c.title,
          brand: c.store_name,
          category: 'all',
          price_try: c.price_try,
          drop_pct: 12,
          heat_score: 78,
          image_url: c.image_url,
          url: c.url,
          source: `${c.source} (Canlı Arama)`,
          is_flash_error: false,
          matches_personal: true,
          offer_count: c.offer_count || 1,
        }));
      if (mapped.length > 0) {
        setDiscoverItems((prev) => [...mapped, ...prev.filter((x) => !x.id.startsWith('live-'))]);
        setDiscoverCat('all');
        notify(`${mapped.length} canlı ürün fiyat bandında bulundu.`);
      } else {
        notify('Bu fiyat aralığında canlı sonuç bulunamadı.');
      }
    } catch (err) {
      notify(String(err));
    } finally {
      setDiscoverLoading(false);
    }
  };

  const [stageVisibleCount, setStageVisibleCount] = useState(20);
  const [showUnifiedHub, setShowUnifiedHub] = useState(false);
  const [showStyleStudio, setShowStyleStudio] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const [storeComplaint, setStoreComplaint] = useState<{ brand_name: string; score: number | null; complaint_count: number; solved_pct: number | null; url: string } | null>(null);
  const [matchedStoreSize, setMatchedStoreSize] = useState<{ store_host: string; size_label: string; fit_note: string } | null>(null);
  const [manualRefreshing, setManualRefreshing] = useState(false);
  const [pullDist, setPullDist] = useState(0);
  const lastAutoRefreshRef = useRef(0);
  const pullStartYRef = useRef<number | null>(null);
  const top5Drops = useMemo(
    () => [...discoverItems].filter((d) => Math.round(d.drop_pct || 0) > 0).sort((a, b) => b.drop_pct - a.drop_pct).slice(0, 5),
    [discoverItems]
  );

  const handleSaveDiscover = async (d: DiscoverItem, askIlayda: boolean) => {
    try {
      const folderId =
        d.category === 'fashion' ? 2 : d.category === 'cosmetics' ? 3 : d.category === 'home' ? 5 : 1;
      const pid = await api.trackFromCandidate(folderId, {
        title: d.title,
        price_try: d.price_try,
        store_name: d.brand || 'Akakçe',
        url: d.url,
        image_url: d.image_url,
        source: d.source,
        offer_count: d.offer_count,
      });
      if (askIlayda) {
        await api.setProductVote(pid, 'metehan', 'buy', `Keşfet'te -%${Math.round(d.drop_pct)} düşmüş!`);
      }
      await loadAll();
      notify(askIlayda ? 'Ortak Panoya gönderildi (İlayda telefondan görebilir)!' : 'Koleksiyona eklendi!');
    } catch (err) {
      notify(String(err));
    }
  };

  const folderProducts = useMemo(() => {
    const base = showSecretOnly ? products.filter((p) => p.is_secret_gift) : products;
    if (activeFolder === null) return base;
    return base.filter((p) => p.folder_id === activeFolder);
  }, [products, activeFolder, showSecretOnly]);

  // Free shipping bundle opportunity detector (same store >= 2 items)
  const shippingBundles = useMemo(() => {
    const byStore = new Map<string, { count: number; total: number }>();
    for (const p of products) {
      const st = p.offers[0]?.store_name;
      if (!st || p.best_new_try <= 0) continue;
      const cur = byStore.get(st) || { count: 0, total: 0 };
      cur.count += 1;
      cur.total += p.best_new_try;
      byStore.set(st, cur);
    }
    return Array.from(byStore.entries())
      .filter(([, v]) => v.count >= 2)
      .map(([store, v]) => {
        const thresh = FREE_SHIPPING_THRESHOLDS[store] ?? 1000;
        const missing = Math.max(0, thresh - v.total);
        return { store, count: v.count, total: v.total, thresh, missing };
      })
      .slice(0, 3);
  }, [products]);

  const upcomingCampaigns = useMemo(() => getUpcomingCampaigns(), []);

  const radarProducts = useMemo(() => {
    return products.filter((p) => {
      const isDip =
        p.discount_verdict.status === 'GENUINE_DIP' || p.discount_verdict.status === 'GENUINE_DROP';
      const wanted = p.tracked_sizes
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);
      const sizeInStock = p.sizes.some((s) => s.in_stock && wanted.includes(s.size.toUpperCase()));
      const hotUsed =
        p.best_used_try !== null && p.best_new_try > 0 && p.best_used_try <= p.best_new_try * 0.8;
      const refundDrop =
        p.purchased_price_try !== null &&
        daysSince(p.purchased_at) <= 14 &&
        p.best_new_try > 0 &&
        p.best_new_try < p.purchased_price_try - 25;
      const snapDrop =
        p.snapshot_price_try !== null &&
        p.best_new_try > 0 &&
        p.best_new_try <= p.snapshot_price_try * 0.94;
      return isDip || sizeInStock || hotUsed || refundDrop || snapDrop;
    });
  }, [products]);

  const purchasedProducts = useMemo(
    () => products.filter((p) => p.purchased_price_try !== null),
    [products]
  );

  const moodProducts = useMemo(() => {
    const picked = products.filter((p) => moodIds.includes(p.id));
    return picked.length > 0 ? picked : products.slice(0, 6);
  }, [products, moodIds]);

  const committedSharedSpend = useMemo(() => {
    return products
      .filter((p) => p.purchased_price_try !== null || (p.vote_metehan === 'buy' && p.vote_ilayda === 'buy'))
      .reduce((acc, p) => acc + (p.purchased_price_try ?? p.best_new_try ?? 0), 0);
  }, [products]);

  const basketTotals = useMemo(() => {
    const newSum = folderProducts.reduce((acc, p) => acc + (p.best_new_try || 0), 0);
    const mixedSum = folderProducts.reduce(
      (acc, p) =>
        acc + (p.best_used_try && p.best_used_try < p.best_new_try ? p.best_used_try : p.best_new_try || 0),
      0
    );
    return { newSum, mixedSum, diff: Math.max(0, newSum - mixedSum) };
  }, [folderProducts]);

  const fmtPrice = (tryVal: number) => {
    if (currency === 'USD') return fmtUsd(tryVal / Math.max(1, rates.usd_try));
    if (currency === 'GOLD') return `${(tryVal / Math.max(100, rates.gold_gram_try)).toFixed(2)} gr`;
    if (currency === 'DONER') return `${(tryVal / 200).toFixed(1)} 🥙`;
    return fmtTry(tryVal);
  };

  const cycleCurrency = () =>
    setCurrency((c) => (c === 'TRY' ? 'USD' : c === 'USD' ? 'GOLD' : c === 'GOLD' ? 'DONER' : 'TRY'));

  const handleSearchOrUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    if (q.startsWith('http://') || q.startsWith('https://')) {
      setShowCandidates(false);
      setUrlPreviewOpen(true);
      setUrlPreviewLoading(true);
      setUrlPreviewData(null);
      try {
        const prev = await api.previewUrl(q);
        setUrlPreviewData(prev);
      } catch (err) {
        setUrlPreviewData({
          ok: false,
          waf_site: true,
          url: q,
          store_name: 'Mağaza',
          title: q.slice(0, 80),
          price_try: 0,
          image_url: '',
          note: `Önizleme alınamadı (${String(err)}). Onaylarsan arka planda eklenecek.`,
        });
      } finally {
        setUrlPreviewLoading(false);
      }
      return;
    }

    setSearching(true);
    setShowCandidates(true);
    try {
      const res = await api.searchLiveTr(q);
      setCandidates(res);
    } catch (err) {
      notify(String(err));
    } finally {
      setSearching(false);
    }
  };

  const handlePickCandidate = async (c: SearchCandidate) => {
    if (pickingUrl) return;
    setPickingUrl(c.url);
    try {
      const pid = await api.trackFromCandidate(activeFolder ?? 1, c);
      setShowCandidates(false);
      setQuery('');
      await loadAll();
      setSelectedId(pid);
      notify(`Takibe alındı: ${c.title.slice(0, 42)}`);
    } catch (err) {
      notify(String(err));
    } finally {
      setPickingUrl(null);
    }
  };

  const handleRefresh = async (p: ProductDetail) => {
    setRefreshingId(p.id);
    try {
      const msg = await api.refreshProduct(p.id);
      await loadAll();
      notify(msg);
    } catch (err) {
      notify(String(err));
    } finally {
      setRefreshingId(null);
    }
  };

  const handleSnapshotAll = async () => {
    try {
      const n = await api.freezePriceSnapshots();
      await loadAll();
      notify(`${n} ürünün referans fiyatı donduruldu.`);
    } catch (err) {
      notify(String(err));
    }
  };

  const handleVote = async (pid: number, who: 'metehan' | 'ilayda', vote: string, note?: string) => {
    try {
      await api.setProductVote(pid, who, vote, note);
      await loadAll();
    } catch (err) {
      notify(String(err));
    }
  };

  const handleToggleSize = async (p: ProductDetail, sz: string) => {
    const cur = p.tracked_sizes
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const exists = cur.some((s) => s.toUpperCase() === sz.toUpperCase());
    const next = exists ? cur.filter((s) => s.toUpperCase() !== sz.toUpperCase()) : [...cur, sz];
    await api.setTrackedSizes(p.id, next.join(', '));
    await loadAll();
    notify(exists ? `${sz} beden takibi kaldırıldı.` : `${sz} beden stoğa girince haber verilecek.`);
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    try {
      const id = await api.createFolder(newFolderName.trim());
      setNewFolderName('');
      setNewFolderOpen(false);
      await loadAll();
      setActiveFolder(id);
    } catch (err) {
      notify(String(err));
    }
  };

  const handleMarkPurchased = async (p: ProductDetail) => {
    if (p.purchased_price_try !== null) {
      await api.markPurchased(p.id, null);
      await loadAll();
      notify('Sipariş işareti kaldırıldı.');
    } else {
      await api.markPurchased(p.id, p.best_new_try);
      if (p.discount_verdict.avg_30d_try > p.best_new_try) {
        await api.recordSavings(p.discount_verdict.avg_30d_try - p.best_new_try);
      }
      await loadAll();
      notify('Alındı olarak işaretlendi.');
    }
  };

  const handleAnalyzeUsed = async (uId: number, title: string, price: number, newRetail: number) => {
    setAiLoadingId(uId);
    try {
      const res = await api.analyzeUsedWithOllama(title, title, price, newRetail);
      setAiResult((prev) => ({ ...prev, [uId]: res }));
    } catch (err) {
      notify(String(err));
    } finally {
      setAiLoadingId(null);
    }
  };

  const handleAddManualUsed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !manualUsed.title || !manualUsed.price_try) return;
    try {
      await api.addManualUsed({
        product_id: selected.id,
        platform: manualUsed.platform,
        title: manualUsed.title,
        price_try: Number(manualUsed.price_try),
        city: manualUsed.city,
        seller_name: manualUsed.seller_name || 'Bireysel',
        param_guvende: manualUsed.param_guvende,
        has_invoice_box: manualUsed.has_invoice_box,
        photo_count: Number(manualUsed.photo_count) || 3,
        url: manualUsed.url || selected.primary_url,
      });
      setShowManualUsed(false);
      setManualUsed({ ...manualUsed, title: '', price_try: '', url: '' });
      await loadAll();
      notify('2. el ilan eklendi.');
    } catch (err) {
      notify(String(err));
    }
  };

  const displayedList =
    activeTab === 'radar'
      ? radarProducts
      : activeTab === 'orders'
      ? purchasedProducts
      : activeTab === 'moodboard'
      ? moodProducts
      : folderProducts;

  const filteredByOwner = useMemo(() => {
    if (!currentUser || ownerFilter === 'all') return displayedList;
    if (ownerFilter === 'mine') {
      return displayedList.filter((p) => (p.workspace_id ?? 1) === currentUser.id);
    }
    return displayedList.filter((p) => (p.workspace_id ?? 1) !== currentUser.id);
  }, [displayedList, currentUser, ownerFilter]);

  const waveInfo = selected ? inditexWaveHint(selected) : null;

  const publicListMatch =
    typeof window !== 'undefined'
      ? window.location.pathname.match(/^\/liste\/([A-Za-z0-9_-]+)/)
      : null;
  if (publicListMatch) {
    return <PublicListView code={publicListMatch[1]} />;
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center text-xs" style={{ background: '#080A0D', color: '#8F96A3' }}>
        Hayye Market yükleniyor...
      </div>
    );
  }

  if (needsSetup || !currentUser) {
    return (
      <AuthGate
        needsSetup={needsSetup}
        onAuthenticated={(u, isNewSignup) => {
          setCurrentUser(u);
          setNeedsSetup(false);
          setAuthChecked(true);
          if (isNewSignup) {
            setShowGuide(true);
          }
          setTimeout(() => loadAll(), 50);
        }}
      />
    );
  }

  const hasPartner = currentUser.role === 'admin' || currentUser.role === 'partner';

  return (
    <div className="min-h-screen flex flex-col pb-28 relative">
      {/* Live Animated Atmospheric Mesh Background + Tactile Grain */}
      <div className="hayye-mesh-bg" aria-hidden="true">
        <div className="hayye-orb hayye-orb-1" />
        <div className="hayye-orb hayye-orb-2" />
        <div className="hayye-orb hayye-orb-3" />
        <div className="hayye-theme-art" aria-hidden="true" />
      </div>
      <div className="hayye-grain" aria-hidden="true" />

      {/* Editorial Liquid Glass Header (Unified Custom Frameless Titlebar) */}
      <header
        onMouseDown={(e) => {
          if (e.button === 0 && !(e.target as HTMLElement).closest('button, input, a, form')) {
            api.windowStartDragging().catch(() => {});
          }
        }}
        onDoubleClick={(e) => {
          if (!(e.target as HTMLElement).closest('button, input, a, form')) {
            api.windowToggleMaximize().catch(() => {});
          }
        }}
        className="sticky top-0 z-30 px-3 sm:px-5 pb-2.5 sm:pb-3 safe-top select-none"
        style={{
          background: 'color-mix(in srgb, var(--surface-solid) 95%, transparent)',
          borderBottom: '1px solid var(--border)',
        }}
      >
        <div className="max-w-[1440px] mx-auto flex flex-wrap md:flex-nowrap items-center justify-between gap-2 sm:gap-4">
          {/* Brand */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0 min-w-0">
            <motion.img
              whileHover={{ rotate: -4, scale: 1.06 }}
              transition={{ type: 'spring', stiffness: 400, damping: 20 }}
              src="/hayye-icon.png"
              alt="Hayye Market"
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl shadow-lg shrink-0"
              style={{ border: '1px solid var(--border-strong)' }}
            />
            <div className="min-w-0">
              <div className="font-editorial text-lg sm:text-2xl leading-none tracking-tight truncate">Hayye Market</div>
              <div className="flex items-center gap-1.5 sm:gap-2 mt-0.5 text-[10px] font-mono-num" style={{ color: 'var(--muted)' }}>
                <span className="inline-flex items-center gap-1" style={{ color: 'var(--accent)' }}>
                  <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: 'var(--accent)' }} />
                  <span className="hidden sm:inline">CANLI</span>
                </span>
                <span>${rates.usd_try.toFixed(1)}</span>
                <span>Au {Math.round(rates.gold_gram_try)}₺</span>
                {health && (
                  <>
                    <span
                      className="hidden sm:inline"
                      title={health.pc_online ? 'PC Ev-IP Kazıyıcı Çevrimiçi' : 'PC Motoru Çevrimdışı'}
                      style={{ color: health.pc_online ? 'var(--accent)' : 'var(--muted)' }}
                    >
                      PC {health.pc_online ? '✓' : '○'}
                    </span>
                    <span
                      className="hidden sm:inline"
                      title={health.brave_online ? 'Brave Aktif Kazıyıcı Çevrimiçi' : 'Brave Eklentisi Çevrimdışı'}
                      style={{ color: health.brave_online ? 'var(--accent)' : 'var(--muted)' }}
                    >
                      Brave {health.brave_online ? '✓' : '○'}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Centered Floating Search Pill (Full-width row 2 on mobile for thumb comfort) */}
          <div className="relative order-last md:order-none w-full md:w-auto md:flex-1 max-w-2xl mx-auto">
            <form onSubmit={handleSearchOrUrl} className="relative flex items-center">
              <Search className="w-4 h-4 absolute left-4 pointer-events-none" style={{ color: 'var(--muted)' }} />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ürün ara (Zara, Flaw, RTX 5070, Dyson...) veya link yapıştır  ⌘K"
                className="w-full rounded-full pl-11 pr-36 py-2.5 text-sm focus:outline-none transition"
                style={{
                  background: 'var(--surface-2)',
                  border: '1px solid var(--border)',
                  color: 'var(--ink)',
                }}
              />
              <button
                type="button"
                onClick={() => setShowScreenshotFinder(true)}
                title="Ekran görüntüsünden ürün bul / ekle"
                className="absolute right-[72px] p-1.5 rounded-full cursor-pointer transition hover:bg-white/10"
                style={{ color: 'var(--accent)' }}
              >
                <Camera className="w-4 h-4" />
              </button>
              <motion.button
                whileTap={{ scale: 0.95 }}
                type="submit"
                disabled={searching}
                className="absolute right-1.5 px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer disabled:opacity-50"
                style={{ background: 'var(--ink)', color: 'var(--bg)' }}
              >
                {searching ? 'Arıyor...' : query.startsWith('http') ? 'Ekle' : 'Ara'}
              </motion.button>
            </form>

            <AnimatePresence>
              {showCandidates && (
                <motion.div
                  onMouseDown={(e) => e.stopPropagation()}
                  initial={{ opacity: 0, y: -8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute left-0 right-0 top-13 z-50 rounded-3xl glass-card shadow-2xl overflow-hidden max-h-[62vh] overflow-y-auto"
                  style={{ background: 'var(--surface-solid)' }}
                >
                  <div className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs" style={{ borderBottom: '1px solid var(--border)', color: 'var(--muted)' }}>
                    <span>Canlı Türkiye Piyasa Sonuçları ({candidates.length})</span>
                    <div className="flex items-center gap-2">
                      {query.trim().length >= 2 && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const msg = await api.deepSearchViaWebview(query.trim());
                              notify(msg);
                            } catch (e) {
                              notify(String(e));
                            }
                          }}
                          className="px-3 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                          style={{ background: 'color-mix(in srgb, var(--accent) 18%, transparent)', color: 'var(--accent)' }}
                        >
                          <Zap className="w-3 h-3" /> Derin Tara (Trendyol • Zara • Sahibinden)
                        </button>
                      )}
                      <button onClick={() => setShowCandidates(false)} className="cursor-pointer">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  {/* Her Şeyi Bulan Akıllı Arama: Kendi Galerinden & Sahne Etkinliklerinden Anında Eşleşmeler */}
                  {query.trim().length >= 2 && (() => {
                    const qLow = query.trim().toLowerCase();
                    const localProds = products.filter((p) => (p.display_name || p.title).toLowerCase().includes(qLow) || p.title.toLowerCase().includes(qLow)).slice(0, 3);
                    const localEvs = events.filter((ev) => ev.title.toLowerCase().includes(qLow) || ev.venue.toLowerCase().includes(qLow)).slice(0, 3);
                    if (localProds.length === 0 && localEvs.length === 0) return null;
                    return (
                      <div className="px-4 py-2.5 space-y-1.5" style={{ background: 'var(--surface-2)', borderBottom: '1px solid var(--border)' }}>
                        {localProds.map((lp) => (
                          <button
                            key={`lp-${lp.id}`}
                            type="button"
                            onClick={() => {
                              setShowCandidates(false);
                              setSelectedId(lp.id);
                            }}
                            className="w-full text-left px-3 py-1.5 rounded-xl text-xs flex items-center justify-between gap-2 hover:bg-white/5 cursor-pointer"
                          >
                            <span className="truncate">📦 <strong>Galerinde:</strong> {lp.display_name || lp.title}</span>
                            <span className="font-mono-num text-[11px] shrink-0" style={{ color: 'var(--accent)' }}>{fmtPrice(lp.best_new_try)}</span>
                          </button>
                        ))}
                        {localEvs.map((le) => (
                          <button
                            key={`le-${le.id}`}
                            type="button"
                            onClick={() => {
                              setShowCandidates(false);
                              setStageQuery(query.trim());
                              setActiveTab('stage');
                            }}
                            className="w-full text-left px-3 py-1.5 rounded-xl text-xs flex items-center justify-between gap-2 hover:bg-white/5 cursor-pointer"
                          >
                            <span className="truncate">🎟️ <strong>Sahne’de:</strong> {le.title}</span>
                            <span className="text-[10px] shrink-0" style={{ color: 'var(--accent)' }}>{le.price_label || 'Gör'}</span>
                          </button>
                        ))}
                      </div>
                    );
                  })()}
                  {searching ? (
                    <div className="p-8 text-center text-xs" style={{ color: 'var(--muted)' }}>
                      Akakçe, Amazon TR ve Vatan canlı taranıyor...
                    </div>
                  ) : candidates.length === 0 ? (
                    <div className="p-8 text-center text-xs" style={{ color: 'var(--muted)' }}>
                      Sonuç bulunamadı. Doğrudan ürün linki de yapıştırabilirsin.
                    </div>
                  ) : (
                    <div>
                      {candidates.map((c, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handlePickCandidate(c)}
                          className="w-full text-left px-5 py-3.5 flex items-center gap-4 cursor-pointer transition hover:bg-white/5"
                          style={{ borderBottom: '1px solid var(--border)' }}
                        >
                          {c.image_url ? (
                            <img src={c.image_url} alt="" className="w-12 h-12 rounded-xl object-cover shrink-0" />
                          ) : (
                            <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}>
                              <ShoppingBag className="w-5 h-5" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-medium truncate">{c.title}</div>
                            <div className="text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>
                              {c.store_name} • {c.source}
                            </div>
                          </div>
                          <div className="font-mono-num text-sm font-semibold shrink-0" style={{ color: 'var(--accent)' }}>
                            {fmtPrice(c.price_try)}
                          </div>
                          <span
                            className="px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0"
                            style={{ background: 'color-mix(in srgb, var(--accent) 16%, transparent)', color: 'var(--accent)' }}
                          >
                            {pickingUrl === c.url ? 'Ekleniyor...' : '+ Takip Et'}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Right Controls: Theme Swatch, Snapshot, Currency */}
          <div className="flex items-center gap-2 shrink-0 relative">
            {savedTotal > 0 && (
              <div
                className="hidden xl:flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-mono-num"
                style={{
                  background: 'color-mix(in srgb, var(--accent) 14%, transparent)',
                  color: 'var(--accent)',
                  border: '1px solid color-mix(in srgb, var(--accent) 30%, transparent)',
                }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                {fmtTry(savedTotal)}
              </div>
            )}

            {/* Quick Theme Switcher */}
            <button
              onClick={() => setShowThemeMenu((v) => !v)}
              title="Canlı Tema Değiştir (Masaüstü + Eklenti + iOS)"
              className="hidden sm:flex px-3 py-2 rounded-full text-xs font-medium items-center gap-1.5 cursor-pointer transition"
              style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
            >
              <Palette className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              <span className="hidden lg:inline">Tema</span>
            </button>

            <AnimatePresence>
              {showThemeMenu && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.96 }}
                  className="absolute right-0 top-12 w-64 max-h-[72vh] overflow-y-auto p-2 rounded-2xl glass-card shadow-2xl z-50 space-y-1"
                  style={{ background: 'var(--surface-solid)' }}
                >
                  {THEMES.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => handleSelectTheme(t.id)}
                      className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-left cursor-pointer transition"
                      style={{
                        background: activeTheme === t.id ? 'var(--surface-2)' : 'transparent',
                        border: activeTheme === t.id ? '1px solid var(--accent)' : '1px solid transparent',
                      }}
                    >
                      <div className="flex -space-x-1">
                        {t.swatch.map((c, i) => (
                          <span key={i} className="w-4 h-4 rounded-full ring-1 ring-black/20" style={{ background: c }} />
                        ))}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{t.name}</div>
                        <div className="text-[10px] truncate" style={{ color: 'var(--muted)' }}>{t.subtitle}</div>
                      </div>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            <button
              onClick={() => {
                sound.playClick();
                setShowPalette(true);
              }}
              title="Komut Paleti: Mini HUD, Ses, Fiyat Dondur, Gizli Hediye (Ctrl+K)"
              className="hidden sm:flex px-3 py-2 rounded-full text-xs font-medium items-center gap-1.5 cursor-pointer transition"
              style={{
                background: showSecretOnly ? 'var(--accent)' : 'var(--surface-2)',
                color: showSecretOnly ? 'var(--accent-ink)' : 'var(--ink)',
                border: '1px solid var(--border)',
              }}
            >
              <Sparkles className="w-3.5 h-3.5" style={{ color: showSecretOnly ? 'var(--accent-ink)' : 'var(--accent)' }} />
              <span className="hidden lg:inline">{showSecretOnly ? 'Gizli Hediye' : 'Araçlar'}</span>
              <span className="text-[10px] font-mono-num opacity-65">⌘K</span>
            </button>

            {/* Tek Tık Yenile (iOS PWA & Masaüstü) */}
            <button
              type="button"
              onClick={() => triggerSoftRefresh(true)}
              disabled={manualRefreshing}
              title="Listeyi Yenile"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center cursor-pointer transition"
              style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--accent)' }}
            >
              <RefreshCw className={`w-4 h-4 ${manualRefreshing ? 'animate-spin' : ''}`} />
            </button>

            {/* F-11.1 / F-6.1 / K-4.5 Hayye Merkez (Takvim, Bildirim, Oyun, Bütçe, iOS Kestirme) */}
            <button
              type="button"
              onClick={() => setShowStyleStudio(true)}
              title="Stil Stüdyosu — Butik Kaydır & Kombinler"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center cursor-pointer transition"
              style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--accent)' }}
            >
              <Flame className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowUnifiedHub(true)}
              title="Birleşik Takvim, Bildirim Merkezi, Oyun Fırsatları, Ortak Bütçe & iPhone Kestirme"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center cursor-pointer transition"
              style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--accent)' }}
            >
              <Calendar className="w-4 h-4" />
            </button>

            {/* Quick Guide Button (?) */}
            <button
              type="button"
              onClick={() => setShowGuide(true)}
              title="Nasıl Kullanılır? (Rehber & iPhone Paylaş Kısayolu)"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full font-mono-num text-xs font-bold flex items-center justify-center cursor-pointer transition"
              style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--accent)' }}
            >
              ?
            </button>

            <button
              onClick={cycleCurrency}
              title="TL / USD / Gram Altın / Hatay Döneri geçişi"
              className="inline-flex px-2.5 sm:px-3.5 py-2 rounded-full font-mono-num text-[11px] sm:text-xs font-semibold cursor-pointer transition"
              style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
            >
              {currency === 'GOLD' ? 'ALTIN' : currency === 'DONER' ? '🥙 DÖNER' : currency}
            </button>

            {/* User Profile & Admin Invites */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const next = !showProfileMenu;
                  setShowProfileMenu(next);
                  if (next && currentUser?.role === 'admin') {
                    api.getInvites().then((d) => {
                      setInvites(d.invites);
                      setRegisteredUsers(d.users);
                    }).catch(() => {});
                  }
                }}
                className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-full text-[11px] sm:text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition max-w-[118px] sm:max-w-none"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
              >
                <Users className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                <span className="truncate">{currentUser.display_name}</span>
                {badges.length > 0 && <span className="shrink-0" title={badges.join(', ')}>{badges[0].split(' ')[0]}</span>}
              </button>

              {showProfileMenu && (
                <div
                  onMouseDown={(e) => e.stopPropagation()}
                  className="fixed left-3 right-3 top-24 sm:absolute sm:left-auto sm:right-0 sm:top-12 sm:w-80 p-4 rounded-2xl glass-card shadow-2xl z-50 space-y-3"
                  style={{ background: 'var(--surface-solid)', border: '1px solid var(--border)' }}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold">{currentUser.display_name}</div>
                      <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                        @{currentUser.username} • {currentUser.role === 'admin' ? 'Yönetici' : currentUser.role === 'partner' ? 'Partner' : 'Üye'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.logout();
                        setShowProfileMenu(false);
                        setCurrentUser(null);
                      }}
                      className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-500/20 text-rose-300 cursor-pointer"
                    >
                      Çıkış Yap
                    </button>
                  </div>
                  {badges.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {badges.map((b, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-0.5 rounded-full text-[10px] font-bold"
                          style={{ background: 'color-mix(in srgb, var(--accent) 18%, transparent)', color: 'var(--accent)' }}
                        >
                          {b}
                        </span>
                      ))}
                    </div>
                  )}

                  {currentUser.role === 'admin' && (
                    <div className="pt-2 space-y-2" style={{ borderTop: '1px solid var(--border)' }}>
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>
                          Davet Kodları ({registeredUsers.length} üye)
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await api.createInvite({ role: 'user', max_uses: 5, note: 'Yeni arkadaş kodu' });
                            const d = await api.getInvites();
                            setInvites(d.invites);
                            setRegisteredUsers(d.users);
                            notify(`Yeni davet kodu: ${r.code}`);
                          }}
                          className="text-[10px] px-2 py-0.5 rounded-full cursor-pointer"
                          style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                        >
                          + Yeni Kod
                        </button>
                      </div>
                      <div className="space-y-1.5 max-h-40 overflow-y-auto">
                        {invites.map((inv) => (
                          <div
                            key={inv.code}
                            className="px-2.5 py-1.5 rounded-xl flex items-center justify-between gap-2 text-[11px]"
                            style={{ background: 'var(--surface-2)' }}
                          >
                            <div className="min-w-0">
                              <div className="font-mono-num font-bold truncate">{inv.code}</div>
                              <div className="text-[10px]" style={{ color: 'var(--muted)' }}>
                                {inv.role === 'partner' ? 'Partner' : 'Arkadaş'} • {inv.used_count}/{inv.max_uses}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(inv.code).catch(() => {});
                                notify(`Kopyalandı: ${inv.code}`);
                              }}
                              className="text-[10px] px-2 py-0.5 rounded-full cursor-pointer"
                              style={{ background: 'color-mix(in srgb, var(--accent) 18%, transparent)', color: 'var(--accent)' }}
                            >
                              Kopyala
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Integrated Theme-Matched Window Controls (Desktop Only) */}
            {isTauri() && (
              <>
                <div className="w-px h-5 mx-1" style={{ background: 'var(--border-strong)' }} />
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => api.windowMinimize().catch(() => {})}
                    title="Küçült"
                    className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition hover:opacity-100 opacity-75"
                    style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => api.windowToggleMaximize().catch(() => {})}
                    title="Büyüt / Geri Yükle"
                    className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition hover:opacity-100 opacity-75"
                    style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                  >
                    <Square className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => api.windowClose().catch(() => {})}
                    title="Kapat"
                    className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition hover:bg-rose-500/85 hover:text-white hover:border-rose-400/60 opacity-85 hover:opacity-100"
                    style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="relative z-10 max-w-[1440px] w-full mx-auto px-4 sm:px-6 pt-7 pb-32 flex-1">
        {/* Hero Strip & Folder Pills */}
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <motion.h1
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              className="font-editorial text-4xl sm:text-5xl leading-none"
            >
              {activeTab === 'discover' && 'Keşfet — Süper Fırsat & Aktüel Akışı'}
              {activeTab === 'stage' && `Sahne — ${userCity} Etkinlik & Konser Radarı`}
              {activeTab === 'gallery' && 'Koleksiyon & İstek Listem'}
              {activeTab === 'radar' && 'Canlı Fırsat Radarı'}
              {activeTab === 'kasa' && 'Kasa — Piyasa, Portföy, Abonelik & Kargo'}
              {activeTab === 'group' && 'Grup — Durum Duvarı, En İyi Av & Sürpriz Listeler'}
              {activeTab === 'games' && 'Oyun Salonu — Aylık 100 ₺ Ödüllü'}
              {activeTab === 'shared' && 'Metehan × İlayda Ortak Pano'}
              {activeTab === 'ceyiz' && 'Ortak Çeyiz & Ev Kurulumu'}
              {activeTab === 'moodboard' && 'Kombin & Ev Moodboard'}
              {activeTab === 'orders' && 'Aldıklarım & Garanti/Kargo'}
            </motion.h1>
            <p className="text-xs mt-2" style={{ color: 'var(--muted)' }}>
              {activeTab === 'discover' &&
                `Telegram indirim kanalları, BİM/A101/ŞOK aktüel katalogları, DonanımHaber ve ${discoverItems.length} doğrulanmış canlı düşüş.`}
              {activeTab === 'stage' &&
                `${events.length} canlı etkinlik (${userCity}) • Şehrini Ayarlar’dan değiştirebilirsin.`}
              {activeTab === 'gallery' &&
                `${folderProducts.length} takip edilen parça • Sepet Sıfır ${fmtPrice(basketTotals.newSum)}${
                  basketTotals.diff > 0 ? ` • 2. El Karma ile ${fmtPrice(basketTotals.diff)} tasarruf` : ''
                }`}
              {activeTab === 'radar' &&
                'Gerçek dip yapanlar, stoğa dönen bedenler ve 2. El Sniper (Sahibinden / Dolap / Letgo) kelepir ilan radarı.'}
              {activeTab === 'kasa' &&
                'Canlı Altın/Gümüş/Döviz/Kripto, kişisel portföyün, Günün Piyasa İddiası, Abonelik Bekçisi ve Kargo Merkezi.'}
              {activeTab === 'group' &&
                'Sürprizli hediye listesi linki oluştur, gruba fırsat pasla veya A mı B mi anketi aç.'}
              {activeTab === 'games' &&
                'Hayye Sepet Avı’nda ayın en yüksek puanını yap, 100 ₺ ödülü kap; ayrıca Günün Fiyat Tahmini’nde kâhinliğini test et.'}
              {activeTab === 'shared' &&
                'İkiniz de telefondan/PC’den tek dokunuşla Al / Bekle / Pas oyu verin; bütçe çubuğu canlı güncellenir.'}
              {activeTab === 'ceyiz' &&
                'Oda oda ortak çeyiz listesi • Galeriyi kalabalıklaştırmadan fiyat takipli aday ürünler ve ortak favoriler.'}
              {activeTab === 'moodboard' &&
                `Görsel stil & bütçe kolajı • ${moodProducts.length} parça toplam: ${fmtPrice(
                  moodProducts.reduce((a, b) => a + (b.best_new_try || 0), 0)
                )}`}
              {activeTab === 'orders' &&
                'Aldığın ürünleri, garanti sürelerini ve kargo takip bilgilerini burada saklayabilirsin.'}
            </p>
          </div>

          {activeTab === 'radar' && (
            <div className="w-full mt-2 p-4 rounded-2xl glass-card space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold flex items-center gap-2">
                  <Zap className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  2. El Sniper Radarı (Brave Arka Plan Avcısı)
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (sniperQuery.trim().length < 2) return;
                    try {
                      await api.createSniperWatch(
                        sniperQuery.trim(),
                        sniperPlatform,
                        sniperMaxPrice.trim() ? Number(sniperMaxPrice) : null
                      );
                      setSniperQuery('');
                      setSniperMaxPrice('');
                      const list = await api.getSniperWatches();
                      setSniperWatches(list);
                      notify('2. El Sniper nöbeti başlatıldı (Brave arka planda tarayacak).');
                    } catch (err) {
                      notify(String(err));
                    }
                  }}
                  className="flex flex-wrap items-center gap-2"
                >
                  <input
                    value={sniperQuery}
                    onChange={(e) => setSniperQuery(e.target.value)}
                    placeholder="Örn. MacBook Air M4, Ninja Blender..."
                    className="px-3 py-1.5 rounded-full text-xs focus:outline-none w-52"
                    style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                  />
                  <select
                    value={sniperPlatform}
                    onChange={(e) => setSniperPlatform(e.target.value)}
                    className="px-3 py-1.5 rounded-full text-xs focus:outline-none"
                    style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                  >
                    <option value="Sahibinden">Sahibinden</option>
                    <option value="Dolap">Dolap</option>
                    <option value="Letgo">Letgo</option>
                  </select>
                  <input
                    value={sniperMaxPrice}
                    onChange={(e) => setSniperMaxPrice(e.target.value)}
                    placeholder="Max ₺"
                    type="number"
                    className="px-3 py-1.5 rounded-full text-xs font-mono-num focus:outline-none w-24"
                    style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
                    style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                  >
                    + Nöbet Kur
                  </button>
                </form>
              </div>
              {sniperWatches.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {sniperWatches.map((w) => (
                    <div
                      key={w.id}
                      className="px-3 py-1.5 rounded-full text-xs flex items-center gap-2"
                      style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                    >
                      <span className="font-medium">{w.query}</span>
                      <span className="text-[10px]" style={{ color: 'var(--muted)' }}>
                        {w.platform}
                        {w.max_price_try ? ` • ≤ ${fmtTry(w.max_price_try)}` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.deleteSniperWatch(w.id);
                          setSniperWatches((prev) => prev.filter((x) => x.id !== w.id));
                        }}
                        className="opacity-60 hover:opacity-100 cursor-pointer"
                        title="Nöbeti Sil"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {(activeTab === 'gallery' || activeTab === 'radar' || activeTab === 'moodboard' || activeTab === 'orders' || activeTab === 'shared') && (
            <div className="space-y-2.5 w-full">
              {/* ⚡ Bugün Akıllı Özet & Kompakt Galeri Görünüm Çubuğu */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 p-1 rounded-full overflow-x-auto no-scrollbar" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                  {([
                    { id: 'gallery', label: 'Koleksiyon' },
                    { id: 'radar', label: `🔥 Radar (${radarProducts.length})` },
                    { id: 'moodboard', label: '🎨 Moodboard' },
                    { id: 'orders', label: `📦 Aldıklarım (${purchasedProducts.length})` },
                  ] as const).map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setActiveTab(v.id)}
                      className="shrink-0 px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition"
                      style={
                        activeTab === v.id
                          ? { background: 'var(--ink)', color: 'var(--bg)' }
                          : { color: 'var(--muted)' }
                      }
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setActiveTab('stage')}
                    className="px-2.5 py-1 rounded-full font-semibold cursor-pointer"
                    style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--muted)' }}
                  >
                    🎟️ {events.length} Etkinlik
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('kasa')}
                    className="px-2.5 py-1 rounded-full font-mono-num font-semibold cursor-pointer"
                    style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--accent)' }}
                  >
                    Au {Math.round(rates.gold_gram_try)}₺
                  </button>
                </div>
              </div>
            </div>
          )}

          {(activeTab === 'gallery' || activeTab === 'shared') && (
            <div className="flex flex-wrap items-center gap-2">
              {currentUser.role === 'admin' && (
                <div className="flex items-center gap-1 p-1 rounded-full" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                  {([
                    { id: 'all', label: 'Tümü' },
                    { id: 'mine', label: 'Benimkiler' },
                    { id: 'partner', label: 'İlayda' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setOwnerFilter(opt.id)}
                      className="px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition"
                      style={
                        ownerFilter === opt.id
                          ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                          : { color: 'var(--muted)' }
                      }
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
              {[
                { id: null as number | null, name: 'Tümü', count: products.length },
                ...folders.map((f) => ({ id: f.id as number | null, name: f.name, count: f.item_count })),
              ].map((item) => {
                const isAct = activeFolder === item.id;
                return (
                  <button
                    key={String(item.id)}
                    onClick={() => setActiveFolder(item.id)}
                    className="relative px-4 py-1.5 rounded-full text-xs font-medium cursor-pointer shrink-0 transition"
                    style={{ color: isAct ? 'var(--bg)' : 'var(--muted)' }}
                  >
                    {isAct && (
                      <motion.span
                        layoutId="folder-active-pill"
                        transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                        className="absolute inset-0 rounded-full -z-10"
                        style={{ background: 'var(--ink)' }}
                      />
                    )}
                    {!isAct && (
                      <span
                        className="absolute inset-0 rounded-full -z-10"
                        style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                      />
                    )}
                    {item.name} ({item.count})
                  </button>
                );
              })}

              {newFolderOpen ? (
                <form onSubmit={handleCreateFolder} className="flex items-center gap-1.5">
                  <input
                    autoFocus
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="Koleksiyon..."
                    className="rounded-full px-3 py-1 text-xs focus:outline-none w-32"
                    style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                  />
                  <button
                    type="submit"
                    className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer"
                    style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                </form>
              ) : (
                <button
                  onClick={() => setNewFolderOpen(true)}
                  className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer shrink-0"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--muted)' }}
                  title="Yeni Koleksiyon"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                </button>
              )}
              {products.length >= 2 && (
                <button
                  type="button"
                  onClick={() => setShowCompare(true)}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                  style={{ background: 'color-mix(in srgb, var(--accent) 16%, transparent)', color: 'var(--accent)', border: '1px solid color-mix(in srgb, var(--accent) 30%, transparent)' }}
                >
                  <Scale className="w-3.5 h-3.5" /> Karşılaştır
                </button>
              )}
              </div>
            </div>
          )}
        </div>

        {/* Free Shipping Bundle Opportunity Strip */}
        {activeTab === 'gallery' && shippingBundles.length > 0 && (
          <div className="mb-5 flex flex-wrap gap-2">
            {shippingBundles.map((b) => (
              <div
                key={b.store}
                className="px-3.5 py-2 rounded-2xl glass-card text-xs flex items-center gap-2"
              >
                <Truck className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                <span>
                  <strong>{b.store}</strong> ({b.count} ürün • {fmtTry(b.total)}):{' '}
                  {/trendyol|hepsiburada|amazon/i.test(b.store)
                    ? b.missing === 0
                      ? 'Tahmini kargo eşiği geçildi (satıcı bazlı değişebilir)'
                      : `Tahmini eşik için ${fmtTry(b.missing)} kaldı (satıcı bazlı)`
                    : b.missing === 0
                    ? 'Ücretsiz kargo eşiğini geçtin ✓'
                    : `Ücretsiz kargo için ${fmtTry(b.missing)} kaldı`}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Shared Monthly Budget Bar */}
        {activeTab === 'shared' && (
          <div className="mb-6 p-4 rounded-3xl glass-card flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-2xl flex items-center justify-center"
                style={{ background: 'color-mix(in srgb, var(--accent) 16%, transparent)', color: 'var(--accent)' }}
              >
                <Wallet className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-semibold">Ortak Aylık Bütçe Çubuğu</div>
                <div className="text-[11px] font-mono-num" style={{ color: 'var(--muted)' }}>
                  Onaylanan / Alınan: <strong style={{ color: 'var(--ink)' }}>{fmtTry(committedSharedSpend)}</strong> /{' '}
                  {fmtTry(monthlyBudget)}
                </div>
              </div>
            </div>
            <div className="flex-1 min-w-[220px] max-w-md">
              <div className="h-2.5 rounded-full overflow-hidden" style={{ background: 'var(--surface-2)' }}>
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(100, (committedSharedSpend / Math.max(1, monthlyBudget)) * 100)}%` }}
                  transition={{ type: 'spring', stiffness: 220, damping: 24 }}
                  className="h-full rounded-full"
                  style={{
                    background: committedSharedSpend > monthlyBudget ? 'var(--danger)' : 'var(--accent)',
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* v8.0-a: Sessiz Sürpriz Radarı */}
        {activeTab === 'shared' && (
          <SurpriseRadarPanel
            onNotify={notify}
            onOpenProduct={(id) => {
              setSelectedId(id);
            }}
          />
        )}

        {/* Moodboard Selector Strip */}
        {activeTab === 'moodboard' && products.length > 0 && (
          <div className="mb-6 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <span className="text-xs shrink-0" style={{ color: 'var(--muted)' }}>Panoya Ekle/Çıkar:</span>
            {products.map((p) => {
              const pinned = moodIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  onClick={() => toggleMood(p.id)}
                  className="px-3 py-1.5 rounded-full text-xs shrink-0 cursor-pointer transition"
                  style={{
                    background: pinned ? 'var(--accent)' : 'var(--surface-2)',
                    color: pinned ? 'var(--accent-ink)' : 'var(--ink)',
                    border: '1px solid var(--border)',
                  }}
                >
                  {pinned ? '✓ ' : '+ '}
                  {p.title.slice(0, 26)}
                </button>
              );
            })}
          </div>
        )}

        {/* Stage & Live Events View */}
        {activeTab === 'stage' ? (
          <div className="space-y-6">
            {/* Search & Quick Ticket Portals */}
            <div className="p-3 rounded-3xl glass-card flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
                <input
                  value={stageQuery}
                  onChange={(e) => setStageQuery(e.target.value)}
                  placeholder="Sanatçı, oyun veya mekan ara (örn. Joker, Hidra, DKTT, Zorlu, Kadıköy)..."
                  className="w-full rounded-full pl-9 pr-3 py-2 text-xs focus:outline-none"
                  style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setShowAddEvent((v) => !v)}
                  className="px-3.5 py-1.5 rounded-full font-bold cursor-pointer transition"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  + Etkinlik Ekle
                </button>
                <button
                  type="button"
                  disabled={eventsLoading}
                  onClick={async () => {
                    setEventsLoading(true);
                    try {
                      const msg = await api.scanEventsViaWebview(userCity);
                      const evs = await api.fetchLiveEvents();
                      setEvents(evs);
                      notify(msg);
                    } catch (e) {
                      notify(String(e));
                    } finally {
                      setEventsLoading(false);
                    }
                  }}
                  className="px-3 py-1.5 rounded-full font-semibold cursor-pointer transition disabled:opacity-50"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                >
                  {eventsLoading ? 'Taranıyor...' : `🔄 ${userCity} Güncelle`}
                </button>
                {[
                  { label: 'Bubilet ↗', url: 'https://www.bubilet.com.tr/istanbul' },
                  { label: 'Biletix ↗', url: 'https://www.biletix.com/anasayfa/TURKIYE/tr' },
                  { label: 'Passo ↗', url: 'https://www.passo.com.tr/tr/kategori/muzik-konser-festival-biletleri/8615' },
                ].map((site) => (
                  <button
                    key={site.label}
                    onClick={() => api.openExternal(site.url)}
                    className="px-3 py-1.5 rounded-full cursor-pointer transition"
                    style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--muted)' }}
                  >
                    {site.label}
                  </button>
                ))}
              </div>
            </div>

            {showAddEvent && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!evTitle.trim() && !evUrl.trim()) return notify('Etkinlik adı veya bilet linki gir.');
                  setEvBusy(true);
                  try {
                    await api.addManualEvent({
                      title: evTitle.trim(),
                      url: evUrl.trim(),
                      venue: evVenue.trim(),
                      date_label: evDate.trim(),
                      city: userCity,
                      category: evCat,
                    });
                    setEvTitle(''); setEvUrl(''); setEvVenue(''); setEvDate('');
                    setShowAddEvent(false);
                    const evs = await api.fetchLiveEvents();
                    setEvents(evs);
                    notify('Etkinlik Sahne & Ortak Panoya eklendi!');
                  } catch (err) {
                    notify(String(err));
                  } finally {
                    setEvBusy(false);
                  }
                }}
                className="p-4 rounded-3xl glass-card grid grid-cols-1 sm:grid-cols-6 gap-2"
              >
                <input
                  value={evUrl}
                  onChange={(e) => setEvUrl(e.target.value)}
                  placeholder="Bilet linki (Bubilet/Biletix/Passo — otomatik okur)"
                  className="sm:col-span-3 rounded-xl px-3 py-2 text-xs"
                  style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                />
                <input
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                  placeholder="Etkinlik adı (opsiyonel)"
                  className="sm:col-span-3 rounded-xl px-3 py-2 text-xs"
                  style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                />
                <input
                  value={evVenue}
                  onChange={(e) => setEvVenue(e.target.value)}
                  placeholder="Mekan (örn. Zorlu PSM)"
                  className="sm:col-span-2 rounded-xl px-3 py-2 text-xs"
                  style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                />
                <input
                  value={evDate}
                  onChange={(e) => setEvDate(e.target.value)}
                  placeholder="Tarih (örn. 24 Ocak 21:00)"
                  className="sm:col-span-2 rounded-xl px-3 py-2 text-xs"
                  style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                />
                <select
                  value={evCat}
                  onChange={(e) => setEvCat(e.target.value as any)}
                  className="rounded-xl px-3 py-2 text-xs"
                  style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                >
                  <option value="konser">🎤 Konser</option>
                  <option value="tiyatro">🎭 Tiyatro</option>
                  <option value="standup">🎙️ Stand-up</option>
                </select>
                <button
                  type="submit"
                  disabled={evBusy}
                  className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  {evBusy ? 'Ekleniyor...' : 'Kaydet'}
                </button>
              </form>
            )}

            {/* Stage Category Pills & Refresh */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
                {(
                  [
                    { id: 'all', label: `🎟 Tümü (${events.length})` },
                    { id: 'radar', label: `✦ Radarım (${radarEventCount})` },
                    { id: 'konser', label: '🎤 Konser & Müzik' },
                    { id: 'tiyatro', label: '🎭 Tiyatro' },
                    { id: 'standup', label: '🎙 Stand-Up' },
                    { id: 'tickets', label: `✓ Biletlerim (${events.filter((e) => e.ticket_bought).length})` },
                  ] as const
                ).map((c) => {
                  const act = stageCat === c.id;
                  return (
                    <button
                      key={c.id}
                      onClick={() => setStageCat(c.id)}
                      className="px-4 py-1.5 rounded-full text-xs font-medium cursor-pointer shrink-0 transition"
                      style={{
                        background: act ? 'var(--ink)' : 'var(--surface-2)',
                        color: act ? 'var(--bg)' : 'var(--muted)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={async () => {
                    try {
                      sound.playClick();
                      const msg = await api.scanEventsViaWebview();
                      notify(msg);
                    } catch (e) {
                      notify(String(e));
                    }
                  }}
                  className="px-4 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  <Zap className="w-3.5 h-3.5" />
                  Arka Planda Tara (Bubilet • Biletix • Paribu)
                </button>
                <button
                  onClick={loadEvents}
                  disabled={eventsLoading}
                  className="px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${eventsLoading ? 'animate-spin' : ''}`} style={{ color: 'var(--accent)' }} />
                  {eventsLoading ? 'Taranıyor...' : 'Canlı Yenile'}
                </button>
              </div>
            </div>

            {eventsLoading && events.length === 0 ? (
              <div className="rounded-3xl glass-card py-20 text-center text-xs" style={{ color: 'var(--muted)' }}>
                Biletinial ve Mobilet İstanbul etkinlikleri canlı taranıyor, kara liste temizleniyor...
              </div>
            ) : filteredEvents.length === 0 ? (
              <div className="rounded-3xl glass-card py-16 text-center text-xs" style={{ color: 'var(--muted)' }}>
                Bu filtrede etkinlik bulunamadı. Tümünü görebilir veya üstteki Bubilet/Biletix/Passo kısayollarından Brave eklentisiyle ekleyebilirsin.
              </div>
            ) : (
              <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {filteredEvents.slice(0, stageVisibleCount).map((ev, idx) => {
                  const bothGo = ev.vote_metehan === 'go' && ev.vote_ilayda === 'go';
                  return (
                    <motion.div
                      key={ev.id}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ type: 'spring', stiffness: 320, damping: 28, delay: Math.min(idx * 0.02, 0.2) }}
                      whileHover={{ y: -5 }}
                      className="rounded-3xl glass-card overflow-hidden flex flex-col"
                      style={{
                        border: ev.matches_radar ? '1px solid color-mix(in srgb, var(--accent) 55%, transparent)' : undefined,
                      }}
                    >
                      <div className="relative aspect-[16/10] overflow-hidden" style={{ background: 'var(--surface-2)' }}>
                        {ev.image_url ? (
                          <img
                            src={ev.image_url.replace(/width=16\b/gi, 'width=512').replace(/width=64\b/gi, 'width=512')}
                            alt={ev.title}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).style.display = 'none';
                            }}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div
                            className="w-full h-full flex flex-col items-center justify-center gap-1.5 px-4 text-center"
                            style={{
                              background:
                                ev.category === 'standup'
                                  ? 'linear-gradient(135deg, rgba(245,158,11,0.28), rgba(15,23,42,0.9))'
                                  : ev.category === 'tiyatro' || ev.category === 'theater'
                                  ? 'linear-gradient(135deg, rgba(244,63,94,0.28), rgba(15,23,42,0.9))'
                                  : 'linear-gradient(135deg, rgba(16,185,129,0.26), rgba(59,130,246,0.22), rgba(15,23,42,0.92))',
                            }}
                          >
                            <Ticket className="w-7 h-7 opacity-60" style={{ color: 'var(--accent)' }} />
                            <span className="text-[11px] font-semibold line-clamp-2 opacity-80">{ev.title}</span>
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/35" />
                        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-black/60 text-white/90 border border-white/15">
                            {ev.source} • {ev.category === 'concert' ? 'Konser' : ev.category === 'theater' ? 'Tiyatro' : ev.category === 'standup' ? 'Stand-Up' : ev.category === 'festival' ? 'Festival' : ev.category}
                          </span>
                          {ev.matches_radar && (
                            <span
                              className="px-2.5 py-0.5 rounded-full text-[10px] font-bold"
                              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                            >
                              ✦ RADARIM
                            </span>
                          )}
                          {ev.ticket_bought && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/90 text-black">
                              🎟 BİLET ALINDI
                            </span>
                          )}
                          {bothGo && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-400/90 text-black">
                              ♥ İKİMİZ DE GİDELİM
                            </span>
                          )}
                        </div>
                        <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-end justify-between gap-2 text-white">
                          <span className="text-[11px] font-mono-num font-semibold truncate">
                            {ev.date_label || ev.city}
                          </span>
                          {ev.price_label && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono-num bg-black/60 border border-white/15 shrink-0">
                              {ev.price_label}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="p-4 flex-1 flex flex-col gap-3">
                        <div>
                          <div className="text-sm font-semibold line-clamp-2 leading-snug">{ev.title}</div>
                          <div className="text-[11px] mt-1 truncate" style={{ color: 'var(--muted)' }}>
                            {ev.venue || ev.city}
                          </div>
                        </div>

                        {/* Event Voting (Partner vs Solo User) */}
                        <div className="space-y-1.5 pt-2 text-[11px]" style={{ borderTop: '1px solid var(--border)' }}>
                          {(hasPartner ? (['metehan', 'ilayda'] as const) : (['metehan'] as const)).map((who) => {
                            const cur = who === 'metehan' ? ev.vote_metehan : ev.vote_ilayda;
                            const label = hasPartner ? (who === 'ilayda' ? 'İlayda' : 'Metehan') : currentUser.display_name;
                            return (
                              <div key={who} className="flex items-center justify-between gap-2">
                                <span style={{ color: 'var(--muted)' }}>{label}</span>
                                <div className="flex gap-1">
                                  {(
                                    [
                                      { id: 'go', label: hasPartner ? 'Gidelim' : 'Gideceğim', c: '#10B981', bg: 'rgba(16,185,129,0.18)' },
                                      { id: 'maybe', label: 'Belki', c: '#F59E0B', bg: 'rgba(245,158,11,0.16)' },
                                      { id: 'pass', label: 'Pas', c: '#F43F5E', bg: 'rgba(244,63,94,0.16)' },
                                    ] as const
                                  ).map((opt) => {
                                    const act = cur === opt.id;
                                    return (
                                      <button
                                        key={opt.id}
                                        onClick={() => handleEventVote(ev.id, who, act ? '' : opt.id, null)}
                                        className="px-2 py-0.5 rounded-full text-[10px] font-semibold cursor-pointer transition"
                                        style={{
                                          background: act ? opt.bg : 'transparent',
                                          color: act ? opt.c : 'var(--muted)',
                                          border: `1px solid ${act ? opt.c : 'var(--border)'}`,
                                        }}
                                      >
                                        {opt.label}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <div className="mt-auto pt-2 flex items-center gap-1.5" style={{ borderTop: '1px solid var(--border)' }}>
                          <button
                            onClick={() => api.openExternal(ev.url)}
                            className="flex-1 py-2 px-2.5 rounded-xl text-[11px] font-bold cursor-pointer transition flex items-center justify-center gap-1"
                            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                          >
                            <Zap className="w-3 h-3" /> Bilet Ekranı
                          </button>
                          {ev.date_label && ev.date_label !== 'Yakında' && (
                            <button
                              onClick={() => api.openExternal(`https://hayyemarket.com/api/events/${encodeURIComponent(ev.id)}/ics`)}
                              className="py-2 px-2.5 rounded-xl text-[11px] font-semibold cursor-pointer transition"
                              style={{ background: 'var(--surface-2)', color: 'var(--ink)', border: '1px solid var(--border)' }}
                              title="Apple Takvim / Google Takvim (.ics)"
                            >
                              📅
                            </button>
                          )}
                          <button
                            onClick={() => handleEventVote(ev.id, 'metehan', ev.vote_metehan, !ev.ticket_bought)}
                            className="py-2 px-3 rounded-xl text-[11px] font-semibold cursor-pointer transition"
                            style={{
                              background: ev.ticket_bought
                                ? 'color-mix(in srgb, var(--accent) 20%, transparent)'
                                : 'var(--surface-2)',
                              color: ev.ticket_bought ? 'var(--accent)' : 'var(--ink)',
                              border: '1px solid var(--border)',
                            }}
                          >
                            {ev.ticket_bought ? 'Alındı ✓' : 'Aldım'}
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
              {filteredEvents.length > stageVisibleCount && (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => setStageVisibleCount((c) => c + 20)}
                    className="px-5 py-2.5 rounded-full text-xs font-semibold cursor-pointer transition"
                    style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                  >
                    Daha Fazla Etkinlik Göster ({filteredEvents.length - stageVisibleCount} kaldı)
                  </button>
                </div>
              )}
              </>
            )}
          </div>
        ) : activeTab === 'kasa' ? (
          <VaultFinanceHub onToast={notify} />
        ) : activeTab === 'group' ? (
          <GroupHub folders={folders} onToast={notify} onProductAdded={loadAll} />
        ) : activeTab === 'games' ? (
          <GamesHub isAdmin={currentUser.role === 'admin'} onToast={notify} />
        ) : activeTab === 'ceyiz' && hasPartner ? (
          <CeyizHub
            currentUser={currentUser}
            galleryProducts={products}
            onNotify={notify}
            onRefreshGallery={loadAll}
          />
        ) : activeTab === 'boutiques' ? (
          <BoutiquesView
            onTrackUrl={async (url) => {
              await api.trackFromUrl(activeFolder || 1, url);
              await loadAll();
              notify('Ürün butikten takibe alındı!');
            }}
            onToast={notify}
          />
        ) : activeTab === 'discover' ? (
          <div className="space-y-5">
            {/* Tek Temiz Keşfet Sekme Çubuğu */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {([
                { id: 'showcase', label: '🔥 Fırsat Vitrini & Yaklaşanlar' },
                { id: 'telegram', label: '📡 Telegram Kanalları' },
                { id: 'flights', label: '✈️ Uçuş & Tatil' },
                { id: 'aktuel', label: '🛒 BİM / A101 / ŞOK' },
                { id: 'dh', label: '🔥 DonanımHaber' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDiscoverView(tab.id)}
                  className="shrink-0 px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer transition"
                  style={
                    discoverView === tab.id
                      ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                      : { background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }
                  }
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {discoverView !== 'showcase' ? (
              <SuperDiscover
                isAdmin={currentUser.role === 'admin'}
                onToast={notify}
                onProductAdded={loadAll}
                controlledSub={discoverView}
              />
            ) : (
            <div className="space-y-6">
            {/* Price Range + Keyword Live Filter & Market Search */}
            <form
              onSubmit={handleDiscoverRangeSearch}
              className="p-3 rounded-3xl glass-card flex flex-wrap items-center gap-2.5"
            >
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
                <input
                  value={discoverQuery}
                  onChange={(e) => setDiscoverQuery(e.target.value)}
                  placeholder="Keşfette filtrele veya canlı ara (örn. kulaklık, parfüm, airfryer)..."
                  className="w-full rounded-full pl-9 pr-3 py-2 text-xs focus:outline-none"
                  style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                />
              </div>
              <input
                type="number"
                value={discoverMin}
                onChange={(e) => setDiscoverMin(e.target.value)}
                placeholder="Min ₺"
                className="w-28 rounded-full px-3.5 py-2 text-xs font-mono-num focus:outline-none"
                style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
              />
              <input
                type="number"
                value={discoverMax}
                onChange={(e) => setDiscoverMax(e.target.value)}
                placeholder="Max ₺"
                className="w-28 rounded-full px-3.5 py-2 text-xs font-mono-num focus:outline-none"
                style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
              />
              <button
                type="submit"
                disabled={discoverLoading || !discoverQuery.trim()}
                className="px-4 py-2 rounded-full text-xs font-bold cursor-pointer disabled:opacity-45 shrink-0"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                Bu Aralıkta Canlı Ara
              </button>
              {(discoverQuery || discoverMin || discoverMax) && (
                <button
                  type="button"
                  onClick={() => {
                    setDiscoverQuery('');
                    setDiscoverMin('');
                    setDiscoverMax('');
                  }}
                  className="px-3 py-2 rounded-full text-xs cursor-pointer"
                  style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
                >
                  Temizle
                </button>
              )}
            </form>

            {/* Discover Category Pills & Refresh */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
                {(
                  [
                    { id: 'all', label: '🔥 En Sıcaklar' },
                    { id: 'personal', label: '✦ Sana Özel' },
                    { id: 'flash', label: '⚡ Flaş / %25+' },
                    { id: 'tech', label: '💻 Teknoloji & PC' },
                    { id: 'fashion', label: '🧥 Giyim & Sneaker' },
                    { id: 'cosmetics', label: '✨ Kozmetik' },
                    { id: 'home', label: '🍳 Ev & Mutfak' },
                  ] as const
                ).map((c) => {
                  const act = discoverCat === c.id;
                  return (
                    <button
                      key={c.id}
                      onClick={() => setDiscoverCat(c.id)}
                      className="px-4 py-1.5 rounded-full text-xs font-medium cursor-pointer shrink-0 transition"
                      style={{
                        background: act ? 'var(--ink)' : 'var(--surface-2)',
                        color: act ? 'var(--bg)' : 'var(--muted)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
              <button
                onClick={loadDiscover}
                disabled={discoverLoading}
                className="px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${discoverLoading ? 'animate-spin' : ''}`} style={{ color: 'var(--accent)' }} />
                {discoverLoading ? 'Taranıyor...' : 'Canlı Yenile'}
              </button>
            </div>

            {/* Season & Campaign Calendar Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {upcomingCampaigns.map((ev) => (
                <div
                  key={ev.id}
                  className="p-3 rounded-2xl glass-card space-y-1"
                >
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-semibold flex items-center gap-1" style={{ color: 'var(--accent)' }}>
                      <Calendar className="w-3 h-3" /> {ev.badge}
                    </span>
                    <span className="font-mono-num font-bold" style={{ color: 'var(--ink)' }}>
                      {ev.daysLeft === 0 ? 'BUGÜN!' : `${ev.daysLeft} gün`}
                    </span>
                  </div>
                  <div className="text-xs font-semibold leading-snug">{ev.title}</div>
                  <div className="text-[10px] leading-relaxed" style={{ color: 'var(--muted)' }}>
                    {ev.advice}
                  </div>
                </div>
              ))}
            </div>

            {/* Archive of Missed Big Drops */}
            {archiveDeals.length > 0 && discoverCat === 'all' && (
              <div className="p-3.5 rounded-2xl glass-card flex items-center gap-3 overflow-x-auto no-scrollbar">
                <span className="text-[11px] font-semibold shrink-0" style={{ color: 'var(--muted)' }}>
                  Son Kaydedilen Büyük Düşüşler:
                </span>
                {archiveDeals.slice(0, 6).map((a) => (
                  <button
                    key={a.deal_id}
                    onClick={() => api.openExternal(a.url)}
                    className="px-3 py-1 rounded-full text-[11px] shrink-0 cursor-pointer flex items-center gap-1.5"
                    style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                  >
                    <span className="font-mono-num font-bold" style={{ color: 'var(--accent)' }}>
                      -%{Math.round(a.drop_pct)}
                    </span>
                    <span className="max-w-[160px] truncate">{a.title}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Top 5 Biggest Drops Showcase Strip */}
            {discoverCat === 'all' && top5Drops.length > 0 && (
              <div className="space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
                  ✦ Günün En Büyük 5 Gerçek Düşüşü
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                  {top5Drops.map((d) => (
                    <motion.div
                      key={d.id}
                      whileHover={{ y: -4 }}
                      className="rounded-2xl glass-card overflow-hidden flex flex-col cursor-pointer"
                      onClick={() => api.openExternal(d.url)}
                    >
                      <div className="relative aspect-[4/3] overflow-hidden" style={{ background: 'var(--surface-2)' }}>
                        {d.image_url && <img src={d.image_url} alt="" className="w-full h-full object-cover" />}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25" />
                        <span
                          className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono-num font-bold"
                          style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                        >
                          -%{Math.round(d.drop_pct)}
                        </span>
                        <div className="absolute bottom-2.5 left-3 right-3 font-mono-num text-base font-bold text-white">
                          {fmtPrice(d.price_try)}
                        </div>
                      </div>
                      <div className="p-3 text-xs font-medium line-clamp-2 leading-snug">{d.title}</div>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}

            {/* Main Discover Editorial Grid */}
            {discoverLoading && discoverItems.length === 0 ? (
              <div className="rounded-3xl glass-card py-20 text-center text-xs" style={{ color: 'var(--muted)' }}>
                Canlı Türkiye indirim kaynakları taranıyor ve sahte indirimler eleniyor...
              </div>
            ) : filteredDiscover.length === 0 ? (
              <div className="rounded-3xl glass-card py-16 text-center text-xs" style={{ color: 'var(--muted)' }}>
                Bu kategoride şu an eşleşen canlı düşüş yok. “En Sıcaklar” sekmesine bakabilir veya Yenile’ye basabilirsin.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {filteredDiscover.map((d, idx) => (
                  <motion.div
                    key={d.id}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 28, delay: Math.min(idx * 0.02, 0.2) }}
                    whileHover={{ y: -5 }}
                    className="rounded-3xl glass-card overflow-hidden flex flex-col"
                  >
                    <div className="relative aspect-[4/3] overflow-hidden" style={{ background: 'var(--surface-2)' }}>
                      {d.image_url ? (
                        <img src={d.image_url} alt={d.title} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center opacity-20">
                          <ShoppingBag className="w-10 h-10" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/30" />
                      <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                        {Math.round(d.drop_pct || 0) > 0 ? (
                          <span
                            className="px-2.5 py-1 rounded-full text-[10px] font-mono-num font-bold"
                            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                          >
                            -%{Math.round(d.drop_pct)} GERÇEK DÜŞÜŞ
                          </span>
                        ) : /kupon|indirim\s*kodu|sepette\s*\d/i.test(d.title) ? (
                          <span
                            className="px-2.5 py-1 rounded-full text-[10px] font-bold"
                            style={{ background: 'rgba(139,92,246,0.88)', color: '#fff' }}
                          >
                            🎟️ KUPON / KOD
                          </span>
                        ) : (
                          <span
                            className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-black/65 text-white/90 border border-white/15"
                          >
                            🔥 FIRSAT
                          </span>
                        )}
                        {d.matches_personal && (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-black/60 text-amber-300 border border-amber-400/40">
                            ✦ SANA ÖZEL
                          </span>
                        )}
                      </div>
                      <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[10px] font-mono-num bg-black/55 text-white/90 border border-white/15">
                        Isı {d.heat_score}
                      </span>
                      <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
                        <div className="font-mono-num text-xl font-bold text-white drop-shadow">
                          {d.price_try > 0 ? fmtPrice(d.price_try) : 'Fiyat sitede'}
                        </div>
                        {Number(d.offer_count || 0) > 0 && (
                          <span className="text-[10px] text-white/80 font-mono-num">+{d.offer_count} satıcı</span>
                        )}
                      </div>
                    </div>

                    <div className="p-4 flex-1 flex flex-col gap-3">
                      <div className="text-sm font-medium line-clamp-2 leading-snug">{d.title}</div>
                      <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                        {d.brand || 'Piyasa'} • {d.source}
                      </div>
                      <div className="mt-auto pt-2 flex items-center gap-1.5" style={{ borderTop: '1px solid var(--border)' }}>
                        <button
                          onClick={() => handleSaveDiscover(d, false)}
                          className="flex-1 py-2 px-2.5 rounded-xl text-[11px] font-bold cursor-pointer transition"
                          style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                        >
                          + Koleksiyon
                        </button>
                        {hasPartner && (
                          <button
                            onClick={() => handleSaveDiscover(d, true)}
                            className="flex-1 py-2 px-2.5 rounded-xl text-[11px] font-semibold cursor-pointer transition"
                            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                          >
                            ♥ {currentUser.role === 'admin' ? 'İlayda’ya Sor' : 'Metehan’a Sor'}
                          </button>
                        )}
                        <button
                          onClick={() => api.openExternal(d.url)}
                          className="p-2 rounded-xl cursor-pointer"
                          style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                          title="Mağazaya Git"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
            </div>
            )}
          </div>
        ) : displayedList.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 280, damping: 26 }}
            className="rounded-3xl glass-card py-20 px-6 text-center max-w-xl mx-auto mt-10"
          >
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4"
              style={{
                background: 'color-mix(in srgb, var(--accent) 14%, transparent)',
                color: 'var(--accent)',
                border: '1px solid var(--border)',
              }}
            >
              {activeTab === 'radar' ? (
                <Flame className="w-6 h-6" />
              ) : activeTab === 'orders' ? (
                <Package className="w-6 h-6" />
              ) : (
                <Sparkles className="w-6 h-6" />
              )}
            </div>
            <div className="font-editorial text-3xl">
              {activeTab === 'radar'
                ? 'Şu an acil fırsat yok'
                : activeTab === 'orders'
                ? 'Henüz “Aldım” dediğin ürün yok'
                : 'Koleksiyonun henüz boş'}
            </div>
            <p className="text-xs mt-2 leading-relaxed max-w-sm mx-auto" style={{ color: 'var(--muted)' }}>
              {activeTab === 'radar'
                ? 'Gerçek fiyat düşüşü, stoğa dönen beden veya 2. el kelepir ilan yakalandığında otomatik buraya düşer.'
                : activeTab === 'orders'
                ? 'Bir ürüne tıklayıp “Aldım İşaretle” dediğinde garanti ve kargo takibi için burada saklanır.'
                : 'Yukarıdaki arama çubuğuna bir ürün adı yaz ya da Trendyol / Zara / Sephora / Sahibinden / butik linki yapıştır.'}
            </p>
          </motion.div>
        ) : (
          /* Spring-Animated Editorial Lookbook Grid */
          <div
            className={`grid gap-5 ${
              activeTab === 'moodboard'
                ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
            }`}
          >
            {filteredByOwner.map((p, idx) => {
              const isDip =
                p.discount_verdict.status === 'GENUINE_DIP' || p.discount_verdict.status === 'GENUINE_DROP';
              const isFake = p.discount_verdict.status === 'INFLATED_FAKE';
              const snapDiffPct =
                p.snapshot_price_try && p.snapshot_price_try > 0 && p.best_new_try > 0
                  ? ((p.best_new_try - p.snapshot_price_try) / p.snapshot_price_try) * 100
                  : null;
              const mv = voteLabel(p.vote_metehan);
              const iv = voteLabel(p.vote_ilayda);
              const bothBuy = p.vote_metehan === 'buy' && p.vote_ilayda === 'buy';

              return (
                <motion.div
                  key={p.id}
                  layout
                  initial={{ opacity: 0, y: 18, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{
                    type: 'spring',
                    stiffness: 320,
                    damping: 26,
                    delay: Math.min(idx * 0.035, 0.28),
                  }}
                  whileHover={{ y: -6, scale: 1.012 }}
                  whileTap={{ scale: 0.985 }}
                  onClick={() => setSelectedId(p.id)}
                  className="group rounded-3xl glass-card overflow-hidden cursor-pointer flex flex-col"
                >
                  {/* Hero Image */}
                  <div className="relative aspect-[4/3] overflow-hidden" style={{ background: 'var(--surface-2)' }}>
                    {p.image_url ? (
                      <img
                        src={p.image_url}
                        alt={p.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center opacity-20">
                        <ShoppingBag className="w-12 h-12" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/30" />

                    {/* Top Left Badges */}
                    <div className="absolute top-3 left-3 max-w-[54%] flex flex-wrap gap-1.5">
                      <span
                        className="px-2.5 py-1 rounded-full text-[10px] font-semibold backdrop-blur-md"
                        style={{
                          background: isDip
                            ? 'rgba(16,185,129,0.28)'
                            : isFake
                            ? 'rgba(244,63,94,0.28)'
                            : 'rgba(0,0,0,0.5)',
                          color: isDip ? '#6EE7B7' : isFake ? '#FDA4AF' : '#F5F2EB',
                          border: '1px solid rgba(255,255,255,0.16)',
                        }}
                      >
                        {p.discount_verdict.badge}
                      </span>
                      {bothBuy && (
                        <span
                          className="px-2.5 py-1 rounded-full text-[10px] font-bold"
                          style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                        >
                          İKİMİZ DE AL ✓
                        </span>
                      )}
                      {p.shared_note?.includes('Hediye İpucu') && (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-500/85 text-white shadow">
                          🎁 Hediye İpucu
                        </span>
                      )}
                      {p.wish_tag && (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-violet-500/85 text-white shadow">
                          {p.wish_tag === 'must'
                            ? '🔥 Çok İstiyorum'
                            : p.wish_tag === 'gift'
                            ? '🎁 Hediye Fikri'
                            : p.wish_tag === 'maybe'
                            ? '🤔 Kararsızım'
                            : p.wish_tag}
                        </span>
                      )}
                      {p.last_scrape_status && p.last_scrape_status !== 'ok' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-500/30 text-amber-200 border border-amber-400/40 backdrop-blur-md">
                          {p.last_scrape_status === 'waiting_brave'
                            ? 'Brave kuyruğunda...'
                            : p.last_scrape_status === 'waiting_pc'
                            ? 'PC taranıyor...'
                            : p.last_scrape_status}
                        </span>
                      )}
                      {p.legal_discount?.status === 'violation' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/80 text-white shadow backdrop-blur-md">
                          {p.legal_discount.badge}
                        </span>
                      )}
                      {p.buy_signal && (p.buy_signal.status === 'buy_now' || p.buy_signal.status === 'skip_low_desire') && (
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-bold backdrop-blur-md"
                          style={{
                            background: p.buy_signal.status === 'buy_now' ? 'rgba(16,185,129,0.85)' : 'rgba(56,189,248,0.28)',
                            color: p.buy_signal.status === 'buy_now' ? '#05140E' : '#BAE6FD',
                            border: '1px solid rgba(255,255,255,0.16)',
                          }}
                        >
                          {p.buy_signal.badge}
                        </span>
                      )}
                      {p.model_code && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono-num bg-black/55 text-white/80 border border-white/15 backdrop-blur-md">
                          {p.model_code}
                        </span>
                      )}
                    </div>

                    <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[10px] bg-black/50 backdrop-blur-md text-white/90 border border-white/15">
                      {p.owner_name && p.workspace_id !== currentUser.id ? `${p.owner_name} • ` : ''}{p.folder_name}
                    </span>

                    <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
                      <div>
                        <div
                          className={`font-mono-num text-xl font-bold leading-none drop-shadow ${
                            p.stock_status === 'out_of_stock' ? 'text-white/55 line-through' : 'text-white'
                          }`}
                        >
                          {p.best_new_try > 0 ? fmtPrice(p.best_new_try) : '—'}
                        </div>
                        {p.stock_status === 'out_of_stock' && (
                          <div className="mt-1 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/85 text-white">
                            ⛔ {p.stock_note || 'Stok Tükendi'}
                          </div>
                        )}
                        {p.stock_status === 'low_stock' && (
                          <div className="mt-1 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/90 text-black">
                            ⚠️ {p.stock_note || 'Tükeniyor'}
                          </div>
                        )}
                        {p.unit_price && (
                          <div className="text-[10px] font-mono-num text-emerald-300 mt-1">
                            10 {p.unit_price.unit}: {p.unit_price.price_per_10_try} ₺
                          </div>
                        )}
                      </div>
                      {p.best_used_try && (
                        <span className="px-2.5 py-1 rounded-full bg-blue-500/25 border border-blue-400/40 backdrop-blur-md font-mono-num text-[10px] font-semibold text-blue-200">
                          2. El {fmtPrice(p.best_used_try)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-4 flex-1 flex flex-col gap-3">
                    <div className="text-sm font-medium line-clamp-2 leading-snug">{p.display_name || p.title}</div>

                    {p.personal_note && (
                      <div
                        className="text-[11px] px-2.5 py-1.5 rounded-xl line-clamp-2"
                        style={{ background: 'var(--surface-2)', color: 'var(--ink)', border: '1px solid var(--border)' }}
                      >
                        📝 {p.personal_note}
                      </div>
                    )}

                    {p.cheaper_alt && (
                      <div
                        className="text-[11px] font-semibold px-2.5 py-1 rounded-xl w-fit"
                        style={{ background: 'rgba(16,185,129,0.14)', color: 'var(--accent)', border: '1px solid rgba(16,185,129,0.3)' }}
                      >
                        🔥 {p.cheaper_alt.store_name}’da {fmtTry(p.cheaper_alt.savings_try)} daha ucuz!
                      </div>
                    )}

                    {snapDiffPct !== null && Math.abs(snapDiffPct) >= 1 && (
                      <div
                        className="text-[11px] font-mono-num px-2.5 py-1 rounded-xl w-fit"
                        style={{
                          background: snapDiffPct < 0 ? 'rgba(16,185,129,0.14)' : 'rgba(244,63,94,0.14)',
                          color: snapDiffPct < 0 ? 'var(--accent)' : 'var(--danger)',
                        }}
                      >
                        Snapshot’a göre {snapDiffPct > 0 ? '+' : ''}
                        {snapDiffPct.toFixed(1)}%
                      </div>
                    )}

                    {p.sizes.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {p.sizes.slice(0, 6).map((s) => (
                          <span
                            key={s.size}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-mono-num ${!s.in_stock ? 'line-through opacity-45' : ''}`}
                            style={{
                              background: s.in_stock
                                ? 'color-mix(in srgb, var(--accent) 16%, transparent)'
                                : 'var(--surface-2)',
                              color: s.in_stock ? 'var(--accent)' : 'var(--muted)',
                            }}
                          >
                            {s.size}
                          </span>
                        ))}
                      </div>
                    )}

                    {activeTab === 'shared' ? (
                      <div
                        className="mt-auto pt-2.5 space-y-2"
                        style={{ borderTop: '1px solid var(--border)' }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {(['metehan', 'ilayda'] as const).map((who) => {
                          const cur = who === 'metehan' ? p.vote_metehan : p.vote_ilayda;
                          return (
                            <div key={who} className="flex items-center justify-between gap-2 text-[11px]">
                              <span style={{ color: 'var(--muted)' }}>{who === 'ilayda' ? 'İlayda' : 'Metehan'}</span>
                              <div className="flex gap-1">
                                {(['buy', 'wait', 'pass'] as const).map((v) => {
                                  const vl = voteLabel(v);
                                  const act = cur === v;
                                  return (
                                    <button
                                      key={v}
                                      onClick={() => handleVote(p.id, who, act ? '' : v)}
                                      className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold cursor-pointer transition"
                                      style={{
                                        background: act ? vl.bg : 'transparent',
                                        color: act ? vl.color : 'var(--muted)',
                                        border: `1px solid ${act ? vl.color : 'var(--border)'}`,
                                      }}
                                    >
                                      {vl.text}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                        {p.shared_note && (
                          <div className="text-[11px] italic truncate" style={{ color: 'var(--muted)' }}>
                            “{p.shared_note}”
                          </div>
                        )}
                      </div>
                    ) : (
                      <div
                        className="mt-auto pt-2.5 flex items-center justify-between text-[11px]"
                        style={{ borderTop: '1px solid var(--border)', color: 'var(--muted)' }}
                      >
                        <span className="flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                          Güven %{p.avg_trust_score}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {currentUser.role === 'partner' && !p.shared_note?.includes('Hediye İpucu') && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleVote(p.id, 'ilayda', 'buy', '🎁 İlayda beğendi (Hediye İpucu)');
                                notify('🎁 Metehan’a hediye ipucu olarak yollandı!');
                              }}
                              className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/20 text-rose-300 border border-rose-400/30 cursor-pointer"
                            >
                              🎁 Metehan’a Yolla
                            </button>
                          )}
                          {hasPartner && p.vote_metehan && (
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold" style={{ background: mv.bg, color: mv.color }}>
                              M: {mv.text}
                            </span>
                          )}
                          {hasPartner && p.vote_ilayda && (
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold" style={{ background: iv.bg, color: iv.color }}>
                              İ: {iv.text}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </main>

      {/* Desktop Compact 6-Tab Floating Liquid Glass Pill Dock */}
      <nav className="hidden sm:flex fixed bottom-5 left-1/2 -translate-x-1/2 z-40 justify-center pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-1 p-1.5 rounded-full glass-panel shadow-2xl max-w-[96vw] overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'gallery', label: 'Galeri', icon: LayoutGrid, badge: radarProducts.length },
              { id: 'discover', label: 'Keşfet', icon: Compass, badge: 0 },
              { id: 'boutiques', label: 'Butikler', icon: Store, badge: 0 },
              { id: 'stage', label: 'Sahne', icon: Ticket, badge: radarEventCount },
              { id: 'kasa', label: 'Kasa', icon: Coins, badge: 0 },
              { id: 'group', label: 'Grup', icon: Share2, badge: 0 },
              { id: 'games', label: 'Oyun', icon: Gamepad2, badge: 0 },
              ...(hasPartner ? [{ id: 'shared' as DockTab, label: 'Ortak', icon: Users, badge: 0 }] : []),
              ...(hasPartner ? [{ id: 'ceyiz' as DockTab, label: 'Çeyiz', icon: Home, badge: 0 }] : []),
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className="relative px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition"
                style={{ color: active ? 'var(--bg)' : 'var(--muted)' }}
              >
                {active && (
                  <motion.span
                    layoutId="dock-active-pill"
                    transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                    className="absolute inset-0 rounded-full -z-10 shadow-md"
                    style={{ background: 'var(--ink)' }}
                  />
                )}
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
                {item.badge > 0 && (
                  <span
                    className="px-1.5 rounded-full text-[10px] font-mono-num font-bold"
                    style={{
                      background: active ? 'rgba(0,0,0,0.18)' : 'color-mix(in srgb, var(--accent) 22%, transparent)',
                      color: active ? 'var(--bg)' : 'var(--accent)',
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
          <div className="w-px h-5 mx-1" style={{ background: 'var(--border-strong)' }} />
          <button
            onClick={() => setShowSettings(true)}
            className="px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition"
            style={{ color: 'var(--muted)' }}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Ayarlar</span>
          </button>
        </div>
      </nav>

      {/* Spring-Animated Cinematic Product Detail Modal */}
      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-6"
            onClick={() => setSelectedId(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 14 }}
              transition={{ type: 'spring', stiffness: 360, damping: 30 }}
              className="w-full max-w-5xl h-[92dvh] sm:h-auto sm:max-h-[90vh] glass-card rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl flex flex-col"
              style={{
                background: `radial-gradient(circle at 18% 0%, ${modalAmbientGlow}, transparent 52%), var(--surface-solid)`,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-2 sm:gap-4" style={{ borderBottom: '1px solid var(--border)' }}>
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span className="hidden sm:inline-block px-3 py-1 rounded-full text-[11px] shrink-0" style={{ background: 'var(--surface-2)' }}>
                    {selected.folder_name}
                  </span>
                  <span className="text-sm font-semibold truncate">{selected.display_name || selected.title}</span>
                </div>
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <button
                    onClick={() => handleRefresh(selected)}
                    disabled={refreshingId === selected.id}
                    className="px-2.5 sm:px-3.5 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                    style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${refreshingId === selected.id ? 'animate-spin' : ''}`} />
                    <span className="hidden sm:inline">Tara</span>
                  </button>
                  <button
                    onClick={async () => {
                      await api.deleteProduct(selected.id);
                      setSelectedId(null);
                      await loadAll();
                      notify('Ürün takipten çıkarıldı.');
                    }}
                    className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
                    style={{ background: 'rgba(244,63,94,0.14)', color: 'var(--danger)' }}
                    aria-label="Sil"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setSelectedId(null)}
                    className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
                    style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
                    aria-label="Kapat"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-4 sm:p-6 overflow-y-auto overscroll-y-contain grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
                {/* Left Column */}
                <div className="lg:col-span-5 space-y-3.5 sm:space-y-4">
                  {/* A3: Mobilde ilk ekranda fiyat + mağaza görünür olsun */}
                  {selected.best_new_try > 0 && (
                    <div className="lg:hidden px-3.5 py-2.5 rounded-2xl flex items-center justify-between gap-2" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                      <div className="font-mono-num text-xl font-bold" style={{ color: 'var(--accent)' }}>
                        {fmtTry(selected.best_new_try)}
                      </div>
                      <span className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                        {selected.offers?.[0]?.store_name || selected.folder_name}
                      </span>
                    </div>
                  )}
                  <div className="aspect-[16/10] sm:aspect-[4/3] rounded-2xl overflow-hidden" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                    {selected.image_url ? (
                      <img src={selected.image_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center opacity-20">
                        <ShoppingBag className="w-16 h-16" />
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      onClick={() => api.openExternal(selected.quick_checkout_url || selected.primary_url)}
                      className="py-3 px-4 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                    >
                      <Zap className="w-4 h-4" />
                      Mağazaya Git
                    </motion.button>
                    {currentUser.role === 'partner' ? (
                      <motion.button
                        whileTap={{ scale: 0.96 }}
                        onClick={() => {
                          handleVote(selected.id, 'ilayda', 'buy', '🎁 İlayda beğendi (Hediye İpucu)');
                          notify('🎁 Metehan’a hediye ipucu olarak yollandı!');
                        }}
                        className="py-3 px-4 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer bg-rose-500/20 text-rose-300 border border-rose-400/40"
                      >
                        <Gift className="w-4 h-4" />
                        {selected.shared_note?.includes('Hediye İpucu') ? 'Metehan’a Yollandı ✓' : 'Metehan’a Yolla'}
                      </motion.button>
                    ) : (
                      <motion.button
                        whileTap={{ scale: 0.96 }}
                        onClick={() => handleMarkPurchased(selected)}
                        className="py-3 px-4 rounded-2xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                        style={{
                          background:
                            selected.purchased_price_try !== null
                              ? 'color-mix(in srgb, var(--accent) 16%, transparent)'
                              : 'var(--surface-2)',
                          color: selected.purchased_price_try !== null ? 'var(--accent)' : 'var(--ink)',
                          border: '1px solid var(--border)',
                        }}
                      >
                        <Package className="w-4 h-4" />
                        {selected.purchased_price_try !== null ? 'Alındı ✓' : 'Aldım İşaretle'}
                      </motion.button>
                    )}
                  </div>

                  {/* Altın Bazında Gerçek Değer Köprüsü (Kasa ↔ Ürün) */}
                  {selected.best_new_try > 0 && (() => {
                    const goldNow = Math.max(100, rates.gold_gram_try || 6000);
                    const nowGr = selected.best_new_try / goldNow;
                    const firstPt = selected.history && selected.history.length > 1 ? selected.history[0] : null;
                    const firstGr = firstPt && firstPt.price_try > 0 ? firstPt.price_try / goldNow : null;
                    const diffPct = firstGr ? Math.round(((nowGr - firstGr) / firstGr) * 100) : null;
                    return (
                      <div className="space-y-2">
                        <div className="p-3 rounded-2xl text-[11px] flex flex-wrap items-center justify-between gap-2" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                          <span>
                            💰 Altın karşılığı: <strong className="font-mono-num" style={{ color: 'var(--accent)' }}>{nowGr.toFixed(2)} gr</strong>
                            {' '}• <span className="font-mono-num">{(selected.best_new_try / 200).toFixed(1)} 🥙</span>
                          </span>
                          {diffPct !== null && diffPct !== 0 && (
                            <span
                              className="font-mono-num font-bold"
                              style={{ color: diffPct < 0 ? '#10B981' : '#F43F5E' }}
                            >
                              İlk takibe göre {diffPct < 0 ? `%${Math.abs(diffPct)} ucuzladı` : `%${diffPct} arttı`}
                            </span>
                          )}
                        </div>
                        {(storeComplaint || matchedStoreSize) && (
                          <div className="flex flex-wrap gap-1.5 text-[10.5px]">
                            {matchedStoreSize && (
                              <span
                                className="px-2.5 py-1 rounded-full font-semibold"
                                style={{ background: 'color-mix(in srgb, var(--accent) 16%, transparent)', color: 'var(--accent)', border: '1px solid color-mix(in srgb, var(--accent) 35%, transparent)' }}
                              >
                                🏷️ {matchedStoreSize.store_host} bedenin: <strong>{matchedStoreSize.size_label}</strong>
                                {matchedStoreSize.fit_note ? ` (${matchedStoreSize.fit_note})` : ''}
                              </span>
                            )}
                            {storeComplaint && (
                              <button
                                type="button"
                                onClick={() => api.openExternal(storeComplaint.url)}
                                className="px-2.5 py-1 rounded-full font-semibold cursor-pointer"
                                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                                title="Şikayetvar marka karnesini aç"
                              >
                                ⚖️ Şikayetvar ({storeComplaint.brand_name}):{' '}
                                {storeComplaint.score != null ? `⭐ ${storeComplaint.score}/5` : 'İncele ↗'}
                                {storeComplaint.solved_pct != null ? ` · %${storeComplaint.solved_pct} çözüm` : ''}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  const r = await api.checkStoreStock(selected.id);
                                  notify(r.malls.length > 0 ? `🏬 ${r.brand}: ${r.malls.slice(0, 4).join(', ')} AVM'lerinde mevcut!` : r.note);
                                  if (r.store_finder_url && r.malls.length > 0) api.openExternal(r.store_finder_url);
                                } catch (e: any) {
                                  notify(String(e?.message || 'Mağaza sorgulanamadı'));
                                }
                              }}
                              className="px-2.5 py-1 rounded-full font-semibold cursor-pointer"
                              style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                              title="Hangi AVM mağazalarında olduğunu kontrol et"
                            >
                              🏬 Mağazada Var mı?
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Inditex Wave & SINT Timing Card */}
                  {waveInfo && (
                    <div className="p-3.5 rounded-2xl space-y-1" style={{ background: 'color-mix(in srgb, var(--accent) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--accent) 26%, transparent)' }}>
                      <div className="text-[11px] font-bold" style={{ color: 'var(--accent)' }}>
                        ✦ {waveInfo.wave}
                      </div>
                      <div className="text-[11px] leading-relaxed" style={{ color: 'var(--muted)' }}>
                        {waveInfo.advice}
                      </div>
                    </div>
                  )}

                  {/* Kıyafet / Ayakkabı Beden Tablosu + Beden Stoğu Alarmı */}
                  {isFashionProduct(selected.title, selected.primary_url, selected.folder_name, selected.sizes.length > 0) && (
                    <div className="space-y-2.5">
                      <div className="p-3.5 rounded-2xl space-y-2" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                        <div className="text-[11px] font-bold flex items-center justify-between">
                          <span>🔔 Beden Stoğu Alarmı (ntfy)</span>
                          {selected.watch_size && (
                            <span style={{ color: 'var(--accent)' }}>Takipte: {selected.watch_size}</span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {(selected.sizes.length > 0
                            ? selected.sizes.map((s) => s.size)
                            : ['XS', 'S', 'M', 'L', 'XL', 'XXL']
                          ).map((sz) => {
                            const act = (selected.watch_size || '').toUpperCase() === sz.toUpperCase();
                            return (
                              <button
                                key={sz}
                                type="button"
                                onClick={async () => {
                                  const nextSz = act ? '' : sz;
                                  await api.setWatchSize(selected.id, nextSz);
                                  await loadAll();
                                  notify(nextSz ? `🔔 ${nextSz} beden stoğa girince ntfy bildirimi gelecek!` : 'Beden alarmı kapatıldı.');
                                }}
                                className="px-2.5 py-1 rounded-lg text-[11px] font-mono-num font-bold cursor-pointer transition"
                                style={{
                                  background: act ? 'var(--accent)' : 'var(--bg)',
                                  color: act ? 'var(--accent-ink)' : 'var(--muted)',
                                  border: `1px solid ${act ? 'var(--accent)' : 'var(--border)'}`,
                                }}
                              >
                                {sz}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      {/* 🎨 Diğer Renkler (Ayrı Renk Şeridi — ikas / Shopify renk kardeşleri) */}
                      {selected.color_variants && selected.color_variants.length > 1 && (
                        <div className="p-3.5 rounded-2xl space-y-2" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                          <div className="text-[11px] font-bold flex items-center justify-between">
                            <span>🎨 Diğer Renkler ({selected.color_variants.length})</span>
                            <span className="text-[10px]" style={{ color: 'var(--muted)' }}>Her renk ayrı takip edilir</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {selected.color_variants.map((cv) => (
                              <div
                                key={cv.url}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px]"
                                style={{
                                  background: cv.is_current
                                    ? 'color-mix(in srgb, var(--accent) 18%, var(--bg))'
                                    : 'var(--bg)',
                                  border: `1px solid ${cv.is_current ? 'var(--accent)' : 'var(--border)'}`,
                                  opacity: cv.in_stock ? 1 : 0.55,
                                }}
                              >
                                <span
                                  className="font-semibold"
                                  style={{
                                    textDecoration: cv.in_stock ? 'none' : 'line-through',
                                    color: cv.is_current ? 'var(--accent)' : 'var(--ink)',
                                  }}
                                >
                                  {cv.name}
                                </span>
                                {!cv.in_stock && <span className="text-[9.5px] text-rose-400">Yok</span>}
                                {!cv.is_current && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => api.openExternal(cv.url)}
                                      className="text-[10px] px-1.5 py-0.5 rounded-md cursor-pointer"
                                      style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
                                      title="Mağazada aç"
                                    >
                                      Aç
                                    </button>
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await api.trackFromUrl(selected.folder_id || 1, cv.url);
                                        await loadAll();
                                        notify(`🎨 ${cv.name} rengi ayrı kart olarak takibe alındı!`);
                                      }}
                                      className="text-[10px] px-1.5 py-0.5 rounded-md font-bold cursor-pointer"
                                      style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                                      title="Bu rengi ayrı ürün olarak takibe al"
                                    >
                                      + Takip
                                    </button>
                                  </>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      {/* F-1.6 Sahte Aciliyet Uyarısı + F-1.7 Kısa Ad + F-4.1 Gizli Hediye Ayırma */}
                      {Number(selected.low_stock_days || 0) >= 3 && (
                        <div className="px-3.5 py-2.5 rounded-2xl text-[11px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-400/35">
                          ⚠️ Sahte Aciliyet Uyarısı: Mağaza bu üründe {selected.low_stock_days} gündür sürekli “az stok” gösteriyor.
                        </div>
                      )}
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          placeholder={selected.display_name || 'Kısa özel ad ver (ör. Lacivert Kazak)...'}
                          className="flex-1 px-3 py-1.5 rounded-xl text-[11px]"
                          style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            if (!renameDraft.trim()) {
                              notify('Kısa ad yaz (silmek için Sıfırla butonunu kullan).');
                              return;
                            }
                            await api.renameProduct(selected.id, renameDraft.trim());
                            setRenameDraft('');
                            await loadAll();
                            notify('Kısa ad kaydedildi ✓');
                          }}
                          className="px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer"
                          style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--accent)' }}
                        >
                          Adlandır
                        </button>
                        {selected.display_name && (
                          <button
                            type="button"
                            onClick={async () => {
                              await api.renameProduct(selected.id, '');
                              setRenameDraft('');
                              await loadAll();
                              notify('Orijinal ürün adına dönüldü ✓');
                            }}
                            className="px-2.5 py-1.5 rounded-xl text-[11px] cursor-pointer"
                            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--muted)' }}
                          >
                            Sıfırla
                          </button>
                        )}
                      </div>
                      {Number(selected.workspace_id || 1) !== Number(currentUser.id) && (
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await api.toggleGiftReserve(selected.id);
                            await loadAll();
                            notify(r.reserved ? '🎁 Gizli hediye olarak ayırdın (ürün sahibi görmez)!' : 'Hediye işareti kaldırıldı.');
                          }}
                          className="w-full py-2 px-3 rounded-2xl text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                          style={{
                            background: selected.gift_reserved_by ? 'rgba(236,72,153,0.18)' : 'var(--surface-2)',
                            border: `1px solid ${selected.gift_reserved_by ? 'rgba(236,72,153,0.45)' : 'var(--border)'}`,
                            color: selected.gift_reserved_by ? '#f472b6' : 'var(--muted)',
                          }}
                        >
                          <Gift className="w-3.5 h-3.5" />
                          {selected.gift_reserved_by ? '🎁 Hediye İçin Ayırdın (Sahibi Görmez)' : '🎁 Gizli Hediye Olarak Ayır'}
                        </button>
                      )}
                      <SizeChartPanel
                        title={selected.title}
                        url={selected.primary_url}
                        folderName={selected.folder_name}
                      />
                    </div>
                  )}

                  {/* İstek Listesi Etiketi & Kişisel Not */}
                  <div className="p-4 rounded-2xl space-y-2.5" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                    <div className="text-xs font-semibold flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                      İstek Listesi Önceliği & Notum
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { id: 'must', label: '🔥 Çok İstiyorum' },
                        { id: 'gift', label: '🎁 Hediye Fikri' },
                        { id: 'maybe', label: '🤔 Kararsızım' },
                      ].map((t) => {
                        const act = selected.wish_tag === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={async () => {
                              const nextTag = act ? '' : t.id;
                              await api.updateProductWish(selected.id, nextTag, personalNoteInput);
                              await loadAll();
                              notify(nextTag ? `Etiket güncellendi: ${t.label}` : 'Etiket kaldırıldı.');
                            }}
                            className="px-3 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer transition"
                            style={{
                              background: act ? 'var(--accent)' : 'var(--bg)',
                              color: act ? 'var(--accent-ink)' : 'var(--muted)',
                              border: `1px solid ${act ? 'var(--accent)' : 'var(--border)'}`,
                            }}
                          >
                            {t.label}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex gap-2">
                      <input
                        value={personalNoteInput}
                        onChange={(e) => setPersonalNoteInput(e.target.value)}
                        placeholder="Kişisel not (örn. Siyah 42 numara, maaş günü alacağım)..."
                        className="flex-1 rounded-xl px-3 py-1.5 text-xs focus:outline-none"
                        style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          await api.updateProductWish(selected.id, selected.wish_tag || '', personalNoteInput);
                          await loadAll();
                          notify('Kişisel not kaydedildi.');
                        }}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                        style={{ background: 'var(--ink)', color: 'var(--bg)' }}
                      >
                        Kaydet
                      </button>
                    </div>
                  </div>

                  {/* Voting (Partner Shared vs Solo Personal) */}
                  <div className="p-4 rounded-2xl space-y-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                    <div className="text-xs font-semibold flex items-center gap-1.5">
                      <Heart className="w-3.5 h-3.5" style={{ color: 'var(--danger)' }} />
                      {hasPartner ? 'Metehan × İlayda Ortak Karar' : 'Kişisel Karar & Not'}
                    </div>
                    {(hasPartner ? (['metehan', 'ilayda'] as const) : (['metehan'] as const)).map((who) => {
                      const cur = who === 'metehan' ? selected.vote_metehan : selected.vote_ilayda;
                      const label = hasPartner ? (who === 'ilayda' ? 'İlayda' : 'Metehan') : currentUser.display_name;
                      return (
                        <div key={who} className="flex items-center justify-between text-xs">
                          <span style={{ color: 'var(--muted)' }}>{label}</span>
                          <div className="flex gap-1.5">
                            {(['buy', 'wait', 'pass'] as const).map((v) => {
                              const vl = voteLabel(v);
                              const act = cur === v;
                              return (
                                <button
                                  key={v}
                                  onClick={() => handleVote(selected.id, who, act ? '' : v)}
                                  className="px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition"
                                  style={{
                                    background: act ? vl.bg : 'transparent',
                                    color: act ? vl.color : 'var(--muted)',
                                    border: `1px solid ${act ? vl.color : 'var(--border)'}`,
                                  }}
                                >
                                  {vl.text}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                    <div className="flex gap-2 pt-1">
                      <input
                        value={noteInput}
                        onChange={(e) => setNoteInput(e.target.value)}
                        placeholder="Kısa ortak not..."
                        className="flex-1 rounded-xl px-3 py-1.5 text-xs focus:outline-none"
                        style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                      />
                      <button
                        onClick={() => {
                          handleVote(selected.id, 'metehan', selected.vote_metehan, noteInput);
                          notify('Ortak not kaydedildi.');
                        }}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                        style={{ background: 'var(--ink)', color: 'var(--bg)' }}
                      >
                        Kaydet
                      </button>
                    </div>
                  </div>

                  {selected.sizes.length > 0 && (
                    <div className="p-4 rounded-2xl space-y-2.5" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                      <div className="text-xs font-semibold">Beden Stok Takibi (Alarm için tıkla)</div>
                      <div className="flex flex-wrap gap-1.5">
                        {selected.sizes.map((s) => {
                          const tracked = selected.tracked_sizes
                            .toUpperCase()
                            .split(',')
                            .map((x) => x.trim())
                            .includes(s.size.toUpperCase());
                          return (
                            <button
                              key={s.size}
                              onClick={() => handleToggleSize(selected, s.size)}
                              className={`px-3 py-1 rounded-full text-xs font-mono-num cursor-pointer transition ${
                                !s.in_stock && !tracked ? 'line-through opacity-50' : ''
                              }`}
                              style={{
                                background: tracked
                                  ? 'var(--accent)'
                                  : s.in_stock
                                  ? 'color-mix(in srgb, var(--accent) 14%, transparent)'
                                  : 'transparent',
                                color: tracked ? 'var(--accent-ink)' : s.in_stock ? 'var(--accent)' : 'var(--muted)',
                                border: '1px solid var(--border)',
                              }}
                            >
                              {s.size}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Right Column: Clean 3-Tab Layout */}
                <div className="lg:col-span-7 space-y-4">
                  {/* Modal Right Sub-Tabs */}
                  <div className="flex items-center gap-1.5 p-1 rounded-full w-fit" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                    {(
                      [
                        { id: 'overview', label: 'Fiyat, Grafik & Mağaza' },
                        { id: 'vault', label: 'Kasa, Dolap & Yurt Dışı' },
                        { id: 'used', label: `2. El & AI (${selected.used_listings.length})` },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        onClick={() => {
                          sound.playClick();
                          setModalTab(t.id);
                        }}
                        className="px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition"
                        style={{
                          background: modalTab === t.id ? 'var(--ink)' : 'transparent',
                          color: modalTab === t.id ? 'var(--bg)' : 'var(--muted)',
                        }}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {modalTab === 'overview' && (
                    <div className="space-y-4">
                  {/* Şimdi Al mı, Bekle mi? Gerçek Efektif Fiyat Motoru */}
                  {selected.best_new_try > 0 && (() => {
                    const price = selected.best_new_try;
                    const usdVal = rates.usd_try > 0 ? price / rates.usd_try : 0;
                    const goldGr = rates.gold_gram_try > 0 ? price / rates.gold_gram_try : 0;
                    // Peşin fiyatına 6 taksit: aylık %3.2 enflasyonla bugünkü net efektif değer (~%10.5 avantaj)
                    const effective6m = Math.round(price * 0.895);
                    const isDipNow = selected.discount_verdict.status === 'GENUINE_DIP' || selected.discount_verdict.status === 'GENUINE_DROP';
                    const isFakeNow = selected.discount_verdict.status === 'INFLATED_FAKE';
                    const verdictLabel = isDipNow ? 'ŞİMDİ AL ✓' : isFakeNow ? 'PAHALI — BEKLE' : 'NORMAL — TAKİPTE KAL';
                    const verdictColor = isDipNow ? '#10B981' : isFakeNow ? '#F43F5E' : '#F59E0B';
                    return (
                      <div className="p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3" style={{ background: 'color-mix(in srgb, var(--accent) 8%, var(--surface-2))', border: '1px solid var(--border)' }}>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full" style={{ background: `${verdictColor}25`, color: verdictColor }}>
                              {verdictLabel}
                            </span>
                            {selected.model_code && (
                              <span className="text-[11px] font-mono-num" style={{ color: 'var(--muted)' }}>
                                Model: {selected.model_code}
                              </span>
                            )}
                          </div>
                          <div className="text-xs mt-1.5 font-mono-num" style={{ color: 'var(--ink)' }}>
                            {fmtUsd(usdVal)} • {goldGr.toFixed(2)} gr Altın • Peşin fiyatına 6 taksit olursa bugünkü değeri: <strong>{fmtTry(effective6m)}</strong>
                          </div>
                        </div>
                        <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                          {selected.last_scrape_source ? `Kaynak: ${selected.last_scrape_source}` : 'Canlı D1'}
                        </div>
                      </div>
                    );
                  })()}

                  <div className="p-5 rounded-2xl flex flex-wrap items-center justify-between gap-4" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                    <div>
                      <div className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                        En Ucuz Sıfır Piyasa
                      </div>
                      <div className="font-mono-num text-3xl font-bold mt-1">
                        {selected.best_new_try > 0 ? (
                          currency === 'TRY' ? (
                            <OdometerPrice value={selected.best_new_try} currency="TRY" />
                          ) : (
                            fmtPrice(selected.best_new_try)
                          )
                        ) : (
                          '—'
                        )}
                      </div>
                      <div className="text-xs mt-1.5" style={{ color: 'var(--muted)' }}>
                        {selected.discount_verdict.explanation}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1.5 rounded-full px-3 py-1.5" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
                        <Bell className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                        <input
                          value={targetInput}
                          onChange={(e) => setTargetInput(e.target.value)}
                          placeholder="Hedef ₺"
                          className="w-20 bg-transparent text-xs font-mono-num focus:outline-none"
                          style={{ color: 'var(--ink)' }}
                        />
                      </div>
                      <button
                        onClick={async () => {
                          const v = targetInput.trim() ? Number(targetInput) : null;
                          await api.setTargetPrice(selected.id, v);
                          await loadAll();
                          notify(v ? `Hedef fiyat ${fmtTry(v)} olarak ayarlandı.` : 'Hedef fiyat temizlendi.');
                        }}
                        className="px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
                        style={{ background: 'var(--ink)', color: 'var(--bg)' }}
                      >
                        Alarm Kur
                      </button>
                    </div>
                  </div>

                  {/* v8.0-a: Arzu Termometresi & 10 Gün Kuralı Yasal İndirim Denetçisi */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {/* 🌡️ Arzu Termometresi */}
                    <div
                      className="p-4 rounded-2xl space-y-2.5"
                      style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">🌡️ Arzu Termometresi</span>
                        {selected.buy_signal && (
                          <span
                            className="px-2.5 py-0.5 rounded-full text-[10px] font-bold"
                            style={{
                              background:
                                selected.buy_signal.status === 'buy_now'
                                  ? 'rgba(16,185,129,0.2)'
                                  : selected.buy_signal.status === 'skip_low_desire'
                                  ? 'rgba(56,189,248,0.18)'
                                  : 'rgba(255,255,255,0.08)',
                              color:
                                selected.buy_signal.status === 'buy_now'
                                  ? 'var(--accent)'
                                  : selected.buy_signal.status === 'skip_low_desire'
                                  ? '#7DD3FC'
                                  : 'var(--ink)',
                            }}
                          >
                            {selected.buy_signal.badge}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {[
                          { v: 1, lbl: '1', tip: 'Sadece bakıyorum' },
                          { v: 2, lbl: '2', tip: 'Olabilir' },
                          { v: 3, lbl: '3', tip: 'İstiyorum' },
                          { v: 4, lbl: '4', tip: 'Çok istiyorum' },
                          { v: 5, lbl: '5', tip: 'Kesin alacağım' },
                        ].map((opt) => {
                          const active = (selected.desire_score ?? 3) === opt.v;
                          return (
                            <button
                              key={opt.v}
                              title={opt.tip}
                              onClick={async () => {
                                await api.updateProductDesire(selected.id, { desire_score: opt.v });
                                await loadAll();
                                notify(`Arzu puanı ${opt.v}/5 (${opt.tip}) kaydedildi.`);
                              }}
                              className="py-1.5 rounded-xl text-xs font-mono-num font-bold cursor-pointer transition"
                              style={{
                                background: active ? 'var(--accent)' : 'var(--bg)',
                                color: active ? 'var(--accent-ink)' : 'var(--ink)',
                                border: '1px solid var(--border)',
                              }}
                            >
                              {opt.lbl}
                            </button>
                          );
                        })}
                      </div>
                      {selected.buy_signal && (
                        <div className="text-[11px] leading-snug" style={{ color: 'var(--muted)' }}>
                          {selected.buy_signal.explanation}
                        </div>
                      )}
                    </div>

                    {/* ⚖️ 10 Gün Kuralı Yasal İndirim Denetçisi */}
                    <div
                      className="p-4 rounded-2xl space-y-2.5"
                      style={{
                        background:
                          selected.legal_discount?.status === 'violation'
                            ? 'rgba(244,63,94,0.1)'
                            : 'var(--surface-2)',
                        border: `1px solid ${
                          selected.legal_discount?.status === 'violation'
                            ? 'rgba(244,63,94,0.4)'
                            : 'var(--border)'
                        }`,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">⚖️ 10 Gün Kuralı Denetçisi</span>
                        {selected.legal_discount && (
                          <span
                            className="px-2.5 py-0.5 rounded-full text-[10px] font-bold"
                            style={{
                              background:
                                selected.legal_discount.status === 'violation'
                                  ? 'rgba(244,63,94,0.25)'
                                  : selected.legal_discount.status === 'genuine'
                                  ? 'rgba(16,185,129,0.2)'
                                  : 'rgba(255,255,255,0.08)',
                              color:
                                selected.legal_discount.status === 'violation'
                                  ? '#FDA4AF'
                                  : selected.legal_discount.status === 'genuine'
                                  ? 'var(--accent)'
                                  : 'var(--ink)',
                            }}
                          >
                            {selected.legal_discount.badge}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] leading-snug" style={{ color: 'var(--muted)' }}>
                        {selected.legal_discount?.explanation || 'Son 10 gün fiyat geçmişi izleniyor.'}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          value={listPriceInput}
                          onChange={(e) => setListPriceInput(e.target.value)}
                          placeholder={
                            selected.list_price_try
                              ? `Üstü çizili: ${Math.round(selected.list_price_try)} ₺`
                              : 'Üstü çizili fiyat ₺ (test et)'
                          }
                          className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl text-xs font-mono-num bg-transparent focus:outline-none"
                          style={{ border: '1px solid var(--border)', color: 'var(--ink)' }}
                        />
                        <button
                          onClick={async () => {
                            const v = listPriceInput.trim() ? Number(listPriceInput) : null;
                            await api.updateProductDesire(selected.id, { list_price_try: v });
                            setListPriceInput('');
                            await loadAll();
                            notify(v ? `Üstü çizili fiyat (${fmtTry(v)}) 10 Gün Kuralı ile denetlendi.` : 'Üstü çizili fiyat temizlendi.');
                          }}
                          className="px-3 py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer shrink-0"
                          style={{ background: 'var(--ink)', color: 'var(--bg)' }}
                        >
                          Denetle
                        </button>
                      </div>
                      {selected.legal_discount?.status === 'violation' && selected.legal_discount.complaint_text && (
                        <button
                          onClick={() => {
                            navigator.clipboard?.writeText(selected.legal_discount!.complaint_text);
                            notify('10 Gün Kuralı ihlal kanıtı panoya kopyalandı (HFA / Ticaret Bakanlığı).');
                          }}
                          className="w-full py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer"
                          style={{ background: 'rgba(244,63,94,0.22)', color: '#FDA4AF', border: '1px solid rgba(244,63,94,0.35)' }}
                        >
                          📋 İhlal Kanıtını Kopyala
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Chart */}
                  <div className="p-4 rounded-2xl" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold flex items-center gap-1.5">
                        <TrendingDown className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                        Fiyat Geçmişi ({currency === 'GOLD' ? 'TRY' : currency})
                      </span>
                      <span className="text-[11px] font-mono-num" style={{ color: 'var(--muted)' }}>
                        Dip: {fmtPrice(selected.discount_verdict.min_all_try)} • Ort:{' '}
                        {fmtPrice(selected.discount_verdict.avg_30d_try)}
                      </span>
                    </div>
                    <PriceChart
                      history={selected.history}
                      currency={currency === 'USD' ? 'USD' : 'TRY'}
                      targetPriceTry={selected.target_price_try}
                      currentUsdRate={rates.usd_try}
                    />
                  </div>

                  {/* Installment + TR Bank Cards */}
                  {selected.best_new_try > 0 && (
                    <div className="p-4 rounded-2xl space-y-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold flex items-center gap-1.5">
                          <CreditCard className="w-3.5 h-3.5" style={{ color: 'var(--accent-2)' }} />
                          Taksit, Kargo & Kart Kampanyası
                        </span>
                        <div className="flex items-center gap-2 text-[11px]" style={{ color: 'var(--muted)' }}>
                          <span>Kargo ₺:</span>
                          <input
                            type="number"
                            value={shippingCost}
                            onChange={(e) => setShippingCost(Number(e.target.value) || 0)}
                            className="w-16 rounded-lg px-2 py-0.5 font-mono-num"
                            style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                          />
                          <span>Aylık %:</span>
                          <input
                            type="number"
                            step="0.2"
                            value={installmentRate}
                            onChange={(e) => setInstallmentRate(Number(e.target.value) || 0)}
                            className="w-14 rounded-lg px-2 py-0.5 font-mono-num"
                            style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-4 gap-2">
                        {[1, 3, 6, 9].map((m) => {
                          const base = selected.best_new_try + shippingCost;
                          const total = m === 1 ? base : base * (1 + (installmentRate / 100) * (m - 1));
                          const monthly = total / m;
                          return (
                            <div
                              key={m}
                              className="p-2.5 rounded-xl text-center"
                              style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}
                            >
                              <div className="text-[10px]" style={{ color: 'var(--muted)' }}>
                                {m === 1 ? 'Peşin' : `${m} Taksit`}
                              </div>
                              <div className="font-mono-num text-xs font-bold mt-0.5">
                                {fmtTry(monthly)}
                                {m > 1 ? '/ay' : ''}
                              </div>
                              <div className="font-mono-num text-[10px] mt-0.5" style={{ color: 'var(--muted)' }}>
                                Top: {fmtTry(total)}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      {userCards && (
                        <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                          Kartların ({userCards}): Peşin fiyatına 3 taksit / puan kampanyasını ödeme öncesi BonusFlaş / World Mobil’den aktive etmeyi unutma.
                        </div>
                      )}
                    </div>
                  )}

                  {/* Retail Offers (in Overview Tab) — 3 Seviyeli Stok + Kategori Mağaza Arama + Alternatif Link */}
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-semibold">Mağaza Teklifleri ({selected.offers.length})</div>
                      <button
                        type="button"
                        disabled={findStoresBusy}
                        onClick={async () => {
                          setFindStoresBusy(true);
                          try {
                            const r = await api.findProductStores(selected.id);
                            setStoreCandidates(r.candidates || []);
                            if (r.pending && r.job_id) {
                              notify(r.message || "PC ev-IP'si mağazaları tarıyor...");
                              for (let poll = 0; poll < 15; poll++) {
                                await new Promise((res) => setTimeout(res, 2000));
                                const jr = await api.getJobStatus(r.job_id).catch(() => null);
                                if (jr && (jr.status === 'done' || jr.status === 'error')) {
                                  if (jr.candidates?.length) setStoreCandidates(jr.candidates);
                                  await loadAll();
                                  notify(
                                    jr.added > 0
                                      ? `${jr.added} mağaza bulundu ve eklendi ✓${jr.candidates?.length ? ` (+${jr.candidates.length} yakın aday)` : ''}`
                                      : jr.candidates?.length
                                      ? `${jr.candidates.length} yakın mağaza adayı bulundu — aşağıdan tek tıkla bağlayabilirsin.`
                                      : jr.error || 'PC taraması bitti, doğrudan eşleşme bulunamadı.'
                                  );
                                  break;
                                }
                              }
                            } else {
                              await loadAll();
                              notify(r.message || 'Mağaza taraması tamamlandı.');
                            }
                          } catch (e: any) {
                            notify(e?.message || 'Mağaza araması başarısız.');
                          } finally {
                            setFindStoresBusy(false);
                          }
                        }}
                        className="px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        style={{ background: 'rgba(16,185,129,0.16)', color: 'var(--accent)', border: '1px solid rgba(16,185,129,0.35)' }}
                      >
                        {findStoresBusy ? 'Mağazalar taranıyor...' : '🔍 Diğer Mağazalarda Ara'}
                      </button>
                    </div>
                    {(showAllOffers ? selected.offers : selected.offers.slice(0, 5)).map((o) => {
                      const isOut = o.stock_status === 'out_of_stock' || !o.in_stock;
                      const isLow = o.stock_status === 'low_stock';
                      return (
                        <div
                          key={o.id}
                          className="px-4 py-3 rounded-2xl flex items-center justify-between gap-3"
                          style={{
                            background: 'var(--surface-2)',
                            border: `1px solid ${isOut ? 'rgba(244,63,94,0.35)' : isLow ? 'rgba(245,158,11,0.35)' : 'var(--border)'}`,
                            opacity: isOut ? 0.72 : 1,
                          }}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold flex items-center gap-2 flex-wrap">
                              <span>{o.store_name}</span>
                              {isOut ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300">
                                  ⛔ {o.stock_note || 'Stok Tükendi'}
                                </span>
                              ) : isLow ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300">
                                  ⚠️ {o.stock_note || 'Tükeniyor'}
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300">
                                  ✓ Stokta
                                </span>
                              )}
                            </div>
                            <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                              {o.seller_name} • Güven %{o.trust_score}
                            </div>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span
                              className={`font-mono-num text-sm font-bold ${isOut ? 'line-through opacity-65' : ''}`}
                              style={{ color: isOut ? 'var(--muted)' : 'var(--accent)' }}
                            >
                              {fmtPrice(o.price_try + o.shipping_try)}
                            </span>
                            <button
                              onClick={() => api.openExternal(o.url)}
                              aria-label="Mağazaya git"
                              className="p-2 rounded-full cursor-pointer"
                              style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    {selected.offers.length > 5 && (
                      <button
                        type="button"
                        onClick={() => setShowAllOffers((v) => !v)}
                        className="w-full py-2 rounded-xl text-[11px] font-semibold cursor-pointer"
                        style={{ background: 'var(--surface-2)', color: 'var(--muted)', border: '1px solid var(--border)' }}
                      >
                        {showAllOffers ? 'Daha az göster' : `Tümünü göster (+${selected.offers.length - 5} mağaza)`}
                      </button>
                    )}
                    {/* Yakın Mağaza Adayları (Başlığı farklı olsa bile tek tıkla bağla) */}
                    {storeCandidates.length > 0 && (
                      <div className="p-3 rounded-2xl space-y-2" style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.28)' }}>
                        <div className="text-[11px] font-bold" style={{ color: 'var(--accent)' }}>
                          🔍 Yakın Mağaza Adayları ({storeCandidates.length}) — Aynı ürünse tek tıkla bağla:
                        </div>
                        {storeCandidates.map((c, idx) => (
                          <div key={idx} className="flex items-center justify-between gap-2 text-xs py-1.5" style={{ borderTop: idx ? '1px solid var(--border)' : 'none' }}>
                            <div className="min-w-0 flex-1">
                              <div className="font-semibold truncate">{c.store_name}</div>
                              <div className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                                {c.title}{c.price_try > 0 ? ` • ${fmtPrice(c.price_try)}` : ''}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  const r = await api.addProductOfferUrl(selected.id, c.url);
                                  setStoreCandidates((prev) => prev.filter((x) => x.url !== c.url));
                                  await loadAll();
                                  notify(r.message || `${c.store_name} bağlandı ✓`);
                                } catch (e: any) {
                                  notify(e?.message || 'Bağlanamadı');
                                }
                              }}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer shrink-0"
                              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                            >
                              + Bağla
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    {/* Manuel Alternatif Mağaza Linki Bağlama (ör. markanın kendi sitesi) */}
                    <div className="flex gap-2 pt-1">
                      <input
                        value={altOfferUrlInput}
                        onChange={(e) => setAltOfferUrlInput(e.target.value)}
                        placeholder="+ Alternatif mağaza linki bağla (ör. markanın kendi sitesi)..."
                        className="flex-1 rounded-xl px-3 py-2 text-xs bg-transparent focus:outline-none"
                        style={{ border: '1px solid var(--border)', color: 'var(--ink)' }}
                      />
                      <button
                        type="button"
                        disabled={altOfferBusy || !altOfferUrlInput.trim().startsWith('http')}
                        onClick={async () => {
                          setAltOfferBusy(true);
                          try {
                            const r = await api.addProductOfferUrl(selected.id, altOfferUrlInput.trim());
                            setAltOfferUrlInput('');
                            await loadAll();
                            notify(r.message || 'Alternatif mağaza bağlandı ✓');
                          } catch (e: any) {
                            notify(e?.message || 'Link bağlanamadı.');
                          } finally {
                            setAltOfferBusy(false);
                          }
                        }}
                        className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-45 shrink-0"
                        style={{ background: 'var(--ink)', color: 'var(--bg)' }}
                      >
                        {altOfferBusy ? '...' : 'Bağla'}
                      </button>
                    </div>
                  </div>
                    </div>
                  )}

                  {/* Vault Tab: Cargo, 2Y Warranty, Digital Closet CPW, Batch/Dupe, Secret Gift & Glocalzone/Grabr Travel */}
                  {modalTab === 'vault' && (
                  <div className="p-4 rounded-2xl space-y-3.5" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold flex items-center gap-1.5">
                        <Truck className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                        Kargo, Garanti Kasası, Dolap (CPW) & Yurt Dışı
                      </span>
                      <button
                        onClick={async () => {
                          const next = !selected.is_secret_gift;
                          await api.updateVaultMeta({ product_id: selected.id, is_secret_gift: next });
                          sound.playToggle(next);
                          await loadAll();
                          notify(next ? 'Gizli Sürpriz Hediye kasasına alındı (İlayda göremez).' : 'Gizli hediye işareti kaldırıldı.');
                        }}
                        className="px-2.5 py-1 rounded-full text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                        style={{
                          background: selected.is_secret_gift ? 'var(--accent)' : 'var(--bg)',
                          color: selected.is_secret_gift ? 'var(--accent-ink)' : 'var(--muted)',
                          border: '1px solid var(--border)',
                        }}
                      >
                        <Gift className="w-3 h-3" />
                        {selected.is_secret_gift ? 'Gizli Hediye ✓' : 'Gizli Hediye Yap'}
                      </button>
                    </div>

                    {/* Digital Closet CPW & 2nd-Hand Resale Assistant */}
                    <div className="p-3 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
                      <div className="flex items-center gap-2">
                        <Shirt className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                        <div>
                          <div className="font-semibold">
                            Dijital Dolap: {selected.wear_count} kez kullanıldı
                          </div>
                          <div className="text-[10px] font-mono-num" style={{ color: 'var(--muted)' }}>
                            {selected.wear_count > 0 && selected.best_new_try > 0
                              ? `Kullanım başı maliyet: ${fmtTry((selected.purchased_price_try || selected.best_new_try) / selected.wear_count)}`
                              : 'Giyim/kullanım sayacını artırdıkça gerçek maliyet düşer'}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={async () => {
                            await api.incrementWearCount(selected.id, 1);
                            sound.playClick();
                            await loadAll();
                          }}
                          className="px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer"
                          style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                        >
                          +1 Kullanım
                        </button>
                        <button
                          onClick={() => {
                            const fair = Math.round(((selected.best_new_try || 1000) * 0.68) / 50) * 50;
                            navigator.clipboard.writeText(
                              `${selected.title} — Temiz kullanıldı (${selected.wear_count} kullanım). Güncel sıfırı ${fmtTry(selected.best_new_try)}. Adil fiyat: ${fmtTry(fair)}, Param Güvende ile kargolanır.`
                            );
                            sound.playChime();
                            notify(`2. Elde Sat ilan metni kopyalandı (Öneri: ${fmtTry(fair)}).`);
                          }}
                          className="px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer"
                          style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                        >
                          2. Elde Sat ↗
                        </button>
                      </div>
                    </div>

                    {/* Cargo + 2Y Warranty + Batch + Foreign EUR inputs */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                      <select
                        value={vaultDraft.cargo_company}
                        onChange={(e) => setVaultDraft({ ...vaultDraft, cargo_company: e.target.value })}
                        className="rounded-xl px-2.5 py-1.5"
                        style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                      >
                        {['HepsiJet', 'Yurtiçi Kargo', 'Trendyol Express', 'Kolay Gelsin', 'Aras Kargo', 'MNG Kargo'].map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                      <input
                        placeholder="Kargo Takip No"
                        value={vaultDraft.cargo_tracking_no}
                        onChange={(e) => setVaultDraft({ ...vaultDraft, cargo_tracking_no: e.target.value })}
                        className="rounded-xl px-2.5 py-1.5 font-mono-num"
                        style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                      />
                      <input
                        placeholder="Fatura / Garanti Notu"
                        value={vaultDraft.receipt_note}
                        onChange={(e) => setVaultDraft({ ...vaultDraft, receipt_note: e.target.value })}
                        className="rounded-xl px-2.5 py-1.5"
                        style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                      />
                      <input
                        placeholder="Kozmetik Batch Code"
                        value={vaultDraft.batch_code}
                        onChange={(e) => setVaultDraft({ ...vaultDraft, batch_code: e.target.value })}
                        className="rounded-xl px-2.5 py-1.5 font-mono-num"
                        style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                      />
                      <input
                        type="number"
                        placeholder="Avrupa Fiyatı (€)"
                        value={vaultDraft.foreign_eur_price}
                        onChange={(e) => setVaultDraft({ ...vaultDraft, foreign_eur_price: e.target.value })}
                        className="rounded-xl px-2.5 py-1.5 font-mono-num"
                        style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                      />
                      <button
                        onClick={async () => {
                          await api.updateVaultMeta({
                            product_id: selected.id,
                            cargo_company: vaultDraft.cargo_company,
                            cargo_tracking_no: vaultDraft.cargo_tracking_no,
                            warranty_months: vaultDraft.warranty_months,
                            receipt_note: vaultDraft.receipt_note,
                            batch_code: vaultDraft.batch_code,
                            pao_months: vaultDraft.pao_months,
                            foreign_eur_price: vaultDraft.foreign_eur_price ? Number(vaultDraft.foreign_eur_price) : 0,
                          });
                          sound.playChime();
                          await loadAll();
                          notify('Kasa bilgileri kaydedildi.');
                        }}
                        className="rounded-xl px-3 py-1.5 font-semibold cursor-pointer"
                        style={{ background: 'var(--ink)', color: 'var(--bg)' }}
                      >
                        Kasayı Kaydet
                      </button>
                    </div>

                    {vaultDraft.cargo_tracking_no && (
                      <button
                        onClick={() => api.openExternal(getCargoTrackUrl(vaultDraft.cargo_company, vaultDraft.cargo_tracking_no))}
                        className="text-[11px] font-semibold hover:underline cursor-pointer"
                        style={{ color: 'var(--accent)' }}
                      >
                        📦 {vaultDraft.cargo_company} Canlı Kargo Takip ({vaultDraft.cargo_tracking_no}) ↗
                      </button>
                    )}

                    {/* Glocalzone / Grabr / Amazon.de / Idealo.de Travel-Carry Calculator */}
                    <div className="p-3.5 rounded-xl space-y-2.5 text-[11px]" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold flex items-center gap-1.5" style={{ color: 'var(--accent-2)' }}>
                          <Globe className="w-3.5 h-3.5" />
                          Yurt Dışı Yolcu Beraberi (Glocalzone / Grabr / Seyahat)
                        </span>
                        <label className="flex items-center gap-1 cursor-pointer" style={{ color: 'var(--muted)' }}>
                          <input
                            type="checkbox"
                            checked={travelTaxFree}
                            onChange={(e) => setTravelTaxFree(e.target.checked)}
                          />
                          Tax-Free (-%10)
                        </label>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[10px]" style={{ color: 'var(--muted)' }}>
                        <span>Yolcu Ödülü %:</span>
                        <input
                          type="number"
                          value={travelRewardPct}
                          onChange={(e) => setTravelRewardPct(Number(e.target.value) || 0)}
                          className="w-12 rounded-lg px-1.5 py-0.5 font-mono-num"
                          style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                        />
                        <span>Platform Hizmet %:</span>
                        <input
                          type="number"
                          value={travelServicePct}
                          onChange={(e) => setTravelServicePct(Number(e.target.value) || 0)}
                          className="w-12 rounded-lg px-1.5 py-0.5 font-mono-num"
                          style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                        />
                      </div>

                      {Number(vaultDraft.foreign_eur_price) > 0 && selected.best_new_try > 0 && (() => {
                        const eur = Number(vaultDraft.foreign_eur_price);
                        const selfEur = travelTaxFree ? eur * 0.9 : eur;
                        const selfTry = selfEur * rates.eur_try;
                        const glocalTry = eur * (1 + (travelRewardPct + travelServicePct) / 100) * rates.eur_try;
                        const isPhone = /iphone|galaxy s|pixel|telefon|xiaomi 1/i.test(selected.title);
                        return (
                          <div className="space-y-1.5 pt-1">
                            <div className="grid grid-cols-2 gap-2">
                              <div className="p-2 rounded-lg" style={{ background: 'var(--surface-2)' }}>
                                <div className="text-[10px]" style={{ color: 'var(--muted)' }}>Kendi Seyahatinle</div>
                                <div className="font-mono-num font-bold text-xs">{fmtTry(selfTry)}</div>
                                <div className="text-[10px]" style={{ color: selected.best_new_try > selfTry ? 'var(--accent)' : 'var(--danger)' }}>
                                  TR farkı: {fmtTry(selected.best_new_try - selfTry)}
                                </div>
                              </div>
                              <div className="p-2 rounded-lg" style={{ background: 'var(--surface-2)' }}>
                                <div className="text-[10px]" style={{ color: 'var(--muted)' }}>Glocalzone / Grabr Tahmini</div>
                                <div className="font-mono-num font-bold text-xs">{fmtTry(glocalTry)}</div>
                                <div className="text-[10px]" style={{ color: selected.best_new_try > glocalTry ? 'var(--accent)' : 'var(--danger)' }}>
                                  TR farkı: {fmtTry(selected.best_new_try - glocalTry)}
                                </div>
                              </div>
                            </div>
                            {isPhone && (
                              <div className="text-[10px]" style={{ color: 'var(--danger)' }}>
                                ⚠ Telefon/IMEI Uyarısı: Yurt dışı telefonlarda pasaport IMEI kayıt harcını toplam maliyete eklemeyi unutma.
                              </div>
                            )}
                            <div className="text-[10px]" style={{ color: 'var(--muted)' }}>
                              Not: Türkiye’de 30€ kargo muafiyeti kalktığı için sadece yolcu beraberi / Glocalzone / Grabr mantıklıdır.
                            </div>
                          </div>
                        );
                      })()}

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {[
                          { label: 'Glocalzone ↗', url: `https://www.glocalzone.com/tr/search?q=${encodeURIComponent(selected.title.split(' ').slice(0, 4).join(' '))}` },
                          { label: 'Grabr ↗', url: `https://grabr.io/en/shop?q=${encodeURIComponent(selected.title.split(' ').slice(0, 4).join(' '))}` },
                          { label: 'Amazon.de ↗', url: `https://www.amazon.de/s?k=${encodeURIComponent(selected.title.split(' ').slice(0, 4).join(' '))}` },
                          { label: 'Idealo.de ↗', url: `https://www.idealo.de/preisvergleich/MainSearchProductCategory.html?q=${encodeURIComponent(selected.title.split(' ').slice(0, 4).join(' '))}` },
                        ].map((lnk) => (
                          <button
                            key={lnk.label}
                            onClick={() => api.openExternal(lnk.url)}
                            className="px-2.5 py-1 rounded-full text-[10px] font-semibold cursor-pointer"
                            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                          >
                            {lnk.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Perfume Dupe Finder */}
                    {(() => {
                      const dupe = findPerfumeDupe(selected.title);
                      if (!dupe) return null;
                      return (
                        <div className="p-2.5 rounded-xl text-[11px]" style={{ background: 'color-mix(in srgb, var(--accent) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--accent) 28%, transparent)' }}>
                          <strong style={{ color: 'var(--accent)' }}>✨ Parfüm Muadili (Dupe):</strong> {dupe.dupe} —{' '}
                          <span style={{ color: 'var(--muted)' }}>{dupe.note}</span>
                        </div>
                      );
                    })()}
                  </div>
                  )}

                  {/* 2nd Hand + Local Ollama Defect Detector Tab */}
                  {modalTab === 'used' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold" style={{ color: 'var(--accent-2)' }}>
                        2. El Piyasa & Lokal AI Kusur Dedektörü ({selected.used_listings.length})
                      </span>
                      <button
                        onClick={() => setShowManualUsed((v) => !v)}
                        className="text-[11px] hover:underline cursor-pointer"
                        style={{ color: 'var(--accent-2)' }}
                      >
                        + Manuel 2. El İlan Ekle
                      </button>
                    </div>

                    {showManualUsed && (
                      <form
                        onSubmit={handleAddManualUsed}
                        className="p-3.5 rounded-2xl grid grid-cols-2 gap-2 text-xs"
                        style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                      >
                        <input
                          placeholder="İlan başlığı / kısa açıklama"
                          value={manualUsed.title}
                          onChange={(e) => setManualUsed({ ...manualUsed, title: e.target.value })}
                          className="col-span-2 rounded-xl px-3 py-1.5"
                          style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                        />
                        <input
                          placeholder="Fiyat (₺)"
                          type="number"
                          value={manualUsed.price_try}
                          onChange={(e) => setManualUsed({ ...manualUsed, price_try: e.target.value })}
                          className="rounded-xl px-3 py-1.5"
                          style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                        />
                        <input
                          placeholder="Şehir"
                          value={manualUsed.city}
                          onChange={(e) => setManualUsed({ ...manualUsed, city: e.target.value })}
                          className="rounded-xl px-3 py-1.5"
                          style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--ink)' }}
                        />
                        <button
                          type="submit"
                          className="col-span-2 py-2 rounded-xl font-semibold cursor-pointer"
                          style={{ background: 'var(--accent-2)', color: '#fff' }}
                        >
                          2. El İlanı Kaydet
                        </button>
                      </form>
                    )}

                    {selected.used_listings.map((u) => {
                      const ai = aiResult[u.id];
                      return (
                        <div
                          key={u.id}
                          className="p-3.5 rounded-2xl space-y-2"
                          style={{ background: 'color-mix(in srgb, var(--accent-2) 8%, transparent)', border: '1px solid color-mix(in srgb, var(--accent-2) 24%, transparent)' }}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="text-xs font-medium truncate">{u.title}</div>
                              <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                                {u.platform} • {u.city} • Güven %{u.trust_score}
                                {u.param_guvende ? ' • Param Güvende' : ''}
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono-num text-sm font-bold" style={{ color: 'var(--accent-2)' }}>
                                {fmtPrice(u.price_try)}
                              </span>
                              <button
                                onClick={() =>
                                  handleAnalyzeUsed(u.id, u.title, u.price_try, selected.best_new_try)
                                }
                                disabled={aiLoadingId === u.id}
                                className="px-2.5 py-1 rounded-full text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                                style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}
                              >
                                <Bot className="w-3 h-3" style={{ color: 'var(--accent)' }} />
                                {aiLoadingId === u.id ? 'Analiz...' : 'AI Kusur'}
                              </button>
                            </div>
                          </div>

                          {ai && (
                            <div className="p-3 rounded-xl text-[11px] space-y-1.5" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
                              <div className="flex items-center justify-between">
                                <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                                  {ai.engine} • Risk: {ai.risk_level}
                                </span>
                                <span className="font-mono-num">Adil Teklif: {fmtTry(ai.fair_price_try)}</span>
                              </div>
                              <div style={{ color: 'var(--muted)' }}>{ai.summary}</div>
                              {ai.red_flags.length > 0 && (
                                <div className="flex flex-wrap gap-1 pt-0.5">
                                  {ai.red_flags.map((rf, i) => (
                                    <span key={i} className="px-2 py-0.5 rounded-full text-[10px]" style={{ background: 'rgba(244,63,94,0.16)', color: 'var(--danger)' }}>
                                      ⚠ {rf}
                                    </span>
                                  ))}
                                </div>
                              )}
                              <button
                                onClick={() => {
                                  navigator.clipboard.writeText(ai.bargain_script);
                                  notify('AI pazarlık mesajı kopyalandı.');
                                }}
                                className="text-[10px] font-semibold hover:underline cursor-pointer"
                                style={{ color: 'var(--accent)' }}
                              >
                                Pazarlık Mesajını Kopyala ↗
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {showSettings && (
        <SettingsModal
          onClose={() => {
            setShowSettings(false);
            loadAll();
          }}
          onToast={notify}
          onThemeChange={(t) => setActiveTheme(t)}
          isAdmin={currentUser.role === 'admin'}
          hasPartner={hasPartner}
        />
      )}

      <GuideModal
        open={showGuide}
        role={currentUser.role}
        onClose={() => {
          setShowGuide(false);
          try {
            localStorage.setItem('hayye_guide_seen', '1');
          } catch {}
        }}
      />

      <AnimatePresence>
        {showPalette && (
          <CommandPalette
            onClose={() => setShowPalette(false)}
            actions={[
              { id: 'disc', label: 'Keşfet — Gerçek İndirim Akışına Git', hint: 'Canlı 120+ düşüş', icon: <PaletteIcons.Compass className="w-4 h-4" />, run: () => setActiveTab('discover') },
              { id: 'stg', label: 'Sahne — İstanbul Konser & Etkinlik Radarı', hint: 'Biletinial, Mobilet, Bubilet', icon: <Ticket className="w-4 h-4" />, run: () => setActiveTab('stage') },
              { id: 'gal', label: 'Koleksiyon & Lookbook', icon: <PaletteIcons.LayoutGrid className="w-4 h-4" />, run: () => setActiveTab('gallery') },
              ...(hasPartner ? [{ id: 'shr', label: 'Metehan × İlayda Ortak Pano', icon: <PaletteIcons.Users className="w-4 h-4" />, run: () => setActiveTab('shared') }] : []),
              ...(hasPartner ? [{ id: 'cyz', label: 'Ortak Çeyiz & Ev Kurulumu', hint: 'Oda oda liste', icon: <Home className="w-4 h-4" />, run: () => setActiveTab('ceyiz') }] : []),
              { id: 'mb', label: 'Kombin & Ev Moodboard', icon: <PaletteIcons.Layers className="w-4 h-4" />, run: () => setActiveTab('moodboard') },
              { id: 'kasa', label: 'Kasa — Altın, Portföy, Abonelik & Kargo', icon: <Coins className="w-4 h-4" />, run: () => setActiveTab('kasa') },
              { id: 'ord', label: 'Aldıklarım & Garanti/Kargo', icon: <PaletteIcons.Package className="w-4 h-4" />, run: () => setActiveTab('orders') },
              { id: 'sec', label: showSecretOnly ? 'Gizli Hediye Filtresini Kapat' : 'Gizli Sürpriz Hediye Kasasını Aç', hint: 'İlayda göremez', icon: <PaletteIcons.Gift className="w-4 h-4" />, run: () => { setShowSecretOnly((v) => !v); setActiveTab('gallery'); } },
              { id: 'hud', label: 'Mini Acrylic HUD Penceresini Aç / Kapat', hint: 'Her zaman üstte', icon: <PaletteIcons.Monitor className="w-4 h-4" />, run: () => { api.toggleMiniHud().catch(() => {}); } },
              { id: 'snap', label: 'Tüm Fiyatları Dondur (Sezon Snapshot)', icon: <PaletteIcons.Camera className="w-4 h-4" />, run: handleSnapshotAll },
              { id: 'snd', label: soundOn ? 'UI Mikro Seslerini Kapat' : 'UI Mikro Seslerini Aç', icon: soundOn ? <PaletteIcons.VolumeX className="w-4 h-4" /> : <PaletteIcons.Volume2 className="w-4 h-4" />, run: () => { const n = !soundOn; setSoundOn(n); sound.enabled = n; } },
              { id: 'set', label: 'Ayarlar & 5 Tema', icon: <PaletteIcons.Settings className="w-4 h-4" />, run: () => setShowSettings(true) },
            ]}
          />
        )}
      </AnimatePresence>

      <ScreenshotFinderModal
        open={showScreenshotFinder}
        onClose={() => setShowScreenshotFinder(false)}
        onSearchQuery={(q) => {
          setQuery(q);
          setShowCandidates(true);
          setSearching(true);
          api
            .searchLiveTr(q)
            .then(setCandidates)
            .catch(() => {})
            .finally(() => setSearching(false));
        }}
        onProductAdded={loadAll}
        onToast={notify}
      />

      <CompareModal
        open={showCompare}
        onClose={() => setShowCompare(false)}
        products={products}
        rates={rates}
      />

      <UrlPreviewModal
        open={urlPreviewOpen}
        loading={urlPreviewLoading}
        preview={urlPreviewData}
        folders={folders}
        defaultFolderId={activeFolder ?? folders[0]?.id ?? 1}
        onCancel={() => {
          setUrlPreviewOpen(false);
          setUrlPreviewData(null);
        }}
        onConfirm={async ({ folderId, wishTag, personalNote }) => {
          if (!urlPreviewData) return;
          const pid = await api.trackFromUrl(folderId, urlPreviewData.url);
          if (pid && (wishTag || personalNote)) {
            await api.updateProductWish(pid, wishTag, personalNote).catch(() => {});
          }
          setQuery('');
          setUrlPreviewOpen(false);
          setUrlPreviewData(null);
          await loadAll();
          if (pid) setSelectedId(pid);
          notify('Ürün listene eklendi!');
        }}
      />

      {/* Mobile Clean 5-Tab Bottom Bar (< 640px) */}
      <nav
        className="sm:hidden fixed bottom-0 left-0 right-0 z-40 safe-bottom px-2 pt-1.5 pb-2 glass-panel"
        style={{ borderTop: '1px solid var(--border)', borderLeft: 'none', borderRight: 'none', borderBottom: 'none' }}
      >
        <div className="grid grid-cols-5 gap-1">
          {[
            { id: 'gallery', label: 'Galeri', icon: LayoutGrid },
            { id: 'discover', label: 'Keşfet', icon: Compass },
            { id: 'kasa', label: 'Kasa', icon: Coins },
            { id: 'group', label: 'Grup', icon: Share2 },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id && !showMobileDrawer;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setShowMobileDrawer(false);
                  setActiveTab(item.id as DockTab);
                }}
                className="flex flex-col items-center justify-center py-1.5 rounded-2xl text-[10px] font-semibold gap-0.5 cursor-pointer transition"
                style={{
                  background: active ? 'color-mix(in srgb, var(--accent) 18%, transparent)' : 'transparent',
                  color: active ? 'var(--accent)' : 'var(--muted)',
                }}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setShowMobileDrawer((v) => !v)}
            className="flex flex-col items-center justify-center py-1.5 rounded-2xl text-[10px] font-semibold gap-0.5 cursor-pointer transition"
            style={{
              background: showMobileDrawer ? 'color-mix(in srgb, var(--accent) 18%, transparent)' : 'transparent',
              color: showMobileDrawer ? 'var(--accent)' : 'var(--muted)',
            }}
          >
            <Menu className="w-4 h-4" />
            <span>Menü</span>
          </button>
        </div>
      </nav>

      {/* Mobile "Diğer" Bottom Sheet Drawer */}
      <AnimatePresence>
        {showMobileDrawer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="sm:hidden fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end"
            onClick={() => setShowMobileDrawer(false)}
          >
            <motion.div
              initial={{ y: 260 }}
              animate={{ y: 0 }}
              exit={{ y: 260 }}
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full rounded-t-3xl p-5 pb-24 safe-bottom space-y-4 max-h-[82vh] overflow-y-auto"
              style={{ background: 'var(--surface-solid)', borderTop: '1px solid var(--border)' }}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold">Tüm Sekmeler & Araçlar</span>
                <button
                  type="button"
                  onClick={() => setShowMobileDrawer(false)}
                  className="p-1.5 rounded-full"
                  style={{ background: 'var(--surface-2)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { label: 'Stil Stüdyosu (Kaydır & Kombin)', icon: Flame, run: () => setShowStyleStudio(true) },
                  { label: 'Hayye Merkez (Takvim/Market)', icon: Calendar, run: () => setShowUnifiedHub(true) },
                  { label: 'Butikler & Mağazalar', icon: Store, run: () => setActiveTab('boutiques') },
                  { label: 'Sahne & Bilet', icon: Ticket, run: () => setActiveTab('stage') },
                  { label: 'Oyun Salonu (100₺)', icon: Gamepad2, run: () => setActiveTab('games') },
                  { label: 'Fırsat Radarı', icon: Flame, run: () => setActiveTab('radar') },
                  ...(hasPartner ? [{ label: 'Ortak Pano', icon: Users, run: () => setActiveTab('shared') }] : []),
                  ...(hasPartner ? [{ label: 'Ortak Çeyiz', icon: Home, run: () => setActiveTab('ceyiz') }] : []),
                  { label: 'Moodboard', icon: Layers, run: () => setActiveTab('moodboard') },
                  { label: 'Sipariş & Garanti', icon: Package, run: () => setActiveTab('orders') },
                  { label: 'Ürün Karşılaştır', icon: Scale, run: () => setShowCompare(true) },
                  { label: 'SS’ten Ürün Bul', icon: Camera, run: () => setShowScreenshotFinder(true) },
                  { label: 'Bildirim & Rehber', icon: Bell, run: () => setShowGuide(true) },
                  { label: 'Ayarlar & Tema', icon: Settings, run: () => setShowSettings(true) },
                ].map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.label}
                      type="button"
                      onClick={() => {
                        setShowMobileDrawer(false);
                        m.run();
                      }}
                      className="p-3 rounded-2xl flex items-center gap-2.5 text-xs font-semibold text-left cursor-pointer"
                      style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                    >
                      <Icon className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                      <span className="truncate">{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {pullDist > 18 && (
        <div
          className="fixed top-3 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full text-[11px] font-bold shadow-lg flex items-center gap-1.5"
          style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
        >
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          {pullDist >= 68 ? 'Bırak ve yenile ✓' : 'Yenilemek için aşağı çek...'}
        </div>
      )}

      {showUnifiedHub && (
        <UnifiedHub folders={folders} onClose={() => setShowUnifiedHub(false)} onToast={notify} />
      )}
      {showStyleStudio && (
        <StyleStudioModal
          products={products}
          isAdmin={currentUser.role === 'admin'}
          onClose={() => setShowStyleStudio(false)}
          onToast={notify}
          onRefreshProducts={loadAll}
        />
      )}

      {/* v9.3 + A2: Hayye Canlı Monogram Karakteri (modal açıkken gizlenir, içeriği kapatmaz) */}
      {!selected && !showSettings && !showGuide && !showUnifiedHub && !showStyleStudio && (() => {
        const fakeHit = products.find((p) => p.discount_verdict?.status === 'INFLATED_FAKE' || p.legal_discount?.status === 'violation');
        const dipHit = products.find((p) => p.discount_verdict?.status === 'GENUINE_DIP' || p.discount_verdict?.status === 'GENUINE_DROP');
        let mood: MonogramMood = 'calm';
        let line = `${products.length} ürün, ${events.length} etkinlik takipte. Kasa > Piyasa’da 08:30 Sabah Gazetesi ve BIST 100 Pusula hazır.`;
        if (fakeHit) {
          mood = 'warning';
          line = `Dikkat: ${fakeHit.title.slice(0, 42)} için şişirilmiş indirim veya 10 Gün Kuralı ihlali şüphesi var (${Math.round(fakeHit.best_new_try)} ₺).`;
        } else if (dipHit) {
          mood = 'happy';
          line = `Fırsat yakalandı: ${dipHit.title.slice(0, 42)} gerçek dip seviyesinde (${Math.round(dipHit.best_new_try)} ₺).`;
        } else if (activeTab === 'stage') {
          mood = 'music';
          line = `Sahne’de ${events.length} canlı etkinlik var; radarındaki sanatçılar üstte işaretli.`;
        }
        return <HayyeMonogram mood={mood} contextLine={line} onOpenMarket={() => setActiveTab('kasa')} />;
      })()}

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className="fixed left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full text-xs font-semibold shadow-2xl"
            style={{
              background: 'var(--ink)',
              color: 'var(--bg)',
              bottom: 'calc(env(safe-area-inset-bottom, 0px) + 76px)',
            }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
