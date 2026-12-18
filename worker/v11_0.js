// Hayye Market v11.0.0 — Faz D:
// N8: Mağazada Var mı? (Inditex & TR Fiziksel Mağaza Stok Kontrolü)
// N9: AVM Modu (Seçili AVM'de deneyebileceğin takip ürünleri + beden/not)
// N7: Drop Takvimi (Shopify/ikas drop radar + özel drop ekleme)
// N4: Kombini Çöz (Cloudflare Workers AI Vision ile tek fotoğraftan parça parça arama)
// N10: Mailden Siparişler (Gmail OAuth + TR e-ticaret sipariş & kargo ayrıştırıcı)
// N11: Konser Hazırlığı (setlist.fm + Spotify özel çalma listesi oluşturucu)

function randHex(len = 20) {
  const bytes = crypto.getRandomValues(new Uint8Array(Math.ceil(len / 2)));
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, len);
}

const TR_MALLS = {
  "Zorlu Center": ["zara", "bershka", "pullandbear", "stradivarius", "massimodutti", "oysho", "mango", "hm", "sephora", "mac", "kiko", "beymen", "apple", "dyson", "nike", "adidas", "superstep", "sneaksup", "mediamarkt", "dr", "mavi", "gratis", "watsons"],
  "İstinyePark": ["zara", "bershka", "pullandbear", "stradivarius", "massimodutti", "oysho", "mango", "hm", "sephora", "mac", "beymen", "boyner", "dyson", "nike", "adidas", "superstep", "sneaksup", "dr", "mavi", "gratis", "watsons", "teknosa"],
  "Akasya": ["zara", "bershka", "pullandbear", "stradivarius", "oysho", "mango", "hm", "sephora", "mac", "kiko", "beymen", "apple", "dyson", "nike", "adidas", "superstep", "sneaksup", "teknosa", "mediamarkt", "dr", "mavi", "gratis", "watsons", "rossmann"],
  "Emaar Square": ["zara", "bershka", "pullandbear", "stradivarius", "massimodutti", "mango", "sephora", "mac", "beymen", "nike", "adidas", "superstep", "sneaksup", "mediamarkt", "dr", "gratis", "watsons"],
  "Cevahir": ["zara", "bershka", "pullandbear", "stradivarius", "mango", "hm", "sephora", "kiko", "boyner", "nike", "adidas", "superstep", "sneaksup", "teknosa", "mediamarkt", "dr", "mavi", "lcw", "defacto", "koton", "gratis", "watsons", "rossmann"],
  "Vadistanbul": ["zara", "bershka", "pullandbear", "stradivarius", "massimodutti", "oysho", "mango", "hm", "sephora", "mac", "kiko", "beymen", "boyner", "dyson", "nike", "adidas", "superstep", "sneaksup", "mediamarkt", "teknosa", "dr", "mavi", "gratis", "watsons", "rossmann"],
  "Kanyon": ["hm", "mango", "sephora", "mac", "beymen", "dyson", "nike", "superstep", "dr", "mavi", "watsons"],
  "Mall of İstanbul": ["zara", "bershka", "pullandbear", "stradivarius", "mango", "hm", "sephora", "kiko", "boyner", "nike", "adidas", "superstep", "sneaksup", "mediamarkt", "teknosa", "vatan", "dr", "mavi", "lcw", "defacto", "koton", "gratis", "watsons", "rossmann"],
  "Forum İstanbul": ["zara", "bershka", "pullandbear", "stradivarius", "mango", "hm", "boyner", "nike", "adidas", "superstep", "mediamarkt", "teknosa", "dr", "mavi", "lcw", "defacto", "koton", "gratis", "watsons"],
  "Ankamall": ["zara", "bershka", "pullandbear", "stradivarius", "mango", "hm", "sephora", "boyner", "nike", "adidas", "superstep", "sneaksup", "mediamarkt", "teknosa", "dr", "mavi", "lcw", "defacto", "koton", "gratis", "watsons", "rossmann"],
  "Optimum İzmir": ["zara", "bershka", "pullandbear", "stradivarius", "mango", "hm", "sephora", "boyner", "nike", "adidas", "superstep", "mediamarkt", "teknosa", "dr", "mavi", "lcw", "defacto", "koton", "gratis", "watsons"],
};

const PHYSICAL_STORE_FINDERS = {
  "zara.com": { brand: "Zara", inditex: true, finder: "https://www.zara.com/tr/tr/z-stores-st1404.html" },
  "bershka.com": { brand: "Bershka", inditex: true, finder: "https://www.bershka.com/tr/magazalarimiz.html" },
  "pullandbear.com": { brand: "Pull&Bear", inditex: true, finder: "https://www.pullandbear.com/tr/magazalar.html" },
  "stradivarius.com": { brand: "Stradivarius", inditex: true, finder: "https://www.stradivarius.com/tr/magazalar.html" },
  "massimodutti.com": { brand: "Massimo Dutti", inditex: true, finder: "https://www.massimodutti.com/tr/magazalar" },
  "oysho.com": { brand: "Oysho", inditex: true, finder: "https://www.oysho.com/tr/magazalar" },
  "mango.com": { brand: "Mango", inditex: false, finder: "https://shop.mango.com/tr/magazalar" },
  "hm.com": { brand: "H&M", inditex: false, finder: "https://www2.hm.com/tr_tr/musteri-hizmetleri/shopping-at-hm/store-locator.html" },
  "sephora.com.tr": { brand: "Sephora", inditex: false, finder: "https://www.sephora.com.tr/magazalar/" },
  "gratis.com": { brand: "Gratis", inditex: false, finder: "https://www.gratis.com/magazalarimiz" },
  "watsons.com.tr": { brand: "Watsons", inditex: false, finder: "https://www.watsons.com.tr/magazalarimiz" },
  "superstep.com.tr": { brand: "SuperStep", inditex: false, finder: "https://www.superstep.com.tr/magazalarimiz/" },
  "sneaksup.com": { brand: "Sneaks Up", inditex: false, finder: "https://www.sneaksup.com/magazalar" },
  "mediamarkt.com.tr": { brand: "MediaMarkt", inditex: false, finder: "https://www.mediamarkt.com.tr/tr/store/store-finder" },
  "teknosa.com": { brand: "Teknosa", inditex: false, finder: "https://www.teknosa.com/magazalar" },
  "vatanbilgisayar.com": { brand: "Vatan Bilgisayar", inditex: false, finder: "https://www.vatanbilgisayar.com/magazalar/" },
};

function matchBrandKey(text) {
  const low = String(text || "").toLowerCase();
  const keys = [
    ["zara", "zara"], ["bershka", "bershka"], ["pullandbear", "pullandbear"], ["pull&bear", "pullandbear"],
    ["stradivarius", "stradivarius"], ["massimodutti", "massimodutti"], ["oysho", "oysho"],
    ["mango", "mango"], ["hm.com", "hm"], ["h&m", "hm"], ["sephora", "sephora"], ["gratis", "gratis"],
    ["watsons", "watsons"], ["rossmann", "rossmann"], ["beymen", "beymen"], ["boyner", "boyner"],
    ["dyson", "dyson"], ["apple", "apple"], ["nike", "nike"], ["adidas", "adidas"],
    ["superstep", "superstep"], ["sneaksup", "sneaksup"], ["sneaks up", "sneaksup"],
    ["mediamarkt", "mediamarkt"], ["teknosa", "teknosa"], ["vatan", "vatan"], ["d&r", "dr"], ["dr.com.tr", "dr"],
    ["mavi", "mavi"], ["lcw", "lcw"], ["defacto", "defacto"], ["koton", "koton"], ["kiko", "kiko"], ["maccosmetics", "mac"],
  ];
  for (const [needle, key] of keys) {
    if (low.includes(needle)) return key;
  }
  return "";
}

// Public routes: Gmail OAuth callback (N10)
export async function handlePublicV110Routes(request, env, path, method) {
  if (method === "GET" && path === "/api/gmail/callback") {
    const u = new URL(request.url);
    const code = u.searchParams.get("code") || "";
    const state = u.searchParams.get("state") || "";
    if (!code || !state) return Response.redirect("https://hayyemarket.com/?gmail=cancel", 302);
    const stRow = await env.DB.prepare("SELECT val FROM settings WHERE key = ?1").bind(`gmail_state:${state}`).first();
    if (!stRow?.val) return Response.redirect("https://hayyemarket.com/?gmail=invalid_state", 302);
    await env.DB.prepare("DELETE FROM settings WHERE key = ?1").bind(`gmail_state:${state}`).run();
    const uid = Number(stRow.val);
    const cid = env.GOOGLE_CLIENT_ID || "";
    const csec = env.GOOGLE_CLIENT_SECRET || "";
    if (!cid || !csec) return Response.redirect("https://hayyemarket.com/?gmail=no_secret", 302);
    try {
      const tokRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: cid,
          client_secret: csec,
          redirect_uri: "https://hayyemarket.com/api/gmail/callback",
          grant_type: "authorization_code",
        }).toString(),
      });
      const tokJson = await tokRes.json();
      if (!tokJson?.access_token) return Response.redirect("https://hayyemarket.com/?gmail=token_err", 302);
      const payload = JSON.stringify({
        access_token: tokJson.access_token,
        refresh_token: tokJson.refresh_token || "",
        expires_at: Date.now() + Number(tokJson.expires_in || 3600) * 1000,
      });
      await env.DB.prepare("INSERT INTO settings (key, val) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET val = excluded.val")
        .bind(`u:${uid}:gmail_token`, payload)
        .run();
      return Response.redirect("https://hayyemarket.com/?gmail=ok", 302);
    } catch {
      return Response.redirect("https://hayyemarket.com/?gmail=err", 302);
    }
  }
  return null;
}

async function getValidGmailToken(env, uid) {
  const row = await env.DB.prepare("SELECT val FROM settings WHERE key = ?1").bind(`u:${uid}:gmail_token`).first();
  if (!row?.val) return null;
  let tok = null;
  try { tok = JSON.parse(row.val); } catch { return null; }
  if (tok.access_token && Number(tok.expires_at || 0) > Date.now() + 60_000) return tok.access_token;
  if (!tok.refresh_token || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return null;
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      refresh_token: tok.refresh_token,
      grant_type: "refresh_token",
    }).toString(),
  });
  if (!r.ok) return null;
  const j = await r.json();
  if (!j?.access_token) return null;
  tok.access_token = j.access_token;
  tok.expires_at = Date.now() + Number(j.expires_in || 3600) * 1000;
  await env.DB.prepare("UPDATE settings SET val = ?1 WHERE key = ?2").bind(JSON.stringify(tok), `u:${uid}:gmail_token`).run();
  return tok.access_token;
}

export async function handleAuthedV110Routes(request, env, path, method, activeUser, visibleWs, jsonFn) {
  // ==================== N8: MAĞAZADA VAR MI? ====================
  if (path === "/api/store-stock/check" && method === "POST") {
    const b = await request.json();
    const pid = Number(b.product_id || 0);
    const city = String(b.city || "İstanbul").trim();
    const pRow = await env.DB.prepare("SELECT id, title, primary_url, workspace_id FROM products WHERE id = ?1").bind(pid).first();
    if (!pRow || !visibleWs.includes(Number(pRow.workspace_id || 1))) return jsonFn({ error: "Ürün bulunamadı" }, 404);
    let host = "";
    try { host = new URL(pRow.primary_url).hostname.replace(/^www\./, "").replace(/^m\./, ""); } catch {}
    const info = PHYSICAL_STORE_FINDERS[host] || null;
    const brandKey = matchBrandKey(`${host} ${pRow.title}`);
    const matchingMalls = Object.entries(TR_MALLS)
      .filter(([, brands]) => brandKey && brands.includes(brandKey))
      .map(([mall]) => mall);

    return jsonFn({
      ok: true,
      host,
      brand: info?.brand || brandKey.toUpperCase() || host,
      is_inditex: Boolean(info?.inditex),
      city,
      malls: matchingMalls,
      store_finder_url: info?.finder || pRow.primary_url,
      note: matchingMalls.length > 0
        ? `${info?.brand || brandKey.toUpperCase()} mağazası ${matchingMalls.length} AVM'de mevcut. Beden/şube stoğu için mağaza bulucudan anlık teyit alabilirsin.`
        : "Bu mağaza ağırlıklı online/butik satış yapıyor; fiziksel AVM eşleşmesi bulunamadı.",
    });
  }

  // ==================== N9: AVM MODU ====================
  if (path === "/api/mall-mode" && method === "GET") {
    const u = new URL(request.url);
    const mall = u.searchParams.get("mall") || "Zorlu Center";
    const mallBrands = TR_MALLS[mall] || [];
    const ph = visibleWs.map((_, i) => `?${i + 1}`).join(",");
    const [prodsRes, storeSizesRes] = await Promise.all([
      env.DB.prepare(
        `SELECT p.id, p.title, p.display_name, p.image_url, p.primary_url, p.watch_size, p.personal_note, p.purchased_price_try,
                (SELECT MIN(price_try) FROM offers WHERE product_id = p.id AND price_try > 0) AS best_price,
                (SELECT store_name FROM offers WHERE product_id = p.id AND price_try > 0 ORDER BY price_try ASC LIMIT 1) AS best_store
         FROM products p WHERE p.workspace_id IN (${ph}) AND p.purchased_price_try IS NULL ORDER BY p.id DESC`
      ).bind(...visibleWs).all().catch(() => ({ results: [] })),
      env.DB.prepare("SELECT store_host, size_label, fit_note FROM user_store_sizes WHERE user_id = ?1").bind(activeUser.id).all().catch(() => ({ results: [] })),
    ]);

    const sizeByHost = new Map((storeSizesRes.results || []).map((s) => [s.store_host, s]));
    const matched = [];
    for (const p of prodsRes.results || []) {
      const bKey = matchBrandKey(`${p.primary_url} ${p.best_store} ${p.title}`);
      if (bKey && mallBrands.includes(bKey)) {
        let host = "";
        try { host = new URL(p.primary_url).hostname.replace(/^www\./, ""); } catch {}
        const sz = sizeByHost.get(host);
        matched.push({
          id: p.id,
          brand: bKey.toUpperCase(),
          title: p.display_name || p.title,
          image_url: p.image_url,
          url: p.primary_url,
          price_try: Number(p.best_price || 0),
          store: p.best_store || host,
          size_hint: sz ? `${sz.size_label}${sz.fit_note ? ` (${sz.fit_note})` : ""}` : p.watch_size || "",
          personal_note: p.personal_note || "",
        });
      }
    }
    return jsonFn({ ok: true, mall, malls: Object.keys(TR_MALLS), items: matched });
  }

  // ==================== N7: DROP TAKVİMİ ====================
  if (path === "/api/drops" && method === "GET") {
    const rows = (
      await env.DB.prepare("SELECT * FROM drop_calendar ORDER BY CASE WHEN drop_date = '' THEN 1 ELSE 0 END, drop_date ASC, id DESC LIMIT 40")
        .all()
        .catch(() => ({ results: [] }))
    ).results || [];
    return jsonFn({ ok: true, drops: rows });
  }
  if (path === "/api/drops" && method === "POST") {
    const b = await request.json();
    const brand = String(b.brand || "").trim().slice(0, 60);
    const title = String(b.title || "").trim().slice(0, 120);
    if (!brand || !title) return jsonFn({ error: "Marka ve drop başlığı gerekli." }, 400);
    await env.DB.prepare(
      `INSERT INTO drop_calendar (workspace_id, brand, title, drop_date, price_try, image_url, url, source)
       VALUES (?1,?2,?3,?4,?5,?6,?7,'manual')
       ON CONFLICT(brand, title) DO UPDATE SET drop_date = excluded.drop_date, price_try = excluded.price_try, url = excluded.url`
    )
      .bind(activeUser.id, brand, title, String(b.drop_date || "").slice(0, 20), Number(b.price_try || 0), String(b.image_url || ""), String(b.url || ""))
      .run();
    return jsonFn({ ok: true });
  }
  if (path === "/api/drops/refresh" && method === "POST") {
    const targets = [
      { host: "wunder.com.tr", brand: "Wunder" },
      { host: "lowerastore.com", brand: "Lowera" },
      { host: "www.flawwears.com", brand: "Flaw Wears" },
      { host: "voidtr.com", brand: "Void TR" },
      { host: "kufstudio.com", brand: "Küf Studio" },
      { host: "tarmacstudios.com", brand: "Tarmac Studios" },
    ];
    let added = 0;
    await Promise.allSettled(
      targets.map(async (t) => {
        const r = await fetch(`https://${t.host}/products.json?limit=8`, {
          headers: { "User-Agent": "Mozilla/5.0 Chrome/131.0.0.0" },
        });
        if (!r.ok) return;
        const j = await r.json().catch(() => null);
        const list = Array.isArray(j?.products) ? j.products : [];
        list.sort((a, b) => Date.parse(b.published_at || 0) - Date.parse(a.published_at || 0));
        for (const p of list.slice(0, 3)) {
          const v0 = p.variants?.[0];
          const price = Number(v0?.price || 0);
          const pub = String(p.published_at || "").slice(0, 10);
          const img = p.images?.[0]?.src || "";
          const url = `https://${t.host}/products/${p.handle}`;
          await env.DB.prepare(
            `INSERT INTO drop_calendar (workspace_id, brand, title, drop_date, price_try, image_url, url, source)
             VALUES (?1,?2,?3,?4,?5,?6,?7,'shopify_radar')
             ON CONFLICT(brand, title) DO UPDATE SET drop_date = excluded.drop_date, price_try = excluded.price_try, image_url = excluded.image_url`
          )
            .bind(activeUser.id, t.brand, String(p.title || "").slice(0, 120), pub, Math.round(price), img, url)
            .run();
          added++;
        }
      })
    );
    return jsonFn({ ok: true, added });
  }
  if (path.startsWith("/api/drops/") && method === "DELETE") {
    const id = Number(path.split("/").pop());
    await env.DB.prepare("DELETE FROM drop_calendar WHERE id = ?1").bind(id).run();
    return jsonFn({ ok: true });
  }

  // ==================== N4: KOMBİNİ ÇÖZ (AI Vision) ====================
  if (path === "/api/outfit/decode" && method === "POST") {
    if (!env.AI) return jsonFn({ error: "Workers AI bağlı değil." }, 503);
    const b = await request.json();
    const rawB64 = String(b.image_base64 || "").replace(/^data:image\/[^;]+;base64,/, "");
    if (!rawB64 || rawB64.length < 100) return jsonFn({ error: "Geçerli görsel gerekli." }, 400);
    try {
      const bin = Uint8Array.from(atob(rawB64.slice(0, 4_000_000)), (c) => c.charCodeAt(0));
      const aiRes = await env.AI.run("@cf/meta/llama-3.2-11b-vision-instruct", {
        image: [...bin],
        prompt:
          "Bu fotoğraftaki kombini (kıyafet, ayakkabı, çanta, aksesuar) parçalara ayır. Sadece geçerli JSON dizisi döndür, başka metin yazma: [{\"slot\":\"outer|top|bottom|shoes|acc\",\"name\":\"Türkçe parça adı\",\"color\":\"renk\",\"search_query\":\"Trendyol/Google için kısa Türkçe arama sorgusu\"}]. En fazla 5 parça.",
        max_tokens: 400,
      });
      const txt = String(aiRes?.response || "");
      const m = txt.match(/\[[\s\S]*\]/);
      let pieces = [];
      if (m) {
        try { pieces = JSON.parse(m[0]); } catch {}
      }
      const enriched = (Array.isArray(pieces) ? pieces : []).slice(0, 5).map((p) => {
        const q = String(p.search_query || `${p.color || ""} ${p.name || ""}`).trim();
        return {
          slot: String(p.slot || "top"),
          name: String(p.name || q),
          color: String(p.color || ""),
          search_query: q,
          links: {
            trendyol: `https://www.trendyol.com/sr?q=${encodeURIComponent(q)}`,
            akakce: `https://www.akakce.com/arama/?q=${encodeURIComponent(q)}`,
            google: `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(q)}`,
          },
        };
      });
      return jsonFn({ ok: true, pieces: enriched });
    } catch (e) {
      return jsonFn({ error: `Görsel çözümlenemedi: ${String(e?.message || e)}` }, 500);
    }
  }

  // ==================== N10: MAİLDEN SİPARİŞLER (Gmail OAuth) ====================
  if (path === "/api/gmail/auth-url" && method === "GET") {
    const cid = env.GOOGLE_CLIENT_ID || "";
    if (!cid) return jsonFn({ ok: false, needs_key: true, error: "GOOGLE_CLIENT_ID henüz tanımlanmadı." });
    const state = randHex(20);
    await env.DB.prepare("INSERT INTO settings (key, val) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET val = excluded.val")
      .bind(`gmail_state:${state}`, String(activeUser.id))
      .run();
    const qs = new URLSearchParams({
      client_id: cid,
      redirect_uri: "https://hayyemarket.com/api/gmail/callback",
      response_type: "code",
      scope: "https://www.googleapis.com/auth/gmail.readonly",
      access_type: "offline",
      prompt: "consent",
      state,
    });
    return jsonFn({ ok: true, auth_url: `https://accounts.google.com/o/oauth2/v2/auth?${qs.toString()}` });
  }
  if (path === "/api/gmail/orders" && method === "GET") {
    const [rows, tokRow] = await Promise.all([
      env.DB.prepare("SELECT * FROM mail_orders WHERE user_id = ?1 ORDER BY id DESC LIMIT 40").bind(activeUser.id).all().catch(() => ({ results: [] })),
      env.DB.prepare("SELECT val FROM settings WHERE key = ?1").bind(`u:${activeUser.id}:gmail_token`).first().catch(() => null),
    ]);
    return jsonFn({
      ok: true,
      connected: Boolean(tokRow?.val),
      has_google_secret: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
      orders: rows.results || [],
    });
  }
  if (path === "/api/gmail/sync" && method === "POST") {
    const token = await getValidGmailToken(env, activeUser.id);
    if (!token) return jsonFn({ error: "Önce Gmail hesabını bağlamalısın." }, 400);
    const q = encodeURIComponent("(sipariş OR kargo OR teslim OR fatura) (trendyol OR hepsiburada OR amazon OR zara OR bershka OR hepsijet OR yurtiçi OR aras OR kolaygelsin) newer_than:60d");
    const listRes = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${q}&maxResults=15`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!listRes.ok) return jsonFn({ error: `Gmail API hatası (${listRes.status})` }, 502);
    const listJson = await listRes.json();
    const msgs = listJson?.messages || [];
    let synced = 0;
    for (const m of msgs.slice(0, 12)) {
      const mr = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!mr.ok) continue;
      const mj = await mr.json();
      const hdrs = mj?.payload?.headers || [];
      const getH = (n) => String(hdrs.find((h) => h.name?.toLowerCase() === n)?.value || "");
      const subj = getH("subject");
      const from = getH("from");
      const dateStr = getH("date");
      const snippet = String(mj?.snippet || "");
      const text = `${subj} ${snippet}`;
      const storeM = from.match(/([A-Za-zÇĞİÖŞÜçğıöşü0-9\s.&-]+)</);
      const storeName = (storeM ? storeM[1] : from.split("@")[0]).trim().slice(0, 40) || "Mağaza";
      const amtM = text.match(/([0-9]{1,3}(?:\.[0-9]{3})*|[0-9]+)(?:,([0-9]{2}))?\s*(?:₺|TL)/i);
      const amount = amtM ? parseFloat(`${amtM[1].replace(/\./g, "")}.${amtM[2] || "00"}`) : 0;
      const trkM = text.match(/(?:takip|gönderi|kargo)\s*(?:no|numarası|kodu)?\s*[:#]?\s*([A-Z0-9]{8,22})/i);
      const cargo = /hepsijet/i.test(text) ? "HepsiJet" : /yurtiçi/i.test(text) ? "Yurtiçi" : /aras/i.test(text) ? "Aras" : /kolay\s*gelsin/i.test(text) ? "Kolay Gelsin" : /mng/i.test(text) ? "MNG" : "";
      const status = /teslim\s*edildi/i.test(text) ? "Teslim Edildi" : /kargoya\s*verildi|yola\s*çıktı|dağıtımda/i.test(text) ? "Kargoda" : "Sipariş Alındı";
      const isoDate = dateStr ? new Date(dateStr).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
      await env.DB.prepare(
        `INSERT INTO mail_orders (user_id, msg_id, store_name, title, amount_try, tracking_no, cargo_company, status, order_date)
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9)
         ON CONFLICT(user_id, msg_id) DO UPDATE SET status = excluded.status, tracking_no = CASE WHEN excluded.tracking_no != '' THEN excluded.tracking_no ELSE tracking_no END`
      )
        .bind(activeUser.id, m.id, storeName, subj.slice(0, 120), Number.isFinite(amount) ? amount : 0, trkM ? trkM[1] : "", cargo, status, isoDate)
        .run();
      synced++;
    }
    return jsonFn({ ok: true, synced });
  }
  if (path.startsWith("/api/gmail/orders/") && method === "DELETE") {
    const id = Number(path.split("/").pop());
    await env.DB.prepare("DELETE FROM mail_orders WHERE id = ?1 AND user_id = ?2").bind(id, activeUser.id).run();
    return jsonFn({ ok: true });
  }

  // ==================== N11: KONSER HAZIRLIĞI (setlist.fm + Spotify Playlist) ====================
  if (path === "/api/concert/prep" && method === "GET") {
    const u = new URL(request.url);
    const artist = String(u.searchParams.get("artist") || "").trim();
    if (!artist) return jsonFn({ error: "artist parametresi gerekli" }, 400);
    const apiKey = env.SETLISTFM_API_KEY || "";
    const spotTokRow = await env.DB.prepare("SELECT val FROM settings WHERE key = ?1").bind(`u:${activeUser.id}:spotify_token`).first().catch(() => null);
    if (!apiKey) {
      return jsonFn({
        ok: true,
        needs_key: true,
        artist,
        spotify_connected: Boolean(spotTokRow?.val),
        songs: [],
        spotify_search_url: `https://open.spotify.com/search/${encodeURIComponent(artist)}`,
        note: "SETLISTFM_API_KEY henüz eklenmedi; anahtar girilince sanatçının son konser setlisti otomatik çekilir.",
      });
    }
    try {
      const r = await fetch(`https://api.setlist.fm/rest/1.0/search/setlists?artistName=${encodeURIComponent(artist)}&p=1`, {
        headers: { "x-api-key": apiKey, Accept: "application/json", "User-Agent": "HayyeMarket/11.0" },
      });
      if (!r.ok) return jsonFn({ ok: false, error: `setlist.fm HTTP ${r.status}` }, 502);
      const j = await r.json();
      const setlists = Array.isArray(j?.setlist) ? j.setlist : [];
      const chosen = setlists.find((s) => (s?.sets?.set || []).some((x) => (x?.song || []).length > 0)) || setlists[0];
      const songs = [];
      for (const st of chosen?.sets?.set || []) {
        for (const sg of st?.song || []) {
          if (sg?.name && !songs.includes(sg.name)) songs.push(sg.name);
        }
      }
      return jsonFn({
        ok: true,
        artist: chosen?.artist?.name || artist,
        event_date: chosen?.eventDate || "",
        venue: chosen?.venue?.name ? `${chosen.venue.name}, ${chosen.venue.city?.name || ""}` : "",
        songs: songs.slice(0, 30),
        spotify_connected: Boolean(spotTokRow?.val),
        setlist_url: chosen?.url || "",
      });
    } catch (e) {
      return jsonFn({ error: String(e?.message || e) }, 500);
    }
  }

  if (path === "/api/concert/playlist" && method === "POST") {
    const b = await request.json();
    const artist = String(b.artist || "").trim();
    const songs = Array.isArray(b.songs) ? b.songs.slice(0, 30) : [];
    if (!artist || songs.length === 0) return jsonFn({ error: "Sanatçı ve şarkı listesi gerekli." }, 400);
    const tokRow = await env.DB.prepare("SELECT val FROM settings WHERE key = ?1").bind(`u:${activeUser.id}:spotify_token`).first();
    if (!tokRow?.val) return jsonFn({ error: "Önce Hayye Merkez'den Spotify hesabını yeniden bağla." }, 400);
    let tok = null;
    try { tok = JSON.parse(tokRow.val); } catch {}
    const accessToken = tok?.access_token;
    if (!accessToken) return jsonFn({ error: "Spotify oturumu yenilenmeli." }, 401);

    const meRes = await fetch("https://api.spotify.com/v1/me", { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!meRes.ok) return jsonFn({ error: "Spotify token süresi dolmuş; yeniden bağlan." }, 401);
    const me = await meRes.json();

    const plRes = await fetch(`https://api.spotify.com/v1/users/${encodeURIComponent(me.id)}/playlists`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        name: `🎸 ${artist} — Konser Hazırlığı (Hayye)`,
        description: `Hayye Market setlist.fm üzerinden otomatik oluşturuldu.`,
        public: false,
      }),
    });
    if (!plRes.ok) return jsonFn({ error: `Spotify playlist oluşturulamadı (${plRes.status})` }, 502);
    const pl = await plRes.json();

    const uris = [];
    for (const s of songs.slice(0, 20)) {
      const sr = await fetch(`https://api.spotify.com/v1/search?q=${encodeURIComponent(`${artist} ${s}`)}&type=track&limit=1`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (sr.ok) {
        const sj = await sr.json();
        const uri = sj?.tracks?.items?.[0]?.uri;
        if (uri) uris.push(uri);
      }
    }
    if (uris.length > 0) {
      await fetch(`https://api.spotify.com/v1/playlists/${pl.id}/tracks`, {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ uris }),
      });
    }
    return jsonFn({ ok: true, playlist_url: pl.external_urls?.spotify || "", added_tracks: uris.length });
  }

  return null;
}
