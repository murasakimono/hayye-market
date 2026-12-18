// Hayye Market v5.5.0 — Faz A & Faz B Extras Module
// Wishlist tags, Public Surprise Lists, Gruba Pasla, Gruba Sor Polls,
// Hayye Sepet Avı (Anti-Cheat + Monthly Winner Email to info@murasakimono.com),
// Daily Price Guess, Telegram Discount Channels (t.me/s/enesozen), BİM/A101/ŞOK Aktüel & DonanımHaber.

const DAILY_MYSTERY_POOL = [
  { title: "Philips 7000 Series MG7935/15 15'i 1 Arada Erkek Bakım Seti", price_try: 2755, image_url: "https://cdn.akakce.com/z/philips/philips-mg7935-15-15-i-1-arada-erkek-bakim-seti.jpg", category: "Kişisel Bakım" },
  { title: "Apple AirPods 4 (Aktif Gürültü Engellemesiz)", price_try: 6499, image_url: "https://cdn.akakce.com/z/apple/airpods-4.jpg", category: "Teknoloji" },
  { title: "Dyson Airwrap i.d. Multi-Styler Saç Şekillendirici", price_try: 24999, image_url: "https://cdn.akakce.com/z/dyson/dyson-airwrap-complete-long.jpg", category: "Güzellik" },
  { title: "Sony WH-1000XM5 Kablosuz Kulak Üstü Kulaklık", price_try: 13499, image_url: "https://cdn.akakce.com/z/sony/sony-wh-1000xm5-anc-kulak-ustu-bluetooth-kulaklik.jpg", category: "Teknoloji" },
  { title: "Ninja Foodi Dual Zone AF300EU Çift Hazneli Airfryer", price_try: 7999, image_url: "https://cdn.akakce.com/z/philips/philips-airfryer-hd9252-90-essential-4-1-lt-yagsiz-fritoz.jpg", category: "Mutfak" },
  { title: "Apple MacBook Air M4 13.6\" 16GB 256GB", price_try: 49999, image_url: "https://cdn.akakce.com/z/apple/macbook-air-m3-16-gb-256-gb-ssd-13-6-notebook.jpg", category: "Bilgisayar" },
  { title: "Stanley Quencher H2.0 FlowState Termos 1.18 L", price_try: 2190, image_url: "https://cdn.akakce.com/z/stanley/stanley-quencher-1-18-lt-pipetli-termos.jpg", category: "Yaşam" },
  { title: "Dior Sauvage Eau de Parfum 100 ml Erkek Parfüm", price_try: 6850, image_url: "https://cdn.akakce.com/z/dior/dior-sauvage-edp-100-ml-erkek-parfum.jpg", category: "Kozmetik" },
  { title: "PlayStation 5 Slim Digital Edition 1 TB Oyun Konsolu", price_try: 23499, image_url: "https://cdn.akakce.com/z/sony/ps5-slim-digital-edition-1-tb.jpg", category: "Oyun" },
  { title: "Logitech MX Master 3S Kablosuz Mouse", price_try: 4299, image_url: "https://cdn.akakce.com/z/logitech/logitech-mx-master-3s-910-006559-siyah-kablosuz-optik-mouse.jpg", category: "Teknoloji" },
  { title: "Yasomi KT-39T Retro Ekmek Kızartma Makinesi", price_try: 2499, image_url: "", category: "Mutfak" },
  { title: "Nintendo Switch OLED 64 GB Oyun Konsolu", price_try: 14999, image_url: "https://cdn.akakce.com/z/nintendo/nintendo-switch-oled.jpg", category: "Oyun" },
];

function currentMonthKey(date = new Date()) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function prevMonthKey(date = new Date()) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - 1, 1));
  return currentMonthKey(d);
}

function currentDayKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

function decodeHtml(s) {
  return String(s || "")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&#039;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function parsePriceFromText(txt) {
  const s = String(txt || "");
  // Z12: Önce "kuponla/kodla/sepette X ₺" son fiyatını yakala
  const finalM = s.match(/(?:kuponla|kodla|sepette|indirimle|düşüyor|fiyat[ıi]?\s*:?)\s*([0-9]{1,3}(?:\.[0-9]{3})+|[0-9]{2,6})(?:,([0-9]{1,2}))?\s*(?:₺|TL|tl)/i);
  if (finalM) {
    const fv = parseFloat(`${finalM[1].replace(/\./g, "")}.${finalM[2] || "00"}`);
    if (Number.isFinite(fv) && fv >= 10 && fv <= 5000000) return fv;
  }
  // Kupon eşiği / kupon tutarı ("3.000₺ ve üzerine 750₺ indirim kuponu") ürün fiyatı olarak okunmasın
  const stripped = s
    .replace(/([0-9]{1,3}(?:\.[0-9]{3})+|[0-9]{2,6})(?:,[0-9]{1,2})?\s*(?:₺|TL|tl)\s*(?:ve\s*üzeri\w*|üzeri\w*|alt\s*limit\w*|indirim\w*|kupon\w*|puan\w*|hediye\w*|çek\w*)/gi, " ")
    .replace(/(?:sepette|ek|net)\s*([0-9]{1,3}(?:\.[0-9]{3})+|[0-9]{2,6})(?:,[0-9]{1,2})?\s*(?:₺|TL|tl)\s*(?:indirim|kupon)/gi, " ");
  const m = stripped.match(/([0-9]{1,3}(?:\.[0-9]{3})+|[0-9]{2,6})(?:,([0-9]{1,2}))?\s*(?:₺|TL|tl)/);
  if (!m) return 0;
  const v = parseFloat(`${m[1].replace(/\./g, "")}.${m[2] || "00"}`);
  return Number.isFinite(v) && v >= 10 && v <= 5000000 ? v : 0;
}

function cleanTelegramTitle(rawText) {
  const s = String(rawText || "")
    .replace(/[\uD800-\uDFFF]/g, "")
    .replace(/https?:\/\/[^\s]+/gi, " ")
    .trim();
  // İlk anlamlı satırı veya "Fiyat:" / "Link:" öncesini al
  const firstLine = s
    .split(/\n|Fiyat\s*:|Link\s*:|Satın Al|İndirim Kodu\s*:/i)[0]
    .replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  return (firstLine.length >= 6 ? firstLine : s.replace(/\s+/g, " ").trim()).slice(0, 120);
}

function parseOldAndNewPrice(txt) {
  const s = String(txt || "");
  const m = s.match(/([0-9]{1,3}(?:\.[0-9]{3})+|[0-9]{2,6})\s*(?:₺|TL)\s*yerine\s*([0-9]{1,3}(?:\.[0-9]{3})+|[0-9]{2,6})\s*(?:₺|TL)/i);
  if (m) {
    const oldP = Number(m[1].replace(/\./g, ""));
    const newP = Number(m[2].replace(/\./g, ""));
    if (oldP > newP && newP >= 10) {
      return { oldPrice: oldP, newPrice: newP, dropPct: Math.round(((oldP - newP) / oldP) * 100) };
    }
  }
  return { oldPrice: 0, newPrice: parsePriceFromText(s), dropPct: 0 };
}

export async function refreshTelegramChannels(db) {
  await db
    .prepare("INSERT OR IGNORE INTO telegram_channels (username, label, active) VALUES ('enesozen', 'Enes Özen Gerçek İndirimler', 1)")
    .run();

  const channels = (await db.prepare("SELECT username, label, last_fetched FROM telegram_channels WHERE active = 1").all()).results || [];
  const nowIso = new Date().toISOString();
  let totalAdded = 0;

  for (const ch of channels) {
    const lastTs = ch.last_fetched ? Date.parse(ch.last_fetched) : 0;
    if (Date.now() - lastTs < 12 * 60 * 1000) continue; // 12 dk cache

    try {
      const resp = await fetch(`https://t.me/s/${encodeURIComponent(ch.username)}`, {
        headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
      });
      if (!resp.ok) continue;
      const html = await resp.text();
      const blocks = html.split('<div class="tgme_widget_message_wrap');
      for (const blk of blocks.slice(-22)) {
        const idM = blk.match(/data-post="([^"]+)"/);
        if (!idM) continue;
        const postId = idM[1];
        const textM = blk.match(/<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/);
        if (!textM) continue;
        const rawHtml = textM[1];
        const cleanText = decodeHtml(rawHtml);
        if (cleanText.length < 10) continue;

        // İlk harici ürün linkini bul (t.me dışındaki)
        const links = [...rawHtml.matchAll(/href="(https?:\/\/[^"]+)"/gi)]
          .map((m) => m[1])
          .filter((u) => !u.includes("t.me/"));
        const dealUrl = links[0] || `https://t.me/${postId}`;
        const imgM = blk.match(/background-image:url\('(https?:\/\/[^']+)'\)/i);
        const timeM = blk.match(/datetime="([^"]+)"/);
        const rawTextForLines = rawHtml.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ");
        const { newPrice } = parseOldAndNewPrice(cleanText);
        const priceTry = newPrice;
        const title = cleanTelegramTitle(rawTextForLines);

        await db
          .prepare(`INSERT OR REPLACE INTO telegram_deals (id, channel, channel_label, title, price_try, image_url, url, posted_at)
                    VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`)
          .bind(postId, ch.username, ch.label, title, priceTry, imgM ? imgM[1] : "", dealUrl, timeM ? timeM[1] : nowIso)
          .run();
        totalAdded++;
      }
      await db.prepare("UPDATE telegram_channels SET last_fetched = ?1 WHERE username = ?2").bind(nowIso, ch.username).run();
    } catch {}
  }
  return totalAdded;
}

export async function fetchAktuelCatalogs(db) {
  // 6 saatlik cache kontrolü
  const latest = await db.prepare("SELECT updated_at FROM aktuel_items ORDER BY updated_at DESC LIMIT 1").first();
  if (latest?.updated_at && Date.now() - Date.parse(latest.updated_at) < 6 * 3600 * 1000) {
    return (await db.prepare("SELECT * FROM aktuel_items ORDER BY market ASC, id ASC").all()).results || [];
  }

  const nowIso = new Date().toISOString();
  const items = [];

  // 1. BİM Aktüel (resmi afiş sayfası)
  try {
    const r = await fetch("https://www.bim.com.tr/Categories/680/afisler.aspx", {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
    });
    if (r.ok) {
      const html = await r.text();
      const matches = [...html.matchAll(/<img[^>]+src="([^"]*\/Uploads\/aktuel[^"]+)"[^>]*alt="([^"]*)"/gi)].slice(0, 8);
      matches.forEach((m, idx) => {
        const img = m[1].startsWith("http") ? m[1] : `https://www.bim.com.tr${m[1]}`;
        items.push({
          id: `bim-${idx + 1}`,
          market: "BİM",
          day_label: idx % 2 === 0 ? "Cuma Aktüel" : "Salı Aktüel",
          title: decodeHtml(m[2]) || `BİM Haftanın Aktüel Broşürü #${idx + 1}`,
          price_try: 0,
          image_url: img,
          url: "https://www.bim.com.tr/Categories/680/afisler.aspx",
        });
      });
    }
  } catch {}

  // Sabit güvenli resmi katalog kartları (site WAF/değişiklik olsa bile her hafta direkt açılır)
  const officialFallbacks = [
    { id: "bim-sali", market: "BİM", day_label: "Salı", title: "BİM Salı Aktüel — Gıda & Kişisel Bakım Kataloğu", price_try: 0, image_url: "", url: "https://www.bim.com.tr/Categories/680/afisler.aspx" },
    { id: "bim-cuma", market: "BİM", day_label: "Cuma", title: "BİM Cuma Aktüel — Teknoloji, Ev & Mutfak Kataloğu", price_try: 0, image_url: "", url: "https://www.bim.com.tr/Categories/680/afisler.aspx" },
    { id: "a101-persembe", market: "A101", day_label: "Perşembe", title: "A101 Aldın Aldın — Perşembe Aktüel Kataloğu", price_try: 0, image_url: "", url: "https://www.a101.com.tr/aldin-aldin-gelecek-hafta-brosuru" },
    { id: "a101-haftasonu", market: "A101", day_label: "Hafta Sonu", title: "A101 Haftanın Yıldızları İndirim Kataloğu", price_try: 0, image_url: "", url: "https://www.a101.com.tr/haftanin-yildizlari" },
    { id: "sok-carsamba", market: "ŞOK", day_label: "Çarşamba", title: "ŞOK Çarşamba Fırsatları — Ev & Elektronik", price_try: 0, image_url: "", url: "https://www.sokmarket.com.tr/firsatlar" },
    { id: "sok-cumartesi", market: "ŞOK", day_label: "Cumartesi", title: "ŞOK Hafta Sonu Aktüel Kataloğu", price_try: 0, image_url: "", url: "https://www.sokmarket.com.tr/firsatlar" },
  ];

  const finalList = items.length >= 2 ? [...items, ...officialFallbacks.filter((f) => f.market !== "BİM")] : officialFallbacks;
  for (const it of finalList) {
    await db
      .prepare("INSERT OR REPLACE INTO aktuel_items (id, market, day_label, title, price_try, image_url, url, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)")
      .bind(it.id, it.market, it.day_label, it.title, it.price_try, it.image_url, it.url, nowIso)
      .run();
  }
  return finalList;
}

async function fetchDonanimHaberDeals() {
  try {
    const r = await fetch("https://forum.donanimhaber.com/rss/sicak-firsatlar--f193", {
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    if (!r.ok) return [];
    const xml = await r.text();
    const out = [];
    const itemRe = /<item>([\s\S]*?)<\/item>/gi;
    let m;
    while ((m = itemRe.exec(xml)) !== null && out.length < 18) {
      const chunk = m[1];
      const tM = chunk.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
      const lM = chunk.match(/<link>([\s\S]*?)<\/link>/i);
      const dM = chunk.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);
      const title = decodeHtml(tM ? tM[1] : "");
      if (title.length < 5) continue;
      out.push({
        id: lM ? lM[1].trim() : title,
        title,
        price_try: parsePriceFromText(title),
        url: lM ? lM[1].trim() : "https://forum.donanimhaber.com/sicak-firsatlar--f193",
        posted_at: dM ? dM[1].trim() : "",
        source: "DonanımHaber",
      });
    }
    return out;
  } catch {
    return [];
  }
}

export async function sendMonthlyWinnerReport(db, sendAlertsFn, monthKeyOverride = null, env = null) {
  const month = monthKeyOverride || prevMonthKey();
  const top = (await db
    .prepare(`SELECT user_id, display_name, MAX(score) as best_score
              FROM game_scores WHERE month_key = ?1
              GROUP BY user_id ORDER BY best_score DESC LIMIT 5`)
    .bind(month)
    .all()).results || [];

  const summaryLines = top.length
    ? top.map((r, i) => `${i + 1}. ${r.display_name} — ${r.best_score} puan`).join("\n")
    : "Bu ay henüz skor kaydedilmedi.";

  const subject = `Hayye Market (${month}) Sepet Avı Şampiyonu — 100 TL Ödül Raporu`;
  const body = `Ay: ${month}\n\nLiderlik Tablosu:\n${summaryLines}\n\nKazanan: ${top[0] ? `${top[0].display_name} (${top[0].best_score} puan) — 100 TL ödül!` : "Yok"}`;

  let mailStatus = "fallback_alert";
  const resendKey = String(env?.RESEND_API_KEY || "").trim();
  if (resendKey) {
    try {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${resendKey}`,
        },
        body: JSON.stringify({
          from: "Hayye Market Ödül <odul@hayyemarket.com>",
          to: ["info@murasakimono.com"],
          subject,
          text: body,
        }),
      });
      mailStatus = r.ok ? "resend_sent" : `resend_http_${r.status}`;
    } catch {
      mailStatus = "resend_err";
    }
  } else {
    mailStatus = "resend_key_missing_alert_used";
  }

  // Ayrıca Metehan'ın bildirim hattına (ntfy/Telegram/Discord) da garanti yedek düşür!
  const alertRes = await sendAlertsFn(db, 1, `🏆 ${subject}`, summaryLines, "https://hayyemarket.com");
  return { month, top, mailStatus, alertRes, body };
}

// Public routes (no login required): /api/public/list/:code
export async function handlePublicExtras(request, env, path, method, json) {
  const pubListM = path.match(/^\/api\/public\/list\/([A-Za-z0-9_-]+)(?:\/(claim))?$/);
  if (!pubListM) return null;

  const code = pubListM[1];
  const action = pubListM[2] || "";
  const listRow = await env.DB.prepare("SELECT * FROM shared_lists WHERE code = ?1").bind(code).first();
  if (!listRow) return json({ error: "Paylaşılan liste bulunamadı." }, 404);

  if (method === "GET" && !action) {
    const sql = listRow.folder_id
      ? "SELECT id, title, image_url, primary_url, wish_tag, personal_note FROM products WHERE workspace_id = ?1 AND folder_id = ?2 AND is_secret_gift = 0 ORDER BY id DESC"
      : "SELECT id, title, image_url, primary_url, wish_tag, personal_note FROM products WHERE workspace_id = ?1 AND is_secret_gift = 0 ORDER BY id DESC";
    const pRes = listRow.folder_id
      ? await env.DB.prepare(sql).bind(listRow.workspace_id, listRow.folder_id).all()
      : await env.DB.prepare(sql).bind(listRow.workspace_id).all();
    const oRes = await env.DB.prepare("SELECT product_id, MIN(price_try) as best FROM offers WHERE price_try > 0 GROUP BY product_id").all();
    const cRes = await env.DB.prepare("SELECT product_id, claimed_at FROM shared_list_claims WHERE list_code = ?1").bind(code).all();
    const priceMap = new Map((oRes.results || []).map((o) => [o.product_id, Number(o.best)]));
    const claimSet = new Set((cRes.results || []).map((c) => c.product_id));

    return json({
      code: listRow.code,
      title: listRow.title,
      owner_name: listRow.owner_name,
      items: (pRes.results || []).map((p) => ({
        id: p.id,
        title: p.title,
        image_url: p.image_url,
        primary_url: p.primary_url,
        wish_tag: p.wish_tag,
        personal_note: p.personal_note,
        best_new_try: priceMap.get(p.id) || 0,
        claimed: claimSet.has(p.id),
      })),
    });
  }

  if (method === "POST" && action === "claim") {
    const b = await request.json();
    const pid = Number(b.product_id || 0);
    if (!pid) return json({ error: "Ürün seçilmedi" }, 400);
    // Güvenlik (G4): Ürün gerçekten bu paylaşılan listeye mi ait?
    const pCheck = listRow.folder_id
      ? await env.DB
          .prepare("SELECT id FROM products WHERE id = ?1 AND workspace_id = ?2 AND folder_id = ?3 AND is_secret_gift = 0")
          .bind(pid, listRow.workspace_id, listRow.folder_id)
          .first()
      : await env.DB
          .prepare("SELECT id FROM products WHERE id = ?1 AND workspace_id = ?2 AND is_secret_gift = 0")
          .bind(pid, listRow.workspace_id)
          .first();
    if (!pCheck) return json({ error: "Bu ürün bu listeye ait değil." }, 403);
    await env.DB
      .prepare("INSERT OR REPLACE INTO shared_list_claims (list_code, product_id, claimer_name, claimed_at) VALUES (?1, ?2, ?3, ?4)")
      .bind(code, pid, String(b.claimer_name || "Bir Arkadaş").slice(0, 40), new Date().toISOString())
      .run();
    return json({ ok: true });
  }
  return null;
}

// Authenticated extras routes
export async function handleAuthedExtras(request, env, path, method, activeUser, json, sendAlertsFn) {
  // 1. Product wish tag & personal note (sahiplik kontrolüyle)
  const wishM = path.match(/^\/api\/products\/(\d+)\/wish$/);
  if (method === "POST" && wishM) {
    const pid = Number(wishM[1]);
    const pRow = await env.DB.prepare("SELECT workspace_id FROM products WHERE id = ?1").bind(pid).first();
    if (!pRow) return json({ error: "Ürün bulunamadı." }, 404);
    const allowedWs = [Number(activeUser.id)];
    if (activeUser.role === "admin") {
      const partners = (await env.DB.prepare("SELECT id FROM users WHERE partner_workspace_id = ?1").bind(activeUser.id).all()).results || [];
      for (const pr of partners) allowedWs.push(Number(pr.id));
    }
    if (!allowedWs.includes(Number(pRow.workspace_id || 0))) {
      return json({ error: "Bu ürünü düzenleme yetkin yok." }, 403);
    }
    const b = await request.json();
    await env.DB
      .prepare("UPDATE products SET wish_tag = ?1, personal_note = ?2 WHERE id = ?3")
      .bind(String(b.wish_tag || "").slice(0, 32), String(b.personal_note || "").slice(0, 200), pid)
      .run();
    return json({ ok: true });
  }

  // 2. Shareable surprise lists
  if (method === "GET" && path === "/api/lists") {
    const rows = (await env.DB.prepare("SELECT * FROM shared_lists WHERE workspace_id = ?1 ORDER BY created_at DESC").bind(activeUser.id).all()).results || [];
    return json(rows);
  }
  if (method === "POST" && path === "/api/lists") {
    const b = await request.json();
    const folderId = b.folder_id ? Number(b.folder_id) : null;
    if (folderId) {
      const fCheck = await env.DB.prepare("SELECT id FROM folders WHERE id = ?1 AND workspace_id = ?2").bind(folderId, activeUser.id).first();
      if (!fCheck) return json({ error: "Bu klasör sana ait değil." }, 403);
    }
    const code = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
    await env.DB
      .prepare("INSERT INTO shared_lists (code, workspace_id, owner_name, title, folder_id, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)")
      .bind(code, activeUser.id, activeUser.display_name, String(b.title || `${activeUser.display_name} İstek Listesi`).slice(0, 60), folderId, new Date().toISOString())
      .run();
    return json({ code, url: `https://hayyemarket.com/liste/${code}` });
  }
  const delListM = path.match(/^\/api\/lists\/([A-Za-z0-9_-]+)$/);
  if (method === "DELETE" && delListM) {
    await env.DB.prepare("DELETE FROM shared_lists WHERE code = ?1 AND workspace_id = ?2").bind(delListM[1], activeUser.id).run();
    return json({ ok: true });
  }

  // 3. Gruba Pasla (shared group deals + Aylık En İyi Av oyları)
  if (method === "GET" && path === "/api/group/deals") {
    const [dRes, vRes, uRes] = await Promise.all([
      env.DB.prepare("SELECT * FROM group_deals ORDER BY id DESC LIMIT 40").all(),
      env.DB.prepare("SELECT deal_id, user_id FROM group_deal_votes").all(),
      env.DB.prepare("SELECT id, avatar_data FROM users").all(),
    ]);
    const votes = vRes.results || [];
    const avMap = new Map((uRes.results || []).map((u) => [u.id, u.avatar_data || ""]));
    const enriched = (dRes.results || []).map((d) => {
      const dv = votes.filter((v) => v.deal_id === d.id);
      return {
        ...d,
        votes_count: dv.length,
        voted_by_me: dv.some((v) => v.user_id === activeUser.id),
        author_avatar: avMap.get(d.user_id) || "",
      };
    });
    return json(enriched);
  }
  if (method === "POST" && path === "/api/group/deals") {
    const b = await request.json();
    const title = String(b.title || "").trim();
    if (title.length < 2) return json({ error: "Başlık gerekli" }, 400);
    const res = await env.DB
      .prepare("INSERT INTO group_deals (user_id, author_name, title, price_try, image_url, url, store_name, note, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)")
      .bind(activeUser.id, activeUser.display_name, title, Number(b.price_try || 0), b.image_url || "", b.url || "", b.store_name || "", String(b.note || "").slice(0, 180), new Date().toISOString())
      .run();
    return json({ id: res.meta?.last_row_id });
  }
  const gdDel = path.match(/^\/api\/group\/deals\/(\d+)$/);
  if (method === "DELETE" && gdDel) {
    await env.DB.prepare("DELETE FROM group_deals WHERE id = ?1 AND (user_id = ?2 OR ?3 = 'admin')").bind(Number(gdDel[1]), activeUser.id, activeUser.role).run();
    return json({ ok: true });
  }

  // 4. Gruba Sor (A vs B Polls)
  if (method === "GET" && path === "/api/group/polls") {
    const [pRes, vRes] = await Promise.all([
      env.DB.prepare("SELECT * FROM group_polls ORDER BY id DESC LIMIT 20").all(),
      env.DB.prepare("SELECT * FROM group_poll_votes").all(),
    ]);
    const votes = vRes.results || [];
    return json((pRes.results || []).map((p) => {
      const pv = votes.filter((v) => v.poll_id === p.id);
      const countA = pv.filter((v) => v.choice === "A").length;
      const countB = pv.filter((v) => v.choice === "B").length;
      const myChoice = pv.find((v) => v.user_id === activeUser.id)?.choice || "";
      return { ...p, count_a: countA, count_b: countB, my_choice: myChoice };
    }));
  }
  if (method === "POST" && path === "/api/group/polls") {
    const b = await request.json();
    if (!b.question || !b.option_a || !b.option_b) return json({ error: "Soru ve 2 seçenek gerekli" }, 400);
    const res = await env.DB
      .prepare("INSERT INTO group_polls (user_id, author_name, question, option_a, option_b, image_a, image_b, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)")
      .bind(activeUser.id, activeUser.display_name, String(b.question).slice(0, 140), String(b.option_a).slice(0, 80), String(b.option_b).slice(0, 80), b.image_a || "", b.image_b || "", new Date().toISOString())
      .run();
    return json({ id: res.meta?.last_row_id });
  }
  const pollVoteM = path.match(/^\/api\/group\/polls\/(\d+)\/vote$/);
  if (method === "POST" && pollVoteM) {
    const b = await request.json();
    const choice = b.choice === "B" ? "B" : "A";
    await env.DB.prepare("INSERT OR REPLACE INTO group_poll_votes (poll_id, user_id, choice) VALUES (?1, ?2, ?3)").bind(Number(pollVoteM[1]), activeUser.id, choice).run();
    return json({ ok: true });
  }

  // 5. Hayye Sepet Avı Mini Game (Anti-cheat + Monthly Leaderboard)
  if (method === "POST" && path === "/api/game/start") {
    const tok = crypto.randomUUID();
    await env.DB.prepare("INSERT INTO game_runs (token, user_id, started_at, used) VALUES (?1, ?2, ?3, 0)").bind(tok, activeUser.id, new Date().toISOString()).run();
    return json({ token: tok });
  }
  if (method === "POST" && path === "/api/game/score") {
    const b = await request.json();
    const token = String(b.token || "");
    const score = Math.max(0, Math.floor(Number(b.score || 0)));
    const run = await env.DB.prepare("SELECT * FROM game_runs WHERE token = ?1 AND user_id = ?2 AND used = 0").bind(token, activeUser.id).first();
    if (!run) return json({ error: "Geçersiz veya kullanılmış oyun oturumu." }, 400);
    const elapsedSec = Math.max(1, Math.round((Date.now() - Date.parse(run.started_at)) / 1000));
    // Anti-cheat plausibility bound (max ~60 pts/sec + generous buffer)
    if (score > elapsedSec * 65 + 200) {
      return json({ error: "Skor doğrulaması geçemedi." }, 400);
    }
    await env.DB.prepare("UPDATE game_runs SET used = 1 WHERE token = ?1").bind(token).run();
    const monthKey = currentMonthKey();
    await env.DB
      .prepare("INSERT INTO game_scores (user_id, display_name, month_key, score, duration_sec, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)")
      .bind(activeUser.id, activeUser.display_name, monthKey, score, elapsedSec, new Date().toISOString())
      .run();
    return json({ ok: true, score, month_key: monthKey });
  }
  if (method === "GET" && path === "/api/game/leaderboard") {
    const month = currentMonthKey();
    const prev = prevMonthKey();
    const [curRes, prevTop] = await Promise.all([
      env.DB.prepare("SELECT user_id, display_name, MAX(score) as best_score, COUNT(*) as games FROM game_scores WHERE month_key = ?1 AND display_name != 'QA Bot' GROUP BY user_id ORDER BY best_score DESC LIMIT 15").bind(month).all(),
      env.DB.prepare("SELECT user_id, display_name, MAX(score) as best_score FROM game_scores WHERE month_key = ?1 AND display_name != 'QA Bot' GROUP BY user_id ORDER BY best_score DESC LIMIT 1").bind(prev).first(),
    ]);
    return json({ month, entries: curRes.results || [], champion: prevTop || null });
  }
  if (method === "POST" && path === "/api/game/send-monthly-report") {
    if (activeUser.role !== "admin") return json({ error: "Sadece yönetici" }, 403);
    const b = await request.json().catch(() => ({}));
    const rep = await sendMonthlyWinnerReport(env.DB, sendAlertsFn, b.month || currentMonthKey());
    return json(rep);
  }

  // 6. Günün Fiyat Tahmini (Daily Guess)
  if (method === "GET" && path === "/api/daily-guess") {
    const day = currentDayKey();
    const seed = day.split("-").reduce((a, b) => a + Number(b), 0);
    const item = DAILY_MYSTERY_POOL[seed % DAILY_MYSTERY_POOL.length];
    const votes = (await env.DB.prepare("SELECT * FROM daily_guess_votes WHERE day_key = ?1 ORDER BY diff_pct ASC").bind(day).all()).results || [];
    const myVote = votes.find((v) => v.user_id === activeUser.id) || null;
    return json({
      day_key: day,
      title: item.title,
      image_url: item.image_url,
      category: item.category,
      actual_try: myVote ? item.price_try : null,
      my_vote: myVote,
      leaderboard: myVote ? votes : votes.map((v) => ({ display_name: v.display_name, guessed: true })),
    });
  }
  if (method === "POST" && path === "/api/daily-guess") {
    const day = currentDayKey();
    const seed = day.split("-").reduce((a, b) => a + Number(b), 0);
    const item = DAILY_MYSTERY_POOL[seed % DAILY_MYSTERY_POOL.length];
    const b = await request.json();
    const guess = Number(b.guess_try || 0);
    if (guess <= 0) return json({ error: "Geçerli bir TL tahmini yaz." }, 400);
    const diffPct = Math.round((Math.abs(guess - item.price_try) / item.price_try) * 1000) / 10;
    await env.DB
      .prepare("INSERT OR REPLACE INTO daily_guess_votes (day_key, user_id, display_name, guess_try, actual_try, diff_pct, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)")
      .bind(day, activeUser.id, activeUser.display_name, guess, item.price_try, diffPct, new Date().toISOString())
      .run();
    return json({ ok: true, actual_try: item.price_try, diff_pct: diffPct });
  }

  // 7. User Badges (Champion Crown, Deal Hunter, Oracle)
  if (method === "GET" && path === "/api/badges") {
    const prev = prevMonthKey();
    const [champ, deals, oracle] = await Promise.all([
      env.DB.prepare("SELECT user_id FROM game_scores WHERE month_key = ?1 GROUP BY user_id ORDER BY MAX(score) DESC LIMIT 1").bind(prev).first(),
      env.DB.prepare("SELECT COUNT(*) as c FROM group_deals WHERE user_id = ?1").bind(activeUser.id).first(),
      env.DB.prepare("SELECT COUNT(*) as c FROM daily_guess_votes WHERE user_id = ?1 AND diff_pct <= 8").bind(activeUser.id).first(),
    ]);
    const badges = [];
    if (champ && Number(champ.user_id) === activeUser.id) badges.push("👑 Şampiyon");
    if (Number(deals?.c || 0) >= 2) badges.push("🔥 Fırsat Avcısı");
    if (Number(oracle?.c || 0) >= 1) badges.push("🎯 Kâhin");
    return json({ badges });
  }

  // 8. Telegram Discount Channels (Enes Özen + admin-editable)
  if (method === "GET" && path === "/api/telegram/channels") {
    await env.DB.prepare("INSERT OR IGNORE INTO telegram_channels (username, label, active) VALUES ('enesozen', 'Enes Özen Gerçek İndirimler', 1)").run();
    const rows = (await env.DB.prepare("SELECT * FROM telegram_channels ORDER BY username ASC").all()).results || [];
    return json(rows);
  }
  if (method === "POST" && path === "/api/telegram/channels") {
    if (activeUser.role !== "admin") return json({ error: "Sadece yönetici" }, 403);
    const b = await request.json();
    const username = String(b.username || "").replace(/^@/, "").replace(/^https?:\/\/t\.me\/(?:s\/)?/i, "").trim().toLowerCase();
    if (username.length < 3) return json({ error: "Geçerli Telegram kanal kullanıcı adı gir." }, 400);
    await env.DB.prepare("INSERT OR REPLACE INTO telegram_channels (username, label, active, last_fetched) VALUES (?1, ?2, 1, '')")
      .bind(username, String(b.label || `@${username}`)).run();
    await refreshTelegramChannels(env.DB);
    return json({ ok: true, username });
  }
  const tgDel = path.match(/^\/api\/telegram\/channels\/([^/]+)$/);
  if (method === "DELETE" && tgDel) {
    if (activeUser.role !== "admin") return json({ error: "Sadece yönetici" }, 403);
    await env.DB.prepare("DELETE FROM telegram_channels WHERE username = ?1").bind(decodeURIComponent(tgDel[1])).run();
    return json({ ok: true });
  }
  if (method === "GET" && path === "/api/telegram/deals") {
    let rows = (await env.DB.prepare("SELECT * FROM telegram_deals ORDER BY posted_at DESC LIMIT 60").all()).results || [];
    if (rows.length === 0) {
      await refreshTelegramChannels(env.DB);
      rows = (await env.DB.prepare("SELECT * FROM telegram_deals ORDER BY posted_at DESC LIMIT 60").all()).results || [];
    }
    return json(rows);
  }

  // 9. BİM / A101 / ŞOK Aktüel & DonanımHaber Sıcak Fırsatlar
  if (method === "GET" && path === "/api/aktuel") {
    return json(await fetchAktuelCatalogs(env.DB));
  }
  if (method === "GET" && path === "/api/dh-deals") {
    let items = await fetchDonanimHaberDeals();
    if (!items || items.length === 0) {
      const tgDh = (await env.DB.prepare("SELECT * FROM telegram_deals WHERE channel = 'dhsicak_firsatlar' ORDER BY posted_at DESC LIMIT 25").all()).results || [];
      items = tgDh.map((d) => ({
        id: d.id,
        title: d.title,
        url: d.url || "https://t.me/s/dhsicak_firsatlar",
        price_try: Number(d.price_try || 0),
        image_url: d.image_url || "",
        posted_at: d.posted_at,
        source: "DH Sıcak Fırsatlar",
      }));
    }
    return json(items);
  }

  return null;
}
