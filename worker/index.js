// Hayye Market v5.0.0 — Cloudflare Workers + D1 + Assets Backend
// 7/24 Bulut Beyin: Tek Doğruluk Kaynağı (D1) + 3 Katmanlı Kazıyıcı İş Kuyruğu (Worker -> PC Ev-IP -> Brave Aktif Eklenti)
// + Model Kodu Çapraz Mağaza + 2. El Sniper Radarı + Gerçek Bildirim Hattı (Telegram / ntfy / Discord).

const VERSION = "5.0.0";

const DEFAULT_SETTINGS = {
  discord_webhook: "",
  telegram_bot_token: "",
  telegram_chat_id: "",
  ntfy_topic: "",
  refresh_interval_min: 45,
  cloudflare_tunnel_url: "https://hayye-market.kami-metehan.workers.dev",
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
  "trendyol.com",
  "hepsiburada.com",
  "sahibinden.com",
  "dolap.com",
  "letgo.com",
  "gardrops.com",
  "zara.com",
  "bershka.com",
  "stradivarius.com",
  "pullandbear.com",
  "massimodutti.com",
  "sephora.com.tr",
  "gratis.com",
  "watsons.com.tr",
  "passo.com.tr",
  "paribupass.com",
];

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, x-hayye-key",
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS },
  });
}

function isWafHost(urlStr) {
  try {
    const h = new URL(urlStr).hostname.toLowerCase();
    return WAF_BRAVE_DOMAINS.some((d) => h === d || h.endsWith("." + d));
  } catch {
    return false;
  }
}

function extractModelCode(title) {
  const s = String(title || "");
  // Match codes like MG7935/15, RTX 5070, WH-1000XM5, KT-39T, M4, 7P6L8EA, S24 Ultra, AF100EU
  const patterns = [
    /\b([A-Z]{2,5}[- ]?\d{2,5}(?:\/[A-Z0-9]{1,4}|[A-Z]{1,4})?)\b/i,
    /\b(RTX\s?\d{4}(?:\s?(?:Ti|Super))?)\b/i,
    /\b([A-Z0-9]{2,4}-[A-Z0-9]{2,6})\b/,
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m && m[1] && m[1].length >= 4 && !/^(202\d|1000|2000|5000)$/i.test(m[1])) {
      return m[1].toUpperCase().trim();
    }
  }
  return "";
}

let cachedRates = null;
let cachedRatesAt = 0;

async function fetchMarketRates() {
  const now = Date.now();
  if (cachedRates && now - cachedRatesAt < 10 * 60 * 1000) return cachedRates;
  let usd = 35.2;
  let eur = 38.4;
  let xauUsd = 2680.0;
  try {
    const r = await fetch("https://api.frankfurter.app/latest?from=TRY&to=USD,EUR");
    if (r.ok) {
      const j = await r.json();
      if (j?.rates?.USD > 0) usd = 1 / j.rates.USD;
      if (j?.rates?.EUR > 0) eur = 1 / j.rates.EUR;
    }
  } catch {}
  try {
    const r = await fetch("https://data-asg.goldprice.org/dbXRates/USD");
    if (r.ok) {
      const j = await r.json();
      const oz = j?.items?.[0]?.xauPrice;
      if (oz > 1000) xauUsd = oz;
    }
  } catch {}
  cachedRates = {
    usd_try: Math.round(usd * 100) / 100,
    eur_try: Math.round(eur * 100) / 100,
    gold_gram_try: Math.round((xauUsd / 31.1035) * usd),
    updated_at: new Date().toISOString(),
  };
  cachedRatesAt = now;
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

function scoreOffer(storeName, sellerName, priceTry, medianPrice, isFake) {
  let score = 40;
  const reasons = [];
  const lower = `${storeName} ${sellerName}`.toLowerCase();
  const official = [
    "amazon", "vatan", "teknosa", "mediamarkt", "itopya", "incehesap",
    "sinerji", "gaming.gen", "apple", "samsung", "dyson", "hepsiburada",
  ];
  const market = ["trendyol", "n11", "pazarama", "pttavm", "akakçe", "akakce", "idefix"];
  if (official.some((k) => lower.includes(k))) {
    score += 30;
    reasons.push({ label: "Resmî / Yetkili Büyük Mağaza", delta: 30, positive: true });
  } else if (market.some((k) => lower.includes(k))) {
    score += 18;
    reasons.push({ label: "Pazaryeri Satıcısı", delta: 18, positive: true });
  } else {
    score += 6;
    reasons.push({ label: "Bağımsız / İkincil Satıcı", delta: 6, positive: true });
  }
  if (medianPrice > 0 && priceTry > 0) {
    const ratio = priceTry / medianPrice;
    if (ratio < 0.7) {
      score -= 22;
      reasons.push({ label: "Piyasa medyanından aşırı düşük fiyat (risk)", delta: -22, positive: false });
    } else if (ratio <= 1.08) {
      score += 18;
      reasons.push({ label: "Piyasa medyanıyla tutarlı fiyat bandı", delta: 18, positive: true });
    }
  }
  if (isFake) {
    score -= 15;
    reasons.push({ label: "Sahte indirim / bindirim şüphesi", delta: -15, positive: false });
  } else {
    score += 12;
    reasons.push({ label: "Temiz fiyat geçmişi (sahte indirim yok)", delta: 12, positive: true });
  }
  return { trust_score: Math.max(10, Math.min(99, score)), trust_reasons: reasons };
}

function computeVerdict(bestNew, history) {
  const prices = history.map((h) => Number(h.price_try)).filter((v) => v > 0);
  if (bestNew > 0 && !prices.length) prices.push(bestNew);
  const avg = prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : bestNew;
  const minAll = prices.length ? Math.min(...prices) : bestNew;
  const maxAll = prices.length ? Math.max(...prices) : bestNew;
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
    status,
    badge,
    pct_vs_avg: pct,
    avg_30d_try: avg,
    min_all_try: minAll,
    max_all_try: maxAll,
    explanation,
  };
}

async function sendAlerts(db, title, body, linkUrl = "") {
  const s = await loadSettings(db);
  const results = [];
  const fullText = linkUrl ? `${title}\n${body}\n${linkUrl}` : `${title}\n${body}`;

  if (s.ntfy_topic && s.ntfy_topic.trim()) {
    try {
      const r = await fetch(`https://ntfy.sh/${encodeURIComponent(s.ntfy_topic.trim())}`, {
        method: "POST",
        headers: {
          Title: title.slice(0, 120),
          Priority: "4",
          ...(linkUrl ? { Click: linkUrl } : {}),
        },
        body,
      });
      results.push(`ntfy:${r.ok ? "ok" : r.status}`);
    } catch (e) {
      results.push(`ntfy:err`);
    }
  }

  if (s.telegram_bot_token && s.telegram_chat_id) {
    try {
      const r = await fetch(`https://api.telegram.org/bot${s.telegram_bot_token.trim()}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: s.telegram_chat_id.trim(),
          text: fullText,
          disable_web_page_preview: false,
        }),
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
    if (!row?.last_seen) return { online: false, last_seen: "" };
    const age = now - Date.parse(row.last_seen);
    return { online: Number.isFinite(age) && age < maxAgeMs, last_seen: row.last_seen };
  };
  const pc = check("pc", 45_000);
  const brave = check("brave", 75_000);
  return {
    version: VERSION,
    pc_online: pc.online,
    pc_last_seen: pc.last_seen,
    brave_online: brave.online,
    brave_last_seen: brave.last_seen,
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
      try {
        parsed = JSON.parse(row.result_json || "{}");
      } catch {}
      return { status: row.status, result: parsed, error: row.error || "" };
    }
    await new Promise((r) => setTimeout(r, 450));
  }
  return { status: "timeout", result: null, error: "Zaman aşımı" };
}

async function listProducts(db) {
  const [fRes, pRes, oRes, uRes, hRes] = await Promise.all([
    db.prepare("SELECT id, name FROM folders").all(),
    db.prepare("SELECT * FROM products ORDER BY id DESC").all(),
    db.prepare("SELECT * FROM offers ORDER BY price_try ASC").all(),
    db.prepare("SELECT * FROM used_listings ORDER BY price_try ASC").all(),
    db.prepare("SELECT * FROM price_history ORDER BY ts ASC").all(),
  ]);

  const folderMap = new Map((fRes.results || []).map((f) => [f.id, f.name]));
  const offersByP = new Map();
  for (const o of oRes.results || []) {
    if (!offersByP.has(o.product_id)) offersByP.set(o.product_id, []);
    offersByP.get(o.product_id).push(o);
  }
  const usedByP = new Map();
  for (const u of uRes.results || []) {
    if (!usedByP.has(u.product_id)) usedByP.set(u.product_id, []);
    usedByP.get(u.product_id).push(u);
  }
  const histByP = new Map();
  for (const h of hRes.results || []) {
    if (!histByP.has(h.product_id)) histByP.set(h.product_id, []);
    histByP.get(h.product_id).push({
      ts: h.ts,
      price_try: Number(h.price_try),
      usd_rate: Number(h.usd_rate),
      source: h.source,
    });
  }

  return (pRes.results || []).map((p) => {
    const rawOffers = offersByP.get(p.id) || [];
    const history = histByP.get(p.id) || [];
    const positivePrices = rawOffers.map((o) => Number(o.price_try)).filter((v) => v > 0);
    const bestNew = positivePrices.length
      ? Math.min(...positivePrices)
      : history.length
      ? history[history.length - 1].price_try
      : 0;
    const sorted = [...positivePrices].sort((a, b) => a - b);
    const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : bestNew;
    const verdict = computeVerdict(bestNew, history);
    const isFake = verdict.status === "INFLATED_FAKE";

    const offers = rawOffers.map((o) => {
      const sc = scoreOffer(o.store_name, o.seller_name, Number(o.price_try), median, isFake);
      return {
        id: o.id,
        product_id: o.product_id,
        store_name: o.store_name,
        seller_name: o.seller_name,
        price_try: Number(o.price_try),
        shipping_try: Number(o.shipping_try || 0),
        in_stock: Boolean(o.in_stock),
        url: o.url,
        trust_score: sc.trust_score,
        trust_reasons: sc.trust_reasons,
        updated_at: o.updated_at,
      };
    });

    const rawUsed = usedByP.get(p.id) || [];
    const usedPrices = rawUsed.map((u) => Number(u.price_try)).filter((v) => v > 0).sort((a, b) => a - b);
    const bestUsed = usedPrices.length ? usedPrices[0] : null;
    const usedMedian = usedPrices.length ? usedPrices[Math.floor(usedPrices.length / 2)] : null;
    const usedListings = rawUsed.map((u) => {
      const pr = Number(u.price_try);
      const savingsPct = bestNew > 0 ? Math.round(((bestNew - pr) / bestNew) * 100) : 0;
      let tScore = 50;
      const reasons = [];
      if (u.param_guvende) {
        tScore += 25;
        reasons.push({ label: "Param Güvende / Korumalı Ödeme", delta: 25, positive: true });
      }
      if (u.has_invoice_box) {
        tScore += 15;
        reasons.push({ label: "Fatura & Kutu Mevcut", delta: 15, positive: true });
      }
      const scamRisk = bestNew > 0 && pr < bestNew * 0.35 && !u.param_guvende;
      if (scamRisk) {
        tScore -= 30;
        reasons.push({ label: "Aşırı düşük fiyat + korumasız ödeme", delta: -30, positive: false });
      }
      return {
        id: u.id,
        product_id: u.product_id,
        platform: u.platform,
        title: u.title,
        price_try: pr,
        city: u.city,
        seller_name: u.seller_name,
        param_guvende: Boolean(u.param_guvende),
        has_invoice_box: Boolean(u.has_invoice_box),
        photo_count: Number(u.photo_count || 3),
        url: u.url,
        trust_score: Math.max(10, Math.min(99, tScore)),
        trust_reasons: reasons,
        savings_pct: savingsPct,
        scam_risk: scamRisk,
        updated_at: u.updated_at,
      };
    });

    const avgTrust = offers.length
      ? Math.round(offers.reduce((a, b) => a + b.trust_score, 0) / offers.length)
      : 70;

    let sizes = [];
    try {
      sizes = JSON.parse(p.sizes_json || "[]");
    } catch {}

    return {
      id: p.id,
      folder_id: p.folder_id,
      folder_name: folderMap.get(p.folder_id) || "Genel",
      title: p.title,
      image_url: p.image_url || "",
      primary_url: p.primary_url || "",
      target_price_try: p.target_price_try != null ? Number(p.target_price_try) : null,
      tracked_sizes: p.tracked_sizes || "",
      sizes,
      quick_checkout_url: p.quick_checkout_url || null,
      unit_price: detectUnitPrice(p.title, bestNew),
      best_new_try: bestNew,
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
      added_by: p.added_by || "Metehan",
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
    };
  });
}

async function listFolders(db) {
  const [fRes, products] = await Promise.all([
    db.prepare("SELECT id, name FROM folders ORDER BY id ASC").all(),
    listProducts(db),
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

async function loadSettings(db) {
  const rows = (await db.prepare("SELECT key, val FROM settings").all()).results || [];
  const map = new Map(rows.map((r) => [r.key, r.val]));
  const get = (k, def) => (map.has(k) ? map.get(k) : def);
  return {
    ...DEFAULT_SETTINGS,
    discord_webhook: get("discord_webhook", ""),
    telegram_bot_token: get("telegram_bot_token", ""),
    telegram_chat_id: get("telegram_chat_id", ""),
    ntfy_topic: get("ntfy_topic", ""),
    refresh_interval_min: Number(get("refresh_interval_min", "45")) || 45,
    cloudflare_tunnel_url: get("cloudflare_tunnel_url", DEFAULT_SETTINGS.cloudflare_tunnel_url),
    cloudflare_tunnel_token: get("cloudflare_tunnel_token", ""),
    cloudflare_worker_key: get("cloudflare_worker_key", ""),
    active_theme: get("active_theme", "obsidian-aurora"),
    monthly_budget_try: Number(get("monthly_budget_try", "15000")) || 15000,
    user_cards: get("user_cards", DEFAULT_SETTINGS.user_cards),
    discover_keywords: get("discover_keywords", DEFAULT_SETTINGS.discover_keywords),
    discover_muted: get("discover_muted", DEFAULT_SETTINGS.discover_muted),
    discover_alerts_enabled: get("discover_alerts_enabled", "1") !== "0",
    sound_enabled: get("sound_enabled", "1") !== "0",
    auto_scan_enabled: get("auto_scan_enabled", "1") !== "0",
    event_city: get("event_city", "İstanbul"),
    event_radar_artists: get("event_radar_artists", DEFAULT_SETTINGS.event_radar_artists),
    event_blacklist: get("event_blacklist", DEFAULT_SETTINGS.event_blacklist),
  };
}

function decodeHtml(s) {
  return String(s || "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

// Katman 1 — Hızlı Bulut Çıkarıcı (Shopify JSON + JSON-LD + OpenGraph + Genel Butik)
async function scrapeLayer1(urlStr) {
  const host = new URL(urlStr).hostname.replace(/^www\./, "");

  // 1a. Shopify .json shortcut (zero HTML parsing, instant sizes + price + image)
  if (urlStr.includes("/products/")) {
    try {
      const u = new URL(urlStr);
      const cleanPath = u.pathname.replace(/\/$/, "");
      const shopifyResp = await fetch(`${u.origin}${cleanPath}.json`, {
        headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" },
      });
      if (shopifyResp.ok) {
        const sj = await shopifyResp.json();
        const prod = sj?.product;
        if (prod?.title) {
          const variants = Array.isArray(prod.variants) ? prod.variants : [];
          const prices = variants.map((v) => Number(v.price)).filter((n) => n > 0);
          const priceTry = prices.length ? Math.min(...prices) : 0;
          const sizes = variants
            .filter((v) => v.title && v.title !== "Default Title")
            .map((v) => ({
              size: String(v.title),
              in_stock: v.available !== false,
              variant_id: String(v.id || ""),
              cart_url: v.id ? `${u.origin}/cart/${v.id}:1` : null,
            }));
          return {
            ok: true,
            waf_blocked: false,
            title: decodeHtml(prod.title),
            image_url: prod.image?.src || prod.images?.[0]?.src || "",
            price_try: priceTry,
            store_name: host,
            sizes,
            source: "shopify_json",
          };
        }
      }
    } catch {}
  }

  // 1b. Standard HTML fetch -> JSON-LD + OpenGraph + Microdata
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
    if (!resp.ok) {
      return { ok: false, waf_blocked: false, store_name: host, error: `HTTP ${resp.status}` };
    }
    const html = await resp.text();
    if (/cf-browser-verification|Just a moment\.\.\.|Access Denied|robot olmadığınızı/i.test(html.slice(0, 4000))) {
      return { ok: false, waf_blocked: true, store_name: host, error: "WAF/Challenge" };
    }

    let title = "";
    let imageUrl = "";
    let priceTry = 0;

    const ldRegex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
    let lm;
    while ((lm = ldRegex.exec(html)) !== null) {
      try {
        const parsed = JSON.parse(lm[1].trim());
        const items = Array.isArray(parsed) ? parsed : parsed["@graph"] ? parsed["@graph"] : [parsed];
        for (const it of items) {
          const t = String(it?.["@type"] || "");
          if (t.includes("Product")) {
            if (!title && it.name) title = decodeHtml(it.name);
            if (!imageUrl && it.image) {
              imageUrl = Array.isArray(it.image) ? String(it.image[0] || "") : String(it.image?.url || it.image || "");
            }
            const offers = it.offers;
            const offerList = Array.isArray(offers) ? offers : offers ? [offers] : [];
            for (const ofr of offerList) {
              const p = Number(String(ofr?.price || ofr?.lowPrice || "").replace(",", "."));
              if (p > 0 && (priceTry === 0 || p < priceTry)) priceTry = p;
            }
          }
        }
      } catch {}
    }

    if (!title) {
      const ogT = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)
        || html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      if (ogT) title = decodeHtml(ogT[1]);
    }
    if (!imageUrl) {
      const ogI = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i);
      if (ogI) imageUrl = ogI[1];
    }
    if (priceTry === 0) {
      const pm = html.match(/<meta[^>]+(?:property|name)=["'](?:product:price:amount|og:price:amount|twitter:data1)["'][^>]+content=["']([^"']+)["']/i)
        || html.match(/itemprop=["']price["'][^>]+content=["']([0-9.,]+)["']/i)
        || html.match(/class=["'][^"']*pt_v[89][^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
      if (pm) priceTry = parseTrPrice(pm[1].replace(/<[^>]+>/g, "")) || 0;
    }

    if (priceTry > 0) {
      return {
        ok: true,
        waf_blocked: false,
        title: title || host,
        image_url: imageUrl.startsWith("//") ? `https:${imageUrl}` : imageUrl,
        price_try: priceTry,
        store_name: host,
        sizes: [],
        source: "cloud_layer1",
      };
    }
    return {
      ok: false,
      waf_blocked: false,
      title: title || host,
      image_url: imageUrl.startsWith("//") ? `https:${imageUrl}` : imageUrl,
      store_name: host,
      error: "Fiyat HTML içinde bulunamadı (tarayıcı render gerekli)",
    };
  } catch (e) {
    return { ok: false, waf_blocked: true, store_name: host, error: String(e?.message || e) };
  }
}

async function upsertProduct(db, data) {
  const {
    folder_id, title, image_url, primary_url, store_name, seller_name,
    price_try, usd_rate, source, sizes, scrape_status, scrape_source,
  } = data;
  const now = new Date().toISOString();
  const modelCode = extractModelCode(title);
  const existing = primary_url
    ? await db.prepare("SELECT id, title, target_price_try FROM products WHERE primary_url = ?1 AND primary_url != ''").bind(primary_url).first()
    : null;

  let prevBest = 0;
  let pid;
  if (existing?.id) {
    pid = existing.id;
    const prevO = await db.prepare("SELECT MIN(price_try) as m FROM offers WHERE product_id = ?1 AND price_try > 0").bind(pid).first();
    prevBest = Number(prevO?.m || 0);
    await db
      .prepare(`UPDATE products SET
        updated_at = ?1,
        title = CASE WHEN ?2 != '' AND (title = '' OR title LIKE 'http%' OR length(title) < 4) THEN ?2 ELSE title END,
        image_url = CASE WHEN ?3 != '' AND image_url = '' THEN ?3 ELSE image_url END,
        last_scrape_status = COALESCE(?4, last_scrape_status),
        last_scrape_at = ?1,
        last_scrape_source = COALESCE(?5, last_scrape_source),
        model_code = CASE WHEN model_code = '' THEN ?6 ELSE model_code END
        WHERE id = ?7`)
      .bind(now, title || "", image_url || "", scrape_status || "ok", scrape_source || source || "", modelCode, pid)
      .run();
  } else {
    const res = await db
      .prepare(`INSERT INTO products (folder_id, title, image_url, primary_url, updated_at, last_scrape_status, last_scrape_at, last_scrape_source, model_code)
                VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?5, ?7, ?8)`)
      .bind(folder_id || 1, title || "Takip Edilen Ürün", image_url || "", primary_url || "", now, scrape_status || "ok", scrape_source || source || "", modelCode)
      .run();
    pid = res.meta?.last_row_id;
  }

  if (Array.isArray(sizes) && sizes.length > 0 && pid) {
    await db.prepare("UPDATE products SET sizes_json = ?1 WHERE id = ?2").bind(JSON.stringify(sizes), pid).run();
  }

  if (price_try > 0 && pid) {
    await db
      .prepare("DELETE FROM offers WHERE product_id = ?1 AND lower(store_name) = lower(?2)")
      .bind(pid, store_name || "Mağaza")
      .run();
    await db
      .prepare("INSERT INTO offers (product_id, store_name, seller_name, price_try, shipping_try, in_stock, url, updated_at) VALUES (?1, ?2, ?3, ?4, 0, 1, ?5, ?6)")
      .bind(pid, store_name || "Mağaza", seller_name || store_name || "Mağaza", price_try, primary_url || "", now)
      .run();
    await db
      .prepare("INSERT INTO price_history (product_id, ts, price_try, usd_rate, source) VALUES (?1, ?2, ?3, ?4, ?5)")
      .bind(pid, now, price_try, Math.max(1, usd_rate || 35), source || "cloud")
      .run();

    // Gerçek Bildirim Kontrolü: Hedef fiyata ulaştıysa veya %5+ düştüyse!
    const targetP = existing?.target_price_try != null ? Number(existing.target_price_try) : null;
    if (targetP && price_try <= targetP) {
      await sendAlerts(
        db,
        `🎯 Hedef Fiyat Yakalandı: ${title || existing?.title}`,
        `Güncel: ${price_try.toLocaleString("tr-TR")} ₺ (Hedef: ${targetP.toLocaleString("tr-TR")} ₺) — ${store_name}`,
        primary_url
      );
    } else if (prevBest > 0 && price_try <= prevBest * 0.95) {
      const dropPct = Math.round(((prevBest - price_try) / prevBest) * 100);
      await sendAlerts(
        db,
        `📉 %${dropPct} Fiyat Düşüşü: ${title || existing?.title}`,
        `${prevBest.toLocaleString("tr-TR")} ₺ → ${price_try.toLocaleString("tr-TR")} ₺ (${store_name})`,
        primary_url
      );
    }
  }
  return pid;
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    try {
      if (method === "GET" && path === "/ping") {
        return json({ ok: true, app: "Hayye Market", version: VERSION, mode: "cloudflare-d1" });
      }

      // Worker Heartbeat (PC Rust Motoru & Brave Eklentisi)
      if (method === "POST" && path === "/api/heartbeat") {
        const b = await request.json().catch(() => ({}));
        const wid = String(b.worker_id || "pc").slice(0, 32);
        const now = new Date().toISOString();
        await env.DB
          .prepare("INSERT INTO worker_heartbeats (worker_id, last_seen, meta_json) VALUES (?1, ?2, ?3) ON CONFLICT(worker_id) DO UPDATE SET last_seen = excluded.last_seen, meta_json = excluded.meta_json")
          .bind(wid, now, JSON.stringify(b.meta || {}))
          .run();
        return json({ ok: true, ts: now });
      }

      if (method === "GET" && path === "/api/health-status") {
        return json(await getHealthStatus(env.DB));
      }

      // Job Queue API
      if (method === "POST" && path === "/api/jobs") {
        const b = await request.json();
        const id = await enqueueJob(env.DB, b.kind || "scrape_url", b.target || "pc", b.payload || {});
        return json({ id, status: "pending" });
      }

      if (method === "GET" && path === "/api/jobs/next") {
        const worker = (url.searchParams.get("worker") || "pc").toLowerCase();
        // Clean stale running jobs older than 60s
        const cutoff = new Date(Date.now() - 60_000).toISOString();
        await env.DB
          .prepare("UPDATE scrape_jobs SET status = 'failed', error = 'Zaman aşımı' WHERE status = 'running' AND updated_at < ?1")
          .bind(cutoff)
          .run();

        const job = await env.DB
          .prepare("SELECT id, kind, target, payload_json FROM scrape_jobs WHERE status = 'pending' AND (target = ?1 OR target = 'any') ORDER BY id ASC LIMIT 1")
          .bind(worker)
          .first();

        if (!job) return json({ job: null });
        await env.DB
          .prepare("UPDATE scrape_jobs SET status = 'running', updated_at = ?1 WHERE id = ?2")
          .bind(new Date().toISOString(), job.id)
          .run();
        let payload = {};
        try {
          payload = JSON.parse(job.payload_json || "{}");
        } catch {}
        return json({ job: { id: job.id, kind: job.kind, target: job.target, payload } });
      }

      const jobMatch = path.match(/^\/api\/jobs\/(\d+)(?:\/(complete))?$/);
      if (jobMatch) {
        const jid = Number(jobMatch[1]);
        const action = jobMatch[2] || "";
        if (method === "GET" && !action) {
          const row = await env.DB.prepare("SELECT id, kind, target, status, result_json, error FROM scrape_jobs WHERE id = ?1").bind(jid).first();
          if (!row) return json({ error: "İş bulunamadı" }, 404);
          let result = null;
          try {
            result = JSON.parse(row.result_json || "{}");
          } catch {}
          return json({ ...row, result });
        }

        if (method === "POST" && action === "complete") {
          const b = await request.json().catch(() => ({}));
          const now = new Date().toISOString();

          // PC WAF'a takıldıysa işi Brave eklentisine yükselt (Katman 2 -> Katman 3)
          if (b.escalate_to_brave) {
            await env.DB
              .prepare("UPDATE scrape_jobs SET target = 'brave', status = 'pending', error = ?1, updated_at = ?2 WHERE id = ?3")
              .bind(String(b.error || "WAF — Brave'e aktarıldı"), now, jid)
              .run();
            if (b.product_id) {
              await env.DB
                .prepare("UPDATE products SET last_scrape_status = 'waiting_brave', last_scrape_at = ?1 WHERE id = ?2")
                .bind(now, Number(b.product_id))
                .run();
            }
            return json({ ok: true, escalated: "brave" });
          }

          const status = b.ok ? "done" : "failed";
          await env.DB
            .prepare("UPDATE scrape_jobs SET status = ?1, result_json = ?2, error = ?3, updated_at = ?4 WHERE id = ?5")
            .bind(status, JSON.stringify(b.result || {}), String(b.error || ""), now, jid)
            .run();

          // İş sonucu bir ürün kazıması veya çapraz mağaza teklifiyse D1'e işle!
          const jobRow = await env.DB.prepare("SELECT kind, payload_json FROM scrape_jobs WHERE id = ?1").bind(jid).first();
          let jobPayload = {};
          try {
            jobPayload = JSON.parse(jobRow?.payload_json || "{}");
          } catch {}

          if (b.ok && b.result) {
            const rates = await fetchMarketRates();
            if (jobRow?.kind === "scrape_url" || jobRow?.kind === "refresh_product") {
              const r = b.result;
              if (r.price_try > 0 || r.title) {
                const pid = await upsertProduct(env.DB, {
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
                });
                // Ek teklifler (ör. Akakçe çoklu satıcı)
                if (Array.isArray(r.offers) && pid) {
                  for (const ofr of r.offers.slice(0, 12)) {
                    if (Number(ofr.price_try) > 0) {
                      await env.DB
                        .prepare("DELETE FROM offers WHERE product_id = ?1 AND lower(store_name) = lower(?2)")
                        .bind(pid, ofr.store_name)
                        .run();
                      await env.DB
                        .prepare("INSERT INTO offers (product_id, store_name, seller_name, price_try, shipping_try, in_stock, url, updated_at) VALUES (?1, ?2, ?3, ?4, 0, 1, ?5, ?6)")
                        .bind(pid, ofr.store_name, ofr.seller_name || ofr.store_name, Number(ofr.price_try), ofr.url || jobPayload.url || "", now)
                        .run();
                    }
                  }
                }
              }
            } else if (jobRow?.kind === "cross_store" && jobPayload.product_id && Array.isArray(b.result.offers)) {
              const pid = Number(jobPayload.product_id);
              for (const ofr of b.result.offers.slice(0, 6)) {
                if (Number(ofr.price_try) > 0) {
                  await env.DB
                    .prepare("DELETE FROM offers WHERE product_id = ?1 AND lower(store_name) = lower(?2)")
                    .bind(pid, ofr.store_name)
                    .run();
                  await env.DB
                    .prepare("INSERT INTO offers (product_id, store_name, seller_name, price_try, shipping_try, in_stock, url, updated_at) VALUES (?1, ?2, ?3, ?4, 0, 1, ?5, ?6)")
                    .bind(pid, ofr.store_name, ofr.seller_name || ofr.store_name, Number(ofr.price_try), ofr.url || "", now)
                    .run();
                }
              }
            } else if (jobRow?.kind === "sniper_scan" && Array.isArray(b.result.listings)) {
              const maxP = Number(jobPayload.max_price_try || 0);
              const hits = b.result.listings.filter((l) => Number(l.price_try) > 0 && (!maxP || Number(l.price_try) <= maxP));
              if (hits.length > 0) {
                const top = hits[0];
                await sendAlerts(
                  env.DB,
                  `🎯 2. El Sniper Yakaladı: ${jobPayload.query}`,
                  `${top.title} — ${Number(top.price_try).toLocaleString("tr-TR")} ₺ (${top.platform || "2. El"})`,
                  top.url || ""
                );
              }
              if (jobPayload.watch_id) {
                await env.DB.prepare("UPDATE sniper_watches SET last_checked = ?1 WHERE id = ?2").bind(now, Number(jobPayload.watch_id)).run();
              }
            }
          } else if (!b.ok && jobPayload.product_id) {
            await env.DB
              .prepare("UPDATE products SET last_scrape_status = ?1, last_scrape_at = ?2 WHERE id = ?3")
              .bind(String(b.error || "failed").slice(0, 60), now, Number(jobPayload.product_id))
              .run();
          }

          return json({ ok: true });
        }
      }

      if (method === "GET" && path === "/api/rates") {
        return json(await fetchMarketRates());
      }

      if (method === "GET" && path === "/api/folders") {
        return json(await listFolders(env.DB));
      }

      if (method === "POST" && path === "/api/folders") {
        const body = await request.json();
        const name = String(body.name || "").trim();
        if (!name) return json({ error: "Klasör adı boş olamaz" }, 400);
        const res = await env.DB.prepare("INSERT INTO folders (name) VALUES (?1)").bind(name).run();
        return json({ id: res.meta?.last_row_id });
      }

      if (method === "GET" && path === "/api/products") {
        const products = await listProducts(env.DB);
        const hideSecret = url.searchParams.get("who")?.toLowerCase() === "ilayda";
        return json(hideSecret ? products.filter((p) => !p.is_secret_gift) : products);
      }

      // Web/iPhone Live Search -> Delegates to PC Ev-IP via D1 Job Queue!
      if (method === "GET" && path === "/api/search") {
        const q = (url.searchParams.get("q") || "").trim();
        if (q.length < 2) return json([]);
        const health = await getHealthStatus(env.DB);
        if (health.pc_online) {
          const jid = await enqueueJob(env.DB, "search", "pc", { query: q });
          const waited = await waitForJob(env.DB, jid, 8500);
          if (waited.status === "done" && Array.isArray(waited.result?.items)) {
            return json(waited.result.items);
          }
        }
        return json([]);
      }

      if (method === "POST" && path === "/api/track-candidate") {
        const b = await request.json();
        const rates = await fetchMarketRates();
        const pid = await upsertProduct(env.DB, {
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
        // Çapraz Mağaza Model Kodu Eşleştirme işini kuyruğa at!
        const mc = extractModelCode(b.title || "");
        if (mc && pid) {
          await enqueueJob(env.DB, "cross_store", "pc", { product_id: pid, model_code: mc, title: b.title || "" });
        }
        return json({ id: pid });
      }

      // 3-Layer Universal Link Tracker (Works from iPhone/Web for ANY store or random boutique!)
      if (method === "POST" && path === "/api/track-url") {
        const b = await request.json();
        const targetUrl = String(b.url || "").trim();
        if (!targetUrl.startsWith("http")) return json({ error: "Geçerli http/https linki gir." }, 400);
        const folderId = Number(b.folderId || b.folder_id || 1);
        const rates = await fetchMarketRates();
        const host = new URL(targetUrl).hostname.replace(/^www\./, "");

        // Katman 1: Önce WAF listesinde değilse hızlı bulut çıkarıcıyı dene (~1 sn)
        if (!isWafHost(targetUrl)) {
          const l1 = await scrapeLayer1(targetUrl);
          if (l1.ok && l1.price_try > 0) {
            const pid = await upsertProduct(env.DB, {
              folder_id: folderId,
              title: l1.title,
              image_url: l1.image_url,
              primary_url: targetUrl,
              store_name: l1.store_name,
              seller_name: l1.store_name,
              price_try: l1.price_try,
              usd_rate: rates.usd_try,
              source: l1.source,
              sizes: l1.sizes,
              scrape_status: "ok",
              scrape_source: l1.source,
            });
            const mc = extractModelCode(l1.title);
            if (mc && pid) {
              await enqueueJob(env.DB, "cross_store", "pc", { product_id: pid, model_code: mc, title: l1.title });
            }
            return json({ id: pid, mode: l1.source });
          }
        }

        // Katman 2/3: Anında kartı oluştur + PC veya Brave iş kuyruğuna at!
        const targetWorker = isWafHost(targetUrl) ? "brave" : "pc";
        const pid = await upsertProduct(env.DB, {
          folder_id: folderId,
          title: `${host} — taranıyor...`,
          image_url: "",
          primary_url: targetUrl,
          store_name: host,
          seller_name: host,
          price_try: 0,
          usd_rate: rates.usd_try,
          source: "queued",
          scrape_status: targetWorker === "brave" ? "waiting_brave" : "waiting_pc",
          scrape_source: targetWorker,
        });
        const jid = await enqueueJob(env.DB, "scrape_url", targetWorker, {
          product_id: pid,
          folder_id: folderId,
          url: targetUrl,
        });
        // Kısa süre bekle (PC/Brave açıksa 3-5 sn içinde bitmiş olur!)
        await waitForJob(env.DB, jid, 5500);
        return json({ id: pid, queued_for: targetWorker });
      }

      if (method === "POST" && path === "/api/products/freeze-snapshots") {
        const products = await listProducts(env.DB);
        const now = new Date().toISOString();
        let count = 0;
        for (const p of products) {
          if (p.best_new_try > 0) {
            await env.DB
              .prepare("UPDATE products SET snapshot_price_try = ?1, snapshot_at = ?2 WHERE id = ?3")
              .bind(p.best_new_try, now, p.id)
              .run();
            count++;
          }
        }
        return json({ count });
      }

      const prodMatch = path.match(/^\/api\/products\/(\d+)(?:\/([a-z-]+))?$/);
      if (prodMatch) {
        const pid = Number(prodMatch[1]);
        const action = prodMatch[2] || "";

        if (method === "DELETE" && !action) {
          await env.DB.prepare("DELETE FROM products WHERE id = ?1").bind(pid).run();
          return json({ ok: true });
        }

        if (method === "POST" && action === "refresh") {
          const row = await env.DB.prepare("SELECT folder_id, primary_url, title FROM products WHERE id = ?1").bind(pid).first();
          if (!row?.primary_url) return json({ error: "Ürün bulunamadı" }, 404);
          const rates = await fetchMarketRates();

          if (!isWafHost(row.primary_url)) {
            const l1 = await scrapeLayer1(row.primary_url);
            if (l1.ok && l1.price_try > 0) {
              await upsertProduct(env.DB, {
                folder_id: row.folder_id,
                title: l1.title || row.title,
                image_url: l1.image_url,
                primary_url: row.primary_url,
                store_name: l1.store_name,
                seller_name: l1.store_name,
                price_try: l1.price_try,
                usd_rate: rates.usd_try,
                source: l1.source,
                sizes: l1.sizes,
                scrape_status: "ok",
                scrape_source: l1.source,
              });
              return json({ message: `Güncellendi: ${l1.price_try.toLocaleString("tr-TR")} ₺` });
            }
          }

          const targetWorker = isWafHost(row.primary_url) ? "brave" : "pc";
          const jid = await enqueueJob(env.DB, "refresh_product", targetWorker, {
            product_id: pid,
            folder_id: row.folder_id,
            url: row.primary_url,
            title: row.title,
          });
          const waited = await waitForJob(env.DB, jid, 7000);
          if (waited.status === "done" && waited.result?.price_try > 0) {
            return json({ message: `Güncellendi (${targetWorker}): ${Number(waited.result.price_try).toLocaleString("tr-TR")} ₺` });
          }
          return json({ message: `${targetWorker === "brave" ? "Brave eklentisi" : "PC motoru"} kuyruğuna alındı (arka planda güncellenecek).` });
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
          const col = String(b.who || "").toLowerCase() === "ilayda" ? "vote_ilayda" : "vote_metehan";
          const v = ["buy", "wait", "pass"].includes(String(b.vote || "").toLowerCase()) ? String(b.vote).toLowerCase() : "";
          await env.DB.prepare(`UPDATE products SET ${col} = ?1 WHERE id = ?2`).bind(v, pid).run();
          if (b.note !== undefined && b.note !== null) {
            await env.DB.prepare("UPDATE products SET shared_note = ?1 WHERE id = ?2").bind(String(b.note).trim(), pid).run();
          }
          return json({ ok: true });
        }

        if (method === "POST" && action === "vault") {
          const u = await request.json();
          await env.DB
            .prepare(`UPDATE products SET
              is_secret_gift = ?1, cargo_company = ?2, cargo_tracking_no = ?3,
              warranty_months = ?4, receipt_note = ?5, batch_code = ?6,
              pao_months = ?7, foreign_eur_price = ?8
              WHERE id = ?9`)
            .bind(
              u.is_secret_gift ? 1 : 0, u.cargo_company || "", u.cargo_tracking_no || "",
              Number(u.warranty_months ?? 24), u.receipt_note || "", u.batch_code || "",
              Number(u.pao_months ?? 24), u.foreign_eur_price ?? null, pid
            )
            .run();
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
            await env.DB.prepare("UPDATE products SET purchased_price_try = ?1, purchased_at = ?2 WHERE id = ?3")
              .bind(Number(b.priceTry), new Date().toISOString(), pid).run();
          } else {
            await env.DB.prepare("UPDATE products SET purchased_price_try = NULL, purchased_at = NULL WHERE id = ?1").bind(pid).run();
          }
          return json({ ok: true });
        }

        if (method === "POST" && action === "move") {
          const b = await request.json();
          await env.DB.prepare("UPDATE products SET folder_id = ?1 WHERE id = ?2").bind(Number(b.folderId || 1), pid).run();
          return json({ ok: true });
        }
      }

      // 2. El Sniper Watchlist
      if (method === "GET" && path === "/api/sniper") {
        const rows = (await env.DB.prepare("SELECT * FROM sniper_watches ORDER BY id DESC").all()).results || [];
        return json(rows);
      }

      if (method === "POST" && path === "/api/sniper") {
        const b = await request.json();
        const q = String(b.query || "").trim();
        if (q.length < 2) return json({ error: "Arama kelimesi çok kısa" }, 400);
        const now = new Date().toISOString();
        const res = await env.DB
          .prepare("INSERT INTO sniper_watches (query, platform, max_price_try, min_discount_pct, active, created_at) VALUES (?1, ?2, ?3, ?4, 1, ?5)")
          .bind(q, b.platform || "Sahibinden", b.max_price_try ? Number(b.max_price_try) : null, Number(b.min_discount_pct || 20), now)
          .run();
        const wid = res.meta?.last_row_id;
        await enqueueJob(env.DB, "sniper_scan", "brave", {
          watch_id: wid,
          query: q,
          platform: b.platform || "Sahibinden",
          max_price_try: b.max_price_try ? Number(b.max_price_try) : null,
        });
        return json({ id: wid });
      }

      const sniperMatch = path.match(/^\/api\/sniper\/(\d+)$/);
      if (method === "DELETE" && sniperMatch) {
        await env.DB.prepare("DELETE FROM sniper_watches WHERE id = ?1").bind(Number(sniperMatch[1])).run();
        return json({ ok: true });
      }

      if (method === "POST" && path === "/api/notifications/test") {
        const sent = await sendAlerts(
          env.DB,
          "Hayye Market v5.0 Bildirim Testi",
          "Bulut bildirim hattı aktif! Fiyat düşüşleri ve 2. El Sniper alarmları buraya düşecek.",
          "https://hayye-market.kami-metehan.workers.dev"
        );
        return json({ message: sent.length ? `Gönderildi: ${sent.join(", ")}` : "Önce Telegram, ntfy veya Discord ayarı gir." });
      }

      if (method === "POST" && path === "/api/used") {
        const req = await request.json();
        const now = new Date().toISOString();
        const res = await env.DB
          .prepare(`INSERT INTO used_listings (product_id, platform, title, price_try, city, seller_name, param_guvende, has_invoice_box, photo_count, url, updated_at)
                    VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)`)
          .bind(
            req.product_id, req.platform || "Sahibinden", req.title, Number(req.price_try),
            req.city || "İstanbul", req.seller_name || "Bireysel",
            req.param_guvende ? 1 : 0, req.has_invoice_box ? 1 : 0,
            Number(req.photo_count || 3), req.url || "", now
          )
          .run();
        return json({ id: res.meta?.last_row_id });
      }

      const usedMatch = path.match(/^\/api\/used\/(\d+)$/);
      if (method === "DELETE" && usedMatch) {
        await env.DB.prepare("DELETE FROM used_listings WHERE id = ?1").bind(Number(usedMatch[1])).run();
        return json({ ok: true });
      }

      if (method === "GET" && path === "/api/discover-archive") {
        const rows = (await env.DB.prepare("SELECT * FROM discover_archive ORDER BY seen_at DESC LIMIT 80").all()).results || [];
        return json(rows);
      }

      if (method === "GET" && path === "/api/discover") {
        const rows = (await env.DB.prepare("SELECT * FROM discover_archive ORDER BY seen_at DESC LIMIT 40").all()).results || [];
        return json(rows.map((r) => ({
          id: r.deal_id, title: r.title, brand: r.brand, category: r.category,
          price_try: Number(r.price_try), drop_pct: Number(r.drop_pct), image_url: "",
          url: r.url, source: "Bulut Arşiv", offer_count: 1, heat_score: 75,
          is_flash_error: false, is_new: false, badge: r.drop_pct ? `-%${Math.round(r.drop_pct)}` : "FIRSAT",
        })));
      }

      if (method === "GET" && path === "/api/events") {
        const [evRes, vRes] = await Promise.all([
          env.DB.prepare("SELECT * FROM webview_events ORDER BY updated_at DESC LIMIT 120").all(),
          env.DB.prepare("SELECT * FROM event_votes").all(),
        ]);
        const vMap = new Map((vRes.results || []).map((v) => [v.event_id, v]));
        return json((evRes.results || []).map((e) => {
          const v = vMap.get(e.id);
          return {
            ...e,
            matches_radar: false,
            vote_metehan: v?.vote_metehan || "",
            vote_ilayda: v?.vote_ilayda || "",
            ticket_bought: Boolean(v?.ticket_bought),
          };
        }));
      }

      if (method === "POST" && path === "/api/events/vote") {
        const b = await request.json();
        await env.DB
          .prepare("INSERT OR IGNORE INTO event_votes (event_id, vote_metehan, vote_ilayda, ticket_bought) VALUES (?1, '', '', 0)")
          .bind(b.eventId)
          .run();
        if (b.who) {
          const col = String(b.who).toLowerCase() === "ilayda" ? "vote_ilayda" : "vote_metehan";
          await env.DB.prepare(`UPDATE event_votes SET ${col} = ?1 WHERE event_id = ?2`).bind(b.vote || "", b.eventId).run();
        }
        if (b.ticketBought !== undefined && b.ticketBought !== null) {
          await env.DB.prepare("UPDATE event_votes SET ticket_bought = ?1 WHERE event_id = ?2").bind(b.ticketBought ? 1 : 0, b.eventId).run();
        }
        return json({ ok: true });
      }

      if (method === "GET" && path === "/api/settings") {
        return json(await loadSettings(env.DB));
      }

      if (method === "POST" && path === "/api/settings") {
        const s = await request.json();
        const pairs = [
          ["discord_webhook", s.discord_webhook ?? ""],
          ["telegram_bot_token", s.telegram_bot_token ?? ""],
          ["telegram_chat_id", s.telegram_chat_id ?? ""],
          ["ntfy_topic", s.ntfy_topic ?? ""],
          ["refresh_interval_min", String(s.refresh_interval_min ?? 45)],
          ["cloudflare_tunnel_url", s.cloudflare_tunnel_url ?? DEFAULT_SETTINGS.cloudflare_tunnel_url],
          ["cloudflare_tunnel_token", s.cloudflare_tunnel_token ?? ""],
          ["cloudflare_worker_key", s.cloudflare_worker_key ?? ""],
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
          await env.DB
            .prepare("INSERT INTO settings (key, val) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET val = excluded.val")
            .bind(k, String(v))
            .run();
        }
        return json({ ok: true });
      }

      if (method === "POST" && path === "/api/theme") {
        const b = await request.json();
        await env.DB
          .prepare("INSERT INTO settings (key, val) VALUES ('active_theme', ?1) ON CONFLICT(key) DO UPDATE SET val = excluded.val")
          .bind(String(b.theme || "obsidian-aurora"))
          .run();
        return json({ ok: true });
      }

      if (method === "GET" && path === "/api/saved-total") {
        const row = await env.DB.prepare("SELECT val FROM settings WHERE key = 'saved_total_try'").first();
        return json({ total: Number(row?.val || 0) });
      }

      if (method === "POST" && path === "/api/saved-total") {
        const b = await request.json();
        const row = await env.DB.prepare("SELECT val FROM settings WHERE key = 'saved_total_try'").first();
        const next = Math.round(Number(row?.val || 0) + Math.max(0, Number(b.deltaTry || 0)));
        await env.DB
          .prepare("INSERT INTO settings (key, val) VALUES ('saved_total_try', ?1) ON CONFLICT(key) DO UPDATE SET val = excluded.val")
          .bind(String(next))
          .run();
        return json({ total: next });
      }

      if (method === "GET" && path === "/api/sessions") {
        const rows = (await env.DB.prepare("SELECT * FROM webview_sessions").all()).results || [];
        return json(rows);
      }

      // Brave Extension & PC App -> Cloud D1 direct product/offer push
      if (method === "POST" && path === "/api/sync/push") {
        const b = await request.json();
        const rates = await fetchMarketRates();
        let synced = 0;
        if (Array.isArray(b.products)) {
          for (const p of b.products) {
            const pid = await upsertProduct(env.DB, {
              folder_id: p.folder_id || 1,
              title: p.title,
              image_url: p.image_url || "",
              primary_url: p.primary_url || p.url || "",
              store_name: p.store_name || "PC Senkron",
              seller_name: p.seller_name || p.store_name || "PC Senkron",
              price_try: Number(p.price_try || 0),
              usd_rate: rates.usd_try,
              source: p.source || "pc_sync",
              sizes: p.sizes || [],
              scrape_status: "ok",
              scrape_source: p.source || "pc_sync",
            });
            if (p.custom_css_selector && pid) {
              await env.DB.prepare("UPDATE products SET custom_css_selector = ?1 WHERE id = ?2").bind(p.custom_css_selector, pid).run();
            }
            synced++;
          }
        }
        return json({ ok: true, synced });
      }

      // Static SPA assets
      if (env.ASSETS) {
        if (path === "/app" || path === "/app/") {
          return env.ASSETS.fetch(new Request(new URL("/", request.url), request));
        }
        return env.ASSETS.fetch(request);
      }
      return new Response("Not Found", { status: 404 });
    } catch (err) {
      return json({ error: String(err?.message || err) }, 500);
    }
  },
};
