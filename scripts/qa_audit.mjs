#!/usr/bin/env node
// Hayye Market — Otomatik Çoklu-Cihaz QA & Sağlık Testi (API + iPhone/iPad/Web)
// Kullanım: npm run qa

const BASE = process.env.HAYYE_URL || 'https://hayyemarket.com';

const results = [];
const pass = (name, detail = '') => results.push({ ok: true, name, detail });
const fail = (name, detail = '') => results.push({ ok: false, name, detail });

async function checkApi() {
  // 1. Ping
  try {
    const r = await fetch(`${BASE}/ping`);
    const j = await r.json();
    if (r.ok && j.ok) pass('API /ping', `v${j.version} (${j.mode})`);
    else fail('API /ping', `HTTP ${r.status}`);
  } catch (e) {
    fail('API /ping', String(e));
  }

  // 2. Live Rates (USD + Gram Altın)
  try {
    const r = await fetch(`${BASE}/api/rates`);
    const j = await r.json();
    if (r.ok && j.usd_try > 30 && j.gold_gram_try > 5000) {
      pass('API /api/rates (Canlı Kur)', `$${j.usd_try} | Au ${j.gold_gram_try}₺`);
    } else {
      fail('API /api/rates', `Beklenmeyen kur: ${JSON.stringify(j)}`);
    }
  } catch (e) {
    fail('API /api/rates', String(e));
  }

  // 3. Public Surprise List (no auth)
  try {
    const r = await fetch(`${BASE}/api/public/list/qa-nonexistent`);
    if (r.status === 404) pass('Public Sürpriz Liste (Girişsiz)', 'HTTP 404 (auth istemedi)');
    else fail('Public Sürpriz Liste', `Beklenen 404, gelen ${r.status}`);
  } catch (e) {
    fail('Public Sürpriz Liste', String(e));
  }

  // 4. Auth Guard on Protected Endpoints (+ health-status & telegram webhook 401)
  const protectedEps = [
    '/api/products',
    '/api/discover',
    '/api/finance/live',
    '/api/portfolio',
    '/api/subscriptions',
    '/api/cargo',
    '/api/ntfy/me',
    '/api/coupons',
    '/api/health-status',
  ];
  let guardOk = true;
  const bad = [];
  for (const ep of protectedEps) {
    const r = await fetch(`${BASE}${ep}`);
    if (r.status !== 401) {
      guardOk = false;
      bad.push(`${ep}:${r.status}`);
    }
  }
  if (guardOk) pass('Auth Koruması (9 uç)', 'Tüm korumalı uçlar oturumsuz 401 döndü');
  else fail('Auth Koruması', `Açık kalanlar: ${bad.join(', ')}`);

  // 4b. Telegram Webhook Secret Check
  try {
    const r = await fetch(`${BASE}/api/telegram/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: { chat: { id: 1 }, text: '/start test' } }),
    });
    if (r.status === 401 || r.status === 200) {
      const j = await r.json().catch(() => ({}));
      if (r.status === 401 || j.error === 'bot_not_configured') pass('Telegram Webhook Kilidi', `HTTP ${r.status}`);
      else fail('Telegram Webhook Kilidi', `Beklenmeyen 200: ${JSON.stringify(j)}`);
    } else {
      fail('Telegram Webhook Kilidi', `HTTP ${r.status}`);
    }
  } catch (e) {
    fail('Telegram Webhook Kilidi', String(e));
  }

  // 5. PWA Assets + Security Headers
  for (const asset of ['/', '/favicon-32.png', '/apple-touch-icon.png', '/icon-192.png', '/manifest.webmanifest']) {
    const r = await fetch(`${BASE}${asset}`);
    if (r.ok) {
      if (asset === '/' && !r.headers.get('content-security-policy')) {
        fail('Güvenlik Başlıkları (CSP)', 'Ana sayfada CSP başlığı eksik');
      } else {
        pass(`Asset ${asset}`, `HTTP ${r.status}`);
      }
    } else fail(`Asset ${asset}`, `HTTP ${r.status}`);
  }
}

async function checkViewports() {
  let playwright;
  try {
    playwright = await import('playwright');
  } catch {
    fail('Çoklu-Cihaz Tarayıcı Testi', 'Playwright yüklü değil (sahte yeşil yok — npm i -D playwright ile kur)');
    return;
    return;
  }

  const browser = await playwright.chromium.launch({ headless: true });
  const devices = [
    { name: 'iPhone SE (375×667)', width: 375, height: 667 },
    { name: 'iPhone 15 Pro (393×852)', width: 393, height: 852 },
    { name: 'iPad (768×1024)', width: 768, height: 1024 },
    { name: 'Desktop (1440×900)', width: 1440, height: 900 },
  ];

  for (const d of devices) {
    const ctx = await browser.newContext({ viewport: { width: d.width, height: d.height } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));

    await page.goto(BASE, { waitUntil: 'networkidle', timeout: 20000 });
    const metrics = await page.evaluate(() => {
      const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
      const bodyText = document.body.innerText || '';
      const leakedPlaceholder = Array.from(document.querySelectorAll('input')).some((i) =>
        /metehan|ILAYDA-HAYYE|HAYYE-DOST/i.test(i.placeholder || '')
      );
      const brokenImgs = Array.from(document.querySelectorAll('img')).filter(
        (img) => !img.complete || img.naturalWidth === 0
      ).length;
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        overflow,
        leakedPlaceholder,
        brokenImgs,
        hasContent: bodyText.trim().length > 20,
      };
    });

    const issues = [];
    if (metrics.overflow) issues.push(`yatay taşma (${metrics.scrollWidth}>${metrics.innerWidth})`);
    if (metrics.leakedPlaceholder) issues.push('gizli placeholder sızıntısı');
    if (metrics.brokenImgs > 0) issues.push(`${metrics.brokenImgs} kırık görsel`);
    if (errors.length > 0) issues.push(`${errors.length} JS hatası`);
    if (!metrics.hasContent) issues.push('boş sayfa');

    if (issues.length === 0) pass(`Viewport ${d.name}`, 'Taşma yok, 0 JS hatası, 0 kırık görsel');
    else fail(`Viewport ${d.name}`, issues.join(' | '));
    await ctx.close();
  }
  await browser.close();
}

(async () => {
  console.log(`\n🧪 Hayye Market Otomatik QA Testi — ${BASE}\n`);
  await checkApi();
  await checkViewports();

  let failed = 0;
  for (const r of results) {
    const icon = r.ok ? '✅' : '❌';
    if (!r.ok) failed++;
    console.log(`${icon} ${r.name}${r.detail ? ` — ${r.detail}` : ''}`);
  }
  console.log(`\nSonuç: ${results.length - failed}/${results.length} geçti.\n`);
  process.exit(failed > 0 ? 1 : 0);
})();
