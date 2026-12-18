# Hayye Market — Agent & Build Rules

- **Proje Defteri (Compaction/Yeni Sohbet Kuralı):** Her yeni sohbette veya sıkıştırma sonrası önce `C:\Users\fluvoksamine\Scripts\projeler\hayye-market.md` dosyasını oku; her sürüm ve karar sonrası anında güncelle.
- **Canlı Mimari:** Cloudflare Workers + D1 (`hayye-market-db`, ID `73ba1d40-e496-4912-963c-48e7c4eeae51`) + Assets (`https://hayyemarket.com`), PC Tauri `.exe` (`C:\Users\fluvoksamine\AppData\Local\Hayye Market\hayye-market.exe`, yerel köprü `127.0.0.1:47821`), Brave eklentisi (`extension/`, sabit ID `nfgopafgkabaajafjkknjjccamknaebl`).
- **Build & Deploy Sırası (KRİTİK):** `wrangler deploy` ile `npm run tauri build` ASLA aynı anda paralel çalıştırılmaz (`vite build` `dist/` klasörünü siler). Her zaman sırayla:
  1. `npm run build` (`tsc && vite build`)
  2. `Copy-Item public\_headers dist\_headers -Force`
  3. `C:\Users\fluvoksamine\Projeler\begod\node_modules\.bin\wrangler.cmd deploy`
  4. Canlı doğrulama: `https://hayyemarket.com/ping` + D1 kontrolü
  5. `npm run tauri build` → `hayye-market.exe` kurulumu → `http://127.0.0.1:47821/ping` doğrulaması
  6. GitHub Release (`gh release create vX.Y.Z ...`) + Brave eklentisinde değişiklik varsa kullanıcıya açıkça bildir.
- **Cron Kuralı:** Cloudflare Cron Triggers'ta haftanın günleri `MON-FRI` yazılır (`1-5` Pazar–Perşembe demektir, Cuma'yı atlar!).
- **Güvenlik & Gizlilik:**
  - Secret'lar yalnızca `wrangler secret put` ile girilir; kod içine gömülmez.
  - Partner izolasyonu (`visibleWs`) ve admin-only uçlar (`/api/admin/partner-taste`, `gift_reserved_by`) asla bozulmaz.
  - Kasıtlı korumalar: Brave köprüsü, `HAYYE-DOST` davet kodu ve eklenti `manifest.json` sabit `key` alanına dokunma.
- **Git Kuralı:** Tek yazar Metehan (`murasakimono`); commit mesajlarına AI co-author satırı ekleme.
- **İstenmeyenler (Önerme / Ekleme):** `trycloudflare.com` tüneli, 14 gün iade/pişmanlık kalkanı, 24 saat soğutma, Alman usulü hesap bölücü, grup çarkı, sanal kabin, Hayye Wrapped, sesli okuma/TTS, oyunlaştırılmış borsa/bahis.
