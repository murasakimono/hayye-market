// Hayye Market v5.0.0 — Brave Aktif Arka Plan Kazıyıcı (Katman 3: Gerçek Tarayıcı Oturumu)
// WAF'lı devler (Trendyol, Hepsiburada, Sahibinden, Zara, Sephora, Dolap, Passo) ve rastgele butikler için
// Cloudflare D1 iş kuyruğunu yoklar, pasif sekmede gerçek DOM'dan fiyat/fotoğraf/beden okuyup kapatır.

const CLOUD_API = "https://hayyemarket.com";
let busy = false;
let lastHeartbeat = 0;

// Güvenlik kara listesi: alışveriş siteleri ve rastgele butikler %100 açık kalır;
// yerel ağ, banka, e-devlet, mail ve yönetim panelleri asla arka sekmede açılmaz.
const BLOCKED_HOSTS = [
  "localhost", "127.0.0.1", "0.0.0.0",
  "garantibbva.com.tr", "ziraatbank.com.tr", "isbank.com.tr", "yapikredi.com.tr",
  "akbank.com", "halkbank.com.tr", "vakifbank.com.tr", "enpara.com", "papara.com",
  "turkiye.gov.tr", "mail.google.com", "accounts.google.com", "dash.cloudflare.com",
  "github.com", "myaccount.google.com",
];

function isBlockedUrl(urlStr) {
  try {
    const u = new URL(urlStr);
    if (u.protocol !== "https:") return true;
    const h = u.hostname.toLowerCase();
    if (/^(10\.|127\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)) return true;
    return BLOCKED_HOSTS.some((b) => h === b || h.endsWith("." + b));
  } catch {
    return true;
  }
}

async function ensureWorkerKey() {
  try {
    const st = await chrome.storage.local.get(["hayye_worker_key"]);
    const existing = String(st?.hayye_worker_key || "").trim();
    if (existing) return existing;
    const r = await fetch("http://127.0.0.1:47821/local-worker-key");
    if (r.ok) {
      const j = await r.json();
      if (j?.key) {
        await chrome.storage.local.set({ hayye_worker_key: j.key });
        return String(j.key).trim();
      }
    }
  } catch {}
  return "";
}

async function getWorkerHeaders() {
  try {
    const key = await ensureWorkerKey();
    return key ? { "Content-Type": "application/json", "X-Worker-Key": key } : { "Content-Type": "application/json" };
  } catch {
    return { "Content-Type": "application/json" };
  }
}

chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch(() => {});

// F-8.3: Sekmedeki URL Hayye'de takipteyse eklenti simgesinde yeşil "✓" rozeti göster
let trackedUrlsCache = new Set();
let trackedCacheAt = 0;
async function updateTabBadge(tabId, urlStr) {
  if (!urlStr || !urlStr.startsWith("http")) {
    chrome.action.setBadgeText({ tabId, text: "" }).catch(() => {});
    return;
  }
  try {
    if (Date.now() - trackedCacheAt > 120_000) {
      const st = await chrome.storage.local.get(["hayye_auth_token"]);
      const tok = st?.hayye_auth_token;
      if (tok) {
        const r = await fetch(`${CLOUD_API}/api/products`, { headers: { Authorization: `Bearer ${tok}` } });
        if (r.ok) {
          const list = await r.json();
          trackedUrlsCache = new Set((Array.isArray(list) ? list : []).map((p) => String(p.primary_url || "").split("?")[0].replace(/\/$/, "")));
          trackedCacheAt = Date.now();
        }
      }
    }
    const clean = urlStr.split("?")[0].replace(/\/$/, "");
    if (trackedUrlsCache.has(clean)) {
      chrome.action.setBadgeText({ tabId, text: "✓" }).catch(() => {});
      chrome.action.setBadgeBackgroundColor({ tabId, color: "#10B981" }).catch(() => {});
    } else {
      chrome.action.setBadgeText({ tabId, text: "" }).catch(() => {});
    }
  } catch {}
}
chrome.tabs.onUpdated.addListener((tabId, info, tab) => {
  if (info.status === "complete" && tab?.url) updateTabBadge(tabId, tab.url);
});
chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  try {
    const tab = await chrome.tabs.get(tabId);
    if (tab?.url) updateTabBadge(tabId, tab.url);
  } catch {}
});

// Sayfa içi "Kaydet" butonundan doğrudan Bulut D1'e kayıt (Tek Doğruluk Kaynağı)
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === "HAYYE_WAKE") {
    lastHeartbeat = 0;
    tick().then(() => sendResponse({ ok: true })).catch(() => sendResponse({ ok: false }));
    return true;
  }
  if (msg?.type === "HAYYE_BRIDGE_POST" && msg.path) {
    (async () => {
      try {
        const cleanPath = String(msg.path).startsWith("/") ? msg.path : `/${msg.path}`;
        const r = await fetch(`http://127.0.0.1:47821${cleanPath}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(msg.body || {}),
        });
        const data = await r.json().catch(() => ({}));
        sendResponse({ ok: r.ok, data });
      } catch {
        sendResponse({ ok: false, error: "bridge_offline" });
      }
    })();
    return true;
  }
  if (msg?.type === "HAYYE_SAVE_CLOUD" && msg.product) {
    (async () => {
      try {
        const st = await chrome.storage.local.get(["hayye_auth_token", "hayye_worker_key"]);
        const tok = String(st?.hayye_auth_token || "").trim();
        const wkey = String(st?.hayye_worker_key || "").trim();
        const headers = { "Content-Type": "application/json" };
        if (tok) headers["Authorization"] = `Bearer ${tok}`;
        if (wkey) headers["X-Worker-Key"] = wkey;
        const r = tok
          ? await fetch(`${CLOUD_API}/api/track-url`, {
              method: "POST",
              headers,
              body: JSON.stringify({ folderId: 1, url: msg.product.url }),
            })
          : await fetch(`${CLOUD_API}/api/sync/push`, {
              method: "POST",
              headers,
              body: JSON.stringify({ products: [{ ...msg.product, primary_url: msg.product.url }] }),
            });
        if (r.ok) sendResponse({ ok: true });
        else sendResponse({ ok: false, error: r.status === 401 ? "Yan panelden giriş yapın" : `HTTP ${r.status}` });
      } catch {
        sendResponse({ ok: false, error: "Bulut bağlantı hatası" });
      }
    })();
    return true;
  }
});

chrome.alarms.create("hayye-poll", { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "hayye-poll") {
    tick();
  }
});

// Aktifken her 8 saniyede bir kuyruğu kontrol et (Workers Paid hızlı mod)
setInterval(() => {
  tick();
}, 8000);

tick();

async function sendHeartbeat() {
  const now = Date.now();
  if (now - lastHeartbeat < 60000) return;
  lastHeartbeat = now;
  try {
    const headers = await getWorkerHeaders();
    await fetch(`${CLOUD_API}/api/heartbeat`, {
      method: "POST",
      headers,
      body: JSON.stringify({ worker_id: "brave", meta: { version: "9.4.0" } }),
    });
  } catch {}
}

async function tick() {
  await sendHeartbeat();
  if (busy) return;
  busy = true;
  try {
    const headers = await getWorkerHeaders();
    const resp = await fetch(`${CLOUD_API}/api/jobs/next?worker=brave`, { headers });
    if (!resp.ok) return;
    const data = await resp.json();
    const job = data?.job;
    if (!job) return;
    await runJob(job);
  } catch {
  } finally {
    busy = false;
  }
}

function extractCargoStatus() {
  const txt = (document.body?.innerText || "").replace(/\s+/g, " ").trim();
  if (!txt || txt.length < 20) return { ok: false };
  if (/robot|captcha|doğrulama kodu|güvenlik kodu/i.test(txt) && txt.length < 600) {
    return { ok: false, captcha: true };
  }
  let status = "Transferde";
  if (/teslim\s*edildi|delivered/i.test(txt)) status = "Teslim Edildi";
  else if (/da[gğ][ıi]t[ıi]mda|kurye.*da[gğ][ıi]t|out for delivery/i.test(txt)) status = "Dağıtımda";
  else if (/kargoya\s*verildi|kabul\s*edildi|al[ıi]nd[ıi]/i.test(txt)) status = "Kargoya Verildi";
  const snippet = txt.slice(0, 180);
  return { ok: true, cargo_status: status, cargo_detail: `Brave canlı okuma: ${snippet}` };
}

function buildSniperUrl(query, platform) {
  const q = encodeURIComponent(query);
  const p = String(platform || "Sahibinden").toLowerCase();
  if (p.includes("dolap")) return `https://dolap.com/ara?q=${q}`;
  if (p.includes("letgo")) return `https://www.letgo.com/arama?q=${q}`;
  return `https://www.sahibinden.com/kelime-ile-arama?query_text=${q}&sorting=price_asc`;
}

function waitTabComplete(tabId, timeoutMs = 15000) {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      chrome.tabs.onUpdated.removeListener(listener);
      resolve();
    };
    const listener = (id, info) => {
      if (id === tabId && info.status === "complete") finish();
    };
    chrome.tabs.onUpdated.addListener(listener);
    setTimeout(finish, timeoutMs);
  });
}

async function runJob(job) {
  const payload = job.payload || {};
  const targetUrl =
    job.kind === "sniper_scan"
      ? buildSniperUrl(payload.query || "", payload.platform)
      : payload.url;

  if (!targetUrl || isBlockedUrl(targetUrl)) {
    await completeJob(job.id, { ok: false, error: "Güvenlik politikası: bu adres arka sekmede açılamaz." });
    return;
  }

  let tabId = null;
  try {
    const tab = await chrome.tabs.create({ url: targetUrl, active: false });
    tabId = tab.id;
    await waitTabComplete(tabId, 16000);
    // SPA/React hydration için kısa bekleme
    await new Promise((r) => setTimeout(r, 2400));

    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId },
      func:
        job.kind === "sniper_scan"
          ? extractSniperListings
          : job.kind === "cargo_track"
          ? extractCargoStatus
          : extractUniversalProduct,
      args: [targetUrl],
    });

    if (result?.captcha) {
      await completeJob(job.id, {
        ok: false,
        error: "Doğrulama gerekiyor — Brave'de 1 kez aç",
      });
    } else if (result?.ok) {
      await completeJob(job.id, { ok: true, result });
    } else {
      await completeJob(job.id, {
        ok: false,
        error: result?.error || "DOM'dan fiyat okunamadı",
      });
    }
  } catch (e) {
    await completeJob(job.id, { ok: false, error: String(e?.message || e) });
  } finally {
    if (tabId !== null) {
      chrome.tabs.remove(tabId).catch(() => {});
    }
  }
}

async function completeJob(jobId, body) {
  try {
    const headers = await getWorkerHeaders();
    await fetch(`${CLOUD_API}/api/jobs/${jobId}/complete`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
  } catch {}
}

// Sayfa içinde çalışan Evrensel Ürün + Rastgele Butik Akıllı DOM Çıkarıcı
function extractUniversalProduct(pageUrl) {
  const textTop = (document.body?.innerText || "").slice(0, 1500);
  if (/robot olmadığınızı|olağan dışı trafik|just a moment|verify you are human|hcaptcha|turnstile/i.test(textTop) && document.body.innerText.length < 2500) {
    return { ok: false, captcha: true };
  }

  const parsePrice = (raw) => {
    if (!raw) return 0;
    const m = String(raw).replace(/\s+/g, " ").match(/([0-9]{1,3}(?:\.[0-9]{3})+|[0-9]{2,7})(?:,([0-9]{1,2}))?/);
    if (!m) return 0;
    const val = parseFloat(`${m[1].replace(/\./g, "")}.${m[2] || "00"}`);
    return Number.isFinite(val) && val >= 5 && val <= 50000000 ? val : 0;
  };

  const host = location.hostname.replace(/^www\./, "");
  let title =
    document.querySelector('meta[property="og:title"]')?.getAttribute("content")?.trim() ||
    document.querySelector("h1")?.innerText?.trim() ||
    document.title.trim();

  let imageUrl =
    document.querySelector('meta[property="og:image"]')?.getAttribute("content")?.trim() || "";

  let priceTry = 0;

  // 1. Site-özel yüksek doğruluklu seçiciler
  const siteSelectors = [
    ".prc-dsc", ".prc-slg", ".product-price-container .discounted", // Trendyol
    '[data-test-id="price-current-price"]', "#offering-price", // Hepsiburada
    ".classifiedInfo h3", // Sahibinden
    ".money-amount__main", ".price-current__amount", // Zara / Inditex
    ".product-price", ".price-sales", // Sephora / Gratis
    ".a-price .a-offscreen", // Amazon
    ".product-list__price", ".pt_v9", ".pt_v8", // Vatan / Akakçe
  ];
  for (const sel of siteSelectors) {
    const el = document.querySelector(sel);
    if (el) {
      const p = parsePrice(el.textContent || "");
      if (p > 0) {
        priceTry = p;
        break;
      }
    }
  }

  // 2. JSON-LD
  if (!priceTry) {
    for (const sc of document.querySelectorAll('script[type="application/ld+json"]')) {
      try {
        const parsed = JSON.parse(sc.textContent || "");
        const items = Array.isArray(parsed) ? parsed : parsed["@graph"] || [parsed];
        for (const it of items) {
          if (String(it?.["@type"] || "").includes("Product")) {
            if (!title && it.name) title = String(it.name).trim();
            if (!imageUrl && it.image) {
              const pickImg = (v) => {
                if (!v) return "";
                if (typeof v === "string") {
                  const s = v.trim();
                  return s.startsWith("//") ? "https:" + s : s.startsWith("http") ? s : "";
                }
                if (Array.isArray(v)) {
                  for (const x of v) { const u = pickImg(x); if (u) return u; }
                  return "";
                }
                if (typeof v === "object") return pickImg(v.contentUrl) || pickImg(v.url) || pickImg(v.src) || pickImg(v.image) || "";
                return "";
              };
              imageUrl = pickImg(it.image);
            }
            const offers = Array.isArray(it.offers) ? it.offers : it.offers ? [it.offers] : [];
            for (const o of offers) {
              const p = Number(String(o?.price || o?.lowPrice || "").replace(",", "."));
              if (p > 0 && (!priceTry || p < priceTry)) priceTry = p;
            }
          }
        }
      } catch {}
    }
  }

  // 3. Rastgele Butik Akıllı DOM Fiyat Bulucu (üstü çizili eski fiyatları eler, Sepete Ekle'ye yakın büyük ₺ fiyatını seçer)
  if (!priceTry) {
    const buyBtn = Array.from(document.querySelectorAll("button, a")).find((el) =>
      /sepete ekle|hemen al|satın al|add to cart|add to bag/i.test(el.innerText || "")
    );
    const buyRect = buyBtn ? buyBtn.getBoundingClientRect() : null;
    const candidates = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
    let node;
    let count = 0;
    while ((node = walker.nextNode()) && count < 2500) {
      count++;
      if (node.children.length > 2) continue;
      const txt = (node.innerText || "").trim();
      if (!txt || txt.length > 35 || !/(₺|\bTL\b)/i.test(txt)) continue;
      if (/taksit|ay\s*x|kargo|kupon|puan|indirim kodu/i.test(txt)) continue;
      const st = getComputedStyle(node);
      if (st.display === "none" || st.visibility === "hidden" || st.textDecorationLine.includes("line-through")) continue;
      const rect = node.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0 || rect.top > 1800) continue;
      const p = parsePrice(txt);
      if (!p) continue;
      const fontSize = parseFloat(st.fontSize) || 14;
      let score = fontSize * 2;
      if (buyRect) {
        const dist = Math.hypot(rect.left - buyRect.left, rect.top - buyRect.top);
        score += Math.max(0, 400 - dist) * 0.15;
      }
      candidates.push({ price: p, score });
    }
    candidates.sort((a, b) => b.score - a.score);
    if (candidates.length > 0) priceTry = candidates[0].price;
  }

  // 4. Ana ürün fotoğrafı fallback (en büyük görünür üst görsel)
  if (!imageUrl) {
    const imgs = Array.from(document.querySelectorAll("img"))
      .map((img) => {
        const r = img.getBoundingClientRect();
        return { src: img.currentSrc || img.src, area: r.width * r.height, top: r.top };
      })
      .filter((i) => i.src && i.src.startsWith("http") && i.area > 25000 && i.top < 1200)
      .sort((a, b) => b.area - a.area);
    if (imgs.length > 0) imageUrl = imgs[0].src;
  }

  // 5. Beden stokları (ikas __NEXT_DATA__ öncelikli, sonra sıkı sözlüklü DOM — "Ara/Diğer" asla girmez!)
  const sizes = [];
  const isValidSz = (raw) => {
    const up = String(raw || "").trim().replace(/\s+/g, " ").toUpperCase();
    if (!up || up.length > 16) return false;
    if (/^(XXS|XS|S|M|L|XL|XXL|2XL|3XL|4XL|XS\/S|S\/M|M\/L|L\/XL|XL\/XXL|SMALL|MEDIUM|LARGE|X LARGE|XX LARGE|STD|STANDART|TEK EBAT|ONE SIZE|OS)$/.test(up)) return true;
    if (/^(2[4-9]|3[0-9]|4[0-9]|5[0-2])(\.5|\/3[024])?$/.test(up)) return true;
    return false;
  };
  try {
    const ndEl = document.getElementById("__NEXT_DATA__");
    if (ndEl && ndEl.textContent) {
      const p = JSON.parse(ndEl.textContent)?.props?.pageProps?.pageSpecificData;
      if (p && Array.isArray(p.variants)) {
        for (const v of p.variants) {
          const lbl = (v.variantValues || []).map((x) => (x?.name || "").trim()).filter(Boolean).join(" / ");
          if (!lbl || sizes.some((s) => s.size === lbl)) continue;
          const total = Array.isArray(v.stocks) && v.stocks.length ? v.stocks.reduce((a, s) => a + Number(s?.stockCount || 0), 0) : Number(v.stock || 0);
          sizes.push({ size: lbl, in_stock: Boolean(v.isActive !== false && !v.deleted && (v.sellIfOutOfStock || total > 0)), variant_id: null, cart_url: null });
        }
      }
    }
  } catch {}
  if (sizes.length === 0) {
    const sizeEls = document.querySelectorAll('[class*="size"] button, [class*="beden"] button, .sp-itm, .size-selector-list__item');
    for (const el of Array.from(sizeEls).slice(0, 24)) {
      const label = (el.innerText || "").trim().split("\n")[0].replace(/haber ver|tükendi|yok/gi, "").trim();
      if (!isValidSz(label)) continue;
      const clsTxt = `${el.className || ""} ${el.innerText || ""}`;
      const disabled =
        el.disabled ||
        /disabled|out-of-stock|haber ver|yok|tükendi|sold/i.test(clsTxt) ||
        el.getAttribute("aria-disabled") === "true";
      if (!sizes.some((s) => s.size.toUpperCase() === label.toUpperCase())) {
        sizes.push({ size: label.toUpperCase(), in_stock: !disabled, variant_id: null, cart_url: null });
      }
    }
  }

  // 6. 3 Seviyeli Gerçek DOM Stok Tespiti (in_stock | low_stock | out_of_stock)
  let inStock = 1;
  let stockStatus = "in_stock";
  let stockNote = "";
  const bodyTop = (document.body?.innerText || "").slice(0, 6000);
  const allBtns = Array.from(document.querySelectorAll("button, a, [role='button']"));
  const hasActiveAddBtn = allBtns.some((el) => {
    const t = (el.innerText || "").trim();
    if (!/sepete ekle|add to cart|hemen al|satın al/i.test(t)) return false;
    const st = getComputedStyle(el);
    return st.display !== "none" && st.visibility !== "hidden" && !el.disabled && el.getAttribute("aria-disabled") !== "true";
  });
  const outBtn = allBtns.find((el) => /gelince haber ver|stoklar tükendi|stokta yok|stok yok|tükendi|satışta değil|bitti/i.test((el.innerText || "").trim()));
  const outMatch = bodyTop.match(/(stoklar\s+tükendi|gelince\s+haber\s+ver|stokta\s+yok|stok\s+yok|ürün\s+tükendi|satışta\s+değil)/i);
  const allSizesOut = sizes.length > 0 && sizes.every((s) => !s.in_stock);

  if ((!hasActiveAddBtn && (outBtn || outMatch)) || allSizesOut) {
    inStock = 0;
    stockStatus = "out_of_stock";
    stockNote = (outMatch?.[1] || outBtn?.innerText || "Stok Tükendi").trim().slice(0, 40);
  } else {
    const lowMatch = bodyTop.match(/\b(son\s+\d{1,2}\s+(?:ürün|adet)|tükenmek\s+üzere|tükeniyor)\b/i);
    if (lowMatch) {
      stockStatus = "low_stock";
      const lbl = lowMatch[1].trim();
      stockNote = lbl.charAt(0).toUpperCase() + lbl.slice(1);
    }
  }

  return {
    ok: priceTry > 0 || Boolean(title),
    title,
    image_url: imageUrl,
    price_try: priceTry,
    store_name: host,
    url: pageUrl,
    sizes,
    in_stock: inStock,
    stock_status: stockStatus,
    stock_note: stockNote,
    source: "brave_extension",
  };
}

// 2. El Sniper Tarayıcı (Sahibinden / Dolap / Letgo)
function extractSniperListings() {
  const textTop = (document.body?.innerText || "").slice(0, 1500);
  if (/robot olmadığınızı|olağan dışı trafik|just a moment|turnstile/i.test(textTop) && document.body.innerText.length < 2500) {
    return { ok: false, captcha: true };
  }
  const parsePrice = (raw) => {
    if (!raw) return 0;
    const m = String(raw).match(/([0-9]{1,3}(?:\.[0-9]{3})+|[0-9]{2,7})/);
    return m ? parseFloat(m[1].replace(/\./g, "")) : 0;
  };
  const listings = [];
  const rows = document.querySelectorAll("tr.searchResultsItem, .product-card, [data-testid*='listing']");
  for (const r of Array.from(rows).slice(0, 15)) {
    const a = r.querySelector("a.classifiedTitle, a[href]");
    const prEl = r.querySelector(".searchResultsPriceValue, [class*='price']");
    const title = (a?.innerText || "").trim();
    const price = parsePrice(prEl?.innerText || "");
    let href = a?.getAttribute("href") || "";
    if (href.startsWith("/")) href = location.origin + href;
    if (title.length > 3 && price > 0) {
      listings.push({
        title,
        price_try: price,
        url: href,
        platform: location.hostname.replace(/^www\./, ""),
      });
    }
  }
  return { ok: true, listings };
}
