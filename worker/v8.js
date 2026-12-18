// Hayye Market v8.0-b / v8.0-c / v8.0-d — Akıllı Kupon Cüzdanı, Para Nehri,
// Telegram Bot Webhook, iPhone Web Push, Doğal Dille Kurallar ve Sepet Otopilotu.
import { parseTrIpoEndDate } from "./market/v91.js";

const STORE_SHIPPING_FREE_TRY = {
  "trendyol.com": 250,
  "hepsiburada.com": 250,
  "amazon.com.tr": 0,
  "zara.com": 1500,
  "bershka.com": 1500,
  "stradivarius.com": 1500,
  "pullandbear.com": 1500,
  "sephora.com.tr": 1000,
  "gratis.com": 500,
  "watsons.com.tr": 500,
  "weswearshop.com": 1500,
  "lowera.co": 1500,
  "nike.com": 2500,
  "boyner.com.tr": 1500,
};

const STORE_KEYWORDS = [
  "trendyol", "hepsiburada", "amazon", "yemeksepeti", "getir", "migros",
  "zara", "bershka", "pullandbear", "stradivarius", "mango", "hm",
  "sephora", "gratis", "watsons", "nike", "adidas", "boyner", "n11",
  "pazarama", "idefix", "vatan", "itopya", "teknosa", "mediamarkt",
  "steam", "epic", "netflix", "spotify", "uber", "marti", "enuygun",
];

const NOISE_CODES = new Set([
  "HTTP", "HTTPS", "HTML", "JSON", "TRY", "USD", "EUR", "2025", "2026", "2027",
  "KODU", "KUPON", "INDIRIM", "SEPET", "SEPETTE", "FIRSAT", "LINK", "YENI",
  "OZEL", "ADET", "TL", "KARGO", "STOK", "SON", "BUGUN", "HEMEN", "DETAY",
]);

function extractCouponCode(text) {
  const s = String(text || "");
  if (!/(kod|kupon|promosyon|sepette|indirim\s*kodu|code)/i.test(s)) return "";
  const patterns = [
    /(?:kod[u]?|kupon(?:\s*kodu)?|promosyon|code)\s*[:\-–=]\s*["'`*]?([A-ZÇĞİÖŞÜ0-9]{4,18})["'`*]?/i,
    /["'`]([A-ZÇĞİÖŞÜ0-9]{4,18})["'`]\s*(?:kodu|kupon)/i,
    /(?:kod[u]?|kupon)\s+([A-ZÇĞİÖŞÜ]{2,12}\d{1,6}|\d{1,4}[A-ZÇĞİÖŞÜ]{2,12})/i,
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m && m[1]) {
      const code = m[1].toLocaleUpperCase("tr-TR");
      if (!NOISE_CODES.has(code) && code.length >= 4 && code.length <= 18) return code;
    }
  }
  return "";
}

function detectStoreFromText(text) {
  const low = String(text || "").toLowerCase();
  for (const k of STORE_KEYWORDS) {
    if (low.includes(k)) return k;
  }
  return "";
}

export function parseTurkishRule(promptText) {
  const raw = String(promptText || "").trim();
  const low = raw.toLowerCase()
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c");

  const store = detectStoreFromText(low);
  const pctM = low.match(/%\s*(\d{1,2})|(\d{1,2})\s*%/);
  const dropPct = pctM ? Number(pctM[1] || pctM[2]) : null;
  const priceM = low.match(/(\d{2,6}(?:[.,]\d{3})?)\s*(?:tl|₺|lira)/);
  const maxPrice = priceM ? Number(priceM[1].replace(/\./g, "").replace(",", ".")) : null;
  const sizeM = raw.match(/\b(XXS|XS|S|M|L|XL|XXL|3[5-9]|4[0-6])\b(?=\s*(?:beden|numara|stok))/i);
  const size = sizeM ? sizeM[1].toUpperCase() : null;

  let triggerType = "general";
  let summary = raw;
  if (size) {
    triggerType = "size_stock";
    summary = `${store ? store.toUpperCase() + " — " : ""}${size} beden stoğa gelince bildir`;
  } else if (low.includes("sepet") && maxPrice) {
    triggerType = "cart_below";
    summary = `Sepet toplamı ${maxPrice.toLocaleString("tr-TR")} ₺ altına inince bildir`;
  } else if (dropPct) {
    triggerType = "price_drop";
    summary = `${store ? store.toUpperCase() + " ürünlerinde " : ""}%${dropPct}+ gerçek düşüşte bildir`;
  } else if (maxPrice) {
    triggerType = "price_below";
    summary = `${store ? store.toUpperCase() + " — " : ""}${maxPrice.toLocaleString("tr-TR")} ₺ altına düşünce bildir`;
  }

  return { trigger_type: triggerType, store, drop_pct: dropPct, max_price_try: maxPrice, size, summary };
}

export async function handlePublicV8Routes(request, env, path, method, json) {
  // Telegram Bot Webhook — zorunlu X-Telegram-Bot-Api-Secret-Token doğrulaması
  if (path === "/api/telegram/webhook" && method === "POST") {
    const expectedSecret = String(env.TELEGRAM_WEBHOOK_SECRET || "").trim();
    const givenSecret = String(request.headers.get("X-Telegram-Bot-Api-Secret-Token") || "").trim();
    if (!expectedSecret || givenSecret !== expectedSecret) {
      return json({ ok: false, error: "unauthorized_webhook" }, 401);
    }
    const token = String(env.TELEGRAM_BOT_TOKEN || "").trim();
    if (!token) return json({ ok: false, error: "bot_not_configured" }, 200);
    try {
      const update = await request.json();
      const sendTg = async (chatId, text, replyMarkup = null) => {
        const body = { chat_id: chatId, text, parse_mode: "HTML" };
        if (replyMarkup) body.reply_markup = replyMarkup;
        await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }).catch(() => {});
      };

      if (update.callback_query) {
        const cq = update.callback_query;
        const data = String(cq.data || "");
        const parts = data.split(":");
        if (parts[0] === "vote" && parts[1] && parts[2]) {
          const pid = Number(parts[1]);
          const vote = ["buy", "wait", "pass"].includes(parts[2]) ? parts[2] : "";
          const chatId = String(cq.message?.chat?.id || "");
          const link = await env.DB.prepare("SELECT user_id FROM telegram_bot_links WHERE chat_id = ?1")
            .bind(chatId)
            .first();
          if (link?.user_id && vote) {
            const uRow = await env.DB.prepare("SELECT id, role, partner_workspace_id FROM users WHERE id = ?1")
              .bind(Number(link.user_id))
              .first();
            const pRow = await env.DB.prepare("SELECT workspace_id FROM products WHERE id = ?1").bind(pid).first();
            const allowedWs = [Number(uRow?.id || 0)];
            if (uRow?.role === "admin") {
              const partners = (await env.DB.prepare("SELECT id FROM users WHERE partner_workspace_id = ?1").bind(uRow.id).all()).results || [];
              for (const pr of partners) allowedWs.push(Number(pr.id));
            } else if (uRow?.partner_workspace_id) {
              allowedWs.push(Number(uRow.partner_workspace_id));
            }
            if (pRow && allowedWs.includes(Number(pRow.workspace_id || 0))) {
              const col = uRow?.role === "partner" ? "vote_ilayda" : "vote_metehan";
              await env.DB.prepare(`UPDATE products SET ${col} = ?1 WHERE id = ?2`).bind(vote, pid).run();
            }
          }
          await fetch(`https://api.telegram.org/bot${token}/answerCallbackQuery`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              callback_query_id: cq.id,
              text: vote === "buy" ? "🔥 Al olarak işaretlendi!" : vote === "wait" ? "⏳ Bekle olarak işaretlendi" : "❌ Pas geçildi",
            }),
          }).catch(() => {});
        }
        return json({ ok: true });
      }

      const msg = update.message;
      if (!msg?.chat?.id || !msg?.text) return json({ ok: true });
      const chatId = String(msg.chat.id);
      const text = String(msg.text).trim();
      const now = new Date().toISOString();

      if (text.startsWith("/start")) {
        const code = String(text.split(/\s+/)[1] || "").trim().toUpperCase();
        if (!code) {
          await sendTg(
            chatId,
            "🔐 <b>Hesabını bağlamak için</b> Hayye Market → Kasa → Otopilot & Push sekmesinden <b>Tek Kullanımlık Bağlama Kodu</b> üretip <code>/start KOD</code> şeklinde gönder."
          );
          return json({ ok: true });
        }
        const codeRow = await env.DB.prepare(
          "SELECT code, user_id, expires_at FROM telegram_link_codes WHERE code = ?1"
        )
          .bind(code)
          .first();
        if (!codeRow || String(codeRow.expires_at) < now) {
          await sendTg(chatId, "⚠️ Kod geçersiz veya 10 dakikalık süresi dolmuş. Siteden yeni bağlama kodu üret.");
          return json({ ok: true });
        }
        const uid = Number(codeRow.user_id);
        await env.DB.prepare("DELETE FROM telegram_link_codes WHERE code = ?1").bind(code).run();
        await env.DB.prepare(
          "INSERT OR REPLACE INTO telegram_bot_links (chat_id, user_id, username, created_at) VALUES (?1,?2,?3,?4)"
        )
          .bind(chatId, uid, String(msg.from?.username || ""), now)
          .run();
        await sendTg(
          chatId,
          "✅ <b>Hayye Market Botu güvenle bağlandı!</b>\n\nHerhangi bir ürün linkini buraya yapıştır, otomatik takibe alayım ve Al / Bekle / Pas butonlarını göndereyim.\n<i>(iPhone Kestirmeler de aynen aktif kalmaya devam eder.)</i>"
        );
        return json({ ok: true });
      }

      const urlM = text.match(/https?:\/\/[^\s]+/i);
      if (urlM) {
        const url = urlM[0];
        const link = await env.DB.prepare("SELECT user_id FROM telegram_bot_links WHERE chat_id = ?1").bind(chatId).first();
        if (!link?.user_id) {
          await sendTg(chatId, "🔐 Önce siteden tek kullanımlık kod alıp <code>/start KOD</code> ile hesabını bağla.");
          return json({ ok: true });
        }
        const uid = Number(link.user_id);
        const fRow = await env.DB.prepare("SELECT id FROM folders WHERE workspace_id = ?1 ORDER BY id ASC LIMIT 1").bind(uid).first();
        const fid = Number(fRow?.id || 1);
        let host = "Mağaza";
        try { host = new URL(url).hostname.replace(/^www\./, ""); } catch {}
        const ins = await env.DB.prepare(
          `INSERT INTO products (workspace_id, folder_id, title, primary_url, image_url, added_by, last_scrape_status, updated_at)
           VALUES (?1,?2,?3,?4,'','telegram_bot','waiting_pc',?5)`
        )
          .bind(uid, fid, `${host} Ürünü (Telegram)`, url, now)
          .run();
        const pid = Number(ins.meta?.last_row_id || 0);
        if (pid > 0) {
          await env.DB.prepare(
            "INSERT INTO scrape_jobs (kind, target, payload_json, status, created_at, updated_at) VALUES ('refresh_product','pc',?1,'pending',?2,?2)"
          )
            .bind(JSON.stringify({ product_id: pid, workspace_id: uid, url }), now)
            .run();
        }
        await sendTg(
          chatId,
          `🛍️ <b>Takibe alındı!</b>\n${host}\nFiyat ve görsel birkaç saniye içinde güncellenecek.`,
          {
            inline_keyboard: [
              [
                { text: "🔥 Al", callback_data: `vote:${pid}:buy` },
                { text: "⏳ Bekle", callback_data: `vote:${pid}:wait` },
                { text: "❌ Pas", callback_data: `vote:${pid}:pass` },
              ],
              [{ text: "🌐 Hayye Market'te Aç", url: "https://hayyemarket.com" }],
            ],
          }
        );
        return json({ ok: true });
      }

      await sendTg(chatId, "🔗 Ürün linki gönder, hemen takibe alayım! (Örn: Trendyol, Zara, Amazon, rastgele butik linki)");
      return json({ ok: true });
    } catch {
      return json({ ok: true });
    }
  }
  return null;
}

export async function handleV8Routes(request, env, path, method, user, json) {
  const now = new Date().toISOString();

  // 1. v8.0-b — Akıllı Kupon Cüzdanı (Kullanıcının mağazaları + abonelikleri ile Telegram kuponlarını eşleştir)
  if (path === "/api/smart-coupons" && method === "GET") {
    const [pRes, sRes, tgRes, grpRes] = await Promise.all([
      env.DB.prepare("SELECT primary_url, title FROM products WHERE workspace_id = ?1").bind(user.id).all(),
      env.DB.prepare("SELECT name FROM subscriptions WHERE user_id = ?1 AND active = 1").bind(user.id).all(),
      env.DB.prepare("SELECT id, channel, channel_label, title, url, posted_at FROM telegram_deals ORDER BY posted_at DESC LIMIT 180").all(),
      env.DB.prepare("SELECT id, bank_or_site, title, code, discount_text, url, created_at FROM group_coupons ORDER BY id DESC LIMIT 40").all(),
    ]);

    const userKeywords = new Set();
    for (const p of pRes.results || []) {
      try {
        const h = new URL(p.primary_url || "").hostname.replace(/^www\./, "").split(".")[0].toLowerCase();
        if (h.length >= 3) userKeywords.add(h);
      } catch {}
      const st = detectStoreFromText(p.title);
      if (st) userKeywords.add(st);
    }
    for (const s of sRes.results || []) {
      const st = detectStoreFromText(s.name);
      if (st) userKeywords.add(st);
    }

    const coupons = [];
    const seen = new Set();

    for (const g of grpRes.results || []) {
      const code = String(g.code || "").trim().toUpperCase();
      if (!code || seen.has(code)) continue;
      seen.add(code);
      const store = String(g.bank_or_site || "Genel");
      const storeLow = store.toLowerCase();
      const matched = Array.from(userKeywords).some((k) => storeLow.includes(k) || k.includes(storeLow));
      coupons.push({
        id: `grp-${g.id}`,
        code,
        store,
        summary: g.discount_text || g.title || "Grup kuponu",
        source: "Grup Panosu",
        url: g.url || "",
        matched,
        posted_at: g.created_at || now,
      });
    }

    for (const d of tgRes.results || []) {
      const fullText = String(d.title || "");
      const code = extractCouponCode(fullText);
      if (!code || seen.has(code)) continue;
      seen.add(code);
      const store = detectStoreFromText(fullText) || (d.channel_label || d.channel || "Telegram");
      const matched = Array.from(userKeywords).some((k) => fullText.toLowerCase().includes(k));
      coupons.push({
        id: `tg-${d.id}`,
        code,
        store: store.charAt(0).toUpperCase() + store.slice(1),
        summary: fullText.slice(0, 120),
        source: `@${d.channel}`,
        url: d.url || "",
        matched,
        posted_at: d.posted_at || now,
      });
    }

    coupons.sort((a, b) => Number(b.matched) - Number(a.matched));
    return json({
      ok: true,
      user_stores: Array.from(userKeywords),
      matched_count: coupons.filter((c) => c.matched).length,
      items: coupons.slice(0, 40),
    });
  }

  // 2. v8.0-b — Para Nehri (60 günlük yatay abonelik + özel gün + hedef akışı)
  if (path === "/api/money-river" && method === "GET") {
    const [sRes, dRes, ipoRes] = await Promise.all([
      env.DB.prepare("SELECT * FROM subscriptions WHERE user_id = ?1 AND active = 1").bind(user.id).all(),
      env.DB.prepare("SELECT * FROM special_dates WHERE user_id = ?1").bind(user.id).all(),
      env.DB.prepare("SELECT id, company, symbol, stage, demand_end, price_try FROM mk_ipos WHERE stage IN ('talep','spk_onay') ORDER BY updated_at DESC LIMIT 6").all().catch(() => ({ results: [] })),
    ]);

    const today = new Date();
    const todayUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
    const timeline = [];

    for (const s of sRes.results || []) {
      let targetMs = 0;
      if (s.renewal_date && /^\d{4}-\d{2}-\d{2}$/.test(String(s.renewal_date))) {
        const [yy, mm, dd] = String(s.renewal_date).split("-").map(Number);
        targetMs = Date.UTC(yy, mm - 1, dd);
      } else {
        const day = Math.max(1, Math.min(28, Number(s.billing_day || 1)));
        targetMs = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), day);
        if (targetMs < todayUtc) targetMs = Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, day);
      }
      const daysLeft = Math.round((targetMs - todayUtc) / 86400000);
      if (daysLeft >= 0 && daysLeft <= 65) {
        const dt = new Date(targetMs);
        timeline.push({
          id: `sub-${s.id}`,
          kind: "subscription",
          title: s.name,
          amount_try: Math.round(Number(s.amount_try || 0)),
          date_iso: dt.toISOString().slice(0, 10),
          days_left: daysLeft,
          badge: s.billing_cycle === "yearly" ? "Yıllık" : s.billing_cycle === "quarterly" ? "3 Aylık" : "Aylık",
        });
      }
    }

    for (const d of dRes.results || []) {
      const [mm, dd] = String(d.date_mmdd || "01-01").split("-").map((x) => parseInt(x, 10) || 1);
      let targetMs = Date.UTC(today.getUTCFullYear(), mm - 1, dd);
      if (targetMs < todayUtc) targetMs = Date.UTC(today.getUTCFullYear() + 1, mm - 1, dd);
      const daysLeft = Math.round((targetMs - todayUtc) / 86400000);
      if (daysLeft >= 0 && daysLeft <= 65) {
        timeline.push({
          id: `date-${d.id}`,
          kind: "special_date",
          title: `🎁 ${d.title}`,
          amount_try: 0,
          date_iso: new Date(targetMs).toISOString().slice(0, 10),
          days_left: daysLeft,
          badge: "Özel Gün",
        });
      }
    }

    for (const ipo of ipoRes.results || []) {
      const endDt = parseTrIpoEndDate(ipo.demand_end);
      if (endDt && endDt.getTime() < todayUtc) continue;
      const dLeft = endDt ? Math.max(0, Math.round((endDt.getTime() - todayUtc) / 86400_000)) : ipo.stage === "talep" ? 2 : 7;
      if (dLeft > 60) continue;
      timeline.push({
        id: `ipo-${ipo.id}`,
        kind: "ipo",
        title: `🛫 Halka Arz: ${ipo.symbol || ipo.company}`,
        amount_try: Math.round(Number(ipo.price_try || 0)),
        date_iso: endDt ? endDt.toISOString().slice(0, 10) : ipo.demand_end || new Date(todayUtc).toISOString().slice(0, 10),
        days_left: dLeft,
        badge: ipo.stage === "talep" ? "Talep Toplama" : "SPK Onaylı",
      });
    }

    timeline.sort((a, b) => a.days_left - b.days_left);
    const next30Total = timeline
      .filter((t) => t.kind === "subscription" && t.days_left <= 30)
      .reduce((acc, t) => acc + t.amount_try, 0);

    return json({ ok: true, next_30d_total_try: next30Total, timeline });
  }

  // 3. v8.0-c — Telegram Bot Durumu & Manuel Chat ID Bağlantısı
  if (path === "/api/telegram/bot-status" && method === "GET") {
    const configured = Boolean(String(env.TELEGRAM_BOT_TOKEN || "").trim());
    const botUsername = String(env.TELEGRAM_BOT_USERNAME || "").trim();
    const link = await env.DB.prepare("SELECT chat_id, username, created_at FROM telegram_bot_links WHERE user_id = ?1 LIMIT 1")
      .bind(user.id)
      .first();
    return json({
      ok: true,
      bot_configured: configured,
      bot_username: botUsername,
      linked: Boolean(link?.chat_id),
      chat_id: link?.chat_id || "",
      webhook_url: "https://hayyemarket.com/api/telegram/webhook",
    });
  }

  // 3b. Tek Kullanımlık Telegram Bağlama Kodu (10 dk geçerli)
  if (path === "/api/telegram/link-code" && method === "POST") {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    const code = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    await env.DB.prepare("DELETE FROM telegram_link_codes WHERE user_id = ?1 OR expires_at < ?2").bind(user.id, now).run();
    await env.DB.prepare(
      "INSERT INTO telegram_link_codes (code, user_id, expires_at, created_at) VALUES (?1,?2,?3,?4)"
    )
      .bind(code, user.id, expiresAt, now)
      .run();
    return json({ ok: true, code, expires_at: expiresAt, command: `/start ${code}` });
  }

  if (path === "/api/telegram/link-manual" && method === "POST") {
    const b = await request.json();
    const chatId = String(b.chat_id || "").trim();
    if (!chatId) {
      await env.DB.prepare("DELETE FROM telegram_bot_links WHERE user_id = ?1").bind(user.id).run();
      return json({ ok: true, linked: false });
    }
    // Güvenlik (G4): Rastgele chat_id sahiplenme kapalı; tek kullanımlık /start KOD zorunlu
    return json(
      { error: "Güvenlik gereği manuel Chat ID bağlama kapatıldı. Lütfen 'Bağlama Kodu Üret' ile /start KOD kullan." },
      400
    );
  }

  // 4. v8.0-c — iPhone / PWA Yerel Web Push Abonelik Yönetimi
  if (path === "/api/push/status" && method === "GET") {
    const rows = (
      await env.DB.prepare("SELECT id, device_label, created_at FROM push_subscriptions WHERE user_id = ?1 ORDER BY id DESC")
        .bind(user.id)
        .all()
    ).results || [];
    return json({
      ok: true,
      vapid_public_key: String(env.VAPID_PUBLIC_KEY || "").trim(),
      subscriptions: rows,
    });
  }

  if (path === "/api/push/subscribe" && method === "POST") {
    const b = await request.json();
    const endpoint = String(b.endpoint || "").trim();
    if (!endpoint) return json({ error: "Push endpoint gerekli." }, 400);
    await env.DB.prepare(
      `INSERT OR REPLACE INTO push_subscriptions (user_id, endpoint, p256dh, auth, device_label, created_at)
       VALUES (?1,?2,?3,?4,?5,?6)`
    )
      .bind(
        user.id,
        endpoint,
        String(b.keys?.p256dh || ""),
        String(b.keys?.auth || ""),
        String(b.device_label || "iPhone / Safari PWA").slice(0, 80),
        now
      )
      .run();
    return json({ ok: true });
  }

  if (path === "/api/push/subscribe" && method === "DELETE") {
    await env.DB.prepare("DELETE FROM push_subscriptions WHERE user_id = ?1").bind(user.id).run();
    return json({ ok: true });
  }

  // 5. v8.0-d — Doğal Dille Kurallar (CRUD + Canlı Değerlendirme)
  if (path === "/api/rules" && method === "GET") {
    const rows = (
      await env.DB.prepare("SELECT * FROM auto_rules WHERE user_id = ?1 ORDER BY id DESC")
        .bind(user.id)
        .all()
    ).results || [];
    return json(
      rows.map((r) => {
        let parsed = {};
        try { parsed = JSON.parse(r.parsed_json || "{}"); } catch {}
        return {
          id: r.id,
          prompt_text: r.prompt_text,
          parsed,
          active: Boolean(r.active),
          last_triggered_at: r.last_triggered_at || "",
          trigger_count: Number(r.trigger_count || 0),
          created_at: r.created_at,
        };
      })
    );
  }

  if (path === "/api/rules" && method === "POST") {
    const b = await request.json();
    const promptText = String(b.prompt_text || "").trim().slice(0, 220);
    if (promptText.length < 4) return json({ error: "Kural cümlesi çok kısa." }, 400);
    const parsed = parseTurkishRule(promptText);
    const ins = await env.DB.prepare(
      "INSERT INTO auto_rules (user_id, prompt_text, parsed_json, active, created_at) VALUES (?1,?2,?3,1,?4)"
    )
      .bind(user.id, promptText, JSON.stringify(parsed), now)
      .run();
    return json({ ok: true, id: Number(ins.meta?.last_row_id || 0), parsed });
  }

  const ruleDel = path.match(/^\/api\/rules\/(\d+)$/);
  if (ruleDel && method === "DELETE") {
    await env.DB.prepare("DELETE FROM auto_rules WHERE id = ?1 AND user_id = ?2")
      .bind(Number(ruleDel[1]), user.id)
      .run();
    return json({ ok: true });
  }

  if (path === "/api/rules/evaluate" && method === "POST") {
    const [rRes, pRes, oRes] = await Promise.all([
      env.DB.prepare("SELECT * FROM auto_rules WHERE user_id = ?1 AND active = 1").bind(user.id).all(),
      env.DB.prepare("SELECT id, title, primary_url, sizes_json FROM products WHERE workspace_id = ?1 AND purchased_at IS NULL").bind(user.id).all(),
      env.DB.prepare("SELECT product_id, MIN(price_try) as best FROM offers WHERE price_try > 0 GROUP BY product_id").all(),
    ]);
    const bestMap = new Map((oRes.results || []).map((o) => [o.product_id, Number(o.best)]));
    const prods = pRes.results || [];
    const totalCart = prods.reduce((acc, p) => acc + (bestMap.get(p.id) || 0), 0);
    const matches = [];

    for (const r of rRes.results || []) {
      let parsed = {};
      try { parsed = JSON.parse(r.parsed_json || "{}"); } catch {}
      if (parsed.trigger_type === "cart_below" && parsed.max_price_try && totalCart > 0 && totalCart <= parsed.max_price_try) {
        matches.push({ rule_id: r.id, prompt_text: r.prompt_text, detail: `Sepet toplamı ${Math.round(totalCart)} ₺ (≤ ${parsed.max_price_try} ₺)` });
      }
      for (const p of prods) {
        const hostLow = `${p.primary_url || ""} ${p.title || ""}`.toLowerCase();
        if (parsed.store && !hostLow.includes(parsed.store)) continue;
        const price = bestMap.get(p.id) || 0;
        if (parsed.trigger_type === "price_below" && parsed.max_price_try && price > 0 && price <= parsed.max_price_try) {
          matches.push({ rule_id: r.id, prompt_text: r.prompt_text, product_id: p.id, detail: `${p.title} → ${Math.round(price)} ₺` });
        }
        if (parsed.trigger_type === "size_stock" && parsed.size) {
          let sizes = [];
          try { sizes = JSON.parse(p.sizes_json || "[]"); } catch {}
          const hit = sizes.find((s) => String(s.size || "").toUpperCase() === parsed.size && s.in_stock);
          if (hit) {
            matches.push({ rule_id: r.id, prompt_text: r.prompt_text, product_id: p.id, detail: `${p.title} (${parsed.size} beden stokta!)` });
          }
        }
      }
    }
    return json({ ok: true, evaluated_rules: (rRes.results || []).length, matches });
  }

  // 6. v8.0-d — Sepet Otopilotu (Mağaza gruplama + Ücretsiz Kargo Boşluğu + Kupon Eşleştirme)
  if (path === "/api/cart-autopilot" && method === "GET") {
    const [pRes, oRes, tgRes, grpRes] = await Promise.all([
      env.DB.prepare("SELECT id, title, primary_url, image_url, desire_score FROM products WHERE workspace_id = ?1 AND purchased_at IS NULL").bind(user.id).all(),
      env.DB.prepare("SELECT product_id, MIN(price_try) as best FROM offers WHERE price_try > 0 GROUP BY product_id").all(),
      env.DB.prepare("SELECT title FROM telegram_deals ORDER BY posted_at DESC LIMIT 120").all(),
      env.DB.prepare("SELECT bank_or_site, code, discount_text FROM group_coupons ORDER BY id DESC LIMIT 30").all(),
    ]);
    const bestMap = new Map((oRes.results || []).map((o) => [o.product_id, Number(o.best)]));
    const groups = new Map();

    for (const p of pRes.results || []) {
      let host = "diger";
      try { host = new URL(p.primary_url || "").hostname.replace(/^www\./, "").toLowerCase(); } catch {}
      const price = bestMap.get(p.id) || 0;
      if (!groups.has(host)) {
        groups.set(host, {
          host,
          free_shipping_threshold: STORE_SHIPPING_FREE_TRY[host] ?? 1000,
          items: [],
          subtotal_try: 0,
          matched_coupons: [],
        });
      }
      const g = groups.get(host);
      g.items.push({
        id: p.id,
        title: p.title,
        price_try: Math.round(price),
        url: p.primary_url,
        image_url: p.image_url || "",
        desire_score: Number(p.desire_score ?? 3),
      });
      g.subtotal_try += price;
    }

    const plans = Array.from(groups.values()).map((g) => {
      const storeKey = g.host.split(".")[0];
      const matchedCoupons = [];
      for (const gc of grpRes.results || []) {
        if (String(gc.bank_or_site || "").toLowerCase().includes(storeKey) && gc.code) {
          matchedCoupons.push({ code: gc.code, info: gc.discount_text || gc.bank_or_site });
        }
      }
      for (const td of tgRes.results || []) {
        const txt = String(td.title || "");
        if (txt.toLowerCase().includes(storeKey)) {
          const code = extractCouponCode(txt);
          if (code && !matchedCoupons.some((x) => x.code === code)) {
            matchedCoupons.push({ code, info: String(td.title || "").slice(0, 60) });
          }
        }
      }
      const gap = Math.max(0, Math.round(g.free_shipping_threshold - g.subtotal_try));
      return {
        ...g,
        subtotal_try: Math.round(g.subtotal_try),
        free_shipping_reached: gap === 0,
        free_shipping_gap_try: gap,
        matched_coupons: matchedCoupons.slice(0, 3),
      };
    }).sort((a, b) => b.subtotal_try - a.subtotal_try);

    return json({
      ok: true,
      total_cart_try: plans.reduce((a, b) => a + b.subtotal_try, 0),
      store_count: plans.length,
      plans,
    });
  }

  return null;
}
