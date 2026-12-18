const BRIDGE = 'http://127.0.0.1:47821';
const CLOUD = 'https://hayyemarket.com';
let pageProduct = null;
const selectedSizes = new Set();

function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function syncThemeAndWatchlist() {
  const conn = document.getElementById('conn');
  try {
    const st = await chrome.storage.local.get(['hayye_auth_token']).catch(() => ({}));
    const tok = String(st?.hayye_auth_token || '').trim();
    const headers = tok ? { Authorization: `Bearer ${tok}` } : {};
    const [pRes, listRes] = await Promise.all([
      fetch(`${CLOUD}/ping`),
      fetch(`${CLOUD}/api/products`, { headers }),
    ]);
    const p = await pRes.json();
    conn.textContent = `Bulut v${p.version} ✓`;
    conn.className = 'pill ok';
    const wEl = document.getElementById('watch');
    if (listRes.status === 401) {
      wEl.innerHTML = '<div style="font-size:11px;color:var(--muted)">Listeyi görmek için hayyemarket.com hesabınla giriş yap.</div>';
      return;
    }
    const list = await listRes.json();
    if (!Array.isArray(list) || !list.length) {
      wEl.innerHTML = '<div style="font-size:11px;color:var(--muted)">Henüz ürün yok.</div>';
    } else {
      wEl.innerHTML = list.slice(0, 8).map(item =>
        `<div class="w-item"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(item.title)}</span><strong style="font-family:monospace;color:var(--acc);flex-shrink:0">${Math.round(item.best_new_try || 0).toLocaleString('tr-TR')} ₺</strong></div>`
      ).join('');
    }
  } catch {
    conn.textContent = 'Bağlantı Yok';
  }
}

async function startVisualPicker() {
  const msg = document.getElementById('msg');
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  msg.textContent = 'Sayfada takip etmek istediğin fiyatın üstüne tıkla...';
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: () => {
      if (window.__hayyePickerActive) return;
      window.__hayyePickerActive = true;
      let prev = null;
      const onMove = (e) => {
        if (prev) prev.style.outline = '';
        prev = e.target;
        prev.style.outline = '2px solid #10B981';
      };
      const onClick = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        document.removeEventListener('mousemove', onMove, true);
        document.removeEventListener('click', onClick, true);
        window.__hayyePickerActive = false;
        if (prev) prev.style.outline = '';
        const el = e.target;
        const txt = (el.textContent || '').trim();
        const m = txt.replace(/[^\d.,]/g, '');
        const norm = m.includes(',') && m.includes('.') ? m.replace(/\./g,'').replace(',','.') : m.includes(',') ? m.replace(',','.') : m.replace(/\./g,'');
        const price = parseFloat(norm) || 0;
        const sel = el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.className ? '.' + String(el.className).trim().split(/\s+/).slice(0,2).join('.') : '');
        const title = (document.querySelector('h1')?.textContent || document.title || '').trim();
        const img = document.querySelector('meta[property="og:image"]')?.content || '';
        const store = location.hostname.replace(/^www\./,'').split('.')[0];
        const payload = { title, url: location.href, primary_url: location.href, price_try: price, store_name: store, image_url: img, custom_css_selector: sel, source: 'brave_picker' };
        await fetch('https://hayyemarket.com/api/sync/push', {
          method: 'POST', headers: {'Content-Type':'application/json'},
          body: JSON.stringify({ products: [payload] })
        }).catch(() => {});
        await fetch('http://127.0.0.1:47821/ingest/product', {
          method: 'POST', headers: {'Content-Type':'application/json'},
          body: JSON.stringify(payload)
        }).catch(() => {});
        alert(`Hayye Market: Fiyat buluta + PC'ye kilitlendi (${Math.round(price).toLocaleString('tr-TR')} ₺)`);
      };
      document.addEventListener('mousemove', onMove, true);
      document.addEventListener('click', onClick, true);
    },
  });
}

async function inspectActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const box = document.getElementById('current');
  if (!tab?.id) return;
  chrome.tabs.sendMessage(tab.id, { type: 'GET_PAGE_INFO' }, (res) => {
    if (chrome.runtime.lastError || !res?.product?.title) {
      box.innerHTML = `
        <div style="font-size:12px;color:var(--muted);line-height:1.5">Bu sitede otomatik ürün algılanmadı — ama <strong>Görsel Fiyat Seçici</strong> ile dünyadaki herhangi bir sitenin fiyatını tıklayıp takibe alabilirsin.</div>
        <button id="vpick" class="btn">🎯 Görsel Fiyat Seç (Her Site)</button>
      `;
      document.getElementById('vpick').onclick = startVisualPicker;
      return;
    }
    pageProduct = res.product;
    selectedSizes.clear();
    const sizesHtml = (pageProduct.sizes || [])
      .map(s => `<button class="sz ${s.in_stock ? '' : 'out'}" data-sz="${esc(s.size)}">${esc(s.size)}</button>`)
      .join('');
    box.innerHTML = `
      <div class="title">${esc(pageProduct.title)}</div>
      <div class="price">${pageProduct.price_try > 0 ? Math.round(pageProduct.price_try).toLocaleString('tr-TR') + ' ₺' : 'Fiyat algılanmadı'}</div>
      ${sizesHtml ? `<span class="lbl">Alarm Kurulacak Bedenler:</span><div class="sizes">${sizesHtml}</div>` : ''}
      <label class="lbl">Hedef Fiyat Alarmı (₺)</label>
      <input id="target" type="number" placeholder="${pageProduct.price_try ? Math.round(pageProduct.price_try * 0.85) : 'Örn. 1500'}" />
      <button id="save" class="btn">Hayye Market’e Kaydet</button>
      <button id="vpick" class="btn-sec">🎯 Fiyatı Elle Seç (Visual Selector)</button>
    `;
    box.querySelectorAll('.sz').forEach(b => {
      b.onclick = () => {
        const sz = b.dataset.sz;
        if (selectedSizes.has(sz)) { selectedSizes.delete(sz); b.classList.remove('sel'); }
        else { selectedSizes.add(sz); b.classList.add('sel'); }
      };
    });
    document.getElementById('vpick').onclick = startVisualPicker;
    document.getElementById('save').onclick = async () => {
      const targetVal = parseFloat(document.getElementById('target').value);
      const msg = document.getElementById('msg');
      msg.textContent = 'Kaydediliyor...';
      try {
        const bodyObj = {
          ...pageProduct,
          primary_url: pageProduct.url,
          tracked_sizes: Array.from(selectedSizes).join(', '),
          target_price_try: Number.isFinite(targetVal) && targetVal > 0 ? targetVal : null,
          source: 'brave_sidepanel',
        };
        const st = await chrome.storage.local.get(['hayye_auth_token', 'hayye_worker_key']).catch(() => ({}));
        const tok = String(st?.hayye_auth_token || '').trim();
        const wkey = String(st?.hayye_worker_key || '').trim();
        const headers = { 'Content-Type': 'application/json' };
        if (tok) headers['Authorization'] = `Bearer ${tok}`;
        if (wkey) headers['X-Worker-Key'] = wkey;
        const cloudRes = tok
          ? await fetch(`${CLOUD}/api/track-url`, {
              method: 'POST', headers,
              body: JSON.stringify({ folderId: 1, url: pageProduct.url }),
            })
          : await fetch(`${CLOUD}/api/sync/push`, {
              method: 'POST', headers,
              body: JSON.stringify({ products: [bodyObj] }),
            });
        const d = await cloudRes.json().catch(() => ({}));
        if (!cloudRes.ok) {
          msg.textContent = cloudRes.status === 401 ? 'Önce aşağıdan giriş yap veya Worker Anahtarı gir!' : (d.error || 'Hata');
          return;
        }
        msg.textContent = '✓ Buluta (D1) kaydedildi!';
        syncThemeAndWatchlist();
      } catch {
        msg.textContent = 'Bulut bağlantısı kurulamadı.';
      }
    };
  });
}

async function initAuthControls() {
  const st = await chrome.storage.local.get(['hayye_worker_key', 'hayye_auth_token']).catch(() => ({}));
  const wkEl = document.getElementById('workerKeyInput');
  if (wkEl && st?.hayye_worker_key) wkEl.value = st.hayye_worker_key;
  if (!st?.hayye_auth_token && !st?.hayye_worker_key) {
    const card = document.getElementById('authCard');
    if (card) card.open = true;
  }
  const loginBtn = document.getElementById('loginBtn');
  if (loginBtn) {
    loginBtn.onclick = async () => {
      const msg = document.getElementById('msg');
      const username = (document.getElementById('loginUser')?.value || '').trim();
      const password = document.getElementById('loginPass')?.value || '';
      if (!username || !password) { msg.textContent = 'Kullanıcı adı ve şifre gir.'; return; }
      msg.textContent = 'Giriş yapılıyor...';
      try {
        const r = await fetch(`${CLOUD}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        });
        const j = await r.json();
        if (!r.ok || !j.token) { msg.textContent = j.error || 'Giriş başarısız.'; return; }
        await chrome.storage.local.set({ hayye_auth_token: j.token });
        msg.textContent = `Giriş yapıldı: ${j.user?.display_name || username} ✓`;
        syncThemeAndWatchlist();
      } catch {
        msg.textContent = 'Sunucuya erişilemedi.';
      }
    };
  }
  const saveKeyBtn = document.getElementById('saveKeyBtn');
  if (saveKeyBtn) {
    saveKeyBtn.onclick = async () => {
      const val = (document.getElementById('workerKeyInput')?.value || '').trim();
      await chrome.storage.local.set({ hayye_worker_key: val });
      document.getElementById('msg').textContent = val ? 'Worker anahtarı kaydedildi ✓' : 'Worker anahtarı temizlendi.';
    };
  }
}

initAuthControls();
chrome.tabs.onActivated.addListener(() => { inspectActiveTab(); syncThemeAndWatchlist(); });
chrome.tabs.onUpdated.addListener((_id, info) => { if (info.status === 'complete') inspectActiveTab(); });

syncThemeAndWatchlist();
inspectActiveTab();
