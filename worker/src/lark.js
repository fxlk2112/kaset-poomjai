import {
  SENSOR_SCHEMA,
  SOURCE_ID_RE,
  cleanText,
  cors,
  normalizeTelemetrySample,
  outputControlEnabled,
  sanitizeAppState
} from "./telemetry-safety.js";

/* ---------------- Lark Base sync proxy (Cloudflare Worker) ----------------
   ใช้แทน Netlify Function (Netlify หมด production deploy ชั่วคราว)
   ความลับ (App Secret) เก็บเป็น Worker Secret — ไม่หลุดไปหน้าเว็บ
   รองรับ CORS เพราะเว็บอยู่คนละ origin กับ worker

   API (POST):
     { action: "status" }                          → ทดสอบการเชื่อมต่อ + นับ record + สร้างคอลัมน์ให้
     { action: "push", records: [...] }            → อัปโหลด (upsert) ข้อมูลไป Base
     { action: "pull" }                            → ดึง record ทั้งหมดกลับมา
*/
import { MARKET_DATA } from "./market-data.js";
import { teamAction } from "./team.js";
import { projectFileAction } from "./project-files.js";
const BATCH = 500;

/* แคช tenant_access_token ต่อ isolate (Cloudflare เก็บระหว่าง request) */
let cachedToken = { v: "", exp: 0 };

function json(obj, status = 200, request, env) {
  return new Response(JSON.stringify(obj), { status, headers: cors(request, env) });
}
function need(env, name) {
  const v = env[name];
  if (!v) throw new Error("ยังไม่ได้ตั้งค่า " + name + " ใน Worker");
  return v;
}
function base(env) {
  return (env.LARK_BASE_URL || "https://open.larksuite.com") + "/open-apis";
}

async function tenantToken(env) {
  if (cachedToken.v && Date.now() < cachedToken.exp) return cachedToken.v;
  const r = await fetch(base(env) + "/auth/v3/tenant_access_token/internal", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ app_id: need(env, "LARK_APP_ID"), app_secret: need(env, "LARK_APP_SECRET") })
  });
  const j = await r.json().catch(() => ({}));
  if (!j || j.code !== 0) throw new Error("ขอ token ไม่สำเร็จ: " + (j && j.msg ? j.msg : "ตรวจสอบ App ID/Secret"));
  cachedToken = { v: j.tenant_access_token, exp: Date.now() + ((Number(j.expire) || 7200) - 120) * 1000 };
  return cachedToken.v;
}

async function lark(env, path, opts = {}) {
  const token = await tenantToken(env);
  const r = await fetch(base(env) + path, {
    ...opts,
    headers: {
      "Authorization": "Bearer " + token,
      "Content-Type": "application/json",
      ...(opts.headers || {})
    }
  });
  const j = await r.json().catch(() => ({}));
  if (!j || j.code !== 0) {
    throw new Error("Lark API error (" + (j && j.code) + "): " + (j && j.msg ? j.msg : "ไม่รู้จักข้อผิดพลาด"));
  }
  return j.data;
}

async function larkDownload(env, path) {
  const token = await tenantToken(env);
  const r = await fetch(base(env) + path, { headers: { "Authorization": "Bearer " + token } });
  if (!r.ok) throw new Error("ดาวน์โหลดไฟล์จาก Lark ไม่สำเร็จ (" + r.status + ")");
  return {
    bytes: await r.arrayBuffer(),
    contentType: r.headers.get("content-type") || "application/octet-stream"
  };
}

function textOfField(v) {
  if (v == null) return "";
  if (typeof v === "string" || typeof v === "number") return String(v);
  if (Array.isArray(v)) return v.map(x => {
    if (x == null) return "";
    if (typeof x === "string" || typeof x === "number") return String(x);
    return x.text || x.name || x.url || "";
  }).join("");
  if (typeof v === "object") return v.text || v.name || v.url || "";
  return String(v);
}

function safeFileName(name, fallback) {
  const raw = String(name || fallback || "image.jpg");
  const dot = raw.lastIndexOf(".");
  const baseName = (dot > 0 ? raw.slice(0, dot) : raw).replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_").trim() || fallback || "image";
  const ext = dot > 0 ? raw.slice(dot).replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_") : ".jpg";
  return baseName + ext;
}

function cleanToken(v) {
  const s = String(v || "").trim();
  return /^[A-Za-z0-9]+$/.test(s) ? s : "";
}

function emailList(v) {
  return String(v || "").split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
}

function larkStockDefaultAllowed(env, email) {
  const allow = emailList(env.LARK_STOCK_DEFAULT_EMAILS);
  const fallback = allow.length ? allow : adminEmails(env);
  return fallback.includes(String(email || "").toLowerCase()) || isAdminEmail(env, email);
}

async function saveLarkStockPhoto(env, attachment) {
  const token = String(attachment.file_token || "");
  if (!token) return "";
  const name = safeFileName(attachment.name, token);
  const key = "lark/stock/" + token + "-" + name;
  const origin = "https://farmbackup.carfork123.workers.dev";
  if (!env.PHOTOS) return "images/products/" + name;
  const old = await env.PHOTOS.get(key);
  if (!old) {
    const dl = await larkDownload(env, "/drive/v1/medias/" + token + "/download");
    await env.PHOTOS.put(key, dl.bytes, {
      httpMetadata: { contentType: attachment.type || dl.contentType || "image/jpeg" }
    });
  }
  return origin + "/photo/" + key;
}

async function resolveStockTable(env, appToken, tableId) {
  const requested = cleanToken(tableId);
  if (requested) return { table_id: requested, name: "" };
  const d = await lark(env, "/bitable/v1/apps/" + appToken + "/tables?page_size=100");
  const items = d.items || [];
  if (!items.length) throw new Error("Base นี้ยังไม่มีตาราง");
  const preferred = String(env.LARK_STOCK_TABLE_NAME || "").trim();
  const found = preferred
    ? (items.find(t => String(t.name || "").trim() === preferred) ||
       items.find(t => String(t.name || "").includes(preferred)) ||
       items[0])
    : items[0];
  return { table_id: found.table_id, name: found.name || "" };
}

/* หา table_id: ใช้ env LARK_TABLE_ID ถ้าไม่ตั้ง ให้เลือกตารางแรกของ Base */
async function resolveTable(env) {
  const appToken = need(env, "LARK_APP_TOKEN");
  if (env.LARK_TABLE_ID) return env.LARK_TABLE_ID;
  const d = await lark(env, "/bitable/v1/apps/" + appToken + "/tables?page_size=100");
  const items = d.items || [];
  if (!items.length) throw new Error("Base นี้ยังไม่มีตาราง — สร้างตารางใน Base ก่อน");
  return items[0].table_id;
}

/* เช็คคอลัมน์ครบ (type/id/json/updated_at) — ถ้าขาดสร้างให้อัตโนมัติ */
async function ensureFields(env, tableId) {
  const appToken = need(env, "LARK_APP_TOKEN");
  const d = await lark(env, "/bitable/v1/apps/" + appToken + "/tables/" + tableId + "/fields?page_size=100");
  const have = new Set((d.items || []).map(f => f.field_name));
  const want = [{ n: "type", t: 1 }, { n: "id", t: 1 }, { n: "json", t: 1 }, { n: "updated_at", t: 2 }];
  for (const f of want) {
    if (!have.has(f.n)) {
      await lark(env, "/bitable/v1/apps/" + appToken + "/tables/" + tableId + "/fields", {
        method: "POST",
        body: JSON.stringify({ field_name: f.n, type: f.t })
      });
    }
  }
}

function fieldsOf(rec) {
  const v = rec.fields || {};
  const get = (k) => (v[k] && typeof v[k] === "object" && !Array.isArray(v[k]) ? v[k].text : v[k]);
  return { type: String(get("type") || ""), id: String(get("id") || ""), json: String(get("json") || ""), updated_at: Number(get("updated_at")) || 0 };
}

async function listAll(env) {
  const appToken = need(env, "LARK_APP_TOKEN");
  const tableId = await resolveTable(env);
  await ensureFields(env, tableId);
  const out = [];
  let pageToken = "";
  do {
    const q = "?page_size=" + BATCH + (pageToken ? "&page_token=" + pageToken : "");
    const d = await lark(env, "/bitable/v1/apps/" + appToken + "/tables/" + tableId + "/records" + q);
    (d.items || []).forEach(r => out.push({ record_id: r.record_id, ...fieldsOf(r) }));
    pageToken = d.has_more ? d.page_token : "";
  } while (pageToken);
  return out;
}

async function batchCreate(env, records) {
  const appToken = need(env, "LARK_APP_TOKEN");
  const tableId = await resolveTable(env);
  for (let i = 0; i < records.length; i += BATCH) {
    await lark(env, "/bitable/v1/apps/" + appToken + "/tables/" + tableId + "/records/batch_create", {
      method: "POST",
      body: JSON.stringify({ records: records.slice(i, i + BATCH) })
    });
  }
}
async function batchUpdate(env, rows) {
  const appToken = need(env, "LARK_APP_TOKEN");
  const tableId = await resolveTable(env);
  for (let i = 0; i < rows.length; i += BATCH) {
    await lark(env, "/bitable/v1/apps/" + appToken + "/tables/" + tableId + "/records/batch_update", {
      method: "POST",
      body: JSON.stringify({ records: rows.slice(i, i + BATCH) })
    });
  }
}
async function batchDelete(env, recordIds) {
  const appToken = need(env, "LARK_APP_TOKEN");
  const tableId = await resolveTable(env);
  /* ลบทีละตัว — batch_delete ของ Lark คืน RecordIdNotFound ทั้งที่ id ถูกต้อง (บั๊กฝั่ง Lark)
     การลบเกิดขึ้นน้อย (เฉพาะรายการที่ถูกลบในแอป) ลบทีละตัวปลอดภัยกว่า */
  for (const rid of recordIds) {
    await lark(env, "/bitable/v1/apps/" + appToken + "/tables/" + tableId + "/records/" + rid, { method: "DELETE" });
  }
}

async function doPush(env, records) {
  const existing = await listAll(env);
  const byKey = new Map();
  existing.forEach(e => { if (e.id) byKey.set(e.type + "|" + e.id, e); });

  let created = 0, updated = 0, skipped = 0, deleted = 0;
  const createList = [], updateList = [];
  const seen = new Set();

  for (const rec of records) {
    const type = String(rec.type || ""), id = String(rec.id || "");
    const key = type + "|" + id;
    if (!type || !id) continue;
    seen.add(key);
    const json = typeof rec.json === "string" ? rec.json : JSON.stringify(rec.json || {});
    const fieldsObj = { type, id, json, updated_at: Number(rec.updated_at) || Date.now() };
    const old = byKey.get(key);
    if (!old) { createList.push({ fields: fieldsObj }); created++; }
    else if (old.json !== json) { updateList.push({ record_id: old.record_id, fields: fieldsObj }); updated++; }
    else { skipped++; }
  }
  const deleteIds = [...byKey.values()].filter(e => !seen.has(e.type + "|" + e.id)).map(e => e.record_id);

  if (createList.length) await batchCreate(env, createList);
  if (updateList.length) await batchUpdate(env, updateList);
  if (deleteIds.length) { await batchDelete(env, deleteIds); deleted = deleteIds.length; }

  return { created, updated, skipped, deleted, total: existing.length - deleteIds.length + created };
}

async function doPull(env) {
  const list = await listAll(env);
  return { records: list.map(e => ({ type: e.type, id: e.id, json: e.json, updated_at: e.updated_at })) };
}

async function doStatus(env) {
  await tenantToken(env);
  const tableId = await resolveTable(env);
  await ensureFields(env, tableId);
  const list = await listAll(env);
  return { ok: true, table_id: tableId, records: list.length };
}

async function doStockLarkSync(env, p) {
  const u = await authUser(env, p.token);
  const suppliedAppToken = cleanToken(p.app_token) || cleanToken(p.appToken);
  if (!suppliedAppToken && !larkStockDefaultAllowed(env, u.email)) {
    throw new Error("บัญชีนี้ยังไม่มีแหล่ง Lark เริ่มต้น กรุณาวางลิงก์ Base ของคุณก่อนซิงก์");
  }
  const appToken = suppliedAppToken || cleanToken(env.LARK_STOCK_APP_TOKEN);
  if (!appToken) throw new Error("ยังไม่ได้ตั้งค่าแหล่ง Lark เริ่มต้น กรุณาวางลิงก์ Base ก่อนซิงก์");
  const tableInfo = await resolveStockTable(env, appToken, p.table_id || p.tableId || (suppliedAppToken ? "" : env.LARK_STOCK_TABLE_ID));
  const tableId = tableInfo.table_id;
  const fields = [
    "รหัสสินค้าเดิม", "จำนวนที่นับ", "ชื่อสินค้า ไทย", "ชื่อสามัญ", "หมวดสินค้า",
    "หน่วยนับ", "ขนาดสินค้า", "บริษัทจำหน่าย", "รูปถ่าย"
  ];
  const records = [];
  let pageToken = "";
  do {
    const q = "?page_size=" + BATCH + (pageToken ? "&page_token=" + encodeURIComponent(pageToken) : "");
    const d = await lark(env, "/bitable/v1/apps/" + appToken + "/tables/" + tableId + "/records/search" + q, {
      method: "POST",
      body: JSON.stringify({ field_names: fields })
    });
    (d.items || []).forEach(r => records.push(r));
    pageToken = d.has_more ? d.page_token : "";
  } while (pageToken);

  const photoLimit = Math.min(Math.max(Number(p.photo_limit) || 18, 0), 40);
  const photoOffset = Math.max(Number(p.photo_offset) || 0, 0);
  let photoRefs = 0, photoSaved = 0, photoProcessed = 0;
  const products = [];
  for (const rec of records) {
    const f = rec.fields || {};
    const attachments = Array.isArray(f["รูปถ่าย"]) ? f["รูปถ่าย"] : [];
    const photos = [];
    let skippedBefore = 0, deferredAfter = 0;
    for (const a of attachments) {
      const photoIndex = photoRefs++;
      if (photoIndex < photoOffset) { skippedBefore++; continue; }
      if (photoProcessed >= photoLimit) { deferredAfter++; continue; }
      photoProcessed++;
      const url = await saveLarkStockPhoto(env, a);
      if (url) { photos.push(url); photoSaved++; }
    }
    const name = textOfField(f["ชื่อสินค้า ไทย"]).trim();
    if (!name) continue;
    products.push({
      code: textOfField(f["รหัสสินค้าเดิม"]).trim(),
      name,
      generic: textOfField(f["ชื่อสามัญ"]).trim(),
      category: textOfField(f["หมวดสินค้า"]).trim(),
      unit: textOfField(f["หน่วยนับ"]).trim() || "ชิ้น",
      size: textOfField(f["ขนาดสินค้า"]).trim(),
      supplier: textOfField(f["บริษัทจำหน่าย"]).trim(),
      qty: Number(f["จำนวนที่นับ"]) || 0,
      photo: photos[0] || "",
      photos,
      appendPhotos: skippedBefore > 0 || deferredAfter > 0
    });
  }
  const nextOffset = photoOffset + photoProcessed < photoRefs ? photoOffset + photoProcessed : 0;
  return {
    table_name: tableInfo.name, records: records.length, products,
    photo_refs: photoRefs, photo_saved: photoSaved, photo_processed: photoProcessed,
    photo_offset: photoOffset, photo_next_offset: nextOffset,
    photo_deferred: nextOffset ? Math.max(photoRefs - nextOffset, 0) : 0
  };
}

/* ==================== บัญชีผู้ใช้ + ข้อมูลรายบัญชี (D1) ====================
   register {email,password,name} → {token,email,name}
   login    {email,password}      → {token,email,name}
   google_config                  → {client_id}
   google_login {credential}      → {token,email,name}
   logout   {token}
   me       {token}               → {email,name,updated_at}
   save     {token,data}          → {updated_at}  (data = สถานะทั้งหมดของแอป JSON)
   load     {token}               → {data,updated_at} | {data:null}
*/
const ITERATIONS = 100000;
const SESSION_DAYS = 30;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
let googleKeysCache = { keys: [], exp: 0 };

function b64(buf) {
  return btoa(String.fromCharCode(...new Uint8Array(buf)));
}
function unb64(s) {
  return Uint8Array.from(atob(s), c => c.charCodeAt(0));
}
async function hashPassword(password, saltB64) {
  const keyMat = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: unb64(saltB64), iterations: ITERATIONS },
    keyMat, 256
  );
  return "pbkdf2$" + ITERATIONS + "$" + saltB64 + "$" + b64(bits);
}
function makeSalt() {
  return b64(crypto.getRandomValues(new Uint8Array(16)));
}
function makeToken() {
  return [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, "0")).join("");
}
async function sha256Hex(value) {
  const bytes = new TextEncoder().encode(String(value || ""));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}

function requireOutputControl(env) {
  if (!outputControlEnabled(env)) {
    throw new Error("ระบบสั่งงานเอาต์พุตถูกปิดใน SENSOR_PHASE1_READ_ONLY");
  }
}

function b64urlToBytes(s) {
  let v = String(s || "").replace(/-/g, "+").replace(/_/g, "/");
  while (v.length % 4) v += "=";
  return Uint8Array.from(atob(v), c => c.charCodeAt(0));
}
function b64urlJson(s) {
  return JSON.parse(new TextDecoder().decode(b64urlToBytes(s)));
}
function googleClientIds(env) {
  return String(env.GOOGLE_CLIENT_IDS || env.GOOGLE_CLIENT_ID || "").split(",").map(x => x.trim()).filter(Boolean);
}
function cacheMaxAge(headers) {
  const cc = String(headers.get("Cache-Control") || "");
  const m = cc.match(/max-age=(\d+)/i);
  return m ? Number(m[1]) * 1000 : 3600000;
}
async function googleJwks() {
  if (googleKeysCache.keys.length && Date.now() < googleKeysCache.exp) return googleKeysCache.keys;
  const r = await fetch(GOOGLE_JWKS_URL);
  if (!r.ok) throw new Error("ตรวจ Google token ไม่สำเร็จ");
  const j = await r.json();
  googleKeysCache = { keys: j.keys || [], exp: Date.now() + cacheMaxAge(r.headers) };
  return googleKeysCache.keys;
}
async function verifyGoogleCredential(env, credential) {
  const ids = googleClientIds(env);
  if (!ids.length) throw new Error("ยังไม่ได้ตั้งค่า GOOGLE_CLIENT_ID ใน Worker");
  const jwt = String(credential || "");
  const parts = jwt.split(".");
  if (parts.length !== 3) throw new Error("Google credential ไม่ถูกต้อง");
  const head = b64urlJson(parts[0]);
  const body = b64urlJson(parts[1]);
  if (head.alg !== "RS256" || !head.kid) throw new Error("Google credential ไม่ถูกต้อง");
  const key = (await googleJwks()).find(k => k.kid === head.kid);
  if (!key) throw new Error("ไม่พบ public key ของ Google");
  const cryptoKey = await crypto.subtle.importKey(
    "jwk",
    { kty: key.kty, n: key.n, e: key.e, alg: "RS256", ext: true },
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );
  const ok = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    b64urlToBytes(parts[2]),
    new TextEncoder().encode(parts[0] + "." + parts[1])
  );
  if (!ok) throw new Error("Google credential ไม่ผ่านการตรวจลายเซ็น");
  if (!ids.includes(String(body.aud || ""))) throw new Error("Google client ไม่ตรงกับระบบนี้");
  if (!["accounts.google.com", "https://accounts.google.com"].includes(String(body.iss || ""))) throw new Error("Google issuer ไม่ถูกต้อง");
  if ((Number(body.exp) || 0) * 1000 <= Date.now()) throw new Error("Google credential หมดอายุแล้ว");
  const email = String(body.email || "").trim().toLowerCase();
  if (!EMAIL_RE.test(email) || body.email_verified !== true) throw new Error("บัญชี Google ยังไม่ยืนยันอีเมล");
  return {
    sub: String(body.sub || ""),
    email,
    name: String(body.name || "").trim().slice(0, 80)
  };
}
async function ensureGoogleColumns(env) {
  await env.DB.prepare("ALTER TABLE users ADD COLUMN google_sub TEXT DEFAULT ''").run().catch(e => {
    if (!/duplicate column|already exists/i.test(String(e && e.message || e))) throw e;
  });
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_users_google_sub ON users(google_sub)").run();
}
async function createSession(env, userId) {
  const token = makeToken();
  await env.DB.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?1, ?2, ?3)")
    .bind(token, userId, Date.now() + SESSION_DAYS * 86400000).run();
  return token;
}

/* จำกัดความถี่พื้นฐาน (ต่อ isolate): register/login ไม่เกิน 20 ครั้ง/นาที/IP */
const rateMap = new Map();
function rateLimit(request) {
  const ip = request.headers.get("cf-connecting-ip") || "?";
  const now = Date.now();
  const e = rateMap.get(ip) || { n: 0, reset: now + 60000 };
  if (now > e.reset) { e.n = 0; e.reset = now + 60000; }
  e.n++;
  rateMap.set(ip, e);
  if (e.n > 20) throw new Error("พยายามบ่อยเกินไป กรุณารอสักครู่");
}

async function authUser(env, token) {
  if (!token) throw new Error("ยังไม่ได้ล็อกอิน");
  const row = await env.DB.prepare("SELECT s.user_id, u.email, u.name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?1 AND s.expires_at > ?2")
    .bind(token, Date.now()).first();
  if (!row) throw new Error("เซสชันหมดอายุ กรุณาล็อกอินใหม่");
  /* ต่ออายุแบบ sliding */
  await env.DB.prepare("UPDATE sessions SET expires_at = ?1 WHERE token = ?2")
    .bind(Date.now() + SESSION_DAYS * 86400000, token).run();
  return row;
}

/* ---------- แอดมิน: อีเมลใน env ADMIN_EMAILS (คั่นด้วย ,) เท่านั้น ---------- */
function isAdminEmail(env, email) {
  return adminEmails(env).includes(String(email || "").toLowerCase());
}
function adminEmails(env) {
  return String(env.ADMIN_EMAILS || "").split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
}
async function requireAdmin(env, token) {
  const u = await authUser(env, token);
  if (!isAdminEmail(env, u.email)) throw new Error("เฉพาะผู้ดูแลระบบเท่านั้น");
  return u;
}

/* แอดมิน: สรุปข้อมูลทุกบัญชี */
async function doAdminList(env, p) {
  await requireAdmin(env, p.token);
  const users = await env.DB.prepare("SELECT id, email, name, created_at FROM users ORDER BY created_at DESC").all();
  const datas = await env.DB.prepare("SELECT user_id, data, updated_at FROM user_data").all();
  const byUser = new Map(datas.results.map(d => [d.user_id, d]));
  return users.results.map(u => {
    const d = byUser.get(u.id);
    const summary = { plots: 0, cycles: 0, tasks: 0, stock: 0, sales: 0, equipment: 0 };
    if (d && d.data) {
      try {
        const s = JSON.parse(d.data);
        ["plots", "cycles", "tasks", "stock", "sales", "equipment"].forEach(k => { summary[k] = (s[k] || []).length; });
      } catch (e) { /* data เสียหาย */ }
    }
    return { email: u.email, name: u.name, created_at: u.created_at, updated_at: d ? d.updated_at : 0, bytes: d ? d.data.length : 0, summary };
  });
}

/* แอดมิน: ข้อมูลเต็มของบัญชีหนึ่ง */
async function doAdminGet(env, p) {
  await requireAdmin(env, p.token);
  const row = await env.DB.prepare(
    "SELECT u.email, u.name, d.data, d.updated_at FROM users u LEFT JOIN user_data d ON d.user_id = u.id WHERE u.email = ?1"
  ).bind(String(p.email || "").toLowerCase()).first();
  if (!row) throw new Error("ไม่พบบัญชีนี้");
  let data = null;
  try { data = row.data ? sanitizeAppState(row.data) : null; } catch (e) { /* data เสียหาย */ }
  return { email: row.email, name: row.name, updated_at: row.updated_at || 0, data };
}

/* ราคาตลาด: ข้อมูล static จาก kasetpoomjai.com (ตลาดศรีเมือง + ตลาดสี่มุมเมือง)
   อัปเดตทุกครั้งที่ deploy worker — ข้อมูลมี 213 รายการ, 171 สินค้า */
async function doMarketPrices(env, p) {
  /* บันทึกประวัติตามวันที่ต้นทาง ไม่เปลี่ยนราคาเก่าให้เป็นราคาของวันนี้ */
  if (env.DB) {
    try { await doRecordPrices(env); } catch (e) { /* แสดงราคาปัจจุบันต่อได้ แม้บันทึก history ไม่สำเร็จ */ }
  }
  return MARKET_DATA;
}

/* บันทึกราคาตามวันที่ต้นทางจาก MARKET_DATA ลง D1
   ใช้ INSERT OR REPLACE เพื่อ idempotent — รัน cron ซ้ำได้ปลอดภัย */
async function doRecordPrices(env) {
  /* ตรวจว่า table มีแล้วหรือยัง (migration อาจยังไม่ได้รัน) */
  try {
    await env.DB.prepare("SELECT 1 FROM price_history LIMIT 1").first();
  } catch (e) {
    /* table ยังไม่มี — สร้างอัตโนมัติ */
    await env.DB.exec(`
      CREATE TABLE IF NOT EXISTS price_history (
        product TEXT NOT NULL, market TEXT NOT NULL, date TEXT NOT NULL,
        price REAL NOT NULL, min REAL NOT NULL, max REAL NOT NULL,
        unit TEXT DEFAULT '', category TEXT DEFAULT '', status TEXT DEFAULT 'stable',
        recorded_at INTEGER NOT NULL, PRIMARY KEY (product, market, date)
      );
      CREATE INDEX IF NOT EXISTS idx_ph_product_date ON price_history(product, date DESC);
      CREATE INDEX IF NOT EXISTS idx_ph_date ON price_history(date DESC);
    `);
  }
  const nowBkk = new Date(Date.now() + 7 * 3600 * 1000);
  const today = nowBkk.toISOString().slice(0, 10);
  const ts = Date.now();
  /* แบ่ง batch ทีละ 50 rows (D1 จำกัด bound params) */
  const rows = [];
  for (const p of MARKET_DATA.products || []) {
    const sourceDate = p.date || MARKET_DATA.date;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(sourceDate || '') || sourceDate > today ||
        !Number.isFinite(Date.parse(sourceDate+'T12:00:00Z')) || new Date(sourceDate+'T12:00:00Z').toISOString().slice(0,10)!==sourceDate) continue;
    for (const m of p.markets || []) {
      rows.push({
        product: p.product, market: m.market, date: sourceDate,
        price: Number(m.price) || ((Number(p.min) + Number(p.max)) / 2),
        min: Number(p.min) || 0, max: Number(p.max) || 0,
        unit: p.unit || "", category: p.category || "",
        status: m.status || "stable", recorded_at: ts
      });
    }
  }
  const CHUNK = 50;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const chunk = rows.slice(i, i + CHUNK);
    const stmt = env.DB.prepare(
      "INSERT OR REPLACE INTO price_history (product,market,date,price,min,max,unit,category,status,recorded_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10)"
    );
    await env.DB.batch(chunk.map(r => stmt.bind(r.product, r.market, r.date, r.price, r.min, r.max, r.unit, r.category, r.status, r.recorded_at)));
  }
  /* เก็บย้อนหลัง 2 ปี เพื่อให้กราฟรายเดือน/รายปีมีข้อมูลพอใช้งาน */
  const nowBkk730 = new Date(Date.now() + 7 * 3600 * 1000 - 730 * 86400 * 1000);
  const cutoff = nowBkk730.toISOString().slice(0, 10);
  await env.DB.prepare("DELETE FROM price_history WHERE date < ?1").bind(cutoff).run();
  return { recorded: rows.length, dates: [...new Set(rows.map(row=>row.date))] };
}

function bkkDateAgo(days) {
  return new Date(Date.now() + 7 * 3600 * 1000 - days * 86400 * 1000).toISOString().slice(0, 10);
}

/* ดึงประวัติราคาของสินค้าหนึ่งชนิด (ทุกตลาด): รายวัน / รายเดือน / รายปี */
async function doMarketPriceHistory(env, p) {
  const product = String(p.product || "").trim();
  if (!product) throw new Error("กรุณาระบุชื่อสินค้า");
  const period = ["day", "month", "year"].includes(String(p.period || "day")) ? String(p.period || "day") : "day";
  /* ตรวจ table ก่อน */
  try { await env.DB.prepare("SELECT 1 FROM price_history LIMIT 1").first(); }
  catch (e) { return { product, period, history: {}, markets: [] }; }

  let rows;
  if (period === "month") {
    const months = Math.min(Math.max(Number(p.months) || 12, 3), 24);
    const from = bkkDateAgo(months * 31);
    rows = await env.DB.prepare(
      "SELECT substr(date,1,7) AS date, market, AVG(price) AS price, MIN(min) AS min, MAX(max) AS max, 'stable' AS status, COUNT(*) AS samples FROM price_history WHERE product = ?1 AND date >= ?2 GROUP BY market, substr(date,1,7) ORDER BY date ASC"
    ).bind(product, from).all();
  } else if (period === "year") {
    const years = Math.min(Math.max(Number(p.years) || 5, 2), 5);
    const fromYear = String(new Date(Date.now() + 7 * 3600 * 1000).getUTCFullYear() - years + 1) + "-01-01";
    rows = await env.DB.prepare(
      "SELECT substr(date,1,4) AS date, market, AVG(price) AS price, MIN(min) AS min, MAX(max) AS max, 'stable' AS status, COUNT(*) AS samples FROM price_history WHERE product = ?1 AND date >= ?2 GROUP BY market, substr(date,1,4) ORDER BY date ASC"
    ).bind(product, fromYear).all();
  } else {
    const days = Math.min(Math.max(Number(p.days) || 30, 7), 365);
    const from = bkkDateAgo(days);
    rows = await env.DB.prepare(
      "SELECT date, market, price, min, max, status, 1 AS samples FROM price_history WHERE product = ?1 AND date >= ?2 ORDER BY date ASC"
    ).bind(product, from).all();
  }

  /* จัดกลุ่มตามตลาด */
  const byMarket = {};
  for (const r of rows.results || []) {
    if (!byMarket[r.market]) byMarket[r.market] = [];
    byMarket[r.market].push({ date: r.date, price: Math.round((Number(r.price) || 0) * 100) / 100, min: r.min, max: r.max, status: r.status, samples: r.samples || 1 });
  }
  return { product, period, markets: Object.keys(byMarket), history: byMarket };
}

/* ---------- แชร์แปลง: ลิงก์ดูอย่างเดียว + คอมเมนต์ ---------- */
async function userState(env, userId) {
  const d = await env.DB.prepare("SELECT data FROM user_data WHERE user_id = ?1").bind(userId).first();
  try { return d && d.data ? JSON.parse(d.data) : {}; } catch (e) { return {}; }
}

/* ---------- แชร์สต็อกให้บัญชีอื่น (ดูอย่างเดียว) ---------- */
async function ensureStockShares(env) {
  await env.DB.prepare(
    "CREATE TABLE IF NOT EXISTS stock_shares (owner_user_id TEXT NOT NULL, viewer_user_id TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (owner_user_id, viewer_user_id))"
  ).run();
  await env.DB.prepare(
    "CREATE INDEX IF NOT EXISTS idx_stock_shares_viewer ON stock_shares(viewer_user_id)"
  ).run();
}
function stockSummaryFromState(state) {
  const stock = Array.isArray(state.stock) ? state.stock : [];
  const items = stock.length;
  const qty = stock.reduce((a, x) => a + (Number(x.qty) || 0) + (Number(x.openQty) || 0), 0);
  const value = stock.reduce((a, x) => a + ((Number(x.qty) || 0) + (Number(x.openQty) || 0)) * (Number(x.avgCost) || 0), 0);
  const photos = stock.reduce((a, x) => {
    const ps = Array.isArray(x.photos) ? x.photos : (x.photo ? [x.photo] : []);
    return a + ps.filter(Boolean).length;
  }, 0);
  return { items, qty, value, photos };
}
function stockPublicList(state) {
  return (Array.isArray(state.stock) ? state.stock : []).map(x => ({
    id: String(x.id || ""),
    code: String(x.code || ""),
    name: String(x.name || ""),
    generic: String(x.generic || ""),
    category: String(x.category || ""),
    unit: String(x.unit || "ชิ้น"),
    size: String(x.size || ""),
    supplier: String(x.supplier || ""),
    qty: Number(x.qty) || 0,
    openQty: Number(x.openQty) || 0,
    avgCost: Number(x.avgCost) || 0,
    salePrice: Number(x.salePrice) || 0,
    photo: String(x.photo || ""),
    photos: Array.isArray(x.photos) ? x.photos.map(p => String(p || "")).filter(Boolean) : (x.photo ? [String(x.photo)] : [])
  })).filter(x => x.id && x.name);
}
async function doStockShareList(env, p) {
  const u = await authUser(env, p.token);
  await ensureStockShares(env);
  const outgoingRows = await env.DB.prepare(
    "SELECT u.email, u.name, ss.created_at FROM stock_shares ss JOIN users u ON u.id = ss.viewer_user_id WHERE ss.owner_user_id = ?1 ORDER BY ss.created_at DESC"
  ).bind(u.user_id).all();
  const incomingRows = await env.DB.prepare(
    "SELECT u.id, u.email, u.name, ss.created_at, d.data, d.updated_at FROM stock_shares ss JOIN users u ON u.id = ss.owner_user_id LEFT JOIN user_data d ON d.user_id = u.id WHERE ss.viewer_user_id = ?1 ORDER BY ss.created_at DESC"
  ).bind(u.user_id).all();
  const incoming = [];
  for (const r of incomingRows.results || []) {
    let state = {};
    try { state = r.data ? JSON.parse(r.data) : {}; } catch (e) { state = {}; }
    incoming.push({ email: r.email, name: r.name, created_at: r.created_at, updated_at: r.updated_at || 0, summary: stockSummaryFromState(state) });
  }
  return { outgoing: outgoingRows.results || [], incoming };
}
async function doStockShareGrant(env, p) {
  const owner = await authUser(env, p.token);
  await ensureStockShares(env);
  const email = String(p.email || "").trim().toLowerCase();
  if (!EMAIL_RE.test(email)) throw new Error("รูปแบบอีเมลไม่ถูกต้อง");
  if (email === String(owner.email || "").toLowerCase()) throw new Error("ไม่ต้องแชร์ให้บัญชีตัวเอง");
  const viewer = await env.DB.prepare("SELECT id, email, name FROM users WHERE email = ?1").bind(email).first();
  if (!viewer) throw new Error("ไม่พบบัญชีนี้ในระบบ ให้เขาสมัคร/ล็อกอินเว็บก่อน");
  await env.DB.prepare(
    "INSERT INTO stock_shares (owner_user_id, viewer_user_id, created_at) VALUES (?1, ?2, ?3) ON CONFLICT(owner_user_id, viewer_user_id) DO UPDATE SET created_at = ?3"
  ).bind(owner.user_id, viewer.id, Date.now()).run();
  return { email: viewer.email, name: viewer.name || "" };
}
async function doStockShareRevoke(env, p) {
  const owner = await authUser(env, p.token);
  await ensureStockShares(env);
  const email = String(p.email || "").trim().toLowerCase();
  const viewer = await env.DB.prepare("SELECT id FROM users WHERE email = ?1").bind(email).first();
  if (viewer) {
    await env.DB.prepare("DELETE FROM stock_shares WHERE owner_user_id = ?1 AND viewer_user_id = ?2")
      .bind(owner.user_id, viewer.id).run();
  }
  return { revoked: true };
}
async function doStockShareGet(env, p) {
  const viewer = await authUser(env, p.token);
  await ensureStockShares(env);
  const ownerEmail = String(p.owner_email || p.ownerEmail || "").trim().toLowerCase();
  if (!EMAIL_RE.test(ownerEmail)) throw new Error("ระบุบัญชีเจ้าของสต็อกไม่ถูกต้อง");
  const owner = await env.DB.prepare("SELECT id, email, name FROM users WHERE email = ?1").bind(ownerEmail).first();
  if (!owner) throw new Error("ไม่พบบัญชีเจ้าของสต็อก");
  const allowed = await env.DB.prepare("SELECT 1 FROM stock_shares WHERE owner_user_id = ?1 AND viewer_user_id = ?2")
    .bind(owner.id, viewer.user_id).first();
  if (!allowed) throw new Error("บัญชีนี้ยังไม่ได้แชร์สต็อกให้คุณ หรือถูกยกเลิกแล้ว");
  const state = await userState(env, owner.id);
  return { owner: { email: owner.email, name: owner.name || "" }, stock: stockPublicList(state), summary: stockSummaryFromState(state) };
}
async function doShareCreate(env, p) {
  const u = await authUser(env, p.token);
  const plotId = String(p.plotId || "");
  const cycleId = String(p.cycleId || "");
  if (!plotId) throw new Error("ไม่พบรหัสแปลงที่ต้องการแชร์");
  const state = await userState(env, u.user_id);
  const plots = state.plots || [];
  if (!plots.find(pl => pl.id === plotId)) throw new Error("ไม่พบแปลงนี้ในบัญชีของคุณ");
  const cycles = state.cycles || [];
  if (cycleId && !cycles.find(c => c.id === cycleId && c.plotId === plotId)) throw new Error("รอบปลูกนี้ไม่อยู่ในแปลงที่เลือก");
  const oldRows = await env.DB.prepare(
    "SELECT s.token, COALESCE(sc.cycle_id, '') AS cycle_id FROM shares s LEFT JOIN share_scopes sc ON sc.token = s.token WHERE s.owner_user_id = ?1 AND s.plot_id = ?2 AND s.active = 1 ORDER BY s.created_at DESC"
  ).bind(u.user_id, plotId).all();
  const old = (oldRows.results || []).find(r => String(r.cycle_id || "") === cycleId);
  if (old && old.token) return { token: old.token, reused: true };
  const token = makeToken().slice(0, 20);
  await env.DB.prepare("INSERT INTO shares (token, owner_user_id, plot_id, created_at, active) VALUES (?1, ?2, ?3, ?4, 1)")
    .bind(token, u.user_id, plotId, Date.now()).run();
  if (cycleId) {
    await env.DB.prepare("INSERT INTO share_scopes (token, cycle_id) VALUES (?1, ?2)")
      .bind(token, cycleId).run();
  }
  return { token };
}
async function doShareList(env, p) {
  const u = await authUser(env, p.token);
  const rows = await env.DB.prepare(
    "SELECT s.token, s.plot_id, COALESCE(sc.cycle_id, '') AS cycle_id, s.created_at, s.active FROM shares s LEFT JOIN share_scopes sc ON sc.token = s.token WHERE s.owner_user_id = ?1 ORDER BY s.created_at DESC"
  ).bind(u.user_id).all();
  const out = [];
  for (const r of rows.results) {
    const c = await env.DB.prepare("SELECT COUNT(*) AS n FROM share_comments WHERE token = ?1").bind(r.token).first();
    out.push({ token: r.token, plot_id: r.plot_id, cycle_id: r.cycle_id || "", created_at: r.created_at, active: r.active, comments: c ? c.n : 0 });
  }
  return { shares: out };
}
async function doShareRevoke(env, p) {
  const u = await authUser(env, p.token);
  await env.DB.prepare("UPDATE shares SET active = 0 WHERE owner_user_id = ?1 AND token = ?2").bind(u.user_id, String(p.shareToken || "")).run();
  return { revoked: true };
}
async function doShareGet(env, p) {
  const s = await env.DB.prepare("SELECT owner_user_id, plot_id FROM shares WHERE token = ?1 AND active = 1").bind(String(p.shareToken || "")).first();
  if (!s) throw new Error("ลิงก์หมดอายุหรือถูกยกเลิกแล้ว");
  const scope = await env.DB.prepare("SELECT cycle_id FROM share_scopes WHERE token = ?1").bind(String(p.shareToken || "")).first();
  const cycleId = String((scope && scope.cycle_id) || "");
  const state = await userState(env, s.owner_user_id);
  const comments = await env.DB.prepare("SELECT name, text, created_at FROM share_comments WHERE token = ?1 ORDER BY created_at DESC LIMIT 50").bind(String(p.shareToken || "")).all();
  const out = { share: { mode: cycleId ? "cycle" : "plot" }, comments: comments.results, plot: null, cycle: null, cycles: [], tasks: [], finance: null, farm: null };
  const plots = state.plots || [];
  const target = s.plot_id ? plots.find(pl => pl.id === s.plot_id) : null;
  if (!target) throw new Error("แปลงนี้ถูกลบหรือเจ้าของหยุดแชร์แล้ว");
  const allCycles = state.cycles || [];
  const targetCycle = cycleId ? allCycles.find(c => c.id === cycleId && c.plotId === target.id) : null;
  if (cycleId && !targetCycle) throw new Error("รอบปลูกนี้ถูกลบหรือเจ้าของหยุดแชร์แล้ว");
  if (target) {
    out.plot = { name: target.name, sizeRai: target.sizeRai || 0, status: target.status || "", crop: target.crop || "" };
    out.cycles = (targetCycle ? [targetCycle] : allCycles.filter(c => c.plotId === target.id))
      .map(c => ({ plant: c.plant || "", startDate: c.startDate || "", status: c.status || "", round: c.round || 0,
        areaRai: Number(c.areaRai) > 0 ? Number(c.areaRai) : Number(target.sizeRai) || 0 }));
    out.cycle = targetCycle ? out.cycles[0] : null;
    out.tasks = (state.tasks || [])
      .filter(t => targetCycle ? t.cycleId === targetCycle.id : t.plotId === target.id)
      .sort((a, b) => (b.date || "").localeCompare(a.date || "")).slice(0, 80)
      .map(t => ({
        title: t.title || "", date: t.date || "", status: t.status || "", type: t.type || "",
        note: t.note || "", cost: Number(t.cost) || 0, revenue: Number(t.revenue) || 0,
        qty: Number(t.qty) || 0, unit: t.unit || "", harvestQty: Number(t.harvestQty) || 0,
        costItems: (t.costItems || []).slice(0, 8).map(it => ({
          name: it.name || "", category: it.category || "", qty: Number(it.qty) || 0, unit: it.unit || "", totalCost: Number(it.totalCost) || 0
        }))
      }));
    let revenue = 0, cost = 0;
    (state.tasks || []).forEach(t => {
      if ((t.status || "") === "done" && (targetCycle ? t.cycleId === targetCycle.id : t.plotId === target.id)) {
        revenue += Number(t.revenue) || 0; cost += Number(t.cost) || 0;
      }
    });
    out.finance = { revenue, cost, net: revenue - cost };
  }
  return out;
}
async function doShareComment(env, request, p) {
  rateLimit(request);
  const s = await env.DB.prepare("SELECT token FROM shares WHERE token = ?1 AND active = 1").bind(String(p.shareToken || "")).first();
  if (!s) throw new Error("ลิงก์ไม่ถูกต้อง");
  const text = String(p.text || "").trim().slice(0, 500);
  const name = String(p.name || "ไม่ระบุชื่อ").trim().slice(0, 60) || "ไม่ระบุชื่อ";
  if (!text) throw new Error("พิมพ์คอมเมนต์ก่อนส่ง");
  await env.DB.prepare("INSERT INTO share_comments (id, token, name, text, created_at) VALUES (?1, ?2, ?3, ?4, ?5)")
    .bind(makeToken().slice(0, 16), s.token, name, text, Date.now()).run();
  return { ok: true };
}

/* ==================== Phase 1 sensor telemetry (read-only) ====================
   The Pi 5 sends normalized samples outbound over HTTPS. Device credentials are
   independent from user sessions and output-control keys, and are hashed in D1.
   No function in this section can write an actuator state. */
async function sensorDeviceFromRequest(env, request) {
  const authorization = String(request.headers.get("Authorization") || "");
  const match = authorization.match(/^Bearer\s+([A-Fa-f0-9]{64})$/);
  if (!match) throw new Error("device credential ไม่ถูกต้อง");
  const tokenHash = await sha256Hex(match[1]);
  const device = await env.DB.prepare(
    "SELECT id, user_id, source_id, name FROM sensor_devices WHERE token_hash = ?1 AND active = 1"
  ).bind(tokenHash).first();
  if (!device) throw new Error("device credential ไม่ถูกต้องหรือถูกยกเลิกแล้ว");
  return device;
}

async function doSensorRegister(env, p) {
  const u = await authUser(env, p.token);
  const sourceId = cleanText(p.source_id, 96);
  if (!SOURCE_ID_RE.test(sourceId)) throw new Error("source_id ไม่ถูกต้อง");
  const name = cleanText(p.name || sourceId, 80);
  const rawToken = makeToken();
  const tokenHash = await sha256Hex(rawToken);
  const existing = await env.DB.prepare(
    "SELECT id FROM sensor_devices WHERE user_id = ?1 AND source_id = ?2"
  ).bind(u.user_id, sourceId).first();
  const id = existing ? existing.id : crypto.randomUUID();
  if (existing) {
    await env.DB.prepare(
      "UPDATE sensor_devices SET name = ?3, token_hash = ?4, active = 1, revoked_at = 0 WHERE user_id = ?1 AND source_id = ?2"
    ).bind(u.user_id, sourceId, name, tokenHash).run();
  } else {
    await env.DB.prepare(
      "INSERT INTO sensor_devices (id,user_id,source_id,name,token_hash,active,created_at,revoked_at) VALUES (?1,?2,?3,?4,?5,1,?6,0)"
    ).bind(id, u.user_id, sourceId, name, tokenHash, Date.now()).run();
  }
  return { id, source_id: sourceId, name, device_token: rawToken, rotated: !!existing };
}

async function doSensorDevices(env, p) {
  const u = await authUser(env, p.token);
  const rows = await env.DB.prepare(
    `SELECT d.id,d.source_id,d.name,d.active,d.created_at,d.revoked_at,l.observed_at,l.received_at,l.quality
     FROM sensor_devices d LEFT JOIN sensor_latest l
       ON l.user_id=d.user_id AND l.source_id=d.source_id
     WHERE d.user_id=?1 ORDER BY d.created_at DESC`
  ).bind(u.user_id).all();
  return { devices: rows.results };
}

async function doSensorRevoke(env, p) {
  const u = await authUser(env, p.token);
  const sourceId = cleanText(p.source_id, 96);
  const res = await env.DB.prepare(
    "UPDATE sensor_devices SET active=0, revoked_at=?3 WHERE user_id=?1 AND source_id=?2"
  ).bind(u.user_id, sourceId, Date.now()).run();
  if (!res.meta.changes) throw new Error("ไม่พบอุปกรณ์เซนเซอร์นี้");
  return { revoked: true, source_id: sourceId };
}

async function doSensorIngest(env, request, p) {
  const device = await sensorDeviceFromRequest(env, request);
  const sample = normalizeTelemetrySample(p.sample, device.source_id);
  const receivedAt = Date.now();
  const values = [
    crypto.randomUUID(), device.user_id, device.id, sample.source_id, sample.observed_at,
    sample.observed_ts, receivedAt, sample.quality, sample.voltage_v, sample.current_ma,
    sample.depth_m, sample.staff_gauge_m, sample.volume_m3, sample.capacity_percent,
    sample.stale_after_s, sample.calibration_id, sample.volume_model_id, sample.sample_count, 0
  ];
  const inserted = await env.DB.prepare(
    `INSERT OR IGNORE INTO sensor_samples
     (id,user_id,device_id,source_id,observed_at,observed_ts,received_at,quality,voltage_v,current_ma,depth_m,staff_gauge_m,volume_m3,capacity_percent,stale_after_s,calibration_id,volume_model_id,sample_count,output_control_allowed)
     VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,?18,?19)`
  ).bind(...values).run();
  const accepted = Number(inserted.meta.changes || 0) > 0;
  if (accepted) await env.DB.prepare(
    `INSERT INTO sensor_latest
     (user_id,source_id,device_id,observed_at,observed_ts,received_at,quality,voltage_v,current_ma,depth_m,staff_gauge_m,volume_m3,capacity_percent,stale_after_s,calibration_id,volume_model_id,sample_count,output_control_allowed)
     VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,0)
     ON CONFLICT(user_id,source_id) DO UPDATE SET
       device_id=excluded.device_id,observed_at=excluded.observed_at,observed_ts=excluded.observed_ts,
       received_at=excluded.received_at,quality=excluded.quality,voltage_v=excluded.voltage_v,current_ma=excluded.current_ma,
       depth_m=excluded.depth_m,staff_gauge_m=excluded.staff_gauge_m,volume_m3=excluded.volume_m3,
       capacity_percent=excluded.capacity_percent,stale_after_s=excluded.stale_after_s,
       calibration_id=excluded.calibration_id,volume_model_id=excluded.volume_model_id,
       sample_count=excluded.sample_count,output_control_allowed=0
     WHERE excluded.observed_ts >= sensor_latest.observed_ts`
  ).bind(device.user_id, sample.source_id, device.id, sample.observed_at, sample.observed_ts, receivedAt,
    sample.quality, sample.voltage_v, sample.current_ma, sample.depth_m, sample.staff_gauge_m,
    sample.volume_m3, sample.capacity_percent, sample.stale_after_s, sample.calibration_id,
    sample.volume_model_id, sample.sample_count).run();
  return {
    accepted,
    duplicate: !accepted,
    source_id: sample.source_id,
    observed_at: sample.observed_at,
    output_control_allowed: false
  };
}

async function requireSensorSource(env, userId, sourceId) {
  const source = await env.DB.prepare(
    "SELECT source_id,name,active FROM sensor_devices WHERE user_id=?1 AND source_id=?2"
  ).bind(userId, sourceId).first();
  if (!source) throw new Error("ไม่พบแหล่งข้อมูลเซนเซอร์นี้");
  return source;
}

async function doSensorCurrent(env, p) {
  const u = await authUser(env, p.token);
  const sourceId = cleanText(p.source_id, 96);
  const device = await requireSensorSource(env, u.user_id, sourceId);
  const row = await env.DB.prepare(
    `SELECT observed_at,observed_ts,received_at,quality,voltage_v,current_ma,depth_m,staff_gauge_m,
            volume_m3,capacity_percent,stale_after_s,calibration_id,volume_model_id,sample_count
     FROM sensor_latest WHERE user_id=?1 AND source_id=?2`
  ).bind(u.user_id, sourceId).first();
  if (!row) return { source: device, status: "NO_DATA", current: null, output_control_allowed: false };
  const ageS = Math.max(0, (Date.now() - Number(row.observed_ts)) / 1000);
  const status = ageS > Number(row.stale_after_s) ? "STALE" : String(row.quality);
  return { source: device, status, age_s: Math.round(ageS * 10) / 10, current: row, output_control_allowed: false };
}

async function doSensorHistory(env, p) {
  const u = await authUser(env, p.token);
  const sourceId = cleanText(p.source_id, 96);
  await requireSensorSource(env, u.user_id, sourceId);
  const hours = Math.min(168, Math.max(1, Math.round(Number(p.hours) || 24)));
  const limit = Math.min(1200, Math.max(24, Math.round(Number(p.limit) || 400)));
  const cutoff = Date.now() - hours * 3600000;
  const rows = await env.DB.prepare(
    `SELECT observed_at,observed_ts,quality,depth_m,volume_m3,capacity_percent,current_ma
     FROM (SELECT observed_at,observed_ts,quality,depth_m,volume_m3,capacity_percent,current_ma
           FROM sensor_samples WHERE user_id=?1 AND source_id=?2 AND observed_ts>=?3
           ORDER BY observed_ts DESC LIMIT ?4)
     ORDER BY observed_ts ASC`
  ).bind(u.user_id, sourceId, cutoff, limit).all();
  return { source_id: sourceId, hours, rows: rows.results, output_control_allowed: false };
}

/* ==================== ระบบน้ำ IoT ====================
   แอป:  water_sync  (ส่งรายการระบบน้ำ+ตารางขึ้นเซิร์ฟเวอร์)
         water_status (อ่านสถานะจริงล่าสุด)
         water_set   (สั่งเปิด/ปิดด้วยมือ + นาที)
         water_register (ออก device key ให้ ESP32)
   อุปกรณ์: water_poll (ดึงคำสั่ง on/off), water_report (รายงานสถานะจริง)
   Cron (ทุกนาที): คิดตารางอัตโนมัติ + เช็คฝน (Open-Meteo) ข้ามรอบถ้าฝนชุก */
async function doWaterSync(env, p) {
  const u = await authUser(env, p.token);
  const systems = Array.isArray(p.systems) ? p.systems : [];
  for (const s of systems) {
    await env.DB.prepare(
      `INSERT INTO water_systems (user_id, system_id, plot_name, name, every_days, time_of_day, minutes, enabled, last_watered, lat, lng, updated_at)
       VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12)
       ON CONFLICT(user_id, system_id) DO UPDATE SET plot_name=?3, name=?4, every_days=?5, time_of_day=?6, minutes=?7, enabled=?8, last_watered=?9, lat=?10, lng=?11, updated_at=?12`
    ).bind(u.user_id, String(s.id || ""), String(s.plotName || ""), String(s.name || ""),
      Number(s.everyDays) || 2, String(s.time || "06:00"), Number(s.minutes) || 30,
      s.enabled ? 1 : 0, String(s.lastWatered || ""), Number(s.lat) || 0, Number(s.lng) || 0, Date.now()).run();
  }
  /* ลบระบบที่ถูกลบจากแอป */
  const existing = await env.DB.prepare("SELECT system_id FROM water_systems WHERE user_id = ?1").bind(u.user_id).all();
  for (const row of existing.results) {
    if (!systems.find(s => String(s.id) === row.system_id)) {
      await env.DB.prepare("DELETE FROM water_systems WHERE user_id = ?1 AND system_id = ?2").bind(u.user_id, row.system_id).run();
    }
  }
  return { synced: systems.length };
}

async function doWaterStatus(env, p) {
  const u = await authUser(env, p.token);
  const rows = await env.DB.prepare("SELECT system_id, plot_name, name, enabled, state, until_ts, last_watered, note, updated_at FROM water_systems WHERE user_id = ?1").bind(u.user_id).all();
  return { states: rows.results };
}

async function doWaterSet(env, p) {
  const u = await authUser(env, p.token);
  const on = p.cmd === "on";
  const minutes = Number(p.minutes) || 30;
  const until = on ? Date.now() + minutes * 60000 : 0;
  const res = await env.DB.prepare("UPDATE water_systems SET state = ?3, until_ts = ?4, updated_at = ?5 WHERE user_id = ?1 AND system_id = ?2")
    .bind(u.user_id, String(p.systemId || ""), on ? "on" : "off", until, Date.now()).run();
  if (!res.meta.changes) throw new Error("ไม่พบระบบน้ำนี้บนเซิร์ฟเวอร์ (ลองซิงก์ก่อน)");
  return { state: on ? "on" : "off", minutes, until };
}

async function doWaterRegister(env, p) {
  const u = await authUser(env, p.token);
  const key = makeToken();
  await env.DB.prepare("INSERT INTO water_devices (user_id, device_key, name, created_at) VALUES (?1, ?2, ?3, ?4)")
    .bind(u.user_id, key, String(p.name || "valve-controller").slice(0, 60), Date.now()).run();
  return { device_key: key };
}

async function doWaterKeys(env, p) {
  const u = await authUser(env, p.token);
  const rows = await env.DB.prepare("SELECT device_key, name, created_at FROM water_devices WHERE user_id = ?1 ORDER BY created_at DESC").bind(u.user_id).all();
  return { devices: rows.results };
}

async function deviceUser(env, key) {
  const dev = await env.DB.prepare("SELECT user_id FROM water_devices WHERE device_key = ?1").bind(String(key || "")).first();
  if (!dev) throw new Error("device key ไม่ถูกต้อง");
  return dev.user_id;
}

async function doWaterPoll(env, p) {
  const uid2 = await deviceUser(env, p.device_key);
  const now = Date.now();
  /* ปิดอัตโนมัติเมื่อหมดเวลา */
  await env.DB.prepare("UPDATE water_systems SET state = 'off' WHERE user_id = ?1 AND state = 'on' AND until_ts <= ?2").bind(uid2, now).run();
  const rows = await env.DB.prepare("SELECT system_id, state, until_ts FROM water_systems WHERE user_id = ?1").bind(uid2).all();
  return { cmds: rows.results.map(r => ({ system_id: r.system_id, on: r.state === "on" && r.until_ts > now })) };
}

async function doWaterReport(env, p) {
  const uid2 = await deviceUser(env, p.device_key);
  await env.DB.prepare("UPDATE water_systems SET state = ?3, updated_at = ?4 WHERE user_id = ?1 AND system_id = ?2")
    .bind(uid2, String(p.system_id || ""), p.state === "on" ? "on" : "off", Date.now()).run();
  return { ok: true };
}

/* Cron: ตัดสินใจให้น้ำอัตโนมัติทุกนาที (เวลาไทย UTC+7) + ข้ามรอบถ้าพยากรณ์ฝนชุก */
async function cronWater(env) {
  const nowBkk = new Date(Date.now() + 7 * 3600 * 1000);
  const today = nowBkk.toISOString().slice(0, 10);
  const nowHM = nowBkk.toISOString().slice(11, 16);
  /* ปิดวาล์วที่หมดเวลา */
  await env.DB.prepare("UPDATE water_systems SET state = 'off' WHERE state = 'on' AND until_ts <= ?1").bind(Date.now()).run();
  /* ระบบที่ถึงเวลา (enabled, ยังไม่ให้วันนี้, ถึงเวลาตั้งไว้) */
  const due = await env.DB.prepare(
    "SELECT user_id, system_id, minutes, lat, lng FROM water_systems WHERE enabled = 1 AND last_watered <> ?1 AND time_of_day <= ?2"
  ).bind(today, nowHM).all();
  const weatherCache = new Map();
  for (const row of due.results) {
    let skip = "";
    /* เช็คฝน: ถ้ามีพิกัดและพยากรณ์ฝนชุก → ข้ามรอบ (ฝนช่วยรดน้ำแทน) */
    if (row.lat && row.lng) {
      const ck = row.lat.toFixed(2) + "," + row.lng.toFixed(2);
      let w = weatherCache.get(ck);
      if (!w) {
        try {
          const res = await fetch("https://api.open-meteo.com/v1/forecast?latitude=" + row.lat + "&longitude=" + row.lng + "&daily=precipitation_probability_max,precipitation_sum&forecast_days=1&timezone=auto");
          const jj = await res.json();
          const prob = (jj.daily && jj.daily.precipitation_probability_max && jj.daily.precipitation_probability_max[0]) || 0;
          const mm = (jj.daily && jj.daily.precipitation_sum && jj.daily.precipitation_sum[0]) || 0;
          w = { prob: Number(prob) || 0, mm: Number(mm) || 0 };
        } catch (e) { w = { prob: 0, mm: 0 }; }
        weatherCache.set(ck, w);
      }
      if (w.prob >= 70 || w.mm >= 3) skip = "ข้ามรอบ " + today + " — พยากรณ์ฝน " + w.prob + "% (" + w.mm + " มม.)";
    }
    if (skip) {
      /* ฝนตก = น้ำได้แล้ว → เลื่อนรอบไปวันถัดไปตาม interval */
      await env.DB.prepare("UPDATE water_systems SET last_watered = ?3, note = ?4, updated_at = ?5 WHERE user_id = ?1 AND system_id = ?2")
        .bind(row.user_id, row.system_id, today, skip, Date.now()).run();
    } else {
      const until = Date.now() + (row.minutes || 30) * 60000;
      await env.DB.prepare("UPDATE water_systems SET state = 'on', until_ts = ?3, last_watered = ?4, note = '', updated_at = ?5 WHERE user_id = ?1 AND system_id = ?2")
        .bind(row.user_id, row.system_id, until, today, Date.now()).run();
    }
  }
}

async function doRegister(env, request, p) {
  rateLimit(request);
  const email = String(p.email || "").trim().toLowerCase();
  const password = String(p.password || "");
  const name = String(p.name || "").trim().slice(0, 80);
  if (!EMAIL_RE.test(email)) throw new Error("รูปแบบอีเมลไม่ถูกต้อง");
  if (password.length < 6) throw new Error("รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร");
  const exists = await env.DB.prepare("SELECT id FROM users WHERE email = ?1").bind(email).first();
  if (exists) throw new Error("อีเมลนี้ถูกใช้แล้ว");
  const id = crypto.randomUUID();
  await env.DB.prepare("INSERT INTO users (id, email, pass_hash, name, created_at) VALUES (?1, ?2, ?3, ?4, ?5)")
    .bind(id, email, await hashPassword(password, makeSalt()), name, Date.now()).run();
  const token = await createSession(env, id);
  return { token, email, name };
}

async function doLogin(env, request, p) {
  rateLimit(request);
  const email = String(p.email || "").trim().toLowerCase();
  const password = String(p.password || "");
  const row = await env.DB.prepare("SELECT id, pass_hash, email, name FROM users WHERE email = ?1").bind(email).first();
  if (row && !String(row.pass_hash || "").startsWith("pbkdf2$")) throw new Error("บัญชีนี้สมัครด้วย Google กรุณาใช้ปุ่ม Google");
  /* ถ้าไม่พบอีเมล ก็แฮชทึบ ๆ ให้เสียเวลาเท่ากัน กันการเดาว่าอีเมลนี้มีในระบบ */
  const stored = row ? row.pass_hash : "pbkdf2$" + ITERATIONS + "$" + makeSalt() + "$" + b64(crypto.getRandomValues(new Uint8Array(32)));
  const parts = stored.split("$");
  /* hashPassword คืนสตริงเต็ม pbkdf2$iter$salt$hash — เทียบเฉพาะส่วน hash */
  const testHash = (await hashPassword(password, parts[2])).split("$")[3];
  if (!row || testHash !== parts[3]) throw new Error("อีเมลหรือรหัสผ่านไม่ถูกต้อง");
  const token = await createSession(env, row.id);
  return { token, email: row.email, name: row.name };
}

function doGoogleConfig(env) {
  return { client_id: googleClientIds(env)[0] || "" };
}

async function doGoogleLogin(env, request, p) {
  rateLimit(request);
  await ensureGoogleColumns(env);
  const g = await verifyGoogleCredential(env, p.credential);
  if (!g.sub) throw new Error("Google credential ไม่สมบูรณ์");
  let row = await env.DB.prepare("SELECT id, email, name, google_sub FROM users WHERE google_sub = ?1 AND google_sub <> ''").bind(g.sub).first();
  if (!row) row = await env.DB.prepare("SELECT id, email, name, google_sub FROM users WHERE email = ?1").bind(g.email).first();
  if (row) {
    const nextName = row.name || g.name || "";
    await env.DB.prepare("UPDATE users SET google_sub = CASE WHEN COALESCE(google_sub,'') = '' THEN ?1 ELSE google_sub END, name = ?2 WHERE id = ?3")
      .bind(g.sub, nextName, row.id).run();
    const token = await createSession(env, row.id);
    return { token, email: row.email, name: nextName, provider: "google", created: false };
  }
  const id = crypto.randomUUID();
  await env.DB.prepare("INSERT INTO users (id, email, pass_hash, name, created_at, google_sub) VALUES (?1, ?2, ?3, ?4, ?5, ?6)")
    .bind(id, g.email, "google$" + g.sub, g.name, Date.now(), g.sub).run();
  const token = await createSession(env, id);
  return { token, email: g.email, name: g.name, provider: "google", created: true };
}

async function doLogout(env, p) {
  if (p.token) await env.DB.prepare("DELETE FROM sessions WHERE token = ?1").bind(p.token).run();
  return { loggedOut: true };
}

async function doMe(env, p) {
  const u = await authUser(env, p.token);
  const d = await env.DB.prepare("SELECT updated_at FROM user_data WHERE user_id = ?1").bind(u.user_id).first();
  return { email: u.email, name: u.name, updated_at: d ? d.updated_at : 0, admin: isAdminEmail(env, u.email) };
}

async function doSave(env, p) {
  const u = await authUser(env, p.token);
  const data = JSON.stringify(sanitizeAppState(p.data || {}));
  if (data.length > 900000) throw new Error("ข้อมูลใหญ่เกิน (~0.9MB) — ติดต่อผู้ดูแล");
  const expected = p.base_updated_at == null ? null : Number(p.base_updated_at);
  if (expected !== null && (!Number.isSafeInteger(expected) || expected < 0)) throw new Error("รุ่นข้อมูลไม่ถูกต้อง กรุณาโหลดใหม่");
  // Check and write in one statement so concurrent devices cannot pass the same revision.
  const row = await env.DB.prepare(
    `INSERT INTO user_data (user_id, data, updated_at) VALUES (?1, ?2, ?3)
     ON CONFLICT(user_id) DO UPDATE SET data = excluded.data,
       updated_at = MAX(user_data.updated_at + 1, excluded.updated_at)
     WHERE ?4 IS NULL OR user_data.updated_at = ?4
     RETURNING updated_at`
  ).bind(u.user_id, data, Date.now(), expected).first();
  if (!row) return { conflict: true };
  return { updated_at: row.updated_at };
}

async function doLoad(env, p) {
  const u = await authUser(env, p.token);
  const d = await env.DB.prepare("SELECT data, updated_at FROM user_data WHERE user_id = ?1").bind(u.user_id).first();
  if (!d) return { data: null, updated_at: 0 };
  let parsed = null;
  try { parsed = sanitizeAppState(d.data); } catch (e) { /* ข้อมูลเสียหาย */ }
  return { data: parsed, updated_at: d.updated_at };
}

/* Payment evidence is owner-authenticated and never served by the public photo route. */
async function saleSlipAction(env, p) {
  const u = await authUser(env, p.token);
  if (!env.PHOTOS) throw new Error('พื้นที่เก็บสลิปยังไม่พร้อม');
  const prefix = 'sale-private/' + u.user_id + '/';
  if (p.action === 'sale_slip_put') {
    const ct = p.contentType, b64 = p.data;
    if (!['image/jpeg','image/png','image/webp'].includes(ct) || typeof b64 !== 'string' || b64.length > 2000000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) throw new Error('รูปสลิปไม่ถูกต้องหรือใหญ่เกิน');
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const signature = ct === 'image/jpeg' ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 : ct === 'image/png' ? [137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v) : String.fromCharCode(...bytes.slice(0,4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8,12)) === 'WEBP';
    if (!signature) throw new Error('ไฟล์นี้ไม่ใช่รูปสลิปที่รองรับ');
    const ext = ct === 'image/jpeg' ? 'jpg' : ct === 'image/png' ? 'png' : 'webp';
    const key = prefix + crypto.randomUUID() + '.' + ext;
    await env.PHOTOS.put(key, bytes, {httpMetadata:{contentType:ct}});
    return {key};
  }
  const key = String(p.key || '');
  if (!key.startsWith(prefix) || !/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(key.slice(prefix.length))) throw new Error('ไม่มีสิทธิ์ดูสลิปนี้');
  const obj = await env.PHOTOS.get(key);
  if (!obj || obj.size > 1500000) throw new Error('ไม่พบสลิป');
  const bytes = new Uint8Array(await obj.arrayBuffer());
  if (bytes.length > 1500000) throw new Error('รูปสลิปใหญ่เกิน');
  let binary = '';for (let i=0;i<bytes.length;i+=8192) binary += String.fromCharCode(...bytes.slice(i,i+8192));
  return {src:'data:' + obj.httpMetadata.contentType + ';base64,' + btoa(binary)};
}

/* ---------- รูปภาพ (R2) ---------- */
/* อัปโหลดรูป: base64 (ไม่มี prefix data:) — จำกัดขนาด ~2MB base64 ≈ 1.5MB ไบต์จริง
   key = u/<userId>/<timestamp>-<rand>.jpg — แยกตามเจ้าของ เดายาก */
async function doPhotoPut(env, payload, request) {
  const u = await authUser(env, payload.token);
  const b64 = String(payload.data || "");
  const ct = String(payload.contentType || "image/jpeg");
  if (!b64) throw new Error("ไม่มีข้อมูลรูป");
  if (!["image/jpeg", "image/png", "image/webp"].includes(ct)) throw new Error("ชนิดไฟล์ไม่รองรับ (JPG/PNG/WebP เท่านั้น)");
  if (b64.length > 2 * 1024 * 1024) throw new Error("รูปใหญ่เกิน (จำกัด ~1.5MB หลังย่อ)");
  const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  if (!bytes.length) throw new Error("ข้อมูลรูปว่าง");
  const ext = ct === "image/png" ? "png" : ct === "image/webp" ? "webp" : "jpg";
  if (!env.PHOTOS) throw new Error("R2 ยังไม่พร้อม — ต้องเปิด R2 และสร้าง bucket farmultimate-photos ก่อน");
  const key = "u/" + u.user_id + "/" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "." + ext;
  await env.PHOTOS.put(key, bytes, { httpMetadata: { contentType: ct } });
  const requestUrl = new URL(request.url);
  const photoPrefix = requestUrl.pathname === "/api" || requestUrl.pathname.startsWith("/api/") ? "/api/photo/" : "/photo/";
  return { url: requestUrl.origin + photoPrefix + key, key, size: bytes.length };
}
/* ลบรูป: ต้องเป็นรูปของตัวเองเท่านั้น (prefix u/<userId>/) */
async function doPhotoDel(env, payload) {
  const u = await authUser(env, payload.token);
  let key = String(payload.key || "");
  if (!key && payload.url) {
    try { key = decodeURIComponent(new URL(payload.url).pathname.match(/^\/(?:api\/)?photo\/(.+)$/)?.[1] || ""); } catch (e) {}
  }
  if (!key || !key.startsWith("u/" + u.user_id + "/")) throw new Error("ไม่อนุญาต (ไม่ใช่รูปของคุณ)");
  if (env.PHOTOS) await env.PHOTOS.delete(key);
  return { deleted: key };
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { headers: cors(request, env) });
    /* GET /photo/<key> — เสิร์ฟรูปจาก R2 (อ่านสาธารณะ เพราะ key เดายาก + แชร์/QR ต้องโชว์รูปได้) */
    if (request.method === "GET") {
      const url = new URL(request.url);
      const photoPrefix = url.pathname.startsWith("/api/photo/") ? "/api/photo/" : "/photo/";
      if (url.pathname.startsWith(photoPrefix)) {
        try {
          const key = decodeURIComponent(url.pathname.slice(photoPrefix.length));
          if (!key || key.includes("..")) return new Response("bad key", { status: 400 });
          if (['team-private/','sale-private/','project-private/'].some(prefix => key.startsWith(prefix))) return new Response('Authentication required', {status:403,headers:{'Cache-Control':'no-store'}});
          if (!env.PHOTOS) return new Response("R2 ยังไม่พร้อม", { status: 503 });
          const obj = await env.PHOTOS.get(key);
          if (!obj) return new Response("ไม่พบรูป", { status: 404 });
          return new Response(obj.body, {
            headers: {
              "Content-Type": (obj.httpMetadata && obj.httpMetadata.contentType) || "image/jpeg",
              "Cache-Control": "public, max-age=31536000, immutable",
              "Access-Control-Allow-Origin": "*"
            }
          });
        } catch (e) { return new Response("photo error", { status: 500 }); }
      }
      return json({ ok: false, error: "ใช้ POST เท่านั้น" }, 405, request, env);
    }
    if (request.method !== "POST") return json({ ok: false, error: "ใช้ POST เท่านั้น" }, 405, request, env);
    let payload = {};
    try { payload = await request.json(); } catch (e) { /* ปล่อยว่าง */ }
    try {
      let data;
      if (payload.action === "health") data = {
        service: "flytech-farmultimate-api",
        mode: "SENSOR_PHASE1_READ_ONLY",
        capabilities: env.PHOTOS ? ['project_files_v1'] : [],
        output_control_allowed: false
      };
      else if (String(payload.action || '').startsWith('team_')) data = await teamAction(env,payload,await authUser(env,payload.token));
      else if (payload.action === "status") { await requireAdmin(env, payload.token); data = await doStatus(env); }
      else if (payload.action === "push") { await requireAdmin(env, payload.token); data = await doPush(env, payload.records || []); }
      else if (payload.action === "pull") { await requireAdmin(env, payload.token); data = await doPull(env); }
      else if (payload.action === "stock_lark_sync") data = await doStockLarkSync(env, payload);
      else if (payload.action === "google_config") data = doGoogleConfig(env);
      else if (payload.action === "google_login") data = await doGoogleLogin(env, request, payload);
      else if (payload.action === "register") data = await doRegister(env, request, payload);
      else if (payload.action === "login") data = await doLogin(env, request, payload);
      else if (payload.action === "logout") data = await doLogout(env, payload);
      else if (payload.action === "me") data = await doMe(env, payload);
      else if (payload.action === "save") data = await doSave(env, payload);
      else if (payload.action === "load") data = await doLoad(env, payload);
      else if (payload.action === "admin_list") data = await doAdminList(env, payload);
      else if (payload.action === "admin_get") data = await doAdminGet(env, payload);
      else if (payload.action === "sensor_register") data = await doSensorRegister(env, payload);
      else if (payload.action === "sensor_devices") data = await doSensorDevices(env, payload);
      else if (payload.action === "sensor_revoke") data = await doSensorRevoke(env, payload);
      else if (payload.action === "sensor_ingest") data = await doSensorIngest(env, request, payload);
      else if (payload.action === "sensor_current") data = await doSensorCurrent(env, payload);
      else if (payload.action === "sensor_history") data = await doSensorHistory(env, payload);
      else if (payload.action === "water_sync") { requireOutputControl(env); data = await doWaterSync(env, payload); }
      else if (payload.action === "water_status") data = await doWaterStatus(env, payload);
      else if (payload.action === "water_set") { requireOutputControl(env); data = await doWaterSet(env, payload); }
      else if (payload.action === "water_register") { requireOutputControl(env); data = await doWaterRegister(env, payload); }
      else if (payload.action === "water_keys") { requireOutputControl(env); data = await doWaterKeys(env, payload); }
      else if (payload.action === "water_poll") { requireOutputControl(env); data = await doWaterPoll(env, payload); }
      else if (payload.action === "water_report") { requireOutputControl(env); data = await doWaterReport(env, payload); }
      else if (payload.action === "market_prices") data = await doMarketPrices(env, payload);
      else if (payload.action === "market_price_history") data = await doMarketPriceHistory(env, payload);
      else if (payload.action === "stock_share_list") data = await doStockShareList(env, payload);
      else if (payload.action === "stock_share_grant") data = await doStockShareGrant(env, payload);
      else if (payload.action === "stock_share_revoke") data = await doStockShareRevoke(env, payload);
      else if (payload.action === "stock_share_get") data = await doStockShareGet(env, payload);
      else if (payload.action === "share_create") data = await doShareCreate(env, payload);
      else if (payload.action === "share_list") data = await doShareList(env, payload);
      else if (payload.action === "share_revoke") data = await doShareRevoke(env, payload);
      else if (payload.action === "share_get") data = await doShareGet(env, payload);
      else if (payload.action === "share_comment") data = await doShareComment(env, request, payload);
      else if (payload.action === "photo_put") data = await doPhotoPut(env, payload, request);
      else if (payload.action === "photo_del") data = await doPhotoDel(env, payload);
      else if (['sale_slip_put','sale_slip_get','project_file_put','project_file_get'].includes(payload.action)) {
        data = payload.action.startsWith('project_file_')
          ? await projectFileAction(env, payload, await authUser(env, payload.token))
          : await saleSlipAction(env, payload);
        const response = json({ok:true,data}, 200, request, env);
        response.headers.set('Cache-Control', 'no-store');
        return response;
      }
      else throw new Error("ไม่รู้จัก action: " + payload.action);
      return json({ ok: true, data }, 200, request, env);
    } catch (e) {
      return json({ ok: false, error: String(e.message || e) }, 400, request, env);
    }
  },
  async scheduled(event, env, ctx) {
    if (outputControlEnabled(env)) {
      try { await cronWater(env); } catch (e) { console.error("cron water error:", e); }
    }
    /* บันทึกราคาตลาดวันนี้ลง D1 (ทุกนาที แต่ INSERT OR REPLACE = idempotent)
       เช็คเฉพาะช่วง 08:00–08:59 BKK เพื่อไม่ให้ query DB ทุกนาที */
    try {
      const hBkk = new Date(Date.now() + 7 * 3600 * 1000).getUTCHours();
      if (hBkk === 8) await doRecordPrices(env);
    } catch (e) { console.error("cron price error:", e); }
  }
};
