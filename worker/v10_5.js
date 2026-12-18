// Hayye Market v10.5.0 — Faz 3: Unified Calendar, Notification Center, Game Deals (GamerPower/CheapShark),
// iPhone Shortcut API, .ics Calendar Export, Size Profile, Shared Target Budgets, Gold/FX Alerts, Gift Reserve & Rename

function randomHex(len = 24) {
  const bytes = crypto.getRandomValues(new Uint8Array(Math.ceil(len / 2)));
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, len);
}

function escapeIcs(s) {
  return String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

function parseEventDateForIcs(dateLabel) {
  const s = String(dateLabel || "").trim();
  if (!s || /^yakında$/i.test(s)) return null;
  const isoM = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
  if (isoM) {
    const [, y, m, d, hh = "20", mm = "00"] = isoM;
    return `${y}${m}${d}T${hh}${mm}00`;
  }
  const trM = s.match(/(\d{1,2})\s+(ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)(?:\s+(\d{4}))?(?:.*?(\d{1,2}):(\d{2}))?/i);
  if (trM) {
    const months = { ocak: "01", "şubat": "02", mart: "03", nisan: "04", "mayıs": "05", haziran: "06", temmuz: "07", "ağustos": "08", "eylül": "09", ekim: "10", "kasım": "11", "aralık": "12" };
    const m = months[trM[2].toLowerCase()];
    if (m) {
      const y = trM[3] || String(new Date().getUTCFullYear());
      const d = trM[1].padStart(2, "0");
      const hh = (trM[4] || "20").padStart(2, "0");
      const mm = (trM[5] || "00").padStart(2, "0");
      return `${y}${m}${d}T${hh}${mm}00`;
    }
  }
  return null;
}

function istanbulTodayIso() {
  return new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);
}

function computeSubNextDueIso(sub) {
  const today = istanbulTodayIso();
  if (sub.renewal_date && /^\d{4}-\d{2}-\d{2}$/.test(String(sub.renewal_date)) && String(sub.renewal_date) >= today) {
    return String(sub.renewal_date);
  }
  const [ty, tm, td] = today.split("-").map(Number);
  const day = Math.min(28, Math.max(1, Number(sub.billing_day || 1)));
  let y = ty, m = tm;
  if (day < td) {
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function parseTrIpoEndDateIso(txt) {
  const s = String(txt || "").trim();
  if (!s || /ertelendi/i.test(s)) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const months = { ocak: 1, "şubat": 2, mart: 3, nisan: 4, "mayıs": 5, haziran: 6, temmuz: 7, "ağustos": 8, "eylül": 9, ekim: 10, "kasım": 11, "aralık": 12 };
  const matches = [...s.matchAll(/(\d{1,2})\s*(ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)(?:\s+(\d{4}))?/gi)];
  if (matches.length === 0) return null;
  const last = matches[matches.length - 1];
  const day = Number(last[1]);
  const mon = months[last[2].toLowerCase()];
  const yearM = s.match(/(20\d{2})/);
  const year = last[3] ? Number(last[3]) : yearM ? Number(yearM[1]) : new Date().getUTCFullYear();
  if (!mon || !day) return null;
  return `${year}-${String(mon).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

// Public routes (no session needed: .ics calendar file + X-Shortcut-Key iPhone Shortcut add)
export async function handlePublicV105Routes(request, env, path, method, jsonFn, trackUrlFn) {
  // F-2.4: Apple Calendar & Google Calendar (.ics)
  if (method === "GET" && /^\/api\/events\/[^/]+\/ics$/.test(path)) {
    const evId = decodeURIComponent(path.split("/")[3] || "");
    const ev = await env.DB.prepare("SELECT * FROM webview_events WHERE id = ?1").bind(evId).first();
    if (!ev) return new Response("Etkinlik bulunamadı", { status: 404 });
    const dtStart = parseEventDateForIcs(ev.date_label);
    if (!dtStart) return new Response("Etkinlik tarihi henüz belli değil.", { status: 404 });
    const uid = `${ev.id}@hayyemarket.com`;
    const nowStamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Hayye Market//Sahne//TR",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      `UID:${uid}`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART;TZID=Europe/Istanbul:${dtStart}`,
      `DURATION:PT2H`,
      `SUMMARY:${escapeIcs(ev.title)}`,
      `LOCATION:${escapeIcs([ev.venue, ev.city].filter(Boolean).join(", "))}`,
      `DESCRIPTION:${escapeIcs(`Hayye Market Sahne — ${ev.price_label || ""}\nBilet: ${ev.url || ""}`)}`,
      `URL:${ev.url || "https://hayyemarket.com"}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    return new Response(ics, {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `attachment; filename="hayye-etkinlik.ics"`,
      },
    });
  }

  // F-2.1: Spotify OAuth Callback -> En Çok Dinlenen 20 Sanatçıyı Sahne Radarına Otomatik Ekle
  if (method === "GET" && path === "/api/spotify/callback") {
    const u = new URL(request.url);
    const code = u.searchParams.get("code") || "";
    const state = u.searchParams.get("state") || "";
    if (!code || !state) return Response.redirect("https://hayyemarket.com/?spotify=cancel", 302);
    const stRow = await env.DB.prepare("SELECT val FROM settings WHERE key = ?1").bind(`spotify_state:${state}`).first();
    if (!stRow?.val) return Response.redirect("https://hayyemarket.com/?spotify=invalid_state", 302);
    await env.DB.prepare("DELETE FROM settings WHERE key = ?1").bind(`spotify_state:${state}`).run();
    const uid = Number(stRow.val);
    const cid = env.SPOTIFY_CLIENT_ID || "";
    const csec = env.SPOTIFY_CLIENT_SECRET || "";
    if (!cid || !csec) return Response.redirect("https://hayyemarket.com/?spotify=no_secret", 302);
    try {
      const tokRes = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Basic ${btoa(`${cid}:${csec}`)}`,
        },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          redirect_uri: "https://hayyemarket.com/api/spotify/callback",
        }).toString(),
      });
      const tokJson = await tokRes.json();
      if (!tokJson?.access_token) return Response.redirect("https://hayyemarket.com/?spotify=token_err", 302);
      // N11: Konser Hazırlığı playlist oluşturma için Spotify erişim belirtecini sakla
      await env.DB.prepare("INSERT INTO settings (key, val) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET val = excluded.val")
        .bind(`u:${uid}:spotify_token`, JSON.stringify({ access_token: tokJson.access_token, refresh_token: tokJson.refresh_token || "", expires_at: Date.now() + Number(tokJson.expires_in || 3600) * 1000 }))
        .run()
        .catch(() => {});
      const topRes = await fetch("https://api.spotify.com/v1/me/top/artists?limit=20&time_range=medium_term", {
        headers: { Authorization: `Bearer ${tokJson.access_token}` },
      });
      const topJson = await topRes.json();
      const names = (topJson?.items || []).map((a) => String(a?.name || "").trim()).filter(Boolean);
      if (names.length > 0) {
        const key = uid === 1 ? "event_radar_artists" : `u:${uid}:event_radar_artists`;
        const prevRow = await env.DB.prepare("SELECT val FROM settings WHERE key = ?1").bind(key).first();
        const merged = new Set(
          String(prevRow?.val || "")
            .split(/[,\n]+/)
            .map((s) => s.trim())
            .filter(Boolean)
        );
        for (const n of names) merged.add(n);
        const valStr = Array.from(merged).join(", ");
        await env.DB.prepare("INSERT INTO settings (key, val) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET val = excluded.val")
          .bind(key, valStr)
          .run();
      }
      return Response.redirect(`https://hayyemarket.com/?spotify=ok&count=${names.length}`, 302);
    } catch {
      return Response.redirect("https://hayyemarket.com/?spotify=err", 302);
    }
  }

  // F-1.20: iPhone Safari Kestirme ile 1 Tıkla Ürün Ekleme (X-Shortcut-Key)
  if (method === "POST" && path === "/api/shortcut/add") {
    const key = (request.headers.get("X-Shortcut-Key") || "").trim();
    if (!key) return jsonFn({ error: "X-Shortcut-Key başlığı gerekli." }, 401);
    const kRow = await env.DB.prepare(
      "SELECT u.id, u.username, u.display_name, u.role FROM user_api_keys k JOIN users u ON u.id = k.user_id WHERE k.api_key = ?1"
    ).bind(key).first();
    if (!kRow) return jsonFn({ error: "Geçersiz Kestirme anahtarı." }, 403);
    const b = await request.json().catch(() => ({}));
    const rawUrl = String(b.url || "").trim();
    const urlM = rawUrl.match(/https?:\/\/[^\s]+/i);
    if (!urlM) return jsonFn({ error: "Geçerli http/https linki bulunamadı." }, 400);
    const res = await trackUrlFn(kRow, urlM[0], Number(b.folderId || 1), String(b.note || ""));
    return jsonFn({ ok: true, ...res, message: "Hayye Market'e eklendi ✓" });
  }

  return null;
}

// Authed Faz 3 Routes
export async function handleAuthedV105Routes(request, env, path, method, activeUser, visibleWs, jsonFn) {
  // F-2.1: Spotify Sanatçı Radarı OAuth Başlatma
  if (path === "/api/spotify/auth-url" && method === "GET") {
    const cid = env.SPOTIFY_CLIENT_ID || "";
    if (!cid) return jsonFn({ error: "SPOTIFY_CLIENT_ID tanımlı değil." }, 400);
    const state = randomHex(20);
    await env.DB.prepare("INSERT INTO settings (key, val) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET val = excluded.val")
      .bind(`spotify_state:${state}`, String(activeUser.id))
      .run();
    const qs = new URLSearchParams({
      client_id: cid,
      response_type: "code",
      redirect_uri: "https://hayyemarket.com/api/spotify/callback",
      scope: "user-top-read playlist-modify-private",
      state,
    });
    return jsonFn({ ok: true, auth_url: `https://accounts.spotify.com/authorize?${qs.toString()}` });
  }

  // K-7.2: TCMB EVDS Canlı TÜFE Enflasyon Verisi
  if (path === "/api/evds/inflation" && method === "GET") {
    const info = await fetchTcmbEvdsInflation(env);
    return jsonFn({ ok: true, ...info });
  }

  // F-1.20 & F-11.6: Kişisel Kestirme / API Anahtarı
  if (path === "/api/shortcut-key" && method === "GET") {
    let row = await env.DB.prepare("SELECT api_key FROM user_api_keys WHERE user_id = ?1").bind(activeUser.id).first();
    if (!row) {
      const k = `hk_${randomHex(28)}`;
      await env.DB.prepare("INSERT INTO user_api_keys (user_id, api_key) VALUES (?1, ?2)").bind(activeUser.id, k).run();
      row = { api_key: k };
    }
    return jsonFn({ ok: true, api_key: row.api_key, endpoint: "https://hayyemarket.com/api/shortcut/add" });
  }
  if (path === "/api/shortcut-key" && method === "POST") {
    const k = `hk_${randomHex(28)}`;
    await env.DB.prepare(
      `INSERT INTO user_api_keys (user_id, api_key) VALUES (?1, ?2)
       ON CONFLICT(user_id) DO UPDATE SET api_key = excluded.api_key`
    ).bind(activeUser.id, k).run();
    return jsonFn({ ok: true, api_key: k, endpoint: "https://hayyemarket.com/api/shortcut/add" });
  }

  // F-4.11: Kişisel Beden Profili
  if (path === "/api/profile/sizes" && method === "GET") {
    const row = await env.DB.prepare("SELECT top_size, bottom_size, shoe_size FROM user_size_profile WHERE user_id = ?1")
      .bind(activeUser.id).first();
    return jsonFn({ ok: true, profile: row || { top_size: "", bottom_size: "", shoe_size: "" } });
  }
  if (path === "/api/profile/sizes" && method === "POST") {
    const b = await request.json();
    const top = String(b.top_size || "").trim().toUpperCase().slice(0, 12);
    const bot = String(b.bottom_size || "").trim().toUpperCase().slice(0, 12);
    const shoe = String(b.shoe_size || "").trim().toUpperCase().slice(0, 12);
    await env.DB.prepare(
      `INSERT INTO user_size_profile (user_id, top_size, bottom_size, shoe_size, updated_at)
       VALUES (?1, ?2, ?3, ?4, CURRENT_TIMESTAMP)
       ON CONFLICT(user_id) DO UPDATE SET top_size = excluded.top_size, bottom_size = excluded.bottom_size, shoe_size = excluded.shoe_size, updated_at = CURRENT_TIMESTAMP`
    ).bind(activeUser.id, top, bot, shoe).run();
    return jsonFn({ ok: true, profile: { top_size: top, bottom_size: bot, shoe_size: shoe } });
  }

  // F-4.2: Ortak Hedef Bütçeleri ("Mutfak Kurulumu 30.000 ₺")
  if (path === "/api/budgets" && method === "GET") {
    const ph = visibleWs.map((_, i) => `?${i + 1}`).join(",");
    const rows = (await env.DB.prepare(`SELECT * FROM shared_budgets WHERE workspace_id IN (${ph}) ORDER BY id DESC`).bind(...visibleWs).all()).results || [];
    const prods = (await env.DB.prepare(
      `SELECT p.folder_id, p.purchased_price_try, MIN(o.price_try) as best_p
       FROM products p LEFT JOIN offers o ON o.product_id = p.id AND o.price_try > 0
       WHERE p.workspace_id IN (${ph}) GROUP BY p.id`
    ).bind(...visibleWs).all()).results || [];
    const enriched = rows.map((b) => {
      const matched = b.folder_id ? prods.filter((p) => Number(p.folder_id) === Number(b.folder_id)) : prods;
      const planned = matched.reduce((a, p) => a + Number(p.purchased_price_try || p.best_p || 0), 0);
      const spent = matched.reduce((a, p) => a + Number(p.purchased_price_try || 0), 0);
      return {
        ...b,
        planned_try: Math.round(planned),
        spent_try: Math.round(spent),
        pct: b.target_try > 0 ? Math.min(100, Math.round((planned / b.target_try) * 100)) : 0,
      };
    });
    return jsonFn({ ok: true, budgets: enriched });
  }
  if (path === "/api/budgets" && method === "POST") {
    const b = await request.json();
    const title = String(b.title || "").trim().slice(0, 80);
    const target = Number(b.target_try || 0);
    if (!title || target <= 0) return jsonFn({ error: "Başlık ve pozitif bütçe tutarı gerekli." }, 400);
    const res = await env.DB.prepare(
      "INSERT INTO shared_budgets (workspace_id, title, target_try, folder_id) VALUES (?1, ?2, ?3, ?4)"
    ).bind(activeUser.id, title, target, b.folder_id ? Number(b.folder_id) : null).run();
    return jsonFn({ ok: true, id: res.meta?.last_row_id });
  }
  if (path.startsWith("/api/budgets/") && method === "DELETE") {
    const id = Number(path.split("/").pop());
    const ph = visibleWs.map((_, i) => `?${i + 2}`).join(",");
    await env.DB.prepare(`DELETE FROM shared_budgets WHERE id = ?1 AND workspace_id IN (${ph})`).bind(id, ...visibleWs).run();
    return jsonFn({ ok: true });
  }

  // F-5.3: Altın / Dolar / Euro Eşik Alarmları
  if (path === "/api/rate-alerts" && method === "GET") {
    const rows = (await env.DB.prepare("SELECT * FROM rate_alerts WHERE user_id = ?1 ORDER BY id DESC").bind(activeUser.id).all()).results || [];
    return jsonFn({ ok: true, alerts: rows });
  }
  if (path === "/api/rate-alerts" && method === "POST") {
    const b = await request.json();
    const asset = ["USD", "EUR", "GOLD"].includes(String(b.asset || "").toUpperCase()) ? String(b.asset).toUpperCase() : "GOLD";
    const direction = b.direction === "above" ? "above" : "below";
    const threshold = Number(b.threshold || 0);
    if (threshold <= 0) return jsonFn({ error: "Geçerli eşik tutarı gir." }, 400);
    const res = await env.DB.prepare(
      "INSERT INTO rate_alerts (user_id, asset, direction, threshold) VALUES (?1, ?2, ?3, ?4)"
    ).bind(activeUser.id, asset, direction, threshold).run();
    return jsonFn({ ok: true, id: res.meta?.last_row_id });
  }
  if (path.startsWith("/api/rate-alerts/") && path.endsWith("/rearm") && method === "POST") {
    const id = Number(path.split("/")[3]);
    await env.DB.prepare("UPDATE rate_alerts SET triggered = 0 WHERE id = ?1 AND user_id = ?2").bind(id, activeUser.id).run();
    return jsonFn({ ok: true });
  }
  if (path.startsWith("/api/rate-alerts/") && method === "DELETE") {
    const id = Number(path.split("/").pop());
    await env.DB.prepare("DELETE FROM rate_alerts WHERE id = ?1 AND user_id = ?2").bind(id, activeUser.id).run();
    return jsonFn({ ok: true });
  }

  // F-6.1: Uygulama İçi Bildirim Merkezi
  if (path === "/api/notifications/center" && method === "GET") {
    const rows = (
      await env.DB.prepare("SELECT * FROM notification_logs WHERE user_id = ?1 ORDER BY id DESC LIMIT 40")
        .bind(activeUser.id)
        .all()
        .catch(() => ({ results: [] }))
    ).results || [];
    return jsonFn({ ok: true, items: rows });
  }

  // F-11.1: Birleşik Takvim (Abonelikler + Sahne Etkinlikleri + Aktif Halka Arzlar)
  if (path === "/api/calendar/unified" && method === "GET") {
    const today = istanbulTodayIso();
    const weekIso = new Date(Date.now() + 3 * 3600_000 + 7 * 86400_000).toISOString().slice(0, 10);
    const monthIso = new Date(Date.now() + 3 * 3600_000 + 30 * 86400_000).toISOString().slice(0, 10);
    const [subsRes, evRes, ipoRes] = await Promise.all([
      env.DB.prepare("SELECT id, name, amount_try, billing_day, renewal_date, billing_cycle FROM subscriptions WHERE user_id = ?1 AND active = 1").bind(activeUser.id).all(),
      env.DB.prepare("SELECT id, title, date_label, venue, city, price_label, url FROM webview_events WHERE date_label != 'Yakında' AND date_label >= ?1 ORDER BY date_label ASC LIMIT 25").bind(today).all(),
      env.DB.prepare("SELECT company, symbol, stage, demand_end FROM mk_ipos WHERE stage IN ('talep','spk','spk_onay') LIMIT 20").all(),
    ]);
    const items = [];
    for (const s of subsRes.results || []) {
      const sortDate = computeSubNextDueIso(s);
      items.push({
        type: "subscription",
        icon: "📦",
        title: `${s.name} — ${Math.round(Number(s.amount_try || 0))} ₺`,
        date: sortDate,
        sort_date: sortDate,
        subtitle: s.billing_cycle === "yearly" ? "Yıllık abonelik" : s.billing_cycle === "quarterly" ? "3 aylık abonelik" : "Aylık abonelik",
      });
    }
    for (const e of evRes.results || []) {
      const iso = String(e.date_label || "").slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || iso < today) continue;
      items.push({
        type: "event",
        icon: "🎟️",
        title: e.title,
        date: e.date_label,
        sort_date: iso,
        subtitle: `${e.venue || e.city} · ${e.price_label || ""}`,
        url: e.url,
        ics_url: `/api/events/${encodeURIComponent(e.id)}/ics`,
      });
    }
    for (const ip of ipoRes.results || []) {
      const iso = parseTrIpoEndDateIso(ip.demand_end);
      if (!iso || iso < today) continue;
      items.push({
        type: "ipo",
        icon: "🛫",
        title: `Halka Arz: ${ip.symbol || ip.company}`,
        date: ip.demand_end || iso,
        sort_date: iso,
        subtitle: ip.company,
      });
    }
    items.sort((a, b) => String(a.sort_date || "9999").localeCompare(String(b.sort_date || "9999")));
    for (const it of items) {
      it.group = it.sort_date <= weekIso ? "Bu Hafta" : it.sort_date <= monthIso ? "Bu Ay" : "Sonra";
    }
    return jsonFn({ ok: true, items });
  }

  // K-4.5 & K-4.6: Canlı Oyun Fırsatları (GamerPower Ücretsiz Oyunlar + CheapShark PC Fırsatları)
  if (path === "/api/deals/games" && method === "GET") {
    const rateRow = await env.DB.prepare("SELECT usd_try FROM rates_cache WHERE id = 1").first().catch(() => null);
    const usd = Number(rateRow?.usd_try || 51);
    const [gpRes, csRes] = await Promise.allSettled([
      fetch("https://www.gamerpower.com/api/giveaways?type=game&sort-by=popularity", { headers: { "User-Agent": "HayyeMarket/10.7" } }).then((r) => (r.ok ? r.json() : [])),
      fetch("https://www.cheapshark.com/api/1.0/deals?storeID=1&upperPrice=15&pageSize=12&sortBy=Savings", { headers: { "User-Agent": "HayyeMarket/10.7" } }).then((r) => (r.ok ? r.json() : [])),
    ]);
    const freebies = (gpRes.status === "fulfilled" && Array.isArray(gpRes.value) ? gpRes.value : []).slice(0, 10).map((g) => ({
      id: `gp-${g.id}`,
      title: g.title,
      platform: g.platforms || "PC",
      worth: g.worth || "Ücretsiz",
      end_date: g.end_date && g.end_date !== "N/A" ? g.end_date : "",
      price_try: 0,
      discount_pct: 100,
      image_url: g.thumbnail || g.image || "",
      url: g.open_giveaway_url || g.gamerpower_url || "",
      source: "GamerPower (Ücretsiz)",
    }));
    const rawCs = csRes.status === "fulfilled" && Array.isArray(csRes.value) ? csRes.value : [];
    const steamDeals = rawCs.slice(0, 12).map((d) => ({
      id: `cs-${d.dealID}`,
      title: d.title,
      platform: "Steam",
      worth: `$${d.normalPrice}`,
      usd_sale: Number(d.salePrice || 0),
      price_try: Math.round(Number(d.salePrice || 0) * usd),
      price_note: `ABD fiyatı $${d.salePrice}`,
      discount_pct: Math.round(Number(d.savings || 0)),
      image_url: d.thumb || "",
      url: d.steamAppID ? `https://store.steampowered.com/app/${d.steamAppID}` : `https://www.cheapshark.com/redirect?dealID=${d.dealID}`,
      source: "Steam (ABD $)",
    }));
    return jsonFn({
      ok: true,
      freebies,
      steam_deals: steamDeals,
      steam_note: steamDeals.length === 0 ? "Steam (CheapShark) şu an yanıt vermedi veya geçici kısıtlı." : "Fiyatlar ABD $ bazlıdır; Steam TR bölgesel fiyatı farklı olabilir.",
    });
  }

  // F-1.7: Ürün Kısa Adı (display_name) & F-4.1: Gizli Hediye Ayırma
  if (method === "POST" && /^\/api\/products\/\d+\/(rename|gift-reserve)$/.test(path)) {
    const parts = path.split("/");
    const pid = Number(parts[3]);
    const act = parts[4];
    const pRow = await env.DB.prepare("SELECT id, workspace_id, gift_reserved_by FROM products WHERE id = ?1").bind(pid).first();
    if (!pRow || !visibleWs.includes(Number(pRow.workspace_id || 1))) return jsonFn({ error: "Yetkisiz" }, 403);
    if (act === "rename") {
      const b = await request.json();
      const dn = String(b.display_name || "").trim().slice(0, 100);
      await env.DB.prepare("UPDATE products SET display_name = ?1 WHERE id = ?2").bind(dn, pid).run();
      return jsonFn({ ok: true, display_name: dn });
    }
    if (act === "gift-reserve") {
      if (Number(pRow.workspace_id) === Number(activeUser.id)) {
        return jsonFn({ error: "Kendi ürününe gizli hediye işareti koyamazsın." }, 400);
      }
      const next = pRow.gift_reserved_by === activeUser.id ? null : activeUser.id;
      await env.DB.prepare("UPDATE products SET gift_reserved_by = ?1 WHERE id = ?2").bind(next, pid).run();
      return jsonFn({ ok: true, reserved: Boolean(next) });
    }
  }

  return null;
}

// K-7.2: TCMB EVDS3 Canlı TÜFE (2025=100: TP.TUKFIY2025.GENEL)
let cachedEvds = null;
let cachedEvdsAt = 0;
export async function fetchTcmbEvdsInflation(env) {
  if (cachedEvds && Date.now() - cachedEvdsAt < 12 * 3600_000) return cachedEvds;
  const apiKey = env?.TCMB_EVDS_API_KEY || "";
  if (!apiKey) return { live: false, tufe_yoy_pct: null, monthly_pct: null, period: "Anahtar yok" };
  try {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const endDate = `${pad(now.getUTCDate())}-${pad(now.getUTCMonth() + 1)}-${now.getUTCFullYear()}`;
    const startYear = now.getUTCFullYear() - 2;
    const startDate = `01-01-${startYear}`;
    const url = `https://evds3.tcmb.gov.tr/igmevdsms-dis/series=TP.TUKFIY2025.GENEL&startDate=${startDate}&endDate=${endDate}&type=json`;
    const r = await fetch(url, { headers: { key: apiKey, "User-Agent": "HayyeMarket/10.7" } });
    if (r.ok) {
      const j = await r.json();
      const valid = (j?.items || []).filter((x) => Number(x?.TP_TUKFIY2025_GENEL) > 0);
      if (valid.length >= 13) {
        const latest = valid[valid.length - 1];
        const prevYear = valid[valid.length - 13];
        const prevMonth = valid[valid.length - 2];
        const latestVal = Number(latest.TP_TUKFIY2025_GENEL);
        const prevYearVal = Number(prevYear.TP_TUKFIY2025_GENEL);
        const prevMonthVal = Number(prevMonth.TP_TUKFIY2025_GENEL);
        const yoy = ((latestVal - prevYearVal) / prevYearVal) * 100;
        const mom = ((latestVal - prevMonthVal) / prevMonthVal) * 100;
        cachedEvds = {
          live: true,
          tufe_yoy_pct: Number(yoy.toFixed(2)),
          monthly_pct: Number(mom.toFixed(2)),
          index_value: latestVal,
          period: String(latest.Tarih || ""),
        };
        cachedEvdsAt = Date.now();
        return cachedEvds;
      }
    }
  } catch {}
  return { live: false, tufe_yoy_pct: null, monthly_pct: null, period: "Veri alınamadı" };
}

// F-5.3 Cron checker for Gold/USD/EUR threshold alerts
export async function checkRateAlerts(db, rates, sendUserNtfyFn, env) {
  if (!rates || !rates.usd_try) return;
  const rows = (await db.prepare("SELECT * FROM rate_alerts WHERE triggered = 0").all().catch(() => ({ results: [] }))).results || [];
  for (const a of rows) {
    const cur = a.asset === "GOLD" ? Number(rates.gold_gram_try || 0) : a.asset === "EUR" ? Number(rates.eur_try || 0) : Number(rates.usd_try || 0);
    if (cur <= 0) continue;
    const hit = a.direction === "above" ? cur >= Number(a.threshold) : cur <= Number(a.threshold);
    if (hit) {
      await db.prepare("UPDATE rate_alerts SET triggered = 1 WHERE id = ?1").bind(a.id).run();
      const lbl = a.asset === "GOLD" ? "Gram Altın" : a.asset;
      const dirTxt = a.direction === "above" ? "üstüne çıktı" : "altına indi";
      await sendUserNtfyFn(
        db,
        Number(a.user_id),
        `💰 ${lbl} Alarmı Tetiklendi!`,
        `${lbl} şu an ${cur.toFixed(2)} ₺ (Hedef: ${a.threshold} ₺ ${dirTxt}).`,
        ["moneybag", "chart_with_upwards_trend"],
        "rate_alert",
        env
      );
    }
  }
}
