use crate::scraper_engine;
use std::time::{Duration, Instant};

const CLOUD_BASE: &str = "https://hayyemarket.com";

fn load_worker_key() -> String {
    if let Ok(v) = std::env::var("HAYYE_WORKER_KEY") {
        if !v.trim().is_empty() {
            return v.trim().to_string();
        }
    }
    if let Ok(local) = std::env::var("LOCALAPPDATA") {
        let p = std::path::PathBuf::from(local).join("HayyeMarket").join("worker_key.txt");
        if let Ok(txt) = std::fs::read_to_string(p) {
            return txt.trim().to_string();
        }
    }
    String::new()
}

pub fn spawn_cloud_worker() {
    tauri::async_runtime::spawn(async move {
        let worker_key = load_worker_key();
        let mut default_headers = reqwest::header::HeaderMap::new();
        if !worker_key.is_empty() {
            if let Ok(val) = reqwest::header::HeaderValue::from_str(&worker_key) {
                default_headers.insert("X-Worker-Key", val);
            }
        }
        let client = reqwest::Client::builder()
            .default_headers(default_headers)
            .timeout(Duration::from_secs(12))
            .build()
            .unwrap_or_default();

        let mut last_hb = Instant::now() - Duration::from_secs(120);
        let mut last_events_sync = Instant::now() - Duration::from_secs(14400);

        loop {
            if last_hb.elapsed() >= Duration::from_secs(60) {
                last_hb = Instant::now();
                let _ = client
                    .post(format!("{}/api/heartbeat", CLOUD_BASE))
                    .json(&serde_json::json!({
                        "worker_id": "pc",
                        "meta": { "version": "9.4.0" }
                    }))
                    .send()
                    .await;
            }

            // Her 4 saatte bir PC Ev-IP'den Bubilet İstanbul tam kataloğunu tek toplu istekle D1'e aktar
            if last_events_sync.elapsed() >= Duration::from_secs(14400) {
                last_events_sync = Instant::now();
                sync_bubilet_events_to_cloud(&client).await;
            }

            let next_res = client
                .get(format!("{}/api/jobs/next?worker=pc", CLOUD_BASE))
                .send()
                .await;

            let mut did_work = false;
            if let Ok(resp) = next_res {
                if let Ok(j) = resp.json::<serde_json::Value>().await {
                    if let Some(job) = j.get("job").filter(|v| !v.is_null()) {
                        did_work = true;
                        let jid = job["id"].as_i64().unwrap_or(0);
                        let kind = job["kind"].as_str().unwrap_or("").to_string();
                        let payload = job["payload"].clone();
                        if jid > 0 {
                            handle_job(&client, jid, &kind, &payload).await;
                        }
                    }
                }
            }

            let sleep_ms = if did_work { 500 } else { 5000 };
            tokio::time::sleep(Duration::from_millis(sleep_ms)).await;
        }
    });
}

async fn sync_bubilet_events_to_cloud(client: &reqwest::Client) {
    let pages = [
        ("https://www.bubilet.com.tr/istanbul", "konser"),
        ("https://www.bubilet.com.tr/istanbul/etiket/konser", "konser"),
        ("https://www.bubilet.com.tr/istanbul/etiket/tiyatro", "tiyatro"),
        ("https://www.bubilet.com.tr/istanbul/etiket/stand-up", "standup"),
    ];
    let re_card = match regex::Regex::new(r#"(?is)<a[^>]+href="(/istanbul/etkinlik/[^"]+)"[^>]*>(.{0,4500}?)</a>"#) {
        Ok(r) => r,
        Err(_) => return,
    };
    let re_title = regex::Regex::new(r#"(?i)(?:title|aria-label|alt)="([^"]{3,140})""#).ok();
    let re_img = regex::Regex::new(r#"(https://(?:cdn|img|images|media|static)\.bubilet\.com\.tr[^\s"']+)"#).ok();
    let re_img_any = regex::Regex::new(r#"(?i)(?:src|data-src|srcSet)="(https://[^"'\s]+\.(?:jpg|jpeg|png|webp)[^"'\s]*)""#).ok();
    let re_price = regex::Regex::new(r#"(\d{2,5}(?:\.\d{3})?)\s*(?:₺|TL)"#).ok();

    let mut by_rel: std::collections::HashMap<String, usize> = std::collections::HashMap::new();
    let mut events: Vec<serde_json::Value> = Vec::new();

    for (url, default_cat) in pages {
        let Ok(resp) = client
            .get(url)
            .header("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36")
            .send()
            .await
        else {
            continue;
        };
        let Ok(html) = resp.text().await else { continue };
        for cap in re_card.captures_iter(&html) {
            let rel = cap[1].to_string();
            let full = cap[0].to_string();
            let body = cap[2].to_string();
            let body_low = body.to_lowercase();
            if body_low.contains("tükendi")
                || body_low.contains("tukendi")
                || body_low.contains("satış dışı")
                || body_low.contains("sold out")
                || body_low.contains("iptal")
            {
                continue;
            }
            let img = re_img
                .as_ref()
                .and_then(|r| r.captures(&body))
                .or_else(|| re_img_any.as_ref().and_then(|r| r.captures(&body)))
                .map(|c| c[1].replace("&amp;", "&").replace("%2C", ",").replace("width=16", "width=512"))
                .unwrap_or_default();

            if let Some(&idx) = by_rel.get(&rel) {
                if !img.is_empty() && events[idx]["image_url"].as_str().unwrap_or("").is_empty() {
                    events[idx]["image_url"] = serde_json::Value::String(img);
                }
                continue;
            }
            if events.len() >= 120 {
                continue;
            }
            let title = re_title
                .as_ref()
                .and_then(|r| r.captures(&full))
                .map(|c| {
                    c[1].trim()
                        .replace("&quot;", "\"")
                        .replace("&amp;", "&")
                        .replace("&#39;", "'")
                        .replace("&apos;", "'")
                })
                .unwrap_or_default();
            if title.len() < 3 {
                continue;
            }
            let price = re_price
                .as_ref()
                .and_then(|r| r.captures(&body))
                .map(|c| format!("{} ₺", &c[1]))
                .unwrap_or_else(|| "Bubilet'te Gör".to_string());
            let low = title.to_lowercase();
            let cat = if low.contains("stand") || low.contains("komedi") || low.contains("tolgshow") || low.contains("meksika") {
                "standup"
            } else if low.contains("tiyatro") || low.contains("müzikal") || low.contains("oyun") {
                "tiyatro"
            } else {
                default_cat
            };
            let clean_slug: String = rel.chars().filter(|c| c.is_ascii_alphanumeric()).collect();
            let id = format!("cld-bubilet-ist-{}", &clean_slug[..clean_slug.len().min(32)]);
            by_rel.insert(rel.clone(), events.len());
            events.push(serde_json::json!({
                "id": id,
                "title": title,
                "category": cat,
                "city": "İstanbul",
                "venue": "İstanbul",
                "date_label": "Yakında",
                "price_label": price,
                "image_url": img,
                "url": format!("https://www.bubilet.com.tr{}", rel),
                "source": "Bubilet"
            }));
        }
    }

    if !events.is_empty() {
        let _ = client
            .post(format!("{}/api/events/bulk", CLOUD_BASE))
            .json(&serde_json::json!({ "events": events }))
            .send()
            .await;
    }
}

async fn handle_job(client: &reqwest::Client, jid: i64, kind: &str, payload: &serde_json::Value) {
    let complete_url = format!("{}/api/jobs/{}/complete", CLOUD_BASE, jid);

    match kind {
        "search" => {
            let query = payload["query"].as_str().unwrap_or("").trim();
            let items = scraper_engine::search_products_tr(query).await;
            let _ = client
                .post(&complete_url)
                .json(&serde_json::json!({
                    "ok": true,
                    "result": { "items": items }
                }))
                .send()
                .await;
        }
        "scrape_url" | "refresh_product" => {
            let url = payload["url"].as_str().unwrap_or("").trim();
            let pid = payload["product_id"].as_i64();
            match scraper_engine::scrape_product_url(url).await {
                Ok(sc) => {
                    let best = sc
                        .offers
                        .iter()
                        .map(|o| o.2)
                        .filter(|p| *p > 0.0)
                        .fold(f64::INFINITY, f64::min);
                    if best.is_finite() && best > 0.0 {
                        let first_store = sc
                            .offers
                            .first()
                            .map(|o| o.0.clone())
                            .unwrap_or_else(|| "Mağaza".to_string());
                        let offers_json: Vec<serde_json::Value> = sc
                            .offers
                            .iter()
                            .map(|(st, sl, p, u)| {
                                serde_json::json!({
                                    "store_name": st,
                                    "seller_name": sl,
                                    "price_try": p,
                                    "url": u
                                })
                            })
                            .collect();
                        let _ = client
                            .post(&complete_url)
                            .json(&serde_json::json!({
                                "ok": true,
                                "result": {
                                    "title": sc.title,
                                    "image_url": sc.image_url,
                                    "price_try": best,
                                    "store_name": first_store,
                                    "url": url,
                                    "sizes": sc.sizes,
                                    "offers": offers_json,
                                    "source": "pc_ev_ip"
                                }
                            }))
                            .send()
                            .await;
                    } else {
                        // Fiyat alınamadı -> Katman 3 (Brave eklentisi gerçek tarayıcı oturumu)
                        let _ = client
                            .post(&complete_url)
                            .json(&serde_json::json!({
                                "ok": false,
                                "escalate_to_brave": true,
                                "product_id": pid,
                                "error": "PC HTTP fiyat bulamadı — Brave'e aktarıldı"
                            }))
                            .send()
                            .await;
                    }
                }
                Err(e) => {
                    // WAF / 403 / timeout -> Katman 3 (Brave eklentisine yükselt!)
                    let _ = client
                        .post(&complete_url)
                        .json(&serde_json::json!({
                            "ok": false,
                            "escalate_to_brave": true,
                            "product_id": pid,
                            "error": format!("PC WAF/Hata ({}) — Brave'e aktarıldı", e)
                        }))
                        .send()
                        .await;
                }
            }
        }
        "find_stores_pc" => {
            let title = payload["title"].as_str().unwrap_or("").trim();
            let ref_price = payload["ref_price"].as_f64().unwrap_or(0.0);
            let category = payload["category"].as_str().unwrap_or("fashion");
            let primary_url = payload["primary_url"].as_str().unwrap_or("");
            let exclude_host = reqwest::Url::parse(primary_url)
                .ok()
                .and_then(|u| u.host_str().map(|h| h.trim_start_matches("www.").to_lowercase()))
                .unwrap_or_default();

            let mut offers: Vec<serde_json::Value> = Vec::new();
            let mut candidates: Vec<serde_json::Value> = Vec::new();

            // 1. PC Ev-IP'sinden Akakçe & TR mağaza araması (teknoloji/ev/kozmetik için harika)
            if category != "fashion" && title.len() >= 4 {
                let items = scraper_engine::search_products_tr(title).await;
                for it in items.into_iter().take(6) {
                    if it.price_try <= 0.0 || it.url.is_empty() { continue; }
                    if ref_price > 0.0 && (it.price_try < ref_price * 0.5 || it.price_try > ref_price * 2.0) { continue; }
                    candidates.push(serde_json::json!({
                        "store_name": it.store_name,
                        "title": it.title,
                        "price_try": it.price_try,
                        "url": it.url
                    }));
                }
            }

            // 2. PC Ev-IP'sinden DuckDuckGo TR araması (Hepsiburada + markanın kendi sitesi — Cloudflare IP bloku yok!)
            let clean_q: String = title.chars().take(70).collect();
            let ddg_url = reqwest::Url::parse_with_params(
                "https://html.duckduckgo.com/html/",
                &[("q", format!("{} fiyat", clean_q))],
            )
            .map(|u| u.to_string())
            .unwrap_or_default();
            if !ddg_url.is_empty() {
            if let Ok(resp) = client
                .get(&ddg_url)
                .header("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36")
                .header("Accept-Language", "tr-TR,tr;q=0.9")
                .send()
                .await
            {
                if let Ok(html) = resp.text().await {
                    let re = regex::Regex::new(r#"class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)</a>"#).ok();
                    if let Some(re) = re {
                        let tag_re = regex::Regex::new(r"<[^>]+>").unwrap();
                        let mut seen_hosts = std::collections::HashSet::new();
                        if !exclude_host.is_empty() { seen_hosts.insert(exclude_host.clone()); }
                        for cap in re.captures_iter(&html).take(12) {
                            let raw_href = cap.get(1).map(|m| m.as_str()).unwrap_or("");
                            let raw_title = cap.get(2).map(|m| m.as_str()).unwrap_or("");
                            let decoded_url = if let Some(pos) = raw_href.find("uddg=") {
                                let part = &raw_href[pos + 5..];
                                let end = part.find('&').unwrap_or(part.len());
                                percent_decode(&part[..end])
                            } else {
                                raw_href.to_string()
                            };
                            if !decoded_url.starts_with("http") { continue; }
                            let host = reqwest::Url::parse(&decoded_url)
                                .ok()
                                .and_then(|u| u.host_str().map(|h| h.trim_start_matches("www.").to_lowercase()))
                                .unwrap_or_default();
                            if host.is_empty() || seen_hosts.contains(&host) { continue; }
                            if host.contains("google.") || host.contains("youtube.") || host.contains("instagram.") || host.contains("tiktok.") || host.contains("pinterest.") || host.contains("sikayetvar.") {
                                continue;
                            }
                            seen_hosts.insert(host.clone());
                            let clean_t = tag_re.replace_all(raw_title, "").trim().to_string();
                            candidates.push(serde_json::json!({
                                "store_name": host,
                                "title": clean_t,
                                "price_try": 0,
                                "url": decoded_url
                            }));
                            if candidates.len() >= 6 { break; }
                        }
                    }
                }
            }
            }

            // İlk 2 adaydan açık olanları hızlıca tarayıp doğrudan offers'a ekle
            for c in candidates.iter().take(2) {
                let u = c["url"].as_str().unwrap_or("");
                if u.is_empty() { continue; }
                if let Ok(sr) = scraper_engine::scrape_product_url(u).await {
                    if let Some((st, sl, p, offer_u)) = sr
                        .offers
                        .iter()
                        .filter(|o| o.2 > 0.0)
                        .min_by(|a, b| a.2.partial_cmp(&b.2).unwrap_or(std::cmp::Ordering::Equal))
                    {
                        if ref_price == 0.0 || (*p >= ref_price * 0.55 && *p <= ref_price * 1.9) {
                            offers.push(serde_json::json!({
                                "store_name": st,
                                "seller_name": sl,
                                "price_try": p,
                                "url": if offer_u.is_empty() { u } else { offer_u.as_str() },
                                "in_stock": 1,
                                "stock_status": "in_stock"
                            }));
                        }
                    }
                }
            }

            let _ = client
                .post(&complete_url)
                .json(&serde_json::json!({
                    "ok": true,
                    "result": { "offers": offers, "candidates": candidates }
                }))
                .send()
                .await;
        }
        "cross_store" => {
            let model = payload["model_code"].as_str().unwrap_or("").trim();
            if model.len() >= 3 {
                let items = scraper_engine::search_products_tr(model).await;
                let offers: Vec<serde_json::Value> = items
                    .into_iter()
                    .filter(|i| i.price_try > 0.0)
                    .take(6)
                    .map(|i| {
                        serde_json::json!({
                            "store_name": i.store_name,
                            "seller_name": i.source,
                            "price_try": i.price_try,
                            "url": i.url
                        })
                    })
                    .collect();
                let _ = client
                    .post(&complete_url)
                    .json(&serde_json::json!({
                        "ok": true,
                        "result": { "offers": offers }
                    }))
                    .send()
                    .await;
            } else {
                let _ = client
                    .post(&complete_url)
                    .json(&serde_json::json!({ "ok": false, "error": "Model kodu yok" }))
                    .send()
                    .await;
            }
        }
        _ => {
            let _ = client
                .post(&complete_url)
                .json(&serde_json::json!({ "ok": false, "error": "Bilinmeyen iş türü" }))
                .send()
                .await;
        }
    }
}

fn percent_decode(s: &str) -> String {
    let bytes = s.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Ok(hex) = std::str::from_utf8(&bytes[i + 1..i + 3]) {
                if let Ok(val) = u8::from_str_radix(hex, 16) {
                    out.push(val);
                    i += 3;
                    continue;
                }
            }
        } else if bytes[i] == b'+' {
            out.push(b' ');
            i += 1;
            continue;
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}
