// Hayye Market v10.0.0 — Gerçek VAPID + RFC 8291 (aes128gcm) Web Push Gönderici (Zero-dependency Web Crypto)

function b64uEncode(bytes) {
  let bin = "";
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < u8.length; i++) bin += String.fromCharCode(u8[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function b64uDecode(str) {
  const pad = "=".repeat((4 - (str.length % 4)) % 4);
  const b64 = (str + pad).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function concatBytes(...arrays) {
  const total = arrays.reduce((a, b) => a + b.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const a of arrays) {
    out.set(a, off);
    off += a.length;
  }
  return out;
}

async function hkdf(salt, ikm, info, length) {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "HKDF", hash: "SHA-256", salt, info },
    key,
    length * 8
  );
  return new Uint8Array(bits);
}

async function createVapidJwt(audience, subject, publicKeyB64u, privateKeyB64u) {
  const pubBytes = b64uDecode(publicKeyB64u);
  if (pubBytes.length !== 65 || pubBytes[0] !== 0x04) {
    throw new Error("Invalid VAPID public key");
  }
  const x = b64uEncode(pubBytes.slice(1, 33));
  const y = b64uEncode(pubBytes.slice(33, 65));
  const d = privateKeyB64u.trim();

  const privKey = await crypto.subtle.importKey(
    "jwk",
    { kty: "EC", crv: "P-256", x, y, d },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );

  const enc = new TextEncoder();
  const header = b64uEncode(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const payload = b64uEncode(enc.encode(JSON.stringify({ aud: audience, exp, sub: subject })));
  const unsigned = `${header}.${payload}`;
  const sig = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    privKey,
    enc.encode(unsigned)
  );
  return `${unsigned}.${b64uEncode(new Uint8Array(sig))}`;
}

async function encryptPayloadAes128Gcm(userPubB64u, userAuthB64u, plaintextStr) {
  const uaPubBytes = b64uDecode(userPubB64u);
  const authSecret = b64uDecode(userAuthB64u);

  const uaPubKey = await crypto.subtle.importKey(
    "raw",
    uaPubBytes,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    []
  );

  const asKeyPair = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"]
  );
  const asPubBytes = new Uint8Array(await crypto.subtle.exportKey("raw", asKeyPair.publicKey));
  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: "ECDH", public: uaPubKey }, asKeyPair.privateKey, 256)
  );

  const enc = new TextEncoder();
  const keyInfo = concatBytes(enc.encode("WebPush: info\0"), uaPubBytes, asPubBytes);
  const ikm = await hkdf(authSecret, ecdhSecret, keyInfo, 32);

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);

  const aesKey = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const plaintext = concatBytes(enc.encode(plaintextStr), new Uint8Array([0x02]));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aesKey, plaintext)
  );

  // RFC 8188 header: salt(16) || rs(4, big-endian 4096) || idlen(1, 65) || keyid(65)
  const rs = new Uint8Array([0x00, 0x00, 0x10, 0x00]);
  const idlen = new Uint8Array([asPubBytes.length]);
  return concatBytes(salt, rs, idlen, asPubBytes, ciphertext);
}

export async function sendWebPush(env, sub, payloadObj) {
  const pub = String(env?.VAPID_PUBLIC_KEY || "").trim();
  const priv = String(env?.VAPID_PRIVATE_KEY || "").trim();
  if (!pub || !priv || !sub?.endpoint) return { ok: false, skipped: true };

  try {
    const endpointUrl = new URL(sub.endpoint);
    const audience = `${endpointUrl.protocol}//${endpointUrl.host}`;
    const jwt = await createVapidJwt(audience, "mailto:info@murasakimono.com", pub, priv);
    const headers = {
      TTL: "86400",
      Authorization: `vapid t=${jwt}, k=${pub}`,
    };

    let body = null;
    if (sub.p256dh && sub.auth) {
      body = await encryptPayloadAes128Gcm(sub.p256dh, sub.auth, JSON.stringify(payloadObj));
      headers["Content-Encoding"] = "aes128gcm";
      headers["Content-Type"] = "application/octet-stream";
    }

    const r = await fetch(sub.endpoint, { method: "POST", headers, body });
    if (r.status === 404 || r.status === 410) {
      return { ok: false, gone: true, status: r.status };
    }
    return { ok: r.ok, status: r.status };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

export async function sendWebPushToUser(env, userId, title, body, url = "https://hayyemarket.com") {
  if (!env?.DB || !env?.VAPID_PUBLIC_KEY || !env?.VAPID_PRIVATE_KEY) return 0;
  const subs = (
    await env.DB.prepare("SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?1")
      .bind(userId)
      .all()
  ).results || [];
  let sent = 0;
  for (const s of subs) {
    const res = await sendWebPush(env, s, { title, body, url });
    if (res.ok) sent++;
    else if (res.gone) {
      await env.DB.prepare("DELETE FROM push_subscriptions WHERE id = ?1").bind(s.id).run().catch(() => {});
    }
  }
  return sent;
}
