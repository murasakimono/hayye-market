// Hayye Market v10.2.0 — Multi-Platform Size/Color Extractors + Curated Boutiques Showcase

export const DEFAULT_BOUTIQUES = [
  // Streetwear / Boxy / TR Indie
  { name: "Weswear", url: "https://weswearshop.com/", category: "Streetwear", platform: "ikas" },
  { name: "Red Grow", url: "https://red-grow.com/", category: "Streetwear", platform: "Ticimax" },
  { name: "Void TR", url: "https://voidtr.com/", category: "Streetwear", platform: "ikas" },
  { name: "Hype TR", url: "https://hypetr.com/", category: "Streetwear", platform: "ikas" },
  { name: "212 Atelier", url: "https://212atelier.co/", category: "Streetwear", platform: "ikas" },
  { name: "Flaw Wears", url: "https://www.flawwears.com/", category: "Streetwear", platform: "Ticimax" },
  { name: "No362 Clo", url: "https://www.no362clo.com/", category: "Streetwear", platform: "Ticimax" },
  { name: "Slatra", url: "https://www.slatra.com.tr/", category: "Streetwear", platform: "Ticimax" },
  { name: "Wisewear", url: "https://wisewear.com.tr/", category: "Streetwear", platform: "WooCommerce" },
  { name: "Snowshade", url: "https://snowshade.co/", category: "Streetwear", platform: "ikas" },
  { name: "Quite Often", url: "https://quiteoften.store/", category: "Streetwear", platform: "Shopify" },
  { name: "Stray Dogs", url: "https://straydogs.com.tr/", category: "Streetwear", platform: "ikas" },
  { name: "Sloid Bruises", url: "https://sloidbruises.com/", category: "Streetwear", platform: "ikas" },
  { name: "Kuf Studio", url: "https://kufstudio.com/", category: "Streetwear", platform: "Shopify" },
  { name: "Dripmamba", url: "https://dripmamba.com/", category: "Streetwear", platform: "ikas" },
  { name: "Junior Crime", url: "https://juniorcrime.com/", category: "Streetwear", platform: "Shopify" },
  { name: "Tarmac Studios", url: "https://tarmacstudios.com/", category: "Streetwear", platform: "Shopify" },
  { name: "Songs & The Spirits", url: "https://songsandthespirits.com/", category: "Streetwear", platform: "Shopify" },
  { name: "Serline TR", url: "https://serlinetr.com/", category: "Streetwear", platform: "ikas" },
  { name: "Overdose TR", url: "https://overdosetr.com/", category: "Streetwear", platform: "Shopify" },
  { name: "The Lucid Lab", url: "https://thelucidlab.com.tr/", category: "Streetwear", platform: "Shopify" },
  { name: "Culture Blend", url: "https://cultureblendofficial.com/tr", category: "Streetwear", platform: "Shopify" },
  { name: "ZNC Wear", url: "https://zncwear.com/", category: "Streetwear", platform: "ikas" },
  { name: "Bushido Shop", url: "https://bushido-shop.com/", category: "Streetwear", platform: "ikas" },
  { name: "Konfuse", url: "https://konfuse.shop/", category: "Streetwear", platform: "ikas" },
  { name: "Deja Studio", url: "https://dejastudio.co/tr", category: "Streetwear", platform: "Shopify" },
  { name: "Witth", url: "https://witth.store/en", category: "Streetwear", platform: "Shopify" },
  { name: "Pretend It", url: "https://www.pretend-it.com/", category: "Streetwear", platform: "Shopify" },
  { name: "Fake Mood", url: "https://www.fakemood.com/", category: "Streetwear", platform: "Shopify" },
  { name: "Cosweirdos", url: "https://cosweirdos.com/", category: "Streetwear", platform: "Shopify" },
  { name: "We Are Still Awake", url: "https://wearestillawake.com/", category: "Streetwear", platform: "ikas" },
  { name: "Freedom of Space", url: "https://freedomofspace.co/", category: "Streetwear", platform: "Shopify" },
  { name: "Oath Istanbul", url: "https://oathistanbul.com/", category: "Streetwear", platform: "Shopify" },
  { name: "Vamos Clo", url: "https://vamosclo.com/", category: "Streetwear", platform: "Shopify" },
  { name: "Sempiternal Clo", url: "https://www.shopier.com/sempiternal_clo", category: "Streetwear", platform: "Shopier" },
  { name: "Secret SZN", url: "https://www.secretszn.com/", category: "Streetwear", platform: "Shopify" },
  { name: "Soonpiera", url: "https://soonpiera.store/", category: "Streetwear", platform: "ikas" },
  { name: "Svamp Studios", url: "https://svampstudios.com/", category: "Streetwear", platform: "Shopify" },
  { name: "Bases", url: "https://www.bases.com.tr/", category: "Streetwear", platform: "Ticimax" },
  { name: "Voyant", url: "https://shopvoyant.com/", category: "Streetwear", platform: "Shopify" },
  { name: "KAFT", url: "https://www.kaft.com/", category: "Streetwear", platform: "Özel" },
  { name: "Grimelange", url: "https://www.grimelange.com/", category: "Streetwear", platform: "Ticimax" },
  { name: "Les Benjamins", url: "https://lesbenjamins.com/", category: "Streetwear", platform: "Shopify" },

  // Alt / Grunge / Dark / Y2K
  { name: "Köstebek", url: "https://www.kostebek.com.tr/", category: "Alt / Grunge", platform: "Ticimax" },
  { name: "Carpe", url: "https://www.carpe.com.tr/", category: "Alt / Grunge", platform: "T-Soft" },
  { name: "EF Butik", url: "https://efbutik.com/", category: "Alt / Grunge", platform: "Ticimax" },
  { name: "Altkültür Store", url: "https://altkulturstore.com/", category: "Alt / Grunge", platform: "ikas" },
  { name: "Doomster", url: "https://www.doomster.me/tr", category: "Alt / Grunge", platform: "Özel" },
  { name: "Spook Project", url: "https://spookproject.com/", category: "Alt / Grunge", platform: "ikas" },
  { name: "Crypta Celsis", url: "https://cryptacelsis.com/", category: "Alt / Grunge", platform: "Shopify" },

  // Giyim / Kadın Butik
  { name: "Lowera", url: "https://lowera.co/", category: "Giyim / Butik", platform: "Shopify" },
  { name: "It's Basic", url: "https://itsbasic.com/", category: "Giyim / Butik", platform: "Shopify" },
  { name: "Hiccup", url: "https://hiccup.com/tr", category: "Giyim / Butik", platform: "Shopify" },

  // Aksesuar / Takı
  { name: "Aksesuarix", url: "https://www.aksesuarix.com/", category: "Aksesuar", platform: "Özel" },
  { name: "Cekochain", url: "https://cekochain.com/", category: "Aksesuar", platform: "ikas" },

  // Sneaker / Ayakkabı
  { name: "LNT Step", url: "https://lntstep.com/", category: "Sneaker", platform: "Shopify" },
  { name: "Wunder", url: "https://wunder.com.tr/", category: "Sneaker", platform: "Shopify" },
  { name: "Sneaks Up", url: "https://www.sneaksup.com/", category: "Sneaker", platform: "Özel" },
  { name: "SuperStep", url: "https://www.superstep.com.tr/", category: "Sneaker", platform: "Özel" },

  // Ekipman / Teknoloji
  { name: "Wraith Esports", url: "https://wraithesports.com/", category: "Ekipman", platform: "Shopify" },
  { name: "UluGames", url: "https://ulugames.com.tr/", category: "Ekipman", platform: "Shopify" },
  { name: "ConnectGame", url: "https://www.connectgame.com.tr/", category: "Ekipman", platform: "Ticimax" },
  { name: "Gaming.Gen.TR", url: "https://www.gaming.gen.tr/", category: "Ekipman", platform: "WooCommerce" },
];

export function normalizeDomain(urlStr) {
  try {
    const u = new URL(urlStr);
    const host = u.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "shopier.com" && u.pathname.length > 1) {
      return `${host}${u.pathname.replace(/\/$/, "").toLowerCase()}`;
    }
    return host;
  } catch {
    return String(urlStr || "").toLowerCase().trim();
  }
}

export function detectPlatformFromHtml(urlStr, html, headers = null) {
  const lowUrl = String(urlStr || "").toLowerCase();
  const h = String(html || "").toLowerCase();
  if (lowUrl.includes("shopier.com")) return "Shopier";
  if (h.includes("cdn.shopify.com") || h.includes("shopify.theme") || headers?.get?.("x-shopid")) return "Shopify";
  if (h.includes("cdn.myikas.com") || h.includes("ikas.com") || (h.includes("__next_data__") && h.includes("pagespecificdata"))) return "ikas";
  if (h.includes("ticimax") || h.includes("static.ticimax.cloud")) return "Ticimax";
  if (h.includes("tsoft") || h.includes("t-soft")) return "T-Soft";
  if (h.includes("woocommerce") || h.includes("wp-content/plugins/woocommerce")) return "WooCommerce";
  return "Özel";
}

// --- Multi-Platform Real Size Stock & Color Siblings Extractor ---
export function extractPlatformSizesAndColors(urlStr, html) {
  const sizes = [];
  const color_variants = [];
  let extraPrice = 0;
  let extraTitle = "";
  let platform = "";

  if (!html || typeof html !== "string") return { sizes, color_variants, extraPrice, extraTitle, platform };
  let urlObj = null;
  try { urlObj = new URL(urlStr); } catch {}

  // 1. IKAS (__NEXT_DATA__ -> props.pageProps.pageSpecificData)
  const nextMatch = html.match(/<script[^>]+id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
  if (nextMatch) {
    try {
      const nextJson = JSON.parse(nextMatch[1]);
      const p = nextJson?.props?.pageProps?.pageSpecificData;
      if (p && Array.isArray(p.variants) && p.variants.length > 0) {
        platform = "ikas";
        if (p.name) extraTitle = String(p.name).trim();
        const seenSize = new Set();
        for (const v of p.variants) {
          const label = Array.isArray(v.variantValues)
            ? v.variantValues.map((x) => String(x?.name || "").trim()).filter(Boolean).join(" / ")
            : "";
          const totalStock = Array.isArray(v.stocks) && v.stocks.length > 0
            ? v.stocks.reduce((acc, s) => acc + Number(s?.stockCount || 0), 0)
            : Number(v.stock || 0);
          const inStock = Boolean(v.isActive !== false && !v.deleted && (v.sellIfOutOfStock || totalStock > 0));
          const pr = Number(v.prices?.[0]?.discountPrice || v.prices?.[0]?.sellPrice || v.price?.discountPrice || v.price?.sellPrice || 0);
          if (pr > 0 && (extraPrice === 0 || pr < extraPrice)) extraPrice = pr;
          if (label && !seenSize.has(label.toLowerCase())) {
            seenSize.add(label.toLowerCase());
            sizes.push({ size: label, in_stock: inStock });
          }
        }
        // Renk kardeşleri (productGroupItems)
        if (Array.isArray(p.productGroupItems) && p.productGroupItems.length > 1 && urlObj) {
          const seenHref = new Set();
          for (const g of p.productGroupItems) {
            const href = String(g?.href || "").trim();
            if (!href || seenHref.has(href)) continue;
            seenHref.add(href);
            const name = Array.isArray(g.groupValues)
              ? g.groupValues.map((x) => String(x?.value || "").trim()).filter(Boolean).join(" / ")
              : "";
            if (!name) continue;
            const fullUrl = href.startsWith("http") ? href : `${urlObj.origin}${href.startsWith("/") ? "" : "/"}${href}`;
            const curPath = urlObj.pathname.replace(/\/$/, "");
            const gPath = href.replace(/\/$/, "");
            color_variants.push({
              name,
              url: fullUrl,
              in_stock: Boolean(g.hasStock),
              is_current: curPath === gPath || fullUrl === urlStr,
            });
          }
        }
        if (sizes.length > 0 || color_variants.length > 0) {
          return { sizes, color_variants, extraPrice, extraTitle, platform };
        }
      }
    } catch {}
  }

  // 2. TICIMAX (productDetailModel / ekSecenekList)
  if (/ticimax|productDetailModel/i.test(html)) {
    const seen = new Set();
    const reTici = /"(?:tanim|Tanim|ozellikTanim)"\s*:\s*"([^"]{1,24})"[^\}]{0,220}?"(?:stokAdedi|StokAdedi|stok)"\s*:\s*(\d+)/gi;
    let tm;
    while ((tm = reTici.exec(html)) !== null) {
      const sz = tm[1].trim();
      const qty = Number(tm[2] || 0);
      if (/^(XS|S|M|L|XL|XXL|2XL|3XL|STD|STANDART|SMALL|MEDIUM|LARGE|X LARGE|\d{2})$/i.test(sz) && !seen.has(sz.toUpperCase())) {
        seen.add(sz.toUpperCase());
        sizes.push({ size: sz, in_stock: qty > 0 });
      }
    }
    if (sizes.length > 0) return { sizes, color_variants, extraPrice, extraTitle, platform: "Ticimax" };
  }

  // 3. WOOCOMMERCE (data-product_variations="...")
  const wooMatch = html.match(/data-product_variations=["'](\[[\s\S]*?\])["']/i);
  if (wooMatch) {
    try {
      const decoded = wooMatch[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&");
      const arr = JSON.parse(decoded);
      const seen = new Set();
      for (const v of arr) {
        const attrs = v?.attributes || {};
        const label = Object.values(attrs).filter(Boolean).map((x) => String(x).toUpperCase()).join(" / ");
        if (label && !seen.has(label)) {
          seen.add(label);
          sizes.push({ size: label, in_stock: Boolean(v.is_in_stock) });
        }
      }
      if (sizes.length > 0) return { sizes, color_variants, extraPrice, extraTitle, platform: "WooCommerce" };
    } catch {}
  }

  // 4. TRENDYOL (__PRODUCT_DETAIL_APP_INITIAL_STATE__)
  if (urlObj && urlObj.hostname.includes("trendyol.com")) {
    const seen = new Set();
    const reTy = /"attributeValue"\s*:\s*"([^"]{1,16})"[^\}]{0,160}?"inStock"\s*:\s*(true|false)/gi;
    let m;
    while ((m = reTy.exec(html)) !== null) {
      const sz = m[1].trim();
      if (!seen.has(sz.toUpperCase())) {
        seen.add(sz.toUpperCase());
        sizes.push({ size: sz, in_stock: m[2] === "true" });
      }
    }
    if (sizes.length > 0) return { sizes, color_variants, extraPrice, extraTitle, platform: "Trendyol" };
  }

  // 5. INDITEX (Zara, Bershka, Pull&Bear, Stradivarius)
  if (urlObj && /(zara|bershka|pullandbear|stradivarius|oysho|massimodutti)\./i.test(urlObj.hostname)) {
    const seen = new Set();
    const reInd = /"name"\s*:\s*"(XXS|XS|S|M|L|XL|XXL|3[2468]|4[0246])"[^\}]{0,180}?"availability"\s*:\s*"(in_stock|out_of_stock|coming_soon|low_on_stock)"/gi;
    let m;
    while ((m = reInd.exec(html)) !== null) {
      const sz = m[1].trim();
      if (!seen.has(sz.toUpperCase())) {
        seen.add(sz.toUpperCase());
        sizes.push({ size: sz, in_stock: m[2] === "in_stock" || m[2] === "low_on_stock" });
      }
    }
    if (sizes.length > 0) return { sizes, color_variants, extraPrice, extraTitle, platform: "Inditex" };
  }

  // 6. T-SOFT / SHOPIER (genel subProducts veya select option stok kalıpları)
  if (/t-?soft|subProducts/i.test(html)) {
    const seen = new Set();
    const reTs = /"(?:type1|name)"\s*:\s*"(XS|S|M|L|XL|XXL|2XL|3XL|STD|\d{2})"[^\}]{0,160}?"stock"\s*:\s*(\d+)/gi;
    let m;
    while ((m = reTs.exec(html)) !== null) {
      const sz = m[1].trim();
      if (!seen.has(sz.toUpperCase())) {
        seen.add(sz.toUpperCase());
        sizes.push({ size: sz, in_stock: Number(m[2]) > 0 });
      }
    }
    if (sizes.length > 0) return { sizes, color_variants, extraPrice, extraTitle, platform: "T-Soft" };
  }

  return { sizes, color_variants, extraPrice, extraTitle, platform };
}

// --- Live Drop Preview (Shopify /products.json + ikas __NEXT_DATA__) ---
export async function previewBoutiqueDrops(urlStr) {
  let u;
  try { u = new URL(urlStr); } catch { return { ok: false, items: [], error: "Geçersiz URL" }; }
  const origin = u.origin;

  // 1. Önce Shopify /products.json?limit=24 çekip published_at/created_at'e göre EN YENİ 8 ürünü sırala (N13)
  try {
    const r = await fetch(`${origin}/products.json?limit=24`, {
      headers: { "User-Agent": "Mozilla/5.0 Chrome/131.0.0.0", Accept: "application/json" },
    });
    if (r.ok) {
      const j = await r.json();
      if (Array.isArray(j?.products) && j.products.length > 0) {
        const sorted = [...j.products].sort((a, b) => {
          const ta = Date.parse(a.published_at || a.created_at || "") || 0;
          const tb = Date.parse(b.published_at || b.created_at || "") || 0;
          return tb - ta;
        });
        const items = sorted.slice(0, 8).map((p) => {
          const vs = Array.isArray(p.variants) ? p.variants : [];
          const prices = vs.map((v) => Number(v.price)).filter((n) => n > 0);
          return {
            title: String(p.title || "").trim(),
            price_try: prices.length ? Math.min(...prices) : 0,
            image_url: p.images?.[0]?.src || "",
            url: `${origin}/products/${p.handle}`,
            in_stock: vs.length === 0 || vs.some((v) => v.available !== false),
          };
        });
        return { ok: true, platform: "Shopify", items };
      }
    }
  } catch {}

  // 2. ikas ana sayfasından __NEXT_DATA__ içindeki vitrin ürünlerini çek
  try {
    const r = await fetch(urlStr, {
      headers: { "User-Agent": "Mozilla/5.0 Chrome/131.0.0.0", "Accept-Language": "tr-TR,tr;q=0.9" },
    });
    if (r.ok) {
      const html = await r.text();
      const nm = html.match(/<script[^>]+id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
      if (nm) {
        const nextJson = JSON.parse(nm[1]);
        const items = [];
        const seen = new Set();
        const walk = (node, depth = 0) => {
          if (!node || typeof node !== "object" || depth > 9 || items.length >= 8) return;
          if (node.name && node.metaData?.slug && Array.isArray(node.variants) && node.variants.length) {
            const slug = String(node.metaData.slug).replace(/^\//, "");
            if (!seen.has(slug)) {
              seen.add(slug);
              const v0 = node.variants[0];
              const pr = Number(v0?.prices?.[0]?.discountPrice || v0?.prices?.[0]?.sellPrice || v0?.price?.discountPrice || v0?.price?.sellPrice || 0);
              const imgObj = v0?.images?.find((x) => x.isMain) || v0?.images?.[0];
              const imgId = imgObj?.imageId || imgObj?.image?.id || "";
              items.push({
                title: String(node.name).trim(),
                price_try: pr,
                image_url: imgId ? `https://cdn.myikas.com/images/${imgId}/540/${imgObj?.fileName || "image"}.webp` : "",
                url: `${origin}/${slug}`,
                in_stock: node.variants.some((v) => v.isActive !== false && (v.sellIfOutOfStock || Number(v.stock || 0) > 0)),
              });
            }
            return;
          }
          if (Array.isArray(node)) {
            for (const el of node) walk(el, depth + 1);
          } else {
            for (const val of Object.values(node)) walk(val, depth + 1);
          }
        };
        walk(nextJson?.props?.pageProps);
        if (items.length > 0) return { ok: true, platform: "ikas", items };
      }
    }
  } catch {}

  return { ok: false, items: [], error: "Bu mağaza otomatik drop önizlemeyi desteklemiyor; doğrudan mağaza sitesinden açabilirsin." };
}

// --- Boutiques API Router ---
export async function handleBoutiquesRoute(request, env, path, method, activeUser, jsonFn) {
  if (method === "GET" && path === "/api/boutiques") {
    const customRows = (
      await env.DB.prepare("SELECT * FROM boutiques WHERE user_id = ?1 ORDER BY id DESC").bind(activeUser.id).all()
    ).results || [];
    const prefRows = (
      await env.DB.prepare("SELECT domain, is_favorite, note FROM boutique_prefs WHERE user_id = ?1").bind(activeUser.id).all()
    ).results || [];
    const prefMap = new Map(prefRows.map((p) => [p.domain, p]));

    const seen = new Set();
    const merged = [];
    for (const c of customRows) {
      const dom = normalizeDomain(c.url);
      seen.add(dom);
      const pref = prefMap.get(dom);
      merged.push({
        id: c.id,
        is_custom: true,
        name: c.name,
        url: c.url,
        domain: dom,
        category: c.category || "Streetwear",
        platform: c.platform || "Özel",
        is_favorite: Boolean(pref ? pref.is_favorite : c.is_favorite),
        note: pref ? pref.note : (c.note || ""),
      });
    }
    for (const d of DEFAULT_BOUTIQUES) {
      const dom = normalizeDomain(d.url);
      if (seen.has(dom)) continue;
      seen.add(dom);
      const pref = prefMap.get(dom);
      merged.push({
        id: null,
        is_custom: false,
        name: d.name,
        url: d.url,
        domain: dom,
        category: d.category,
        platform: d.platform,
        is_favorite: Boolean(pref?.is_favorite),
        note: pref?.note || "",
      });
    }
    return jsonFn({ ok: true, boutiques: merged });
  }

  if (method === "POST" && path === "/api/boutiques") {
    const b = await request.json();
    let url = String(b.url || "").trim();
    if (!url) return jsonFn({ error: "URL gerekli" }, 400);
    if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
    let parsed;
    try { parsed = new URL(url); } catch { return jsonFn({ error: "Geçersiz URL" }, 400); }
    const domain = normalizeDomain(url);
    const name = String(b.name || "").trim() || domain.split(".")[0].replace(/^./, (c) => c.toUpperCase());
    const category = String(b.category || "Streetwear").trim();
    const note = String(b.note || "").trim().slice(0, 160);

    // Altyapıyı otomatik algıla
    let platform = "Özel";
    try {
      const r = await fetch(parsed.toString(), { headers: { "User-Agent": "Mozilla/5.0 Chrome/131.0.0.0" } });
      if (r.ok) {
        const html = await r.text();
        platform = detectPlatformFromHtml(url, html, r.headers);
      }
    } catch {}

    const res = await env.DB.prepare(
      "INSERT INTO boutiques (user_id, name, url, domain, category, platform, note, is_favorite) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 1)"
    ).bind(activeUser.id, name, parsed.toString(), domain, category, platform, note).run();
    return jsonFn({ ok: true, id: res.meta?.last_row_id, platform, domain });
  }

  if (method === "POST" && path === "/api/boutiques/pref") {
    const b = await request.json();
    const domain = String(b.domain || "").trim().toLowerCase();
    if (!domain) return jsonFn({ error: "Domain gerekli" }, 400);
    const prev = await env.DB.prepare("SELECT is_favorite, note FROM boutique_prefs WHERE user_id = ?1 AND domain = ?2")
      .bind(activeUser.id, domain).first();
    const isFav = b.is_favorite !== undefined ? (b.is_favorite ? 1 : 0) : Number(prev?.is_favorite || 0);
    const note = b.note !== undefined ? String(b.note || "").trim().slice(0, 160) : String(prev?.note || "");
    await env.DB.prepare(
      `INSERT INTO boutique_prefs (user_id, domain, is_favorite, note, updated_at)
       VALUES (?1, ?2, ?3, ?4, CURRENT_TIMESTAMP)
       ON CONFLICT(user_id, domain) DO UPDATE SET is_favorite = excluded.is_favorite, note = excluded.note, updated_at = CURRENT_TIMESTAMP`
    ).bind(activeUser.id, domain, isFav, note).run();
    return jsonFn({ ok: true, is_favorite: Boolean(isFav), note });
  }

  if (method === "DELETE" && path.startsWith("/api/boutiques/")) {
    const id = Number(path.split("/").pop());
    if (!id) return jsonFn({ error: "Geçersiz ID" }, 400);
    await env.DB.prepare("DELETE FROM boutiques WHERE id = ?1 AND user_id = ?2").bind(id, activeUser.id).run();
    return jsonFn({ ok: true });
  }

  if (method === "GET" && path === "/api/boutiques/preview") {
    const u = new URL(request.url).searchParams.get("url") || "";
    if (!u.startsWith("http")) return jsonFn({ error: "URL gerekli" }, 400);
    const data = await previewBoutiqueDrops(u);
    return jsonFn(data);
  }

  return null;
}
