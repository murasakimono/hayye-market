// Hayye Market v10.1.0 — 3 Seviyeli Evrensel Stok Tespiti & Kategori Bazlı Doğrudan Mağaza Eşleştirici

const CATEGORY_DOMAINS = {
  cosmetics: [
    "gratis.com", "watsons.com.tr", "sephora.com.tr", "rossmann.com.tr",
    "beymen.com", "kikomilano.com.tr", "maccosmetics.com.tr", "eveshop.com.tr",
    "amazon.com.tr", "hepsiburada.com", "trendyol.com",
  ],
  tech: [
    "vatanbilgisayar.com", "mediamarkt.com.tr", "teknosa.com", "itopya.com",
    "incehesap.com", "gaming.gen.tr", "sinerji.gen.tr", "dr.com.tr",
    "amazon.com.tr", "hepsiburada.com",
  ],
  fashion: [
    "zara.com", "bershka.com", "pullandbear.com", "stradivarius.com",
    "boyner.com.tr", "beymen.com", "mavi.com", "superstep.com.tr",
    "sneaksup.com", "trendyol.com",
  ],
  home: [
    "karaca.com", "dyson.com.tr", "ikea.com.tr", "mediamarkt.com.tr",
    "teknosa.com", "amazon.com.tr", "hepsiburada.com",
  ],
};

export function detectProductCategory(title = "", url = "", folderName = "") {
  const hay = `${title} ${url} ${folderName}`.toLocaleLowerCase("tr-TR");
  // Y11: Önce elektronik / ev aleti markaları kontrol edilir (Philips tıraş makinesi Kozmetik değil Elektronik/Ev!)
  if (/\b(philips|braun|dyson|apple|samsung|sony|lg|asus|msi|lenovo|hp|dell|logitech|razer|steelseries|wraith|atk|hyperx|corsair|xiaomi|roborock|anker|jbl|bose|marshall|garmin|gopro|canon|nikon)\b/.test(hay)) {
    if (/airfryer|kahve|espresso|blender|tost|süpürge|mutfak|ninja|ütü|buhar/.test(hay)) return "home";
    return "tech";
  }
  if (/rtx|gtx|laptop|macbook|iphone|airpods|ipad|kulaklık|ssd|nvme|monitör|klavye|mouse|ps5|xbox|nintendo|vatan|itopya|incehesap|gaming\.gen|sinerji|mediamarkt|teknosa|işlemci|ekran\s*kart|tıraş\s*makinesi|epilatör|saç\s*kurutma|düzleştirici/.test(hay)) {
    return "tech";
  }
  if (/parfüm|parfum|edp|edt|gratis|watsons|sephora|rossmann|kiko|mac\b|ruj|rimel|maskara|fondöten|krem|serum|tonik|şampuan|kozmetik|cilt|allık|kapatıcı|eveshop/.test(hay)) {
    return "cosmetics";
  }
  if (/airfryer|dyson|kahve|blender|tost|süpürge|mutfak|ninja|karaca|ikea|tencere|çaydanlık/.test(hay)) {
    return "home";
  }
  return "fashion";
}

// Y2: Ana ürün bloğunu çıkar (benzer/önerilen ürün kartlarını hariç tut)
function extractPrimaryProductBlock(html = "") {
  const raw = String(html || "");
  const mainM = raw.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  let block = mainM ? mainM[1] : raw.slice(0, 60000);
  // "Benzer ürünler / İlginizi çekebilir / Önerilen" bölümlerinden sonrasını kes
  const cutIdx = block.search(/(?:benzer\s+ürünler|ilginizi\s+çekebilir|bunları\s+da\s+beğenebilirsiniz|önerilen\s+ürünler|related[-_\s]?products|you\s+may\s+also\s+like)/i);
  if (cutIdx > 1200) block = block.slice(0, cutIdx);
  return block;
}

// 3 Seviyeli Evrensel Stok Tespiti: in_stock | low_stock | out_of_stock (+ stock_confidence)
export function detectStockFromHtml(html = "", ldOffer = null) {
  // 1. JSON-LD availability en güvenilir yapısal kaynak
  const avail = String(ldOffer?.availability || "").toLowerCase();
  if (avail.includes("outofstock") || avail.includes("soldout") || avail.includes("discontinued")) {
    return { in_stock: 0, stock_status: "out_of_stock", stock_note: "Stoklar Tükendi", stock_confidence: "high" };
  }

  const primaryBlock = extractPrimaryProductBlock(html);
  // Script/style etiketlerini temizleyerek sadece görünür metin blokunda arama yap (JSON içindeki tek varyant "available":false'a takılma!)
  const visibleText = primaryBlock
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");

  // JSON-LD InStock diyorsa tüm ürünü asla tükendi sayma; sadece ana blokta "Son N ürün" varsa low_stock işaretle
  if (avail.includes("instock") || avail.includes("limitedavailability")) {
    const lowM = visibleText.match(/\b(son\s+\d{1,2}\s+(?:ürün|adet)|tükenmek\s+üzere)\b/i);
    if (lowM) {
      const label = lowM[1].trim();
      return { in_stock: 1, stock_status: "low_stock", stock_note: label.charAt(0).toUpperCase() + label.slice(1), stock_confidence: "high" };
    }
    return { in_stock: 1, stock_status: "in_stock", stock_note: "", stock_confidence: "high" };
  }

  // 2. Yapısal veri yoksa yalnızca ana ürün bloğundaki görünür metinde tükendi kontrolü
  const hasAddToCart = /\b(sepete\s+ekle|add\s+to\s+cart|hemen\s+al|satın\s+al)\b/i.test(visibleText);
  const outM = visibleText.match(/\b(stoklar\s+tükendi|stokta\s+yok|stok\s+yok|ürün\s+tükendi|satışta\s+değil|gelince\s+haber\s+ver)\b/i);
  if (outM && !hasAddToCart) {
    return {
      in_stock: 0,
      stock_status: "out_of_stock",
      stock_note: outM[1].trim(),
      stock_confidence: "medium",
    };
  }

  // 3. Azalan stok ("Son 2 ürün", "Son 3 adet") — yalnız ana ürün görünür metninde
  const lowM = visibleText.match(/\b(son\s+\d{1,2}\s+(?:ürün|adet)|tükenmek\s+üzere)\b/i);
  if (lowM) {
    const label = lowM[1].trim();
    return {
      in_stock: 1,
      stock_status: "low_stock",
      stock_note: label.charAt(0).toUpperCase() + label.slice(1),
      stock_confidence: "medium",
    };
  }

  return { in_stock: 1, stock_status: "in_stock", stock_note: "", stock_confidence: hasAddToCart ? "high" : "low" };
}

function extractSizeUnit(text) {
  const m = String(text || "").match(/\b(\d{1,4})\s*(ml|gr|g|kg|gb|tb)\b/i);
  if (!m) return null;
  const u = m[2].toLowerCase() === "g" ? "gr" : m[2].toLowerCase();
  return `${m[1]}${u}`;
}

function extractTokens(text) {
  const stop = new Set([
    "kadın", "kadin", "erkek", "unisex", "yeni", "sezon", "ürün", "urun", "fiyatı", "fiyati",
    "yorumları", "yorumlari", "indirim", "orijinal", "trendyol", "hepsiburada", "amazon",
    "siyah", "beyaz", "gri", "mavi", "pembe", "yeşil", "kırmızı", "renk", "adet", "paket",
  ]);
  return String(text || "")
    .toLocaleLowerCase("tr-TR")
    .split(/[^a-zçğıöşü0-9]+/i)
    .filter((w) => w.length >= 3 && !stop.has(w));
}

export function isStrictProductMatch(sourceTitle, refPrice, candTitle, candUrl, candPrice, category) {
  const pr = Number(candPrice || 0);
  if (pr <= 0) return false;
  // Fiyat bandı koruması (alakasız ucuz aksesuar/ip veya 2x+ paket elenir)
  if (refPrice > 0 && (pr < refPrice * 0.52 || pr > refPrice * 1.95)) return false;

  const srcTokens = extractTokens(sourceTitle);
  const hay = `${candTitle || ""} ${candUrl || ""}`.toLocaleLowerCase("tr-TR");

  // 1. Kozmetik: ml/gr hacmi uyumu zorunlu (50ml != 100ml)
  if (category === "cosmetics") {
    const u1 = extractSizeUnit(sourceTitle);
    const u2 = extractSizeUnit(candTitle);
    if (u1 && u2 && u1 !== u2) return false;
  }

  // 2. Teknoloji: GB/TB ve Ti/Super/Pro/Max varyant uyumu zorunlu
  if (category === "tech") {
    const u1 = extractSizeUnit(sourceTitle);
    const u2 = extractSizeUnit(candTitle);
    if (u1 && u2 && u1 !== u2) return false;
    for (const v of ["ti", "super", "pro", "max", "ultra", "mini", "plus"]) {
      const re = new RegExp(`\\b${v}\\b`, "i");
      if (re.test(sourceTitle) !== re.test(candTitle || "")) return false;
    }
  }

  // 3. İlk anlamlı kelime (marka) + en az 2 ortak kelime zorunlu
  if (srcTokens.length >= 2) {
    const brand = srcTokens[0];
    const hits = srcTokens.filter((tk) => hay.includes(tk)).length;
    if (hits < 2) return false;
    if (brand.length >= 3 && !hay.includes(brand) && hits < 3) return false;
  }
  return true;
}

// Gratis / Watsons açık OCC JSON arama API'si (WAF'sız, hızlı!)
async function searchOccStore(baseUrl, storeName, query) {
  try {
    const url = `${baseUrl}/occ/v2/site/products/search?query=${encodeURIComponent(query)}&pageSize=4&fields=FULL`;
    const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" } });
    if (!r.ok) return [];
    const j = await r.json();
    const prods = j?.products || [];
    return prods
      .map((p) => {
        const price = Number(p?.price?.value || p?.discountedPrice?.value || 0);
        const stLevel = String(p?.stock?.stockLevelStatus || "").toLowerCase();
        const inStock = stLevel !== "outofstock";
        const pUrl = p?.url ? (p.url.startsWith("http") ? p.url : `${baseUrl}${p.url}`) : "";
        return {
          store_name: storeName,
          title: String(p?.name || ""),
          price_try: price,
          url: pUrl,
          in_stock: inStock ? 1 : 0,
          stock_status: inStock ? "in_stock" : "out_of_stock",
          stock_note: inStock ? "" : "Stokta Yok",
        };
      })
      .filter((x) => x.price_try > 0 && x.url);
  } catch {
    return [];
  }
}

// DuckDuckGo HTML üzerinden kategori mağazaları + markanın kendi sitesi aday URL keşfi
async function discoverCandidateUrls(query, excludeHost, allowedDomains, allowBrandOwnSite = false) {
  const urls = [];
  try {
    const siteExpr = allowBrandOwnSite
      ? ""
      : ` (${allowedDomains.slice(0, 6).map((d) => `site:${d}`).join(" OR ")})`;
    const q = `${query}${siteExpr}`.trim();
    const r = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
        "Accept-Language": "tr-TR,tr;q=0.9",
      },
    });
    if (!r.ok) return urls;
    const html = await r.text();
    const linkRe = /uddg=([^&"']+)/gi;
    const seenHost = new Set([excludeHost]);
    let m;
    while ((m = linkRe.exec(html)) !== null && urls.length < 6) {
      try {
        const decoded = decodeURIComponent(m[1]);
        if (!decoded.startsWith("http")) continue;
        const u = new URL(decoded);
        const h = u.hostname.replace(/^www\./, "").toLowerCase();
        if (seenHost.has(h)) continue;
        if (/google\.|youtube\.|instagram\.|tiktok\.|facebook\.|pinterest\.|akakce\.|cimri\.|sikayetvar\./.test(h)) continue;
        if (!allowBrandOwnSite && !allowedDomains.some((d) => h === d || h.endsWith("." + d))) continue;
        seenHost.add(h);
        urls.push(decoded);
      } catch {}
    }
  } catch {}
  return urls;
}

export async function searchCategoryStores({
  title,
  refPrice = 0,
  primaryUrl = "",
  folderName = "",
  scrapeLayer1Fn,
  isWafHostFn,
}) {
  const category = detectProductCategory(title, primaryUrl, folderName);
  let excludeHost = "";
  try { excludeHost = new URL(primaryUrl).hostname.replace(/^www\./, "").toLowerCase(); } catch {}

  const cleanQ = String(title || "")
    .replace(/[-–|]\s*fiyat[ıi].*$/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 75);

  const matchedOffers = [];
  const wafUrls = [];

  // 1. Kozmetik ise Gratis & Watsons açık OCC API'lerini paralel sorgula
  if (category === "cosmetics") {
    const [gr, wt] = await Promise.all([
      excludeHost.includes("gratis.com") ? Promise.resolve([]) : searchOccStore("https://www.gratis.com", "Gratis", cleanQ),
      excludeHost.includes("watsons.com") ? Promise.resolve([]) : searchOccStore("https://www.watsons.com.tr", "Watsons", cleanQ),
    ]);
    for (const c of [...gr, ...wt]) {
      if (isStrictProductMatch(title, refPrice, c.title, c.url, c.price_try, category)) {
        matchedOffers.push(c);
      }
    }
  }

  // 2. Kategori mağazaları (+ giyimde markanın kendi sitesi) aday URL keşfi
  const domains = CATEGORY_DOMAINS[category] || CATEGORY_DOMAINS.fashion;
  const candUrls = await discoverCandidateUrls(cleanQ, excludeHost, domains, category === "fashion");

  // 3. Aday URL'leri paralel tara (açık siteler anında fiyat+stok, WAF'lılar Brave kuyruğuna)
  await Promise.allSettled(
    candUrls.slice(0, 5).map(async (u) => {
      if (isWafHostFn && isWafHostFn(u)) {
        wafUrls.push(u);
        return;
      }
      const res = await scrapeLayer1Fn(u).catch(() => null);
      if (res?.ok && res.price_try > 0) {
        if (isStrictProductMatch(title, refPrice, res.title || "", u, res.price_try, category)) {
          matchedOffers.push({
            store_name: res.store_name || new URL(u).hostname.replace(/^www\./, ""),
            title: res.title || title,
            price_try: res.price_try,
            url: u,
            in_stock: res.in_stock ?? 1,
            stock_status: res.stock_status || "in_stock",
            stock_note: res.stock_note || "",
          });
        }
      } else if (res?.waf_blocked) {
        wafUrls.push(u);
      }
    })
  );

  return { category, matchedOffers, wafUrls };
}
