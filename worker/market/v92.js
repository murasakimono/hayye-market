// Hayye Market v9.2 & v9.3 — Sabah Gazetesi (08:30), Karne & Ağırlık Ayarı, Rakam Doğrulamalı Üslup Motoru

export function extractNumbers(text) {
  const m = String(text || "").match(/\d+(?:[.,]\d+)?/g);
  return (m || []).map((x) => x.replace(",", ".")).sort();
}

// Rakama dokunamayan ses (Sayfa 18): AI yeniden yazar; herhangi bir sayı değişirse/eklenirse şablon kullanılır!
export async function rewriteWithNumberGuard(env, templateText, tone = "sakin") {
  if (!templateText || tone === "sakin" || tone === "off" || !env?.AI) return templateText;
  const stylePrompt =
    tone === "kanka"
      ? "Hafif samimi, kisa, zeki bir Hatayli arkadas uslubuyla (abartmadan) 1-2 cumlede yeniden yaz."
      : "Kisa, net, hizli bir ekonomi muhabiri manset diliyle 1-2 cumlede yeniden yaz.";
  try {
    const resp = await env.AI.run("@cf/meta/llama-3.1-8b-instruct", {
      messages: [
        {
          role: "system",
          content: `${stylePrompt} KURAL: Metindeki HICBIR sayiyi, yuzdeyi veya fiyati degistirme, yeni sayi ekleme. Sadece Turkce metni don.`,
        },
        { role: "user", content: templateText },
      ],
      max_tokens: 140,
    });
    const out = String(resp?.response || "").trim().replace(/^["']|["']$/g, "");
    if (!out || out.length < 10) return templateText;
    const origNums = extractNumbers(templateText);
    const newNums = extractNumbers(out);
    if (origNums.length !== newNums.length) return templateText;
    for (let i = 0; i < origNums.length; i++) {
      if (origNums[i] !== newNums[i]) return templateText;
    }
    return out;
  } catch {
    return templateText;
  }
}

// Sonuçlanmış etiketleri (5/20/60 iş günü) mk_outcomes tablosuna işle
export async function evaluateMatureOutcomes(db) {
  const now = new Date().toISOString();
  const sigs = (
    await db
      .prepare(
        `SELECT s.* FROM mk_signals s
         WHERE s.signal_date <= date('now', '-7 day')
         ORDER BY s.signal_date DESC LIMIT 200`
      )
      .all()
  ).results || [];

  const xuInst = await db.prepare("SELECT id FROM mk_instruments WHERE symbol = 'XU100'").first();
  let written = 0;

  for (const s of sigs) {
    const bars = (
      await db
        .prepare("SELECT bar_date, adj_close, close FROM mk_bars WHERE instrument_id = ?1 AND bar_date >= ?2 ORDER BY bar_date ASC LIMIT 65")
        .bind(s.instrument_id, s.signal_date)
        .all()
    ).results || [];
    if (bars.length < 6) continue;

    const xuBars = xuInst
      ? (
          await db
            .prepare("SELECT bar_date, adj_close, close FROM mk_bars WHERE instrument_id = ?1 AND bar_date >= ?2 ORDER BY bar_date ASC LIMIT 65")
            .bind(xuInst.id, s.signal_date)
            .all()
        ).results || []
      : [];

    for (const horizon of [5, 20, 60]) {
      if (bars.length <= horizon) continue;
      const p0 = Number(bars[0].adj_close || bars[0].close);
      const pH = Number(bars[horizon].adj_close || bars[horizon].close);
      if (p0 <= 0) continue;
      const stockRet = ((pH - p0) / p0) * 100;
      let bistRet = 0;
      if (xuBars.length > horizon) {
        const b0 = Number(xuBars[0].adj_close || xuBars[0].close);
        const bH = Number(xuBars[horizon].adj_close || xuBars[horizon].close);
        if (b0 > 0) bistRet = ((bH - b0) / b0) * 100;
      }
      const excess = stockRet - bistRet;
      // PPF risksiz referans (aylık ~%3.5 -> 20 iş günü %3.5)
      const ppfRet = (horizon / 20) * 3.5;
      let isHit = 0;
      if (s.label === "Al") isHit = excess >= 1.0 ? 1 : 0;
      else if (s.label === "Sat") isHit = excess <= -1.0 ? 1 : 0;
      else isHit = excess <= 3.0 ? 1 : 0;

      await db
        .prepare(
          `INSERT OR IGNORE INTO mk_outcomes
           (signal_id, horizon_days, return_pct, bist100_return_pct, excess_return_pct, usd_return_pct, ppf_return_pct, is_hit, evaluated_at)
           VALUES (?1,?2,?3,?4,?5,0,?6,?7,?8)`
        )
        .bind(
          s.id,
          horizon,
          Number(stockRet.toFixed(2)),
          Number(bistRet.toFixed(2)),
          Number(excess.toFixed(2)),
          Number(ppfRet.toFixed(2)),
          isHit,
          now
        )
        .run();
      written++;
    }
  }
  return written;
}

export async function generateMorningBrief(env, user, tone = "sakin") {
  const db = env.DB;
  const today = new Date().toISOString().slice(0, 10);
  const now = new Date().toISOString();

  const [sigRes, ipoRes, subRes, prodRes, rateRow, outRes] = await Promise.all([
    db
      .prepare(
        `SELECT s.*, i.symbol, i.name, i.sector
         FROM mk_signals s JOIN mk_instruments i ON s.instrument_id = i.id
         WHERE s.id IN (SELECT MAX(id) FROM mk_signals GROUP BY instrument_id)
         ORDER BY s.score DESC LIMIT 40`
      )
      .all(),
    db.prepare("SELECT company, symbol, stage, demand_end, label FROM mk_ipos WHERE stage IN ('talep','spk_onay') ORDER BY updated_at DESC LIMIT 4").all(),
    db.prepare("SELECT name, amount_try, renewal_date, billing_day FROM subscriptions WHERE user_id = ?1 AND active = 1").bind(user.id).all(),
    db.prepare("SELECT title, target_price_try FROM products WHERE workspace_id = ?1 AND purchased_at IS NULL ORDER BY updated_at DESC LIMIT 5").bind(user.id).all(),
    db.prepare("SELECT usd_try, gold_gram_try FROM rates_cache WHERE id = 1").first().catch(() => null),
    db.prepare("SELECT COUNT(*) as total, SUM(is_hit) as hits FROM mk_outcomes WHERE horizon_days = 20").first().catch(() => null),
  ]);

  const sigs = sigRes.results || [];
  const alList = sigs.filter((s) => s.label === "Al");
  const topPick = alList[0] || sigs[0];
  const bistClose = Number(sigs[0]?.bist100_close || 0);
  const regime = sigs.some((s) => s.regime === "storm") ? "storm" : "normal";
  const weather = regime === "storm" ? { icon: "⛈️", label: "Fırtına (BIST 100 < 200g Ort.)" } : alList.length >= 5 ? { icon: "☀️", label: "Güneşli" } : { icon: "⛅", label: "Parçalı Bulutlu" };

  const headlineTemplate = topPick
    ? `${topPick.symbol} +${Math.round(topPick.score)} puanla öne çıkıyor (${topPick.label}, %${topPick.confidence} güven).`
    : "BIST 100 yeni tarama bekliyor; Piyasa sekmesinden güncelleyebilirsin.";

  const headline = await rewriteWithNumberGuard(env, headlineTemplate, tone);

  const attention = alList.slice(0, 3).map((s) => ({
    symbol: s.symbol,
    name: s.name,
    label: s.label,
    score: Math.round(s.score),
    confidence: Number(s.confidence),
    price_try: Number(s.price_try),
    note: s.flip_condition || "",
  }));

  const calendar = [];
  for (const ip of ipoRes.results || []) {
    calendar.push(`🛫 Halka Arz: ${ip.symbol || ip.company} (${ip.demand_end || ip.stage})`);
  }
  for (const sb of (subRes.results || []).slice(0, 3)) {
    calendar.push(`📦 Abonelik: ${sb.name} (${Math.round(Number(sb.amount_try || 0))} ₺)`);
  }

  const outTotal = Number(outRes?.total || 0);
  const outHits = Number(outRes?.hits || 0);
  const karneNote =
    outTotal > 0
      ? `20 günlük karnede ${outTotal} etiketin ${outHits}'i tuttu (%${Math.round((outHits / outTotal) * 100)}).`
      : "Canlı karne ilk 5 ve 20 iş günü dolduğunda otomatik dolmaya başlayacak (5 yıllık backtest isabeti: BIST100 üstü +1.24 puan).";

  const content = {
    brief_date: today,
    tone,
    headline,
    weather,
    bist100_close: Math.round(bistClose),
    usd_try: Number(rateRow?.usd_try || 0),
    gold_gram_try: Math.round(Number(rateRow?.gold_gram_try || 0)),
    attention,
    calendar: calendar.slice(0, 6),
    karne_note: karneNote,
    rest_of_hayye: {
      tracked_count: (prodRes.results || []).length,
      latest_titles: (prodRes.results || []).slice(0, 3).map((p) => p.title),
      sub_count: (subRes.results || []).length,
    },
  };

  await db
    .prepare("INSERT OR REPLACE INTO mk_briefs (user_id, brief_date, content_json, created_at) VALUES (?1,?2,?3,?4)")
    .bind(user.id, today, JSON.stringify(content), now)
    .run();

  return content;
}

export async function handleMarketV92Routes(request, env, path, method, user, json) {
  if (!path.startsWith("/api/market/")) return null;

  // 1. Sabah Gazetesi
  if (path === "/api/market/brief" && method === "GET") {
    const url = new URL(request.url);
    const tone = url.searchParams.get("tone") || "sakin";
    const today = new Date().toISOString().slice(0, 10);
    const row = await env.DB.prepare("SELECT content_json FROM mk_briefs WHERE user_id = ?1 AND brief_date = ?2")
      .bind(user.id, today)
      .first();
    if (row?.content_json) {
      try {
        const parsed = JSON.parse(row.content_json);
        if (parsed.tone === tone) return json({ ok: true, brief: parsed });
      } catch {}
    }
    const brief = await generateMorningBrief(env, user, tone);
    return json({ ok: true, brief });
  }

  if (path === "/api/market/brief/generate" && method === "POST") {
    const b = await request.json().catch(() => ({}));
    const tone = String(b.tone || "sakin");
    const brief = await generateMorningBrief(env, user, tone);
    return json({ ok: true, brief });
  }

  // 2. Karne & Ağırlık Tarihçesi + Senin Tahminin vs Hayye
  if (path === "/api/market/report-card" && method === "GET") {
    await evaluateMatureOutcomes(env.DB).catch(() => {});
    const [outRes, sigCountRow, weightsRes, predRes] = await Promise.all([
      env.DB.prepare(
        `SELECT o.*, s.label, s.confidence, s.signal_date, s.is_candidate, i.symbol
         FROM mk_outcomes o
         JOIN mk_signals s ON o.signal_id = s.id
         JOIN mk_instruments i ON s.instrument_id = i.id
         WHERE o.horizon_days = 20
         ORDER BY o.evaluated_at DESC LIMIT 200`
      ).all(),
      env.DB.prepare("SELECT COUNT(*) as c FROM mk_signals").first(),
      env.DB.prepare("SELECT * FROM mk_weights ORDER BY version DESC LIMIT 10").all(),
      env.DB.prepare("SELECT COUNT(*) as total FROM market_predictions WHERE user_id = ?1").bind(user.id).first().catch(() => ({ total: 0 })),
    ]);

    const outcomes = outRes.results || [];
    const alOuts = outcomes.filter((o) => o.label === "Al");
    const alHits = alOuts.filter((o) => o.is_hit).length;
    const alHitRate = alOuts.length ? Math.round((alHits / alOuts.length) * 100) : null;
    const avgExcess = alOuts.length
      ? Number((alOuts.reduce((a, b) => a + Number(b.excess_return_pct || 0), 0) / alOuts.length).toFixed(2))
      : null;
    const avgReturn = alOuts.length
      ? Number((alOuts.reduce((a, b) => a + Number(b.return_pct || 0), 0) / alOuts.length).toFixed(2))
      : null;
    const avgPpf = alOuts.length
      ? Number((alOuts.reduce((a, b) => a + Number(b.ppf_return_pct || 3.5), 0) / alOuts.length).toFixed(2))
      : 3.5;

    return json({
      ok: true,
      total_signals_logged: Number(sigCountRow?.c || 0),
      evaluated_20d: outcomes.length,
      al_evaluated: alOuts.length,
      al_hit_rate_pct: alHitRate,
      avg_excess_vs_bist_pct: avgExcess,
      avg_return_pct: avgReturn,
      ppf_benchmark_20d_pct: avgPpf,
      backtest_reference: {
        period: "5 Yıl (BIST 30 Örneklemi, %0.2 Maliyet)",
        al_signals: 939,
        avg_excess_vs_bist_pct: 1.24,
        alma_avoid_pct: 61.7,
      },
      weights: weightsRes.results || [],
      user_predictions_count: Number(predRes?.total || 0),
      recent_outcomes: outcomes.slice(0, 15),
    });
  }

  if (path === "/api/market/weights/lock" && method === "POST") {
    if (user.role !== "admin") return json({ error: "Sadece yönetici kilitleyebilir." }, 403);
    const b = await request.json().catch(() => ({}));
    const locked = b.locked ? 1 : 0;
    const latest = await env.DB.prepare("SELECT version FROM mk_weights ORDER BY version DESC LIMIT 1").first();
    if (latest) {
      await env.DB.prepare("UPDATE mk_weights SET locked = ?1 WHERE version = ?2").bind(locked, latest.version).run();
    }
    return json({ ok: true, locked: Boolean(locked) });
  }

  // 3. v9.3 Hayye Karakteri Rakam Doğrulamalı Ses Uç Noktası
  if (path === "/api/market/voice-rewrite" && method === "POST") {
    const b = await request.json().catch(() => ({}));
    const text = String(b.text || "").slice(0, 400);
    const tone = String(b.tone || "sakin");
    const rewritten = await rewriteWithNumberGuard(env, text, tone);
    return json({ ok: true, text: rewritten, tone });
  }

  return null;
}
