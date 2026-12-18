// Hayye Market v9.0 — Piyasa API Uçları (/api/market/*)
// Pusula, Dosya, İzleme Listesi, BIST 100 Tarama/Adaylar, Sanal Portföy (Paper Trading) ve Yahoo Finance OHLCV besleyici.

import { evaluateInstrument, DEFAULT_WEIGHTS } from "./engine.js";
import {
  computeNewsScoreForInstrument,
  computeFundamentalScore,
  handleMarketV91Routes,
  refreshMarketNews,
  refreshIpoRunway,
} from "./v91.js";
import { handleMarketV92Routes, getReportCard } from "./v92.js";

export const CORE_BIST_UNIVERSE = [
  { symbol: "XU100", kind: "index", name: "BIST 100 Endeksi", sector: "Endeks", katilim: 0 },
  { symbol: "THYAO", kind: "stock", name: "Türk Hava Yolları", sector: "Havacılık", katilim: 1 },
  { symbol: "ASELS", kind: "stock", name: "Aselsan", sector: "Savunma", katilim: 1 },
  { symbol: "TUPRS", kind: "stock", name: "Tüpraş", sector: "Enerji", katilim: 1 },
  { symbol: "BIMAS", kind: "stock", name: "BİM Birleşik Mağazalar", sector: "Perakende", katilim: 1 },
  { symbol: "KCHOL", kind: "stock", name: "Koç Holding", sector: "Holding", katilim: 0 },
  { symbol: "SAHOL", kind: "stock", name: "Sabancı Holding", sector: "Holding", katilim: 0 },
  { symbol: "AKBNK", kind: "stock", name: "Akbank", sector: "Bankacılık", katilim: 0 },
  { symbol: "GARAN", kind: "stock", name: "Garanti BBVA", sector: "Bankacılık", katilim: 0 },
  { symbol: "ISCTR", kind: "stock", name: "İş Bankası (C)", sector: "Bankacılık", katilim: 0 },
  { symbol: "YKBNK", kind: "stock", name: "Yapı Kredi Bankası", sector: "Bankacılık", katilim: 0 },
  { symbol: "EREGL", kind: "stock", name: "Ereğli Demir Çelik", sector: "Metal", katilim: 1 },
  { symbol: "FROTO", kind: "stock", name: "Ford Otosan", sector: "Otomotiv", katilim: 1 },
  { symbol: "TOASO", kind: "stock", name: "Tofaş Oto Fabrika", sector: "Otomotiv", katilim: 1 },
  { symbol: "SISE", kind: "stock", name: "Şişecam", sector: "Cam & Sanayi", katilim: 1 },
  { symbol: "TCELL", kind: "stock", name: "Turkcell", sector: "Telekom", katilim: 1 },
  { symbol: "TTKOM", kind: "stock", name: "Türk Telekom", sector: "Telekom", katilim: 1 },
  { symbol: "MGROS", kind: "stock", name: "Migros Ticaret", sector: "Perakende", katilim: 1 },
  { symbol: "PGSUS", kind: "stock", name: "Pegasus Hava Taşımacılığı", sector: "Havacılık", katilim: 1 },
  { symbol: "ENKAI", kind: "stock", name: "Enka İnşaat", sector: "İnşaat", katilim: 1 },
  { symbol: "SASA", kind: "stock", name: "SASA Polyester", sector: "Kimya", katilim: 1 },
  { symbol: "HEKTS", kind: "stock", name: "Hektaş", sector: "Kimya", katilim: 1 },
  { symbol: "ASTOR", kind: "stock", name: "Astor Enerji", sector: "Enerji", katilim: 1 },
  { symbol: "KONTR", kind: "stock", name: "Kontrolmatik", sector: "Teknoloji", katilim: 1 },
  { symbol: "MIATK", kind: "stock", name: "Mia Teknoloji", sector: "Teknoloji", katilim: 1 },
  { symbol: "ARCLK", kind: "stock", name: "Arçelik", sector: "Dayanıklı Tüketim", katilim: 1 },
  { symbol: "VESTL", kind: "stock", name: "Vestel Elektronik", sector: "Dayanıklı Tüketim", katilim: 1 },
  { symbol: "PETKM", kind: "stock", name: "Petkim", sector: "Kimya", katilim: 1 },
  { symbol: "TRALT", kind: "stock", name: "Türk Altın İşletmeleri (ex-KOZAL)", sector: "Madencilik", katilim: 1 },
  { symbol: "GUBRF", kind: "stock", name: "Gübre Fabrikaları", sector: "Kimya", katilim: 1 },
  { symbol: "DOAS", kind: "stock", name: "Doğuş Otomotiv", sector: "Otomotiv", katilim: 1 },
  { symbol: "EKGYO", kind: "stock", name: "Emlak Konut GYO", sector: "GYO", katilim: 1 },
  { symbol: "TAVHL", kind: "stock", name: "TAV Havalimanları", sector: "Havacılık", katilim: 0 },
  { symbol: "ULKER", kind: "stock", name: "Ülker Bisküvi", sector: "Gıda", katilim: 1 },
  { symbol: "AEFES", kind: "stock", name: "Anadolu Efes", sector: "İçecek", katilim: 0 },
  { symbol: "CCOLA", kind: "stock", name: "Coca-Cola İçecek", sector: "İçecek", katilim: 1 },
  { symbol: "KRDMD", kind: "stock", name: "Kardemir (D)", sector: "Metal", katilim: 1 },
  { symbol: "OYAKC", kind: "stock", name: "Oyak Çimento", sector: "Çimento", katilim: 1 },
  { symbol: "ALARK", kind: "stock", name: "Alarko Holding", sector: "Holding", katilim: 0 },
  { symbol: "BRSAN", kind: "stock", name: "Borusan Boru", sector: "Metal", katilim: 1 },
  { symbol: "EUPWR", kind: "stock", name: "Europower Enerji", sector: "Enerji", katilim: 1 },
  { symbol: "HALKB", kind: "stock", name: "Halkbank", sector: "Bankacılık", katilim: 0 },
  { symbol: "VAKBN", kind: "stock", name: "VakıfBank", sector: "Bankacılık", katilim: 0 },
  { symbol: "TTRAK", kind: "stock", name: "Türk Traktör", sector: "Otomotiv", katilim: 1 },
  { symbol: "OTKAR", kind: "stock", name: "Otokar", sector: "Otomotiv", katilim: 1 },
  { symbol: "MAVI", kind: "stock", name: "Mavi Giyim", sector: "Perakende", katilim: 1 },
  { symbol: "SOKM", kind: "stock", name: "Şok Marketler", sector: "Perakende", katilim: 1 },
  { symbol: "AKSEN", kind: "stock", name: "Aksa Enerji", sector: "Enerji", katilim: 1 },
  { symbol: "ODAS", kind: "stock", name: "Odaş Elektrik", sector: "Enerji", katilim: 1 },
  { symbol: "ZOREN", kind: "stock", name: "Zorlu Enerji", sector: "Enerji", katilim: 0 },
  { symbol: "GESAN", kind: "stock", name: "Girişim Elektrik", sector: "Enerji", katilim: 1 },
  { symbol: "SMRTG", kind: "stock", name: "Smart Güneş Enerjisi", sector: "Enerji", katilim: 1 },
  { symbol: "YEOTK", kind: "stock", name: "YEO Teknoloji", sector: "Teknoloji", katilim: 1 },
  { symbol: "LOGO", kind: "stock", name: "Logo Yazılım", sector: "Teknoloji", katilim: 1 },
  { symbol: "CIMSA", kind: "stock", name: "Çimsa Çimento", sector: "Çimento", katilim: 1 },
  { symbol: "AKCNS", kind: "stock", name: "Akçansa Çimento", sector: "Çimento", katilim: 1 },
  { symbol: "KCAER", kind: "stock", name: "Kocaer Çelik", sector: "Metal", katilim: 1 },
  { symbol: "ISDMR", kind: "stock", name: "İskenderun Demir Çelik", sector: "Metal", katilim: 1 },
  { symbol: "AGHOL", kind: "stock", name: "AG Anadolu Grubu Holding", sector: "Holding", katilim: 0 },
  { symbol: "DOHOL", kind: "stock", name: "Doğan Holding", sector: "Holding", katilim: 0 },
  { symbol: "TKFEN", kind: "stock", name: "Tekfen Holding", sector: "Holding", katilim: 0 },
  { symbol: "BERA", kind: "stock", name: "Bera Holding", sector: "Holding", katilim: 1 },
  { symbol: "MPARK", kind: "stock", name: "MLP Sağlık (Medical Park)", sector: "Sağlık", katilim: 1 },
  { symbol: "ECILC", kind: "stock", name: "Eczacıbaşı İlaç", sector: "Sağlık", katilim: 1 },
  { symbol: "ISGYO", kind: "stock", name: "İş GYO", sector: "GYO", katilim: 0 },
  { symbol: "TURSG", kind: "stock", name: "Türkiye Sigorta", sector: "Sigorta", katilim: 0 },
  { symbol: "AKGRT", kind: "stock", name: "Aksigorta", sector: "Sigorta", katilim: 0 },
  { symbol: "ISMEN", kind: "stock", name: "İş Yatırım", sector: "Finans", katilim: 0 },
  { symbol: "CLEBI", kind: "stock", name: "Çelebi Hava Servisi", sector: "Havacılık", katilim: 1 },
  { symbol: "ULUSE", kind: "stock", name: "Ulusoy Elektrik", sector: "Sanayi", katilim: 1 },
  { symbol: "KONYA", kind: "stock", name: "Konya Çimento", sector: "Çimento", katilim: 1 },
];

export async function ensureCoreInstruments(db) {
  const now = new Date().toISOString();
  // PY5: Sayı kontrolüyle erken dönme — eksik kalan tüm sembolleri INSERT OR IGNORE ile tamamla
  const stmts = CORE_BIST_UNIVERSE.map((it) =>
    db
      .prepare(
        `INSERT OR IGNORE INTO mk_instruments (symbol, kind, name, sector, index_tags, katilim_ok, active, created_at)
         VALUES (?1,?2,?3,?4,'BIST100',?5,1,?6)`
      )
      .bind(it.symbol, it.kind, it.name, it.sector, it.katilim, now)
  );
  await db.batch(stmts);
}

export async function fetchYahooDailyBars(symbol, range = "2y") {
  const yahooSym = symbol === "XU100" ? "XU100.IS" : `${symbol.toUpperCase()}.IS`;
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSym)}?range=${range}&interval=1d&includeAdjustedClose=true`;
  const resp = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      Accept: "application/json",
    },
  });
  if (!resp.ok) return [];
  const data = await resp.json();
  const res = data?.chart?.result?.[0];
  if (!res?.timestamp?.length) return [];
  const q = res.indicators?.quote?.[0] || {};
  const adj = res.indicators?.adjclose?.[0]?.adjclose || [];
  const out = [];
  for (let i = 0; i < res.timestamp.length; i++) {
    const close = Number(q.close?.[i]);
    if (!Number.isFinite(close) || close <= 0) continue;
    const open = Number(q.open?.[i]) || close;
    const high = Number(q.high?.[i]) || Math.max(open, close);
    const low = Number(q.low?.[i]) || Math.min(open, close);
    const adjClose = Number(adj?.[i]) > 0 ? Number(adj[i]) : close;
    const volume = Number(q.volume?.[i]) || 0;
    const d = new Date(res.timestamp[i] * 1000).toISOString().slice(0, 10);
    out.push({ bar_date: d, open, high, low, close, adj_close: adjClose, volume });
  }
  return out;
}

async function upsertBars(db, instrumentId, bars) {
  if (!bars.length) return 0;
  // Batch in chunks of 80 for D1 speed
  for (let i = 0; i < bars.length; i += 80) {
    const chunk = bars.slice(i, i + 80);
    await db.batch(
      chunk.map((b) =>
        db
          .prepare(
            `INSERT OR REPLACE INTO mk_bars (instrument_id, bar_date, open, high, low, close, adj_close, volume)
             VALUES (?1,?2,?3,?4,?5,?6,?7,?8)`
          )
          .bind(instrumentId, b.bar_date, b.open, b.high, b.low, b.close, b.adj_close, b.volume)
      )
    );
  }
  return bars.length;
}

async function computeRealDaysHeld(db, instrumentId) {
  const rows = (
    await db
      .prepare("SELECT label, score, signal_date FROM mk_signals WHERE instrument_id = ?1 ORDER BY signal_date DESC LIMIT 10")
      .bind(instrumentId)
      .all()
  ).results || [];
  if (!rows.length) return null;
  const latest = rows[0];
  let daysHeld = 1;
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].label === latest.label) daysHeld++;
    else break;
  }
  return { ...latest, days_held: daysHeld };
}

export async function runMarketScoringBatch(db, range = "2y", limit = 100) {
  await ensureCoreInstruments(db);
  // KOZAL eski kodu pasife çek (TRALT yeni kod)
  await db.prepare("UPDATE mk_instruments SET active = 0 WHERE symbol = 'KOZAL'").run().catch(() => {});
  const nowIso = new Date().toISOString();
  const insts = (
    await db
      .prepare("SELECT * FROM mk_instruments WHERE active = 1 AND kind IN ('index','stock') ORDER BY id ASC LIMIT ?1")
      .bind(limit)
      .all()
  ).results || [];

  const xu = insts.find((x) => x.symbol === "XU100");
  let bistBars = [];
  if (xu) {
    const fetched = await fetchYahooDailyBars("XU100", range).catch(() => []);
    if (fetched.length) await upsertBars(db, xu.id, fetched);
    bistBars = (
      (
        await db.prepare("SELECT bar_date, close, adj_close FROM mk_bars WHERE instrument_id = ?1 ORDER BY bar_date DESC LIMIT 260")
          .bind(xu.id)
          .all()
      ).results || []
    ).reverse();
  }
  const bistClose = bistBars.length ? Number(bistBars[bistBars.length - 1].close) : 0;

  const [weightRow, usdRow, rc] = await Promise.all([
    db.prepare("SELECT * FROM mk_weights ORDER BY version DESC LIMIT 1").first(),
    db.prepare("SELECT usd_try FROM rates_cache WHERE id = 1").first().catch(() => null),
    getReportCard(db).catch(() => ({ ready: false, bucket_hit_rates: {} })),
  ]);
  const activeWeights = weightRow || DEFAULT_WEIGHTS;
  const usdTry = Number(usdRow?.usd_try || 0);

  let scored = 0;
  const stocks = insts.filter((x) => x.kind === "stock");

  for (const st of stocks) {
    const existingCount = await db
      .prepare("SELECT COUNT(*) as c, MAX(bar_date) as mx FROM mk_bars WHERE instrument_id = ?1")
      .bind(st.id)
      .first();
    const todayStr = nowIso.slice(0, 10);
    const needFull = Number(existingCount?.c || 0) < 120;
    if (needFull || existingCount?.mx !== todayStr) {
      const fetched = await fetchYahooDailyBars(st.symbol, needFull ? range : "1mo").catch(() => []);
      if (fetched.length) await upsertBars(db, st.id, fetched);
    }

    const bars = (
      (
        await db.prepare("SELECT * FROM mk_bars WHERE instrument_id = ?1 ORDER BY bar_date DESC LIMIT 260")
          .bind(st.id)
          .all()
      ).results || []
    ).reverse();
    if (bars.length < 20) continue;

    const prevSig = await computeRealDaysHeld(db, st.id);
    const [newsScore, fundScore] = await Promise.all([
      computeNewsScoreForInstrument(db, st.id).catch(() => null),
      computeFundamentalScore(db, st.id, st.sector).catch(() => null),
    ]);

    const ev = evaluateInstrument({
      bars,
      bistBars,
      newsScore,
      fundScore,
      prevSignal: prevSig,
      inPortfolio: false,
      weights: activeWeights,
      bucketHitRate: null,
    });
    // PY1: Her etiket (Al / Alma / Sat) yalnızca KENDİ kovasının geçmiş isabet oranını alır
    if (rc.ready && rc.bucket_hit_rates && rc.bucket_hit_rates[ev.label] != null) {
      ev.confidence = Math.max(20, Math.min(95, Math.round(rc.bucket_hit_rates[ev.label])));
    }

    const sigDate = bars[bars.length - 1].bar_date;
    // PY2: Boş hacim (0) likit sayılmaz; ardışık 2 gün Al şartı gerçek kontrol edilir
    const last5 = bars.slice(-5);
    const avgTurnover = last5.reduce((a, b) => a + Number(b.volume || 0) * Number(b.close || 0), 0) / Math.max(1, last5.length);
    const liquidOk = avgTurnover > 0 && avgTurnover >= 5_000_000;
    const consecutiveOk = Boolean(prevSig && prevSig.label === "Al");
    const isCandidate = ev.label === "Al" && !ev.speculative_flag && liquidOk && consecutiveOk ? 1 : 0;

    // ON CONFLICT DO UPDATE (INSERT OR REPLACE yerine — mk_outcomes satırları asla yetim kalmaz!)
    await db
      .prepare(
        `INSERT INTO mk_signals
         (instrument_id, signal_date, label, score, tech_score, news_score, fund_score, confidence, is_candidate, speculative_flag, regime, reasons_json, flip_condition, weight_version, price_try, bist100_close, usd_try, created_at)
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,?18)
         ON CONFLICT(instrument_id, signal_date) DO UPDATE SET
           label = excluded.label,
           score = excluded.score,
           tech_score = excluded.tech_score,
           news_score = excluded.news_score,
           fund_score = excluded.fund_score,
           confidence = excluded.confidence,
           is_candidate = excluded.is_candidate,
           speculative_flag = excluded.speculative_flag,
           regime = excluded.regime,
           reasons_json = excluded.reasons_json,
           flip_condition = excluded.flip_condition,
           weight_version = excluded.weight_version,
           price_try = excluded.price_try,
           bist100_close = excluded.bist100_close,
           usd_try = excluded.usd_try`
      )
      .bind(
        st.id,
        sigDate,
        ev.label,
        ev.score,
        ev.tech_score,
        ev.news_score,
        ev.fund_score,
        ev.confidence,
        isCandidate,
        ev.speculative_flag ? 1 : 0,
        ev.regime,
        JSON.stringify(ev.reasons),
        ev.flip_condition,
        Number(activeWeights.version || 1),
        ev.price_try,
        bistClose,
        usdTry,
        nowIso
      )
      .run();
    scored++;
  }
  return { ok: true, scored, bist100_close: bistClose };
}

export async function handleMarketRoutes(request, env, path, method, user, json) {
  if (!path.startsWith("/api/market")) return null;
  const now = new Date().toISOString();
  // ensureCoreInstruments artık her GET isteğinde çağrılmaz (performans — sadece batch/cron'da)

  const v91Res = await handleMarketV91Routes(request, env, path, method, user, json);
  if (v91Res) return v91Res;
  const v92Res = await handleMarketV92Routes(request, env, path, method, user, json);
  if (v92Res) return v92Res;

  // 1. GET /api/market/overview — Pusula + Adaylar + Isınanlar + Sektör Riski + Portföy
  if (path === "/api/market/overview" && method === "GET") {
    const [instRes, watchRes, sigRes, paperRes, portRes, disRes, rc] = await Promise.all([
      env.DB.prepare("SELECT * FROM mk_instruments WHERE active = 1 AND kind = 'stock' ORDER BY symbol ASC").all(),
      env.DB.prepare("SELECT instrument_id, note FROM mk_watch WHERE user_id = ?1").bind(user.id).all(),
      env.DB.prepare(
        `SELECT s.* FROM mk_signals s
         INNER JOIN (SELECT instrument_id, MAX(signal_date) as mx FROM mk_signals GROUP BY instrument_id) latest
         ON s.instrument_id = latest.instrument_id AND s.signal_date = latest.mx`
      ).all(),
      env.DB.prepare("SELECT * FROM mk_paper_trades WHERE user_id = ?1 ORDER BY id DESC").bind(user.id).all(),
      env.DB.prepare("SELECT asset_code, quantity FROM portfolio_holdings WHERE user_id = ?1").bind(user.id).all(),
      // "Gösterme" 10 gün sonra otomatik açılır
      env.DB.prepare("SELECT instrument_id FROM mk_dismissed_candidates WHERE user_id = ?1 AND dismissed_at >= datetime('now', '-10 day')").bind(user.id).all(),
      getReportCard(env.DB, user.id).catch(() => ({ ready: false, maturity_days: 0 })),
    ]);

    const watchSet = new Set((watchRes.results || []).map((w) => Number(w.instrument_id)));
    const disSet = new Set((disRes.results || []).map((d) => Number(d.instrument_id)));
    const portCodes = new Set((portRes.results || []).map((p) => String(p.asset_code || "").toUpperCase()));
    const sigMap = new Map((sigRes.results || []).map((s) => [Number(s.instrument_id), s]));

    // A1: Pusula dikey ekseni için gerçek 20 günlük BIST 100 göreceli güç (excess return %) hesabı
    const recentBarsRes = (
      await env.DB.prepare(
        `SELECT instrument_id, bar_date, COALESCE(adj_close, close) as c
         FROM mk_bars WHERE bar_date >= date('now', '-45 day') ORDER BY bar_date ASC`
      ).all().catch(() => ({ results: [] }))
    ).results || [];
    const barByInst = new Map();
    for (const br of recentBarsRes) {
      const id = Number(br.instrument_id);
      if (!barByInst.has(id)) barByInst.set(id, []);
      barByInst.get(id).push(Number(br.c || 0));
    }
    const xuRow = (await env.DB.prepare("SELECT id FROM mk_instruments WHERE symbol = 'XU100'").first().catch(() => null));
    const xuSeries = xuRow ? (barByInst.get(Number(xuRow.id)) || []) : [];
    const xuRet20 = xuSeries.length >= 2 && xuSeries[0] > 0
      ? ((xuSeries[xuSeries.length - 1] - xuSeries[Math.max(0, xuSeries.length - 21)]) / xuSeries[Math.max(0, xuSeries.length - 21)]) * 100
      : 0;

    // Son 10 gün izi + 5 günlük momentum hesabı (Pusula y ekseni & izler için)
    const trailRes = (
      await env.DB.prepare(
        "SELECT instrument_id, signal_date, tech_score, fund_score, score FROM mk_signals WHERE signal_date >= date('now', '-30 day') ORDER BY signal_date ASC"
      ).all()
    ).results || [];
    const trailMap = new Map();
    for (const tr of trailRes) {
      const id = Number(tr.instrument_id);
      if (!trailMap.has(id)) trailMap.set(id, []);
      trailMap.get(id).push({ date: tr.signal_date, tech: Number(tr.tech_score), fund: Number(tr.fund_score), score: Number(tr.score) });
    }

    const stocks = [];
    let regime = "normal";
    let bist100Close = 0;

    for (const inst of instRes.results || []) {
      const sig = sigMap.get(Number(inst.id));
      const inPort = portCodes.has(inst.symbol.toUpperCase());
      if (sig?.regime === "storm") regime = "storm";
      if (sig?.bist100_close > 0) bist100Close = Number(sig.bist100_close);
      let reasons = [];
      try { reasons = JSON.parse(sig?.reasons_json || "[]"); } catch {}
      const rawLabel = sig?.label || "Alma";
      const displayLabel = rawLabel === "Sat" && !inPort ? "Alma" : rawLabel;
      const trList = (trailMap.get(Number(inst.id)) || []).slice(-6);
      const curScore = sig ? Number(sig.score) : 0;
      // Gerçek 20 günlük göreceli güç (hisse 20g getiri - BIST 100 20g getiri) — Pusula y=0 çizgisinden kurtulur!
      const sBars = barByInst.get(Number(inst.id)) || [];
      let relMomentum = 0;
      if (sBars.length >= 2) {
        const base = sBars[Math.max(0, sBars.length - 21)];
        const last = sBars[sBars.length - 1];
        if (base > 0) relMomentum = Math.max(-30, Math.min(30, Math.round(((last - base) / base) * 100 - xuRet20)));
      }
      const prev5Score = trList.length >= 2 ? Number(trList[0].score) : curScore;
      // N-9: 20g BIST 100 aşırı getiri birimini saf tut; bar yoksa null yerine 0 döndür, puan farkıyla karıştırma
      const momentum5d = sBars.length >= 2 ? relMomentum : 0;

      stocks.push({
        id: inst.id,
        symbol: inst.symbol,
        name: inst.name,
        sector: inst.sector,
        katilim_ok: Boolean(inst.katilim_ok),
        watched: watchSet.has(Number(inst.id)),
        in_portfolio: inPort,
        label: displayLabel,
        score: curScore,
        momentum: momentum5d,
        tech_score: sig ? Number(sig.tech_score) : 0,
        news_score: sig ? Number(sig.news_score) : 0,
        fund_score: sig ? Number(sig.fund_score) : 0,
        confidence: rc.ready && sig ? Number(sig.confidence) : null,
        confidence_ready: Boolean(rc.ready),
        maturity_days: Number(rc.maturity_days || 0),
        price_try: sig ? Number(sig.price_try) : 0,
        signal_date: sig?.signal_date || "",
        speculative_flag: Boolean(sig?.speculative_flag),
        flip_condition: sig?.flip_condition || "",
        reasons,
        is_candidate: Boolean(sig?.is_candidate) && !watchSet.has(Number(inst.id)) && !disSet.has(Number(inst.id)),
        trail: trList.slice(-5),
      });
    }

    const buyThreshold = regime === "storm" ? 45 : 35;
    const sellThreshold = -35;

    // En fazla 5 aday (aynı sektörden max 2)
    const candidates = [];
    const secCount = new Map();
    for (const st of stocks.filter((s) => s.is_candidate).sort((a, b) => b.score - a.score)) {
      const c = secCount.get(st.sector) || 0;
      if (c >= 2) continue;
      secCount.set(st.sector, c + 1);
      candidates.push(st);
      if (candidates.length >= 5) break;
    }

    // Isınanlar: Al eşiğine en yakın 3 hisse (fırtınada üst sınır 45, normalde 35)
    const warming = stocks
      .filter((s) => s.label === "Alma" && s.score >= 12 && s.score < buyThreshold && !s.speculative_flag)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    // Sektör yığılma uyarısı (izlenen + portföy hisseleri üzerinden)
    const myItems = stocks.filter((s) => s.watched || s.in_portfolio);
    let sectorWarning = "";
    if (myItems.length >= 3) {
      const bySec = new Map();
      for (const m of myItems) bySec.set(m.sector, (bySec.get(m.sector) || 0) + 1);
      for (const [sec, cnt] of bySec.entries()) {
        const pct = Math.round((cnt / myItems.length) * 100);
        if (pct >= 50) {
          sectorWarning = `İzleme/portföyünün %${pct}'i ${sec} sektöründe — tek sektöre yığılma riski var.`;
          break;
        }
      }
    }

    // Sanal Portföy canlı kâr/zarar
    const priceBySym = new Map(stocks.map((s) => [s.symbol, s.price_try]));
    const paperTrades = (paperRes.results || []).map((pt) => {
      const cur = pt.status === "closed" ? Number(pt.exit_price_try || pt.entry_price_try) : priceBySym.get(pt.symbol) || Number(pt.entry_price_try);
      const val = Number(pt.shares) * cur;
      const pnlTry = Math.round(val - Number(pt.amount_try));
      const pnlPct = Number(pt.amount_try) > 0 ? Number(((pnlTry / Number(pt.amount_try)) * 100).toFixed(1)) : 0;
      return { ...pt, current_price_try: cur, current_value_try: Math.round(val), live_pnl_try: pnlTry, live_pnl_pct: pnlPct };
    });

    // N-8: Aday listesi boşsa nedenini şeffafça hesapla
    let latestSignalDate = "";
    for (const s of stocks) {
      if (s.signal_date && s.signal_date > latestSignalDate) latestSignalDate = s.signal_date;
    }
    const candidateSummary = {
      buy_count: stocks.filter((s) => s.score >= buyThreshold).length,
      speculative_filtered: stocks.filter((s) => s.score >= buyThreshold && s.speculative_flag).length,
      already_watched: stocks.filter((s) => s.score >= buyThreshold && s.watched).length,
      dismissed_count: disSet.size,
      max_score: stocks.reduce((m, s) => Math.max(m, s.score || 0), -999),
    };

    return json({
      ok: true,
      regime,
      buy_threshold: buyThreshold,
      sell_threshold: sellThreshold,
      confidence_ready: Boolean(rc.ready),
      maturity_days: Number(rc.maturity_days || 0),
      bist100_close: bist100Close,
      latest_signal_date: latestSignalDate,
      candidate_summary: candidateSummary,
      scored_count: stocks.filter((s) => s.price_try > 0).length,
      total_count: stocks.length,
      sector_warning: sectorWarning,
      stocks,
      candidates,
      warming,
      paper_trades: paperTrades,
    });
  }

  // 2. GET /api/market/instrument/:symbol — Dosya Ekranı (Pusula ile %100 aynı ağırlık & histerezis!)
  const instMatch = path.match(/^\/api\/market\/instrument\/([A-Za-z0-9._-]+)$/);
  if (instMatch && method === "GET") {
    const sym = instMatch[1].toUpperCase();
    const inst = await env.DB.prepare("SELECT * FROM mk_instruments WHERE symbol = ?1").bind(sym).first();
    if (!inst) return json({ error: "Enstrüman bulunamadı." }, 404);

    const [barsRes, sigsRes, watchRow, portRow, xuInst, newsRes, fundRow, weightRow, rc] = await Promise.all([
      env.DB.prepare("SELECT * FROM mk_bars WHERE instrument_id = ?1 ORDER BY bar_date DESC LIMIT 220").bind(inst.id).all(),
      env.DB.prepare("SELECT * FROM mk_signals WHERE instrument_id = ?1 ORDER BY signal_date DESC LIMIT 60").bind(inst.id).all(),
      env.DB.prepare("SELECT id FROM mk_watch WHERE user_id = ?1 AND instrument_id = ?2").bind(user.id, inst.id).first(),
      env.DB.prepare("SELECT id FROM portfolio_holdings WHERE user_id = ?1 AND UPPER(asset_code) = ?2").bind(user.id, sym).first(),
      env.DB.prepare("SELECT id FROM mk_instruments WHERE symbol = 'XU100'").first(),
      env.DB.prepare("SELECT * FROM mk_news WHERE instrument_id = ?1 ORDER BY published_at DESC LIMIT 12").bind(inst.id).all(),
      env.DB.prepare("SELECT * FROM mk_fundamentals WHERE instrument_id = ?1 ORDER BY announced_at DESC LIMIT 1").bind(inst.id).first(),
      env.DB.prepare("SELECT * FROM mk_weights ORDER BY version DESC LIMIT 1").first(),
      getReportCard(env.DB, user.id).catch(() => ({ ready: false, maturity_days: 0, bucket_hit_rates: {} })),
    ]);

    const bars = (barsRes.results || []).reverse();
    let bistBars = [];
    if (xuInst) {
      bistBars = (
        await env.DB.prepare("SELECT bar_date, close, adj_close FROM mk_bars WHERE instrument_id = ?1 ORDER BY bar_date DESC LIMIT 220")
          .bind(xuInst.id)
          .all()
      ).results?.reverse() || [];
    }

    const [newsScore, fundScore, prevSig] = await Promise.all([
      computeNewsScoreForInstrument(env.DB, inst.id).catch(() => null),
      computeFundamentalScore(env.DB, inst.id, inst.sector).catch(() => null),
      computeRealDaysHeld(env.DB, inst.id),
    ]);

    const liveEval = evaluateInstrument({
      bars,
      bistBars,
      newsScore,
      fundScore,
      prevSignal: prevSig,
      inPortfolio: Boolean(portRow),
      weights: weightRow || DEFAULT_WEIGHTS,
      bucketHitRate: rc.ready && rc.bucket_hit_rates?.Al != null ? rc.bucket_hit_rates.Al : null,
    });
    liveEval.buy_threshold = liveEval.regime === "storm" ? 45 : 35;
    liveEval.sell_threshold = -35;
    liveEval.confidence_ready = Boolean(rc.ready);
    liveEval.maturity_days = Number(rc.maturity_days || 0);
    liveEval.has_news = newsScore != null;
    liveEval.has_fundamentals = fundScore != null;

    return json({
      ok: true,
      instrument: {
        id: inst.id,
        symbol: inst.symbol,
        name: inst.name,
        sector: inst.sector,
        katilim_ok: Boolean(inst.katilim_ok),
        watched: Boolean(watchRow),
        in_portfolio: Boolean(portRow),
      },
      evaluation: liveEval,
      bars: bars.slice(-120),
      signal_history: (sigsRes.results || []).reverse(),
      news: newsRes.results || [],
      fundamentals: fundRow || null,
    });
  }

  // 3. POST /api/market/watch — İzleme listesine ekle/çıkar (sembol veya yeni BIST hissesi!)
  if (path === "/api/market/watch" && method === "POST") {
    const b = await request.json();
    const sym = String(b.symbol || "").trim().toUpperCase().replace(/\.IS$/, "");
    if (!sym || sym.length < 2 || sym.length > 12) return json({ error: "Geçerli hisse kodu gir (ör. THYAO)." }, 400);
    let inst = await env.DB.prepare("SELECT * FROM mk_instruments WHERE symbol = ?1").bind(sym).first();
    if (!inst) {
      const ins = await env.DB.prepare(
        "INSERT INTO mk_instruments (symbol, kind, name, sector, index_tags, katilim_ok, active, created_at) VALUES (?1,'stock',?2,'Diğer','BIST',0,1,?3)"
      )
        .bind(sym, sym, now)
        .run();
      inst = { id: Number(ins.meta?.last_row_id || 0), symbol: sym };
      // Anında 1 yıllık veri çek
      const bars = await fetchYahooDailyBars(sym, "1y").catch(() => []);
      if (bars.length && inst.id) await upsertBars(env.DB, inst.id, bars);
    }
    const existing = await env.DB.prepare("SELECT id FROM mk_watch WHERE user_id = ?1 AND instrument_id = ?2")
      .bind(user.id, inst.id)
      .first();
    if (existing && b.action !== "add") {
      await env.DB.prepare("DELETE FROM mk_watch WHERE id = ?1").bind(existing.id).run();
      return json({ ok: true, watched: false, symbol: sym });
    }
    await env.DB.prepare("INSERT OR IGNORE INTO mk_watch (user_id, instrument_id, note, created_at) VALUES (?1,?2,'',?3)")
      .bind(user.id, inst.id, now)
      .run();
    return json({ ok: true, watched: true, symbol: sym });
  }

  // 4. POST /api/market/candidate/dismiss — Adayı 10 günlüğüne "Geç"
  if (path === "/api/market/candidate/dismiss" && method === "POST") {
    const b = await request.json();
    const iid = Number(b.instrument_id || 0);
    if (!iid) return json({ error: "instrument_id gerekli" }, 400);
    await env.DB.prepare("INSERT OR REPLACE INTO mk_dismissed_candidates (user_id, instrument_id, dismissed_at) VALUES (?1,?2,?3)")
      .bind(user.id, iid, now)
      .run();
    return json({ ok: true });
  }

  // 5. POST /api/market/paper-trade — 10.000 ₺ Sanal Al / Kapat
  if (path === "/api/market/paper-trade" && method === "POST") {
    const b = await request.json();
    const sym = String(b.symbol || "").trim().toUpperCase();
    const amount = Math.max(1000, Math.min(1000000, Number(b.amount_try || 10000)));
    const inst = await env.DB.prepare("SELECT id FROM mk_instruments WHERE symbol = ?1").bind(sym).first();
    if (!inst) return json({ error: "Hisse bulunamadı." }, 404);
    const sig = await env.DB.prepare("SELECT price_try, bist100_close FROM mk_signals WHERE instrument_id = ?1 ORDER BY signal_date DESC LIMIT 1")
      .bind(inst.id)
      .first();
    const price = Number(sig?.price_try || 0);
    if (price <= 0) return json({ error: "Önce piyasa verisi yenilenmeli." }, 400);
    const shares = amount / price;
    await env.DB.prepare(
      `INSERT INTO mk_paper_trades (user_id, instrument_id, symbol, entry_price_try, amount_try, shares, entry_bist100, status, opened_at)
       VALUES (?1,?2,?3,?4,?5,?6,?7,'open',?8)`
    )
      .bind(user.id, inst.id, sym, price, amount, shares, Number(sig?.bist100_close || 0), now)
      .run();
    return json({ ok: true, symbol: sym, entry_price_try: price, shares: Number(shares.toFixed(2)) });
  }

  const ptClose = path.match(/^\/api\/market\/paper-trade\/(\d+)\/close$/);
  if (ptClose && method === "POST") {
    const tid = Number(ptClose[1]);
    const pt = await env.DB.prepare("SELECT * FROM mk_paper_trades WHERE id = ?1 AND user_id = ?2").bind(tid, user.id).first();
    if (!pt) return json({ error: "Sanal işlem bulunamadı." }, 404);
    const sig = await env.DB.prepare("SELECT price_try FROM mk_signals WHERE instrument_id = ?1 ORDER BY signal_date DESC LIMIT 1")
      .bind(pt.instrument_id)
      .first();
    const exitPrice = Number(sig?.price_try || pt.entry_price_try);
    const pnlTry = Number(pt.shares) * exitPrice - Number(pt.amount_try);
    const pnlPct = Number(pt.amount_try) > 0 ? (pnlTry / Number(pt.amount_try)) * 100 : 0;
    await env.DB.prepare(
      "UPDATE mk_paper_trades SET status = 'closed', exit_price_try = ?1, pnl_try = ?2, pnl_pct = ?3, closed_at = ?4 WHERE id = ?5"
    )
      .bind(exitPrice, Math.round(pnlTry), Number(pnlPct.toFixed(2)), now, tid)
      .run();
    return json({ ok: true, pnl_try: Math.round(pnlTry), pnl_pct: Number(pnlPct.toFixed(2)) });
  }

  // 6. POST /api/market/refresh — Canlı BIST taraması & puanlama (Sadece Admin + 10 dk hız sınırı)
  if (path === "/api/market/refresh" && method === "POST") {
    if (user.role !== "admin") {
      return json({ error: "Sadece yönetici BIST taraması tetikleyebilir." }, 403);
    }
    const nowSec = Math.floor(Date.now() / 1000);
    const rlKey = `mkt_refresh:${user.id}`;
    const rlRow = await env.DB.prepare("SELECT count, window_start FROM api_rate_limits WHERE key = ?1").bind(rlKey).first().catch(() => null);
    if (rlRow && nowSec - Number(rlRow.window_start || 0) < 600) {
      const waitMin = Math.ceil((600 - (nowSec - Number(rlRow.window_start || 0))) / 60);
      return json({ error: `BIST taraması 10 dakikada 1 kez tetiklenebilir (${waitMin} dk bekle).` }, 429);
    }
    await env.DB.prepare("INSERT OR REPLACE INTO api_rate_limits (key, count, window_start) VALUES (?1, 1, ?2)").bind(rlKey, nowSec).run().catch(() => {});
    const res = await runMarketScoringBatch(env.DB, "2y", 100);
    return json(res);
  }

  return null;
}
