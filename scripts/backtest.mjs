// Hayye Market v9.0 — 5 Yıllık Geriye Dönük Test (Backtest)
// Canlı Worker'daki AYNI worker/market/engine.js dosyasını çalıştırır!
// Kullanım: node scripts/backtest.mjs [THYAO,ASELS,TUPRS,BIMAS,KCHOL,AKBNK,GARAN,EREGL,FROTO,TCELL]

import { evaluateInstrument, DEFAULT_WEIGHTS } from "../worker/market/engine.js";

const DEFAULT_SYMBOLS = ["THYAO", "ASELS", "TUPRS", "BIMAS", "KCHOL", "AKBNK", "GARAN", "EREGL", "FROTO", "TCELL"];
const COST_RT = 0.002; // %0,2 komisyon + makas

async function fetch5y(symbol) {
  const sym = symbol === "XU100" ? "XU100.IS" : `${symbol}.IS`;
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=5y&interval=1d&includeAdjustedClose=true`;
  const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
  if (!r.ok) return [];
  const j = await r.json();
  const res = j?.chart?.result?.[0];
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
    out.push({
      bar_date: new Date(res.timestamp[i] * 1000).toISOString().slice(0, 10),
      open, high, low, close, adj_close: adjClose, volume,
    });
  }
  return out;
}

async function main() {
  const syms = process.argv[2] ? process.argv[2].split(",").map((s) => s.trim().toUpperCase()) : DEFAULT_SYMBOLS;
  console.log(`\n📊 Hayye Piyasa 5 Yıllık Geriye Dönük Test (${syms.length} hisse, 20 iş günü ufuk, %0.2 maliyet)`);
  console.log(`⚠️  Not: Mevcut BIST 100 evreni üzerinden hesaplanır (hayatta kalanlar yanılgısı notu).\n`);

  const xuBars = await fetch5y("XU100");
  const xuByDate = new Map(xuBars.map((b, idx) => [b.bar_date, { ...b, idx }]));
  if (xuBars.length < 260) {
    console.error("XU100 5 yıllık verisi alınamadı.");
    process.exit(1);
  }

  let totalAl = 0;
  let hitsAl = 0;
  let sumExcessAl = 0;
  let totalAlma = 0;
  let hitsAlma = 0;

  for (const sym of syms) {
    const bars = await fetch5y(sym);
    if (bars.length < 260) {
      console.log(`- ${sym}: yetersiz veri (${bars.length} gün)`);
      continue;
    }
    let symAl = 0;
    let symHit = 0;
    let prevSig = null;

    // Her 5 işlem gününde bir değerlendir (geleceği görmeden, sadece o güne kadar olan barlar!)
    for (let i = 210; i < bars.length - 21; i += 5) {
      const slice = bars.slice(0, i + 1);
      const curDate = slice[slice.length - 1].bar_date;
      const xuPos = xuByDate.get(curDate);
      if (!xuPos || xuPos.idx < 200 || xuPos.idx + 20 >= xuBars.length) continue;

      const bistSlice = xuBars.slice(0, xuPos.idx + 1);
      const ev = evaluateInstrument({
        bars: slice,
        bistBars: bistSlice,
        prevSignal: prevSig,
        inPortfolio: false,
        weights: DEFAULT_WEIGHTS,
      });
      prevSig = { label: ev.label, score: ev.score, signal_date: curDate, days_held: 5 };

      const p0 = slice[slice.length - 1].adj_close;
      const p20 = bars[i + 20].adj_close;
      const b0 = xuBars[xuPos.idx].adj_close;
      const b20 = xuBars[xuPos.idx + 20].adj_close;
      const stockRet = (p20 - p0) / p0 - COST_RT;
      const bistRet = (b20 - b0) / b0;
      const excessPct = (stockRet - bistRet) * 100;

      if (ev.label === "Al") {
        totalAl++;
        symAl++;
        sumExcessAl += excessPct;
        if (excessPct >= 1.0) {
          hitsAl++;
          symHit++;
        }
      } else {
        totalAlma++;
        if (excessPct <= 3.0) hitsAlma++;
      }
    }
    const symRate = symAl ? ((symHit / symAl) * 100).toFixed(1) : "—";
    console.log(`  ${sym.padEnd(6)} | Al: ${String(symAl).padStart(3)} | İsabet: ${String(symRate).padStart(5)}%`);
  }

  const alRate = totalAl ? ((hitsAl / totalAl) * 100).toFixed(1) : "0.0";
  const avgEx = totalAl ? (sumExcessAl / totalAl).toFixed(2) : "0.00";
  const almaRate = totalAlma ? ((hitsAlma / totalAlma) * 100).toFixed(1) : "0.0";
  console.log(`\n═══════════════════════════════════════════════════`);
  console.log(`✅ TOPLAM 'Al' SİNYALİ  : ${totalAl} (İsabet: %${alRate} | Ort. BIST100 Üstü: ${Number(avgEx) >= 0 ? "+" : ""}${avgEx} puan)`);
  console.log(`🛡️ TOPLAM 'Alma' KARARI : ${totalAlma} (Doğru Sakınma: %${almaRate})`);
  console.log(`═══════════════════════════════════════════════════\n`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
