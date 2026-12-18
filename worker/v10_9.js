// Hayye Market v10.9.0 — Faz C:
// N2: Butik Kaydır (boutique_swipes + taste_profile + İlayda Eşleşme)
// N3: Kombin Stüdyosu (outfits + outfit_items + outfit_drop)
// N5: İlayda'nın Zevki (STRICT ADMIN-ONLY — role === 'admin' zorunlu, 403 korumalı!)

const SWIPE_SHOPIFY_BOUTIQUES = [
  { host: "lowerastore.com", label: "Lowera" },
  { host: "www.itsbasic.com", label: "It's Basic" },
  { host: "www.flawwears.com", label: "Flaw Wears" },
  { host: "voidtr.com", label: "Void TR" },
  { host: "quiteoften.store", label: "Quite Often" },
  { host: "www.no362clo.com", label: "No362 Clo" },
  { host: "straydogs.com.tr", label: "Stray Dogs" },
  { host: "kufstudio.com", label: "Küf Studio" },
  { host: "tarmacstudios.com", label: "Tarmac Studios" },
  { host: "spookproject.com", label: "Spook Project" },
];

function extractStyleTags(title, productType = "") {
  const txt = `${title || ""} ${productType || ""}`.toLowerCase();
  const known = [
    "baggy", "oversize", "boxy", "crop", "triko", "kazak", "hoodie", "sweat", "jean", "denim",
    "pantolon", "ceket", "deri", "bomber", "tişört", "gömlek", "etek", "elbise", "çanta",
    "siyah", "lacivert", "bordo", "gri", "beyaz", "kahverengi", "haki", "pembe", "kırmızı", "mavi",
  ];
  return known.filter((k) => txt.includes(k));
}

async function fetchSwipePoolFromBoutiques(limitPerStore = 6) {
  // Her turda rastgele 5 butikten canlı Shopify products.json çek (hızlı & taze!)
  const shuffled = [...SWIPE_SHOPIFY_BOUTIQUES].sort(() => Math.random() - 0.5).slice(0, 5);
  const results = await Promise.allSettled(
    shuffled.map(async (b) => {
      const r = await fetch(`https://${b.host}/products.json?limit=${limitPerStore}`, {
        headers: { "User-Agent": "Mozilla/5.0 Chrome/131.0.0.0", Accept: "application/json" },
      });
      if (!r.ok) return [];
      const j = await r.json().catch(() => null);
      const list = Array.isArray(j?.products) ? j.products : [];
      const cleanHost = b.host.replace(/^www\./, "");
      return list
        .map((p) => {
          const v0 = Array.isArray(p.variants) ? p.variants.find((v) => v.available !== false) || p.variants[0] : null;
          const price = Number(v0?.price || 0);
          const img = p.images?.[0]?.src || "";
          if (!p.title || !img || price <= 0) return null;
          const url = `https://${b.host}/products/${p.handle}`;
          return {
            item_key: `${cleanHost}:${p.handle}`,
            store_host: cleanHost,
            store_label: b.label,
            title: String(p.title).slice(0, 110),
            price_try: Math.round(price),
            image_url: img,
            url,
            tags: extractStyleTags(p.title, p.product_type),
          };
        })
        .filter(Boolean);
    })
  );
  const deck = [];
  for (const r of results) {
    if (r.status === "fulfilled" && Array.isArray(r.value)) deck.push(...r.value);
  }
  return deck;
}

async function updateTasteProfile(db, userId, storeHost, priceTry, tags, weight = 1) {
  const prev = await db.prepare("SELECT * FROM taste_profile WHERE user_id = ?1").bind(userId).first().catch(() => null);
  let stores = {};
  let tagMap = {};
  try { stores = JSON.parse(prev?.preferred_stores_json || "{}"); } catch {}
  try { tagMap = JSON.parse(prev?.preferred_tags_json || "{}"); } catch {}
  if (storeHost) stores[storeHost] = Number(stores[storeHost] || 0) + weight;
  for (const t of tags || []) tagMap[t] = Number(tagMap[t] || 0) + weight;
  const likes = Number(prev?.like_count || 0) + (weight > 0 ? 1 : 0);
  let pMin = Number(prev?.price_sweet_min || 0);
  let pMax = Number(prev?.price_sweet_max || 0);
  if (weight > 0 && priceTry > 0) {
    pMin = pMin === 0 ? priceTry : Math.round(pMin * 0.7 + Math.min(pMin, priceTry) * 0.3);
    pMax = pMax === 0 ? priceTry : Math.round(pMax * 0.7 + Math.max(pMax, priceTry) * 0.3);
  }
  await db
    .prepare(
      `INSERT INTO taste_profile (user_id, preferred_stores_json, preferred_tags_json, price_sweet_min, price_sweet_max, like_count, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, CURRENT_TIMESTAMP)
       ON CONFLICT(user_id) DO UPDATE SET
         preferred_stores_json = excluded.preferred_stores_json,
         preferred_tags_json = excluded.preferred_tags_json,
         price_sweet_min = excluded.price_sweet_min,
         price_sweet_max = excluded.price_sweet_max,
         like_count = excluded.like_count,
         updated_at = CURRENT_TIMESTAMP`
    )
    .bind(userId, JSON.stringify(stores), JSON.stringify(tagMap), pMin, pMax, likes)
    .run();
}

export async function handleAuthedV109Routes(request, env, path, method, activeUser, visibleWs, jsonFn, helpers) {
  const { trackUrlFn, sendUserNtfyFn } = helpers || {};

  // ==================== N2: BUTİK KAYDIR ====================
  if (path === "/api/swipe/deck" && method === "GET") {
    const [pool, swipedRows, tasteRow] = await Promise.all([
      fetchSwipePoolFromBoutiques(6),
      env.DB.prepare("SELECT item_key FROM boutique_swipes WHERE user_id = ?1").bind(activeUser.id).all().catch(() => ({ results: [] })),
      env.DB.prepare("SELECT * FROM taste_profile WHERE user_id = ?1").bind(activeUser.id).first().catch(() => null),
    ]);
    const swipedSet = new Set((swipedRows.results || []).map((r) => r.item_key));
    let partnerLikedSet = new Set();
    const partnerIds = visibleWs.filter((w) => Number(w) !== Number(activeUser.id));
    if (partnerIds.length > 0) {
      const pRows = (
        await env.DB.prepare("SELECT item_key FROM boutique_swipes WHERE user_id = ?1 AND decision IN ('like','super')")
          .bind(partnerIds[0])
          .all()
          .catch(() => ({ results: [] }))
      ).results || [];
      partnerLikedSet = new Set(pRows.map((r) => r.item_key));
    }

    let prefStores = {};
    let prefTags = {};
    try { prefStores = JSON.parse(tasteRow?.preferred_stores_json || "{}"); } catch {}
    try { prefTags = JSON.parse(tasteRow?.preferred_tags_json || "{}"); } catch {}

    const deck = pool
      .filter((item) => !swipedSet.has(item.item_key))
      .map((item) => {
        let affinity = Number(prefStores[item.store_host] || 0) * 2;
        for (const t of item.tags) affinity += Number(prefTags[t] || 0);
        const partnerLiked = partnerLikedSet.has(item.item_key);
        if (partnerLiked) affinity += 6;
        return { ...item, affinity, partner_liked: partnerLiked };
      })
      .sort((a, b) => b.affinity - a.affinity + (Math.random() - 0.5) * 3)
      .slice(0, 20);

    return jsonFn({
      ok: true,
      deck,
      taste: tasteRow
        ? {
            like_count: Number(tasteRow.like_count || 0),
            top_stores: Object.entries(prefStores).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => k),
            top_tags: Object.entries(prefTags).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k]) => k),
          }
        : null,
    });
  }

  if (path === "/api/swipe/vote" && method === "POST") {
    const b = await request.json();
    const itemKey = String(b.item_key || "").trim().slice(0, 120);
    const decision = ["like", "pass", "super"].includes(String(b.decision || "")) ? String(b.decision) : "pass";
    if (!itemKey) return jsonFn({ error: "item_key gerekli" }, 400);
    const storeHost = String(b.store_host || "").slice(0, 80);
    const title = String(b.title || "").slice(0, 140);
    const priceTry = Number(b.price_try || 0);
    const imageUrl = String(b.image_url || "").slice(0, 400);
    const url = String(b.url || "").slice(0, 400);
    const tags = Array.isArray(b.tags) ? b.tags.slice(0, 10) : extractStyleTags(title);

    await env.DB.prepare(
      `INSERT INTO boutique_swipes (user_id, item_key, store_host, title, price_try, image_url, url, decision, tags_json, created_at)
       VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,CURRENT_TIMESTAMP)
       ON CONFLICT(user_id, item_key) DO UPDATE SET decision = excluded.decision, created_at = CURRENT_TIMESTAMP`
    )
      .bind(activeUser.id, itemKey, storeHost, title, priceTry, imageUrl, url, decision, JSON.stringify(tags))
      .run();

    if (decision === "like" || decision === "super") {
      await updateTasteProfile(env.DB, activeUser.id, storeHost, priceTry, tags, decision === "super" ? 2 : 1);
    }

    let tracked = false;
    if (decision === "super" && url && trackUrlFn) {
      try {
        await trackUrlFn(activeUser, url, 2, "⭐ Butik Kaydır Süper Beğeni");
        tracked = true;
      } catch {}
    }

    // Eşleşme kontrolü (Partner de beğendiyse!)
    let isMatch = false;
    if (decision === "like" || decision === "super") {
      const otherRow = await env.DB.prepare(
        "SELECT user_id FROM boutique_swipes WHERE item_key = ?1 AND user_id != ?2 AND decision IN ('like','super') LIMIT 1"
      )
        .bind(itemKey, activeUser.id)
        .first()
        .catch(() => null);
      if (otherRow?.user_id) {
        isMatch = true;
        if (sendUserNtfyFn) {
          await sendUserNtfyFn(
            env.DB,
            Number(otherRow.user_id),
            "💘 Butik Eşleşmesi!",
            `${activeUser.display_name} de aynı ürünü beğendi: ${title} (${priceTry} ₺)`,
            ["heart", "sparkles"],
            "partner_events",
            env,
            { url: url || "https://hayyemarket.com" }
          );
        }
      }
    }

    return jsonFn({ ok: true, decision, tracked, match: isMatch });
  }

  if (path === "/api/swipe/matches" && method === "GET") {
    const [myLikes, mutual] = await Promise.all([
      env.DB.prepare(
        "SELECT * FROM boutique_swipes WHERE user_id = ?1 AND decision IN ('like','super') ORDER BY created_at DESC LIMIT 30"
      ).bind(activeUser.id).all().catch(() => ({ results: [] })),
      env.DB.prepare(
        `SELECT a.* FROM boutique_swipes a
         JOIN boutique_swipes b ON a.item_key = b.item_key AND b.user_id != a.user_id
         WHERE a.user_id = ?1 AND a.decision IN ('like','super') AND b.decision IN ('like','super')
         ORDER BY a.created_at DESC LIMIT 20`
      ).bind(activeUser.id).all().catch(() => ({ results: [] })),
    ]);
    return jsonFn({ ok: true, likes: myLikes.results || [], matches: mutual.results || [] });
  }

  // ==================== N3: KOMBİN STÜDYOSU ====================
  if (path === "/api/outfits" && method === "GET") {
    const ph = visibleWs.map((_, i) => `?${i + 1}`).join(",");
    const outRows = (
      await env.DB.prepare(`SELECT * FROM outfits WHERE workspace_id IN (${ph}) ORDER BY id DESC LIMIT 30`)
        .bind(...visibleWs)
        .all()
        .catch(() => ({ results: [] }))
    ).results || [];
    if (outRows.length === 0) return jsonFn({ ok: true, outfits: [] });
    const oIds = outRows.map((o) => o.id);
    const oPh = oIds.map((_, i) => `?${i + 1}`).join(",");
    const itemRows = (
      await env.DB.prepare(
        `SELECT oi.*, p.title AS prod_title, p.display_name AS prod_display_name, p.image_url AS prod_image, p.primary_url AS prod_url,
                (SELECT MIN(price_try) FROM offers WHERE product_id = p.id AND price_try > 0) AS prod_price
         FROM outfit_items oi LEFT JOIN products p ON p.id = oi.product_id
         WHERE oi.outfit_id IN (${oPh})`
      )
        .bind(...oIds)
        .all()
        .catch(() => ({ results: [] }))
    ).results || [];

    const byOutfit = new Map();
    for (const it of itemRows) {
      if (!byOutfit.has(it.outfit_id)) byOutfit.set(it.outfit_id, []);
      byOutfit.get(it.outfit_id).push({
        id: it.id,
        product_id: it.product_id,
        slot: it.slot,
        title: it.prod_display_name || it.prod_title || it.custom_title || "Parça",
        image_url: it.prod_image || it.custom_image || "",
        price_try: Number(it.prod_price || it.custom_price_try || 0),
        url: it.prod_url || "",
      });
    }

    const outfits = outRows.map((o) => {
      const items = byOutfit.get(o.id) || [];
      const liveTotal = Math.round(items.reduce((a, x) => a + Number(x.price_try || 0), 0));
      const initTotal = Number(o.initial_total_try || liveTotal);
      const dropPct = initTotal > 0 && liveTotal > 0 && liveTotal < initTotal ? Math.round(((initTotal - liveTotal) / initTotal) * 100) : 0;
      return { ...o, items, live_total_try: liveTotal, outfit_drop_pct: dropPct };
    });
    return jsonFn({ ok: true, outfits });
  }

  if (path === "/api/outfits" && method === "POST") {
    const b = await request.json();
    const name = String(b.name || "").trim().slice(0, 80);
    const occasion = String(b.occasion || "Günlük").trim().slice(0, 40);
    const season = String(b.season || "4 Mevsim").trim().slice(0, 40);
    const notes = String(b.notes || "").trim().slice(0, 200);
    const items = Array.isArray(b.items) ? b.items.slice(0, 8) : [];
    if (!name || items.length === 0) return jsonFn({ error: "Kombin adı ve en az 1 ürün gerekli." }, 400);

    let initTotal = 0;
    for (const it of items) initTotal += Number(it.price_try || 0);
    const res = await env.DB.prepare(
      "INSERT INTO outfits (workspace_id, name, occasion, season, notes, initial_total_try, created_at, updated_at) VALUES (?1,?2,?3,?4,?5,?6,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)"
    )
      .bind(activeUser.id, name, occasion, season, notes, Math.round(initTotal))
      .run();
    const oid = res.meta?.last_row_id;
    for (const it of items) {
      await env.DB.prepare(
        "INSERT INTO outfit_items (outfit_id, product_id, slot, custom_title, custom_image, custom_price_try) VALUES (?1,?2,?3,?4,?5,?6)"
      )
        .bind(oid, it.product_id ? Number(it.product_id) : null, String(it.slot || "top"), String(it.title || "").slice(0, 100), String(it.image_url || ""), Number(it.price_try || 0))
        .run();
    }
    return jsonFn({ ok: true, id: oid });
  }

  if (path.startsWith("/api/outfits/") && method === "DELETE") {
    const id = Number(path.split("/").pop());
    const ph = visibleWs.map((_, i) => `?${i + 2}`).join(",");
    const row = await env.DB.prepare(`SELECT id FROM outfits WHERE id = ?1 AND workspace_id IN (${ph})`).bind(id, ...visibleWs).first();
    if (!row) return jsonFn({ error: "Bulunamadı" }, 404);
    await env.DB.prepare("DELETE FROM outfit_items WHERE outfit_id = ?1").bind(id).run();
    await env.DB.prepare("DELETE FROM outfits WHERE id = ?1").bind(id).run();
    return jsonFn({ ok: true });
  }

  // ==================== N5: İLAYDA'NIN ZEVKİ (STRICT ADMIN-ONLY!) ====================
  if (path === "/api/admin/partner-taste" && method === "GET") {
    if (activeUser.role !== "admin") {
      return jsonFn({ error: "Yetkisiz" }, 403);
    }
    // Partner hesabını bul (role = 'partner')
    const partner = await env.DB.prepare("SELECT id, username, display_name FROM users WHERE role = 'partner' ORDER BY id ASC LIMIT 1").first();
    if (!partner) return jsonFn({ ok: true, partner: null });

    const [prodsRes, swipesRes, sizeRes, storeSizeRes] = await Promise.all([
      env.DB.prepare(
        `SELECT p.id, p.title, p.display_name, p.image_url, p.primary_url, p.personal_note, p.desire_score, p.gift_reserved_by, p.purchased_price_try,
                (SELECT MIN(price_try) FROM offers WHERE product_id = p.id AND price_try > 0) AS best_price,
                (SELECT store_name FROM offers WHERE product_id = p.id AND price_try > 0 ORDER BY price_try ASC LIMIT 1) AS best_store
         FROM products p WHERE p.workspace_id = ?1 ORDER BY p.desire_score DESC, p.id DESC LIMIT 40`
      ).bind(partner.id).all().catch(() => ({ results: [] })),
      env.DB.prepare("SELECT * FROM boutique_swipes WHERE user_id = ?1 AND decision IN ('like','super') ORDER BY created_at DESC LIMIT 30")
        .bind(partner.id).all().catch(() => ({ results: [] })),
      env.DB.prepare("SELECT top_size, bottom_size, shoe_size FROM user_size_profile WHERE user_id = ?1").bind(partner.id).first().catch(() => null),
      env.DB.prepare("SELECT store_host, category, size_label, fit_note FROM user_store_sizes WHERE user_id = ?1 ORDER BY store_host ASC").bind(partner.id).all().catch(() => ({ results: [] })),
    ]);

    const prods = prodsRes.results || [];
    const swipes = swipesRes.results || [];
    const brandCounts = new Map();
    const tagCounts = new Map();
    const prices = [];

    for (const p of prods) {
      if (p.best_store) brandCounts.set(p.best_store, (brandCounts.get(p.best_store) || 0) + 2);
      if (Number(p.best_price) > 0) prices.push(Number(p.best_price));
      for (const t of extractStyleTags(p.title)) tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
    }
    for (const s of swipes) {
      if (s.store_host) brandCounts.set(s.store_host, (brandCounts.get(s.store_host) || 0) + 1);
      if (Number(s.price_try) > 0) prices.push(Number(s.price_try));
      for (const t of extractStyleTags(s.title)) tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
    }

    prices.sort((a, b) => a - b);
    const medianPrice = prices.length ? Math.round(prices[Math.floor(prices.length / 2)]) : 0;
    const topBrands = Array.from(brandCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, score]) => ({ name, score }));
    const topTags = Array.from(tagCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([tag, count]) => ({ tag, count }));
    const giftIdeas = prods
      .filter((p) => p.purchased_price_try == null)
      .slice(0, 12)
      .map((p) => ({
        id: p.id,
        title: p.display_name || p.title,
        image_url: p.image_url,
        url: p.primary_url,
        price_try: Number(p.best_price || 0),
        store: p.best_store || "",
        note: p.personal_note || "",
        desire_score: Number(p.desire_score || 3),
        reserved: Boolean(p.gift_reserved_by),
      }));

    return jsonFn({
      ok: true,
      partner: { id: partner.id, name: partner.display_name || partner.username },
      median_price_try: medianPrice,
      top_brands: topBrands,
      top_tags: topTags,
      size_profile: sizeRes || { top_size: "", bottom_size: "", shoe_size: "" },
      store_sizes: storeSizeRes.results || [],
      gift_ideas: giftIdeas,
      liked_swipes: swipes.slice(0, 10),
    });
  }

  return null;
}
