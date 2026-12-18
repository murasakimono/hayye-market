// Hayye Market v10.0 — Sabah Gazetesi (08:30), Tek Kaynak Karne & Aylık Ağırlık Otomatik Ayarı
import { parseTrIpoEndDate } from "./v91.js";

// PY3: Ufuk başına ayrı olgunlaşmış sorgu (5/20/60 iş günü — 60 günlük bekleyenler 5/20'yi asla tıkamaz!)
export async function evaluateMatureOutcomes(db) {
  const now = new Date().toISOString();
  const xuInst = await db.prepare("SELECT id FROM mk_instruments WHERE symbol = 'XU100'").first();
  let written = 0;

  for (const horizon of [5, 20, 60]) {
    const calDays = Math.ceil(horizon * 1.4);
    const sigs = (
      await db
        .prepare(
          `SELECT s.* FROM mk_signals s
           WHERE s.signal_date <= date('now', '-${calDays} day')
             AND NOT EXISTS (SELECT 1 FROM mk_outcomes o WHERE o.signal_id = s.id AND o.horizon_days = ?1)
           ORDER BY s.signal_date DESC LIMIT 120`
        )
        .bind(horizon)
        .all()
    ).results || [];

    for (const s of sigs) {
      const bars = (
        await db
          .prepare("SELECT bar_date, adj_close, close FROM mk_bars WHERE instrument_id = ?1 AND bar_date >= ?2 ORDER BY bar_date ASC LIMIT 65")
          .bind(s.instrument_id, s.signal_date)
          .all()
      ).results || [];
      if (bars.length <= horizon) continue;

      const xuBars = xuInst
        ? (
            await db
              .prepare("SELECT bar_date, adj_close, close FROM mk_bars WHERE instrument_id = ?1 AND bar_date >= ?2 ORDER BY bar_date ASC LIMIT 65")
              .bind(xuInst.id, s.signal_date)
              .all()
          ).results || []
        : [];
      const xuByDate = new Map(xuBars.map((b) => [b.bar_date, Number(b.adj_close || b.close)]));

      const p0 = Number(bars[0].adj_close || bars[0].close);
      const pH = Number(bars[horizon].adj_close || bars[horizon].close);
      if (p0 <= 0) continue;
      const stockRet = ((pH - p0) / p0) * 100;
      let bistRet = 0;
      const b0 = xuByDate.get(bars[0].bar_date) || (xuBars[0] ? Number(xuBars[0].adj_close || xuBars[0].close) : 0);
      const bH = xuByDate.get(bars[horizon].bar_date) || (xuBars[horizon] ? Number(xuBars[horizon].adj_close || xuBars[horizon].close) : 0);
      if (b0 > 0 && bH > 0) bistRet = ((bH - b0) / b0) * 100;

      // PY8: İsabet BIST 100'e göre fazla getiri (excess = ret_stock - ret_xu100) üzerinden hesaplanır
      const excess = stockRet - bistRet;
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

// PY7: Aylık ağırlık otomatik ayarı (en az 15 farklı sinyal günü ve 100 sonuç frenli, max ±0.05 adım)
export async function maybeAutoTuneWeights(db) {
  const latest = await db.prepare("SELECT * FROM mk_weights ORDER BY version DESC LIMIT 1").first();
  if (!latest || Number(latest.locked || 0) === 1) return { tuned: false, reason: "locked_or_empty" };
  if (latest.created_at && Date.now() - Date.parse(latest.created_at) < 25 * 86400_000) {
    return { tuned: false, reason: "cooldown" };
  }
  const rows = (
    await db
      .prepare(
        `SELECT o.is_hit, s.signal_date, s.tech_score, s.news_score, s.fund_score
         FROM mk_outcomes o JOIN mk_signals s ON o.signal_id = s.id
         WHERE o.horizon_days = 20 AND s.label = 'Al'
         ORDER BY o.evaluated_at DESC LIMIT 200`
      )
      .all()
  ).results || [];
  const distinctDays = new Set(rows.map((r) => String(r.signal_date || "").slice(0, 10))).size;
  if (rows.length < 100 || distinctDays < 15) return { tuned: false, reason: `need_100_rows_15_days_have_${rows.length}_${distinctDays}` };

  const corr = (key) => {
    let hitSum = 0, hitCnt = 0, missSum = 0, missCnt = 0;
    for (const r of rows) {
      const v = Number(r[key] || 0);
      if (v === 0) continue;
      if (r.is_hit) { hitSum += v; hitCnt++; }
      else { missSum += v; missCnt++; }
    }
    if (!hitCnt || !missCnt) return 0;
    return hitSum / hitCnt - missSum / missCnt;
  };

  let techW = Number(latest.tech_w || 0.5);
  let newsW = Number(latest.news_w || 0.2);
  let fundW = Number(latest.fund_w || 0.3);

  const cTech = corr("tech_score");
  const cNews = corr("news_score");
  const cFund = corr("fund_score");

  const nudge = (c) => (c > 3 ? 0.03 : c < -3 ? -0.03 : 0);
  techW = Math.max(0.35, Math.min(0.65, techW + nudge(cTech)));
  newsW = Math.max(0.10, Math.min(0.30, newsW + nudge(cNews)));
  fundW = Math.max(0.15, Math.min(0.45, fundW + nudge(cFund)));
  const sum = techW + newsW + fundW;
  techW = Number((techW / sum).toFixed(3));
  newsW = Number((newsW / sum).toFixed(3));
  fundW = Number((1 - techW - newsW).toFixed(3));

  const nextVer = Number(latest.version || 1) + 1;
  const note = `Otomatik ayar (${rows.length} sonuç): T=${Math.round(techW * 100)} H=${Math.round(newsW * 100)} F=${Math.round(fundW * 100)}`;
  await db
    .prepare("INSERT INTO mk_weights (version, tech_w, news_w, fund_w, locked, note, created_at) VALUES (?1,?2,?3,?4,0,?5,?6)")
    .bind(nextVer, techW, newsW, fundW, note, new Date().toISOString())
    .run();
  return { tuned: true, version: nextVer, tech_w: techW, news_w: newsW, fund_w: fundW };
}

// Karne ve Gazete için TEK DOĞRULUK KAYNAĞI
export async function getReportCard(db, userId = null) {
  const [outRes, sigCountRow, daysRow, weightsRes, predRes] = await Promise.all([
    db
      .prepare(
        `SELECT o.*, s.label, s.score, s.confidence, s.signal_date, s.is_candidate, i.symbol
         FROM mk_outcomes o
         JOIN mk_signals s ON o.signal_id = s.id
         JOIN mk_instruments i ON s.instrument_id = i.id
         WHERE o.horizon_days = 20
         ORDER BY o.evaluated_at DESC LIMIT 300`
      )
      .all(),
    db.prepare("SELECT COUNT(*) as c FROM mk_signals").first(),
    db.prepare("SELECT COUNT(DISTINCT signal_date) as d FROM mk_signals").first(),
    db.prepare("SELECT * FROM mk_weights ORDER BY version DESC LIMIT 10").all(),
    userId
      ? db.prepare("SELECT COUNT(*) as total FROM market_predictions WHERE user_id = ?1").bind(userId).first().catch(() => ({ total: 0 }))
      : Promise.resolve({ total: 0 }),
  ]);

  const outcomes = outRes.results || [];
  const maturityDays = Number(daysRow?.d || 0);
  const ready = maturityDays >= 20 && outcomes.length >= 10;

  const alOuts = outcomes.filter((o) => o.label === "Al");
  const alHits = alOuts.filter((o) => o.is_hit).length;
  const alHitRate = ready && alOuts.length >= 5 ? Math.round((alHits / alOuts.length) * 100) : null;
  const totalHits = outcomes.filter((o) => o.is_hit).length;
  const overallHitRate = ready && outcomes.length > 0 ? Math.round((totalHits / outcomes.length) * 100) : null;

  const avgExcess = ready && alOuts.length
    ? Number((alOuts.reduce((a, b) => a + Number(b.excess_return_pct || 0), 0) / alOuts.length).toFixed(2))
    : null;
  const avgReturn = ready && alOuts.length
    ? Number((alOuts.reduce((a, b) => a + Number(b.return_pct || 0), 0) / alOuts.length).toFixed(2))
    : null;
  const avgPpf = alOuts.length
    ? Number((alOuts.reduce((a, b) => a + Number(b.ppf_return_pct || 3.5), 0) / alOuts.length).toFixed(2))
    : 3.5;

  // Etiket kovası bazlı gerçek isabet oranı (motorun bucketHitRate girişi)
  const bucketHitRates = {};
  if (ready) {
    for (const lbl of ["Al", "Alma", "Sat"]) {
      const sub = outcomes.filter((o) => o.label === lbl);
      if (sub.length >= 5) {
        bucketHitRates[lbl] = Math.round((sub.filter((o) => o.is_hit).length / sub.length) * 100);
      }
    }
  }

  return {
    ok: true,
    ready,
    maturity_days: maturityDays,
    required_days: 20,
    total_signals_logged: Number(sigCountRow?.c || 0),
    evaluated_20d: outcomes.length,
    overall_hit_rate_pct: overallHitRate,
    al_evaluated: alOuts.length,
    al_hits: alHits,
    al_hit_rate_pct: alHitRate,
    avg_excess_vs_bist_pct: avgExcess,
    avg_return_pct: avgReturn,
    ppf_benchmark_20d_pct: avgPpf,
    bucket_hit_rates: bucketHitRates,
    backtest_reference: null,
    weights: weightsRes.results || [],
    user_predictions_count: Number(predRes?.total || 0),
    recent_outcomes: outcomes.slice(0, 15),
  };
}

export async function generateMorningBrief(env, user) {
  const db = env.DB;
  const today = new Date().toISOString().slice(0, 10);
  const now = new Date().toISOString();
  const todayUtc = Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate());

  const [sigRes, ipoRes, subRes, prodRes, prodCntRow, rateRow, rc] = await Promise.all([
    db
      .prepare(
        `SELECT s.*, i.symbol, i.name, i.sector
         FROM mk_signals s JOIN mk_instruments i ON s.instrument_id = i.id
         WHERE i.kind = 'stock' AND s.id IN (SELECT MAX(id) FROM mk_signals GROUP BY instrument_id)
         ORDER BY s.score DESC LIMIT 40`
      )
      .all(),
    db.prepare("SELECT company, symbol, stage, demand_end, label FROM mk_ipos WHERE stage IN ('talep','spk_onay') ORDER BY updated_at DESC LIMIT 12").all(),
    db.prepare("SELECT name, amount_try, renewal_date, billing_day FROM subscriptions WHERE user_id = ?1 AND active = 1").bind(user.id).all(),
    db.prepare("SELECT title, target_price_try FROM products WHERE workspace_id = ?1 AND purchased_at IS NULL ORDER BY updated_at DESC LIMIT 3").bind(user.id).all(),
    db.prepare("SELECT COUNT(*) as c FROM products WHERE workspace_id = ?1 AND purchased_at IS NULL").bind(user.id).first(),
    db.prepare("SELECT usd_try, gold_try FROM rates_cache WHERE id = 1").first().catch(() => null),
    getReportCard(db, user.id),
  ]);

  const sigs = sigRes.results || [];
  const alList = sigs.filter((s) => s.label === "Al");
  const topPick = alList[0] || sigs[0];
  const bistClose = Number(sigs[0]?.bist100_close || 0);
  const regime = sigs.some((s) => s.regime === "storm") ? "storm" : "normal";
  const weather =
    regime === "storm"
      ? { icon: "⛈️", label: "Fırtına (BIST 100 < 200g Ort.)" }
      : alList.length >= 5
      ? { icon: "☀️", label: "Güneşli" }
      : { icon: "⛅", label: "Parçalı Bulutlu" };

  // Sabit, net, AI çağrısız Türkçe özet (ses kalıntısı tamamen kaldırıldı)
  const confLabel = rc.ready && topPick?.confidence ? `, %${topPick.confidence} güven` : "";
  const headline = topPick
    ? `${topPick.symbol} +${Math.round(topPick.score)} puanla öne çıkıyor (${topPick.label}${confLabel}).`
    : "BIST 100 yeni tarama bekliyor; Piyasa sekmesinden güncelleyebilirsin.";

  // Dünün kısa sonucu (5 günlük en taze değerlendirmeler)
  const recent5 = (
    await db
      .prepare(
        `SELECT o.is_hit FROM mk_outcomes o JOIN mk_signals s ON o.signal_id = s.id
         WHERE o.horizon_days = 5 AND s.label = 'Al' ORDER BY o.evaluated_at DESC LIMIT 10`
      )
      .all()
      .catch(() => ({ results: [] }))
  ).results || [];
  const yesterdaySummary = recent5.length
    ? `Son ${recent5.length} Al etiketinin ${recent5.filter((x) => x.is_hit).length}'i 5 iş gününde BIST 100'ü geçti.`
    : `Canlı karne veri topluyor (${Math.min(20, rc.maturity_days)}/20 iş günü).`;

  const attention = alList.slice(0, 3).map((s) => ({
    symbol: s.symbol,
    name: s.name,
    label: s.label,
    score: Math.round(s.score),
    confidence: rc.ready ? Number(s.confidence) : null,
    price_try: Number(s.price_try),
    note: s.flip_condition || "",
  }));

  // Takvim: yalnızca GELECEK tarihli halka arzlar + geçmiş arzları D1'de otomatik 'tamamlandi' yap (PY4)
  const calendar = [];
  for (const ip of ipoRes.results || []) {
    const endDt = parseTrIpoEndDate(ip.demand_end);
    if (endDt && endDt.getTime() < todayUtc) {
      await db.prepare("UPDATE mk_ipos SET stage = 'tamamlandi' WHERE company = ?1 AND stage IN ('talep','spk_onay')").bind(ip.company).run().catch(() => null);
      continue;
    }
    calendar.push(`🛫 Halka Arz: ${ip.symbol || ip.company} (${ip.demand_end || ip.stage})`);
  }
  for (const sb of (subRes.results || []).slice(0, 3)) {
    calendar.push(`📦 Abonelik: ${sb.name} (${Math.round(Number(sb.amount_try || 0))} ₺)`);
  }

  // PY4: Gazete ve Karne tek kaynaktan (rc.ready) konuşur — asla çelişmez, sabit backtest sayısı yazmaz!
  const karneNote = rc.ready && rc.al_hit_rate_pct != null
    ? `20 iş günlük canlı karnede ${rc.al_evaluated} Al etiketinin ${rc.al_hits}'i BIST 100'ü geçti (%${rc.al_hit_rate_pct}).`
    : `Canlı karne ölçülüyor (${Math.min(20, rc.maturity_days)}/20 iş günü — olgunlaşınca gerçek isabet oranı açılacak).`;

  const content = {
    brief_date: today,
    generated_at: now,
    code_version: "10.7.0",
    headline,
    yesterday_summary: yesterdaySummary,
    weather,
    bist100_close: Math.round(bistClose),
    usd_try: Number(rateRow?.usd_try || 0),
    gold_gram_try: Math.round(Number(rateRow?.gold_try || 0)),
    attention,
    calendar: calendar.slice(0, 6),
    karne_note: karneNote,
    rest_of_hayye: {
      tracked_count: Number(prodCntRow?.c || 0),
      latest_titles: (prodRes.results || []).map((p) => p.title),
      sub_count: (subRes.results || []).length,
    },
  };

  await db
    .prepare("INSERT OR REPLACE INTO mk_briefs (user_id, brief_date, content_json, created_at, code_version) VALUES (?1,?2,?3,?4,?5)")
    .bind(user.id, today, JSON.stringify(content), now, "10.7.0")
    .run();

  return content;
}

export async function handleMarketV92Routes(request, env, path, method, user, json) {
  if (!path.startsWith("/api/market/")) return null;

  // 1. Sabah Gazetesi (GET sadece okur; bugünün kaydı yoksa veya eski sürümden kalmaysa 1 kez şablondan üretir)
  if (path === "/api/market/brief" && method === "GET") {
    const today = new Date().toISOString().slice(0, 10);
    const row = await env.DB.prepare("SELECT content_json, code_version FROM mk_briefs WHERE user_id = ?1 AND brief_date = ?2")
      .bind(user.id, today)
      .first();
    if (row?.content_json && row.code_version === "10.7.0") {
      try {
        return json({ ok: true, brief: JSON.parse(row.content_json) });
      } catch {}
    }
    const brief = await generateMorningBrief(env, user);
    return json({ ok: true, brief });
  }

  if (path === "/api/market/brief/generate" && method === "POST") {
    const nowSec = Math.floor(Date.now() / 1000);
    const rlKey = `mkt_brief:${user.id}`;
    const rlRow = await env.DB.prepare("SELECT window_start FROM api_rate_limits WHERE key = ?1").bind(rlKey).first().catch(() => null);
    if (rlRow && nowSec - Number(rlRow.window_start || 0) < 600) {
      const waitMin = Math.ceil((600 - (nowSec - Number(rlRow.window_start || 0))) / 60);
      return json({ error: `Gazete 10 dakikada 1 yenilenebilir (${waitMin} dk bekle).` }, 429);
    }
    await env.DB.prepare("INSERT OR REPLACE INTO api_rate_limits (key, count, window_start) VALUES (?1, 1, ?2)").bind(rlKey, nowSec).run().catch(() => {});
    const brief = await generateMorningBrief(env, user);
    return json({ ok: true, brief });
  }

  // 2. Karne & Ağırlık Tarihçesi (GET sadece okur — evaluateMatureOutcomes akşam cron'da çalışır)
  if (path === "/api/market/report-card" && method === "GET") {
    const rc = await getReportCard(env.DB, user.id);
    return json(rc);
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

  return null;
}
