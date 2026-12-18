// Hayye Market v10.8.0 — Faz B:
// N1: Mağaza Bazlı Beden Profili (user_store_sizes)
// N12: Ev Market Sepeti (marketfiyati.org.tr canlı fiyat + tek market vs bölünmüş sepet)
// N6: Şikayetvar Karnesi (store_complaints 7 gün D1 önbellekli)

export function normalizeStoreHost(raw) {
  const s = String(raw || "").trim().toLowerCase();
  if (!s) return "";
  try {
    const u = s.startsWith("http") ? new URL(s) : new URL(`https://${s.includes(".") ? s : `${s}.com`}`);
    return u.hostname.replace(/^www\./, "").replace(/^m\./, "");
  } catch {
    return s.replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0].slice(0, 60);
  }
}

export function detectApparelCategory(title, url = "") {
  const low = `${title || ""} ${url || ""}`.toLowerCase();
  if (/ayakkabı|sneaker|\bbot\b|loafer|çizme|terlik|sandalet|nike|adidas|lntstep|wunder|superstep|sneaksup/.test(low)) return "shoe";
  if (/pantolon|jean|şort|etek|eşofman altı|tayt|denim|trouser/.test(low)) return "bottom";
  if (/tişört|tshirt|kazak|hoodie|sweat|gömlek|ceket|mont|bluz|hırka|elbise|triko|yelek|kaban|trench/.test(low)) return "top";
  return "";
}

export async function resolveStoreWatchSize(db, userId, title, primaryUrl) {
  const cat = detectApparelCategory(title, primaryUrl);
  if (!cat) return "";
  const host = normalizeStoreHost(primaryUrl);
  if (host) {
    const storeRow = await db
      .prepare("SELECT size_label FROM user_store_sizes WHERE user_id = ?1 AND store_host = ?2 AND category = ?3")
      .bind(userId, host, cat)
      .first()
      .catch(() => null);
    if (storeRow?.size_label) return String(storeRow.size_label);
  }
  const sp = await db
    .prepare("SELECT top_size, bottom_size, shoe_size FROM user_size_profile WHERE user_id = ?1")
    .bind(userId)
    .first()
    .catch(() => null);
  if (!sp) return "";
  return cat === "shoe" ? sp.shoe_size || "" : cat === "bottom" ? sp.bottom_size || "" : sp.top_size || "";
}

function marketDisplayName(raw) {
  const k = String(raw || "").toLowerCase();
  if (k.includes("migros")) return "Migros";
  if (k.includes("carrefour")) return "CarrefourSA";
  if (k.includes("a101")) return "A101";
  if (k.includes("bim")) return "BİM";
  if (k.includes("sok") || k.includes("şok")) return "ŞOK";
  if (k.includes("tarim") || k.includes("tarım")) return "Tarım Kredi";
  if (k.includes("hakmar")) return "Hakmar";
  if (k.includes("mopas") || k.includes("mopaş")) return "Mopaş";
  return raw ? String(raw).toUpperCase() : "Market";
}

export async function searchMarketFiyati(query, size = 15) {
  const q = String(query || "").trim();
  if (!q) return { ok: false, markets: [], items: [] };
  try {
    const r = await fetch("https://api.marketfiyati.org.tr/api/v2/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0",
        Origin: "https://marketfiyati.org.tr",
        Referer: "https://marketfiyati.org.tr/",
      },
      body: JSON.stringify({ keywords: q, pages: 0, size }),
    });
    if (!r.ok) return { ok: false, markets: [], items: [], error: `HTTP ${r.status}` };
    const data = await r.json().catch(() => null);
    const content = Array.isArray(data?.content) ? data.content : [];
    const byMarket = new Map();
    const flat = [];
    for (const item of content) {
      const title = String(item.title || "").trim();
      for (const d of item.productDepotInfoList || []) {
        const price = Number(d.price || 0);
        if (!(price > 0 && price < 25000)) continue;
        const market = marketDisplayName(d.marketAdi);
        flat.push({ market, price_try: Math.round(price * 100) / 100, title });
        const prev = byMarket.get(market);
        if (!prev || price < prev.price_try) {
          byMarket.set(market, { market, price_try: Math.round(price * 100) / 100, title });
        }
      }
    }
    const markets = Array.from(byMarket.values()).sort((a, b) => a.price_try - b.price_try);
    return {
      ok: true,
      total_found: Number(data?.numberOfFound || content.length),
      best_market: markets[0]?.market || "",
      best_price_try: markets[0]?.price_try || 0,
      best_title: markets[0]?.title || "",
      markets,
      items: flat.sort((a, b) => a.price_try - b.price_try).slice(0, 12),
    };
  } catch (e) {
    return { ok: false, markets: [], items: [], error: String(e?.message || e) };
  }
}

const SIKAYETVAR_SLUGS = {
  "trendyol.com": ["trendyol", "Trendyol"],
  "ty.gl": ["trendyol", "Trendyol"],
  "hepsiburada.com": ["hepsiburada", "Hepsiburada"],
  "amazon.com.tr": ["amazon-turkiye", "Amazon Türkiye"],
  "n11.com": ["n11", "n11"],
  "gratis.com": ["gratis", "Gratis"],
  "watsons.com.tr": ["watsons", "Watsons"],
  "sephora.com.tr": ["sephora", "Sephora"],
  "rossmann.com.tr": ["rossmann", "Rossmann"],
  "zara.com": ["zara", "Zara"],
  "bershka.com": ["bershka", "Bershka"],
  "pullandbear.com": ["pull-and-bear", "Pull&Bear"],
  "stradivarius.com": ["stradivarius", "Stradivarius"],
  "vatanbilgisayar.com": ["vatan-bilgisayar", "Vatan Bilgisayar"],
  "mediamarkt.com.tr": ["mediamarkt", "MediaMarkt"],
  "teknosa.com": ["teknosa", "Teknosa"],
  "itopya.com": ["itopya-bilgisayar", "İtopya"],
  "incehesap.com": ["incehesap", "İncehesap"],
  "gaming.gen.tr": ["gaming-gen-tr", "Gaming.Gen.TR"],
  "wraithesports.com": ["wraith-esports", "Wraith Esports"],
  "defacto.com.tr": ["defacto", "DeFacto"],
  "lcw.com": ["lc-waikiki", "LC Waikiki"],
  "mavi.com": ["mavi", "Mavi"],
  "koton.com": ["koton", "Koton"],
  "boyner.com.tr": ["boyner", "Boyner"],
  "beymen.com": ["beymen", "Beymen"],
  "superstep.com.tr": ["superstep", "SuperStep"],
  "sneaksup.com": ["sneaks-up", "Sneaks Up"],
  "dr.com.tr": ["dr", "D&R"],
  "sahibinden.com": ["sahibinden", "Sahibinden"],
  "dolap.com": ["dolap", "Dolap"],
  "bubilet.com.tr": ["bubilet", "Bubilet"],
  "biletix.com": ["biletix", "Biletix"],
  "passo.com.tr": ["passo", "Passo"],
};

async function fetchStoreComplaint(db, rawHost) {
  const host = normalizeStoreHost(rawHost);
  if (!host) return null;
  const cached = await db.prepare("SELECT * FROM store_complaints WHERE store_host = ?1").bind(host).first().catch(() => null);
  if (cached && cached.fetched_at) {
    const ageMs = Date.now() - Date.parse(cached.fetched_at);
    if (Number.isFinite(ageMs) && ageMs < 7 * 86400_000) {
      return { ...cached, cached: true };
    }
  }
  const mapped = SIKAYETVAR_SLUGS[host];
  const baseSlug = mapped ? mapped[0] : host.split(".")[0].replace(/[^a-z0-9-]/g, "");
  const brandName = mapped ? mapped[1] : baseSlug.charAt(0).toUpperCase() + baseSlug.slice(1);
  const pageUrl = `https://www.sikayetvar.com/${baseSlug}`;
  const nowIso = new Date().toISOString();

  let score = null;
  let complaintCount = 0;
  let solvedPct = null;
  try {
    const r = await fetch(pageUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
        "Accept-Language": "tr-TR,tr;q=0.9",
      },
    });
    if (r.ok) {
      const html = await r.text();
      // JSON-LD AggregateRating
      const blocks = html.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
      for (const bk of blocks) {
        try {
          const parsed = JSON.parse(bk.replace(/<script[^>]*>/i, "").replace(/<\/script>/i, "").trim());
          const arr = Array.isArray(parsed) ? parsed : [parsed];
          for (const obj of arr) {
            const agg = obj?.aggregateRating || (obj?.["@type"] === "AggregateRating" ? obj : null);
            if (agg) {
              const rv = Number(agg.ratingValue);
              const rc = Number(agg.reviewCount || agg.ratingCount || 0);
              if (rv > 0 && rv <= 5) score = Math.round(rv * 10) / 10;
              if (rc > 0) complaintCount = rc;
            }
          }
        } catch {}
      }
      // Çözüm / Teşekkür oranı
      const solM =
        html.match(/%\s*(\d{1,3})\s*(?:çözüm|teşekkür|memnuniyet)/i) ||
        html.match(/(?:çözüm\s*oranı|teşekkür\s*oranı)[^%]{0,40}%?\s*(\d{1,3})/i);
      if (solM) {
        const sp = Number(solM[1]);
        if (sp >= 0 && sp <= 100) solvedPct = sp;
      }
      if (!complaintCount) {
        const cntM = html.match(/([0-9]{1,3}(?:\.[0-9]{3})+|[0-9]{2,6})\s*şikayet/i);
        if (cntM) complaintCount = Number(cntM[1].replace(/\./g, "")) || 0;
      }
    }
  } catch {}

  await db
    .prepare(
      `INSERT INTO store_complaints (store_host, brand_slug, brand_name, score, complaint_count, solved_pct, url, fetched_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
       ON CONFLICT(store_host) DO UPDATE SET
         brand_slug = excluded.brand_slug,
         brand_name = excluded.brand_name,
         score = excluded.score,
         complaint_count = excluded.complaint_count,
         solved_pct = excluded.solved_pct,
         url = excluded.url,
         fetched_at = excluded.fetched_at`
    )
    .bind(host, baseSlug, brandName, score, complaintCount, solvedPct, pageUrl, nowIso)
    .run()
    .catch(() => {});

  return { store_host: host, brand_slug: baseSlug, brand_name: brandName, score, complaint_count: complaintCount, solved_pct: solvedPct, url: pageUrl, fetched_at: nowIso, cached: false };
}

export async function handleAuthedV108Routes(request, env, path, method, activeUser, visibleWs, jsonFn) {
  // N1: Mağaza Bazlı Beden Profili
  if (path === "/api/profile/store-sizes" && method === "GET") {
    const rows = (
      await env.DB.prepare("SELECT * FROM user_store_sizes WHERE user_id = ?1 ORDER BY store_host ASC, category ASC")
        .bind(activeUser.id)
        .all()
        .catch(() => ({ results: [] }))
    ).results || [];
    return jsonFn({ ok: true, items: rows });
  }
  if (path === "/api/profile/store-sizes" && method === "POST") {
    const b = await request.json();
    const host = normalizeStoreHost(b.store_host || b.store || "");
    const cat = ["top", "bottom", "shoe"].includes(String(b.category || "")) ? String(b.category) : "top";
    const sizeLabel = String(b.size_label || "").trim().toUpperCase().slice(0, 16);
    const fitNote = String(b.fit_note || "").trim().slice(0, 100);
    if (!host || !sizeLabel) return jsonFn({ error: "Mağaza ve beden zorunlu." }, 400);
    await env.DB.prepare(
      `INSERT INTO user_store_sizes (user_id, store_host, category, size_label, fit_note, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5, CURRENT_TIMESTAMP)
       ON CONFLICT(user_id, store_host, category) DO UPDATE SET
         size_label = excluded.size_label,
         fit_note = excluded.fit_note,
         updated_at = CURRENT_TIMESTAMP`
    )
      .bind(activeUser.id, host, cat, sizeLabel, fitNote)
      .run();
    return jsonFn({ ok: true, store_host: host, category: cat, size_label: sizeLabel, fit_note: fitNote });
  }
  if (path.startsWith("/api/profile/store-sizes/") && method === "DELETE") {
    const id = Number(path.split("/").pop());
    await env.DB.prepare("DELETE FROM user_store_sizes WHERE id = ?1 AND user_id = ?2").bind(id, activeUser.id).run();
    return jsonFn({ ok: true });
  }

  // N12: Ev Market Sepeti (marketfiyati.org.tr)
  if (path === "/api/grocery/search" && method === "POST") {
    const b = await request.json();
    const res = await searchMarketFiyati(b.query || "", 15);
    return jsonFn(res);
  }
  if (path === "/api/grocery/list" && method === "GET") {
    const ph = visibleWs.map((_, i) => `?${i + 1}`).join(",");
    const rows = (
      await env.DB.prepare(`SELECT * FROM grocery_items WHERE workspace_id IN (${ph}) ORDER BY checked ASC, id DESC`)
        .bind(...visibleWs)
        .all()
        .catch(() => ({ results: [] }))
    ).results || [];
    const items = rows.map((r) => {
      let markets = [];
      try { markets = JSON.parse(r.all_prices_json || "[]"); } catch {}
      return { ...r, checked: Boolean(r.checked), markets };
    });
    const active = items.filter((i) => !i.checked && i.best_price_try > 0);
    const splitTotal = Math.round(active.reduce((a, i) => a + Number(i.best_price_try) * Number(i.quantity || 1), 0) * 100) / 100;
    const marketTotals = {};
    const marketCounts = {};
    for (const it of active) {
      const qty = Number(it.quantity || 1);
      for (const m of it.markets || []) {
        marketTotals[m.market] = Math.round(((marketTotals[m.market] || 0) + Number(m.price_try) * qty) * 100) / 100;
        marketCounts[m.market] = (marketCounts[m.market] || 0) + 1;
      }
    }
    const singleCandidates = Object.entries(marketTotals)
      .map(([market, total]) => ({ market, total, covered: marketCounts[market] || 0, total_items: active.length }))
      .sort((a, b) => (b.covered !== a.covered ? b.covered - a.covered : a.total - b.total));
    return jsonFn({
      ok: true,
      items,
      summary: {
        active_count: active.length,
        split_total_try: splitTotal,
        single_markets: singleCandidates.slice(0, 6),
      },
    });
  }
  if (path === "/api/grocery/list" && method === "POST") {
    const b = await request.json();
    const query = String(b.query || "").trim().slice(0, 80);
    const qty = Math.max(0.1, Number(b.quantity || 1));
    const unit = String(b.unit || "adet").trim().slice(0, 16);
    if (!query) return jsonFn({ error: "Ürün adı gerekli." }, 400);
    const mf = await searchMarketFiyati(query, 15);
    const res = await env.DB.prepare(
      `INSERT INTO grocery_items (workspace_id, query, quantity, unit, best_market, best_price_try, best_title, all_prices_json, checked, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 0, CURRENT_TIMESTAMP)`
    )
      .bind(activeUser.id, query, qty, unit, mf.best_market || "", mf.best_price_try || 0, mf.best_title || "", JSON.stringify(mf.markets || []))
      .run();
    return jsonFn({ ok: true, id: res.meta?.last_row_id, best_market: mf.best_market, best_price_try: mf.best_price_try });
  }
  if (path === "/api/grocery/refresh-all" && method === "POST") {
    const ph = visibleWs.map((_, i) => `?${i + 1}`).join(",");
    const rows = (
      await env.DB.prepare(`SELECT id, query FROM grocery_items WHERE workspace_id IN (${ph}) AND checked = 0 LIMIT 25`)
        .bind(...visibleWs)
        .all()
    ).results || [];
    let updated = 0;
    await Promise.all(
      rows.map(async (r) => {
        const mf = await searchMarketFiyati(r.query, 15);
        if (mf.ok && mf.best_price_try > 0) {
          await env.DB.prepare(
            "UPDATE grocery_items SET best_market = ?1, best_price_try = ?2, best_title = ?3, all_prices_json = ?4, updated_at = CURRENT_TIMESTAMP WHERE id = ?5"
          )
            .bind(mf.best_market, mf.best_price_try, mf.best_title, JSON.stringify(mf.markets || []), r.id)
            .run();
          updated++;
        }
      })
    );
    return jsonFn({ ok: true, updated });
  }
  if (path.startsWith("/api/grocery/list/") && (method === "PATCH" || method === "DELETE")) {
    const id = Number(path.split("/").pop());
    const ph = visibleWs.map((_, i) => `?${i + 2}`).join(",");
    if (method === "DELETE") {
      await env.DB.prepare(`DELETE FROM grocery_items WHERE id = ?1 AND workspace_id IN (${ph})`).bind(id, ...visibleWs).run();
      return jsonFn({ ok: true });
    }
    const b = await request.json();
    const row = await env.DB.prepare(`SELECT * FROM grocery_items WHERE id = ?1 AND workspace_id IN (${ph})`).bind(id, ...visibleWs).first();
    if (!row) return jsonFn({ error: "Bulunamadı" }, 404);
    const nextChecked = b.checked !== undefined ? (b.checked ? 1 : 0) : row.checked;
    const nextQty = b.quantity !== undefined ? Math.max(0.1, Number(b.quantity) || 1) : row.quantity;
    await env.DB.prepare("UPDATE grocery_items SET checked = ?1, quantity = ?2, updated_at = CURRENT_TIMESTAMP WHERE id = ?3")
      .bind(nextChecked, nextQty, id)
      .run();
    return jsonFn({ ok: true });
  }

  // N6: Şikayetvar Karnesi
  if (path === "/api/store-complaints" && method === "GET") {
    const u = new URL(request.url);
    const host = u.searchParams.get("host") || "";
    if (!host) return jsonFn({ error: "host parametresi gerekli" }, 400);
    const data = await fetchStoreComplaint(env.DB, host);
    return jsonFn({ ok: true, complaint: data });
  }

  return null;
}
