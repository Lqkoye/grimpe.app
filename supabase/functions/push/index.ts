// Nobbo · fonction serveur « push » : envoie les notifications en attente dans push_queue.
// Appelée par la base (pg_net, dès qu'une notification entre dans la file) et par la tâche planifiée chaque minute.
// Web Push (navigateur, PWA) avec VAPID ; Android natif (« fcm:<jeton> ») avec Firebase Cloud Messaging v1 ;
// iPhone natif (« apns:<jeton> ») avec APNs si les clés sont fournies.
//
// Secrets (supabase secrets set …) :
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:toi@exemple.fr) — la clé publique va aussi dans nobo-push.js
//   FCM_SERVICE_ACCOUNT (JSON du compte de service Firebase, pour l'appli Android) — facultatif
//   APNS_KEY_ID, APNS_TEAM_ID, APNS_KEY (contenu du .p8), APNS_TOPIC (identifiant de l'appli), APNS_SANDBOX=1 — facultatif
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(URL_, SERVICE, { auth: { persistSession: false } });

const VAPID_PUBLIC = Deno.env.get("VAPID_PUBLIC_KEY");
const VAPID_PRIVATE = Deno.env.get("VAPID_PRIVATE_KEY");
if (VAPID_PUBLIC && VAPID_PRIVATE) {
  webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT") ?? "mailto:contact@example.com", VAPID_PUBLIC, VAPID_PRIVATE);
}

type Item = { id: number; user_id: string; cat: string; title: string; body: string; url: string; tag: string | null; chat: string | null; tries: number };
type Sub = { endpoint: string; user_id: string; p256dh: string | null; auth: string | null };

/* ---------- Jetons signés (FCM : RS256, APNs : ES256) ---------- */
const b64url = (data: Uint8Array | string) =>
  btoa(typeof data === "string" ? data : String.fromCharCode(...data)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const pemBytes = (pem: string) => Uint8Array.from(atob(pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "")), (c) => c.charCodeAt(0));
async function signJwt(header: object, claims: object, pem: string, alg: "RS256" | "ES256") {
  const key = await crypto.subtle.importKey("pkcs8", pemBytes(pem),
    alg === "RS256" ? { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" } : { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const input = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(claims))}`;
  const sig = await crypto.subtle.sign(alg === "RS256" ? { name: "RSASSA-PKCS1-v1_5" } : { name: "ECDSA", hash: "SHA-256" }, key,
    new TextEncoder().encode(input));
  return `${input}.${b64url(new Uint8Array(sig))}`;
}

let fcmToken: { value: string; exp: number } | null = null;
async function fcmAccess() {
  const raw = Deno.env.get("FCM_SERVICE_ACCOUNT");
  if (!raw) return null;
  const sa = JSON.parse(raw);
  const now = Math.floor(Date.now() / 1000);
  if (fcmToken && fcmToken.exp > now + 60) return { token: fcmToken.value, project: sa.project_id };
  const jwt = await signJwt({ alg: "RS256", typ: "JWT" }, {
    iss: sa.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600,
  }, sa.private_key, "RS256");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${jwt}`,
  });
  const j = await r.json();
  fcmToken = { value: j.access_token, exp: now + (j.expires_in ?? 3600) };
  return { token: fcmToken.value, project: sa.project_id };
}

let apnsJwt: { value: string; at: number } | null = null;
async function apnsAuth() {
  const key = Deno.env.get("APNS_KEY"), kid = Deno.env.get("APNS_KEY_ID"), team = Deno.env.get("APNS_TEAM_ID");
  if (!key || !kid || !team) return null;
  const now = Math.floor(Date.now() / 1000);
  if (!apnsJwt || now - apnsJwt.at > 40 * 60) apnsJwt = { value: await signJwt({ alg: "ES256", kid }, { iss: team, iat: now }, key, "ES256"), at: now };
  return apnsJwt.value;
}

/* ---------- Envoi à un appareil : true = parti, false = abonnement mort (à effacer), erreur = réessayer ---------- */
async function sendOne(s: Sub, it: Item): Promise<boolean> {
  const payload = { title: it.title, body: it.body, url: it.url, tag: it.tag ?? undefined };
  if (s.endpoint.startsWith("fcm:")) {
    const a = await fcmAccess();
    if (!a) throw new Error("FCM non configuré");
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${a.project}/messages:send`, {
      method: "POST", headers: { Authorization: `Bearer ${a.token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ message: { token: s.endpoint.slice(4), notification: { title: it.title, body: it.body },
        data: { url: it.url, tag: it.tag ?? "" }, android: { collapse_key: it.tag ?? undefined, notification: { tag: it.tag ?? undefined } } } }),
    });
    if (r.status === 404 || r.status === 400) return false;
    if (!r.ok) throw new Error(`FCM ${r.status}`);
    return true;
  }
  if (s.endpoint.startsWith("apns:")) {
    const jwt = await apnsAuth();
    if (!jwt) throw new Error("APNs non configuré");
    const host = Deno.env.get("APNS_SANDBOX") ? "api.sandbox.push.apple.com" : "api.push.apple.com";
    const r = await fetch(`https://${host}/3/device/${s.endpoint.slice(5)}`, {
      method: "POST",
      headers: { authorization: `bearer ${jwt}`, "apns-topic": Deno.env.get("APNS_TOPIC") ?? "", "apns-push-type": "alert",
        ...(it.tag ? { "apns-collapse-id": it.tag.slice(0, 64) } : {}) },
      body: JSON.stringify({ aps: { alert: { title: it.title, body: it.body }, sound: "default", badge: 1 }, url: it.url }),
    });
    if (r.status === 410 || r.status === 400) return false;
    if (!r.ok) throw new Error(`APNs ${r.status}`);
    return true;
  }
  if (!VAPID_PUBLIC || !s.p256dh || !s.auth) throw new Error("Web Push non configuré");
  try {
    await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 3600 * 12 });
    return true;
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    if (code === 404 || code === 410) return false;
    throw e;
  }
}

Deno.serve(async (req) => {
  if (req.headers.get("authorization") !== `Bearer ${SERVICE}`) return new Response("forbidden", { status: 403 });
  const { data: items, error } = await db.from("push_queue").select("*").is("sent_at", null).lt("tries", 5)
    .order("created_at").limit(200);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  if (!items?.length) return Response.json({ sent: 0 });

  const users = [...new Set(items.map((i: Item) => i.user_id))];
  const [{ data: subs }, { data: pres }] = await Promise.all([
    db.from("push_subscriptions").select("endpoint,user_id,p256dh,auth").in("user_id", users),
    db.from("chat_presence").select("user_id,chat,endpoint").in("user_id", users).gt("at", new Date(Date.now() - 90e3).toISOString()),
  ]);
  let sent = 0, failed = 0;
  const dead = new Set<string>();
  for (const it of items as Item[]) {
    // L'appareil qui a l'appli ouverte (ou cette conversation) n'est pas notifié
    const quiet = new Set((pres ?? []).filter((p) => p.user_id === it.user_id && p.endpoint && (p.chat === "*" || p.chat === it.chat)).map((p) => p.endpoint));
    let ok = true;
    for (const s of (subs ?? []).filter((x: Sub) => x.user_id === it.user_id && !quiet.has(x.endpoint) && !dead.has(x.endpoint))) {
      try { if (!(await sendOne(s, it))) dead.add(s.endpoint); } catch (_) { ok = false; }
    }
    if (ok) { sent++; await db.from("push_queue").update({ sent_at: new Date().toISOString() }).eq("id", it.id); }
    else { failed++; await db.from("push_queue").update({ tries: it.tries + 1 }).eq("id", it.id); }
  }
  if (dead.size) await db.from("push_subscriptions").delete().in("endpoint", [...dead]);
  await db.from("health_checks").upsert({ name: "notifications", ok: failed === 0, detail: `${sent} envoyées, ${failed} en échec`,
    checked_at: new Date().toISOString() });
  return Response.json({ sent, failed, removed: dead.size });
});
