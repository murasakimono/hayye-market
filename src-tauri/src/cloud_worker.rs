use crate::scraper_engine;
use std::time::{Duration, Instant};

const CLOUD_BASE: &str = "https://hayye-market.kami-metehan.workers.dev";

pub fn spawn_cloud_worker() {
    tauri::async_runtime::spawn(async move {
        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(12))
            .build()
            .unwrap_or_default();

        let mut last_hb = Instant::now() - Duration::from_secs(60);

        loop {
            if last_hb.elapsed() >= Duration::from_secs(20) {
                last_hb = Instant::now();
                let _ = client
                    .post(format!("{}/api/heartbeat", CLOUD_BASE))
                    .json(&serde_json::json!({
                        "worker_id": "pc",
                        "meta": { "version": "5.0.0" }
                    }))
                    .send()
                    .await;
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

            let sleep_ms = if did_work { 300 } else { 2200 };
            tokio::time::sleep(Duration::from_millis(sleep_ms)).await;
        }
    });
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
