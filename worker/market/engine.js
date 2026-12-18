// Hayye Market v9.0 — Saf JavaScript Deterministik Piyasa Analiz Motoru
// Hem Cloudflare Worker hem PC'deki scripts/backtest.mjs AYNI dosyayı çalıştırır.
// Tüm göstergeler 20 işlem günü (≈1 ay) ufku ve bölünme-düzeltmeli adj_close için tasarlanmıştır.

export const DEFAULT_WEIGHTS = { version: 1, tech_w: 0.50, news_w: 0.20, fund_w: 0.30 };

export function sma(values, period) {
  if (!values || values.length < period) return null;
  let sum = 0;
  for (let i = values.length - period; i < values.length; i++) sum += values[i];
  return sum / period;
}

export function emaSeries(values, period) {
  if (!values || values.length < period) return [];
  const k = 2 / (period + 1);
  let prev = 0;
  for (let i = 0; i < period; i++) prev += values[i];
  prev /= period;
  const out = [prev];
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out.push(prev);
  }
  return out;
}

export function computeRsi14(closes) {
  if (!closes || closes.length < 15) return null;
  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= 14; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff > 0) avgGain += diff;
    else avgLoss += -diff;
  }
  avgGain /= 14;
  avgLoss /= 14;
  // Wilder's smoothing
  for (let i = 15; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const g = diff > 0 ? diff : 0;
    const l = diff < 0 ? -diff : 0;
    avgGain = (avgGain * 13 + g) / 14;
    avgLoss = (avgLoss * 13 + l) / 14;
  }
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

export function computeMacdHist(closes) {
  if (!closes || closes.length < 35) return { hist: 0, rising: false };
  const e12 = emaSeries(closes, 12);
  const e26 = emaSeries(closes, 26);
  const offset = e12.length - e26.length;
  const macdLine = e26.map((v, idx) => e12[idx + offset] - v);
  const sig = emaSeries(macdLine, 9);
  if (sig.length < 2) return { hist: 0, rising: false };
  const off2 = macdLine.length - sig.length;
  const hNow = macdLine[macdLine.length - 1] - sig[sig.length - 1];
  const hPrev = macdLine[macdLine.length - 2] - sig[sig.length - 2];
  return { hist: hNow, rising: hNow > hPrev };
}

export function computeAtr14(bars) {
  if (!bars || bars.length < 15) return null;
  let sum = 0;
  const start = bars.length - 14;
  for (let i = start; i < bars.length; i++) {
    const b = bars[i];
    const prevClose = bars[i - 1].adj_close || bars[i - 1].close;
    const scale = b.close > 0 ? (b.adj_close || b.close) / b.close : 1;
    const h = b.high * scale;
    const l = b.low * scale;
    const tr = Math.max(h - l, Math.abs(h - prevClose), Math.abs(l - prevClose));
    sum += tr;
  }
  return sum / 14;
}

export function detectSpeculativeStreak(closes) {
  if (!closes || closes.length < 4) return false;
  let streak = 0;
  for (let i = closes.length - 4; i < closes.length; i++) {
    const prev = closes[i - 1];
    if (prev > 0) {
      const pct = Math.abs((closes[i] - prev) / prev);
      if (pct >= 0.094) streak++;
    }
  }
  return streak >= 3;
}

/**
 * Tek bir hisse için deterministik teknik puan (-100..+100), bileşenler ve etiket hesabı.
 * @param {object} params
 * @param {Array<{bar_date:string, open:number, high:number, low:number, close:number, adj_close:number, volume:number}>} params.bars (tarihe göre artan sırada)
 * @param {Array<{bar_date:string, adj_close:number, close:number}>} params.bistBars (XU100, artan sırada)
 * @param {number|null} [params.newsScore] (-100..+100 veya null)
 * @param {number|null} [params.fundScore] (-100..+100 veya null)
 * @param {object|null} [params.prevSignal] ({ label, score, signal_date, days_held })
 * @param {boolean} [params.inPortfolio]
 * @param {object} [params.weights]
 * @param {number|null} [params.bucketHitRate] (geçmiş karne isabet oranı 0..100)
 */
export function evaluateInstrument({
  bars,
  bistBars = [],
  newsScore = null,
  fundScore = null,
  prevSignal = null,
  inPortfolio = false,
  weights = DEFAULT_WEIGHTS,
  bucketHitRate = null,
}) {
  if (!bars || bars.length < 20) {
    const last = bars && bars.length ? bars[bars.length - 1] : null;
    return {
      label: "Alma",
      score: 0,
      tech_score: 0,
      news_score: newsScore ?? 0,
      fund_score: fundScore ?? 0,
      confidence: 30,
      speculative_flag: false,
      regime: "normal",
      price_try: last ? Number(last.close) : 0,
      stop_loss_try: null,
      flip_condition: "En az 20 işlem günü verisi biriktiğinde analiz aktifleşir.",
      reasons: ["Yeterli geçmiş mum verisi henüz toplanmadı (<20 gün)."],
      breakdown: { trend: 0, rel_strength: 0, momentum: 0, volume: 0, structure: 0 },
      indicators: {},
    };
  }

  const closes = bars.map((b) => Number(b.adj_close || b.close));
  const rawCloses = bars.map((b) => Number(b.close));
  const vols = bars.map((b) => Number(b.volume || 0));
  const priceAdj = closes[closes.length - 1];
  const priceRaw = rawCloses[rawCloses.length - 1];

  // BIST 100 rejimi (Fırtına Freni: XU100 < SMA200 ise Al eşiği +35 -> +45)
  const bistCloses = bistBars.map((b) => Number(b.adj_close || b.close));
  const bistNow = bistCloses.length ? bistCloses[bistCloses.length - 1] : 0;
  const bistSma200 = sma(bistCloses, 200);
  const regime = bistSma200 && bistNow > 0 && bistNow < bistSma200 ? "storm" : "normal";
  const buyThreshold = regime === "storm" ? 45 : 35;

  // 1. TREND (Pay: 35 -> -35..+35)
  const sma50 = sma(closes, 50);
  const sma50Prev = closes.length >= 60 ? sma(closes.slice(0, -10), 50) : null;
  const sma200 = sma(closes, 200);
  let trend = 0;
  if (sma50 && sma200) {
    if (priceAdj > sma50 && priceAdj > sma200 && sma50 > sma200) trend = 35;
    else if (priceAdj > sma50 && priceAdj > sma200) trend = 24;
    else if (priceAdj > sma50 && priceAdj <= sma200) trend = 6;
    else if (priceAdj <= sma50 && priceAdj > sma200) trend = -10;
    else trend = -35;
  } else if (sma50) {
    trend = priceAdj > sma50 ? 22 : -22;
  }
  if (sma50 && sma50Prev && sma50 < sma50Prev && trend > 0) trend -= 8;

  // 2. GÖRELİ GÜÇ (Pay: 20 -> -20..+20, BIST 100'e göre bar_date hizalı 3 ve 6 ay)
  let relStrength = 0;
  let rs3m = 0;
  let rs6m = 0;
  const bistByDate = new Map(bistBars.map((b) => [b.bar_date, Number(b.adj_close || b.close)]));
  const findBistPrice = (dateStr) => {
    if (bistByDate.has(dateStr)) return bistByDate.get(dateStr);
    // Tatil günü sapması varsa en yakın önceki BIST barını bul
    for (let i = bistBars.length - 1; i >= 0; i--) {
      if (bistBars[i].bar_date <= dateStr) return Number(bistBars[i].adj_close || bistBars[i].close);
    }
    return 0;
  };
  const lastDate = bars[bars.length - 1].bar_date;
  const bistAtNow = findBistPrice(lastDate) || bistNow;
  if (closes.length >= 61 && bistAtNow > 0) {
    const d3 = bars[bars.length - 61].bar_date;
    const biPrev3 = findBistPrice(d3);
    if (biPrev3 > 0) {
      const st3 = (priceAdj - closes[closes.length - 61]) / closes[closes.length - 61];
      const bi3 = (bistAtNow - biPrev3) / biPrev3;
      rs3m = (st3 - bi3) * 100;
    }
  }
  if (closes.length >= 121 && bistAtNow > 0) {
    const d6 = bars[bars.length - 121].bar_date;
    const biPrev6 = findBistPrice(d6);
    if (biPrev6 > 0) {
      const st6 = (priceAdj - closes[closes.length - 121]) / closes[closes.length - 121];
      const bi6 = (bistAtNow - biPrev6) / biPrev6;
      rs6m = (st6 - bi6) * 100;
    }
  }
  const avgRs = closes.length >= 121 ? rs3m * 0.6 + rs6m * 0.4 : rs3m;
  if (avgRs >= 15) relStrength = 20;
  else if (avgRs >= 5) relStrength = 12;
  else if (avgRs <= -15) relStrength = -20;
  else if (avgRs <= -5) relStrength = -12;
  else relStrength = Math.round(avgRs * 0.8);

  // 3. MOMENTUM (Pay: 15 -> -15..+15, RSI14 + MACD + Tavan-taban kilidi)
  const rsi14 = computeRsi14(closes) ?? 50;
  const macd = computeMacdHist(closes);
  const speculative = detectSpeculativeStreak(closes);
  let momentum = 0;
  if (speculative) {
    momentum = -5; // Spekülatif seri: momentum puanı kilitlenir
  } else {
    if (rsi14 >= 50 && rsi14 <= 70 && macd.rising) momentum = 15;
    else if (rsi14 >= 45 && rsi14 <= 72 && macd.hist > 0) momentum = 9;
    else if (rsi14 > 75) momentum = -10; // Aşırı alım cezası
    else if (rsi14 < 35 && !macd.rising) momentum = -15;
    else if (macd.rising) momentum = 5;
    else momentum = -6;
  }

  // 4. HACİM TEYİDİ (Pay: 15 -> -15..+15)
  const vol20 = sma(vols, 20) || 1;
  const recent5Vol = sma(vols, 5) || vol20;
  const volRatio = vol20 > 0 ? recent5Vol / vol20 : 1;
  const priceUp5 = closes.length >= 6 ? priceAdj > closes[closes.length - 6] : false;
  let volumeScore = 0;
  if (priceUp5 && volRatio >= 1.25) volumeScore = 15;
  else if (priceUp5 && volRatio >= 0.95) volumeScore = 7;
  else if (priceUp5 && volRatio < 0.75) {
    volumeScore = -8;
    if (trend > 0) trend = Math.round(trend * 0.5); // Hacimsiz yükseliş: trend puanının yarısı silinir
  } else if (!priceUp5 && volRatio >= 1.3) {
    volumeScore = -15; // Yüksek hacimli satış
  }

  // 5. YAPI VE RİSK (Pay: 15 -> -15..+15, 60g destek/direnç + ATR)
  const win60 = closes.slice(-60);
  const support60 = Math.min(...win60);
  const resist60 = Math.max(...win60);
  const atr14 = computeAtr14(bars) || priceAdj * 0.03;
  const atrPct = priceAdj > 0 ? (atr14 / priceAdj) * 100 : 3;
  const distResistPct = resist60 > 0 ? ((resist60 - priceAdj) / resist60) * 100 : 10;
  const distSupportPct = support60 > 0 ? ((priceAdj - support60) / support60) * 100 : 10;

  let structure = 0;
  if (distResistPct < 3) structure -= 10; // Dirence %3'ten yakın
  else if (distSupportPct < 6 && trend >= 0) structure += 12; // Desteğe yakın ve trend olumlu
  else if (distResistPct > 10 && trend > 0) structure += 8;
  if (atrPct > 5.5) structure -= 7; // Çok oynak hisse cezası
  structure = Math.max(-15, Math.min(15, structure));

  const techScore = Math.max(-100, Math.min(100, Math.round(trend + relStrength + momentum + volumeScore + structure)));

  // Ağırlıklı Hayye Puanı (eksik bileşen varsa kalanları normalize et)
  let wTech = Number(weights?.tech_w ?? 0.50);
  let wNews = newsScore !== null ? Number(weights?.news_w ?? 0.20) : 0;
  let wFund = fundScore !== null ? Number(weights?.fund_w ?? 0.30) : 0;
  const wSum = wTech + wNews + wFund || 1;
  const finalScore = Math.round(
    (techScore * wTech + (newsScore ?? 0) * wNews + (fundScore ?? 0) * wFund) / wSum
  );

  // Zarar durdurma (ATR bazlı, elindeki hisseler için)
  const win20 = closes.slice(-20);
  const high20 = Math.max(...win20);
  const adjScale = priceAdj > 0 ? priceRaw / priceAdj : 1;
  const stopLossRaw = Math.max(0, (high20 - 2.2 * atr14) * adjScale);

  // Etiket Kuralı + Trend Vetosu + Histerezis
  let label = "Alma";
  const prevLabel = prevSignal?.label || null;
  const daysHeld = Number(prevSignal?.days_held ?? 99);

  if (inPortfolio && (finalScore <= -35 || (stopLossRaw > 0 && priceRaw < stopLossRaw))) {
    label = "Sat";
  } else if (finalScore >= buyThreshold && trend >= 0 && !speculative) {
    label = "Al";
  } else if (prevLabel === "Al") {
    // Histerezis: Al'dan düşmek için +20 altı ve min 3 gün (trend negatif değilse)
    if (finalScore >= 20 && trend >= 0) label = "Al";
    else if (daysHeld < 3 && trend >= 0) label = "Al";
    else label = "Alma";
  } else if (prevLabel === "Sat" && inPortfolio) {
    if (finalScore <= -20) label = "Sat";
    else label = "Alma";
  } else {
    label = "Alma";
  }

  // Güven Yüzdesi (puanın büyüklüğü DEĞİL: geçmiş karne + uyum + veri tazeliği)
  let conf = bucketHitRate !== null ? Math.round(bucketHitRate) : 56;
  if (bars.length < 60) conf = Math.min(50, conf);
  if (atrPct > 5.5) conf -= 8;
  if (speculative) conf = Math.min(42, conf);
  if (newsScore !== null && Math.sign(newsScore) === Math.sign(techScore) && techScore !== 0) conf += 5;
  if (fundScore !== null && Math.sign(fundScore) === Math.sign(techScore) && techScore !== 0) conf += 6;
  if (newsScore === null && fundScore === null) conf = Math.min(conf, 64); // Sadece teknik veriyle aşırı özgüven yok
  conf = Math.max(25, Math.min(86, Math.round(conf)));

  // "Ne olursa döner?" satırı
  const sma50Raw = sma50 ? sma50 * adjScale : null;
  let flipCondition = "";
  if (label === "Al") {
    const critPrice = sma50Raw ? Math.min(priceRaw * 0.96, sma50Raw) : priceRaw * 0.95;
    flipCondition = `Kapanış ${critPrice.toFixed(2)} ₺ altına inerse veya puan +20 altına düşerse Alma'ya döner.`;
  } else if (label === "Sat") {
    flipCondition = `Puan -20 üstüne toparlanırsa Sat etiketi kalkar.`;
  } else {
    if (trend < 0 && sma50Raw) {
      flipCondition = `Fiyat 50 günlük ortalamanın (${sma50Raw.toFixed(2)} ₺) üstüne çıkmadan Al vermez (trend vetosu).`;
    } else {
      flipCondition = `Hayye puanı +${buyThreshold} eşiğini geçerse (şu an ${finalScore >= 0 ? "+" : ""}${finalScore}) Al'a döner.`;
    }
  }

  // 3 cümlelik deterministik gerekçe
  const reasons = [];
  if (sma50Raw && sma200) {
    const sma200Raw = sma200 * adjScale;
    reasons.push(
      trend > 0
        ? `Trend olumlu: fiyat 50g (${sma50Raw.toFixed(2)} ₺) ve 200g (${sma200Raw.toFixed(2)} ₺) ortalamaların üstünde.`
        : `Trend zayıf: fiyat 50g (${sma50Raw.toFixed(2)} ₺) ortalamanın altında kaldığı için düşen bıçak vetosu aktif.`
    );
  }
  reasons.push(
    `BIST 100'e göre 3 aylık göreceli getiri ${rs3m >= 0 ? "+" : ""}${rs3m.toFixed(1)} puan; RSI(14) ${rsi14.toFixed(0)}, son 5 gün hacim ortalamanın ${volRatio.toFixed(2)} katı.`
  );
  if (speculative) {
    reasons.push(`Dikkat: art arda tavan/taban serisi tespit edildiği için momentum puanı kilitlendi (spekülatif seri).`);
  } else if (regime === "storm") {
    reasons.push(`BIST 100 200 günlük ortalamasının altında (Fırtına Rejimi); Al eşiği güvenlik için +45'e çekildi.`);
  } else {
    reasons.push(
      `60 günlük destek ${(support60 * adjScale).toFixed(2)} ₺, direnç ${(resist60 * adjScale).toFixed(2)} ₺; günlük oynaklık (ATR) %${atrPct.toFixed(1)}.`
    );
  }

  return {
    label,
    score: finalScore,
    tech_score: techScore,
    news_score: newsScore ?? 0,
    fund_score: fundScore ?? 0,
    confidence: conf,
    speculative_flag: speculative,
    regime,
    price_try: Number(priceRaw.toFixed(2)),
    stop_loss_try: stopLossRaw > 0 ? Number(stopLossRaw.toFixed(2)) : null,
    flip_condition: flipCondition,
    reasons,
    breakdown: {
      trend,
      rel_strength: relStrength,
      momentum,
      volume: volumeScore,
      structure,
    },
    indicators: {
      sma50: sma50Raw ? Number(sma50Raw.toFixed(2)) : null,
      sma200: sma200 ? Number((sma200 * adjScale).toFixed(2)) : null,
      rsi14: Number(rsi14.toFixed(1)),
      rs3m_pct: Number(rs3m.toFixed(1)),
      vol_ratio: Number(volRatio.toFixed(2)),
      support60: Number((support60 * adjScale).toFixed(2)),
      resist60: Number((resist60 * adjScale).toFixed(2)),
      atr_pct: Number(atrPct.toFixed(2)),
    },
  };
}
