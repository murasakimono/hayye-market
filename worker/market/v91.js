// Hayye Market v9.1 — KAP/RSS Haber + Workers AI Sınıflandırma, Temel Puan, TEFAS Fonlar & Halka Arz Pisti
import { CORE_BIST_UNIVERSE } from "./routes.js";

const NEWS_RSS_FEEDS = [
  { source: "Bloomberg HT", url: "https://www.bloomberght.com/rss" },
  { source: "Dünya Ekonomi", url: "https://www.dunya.com/rss" },
  { source: "AA Ekonomi", url: "https://www.aa.com.tr/tr/rss/default?cat=ekonomi" },
];

const POPULAR_TEFAS_FUNDS = [
  { symbol: "MAC", name: "Marmara Capital Hisse Senedi Fonu", sector: "Hisse Fonu", katilim: 0 },
  { symbol: "NNF", name: "Hedef Portföy Birinci Hisse Senedi Fonu", sector: "Hisse Fonu", katilim: 0 },
  { symbol: "TI2", name: "İş Portföy BIST 30 Endeksi Hisse Fonu", sector: "Hisse Fonu", katilim: 0 },
  { symbol: "IDH", name: "İş Portföy BIST 100 Dışı Şirketler", sector: "Hisse Fonu", katilim: 0 },
  { symbol: "AFT", name: "Ak Portföy Yeni Teknolojiler Yabancı", sector: "Yabancı Hisse", katilim: 0 },
  { symbol: "YAY", name: "Yapı Kredi Yabancı Teknoloji Sektörü", sector: "Yabancı Hisse", katilim: 0 },
  { symbol: "KPC", name: "Kuveyt Türk Portföy Katılım Hisse", sector: "Katılım Hisse", katilim: 1 },
  { symbol: "PPN", name: "Nurol Portföy Para Piyasası Fonu (PPF)", sector: "Para Piyasası", katilim: 0 },
  { symbol: "ZJB", name: "Ziraat Portföy Altın Katılım Fonu", sector: "Altın Fonu", katilim: 1 },
];

const RULE_TABLE = [
  { re: /bedelsiz\s+sermaye/i, type: "bedelsiz", dir: 0.75, imp: 0.75 },
  { re: /pay\s+geri\s+al[ıi]m/i, type: "geri_alim", dir: 0.7, imp: 0.7 },
  { re: /(?:yeni\s+i[şs]\s+ili[şs]kisi|ihale\s+kazan|s[öo]zle[şs]me\s+imzala|sipari[şs]\s+ald)/i, type: "ihale", dir: 0.7, imp: 0.65 },
  { re: /temett[üu]\s+(?:da[ğg][ıi]t|karar|teklif)/i, type: "temettu", dir: 0.55, imp: 0.55 },
  { re: /bedelli\s+sermaye/i, type: "bedelli", dir: -0.65, imp: 0.7 },
  { re: /(?:spk\s+yapt[ıi]r[ıi]m|i[şs]lem\s+yasa[ğg][ıi]|br[üu]t\s+takas|tek\s+fiyat|tedbir)/i, type: "tedbir", dir: -0.9, imp: 0.85 },
  { re: /ortak\s+pay\s+sat[ıi][şs]/i, type: "ortak_satis", dir: -0.6, imp: 0.65 },
  { re: /(?:faiz\s+indirim|enflasyon\s+d[üu][şs]t[üu]|not\s+art[ıi][şs])/i, type: "makro_pozitif", dir: 0.5, imp: 0.55 },
  { re: /(?:faiz\s+art[ıi]r[ıi]m|enflasyon\s+beklenti\s+[üu]st[üu])/i, type: "makro_negatif", dir: -0.5, imp: 0.55 },
];

function simpleHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

const AI_DAILY_NEURON_CAP = 9500; // H1: Workers Paid günlük 10.000 ücretsiz nöron tavanının güvenli altında kal
const AI_DAILY_CALL_CAP = 150;
const GEMINI_DAILY_CAP = 20;

function estimateModelNeurons(model = "", fallback = 50) {
  const m = String(model || "").toLowerCase();
  if (m.includes("vision") || m.includes("11b")) return 650;
  if (m.includes("8b")) return 45;
  if (m.includes("3b") || m.includes("1b")) return 20;
  return fallback;
}

// H5: Gemini yedek günlük çağrı sınırı
export async function consumeGeminiBudget(db, cap = GEMINI_DAILY_CAP) {
  if (!db) return true;
  const day = new Date().toISOString().slice(0, 10);
  try {
    await db.prepare("INSERT OR IGNORE INTO ai_budget (day, calls, neurons, gemini_calls) VALUES (?1, 0, 0, 0)").bind(day).run();
    const upd = await db
      .prepare("UPDATE ai_budget SET gemini_calls = gemini_calls + 1 WHERE day = ?1 AND gemini_calls < ?2")
      .bind(day, cap)
      .run();
    return Number(upd.meta?.changes || 0) === 1;
  } catch {
    return true;
  }
}

// H1 + H2 + H3: Gerçek nöron bazlı bütçe koruması + Llama 3.2 Vision tek seferlik lisans onayı
export async function runAI(env, model, input, { estNeurons = 0 } = {}) {
  if (!env?.AI || !env?.DB) return null;
  const day = new Date().toISOString().slice(0, 10);
  const cost = estNeurons > 0 ? estNeurons : estimateModelNeurons(model, 50);
  try {
    await env.DB.prepare("INSERT OR IGNORE INTO ai_budget (day, calls, neurons, gemini_calls) VALUES (?1, 0, 0, 0)").bind(day).run();
    const upd = await env.DB.prepare(
      "UPDATE ai_budget SET calls = calls + 1, neurons = neurons + ?1 WHERE day = ?2 AND calls < ?3 AND (neurons + ?1) <= ?4"
    )
      .bind(cost, day, AI_DAILY_CALL_CAP, AI_DAILY_NEURON_CAP)
      .run();
    if (Number(upd.meta?.changes || 0) !== 1) return null;
    try {
      return await env.AI.run(model, input);
    } catch (aiErr) {
      // H3: Llama 3.2 Vision ilk kullanımda lisans onayı ("agree") isterse otomatik onayla ve tekrar dene
      if (/agree|license/i.test(String(aiErr?.message || aiErr))) {
        await env.AI.run(model, { prompt: "agree" }).catch(() => null);
        return await env.AI.run(model, input);
      }
      throw aiErr;
    }
  } catch {
    return null;
  }
}

function stripXml(s) {
  return String(s || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#039;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

const GENERIC_COMPANY_WORDS = new Set([
  "anadolu", "emlak", "türk", "turk", "türkiye", "turkiye", "enerji", "holding",
  "banka", "bankası", "bankasi", "grup", "ticaret", "sanayi", "yatırım", "yatirim",
  "gıda", "gida", "inşaat", "insaat", "çimento", "cimento", "demir", "çelik", "celik",
  "teknoloji", "hava", "yolları", "yollari", "boru", "altın", "altin", "fabrika",
  "fabrikaları", "fabrikalari", "elektrik", "elektronik", "otomotiv", "maden", "madencilik",
  "gübre", "gubre", "doğuş", "dogus", "birleşik", "birlesik", "mağazalar", "magazalar",
  "bisküvi", "biskuvi", "kimya", "cam",
]);

function isNoiseNews(title) {
  return /\b(süper\s+lig|galatasaray|fenerbahçe|beşiktaş|trabzonspor|basketbol|voleybol|euroleague|futbol|maç\s+sonucu|sponsorluk|reklam|ilan)\b/i.test(
    String(title || "")
  );
}

function matchInstrumentInText(text, instruments) {
  if (isNoiseNews(text)) return null;
  const up = String(text || "").toUpperCase();
  const low = String(text || "").toLocaleLowerCase("tr-TR");
  for (const inst of instruments) {
    if (inst.kind !== "stock") continue;
    const symRe = new RegExp(`\\b${inst.symbol}\\b`);
    if (symRe.test(up)) return inst;
    const words = String(inst.name || "")
      .toLocaleLowerCase("tr-TR")
      .replace(/[()]/g, "")
      .split(/\s+/)
      .filter((w) => w.length >= 2);
    // En az iki kelimelik tam kısa ad eşleşmesi (ör. "anadolu efes", "emlak konut", "koç holding")
    if (words.length >= 2) {
      const twoWord = `${words[0]} ${words[1]}`;
      if (twoWord.length >= 7 && low.includes(twoWord)) return inst;
    }
    // Ayırt edici tekil marka (genel sözcük listesinde olmayan >=6 karakter ilk kelime: aselsan, tüpraş, migros, pegasus, turkcell...)
    if (words[0] && words[0].length >= 6 && !GENERIC_COMPANY_WORDS.has(words[0])) {
      const brandRe = new RegExp(`\\b${words[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i");
      if (brandRe.test(low)) return inst;
    }
  }
  return null;
}

export async function refreshMarketNews(env) {
  const db = env.DB;
  const now = new Date().toISOString();
  const insts = (await db.prepare("SELECT id, symbol, name, kind FROM mk_instruments WHERE active = 1").all()).results || [];
  let inserted = 0;
  let aiClassified = 0;

  for (const feed of NEWS_RSS_FEEDS) {
    try {
      const resp = await fetch(feed.url, { headers: { "User-Agent": "Mozilla/5.0" } });
      if (!resp.ok) continue;
      const xml = await resp.text();
      const itemRe = /<item[\s\S]*?<\/item>/gi;
      let m;
      let count = 0;
      while ((m = itemRe.exec(xml)) !== null && count < 18) {
        count++;
        const block = m[0];
        const titleM = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        const linkM = block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
        const pubM = block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i);
        const title = stripXml(titleM?.[1] || "");
        if (title.length < 12 || isNoiseNews(title)) continue;
        const url = stripXml(linkM?.[1] || "");
        const pubIso = pubM?.[1] ? new Date(stripXml(pubM[1])).toISOString() : now;
        const hash = simpleHash(title.toLowerCase().slice(0, 90));

        const exists = await db.prepare("SELECT id FROM mk_news WHERE title_hash = ?1").bind(hash).first();
        if (exists) continue;

        const matchedInst = matchInstrumentInText(title, insts);
        let eventType = "general";
        let direction = 0;
        let impact = 0.25;
        let classifier = "rule";
        let summary = title.slice(0, 140);

        // 1. Önce deterministik kural tablosu
        let ruleHit = false;
        for (const r of RULE_TABLE) {
          if (r.re.test(title)) {
            eventType = r.type;
            direction = r.dir;
            impact = r.imp;
            ruleHit = true;
            break;
          }
        }

        // 2. Kural karar veremediyse ve ilgili hisse varsa Cloudflare Workers AI (D1 günlük 150 çağrı tavanlı)
        if (!ruleHit && matchedInst && env.AI && aiClassified < 6) {
          try {
            const aiResp = await runAI(
              env,
              "@cf/meta/llama-3.1-8b-instruct",
              {
                messages: [
                  {
                    role: "system",
                    content:
                      'Sen BIST finans haber siniflandiricisisin. Sadece saf JSON don: {"event_type":"string","direction":number(-1..1),"impact":number(0..1),"summary":"max 15 kelime Turkce ozet"}. Rakam uydurma.',
                  },
                  { role: "user", content: `Hisse: ${matchedInst.symbol} (${matchedInst.name})\nBaslik: ${title}` },
                ],
                max_tokens: 120,
              },
              { estNeurons: 55 }
            );
            const rawTxt = String(aiResp?.response || "");
            const jM = rawTxt.match(/\{[\s\S]*\}/);
            if (jM) {
              const parsed = JSON.parse(jM[0]);
              eventType = String(parsed.event_type || "general").slice(0, 32);
              direction = Math.max(-1, Math.min(1, Number(parsed.direction || 0)));
              impact = Math.max(0, Math.min(1, Number(parsed.impact || 0.35)));
              if (parsed.summary) summary = String(parsed.summary).slice(0, 140);
              classifier = "workers_ai";
              aiClassified++;
            }
          } catch {}
        }

        await db
          .prepare(
            `INSERT OR IGNORE INTO mk_news
             (instrument_id, source, kap_id, title, event_type, direction, impact, classifier, summary, url, published_at, title_hash)
             VALUES (?1,?2,'',?3,?4,?5,?6,?7,?8,?9,?10,?11)`
          )
          .bind(
            matchedInst ? matchedInst.id : null,
            feed.source,
            title.slice(0, 200),
            eventType,
            direction,
            impact,
            classifier,
            summary,
            url,
            pubIso,
            hash
          )
          .run();
        inserted++;
      }
    } catch {}
  }
  return { ok: true, inserted, ai_classified: aiClassified };
}

// 5 günlük yarı ömürle hisse haber puanı (-100..+100)
export async function computeNewsScoreForInstrument(db, instrumentId) {
  const rows = (
    await db
      .prepare(
        "SELECT direction, impact, published_at FROM mk_news WHERE instrument_id = ?1 AND published_at >= datetime('now', '-20 day') ORDER BY published_at DESC LIMIT 20"
      )
      .bind(instrumentId)
      .all()
  ).results || [];
  if (!rows.length) return null;
  const nowMs = Date.now();
  let weighted = 0;
  for (const r of rows) {
    const ageDays = Math.max(0, (nowMs - Date.parse(r.published_at || "")) / 86400000);
    const decay = Math.pow(0.5, ageDays / 5); // 5 gün yarı ömür
    weighted += Number(r.direction || 0) * Number(r.impact || 0.4) * decay * 75;
  }
  return Math.max(-100, Math.min(100, Math.round(weighted)));
}

// Temel puan hesabı (Yahoo Finance crumb+cookie ile defaultKeyStatistics/financialData)
async function fetchYahooCrumb() {
  try {
    const cRes = await fetch("https://fc.yahoo.com/", {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
      redirect: "manual",
    });
    const setCookie = cRes.headers.get("set-cookie") || "";
    const cookie = setCookie.split(";")[0];
    if (!cookie) return null;
    const crRes = await fetch("https://query1.finance.yahoo.com/v1/test/getcrumb", {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36", Cookie: cookie },
    });
    if (!crRes.ok) return null;
    const crumb = (await crRes.text()).trim();
    if (!crumb || crumb.includes("<")) return null;
    return { cookie, crumb };
  } catch {
    return null;
  }
}

export async function refreshFundamentals(db, limit = 20) {
  return refreshFundamentalsBatch(db, limit);
}

export async function refreshFundamentalsBatch(db, limit = 20) {
  const now = new Date().toISOString();
  const period = `${new Date().getUTCFullYear()}Q${Math.ceil((new Date().getUTCMonth() + 1) / 3)}`;
  const stocks = (
    await db
      .prepare(
        `SELECT i.id, i.symbol, i.sector
         FROM mk_instruments i
         LEFT JOIN mk_fundamentals f ON f.instrument_id = i.id AND f.period = ?1
         WHERE i.kind = 'stock' AND i.active = 1
         ORDER BY (f.id IS NULL) DESC, i.id ASC LIMIT ?2`
      )
      .bind(period, limit)
      .all()
  ).results || [];

  const auth = await fetchYahooCrumb();
  let updated = 0;
  for (const st of stocks) {
    try {
      const crumbQ = auth?.crumb ? `&crumb=${encodeURIComponent(auth.crumb)}` : "";
      const u = `https://query2.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(st.symbol + ".IS")}?modules=defaultKeyStatistics,financialData${crumbQ}`;
      const hdrs = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" };
      if (auth?.cookie) hdrs.Cookie = auth.cookie;
      const r = await fetch(u, { headers: hdrs });
      if (!r.ok) continue;
      const j = await r.json();
      const res = j?.quoteSummary?.result?.[0];
      if (!res) continue;
      const ks = res.defaultKeyStatistics || {};
      const fd = res.financialData || {};
      const pe = Number(ks.forwardPE?.raw || ks.trailingPE?.raw || 0) || null;
      const pb = Number(ks.priceToBook?.raw || 0) || null;
      const roe = fd.returnOnEquity?.raw != null ? Number((fd.returnOnEquity.raw * 100).toFixed(1)) : null;
      const rev = Number(fd.totalRevenue?.raw || 0) || null;
      const ocf = Number(fd.operatingCashflow?.raw || 0) || null;
      const debt = Number(fd.totalDebt?.raw || 0) || null;
      const eq = fd.debtToEquity?.raw && debt ? debt / (fd.debtToEquity.raw / 100) : null;

      await db
        .prepare(
          `INSERT OR REPLACE INTO mk_fundamentals
           (instrument_id, period, announced_at, revenue, net_income, equity, debt, operating_cf, pe_ratio, pb_ratio, roe_pct, created_at)
           VALUES (?1,?2,?3,?4,NULL,?5,?6,?7,?8,?9,?10,?11)`
        )
        .bind(st.id, period, now.slice(0, 10), rev, eq, debt, ocf, pe, pb, roe, now)
        .run();
      updated++;
    } catch {}
  }
  return { ok: true, updated };
}

export async function computeFundamentalScore(db, instrumentId, sector) {
  const row = await db
    .prepare("SELECT * FROM mk_fundamentals WHERE instrument_id = ?1 ORDER BY announced_at DESC LIMIT 1")
    .bind(instrumentId)
    .first();
  if (!row) return null;
  let score = 0;
  const isBank = String(sector || "").toLowerCase().includes("bank");
  // F/K & PD/DD
  if (row.pe_ratio != null && row.pe_ratio > 0) {
    if (row.pe_ratio < (isBank ? 6 : 10)) score += 28;
    else if (row.pe_ratio < (isBank ? 9 : 16)) score += 10;
    else if (row.pe_ratio > 25) score -= 22;
  }
  if (row.pb_ratio != null && row.pb_ratio > 0) {
    if (row.pb_ratio < (isBank ? 1.2 : 1.8)) score += 22;
    else if (row.pb_ratio > 4.5) score -= 18;
  }
  // ROE (politika faizi ~%40 kıyası)
  if (row.roe_pct != null) {
    if (row.roe_pct >= 42) score += 28;
    else if (row.roe_pct >= 25) score += 10;
    else if (row.roe_pct < 15) score -= 24;
  }
  // Borç & Nakit Akışı (bankalarda borç/özkaynak uygulanmaz)
  if (!isBank && row.operating_cf != null) {
    score += row.operating_cf > 0 ? 18 : -20;
  }
  return Math.max(-100, Math.min(100, Math.round(score)));
}

// TEFAS Fonlar
export async function ensurePopularFunds(db) {
  const now = new Date().toISOString();
  await db.batch(
    POPULAR_TEFAS_FUNDS.map((f) =>
      db
        .prepare(
          `INSERT OR IGNORE INTO mk_instruments (symbol, kind, name, sector, index_tags, katilim_ok, active, created_at)
           VALUES (?1,'fund',?2,?3,'TEFAS',?4,1,?5)`
        )
        .bind(f.symbol, f.name, f.sector, f.katilim, now)
    )
  );
}

const TR_MONTHS = {
  ocak: 0, şubat: 1, subat: 1, mart: 2, nisan: 3, mayıs: 4, mayis: 4,
  haziran: 5, temmuz: 6, ağustos: 7, agustos: 7, eylül: 8, eylul: 8,
  ekim: 9, kasım: 10, kasim: 10, aralık: 11, aralik: 11,
};

export function parseTrIpoEndDate(dateTxt) {
  const s = String(dateTxt || "").toLocaleLowerCase("tr-TR");
  const m = s.match(/(\d{1,2})(?:\s*[-–]\s*(\d{1,2}))?(?:\s*[-–]\s*(\d{1,2}))?\s+(ocak|şubat|subat|mart|nisan|mayıs|mayis|haziran|temmuz|ağustos|agustos|eylül|eylul|ekim|kasım|kasim|aralık|aralik)(?:\s+(20\d{2}))?/i);
  if (!m) return null;
  const endDay = Number(m[3] || m[2] || m[1]);
  const monthIdx = TR_MONTHS[m[4]];
  if (monthIdx === undefined) return null;
  const now = new Date();
  const year = m[5] ? Number(m[5]) : now.getUTCFullYear();
  return new Date(Date.UTC(year, monthIdx, endDay));
}

// Halka Arz Pisti (halkarz.com taraması + tarih/yıl bazlı doğru aşama & 3'lü etiket)
export async function refreshIpoRunway(db) {
  const now = new Date().toISOString();
  const todayUtc = Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate());
  let added = 0;
  try {
    const resp = await fetch("https://halkarz.com/", {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Accept-Language": "tr-TR,tr;q=0.9",
      },
    });
    if (resp.ok) {
      const html = await resp.text();
      const cardRe = /<article[^>]*class="[^"]*index-list[^"]*"[^>]*>([\s\S]{0,2500}?)<\/article>/gi;
      let m;
      while ((m = cardRe.exec(html)) !== null && added < 24) {
        const body = m[1];
        const linkM = body.match(/<a[^>]+href="(https:\/\/halkarz\.com\/[^"]+)"[^>]*>/i);
        const titleM = body.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i) || body.match(/title="([^"]{3,120})"/i);
        const symM = body.match(/<span[^>]*class="[^"]*il-bist-kod[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
        const dateM = body.match(/<span[^>]*class="[^"]*il-halka-arz-tarihi[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
        const company = stripXml(titleM?.[1] || "");
        if (company.length < 3) continue;
        const symbol = stripXml(symM?.[1] || "").toUpperCase().slice(0, 10);
        const dateTxt = stripXml(dateM?.[1] || "");
        const low = body.toLowerCase();
        const katilim = /kat[ıi]l[ıi]m\s+endeks/i.test(body) || low.includes("k-badge") ? 1 : 0;

        const parsedEnd = parseTrIpoEndDate(dateTxt);
        const isPast = parsedEnd ? parsedEnd.getTime() < todayUtc : false;
        const daysUntil = parsedEnd ? Math.round((parsedEnd.getTime() - todayUtc) / 86400_000) : null;

        let stage = "taslak";
        if (isPast || low.includes("işlem görm") || low.includes("borsada")) {
          stage = "islem";
        } else if (parsedEnd && daysUntil != null && daysUntil >= 0 && daysUntil <= 10) {
          stage = "talep";
        } else if (low.includes("talep toplan") && !isPast) {
          stage = "talep";
        } else if (low.includes("onay") || (symbol.length >= 4 && !isPast)) {
          stage = "spk_onay";
        }

        // Üçlü etiket: Katıl / Bekle / Katılma
        let label = "Bekle";
        if (stage === "islem") {
          label = "İşlemde";
        } else if (stage === "talep") {
          const isOransal = /oransal/i.test(body);
          label = isOransal && !katilim ? "Katılma" : "Katıl";
        }

        const exists = await db.prepare("SELECT id FROM mk_ipos WHERE company = ?1").bind(company).first();
        if (exists) {
          await db
            .prepare("UPDATE mk_ipos SET symbol = COALESCE(NULLIF(?1,''), symbol), stage = ?2, demand_end = ?3, katilim_ok = ?4, prospectus_url = ?5, label = ?6, updated_at = ?7 WHERE id = ?8")
            .bind(symbol, stage, dateTxt, katilim, linkM?.[1] || "", label, now, exists.id)
            .run();
        } else {
          await db
            .prepare(
              `INSERT INTO mk_ipos (company, symbol, stage, demand_start, demand_end, price_try, total_lots, dist_method, broker, katilim_ok, discount_pct, prospectus_url, label, confidence, updated_at)
               VALUES (?1,?2,?3,'',?4,0,0,'Bireysele Eşit','',?5,0,?6,?7,55,?8)`
            )
            .bind(company, symbol, stage, dateTxt, katilim, linkM?.[1] || "", label, now)
            .run();
        }
        added++;
      }
    }
  } catch {}
  // Eski kayıtların tarihleri geçtiyse onları da "islem"e çek
  try {
    const oldRows = (await db.prepare("SELECT id, demand_end FROM mk_ipos WHERE stage IN ('talep','spk_onay')").all()).results || [];
    for (const r of oldRows) {
      const pe = parseTrIpoEndDate(r.demand_end);
      if (pe && pe.getTime() < todayUtc) {
        await db.prepare("UPDATE mk_ipos SET stage = 'islem', label = 'İşlemde', updated_at = ?1 WHERE id = ?2").bind(now, r.id).run();
      }
    }
  } catch {}
  return { ok: true, count: added };
}

export async function handleMarketV91Routes(request, env, path, method, user, json) {
  if (!path.startsWith("/api/market/")) return null;

  // 0. Günlük AI Bütçe Sayacı (Ayarlar'da görünürlük)
  if (path === "/api/market/ai-budget" && method === "GET") {
    const day = new Date().toISOString().slice(0, 10);
    const row = await env.DB.prepare("SELECT calls, neurons FROM ai_budget WHERE day = ?1").bind(day).first().catch(() => null);
    return json({
      ok: true,
      day,
      calls: Number(row?.calls || 0),
      cap: AI_DAILY_CALL_CAP,
      neurons: Number(row?.neurons || 0),
    });
  }

  // 1. Haber Akışı (KAP + Ekonomi RSS + Workers AI)
  if (path === "/api/market/news" && method === "GET") {
    const rows = (
      await env.DB.prepare(
        `SELECT n.*, i.symbol, i.name as inst_name
         FROM mk_news n LEFT JOIN mk_instruments i ON n.instrument_id = i.id
         ORDER BY n.published_at DESC LIMIT 40`
      ).all()
    ).results || [];
    return json({ ok: true, items: rows });
  }

  if (path === "/api/market/news/refresh" && method === "POST") {
    const nowSec = Math.floor(Date.now() / 1000);
    const rlKey = `mkt_news:${user.id}`;
    const rlRow = await env.DB.prepare("SELECT window_start FROM api_rate_limits WHERE key = ?1").bind(rlKey).first().catch(() => null);
    if (rlRow && nowSec - Number(rlRow.window_start || 0) < 600) {
      const waitMin = Math.ceil((600 - (nowSec - Number(rlRow.window_start || 0))) / 60);
      return json({ error: `Haber taraması 10 dakikada 1 kez tetiklenebilir (${waitMin} dk bekle).` }, 429);
    }
    await env.DB.prepare("INSERT OR REPLACE INTO api_rate_limits (key, count, window_start) VALUES (?1, 1, ?2)").bind(rlKey, nowSec).run().catch(() => {});
    const res = await refreshMarketNews(env);
    return json(res);
  }

  // 2. Temel Veriler Yenileme
  if (path === "/api/market/fundamentals/refresh" && method === "POST") {
    const res = await refreshFundamentalsBatch(env.DB, 20);
    return json(res);
  }

  // 3. TEFAS Fonlar
  if (path === "/api/market/funds" && method === "GET") {
    await ensurePopularFunds(env.DB);
    const rows = (
      await env.DB.prepare(
        `SELECT i.*, s.label, s.score, s.confidence, s.price_try, s.signal_date
         FROM mk_instruments i
         LEFT JOIN (
           SELECT instrument_id, label, score, confidence, price_try, signal_date
           FROM mk_signals WHERE id IN (SELECT MAX(id) FROM mk_signals GROUP BY instrument_id)
         ) s ON i.id = s.instrument_id
         WHERE i.kind = 'fund' AND i.active = 1
         ORDER BY i.symbol ASC`
      ).all()
    ).results || [];
    return json({ ok: true, items: rows });
  }

  // 4. Halka Arz Pisti
  if (path === "/api/market/ipos" && method === "GET") {
    const rows = (await env.DB.prepare("SELECT * FROM mk_ipos ORDER BY updated_at DESC LIMIT 30").all()).results || [];
    return json({ ok: true, items: rows });
  }

  if (path === "/api/market/ipos/refresh" && method === "POST") {
    const res = await refreshIpoRunway(env.DB);
    return json(res);
  }

  return null;
}
