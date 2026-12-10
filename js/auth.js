/* ============================================================
   FARMULTIMATE SOLUTIONS — บัญชีผู้ใช้ + ซิงก์ข้อมูลขึ้นคลาวด์ (Cloudflare D1)
   - บังคับล็อกอินก่อนใช้งาน (auth gate ครอบทั้งเว็บ)
   - ล็อกอินด้วยอีเมล+รหัสผ่าน หรือ Google (ตรวจ ID token ฝั่ง Worker)
   - แต่ละบัญชีมีข้อมูลของตัวเอง (แปลง/รอบ/งาน/สต็อก/ใบเสร็จ)
   - เก็บซ้อนใน localStorage ด้วยเสมอ → ล็อกอินค้างไว้แล้วออฟไลน์ใช้ได้ต่อ
   - บันทึกทุกครั้ง = เด้งขึ้นคลาวด์อัตโนมัติ (หน่วง 2.5 วินาทีรวบรวมก่อน)
   ============================================================ */
"use strict";

const AUTH_API = FarmUltimateRuntime.apiUrl;
const AUTH_NAMESPACE = FarmUltimateRuntime.storageNamespace ? "::" + FarmUltimateRuntime.storageNamespace : "";
const SESSION_KEY = "farmult-session-v1" + AUTH_NAMESPACE;   /* {token, email, name} */
const CLOUD_TS_KEY = "farmult-cloud-ts-v1" + AUTH_NAMESPACE; /* updated_at ล่าสุดของข้อมูลบนคลาวด์ที่เคยเห็น */
const OWNER_KEY = "farmult-data-owner" + AUTH_NAMESPACE;     /* บัญชีเจ้าของข้อมูลที่กำลังเปิดใช้ในเครื่องนี้ */
const LOCAL_DIRTY_KEY = "farmult-local-dirty-v1" + AUTH_NAMESPACE;
const GOOGLE_SCRIPT_SRC = "https://accounts.google.com/gsi/client";

function maskEmailForDisplay(email) {
  const raw = String(email || "").trim();
  const at = raw.indexOf("@");
  if (at <= 0) return raw ? "ซ่อนอีเมล" : "";
  const local = raw.slice(0, at);
  const domain = raw.slice(at + 1);
  const keep = local.length <= 4 ? Math.min(2, local.length) : 4;
  return `${local.slice(0, keep)}***@${domain}`;
}

function shareTokenFromUrl() {
  try { return String(new URL(location.href).searchParams.get("share") || "").trim(); }
  catch (e) { return ""; }
}
function landingPreviewFromUrl() {
  try { const url = new URL(location.href); return url.searchParams.get("landing") === "1" || ["#privacy", "#terms"].includes(url.hash); }
  catch (e) { return false; }
}

function localSensorPreviewFromUrl() {
  try {
    const u = new URL(location.href);
    const localHost = u.hostname === "127.0.0.1" || u.hostname === "localhost";
    return localHost && (u.searchParams.get("sensorPreview") === "1" || u.searchParams.get("projectPreview") === "1");
  } catch (e) { return false; }
}

const LOCAL_SENSOR_PREVIEW = localSensorPreviewFromUrl();

/* โหลดเซสชันค้างไว้จากเครื่องนี้ */
const Auth = {
  session: null,
  shareMode: shareTokenFromUrl(),
  landingMode: landingPreviewFromUrl(),
  syncing: false,
  suppress: false,
  timer: null,
  _askedThisLoad: false,
  _silentLocalSave: false,
  _googleConfig: null,
  _googleScript: null,
  _googleInitializedClient: "",
  _googleRenderedMode: "",
};
try { Auth.session = JSON.parse(localStorage.getItem(SESSION_KEY) || "null"); } catch (e) {}
if (LOCAL_SENSOR_PREVIEW) {
  Auth.session = { token: "", email: "sensor-preview@local.invalid", name: "Sensor Preview", localPreview: true };
}

/* ล็อกทันทีตั้งแต่ไฟล์นี้โหลด (ก่อน app.js render) — เครื่องที่ไม่มีเซสชันจะเห็นแต่หน้าล็อกอิน */
document.documentElement.classList.toggle("auth-locked", Auth.landingMode || !(Auth.session || Auth.shareMode));

/* กันข้อความที่ผู้ใช้เคยแก้ไว้แล้วเพี้ยน (ตัวอักษรที่แสดงไม่ได้) — ลบทิ้งให้ใช้ค่าเริ่มต้น */
try {
  if (typeof S !== "undefined" && S && S.texts) {
    Object.keys(S.texts).forEach(k => {
      if (typeof S.texts[k] === "string" && /[\uFFFD\u25A1\u25AF]/.test(S.texts[k])) delete S.texts[k];
    });
  }
} catch (e) {}

function authCall(action, extra) {
  const controller = ["load", "save", "photo_put", "project_file_put", "project_file_get"].includes(action) ? new AbortController() : null;
  const timeout = controller ? setTimeout(() => controller.abort(), 20000) : null;
  return fetch(AUTH_API, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    ...(controller ? { signal: controller.signal } : {}),
    body: JSON.stringify(Object.assign({ action }, extra || {}))
  }).then(r => r.json()).catch(() => ({ ok: false, error: "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจอินเทอร์เน็ต" }))
    .finally(() => { if (timeout !== null) clearTimeout(timeout); });
}

function setSession(s) {
  const oldEmail = Auth.session && Auth.session.email;
  const identityChanged = oldEmail !== (s && s.email) || (Auth.session && Auth.session.token) !== (s && s.token);
  Auth.session = s;
  if (identityChanged) {
    Auth._syncEpoch = (Auth._syncEpoch || 0) + 1;
    clearTimeout(Auth.timer);
    Auth._syncPromise = null;
    Auth._conflict = null;
    Auth.syncing = false;
    Auth.syncState = null;
    Auth.syncMessage = null;
    Auth.formEditing = false;
    Auth._editingForm = null;
  }
  const newEmail = s && s.email;
  if (oldEmail !== newEmail) {
    App._stockShares = { outgoing: [], incoming: [] };
    App._stockSharesLoaded = false;
    App._stockSharedCache = {};
    try { if (typeof stockViewKey !== "undefined") stockViewKey = "own"; } catch (e) {}
  }
  document.documentElement.classList.toggle("auth-locked", Auth.landingMode || !(s || Auth.shareMode));
  if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
  else localStorage.removeItem(SESSION_KEY);
}
function cloudSafeState(state) { const copy = JSON.parse(JSON.stringify(state || {})); delete copy.adminPass; return copy; }
Auth.putProjectFile = async function(file, session = Auth.session) {
  if (!session?.token || navigator.onLine === false) throw new Error('เชื่อมต่ออินเทอร์เน็ตและเข้าสู่ระบบก่อนแนบเอกสาร');
  const data = String(file.data || '').match(/^data:[^,]*;base64,([A-Za-z0-9+/=]+)$/)?.[1];
  if (!data) throw new Error('ข้อมูลเอกสารไม่สมบูรณ์');
  const result = await authCall('project_file_put', {token:session.token, name:file.name, data});
  if (Auth.session !== session) throw new Error('บัญชีเปลี่ยน กรุณาแนบเอกสารใหม่');
  if (!result.ok || !result.data?.key) throw new Error(result.error || 'เก็บเอกสารไม่สำเร็จ');
  const reference = {...file, key:result.data.key, size:result.data.size};
  delete reference.data;
  return reference;
};
Auth.getProjectFile = async function(file) {
  const session = Auth.session;
  if (!session?.token) throw new Error('เข้าสู่ระบบก่อนดาวน์โหลดเอกสาร');
  const result = await authCall('project_file_get', {token:session.token, key:file.key});
  if (Auth.session !== session) throw new Error('บัญชีเปลี่ยน กรุณาดาวน์โหลดใหม่');
  if (!result.ok) throw new Error(result.error || 'ดาวน์โหลดเอกสารไม่สำเร็จ');
  return 'data:application/octet-stream;base64,' + result.data.data;
};
async function cloudProjectFiles(state, session) {
  const uploaded = new Map();
  for (const project of state.projects || []) {
    for (const holder of [project, ...(project.reportVersions || [])]) {
      if (!Array.isArray(holder.attachments)) continue;
      for (let i = 0; i < holder.attachments.length; i++) {
        const file = holder.attachments[i];
        if (!/^data:[^,]*;base64,/.test(file.data || '')) continue;
        const identity = file.name + '\n' + file.data;
        if (!uploaded.has(identity)) uploaded.set(identity, await Auth.putProjectFile(file, session));
        const reference = {...file, key:uploaded.get(identity).key, size:uploaded.get(identity).size};
        delete reference.data;
        holder.attachments[i] = reference;
      }
    }
  }
  return state;
}
function accountScopedKey(base, email) {
  return base + "::" + String(email || (Auth.session && Auth.session.email) || "").toLowerCase();
}
Auth.googleStatus = function (msg) {
  const el = document.getElementById("ag_google_status");
  if (el) el.textContent = msg || "";
};
function googleFriendlyError(msg) {
  const text = String(msg || "");
  if (/ไม่รู้จัก action|unknown action/i.test(text)) return "ต้องอัปเดตเซิร์ฟเวอร์ก่อน ปุ่ม Google ถึงจะใช้งานได้";
  if (/GOOGLE_CLIENT_ID|client id/i.test(text)) return "ต้องตั้งค่า Google Client ID ในเซิร์ฟเวอร์ก่อน";
  return text || "Google Sign-In ยังไม่พร้อมใช้งาน";
}
Auth.googleConfig = async function () {
  if (Auth._googleConfig) return Auth._googleConfig;
  const r = await authCall("google_config");
  Auth._googleConfig = r.ok ? (r.data || {}) : { client_id: "", error: googleFriendlyError(r.error || "โหลด Google ไม่สำเร็จ") };
  return Auth._googleConfig;
};
Auth.loadGoogleScript = function () {
  if (window.google && google.accounts && google.accounts.id) return Promise.resolve();
  if (Auth._googleScript) return Auth._googleScript;
  Auth._googleScript = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = GOOGLE_SCRIPT_SRC;
    s.async = true;
    s.defer = true;
    s.onload = resolve;
    s.onerror = () => reject(new Error("โหลด Google Sign-In ไม่สำเร็จ"));
    document.head.appendChild(s);
  });
  return Auth._googleScript;
};
function cloudTs() {
  const scoped = accountScopedKey(CLOUD_TS_KEY);
  const legacy = localStorage.getItem(OWNER_KEY) === (Auth.session && Auth.session.email)
    ? localStorage.getItem(CLOUD_TS_KEY) : 0;
  return Number(localStorage.getItem(scoped) || legacy) || 0;
}
function setCloudTs(ts) {
  const value = String(Number(ts) || 0);
  localStorage.setItem(accountScopedKey(CLOUD_TS_KEY), value);
  localStorage.setItem(CLOUD_TS_KEY, value);
}
function localDirty() {
  return localStorage.getItem(accountScopedKey(LOCAL_DIRTY_KEY)) === "1";
}
function setLocalDirty(dirty) {
  const key = accountScopedKey(LOCAL_DIRTY_KEY);
  if (dirty) localStorage.setItem(key, "1");
  else localStorage.removeItem(key);
}
function localHasData() {
  return (S.plots && S.plots.length) || (S.cycles && S.cycles.length) ||
         (S.tasks && S.tasks.length) || (S.stock && S.stock.length) ||
         (S.sales && S.sales.length) || (S.equipment && S.equipment.length) || (S.trials && S.trials.length) || (S.projects && S.projects.length);
}
function cloudHasContent(d) {
  return !!(d && ((d.plots && d.plots.length) || (d.cycles && d.cycles.length) ||
    (d.tasks && d.tasks.length) || (d.stock && d.stock.length) ||
    (d.sales && d.sales.length) || (d.equipment && d.equipment.length) || (d.projects && d.projects.length) || (d.trials && d.trials.length)));
}

/* ==================== แยกข้อมูลรายบัญชีในเครื่อง ====================
   แต่ละบัญชีมี storage slot ของตัวเอง: "kaset-poomjai-v51::<email>"
   - ล็อกอินบัญชีไหน = สลับเข้า slot ของบัญชีนั้นทันที (ห้ามเห็นข้ามบัญชี)
   - key รวม (STORAGE_KEY) ใช้เฉพาะตอนยังไม่มีใครล็อกอิน (ข้อมูลเดิมก่อนมีระบบบัญชี) */
function slotKey(email) { return STORAGE_KEY + AUTH_NAMESPACE + "::" + String(email || "").toLowerCase(); }

function loadSlotIntoS(email) {
  try {
    const raw = localStorage.getItem(slotKey(email));
    if (raw) {
      const s = JSON.parse(raw);
      if (s && typeof s === "object") {
        ensureTaskIds(s);
        ensureDefaults(s);
        s.version = 54;
        return s;
      }
    }
  } catch (e) { /* slot เสียหาย → เริ่มใหม่ */ }
  return null;
}

/* ค่าเริ่มต้นล้วน (seed) — แคชไว้ครั้งเดียว ครบทุกฟิลด์ (role/cycles/workers ฯลฯ) */
let SEED_SNAPSHOT = null;
function blankState() {
  if (!SEED_SNAPSHOT) {
    SEED_SNAPSHOT = seed();
    ensureDefaults(SEED_SNAPSHOT);
  }
  return JSON.parse(JSON.stringify(SEED_SNAPSHOT));
}

function normalizedAccountState(newState) {
  /* ฐาน = seed ครบทุกฟิลด์ แล้วทับด้วยข้อมูลของบัญชี — กันฟิลด์ขาด (slot เก่า/คลาวด์คนละเวอร์ชัน) */
  const merged = Object.assign(blankState(), newState || {});
  try { ensureTaskIds(merged); ensureDefaults(merged); } catch (e) {}
  merged.version = 54;
  return merged;
}
function resetSTo(newState) {
  const merged = normalizedAccountState(newState);
  Object.keys(S).forEach(k => { delete S[k]; });
  Object.assign(S, merged);
}

/* สลับเข้า slot ของบัญชีที่เพิ่งล็อกอิน — เรียกหลัง setSession เสมอ */
Auth.switchAccount = function () {
  if (!Auth.session) return;
  const email = Auth.session.email;
  const owner = localStorage.getItem(OWNER_KEY);
  if (owner === email) return; /* บัญชีเดิม — S ถูกต้องอยู่แล้ว */
  const cached = loadSlotIntoS(email);
  let carriedLocalData = false;
  if (cached) {
    resetSTo(cached);
  } else if (!owner && localHasData()) {
    /* เครื่องยังไม่มีเจ้าของ + มีข้อมูลเดิมก่อนมีระบบบัญชี → ให้บัญชีนี้รับไป (bootCheck จะอัปขึ้นคลาวด์) */
    carriedLocalData = true;
  } else {
    resetSTo(blankState());
  }
  localStorage.setItem(OWNER_KEY, email);
  localStorage.removeItem(STORAGE_KEY); /* ปิด key รวม — กันบัญชีอื่นเห็นข้อมูลนี้ */
  Auth._silentLocalSave = !carriedLocalData;
  saveState(S); /* เขียนลง slot ของบัญชีนี้ */
  Auth._silentLocalSave = false;
  if (carriedLocalData) setLocalDirty(true);
};

/* ---------- sync ---------- */
Auth.setSyncStatus = function (state, message) {
  Auth.syncState = state;
  Auth.syncMessage = message;
  const el = document.getElementById("syncStatus");
  if (el) {
    el.dataset.state = state;
    const label = el.querySelector("span");
    if (label) label.textContent = message;
    el.title = message;
    el.setAttribute("aria-label", state === "reauth" ? "เข้าสู่ระบบใหม่เพื่อซิงก์ข้อมูล" : message);
    el.onclick = state === "reauth" ? () => Auth.reauthenticate() : () => App.authSyncNow();
  }
};
Auth.syncStatusHtml = function () {
  if (LOCAL_SENSOR_PREVIEW) return '<div class="sync-status" role="status"><i aria-hidden="true"></i><span>ข้อมูลตัวอย่าง · เก็บในเครื่องนี้</span></div>';
  if (!Auth.session) return "";
  const state = Auth.syncState || (localDirty() ? "pending" : "checking");
  const message = Auth.syncMessage || (localDirty() ? "บันทึกในเครื่องแล้ว · รอซิงก์" : "กำลังตรวจข้อมูลล่าสุด");
  const needsLogin = state === "reauth";
  return `<button id="syncStatus" class="sync-status" data-state="${state}" onclick="${needsLogin ? "Auth.reauthenticate()" : "App.authSyncNow()"}" title="${esc(message)}" aria-label="${esc(needsLogin ? "เข้าสู่ระบบใหม่เพื่อซิงก์ข้อมูล" : message)}"><i aria-hidden="true"></i><span role="status" aria-live="polite">${esc(message)}</span>${ic(needsLogin ? "lock" : "refresh")}</button>`;
};
Auth.canApplyCloud = function () {
  const active = document.activeElement;
  const editing = Auth.formEditing && (!Auth._editingForm || Auth._editingForm.isConnected);
  return !document.querySelector("#modalRoot .modal") && !editing &&
    !(active && active.matches("input, textarea, select, [contenteditable='true']"));
};
Auth.retrySync = function () {
  clearTimeout(Auth.timer);
  Auth._retryDelay = Math.min((Auth._retryDelay || 2500) * 2, 30000);
  Auth.timer = setTimeout(() => Auth.saveNow(), Auth._retryDelay);
};
Auth.queueSave = function () {
  if (LOCAL_SENSOR_PREVIEW) return;
  if (!Auth.session || Auth.suppress || Auth._silentLocalSave) return;
  Auth.formEditing = false;
  Auth.setSyncStatus("pending", "บันทึกในเครื่องแล้ว · รอซิงก์");
  clearTimeout(Auth.timer);
  Auth.timer = setTimeout(() => Auth.saveNow(), 2500);
};

Auth.saveNow = function (options) {
  if (LOCAL_SENSOR_PREVIEW) return Promise.resolve({ok:false,localPreview:true});
  if (!Auth.session || Auth.shareMode) return Promise.resolve({ ok: false });
  if (Auth._recoveryBusy) return Promise.resolve({ ok: false, deferred: true });
  if (Auth._syncPromise) return Auth._syncPromise;
  const session = Auth.session;
  const epoch = Auth._syncEpoch || 0;
  const current = () => Auth.session && Auth.session.token === session.token && (Auth._syncEpoch || 0) === epoch;
  Auth.syncing = true;
  const work = async () => {
    if (navigator.onLine === false) {
      Auth.setSyncStatus("offline", localDirty() ? "ออฟไลน์ · บันทึกในเครื่องแล้ว รอส่ง" : "ออฟไลน์ · ใช้ข้อมูลในเครื่อง");
      return { ok: false, offline: true };
    }
    Auth.setSyncStatus("checking", "กำลังซิงก์ข้อมูล");
    const loaded = await authCall("load", { token: session.token });
    if (!current()) return { ok: false };
    if (!loaded.ok) throw new Error(loaded.error || "เชื่อมต่อไม่ได้");
    const remote = loaded.data || {};
    const revision = Number(remote.updated_at) || 0;
    const snapshot = JSON.stringify(cloudSafeState(S));
    if (options && options.replaceRevision !== undefined && options.localSnapshot !== snapshot) {
      Auth.setSyncStatus("conflict", "ข้อมูลในเครื่องเปลี่ยนแล้ว · ตรวจสอบใหม่ก่อนซิงก์");
      return { ok: false, conflict: true };
    }
    // Another tab shares the dirty flag and storage slot, but has its own in-memory S.
    // It must not acknowledge or replace a newer local edit that it has never loaded.
    const storedLocal = localStorage.getItem(slotKey(session.email));
    if(localDirty() && storedLocal && JSON.stringify(cloudSafeState(JSON.parse(storedLocal))) !== snapshot){
      Auth.setSyncStatus("incoming", "อีกแท็บมีข้อมูลใหม่ · โหลดหน้าใหม่ก่อนแก้ไข");
      return {ok:false,deferred:true,otherTab:true};
    }
    const remoteMatches = remote.data && JSON.stringify(normalizedAccountState(remote.data)) === snapshot;
    const changed = revision !== cloudTs();
    if (!remoteMatches && options && options.replaceRevision !== undefined) {
      if (options.replaceRevision !== revision) {
        Auth._conflict = remote;
        Auth.setSyncStatus("conflict", "คลาวด์มีข้อมูลใหม่อีกครั้ง · ตรวจสอบก่อนซิงก์");
        return { ok: false, conflict: true };
      }
      if (localDirty() && remote.data) {
        try { await Recovery.save(session.email, S, remote.data, revision, "push"); }
        catch (error) { throw new Error("สำรองข้อมูลไม่สำเร็จ ตรวจพื้นที่เก็บข้อมูลก่อนซิงก์ทับ"); }
        if (!current()) return { ok: false };
        if (JSON.stringify(cloudSafeState(S)) !== snapshot) {
          Auth.setSyncStatus("pending", "ข้อมูลในเครื่องเปลี่ยนแล้ว · ยังไม่ได้ซิงก์ทับ");
          return { ok: false, pending: true };
        }
      }
    }
    if (remoteMatches) {
      setCloudTs(revision);
      setLocalDirty(false);
      Auth._conflict = null;
    } else if (remote.data && (changed || !localDirty())) {
      if (localDirty() && !(options && options.replaceRevision === revision)) {
        Auth._conflict = remote;
        Auth.setSyncStatus("conflict", "ข้อมูลเปลี่ยนทั้งสองเครื่อง · ตรวจสอบก่อนซิงก์");
        return { ok: false, conflict: true };
      }
      if (!localDirty()) {
        if (!Auth.canApplyCloud()) {
          Auth.setSyncStatus("incoming", "มีข้อมูลใหม่ · รอกรอกข้อมูลให้เสร็จ");
          return { ok: false, deferred: true };
        }
        applyCloudState(remote.data, revision);
      }
    }
    if (!remote.data && !revision && localHasData()) setLocalDirty(true);
    if (localDirty()) {
      const savedSnapshot = JSON.stringify(cloudSafeState(S));
      const savedLocal = localStorage.getItem(slotKey(session.email));
      const cloudState = await cloudProjectFiles(JSON.parse(savedSnapshot), session);
      if (!current()) return {ok:false};
      const cloudSnapshot = JSON.stringify(cloudState);
      if (cloudSnapshot.length > 900000) throw new Error('ข้อมูลใหญ่เกิน (~0.9MB) — ข้อมูลในเครื่องยังอยู่ กรุณาติดต่อผู้ดูแล');
      const result = await authCall("save", {
        token: session.token, data: cloudSnapshot, base_updated_at: revision, updated_at: Date.now()
      });
      if (!current()) return { ok: false };
      if (!result.ok) throw new Error(result.error || "ส่งข้อมูลไม่สำเร็จ");
      if (result.data && result.data.conflict) {
        Auth.setSyncStatus("conflict", "อีกเครื่องมีข้อมูลใหม่ · กดตรวจสอบก่อนซิงก์");
        Auth.retrySync();
        return { ok: false, conflict: true };
      }
      setCloudTs(result.data.updated_at);
      Auth._conflict = null;
      // A completed request only acknowledges its own snapshot, not edits made while it was in flight.
      const changedDuringSave = JSON.stringify(cloudSafeState(S)) !== savedSnapshot || localStorage.getItem(slotKey(session.email)) !== savedLocal;
      if (!changedDuringSave && cloudSnapshot !== savedSnapshot) {
        // Persist first: a quota failure must preserve the original local document bytes.
        const localState = JSON.parse(JSON.stringify(S));
        for (let i=0; i<(localState.projects || []).length; i++) {
          localState.projects[i].attachments = cloudState.projects[i].attachments;
          for (let v=0; v<(localState.projects[i].reportVersions || []).length; v++) localState.projects[i].reportVersions[v].attachments = cloudState.projects[i].reportVersions[v].attachments;
        }
        localStorage.setItem(slotKey(session.email), JSON.stringify(localState));
        // Replace only acknowledged document containers; never discard in-flight edits.
        for (let i=0; i<(S.projects || []).length; i++) {
          S.projects[i].attachments = cloudState.projects[i].attachments;
          for (let v=0; v<(S.projects[i].reportVersions || []).length; v++) S.projects[i].reportVersions[v].attachments = cloudState.projects[i].reportVersions[v].attachments;
        }
      }
      setLocalDirty(changedDuringSave);
      if (changedDuringSave) {
        Auth.queueSave();
        return { ok: false, pending: true };
      }
    } else if (!remote.data) {
      setCloudTs(revision);
    }
    Auth._retryDelay = 2500;
    Auth.setSyncStatus("synced", "ซิงก์แล้ว · " + new Date().toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" }));
    return { ok: true };
  };
  const promise = work().catch(error => {
    if (!current()) return { ok: false };
    const message = String(error.message || "ส่งข้อมูลไม่สำเร็จ");
    if (message.includes("สำรองข้อมูล")) {
      Auth.setSyncStatus("error", message);
    } else if (message.includes("เซสชัน")) {
      Auth.setSyncStatus("reauth", "เซสชันหมดอายุ · กดเพื่อเข้าสู่ระบบใหม่");
    } else {
      Auth.setSyncStatus("error", localDirty() ? "บันทึกในเครื่องแล้ว · ส่งไม่สำเร็จ กำลังรอลองใหม่" : "ตรวจข้อมูลคลาวด์ไม่สำเร็จ · กำลังรอลองใหม่");
      Auth.retrySync();
    }
    return { ok: false, error: message };
  }).finally(() => {
    if (current()) { Auth.syncing = false; Auth._syncPromise = null; }
  });
  Auth._syncPromise = promise;
  return promise;
};

function applyCloudState(cloudData, updatedAt) {
  const merged = normalizedAccountState(cloudData);
  const incomingSequence = lastSaleNumber(merged);
  merged.saleSequence = Math.max(lastSaleNumber(S), incomingSequence);
  // Persist before replacing the in-memory state. Quota failures must leave local work intact.
  localStorage.setItem(Auth.session ? slotKey(Auth.session.email) : STORAGE_KEY, JSON.stringify(merged));
  Auth.suppress = true;
  try {
    Object.keys(S).forEach(key => delete S[key]);
    Object.assign(S, merged);
    setCloudTs(updatedAt);
    setLocalDirty(merged.saleSequence > incomingSequence);
    Auth._conflict = null;
  } finally { Auth.suppress = false; }
  if (localDirty()) Auth.queueSave();
  if (typeof render === "function") render();
}

/* ---------- boot: เช็กคลาวด์ตอนเปิดเว็บ (มีเซสชันค้าง) ---------- */
Auth.bootCheck = async function () {
  if (LOCAL_SENSOR_PREVIEW) { Auth.hideGate(); return; }
  if (!Auth.session) { Auth.showGate(); return; }
  await Auth.saveNow();
};

/* ข้อมูลต่างกันทั้งสองฝั่งและเครื่องนี้มีข้อมูลยังไม่ขึ้นคลาวด์ — ถามว่าจะเอาฝั่งไหน */
Auth.askMerge = function (cloudData, updatedAt) {
  Auth._conflict = { data: cloudData, updated_at: updatedAt };
  Auth._conflictLocalSnapshot = JSON.stringify(cloudSafeState(S));
  const accountLabel = maskEmailForDisplay(Auth.session && Auth.session.email);
  const diff = syncDifference(S, normalizedAccountState(cloudData));
  const names = (label, values) => values.length ? `<div><b>${label} (${values.length})</b>: ${values.slice(0, 8).map(esc).join(", ")}${values.length > 8 ? " ..." : ""}</div>` : "";
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic("refresh")} ข้อมูลเปลี่ยนทั้งสองฝั่ง</h3>
    <div class="modal-sub">บัญชี ${esc(accountLabel)} · คลาวด์ ${esc(new Date(updatedAt).toLocaleString("th-TH"))}</div>
    <div class="sync-diff"><table><thead><tr><th>ข้อมูล</th><th>เครื่องนี้</th><th>คลาวด์</th></tr></thead><tbody>
      ${diff.groups.map(g => `<tr><th>${g.label}</th><td>${g.localCount}</td><td>${g.cloudCount}</td></tr>${g.localOnly.length || g.cloudOnly.length || g.changed.length ? `<tr><td colspan="3" class="sync-diff-detail">${names("มีเฉพาะเครื่องนี้", g.localOnly)}${names("มีเฉพาะคลาวด์", g.cloudOnly)}${names("รายละเอียดต่างกัน", g.changed)}</td></tr>` : ""}`).join("")}
    </tbody></table></div>
    ${diff.otherChanged ? `<p class="small">การตั้งค่าหรือข้อมูลส่วนอื่นต่างกันด้วย</p>` : ""}
    <p class="small">การเลือกจะแทนที่ข้อมูลทั้งชุด ไม่ได้รวมรายการเข้าด้วยกัน ระบบจะสำรองทั้งสองชุดในเครื่องนี้ก่อน เก็บจุดกู้คืนล่าสุด 5 ครั้ง</p>
    <div class="modal-actions sync-conflict-actions">
      <button class="btn btn-primary btn-block" onclick="Auth.choosePull()">${ic("download")} ใช้ข้อมูลจากคลาวด์ (ทับเครื่องนี้)</button>
      <button class="btn btn-outline btn-block" onclick="Auth.choosePush()">${ic("upload")} ใช้ข้อมูลเครื่องนี้ (ส่งขึ้นคลาวด์ทับ)</button>
      <button class="btn btn-ghost btn-block" onclick="App.closeModal()">ไว้ก่อน</button>
    </div>`);
};
Auth.choosePull = function () {
  const session = Auth.session;
  const revision = Auth._conflict && Auth._conflict.updated_at;
  const snapshot = Auth._conflictLocalSnapshot;
  closeModal();
  App.confirm("ยืนยันใช้ข้อมูลคลาวด์?", "สำรองทั้งสองชุดก่อนแทนที่ข้อมูลในเครื่องนี้", async () => {
    if (!session || Auth.session !== session || Auth._recoveryBusy) return;
    Auth._recoveryBusy = true;
    try {
      if (Auth._syncPromise) await Auth._syncPromise;
      const r = await authCall("load", { token: session.token });
      if (Auth.session !== session) return;
      if (!r.ok || !r.data.data) throw new Error("ดึงข้อมูลไม่สำเร็จ");
      if (r.data.updated_at !== revision || JSON.stringify(cloudSafeState(S)) !== snapshot) {
        toast("ข้อมูลเปลี่ยนแล้ว กรุณาตรวจสอบใหม่"); Auth.askMerge(r.data.data, r.data.updated_at); return;
      }
      await Recovery.save(session.email, S, r.data.data, revision, "pull");
      if (Auth.session !== session || JSON.stringify(cloudSafeState(S)) !== snapshot) { toast("ข้อมูลเปลี่ยนแล้ว ยังไม่ได้แทนที่"); return; }
      applyCloudState(r.data.data, r.data.updated_at);
      Auth.setSyncStatus(localDirty() ? "pending" : "synced", localDirty() ? "รับข้อมูลแล้ว · รอซิงก์เลขใบเสร็จล่าสุด" : "ซิงก์ข้อมูลล่าสุดแล้ว");
    } catch (error) {
      if (Auth.session !== session) return;
      toast("ยังไม่แทนที่ข้อมูล: สำรองหรือบันทึกไม่สำเร็จ ตรวจพื้นที่เก็บข้อมูล");
      Auth.setSyncStatus("error", "ยังไม่ซิงก์ · ข้อมูลเดิมยังอยู่");
    } finally { Auth._recoveryBusy = false; }
  });
};
Auth.choosePush = function () {
  const session = Auth.session;
  const revision = Auth._conflict && Auth._conflict.updated_at;
  const localSnapshot = Auth._conflictLocalSnapshot;
  closeModal();
  App.confirm("ยืนยันใช้ข้อมูลเครื่องนี้?", "สำรองทั้งสองชุดก่อนส่งข้อมูลเครื่องนี้ทับคลาวด์", async () => {
    if (Auth.session !== session) return;
    if (Auth._syncPromise) await Auth._syncPromise;
    if (Auth.session !== session) return;
    const r = await Auth.saveNow({ replaceRevision: revision, localSnapshot });
    toast(r.ok ? "ส่งข้อมูลเครื่องนี้ขึ้นคลาวด์แล้ว" : "ยังไม่ซิงก์สำเร็จ ตรวจสถานะด้านบน");
  });
};

Auth.showRecovery = async function () {
  const session = Auth.session;
  if (!session) return;
  try {
    const entries = await Recovery.list(session.email);
    if (Auth.session !== session) return;
    openModal(`<button class="modal-x" onclick="App.closeModal()" aria-label="ปิด">✕</button><h3>${ic("save")} จุดกู้คืนก่อนซิงก์</h3>
      <p class="modal-sub">เฉพาะบัญชีนี้บนเครื่องนี้ · เก็บล่าสุด 5 ครั้ง · ไม่รวมอยู่บนคลาวด์</p>
      ${entries.length ? entries.map(x => `<section class="recovery-entry"><b>${esc(new Date(x.createdAt).toLocaleString("th-TH"))}</b>
        <div class="recovery-actions">${["local", "cloud"].filter(side => x[side]).map(side => `<div><span>${side === "local" ? "ข้อมูลเครื่องนี้" : "ข้อมูลคลาวด์"}</span>
          <button class="icon-btn" title="ดาวน์โหลด ${side === "local" ? "ข้อมูลเครื่องนี้" : "ข้อมูลคลาวด์"}" aria-label="ดาวน์โหลด ${side === "local" ? "ข้อมูลเครื่องนี้" : "ข้อมูลคลาวด์"}" onclick="Auth.exportRecovery('${x.id}','${side}')">${ic("download")}</button>
          <button class="btn btn-sm btn-outline" aria-label="กู้คืน${side === "local" ? "ข้อมูลเครื่องนี้" : "ข้อมูลคลาวด์"} ${esc(new Date(x.createdAt).toLocaleString("th-TH"))}" onclick="Auth.restoreRecovery('${x.id}','${side}')">กู้คืน</button></div>`).join("")}</div></section>`).join("") : `<p>ยังไม่มีจุดกู้คืน</p>`}`);
  } catch (error) { toast("เปิดจุดกู้คืนไม่ได้ ตรวจพื้นที่เก็บข้อมูลของเบราว์เซอร์"); }
};
Auth.exportRecovery = async function (id, side) {
  const session = Auth.session;
  if (!session || !["local", "cloud"].includes(side)) return;
  try {
    const entry = (await Recovery.list(session.email)).find(x => x.id === id);
    if (Auth.session !== session || !entry || !entry[side]) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify({ app: "farmultimate-solutions", type: "backup", version: 54, data: entry[side] }, null, 2)], { type: "application/json" }));
    const a = document.createElement("a"); a.href = url; a.download = `farm-recovery-${side}-${entry.createdAt}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) { toast("ดาวน์โหลดจุดกู้คืนไม่สำเร็จ"); }
};
Auth.restoreRecovery = function (id, side) {
  const session = Auth.session;
  if (!session || !["local", "cloud"].includes(side)) return;
  closeModal();
  App.confirm("กู้คืนข้อมูลชุดนี้?", "สำรองข้อมูลปัจจุบันก่อนกู้คืนทั้งชุด แล้วรอซิงก์ตามปกติ หากคลาวด์เปลี่ยนจะให้ตรวจสอบอีกครั้ง", async () => {
    if (Auth.session !== session || Auth._recoveryBusy) return;
    Auth._recoveryBusy = true;
    try {
      if (Auth._syncPromise) await Auth._syncPromise;
      const entry = (await Recovery.list(session.email)).find(x => x.id === id);
      if (Auth.session !== session || !entry || !entry[side]) return;
      const snapshot = JSON.stringify(cloudSafeState(S)), revision = cloudTs();
      await Recovery.save(session.email, S, null, revision, "restore");
      if (Auth.session !== session || JSON.stringify(cloudSafeState(S)) !== snapshot) { toast("ข้อมูลเปลี่ยนแล้ว ยังไม่ได้กู้คืน"); return; }
      applyCloudState(entry[side], revision);
      setLocalDirty(true);
      Auth.queueSave();
      toast("กู้คืนในเครื่องแล้ว · รอซิงก์");
    } catch (error) { if (Auth.session === session) toast("กู้คืนไม่สำเร็จ ข้อมูลเดิมยังอยู่"); }
    finally { Auth._recoveryBusy = false; }
  });
};

window.addEventListener("online", () => Auth.saveNow());
window.addEventListener("offline", () => Auth.setSyncStatus("offline", localDirty() ? "ออฟไลน์ · บันทึกในเครื่องแล้ว รอส่ง" : "ออฟไลน์ · ใช้ข้อมูลในเครื่อง"));
window.addEventListener("focus", () => { if (!Auth.landingMode) Auth.saveNow(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden && !Auth.landingMode) Auth.saveNow(); });
document.addEventListener("input", e => {
  const form = e.target.closest && e.target.closest("#view form, #modalRoot");
  if (form) { Auth.formEditing = true; Auth._editingForm = form; }
});
setInterval(() => {
  if (!document.hidden && !Auth.landingMode && navigator.onLine !== false) Auth.saveNow();
}, 30000);

/* ---------- core: สมัคร / ล็อกอิน (ใช้ร่วม gate และหน้าตั้งค่า) ---------- */
async function coreLogin(email, pw) {
  if (!email || !pw) { toast("กรอกอีเมลและรหัสผ่านให้ครบ"); Auth.gateMsg("กรอกอีเมลและรหัสผ่านให้ครบ"); return false; }
  toast("กำลังล็อกอิน...");
  const r = await authCall("login", { email, password: pw });
  if (!r.ok) { toast(r.error || "ล็อกอินไม่สำเร็จ"); Auth.gateMsg(r.error || "ล็อกอินไม่สำเร็จ"); return false; }
  setSession({ token: r.data.token, email: r.data.email, name: r.data.name });
  Auth.switchAccount(); /* สลับเข้า slot ข้อมูลของบัญชีนี้ — แยกจากบัญชีอื่นเด็ดขาด */
  render();
  toast("ล็อกอินสำเร็จ");
  Auth.hideGate();
  Auth._askedThisLoad = false;
  await Auth.bootCheck();
  Auth.refreshAdmin();
  return true;
}
async function coreRegister(email, pw, name) {
  if (!email || !pw) { toast("กรอกอีเมลและรหัสผ่านให้ครบ"); Auth.gateMsg("กรอกอีเมลและรหัสผ่านให้ครบ"); return false; }
  toast("กำลังสมัครบัญชี...");
  const r = await authCall("register", { email, password: pw, name });
  if (!r.ok) { toast(r.error || "สมัครไม่สำเร็จ"); Auth.gateMsg(r.error || "สมัครไม่สำเร็จ"); return false; }
  setSession({ token: r.data.token, email: r.data.email, name: r.data.name });
  Auth.switchAccount();
  render();
  toast("สมัครสำเร็จ — ข้อมูลเครื่องนี้จะถูกส่งขึ้นคลาวด์");
  Auth.hideGate();
  await Auth.saveNow();
  return true;
}
async function finishGoogleLogin(data) {
  setSession({ token: data.token, email: data.email, name: data.name, provider: "google" });
  Auth.switchAccount();
  render();
  Auth.hideGate();
  Auth._askedThisLoad = false;
  if (data.created) {
    toast("สมัครด้วย Google สำเร็จ — ข้อมูลเครื่องนี้จะถูกส่งขึ้นคลาวด์");
    await Auth.saveNow();
  } else {
    toast("เข้าสู่ระบบด้วย Google สำเร็จ");
    await Auth.bootCheck();
  }
  Auth.refreshAdmin();
  return true;
}

Auth.handleGoogleCredential = async function (res) {
  const credential = res && res.credential;
  if (!credential) {
    Auth.googleStatus("ไม่ได้รับข้อมูลจาก Google");
    return;
  }
  Auth.gateMsg("");
  Auth.googleStatus("กำลังตรวจบัญชี Google...");
  toast("กำลังเข้าสู่ระบบด้วย Google...");
  const r = await authCall("google_login", { credential });
  if (!r.ok) {
    const msg = googleFriendlyError(r.error || "เข้าสู่ระบบด้วย Google ไม่สำเร็จ");
    Auth.googleStatus(msg);
    toast(msg);
    return;
  }
  Auth.googleStatus("");
  await finishGoogleLogin(r.data || {});
};

Auth.renderGoogleButton = async function (force) {
  const box = document.getElementById("ag_google_btn");
  if (!box) return;
  const mode = Auth._gateMode || "login";
  if (!force && Auth._googleRenderedMode === mode && box.childNodes.length) return;
  const fallback = document.getElementById("ag_google_fallback");
  try {
    const cfg = await Auth.googleConfig();
    if (!cfg.client_id) {
      box.innerHTML = "";
      if (fallback) fallback.hidden = false;
      Auth.googleStatus((cfg.error || "ต้องตั้งค่า Google Client ID ในเซิร์ฟเวอร์ก่อน") + " — ใช้อีเมลกับรหัสผ่านไปก่อนได้");
      return;
    }
    if (fallback) fallback.hidden = true;
    Auth.googleStatus("");
    await Auth.loadGoogleScript();
    if (Auth._googleInitializedClient !== cfg.client_id) {
      google.accounts.id.initialize({
        client_id: cfg.client_id,
        callback: Auth.handleGoogleCredential,
        ux_mode: "popup",
        auto_select: false
      });
      Auth._googleInitializedClient = cfg.client_id;
    }
    box.innerHTML = "";
    google.accounts.id.renderButton(box, {
      type: "standard",
      theme: "outline",
      size: "large",
      text: mode === "register" ? "signup_with" : "signin_with",
      shape: "rectangular",
      logo_alignment: "left",
      locale: "th",
      width: Math.min(360, box.clientWidth || 360)
    });
    Auth._googleRenderedMode = mode;
  } catch (e) {
    box.innerHTML = "";
    if (fallback) fallback.hidden = false;
    Auth.googleStatus(String(e.message || e || "โหลด Google ไม่สำเร็จ"));
  }
};
Auth.googleUnavailable = function () {
  Auth.googleStatus("ยังไม่ได้ตั้งค่า GOOGLE_CLIENT_ID ใน Worker — ใช้อีเมลกับรหัสผ่านไปก่อนได้");
};

/* ปุ่มในหน้าตั้งค่า (การ์ด au_*) */
App.authLogin = async function () {
  const email = (document.getElementById("au_email")?.value || "").trim();
  const pw = document.getElementById("au_pass")?.value || "";
  await coreLogin(email, pw);
};
App.authRegister = async function () {
  const email = (document.getElementById("au_email")?.value || "").trim();
  const pw = document.getElementById("au_pass")?.value || "";
  const pw2 = document.getElementById("au_pass2")?.value || "";
  const name = (document.getElementById("au_name")?.value || "").trim();
  if (pw !== pw2) { toast("รหัสผ่านสองช่องไม่ตรงกัน"); return; }
  await coreRegister(email, pw, name);
};

/* ---------- Account gate ----------
   หน้าแนะนำและฟอร์มเข้าสู่ระบบอยู่ใน static HTML ของ index.html */
Auth.gateEl = null;

Auth.showGate = function () {
  if (Auth.shareMode && !Auth.landingMode) return;
  if (!Auth.gateEl) Auth.gateEl = document.getElementById("authGate");
  if (Auth.gateEl) Auth.gateEl.style.display = "block";
};
Auth.hideGate = function () {
  if (!Auth.gateEl) Auth.gateEl = document.getElementById("authGate");
  if (Auth.gateEl) {
    Auth.gateEl.querySelector(".landing-page").inert = false;
    Auth.gateEl.querySelector(".landing-page").removeAttribute("inert");
    Auth.gateEl.querySelector(".landing-page").removeAttribute("aria-hidden");
    Auth.gateEl.classList.remove("show-auth");
    Auth.gateEl.style.display = "none";
  }
  Auth._gateReturnFocus = null;
  Auth._reauthenticating = false;
};
Auth.openGateForm = function (mode) {
  Auth.showGate();
  if (!Auth.gateEl) Auth.gateEl = document.getElementById("authGate");
  if (Auth.gateEl) {
    if (!Auth.gateEl.classList.contains("show-auth")) Auth._gateReturnFocus = document.activeElement;
    Auth.gateEl.classList.add("show-auth");
    Auth.gateEl.querySelector(".landing-page").inert = true;
    Auth.gateEl.querySelector(".auth-box").focus();
    Auth.gateEl.querySelector(".landing-page").setAttribute("inert", "");
    Auth.gateEl.querySelector(".landing-page").setAttribute("aria-hidden", "true");
  }
  Auth.gateMode(mode || "login");
  setTimeout(() => Auth.renderGoogleButton(true), 60);
  setTimeout(() => {
    const first = document.getElementById("g_email");
    if (first && Auth.gateEl?.classList.contains("show-auth")) first.focus();
  }, 40);
};
/* รักษาข้อมูลในเครื่องไว้ แล้วให้ผู้ใช้ยืนยันตัวตนใหม่เพื่อซิงก์ต่อ */
Auth.reauthenticate = function () {
  Auth._reauthenticating = true;
  Auth.openGateForm("login");
  Auth.gateMsg("เซสชันหมดอายุ โปรดเข้าสู่ระบบอีกครั้ง ข้อมูลที่บันทึกในเครื่องยังอยู่");
};
Auth.closeGateForm = function () {
  if (!Auth.gateEl) Auth.gateEl = document.getElementById("authGate");
  if (Auth.gateEl) {
    Auth.gateEl.querySelector(".landing-page").inert = false;
    Auth.gateEl.querySelector(".landing-page").removeAttribute("inert");
    Auth.gateEl.querySelector(".landing-page").removeAttribute("aria-hidden");
    Auth.gateEl.classList.remove("show-auth");
  }
  if (Auth._reauthenticating) { Auth.hideGate(); return; }
  if (Auth._gateReturnFocus?.isConnected && Auth._gateReturnFocus.getClientRects().length) {
    Auth._gateReturnFocus.focus({ preventScroll: true });
  } else {
    const menuToggle = Auth.gateEl?.querySelector(".landing-menu-toggle");
    if (menuToggle?.getClientRects().length) menuToggle.focus({ preventScroll: true });
  }
  Auth._gateReturnFocus = null;
};

Auth.gateMsg = function (msg) {
  const m = document.getElementById("ag_msg");
  if (m) m.textContent = msg || "";
};

Auth.gateMode = function (mode) {
  Auth._gateMode = mode;
  const tl = document.getElementById("ag_tab_login"), tr = document.getElementById("ag_tab_reg");
  const extra = document.getElementById("g_reg_extra"), submit = document.getElementById("ag_submit");
  if (tl) tl.classList.toggle("active", mode === "login");
  if (tr) tr.classList.toggle("active", mode === "register");
  if (tl) tl.setAttribute("aria-pressed", String(mode === "login"));
  if (tr) tr.setAttribute("aria-pressed", String(mode === "register"));
  const password = document.getElementById("g_pass");
  if (password) password.setAttribute("autocomplete", mode === "register" ? "new-password" : "current-password");
  if (extra) extra.style.display = mode === "register" ? "" : "none";
  if (submit) submit.textContent = (mode === "register" ? "สมัครบัญชีใหม่" : "ล็อกอิน");
  Auth.gateMsg("");
  Auth.googleStatus("");
  setTimeout(() => Auth.renderGoogleButton(true), 20);
};

Auth.gateSubmit = async function () {
  const email = (document.getElementById("g_email")?.value || "").trim();
  const pw = document.getElementById("g_pass")?.value || "";
  if (!Auth._gateMode || Auth._gateMode === "login") {
    if (!email || !pw) { Auth.gateMsg("กรอกอีเมลและรหัสผ่านให้ครบ"); return; }
    Auth.gateMsg("กำลังล็อกอิน…");
    await coreLogin(email, pw);
  } else {
    const pw2 = document.getElementById("g_pass2")?.value || "";
    const name = (document.getElementById("g_name")?.value || "").trim();
    if (!email || !pw) { Auth.gateMsg("กรอกอีเมลและรหัสผ่านให้ครบ"); return; }
    if (pw.length < 6) { Auth.gateMsg("รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร"); return; }
    if (pw !== pw2) { Auth.gateMsg("รหัสผ่านสองช่องไม่ตรงกัน"); return; }
    Auth.gateMsg("กำลังสมัครบัญชี…");
    await coreRegister(email, pw, name);
  }
};

/* Keyboard and focus handling for the sign-in gate and profile menu. */
(function wireGate() {
  const q = id => document.getElementById(id);
  const tl = q("ag_tab_login"), tr = q("ag_tab_reg"), sub = q("ag_submit");
  if (!tl || !sub) return;
  Auth._gateMode = "login";
  tl.addEventListener("click", () => Auth.gateMode("login"));
  tr.addEventListener("click", () => Auth.gateMode("register"));
  sub.addEventListener("click", () => Auth.gateSubmit());
  ["g_email", "g_pass", "g_pass2", "g_name"].forEach(id => {
    const i = q(id);
    if (i) i.addEventListener("keydown", e => { if (e.key === "Enter") Auth.gateSubmit(); });
  });
  const gate = q("authGate");
  if (gate) gate.addEventListener("keydown", event => {
    if (!gate.classList.contains("show-auth")) return;
    if (event.key === "Escape") {
      event.preventDefault();
      Auth.closeGateForm();
      return;
    }
    if (event.key !== "Tab") return;
    const box = gate.querySelector(".auth-box");
    const items = [...box.querySelectorAll('button, input, a[href], iframe, [tabindex="0"]')]
      .filter(el => !el.disabled && !el.hidden && el.getClientRects().length);
    const first = items[0], last = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === box)) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  });
  /* ปุ่มโปรไฟล์มุมขวาบน + ปิดเมนูเมื่อกดนอก panel */
  const pb = q("profileBtn");
  if (pb) pb.addEventListener("click", e => { e.stopPropagation(); Auth.toggleProfile(); });
  document.addEventListener("click", e => {
    const p = q("profilePanel");
    if (p && !p.hidden && !e.composedPath().includes(p)) Auth.closeProfile();
  });
})();

/* ---------- ออกจากระบบ / ซิงก์ปุ่มในหน้าตั้งค่า ---------- */
App.authLogout = function () {
  App.confirm("ออกจากระบบ?", localDirty() ? "มีข้อมูลที่ยังไม่ได้ส่งขึ้นคลาวด์ ข้อมูลยังอยู่ในเครื่องนี้และจะส่งต่อเมื่อเข้าสู่ระบบอีกครั้ง" : "ข้อมูลยังอยู่ในเครื่องนี้ เข้าสู่ระบบกลับมาใช้งานได้อีก", () => {
    if (Auth.session) authCall("logout", { token: Auth.session.token });
    setSession(null);
    /* เคลียร์ข้อมูลบัญชีนี้ออกจากหน่วยความจำ — บัญชีถัดไปต้องไม่เห็นข้อมูลซ้อน */
    resetSTo(blankState());
    localStorage.removeItem(OWNER_KEY);
    toast("ออกจากระบบแล้ว");
    Auth.showGate();
    render();
  });
};

App.authSyncNow = async function () {
  if (!Auth.session) return;
  const result = await Auth.saveNow();
  if (result.conflict && Auth._conflict) {
    Auth.askMerge(Auth._conflict.data, Auth._conflict.updated_at);
  } else {
    toast(result.ok ? "ซิงก์ข้อมูลล่าสุดแล้ว" : (Auth.syncMessage || "ยังไม่ซิงก์สำเร็จ"));
  }
};

/* ---------- ซิงก์ระบบน้ำ (ตารางอัตโนมัติ) ขึ้นเซิร์ฟเวอร์ — cron ใช้ตัดสินใจให้น้ำ ---------- */
Auth.waterSync = async function () {
  if (typeof SENSOR_PHASE1_READ_ONLY !== "undefined" && SENSOR_PHASE1_READ_ONLY) {
    return { ok: false, disabled: true, error: "SENSOR_PHASE1_READ_ONLY" };
  }
  if (!Auth.session) return null;
  const systems = (S.water.systems || []).map(sys => {
    const p = plotById(S, sys.plotId);
    return {
      id: sys.id,
      plotName: p ? p.name : "",
      name: sys.name || "",
      everyDays: (sys.auto && sys.auto.everyDays) || 2,
      time: (sys.auto && sys.auto.time) || "06:00",
      minutes: (sys.auto && sys.auto.minutes) || 30,
      enabled: !!(sys.auto && sys.auto.enabled),
      lastWatered: sys.lastWatered || "",
      lat: p ? Number(p.lat) || 0 : 0,
      lng: p ? Number(p.lng) || 0 : 0
    };
  });
  return authCall("water_sync", { token: Auth.session.token, systems });
};

/* ---------- แอดมิน: ตรวจสิทธิ์ + ดูข้อมูลทุกบัญชี ---------- */
Auth.refreshAdmin = async function () {
  if (!Auth.session) return;
  const session = Auth.session;
  const r = await authCall("me", { token: session.token });
  if (r.ok && Auth.session === session) {
    const isAdmin = !!r.data.admin;
    if (Auth.session.admin !== isAdmin) {
      Auth.session.admin = isAdmin;
      setSession(Auth.session);
      if (typeof render === "function") render();
    }
  }
};

function downloadBlob(name, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}
function thDateTime(ts) {
  if (!ts) return "—";
  const d = new Date(Number(ts));
  return dateLabel(d.toISOString().slice(0, 10)) + " " + d.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });
}

App.adminView = async function () {
  if (!Auth.session || !Auth.session.admin) { toast("เฉพาะผู้ดูแลระบบ"); return; }
  toast("กำลังโหลดข้อมูลทุกบัญชี...");
  const r = await authCall("admin_list", { token: Auth.session.token });
  if (!r.ok) { toast(r.error || "โหลดไม่สำเร็จ"); return; }
  Auth._adminRows = r.data;
  const rows = r.data;
  const th = (x) => `<th class="tbl-th">${x}</th>`;
  const td = (x, extra) => `<td class="tbl-td" style="${extra || ""}">${x}</td>`;
  const table = `
    <div style="overflow-x:auto;max-height:56vh;overflow-y:auto;border:1px solid var(--line);border-radius:10px">
      <table style="width:100%;border-collapse:collapse;min-width:760px">
        <thead><tr>${th("อีเมล")}${th("ชื่อ")}${th("สมัคร")}${th("เซฟล่าสุด")}${th("แปลง")}${th("รอบ")}${th("งาน")}${th("สต็อก")}${th("ใบเสร็จ")}${th("ขนาด")}${th("")}</tr></thead>
        <tbody>
          ${rows.map(x => `
          <tr>
            ${td(esc(x.email), "font-weight:700")}
            ${td(esc(x.name || "—"))}
            ${td(thDateTime(x.created_at))}
            ${td(thDateTime(x.updated_at))}
            ${td(x.summary.plots)}
            ${td(x.summary.cycles)}
            ${td(x.summary.tasks)}
            ${td(x.summary.stock)}
            ${td(x.summary.sales)}
            ${td(Math.round(x.bytes / 1024) + " KB")}
            ${td(`<button class="btn btn-sm btn-primary" onclick="App.adminDetail('${esc(x.email)}')">ดู</button>`)}
          </tr>`).join("")}
        </tbody>
      </table>
    </div>`;
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic("user")} ข้อมูลทุกบัญชี (แอดมิน) — ${rows.length} บัญชี</h3>
    ${table}
    <div class="modal-actions mt-12">
      <button class="btn btn-outline" onclick="App.adminExportCsv()">${ic("download")} ส่งออก CSV (สรุป)</button>
      <button class="btn btn-ghost" onclick="App.closeModal()">ปิด</button>
    </div>`);
};

App.adminExportCsv = function () {
  const rows = Auth._adminRows || [];
  const head = ["อีเมล", "ชื่อ", "สมัครเมื่อ", "เซฟล่าสุด", "แปลง", "รอบปลูก", "งาน", "สต็อก", "ใบเสร็จ", "ขนาดไบต์"];
  const lines = [head.join(",")].concat(rows.map(x => [
    x.email, x.name || "", thDateTime(x.created_at), thDateTime(x.updated_at),
    x.summary.plots, x.summary.cycles, x.summary.tasks, x.summary.stock, x.summary.sales, x.bytes
  ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")));
  downloadBlob("farmultimate-accounts-" + todayISO() + ".csv", new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" }));
  toast("ดาวน์โหลด CSV แล้ว");
};

App.adminDetail = async function (email) {
  toast("กำลังโหลดข้อมูลของ " + email + "...");
  const r = await authCall("admin_get", { token: Auth.session.token, email });
  if (!r.ok) { toast(r.error || "โหลดไม่สำเร็จ"); return; }
  const s = r.data.data || {};
  const sec = (title, items) => `
    <div style="margin-bottom:12px">
      <div style="font-weight:800;font-size:.85rem;margin-bottom:4px">${title} (${items.length})</div>
      ${items.length === 0 ? `<div class="muted" style="font-size:.76rem">— ไม่มีข้อมูล —</div>` :
      `<div style="max-height:150px;overflow-y:auto;border:1px solid var(--line);border-radius:8px;padding:6px 10px;font-size:.78rem">${items.map(i => `<div style="padding:2px 0">${i}</div>`).join("")}</div>`}
    </div>`;
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${esc(email)} ${r.data.name ? "(" + esc(r.data.name) + ")" : ""}</h3>
    <div class="modal-sub">เซฟล่าสุด: ${thDateTime(r.data.updated_at)}</div>
    ${sec("แปลง", (s.plots || []).map(p => esc(p.name) + " — " + (p.sizeRai || 0) + " ไร่"))}
    ${sec("รอบปลูก", (s.cycles || []).map(c => esc(c.plant || "-") + " (เริ่ม " + (c.startDate || "-") + ")"))}
    ${sec("งาน", (s.tasks || []).map(t => "[" + (t.status === "done" ? "เสร็จ" : "แผน") + "] " + esc(t.title) + " (" + (t.date || "-") + ")"))}
    ${sec("สต็อกสินค้า", (s.stock || []).map(st => esc(st.name) + " — เหลือ " + (st.qty || 0) + " " + esc(st.unit || "")))}
    ${sec("ใบเสร็จขาย", (s.sales || []).map(x => esc(x.no || x.id || "-") + " — " + (x.total || 0) + " บาท"))}
    <div class="modal-actions">
      <button class="btn btn-outline" onclick="App.adminDownloadJson('${esc(email)}')">${ic("download")} ดาวน์โหลด JSON (ข้อมูลเต็ม)</button>
      <button class="btn btn-ghost" onclick="App.closeModal()">ปิด</button>
    </div>`);
};

App.adminDownloadJson = async function (email) {
  const r = await authCall("admin_get", { token: Auth.session.token, email });
  if (!r.ok) { toast(r.error || "โหลดไม่สำเร็จ"); return; }
  downloadBlob("farmultimate-" + email.replace(/[^a-z0-9]/gi, "_") + "-" + todayISO() + ".json",
    new Blob([JSON.stringify({ app: "farmultimate-solutions", type: "backup", version: 54, exportedAt: new Date().toISOString(), data: r.data.data }, null, 2)], { type: "application/json" }));
  toast("ดาวน์โหลด JSON แล้ว");
};

/* ---------- ธีม: สว่าง / มืด / ตามระบบ / ตามเวลา (18:00-06:00 มืด) ---------- */
Auth.applyTheme = function () {
  if (typeof AppAppearance !== 'undefined') return AppAppearance.apply();
  let mode = "system";
  try { mode = localStorage.getItem("farmult-theme") || "system"; } catch (e) {}
  let dark;
  if (mode === "dark") dark = true;
  else if (mode === "auto") {
    const h = new Date().getHours();
    dark = h >= 18 || h < 6; /* 18:00-06:00 = มืด */
  } else {
    dark = mode === "system" && window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches;
  }
  if (dark) document.documentElement.setAttribute("data-theme", "dark");
  else document.documentElement.removeAttribute("data-theme");
  return mode;
};
/* โหมด "ตามเวลา": เช็กทุกนาที สลับเองเมื่อขึ้น-ตกดิน */
setInterval(() => {
  try { if ((localStorage.getItem("farmult-theme") || "system") === "auto") Auth.applyTheme(); } catch (e) {}
}, 60000);
Auth.getTheme = function () {
  if (typeof AppAppearance !== 'undefined') return AppAppearance.getTheme();
  try { return localStorage.getItem("farmult-theme") || "system"; } catch (e) { return "system"; }
};
Auth.setTheme = function (mode, source) {
  if (typeof AppAppearance !== 'undefined') { AppAppearance.setTheme(mode, source); return; }
  try { localStorage.setItem("farmult-theme", mode); } catch (e) {}
  Auth.applyTheme();
  render();
  document.querySelectorAll('#profilePanel [data-theme-mode]').forEach(button => {
    const active = button.dataset.themeMode === mode;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  toast(mode === "dark" ? "🌙 โหมดมืด" : mode === "light" ? "☀️ โหมดสว่าง" : mode === "auto" ? "⏰ สลับเองตามเวลา (มืด 18:00-06:00)" : "🖥️ ตามระบบเครื่อง");
};
try {
  if (window.matchMedia) matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => Auth.applyTheme());
} catch (e) {}
Auth.applyTheme();

/* ---------- เมนูโปรไฟล์ (ปุ่มมุมขวาบน) ---------- */
Auth.closeProfile = function () {
  const p = document.getElementById("profilePanel");
  if (p) p.hidden = true;
  document.getElementById('profileBtn')?.setAttribute('aria-expanded', 'false');
};
Auth.toggleProfile = function () {
  const p = document.getElementById("profilePanel");
  if (!p) return;
  if (p.hidden) { Auth.fillProfilePanel(); p.hidden = false; }
  else p.hidden = true;
  document.getElementById('profileBtn')?.setAttribute('aria-expanded', String(!p.hidden));
};
Auth.fillProfilePanel = function () {
  const p = document.getElementById("profilePanel");
  if (!p) return;
  if (!Auth.session) {
    p.innerHTML = `
      <div class="pp-head">
        <div class="pp-avatar">${ic("home")}</div>
        <div class="pp-info">
          <div class="pp-name">เปิดแดชบอร์ดโดยตรง</div>
          <div class="pp-email">ไม่ต้องล็อกอิน</div>
        </div>
      </div>
      <div class="pp-theme">
        <button class="${Auth.getTheme() === "light" ? "active" : ""}" onclick="Auth.setTheme('light',this)" title="โหมดสว่างตลอด">☀️ สว่าง</button>
        <button class="${Auth.getTheme() === "dark" ? "active" : ""}" onclick="Auth.setTheme('dark',this)" title="โหมดมืดตลอด">🌙 มืด</button>
        <button class="${Auth.getTheme() === "system" ? "active" : ""}" onclick="Auth.setTheme('system',this)" title="ตามค่าที่ตั้งในเครื่อง">🖥️ ระบบ</button>
        <button class="${Auth.getTheme() === "auto" ? "active" : ""}" onclick="Auth.setTheme('auto',this)" title="สว่างกลางวัน มืดหลัง 18:00">⏰ เวลา</button>
      </div>`;
    return;
  }
  const s = Auth.session;
  p.innerHTML = `
    <div class="pp-head">
      <div class="pp-avatar">${ic("user")}</div>
      <div class="pp-info">
        <div class="pp-name">${esc(s.name || "บัญชีของฉัน")}</div>
        <div class="pp-email">${esc(maskEmailForDisplay(s.email))}</div>
        ${s.admin ? `<span class="badge badge-green">ผู้ดูแลระบบ</span>` : ""}
      </div>
    </div>
    <div class="pp-actions">
      ${typeof AppAppearance !== 'undefined' ? `<button class="btn btn-outline btn-block" onclick="Auth.closeProfile();AppAppearance.open()">${ic('gear')} การแสดงผล · ธีม / ตัวอักษร</button>` : ''}
      <button class="btn btn-outline btn-block" onclick="Auth.closeProfile();App.nav('settings')">${ic('gear')} ตั้งค่าบัญชี</button>
      ${s.admin ? `<button class="btn btn-primary btn-block" onclick="Auth.closeProfile();App.adminView()">${ic("user")} ดูข้อมูลทุกบัญชี</button>` : ""}
      <button class="btn btn-outline btn-block" onclick="Auth.closeProfile();App.authSyncNow()">${ic("refresh")} ซิงก์ขึ้นคลาวด์</button>
      <button class="btn btn-danger-soft btn-block" onclick="Auth.closeProfile();App.authLogout()">${ic("lock")} ออกจากระบบ</button>
    </div>
    <div class="pp-theme" role="group" aria-label="รูปแบบหน้าจอ">
      ${[['light','สว่าง'],['dark','มืด'],['system','ตามระบบ'],['auto','ตามเวลา']].map(([mode,label])=>`<button data-theme-mode="${mode}" aria-pressed="${Auth.getTheme()===mode}" class="${Auth.getTheme()===mode?'active':''}" onclick="Auth.setTheme('${mode}',this)">${label}</button>`).join('')}
    </div>`;
};

/* ---------- UI: การ์ดบัญชีในหน้าตั้งค่า ---------- */
Auth.cardHtml = function () {
  return `
  <div class="section-title">${ic("user")} บัญชีผู้ใช้ / ซิงก์คลาวด์ ${Auth.session ? `<span class="badge badge-green">เชื่อมต่อแล้ว</span>` : ""}</div>
  <div class="card">
    ${Auth.session ? `
      <div class="row row-between"><span class="muted">บัญชี</span><span class="small bold">${esc(maskEmailForDisplay(Auth.session.email))}</span></div>
      ${Auth.session.name ? `<div class="row row-between mt-8"><span class="muted">ชื่อ</span><span class="small bold">${esc(Auth.session.name)}</span></div>` : ""}
      <div class="muted mt-8" style="font-size:.72rem">${ic("info")} ทุกครั้งที่บันทึกงาน ระบบจะส่งขึ้นคลาวด์ให้อัตโนมัติ${Auth.session.admin ? " · เมนูผู้ดูแลระบบอยู่ที่ไอคอนโปรไฟล์มุมขวาบน" : ""}</div>
      <button class="btn btn-primary btn-block mt-12" onclick="App.authSyncNow()">${ic("refresh")} ซิงก์ขึ้นคลาวด์ตอนนี้</button>
      <button class="btn btn-outline btn-block mt-8" onclick="Auth.showRecovery()">${ic("save")} จุดกู้คืนก่อนซิงก์</button>
      <button class="btn btn-danger-soft btn-block mt-8" onclick="App.authLogout()">${ic("lock")} ออกจากระบบ</button>
    ` : `
      <div class="field"><label>อีเมล</label><input id="au_email" type="email" autocomplete="email"></div>
      <div class="field"><label>รหัสผ่าน</label><input id="au_pass" type="password" autocomplete="current-password"></div>
      <div class="field"><label>ยืนยันรหัสผ่าน (สมัครใหม่)</label><input id="au_pass2" type="password"></div>
      <div class="field"><label>ชื่อ-นามสกุล (ไม่บังคับ)</label><input id="au_name"></div>
      <button class="btn btn-primary btn-block mt-8" onclick="App.authLogin()">${ic("unlock")} ล็อกอิน</button>
      <button class="btn btn-outline btn-block mt-8" onclick="App.authRegister()">${ic("plus")} สมัครบัญชีใหม่</button>
    `}
  </div>`;
};

/* ---------- hook: saveState เขียนลง slot ของบัญชีที่ล็อกอิน (แยกข้อมูลรายบัญชี) ---------- */
(function () {
  const orig = saveState;
  saveState = function (s) {
    const key = Auth.session ? slotKey(Auth.session.email) : STORAGE_KEY;
    try {
      localStorage.setItem(key, JSON.stringify(s));
      storageSaveFailed = false;
    } catch (e) {
      storageSaveFailed = true;
      setTimeout(function () {
        try { toast("⚠️ พื้นที่จัดเก็บเต็ม! ข้อมูลล่าสุดอาจไม่ถูกบันทึก — ไปที่ ตั้งค่า เพื่อสำรอง/จัดการพื้นที่"); } catch (e2) {}
      }, 0);
    }
    if (Auth.session && !Auth.suppress && !Auth._silentLocalSave) setLocalDirty(true);
    Auth.queueSave();
  };
})();

/* รีเซ็ตข้อมูล: เคลียร์ key รวม + slot ของบัญชี (ไม่แตะคลาวด์ — ดึงกลับจากคลาวด์ได้) */
App.resetData = function () {
  App.confirm("รีเซ็ตข้อมูลทั้งหมด?", "ข้อมูลที่บันทึกไว้ในเครื่องนี้จะถูกล้างให้ว่างเปล่า (ข้อมูลบนคลาวด์ของบัญชียังอยู่ — กดดาวน์โหลดจากคลาวด์เพื่อกู้คืน) ต้องการดำเนินการต่อหรือไม่?", () => {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    if (Auth.session) { try { localStorage.removeItem(slotKey(Auth.session.email)); } catch (e) {} }
    location.reload();
  });
};

/* เริ่มระบบ: ไม่มีเซสชัน = โชว์ประตูทันที (static gate — ปลอดภัยแม้ไฟล์อื่นโหลดไม่ครบ)
   มีเซสชัน = สลับเข้า slot ของบัญชีนั้นก่อน render (auth.js โหลดก่อน app.js) แล้วค่อยตรวจคลาวด์ */
if (Auth.landingMode) {
  document.documentElement.classList.add("auth-locked");
  Auth.showGate();
} else if (Auth.shareMode) {
  document.documentElement.classList.remove("auth-locked");
  Auth.hideGate();
} else if (Auth.session) {
  const __cached = loadSlotIntoS(Auth.session.email);
  if (__cached) resetSTo(__cached);
  localStorage.removeItem(STORAGE_KEY); /* ขณะล็อกอิน ข้อมูลอยู่ใน slot ของบัญชีเท่านั้น */
  localStorage.setItem(OWNER_KEY, Auth.session.email);
  if (!LOCAL_SENSOR_PREVIEW) setTimeout(() => { Auth.bootCheck(); Auth.refreshAdmin(); }, 400);
  else Auth.hideGate();
} else {
  Auth.showGate();
}
