// Hayye Market v11.1.0 — Ortak Çeyiz Sistemi (Yalnızca Metehan & İlayda)
import { CEYIZ_SEED_ROOMS } from "./ceyiz_seed.js";

const VALID_PRIORITIES = new Set(["critical", "important", "optional"]);

function safePriority(p) {
  const s = String(p || "").trim().toLowerCase();
  return VALID_PRIORITIES.has(s) ? s : "important";
}

function getPartnerUserId(activeUser) {
  if (activeUser.role === "partner" && activeUser.partner_workspace_id) {
    return Number(activeUser.partner_workspace_id);
  }
  return null;
}

async function resolveNotifyTarget(db, activeUser) {
  if (activeUser.role === "partner") {
    return Number(activeUser.partner_workspace_id || 1);
  }
  const p = await db
    .prepare("SELECT id FROM users WHERE role = 'partner' AND partner_workspace_id = ?1 LIMIT 1")
    .bind(activeUser.id)
    .first()
    .catch(() => null);
  return p?.id ? Number(p.id) : null;
}

async function ensureCeyizSeeded(db) {
  const cnt = await db.prepare("SELECT COUNT(*) AS c FROM ceyiz_rooms").first().catch(() => ({ c: 0 }));
  if (Number(cnt?.c || 0) > 0) return;

  for (let rIdx = 0; rIdx < CEYIZ_SEED_ROOMS.length; rIdx++) {
    const room = CEYIZ_SEED_ROOMS[rIdx];
    const rRes = await db
      .prepare("INSERT OR IGNORE INTO ceyiz_rooms (name, icon, sort_order) VALUES (?1, ?2, ?3)")
      .bind(room.name, room.icon || "home", rIdx + 1)
      .run();
    let roomId = rRes.meta?.last_row_id;
    if (!roomId) {
      const existing = await db.prepare("SELECT id FROM ceyiz_rooms WHERE name = ?1").bind(room.name).first();
      roomId = existing?.id;
    }
    if (!roomId || !Array.isArray(room.items) || room.items.length === 0) continue;

    const stmts = room.items.map((item, iIdx) =>
      db
        .prepare(
          `INSERT INTO ceyiz_items (room_id, sub_category, title, quantity_label, priority, is_purchased, sort_order, created_by)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'Metehan')`
        )
        .bind(
          roomId,
          item.sub_category || "Genel",
          item.title,
          item.quantity_label || "1",
          safePriority(item.priority),
          item.is_purchased ? 1 : 0,
          iIdx + 1
        )
    );
    // D1 batch in chunks of 40 for safety
    for (let k = 0; k < stmts.length; k += 40) {
      await db.batch(stmts.slice(k, k + 40));
    }
  }
}

async function cleanupOrphanCeyizProduct(db, productId) {
  if (!productId) return;
  const pid = Number(productId);
  const pRow = await db.prepare("SELECT id, is_ceyiz FROM products WHERE id = ?1").bind(pid).first().catch(() => null);
  if (!pRow || Number(pRow.is_ceyiz || 0) !== 1) return;
  const ref = await db
    .prepare("SELECT COUNT(*) AS c FROM ceyiz_candidates WHERE product_id = ?1")
    .bind(pid)
    .first()
    .catch(() => ({ c: 0 }));
  if (Number(ref?.c || 0) === 0) {
    await db.prepare("DELETE FROM products WHERE id = ?1 AND is_ceyiz = 1").bind(pid).run().catch(() => {});
  }
}

function candidateEffectivePrice(c, offersByP) {
  if (c.product_id && offersByP.has(Number(c.product_id))) {
    const offs = offersByP.get(Number(c.product_id));
    const inStock = offs.filter((o) => Number(o.in_stock ?? 1) !== 0 && Number(o.price_try) > 0);
    if (inStock.length > 0) return Number(inStock[0].price_try);
    const anyPos = offs.filter((o) => Number(o.price_try) > 0);
    if (anyPos.length > 0) return Number(anyPos[0].price_try);
  }
  return c.manual_price_try != null && Number(c.manual_price_try) > 0 ? Number(c.manual_price_try) : 0;
}

function estimateItemPrice(item, cands, offersByP) {
  if (item.estimated_budget_try != null && Number(item.estimated_budget_try) > 0) {
    return Number(item.estimated_budget_try);
  }
  const priced = cands
    .map((c) => ({
      price: candidateEffectivePrice(c, offersByP),
      both: Number(c.like_metehan) === 1 && Number(c.like_ilayda) === 1,
      anyLike: Number(c.like_metehan) === 1 || Number(c.like_ilayda) === 1,
    }))
    .filter((x) => x.price > 0);
  if (priced.length === 0) return 0;
  const both = priced.filter((x) => x.both).sort((a, b) => a.price - b.price);
  if (both.length > 0) return both[0].price;
  const liked = priced.filter((x) => x.anyLike).sort((a, b) => a.price - b.price);
  if (liked.length > 0) return liked[0].price;
  return priced.sort((a, b) => a.price - b.price)[0].price;
}

async function buildEnrichedCandidates(db, candRows) {
  const pids = [...new Set(candRows.map((c) => Number(c.product_id || 0)).filter((id) => id > 0))];
  const prodMap = new Map();
  const offersByP = new Map();
  const histByP = new Map();

  if (pids.length > 0) {
    const [pRes, oRes, hRes] = await Promise.all([
      db.prepare(
        `SELECT id, title, image_url, primary_url, last_scrape_status, last_scrape_at, last_scrape_source, is_ceyiz
         FROM products WHERE id IN (SELECT DISTINCT product_id FROM ceyiz_candidates WHERE product_id IS NOT NULL)`
      ).all(),
      db.prepare(
        `SELECT product_id, store_name, seller_name, price_try, in_stock, stock_status, stock_note, url
         FROM offers WHERE product_id IN (SELECT DISTINCT product_id FROM ceyiz_candidates WHERE product_id IS NOT NULL)
         ORDER BY price_try ASC`
      ).all(),
      db.prepare(
        `SELECT product_id, ts, price_try FROM price_history
         WHERE product_id IN (SELECT DISTINCT product_id FROM ceyiz_candidates WHERE product_id IS NOT NULL)
         ORDER BY ts ASC`
      ).all(),
    ]);
    for (const p of pRes.results || []) prodMap.set(Number(p.id), p);
    for (const o of oRes.results || []) {
      const k = Number(o.product_id);
      if (!offersByP.has(k)) offersByP.set(k, []);
      offersByP.get(k).push(o);
    }
    for (const h of hRes.results || []) {
      const k = Number(h.product_id);
      if (!histByP.has(k)) histByP.set(k, []);
      histByP.get(k).push({ ts: h.ts, price_try: Number(h.price_try) });
    }
  }

  const enriched = candRows.map((c) => {
    const pid = c.product_id ? Number(c.product_id) : null;
    const prod = pid ? prodMap.get(pid) : null;
    const offs = pid ? offersByP.get(pid) || [] : [];
    const bestOffer =
      offs.find((o) => Number(o.in_stock ?? 1) !== 0 && Number(o.price_try) > 0) ||
      offs.find((o) => Number(o.price_try) > 0) ||
      offs[0] ||
      null;
    const rawHist = pid ? histByP.get(pid) || [] : [];
    const history = rawHist.slice(-14);
    const livePrice =
      bestOffer && Number(bestOffer.price_try) > 0
        ? Number(bestOffer.price_try)
        : c.manual_price_try != null && Number(c.manual_price_try) > 0
          ? Number(c.manual_price_try)
          : 0;
    let priceDropPct = 0;
    if (history.length >= 2 && livePrice > 0) {
      const maxH = Math.max(...history.map((x) => x.price_try));
      if (maxH > livePrice) {
        priceDropPct = Math.round(((livePrice - maxH) / maxH) * 100);
      }
    }
    const cleanHost = (() => {
      const u = c.url || prod?.primary_url || "";
      if (!u.startsWith("http")) return "";
      try {
        return new URL(u).hostname.replace(/^www\./, "");
      } catch {
        return "";
      }
    })();

    return {
      id: Number(c.id),
      item_id: Number(c.item_id),
      product_id: pid,
      title: c.title || prod?.title || "Aday Ürün",
      url: c.url || prod?.primary_url || "",
      image_url: c.image_url || prod?.image_url || "",
      store_name: bestOffer?.store_name || c.store_name || cleanHost || "Mağaza",
      manual_price_try: c.manual_price_try != null ? Number(c.manual_price_try) : null,
      live_price_try: livePrice,
      stock_status: bestOffer?.stock_status || (bestOffer && Number(bestOffer.in_stock) === 0 ? "out_of_stock" : "in_stock"),
      stock_note: bestOffer?.stock_note || "",
      scrape_status: prod?.last_scrape_status || (pid ? "ok" : "manual"),
      last_scrape_at: prod?.last_scrape_at || null,
      is_hidden_from_gallery: prod ? Number(prod.is_ceyiz || 0) === 1 : true,
      price_drop_pct: priceDropPct,
      history,
      note: c.note || "",
      added_by: c.added_by || "Metehan",
      like_metehan: Number(c.like_metehan || 0) === 1,
      like_ilayda: Number(c.like_ilayda || 0) === 1,
      is_mutual: Number(c.like_metehan || 0) === 1 && Number(c.like_ilayda || 0) === 1,
      created_at: c.created_at,
    };
  });

  // Sort: mutual favorites first, then any like, then lowest positive price
  enriched.sort((a, b) => {
    if (a.is_mutual !== b.is_mutual) return a.is_mutual ? -1 : 1;
    const aLike = a.like_metehan || a.like_ilayda;
    const bLike = b.like_metehan || b.like_ilayda;
    if (aLike !== bLike) return aLike ? -1 : 1;
    const ap = a.live_price_try > 0 ? a.live_price_try : Number.MAX_SAFE_INTEGER;
    const bp = b.live_price_try > 0 ? b.live_price_try : Number.MAX_SAFE_INTEGER;
    return ap - bp;
  });

  return { enriched, offersByP };
}

export async function handleCeyizRoutes(request, env, path, method, activeUser, helpers) {
  if (!path.startsWith("/api/ceyiz")) return null;
  const { json, fetchMarketRates, isWafHost, scrapeLayer1, upsertProduct, enqueueJob, waitForJob, sendUserNtfy } = helpers;

  // Strict Couple-Only Isolation: ONLY Metehan (admin) & İlayda (partner)
  if (!activeUser || (activeUser.role !== "admin" && activeUser.role !== "partner")) {
    return json({ error: "Bu alan yalnızca Metehan & İlayda içindir." }, 403);
  }

  await ensureCeyizSeeded(env.DB);

  // GET /api/ceyiz/overview
  if (method === "GET" && path === "/api/ceyiz/overview") {
    const [rRes, iRes, cRes, oRes] = await Promise.all([
      env.DB.prepare("SELECT * FROM ceyiz_rooms ORDER BY sort_order ASC, id ASC").all(),
      env.DB.prepare("SELECT * FROM ceyiz_items ORDER BY sort_order ASC, id ASC").all(),
      env.DB.prepare("SELECT id, item_id, product_id, manual_price_try, like_metehan, like_ilayda FROM ceyiz_candidates").all(),
      env.DB.prepare(
        `SELECT product_id, price_try, in_stock FROM offers
         WHERE product_id IN (SELECT DISTINCT product_id FROM ceyiz_candidates WHERE product_id IS NOT NULL)
         ORDER BY price_try ASC`
      ).all(),
    ]);

    const offersByP = new Map();
    for (const o of oRes.results || []) {
      const k = Number(o.product_id);
      if (!offersByP.has(k)) offersByP.set(k, []);
      offersByP.get(k).push(o);
    }
    const candsByItem = new Map();
    for (const c of cRes.results || []) {
      const k = Number(c.item_id);
      if (!candsByItem.has(k)) candsByItem.set(k, []);
      candsByItem.get(k).push(c);
    }

    const roomStats = new Map();
    for (const r of rRes.results || []) {
      roomStats.set(Number(r.id), {
        id: Number(r.id),
        name: r.name,
        icon: r.icon || "home",
        sort_order: Number(r.sort_order || 0),
        total_items: 0,
        purchased_count: 0,
        gift_count: 0,
        spent_try: 0,
        estimated_remaining_try: 0,
        candidate_count: 0,
      });
    }

    let totalItems = 0;
    let purchasedCount = 0;
    let giftCount = 0;
    let spentTry = 0;
    let estimatedRemainingTry = 0;
    let candidateCount = 0;

    for (const item of iRes.results || []) {
      const rs = roomStats.get(Number(item.room_id));
      if (!rs) continue;
      const cands = candsByItem.get(Number(item.id)) || [];
      totalItems += 1;
      rs.total_items += 1;
      candidateCount += cands.length;
      rs.candidate_count += cands.length;

      if (Number(item.is_purchased || 0) === 1) {
        purchasedCount += 1;
        rs.purchased_count += 1;
        if (Number(item.is_gift || 0) === 1) {
          giftCount += 1;
          rs.gift_count += 1;
        } else {
          const paid = Number(item.purchased_price_try || 0);
          spentTry += paid;
          rs.spent_try += paid;
        }
      } else {
        const est = estimateItemPrice(item, cands, offersByP);
        estimatedRemainingTry += est;
        rs.estimated_remaining_try += est;
      }
    }

    return json({
      summary: {
        total_items: totalItems,
        purchased_count: purchasedCount,
        gift_count: giftCount,
        spent_try: Math.round(spentTry),
        estimated_remaining_try: Math.round(estimatedRemainingTry),
        candidate_count: candidateCount,
      },
      rooms: [...roomStats.values()].map((r) => ({
        ...r,
        spent_try: Math.round(r.spent_try),
        estimated_remaining_try: Math.round(r.estimated_remaining_try),
      })),
    });
  }

  // POST /api/ceyiz/rooms
  if (method === "POST" && path === "/api/ceyiz/rooms") {
    const b = await request.json();
    const name = String(b.name || "").trim().slice(0, 60);
    const icon = String(b.icon || "home").trim().slice(0, 30);
    if (!name) return json({ error: "Oda adı gerekli." }, 400);
    const maxS = await env.DB.prepare("SELECT COALESCE(MAX(sort_order), 0) AS m FROM ceyiz_rooms").first();
    try {
      const res = await env.DB
        .prepare("INSERT INTO ceyiz_rooms (name, icon, sort_order) VALUES (?1, ?2, ?3)")
        .bind(name, icon, Number(maxS?.m || 0) + 1)
        .run();
      return json({ ok: true, id: res.meta?.last_row_id, name, icon });
    } catch {
      return json({ error: "Bu isimde bir oda zaten var." }, 409);
    }
  }

  // PATCH /api/ceyiz/rooms/:id
  const roomPatchMatch = path.match(/^\/api\/ceyiz\/rooms\/(\d+)$/);
  if (method === "PATCH" && roomPatchMatch) {
    const roomId = Number(roomPatchMatch[1]);
    const b = await request.json();
    const cur = await env.DB.prepare("SELECT * FROM ceyiz_rooms WHERE id = ?1").bind(roomId).first();
    if (!cur) return json({ error: "Oda bulunamadı." }, 404);
    const name = String(b.name ?? cur.name).trim().slice(0, 60);
    const icon = String(b.icon ?? cur.icon).trim().slice(0, 30);
    if (!name) return json({ error: "Oda adı boş olamaz." }, 400);
    await env.DB.prepare("UPDATE ceyiz_rooms SET name = ?1, icon = ?2 WHERE id = ?3").bind(name, icon, roomId).run();
    return json({ ok: true });
  }

  // DELETE /api/ceyiz/rooms/:id
  if (method === "DELETE" && roomPatchMatch) {
    const roomId = Number(roomPatchMatch[1]);
    const linked = (
      await env.DB
        .prepare(
          `SELECT DISTINCT c.product_id FROM ceyiz_candidates c
           JOIN ceyiz_items i ON i.id = c.item_id
           WHERE i.room_id = ?1 AND c.product_id IS NOT NULL`
        )
        .bind(roomId)
        .all()
    ).results || [];
    await env.DB.prepare("DELETE FROM ceyiz_rooms WHERE id = ?1").bind(roomId).run();
    for (const row of linked) {
      await cleanupOrphanCeyizProduct(env.DB, row.product_id);
    }
    return json({ ok: true });
  }

  // GET /api/ceyiz/rooms/:id/items
  const roomItemsMatch = path.match(/^\/api\/ceyiz\/rooms\/(\d+)\/items$/);
  if (method === "GET" && roomItemsMatch) {
    const roomId = Number(roomItemsMatch[1]);
    const room = await env.DB.prepare("SELECT * FROM ceyiz_rooms WHERE id = ?1").bind(roomId).first();
    if (!room) return json({ error: "Oda bulunamadı." }, 404);

    const [iRes, cRes] = await Promise.all([
      env.DB.prepare("SELECT * FROM ceyiz_items WHERE room_id = ?1 ORDER BY sort_order ASC, id ASC").bind(roomId).all(),
      env.DB.prepare(
        `SELECT c.* FROM ceyiz_candidates c
         JOIN ceyiz_items i ON i.id = c.item_id
         WHERE i.room_id = ?1`
      ).bind(roomId).all(),
    ]);

    const { enriched } = await buildEnrichedCandidates(env.DB, cRes.results || []);
    const candsByItem = new Map();
    for (const c of enriched) {
      if (!candsByItem.has(c.item_id)) candsByItem.set(c.item_id, []);
      candsByItem.get(c.item_id).push(c);
    }

    const subSet = new Set();
    const items = (iRes.results || []).map((it) => {
      const sub = it.sub_category || "Genel";
      subSet.add(sub);
      const cands = candsByItem.get(Number(it.id)) || [];
      return {
        id: Number(it.id),
        room_id: Number(it.room_id),
        sub_category: sub,
        title: it.title,
        quantity_label: it.quantity_label || "1",
        priority: safePriority(it.priority),
        is_purchased: Number(it.is_purchased || 0) === 1,
        purchased_candidate_id: it.purchased_candidate_id != null ? Number(it.purchased_candidate_id) : null,
        purchased_price_try: it.purchased_price_try != null ? Number(it.purchased_price_try) : null,
        is_gift: Number(it.is_gift || 0) === 1,
        purchased_at: it.purchased_at || null,
        purchased_note: it.purchased_note || "",
        estimated_budget_try: it.estimated_budget_try != null ? Number(it.estimated_budget_try) : null,
        sort_order: Number(it.sort_order || 0),
        created_by: it.created_by || "Metehan",
        candidates: cands,
      };
    });

    return json({
      room: {
        id: Number(room.id),
        name: room.name,
        icon: room.icon || "home",
        sort_order: Number(room.sort_order || 0),
      },
      sub_categories: [...subSet],
      items,
    });
  }

  // POST /api/ceyiz/items
  if (method === "POST" && path === "/api/ceyiz/items") {
    const b = await request.json();
    const roomId = Number(b.room_id || 0);
    const title = String(b.title || "").trim().slice(0, 140);
    const subCategory = String(b.sub_category || "Genel").trim().slice(0, 60) || "Genel";
    const quantityLabel = String(b.quantity_label || "1").trim().slice(0, 30) || "1";
    const priority = safePriority(b.priority);
    const est = b.estimated_budget_try != null && b.estimated_budget_try !== "" ? Math.max(0, Number(b.estimated_budget_try)) : null;
    if (!roomId || !title) return json({ error: "Oda ve kalem adı gerekli." }, 400);
    const maxS = await env.DB.prepare("SELECT COALESCE(MAX(sort_order), 0) AS m FROM ceyiz_items WHERE room_id = ?1").bind(roomId).first();
    const res = await env.DB
      .prepare(
        `INSERT INTO ceyiz_items (room_id, sub_category, title, quantity_label, priority, estimated_budget_try, sort_order, created_by)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`
      )
      .bind(roomId, subCategory, title, quantityLabel, priority, est, Number(maxS?.m || 0) + 1, activeUser.display_name || "Metehan")
      .run();
    return json({ ok: true, id: res.meta?.last_row_id });
  }

  // PATCH /api/ceyiz/items/:id
  const itemMatch = path.match(/^\/api\/ceyiz\/items\/(\d+)$/);
  if (method === "PATCH" && itemMatch) {
    const itemId = Number(itemMatch[1]);
    const cur = await env.DB.prepare("SELECT * FROM ceyiz_items WHERE id = ?1").bind(itemId).first();
    if (!cur) return json({ error: "Kalem bulunamadı." }, 404);
    const b = await request.json();
    const title = String(b.title ?? cur.title).trim().slice(0, 140);
    const subCategory = String(b.sub_category ?? cur.sub_category).trim().slice(0, 60) || "Genel";
    const quantityLabel = String(b.quantity_label ?? cur.quantity_label).trim().slice(0, 30) || "1";
    const priority = b.priority != null ? safePriority(b.priority) : safePriority(cur.priority);
    const roomId = b.room_id != null ? Number(b.room_id) : Number(cur.room_id);
    const est =
      b.estimated_budget_try === undefined
        ? cur.estimated_budget_try
        : b.estimated_budget_try === null || b.estimated_budget_try === ""
          ? null
          : Math.max(0, Number(b.estimated_budget_try));
    if (!title) return json({ error: "Kalem adı boş olamaz." }, 400);
    await env.DB
      .prepare(
        `UPDATE ceyiz_items SET room_id = ?1, sub_category = ?2, title = ?3, quantity_label = ?4, priority = ?5, estimated_budget_try = ?6
         WHERE id = ?7`
      )
      .bind(roomId, subCategory, title, quantityLabel, priority, est, itemId)
      .run();
    return json({ ok: true });
  }

  // DELETE /api/ceyiz/items/:id
  if (method === "DELETE" && itemMatch) {
    const itemId = Number(itemMatch[1]);
    const linked = (
      await env.DB.prepare("SELECT DISTINCT product_id FROM ceyiz_candidates WHERE item_id = ?1 AND product_id IS NOT NULL").bind(itemId).all()
    ).results || [];
    await env.DB.prepare("DELETE FROM ceyiz_items WHERE id = ?1").bind(itemId).run();
    for (const row of linked) {
      await cleanupOrphanCeyizProduct(env.DB, row.product_id);
    }
    return json({ ok: true });
  }

  // POST /api/ceyiz/items/:id/purchase
  const purchaseMatch = path.match(/^\/api\/ceyiz\/items\/(\d+)\/purchase$/);
  if (method === "POST" && purchaseMatch) {
    const itemId = Number(purchaseMatch[1]);
    const cur = await env.DB.prepare("SELECT * FROM ceyiz_items WHERE id = ?1").bind(itemId).first();
    if (!cur) return json({ error: "Kalem bulunamadı." }, 404);
    const b = await request.json();
    const isPurchased = b.is_purchased ? 1 : 0;
    const isGift = isPurchased && b.is_gift ? 1 : 0;
    const candId = isPurchased && b.purchased_candidate_id ? Number(b.purchased_candidate_id) : null;
    const paidPrice =
      isPurchased && !isGift && b.purchased_price_try != null && b.purchased_price_try !== ""
        ? Math.max(0, Number(b.purchased_price_try))
        : null;
    const purchasedAt = isPurchased ? String(b.purchased_at || new Date().toISOString().slice(0, 10)).slice(0, 32) : null;
    const purchasedNote = isPurchased ? String(b.purchased_note || "").trim().slice(0, 240) : "";

    await env.DB
      .prepare(
        `UPDATE ceyiz_items
         SET is_purchased = ?1, purchased_candidate_id = ?2, purchased_price_try = ?3, is_gift = ?4, purchased_at = ?5, purchased_note = ?6
         WHERE id = ?7`
      )
      .bind(isPurchased, candId, paidPrice, isGift, purchasedAt, purchasedNote, itemId)
      .run();

    if (isPurchased && !cur.is_purchased) {
      const targetId = await resolveNotifyTarget(env.DB, activeUser);
      if (targetId) {
        const msg = isGift
          ? `${activeUser.display_name}, "${cur.title}" kalemini hediye olarak işaretledi.`
          : `${activeUser.display_name}, "${cur.title}" kalemini aldı${paidPrice ? ` (${Math.round(paidPrice)} ₺)` : ""}.`;
        await sendUserNtfy(env.DB, targetId, "🏠 Çeyizden Alındı!", msg, ["house", "white_check_mark"], "partner_events", env).catch(() => {});
      }
    }
    return json({ ok: true });
  }

  // POST /api/ceyiz/items/:id/candidates
  const candAddMatch = path.match(/^\/api\/ceyiz\/items\/(\d+)\/candidates$/);
  if (method === "POST" && candAddMatch) {
    const itemId = Number(candAddMatch[1]);
    const item = await env.DB.prepare("SELECT * FROM ceyiz_items WHERE id = ?1").bind(itemId).first();
    if (!item) return json({ error: "Kalem bulunamadı." }, 404);
    const b = await request.json();
    const note = String(b.note || "").trim().slice(0, 240);
    const isAdmin = activeUser.role === "admin";
    const likeMetehan = isAdmin ? 1 : 0;
    const likeIlayda = isAdmin ? 0 : 1;
    const addedBy = activeUser.display_name || (isAdmin ? "Metehan" : "İlayda");

    // Case 1: Link existing gallery product
    if (b.existing_product_id) {
      const pid = Number(b.existing_product_id);
      const pRow = await env.DB.prepare("SELECT * FROM products WHERE id = ?1").bind(pid).first();
      if (!pRow) return json({ error: "Ürün bulunamadı." }, 404);
      const partnerId = getPartnerUserId(activeUser);
      const ownerOk =
        activeUser.role === "admin" ||
        Number(pRow.workspace_id) === activeUser.id ||
        (partnerId != null && Number(pRow.workspace_id) === partnerId);
      if (!ownerOk) return json({ error: "Bu ürüne erişim iznin yok." }, 403);
      if (b.hide_from_gallery) {
        await env.DB.prepare("UPDATE products SET is_ceyiz = 1 WHERE id = ?1").bind(pid).run();
      }
      const res = await env.DB
        .prepare(
          `INSERT INTO ceyiz_candidates (item_id, product_id, title, url, image_url, store_name, note, added_by, like_metehan, like_ilayda)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)`
        )
        .bind(itemId, pid, pRow.display_name || pRow.title || "Ürün", pRow.primary_url || "", pRow.image_url || "", "", note, addedBy, likeMetehan, likeIlayda)
        .run();
      return json({ ok: true, id: res.meta?.last_row_id, product_id: pid });
    }

    // Case 2: New URL -> Scrape & create hidden product (is_ceyiz = 1) with full price tracking
    const targetUrl = String(b.url || "").trim();
    if (targetUrl.startsWith("http")) {
      const rates = await fetchMarketRates(env.DB);
      let host = "";
      try { host = new URL(targetUrl).hostname.replace(/^www\./, ""); } catch { host = "Mağaza"; }
      let pid = null;
      let title = String(b.title || "").trim() || `${host} — taranıyor...`;
      let imageUrl = "";
      let storeName = host;
      let manualPrice = b.manual_price_try != null && b.manual_price_try !== "" ? Number(b.manual_price_try) : null;
      let scrapeMode = "queued";

      if (!isWafHost(targetUrl)) {
        const l1 = await scrapeLayer1(targetUrl).catch(() => null);
        if (l1?.ok && l1.price_try > 0) {
          pid = await upsertProduct(env.DB, {
            workspace_id: activeUser.id,
            added_by: addedBy,
            folder_id: 5, // Mutfak Çeyiz folder
            title: l1.title,
            image_url: l1.image_url,
            primary_url: targetUrl,
            store_name: l1.store_name,
            seller_name: l1.store_name,
            price_try: l1.price_try,
            usd_rate: rates.usd_try,
            source: l1.source,
            sizes: l1.sizes,
            color_variants: l1.color_variants,
            scrape_status: "ok",
            scrape_source: l1.source,
            in_stock: l1.in_stock ?? 1,
            stock_status: l1.stock_status || "in_stock",
            stock_note: l1.stock_note || "",
            is_ceyiz: 1,
          }, env);
          title = l1.title || title;
          imageUrl = l1.image_url || "";
          storeName = l1.store_name || host;
          scrapeMode = l1.source || "ok";
        }
      }

      if (!pid) {
        const targetWorker = isWafHost(targetUrl) ? "brave" : "pc";
        pid = await upsertProduct(env.DB, {
          workspace_id: activeUser.id,
          added_by: addedBy,
          folder_id: 5,
          title,
          image_url: "",
          primary_url: targetUrl,
          store_name: host,
          seller_name: host,
          price_try: manualPrice && manualPrice > 0 ? manualPrice : 0,
          usd_rate: rates.usd_try,
          source: "queued",
          scrape_status: targetWorker === "brave" ? "waiting_brave" : "waiting_pc",
          scrape_source: targetWorker,
          is_ceyiz: 1,
        }, env);
        const jid = await enqueueJob(env.DB, "scrape_url", targetWorker, {
          product_id: pid, folder_id: 5, url: targetUrl, workspace_id: activeUser.id, added_by: addedBy,
        });
        await waitForJob(env.DB, jid, 5500);
        const refreshed = await env.DB.prepare("SELECT title, image_url FROM products WHERE id = ?1").bind(pid).first();
        if (refreshed?.title && !refreshed.title.includes("taranıyor...")) title = refreshed.title;
        if (refreshed?.image_url) imageUrl = refreshed.image_url;
        scrapeMode = targetWorker;
      }

      const res = await env.DB
        .prepare(
          `INSERT INTO ceyiz_candidates (item_id, product_id, title, url, image_url, store_name, manual_price_try, note, added_by, like_metehan, like_ilayda)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)`
        )
        .bind(itemId, pid, title, targetUrl, imageUrl, storeName, manualPrice, note, addedBy, likeMetehan, likeIlayda)
        .run();
      return json({ ok: true, id: res.meta?.last_row_id, product_id: pid, mode: scrapeMode });
    }

    // Case 3: Manual / Store candidate (no URL)
    const manualTitle = String(b.title || "").trim().slice(0, 160);
    if (!manualTitle) return json({ error: "Ürün adı veya geçerli link gir." }, 400);
    const manualPrice = b.manual_price_try != null && b.manual_price_try !== "" ? Math.max(0, Number(b.manual_price_try)) : null;
    const storeName = String(b.store_name || "").trim().slice(0, 80);
    const res = await env.DB
      .prepare(
        `INSERT INTO ceyiz_candidates (item_id, product_id, title, url, image_url, store_name, manual_price_try, note, added_by, like_metehan, like_ilayda)
         VALUES (?1, NULL, ?2, '', '', ?3, ?4, ?5, ?6, ?7, ?8)`
      )
      .bind(itemId, manualTitle, storeName, manualPrice, note, addedBy, likeMetehan, likeIlayda)
      .run();
    return json({ ok: true, id: res.meta?.last_row_id, product_id: null, mode: "manual" });
  }

  // POST /api/ceyiz/candidates/:id/like
  const candLikeMatch = path.match(/^\/api\/ceyiz\/candidates\/(\d+)\/like$/);
  if (method === "POST" && candLikeMatch) {
    const cid = Number(candLikeMatch[1]);
    const c = await env.DB
      .prepare("SELECT c.*, i.title AS item_title FROM ceyiz_candidates c JOIN ceyiz_items i ON i.id = c.item_id WHERE c.id = ?1")
      .bind(cid)
      .first();
    if (!c) return json({ error: "Aday bulunamadı." }, 404);
    const isAdmin = activeUser.role === "admin";
    const col = isAdmin ? "like_metehan" : "like_ilayda";
    const nextVal = Number(c[col] || 0) === 1 ? 0 : 1;
    await env.DB.prepare(`UPDATE ceyiz_candidates SET ${col} = ?1 WHERE id = ?2`).bind(nextVal, cid).run();
    const otherLiked = Number(c[isAdmin ? "like_ilayda" : "like_metehan"] || 0) === 1;
    const isMutual = nextVal === 1 && otherLiked;
    if (isMutual) {
      const targetId = await resolveNotifyTarget(env.DB, activeUser);
      if (targetId) {
        await sendUserNtfy(
          env.DB,
          targetId,
          "💘 Ortak Çeyiz Favorisi!",
          `"${c.item_title}" için ikiniz de aynı ürünü beğendiniz: ${c.title}`,
          ["heart", "house"],
          "partner_events",
          env
        ).catch(() => {});
      }
    }
    return json({
      ok: true,
      like_metehan: isAdmin ? nextVal === 1 : Number(c.like_metehan || 0) === 1,
      like_ilayda: isAdmin ? Number(c.like_ilayda || 0) === 1 : nextVal === 1,
      is_mutual: isMutual,
    });
  }

  // POST /api/ceyiz/candidates/:id/refresh
  const candRefreshMatch = path.match(/^\/api\/ceyiz\/candidates\/(\d+)\/refresh$/);
  if (method === "POST" && candRefreshMatch) {
    const cid = Number(candRefreshMatch[1]);
    const c = await env.DB.prepare("SELECT * FROM ceyiz_candidates WHERE id = ?1").bind(cid).first();
    if (!c || !c.product_id) return json({ error: "Fiyat takibi bağlı ürün yok." }, 400);
    const pRow = await env.DB.prepare("SELECT * FROM products WHERE id = ?1").bind(c.product_id).first();
    if (!pRow || !String(pRow.primary_url || "").startsWith("http")) {
      return json({ error: "Güncellenecek link yok." }, 400);
    }
    const rates = await fetchMarketRates(env.DB);
    if (!isWafHost(pRow.primary_url)) {
      const l1 = await scrapeLayer1(pRow.primary_url).catch(() => null);
      if (l1?.ok && l1.price_try > 0) {
        await upsertProduct(env.DB, {
          workspace_id: pRow.workspace_id,
          added_by: pRow.added_by,
          folder_id: pRow.folder_id || 5,
          title: l1.title,
          image_url: l1.image_url,
          primary_url: pRow.primary_url,
          store_name: l1.store_name,
          seller_name: l1.store_name,
          price_try: l1.price_try,
          usd_rate: rates.usd_try,
          source: l1.source,
          sizes: l1.sizes,
          color_variants: l1.color_variants,
          scrape_status: "ok",
          scrape_source: l1.source,
          in_stock: l1.in_stock ?? 1,
          stock_status: l1.stock_status || "in_stock",
          stock_note: l1.stock_note || "",
        }, env);
        return json({ ok: true, mode: l1.source, price_try: l1.price_try });
      }
    }
    const targetWorker = isWafHost(pRow.primary_url) ? "brave" : "pc";
    const jid = await enqueueJob(env.DB, "refresh_product", targetWorker, {
      product_id: pRow.id, folder_id: pRow.folder_id || 5, url: pRow.primary_url, workspace_id: pRow.workspace_id,
    });
    await waitForJob(env.DB, jid, 5500);
    return json({ ok: true, queued_for: targetWorker });
  }

  // PATCH & DELETE /api/ceyiz/candidates/:id
  const candMatch = path.match(/^\/api\/ceyiz\/candidates\/(\d+)$/);
  if (method === "PATCH" && candMatch) {
    const cid = Number(candMatch[1]);
    const cur = await env.DB.prepare("SELECT * FROM ceyiz_candidates WHERE id = ?1").bind(cid).first();
    if (!cur) return json({ error: "Aday bulunamadı." }, 404);
    const b = await request.json();
    const title = String(b.title ?? cur.title).trim().slice(0, 160);
    const note = String(b.note ?? cur.note).trim().slice(0, 240);
    const storeName = String(b.store_name ?? cur.store_name).trim().slice(0, 80);
    const manualPrice =
      b.manual_price_try === undefined
        ? cur.manual_price_try
        : b.manual_price_try === null || b.manual_price_try === ""
          ? null
          : Math.max(0, Number(b.manual_price_try));
    await env.DB
      .prepare("UPDATE ceyiz_candidates SET title = ?1, note = ?2, store_name = ?3, manual_price_try = ?4 WHERE id = ?5")
      .bind(title || cur.title, note, storeName, manualPrice, cid)
      .run();
    return json({ ok: true });
  }

  if (method === "DELETE" && candMatch) {
    const cid = Number(candMatch[1]);
    const cur = await env.DB.prepare("SELECT product_id FROM ceyiz_candidates WHERE id = ?1").bind(cid).first();
    await env.DB.prepare("DELETE FROM ceyiz_candidates WHERE id = ?1").bind(cid).run();
    if (cur?.product_id) {
      await cleanupOrphanCeyizProduct(env.DB, cur.product_id);
    }
    return json({ ok: true });
  }

  return json({ error: "Bulunamadı." }, 404);
}
