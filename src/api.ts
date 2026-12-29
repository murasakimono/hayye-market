import { invoke } from '@tauri-apps/api/core';
import type {
  AddManualUsedRequest,
  AlertSettings,
  AuthUser,
  DiscoverArchiveItem,
  DiscoverItem,
  EventItem,
  FolderItem,
  HealthStatus,
  InviteCode,
  MarketRates,
  MobileAccessInfo,
  ProductDetail,
  SearchCandidate,
  SiteSessionInfo,
  SniperWatch,
  TunnelStatus,
  UsedAiAnalysis,
  VaultMetaUpdate,
} from './types';

export const isTauri = (): boolean =>
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

const CLOUD_URL = 'https://hayyemarket.com';
// Tek Doğruluk Kaynağı (Single Source of Truth): PC de Web/iPhone da doğrudan Cloudflare D1 ile konuşur!
const API_BASE = isTauri() ? CLOUD_URL : '';

const TOKEN_KEY = 'hayye_auth_token';
export const getAuthToken = (): string =>
  (typeof localStorage !== 'undefined' ? localStorage.getItem(TOKEN_KEY) || '' : '');
export const setAuthToken = (t: string | null) => {
  if (typeof localStorage === 'undefined') return;
  if (t) localStorage.setItem(TOKEN_KEY, t);
  else localStorage.removeItem(TOKEN_KEY);
};

async function httpJson<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAuthToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string })?.error || `HTTP ${res.status}`);
  }
  return data as T;
}

const CLOUD_TUNNEL_STATUS: TunnelStatus = {
  state: 'on',
  mode: 'cloudflare-d1',
  active_url: CLOUD_URL,
  public_url: CLOUD_URL,
  stable_url: CLOUD_URL,
  published: true,
  error: '',
  cloudflared_path: '',
};

export const api = {
  getAuthStatus: () =>
    httpJson<{ needs_setup: boolean; user: AuthUser | null }>('/api/auth/status'),
  login: (username: string, password: string) =>
    httpJson<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  register: (payload: {
    username: string;
    display_name: string;
    password: string;
    invite_code?: string;
  }) =>
    httpJson<{ token: string; user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () =>
    httpJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }).finally(() =>
      setAuthToken(null)
    ),
  getInvites: () =>
    httpJson<{ invites: InviteCode[]; users: AuthUser[] }>('/api/auth/invites'),
  createInvite: (payload: {
    code?: string;
    role: 'user' | 'partner';
    max_uses: number;
    note?: string;
  }) =>
    httpJson<{ code: string }>('/api/auth/invites', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteInvite: (code: string) =>
    httpJson<void>(`/api/auth/invites/${encodeURIComponent(code)}`, { method: 'DELETE' }),

  // Faz A & B Extras
  updateProductWish: (productId: number, wish_tag: string, personal_note: string) =>
    httpJson<{ ok: boolean }>(`/api/products/${productId}/wish`, {
      method: 'POST',
      body: JSON.stringify({ wish_tag, personal_note }),
    }),
  getSharedLists: () => httpJson<any[]>('/api/lists'),
  createSharedList: (title: string, folder_id?: number | null) =>
    httpJson<{ code: string; url: string }>('/api/lists', {
      method: 'POST',
      body: JSON.stringify({ title, folder_id: folder_id ?? null }),
    }),
  deleteSharedList: (code: string) =>
    httpJson<void>(`/api/lists/${encodeURIComponent(code)}`, { method: 'DELETE' }),
  getPublicList: (code: string) => httpJson<any>(`/api/public/list/${encodeURIComponent(code)}`),
  claimPublicListItem: (code: string, product_id: number, claimer_name: string) =>
    httpJson<{ ok: boolean }>(`/api/public/list/${encodeURIComponent(code)}/claim`, {
      method: 'POST',
      body: JSON.stringify({ product_id, claimer_name }),
    }),
  getGroupDeals: () => httpJson<any[]>('/api/group/deals'),
  postGroupDeal: (deal: { title: string; price_try: number; image_url?: string; url?: string; store_name?: string; note?: string }) =>
    httpJson<{ id: number }>('/api/group/deals', { method: 'POST', body: JSON.stringify(deal) }),
  deleteGroupDeal: (id: number) => httpJson<void>(`/api/group/deals/${id}`, { method: 'DELETE' }),
  getGroupPolls: () => httpJson<any[]>('/api/group/polls'),
  createGroupPoll: (poll: { question: string; option_a: string; option_b: string }) =>
    httpJson<{ id: number }>('/api/group/polls', { method: 'POST', body: JSON.stringify(poll) }),
  voteGroupPoll: (pollId: number, choice: 'A' | 'B') =>
    httpJson<{ ok: boolean }>(`/api/group/polls/${pollId}/vote`, { method: 'POST', body: JSON.stringify({ choice }) }),
  startGame: () => httpJson<{ token: string }>('/api/game/start', { method: 'POST' }),
  submitGameScore: (token: string, score: number) =>
    httpJson<{ ok: boolean; score: number }>('/api/game/score', { method: 'POST', body: JSON.stringify({ token, score }) }),
  getGameLeaderboard: () => httpJson<any>('/api/game/leaderboard'),
  sendMonthlyGameReport: () => httpJson<any>('/api/game/send-monthly-report', { method: 'POST' }),
  getDailyGuess: () => httpJson<any>('/api/daily-guess'),
  submitDailyGuess: (guess_try: number) =>
    httpJson<any>('/api/daily-guess', { method: 'POST', body: JSON.stringify({ guess_try }) }),
  getBadges: () => httpJson<{ badges: string[] }>('/api/badges'),
  getTelegramChannels: () => httpJson<any[]>('/api/telegram/channels'),
  addTelegramChannel: (username: string, label: string) =>
    httpJson<any>('/api/telegram/channels', { method: 'POST', body: JSON.stringify({ username, label }) }),
  deleteTelegramChannel: (username: string) =>
    httpJson<void>(`/api/telegram/channels/${encodeURIComponent(username)}`, { method: 'DELETE' }),
  getTelegramDeals: () => httpJson<any[]>('/api/telegram/deals'),
  getAktuelCatalogs: () => httpJson<any[]>('/api/aktuel'),
  getDonanimHaberDeals: () => httpJson<any[]>('/api/dh-deals'),

  getMarketRates: () => httpJson<MarketRates>('/api/rates'),
  getHealthStatus: () => httpJson<HealthStatus>('/api/health-status'),

  getFolders: () => httpJson<FolderItem[]>('/api/folders'),
  createFolder: (name: string) =>
    httpJson<{ id: number }>('/api/folders', {
      method: 'POST',
      body: JSON.stringify({ name }),
    }).then((r) => r.id),

  getProducts: () => httpJson<ProductDetail[]>('/api/products'),

  // PC'de anlık Ev-IP Rust araması, Web/iPhone'da D1 Kuyruğu -> PC Ev-IP araması!
  searchLiveTr: (query: string) =>
    isTauri()
      ? invoke<SearchCandidate[]>('search_live_tr', { query })
      : httpJson<SearchCandidate[]>(`/api/search?q=${encodeURIComponent(query)}`),

  trackFromCandidate: (folderId: number, c: SearchCandidate) =>
    httpJson<{ id: number }>('/api/track-candidate', {
      method: 'POST',
      body: JSON.stringify({
        folderId,
        title: c.title,
        priceTry: c.price_try,
        storeName: c.store_name,
        url: c.url,
        imageUrl: c.image_url,
        source: c.source,
      }),
    }).then((r) => r.id),

  trackFromUrl: (folderId: number, url: string) =>
    httpJson<{ id: number }>('/api/track-url', {
      method: 'POST',
      body: JSON.stringify({ folderId, url }),
    }).then((r) => r.id),

  refreshProduct: (productId: number) =>
    httpJson<{ message: string }>(`/api/products/${productId}/refresh`, {
      method: 'POST',
    }).then((r) => r.message),

  setTargetPrice: (productId: number, targetPriceTry: number | null) =>
    httpJson<void>(`/api/products/${productId}/target-price`, {
      method: 'POST',
      body: JSON.stringify({ targetPriceTry }),
    }),

  setTrackedSizes: (productId: number, trackedSizes: string) =>
    httpJson<void>(`/api/products/${productId}/tracked-sizes`, {
      method: 'POST',
      body: JSON.stringify({ trackedSizes }),
    }),

  setProductVote: (
    productId: number,
    who: 'metehan' | 'ilayda',
    vote: string,
    note?: string
  ) =>
    httpJson<void>(`/api/products/${productId}/vote`, {
      method: 'POST',
      body: JSON.stringify({ who, vote, note: note ?? null }),
    }),

  updateVaultMeta: (update: VaultMetaUpdate) =>
    httpJson<void>(`/api/products/${update.product_id}/vault`, {
      method: 'POST',
      body: JSON.stringify(update),
    }),

  incrementWearCount: (productId: number, delta: number) =>
    httpJson<{ wear_count: number }>(`/api/products/${productId}/wear`, {
      method: 'POST',
      body: JSON.stringify({ delta }),
    }).then((r) => r.wear_count),

  getDiscoverArchive: () =>
    isTauri()
      ? invoke<DiscoverArchiveItem[]>('get_discover_archive')
      : httpJson<DiscoverArchiveItem[]>('/api/discover-archive'),

  toggleMiniHud: () =>
    isTauri() ? invoke<boolean>('toggle_mini_hud') : Promise.resolve(false),

  markPurchased: (productId: number, priceTry: number | null) =>
    httpJson<void>(`/api/products/${productId}/purchase`, {
      method: 'POST',
      body: JSON.stringify({ priceTry }),
    }),

  freezePriceSnapshots: () =>
    httpJson<{ count: number }>('/api/products/freeze-snapshots', {
      method: 'POST',
    }).then((r) => r.count),

  fetchDiscoverDeals: () =>
    isTauri()
      ? invoke<DiscoverItem[]>('fetch_discover_deals')
      : httpJson<DiscoverItem[]>('/api/discover'),

  fetchLiveEvents: () => httpJson<EventItem[]>('/api/events'),

  setEventVote: (
    eventId: string,
    who: 'metehan' | 'ilayda',
    vote: string,
    ticketBought?: boolean | null
  ) =>
    httpJson<void>('/api/events/vote', {
      method: 'POST',
      body: JSON.stringify({
        eventId,
        who,
        vote,
        ticketBought: ticketBought ?? null,
      }),
    }),

  setActiveTheme: (theme: string) =>
    httpJson<void>('/api/theme', {
      method: 'POST',
      body: JSON.stringify({ theme }),
    }),

  analyzeUsedWithOllama: (
    title: string,
    description: string,
    priceTry: number,
    newRetailTry: number
  ) =>
    isTauri()
      ? invoke<UsedAiAnalysis>('analyze_used_with_ollama', {
          title,
          description,
          priceTry,
          newRetailTry,
        })
      : Promise.reject(new Error('Lokal Ollama analizi sadece PC uygulamasında çalışır.')),

  getSavedTotal: () =>
    httpJson<{ total: number }>('/api/saved-total').then((r) => r.total),

  recordSavings: (deltaTry: number) =>
    httpJson<{ total: number }>('/api/saved-total', {
      method: 'POST',
      body: JSON.stringify({ deltaTry }),
    }).then((r) => r.total),

  getSniperWatches: () => httpJson<SniperWatch[]>('/api/sniper'),
  createSniperWatch: (query: string, platform: string, maxPriceTry: number | null) =>
    httpJson<{ id: number }>('/api/sniper', {
      method: 'POST',
      body: JSON.stringify({ query, platform, max_price_try: maxPriceTry }),
    }).then((r) => r.id),
  deleteSniperWatch: (id: number) =>
    httpJson<void>(`/api/sniper/${id}`, { method: 'DELETE' }),

  getMobileAccessInfo: (): Promise<MobileAccessInfo> =>
    Promise.resolve({
      lan_url: CLOUD_URL,
      cloudflare_url: CLOUD_URL,
      cloudflared_installed: true,
      tunnel: CLOUD_TUNNEL_STATUS,
    }),

  startCloudflareTunnel: (_settings?: AlertSettings) =>
    Promise.resolve(CLOUD_TUNNEL_STATUS),

  stopCloudflareTunnel: () => Promise.resolve(CLOUD_TUNNEL_STATUS),

  getTunnelStatus: () => Promise.resolve(CLOUD_TUNNEL_STATUS),

  moveProductFolder: (productId: number, folderId: number) =>
    httpJson<void>(`/api/products/${productId}/move`, {
      method: 'POST',
      body: JSON.stringify({ folderId }),
    }),

  deleteProduct: (productId: number) =>
    httpJson<void>(`/api/products/${productId}`, { method: 'DELETE' }),

  addManualUsed: (req: AddManualUsedRequest) =>
    httpJson<{ id: number }>('/api/used', {
      method: 'POST',
      body: JSON.stringify(req),
    }).then((r) => r.id),

  deleteUsedListing: (listingId: number) =>
    httpJson<void>(`/api/used/${listingId}`, { method: 'DELETE' }),

  getAlertSettings: () => httpJson<AlertSettings>('/api/settings'),

  saveAlertSettings: (settings: AlertSettings) =>
    httpJson<void>('/api/settings', {
      method: 'POST',
      body: JSON.stringify(settings),
    }),

  testAlertChannels: (_settings?: AlertSettings) =>
    httpJson<{ message: string }>('/api/notifications/test', {
      method: 'POST',
    }).then((r) => r.message),

  openExternal: (url: string) => {
    const clean = String(url || '').trim();
    if (!clean) return Promise.resolve();
    const finalUrl = clean.startsWith('http://') || clean.startsWith('https://')
      ? clean
      : clean.startsWith('/')
      ? `https://www.bubilet.com.tr${clean}`
      : `https://${clean}`;
    if (isTauri()) return invoke<void>('open_external', { url: finalUrl });
    window.open(finalUrl, '_blank', 'noopener,noreferrer');
    return Promise.resolve();
  },

  windowMinimize: () =>
    isTauri() ? invoke<void>('window_minimize') : Promise.resolve(),

  windowToggleMaximize: () =>
    isTauri() ? invoke<void>('window_toggle_maximize') : Promise.resolve(),

  windowClose: () =>
    isTauri() ? invoke<void>('window_close') : Promise.resolve(),

  windowStartDragging: () =>
    isTauri() ? invoke<void>('window_start_dragging') : Promise.resolve(),

  getSiteSessions: () =>
    isTauri()
      ? invoke<SiteSessionInfo[]>('get_site_sessions')
      : httpJson<SiteSessionInfo[]>('/api/sessions'),

  openSiteSession: (siteId: string) =>
    isTauri()
      ? invoke<string>('open_site_session', { siteId })
      : Promise.reject(new Error('Dahili tarayıcı oturumu sadece PC uygulamasında açılır.')),

  scanEventsViaWebview: (city?: string) =>
    httpJson<{ ok: boolean; added: number; message: string }>('/api/events/refresh', {
      method: 'POST',
      body: JSON.stringify({ city: city || 'İstanbul' }),
    }).then((r) => r.message || `${r.added} etkinlik güncellendi`),

  addManualEvent: (payload: {
    title?: string;
    url?: string;
    venue?: string;
    date_label?: string;
    price_label?: string;
    city?: string;
    category?: 'konser' | 'tiyatro' | 'standup';
  }) => httpJson<{ ok: boolean; id: string; title: string }>('/api/events', { method: 'POST', body: JSON.stringify(payload) }),

  deepSearchViaWebview: (query: string) =>
    isTauri()
      ? invoke<string>('deep_search_via_webview', { query })
      : Promise.reject(new Error('Derin tarama (Trendyol/Zara/Sahibinden) sadece PC uygulamasında çalışır.')),

  getWebviewSearchResults: () =>
    isTauri()
      ? invoke<SearchCandidate[]>('get_webview_search_results')
      : Promise.resolve([]),

  testSingleSiteScan: (siteId: string) =>
    isTauri()
      ? invoke<string>('test_single_site_scan', { siteId })
      : Promise.reject(new Error('Site oturum testi sadece PC uygulamasında çalışır.')),

  resetSiteSessions: () =>
    isTauri() ? invoke<void>('reset_site_sessions') : Promise.resolve(),

  // v6.0.0 — Kasa & Piyasa, Portföy, Piyasa İddiası, Abonelik, Kargo, Profil/Durum Duvarı, En İyi Av
  getLiveFinance: () => httpJson<any>('/api/finance/live'),
  getPortfolio: () => httpJson<any>('/api/portfolio'),
  addPortfolioHolding: (payload: {
    asset_code: string;
    asset_name: string;
    quantity: number;
    avg_cost_try: number;
    note?: string;
  }) => httpJson<{ ok: boolean }>('/api/portfolio', { method: 'POST', body: JSON.stringify(payload) }),
  deletePortfolioHolding: (id: number) => httpJson<{ ok: boolean }>(`/api/portfolio/${id}`, { method: 'DELETE' }),

  getMarketPredictions: () => httpJson<any>('/api/market-predictions'),
  voteMarketPrediction: (asset_code: string, direction: 'up' | 'down') =>
    httpJson<{ ok: boolean }>('/api/market-predictions', {
      method: 'POST',
      body: JSON.stringify({ asset_code, direction }),
    }),

  getSubscriptions: () => httpJson<any>('/api/subscriptions'),
  addSubscription: (payload: {
    name: string;
    category: string;
    amount_try: number;
    billing_cycle: 'monthly' | 'quarterly' | 'yearly';
    billing_day: number;
    card_name?: string;
    note?: string;
  }) => httpJson<{ ok: boolean }>('/api/subscriptions', { method: 'POST', body: JSON.stringify(payload) }),
  deleteSubscription: (id: number) => httpJson<{ ok: boolean }>(`/api/subscriptions/${id}`, { method: 'DELETE' }),

  getCargoList: () => httpJson<any[]>('/api/cargo'),
  addCargo: (payload: { carrier: string; tracking_no: string; label?: string }) =>
    httpJson<any>('/api/cargo', { method: 'POST', body: JSON.stringify(payload) }),
  refreshCargo: (id: number) => httpJson<any>(`/api/cargo/${id}/refresh`, { method: 'POST' }),
  updateCargoStatus: (id: number, status: string) =>
    httpJson<{ ok: boolean }>(`/api/cargo/${id}/status`, { method: 'POST', body: JSON.stringify({ status }) }),
  deleteCargo: (id: number) => httpJson<{ ok: boolean }>(`/api/cargo/${id}`, { method: 'DELETE' }),

  getProfileWall: () => httpJson<any[]>('/api/profile/wall'),
  updateProfile: (payload: { avatar_data?: string; status_text?: string; display_name?: string }) =>
    httpJson<{ ok: boolean }>('/api/profile/update', { method: 'POST', body: JSON.stringify(payload) }),
  voteGroupDeal: (dealId: number) =>
    httpJson<{ ok: boolean; voted: boolean }>(`/api/group/deals/${dealId}/vote`, { method: 'POST' }),

  // v6.1.0 — Kişiye Özel ntfy Push & Grup Kupon/Banka Panosu
  getMyNtfy: () => httpJson<{ topic: string; subscribe_url: string; app_deep_link: string }>('/api/ntfy/me'),
  saveMyNtfy: (topic: string) =>
    httpJson<{ ok: boolean; topic: string; subscribe_url: string; app_deep_link: string }>('/api/ntfy/me', {
      method: 'POST',
      body: JSON.stringify({ topic }),
    }),
  testMyNtfy: () => httpJson<{ ok: boolean; topic?: string; message?: string; error?: string }>('/api/ntfy/test', { method: 'POST' }),

  getCoupons: () => httpJson<any[]>('/api/coupons'),
  addCoupon: (payload: {
    title: string;
    code?: string;
    bank_or_site: string;
    discount_text?: string;
    expires_at?: string;
    url?: string;
  }) => httpJson<{ ok: boolean }>('/api/coupons', { method: 'POST', body: JSON.stringify(payload) }),
  deleteCoupon: (id: number) => httpJson<{ ok: boolean }>(`/api/coupons/${id}`, { method: 'DELETE' }),

  // v6.2.0 — Link Önizleme & Onay
  previewUrl: (url: string) =>
    httpJson<{
      ok: boolean;
      waf_site: boolean;
      url: string;
      store_name: string;
      title: string;
      price_try: number;
      image_url: string;
      note: string;
    }>('/api/preview-url', { method: 'POST', body: JSON.stringify({ url }) }),

  setWatchSize: (productId: number, size: string) =>
    httpJson<{ ok: boolean; watch_size: string }>(`/api/products/${productId}/watch-size`, {
      method: 'POST',
      body: JSON.stringify({ size }),
    }),

  getNtfyPrefs: () =>
    httpJson<{
      price_drop: boolean;
      subscriptions: boolean;
      watch_size: boolean;
      partner_events: boolean;
      quiet_hours: boolean;
      target_hit?: boolean;
      low_stock?: boolean;
      size_back?: boolean;
      morning_brief?: boolean;
      rate_alert?: boolean;
    }>('/api/ntfy/prefs'),
  saveNtfyPrefs: (prefs: Record<string, boolean>) =>
    httpJson<{ ok: boolean; prefs: any }>('/api/ntfy/prefs', { method: 'POST', body: JSON.stringify(prefs) }),

  identifyProductVision: (image_base64: string, gemini_key?: string) =>
    httpJson<{ ok: boolean; query?: string; error?: string }>('/api/vision/identify', {
      method: 'POST',
      body: JSON.stringify({ image_base64, gemini_key }),
    }),

  getStoreHealth: () =>
    httpJson<{ host: string; total: number; ok: number; waiting: number; health_pct: number; last_at: string; last_source: string }[]>(
      '/api/store-health'
    ),

  updateProductDesire: (productId: number, payload: { desire_score?: number; list_price_try?: number | null }) =>
    httpJson<{ ok: boolean }>(`/api/products/${productId}/desire`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getSurpriseRadar: () => httpJson<import('./types').SurpriseRadarData>('/api/surprise-radar'),
  addSpecialDate: (payload: { title: string; date_mmdd: string; notify_days_before?: number; note?: string }) =>
    httpJson<{ ok: boolean }>('/api/surprise-radar/dates', { method: 'POST', body: JSON.stringify(payload) }),
  deleteSpecialDate: (id: number) =>
    httpJson<{ ok: boolean }>(`/api/surprise-radar/dates/${id}`, { method: 'DELETE' }),

  // v8.0-b: Akıllı Kupon Cüzdanı & Para Nehri
  getSmartCoupons: () =>
    httpJson<{
      ok: boolean;
      user_stores: string[];
      matched_count: number;
      items: { id: string; code: string; store: string; summary: string; source: string; url: string; matched: boolean; posted_at: string }[];
    }>('/api/smart-coupons'),
  getMoneyRiver: () =>
    httpJson<{
      ok: boolean;
      next_30d_total_try: number;
      timeline: { id: string; kind: string; title: string; amount_try: number; date_iso: string; days_left: number; badge: string }[];
    }>('/api/money-river'),

  // v8.0-c: Telegram Botu & iPhone PWA Web Push
  getTelegramBotStatus: () =>
    httpJson<{ ok: boolean; bot_configured: boolean; bot_username: string; linked: boolean; chat_id: string; webhook_url: string }>('/api/telegram/bot-status'),
  linkTelegramManual: (chat_id: string) =>
    httpJson<{ ok: boolean; linked: boolean }>('/api/telegram/link-manual', { method: 'POST', body: JSON.stringify({ chat_id }) }),
  getPushStatus: () =>
    httpJson<{ ok: boolean; vapid_public_key: string; subscriptions: { id: number; device_label: string; created_at: string }[] }>('/api/push/status'),
  savePushSubscription: (sub: { endpoint: string; keys?: { p256dh?: string; auth?: string }; device_label?: string }) =>
    httpJson<{ ok: boolean }>('/api/push/subscribe', { method: 'POST', body: JSON.stringify(sub) }),
  deletePushSubscription: () => httpJson<{ ok: boolean }>('/api/push/subscribe', { method: 'DELETE' }),

  // v8.0-d: Doğal Dille Kurallar & Sepet Otopilotu
  getRules: () =>
    httpJson<{ id: number; prompt_text: string; parsed: any; active: boolean; trigger_count: number; created_at: string }[]>('/api/rules'),
  addRule: (prompt_text: string) =>
    httpJson<{ ok: boolean; id: number; parsed: any }>('/api/rules', { method: 'POST', body: JSON.stringify({ prompt_text }) }),
  deleteRule: (id: number) => httpJson<{ ok: boolean }>(`/api/rules/${id}`, { method: 'DELETE' }),
  evaluateRules: () =>
    httpJson<{ ok: boolean; evaluated_rules: number; matches: { rule_id: number; prompt_text: string; detail: string }[] }>('/api/rules/evaluate', {
      method: 'POST',
    }),
  getCartAutopilot: () =>
    httpJson<{
      ok: boolean;
      total_cart_try: number;
      store_count: number;
      plans: {
        host: string;
        free_shipping_threshold: number;
        subtotal_try: number;
        free_shipping_reached: boolean;
        free_shipping_gap_try: number;
        matched_coupons: { code: string; info: string }[];
        items: { id: number; title: string; price_try: number; url: string; image_url: string; desire_score: number }[];
      }[];
    }>('/api/cart-autopilot'),

  // v9.0: Hayye Piyasa (BIST, Pusula, Dosya, Terazi, Sanal Portföy)
  getMarketOverview: () => httpJson<any>('/api/market/overview'),
  getMarketInstrument: (symbol: string) => httpJson<any>(`/api/market/instrument/${encodeURIComponent(symbol)}`),
  toggleMarketWatch: (symbol: string, action?: 'add' | 'toggle') =>
    httpJson<{ ok: boolean; watched: boolean; symbol: string }>('/api/market/watch', {
      method: 'POST',
      body: JSON.stringify({ symbol, action }),
    }),
  dismissMarketCandidate: (instrument_id: number) =>
    httpJson<{ ok: boolean }>('/api/market/candidate/dismiss', {
      method: 'POST',
      body: JSON.stringify({ instrument_id }),
    }),
  openPaperTrade: (symbol: string, amount_try = 10000) =>
    httpJson<{ ok: boolean; symbol: string; entry_price_try: number; shares: number }>('/api/market/paper-trade', {
      method: 'POST',
      body: JSON.stringify({ symbol, amount_try }),
    }),
  closePaperTrade: (id: number) =>
    httpJson<{ ok: boolean; pnl_try: number; pnl_pct: number }>(`/api/market/paper-trade/${id}/close`, {
      method: 'POST',
    }),
  refreshMarketData: () => httpJson<{ ok: boolean; scored: number; bist100_close: number }>('/api/market/refresh', { method: 'POST' }),
  getMarketNews: () => httpJson<{ ok: boolean; items: any[] }>('/api/market/news'),
  refreshMarketNews: () => httpJson<{ ok: boolean; inserted: number; ai_classified: number }>('/api/market/news/refresh', { method: 'POST' }),
  refreshMarketFundamentals: () => httpJson<{ ok: boolean; updated: number }>('/api/market/fundamentals/refresh', { method: 'POST' }),
  getMarketFunds: () => httpJson<{ ok: boolean; items: any[] }>('/api/market/funds'),
  getMarketIpos: () => httpJson<{ ok: boolean; items: any[] }>('/api/market/ipos'),
  refreshMarketIpos: () => httpJson<{ ok: boolean; count: number }>('/api/market/ipos/refresh', { method: 'POST' }),
  getMarketBrief: () => httpJson<{ ok: boolean; brief: any }>('/api/market/brief'),
  generateMarketBrief: () =>
    httpJson<{ ok: boolean; brief: any }>('/api/market/brief/generate', { method: 'POST', body: JSON.stringify({}) }),
  getMarketReportCard: () => httpJson<any>('/api/market/report-card'),
  lockMarketWeights: (locked: boolean) =>
    httpJson<{ ok: boolean; locked: boolean }>('/api/market/weights/lock', { method: 'POST', body: JSON.stringify({ locked }) }),
  getAiBudget: () => httpJson<{ ok: boolean; day: string; calls: number; cap: number; neurons: number }>('/api/market/ai-budget'),
  createTelegramLinkCode: () =>
    httpJson<{ ok: boolean; code: string; expires_at: string; command: string }>('/api/telegram/link-code', { method: 'POST' }),
  closeInviteCode: (code: string) =>
    httpJson<{ ok: boolean }>(`/api/auth/invites/${encodeURIComponent(code)}/close`, { method: 'POST' }),
  updateSubscription: (id: number, body: { billing_cycle?: string; renewal_date?: string }) =>
    httpJson<{ ok: boolean }>(`/api/subscriptions/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  findProductStores: (productId: number) =>
    httpJson<{
      ok: boolean;
      category: string;
      added: number;
      pending?: boolean;
      job_id?: number | null;
      candidates?: Array<{ store_name: string; title: string; price_try: number; url: string }>;
      message: string;
    }>(
      `/api/products/${productId}/find-stores`,
      { method: 'POST' }
    ),
  getJobStatus: (jobId: number) =>
    httpJson<{
      ok: boolean;
      id: number;
      status: string;
      added: number;
      candidates?: Array<{ store_name: string; title: string; price_try: number; url: string }>;
      error?: string;
    }>(`/api/jobs/${jobId}`),
  addProductOfferUrl: (productId: number, url: string) =>
    httpJson<{ ok: boolean; message: string; queued?: boolean }>(
      `/api/products/${productId}/add-offer-url`,
      { method: 'POST', body: JSON.stringify({ url }) }
    ),
  lookupBarcode: (code: string) =>
    httpJson<{ ok: boolean; code: string; query?: string; source?: string; error?: string }>(
      '/api/barcode/lookup',
      { method: 'POST', body: JSON.stringify({ code }) }
    ),
  getBoutiques: () => httpJson<{ ok: boolean; boutiques: any[] }>('/api/boutiques'),
  addBoutique: (payload: { name?: string; url: string; category?: string; note?: string }) =>
    httpJson<{ ok: boolean; id: number; platform: string; domain: string }>('/api/boutiques', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  saveBoutiquePref: (payload: { domain: string; is_favorite?: boolean; note?: string }) =>
    httpJson<{ ok: boolean; is_favorite: boolean; note: string }>('/api/boutiques/pref', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteBoutique: (id: number) => httpJson<{ ok: boolean }>(`/api/boutiques/${id}`, { method: 'DELETE' }),
  previewBoutiqueDrops: (url: string) =>
    httpJson<{ ok: boolean; platform?: string; items: any[]; error?: string }>(
      `/api/boutiques/preview?url=${encodeURIComponent(url)}`
    ),
  getShortcutKey: () => httpJson<{ ok: boolean; api_key: string; endpoint: string }>('/api/shortcut-key'),
  rotateShortcutKey: () => httpJson<{ ok: boolean; api_key: string; endpoint: string }>('/api/shortcut-key', { method: 'POST' }),
  getSizeProfile: () => httpJson<{ ok: boolean; profile: { top_size: string; bottom_size: string; shoe_size: string } }>('/api/profile/sizes'),
  saveSizeProfile: (p: { top_size: string; bottom_size: string; shoe_size: string }) =>
    httpJson<{ ok: boolean }>('/api/profile/sizes', { method: 'POST', body: JSON.stringify(p) }),
  getSharedBudgets: () => httpJson<{ ok: boolean; budgets: any[] }>('/api/budgets'),
  addSharedBudget: (p: { title: string; target_try: number; folder_id?: number | null }) =>
    httpJson<{ ok: boolean; id: number }>('/api/budgets', { method: 'POST', body: JSON.stringify(p) }),
  deleteSharedBudget: (id: number) => httpJson<{ ok: boolean }>(`/api/budgets/${id}`, { method: 'DELETE' }),
  getRateAlerts: () => httpJson<{ ok: boolean; alerts: any[] }>('/api/rate-alerts'),
  addRateAlert: (p: { asset: 'USD' | 'EUR' | 'GOLD'; direction: 'above' | 'below'; threshold: number }) =>
    httpJson<{ ok: boolean; id: number }>('/api/rate-alerts', { method: 'POST', body: JSON.stringify(p) }),
  deleteRateAlert: (id: number) => httpJson<{ ok: boolean }>(`/api/rate-alerts/${id}`, { method: 'DELETE' }),
  rearmRateAlert: (id: number) => httpJson<{ ok: boolean }>(`/api/rate-alerts/${id}/rearm`, { method: 'POST' }),
  getNotificationCenter: () => httpJson<{ ok: boolean; items: any[] }>('/api/notifications/center'),
  getUnifiedCalendar: () => httpJson<{ ok: boolean; items: any[] }>('/api/calendar/unified'),
  getGameDeals: () => httpJson<{ ok: boolean; freebies: any[]; steam_deals: any[]; steam_note?: string }>('/api/deals/games'),
  renameProduct: (productId: number, display_name: string) =>
    httpJson<{ ok: boolean; display_name: string }>(`/api/products/${productId}/rename`, {
      method: 'POST',
      body: JSON.stringify({ display_name }),
    }),
  toggleGiftReserve: (productId: number) =>
    httpJson<{ ok: boolean; reserved: boolean }>(`/api/products/${productId}/gift-reserve`, { method: 'POST' }),
  exportBackupJson: () => httpJson<any>('/api/backup/export'),
  getSpotifyAuthUrl: () => httpJson<{ ok: boolean; auth_url: string }>('/api/spotify/auth-url'),
  getEvdsInflation: () => httpJson<{ ok: boolean; live: boolean; tufe_yoy_pct: number | null; monthly_pct: number | null; period: string }>('/api/evds/inflation'),

  // v10.8.0 Faz B: N1 Mağaza Bazlı Beden, N12 Ev Market Sepeti (marketfiyati.org.tr), N6 Şikayetvar Karnesi
  getStoreSizes: () => httpJson<{ ok: boolean; items: Array<{ id: number; store_host: string; category: string; size_label: string; fit_note: string }> }>('/api/profile/store-sizes'),
  saveStoreSize: (p: { store_host: string; category: 'top' | 'bottom' | 'shoe'; size_label: string; fit_note?: string }) =>
    httpJson<{ ok: boolean }>('/api/profile/store-sizes', { method: 'POST', body: JSON.stringify(p) }),
  deleteStoreSize: (id: number) => httpJson<{ ok: boolean }>(`/api/profile/store-sizes/${id}`, { method: 'DELETE' }),

  getGroceryList: () => httpJson<{ ok: boolean; items: any[]; summary: { active_count: number; split_total_try: number; single_markets: Array<{ market: string; total: number; covered: number; total_items: number }> } }>('/api/grocery/list'),
  addGroceryItem: (p: { query: string; quantity?: number; unit?: string }) =>
    httpJson<{ ok: boolean; id: number; best_market: string; best_price_try: number }>('/api/grocery/list', { method: 'POST', body: JSON.stringify(p) }),
  updateGroceryItem: (id: number, p: { checked?: boolean; quantity?: number }) =>
    httpJson<{ ok: boolean }>(`/api/grocery/list/${id}`, { method: 'PATCH', body: JSON.stringify(p) }),
  deleteGroceryItem: (id: number) => httpJson<{ ok: boolean }>(`/api/grocery/list/${id}`, { method: 'DELETE' }),
  refreshGroceryAll: () => httpJson<{ ok: boolean; updated: number }>('/api/grocery/refresh-all', { method: 'POST' }),
  searchGroceryLive: (query: string) => httpJson<{ ok: boolean; markets: any[]; items: any[] }>('/api/grocery/search', { method: 'POST', body: JSON.stringify({ query }) }),

  getStoreComplaint: (host: string) =>
    httpJson<{ ok: boolean; complaint: { store_host: string; brand_name: string; score: number | null; complaint_count: number; solved_pct: number | null; url: string } | null }>(
      `/api/store-complaints?host=${encodeURIComponent(host)}`
    ),

  // v10.9.0 Faz C: N2 Butik Kaydır, N3 Kombin Stüdyosu, N5 İlayda'nın Zevki (Admin-Only)
  getSwipeDeck: () => httpJson<{ ok: boolean; deck: any[]; taste: any }>('/api/swipe/deck'),
  voteSwipe: (p: { item_key: string; store_host: string; title: string; price_try: number; image_url: string; url: string; tags?: string[]; decision: 'like' | 'pass' | 'super' }) =>
    httpJson<{ ok: boolean; decision: string; tracked: boolean; match: boolean }>('/api/swipe/vote', { method: 'POST', body: JSON.stringify(p) }),
  getSwipeMatches: () => httpJson<{ ok: boolean; likes: any[]; matches: any[] }>('/api/swipe/matches'),

  getOutfits: () => httpJson<{ ok: boolean; outfits: any[] }>('/api/outfits'),
  createOutfit: (p: { name: string; occasion?: string; season?: string; notes?: string; items: Array<{ product_id?: number; slot: string; title: string; image_url: string; price_try: number }> }) =>
    httpJson<{ ok: boolean; id: number }>('/api/outfits', { method: 'POST', body: JSON.stringify(p) }),
  deleteOutfit: (id: number) => httpJson<{ ok: boolean }>(`/api/outfits/${id}`, { method: 'DELETE' }),

  getAdminPartnerTaste: () => httpJson<any>('/api/admin/partner-taste'),

  // v11.0.0 Faz D: N8 Mağazada Var mı, N9 AVM Modu, N7 Drop Takvimi, N4 Kombini Çöz, N10 Gmail Sipariş, N11 Konser Hazırlığı
  checkStoreStock: (product_id: number, city = 'İstanbul') =>
    httpJson<{ ok: boolean; brand: string; malls: string[]; store_finder_url: string; note: string }>('/api/store-stock/check', {
      method: 'POST',
      body: JSON.stringify({ product_id, city }),
    }),
  getMallMode: (mall = 'Zorlu Center') =>
    httpJson<{ ok: boolean; mall: string; malls: string[]; items: any[] }>(`/api/mall-mode?mall=${encodeURIComponent(mall)}`),
  getDrops: () => httpJson<{ ok: boolean; drops: any[] }>('/api/drops'),
  addDrop: (p: { brand: string; title: string; drop_date?: string; price_try?: number; url?: string }) =>
    httpJson<{ ok: boolean }>('/api/drops', { method: 'POST', body: JSON.stringify(p) }),
  refreshDrops: () => httpJson<{ ok: boolean; added: number }>('/api/drops/refresh', { method: 'POST' }),
  deleteDrop: (id: number) => httpJson<{ ok: boolean }>(`/api/drops/${id}`, { method: 'DELETE' }),
  decodeOutfitImage: (image_base64: string) =>
    httpJson<{ ok: boolean; pieces: any[] }>('/api/outfit/decode', { method: 'POST', body: JSON.stringify({ image_base64 }) }),
  getGmailAuthUrl: () => httpJson<{ ok: boolean; auth_url?: string; needs_key?: boolean; error?: string }>('/api/gmail/auth-url'),
  getGmailOrders: () => httpJson<{ ok: boolean; connected: boolean; has_google_secret: boolean; orders: any[] }>('/api/gmail/orders'),
  syncGmailOrders: () => httpJson<{ ok: boolean; synced: number }>('/api/gmail/sync', { method: 'POST' }),
  deleteGmailOrder: (id: number) => httpJson<{ ok: boolean }>(`/api/gmail/orders/${id}`, { method: 'DELETE' }),
  getConcertPrep: (artist: string) => httpJson<any>(`/api/concert/prep?artist=${encodeURIComponent(artist)}`),
  createConcertPlaylist: (artist: string, songs: string[]) =>
    httpJson<{ ok: boolean; playlist_url: string; added_tracks: number }>('/api/concert/playlist', {
      method: 'POST',
      body: JSON.stringify({ artist, songs }),
    }),

  // v11.1.0 — Ortak Çeyiz (Yalnızca Metehan & İlayda)
  getCeyizOverview: () =>
    httpJson<{ summary: import('./types').CeyizSummary; rooms: import('./types').CeyizRoom[] }>('/api/ceyiz/overview'),
  createCeyizRoom: (payload: { name: string; icon?: string }) =>
    httpJson<{ ok: boolean; id: number; name: string; icon: string }>('/api/ceyiz/rooms', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateCeyizRoom: (id: number, payload: { name?: string; icon?: string }) =>
    httpJson<{ ok: boolean }>(`/api/ceyiz/rooms/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteCeyizRoom: (id: number) =>
    httpJson<{ ok: boolean }>(`/api/ceyiz/rooms/${id}`, { method: 'DELETE' }),
  getCeyizRoomItems: (roomId: number) =>
    httpJson<{
      room: { id: number; name: string; icon: string; sort_order: number };
      sub_categories: string[];
      items: import('./types').CeyizItem[];
    }>(`/api/ceyiz/rooms/${roomId}/items`),
  createCeyizItem: (payload: {
    room_id: number;
    sub_category: string;
    title: string;
    quantity_label?: string;
    priority?: import('./types').CeyizPriority;
    estimated_budget_try?: number | null;
  }) =>
    httpJson<{ ok: boolean; id: number }>('/api/ceyiz/items', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateCeyizItem: (
    id: number,
    payload: {
      room_id?: number;
      sub_category?: string;
      title?: string;
      quantity_label?: string;
      priority?: import('./types').CeyizPriority;
      estimated_budget_try?: number | null;
    }
  ) =>
    httpJson<{ ok: boolean }>(`/api/ceyiz/items/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  purchaseCeyizItem: (
    id: number,
    payload: {
      is_purchased: boolean;
      purchased_candidate_id?: number | null;
      purchased_price_try?: number | null;
      is_gift?: boolean;
      purchased_at?: string | null;
      purchased_note?: string;
    }
  ) =>
    httpJson<{ ok: boolean }>(`/api/ceyiz/items/${id}/purchase`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteCeyizItem: (id: number) =>
    httpJson<{ ok: boolean }>(`/api/ceyiz/items/${id}`, { method: 'DELETE' }),
  addCeyizCandidate: (
    itemId: number,
    payload: {
      url?: string;
      existing_product_id?: number;
      hide_from_gallery?: boolean;
      title?: string;
      manual_price_try?: number | null;
      store_name?: string;
      note?: string;
    }
  ) =>
    httpJson<{ ok: boolean; id: number; product_id: number | null; mode?: string }>(
      `/api/ceyiz/items/${itemId}/candidates`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  toggleCeyizCandidateLike: (candId: number) =>
    httpJson<{ ok: boolean; like_metehan: boolean; like_ilayda: boolean; is_mutual: boolean }>(
      `/api/ceyiz/candidates/${candId}/like`,
      { method: 'POST' }
    ),
  updateCeyizCandidate: (
    candId: number,
    payload: { title?: string; note?: string; manual_price_try?: number | null; store_name?: string }
  ) =>
    httpJson<{ ok: boolean }>(`/api/ceyiz/candidates/${candId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  refreshCeyizCandidate: (candId: number) =>
    httpJson<{ ok: boolean; mode?: string; queued_for?: string; price_try?: number }>(
      `/api/ceyiz/candidates/${candId}/refresh`,
      { method: 'POST' }
    ),
  deleteCeyizCandidate: (candId: number) =>
    httpJson<{ ok: boolean }>(`/api/ceyiz/candidates/${candId}`, { method: 'DELETE' }),
};
