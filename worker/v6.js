// Hayye Market v6.0.0 — Kasa & Piyasa, Portföy, Piyasa İddiası, Abonelik Bekçisi, Kargo Merkezi, Profil/Durum Duvarı & En İyi Av Oylaması
import { sendWebPushToUser } from "./webpush.js";
import { runAI, consumeGeminiBudget } from "./market/v91.js";

function addMonthsClamped(year, month0, day, deltaMonths) {
  const targetM = month0 + deltaMonths;
  const y = year + Math.floor(targetM / 12);
  const m = ((targetM % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(day, lastDay)));
}

export function computeNextDue(sub, nowDate = new Date()) {
  // N6: Türkiye saat dilimi (UTC+3 / Europe/Istanbul) gün sınırı — 00:00-03:00 TR arası 1 gün kaymaz
  const trNow = new Date(nowDate.getTime() + 3 * 3600_000);
  const todayUtc = Date.UTC(trNow.getUTCFullYear(), trNow.getUTCMonth(), trNow.getUTCDate());
  const cycle = sub.billing_cycle === "yearly" ? "yearly" : sub.billing_cycle === "quarterly" ? "quarterly" : "monthly";
  const stepMonths = cycle === "yearly" ? 12 : cycle === "quarterly" ? 3 : 1;
  const day = Math.min(31, Math.max(1, Number(sub.billing_day || 1)));

  let dt;
  let rolled = false;
  const renStr = String(sub.renewal_date || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(renStr)) {
    const [yy, mm, dd] = renStr.split("-").map(Number);
    dt = new Date(Date.UTC(yy, mm - 1, dd));
    let guard = 0;
    while (dt.getTime() < todayUtc && guard < 48) {
      dt = addMonthsClamped(dt.getUTCFullYear(), dt.getUTCMonth(), dd, stepMonths);
      rolled = true;
      guard++;
    }
  } else {
    dt = addMonthsClamped(nowDate.getUTCFullYear(), nowDate.getUTCMonth(), day, 0);
    if (dt.getTime() < todayUtc) {
      dt = addMonthsClamped(nowDate.getUTCFullYear(), nowDate.getUTCMonth(), day, stepMonths);
    }
  }
  const daysLeft = Math.max(0, Math.round((dt.getTime() - todayUtc) / 86400_000));
  return {
    next_due_iso: dt.toISOString().slice(0, 10),
    days_left: daysLeft,
    rolled,
  };
}

const CARRIER_URLS = {
  hepsijet: (no) => `https://www.hepsijet.com/gonderi-takibi/${encodeURIComponent(no)}`,
  yurtici: (no) => `https://www.yurticikargo.com/tr/online-servisler/gonderi-sorgula?code=${encodeURIComponent(no)}`,
  aras: (no) => `https://kargotakip.araskargo.com.tr/mainpage.aspx?code=${encodeURIComponent(no)}`,
  mng: (no) => `https://www.mngkargo.com.tr/gonderitakip`,
  ptt: (no) => `https://gonderitakip.ptt.gov.tr/Track/Verify?q=${encodeURIComponent(no)}`,
  surat: (no) => `https://www.suratkargo.com.tr/KargoTakip/?kargotakipno=${encodeURIComponent(no)}`,
  kolaygelsin: (no) => `https://www.kolaygelsin.com/gonderi-takip?trackingNumber=${encodeURIComponent(no)}`,
  trendyol: (no) => `https://www.trendyolexpress.com/gonderi-takip?trackingNumber=${encodeURIComponent(no)}`,
};

async function fetchLiveFinance() {
  const assets = [];
  let updatedAt = new Date().toISOString();
  let usdTry = 0;

  // 1. Kesintisiz Döviz (open.er-api.com — Cloudflare dostu)
  try {
    const r = await fetch("https://open.er-api.com/v6/latest/USD");
    if (r.ok) {
      const j = await r.json();
      const tryR = Number(j?.rates?.TRY || 0);
      const eurR = Number(j?.rates?.EUR || 0);
      const gbpR = Number(j?.rates?.GBP || 0);
      if (tryR > 20) {
        usdTry = tryR;
        assets.push({ code: "USD", name: "ABD Doları", unit: "$", category: "doviz", buying: tryR, selling: tryR, change_pct: 0 });
        if (eurR > 0) assets.push({ code: "EUR", name: "Euro", unit: "€", category: "doviz", buying: tryR / eurR, selling: tryR / eurR, change_pct: 0 });
        if (gbpR > 0) assets.push({ code: "GBP", name: "İngiliz Sterlini", unit: "£", category: "doviz", buying: tryR / gbpR, selling: tryR / gbpR, change_pct: 0 });
      }
    }
  } catch {}

  // 2. Kesintisiz Altın (PAXGUSDT = fiziksel ons altın) + BTC + ETH via Binance 24hr ticker
  if (usdTry > 20) {
    try {
      const br = await fetch('https://api.binance.com/api/v3/ticker/24hr?symbols=["PAXGUSDT","BTCUSDT","ETHUSDT"]');
      if (br.ok) {
        const list = await br.json();
        for (const item of Array.isArray(list) ? list : []) {
          const priceUsd = Number(item.lastPrice || 0);
          const chg = Number(item.priceChangePercent || 0);
          if (item.symbol === "PAXGUSDT" && priceUsd > 1500) {
            const gram = (priceUsd / 31.1034768) * usdTry;
            assets.unshift(
              { code: "GRA", name: "Gram Altın", unit: "gr", category: "maden", buying: gram, selling: gram, change_pct: chg },
              { code: "CEYREKALTIN", name: "Çeyrek Altın", unit: "adet", category: "maden", buying: gram * 1.635, selling: gram * 1.635, change_pct: chg },
              { code: "CUMHURIYETALTINI", name: "Cumhuriyet Altını", unit: "adet", category: "maden", buying: gram * 6.62, selling: gram * 6.62, change_pct: chg }
            );
          } else if (item.symbol === "BTCUSDT" && priceUsd > 1000) {
            assets.push({ code: "BTC", name: "Bitcoin", unit: "BTC", category: "kripto", buying: priceUsd * usdTry, selling: priceUsd * usdTry, change_pct: chg });
          } else if (item.symbol === "ETHUSDT" && priceUsd > 100) {
            assets.push({ code: "ETH", name: "Ethereum", unit: "ETH", category: "kripto", buying: priceUsd * usdTry, selling: priceUsd * usdTry, change_pct: chg });
          }
        }
      }
    } catch {}
  }

  // 3. Bonus: Truncgil erişilebilirse Gram Altın / Çeyrek / Cumhuriyet / Gümüş ekle (eksikse tamamla)
  try {
    const r = await fetch("https://finans.truncgil.com/v4/today.json", { headers: { "User-Agent": "HayyeMarket/7.2" } });
    if (r.ok) {
      const j = await r.json();
      if (j.Update_Date) updatedAt = j.Update_Date;
      const hasCode = (c) => assets.some((a) => a.code === c);
      const extras = [
        { code: "GRA", name: "Gram Altın", unit: "gr" },
        { code: "CEYREKALTIN", name: "Çeyrek Altın", unit: "adet" },
        { code: "CUMHURIYETALTINI", name: "Cumhuriyet Altını", unit: "adet" },
        { code: "GUMUS", name: "Gram Gümüş", unit: "gr" },
      ];
      for (const ex of extras) {
        const row = j?.[ex.code];
        if (!hasCode(ex.code) && Number(row?.Selling) > 0) {
          assets.unshift({
            code: ex.code,
            name: ex.name,
            unit: ex.unit,
            category: "maden",
            buying: Number(row.Buying || row.Selling),
            selling: Number(row.Selling),
            change_pct: Number(row.Change || 0),
          });
        }
      }
    }
  } catch {}

  return { updated_at: updatedAt, live: assets.length > 0, assets };
}

async function tryCarrierLiveLookup(carrier, trackingNo) {
  const c = String(carrier || "").toLowerCase();
  const url = (CARRIER_URLS[c] || CARRIER_URLS.hepsijet)(trackingNo);
  try {
    if (c === "hepsijet") {
      const r = await fetch(
        `https://api.hepsijet.com/rest/delivery/getDeliveryTracking?deliveryNo=${encodeURIComponent(trackingNo)}`,
        { headers: { "User-Agent": "Mozilla/5.0" } }
      );
      if (r.ok) {
        const txt = await r.text();
        if (txt.includes("DELIVERED") || txt.includes("Teslim")) {
          return { ok: true, status: "Teslim Edildi", detail: "HepsiJet canlı sorgu doğrulandı.", delivered: 1, url };
        }
        if (txt.includes("DISTRIBUTION") || txt.includes("Dağıtım")) {
          return { ok: true, status: "Dağıtımda", detail: "Kurye dağıtımda (HepsiJet).", delivered: 0, url };
        }
        if (txt.includes("TRANSFER") || txt.includes("Transfer")) {
          return { ok: true, status: "Transferde", detail: "Transfer merkezinde (HepsiJet).", delivered: 0, url };
        }
      }
    }
    // Generic lightweight HTML title/keyword probe for open carriers
    const r = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
    });
    if (r.ok) {
      const html = await r.text();
      if (/teslim\s+edildi/i.test(html)) {
        return { ok: true, status: "Teslim Edildi", detail: "Kargo sayfasında teslim bilgisi görüldü.", delivered: 1, url };
      }
      if (/da[gğ][ıi]t[ıi]mda/i.test(html)) {
        return { ok: true, status: "Dağıtımda", detail: "Kargo dağıtım aşamasında.", delivered: 0, url };
      }
      if (/transfer|aktarma/i.test(html)) {
        return { ok: true, status: "Transferde", detail: "Aktarma/transfer aşamasında.", delivered: 0, url };
      }
    }
  } catch {}
  return {
    ok: false,
    status: "",
    detail: "Kargo firması doğrulama kodu/WAF istiyor — tek tıkla canlı takip sayfasını açabilir veya durumu buradan güncelleyebilirsin.",
    delivered: 0,
    url,
  };
}

export async function handleV6Routes(request, env, path, method, user, json) {
  const now = new Date().toISOString();

  // 1. Live Finance (Altın, Gümüş, Döviz, Kripto)
  if (path === "/api/finance/live" && method === "GET") {
    const data = await fetchLiveFinance();
    return json(data);
  }

  // 2. Personal Portfolio
  if (path === "/api/portfolio" && method === "GET") {
    const [res, fin] = await Promise.all([
      env.DB.prepare("SELECT * FROM portfolio_holdings WHERE user_id = ?1 ORDER BY id DESC")
        .bind(user.id)
        .all(),
      fetchLiveFinance(),
    ]);
    const priceMap = new Map(fin.assets.map((a) => [a.code, a]));
    let totalValue = 0;
    let totalCost = 0;
    const items = (res.results || []).map((h) => {
      const live = priceMap.get(h.asset_code);
      const unitPrice = live ? live.selling : Number(h.avg_cost_try || 0);
      const qty = Number(h.quantity || 0);
      const value = qty * unitPrice;
      const cost = qty * Number(h.avg_cost_try || 0);
      totalValue += value;
      totalCost += cost;
      return {
        ...h,
        live_price_try: unitPrice,
        change_pct: live ? live.change_pct : 0,
        value_try: value,
        cost_try: cost,
        pnl_try: cost > 0 ? value - cost : 0,
        pnl_pct: cost > 0 ? ((value - cost) / cost) * 100 : 0,
      };
    });
    return json({
      updated_at: fin.updated_at,
      assets: fin.assets,
      items,
      total_value_try: totalValue,
      total_cost_try: totalCost,
      total_pnl_try: totalCost > 0 ? totalValue - totalCost : 0,
      total_pnl_pct: totalCost > 0 ? ((totalValue - totalCost) / totalCost) * 100 : 0,
    });
  }

  if (path === "/api/portfolio" && method === "POST") {
    const b = await request.json();
    const assetCode = String(b.asset_code || "GRA").trim().toUpperCase().slice(0, 24);
    const assetName = String(b.asset_name || assetCode).trim().slice(0, 60);
    const quantity = Number(b.quantity || 0);
    const avgCost = Number(b.avg_cost_try || 0);
    const note = String(b.note || "").trim().slice(0, 120);
    if (quantity <= 0) return json({ error: "Adet/miktar 0'dan büyük olmalı." }, 400);
    await env.DB.prepare(
      "INSERT INTO portfolio_holdings (user_id, asset_code, asset_name, quantity, avg_cost_try, note, updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7)"
    )
      .bind(user.id, assetCode, assetName, quantity, avgCost, note, now)
      .run();
    return json({ ok: true });
  }

  const portDel = path.match(/^\/api\/portfolio\/(\d+)$/);
  if (portDel && method === "DELETE") {
    await env.DB.prepare("DELETE FROM portfolio_holdings WHERE id = ?1 AND user_id = ?2")
      .bind(Number(portDel[1]), user.id)
      .run();
    return json({ ok: true });
  }

  // 3. Günün / Haftanın Piyasa İddiası
  if (path === "/api/market-predictions" && method === "GET") {
    const today = now.slice(0, 10);
    const res = await env.DB.prepare("SELECT * FROM market_predictions WHERE pred_date = ?1 ORDER BY id DESC")
      .bind(today)
      .all();
    const rows = res.results || [];
    const markets = [
      { code: "GRA", label: "Gram Altın", question: "Yarın kapanışta Gram Altın ne olur?" },
      { code: "GUMUS", label: "Gram Gümüş", question: "Yarın kapanışta Gram Gümüş ne olur?" },
      { code: "USD", label: "Dolar / TL", question: "Dolar kuru yükselişe devam eder mi?" },
      { code: "BTC", label: "Bitcoin", question: "24 saatte Bitcoin yönü ne olur?" },
    ].map((m) => {
      const mRows = rows.filter((r) => r.asset_code === m.code);
      const up = mRows.filter((r) => r.direction === "up").length;
      const down = mRows.filter((r) => r.direction === "down").length;
      const mine = mRows.find((r) => r.user_id === user.id)?.direction || null;
      return {
        ...m,
        up,
        down,
        total: up + down,
        my_vote: mine,
        voters: mRows.slice(0, 8).map((r) => ({ name: r.display_name, dir: r.direction })),
      };
    });
    return json({ date: today, markets });
  }

  if (path === "/api/market-predictions" && method === "POST") {
    const b = await request.json();
    const today = now.slice(0, 10);
    const assetCode = String(b.asset_code || "").toUpperCase();
    const direction = b.direction === "down" ? "down" : "up";
    if (!["GRA", "GUMUS", "USD", "BTC"].includes(assetCode)) {
      return json({ error: "Geçersiz piyasa kodu." }, 400);
    }
    await env.DB.prepare(
      `INSERT INTO market_predictions (pred_date, user_id, display_name, asset_code, direction, created_at)
       VALUES (?1,?2,?3,?4,?5,?6)
       ON CONFLICT(pred_date, user_id, asset_code) DO UPDATE SET direction = excluded.direction, created_at = excluded.created_at`
    )
      .bind(today, user.id, user.display_name, assetCode, direction, now)
      .run();
    return json({ ok: true });
  }

  // 4. Abonelik & Sabit Gider Bekçisi
  if (path === "/api/subscriptions" && method === "GET") {
    const res = await env.DB.prepare("SELECT * FROM subscriptions WHERE user_id = ?1 AND active = 1")
      .bind(user.id)
      .all();
    const items = res.results || [];
    let monthlyTotal = 0;
    const enriched = [];
    for (const s of items) {
      const amt = Number(s.amount_try || 0);
      const monthly = s.billing_cycle === "yearly" ? amt / 12 : s.billing_cycle === "quarterly" ? amt / 3 : amt;
      monthlyTotal += monthly;
      const due = computeNextDue(s);
      if (due.rolled) {
        await env.DB.prepare("UPDATE subscriptions SET renewal_date = ?1 WHERE id = ?2").bind(due.next_due_iso, s.id).run();
      }
      const cycleWarning =
        s.billing_cycle === "monthly" && /3\s*ayl[ıi]k/i.test(String(s.name || ""))
          ? "quarterly"
          : s.billing_cycle === "monthly" && /y[ıi]ll[ıi]k/i.test(String(s.name || ""))
          ? "yearly"
          : null;
      enriched.push({
        ...s,
        renewal_date: due.next_due_iso,
        next_due_iso: due.next_due_iso,
        monthly_try: monthly,
        days_left: due.days_left,
        cycle_warning: cycleWarning,
      });
    }
    enriched.sort((a, b) => a.days_left - b.days_left);
    return json({
      items: enriched,
      monthly_total_try: monthlyTotal,
      yearly_total_try: monthlyTotal * 12,
      upcoming: enriched.filter((x) => x.days_left <= 5),
    });
  }

  const subPatch = path.match(/^\/api\/subscriptions\/(\d+)$/);
  if (subPatch && method === "PATCH") {
    const b = await request.json();
    const sid = Number(subPatch[1]);
    const cycle = b.billing_cycle === "yearly" ? "yearly" : b.billing_cycle === "quarterly" ? "quarterly" : "monthly";
    const ren = String(b.renewal_date || "").trim().slice(0, 10);
    await env.DB.prepare(
      "UPDATE subscriptions SET billing_cycle = ?1, renewal_date = CASE WHEN ?2 != '' THEN ?2 ELSE renewal_date END WHERE id = ?3 AND user_id = ?4"
    )
      .bind(cycle, ren, sid, user.id)
      .run();
    return json({ ok: true });
  }

  if (path === "/api/subscriptions" && method === "POST") {
    const b = await request.json();
    const name = String(b.name || "").trim().slice(0, 60);
    const category = String(b.category || "Dijital").trim().slice(0, 30);
    const amount = Number(b.amount_try || 0);
    const cycle = b.billing_cycle === "yearly" ? "yearly" : b.billing_cycle === "quarterly" ? "quarterly" : "monthly";
    const day = Math.min(31, Math.max(1, Number(b.billing_day || 1)));
    const cardName = String(b.card_name || "").trim().slice(0, 40);
    const note = String(b.note || "").trim().slice(0, 100);
    const renewalDate = String(b.renewal_date || "").trim().slice(0, 10);
    if (!name || amount <= 0) return json({ error: "Abonelik adı ve tutar gerekli." }, 400);
    await env.DB.prepare(
      "INSERT INTO subscriptions (user_id, name, category, amount_try, billing_cycle, billing_day, card_name, note, renewal_date, active, created_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,1,?10)"
    )
      .bind(user.id, name, category, amount, cycle, day, cardName, note, renewalDate, now)
      .run();
    return json({ ok: true });
  }

  const subDel = path.match(/^\/api\/subscriptions\/(\d+)$/);
  if (subDel && method === "DELETE") {
    await env.DB.prepare("DELETE FROM subscriptions WHERE id = ?1 AND user_id = ?2")
      .bind(Number(subDel[1]), user.id)
      .run();
    return json({ ok: true });
  }

  // 5. Kargo Takip Merkezi
  if (path === "/api/cargo" && method === "GET") {
    const res = await env.DB.prepare("SELECT * FROM cargo_trackings WHERE user_id = ?1 ORDER BY delivered ASC, id DESC")
      .bind(user.id)
      .all();
    const items = (res.results || []).map((c) => {
      const fn = CARRIER_URLS[String(c.carrier || "").toLowerCase()] || CARRIER_URLS.hepsijet;
      return { ...c, track_url: fn(c.tracking_no) };
    });
    return json(items);
  }

  if (path === "/api/cargo" && method === "POST") {
    const b = await request.json();
    const carrier = String(b.carrier || "hepsijet").toLowerCase().trim();
    const trackingNo = String(b.tracking_no || "").trim().slice(0, 60);
    const label = String(b.label || "").trim().slice(0, 80);
    if (!trackingNo) return json({ error: "Kargo takip numarası gerekli." }, 400);

    const probe = await tryCarrierLiveLookup(carrier, trackingNo);
    const status = probe.ok && probe.status ? probe.status : "Kargoya Verildi";
    const detail = probe.detail;
    await env.DB.prepare(
      "INSERT INTO cargo_trackings (user_id, carrier, tracking_no, label, last_status, last_detail, delivered, updated_at, created_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?8)"
    )
      .bind(user.id, carrier, trackingNo, label || trackingNo, status, detail, probe.delivered ? 1 : 0, now)
      .run();
    return json({ ok: true, live_checked: probe.ok, status, detail, track_url: probe.url });
  }

  const cargoRef = path.match(/^\/api\/cargo\/(\d+)\/refresh$/);
  if (cargoRef && method === "POST") {
    const row = await env.DB.prepare("SELECT * FROM cargo_trackings WHERE id = ?1 AND user_id = ?2")
      .bind(Number(cargoRef[1]), user.id)
      .first();
    if (!row) return json({ error: "Kargo bulunamadı." }, 404);
    const probe = await tryCarrierLiveLookup(row.carrier, row.tracking_no);
    const nextStatus = probe.ok && probe.status ? probe.status : row.last_status;
    let detail = probe.detail;
    if (!probe.ok) {
      // Brave eklentisine arka planda kargo sorgu işi bırak
      try {
        await env.DB.prepare(
          "INSERT INTO scrape_jobs (kind, target, payload_json, status, created_at, updated_at) VALUES ('cargo_track','brave',?1,'pending',?2,?2)"
        )
          .bind(JSON.stringify({ cargo_id: row.id, carrier: row.carrier, tracking_no: row.tracking_no, url: probe.url }), now)
          .run();
        detail = "Brave arka plan kargo sorgu kuyruğuna alındı (~25 sn içinde güncellenir) veya tek tıkla takip sayfasını açabilirsin.";
      } catch {}
    }
    await env.DB.prepare(
      "UPDATE cargo_trackings SET last_status = ?1, last_detail = ?2, delivered = ?3, updated_at = ?4 WHERE id = ?5"
    )
      .bind(nextStatus, detail, probe.delivered ? 1 : row.delivered, now, row.id)
      .run();
    return json({ ok: true, live_checked: probe.ok, status: nextStatus, detail, track_url: probe.url });
  }

  const cargoStat = path.match(/^\/api\/cargo\/(\d+)\/status$/);
  if (cargoStat && method === "POST") {
    const b = await request.json();
    const status = String(b.status || "Dağıtımda").slice(0, 40);
    const delivered = status === "Teslim Edildi" ? 1 : 0;
    await env.DB.prepare(
      "UPDATE cargo_trackings SET last_status = ?1, delivered = ?2, updated_at = ?3 WHERE id = ?4 AND user_id = ?5"
    )
      .bind(status, delivered, now, Number(cargoStat[1]), user.id)
      .run();
    return json({ ok: true });
  }

  const cargoDel = path.match(/^\/api\/cargo\/(\d+)$/);
  if (cargoDel && method === "DELETE") {
    await env.DB.prepare("DELETE FROM cargo_trackings WHERE id = ?1 AND user_id = ?2")
      .bind(Number(cargoDel[1]), user.id)
      .run();
    return json({ ok: true });
  }

  // 6. Profil Avatar + Grup Durum Duvarı (qa_bot test hesabı gizli)
  if (path === "/api/profile/wall" && method === "GET") {
    const res = await env.DB.prepare(
      "SELECT id, username, display_name, role, avatar_data, status_text, status_updated_at FROM users WHERE username != 'qa_bot' ORDER BY id ASC"
    ).all();
    return json(res.results || []);
  }

  if (path === "/api/profile/update" && method === "POST") {
    const b = await request.json();
    if (typeof b.avatar_data === "string") {
      const av = b.avatar_data.slice(0, 140000); // ~100KB compressed avatar max
      await env.DB.prepare("UPDATE users SET avatar_data = ?1 WHERE id = ?2").bind(av, user.id).run();
    }
    if (typeof b.status_text === "string") {
      const st = b.status_text.trim().slice(0, 80);
      await env.DB.prepare("UPDATE users SET status_text = ?1, status_updated_at = ?2 WHERE id = ?3")
        .bind(st, now, user.id)
        .run();
    }
    if (typeof b.display_name === "string" && b.display_name.trim().length >= 2) {
      await env.DB.prepare("UPDATE users SET display_name = ?1 WHERE id = ?2")
        .bind(b.display_name.trim().slice(0, 32), user.id)
        .run();
    }
    return json({ ok: true });
  }

  // 7. Aylık "En İyi Av" Yarışması — Grup Fırsatına 🔥 Oyla
  const dealVoteM = path.match(/^\/api\/group\/deals\/(\d+)\/vote$/);
  if (dealVoteM && method === "POST") {
    const dealId = Number(dealVoteM[1]);
    const ex = await env.DB.prepare("SELECT 1 FROM group_deal_votes WHERE deal_id = ?1 AND user_id = ?2")
      .bind(dealId, user.id)
      .first();
    if (ex) {
      await env.DB.prepare("DELETE FROM group_deal_votes WHERE deal_id = ?1 AND user_id = ?2")
        .bind(dealId, user.id)
        .run();
      return json({ ok: true, voted: false });
    }
    await env.DB.prepare("INSERT INTO group_deal_votes (deal_id, user_id, created_at) VALUES (?1,?2,?3)")
      .bind(dealId, user.id, now)
      .run();
    return json({ ok: true, voted: true });
  }

  // 8. Kişiye Özel ntfy Push Bildirim (UTF-8 JSON API — iOS/Android tam uyumlu)
  if (path === "/api/ntfy/me" && method === "GET") {
    const row = await env.DB.prepare("SELECT ntfy_topic, username FROM users WHERE id = ?1").bind(user.id).first();
    let topic = String(row?.ntfy_topic || "").trim();
    if (!topic) {
      const slug = String(row?.username || "uye").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12) || "uye";
      const bytes = new Uint8Array(12);
      crypto.getRandomValues(bytes);
      const rand = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("").slice(0, 18);
      topic = `hayye-${slug}-${rand}`;
      await env.DB.prepare("UPDATE users SET ntfy_topic = ?1 WHERE id = ?2").bind(topic, user.id).run();
    }
    return json({
      topic,
      subscribe_url: `https://ntfy.sh/${topic}`,
      app_deep_link: `ntfy://ntfy.sh/${topic}`,
    });
  }

  if (path === "/api/ntfy/me" && method === "POST") {
    const b = await request.json();
    const raw = String(b.topic || "").trim().replace(/^https?:\/\/ntfy\.sh\//i, "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
    if (raw.length < 4) return json({ error: "Konu adı en az 4 karakter olmalı." }, 400);
    await env.DB.prepare("UPDATE users SET ntfy_topic = ?1 WHERE id = ?2").bind(raw, user.id).run();
    return json({ ok: true, topic: raw, subscribe_url: `https://ntfy.sh/${raw}`, app_deep_link: `ntfy://ntfy.sh/${raw}` });
  }

  if (path === "/api/ntfy/test" && method === "POST") {
    const row = await env.DB.prepare("SELECT ntfy_topic, display_name FROM users WHERE id = ?1").bind(user.id).first();
    const topic = String(row?.ntfy_topic || "").trim();
    if (!topic) return json({ error: "Önce ntfy konusunu oluştur." }, 400);
    try {
      const r = await fetch("https://ntfy.sh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic,
          title: "Hayye Market Bildirim Testi",
          message: `Merhaba ${row?.display_name || "Dost"}! Telefon bildirimlerin başarıyla çalışıyor. Fiyat düşüşleri ve abonelik uyarıları anında buraya gelecek.`,
          priority: 4,
          tags: ["bell", "tada"],
          click: "https://hayyemarket.com",
        }),
      });
      if (!r.ok) {
        const txt = await r.text().catch(() => "");
        return json({ ok: false, error: `ntfy.sh hata döndürdü (HTTP ${r.status}): ${txt.slice(0, 120)}` }, 502);
      }
      return json({ ok: true, topic, message: `Test bildirimi ntfy.sh/${topic} kanalına gönderildi!` });
    } catch (e) {
      return json({ ok: false, error: `ntfy.sh bağlantı hatası: ${String(e)}` }, 502);
    }
  }

  // 9. Grup Kupon & Banka Kampanya Panosu (Bonus, World, Maximum, Paraf, Bankkart vb.)
  if (path === "/api/coupons" && method === "GET") {
    const today = now.slice(0, 10);
    const res = await env.DB.prepare(
      "SELECT * FROM group_coupons WHERE expires_at = '' OR expires_at >= ?1 ORDER BY id DESC LIMIT 60"
    )
      .bind(today)
      .all();
    return json(res.results || []);
  }

  if (path === "/api/coupons" && method === "POST") {
    const b = await request.json();
    const title = String(b.title || "").trim().slice(0, 100);
    if (title.length < 3) return json({ error: "Kampanya/kupon başlığı gerekli." }, 400);
    await env.DB.prepare(
      "INSERT INTO group_coupons (user_id, author_name, title, code, bank_or_site, discount_text, expires_at, url, created_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9)"
    )
      .bind(
        user.id,
        user.display_name,
        title,
        String(b.code || "").trim().toUpperCase().slice(0, 40),
        String(b.bank_or_site || "Genel").trim().slice(0, 40),
        String(b.discount_text || "").trim().slice(0, 60),
        String(b.expires_at || "").trim().slice(0, 10),
        String(b.url || "").trim().slice(0, 300),
        now
      )
      .run();
    return json({ ok: true });
  }

  const cpnDel = path.match(/^\/api\/coupons\/(\d+)$/);
  if (cpnDel && method === "DELETE") {
    await env.DB.prepare("DELETE FROM group_coupons WHERE id = ?1 AND (user_id = ?2 OR ?3 = 'admin')")
      .bind(Number(cpnDel[1]), user.id, user.role)
      .run();
    return json({ ok: true });
  }

  // 10. Sahne — Bulut Etkinlik Tarama (Bubilet & Biletinial JSON-LD) + Mobilden Etkinlik Ekleme
  if (path === "/api/events/refresh" && method === "POST") {
    let city = "istanbul";
    try {
      const b = await request.json();
      if (b?.city) city = normalizeCitySlug(b.city);
    } catch {}
    const added = await scrapeCloudEvents(env.DB, city);
    return json({ ok: true, added, message: `${added} canlı etkinlik (${city}) güncellendi!` });
  }

  if (path === "/api/events" && method === "POST") {
    const b = await request.json();
    let title = String(b.title || "").trim().slice(0, 140);
    const url = String(b.url || "").trim().slice(0, 400);
    let imageUrl = String(b.image_url || "").trim();
    let priceLabel = String(b.price_label || "").trim().slice(0, 40);
    const venue = String(b.venue || "").trim().slice(0, 100) || "Belirtilmedi";
    const dateLabel = String(b.date_label || "").trim().slice(0, 60) || "Yakında";
    const city = String(b.city || "İstanbul").trim().slice(0, 40);
    const category = ["konser", "tiyatro", "standup"].includes(b.category) ? b.category : "konser";

    // If URL provided without title/image, try quick OG/JSON-LD fetch
    if (url.startsWith("http") && (!title || !imageUrl)) {
      try {
        const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" } });
        if (r.ok) {
          const html = await r.text();
          if (!title) {
            const tm = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) || html.match(/<title[^>]*>([^<]+)<\/title>/i);
            if (tm) title = tm[1].replace(/\s+/g, " ").trim().slice(0, 140);
          }
          if (!imageUrl) {
            const im = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i);
            if (im) imageUrl = im[1];
          }
        }
      } catch {}
    }

    if (!title) return json({ error: "Etkinlik adı veya geçerli link gerekli." }, 400);
    const evId = `usr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    await env.DB.prepare(
      `INSERT OR REPLACE INTO webview_events (id, title, category, city, venue, date_label, price_label, image_url, url, source, updated_at)
       VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11)`
    )
      .bind(evId, title, category, city, venue, dateLabel, priceLabel || "Bilet", imageUrl, url, `${user.display_name} Ekledi`, now)
      .run();

    // Auto-vote "go" for the creator (shared with partner if admin/partner)
    const voteWs = user.role === "partner" && user.partner_workspace_id ? Number(user.partner_workspace_id) : user.id;
    const col = user.role === "partner" ? "vote_ilayda" : "vote_metehan";
    await env.DB.prepare(
      `INSERT OR IGNORE INTO user_event_votes (workspace_id, event_id, vote_metehan, vote_ilayda, vote_self, ticket_bought) VALUES (?1,?2,'','','',0)`
    ).bind(voteWs, evId).run();
    await env.DB.prepare(`UPDATE user_event_votes SET ${col} = 'go' WHERE workspace_id = ?1 AND event_id = ?2`).bind(voteWs, evId).run();

    // Partner eklediyse yöneticiye anında ntfy bildirimi gönder
    if (user.role === "partner" && user.partner_workspace_id) {
      await sendUserNtfy(env.DB, Number(user.partner_workspace_id), "🎟️ Yeni Etkinlik Önerisi", `${user.display_name} Sahne'ye ekledi: ${title}`);
    }

    return json({ ok: true, id: evId, title });
  }

  // 11. Kıyafet Beden Stoğu Alarmı (watch_size) — sahiplik kontrolüyle
  const watchSizeM = path.match(/^\/api\/products\/(\d+)\/watch-size$/);
  if (watchSizeM && method === "POST") {
    const pid = Number(watchSizeM[1]);
    const pRow = await env.DB.prepare("SELECT workspace_id FROM products WHERE id = ?1").bind(pid).first();
    if (!pRow) return json({ error: "Ürün bulunamadı." }, 404);
    const allowedWs = [Number(user.id)];
    if (user.role === "admin") {
      const partners = (await env.DB.prepare("SELECT id FROM users WHERE partner_workspace_id = ?1").bind(user.id).all()).results || [];
      for (const pr of partners) allowedWs.push(Number(pr.id));
    }
    if (!allowedWs.includes(Number(pRow.workspace_id || 0))) {
      return json({ error: "Bu üründe beden alarmı kurma yetkin yok." }, 403);
    }
    const b = await request.json();
    const sz = String(b.size || "").trim().toUpperCase().slice(0, 16);
    await env.DB.prepare("UPDATE products SET watch_size = ?1 WHERE id = ?2").bind(sz, pid).run();
    return json({ ok: true, watch_size: sz });
  }

  // 12. Kişisel Bildirim Tercihleri & Sessiz Saatler (00:00–08:00 TR) + Kategori İstatistikleri
  if (path === "/api/ntfy/prefs" && method === "GET") {
    const row = await env.DB.prepare("SELECT ntfy_prefs_json FROM users WHERE id = ?1").bind(user.id).first();
    let prefs = { price_drop: true, subscriptions: true, watch_size: true, partner_events: true, quiet_hours: true };
    try { prefs = { ...prefs, ...JSON.parse(row?.ntfy_prefs_json || "{}") }; } catch {}
    const weekAgo = new Date(Date.now() - 7 * 86400_000).toISOString();
    const logRows = (
      await env.DB.prepare(
        `SELECT category, MAX(sent_at) as last_sent,
                SUM(CASE WHEN sent_at >= ?2 THEN 1 ELSE 0 END) as week_count
         FROM notification_logs WHERE user_id = ?1 GROUP BY category`
      )
        .bind(user.id, weekAgo)
        .all()
        .catch(() => ({ results: [] }))
    ).results || [];
    const stats = {};
    for (const r of logRows) {
      stats[r.category] = { last_sent: r.last_sent || "", week_count: Number(r.week_count || 0) };
    }
    return json({ ...prefs, stats });
  }
  if (path === "/api/ntfy/prefs" && method === "POST") {
    const b = await request.json();
    const clean = {
      price_drop: Boolean(b.price_drop ?? true),
      subscriptions: Boolean(b.subscriptions ?? true),
      watch_size: Boolean(b.watch_size ?? true),
      partner_events: Boolean(b.partner_events ?? true),
      quiet_hours: Boolean(b.quiet_hours ?? true),
    };
    await env.DB.prepare("UPDATE users SET ntfy_prefs_json = ?1 WHERE id = ?2").bind(JSON.stringify(clean), user.id).run();
    return json({ ok: true, prefs: clean });
  }

  // 13. Anahtarsız Fotoğraftan Ürün Tanıma (Cloudflare Workers AI Vision öncelikli, opsiyonel Gemini 2.5 Flash)
  if (path === "/api/vision/identify" && method === "POST") {
    const b = await request.json();
    const apiKey = String(b.gemini_key || env.GEMINI_API_KEY || "").trim();
    const imageB64 = String(b.image_base64 || "").replace(/^data:image\/[a-z+]+;base64,/i, "");
    if (!imageB64) return json({ error: "Görsel verisi boş." }, 400);

    // 1. Önce yerleşik Cloudflare Workers AI Vision (hiç API key gerekmez, günlük 150 çağrı bütçeli!)
    if (!apiKey && env.AI) {
      try {
        const bin = atob(imageB64);
        const bytes = new Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const aiRes = await runAI(
          env,
          "@cf/meta/llama-3.2-11b-vision-instruct",
          {
            image: bytes,
            prompt:
              "Bu görseldeki ana ürünü (marka, model, renk, kategori) Türkiye e-ticaret aramasında en iyi sonuç verecek şekilde kısa tek satır Türkçe/İngilizce yaz. Sadece ürün adını döndür.",
            max_tokens: 80,
          },
          { estNeurons: 650 }
        );
        const txt = String(aiRes?.response || aiRes?.description || "").replace(/\s+/g, " ").trim();
        if (txt && txt.length >= 3) {
          return json({ ok: true, query: txt.slice(0, 100), engine: "workers_ai" });
        }
      } catch {}
    }

    if (!apiKey) {
      return json({ error: "Workers AI Vision yanıt veremedi (günlük bütçe dolmuş olabilir veya görsel çok büyük)." }, 502);
    }
    if (!(await consumeGeminiBudget(env.DB, 20))) {
      return json({ error: "Günlük Gemini görsel analiz sınırına (20/gün) ulaşıldı." }, 429);
    }
    try {
      const gr = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{
              parts: [
                { text: "Bu görseldeki ana ürünü (marka, model, renk, kategori) Türkiye'de e-ticaret aramasında en iyi sonuç verecek şekilde kısa tek satır olarak yaz. Sadece ürün arama adını döndür, ekstra açıklama yazma." },
                { inline_data: { mime_type: "image/jpeg", data: imageB64 } },
              ],
            }],
          }),
        }
      );
      const gj = await gr.json();
      const text = String(gj?.candidates?.[0]?.content?.parts?.[0]?.text || "").replace(/\s+/g, " ").trim();
      if (!text) return json({ error: gj?.error?.message || "Ürün tanınamadı." }, 502);
      return json({ ok: true, query: text.slice(0, 100), engine: "gemini" });
    } catch (e) {
      return json({ error: String(e) }, 502);
    }
  }

  // 13b. Barkod (EAN-13 / UPC) Ürün Adı Çözümleyici (Kozmetik / Gıda / Elektronik)
  if (path === "/api/barcode/lookup" && method === "POST") {
    const b = await request.json();
    const code = String(b.code || "").replace(/[^0-9]/g, "").slice(0, 20);
    if (code.length < 8) return json({ error: "Geçerli bir barkod numarası girin (en az 8 rakam)." }, 400);
    // 1. OpenBeautyFacts (kozmetik) + OpenFoodFacts + OpenProductsFacts
    for (const host of ["world.openbeautyfacts.org", "world.openproductsfacts.org", "world.openfoodfacts.org"]) {
      try {
        const r = await fetch(`https://${host}/api/v2/product/${code}.json`, {
          headers: { "User-Agent": "HayyeMarket/10.1" },
        });
        if (r.ok) {
          const j = await r.json();
          const p = j?.product;
          const name = String(p?.product_name_tr || p?.product_name || "").trim();
          const brand = String(p?.brands || "").split(",")[0].trim();
          if (name.length >= 3) {
            const full = brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ${name}` : name;
            return json({ ok: true, code, query: full.slice(0, 100), source: host });
          }
        }
      } catch {}
    }
    // 2. Yedek: DuckDuckGo barkod başlık araması
    try {
      const r = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(code)}`, {
        headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
      });
      if (r.ok) {
        const html = await r.text();
        const m = html.match(/class="result__a"[^>]*>([\s\S]*?)<\/a>/i);
        if (m) {
          const title = m[1].replace(/<[^>]+>/g, "").replace(/\s*[-|–]\s*(?:Trendyol|Hepsiburada|Amazon|Gratis|Watsons).*$/i, "").replace(/\s+/g, " ").trim();
          if (title.length >= 5) return json({ ok: true, code, query: title.slice(0, 100), source: "web" });
        }
      }
    } catch {}
    return json({ ok: false, code, error: "Barkod kayıtlı veritabanlarında bulunamadı; fotoğrafı AI ile taratabilirsin." });
  }

  // 14. Mağaza Sağlık Paneli (sadece admin — hangi mağaza/katman ne kadar sağlıklı taranıyor)
  if (path === "/api/store-health" && method === "GET") {
    if (user.role !== "admin") return json({ error: "admin_only" }, 403);
    const rows = (await env.DB.prepare(
      "SELECT primary_url, last_scrape_status, last_scrape_source, last_scrape_at FROM products WHERE primary_url LIKE 'http%'"
    ).all()).results || [];
    const byHost = new Map();
    for (const r of rows) {
      let host = "Diğer";
      try { host = new URL(r.primary_url).hostname.replace(/^www\./, ""); } catch {}
      const cur = byHost.get(host) || { host, total: 0, ok: 0, waiting: 0, last_at: "", last_source: "" };
      cur.total++;
      if (!r.last_scrape_status || r.last_scrape_status === "ok") cur.ok++;
      else cur.waiting++;
      if (r.last_scrape_at && r.last_scrape_at > cur.last_at) {
        cur.last_at = r.last_scrape_at;
        cur.last_source = r.last_scrape_source || "";
      }
      byHost.set(host, cur);
    }
    const list = Array.from(byHost.values()).map((x) => ({
      ...x,
      health_pct: x.total > 0 ? Math.round((x.ok / x.total) * 100) : 100,
    })).sort((a, b) => b.total - a.total);
    return json(list);
  }

  // 15. v8.0-a — Arzu Termometresi (1-5) & Üstü Çizili Fiyat (10 Gün Kuralı) Güncelleme
  const desireMatch = path.match(/^\/api\/products\/(\d+)\/desire$/);
  if (desireMatch && (method === "PATCH" || method === "POST")) {
    const pid = Number(desireMatch[1]);
    const prod = await env.DB.prepare("SELECT id, workspace_id FROM products WHERE id = ?1").bind(pid).first();
    if (!prod) return json({ error: "Ürün bulunamadı." }, 404);
    if (Number(prod.workspace_id || 1) !== user.id && user.role !== "admin") {
      return json({ error: "Bu ürünü düzenleme yetkin yok." }, 403);
    }
    const b = await request.json();
    if (b.desire_score !== undefined) {
      const score = Math.max(1, Math.min(5, Math.round(Number(b.desire_score) || 3)));
      await env.DB.prepare("UPDATE products SET desire_score = ?1, updated_at = ?2 WHERE id = ?3")
        .bind(score, now, pid)
        .run();
    }
    if (b.list_price_try !== undefined) {
      const lp = b.list_price_try === null || b.list_price_try === "" ? null : Number(b.list_price_try);
      await env.DB.prepare("UPDATE products SET list_price_try = ?1, updated_at = ?2 WHERE id = ?3")
        .bind(lp && lp > 0 ? lp : null, now, pid)
        .run();
    }
    return json({ ok: true });
  }

  // 16. v8.0-a — Sessiz Sürpriz Radarı (Özel Günler + Partner İstek Listesi Dip Önerileri)
  if (path === "/api/surprise-radar" && method === "GET") {
    const rawDates = (
      await env.DB.prepare("SELECT * FROM special_dates WHERE user_id = ?1 ORDER BY id ASC")
        .bind(user.id)
        .all()
    ).results || [];

    const today = new Date();
    const todayUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
    const dates = rawDates
      .map((d) => {
        const [mm, dd] = String(d.date_mmdd || "01-01").split("-").map((x) => parseInt(x, 10) || 1);
        let target = Date.UTC(today.getUTCFullYear(), mm - 1, dd);
        if (target < todayUtc) target = Date.UTC(today.getUTCFullYear() + 1, mm - 1, dd);
        const daysLeft = Math.round((target - todayUtc) / 86400000);
        return {
          id: d.id,
          title: d.title,
          date_mmdd: d.date_mmdd,
          notify_days_before: Number(d.notify_days_before || 14),
          note: d.note || "",
          days_left: daysLeft,
          is_soon: daysLeft <= Number(d.notify_days_before || 14),
        };
      })
      .sort((a, b) => a.days_left - b.days_left);

    let partnerPicks = [];
    if (user.role === "admin") {
      const partners = (
        await env.DB.prepare("SELECT id, display_name FROM users WHERE partner_workspace_id = ?1")
          .bind(user.id)
          .all()
      ).results || [];
      if (partners.length) {
        const pIds = partners.map((x) => Number(x.id));
        const ph = pIds.map((_, i) => `?${i + 1}`).join(",");
        const prods = (
          await env.DB.prepare(
            `SELECT id, workspace_id, title, image_url, primary_url, wish_tag, personal_note, desire_score, purchased_at
             FROM products WHERE workspace_id IN (${ph}) AND purchased_at IS NULL ORDER BY id DESC`
          )
            .bind(...pIds)
            .all()
        ).results || [];
        const oRes = (
          await env.DB.prepare("SELECT product_id, MIN(price_try) as best FROM offers WHERE price_try > 0 GROUP BY product_id").all()
        ).results || [];
        const hRes = (
          await env.DB.prepare("SELECT product_id, MIN(price_try) as min_p, AVG(price_try) as avg_p FROM price_history WHERE price_try > 0 GROUP BY product_id").all()
        ).results || [];
        const bestMap = new Map(oRes.map((o) => [o.product_id, Number(o.best)]));
        const histMap = new Map(hRes.map((h) => [h.product_id, { min: Number(h.min_p), avg: Number(h.avg_p) }]));
        const pNameMap = new Map(partners.map((x) => [Number(x.id), x.display_name || "Partner"]));

        partnerPicks = prods
          .map((p) => {
            const best = bestMap.get(p.id) || 0;
            const h = histMap.get(p.id);
            const isDip = Boolean(best > 0 && h && h.avg > 0 && best <= h.avg * 0.94);
            const desire = Math.max(1, Math.min(5, Number(p.desire_score ?? 3)));
            let priority = desire * 15;
            const reasons = [];
            if (p.wish_tag === "must") { priority += 30; reasons.push("🔥 Çok İstiyor"); }
            if (p.wish_tag === "gift") { priority += 35; reasons.push("🎁 Hediye Fikri"); }
            if (isDip) { priority += 25; reasons.push("📉 Dip Fiyatta"); }
            if (desire >= 4) reasons.push(`🌡️ Arzu ${desire}/5`);
            if (!reasons.length) reasons.push("İstek listesinde");
            return {
              id: p.id,
              owner_name: pNameMap.get(Number(p.workspace_id)) || "Partner",
              title: p.title,
              image_url: p.image_url || "",
              primary_url: p.primary_url || "",
              best_new_try: best,
              desire_score: desire,
              wish_tag: p.wish_tag || "",
              is_dip: isDip,
              priority,
              reasons,
            };
          })
          .sort((a, b) => b.priority - a.priority)
          .slice(0, 8);
      }
    }

    return json({ ok: true, is_admin: user.role === "admin", dates, partner_picks: partnerPicks });
  }

  if (path === "/api/surprise-radar/dates" && method === "POST") {
    const b = await request.json();
    const title = String(b.title || "").trim().slice(0, 80);
    const dateMmdd = String(b.date_mmdd || "").trim();
    const notifyDays = Math.max(1, Math.min(90, Number(b.notify_days_before || 14)));
    const note = String(b.note || "").trim().slice(0, 140);
    if (!title || !/^\d{2}-\d{2}$/.test(dateMmdd)) {
      return json({ error: "Başlık ve AA-GG formatında tarih gerekli (ör. 05-22)." }, 400);
    }
    await env.DB.prepare(
      "INSERT INTO special_dates (user_id, title, date_mmdd, notify_days_before, note, created_at) VALUES (?1,?2,?3,?4,?5,?6)"
    )
      .bind(user.id, title, dateMmdd, notifyDays, note, now)
      .run();
    return json({ ok: true });
  }

  const sdDel = path.match(/^\/api\/surprise-radar\/dates\/(\d+)$/);
  if (sdDel && method === "DELETE") {
    await env.DB.prepare("DELETE FROM special_dates WHERE id = ?1 AND user_id = ?2")
      .bind(Number(sdDel[1]), user.id)
      .run();
    return json({ ok: true });
  }

  return null;
}

export async function sendUserNtfy(db, userId, title, message, tags = ["bell"], category = "price_drop", env = null, opts = {}) {
  try {
    const row = await db.prepare("SELECT ntfy_topic, ntfy_prefs_json FROM users WHERE id = ?1").bind(userId).first();
    const topic = String(row?.ntfy_topic || "").trim();
    let prefs = {
      price_drop: true,
      subscriptions: true,
      watch_size: true,
      partner_events: true,
      quiet_hours: true,
      target_hit: true,
      low_stock: true,
      size_back: true,
      morning_brief: true,
      rate_alert: true,
    };
    try { prefs = { ...prefs, ...JSON.parse(row?.ntfy_prefs_json || "{}") }; } catch {}
    const effCat = category === "size_back" && prefs.size_back === undefined ? "watch_size" : category;
    if (effCat && prefs[effCat] === false) return false;

    const cleanTitle = String(title || "Hayye Market").slice(0, 120);
    const cleanMsg = String(message || "").slice(0, 350);
    const nowIso = new Date().toISOString();
    const productId = opts?.productId ? Number(opts.productId) : null;
    const clickUrl = String(opts?.url || (productId ? `https://hayyemarket.com/?p=${productId}` : "https://hayyemarket.com"));

    // Sessiz saatler (TR UTC+3: 00:00 - 07:59) -> silme, pending_notifications kuyruğuna yaz + merkeze kaydet!
    if (prefs.quiet_hours) {
      const trHour = (new Date().getUTCHours() + 3) % 24;
      if (trHour >= 0 && trHour < 8) {
        await db
          .prepare(
            "INSERT INTO pending_notifications (user_id, category, title, message, url, created_at) VALUES (?1,?2,?3,?4,?5,?6)"
          )
          .bind(userId, category || "price_drop", cleanTitle, cleanMsg, clickUrl, nowIso)
          .run()
          .catch(() => {});
        await db
          .prepare(
            "INSERT INTO notification_logs (user_id, category, channel, sent_at, title, body, url, product_id) VALUES (?1,?2,'queued',?3,?4,?5,?6,?7)"
          )
          .bind(userId, category || "price_drop", nowIso, cleanTitle, cleanMsg, clickUrl, productId)
          .run()
          .catch(() => {});
        return true;
      }
    }

    let ok = false;
    const channels = [];
    if (topic) {
      const r = await fetch("https://ntfy.sh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic,
          title: cleanTitle,
          message: cleanMsg,
          priority: 4,
          tags,
          click: clickUrl,
        }),
      });
      if (r.ok) {
        ok = true;
        channels.push("ntfy");
      }
    }

    // Gerçek VAPID Web Push (iPhone PWA / Tarayıcı)
    if (env) {
      const pushCount = await sendWebPushToUser(env, userId, cleanTitle, cleanMsg, clickUrl);
      if (pushCount > 0) {
        ok = true;
        channels.push("webpush");
      }
    }

    // Z3: Uygulama içi Bildirim Merkezi için tek temiz kayıt (title + body + url + product_id)
    await db
      .prepare(
        "INSERT INTO notification_logs (user_id, category, channel, sent_at, title, body, url, product_id) VALUES (?1,?2,?3,?4,?5,?6,?7,?8)"
      )
      .bind(userId, category || "price_drop", channels.join("+") || "inapp", nowIso, cleanTitle, cleanMsg, clickUrl, productId)
      .run()
      .catch(() => {});

    return ok || channels.length > 0;
  } catch {
    return false;
  }
}

export async function flushPendingNotifications(db, env = null) {
  const trHour = (new Date().getUTCHours() + 3) % 24;
  if (trHour < 8) return 0;
  const rows = (
    await db.prepare("SELECT * FROM pending_notifications ORDER BY id ASC LIMIT 40").all().catch(() => ({ results: [] }))
  ).results || [];
  let sent = 0;
  for (const r of rows) {
    await db.prepare("DELETE FROM pending_notifications WHERE id = ?1").bind(r.id).run().catch(() => {});
    const ok = await sendUserNtfy(db, r.user_id, r.title, r.message, ["bell"], r.category, env, { url: r.url || undefined });
    if (ok) sent++;
  }
  return sent;
}

export async function runDailySubscriptionNtfy(db, env = null) {
  const now = new Date();
  // Sadece TR saati ~12:00 civarı (UTC 09:00-09:29) günde 1 kez çalıştır
  if (now.getUTCHours() !== 9 || now.getUTCMinutes() >= 30) return 0;
  const subs = (
    await db.prepare("SELECT * FROM subscriptions WHERE active = 1").all()
  ).results || [];
  let sent = 0;
  for (const s of subs) {
    const due = computeNextDue(s, now);
    if (due.days_left !== 1) continue;
    const ok = await sendUserNtfy(
      db,
      s.user_id,
      "📦 Yarın Abonelik Ödemen Var",
      `${s.name} yarın (${due.next_due_iso}) yenileniyor (${Math.round(Number(s.amount_try || 0))} ₺).`,
      ["credit_card", "calendar"],
      "subscriptions",
      env
    );
    if (ok) sent++;
  }
  return sent;
}

export function normalizeCitySlug(city) {
  return String(city || "istanbul")
    .toLowerCase()
    .replace(/İ/g, "i")
    .replace(/ı/g, "i")
    .replace(/ş/g, "s")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z]/g, "") || "istanbul";
}

function detectEventCategory(text, fallback = "konser") {
  const s = String(text || "").toLowerCase();
  if (/stand[\s-]?up|komedi|talk show|güldür|doğu demirkol|cem yılmaz|tolga çevik|mesut süre/.test(s)) return "standup";
  if (/tiyatro|oyun|sahne|müzikal|bale|opera|devlet tiyatro/.test(s)) return "tiyatro";
  return fallback;
}

export async function scrapeCloudEvents(db, citySlug = "istanbul") {
  const slug = normalizeCitySlug(citySlug);
  const cityLabel = slug.charAt(0).toUpperCase() + slug.slice(1);
  const targets = [
    { url: `https://www.bubilet.com.tr/${slug}`, source: "Bubilet", fallbackCat: "konser" },
    { url: `https://biletinial.com/tr-tr/muzik/${slug}`, source: "Biletinial", fallbackCat: "konser" },
    { url: `https://biletinial.com/tr-tr/tiyatro/${slug}`, source: "Biletinial", fallbackCat: "tiyatro" },
  ];
  const now = new Date().toISOString();
  let count = 0;

  for (const t of targets) {
    try {
      const r = await fetch(t.url, {
        headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
      });
      if (!r.ok) continue;
      const html = await r.text();
      const blocks = html.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
      for (const blk of blocks) {
        const inner = blk.replace(/<script[^>]*>/i, "").replace(/<\/script>/i, "").trim();
        try {
          const parsed = JSON.parse(inner);
          const list = [];
          const walk = (node) => {
            if (!node) return;
            if (Array.isArray(node)) { node.forEach(walk); return; }
            if (typeof node === "object") {
              const tp = String(node["@type"] || "");
              if (/Event/i.test(tp) && node.name) list.push(node);
              if (Array.isArray(node.itemListElement)) node.itemListElement.forEach((el) => walk(el.item || el));
              if (Array.isArray(node["@graph"])) node["@graph"].forEach(walk);
            }
          };
          walk(parsed);

          for (const ev of list.slice(0, 35)) {
            const name = String(ev.name || "").replace(/\s+/g, " ").trim();
            if (name.length < 3) continue;
            const evUrl = String(ev.url || t.url);
            const pickImg = (v) => {
              if (!v) return "";
              if (typeof v === "string") {
                const s = v.trim();
                return s.startsWith("//") ? `https:${s}` : s.startsWith("http") ? s : "";
              }
              if (Array.isArray(v)) {
                for (const x of v) { const u = pickImg(x); if (u) return u; }
                return "";
              }
              if (typeof v === "object") return pickImg(v.contentUrl) || pickImg(v.url) || pickImg(v.src) || pickImg(v.image) || "";
              return "";
            };
            const img = pickImg(ev.image);
            const venue = String(ev.location?.name || ev.location?.address?.addressLocality || cityLabel).replace(/&quot;/g, '"').replace(/&amp;/g, "&").slice(0, 90);
            const formatIst = (raw) => {
              const s = String(raw || "").trim();
              if (!s) return "";
              if (/Z$|\+00:?00$/i.test(s)) {
                const ms = Date.parse(s);
                if (Number.isFinite(ms)) return new Date(ms + 3 * 3600_000).toISOString().slice(0, 16).replace("T", " ");
              }
              return s.slice(0, 16).replace("T", " ");
            };
            const startRaw = formatIst(ev.startDate);
            const cleanName = String(name).replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&#39;/g, "'").trim();
            const offers = Array.isArray(ev.offers) ? ev.offers[0] : ev.offers;
            const pNum = Number(offers?.price || offers?.lowPrice || 0);
            const priceLabel = pNum > 0 ? `${Math.round(pNum)} ₺` : "Bilet Al";
            const cat = detectEventCategory(`${cleanName} ${ev.description || ""}`, t.fallbackCat);
            const id = `cld-${t.source.toLowerCase()}-${slug}-${cleanName.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 28)}`;

            await db.prepare(
              `INSERT OR REPLACE INTO webview_events (id, title, category, city, venue, date_label, price_label, image_url, url, source, updated_at)
               VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11)`
            )
              .bind(id, cleanName.slice(0, 140), cat, cityLabel, venue, startRaw || "Yakında", priceLabel, img, evUrl, t.source, now)
              .run();
            count++;
          }
        } catch {}
      }

      // Bubilet HTML card fallback parser (<a title="..." href="/<city>/etkinlik/...">)
      if (t.source === "Bubilet") {
        const seenMap = new Map();
        const cardRe = new RegExp(`<a[^>]+href=["'](/${slug}/etkinlik/[^"']+)["'][^>]*>([\\s\\S]{0,4500}?)</a>`, "gi");
        let cm;
        while ((cm = cardRe.exec(html)) !== null && seenMap.size < 80) {
          const relUrl = cm[1];
          const tagOpen = cm[0].slice(0, cm[0].indexOf(">") + 1);
          const body = cm[2] || "";
          const imgM =
            body.match(/(https:\/\/(?:cdn|img|images|media|static)\.bubilet\.com\.tr[^\s"'<>]+)/i) ||
            body.match(/(?:src|data-src|srcSet)=["'](https:\/\/[^"'\s]+\.(?:jpg|jpeg|png|webp)[^"'\s]*)["']/i);
          const img = imgM ? imgM[1].replace(/&amp;/g, "&").replace(/%2C/gi, ",").replace(/width=16\b/gi, "width=512") : "";
          if (seenMap.has(relUrl)) {
            const prev = seenMap.get(relUrl);
            if (!prev.img && img) prev.img = img;
            continue;
          }
          const titleM =
            tagOpen.match(/(?:title|aria-label)=["']([^"']{3,140})["']/i) ||
            body.match(/alt=["']([^"']{3,140})["']/i);
          if (!titleM) continue;
          const name = titleM[1]
            .replace(/&quot;/g, '"')
            .replace(/&amp;/g, "&")
            .replace(/&#39;/g, "'")
            .replace(/\s+/g, " ")
            .trim();
          const priceM = body.match(/(\d{2,5}(?:\.\d{3})?)\s*(?:₺|TL)/i);
          const priceLabel = priceM ? `${priceM[1]} ₺` : "Bubilet'te Gör";
          const cat = detectEventCategory(name, "konser");
          const evUrl = `https://www.bubilet.com.tr${relUrl}`;
          const id = `cld-bubilet-${slug}-${relUrl.replace(/[^a-z0-9]/gi, "").slice(-32)}`;
          seenMap.set(relUrl, { id, name, cat, priceLabel, img, evUrl });
        }
        // Y9 + Z5: Yeni Bubilet etkinliklerinin detay sayfasından JSON-LD Event (gerçek tarih TR UTC+3, mekân, fiyat) çek
        const itemsArr = Array.from(seenMap.values());
        let detailFetched = 0;
        let detailOk = 0;
        let detailFail = 0;
        const formatIstDate = (raw) => {
          const s = String(raw || "").trim();
          if (!s) return "";
          if (/Z$|\+00:?00$/i.test(s)) {
            const ms = Date.parse(s);
            if (Number.isFinite(ms)) return new Date(ms + 3 * 3600_000).toISOString().slice(0, 16).replace("T", " ");
          }
          return s.slice(0, 16).replace("T", " ");
        };
        for (const item of itemsArr) {
          const existingEv = await db.prepare("SELECT date_label, venue, price_label FROM webview_events WHERE id = ?1").bind(item.id).first();
          let evDate = existingEv?.date_label && existingEv.date_label !== "Yakında" ? existingEv.date_label : "";
          let evVenue = existingEv?.venue && existingEv.venue !== cityLabel ? existingEv.venue : "";
          let evPrice = existingEv?.price_label && existingEv.price_label !== "Bubilet'te Gör" ? existingEv.price_label : item.priceLabel;
          if (!evDate && detailFetched < 12) {
            detailFetched++;
            try {
              const dr = await fetch(item.evUrl, { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36", "Accept-Language": "tr-TR,tr;q=0.9" } });
              if (dr.ok) {
                const dhtml = await dr.text();
                const dblocks = dhtml.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
                for (const dbk of dblocks) {
                  try {
                    const dp = JSON.parse(dbk.replace(/<script[^>]*>/i, "").replace(/<\/script>/i, "").trim());
                    const arr = Array.isArray(dp) ? dp : dp["@graph"] ? dp["@graph"] : [dp];
                    const evObj = arr.find((x) => /Event/i.test(String(x?.["@type"] || "")));
                    if (evObj) {
                      if (evObj.startDate) evDate = formatIstDate(evObj.startDate);
                      if (evObj.location?.name) evVenue = String(evObj.location.name).replace(/&quot;/g, '"').replace(/&amp;/g, "&").slice(0, 90);
                      const ofr = Array.isArray(evObj.offers) ? evObj.offers[0] : evObj.offers;
                      const pn = Number(ofr?.lowPrice || ofr?.price || 0);
                      if (pn > 0) evPrice = `${Math.round(pn)} ₺`;
                      break;
                    }
                  } catch {}
                }
                if (evDate) detailOk++;
                else detailFail++;
              } else {
                detailFail++;
              }
            } catch {
              detailFail++;
            }
          }
          await db.prepare(
            `INSERT OR REPLACE INTO webview_events (id, title, category, city, venue, date_label, price_label, image_url, url, source, updated_at)
             VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11)`
          )
            .bind(item.id, item.name.slice(0, 140), item.cat, cityLabel, evVenue || cityLabel, evDate || "Yakında", evPrice, item.img, item.evUrl, "Bubilet", now)
            .run();
          count++;
        }
        if (detailFail > 0) {
          await db.prepare("INSERT INTO cron_runs (name, started_at, finished_at, ok, detail) VALUES ('bubilet_detail', ?1, ?2, ?3, ?4)")
            .bind(now, new Date().toISOString(), detailOk > 0 ? 1 : 0, `${cityLabel}: ok=${detailOk}, fail=${detailFail}`)
            .run()
            .catch(() => {});
        }
      }
    } catch {}
  }
  return count;
}
