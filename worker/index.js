// Hayye Market v5.1.0 — Cloudflare Workers + D1 + Assets Backend (hayyemarket.com)
// Tek Doğruluk Kaynağı (D1) + Davet Kodlu Çoklu Kullanıcı & Partner İzolasyonu
// + 3 Katmanlı Kazıyıcı İş Kuyruğu (Worker -> PC Ev-IP -> Brave Aktif Eklenti)
// + Model Kodu Çapraz Mağaza + 2. El Sniper Radarı + Gerçek Bildirim Hattı.

import {
  handlePublicExtras,
  handleAuthedExtras,
  refreshTelegramChannels,
  sendMonthlyWinnerReport,
} from "./extras.js";
import { handleV6Routes, scrapeCloudEvents, sendUserNtfy, runDailySubscriptionNtfy, flushPendingNotifications } from "./v6.js";
import { handlePublicV8Routes, handleV8Routes } from "./v8.js";
import { handleMarketRoutes, runMarketScoringBatch } from "./market/routes.js";
import { refreshMarketNews, refreshIpoRunway, refreshFundamentals } from "./market/v91.js";
import { generateMorningBrief, evaluateMatureOutcomes, maybeAutoTuneWeights } from "./market/v92.js";
import { detectStockFromHtml, detectProductCategory, searchCategoryStores, isStrictProductMatch } from "./store_matcher.js";
import { extractPlatformSizesAndColors, handleBoutiquesRoute } from "./boutiques.js";
import { handlePublicV105Routes, handleAuthedV105Routes, checkRateAlerts } from "./v10_5.js";
import { handleAuthedV108Routes, resolveStoreWatchSize } from "./v10_8.js";
import { handleAuthedV109Routes } from "./v10_9.js";
import { handlePublicV110Routes, handleAuthedV110Routes } from "./v11_0.js";
import { handleCeyizRoutes } from "./ceyiz.js";

const VERSION = "11.2.0";

// #2.3 D1 tabanlı başarısız giriş deneme sınırı (sadece yanlış şifre sayılır, doğru girişte sıfırlanır)
async function isLoginBlocked(db, ip) {
  try {
    const now = Date.now();
    const row = await db.prepare("SELECT fail_count, reset_at FROM login_rate_limits WHERE ip = ?1").bind(ip).first();
    if (!row || now > Number(row.reset_at)) return false;
    return Number(row.fail_count || 0) >= 10;
  } catch {
    return false;
  }
}

async function recordLoginFailure(db, ip) {
  try {
    const now = Date.now();
    const resetAt = now + 600_000;
    const row = await db.prepare("SELECT fail_count, reset_at FROM login_rate_limits WHERE ip = ?1").bind(ip).first();
    if (!row || now > Number(row.reset_at)) {
      await db.prepare("INSERT OR REPLACE INTO login_rate_limits (ip, fail_count, reset_at) VALUES (?1, 1, ?2)").bind(ip, resetAt).run();
    } else {
      await db.prepare("UPDATE login_rate_limits SET fail_count = fail_count + 1 WHERE ip = ?1").bind(ip).run();
    }
  } catch {}
}

async function clearLoginFailures(db, ip) {
  try { await db.prepare("DELETE FROM login_rate_limits WHERE ip = ?1").bind(ip).run(); } catch {}
}

// Genel D1 hız sınırı (register, AI uçları vb.)
export async function checkRateLimit(db, key, maxHits, windowSec) {
  try {
    const nowSec = Math.floor(Date.now() / 1000);
    const row = await db.prepare("SELECT count, window_start FROM api_rate_limits WHERE key = ?1").bind(key).first();
    if (!row || nowSec - Number(row.window_start || 0) >= windowSec) {
      await db
        .prepare("INSERT OR REPLACE INTO api_rate_limits (key, count, window_start) VALUES (?1, 1, ?2)")
        .bind(key, nowSec)
        .run();
      return { allowed: true, remaining: maxHits - 1 };
    }
    if (Number(row.count || 0) >= maxHits) {
      return { allowed: false, remaining: 0, retryAfter: windowSec - (nowSec - Number(row.window_start || 0)) };
    }
    await db.prepare("UPDATE api_rate_limits SET count = count + 1 WHERE key = ?1").bind(key).run();
    return { allowed: true, remaining: Math.max(0, maxHits - Number(row.count || 0) - 1) };
  } catch {
    return { allowed: true, remaining: maxHits };
  }
}

// #2.2 Fail-closed + sabit süreli karşılaştırma: WORKER_API_KEY tanımlı değilse her zaman reddet
function isWorkerAuthorized(request, env) {
  const secret = String(env.WORKER_API_KEY || "").trim();
  if (!secret) return false;
  const given = String(request.headers.get("X-Worker-Key") || "").trim();
  if (!given || given.length !== secret.length) return false;
  const a = new TextEncoder().encode(given);
  const b = new TextEncoder().encode(secret);
  if (typeof crypto?.subtle?.timingSafeEqual === "function") {
    return crypto.subtle.timingSafeEqual(a, b);
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function decodeHtmlEntities(s) {
  return String(s || "")
    .replace(/&#x27;|&#39;|&#039;/g, "'")
    .replace(/&#33;/g, "!")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function extractBestDealPrice(text, fallbackPrice = 0) {
  const s = String(text || "");
  // "1894₺ yerine 1499₺", "kodu uygulandığında 351₺", "sepette 1.499₺" kalıplarında indirimli fiyatı al
  const patterns = [
    /(?:yerine|uygulandığında|uygulandiginda|sepette|düştü|dustu|sadece)[^\d]{0,20}(\d{1,3}(?:\.\d{3})+|\d{2,6})(?:[.,]\d{1,2})?\s*(?:₺|TL)/i,
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m) {
      const v = Number(m[1].replace(/\./g, ""));
      if (v >= 20 && v <= 500000) return v;
    }
  }
  // Yalnızca "2.000 TL indirim kodu / kupon" geçen duyuruda kupon tutarını ürün fiyatı sanma
  if (/\b(?:indirim\s+kodu|kupon|alt\s+limit|üzeri\s+\d+)\b/i.test(s) && !/yerine|sepette/i.test(s)) {
    return 0;
  }
  return Number(fallbackPrice || 0);
}
const PUBLIC_ORIGIN = "https://hayyemarket.com";

const DEFAULT_SETTINGS = {
  discord_webhook: "",
  telegram_bot_token: "",
  telegram_chat_id: "",
  ntfy_topic: "",
  refresh_interval_min: 45,
  cloudflare_tunnel_url: PUBLIC_ORIGIN,
  cloudflare_tunnel_token: "",
  cloudflare_worker_key: "",
  active_theme: "obsidian-aurora",
  monthly_budget_try: 15000,
  user_cards: "Bonus, World, Maximum",
  discover_keywords: "nike, adidas, zara, dyson, ninja, parfüm, rtx, macbook, apple, philips, sephora",
  discover_muted: "bebek bezi, deterjan, kedi maması, köpek maması, oto lastik, tuvalet kağıdı, yumuşatıcı",
  discover_alerts_enabled: true,
  sound_enabled: true,
  auto_scan_enabled: true,
  event_city: "İstanbul",
  event_radar_artists: "joker, hidra, allame, contra, saian, stabil, wegh, manifest, dktt, dolu kadehi ters tut, crush, perma, kum, ataberk kurnaz, şanışer, defkhan, kayra, no.1, şehinşah, ceza, hayki, patron, sansar salvo",
  event_blacklist: "lvbel c5, organize, batuflex, ege!, motive, ati242, sagopa kajmer, gazapizm, uzi, çakal, blok3, era7capone",
};

const WAF_BRAVE_DOMAINS = [
  "trendyol.com", "hepsiburada.com", "sahibinden.com", "dolap.com",
  "letgo.com", "gardrops.com", "zara.com", "bershka.com", "stradivarius.com",
  "pullandbear.com", "massimodutti.com", "sephora.com.tr", "gratis.com",
  "watsons.com.tr", "passo.com.tr", "paribupass.com",
];

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, x-hayye-key, X-Worker-Key",
};

const STATIC_SECURITY_HEADERS = {
  "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' https: data: blob:; connect-src 'self' https://hayyemarket.com https://www.hayyemarket.com http://127.0.0.1:47821 https://ntfy.sh https://api.ocr.space; frame-ancestors 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
};

function withSecurityHeaders(resp) {
  const h = new Headers(resp.headers);
  for (const [k, v] of Object.entries(STATIC_SECURITY_HEADERS)) {
    if (!h.has(k)) h.set(k, v);
  }
  return new Response(resp.body, { status: resp.status, statusText: resp.statusText, headers: h });
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS },
  });
}

// --- Crypto & Auth Helpers (PBKDF2 SHA-256) ---
function toHex(buf) {
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

async function hashPassword(password, saltBytes = null) {
  const salt = saltBytes || crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" }, key, 256);
  return `${toHex(salt)}:${toHex(bits)}`;
}

async function verifyPassword(password, stored) {
  const parts = String(stored || "").split(":");
  if (parts.length !== 2) return false;
  const check = await hashPassword(password, fromHex(parts[0]));
  return check === stored;
}

function randomToken() {
  return toHex(crypto.getRandomValues(new Uint8Array(32)));
}

async function getCurrentUser(request, db) {
  const auth = request.headers.get("Authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) return null;
  const row = await db
    .prepare(`SELECT u.id, u.username, u.display_name, u.role, u.partner_workspace_id, s.expires_at
              FROM sessions s JOIN users u ON u.id = s.user_id
              WHERE s.token = ?1`)
    .bind(token)
    .first();
  if (!row) return null;
  if (Date.parse(row.expires_at) < Date.now()) {
    await db.prepare("DELETE FROM sessions WHERE token = ?1").bind(token).run();
    return null;
  }
  return {
    id: row.id,
    username: row.username,
    display_name: row.display_name,
    role: row.role,
    partner_workspace_id: row.partner_workspace_id ?? null,
  };
}

async function getVisibleWorkspaces(db, user) {
  if (!user) return [1];
  const ids = new Set([user.id]);
  if (user.role === "admin") {
    const partners = (await db.prepare("SELECT id FROM users WHERE partner_workspace_id = ?1").bind(user.id).all()).results || [];
    for (const p of partners) ids.add(Number(p.id));
  }
  // Partner (İlayda) ve diğer üyeler yalnızca kendi ürünlerini görür; admin (Metehan) partnerinkini de görebilir.
  return Array.from(ids);
}

function isWafHost(urlStr) {
  try {
    const h = new URL(urlStr).hostname.toLowerCase();
    return WAF_BRAVE_DOMAINS.some((d) => h === d || h.endsWith("." + d));
  } catch {
    return false;
  }
}

const NON_MODEL_PREFIXES = new Set([
  "BLUZ", "KAZAK", "PANTOLON", "JEAN", "ELBISE", "ETEK", "GOMLEK", "CEKET", "MONT", "HIRKA",
  "SWEAT", "HOODIE", "TISORT", "TSHIRT", "ESOFMAN", "CANTA", "BOT", "TERLIK", "ATKI", "BERE",
  "KREM", "SERUM", "PARFUM", "RUJ", "TONIK", "MASK", "SET", "KADIN", "ERKEK", "UNISEX",
  "SIYAH", "BEYAZ", "MAVI", "YESIL", "PEMBE", "KIRMIZI", "SARI", "GRI", "BEJ", "KAHVE",
  "FIT", "SLIM", "LOOSE", "WIDE", "HIGH", "LOW", "MID", "SIZE", "BEDEN", "NO", "KOD",
  "YENI", "SEZON", "ADET", "PAKET", "GRAM", "ML", "LT", "CM", "MM",
]);

function extractModelCode(title) {
  const s = String(title || "");
  // Giyim / butik ürünlerinde rastgele stok kodlarını (örn. "Bluz 00235", "2s6-3") teknik model kodu sanma!
  if (/\b(bluz|kazak|tişört|tisort|tshirt|pantolon|jean|elbise|etek|gömlek|ceket|mont|hırka|sweat|hoodie|eşofman|tayt|şort|atlet|bikini|mayo|çorap)\b/i.test(s)) {
    return "";
  }
  const patterns = [
    /\b(RTX\s?\d{4}(?:\s?(?:Ti|Super))?)\b/i,
    /\b([A-Z]{2,5}\d{3,5}(?:\/[A-Z0-9]{1,4}|-[A-Z0-9]{1,4})?)\b/,
    /\b([A-Z]{2,4}-[A-Z0-9]{3,6})\b/,
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m && m[1] && m[1].length >= 5) {
      const code = m[1].toUpperCase().trim();
      const prefix = code.split(/[\s\-\/0-9]/)[0];
      if (NON_MODEL_PREFIXES.has(prefix)) continue;
      if (/^(202\d|1000|2000|5000)$/.test(code)) continue;
      return code;
    }
  }
  return "";
}

let cachedRates = null;
let cachedRatesAt = 0;

async function fetchMarketRates(db = null) {
  const now = Date.now();
  if (cachedRates && now - cachedRatesAt < 10 * 60 * 1000) return cachedRates;
  let usd = 0;
  let eur = 0;
  let goldGram = 0;
  let live = false;

  // 1. Primary FX (Cloudflare-safe, 7/24 kesintisiz)
  try {
    const r = await fetch("https://open.er-api.com/v6/latest/USD");
    if (r.ok) {
      const j = await r.json();
      const tryRate = Number(j?.rates?.TRY || 0);
      const eurPerUsd = Number(j?.rates?.EUR || 0);
      if (tryRate > 20) {
        usd = tryRate;
        if (eurPerUsd > 0) eur = tryRate / eurPerUsd;
        live = true;
      }
    }
  } catch {}

  // 1b. K-7.1 Yedek Resmi Kur: TCMB today.xml (open.er-api erişilemezse)
  if (usd <= 20) {
    try {
      const tr = await fetch("https://www.tcmb.gov.tr/kurlar/today.xml");
      if (tr.ok) {
        const xml = await tr.text();
        const uM = xml.match(/CurrencyCode="USD"[\s\S]*?<ForexSelling>([0-9.]+)<\/ForexSelling>/i);
        const eM = xml.match(/CurrencyCode="EUR"[\s\S]*?<ForexSelling>([0-9.]+)<\/ForexSelling>/i);
        if (uM && Number(uM[1]) > 20) {
          usd = Number(uM[1]);
          if (eM && Number(eM[1]) > 20) eur = Number(eM[1]);
          live = true;
        }
      }
    } catch {}
  }

  // 2. Primary Gold (gold-api.com XAU spot — Cloudflare geo-block yok + Binance PAXG yedek)
  if (usd > 20) {
    try {
      const gr = await fetch("https://api.gold-api.com/price/XAU");
      if (gr.ok) {
        const gj = await gr.json();
        const ozUsd = Number(gj?.price || 0);
        if (ozUsd > 1500) {
          goldGram = (ozUsd / 31.1034768) * usd;
          live = true;
        }
      }
    } catch {}
    if (!goldGram) {
      try {
        const gr = await fetch("https://api.binance.com/api/v3/ticker/price?symbol=PAXGUSDT");
        if (gr.ok) {
          const gj = await gr.json();
          const ozUsd = Number(gj?.price || 0);
          if (ozUsd > 1500) {
            goldGram = (ozUsd / 31.1034768) * usd;
            live = true;
          }
        }
      } catch {}
    }
  }

  // 3. Secondary fallback: truncgil
  if (!usd || !goldGram) {
    try {
      const r = await fetch("https://finans.truncgil.com/v4/today.json", { headers: { "User-Agent": "HayyeMarket/7.2" } });
      if (r.ok) {
        const j = await r.json();
        if (!usd && Number(j?.USD?.Selling) > 0) { usd = Number(j.USD.Selling); live = true; }
        if (!eur && Number(j?.EUR?.Selling) > 0) eur = Number(j.EUR.Selling);
        if (!goldGram && Number(j?.GRA?.Selling) > 0) { goldGram = Number(j.GRA.Selling); live = true; }
      }
    } catch {}
  }

  cachedRates = {
    usd_try: usd > 0 ? Math.round(usd * 100) / 100 : 0,
    eur_try: eur > 0 ? Math.round(eur * 100) / 100 : 0,
    gold_gram_try: goldGram > 0 ? Math.round(goldGram) : 0,
    live,
    updated_at: new Date().toISOString(),
  };
  cachedRatesAt = now;
  // V3: rates_cache tablosunu canlı kurla senkronize tut
  if (db && cachedRates.usd_try > 0) {
    try {
      await db
        .prepare(
          "INSERT OR REPLACE INTO rates_cache (id, usd_try, eur_try, gold_try, updated_at) VALUES (1, ?1, ?2, ?3, ?4)"
        )
        .bind(cachedRates.usd_try, cachedRates.eur_try, cachedRates.gold_gram_try, cachedRates.updated_at)
        .run();
    } catch (e) {
      console.error("rates_cache write error:", e);
    }
  }
  return cachedRates;
}

function parseTrPrice(raw) {
  if (!raw) return null;
  const s = String(raw).replace(/\s+/g, " ").trim();
  const m = s.match(/([0-9]{1,3}(?:\.[0-9]{3})+|[0-9]{2,7})(?:,([0-9]{1,2}))?/);
  if (!m) return null;
  const whole = m[1].replace(/\./g, "");
  const dec = m[2] || "00";
  const val = parseFloat(`${whole}.${dec}`);
  return Number.isFinite(val) && val >= 5 && val <= 50000000 ? val : null;
}

function detectUnitPrice(title, priceTry) {
  if (!priceTry || priceTry <= 0) return null;
  const m = String(title || "").match(/\b(\d+(?:[.,]\d+)?)\s*(ml|gr|g)\b/i);
  if (!m) return null;
  const amt = parseFloat(m[1].replace(",", "."));
  if (!Number.isFinite(amt) || amt < 5 || amt > 5000) return null;
  const unit = m[2].toLowerCase() === "ml" ? "ml" : "gr";
  return {
    amount: amt,
    unit,
    price_per_10_try: Math.round(((priceTry / amt) * 10) * 10) / 10,
  };
}

function computeLegalDiscountCheck(title, bestNew, listPrice, history) {
  const nowMs = Date.now();
  const tenDaysMs = 10 * 86400 * 1000;
  const validHist = (history || [])
    .map((h) => ({
      t: Date.parse(h.ts || ""),
      p: Math.min(Number(h.price_try), Number(h.min_price || h.price_try)),
      day: String(h.ts || "").slice(0, 10),
    }))
    .filter((h) => Number.isFinite(h.t) && h.p > 0)
    .sort((a, b) => a.t - b.t);

  const oldestMs = validHist.length ? validHist[0].t : nowMs;
  const historyDays = Math.max(0, Math.round((nowMs - oldestMs) / 86400000));
  const lp = listPrice && Number(listPrice) > 0 ? Number(listPrice) : null;

  // V4: İndirim başlangıcını bul (fiyatın bugünkü seviyeye düştüğü ilk nokta)
  let discountStartMs = nowMs;
  for (let i = validHist.length - 1; i >= 0; i--) {
    if (bestNew > 0 && validHist[i].p > bestNew * 1.015) {
      discountStartMs = validHist[i + 1]?.t || nowMs;
      break;
    }
  }
  // İndirimden ÖNCEKİ 10 gün: [discountStartMs - 10g, discountStartMs) — bugünkü indirimli fiyat HARİÇ!
  const prior10 = validHist.filter((h) => h.t >= discountStartMs - tenDaysMs && h.t < discountStartMs);
  const recent10 = validHist.filter((h) => nowMs - h.t <= tenDaysMs);
  const uniqueDays = new Set(recent10.map((h) => h.day)).size;
  const priorPrices = prior10.map((h) => h.p);
  const min10d = priorPrices.length
    ? Math.min(...priorPrices)
    : recent10.length
    ? Math.min(...recent10.map((h) => h.p))
    : bestNew;
  const max10d = recent10.length ? Math.max(...recent10.map((h) => h.p), bestNew || 0) : bestNew;

  // Y6: && yerine || + %70 gün kapsaması koruması (2-3 günlük geçmişte asla "DÜRÜST FİYAT" deme!)
  if (historyDays < 10 || uniqueDays < 7 || (priorPrices.length < 2 && uniqueDays < 10)) {
    const shownDays = Math.min(10, Math.max(uniqueDays, historyDays));
    return {
      status: "insufficient_data",
      badge: "⏳ VERİ YETERSİZ",
      min_10d_try: Math.round(min10d || bestNew),
      max_10d_try: Math.round(max10d || bestNew),
      list_price_try: lp ? Math.round(lp) : null,
      history_days: shownDays,
      explanation: `Henüz yeterli geçmiş yok (${shownDays}/10 gün). 10 gün tamamlanınca yasal denetim kesinleşir.`,
      complaint_text: "",
    };
  }

  if (lp && bestNew > 0 && lp > bestNew * 1.03) {
    if (min10d > 0 && lp > min10d * 1.03) {
      const fakePct = Math.round(((lp - min10d) / min10d) * 100);
      return {
        status: "violation",
        badge: "⚖️ 10 GÜN İHLALİ",
        min_10d_try: Math.round(min10d),
        max_10d_try: Math.round(max10d),
        list_price_try: Math.round(lp),
        history_days: historyDays,
        explanation: `Üstü çizili fiyat (${Math.round(lp).toLocaleString("tr-TR")} ₺), indirim öncesi 10 günün en düşük fiyatından (${Math.round(min10d).toLocaleString("tr-TR")} ₺) %${fakePct} şişirilmiş.`,
        complaint_text: `10 Gün Kuralı İhlal Kanıtı — ${title}\nTarih: ${new Date().toLocaleDateString("tr-TR")}\nGüncel Fiyat: ${Math.round(bestNew)} TL\nÜstü Çizili İddia Edilen Fiyat: ${Math.round(lp)} TL\nİndirim Öncesi 10 Günün En Düşük Fiyatı: ${Math.round(min10d)} TL\nNot: Fiyat Etiketi Yönetmeliği uyarınca önceki fiyat indirimden önceki 10 günün en düşük fiyatı olmalıdır.`,
      };
    }
    if (min10d > 0 && bestNew < min10d * 0.97) {
      const realDrop = Math.round(((min10d - bestNew) / min10d) * 100);
      return {
        status: "genuine",
        badge: "⚖️ GERÇEK İNDİRİM",
        min_10d_try: Math.round(min10d),
        max_10d_try: Math.round(max10d),
        list_price_try: Math.round(lp),
        history_days: historyDays,
        explanation: `İndirim öncesi 10 günün en düşük fiyatının (${Math.round(min10d).toLocaleString("tr-TR")} ₺) %${realDrop} altında — yasal gerçek indirim.`,
        complaint_text: "",
      };
    }
  }

  if (priorPrices.length >= 1 && bestNew > 0 && bestNew < min10d * 0.97) {
    const dropPct = Math.round(((min10d - bestNew) / min10d) * 100);
    return {
      status: "genuine",
      badge: "⚖️ GERÇEK İNDİRİM",
      min_10d_try: Math.round(min10d),
      max_10d_try: Math.round(max10d),
      list_price_try: lp ? Math.round(lp) : null,
      history_days: historyDays,
      explanation: `İndirim öncesi 10 günün dip fiyatından (%${dropPct}) daha ucuz.`,
      complaint_text: "",
    };
  }

  if (recent10.length >= 2 || historyDays >= 2) {
    return {
      status: "fair",
      badge: "⚖️ DÜRÜST FİYAT",
      min_10d_try: Math.round(min10d),
      max_10d_try: Math.round(max10d),
      list_price_try: lp ? Math.round(lp) : null,
      history_days: historyDays,
      explanation: `Son 10 gün aralığı: ${Math.round(min10d).toLocaleString("tr-TR")} ₺ – ${Math.round(max10d).toLocaleString("tr-TR")} ₺. Şişirme tespit edilmedi.`,
      complaint_text: "",
    };
  }

  return {
    status: "collecting",
    badge: "⚖️ İZLENİYOR",
    min_10d_try: Math.round(min10d),
    max_10d_try: Math.round(max10d),
    list_price_try: lp ? Math.round(lp) : null,
    history_days: historyDays,
    explanation: "10 Gün Kuralı geçmişi yeni toplanıyor; üstü çizili fiyat varsa alttan girip anında test edebilirsin.",
    complaint_text: "",
  };
}

function computeBuySignal(desireScore, verdict, bestNew, targetPrice) {
  const d = Math.max(1, Math.min(5, Number(desireScore || 3)));
  const isDip = verdict?.status === "GENUINE_DIP" || verdict?.status === "GENUINE_DROP";
  const isFake = verdict?.status === "INFLATED_FAKE";
  const hitTarget = targetPrice != null && targetPrice > 0 && bestNew > 0 && bestNew <= targetPrice;

  if (d >= 4 && (isDip || hitTarget)) {
    return {
      status: "buy_now",
      score: Math.min(100, 82 + d * 3 + (hitTarget ? 5 : 0)),
      badge: "🔥 TAM ZAMANI",
      explanation: hitTarget
        ? `Arzu ${d}/5 ve hedef fiyatına ulaştı — gönül rahatlığıyla alınır.`
        : `Arzu ${d}/5 ve gerçek fiyat düşüşü yakalandı.`,
    };
  }
  if (d <= 2 && (isDip || hitTarget)) {
    return {
      status: "skip_low_desire",
      score: 35,
      badge: "🧊 DÜŞÜK ARZU",
      explanation: `Fiyat düşmüş ama arzun sadece ${d}/5 — sırf indirimde diye alma.`,
    };
  }
  if (isFake) {
    return {
      status: "wait_dip",
      score: 25,
      badge: "⚠️ ŞİŞİRİLMİŞ",
      explanation: "Fiyat ortalamanın üstünde; düşüş bekle.",
    };
  }
  if (d >= 4) {
    return {
      status: "wait_dip",
      score: 68,
      badge: "🌡️ YÜKSEK ARZU",
      explanation: `Çok istiyorsun (${d}/5), fiyat şu an piyasa bandında — dip veya hedef alarmı bekle.`,
    };
  }
  return {
    status: "balanced",
    score: 40 + d * 6,
    badge: `🌡️ ARZU ${d}/5`,
    explanation: "Dengeli takip — fiyat düşerse tekrar değerlendir.",
  };
}

function scoreOffer(storeName, sellerName, priceTry, medianPrice, isFake) {
  let score = 46;
  const reasons = [];
  const lower = `${storeName} ${sellerName}`.toLowerCase();
  const official = [
    "amazon", "vatan", "teknosa", "mediamarkt", "itopya", "incehesap",
    "sinerji", "gaming.gen", "apple", "samsung", "dyson", "hepsiburada",
    "sephora", "gratis", "watsons", "rossmann", "boyner", "beymen", "zara",
    "bershka", "stradivarius", "pullandbear", "mavi", "karaca", "kiko", "mac", "d&r",
  ];
  const market = ["trendyol", "ty.gl", "n11", "pazarama", "pttavm", "akakçe", "akakce", "idefix"];
  const knownBrand = ["lowera", "weswear", "itsbasic", "hiccup", "lethestudios", "flaw", "hypetr", "nike", "adidas", "superstep", "sneaksup"];
  let trust_badge = "Mağaza";
  if (official.some((k) => lower.includes(k))) {
    score += 34;
    trust_badge = "Resmî Mağaza ✓";
    reasons.push({ label: "Resmî / Yetkili Büyük Mağaza", delta: 34, positive: true });
  } else if (market.some((k) => lower.includes(k))) {
    score += 24;
    trust_badge = "Pazaryeri";
    reasons.push({ label: "Pazaryeri Satıcısı", delta: 24, positive: true });
  } else if (knownBrand.some((k) => lower.includes(k))) {
    score += 28;
    trust_badge = "Marka Sitesi ✓";
    reasons.push({ label: "Markanın Kendi Sitesi", delta: 28, positive: true });
  } else {
    score += 10;
    trust_badge = "Butik / Site";
    reasons.push({ label: "Bağımsız / İkincil Satıcı", delta: 10, positive: true });
  }
  if (medianPrice > 0 && priceTry > 0) {
    const ratio = priceTry / medianPrice;
    if (ratio < 0.7) {
      score -= 22;
      trust_badge = "⚠️ Fiyat Riski";
      reasons.push({ label: "Piyasa medyanından aşırı düşük fiyat (risk)", delta: -22, positive: false });
    } else if (ratio <= 1.08) {
      score += 12;
      reasons.push({ label: "Piyasa medyanıyla tutarlı fiyat bandı", delta: 12, positive: true });
    }
  }
  if (isFake) {
    score -= 15;
    reasons.push({ label: "Sahte indirim / bindirim şüphesi", delta: -15, positive: false });
  } else {
    score += 8;
    reasons.push({ label: "Temiz fiyat geçmişi (sahte indirim yok)", delta: 8, positive: true });
  }
  return { trust_score: Math.max(10, Math.min(99, score)), trust_badge, trust_reasons: reasons };
}

function computeVerdict(bestNew, history) {
  const cutoff30 = Date.now() - 30 * 86400 * 1000;
  const allPrices = (history || []).map((h) => Number(h.price_try)).filter((v) => v > 0);
  const recent30 = (history || [])
    .filter((h) => {
      const t = Date.parse(h.ts || "");
      return Number.isFinite(t) && t >= cutoff30 && Number(h.price_try) > 0;
    })
    .map((h) => Number(h.price_try));
  const avgPool = recent30.length ? recent30 : allPrices;
  if (bestNew > 0 && !avgPool.length) avgPool.push(bestNew);
  const avg = avgPool.length ? avgPool.reduce((a, b) => a + b, 0) / avgPool.length : bestNew;
  const minAll = allPrices.length ? Math.min(...allPrices) : bestNew;
  const maxAll = allPrices.length ? Math.max(...allPrices) : bestNew;
  const pct = avg > 0 ? ((bestNew - avg) / avg) * 100 : 0;

  let status = "NORMAL";
  let badge = "PİYASA BANDI";
  let explanation = `Fiyat normal seyrinde (Ortalama ${Math.round(avg)} ₺, En düşük ${Math.round(minAll)} ₺).`;

  if (bestNew > 0 && bestNew <= minAll * 1.005 && pct <= -4) {
    status = "GENUINE_DIP";
    badge = "GERÇEK DİP";
    explanation = `Ortalamanın %${Math.abs(pct).toFixed(1)} altında, kaydedilen en düşük fiyat.`;
  } else if (pct <= -3) {
    status = "GENUINE_DROP";
    badge = "GERÇEK İNDİRİM";
    explanation = `30 günlük ortalamaya göre %${Math.abs(pct).toFixed(1)} düşüş.`;
  } else if (pct >= 8) {
    status = "INFLATED_FAKE";
    badge = "ŞİŞİRİLMİŞ";
    explanation = `Ortalamanın %${pct.toFixed(1)} üzerinde seyrediyor.`;
  }

  return {
    status, badge, pct_vs_avg: pct, avg_30d_try: avg, min_all_try: minAll, max_all_try: maxAll, explanation,
  };
}

function settingKey(workspaceId, key) {
  return workspaceId && workspaceId > 1 ? `u:${workspaceId}:${key}` : key;
}

async function loadSettings(db, workspaceId = 1) {
  const rows = (await db.prepare("SELECT key, val FROM settings").all()).results || [];
  const map = new Map(rows.map((r) => [r.key, r.val]));
  const get = (k, def) => {
    const sk = settingKey(workspaceId, k);
    if (map.has(sk)) return map.get(sk);
    return def;
  };
  const isDefaultAdmin = !workspaceId || workspaceId === 1;
  return {
    ...DEFAULT_SETTINGS,
    discord_webhook: get("discord_webhook", ""),
    telegram_bot_token: get("telegram_bot_token", ""),
    telegram_chat_id: get("telegram_chat_id", ""),
    ntfy_topic: get("ntfy_topic", ""),
    refresh_interval_min: Number(get("refresh_interval_min", "45")) || 45,
    cloudflare_tunnel_url: get("cloudflare_tunnel_url", PUBLIC_ORIGIN),
    cloudflare_tunnel_token: get("cloudflare_tunnel_token", ""),
    cloudflare_worker_key: get("cloudflare_worker_key", ""),
    active_theme: get("active_theme", "obsidian-aurora"),
    monthly_budget_try: Number(get("monthly_budget_try", "15000")) || 15000,
    user_cards: get("user_cards", DEFAULT_SETTINGS.user_cards),
    discover_keywords: get("discover_keywords", isDefaultAdmin ? DEFAULT_SETTINGS.discover_keywords : ""),
    discover_muted: get("discover_muted", isDefaultAdmin ? DEFAULT_SETTINGS.discover_muted : ""),
    discover_alerts_enabled: get("discover_alerts_enabled", "1") !== "0",
    sound_enabled: get("sound_enabled", "1") !== "0",
    auto_scan_enabled: get("auto_scan_enabled", "1") !== "0",
    event_city: get("event_city", "İstanbul"),
    event_radar_artists: get("event_radar_artists", isDefaultAdmin ? DEFAULT_SETTINGS.event_radar_artists : ""),
    event_blacklist: get("event_blacklist", isDefaultAdmin ? DEFAULT_SETTINGS.event_blacklist : ""),
  };
}

async function sendAlerts(db, workspaceId, title, body, linkUrl = "") {
  const s = await loadSettings(db, workspaceId);
  const results = [];
  const fullText = linkUrl ? `${title}\n${body}\n${linkUrl}` : `${title}\n${body}`;

  if (s.ntfy_topic && s.ntfy_topic.trim()) {
    try {
      const r = await fetch(`https://ntfy.sh/${encodeURIComponent(s.ntfy_topic.trim())}`, {
        method: "POST",
        headers: { Title: title.slice(0, 120), Priority: "4", ...(linkUrl ? { Click: linkUrl } : {}) },
        body,
      });
      results.push(`ntfy:${r.ok ? "ok" : r.status}`);
    } catch {
      results.push("ntfy:err");
    }
  }
  if (s.telegram_bot_token && s.telegram_chat_id) {
    try {
      const r = await fetch(`https://api.telegram.org/bot${s.telegram_bot_token.trim()}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: s.telegram_chat_id.trim(), text: fullText }),
      });
      results.push(`telegram:${r.ok ? "ok" : r.status}`);
    } catch {
      results.push("telegram:err");
    }
  }
  if (s.discord_webhook && s.discord_webhook.startsWith("http")) {
    try {
      const r = await fetch(s.discord_webhook.trim(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: `**${title}**\n${body}${linkUrl ? `\n${linkUrl}` : ""}` }),
      });
      results.push(`discord:${r.ok ? "ok" : r.status}`);
    } catch {
      results.push("discord:err");
    }
  }
  return results;
}

async function getHealthStatus(db) {
  const [hbRes, pendRes] = await Promise.all([
    db.prepare("SELECT worker_id, last_seen, meta_json FROM worker_heartbeats").all(),
    db.prepare("SELECT COUNT(*) as cnt FROM scrape_jobs WHERE status IN ('pending','running')").first(),
  ]);
  const now = Date.now();
  const map = new Map((hbRes.results || []).map((r) => [r.worker_id, r]));
  const check = (id, maxAgeMs) => {
    const row = map.get(id);
    if (!row?.last_seen) return { online: false, last_seen: "", age_sec: null };
    const age = Math.max(0, now - Date.parse(row.last_seen));
    return {
      online: Number.isFinite(age) && age < maxAgeMs,
      last_seen: row.last_seen,
      age_sec: Number.isFinite(age) ? Math.round(age / 1000) : null,
    };
  };
  // V5: Kalp atışı 60 sn -> eşik 2.5x = 150 sn (titreme biter)
  const pc = check("pc", 150_000);
  const brave = check("brave", 150_000);
  return {
    version: VERSION,
    pc_online: pc.online,
    pc_last_seen: pc.last_seen,
    pc_age_sec: pc.age_sec,
    brave_online: brave.online,
    brave_last_seen: brave.last_seen,
    brave_age_sec: brave.age_sec,
    pending_jobs: Number(pendRes?.cnt || 0),
  };
}

async function enqueueJob(db, kind, target, payload) {
  const now = new Date().toISOString();
  const res = await db
    .prepare("INSERT INTO scrape_jobs (kind, target, payload_json, status, created_at, updated_at) VALUES (?1, ?2, ?3, 'pending', ?4, ?4)")
    .bind(kind, target, JSON.stringify(payload || {}), now)
    .run();
  return res.meta?.last_row_id;
}

async function waitForJob(db, jobId, timeoutMs = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const row = await db.prepare("SELECT status, result_json, error FROM scrape_jobs WHERE id = ?1").bind(jobId).first();
    if (row && (row.status === "done" || row.status === "failed")) {
      let parsed = null;
      try { parsed = JSON.parse(row.result_json || "{}"); } catch {}
      return { status: row.status, result: parsed, error: row.error || "" };
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  return { status: "timeout", result: null, error: "Zaman aşımı" };
}

async function listProducts(db, user) {
  const visibleIds = await getVisibleWorkspaces(db, user);
  const placeholders = visibleIds.map((_, i) => `?${i + 1}`).join(",");

  const [fRes, pRes, usrRes] = await Promise.all([
    db.prepare(`SELECT id, name FROM folders WHERE workspace_id IN (${placeholders})`).bind(...visibleIds).all(),
    db.prepare(`SELECT * FROM products WHERE workspace_id IN (${placeholders}) AND COALESCE(is_ceyiz, 0) = 0 ORDER BY id DESC`).bind(...visibleIds).all(),
    db.prepare("SELECT id, display_name FROM users").all(),
  ]);

  const rawProducts = pRes.results || [];
  let oRows = [];
  let uRows = [];
  let hRows = [];
  if (rawProducts.length > 0) {
    // Y5: D1 100-parametre sınırına takılmamak için IN (?1...?N) yerine alt sorgu kullan!
    const cut30 = new Date(Date.now() - 35 * 86400_000).toISOString();
    const [oRes, uRes, hRes] = await Promise.all([
      db.prepare(`SELECT * FROM offers WHERE product_id IN (SELECT id FROM products WHERE workspace_id IN (${placeholders}) AND COALESCE(is_ceyiz, 0) = 0) ORDER BY price_try ASC`).bind(...visibleIds).all(),
      db.prepare(`SELECT * FROM used_listings WHERE product_id IN (SELECT id FROM products WHERE workspace_id IN (${placeholders}) AND COALESCE(is_ceyiz, 0) = 0) ORDER BY price_try ASC`).bind(...visibleIds).all(),
      db.prepare(`SELECT * FROM price_history WHERE product_id IN (SELECT id FROM products WHERE workspace_id IN (${placeholders}) AND COALESCE(is_ceyiz, 0) = 0) AND ts >= ?${visibleIds.length + 1} ORDER BY ts ASC`).bind(...visibleIds, cut30).all(),
    ]);
    oRows = oRes.results || [];
    uRows = uRes.results || [];
    hRows = hRes.results || [];
  }

  const folderMap = new Map((fRes.results || []).map((f) => [f.id, f.name]));
  const userMap = new Map((usrRes.results || []).map((u) => [u.id, u.display_name]));
  const offersByP = new Map();
  for (const o of oRows) {
    if (!offersByP.has(o.product_id)) offersByP.set(o.product_id, []);
    offersByP.get(o.product_id).push(o);
  }
  const usedByP = new Map();
  for (const u of uRows) {
    if (!usedByP.has(u.product_id)) usedByP.set(u.product_id, []);
    usedByP.get(u.product_id).push(u);
  }
  const histByP = new Map();
  for (const h of hRows) {
    if (!histByP.has(h.product_id)) histByP.set(h.product_id, []);
    histByP.get(h.product_id).push({
      ts: h.ts, price_try: Number(h.price_try), usd_rate: Number(h.usd_rate), source: h.source,
    });
  }

  const list = rawProducts.filter((p) => {
    // Partner (İlayda) başka workspace'teki gizli sürpriz hediyeleri görmez!
    if (user && Number(p.workspace_id) !== user.id && Boolean(p.is_secret_gift)) return false;
    return true;
  });

  return list.map((p) => {
    const rawOffers = offersByP.get(p.id) || [];
    const history = histByP.get(p.id) || [];
    const positivePrices = rawOffers.map((o) => Number(o.price_try)).filter((v) => v > 0);
    const bestNew = positivePrices.length
      ? Math.min(...positivePrices)
      : history.length ? history[history.length - 1].price_try : 0;
    const sorted = [...positivePrices].sort((a, b) => a - b);
    const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : bestNew;
    const verdict = computeVerdict(bestNew, history);
    const isFake = verdict.status === "INFLATED_FAKE";

    const offers = rawOffers.map((o) => {
      const sc = scoreOffer(o.store_name, o.seller_name, Number(o.price_try), median, isFake);
      const stStatus = o.stock_status || (Number(o.in_stock ?? 1) === 0 ? "out_of_stock" : "in_stock");
      return {
        id: o.id, product_id: o.product_id, store_name: o.store_name, seller_name: o.seller_name,
        price_try: Number(o.price_try), shipping_try: Number(o.shipping_try || 0),
        in_stock: stStatus !== "out_of_stock",
        stock_status: stStatus,
        stock_note: o.stock_note || "",
        url: o.url,
        trust_score: sc.trust_score, trust_reasons: sc.trust_reasons, updated_at: o.updated_at,
      };
    });
    const inStockOffers = offers.filter((o) => o.stock_status !== "out_of_stock");
    const lowStockOffer = offers.find((o) => o.stock_status === "low_stock");
    const outStockOffer = offers.find((o) => o.stock_status === "out_of_stock");
    const productStockStatus =
      offers.length > 0 && inStockOffers.length === 0
        ? "out_of_stock"
        : lowStockOffer
        ? "low_stock"
        : "in_stock";
    const productStockNote =
      productStockStatus === "out_of_stock"
        ? outStockOffer?.stock_note || "Stok Tükendi"
        : productStockStatus === "low_stock"
        ? lowStockOffer?.stock_note || "Tükeniyor"
        : "";

    const rawUsed = usedByP.get(p.id) || [];
    const usedPrices = rawUsed.map((u) => Number(u.price_try)).filter((v) => v > 0).sort((a, b) => a - b);
    const bestUsed = usedPrices.length ? usedPrices[0] : null;
    const usedMedian = usedPrices.length ? usedPrices[Math.floor(usedPrices.length / 2)] : null;
    const usedListings = rawUsed.map((u) => {
      const pr = Number(u.price_try);
      const savingsPct = bestNew > 0 ? Math.round(((bestNew - pr) / bestNew) * 100) : 0;
      let tScore = 50;
      const reasons = [];
      if (u.param_guvende) { tScore += 25; reasons.push({ label: "Param Güvende / Korumalı Ödeme", delta: 25, positive: true }); }
      if (u.has_invoice_box) { tScore += 15; reasons.push({ label: "Fatura & Kutu Mevcut", delta: 15, positive: true }); }
      const scamRisk = bestNew > 0 && pr < bestNew * 0.35 && !u.param_guvende;
      if (scamRisk) { tScore -= 30; reasons.push({ label: "Aşırı düşük fiyat + korumasız ödeme", delta: -30, positive: false }); }
      return {
        id: u.id, product_id: u.product_id, platform: u.platform, title: u.title, price_try: pr,
        city: u.city, seller_name: u.seller_name, param_guvende: Boolean(u.param_guvende),
        has_invoice_box: Boolean(u.has_invoice_box), photo_count: Number(u.photo_count || 3),
        url: u.url, trust_score: Math.max(10, Math.min(99, tScore)), trust_reasons: reasons,
        savings_pct: savingsPct, scam_risk: scamRisk, updated_at: u.updated_at,
      };
    });

    const avgTrust = offers.length ? Math.round(offers.reduce((a, b) => a + b.trust_score, 0) / offers.length) : 70;
    let sizes = [];
    try { sizes = JSON.parse(p.sizes_json || "[]"); } catch {}
    let colorVariants = [];
    try { colorVariants = JSON.parse(p.color_variants || "[]"); } catch {}

    return {
      id: p.id,
      folder_id: p.folder_id,
      folder_name: folderMap.get(p.folder_id) || "Genel",
      workspace_id: Number(p.workspace_id || 1),
      owner_name: userMap.get(Number(p.workspace_id || 1)) || p.added_by || "Metehan",
      title: p.title,
      image_url: p.image_url || "",
      primary_url: p.primary_url || "",
      target_price_try: p.target_price_try != null ? Number(p.target_price_try) : null,
      tracked_sizes: p.tracked_sizes || "",
      sizes,
      quick_checkout_url: p.quick_checkout_url || null,
      unit_price: detectUnitPrice(p.title, bestNew),
      best_new_try: bestNew,
      stock_status: productStockStatus,
      stock_note: productStockNote,
      in_stock_offers_count: inStockOffers.length,
      best_used_try: bestUsed,
      used_median_try: usedMedian,
      avg_trust_score: avgTrust,
      discount_verdict: verdict,
      offers,
      used_listings: usedListings,
      history,
      updated_at: p.updated_at,
      vote_metehan: p.vote_metehan || "",
      vote_ilayda: p.vote_ilayda || "",
      shared_note: p.shared_note || "",
      added_by: userMap.get(Number(p.workspace_id || 1)) || p.added_by || "Metehan",
      purchased_price_try: p.purchased_price_try != null ? Number(p.purchased_price_try) : null,
      purchased_at: p.purchased_at || null,
      snapshot_price_try: p.snapshot_price_try != null ? Number(p.snapshot_price_try) : null,
      snapshot_at: p.snapshot_at || null,
      is_secret_gift: Boolean(p.is_secret_gift),
      cargo_company: p.cargo_company || "",
      cargo_tracking_no: p.cargo_tracking_no || "",
      warranty_months: Number(p.warranty_months ?? 24),
      receipt_note: p.receipt_note || "",
      wear_count: Number(p.wear_count || 0),
      batch_code: p.batch_code || "",
      pao_months: Number(p.pao_months ?? 24),
      foreign_eur_price: p.foreign_eur_price != null ? Number(p.foreign_eur_price) : null,
      last_scrape_status: p.last_scrape_status || "ok",
      last_scrape_at: p.last_scrape_at || p.updated_at || "",
      last_scrape_source: p.last_scrape_source || "",
      model_code: p.model_code || extractModelCode(p.title),
      wish_tag: p.wish_tag || "",
      personal_note: p.personal_note || "",
      display_name: p.display_name || "",
      gift_reserved_by: Number(p.workspace_id || 1) === Number(user?.id || 0) ? null : (p.gift_reserved_by || null),
      low_stock_days: p.low_stock_since ? Math.max(0, Math.floor((Date.now() - Date.parse(p.low_stock_since)) / 86400_000)) : 0,
      color_variants: colorVariants,
      list_price_try: p.list_price_try != null ? Number(p.list_price_try) : null,
      desire_score: Math.max(1, Math.min(5, Number(p.desire_score ?? 3))),
      legal_discount: computeLegalDiscountCheck(p.title, bestNew, p.list_price_try, history),
      buy_signal: computeBuySignal(p.desire_score ?? 3, verdict, bestNew, p.target_price_try != null ? Number(p.target_price_try) : null),
      cheaper_alt: (() => {
        if (offers.length < 2) return null;
        let primaryHost = "";
        try { primaryHost = new URL(p.primary_url || "").hostname.replace(/^www\./, "").split(".")[0].toLowerCase(); } catch {}
        const valid = offers.filter((o) => o.price_try > 0 && o.in_stock).sort((a, b) => a.price_try - b.price_try);
        if (valid.length < 2) return null;
        const primaryOfr = valid.find((o) => String(o.store_name || "").toLowerCase().includes(primaryHost)) || valid[valid.length - 1];
        const cheapest = valid[0];
        if (!primaryOfr || cheapest.id === primaryOfr.id) return null;
        const diff = Math.round(primaryOfr.price_try - cheapest.price_try);
        if (diff <= 20 || diff / primaryOfr.price_try < 0.03) return null;
        return { store_name: cheapest.store_name, price_try: Math.round(cheapest.price_try), savings_try: diff, url: cheapest.url };
      })(),
    };
  });
}

async function listFolders(db, user) {
  const uid = user?.id || 1;
  const [fRes, products] = await Promise.all([
    db.prepare("SELECT id, name FROM folders WHERE id <= 6 OR workspace_id = ?1 ORDER BY id ASC").bind(uid).all(),
    listProducts(db, user),
  ]);
  return (fRes.results || []).map((f) => {
    const items = products.filter((p) => p.folder_id === f.id);
    return {
      id: f.id,
      name: f.name,
      item_count: items.length,
      total_new_try: Math.round(items.reduce((a, p) => a + (p.best_new_try || 0), 0)),
      total_used_try: Math.round(items.reduce((a, p) => a + (p.best_used_try || p.best_new_try || 0), 0)),
    };
  });
}

function decodeHtml(s) {
  return String(s || "")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
}

// SEO/çöp eklerini temizler; zaten temiz başlıkları (ör. Weswear/Lowera) ve model kodlarını olduğu gibi bırakır
function cleanProductTitle(raw) {
  let s = decodeHtml(raw);
  if (!s) return "";
  s = s
    .replace(/\s*[-|–—]\s*(?:Trendyol|Hepsiburada|Amazon\.com\.tr|N11|Akakçe|Pazarama|İdefix|Boyner|Sephora|Gratis|Watsons|Online\s+Satın\s+Al|En\s+Ucuz\s+Fiyat[ıi]?|Fiyat[ıi])\b.*$/i, "")
    .replace(/\s*(?:Fiyat[ıi],?\s*Yorumlar[ıi]?|Fiyatlar[ıi]\s*ve\s*Modelleri)\b.*$/i, "")
    .replace(/!{2,}/g, "")
    .replace(/[\u{1F525}\u{1F6D2}\u{26A1}\u{1F4A5}]+/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  return s || decodeHtml(raw);
}

async function scrapeLayer1(urlStr) {
  const host = new URL(urlStr).hostname.replace(/^www\./, "");
  if (urlStr.includes("/products/")) {
    const u = new URL(urlStr);
    const cleanPath = u.pathname.replace(/\/$/, "");
    // 1a. ÖNCE Shopify .js ucu (gerçek variants[].available boolean beden stoğu sadece .js ucunda döner!)
    try {
      const jsResp = await fetch(`${u.origin}${cleanPath}.js`, {
        headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" },
      });
      if (jsResp.ok) {
        const prod = await jsResp.json();
        if (prod?.title && Array.isArray(prod.variants)) {
          const variants = prod.variants;
          const prices = variants.map((v) => Number(v.price) / 100).filter((n) => n > 0);
          const comparePrices = variants.map((v) => Number(v.compare_at_price || 0) / 100).filter((n) => n > 0);
          const priceTry = prices.length ? Math.min(...prices) : 0;
          const listPriceTry = comparePrices.length ? Math.max(...comparePrices) : null;
          const sizes = variants
            .filter((v) => v.title && v.title !== "Default Title")
            .map((v) => ({
              size: String(v.title),
              in_stock: Boolean(v.available),
              variant_id: String(v.id || ""),
              cart_url: v.id ? `${u.origin}/cart/${v.id}:1` : null,
            }));
          const anyAvailable = typeof prod.available === "boolean" ? prod.available : variants.some((v) => Boolean(v.available));
          const rawImg = prod.featured_image || prod.images?.[0] || "";
          return {
            ok: true,
            waf_blocked: false,
            title: cleanProductTitle(prod.title),
            image_url: extractImageUrl(rawImg),
            price_try: priceTry,
            list_price_try: listPriceTry,
            store_name: host,
            sizes,
            source: "shopify_js",
            in_stock: anyAvailable ? 1 : 0,
            stock_status: anyAvailable ? "in_stock" : "out_of_stock",
            stock_note: anyAvailable ? "" : "Tükendi",
          };
        }
      }
    } catch {}
    // 1b. Yedek: Shopify .json ucu
    try {
      const shopifyResp = await fetch(`${u.origin}${cleanPath}.json`, {
        headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" },
      });
      if (shopifyResp.ok) {
        const sj = await shopifyResp.json();
        const prod = sj?.product;
        if (prod?.title) {
          const variants = Array.isArray(prod.variants) ? prod.variants : [];
          const prices = variants.map((v) => Number(v.price)).filter((n) => n > 0);
          const comparePrices = variants.map((v) => Number(v.compare_at_price)).filter((n) => n > 0);
          const priceTry = prices.length ? Math.min(...prices) : 0;
          const listPriceTry = comparePrices.length ? Math.max(...comparePrices) : null;
          const sizes = variants
            .filter((v) => v.title && v.title !== "Default Title")
            .map((v) => ({
              size: String(v.title), in_stock: v.available !== false,
              variant_id: String(v.id || ""), cart_url: v.id ? `${u.origin}/cart/${v.id}:1` : null,
            }));
          const anyAvailable = variants.length === 0 || variants.some((v) => v.available !== false);
          return {
            ok: true, waf_blocked: false, title: cleanProductTitle(prod.title),
            image_url: prod.image?.src || prod.images?.[0]?.src || "",
            price_try: priceTry, list_price_try: listPriceTry, store_name: host, sizes, source: "shopify_json",
            in_stock: anyAvailable ? 1 : 0,
            stock_status: anyAvailable ? "in_stock" : "out_of_stock",
            stock_note: anyAvailable ? "" : "Tükendi",
          };
        }
      }
    } catch {}
  }

  try {
    const resp = await fetch(urlStr, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "Accept-Language": "tr-TR,tr;q=0.9,en;q=0.8",
      },
      redirect: "follow",
    });
    if (resp.status === 403 || resp.status === 429 || resp.status === 503) {
      return { ok: false, waf_blocked: true, store_name: host, error: `HTTP ${resp.status}` };
    }
    if (!resp.ok) return { ok: false, waf_blocked: false, store_name: host, error: `HTTP ${resp.status}` };
    const html = await resp.text();
    if (/cf-browser-verification|Just a moment\.\.\.|Access Denied|robot olmadığınızı/i.test(html.slice(0, 4000))) {
      return { ok: false, waf_blocked: true, store_name: host, error: "WAF/Challenge" };
    }
    let title = "";
    let imageUrl = "";
    let priceTry = 0;
    let bestLdOffer = null;
    const ldRegex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
    let lm;
    while ((lm = ldRegex.exec(html)) !== null) {
      try {
        const parsed = JSON.parse(lm[1].trim());
        const items = Array.isArray(parsed) ? parsed : parsed["@graph"] ? parsed["@graph"] : [parsed];
        for (const it of items) {
          if (String(it?.["@type"] || "").includes("Product")) {
            if (!title && it.name) title = cleanProductTitle(it.name);
            if (!imageUrl && it.image) imageUrl = extractImageUrl(it.image);
            const offerList = Array.isArray(it.offers) ? it.offers : it.offers ? [it.offers] : [];
            for (const ofr of offerList) {
              if (!bestLdOffer) bestLdOffer = ofr;
              const p = Number(String(ofr?.price || ofr?.lowPrice || "").replace(",", "."));
              if (p > 0 && (priceTry === 0 || p < priceTry)) {
                priceTry = p;
                bestLdOffer = ofr;
              }
            }
          }
        }
      } catch {}
    }
    if (!title) {
      const ogT = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)
        || html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      if (ogT) title = cleanProductTitle(ogT[1]);
    }
    if (!imageUrl) {
      const ogI = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
        || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
      if (ogI) imageUrl = extractImageUrl(ogI[1]);
    }
    if (priceTry === 0) {
      const pm = html.match(/<meta[^>]+(?:property|name)=["'](?:product:price:amount|og:price:amount|twitter:data1)["'][^>]+content=["']([^"']+)["']/i)
        || html.match(/itemprop=["']price["'][^>]+content=["']([0-9.,]+)["']/i)
        || html.match(/class=["'][^"']*pt_v[89][^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
      if (pm) priceTry = parseTrPrice(pm[1].replace(/<[^>]+>/g, "")) || 0;
    }
    const platformExtra = extractPlatformSizesAndColors(urlStr, html);
    if (!title && platformExtra.extraTitle) title = cleanProductTitle(platformExtra.extraTitle);
    if (priceTry === 0 && platformExtra.extraPrice > 0) priceTry = platformExtra.extraPrice;
    if (priceTry > 0) {
      const stockInfo = detectStockFromHtml(html, bestLdOffer);
      const finalSizes = platformExtra.sizes || [];
      if (finalSizes.length > 0) {
        const anyAvail = finalSizes.some((s) => s.in_stock);
        stockInfo.in_stock = anyAvail ? 1 : 0;
        stockInfo.stock_status = anyAvail ? "in_stock" : "out_of_stock";
        stockInfo.stock_note = anyAvail ? "" : "Tükendi";
      }
      return {
        ok: true, waf_blocked: false, title: title || host,
        image_url: imageUrl.startsWith("//") ? `https:${imageUrl}` : imageUrl,
        price_try: priceTry, store_name: host, sizes: finalSizes,
        color_variants: platformExtra.color_variants || [],
        source: platformExtra.platform ? `cloud_${platformExtra.platform.toLowerCase()}` : "cloud_layer1",
        ...stockInfo,
      };
    }
    return { ok: false, waf_blocked: false, title: title || host, store_name: host, error: "Tarayıcı render gerekli" };
  } catch (e) {
    return { ok: false, waf_blocked: true, store_name: host, error: String(e?.message || e) };
  }
}

function extractImageUrl(raw) {
  if (!raw) return "";
  if (typeof raw === "string") {
    const s = raw.trim();
    if (s.startsWith("//")) return `https:${s}`;
    if (s.startsWith("http://") || s.startsWith("https://")) return s;
    return "";
  }
  if (Array.isArray(raw)) {
    for (const el of raw) {
      const u = extractImageUrl(el);
      if (u) return u;
    }
    return "";
  }
  if (typeof raw === "object") {
    return (
      extractImageUrl(raw.contentUrl) ||
      extractImageUrl(raw.url) ||
      extractImageUrl(raw.src) ||
      extractImageUrl(raw.image) ||
      ""
    );
  }
  return "";
}

function cleanStoreName(raw, urlStr = "") {
  let s = String(raw || "").trim().replace(/^\/+/, "").replace(/\d+[.,]\d+\s+\d+\s+yorum.*$/i, "").trim();
  const lowS = s.toLowerCase();
  const lowU = String(urlStr || "").toLowerCase();
  if (lowS === "ty.gl" || lowU.includes("ty.gl/") || lowU.includes("trendyol.com")) return "Trendyol";
  if (lowS === "app.hb.biz" || lowU.includes("hb.biz/") || lowU.includes("hepsiburada.com")) return "Hepsiburada";
  if (lowS === "amzn.to" || lowU.includes("amazon.com.tr")) return "Amazon TR";
  if (!s || /^[\d.,\s]+$/.test(s) || s.length < 2) {
    try {
      const h = new URL(urlStr).hostname.replace(/^www\./, "");
      const root = h.split(".")[0];
      s = root ? root.charAt(0).toUpperCase() + root.slice(1) : "Mağaza";
    } catch {
      s = "Mağaza";
    }
  }
  return s.slice(0, 60);
}

async function resolveAutoFolderId(db, workspaceId, folderId, title, urlStr) {
  if (folderId && folderId !== 1) return folderId;
  const hay = `${title || ""} ${urlStr || ""}`.toLowerCase();
  let targetKeywords = [];
  if (/kazak|tişört|tisort|tshirt|bluz|eşofman|esofman|sweat|hoodie|ceket|mont|pantolon|jean|elbise|etek|gömlek|hırka|ayakkabı|sneaker|zara|bershka|stradivarius|pullandbear|weswear|itsbasic|hiccup|mango|h&m|nike|adidas|mavi/.test(hay)) {
    targetKeywords = ["giyim", "inditex", "moda"];
  } else if (/parfüm|sephora|gratis|watsons|krem|serum|makyaj|ruj|rimel|şampuan|kozmetik/.test(hay)) {
    targetKeywords = ["kozmetik", "bakım"];
  } else if (/rtx|laptop|macbook|iphone|airpods|kulaklık|ssd|monitör|klavye|mouse|tablet|ipad|ps5|vatan|itopya|gaming/.test(hay)) {
    targetKeywords = ["teknoloji", "pc"];
  } else if (/dyson|airfryer|kahve|blender|tost|süpürge|mutfak|ninja|philips|karaca/.test(hay)) {
    targetKeywords = ["mutfak", "çeyiz", "ev"];
  }
  if (targetKeywords.length === 0) return folderId || 1;
  // #2.7 Yalnızca kullanıcının kendi workspace klasörlerine bak (workspace sızıntısı yok!)
  const rows = (await db.prepare("SELECT id, name FROM folders WHERE workspace_id = ?1").bind(workspaceId).all()).results || [];
  const hit = rows.find((f) => {
    const low = String(f.name || "").toLowerCase();
    return targetKeywords.some((kw) => low.includes(kw));
  });
  return hit ? Number(hit.id) : folderId || 1;
}

async function insertOffer(db, pid, storeName, sellerName, priceTry, url, nowIso = new Date().toISOString(), stock = {}) {
  const pr = Number(priceTry || 0);
  if (!pid || pr <= 0) return;
  const cleanStore = cleanStoreName(storeName, url);
  const cleanSeller = cleanStoreName(sellerName || cleanStore, url);
  const stockStatus = stock?.stock_status || (stock?.in_stock === 0 || stock?.in_stock === false ? "out_of_stock" : "in_stock");
  const inStockInt = stockStatus === "out_of_stock" ? 0 : 1;
  const stockNote = String(stock?.stock_note || "").slice(0, 60);
  const matchScore = Number.isFinite(Number(stock?.match_score)) ? Number(stock.match_score) : 100;
  await db
    .prepare("DELETE FROM offers WHERE product_id = ?1 AND lower(ltrim(store_name, '/')) = lower(?2)")
    .bind(pid, cleanStore)
    .run();
  await db
    .prepare(
      "INSERT INTO offers (product_id, store_name, seller_name, price_try, shipping_try, in_stock, stock_status, stock_note, match_score, url, updated_at) VALUES (?1, ?2, ?3, ?4, 0, ?5, ?6, ?7, ?8, ?9, ?10)"
    )
    .bind(pid, cleanStore, cleanSeller, pr, inStockInt, stockStatus, stockNote, matchScore, url || "", nowIso)
    .run();
}

// Y1 + N-12: Bildirim yağmuru önleyici — sadece gerçekten gönderilince kaydedilir!
async function canSendProductAlert(db, productId, kind, currentValue, cooldownHours = 24) {
  try {
    const row = await db
      .prepare("SELECT last_value, last_sent_at FROM alert_state WHERE product_id = ?1 AND kind = ?2")
      .bind(productId, kind)
      .first();
    const nowMs = Date.now();
    if (row?.last_sent_at) {
      const ageMs = nowMs - Date.parse(row.last_sent_at);
      if (ageMs < cooldownHours * 3600_000) return false;
      if (String(row.last_value || "") === String(currentValue || "") && ageMs < 72 * 3600_000) return false;
    }
    return true;
  } catch {
    return true;
  }
}

async function markProductAlertSent(db, productId, kind, currentValue) {
  try {
    await db
      .prepare(
        `INSERT INTO alert_state (product_id, kind, last_value, last_sent_at)
         VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT(product_id, kind) DO UPDATE SET last_value = excluded.last_value, last_sent_at = excluded.last_sent_at`
      )
      .bind(productId, kind, String(currentValue || ""), new Date().toISOString())
      .run();
  } catch {}
}

function isValidApparelSize(raw) {
  const s = String(raw || "").trim();
  if (!s || s.length > 40) return false;
  const seg = s.includes("/") ? s.split("/").pop().trim() : s;
  if (/^(ara|diğer|tümü|seç|seçiniz|beden|renk|adet|stok|haber ver)$/i.test(seg)) return false;
  if (/^(XXS|XS|S|M|L|XL|XXL|2XL|3XL|4XL|XS\/S|S\/M|M\/L|L\/XL|SMALL|MEDIUM|LARGE|X[\s-]?LARGE|TEK EBAT|STANDART|ONE SIZE|OS)$/i.test(seg)) return true;
  if (/^([2-5][0-9])(\.[05])?$/.test(seg)) {
    const n = parseFloat(seg);
    return n >= 24 && n <= 52;
  }
  if (/^(W\d{2}\/L\d{2}|\d{2}\/\d{2})$/i.test(seg)) return true;
  return false;
}

function matchesWatchSize(sizeStr, watchSize) {
  const target = String(watchSize || "").trim().toUpperCase();
  if (!target) return false;
  const u = String(sizeStr || "").trim().toUpperCase();
  const seg = u.includes("/") ? u.split("/").pop().trim() : u;
  return u === target || seg === target;
}

async function logCronRun(db, name, startedAt, ok, detail = "") {
  try {
    await db
      .prepare("INSERT INTO cron_runs (name, started_at, finished_at, ok, detail) VALUES (?1, ?2, ?3, ?4, ?5)")
      .bind(name, startedAt, new Date().toISOString(), ok ? 1 : 0, String(detail || "").slice(0, 400))
      .run();
  } catch {}
}

async function upsertProduct(db, data, env = null) {
  const {
    workspace_id = 1, added_by = "Metehan", folder_id, title, image_url, primary_url,
    store_name, seller_name, price_try, usd_rate, source, sizes, color_variants, scrape_status, scrape_source,
    in_stock = 1, stock_status = "in_stock", stock_note = "", personal_note = "", is_ceyiz = 0,
  } = data;
  const now = new Date().toISOString();
  const cleanTitle = title ? cleanProductTitle(title) : "";
  const modelCode = extractModelCode(cleanTitle);
  const existing = primary_url
    ? await db.prepare("SELECT id, title, display_name, folder_id, target_price_try FROM products WHERE primary_url = ?1 AND workspace_id = ?2 AND primary_url != ''")
        .bind(primary_url, workspace_id).first()
    : null;

  let prevBest = 0;
  let prevStockStatus = null;
  let pid;
  if (existing?.id) {
    pid = existing.id;
    const prevO = await db.prepare("SELECT MIN(price_try) as m, MAX(in_stock) as st FROM offers WHERE product_id = ?1 AND price_try > 0").bind(pid).first();
    prevBest = Number(prevO?.m || 0);
    if (prevO?.st != null) prevStockStatus = Number(prevO.st) === 0 ? "out_of_stock" : "in_stock";
    // Kısa link (ty.gl vb.) ilk eklemede Genel'e düştüyse başlık gelince doğru klasöre taşı
    let nextFolderId = existing.folder_id;
    if (cleanTitle && Number(existing.folder_id || 1) === 1) {
      nextFolderId = await resolveAutoFolderId(db, workspace_id, 1, cleanTitle, primary_url);
    }
    await db
      .prepare(`UPDATE products SET
        updated_at = ?1,
        folder_id = ?8,
        title = CASE WHEN ?2 != '' AND (title = '' OR title LIKE 'http%' OR title LIKE '%taranıyor%' OR title LIKE '%- Fiyatı%' OR length(title) < 4) THEN ?2 ELSE title END,
        image_url = CASE WHEN ?3 LIKE 'http%' AND (image_url = '' OR image_url NOT LIKE 'http%') THEN ?3 ELSE image_url END,
        last_scrape_status = COALESCE(?4, last_scrape_status),
        last_scrape_at = ?1,
        last_scrape_source = COALESCE(?5, last_scrape_source),
        model_code = CASE WHEN model_code = '' THEN ?6 ELSE model_code END,
        personal_note = CASE WHEN ?9 != '' THEN ?9 ELSE personal_note END
        WHERE id = ?7`)
      .bind(now, cleanTitle, image_url || "", scrape_status || "ok", scrape_source || source || "", modelCode, pid, nextFolderId, String(personal_note || "").slice(0, 200))
      .run();
  } else {
    const autoFolder = await resolveAutoFolderId(db, workspace_id, folder_id || 1, cleanTitle, primary_url);
    const res = await db
      .prepare(`INSERT INTO products (workspace_id, added_by, folder_id, title, image_url, primary_url, updated_at, last_scrape_status, last_scrape_at, last_scrape_source, model_code, personal_note, is_ceyiz)
                VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?7, ?9, ?10, ?11, ?12)`)
      .bind(workspace_id, added_by, autoFolder, cleanTitle || "Takip Edilen Ürün", image_url || "", primary_url || "", now, scrape_status || "ok", scrape_source || source || "", modelCode, String(personal_note || "").slice(0, 200), is_ceyiz ? 1 : 0)
      .run();
    pid = res.meta?.last_row_id;
  }

  if (Array.isArray(color_variants) && color_variants.length > 0 && pid) {
    await db.prepare("UPDATE products SET color_variants = ?1 WHERE id = ?2").bind(JSON.stringify(color_variants), pid).run();
  }
  // Z6: Gelen beden listesini sıkı sözlükle doğrula ("Ara", "Diğer" vb. çöp verileri reddet!)
  const cleanSizes = Array.isArray(sizes) ? sizes.filter((s) => isValidApparelSize(s?.size)) : [];
  if (cleanSizes.length > 0 && pid) {
    // Önceki beden stoğunu oku ki sadece YOK -> VAR geçişinde bildirim gitsin (Y1 + N-6)
    const wRow = await db.prepare("SELECT watch_size, sizes_json, workspace_id, title, display_name FROM products WHERE id = ?1").bind(pid).first();
    let prevSizes = [];
    try { prevSizes = JSON.parse(wRow?.sizes_json || "[]"); } catch {}
    await db.prepare("UPDATE products SET sizes_json = ?1 WHERE id = ?2").bind(JSON.stringify(cleanSizes), pid).run();
    if (wRow?.watch_size) {
      const targetSz = String(wRow.watch_size).toUpperCase();
      const hit = cleanSizes.find((s) => matchesWatchSize(s.size, targetSz) && s.in_stock);
      const wasInStock = prevSizes.some((s) => matchesWatchSize(s.size, targetSz) && s.in_stock);
      if (hit && !wasInStock && (await canSendProductAlert(db, pid, `size_back:${targetSz}`, "in_stock", 24))) {
        const sent = await sendUserNtfy(
          db,
          Number(wRow.workspace_id || 1),
          "👗 Beden Stoğa Girdi!",
          `${wRow.display_name || wRow.title} (${wRow.watch_size} beden) stoğa döndü!`,
          ["shirt", "fire"],
          "size_back",
          env,
          { productId: pid }
        );
        if (sent) await markProductAlertSent(db, pid, `size_back:${targetSz}`, "in_stock");
      }
    }
  }

  let effectivePrice = Number(price_try || 0);
  // Z2: >%40 ani fiyat düşüşü anomalisi doğrulaması (ör. shopify_json kuruş/varyant hatası)
  if (effectivePrice > 0 && pid && prevBest > 0 && effectivePrice < prevBest * 0.6) {
    let rejected = false;
    if (primary_url && !isWafHost(primary_url)) {
      try {
        const check = await scrapeLayer1(primary_url);
        if (check?.ok && check.price_try > 0 && Math.abs(check.price_try - prevBest) / prevBest < 0.35 && Math.abs(check.price_try - effectivePrice) / prevBest > 0.25) {
          await db.prepare("INSERT INTO scrape_anomalies (product_id, url, old_price, new_price, source, note, created_at) VALUES (?1,?2,?3,?4,?5,?6,?7)")
            .bind(pid, primary_url, prevBest, effectivePrice, source || "unknown", `Doğrulanan fiyat: ${check.price_try}`, now)
            .run().catch(() => {});
          effectivePrice = Number(check.price_try);
          rejected = true;
        }
      } catch {}
    }
    if (!rejected && source === "shopify_json" && effectivePrice < prevBest * 0.5) {
      await db.prepare("INSERT INTO scrape_anomalies (product_id, url, old_price, new_price, source, note, created_at) VALUES (?1,?2,?3,?4,?5,?6,?7)")
        .bind(pid, primary_url || "", prevBest, effectivePrice, source, "Şüpheli >%50 shopify_json düşüşü reddedildi", now)
        .run().catch(() => {});
      effectivePrice = 0;
    }
  }

  if (effectivePrice > 0 && pid) {
    const prodLabel = existing?.display_name || cleanTitle || existing?.title || "Ürün";
    const cleanStore = cleanStoreName(store_name, primary_url);
    const effStockStatus = stock_status || (in_stock === 0 || in_stock === false ? "out_of_stock" : "in_stock");
    await insertOffer(db, pid, cleanStore, seller_name || cleanStore, effectivePrice, primary_url || "", now, {
      in_stock,
      stock_status: effStockStatus,
      stock_note,
    });
    // F-1.6 + N-5: Sahte aciliyet takibi ("Son 2 ürün" — hem in_stock hem out_of_stock'ta sıfırla!)
    if (effStockStatus === "low_stock") {
      await db.prepare("UPDATE products SET low_stock_since = COALESCE(low_stock_since, ?1) WHERE id = ?2").bind(now, pid).run().catch(() => null);
    } else {
      await db.prepare("UPDATE products SET low_stock_since = NULL WHERE id = ?1").bind(pid).run().catch(() => null);
    }
    // F-4.11 + N-6 + N1: Yeni giyim/ayakkabı ürününde önce Mağaza Bazlı Beden Profili, yoksa genel beden profili
    if (!existing?.id) {
      try {
        const autoSz = await resolveStoreWatchSize(db, workspace_id, cleanTitle, primary_url);
        if (autoSz) await db.prepare("UPDATE products SET watch_size = ?1 WHERE id = ?2 AND (watch_size IS NULL OR watch_size = '')").bind(autoSz, pid).run();
      } catch {}
    }
    // Y1 + N-12: Tek birleşik bildirim hattı + gönderim başarılıysa alert_state yaz
    if (prevStockStatus === "out_of_stock" && effStockStatus !== "out_of_stock") {
      if (await canSendProductAlert(db, pid, "stock_back", effStockStatus, 24)) {
        const ttl = `🎉 STOĞA GELDİ: ${prodLabel}`;
        const msg = `${cleanStore} stoğa geri döndü! Güncel fiyat: ${effectivePrice.toLocaleString("tr-TR")} ₺`;
        const sent = await sendUserNtfy(db, workspace_id, ttl, msg, ["tada", "fire"], "size_back", env, { productId: pid });
        if (sent) await markProductAlertSent(db, pid, "stock_back", effStockStatus);
      }
    } else if (prevStockStatus === "in_stock" && effStockStatus === "low_stock") {
      if (await canSendProductAlert(db, pid, "low_stock", stock_note || "low", 24)) {
        const ttl = `⚠️ TÜKENİYOR (${stock_note || "Son ürünler"}): ${prodLabel}`;
        const msg = `${cleanStore} — ${effectivePrice.toLocaleString("tr-TR")} ₺`;
        const sent = await sendUserNtfy(db, workspace_id, ttl, msg, ["warning"], "low_stock", env, { productId: pid });
        if (sent) await markProductAlertSent(db, pid, "low_stock", stock_note || "low");
      }
    }
    // V2 + N1: Fiyat değişmediyse 24 saatte bir satır; aynı gün içinde daha düşük flaş fiyat görülürse min_price güncellenir!
    const lastHist = await db
      .prepare("SELECT id, price_try, min_price, ts FROM price_history WHERE product_id = ?1 ORDER BY id DESC LIMIT 1")
      .bind(pid)
      .first();
    const lastAgeMs = lastHist?.ts ? Date.now() - new Date(lastHist.ts).getTime() : 999_999_999;
    const sameDay = lastHist?.ts && String(lastHist.ts).slice(0, 10) === now.slice(0, 10);
    if (sameDay && effectivePrice < Number(lastHist.min_price || lastHist.price_try)) {
      await db.prepare("UPDATE price_history SET min_price = ?1, price_try = ?2 WHERE id = ?3")
        .bind(effectivePrice, effectivePrice, lastHist.id).run();
    } else if (!lastHist || Math.abs(Number(lastHist.price_try) - effectivePrice) >= 0.5 || lastAgeMs > 24 * 3600_000) {
      await db
        .prepare("INSERT INTO price_history (product_id, ts, price_try, min_price, usd_rate, source) VALUES (?1, ?2, ?3, ?3, ?4, ?5)")
        .bind(pid, now, effectivePrice, Math.max(1, usd_rate || 51), source || "cloud")
        .run();
    }

    const targetP = existing?.target_price_try != null ? Number(existing.target_price_try) : null;
    if (targetP && effectivePrice > targetP * 1.03) {
      // N-12: Fiyat hedefin %3 üstüne çıktıysa target_hit kilidini tekrar kur
      await db.prepare("DELETE FROM alert_state WHERE product_id = ?1 AND kind = 'target_hit'").bind(pid).run().catch(() => {});
    }
    if (targetP && effectivePrice <= targetP && (prevBest === 0 || prevBest > targetP)) {
      if (await canSendProductAlert(db, pid, "target_hit", String(targetP), 24)) {
        const ttl = `🎯 Hedef Fiyat Yakalandı: ${prodLabel}`;
        const msg = `Güncel: ${effectivePrice.toLocaleString("tr-TR")} ₺ (Hedef: ${targetP.toLocaleString("tr-TR")} ₺) — ${cleanStore}`;
        const sent = await sendUserNtfy(db, workspace_id, ttl, msg, ["dart", "moneybag"], "target_hit", env, { productId: pid });
        if (sent) await markProductAlertSent(db, pid, "target_hit", String(targetP));
      }
    } else if (prevBest > 0 && effectivePrice <= prevBest * 0.95) {
      if (await canSendProductAlert(db, pid, "price_drop", String(Math.round(effectivePrice)), 24)) {
        const dropPct = Math.round(((prevBest - effectivePrice) / prevBest) * 100);
        const ttl = `📉 %${dropPct} Fiyat Düşüşü: ${prodLabel}`;
        const msg = `${prevBest.toLocaleString("tr-TR")} ₺ → ${effectivePrice.toLocaleString("tr-TR")} ₺ (${cleanStore})`;
        const sent = await sendUserNtfy(db, workspace_id, ttl, msg, ["chart_with_downwards_trend"], "price_drop", env, { productId: pid });
        if (sent) await markProductAlertSent(db, pid, "price_drop", String(Math.round(effectivePrice)));
      }
    }
  }
  return pid;
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });

    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    try {
      // --- PUBLIC ENDPOINTS (Health, Rates, Auth, Background Workers) ---
      if (method === "GET" && path === "/ping") {
        return json({ ok: true, app: "Hayye Market", version: VERSION, mode: "cloudflare-d1", domain: PUBLIC_ORIGIN });
      }
      if (method === "GET" && path === "/api/rates") return json(await fetchMarketRates(env.DB));
      // Faz 3 public uçlar: .ics takvim dosyası (F-2.4) ve iPhone Kestirme ekleme (F-1.20)
      const pub105 = await handlePublicV105Routes(request, env, path, method, json, async (uRow, targetUrl, folderId, note) => {
        const rates = await fetchMarketRates(env.DB);
        const l1 = !isWafHost(targetUrl) ? await scrapeLayer1(targetUrl).catch(() => null) : null;
        if (l1?.ok && l1.price_try > 0) {
          const pid = await upsertProduct(env.DB, {
            workspace_id: uRow.id, added_by: uRow.display_name, folder_id: folderId,
            title: l1.title, image_url: l1.image_url, primary_url: targetUrl,
            store_name: l1.store_name, seller_name: l1.store_name, price_try: l1.price_try,
            usd_rate: rates.usd_try, source: l1.source, sizes: l1.sizes, color_variants: l1.color_variants,
            in_stock: l1.in_stock ?? 1, stock_status: l1.stock_status || "in_stock", stock_note: l1.stock_note || "",
            personal_note: note,
          }, env);
          return { id: pid, title: l1.title, price_try: l1.price_try };
        }
        const host = new URL(targetUrl).hostname.replace(/^www\./, "");
        const targetWorker = isWafHost(targetUrl) ? "brave" : "pc";
        const pid = await upsertProduct(env.DB, {
          workspace_id: uRow.id, added_by: uRow.display_name, folder_id: folderId,
          title: `${host} — taranıyor...`, image_url: "", primary_url: targetUrl,
          store_name: host, seller_name: host, price_try: 0, usd_rate: rates.usd_try,
          source: "queued", scrape_status: targetWorker === "brave" ? "waiting_brave" : "waiting_pc",
          scrape_source: targetWorker, personal_note: note,
        }, env);
        await enqueueJob(env.DB, "refresh_product", targetWorker, { product_id: pid, folder_id: folderId, url: targetUrl, title: host, workspace_id: uRow.id });
        return { id: pid, queued: true };
      });
      if (pub105) return pub105;
      const pub110 = await handlePublicV110Routes(request, env, path, method);
      if (pub110) return pub110;
      if (method === "GET" && path === "/api/health-status") {
        const u = await getCurrentUser(request, env.DB);
        if (!u && !isWorkerAuthorized(request, env)) {
          return json({ error: "Oturum gerekli." }, 401);
        }
        return json(await getHealthStatus(env.DB));
      }

      if (method === "POST" && path === "/api/heartbeat") {
        if (!isWorkerAuthorized(request, env)) return json({ error: "Worker anahtarı geçersiz" }, 401);
        const b = await request.json().catch(() => ({}));
        const wid = String(b.worker_id || "pc").slice(0, 32);
        const now = new Date().toISOString();
        await env.DB
          .prepare("INSERT INTO worker_heartbeats (worker_id, last_seen, meta_json) VALUES (?1, ?2, ?3) ON CONFLICT(worker_id) DO UPDATE SET last_seen = excluded.last_seen, meta_json = excluded.meta_json")
          .bind(wid, now, JSON.stringify(b.meta || {}))
          .run();
        return json({ ok: true, ts: now });
      }

      // Auth status / login / register / logout
      if (method === "GET" && path === "/api/auth/status") {
        const cnt = await env.DB.prepare("SELECT COUNT(*) as c FROM users").first();
        const user = await getCurrentUser(request, env.DB);
        return json({ needs_setup: Number(cnt?.c || 0) === 0, user });
      }

      if (method === "POST" && path === "/api/auth/register") {
        const ip = request.headers.get("CF-Connecting-IP") || "local";
        const rl = await checkRateLimit(env.DB, `reg:${ip}`, 5, 60);
        if (!rl.allowed) {
          return json({ error: "Çok fazla kayıt denemesi. 1 dakika sonra tekrar dene." }, 429);
        }
        const b = await request.json();
        const username = String(b.username || "").trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
        const displayName = String(b.display_name || username).trim();
        const password = String(b.password || "");
        const inviteCode = String(b.invite_code || "").trim().toUpperCase();

        if (username.length < 3) return json({ error: "Kullanıcı adı en az 3 karakter olmalı." }, 400);
        if (password.length < 6) return json({ error: "Şifre en az 6 karakter olmalı." }, 400);

        const existingUser = await env.DB.prepare("SELECT id FROM users WHERE username = ?1").bind(username).first();
        if (existingUser) return json({ error: "Bu kullanıcı adı zaten alınmış." }, 409);

        const cnt = await env.DB.prepare("SELECT COUNT(*) as c FROM users").first();
        const isFirst = Number(cnt?.c || 0) === 0;
        let role = "user";
        let partnerWs = null;
        const now = new Date().toISOString();

        if (isFirst) {
          role = "admin";
        } else {
          if (!inviteCode) return json({ error: "Kayıt için davet kodu gerekli." }, 400);
          const inv = await env.DB.prepare("SELECT * FROM invite_codes WHERE upper(code) = ?1").bind(inviteCode).first();
          if (!inv || Number(inv.active ?? 1) === 0) return json({ error: "Geçersiz veya kapatılmış davet kodu." }, 403);
          if (inv.expires_at && String(inv.expires_at) < now) return json({ error: "Bu davet kodunun süresi dolmuş." }, 403);
          // Atomik kullanım artışı — yarış koşulu (race condition) engellenir
          const upd = await env.DB
            .prepare(
              "UPDATE invite_codes SET used_count = used_count + 1 WHERE code = ?1 AND active = 1 AND used_count < max_uses AND (expires_at IS NULL OR expires_at > ?2)"
            )
            .bind(inv.code, now)
            .run();
          if (Number(upd.meta?.changes || 0) !== 1) {
            return json({ error: "Bu davet kodunun kullanım limiti dolmuş." }, 403);
          }
          role = inv.role || "user";
          partnerWs = inv.partner_workspace_id ?? null;
        }

        const hash = await hashPassword(password);
        const res = await env.DB
          .prepare("INSERT INTO users (username, display_name, password_hash, role, partner_workspace_id, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)")
          .bind(username, displayName, hash, role, partnerWs, now)
          .run();
        const uid = res.meta?.last_row_id;

        const token = randomToken();
        const exp = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
        await env.DB.prepare("INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?1, ?2, ?3, ?4)").bind(token, uid, exp, now).run();
        return json({ token, user: { id: uid, username, display_name: displayName, role, partner_workspace_id: partnerWs } });
      }

      if (method === "POST" && path === "/api/auth/login") {
        const ip = request.headers.get("CF-Connecting-IP") || "local";
        if (await isLoginBlocked(env.DB, ip)) {
          return json({ error: "Çok fazla başarısız deneme. 10 dakika sonra tekrar dene." }, 429);
        }
        const b = await request.json();
        const username = String(b.username || "").trim().toLowerCase();
        const password = String(b.password || "");
        const u = await env.DB.prepare("SELECT * FROM users WHERE username = ?1").bind(username).first();
        if (!u || !(await verifyPassword(password, u.password_hash))) {
          await recordLoginFailure(env.DB, ip);
          return json({ error: "Kullanıcı adı veya şifre hatalı." }, 401);
        }
        await clearLoginFailures(env.DB, ip);
        const token = randomToken();
        const now = new Date().toISOString();
        const exp = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
        await env.DB.prepare("INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?1, ?2, ?3, ?4)").bind(token, u.id, exp, now).run();
        return json({
          token,
          user: { id: u.id, username: u.username, display_name: u.display_name, role: u.role, partner_workspace_id: u.partner_workspace_id ?? null },
        });
      }

      if (method === "POST" && path === "/api/auth/logout") {
        const auth = request.headers.get("Authorization") || "";
        const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
        if (token) await env.DB.prepare("DELETE FROM sessions WHERE token = ?1").bind(token).run();
        return json({ ok: true });
      }

      // Background Worker Job Queue (PC Rust + Brave Extension — X-Worker-Key korumalı)
      if (method === "GET" && path === "/api/jobs/next") {
        if (!isWorkerAuthorized(request, env)) return json({ error: "Worker anahtarı geçersiz" }, 401);
        const worker = (url.searchParams.get("worker") || "pc").toLowerCase();
        const cutoff = new Date(Date.now() - 60_000).toISOString();
        await env.DB.prepare("UPDATE scrape_jobs SET status = 'failed', error = 'Zaman aşımı' WHERE status = 'running' AND updated_at < ?1").bind(cutoff).run();
        const job = await env.DB
          .prepare("SELECT id, kind, target, payload_json FROM scrape_jobs WHERE status = 'pending' AND (target = ?1 OR target = 'any') ORDER BY id ASC LIMIT 1")
          .bind(worker).first();
        if (!job) return json({ job: null });
        await env.DB.prepare("UPDATE scrape_jobs SET status = 'running', updated_at = ?1 WHERE id = ?2").bind(new Date().toISOString(), job.id).run();
        let payload = {};
        try { payload = JSON.parse(job.payload_json || "{}"); } catch {}
        return json({ job: { id: job.id, kind: job.kind, target: job.target, payload } });
      }

      const jobCompleteMatch = path.match(/^\/api\/jobs\/(\d+)\/complete$/);
      if (method === "POST" && jobCompleteMatch) {
        if (!isWorkerAuthorized(request, env)) return json({ error: "Worker anahtarı geçersiz" }, 401);
        const jid = Number(jobCompleteMatch[1]);
        const b = await request.json().catch(() => ({}));
        const now = new Date().toISOString();

        if (b.escalate_to_brave) {
          await env.DB.prepare("UPDATE scrape_jobs SET target = 'brave', status = 'pending', error = ?1, updated_at = ?2 WHERE id = ?3")
            .bind(String(b.error || "WAF — Brave'e aktarıldı"), now, jid).run();
          if (b.product_id) {
            await env.DB.prepare("UPDATE products SET last_scrape_status = 'waiting_brave', last_scrape_at = ?1 WHERE id = ?2")
              .bind(now, Number(b.product_id)).run();
          }
          return json({ ok: true, escalated: "brave" });
        }

        // Brave kargo sorgu sonucu
        if (b.ok && b.result?.cargo_status) {
          const jRow = await env.DB.prepare("SELECT payload_json FROM scrape_jobs WHERE id = ?1").bind(jid).first();
          let pld = {};
          try { pld = JSON.parse(jRow?.payload_json || "{}"); } catch {}
          if (pld.cargo_id) {
            const st = String(b.result.cargo_status).slice(0, 40);
            const det = String(b.result.cargo_detail || "Brave canlı kargo sorgusu").slice(0, 220);
            const deliv = st === "Teslim Edildi" ? 1 : 0;
            await env.DB.prepare("UPDATE cargo_trackings SET last_status = ?1, last_detail = ?2, delivered = ?3, updated_at = ?4 WHERE id = ?5")
              .bind(st, det, deliv, now, Number(pld.cargo_id))
              .run();
          }
          await env.DB.prepare("UPDATE scrape_jobs SET status = 'done', result_json = ?1, updated_at = ?2 WHERE id = ?3")
            .bind(JSON.stringify(b.result), now, jid).run();
          return json({ ok: true });
        }

        const status = b.ok ? "done" : "failed";
        await env.DB.prepare("UPDATE scrape_jobs SET status = ?1, result_json = ?2, error = ?3, updated_at = ?4 WHERE id = ?5")
          .bind(status, JSON.stringify(b.result || {}), String(b.error || ""), now, jid).run();

        const jobRow = await env.DB.prepare("SELECT kind, payload_json FROM scrape_jobs WHERE id = ?1").bind(jid).first();
        let jobPayload = {};
        try { jobPayload = JSON.parse(jobRow?.payload_json || "{}"); } catch {}

        if (b.ok && b.result) {
          const rates = await fetchMarketRates(env.DB);
          const wsId = Number(jobPayload.workspace_id || 1);
          if (jobRow?.kind === "scrape_offer_url" && jobPayload.product_id) {
            const r = b.result;
            const pid = Number(jobPayload.product_id);
            if (Number(r.price_try || 0) > 0) {
              await insertOffer(env.DB, pid, r.store_name || "Mağaza", r.seller_name || r.store_name || "Mağaza", Number(r.price_try), jobPayload.url || r.url || "", now, {
                in_stock: r.in_stock ?? 1,
                stock_status: r.stock_status || (r.in_stock === false || r.in_stock === 0 ? "out_of_stock" : "in_stock"),
                stock_note: r.stock_note || "",
              });
            }
          } else if (jobRow?.kind === "scrape_url" || jobRow?.kind === "refresh_product") {
            const r = b.result;
            if (r.price_try > 0 || r.title) {
              const pid = await upsertProduct(env.DB, {
                workspace_id: wsId,
                added_by: jobPayload.added_by || "Metehan",
                folder_id: jobPayload.folder_id || 1,
                title: r.title || jobPayload.title || "",
                image_url: r.image_url || "",
                primary_url: jobPayload.url || r.url || "",
                store_name: r.store_name || "Mağaza",
                seller_name: r.seller_name || r.store_name || "Mağaza",
                price_try: Number(r.price_try || 0),
                usd_rate: rates.usd_try,
                source: r.source || "worker_job",
                sizes: r.sizes || [],
                scrape_status: r.price_try > 0 ? "ok" : "no_price",
                scrape_source: r.source || "brave",
                in_stock: r.in_stock ?? 1,
                stock_status: r.stock_status || (r.in_stock === false || r.in_stock === 0 ? "out_of_stock" : "in_stock"),
                stock_note: r.stock_note || "",
              }, env);
              if (Array.isArray(r.offers) && pid) {
                for (const ofr of r.offers.slice(0, 12)) {
                  if (Number(ofr.price_try) > 0) {
                    await insertOffer(env.DB, pid, ofr.store_name, ofr.seller_name || ofr.store_name, Number(ofr.price_try), ofr.url || jobPayload.url || "", now, ofr);
                  }
                }
              }
            }
          } else if (jobRow?.kind === "cross_store" && jobPayload.product_id && Array.isArray(b.result.offers)) {
            const pid = Number(jobPayload.product_id);
            const prodRow = await env.DB.prepare("SELECT title, model_code FROM products WHERE id = ?1").bind(pid).first();
            const existingMinRow = await env.DB.prepare("SELECT MIN(price_try) as m FROM offers WHERE product_id = ?1 AND price_try > 0").bind(pid).first();
            const refPrice = Number(existingMinRow?.m || 0);
            const pTokens = String(prodRow?.title || "")
              .toLocaleLowerCase("tr-TR")
              .split(/[^a-zçğıöşü0-9]+/i)
              .filter((w) => w.length >= 3);
            const cheapestByStore = new Map();
            for (const ofr of b.result.offers) {
              const pr = Number(ofr.price_try || 0);
              if (pr <= 0) continue;
              // Hem 2.2x fahiş üst sınırı hem 0.45x alakasız ucuz aksesuar/ip alt sınırı uygula!
              if (refPrice > 0 && (pr > refPrice * 2.2 || pr < refPrice * 0.45)) continue;
              // Teklif URL/başlığında ürünle en az 2 anlamlı kelime eşleşmesi zorunlu
              const hay = `${ofr.title || ""} ${ofr.url || ""}`.toLocaleLowerCase("tr-TR");
              if (pTokens.length >= 2) {
                const hits = pTokens.filter((tk) => hay.includes(tk)).length;
                if (hits < 2) continue;
              }
              const cleanName = cleanStoreName(ofr.store_name, ofr.url || "");
              const key = cleanName.toLowerCase();
              const prev = cheapestByStore.get(key);
              if (!prev || pr < Number(prev.price_try)) cheapestByStore.set(key, { ...ofr, store_name: cleanName });
            }
            for (const [key, ofr] of cheapestByStore.entries()) {
              const pr = Number(ofr.price_try);
              const curStoreRow = await env.DB.prepare("SELECT MIN(price_try) as m FROM offers WHERE product_id = ?1 AND lower(ltrim(store_name, '/')) = ?2").bind(pid, key).first();
              const curStorePrice = Number(curStoreRow?.m || 0);
              if (curStorePrice > 0 && pr >= curStorePrice) continue;
              await insertOffer(env.DB, pid, ofr.store_name, ofr.seller_name || ofr.store_name, pr, ofr.url || "", now);
            }
          } else if (jobRow?.kind === "find_stores_pc" && jobPayload.product_id) {
            // Z7: find_stores_pc tekliflerini iş tamamlandığı anda D1'e kaydet (istemci modalı kapatsa bile kaybolmasın!)
            const pid = Number(jobPayload.product_id);
            const refP = Number(jobPayload.ref_price || 0);
            const cat = String(jobPayload.category || "fashion");
            const srcTitle = String(jobPayload.title || "");
            let added = 0;
            const candidates = [];
            for (const ofr of b.result.offers || []) {
              const pr = Number(ofr.price_try || 0);
              if (pr > 0 && ofr.url) {
                if (isStrictProductMatch(srcTitle, refP, ofr.title || ofr.store_name || "", ofr.url, pr, cat)) {
                  await insertOffer(env.DB, pid, ofr.store_name || "Mağaza", ofr.seller_name || ofr.store_name || "Mağaza", pr, ofr.url, now, { ...ofr, match_score: 90 });
                  added++;
                } else {
                  candidates.push({ store_name: ofr.store_name || "Mağaza", title: ofr.title || ofr.store_name || "Benzer ilan", price_try: pr, url: ofr.url });
                }
              }
            }
            for (const c of b.result.candidates || []) {
              if (c.url) candidates.push(c);
            }
            await env.DB.prepare("UPDATE scrape_jobs SET result_json = ?1 WHERE id = ?2")
              .bind(JSON.stringify({ ...b.result, saved_added: added, filtered_candidates: candidates.slice(0, 6) }), jid)
              .run()
              .catch(() => {});
          } else if (jobRow?.kind === "sniper_scan" && Array.isArray(b.result.listings)) {
            const maxP = Number(jobPayload.max_price_try || 0);
            const hits = b.result.listings.filter((l) => Number(l.price_try) > 0 && (!maxP || Number(l.price_try) <= maxP));
            if (hits.length > 0) {
              const top = hits[0];
              await sendAlerts(env.DB, wsId, `🎯 2. El Sniper Yakaladı: ${jobPayload.query}`, `${top.title} — ${Number(top.price_try).toLocaleString("tr-TR")} ₺ (${top.platform || "2. El"})`, top.url || "");
            }
            if (jobPayload.watch_id) {
              await env.DB.prepare("UPDATE sniper_watches SET last_checked = ?1 WHERE id = ?2").bind(now, Number(jobPayload.watch_id)).run();
            }
          }
        } else if (!b.ok && jobPayload.product_id) {
          await env.DB.prepare("UPDATE products SET last_scrape_status = ?1, last_scrape_at = ?2 WHERE id = ?3")
            .bind(String(b.error || "failed").slice(0, 60), now, Number(jobPayload.product_id)).run();
        }
        return json({ ok: true });
      }

      // Brave Extension / PC Sync Push (defaults to admin workspace 1 if no bearer token)
      if (method === "POST" && path === "/api/sync/push") {
        if (!isWorkerAuthorized(request, env)) return json({ error: "Worker anahtarı geçersiz" }, 401);
        const user = await getCurrentUser(request, env.DB);
        const wsId = user?.id || 1;
        const addedBy = user?.display_name || "Metehan";
        const b = await request.json();
        const rates = await fetchMarketRates(env.DB);
        let synced = 0;
        if (Array.isArray(b.products)) {
          for (const p of b.products) {
            const pid = await upsertProduct(env.DB, {
              workspace_id: wsId,
              added_by: addedBy,
              folder_id: p.folder_id || 1,
              title: p.title,
              image_url: p.image_url || "",
              primary_url: p.primary_url || p.url || "",
              store_name: p.store_name || "Brave",
              seller_name: p.seller_name || p.store_name || "Brave",
              price_try: Number(p.price_try || 0),
              usd_rate: rates.usd_try,
              source: p.source || "brave_sync",
              sizes: p.sizes || [],
              scrape_status: "ok",
              scrape_source: p.source || "brave_sync",
            });
            if (p.custom_css_selector && pid) {
              await env.DB.prepare("UPDATE products SET custom_css_selector = ?1 WHERE id = ?2").bind(p.custom_css_selector, pid).run();
            }
            synced++;
          }
        }
        return json({ ok: true, synced });
      }

      // PC Rust worker'dan toplu Sahne etkinliği aktarımı (4 saatte bir tek istek — X-Worker-Key korumalı)
      if (method === "POST" && path === "/api/events/bulk") {
        if (!isWorkerAuthorized(request, env)) return json({ error: "Worker anahtarı geçersiz" }, 401);
        const b = await request.json();
        const evs = Array.isArray(b.events) ? b.events : [];
        const now = new Date().toISOString();
        let saved = 0;
        for (const e of evs.slice(0, 150)) {
          if (!e?.id || !e?.title) continue;
          if (/tükendi|tukendi|satış dışı|satis disi|sold[\s-]?out|iptal/i.test(`${e.title} ${e.price_label || ""}`)) continue;
          await env.DB.prepare(
            `INSERT OR REPLACE INTO webview_events (id, title, category, city, venue, date_label, price_label, image_url, url, source, updated_at)
             VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11)`
          )
            .bind(
              String(e.id).slice(0, 64),
              String(e.title).slice(0, 140),
              String(e.category || "konser"),
              String(e.city || "İstanbul"),
              String(e.venue || "İstanbul"),
              String(e.date_label || "Yakında"),
              String(e.price_label || "Bilet Al"),
              String(e.image_url || ""),
              String(e.url || ""),
              String(e.source || "Bubilet"),
              now
            )
            .run();
          saved++;
        }
        // Yeni taramada artık çıkmayan 24 saatten eski otomatik (cld-*) etkinlikleri temizle (usr-* korunur)
        if (saved >= 10) {
          const staleCut = new Date(Date.now() - 24 * 3600_000).toISOString();
          await env.DB.prepare("DELETE FROM webview_events WHERE id LIKE 'cld-%' AND updated_at < ?1").bind(staleCut).run();
        }
        return json({ ok: true, saved });
      }

      // Public Surprise List endpoint (/api/public/list/:code) & Telegram Bot Webhook
      const pubRes = await handlePublicExtras(request, env, path, method, json);
      if (pubRes) return pubRes;
      const pubV8 = await handlePublicV8Routes(request, env, path, method, json);
      if (pubV8) return pubV8;

      // --- PROTECTED API ROUTES (Require login once users exist) ---
      if (path.startsWith("/api/")) {
        const userCountRow = await env.DB.prepare("SELECT COUNT(*) as c FROM users").first();
        const authEnforced = Number(userCountRow?.c || 0) > 0;
        const user = await getCurrentUser(request, env.DB);
        if (authEnforced && !user) {
          return json({ error: "Giriş gerekli", auth_required: true }, 401);
        }
        const activeUser = user || { id: 1, username: "metehan", display_name: "Metehan", role: "admin", partner_workspace_id: null };
        const visibleWs = await getVisibleWorkspaces(env.DB, activeUser);

        // v6.0.0, v8.0 & v9.0 (Piyasa) Routes
        const v6Res = await handleV6Routes(request, env, path, method, activeUser, json);
        if (v6Res) return v6Res;
        const v8Res = await handleV8Routes(request, env, path, method, activeUser, json);
        if (v8Res) return v8Res;
        if (path.startsWith("/api/boutiques")) {
          const bRes = await handleBoutiquesRoute(request, env, path, method, activeUser, json);
          if (bRes) return bRes;
        }
        const v105Res = await handleAuthedV105Routes(request, env, path, method, activeUser, visibleWs, json);
        if (v105Res) return v105Res;
        const v108Res = await handleAuthedV108Routes(request, env, path, method, activeUser, visibleWs, json);
        if (v108Res) return v108Res;
        const v109Res = await handleAuthedV109Routes(request, env, path, method, activeUser, visibleWs, json, {
          trackUrlFn: async (uRow, targetUrl, folderId, note) => {
            const rates = await fetchMarketRates(env.DB);
            const l1 = !isWafHost(targetUrl) ? await scrapeLayer1(targetUrl).catch(() => null) : null;
            if (l1?.ok && l1.price_try > 0) {
              const pid = await upsertProduct(env.DB, {
                workspace_id: uRow.id, added_by: uRow.display_name, folder_id: folderId,
                title: l1.title, image_url: l1.image_url, primary_url: targetUrl,
                store_name: l1.store_name, seller_name: l1.store_name, price_try: l1.price_try,
                usd_rate: rates.usd_try, source: l1.source, sizes: l1.sizes, color_variants: l1.color_variants,
                in_stock: l1.in_stock ?? 1, stock_status: l1.stock_status || "in_stock", stock_note: l1.stock_note || "",
                personal_note: note,
              }, env);
              return { id: pid, title: l1.title, price_try: l1.price_try };
            }
            return { queued: false };
          },
          sendUserNtfyFn: sendUserNtfy,
        });
        if (v109Res) return v109Res;
        const v110Res = await handleAuthedV110Routes(request, env, path, method, activeUser, visibleWs, json);
        if (v110Res) return v110Res;

        // F-8.7 & F-9.3 + Z11: Tam Yerel JSON Yedek Dışa Aktarımı (gizli hediye bilgisi sızmaz, partner ürünleri ayrılır)
        if (method === "GET" && path === "/api/backup/export") {
          const ph = visibleWs.map((_, i) => `?${i + 1}`).join(",");
          const [prods, subs, budgets, alerts, custBoutiques] = await Promise.all([
            env.DB.prepare(`SELECT * FROM products WHERE workspace_id IN (${ph}) ORDER BY id DESC`).bind(...visibleWs).all(),
            env.DB.prepare("SELECT * FROM subscriptions WHERE user_id = ?1").bind(activeUser.id).all(),
            env.DB.prepare(`SELECT * FROM shared_budgets WHERE workspace_id IN (${ph})`).bind(...visibleWs).all(),
            env.DB.prepare("SELECT * FROM rate_alerts WHERE user_id = ?1").bind(activeUser.id).all(),
            env.DB.prepare("SELECT * FROM boutiques WHERE user_id = ?1").bind(activeUser.id).all(),
          ]);
          const allProds = (prods.results || []).map((p) =>
            Number(p.workspace_id) === Number(activeUser.id) ? { ...p, gift_reserved_by: null } : p
          );
          const ownProducts = allProds.filter((p) => Number(p.workspace_id) === Number(activeUser.id));
          const partnerProducts = allProds.filter((p) => Number(p.workspace_id) !== Number(activeUser.id));
          return json({
            exported_at: new Date().toISOString(),
            version: VERSION,
            user: activeUser.username,
            products: ownProducts,
            partner_products: partnerProducts,
            subscriptions: subs.results || [],
            budgets: budgets.results || [],
            rate_alerts: alerts.results || [],
            custom_boutiques: custBoutiques.results || [],
          });
        }
        // Y4 + Z7: Asenkron mağaza arama / PC iş durumu sorgusu (GET /api/jobs/:id — sahiplik kontrolü)
        if (method === "GET" && path.startsWith("/api/jobs/")) {
          const jid = Number(path.split("/").pop());
          if (!jid) return json({ error: "Geçersiz job id" }, 400);
          const row = await env.DB.prepare("SELECT id, kind, status, payload_json, result_json, error FROM scrape_jobs WHERE id = ?1").bind(jid).first();
          if (!row) return json({ error: "İş bulunamadı" }, 404);
          let result = null;
          let payload = {};
          try { result = row.result_json ? JSON.parse(row.result_json) : null; } catch {}
          try { payload = row.payload_json ? JSON.parse(row.payload_json) : {}; } catch {}
          const ownerWs = Number(payload.workspace_id || 1);
          if (!visibleWs.includes(ownerWs)) return json({ error: "İş bulunamadı" }, 404);
          const added = Number(result?.saved_added || 0);
          const candidates = Array.isArray(result?.filtered_candidates)
            ? result.filtered_candidates
            : Array.isArray(result?.candidates)
            ? result.candidates
            : [];
          return json({ ok: true, id: row.id, status: row.status, added, candidates: candidates.slice(0, 6), error: row.error || "" });
        }
        const mktRes = await handleMarketRoutes(request, env, path, method, activeUser, json);
        if (mktRes) return mktRes;

        // Admin Invite Codes & Users management
        if (path === "/api/auth/invites" && method === "GET") {
          if (activeUser.role !== "admin") return json({ error: "Yetkisiz" }, 403);
          const [invRes, usrRes] = await Promise.all([
            env.DB.prepare("SELECT * FROM invite_codes ORDER BY created_at DESC").all(),
            env.DB.prepare("SELECT id, username, display_name, role, partner_workspace_id, created_at FROM users ORDER BY id ASC").all(),
          ]);
          return json({ invites: invRes.results || [], users: usrRes.results || [] });
        }

        if (path === "/api/auth/invites" && method === "POST") {
          if (activeUser.role !== "admin") return json({ error: "Yetkisiz" }, 403);
          const b = await request.json();
          const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
          const randBytes = new Uint8Array(10);
          crypto.getRandomValues(randBytes);
          const randCode = Array.from(randBytes, (x) => alphabet[x % alphabet.length]).join("");
          const code = String(b.code || `HAYYE-${randCode}`).trim().toUpperCase();
          const role = b.role === "partner" ? "partner" : "user";
          const partnerWs = role === "partner" ? activeUser.id : null;
          const maxUses = Math.max(1, Number(b.max_uses || 10));
          const expDays = Number(b.expires_in_days || 0);
          const expiresAt = expDays > 0 ? new Date(Date.now() + expDays * 86400_000).toISOString() : null;
          await env.DB
            .prepare("INSERT INTO invite_codes (code, role, partner_workspace_id, max_uses, used_count, note, active, expires_at, created_at) VALUES (?1, ?2, ?3, ?4, 0, ?5, 1, ?6, ?7)")
            .bind(code, role, partnerWs, maxUses, String(b.note || ""), expiresAt, new Date().toISOString())
            .run();
          return json({ code, role, max_uses: maxUses, expires_at: expiresAt });
        }

        const invPatch = path.match(/^\/api\/auth\/invites\/([^/]+)\/close$/);
        if (method === "POST" && invPatch) {
          if (activeUser.role !== "admin") return json({ error: "Yetkisiz" }, 403);
          await env.DB.prepare("UPDATE invite_codes SET active = 0 WHERE code = ?1").bind(decodeURIComponent(invPatch[1])).run();
          return json({ ok: true });
        }

        const invDel = path.match(/^\/api\/auth\/invites\/([^/]+)$/);
        if (method === "DELETE" && invDel) {
          if (activeUser.role !== "admin") return json({ error: "Yetkisiz" }, 403);
          await env.DB.prepare("DELETE FROM invite_codes WHERE code = ?1").bind(decodeURIComponent(invDel[1])).run();
          return json({ ok: true });
        }

        if (method === "GET" && path === "/api/folders") return json(await listFolders(env.DB, activeUser));
        if (method === "POST" && path === "/api/folders") {
          const body = await request.json();
          const name = String(body.name || "").trim();
          if (!name) return json({ error: "Klasör adı boş olamaz" }, 400);
          const res = await env.DB.prepare("INSERT INTO folders (name, workspace_id) VALUES (?1, ?2)").bind(name, activeUser.id).run();
          return json({ id: res.meta?.last_row_id });
        }

        if (method === "GET" && path === "/api/products") {
          return json(await listProducts(env.DB, activeUser));
        }

        if (method === "GET" && path === "/api/search") {
          const q = (url.searchParams.get("q") || "").trim();
          if (q.length < 2) return json([]);
          const health = await getHealthStatus(env.DB);
          if (health.pc_online) {
            const jid = await enqueueJob(env.DB, "search", "pc", { query: q });
            const waited = await waitForJob(env.DB, jid, 8500);
            if (waited.status === "done" && Array.isArray(waited.result?.items)) return json(waited.result.items);
          }
          return json([]);
        }

        if (method === "POST" && path === "/api/track-candidate") {
          const b = await request.json();
          const rates = await fetchMarketRates(env.DB);
          const pid = await upsertProduct(env.DB, {
            workspace_id: activeUser.id,
            added_by: activeUser.display_name,
            folder_id: b.folderId || b.folder_id || 1,
            title: b.title || "Takip Edilen Ürün",
            image_url: b.imageUrl || b.image_url || "",
            primary_url: b.url || "",
            store_name: b.storeName || b.store_name || "Mağaza",
            seller_name: b.storeName || b.store_name || "Mağaza",
            price_try: Number(b.priceTry ?? b.price_try ?? 0),
            usd_rate: rates.usd_try,
            source: b.source || "akakce",
            scrape_status: "ok",
            scrape_source: b.source || "search",
          });
          const mc = extractModelCode(b.title || "");
          if (mc && pid) {
            await enqueueJob(env.DB, "cross_store", "pc", { product_id: pid, model_code: mc, title: b.title || "", workspace_id: activeUser.id });
          }
          return json({ id: pid });
        }

        if (method === "POST" && path === "/api/track-url") {
          const b = await request.json();
          const targetUrl = String(b.url || "").trim();
          if (!targetUrl.startsWith("http")) return json({ error: "Geçerli http/https linki gir." }, 400);
          const folderId = Number(b.folderId || b.folder_id || 1);
          const personalNote = String(b.personal_note || b.personalNote || "").trim().slice(0, 200);
          const rates = await fetchMarketRates(env.DB);
          const host = new URL(targetUrl).hostname.replace(/^www\./, "");

          if (!isWafHost(targetUrl)) {
            const l1 = await scrapeLayer1(targetUrl);
            if (l1.ok && l1.price_try > 0) {
              const pid = await upsertProduct(env.DB, {
                workspace_id: activeUser.id,
                added_by: activeUser.display_name,
                folder_id: folderId,
                title: l1.title, image_url: l1.image_url, primary_url: targetUrl,
                store_name: l1.store_name, seller_name: l1.store_name,
                price_try: l1.price_try, usd_rate: rates.usd_try, source: l1.source,
                sizes: l1.sizes, color_variants: l1.color_variants, scrape_status: "ok", scrape_source: l1.source,
                in_stock: l1.in_stock ?? 1, stock_status: l1.stock_status || "in_stock", stock_note: l1.stock_note || "",
                personal_note: personalNote,
              }, env);
              const mc = extractModelCode(l1.title);
              if (mc && pid) await enqueueJob(env.DB, "cross_store", "pc", { product_id: pid, model_code: mc, title: l1.title, workspace_id: activeUser.id });
              // Teknoloji & Kozmetik'te ekler eklemez kategori mağazalarında otomatik ara
              const cat = detectProductCategory(l1.title, targetUrl, "");
              if (pid && (cat === "tech" || cat === "cosmetics")) {
                const found = await searchCategoryStores({
                  title: l1.title, refPrice: l1.price_try, primaryUrl: targetUrl, folderName: "",
                  scrapeLayer1Fn: scrapeLayer1, isWafHostFn: isWafHost,
                }).catch(() => null);
                if (found?.matchedOffers?.length) {
                  const nowIso = new Date().toISOString();
                  for (const ofr of found.matchedOffers) {
                    await insertOffer(env.DB, pid, ofr.store_name, ofr.store_name, ofr.price_try, ofr.url, nowIso, ofr);
                  }
                }
              }
              return json({ id: pid, mode: l1.source });
            }
          }

          const targetWorker = isWafHost(targetUrl) ? "brave" : "pc";
          const pid = await upsertProduct(env.DB, {
            workspace_id: activeUser.id,
            added_by: activeUser.display_name,
            folder_id: folderId,
            title: `${host} — taranıyor...`, image_url: "", primary_url: targetUrl,
            store_name: host, seller_name: host, price_try: 0, usd_rate: rates.usd_try,
            source: "queued",
            scrape_status: targetWorker === "brave" ? "waiting_brave" : "waiting_pc",
            scrape_source: targetWorker,
            personal_note: personalNote,
          }, env);
          const jid = await enqueueJob(env.DB, "scrape_url", targetWorker, {
            product_id: pid, folder_id: folderId, url: targetUrl, workspace_id: activeUser.id, added_by: activeUser.display_name,
          });
          await waitForJob(env.DB, jid, 5500);
          return json({ id: pid, queued_for: targetWorker });
        }

        if (method === "POST" && path === "/api/products/freeze-snapshots") {
          const products = await listProducts(env.DB, activeUser);
          const now = new Date().toISOString();
          let count = 0;
          for (const p of products) {
            if (p.best_new_try > 0 && p.workspace_id === activeUser.id) {
              await env.DB.prepare("UPDATE products SET snapshot_price_try = ?1, snapshot_at = ?2 WHERE id = ?3").bind(p.best_new_try, now, p.id).run();
              count++;
            }
          }
          return json({ count });
        }

        const prodMatch = path.match(/^\/api\/products\/(\d+)(?:\/([a-z-]+))?$/);
        if (prodMatch) {
          const pid = Number(prodMatch[1]);
          const action = prodMatch[2] || "";
          const pRow = await env.DB.prepare("SELECT id, workspace_id, folder_id, primary_url, title FROM products WHERE id = ?1").bind(pid).first();
          if (!pRow || !visibleWs.includes(Number(pRow.workspace_id || 1))) {
            return json({ error: "Ürün bulunamadı veya yetkin yok." }, 404);
          }

          if (method === "DELETE" && !action) {
            await env.DB.prepare("DELETE FROM products WHERE id = ?1").bind(pid).run();
            return json({ ok: true });
          }

          if (method === "POST" && action === "refresh") {
            const rates = await fetchMarketRates(env.DB);
            if (!isWafHost(pRow.primary_url)) {
              const l1 = await scrapeLayer1(pRow.primary_url);
              if (l1.ok && l1.price_try > 0) {
                await upsertProduct(env.DB, {
                  workspace_id: Number(pRow.workspace_id || 1),
                  folder_id: pRow.folder_id, title: l1.title || pRow.title, image_url: l1.image_url,
                  primary_url: pRow.primary_url, store_name: l1.store_name, seller_name: l1.store_name,
                  price_try: l1.price_try, usd_rate: rates.usd_try, source: l1.source,
                  sizes: l1.sizes, color_variants: l1.color_variants, scrape_status: "ok", scrape_source: l1.source,
                  in_stock: l1.in_stock ?? 1, stock_status: l1.stock_status || "in_stock", stock_note: l1.stock_note || "",
                });
                return json({ message: `Güncellendi: ${l1.price_try.toLocaleString("tr-TR")} ₺` });
              }
            }
            const targetWorker = isWafHost(pRow.primary_url) ? "brave" : "pc";
            const jid = await enqueueJob(env.DB, "refresh_product", targetWorker, {
              product_id: pid, folder_id: pRow.folder_id, url: pRow.primary_url, title: pRow.title, workspace_id: Number(pRow.workspace_id || 1),
            });
            const waited = await waitForJob(env.DB, jid, 7000);
            if (waited.status === "done" && waited.result?.price_try > 0) {
              return json({ message: `Güncellendi (${targetWorker}): ${Number(waited.result.price_try).toLocaleString("tr-TR")} ₺` });
            }
            return json({ message: `${targetWorker === "brave" ? "Brave eklentisi" : "PC motoru"} kuyruğuna alındı.` });
          }

          if (method === "POST" && action === "target-price") {
            const b = await request.json();
            await env.DB.prepare("UPDATE products SET target_price_try = ?1 WHERE id = ?2").bind(b.targetPriceTry ?? null, pid).run();
            return json({ ok: true });
          }
          if (method === "POST" && action === "tracked-sizes") {
            const b = await request.json();
            await env.DB.prepare("UPDATE products SET tracked_sizes = ?1 WHERE id = ?2").bind(String(b.trackedSizes || ""), pid).run();
            return json({ ok: true });
          }
          if (method === "POST" && action === "vote") {
            const b = await request.json();
            // Güvenlik (G4): Oy sütunu gövdedeki b.who'dan değil, oturumdaki kullanıcıdan türetilir
            const col = activeUser.role === "partner" ? "vote_ilayda" : "vote_metehan";
            const v = ["buy", "wait", "pass"].includes(String(b.vote || "").toLowerCase()) ? String(b.vote).toLowerCase() : "";
            await env.DB.prepare(`UPDATE products SET ${col} = ?1 WHERE id = ?2`).bind(v, pid).run();
            if (b.note !== undefined && b.note !== null) {
              await env.DB.prepare("UPDATE products SET shared_note = ?1 WHERE id = ?2").bind(String(b.note).trim(), pid).run();
            }
            return json({ ok: true });
          }
          if (method === "POST" && action === "vault") {
            const u = await request.json();
            await env.DB.prepare(`UPDATE products SET is_secret_gift=?1, cargo_company=?2, cargo_tracking_no=?3, warranty_months=?4, receipt_note=?5, batch_code=?6, pao_months=?7, foreign_eur_price=?8 WHERE id=?9`)
              .bind(u.is_secret_gift ? 1 : 0, u.cargo_company || "", u.cargo_tracking_no || "", Number(u.warranty_months ?? 24), u.receipt_note || "", u.batch_code || "", Number(u.pao_months ?? 24), u.foreign_eur_price ?? null, pid).run();
            return json({ ok: true });
          }
          if (method === "POST" && action === "wear") {
            const b = await request.json();
            const cur = await env.DB.prepare("SELECT wear_count FROM products WHERE id = ?1").bind(pid).first();
            const next = Math.max(0, Number(cur?.wear_count || 0) + Number(b.delta || 1));
            await env.DB.prepare("UPDATE products SET wear_count = ?1 WHERE id = ?2").bind(next, pid).run();
            return json({ wear_count: next });
          }
          if (method === "POST" && action === "purchase") {
            const b = await request.json();
            if (b.priceTry != null) {
              await env.DB.prepare("UPDATE products SET purchased_price_try = ?1, purchased_at = ?2 WHERE id = ?3").bind(Number(b.priceTry), new Date().toISOString(), pid).run();
            } else {
              await env.DB.prepare("UPDATE products SET purchased_price_try = NULL, purchased_at = NULL WHERE id = ?1").bind(pid).run();
            }
            return json({ ok: true });
          }
          if (method === "POST" && action === "move") {
            const b = await request.json();
            const targetFolderId = Number(b.folderId || 1);
            const fRow = await env.DB.prepare("SELECT workspace_id FROM folders WHERE id = ?1").bind(targetFolderId).first();
            if (!fRow || !visibleWs.includes(Number(fRow.workspace_id || 1))) {
              return json({ error: "Hedef klasöre taşıma yetkin yok." }, 403);
            }
            await env.DB.prepare("UPDATE products SET folder_id = ?1 WHERE id = ?2").bind(targetFolderId, pid).run();
            return json({ ok: true });
          }
          // v10.1.1: Kategori Bazlı Diğer Mağazalarda Ara (Worker OCC + PC Ev-IP Akakçe/HB/Marka + Aday Seçici)
          if (method === "POST" && action === "find-stores") {
            const minO = await env.DB.prepare("SELECT MIN(price_try) as m FROM offers WHERE product_id = ?1 AND price_try > 0").bind(pid).first();
            const fRow = await env.DB.prepare("SELECT name FROM folders WHERE id = ?1").bind(pRow.folder_id || 1).first();
            const refPrice = Number(minO?.m || 0);
            const cat = detectProductCategory(pRow.title, pRow.primary_url || "", fRow?.name || "");

            // 1. PC Ev-IP motoruna bloksuz arama işi at (Akakçe + Hepsiburada + Marka Sitesi) + Worker OCC paralel
            const [pcJobId, workerFound] = await Promise.all([
              enqueueJob(env.DB, "find_stores_pc", "pc", {
                product_id: pid,
                title: pRow.title,
                category: cat,
                ref_price: refPrice,
                primary_url: pRow.primary_url || "",
                workspace_id: pRow.workspace_id,
              }),
              searchCategoryStores({
                title: pRow.title,
                refPrice,
                primaryUrl: pRow.primary_url || "",
                folderName: fRow?.name || "",
                scrapeLayer1Fn: scrapeLayer1,
                isWafHostFn: isWafHost,
              }).catch(() => ({ category: cat, matchedOffers: [], wafUrls: [] })),
            ]);

            const nowIso = new Date().toISOString();
            let added = 0;
            for (const ofr of workerFound.matchedOffers || []) {
              await insertOffer(env.DB, pid, ofr.store_name, ofr.store_name, ofr.price_try, ofr.url, nowIso, ofr);
              added++;
            }

            // Y4: PC Ev-IP sonucunu kısa (3.5 sn) bekle; bitmediyse job_id dön ki arayüz 2 sn'de bir sorsun (sonuç asla kaybolmasın!)
            const waited = pcJobId ? await waitForJob(env.DB, pcJobId, 3500) : null;
            const candidates = [];
            if (waited?.status === "done" && waited.result) {
              for (const ofr of waited.result.offers || []) {
                if (Number(ofr.price_try || 0) > 0 && ofr.url) {
                  // Y4: PC'den gelen teklifleri Worker tarafında sıkı eşleşme kontrolünden geçir
                  const strictOk = isStrictProductMatch(pRow.title, refPrice, ofr.title || ofr.store_name || "", ofr.url, Number(ofr.price_try), cat);
                  if (strictOk) {
                    await insertOffer(env.DB, pid, ofr.store_name || "Mağaza", ofr.seller_name || ofr.store_name || "Mağaza", Number(ofr.price_try), ofr.url, nowIso, ofr);
                    added++;
                  } else {
                    candidates.push({ store_name: ofr.store_name || "Mağaza", title: ofr.title || ofr.store_name || "Benzer ilan", price_try: Number(ofr.price_try), url: ofr.url });
                  }
                }
              }
              for (const c of waited.result.candidates || []) {
                if (c.url) candidates.push(c);
              }
            }
            const pendingPc = Boolean(pcJobId && (!waited || waited.status === "timeout" || waited.status === "pending" || waited.status === "running"));

            return json({
              ok: true,
              category: cat,
              added,
              pending: pendingPc,
              job_id: pendingPc ? pcJobId : null,
              candidates: candidates.slice(0, 6),
              message: pendingPc
                ? "PC ev-IP'si diğer mağazaları tarıyor, sonuçlar gelince otomatik listelenecek..."
                : added > 0
                ? `${added} mağaza bulundu ve eklendi ✓${candidates.length ? ` (+${candidates.length} yakın aday)` : ""}`
                : candidates.length > 0
                ? `${candidates.length} yakın mağaza adayı bulundu — aşağıdan tek tıkla bağlayabilirsin.`
                : "Doğrudan eşleşme bulunamadı; PC açıksa tekrar dene veya alternatif linki elle bağla.",
            });
          }
          // v10.1: Aynı Ürüne Alternatif Mağaza Linki Bağla (ör. Hiccup kendi sitesi)
          if (method === "POST" && action === "add-offer-url") {
            const b = await request.json();
            const altUrl = String(b.url || "").trim();
            if (!altUrl.startsWith("http")) return json({ error: "Geçerli bir mağaza linki gir." }, 400);
            const nowIso = new Date().toISOString();
            const altHost = new URL(altUrl).hostname.replace(/^www\./, "");
            if (!isWafHost(altUrl)) {
              const l1 = await scrapeLayer1(altUrl).catch(() => null);
              if (l1?.ok && l1.price_try > 0) {
                await insertOffer(env.DB, pid, l1.store_name || altHost, l1.store_name || altHost, l1.price_try, altUrl, nowIso, l1);
                return json({
                  ok: true,
                  store_name: l1.store_name || altHost,
                  price_try: l1.price_try,
                  stock_status: l1.stock_status || "in_stock",
                  message: `${l1.store_name || altHost} bağlandı (${Math.round(l1.price_try)} ₺ — ${l1.stock_status === "out_of_stock" ? "Stok Tükendi" : "Stokta ✓"})`,
                });
              }
            }
            await enqueueJob(env.DB, "scrape_offer_url", "brave", { product_id: pid, url: altUrl, workspace_id: pRow.workspace_id });
            return json({ ok: true, queued: true, message: `${altHost} Brave kuyruğuna alındı — birkaç saniyede fiyat & stok gelecek.` });
          }
        }

        // 2. El Sniper (workspace-isolated)
        if (method === "GET" && path === "/api/sniper") {
          const rows = (await env.DB.prepare("SELECT * FROM sniper_watches WHERE workspace_id = ?1 ORDER BY id DESC").bind(activeUser.id).all()).results || [];
          return json(rows);
        }
        if (method === "POST" && path === "/api/sniper") {
          const b = await request.json();
          const q = String(b.query || "").trim();
          if (q.length < 2) return json({ error: "Arama kelimesi çok kısa" }, 400);
          const now = new Date().toISOString();
          const res = await env.DB
            .prepare("INSERT INTO sniper_watches (workspace_id, query, platform, max_price_try, min_discount_pct, active, created_at) VALUES (?1, ?2, ?3, ?4, ?5, 1, ?6)")
            .bind(activeUser.id, q, b.platform || "Sahibinden", b.max_price_try ? Number(b.max_price_try) : null, Number(b.min_discount_pct || 20), now)
            .run();
          const wid = res.meta?.last_row_id;
          await enqueueJob(env.DB, "sniper_scan", "brave", {
            watch_id: wid, workspace_id: activeUser.id, query: q, platform: b.platform || "Sahibinden",
            max_price_try: b.max_price_try ? Number(b.max_price_try) : null,
          });
          return json({ id: wid });
        }
        const sniperMatch = path.match(/^\/api\/sniper\/(\d+)$/);
        if (method === "DELETE" && sniperMatch) {
          await env.DB.prepare("DELETE FROM sniper_watches WHERE id = ?1 AND workspace_id = ?2").bind(Number(sniperMatch[1]), activeUser.id).run();
          return json({ ok: true });
        }

        if (method === "POST" && path === "/api/notifications/test") {
          const sent = await sendAlerts(env.DB, activeUser.id, "Hayye Market v5.1 Bildirim Testi", `${activeUser.display_name} hesabının bildirim hattı aktif!`, PUBLIC_ORIGIN);
          return json({ message: sent.length ? `Gönderildi: ${sent.join(", ")}` : "Önce Telegram, ntfy veya Discord ayarı gir." });
        }

        if (method === "POST" && path === "/api/used") {
          const req = await request.json();
          const pid = Number(req.product_id || 0);
          const pRow = await env.DB.prepare("SELECT workspace_id FROM products WHERE id = ?1").bind(pid).first();
          if (!pRow || !visibleWs.includes(Number(pRow.workspace_id || 1))) {
            return json({ error: "Bu ürüne 2. el ilanı ekleme yetkin yok." }, 403);
          }
          const now = new Date().toISOString();
          const res = await env.DB
            .prepare(`INSERT INTO used_listings (product_id, platform, title, price_try, city, seller_name, param_guvende, has_invoice_box, photo_count, url, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)`)
            .bind(pid, req.platform || "Sahibinden", req.title, Number(req.price_try), req.city || "İstanbul", req.seller_name || "Bireysel", req.param_guvende ? 1 : 0, req.has_invoice_box ? 1 : 0, Number(req.photo_count || 3), req.url || "", now)
            .run();
          return json({ id: res.meta?.last_row_id });
        }
        const usedMatch = path.match(/^\/api\/used\/(\d+)$/);
        if (method === "DELETE" && usedMatch) {
          const uRow = await env.DB.prepare("SELECT product_id FROM used_listings WHERE id = ?1").bind(Number(usedMatch[1])).first();
          if (!uRow) return json({ error: "Kayıt bulunamadı." }, 404);
          const pRow = await env.DB.prepare("SELECT workspace_id FROM products WHERE id = ?1").bind(uRow.product_id).first();
          if (!pRow || !visibleWs.includes(Number(pRow.workspace_id || 1))) {
            return json({ error: "Bu kaydı silme yetkin yok." }, 403);
          }
          await env.DB.prepare("DELETE FROM used_listings WHERE id = ?1").bind(Number(usedMatch[1])).run();
          return json({ ok: true });
        }

        if (method === "GET" && path === "/api/discover-archive") {
          if (activeUser.role !== "admin") {
            return json([]);
          }
          return json((await env.DB.prepare("SELECT * FROM discover_archive ORDER BY seen_at DESC LIMIT 80").all()).results || []);
        }
        if (method === "POST" && path === "/api/preview-url") {
          const body = await request.json();
          const targetUrl = String(body.url || "").trim();
          if (!targetUrl.startsWith("http")) return json({ error: "Geçerli bir link girin." }, 400);
          let host = "";
          try { host = new URL(targetUrl).hostname.replace(/^www\./, ""); } catch {}
          const waf = isWafHost(targetUrl);
          if (waf) {
            // Try gentle OG preview, fallback gracefully to Brave queue note
            const p = await scrapeLayer1(targetUrl);
            return json({
              ok: p.ok,
              waf_site: true,
              url: targetUrl,
              store_name: host || p.store_name || "Mağaza",
              title: p.title && p.title !== host ? p.title : `${host} ürünü`,
              price_try: p.price_try || 0,
              image_url: p.image_url || "",
              note: p.ok
                ? "Fiyat ve fotoğraf önizlendi."
                : "Bu site WAF korumalı; onaylayınca PC/Brave eklentisi arka planda güncel fiyat ve fotoğrafı çekecek.",
            });
          }
          const p = await scrapeLayer1(targetUrl);
          return json({
            ok: p.ok,
            waf_site: false,
            url: targetUrl,
            store_name: host || p.store_name || "Mağaza",
            title: p.title || host || "Yeni Ürün",
            price_try: p.price_try || 0,
            image_url: p.image_url || "",
            note: p.ok
              ? "Fiyat ve fotoğraf canlı okundu."
              : "Fiyat doğrudan okunamadı; onaylayınca PC/Brave motoru arka planda tamamlayacak.",
          });
        }

        if (method === "GET" && path === "/api/discover") {
          const [archRes, tgRes, st, myProdsRes] = await Promise.all([
            env.DB.prepare("SELECT * FROM discover_archive ORDER BY seen_at DESC LIMIT 30").all(),
            env.DB.prepare("SELECT * FROM telegram_deals WHERE channel != 'ucuz_ucak' AND price_try > 0 ORDER BY posted_at DESC LIMIT 60").all(),
            loadSettings(env.DB, activeUser.id),
            env.DB.prepare("SELECT title FROM products WHERE workspace_id = ?1 LIMIT 40").bind(activeUser.id).all(),
          ]);
          const stopWords = new Set(["urun", "ürün", "siyah", "beyaz", "kadin", "kadın", "erkek", "yeni", "sezon", "seti", "fit", "triko", "detay"]);
          const myTokens = new Set();
          for (const mp of myProdsRes.results || []) {
            for (const w of String(mp.title || "").toLocaleLowerCase("tr-TR").split(/[^a-zçğıöşü0-9]+/i)) {
              if (w.length >= 4 && !stopWords.has(w)) myTokens.add(w);
            }
          }
          const hasPersonalMatch = (txt) => {
            if (!myTokens.size) return false;
            const low = String(txt || "").toLocaleLowerCase("tr-TR");
            for (const tk of myTokens) {
              if (low.includes(tk)) return true;
            }
            return false;
          };
          const muted = String(st?.discover_muted || "")
            .split(",")
            .map((x) => x.trim().toLowerCase())
            .filter((x) => x.length >= 2);
          const isMuted = (txt) => muted.some((m) => txt.toLowerCase().includes(m));
          const seenTitles = new Set();

          const archItems = (archRes.results || []).map((r) => ({
            id: r.deal_id,
            title: decodeHtmlEntities(r.title),
            brand: r.brand,
            category: r.category || "tech",
            price_try: Number(r.price_try),
            drop_pct: Number(r.drop_pct || 15),
            image_url: "",
            url: r.url,
            source: "Fırsat Arşivi",
            offer_count: 1,
            heat_score: 82,
            is_flash_error: Number(r.drop_pct || 0) >= 35,
            is_new: false,
            badge: r.drop_pct ? `-%${Math.round(r.drop_pct)}` : "FIRSAT",
          }));
          const tgItems = (tgRes.results || [])
            .map((t) => {
              const rawT = decodeHtmlEntities(t.title).replace(/[\uD800-\uDFFF]/g, "");
              const cleanT = rawT
                .replace(/https?:\/\/[^\s]+/gi, " ")
                .split(/\n|Fiyat\s*:|Link\s*:|Satın Al|İndirim Kodu\s*:/i)[0]
                .replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}]/gu, "")
                .replace(/\s+/g, " ")
                .trim();
              const title = (cleanT.length >= 6 ? cleanT : rawT.replace(/https?:\/\/[^\s]+/gi, "").trim()).slice(0, 110);
              const cat = /zara|nike|adidas|ayakkabı|kazak|ceket|tişört|giyim/i.test(title)
                ? "fashion"
                : /parfüm|sephora|gratis|krem|makyaj|kozmetik/i.test(title)
                ? "cosmetics"
                : /airfryer|dyson|kahve|süpürge|mutfak|blender/i.test(title)
                ? "home"
                : "tech";
              // Eski fiyat ("1894₺ yerine 1499₺") veya açık yüzde varsa gerçek indirim oranı hesapla
              const yerineM = rawT.match(/([0-9]{1,3}(?:\.[0-9]{3})+|[0-9]{2,6})\s*(?:₺|TL)\s*yerine\s*([0-9]{1,3}(?:\.[0-9]{3})+|[0-9]{2,6})\s*(?:₺|TL)/i);
              let drop = 0;
              if (yerineM) {
                const oldP = Number(yerineM[1].replace(/\./g, ""));
                const newP = Number(yerineM[2].replace(/\./g, ""));
                if (oldP > newP && newP > 0) drop = Math.round(((oldP - newP) / oldP) * 100);
              } else {
                const pctM = rawT.match(/%\s*(\d{1,2})/);
                if (pctM) drop = Number(pctM[1]);
              }
              const realPrice = extractBestDealPrice(rawT, t.price_try);
              const ageHours = t.posted_at ? Math.max(0, (Date.now() - new Date(t.posted_at).getTime()) / 3600_000) : 24;
              const recencyBonus = ageHours < 6 ? 18 : ageHours < 24 ? 10 : 0;
              const personalHit = hasPersonalMatch(title);
              const dynamicHeat = Math.min(99, Math.max(55, 60 + Math.min(30, drop) + recencyBonus + (personalHit ? 15 : 0)));
              return {
                id: `tg-${t.id}`,
                title,
                brand: t.channel_label || `@${t.channel}`,
                category: cat,
                price_try: realPrice,
                drop_pct: drop,
                image_url: t.image_url || "",
                url: t.url || `https://t.me/s/${t.channel}`,
                source: `@${t.channel}`,
                offer_count: 0,
                heat_score: dynamicHeat,
                heat_reason: `Tazelik +${recencyBonus}${drop > 0 ? ` • İndirim %${drop}` : ""}${personalHit ? " • Sana Özel +15" : ""}`,
                is_flash_error: drop >= 35,
                is_new: ageHours < 12,
                is_personal_match: personalHit,
                badge: personalHit ? "⭐ SANA ÖZEL" : drop >= 5 ? `-%${drop}` : "",
              };
            })
            .filter((x) => x.price_try > 0);
          const merged = [...tgItems, ...archItems]
            .filter((item) => {
              if (!item.title || isMuted(item.title)) return false;
              const key = item.title.toLowerCase().slice(0, 42);
              if (seenTitles.has(key)) return false;
              seenTitles.add(key);
              return true;
            })
            .sort((a, b) => Number(Boolean(b.is_personal_match)) - Number(Boolean(a.is_personal_match)) || Number(b.heat_score || 0) - Number(a.heat_score || 0));
          return json(merged.slice(0, 40));
        }
        if (method === "GET" && path === "/api/events") {
          const voteWs = activeUser.role === "partner" && activeUser.partner_workspace_id ? Number(activeUser.partner_workspace_id) : activeUser.id;
          let evRes = await env.DB.prepare("SELECT * FROM webview_events ORDER BY updated_at DESC LIMIT 150").all();
          if ((evRes.results || []).length === 0) {
            await scrapeCloudEvents(env.DB, "istanbul").catch(() => {});
            evRes = await env.DB.prepare("SELECT * FROM webview_events ORDER BY updated_at DESC LIMIT 150").all();
          }
          const [vRes, st] = await Promise.all([
            env.DB.prepare("SELECT * FROM user_event_votes WHERE workspace_id = ?1").bind(voteWs).all(),
            loadSettings(env.DB, activeUser.id),
          ]);
          const radarList = String(st?.event_radar_artists || "")
            .split(",")
            .map((x) => x.trim().toLowerCase())
            .filter((x) => x.length >= 2);
          const blackList = String(st?.event_blacklist || "")
            .split(",")
            .map((x) => x.trim().toLowerCase())
            .filter((x) => x.length >= 2);
          const vMap = new Map((vRes.results || []).map((v) => [v.event_id, v]));
          return json(
            (evRes.results || [])
              .map((e) => {
                const v = vMap.get(e.id);
                const cleanTitle = decodeHtmlEntities(e.title);
                const low = `${cleanTitle} ${e.venue || ""}`.toLowerCase();
                const cat = /spor kulübü|basketbol|efes|fenerbahçe|galatasaray|beşiktaş|voleybol/.test(low) ? "spor" : e.category;
                const matchesRadar = radarList.some((r) => low.includes(r));
                return {
                  ...e,
                  title: cleanTitle,
                  category: cat,
                  matches_radar: matchesRadar,
                  vote_metehan: v?.vote_metehan || "",
                  vote_ilayda: v?.vote_ilayda || "",
                  ticket_bought: Boolean(v?.ticket_bought),
                };
              })
              .filter(
                (e) =>
                  !blackList.some((b) => e.title.toLowerCase().includes(b)) &&
                  !/tükendi|tukendi|satış dışı|satis disi|sold[\s-]?out|iptal/i.test(`${e.title} ${e.price_label || ""}`)
              )
          );
        }
        if (method === "POST" && path === "/api/events/vote") {
          const voteWs = activeUser.role === "partner" && activeUser.partner_workspace_id ? Number(activeUser.partner_workspace_id) : activeUser.id;
          const b = await request.json();
          await env.DB
            .prepare("INSERT OR IGNORE INTO user_event_votes (workspace_id, event_id, vote_metehan, vote_ilayda, vote_self, ticket_bought) VALUES (?1, ?2, '', '', '', 0)")
            .bind(voteWs, b.eventId)
            .run();
          if (b.who) {
            const col = activeUser.role === "partner" ? "vote_ilayda" : "vote_metehan";
            await env.DB.prepare(`UPDATE user_event_votes SET ${col} = ?1 WHERE workspace_id = ?2 AND event_id = ?3`).bind(b.vote || "", voteWs, b.eventId).run();
            if (b.vote === "go" && activeUser.role === "partner" && activeUser.partner_workspace_id) {
              const evRow = await env.DB.prepare("SELECT title FROM webview_events WHERE id = ?1").bind(b.eventId).first();
              await sendUserNtfy(env.DB, Number(activeUser.partner_workspace_id), "🎟️ Gidelim Oyu!", `${activeUser.display_name} bu etkinliğe 'Gidelim' dedi: ${evRow?.title || "Etkinlik"}`, ["tickets", "heart"], "partner_events");
            }
          }
          if (b.ticketBought !== undefined && b.ticketBought !== null) {
            await env.DB.prepare("UPDATE user_event_votes SET ticket_bought = ?1 WHERE workspace_id = ?2 AND event_id = ?3").bind(b.ticketBought ? 1 : 0, voteWs, b.eventId).run();
          }
          return json({ ok: true });
        }

        if (method === "GET" && path === "/api/settings") return json(await loadSettings(env.DB, activeUser.id));
        if (method === "POST" && path === "/api/settings") {
          const s = await request.json();
          const pairs = [
            ["discord_webhook", s.discord_webhook ?? ""],
            ["telegram_bot_token", s.telegram_bot_token ?? ""],
            ["telegram_chat_id", s.telegram_chat_id ?? ""],
            ["ntfy_topic", s.ntfy_topic ?? ""],
            ["refresh_interval_min", String(s.refresh_interval_min ?? 45)],
            ["cloudflare_tunnel_url", s.cloudflare_tunnel_url ?? PUBLIC_ORIGIN],
            ["active_theme", s.active_theme ?? "obsidian-aurora"],
            ["monthly_budget_try", String(Math.round(s.monthly_budget_try ?? 15000))],
            ["user_cards", s.user_cards ?? ""],
            ["discover_keywords", s.discover_keywords ?? ""],
            ["discover_muted", s.discover_muted ?? ""],
            ["discover_alerts_enabled", s.discover_alerts_enabled ? "1" : "0"],
            ["sound_enabled", s.sound_enabled ? "1" : "0"],
            ["auto_scan_enabled", s.auto_scan_enabled ? "1" : "0"],
            ["event_city", s.event_city ?? "İstanbul"],
            ["event_radar_artists", s.event_radar_artists ?? ""],
            ["event_blacklist", s.event_blacklist ?? ""],
          ];
          for (const [k, v] of pairs) {
            await env.DB.prepare("INSERT INTO settings (key, val) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET val = excluded.val")
              .bind(settingKey(activeUser.id, k), String(v)).run();
          }
          return json({ ok: true });
        }
        if (method === "POST" && path === "/api/theme") {
          const b = await request.json();
          await env.DB.prepare("INSERT INTO settings (key, val) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET val = excluded.val")
            .bind(settingKey(activeUser.id, "active_theme"), String(b.theme || "obsidian-aurora")).run();
          return json({ ok: true });
        }
        if (method === "GET" && path === "/api/saved-total") {
          const row = await env.DB.prepare("SELECT val FROM settings WHERE key = ?1").bind(settingKey(activeUser.id, "saved_total_try")).first();
          return json({ total: Number(row?.val || 0) });
        }
        if (method === "POST" && path === "/api/saved-total") {
          const b = await request.json();
          const sk = settingKey(activeUser.id, "saved_total_try");
          const row = await env.DB.prepare("SELECT val FROM settings WHERE key = ?1").bind(sk).first();
          const next = Math.round(Number(row?.val || 0) + Math.max(0, Number(b.deltaTry || 0)));
          await env.DB.prepare("INSERT INTO settings (key, val) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET val = excluded.val").bind(sk, String(next)).run();
          return json({ total: next });
        }
        if (method === "GET" && path === "/api/sessions") {
          return json((await env.DB.prepare("SELECT * FROM webview_sessions").all()).results || []);
        }

        // Ortak Çeyiz (Yalnızca Metehan & İlayda)
        const ceyizRes = await handleCeyizRoutes(request, env, path, method, activeUser, {
          json, fetchMarketRates, isWafHost, scrapeLayer1, upsertProduct, enqueueJob, waitForJob, sendUserNtfy,
        });
        if (ceyizRes) return ceyizRes;

        // Faz A & B Extras (Wishlist, Shared Lists, Group Deals/Polls, Games, Daily Guess, Telegram, Aktüel, DH)
        const extraRes = await handleAuthedExtras(request, env, path, method, activeUser, json, sendAlerts);
        if (extraRes) return extraRes;
      }

      if (env.ASSETS) {
        if (path === "/app" || path === "/app/") {
          const r = await env.ASSETS.fetch(new Request(new URL("/", request.url), request));
          return withSecurityHeaders(r);
        }
        const r = await env.ASSETS.fetch(request);
        return withSecurityHeaders(r);
      }
      return new Response("Not Found", { status: 404 });
    } catch (err) {
      return json({ error: String(err?.message || err) }, 500);
    }
  },

  async scheduled(event, env) {
    const cronStarted = new Date().toISOString();
    const cronExpr = String(event?.cron || "");
    // 0a. Hafta içi 08:30 TR (05:30 UTC, MON-FRI) Sabah Gazetesi + sessiz saat kuyruğu + ntfy/push manşeti
    if (cronExpr === "30 5 * * MON-FRI" || cronExpr === "30 5 * * 1-5") {
      const notes = [];
      let allOk = true;
      try {
        const fl = await flushPendingNotifications(env.DB, env);
        notes.push(`flush=${fl}`);
      } catch (e) { allOk = false; notes.push(`flush_err=${String(e?.message || e).slice(0, 60)}`); }
      try {
        const users = (await env.DB.prepare("SELECT id, username, role FROM users").all()).results || [];
        for (const u of users) {
          const brief = await generateMorningBrief(env, u);
          await sendUserNtfy(env.DB, u.id, "🗞️ Hayye Sabah Gazetesi", brief.headline, ["newspaper"], "morning_brief", env);
        }
        notes.push(`briefs=${users.length}`);
      } catch (e) { allOk = false; notes.push(`brief_err=${String(e?.message || e).slice(0, 80)}`); }
      await logCronRun(env.DB, "morning_brief", cronStarted, allOk, notes.join("; "));
      return;
    }
    // 0b. Hafta içi 18:30 TR (15:30 UTC, MON-FRI) BIST akşam kapanış puanlaması + karne + ağırlık ayarı (Z1)
    if (cronExpr === "30 15 * * MON-FRI" || cronExpr === "30 15 * * 1-5") {
      const notes = [];
      let allOk = true;
      try { await fetchMarketRates(env.DB); notes.push("rates=ok"); } catch (e) { allOk = false; notes.push(`rates_err=${String(e?.message || e).slice(0, 60)}`); }
      try {
        const sc = await runMarketScoringBatch(env.DB, "1y", 100);
        notes.push(`scored=${sc?.scored ?? "?"}`);
      } catch (e) { allOk = false; notes.push(`score_err=${String(e?.message || e).slice(0, 80)}`); }
      try { await evaluateMatureOutcomes(env.DB); notes.push("outcomes=ok"); } catch (e) { allOk = false; notes.push(`out_err=${String(e?.message || e).slice(0, 60)}`); }
      try { await maybeAutoTuneWeights(env.DB); notes.push("tune=ok"); } catch (e) { allOk = false; notes.push(`tune_err=${String(e?.message || e).slice(0, 60)}`); }
      await logCronRun(env.DB, "market_close_scoring", cronStarted, allOk, notes.join("; "));
      return;
    }
    // 0b2. Hafta içi 18:45 TR (15:45 UTC, MON-FRI) KAP/Ekonomi haberleri + Halka Arz + Temel Oranlar (Z1 ayrı cron)
    if (cronExpr === "45 15 * * MON-FRI") {
      const notes = [];
      let allOk = true;
      try { await refreshMarketNews(env); notes.push("news=ok"); } catch (e) { allOk = false; notes.push(`news_err=${String(e?.message || e).slice(0, 60)}`); }
      try { await refreshIpoRunway(env.DB); notes.push("ipos=ok"); } catch (e) { allOk = false; notes.push(`ipo_err=${String(e?.message || e).slice(0, 60)}`); }
      try { await refreshFundamentals(env.DB); notes.push("fund=ok"); } catch (e) { allOk = false; notes.push(`fund_err=${String(e?.message || e).slice(0, 60)}`); }
      await logCronRun(env.DB, "market_news_ipo_fund", cronStarted, allOk, notes.join("; "));
      return;
    }
    // 0c. Sessiz saatlerden çıkan bekleyen bildirimleri gönder (08:00 TR sonrası)
    try { await flushPendingNotifications(env.DB, env); } catch {}
    // 1. Kurları güncelle (V3: rates_cache) ve Telegram indirim kanallarını tazele
    let usdRate = 51;
    try {
      const r = await fetchMarketRates(env.DB);
      if (r?.usd_try > 0) usdRate = r.usd_try;
      await checkRateAlerts(env.DB, r, sendUserNtfy, env);
    } catch {}
    try { await refreshTelegramChannels(env.DB); } catch {}
    // 2. Workers Paid Toplu Paralel Fiyat Nöbeti (V1 alarmlar + V2 tekrarsız geçmiş + V11 duplike job önleme)
    try {
      const stale = (await env.DB
        .prepare("SELECT id, workspace_id, folder_id, title, primary_url FROM products WHERE primary_url LIKE 'http%' ORDER BY updated_at ASC LIMIT 30")
        .all()).results || [];
      const pendingRows = (await env.DB
        .prepare("SELECT payload_json FROM scrape_jobs WHERE status IN ('pending','running') AND kind = 'refresh_product'")
        .all()).results || [];
      const pendingPids = new Set();
      for (const pr of pendingRows) {
        try {
          const j = JSON.parse(pr.payload_json || "{}");
          if (j.product_id) pendingPids.add(Number(j.product_id));
        } catch {}
      }

      await Promise.allSettled(
        stale.map(async (p) => {
          if (!isWafHost(p.primary_url)) {
            const l1 = await scrapeLayer1(p.primary_url).catch(() => null);
            if (l1?.ok && l1.price_try > 0) {
              await upsertProduct(
                env.DB,
                {
                  workspace_id: p.workspace_id,
                  folder_id: p.folder_id,
                  title: l1.title || p.title,
                  image_url: l1.image_url || "",
                  primary_url: p.primary_url,
                  store_name: l1.store_name || "",
                  seller_name: l1.store_name || "",
                  price_try: l1.price_try,
                  usd_rate: usdRate,
                  source: "worker_paid",
                  scrape_status: "ok",
                  scrape_source: "worker_paid",
                },
                env
              );
              return;
            }
          }
          if (pendingPids.has(Number(p.id))) return;
          const target = isWafHost(p.primary_url) ? "brave" : "pc";
          await enqueueJob(env.DB, "refresh_product", target, {
            product_id: p.id, workspace_id: p.workspace_id, folder_id: p.folder_id, url: p.primary_url, title: p.title,
          });
        })
      );
    } catch {}
    // 2b. Çoklu Şehir Sahne Taraması (V6: val sütunu + u:%:event_city)
    try {
      const cityRows = (
        await env.DB
          .prepare("SELECT DISTINCT val FROM settings WHERE key = 'event_city' OR key LIKE 'u:%:event_city'")
          .all()
      ).results || [];
      const cities = Array.from(new Set(["İstanbul", ...cityRows.map((c) => String(c.val || "").trim()).filter(Boolean)])).slice(0, 6);
      await Promise.allSettled(cities.map((c) => scrapeCloudEvents(env.DB, c)));
    } catch {}
    // 3. Eski tamamlanmış scrape_jobs kayıtlarını temizle (D1 hızlı kalsın)
    try {
      const oldCut = new Date(Date.now() - 2 * 86400_000).toISOString();
      await env.DB.prepare("DELETE FROM scrape_jobs WHERE status IN ('done','failed') AND updated_at < ?1").bind(oldCut).run();
    } catch {}
    // 4. Yarın abonelik ödemesi olan kullanıcılara kişisel ntfy + Web Push hatırlatması (günde 1 kez)
    try { await runDailySubscriptionNtfy(env.DB, env); } catch {}
    // 5. Her ayın 1'inde gece 00:00–00:35 UTC arası geçen ayın Sepet Avı 100 TL şampiyonunu info@murasakimono.com'a raporla
    const now = new Date();
    if (now.getUTCDate() === 1 && now.getUTCHours() === 0 && now.getUTCMinutes() < 35) {
      try { await sendMonthlyWinnerReport(env.DB, sendAlerts, null, env); } catch {}
    }
    await logCronRun(env.DB, "tick_30m", cronStarted, true, `usd=${usdRate}`);
  },
};
