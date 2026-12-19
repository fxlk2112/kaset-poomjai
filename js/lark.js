/* ---------------- ซิงก์ข้อมูลกับ Lark Base (ผ่าน Cloudflare Worker) ----------------
   App Secret เก็บไว้ฝั่ง Worker เท่านั้น ไม่หลุดมาเบราว์เซอร์
   ใช้ในหน้าตั้งค่า: ทดสอบการเชื่อมต่อ / อัปโหลด (push) / ดาวน์โหลด (pull) */
const LARK_FN = "/api";
const LARK_STOCK_SOURCE_KEY = "farmult-lark-stock-source-v1";
const LARK_PHOTO_POLICY_KEY = "farmult-lark-photo-policy-v1";
let larkStockSyncTimer = null;
globalThis.FARMULTIMATE_PUBLIC_API_URL = LARK_FN;

/* เรียก Cloudflare Worker — คืน data หรือ throw พร้อมข้อความ */
async function larkCall(action, body, opts) {
  if (typeof Auth === "undefined" || !Auth.session || !Auth.session.admin) {
    throw new Error("ต้องเข้าสู่ระบบด้วยบัญชีผู้ดูแลก่อนใช้ Lark Base");
  }
  const timeoutMs = (opts && opts.timeoutMs) || 60000;
  const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), timeoutMs) : null;
  let r;
  try {
    r = await fetch(LARK_FN, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.assign({ action, token: Auth.session.token }, body || {})),
      signal: ctl ? ctl.signal : undefined
    });
  } catch (e) {
    if (e && e.name === "AbortError") throw new Error("ซิงก์ใช้เวลานานเกินไป ลองกดซิงก์อีกครั้งหรือเช็กจำนวนรูปใน Lark");
    throw e;
  } finally {
    if (timer) clearTimeout(timer);
  }
  const j = await r.json().catch(() => null);
  if (!r.ok || !j || j.ok !== true) throw new Error((j && j.error) || "เชื่อมต่อ Cloudflare Worker ไม่ได้");
  return j.data;
}

function larkStockSource() {
  try { return JSON.parse(localStorage.getItem(LARK_STOCK_SOURCE_KEY) || "null") || {}; }
  catch (e) { return {}; }
}

function larkStockPhotoPolicy() {
  const v = localStorage.getItem(LARK_PHOTO_POLICY_KEY) || "ask";
  return ["ask", "web", "lark"].includes(v) ? v : "ask";
}

function larkStockPhotoPolicyLabel(v) {
  if (v === "web") return "ใช้รูปเว็บเสมอ";
  if (v === "lark") return "ใช้รูป Lark เสมอ";
  return "ถามก่อนทับรูป";
}

function larkStockParseSource(raw) {
  const value = String(raw || "").trim();
  if (!value) return {};
  let appToken = "", tableId = "";
  try {
    const u = new URL(value);
    const m = u.pathname.match(/\/base\/([A-Za-z0-9]+)/);
    appToken = m ? m[1] : "";
    tableId = u.searchParams.get("table") || "";
  } catch (e) {
    const m = value.match(/(?:base\/)?([A-Za-z0-9]{16,})/);
    appToken = m ? m[1] : "";
    const t = value.match(/(?:table=|table_id[:=\s]+)([A-Za-z0-9]+)/);
    tableId = t ? t[1] : "";
  }
  return { raw: value, app_token: appToken, table_id: tableId };
}

function larkStockGuideHtml() {
  return `
    <div style="background:var(--soft);border:1px solid var(--line);border-radius:10px;padding:12px;margin:12px 0">
      <div class="bold" style="margin-bottom:8px">${ic("info")} ขั้นตอนดึงข้อมูลจาก Lark</div>
      <ol style="margin:0;padding-left:20px;line-height:1.75;font-size:.84rem">
        <li>ให้ผู้กรอกสร้างหรือคัดลอก Base จากเทมเพลตสต็อกเดียวกัน</li>
        <li>ใน Lark ให้แชร์ Base นั้นให้ App/Bot ของระบบมีสิทธิ์อ่าน</li>
        <li>เปิดตารางสต็อกตามเทมเพลตที่เตรียมไว้</li>
        <li>คัดลอก URL จากแถบ address ของ Lark แล้วนำมาวางในช่อง Lark Base URL</li>
        <li>กด <b>ซิงก์ตอนนี้</b> ระบบจะดึงจำนวนที่นับและรูปถ่ายเข้าเว็บ</li>
      </ol>
      <div class="hint" style="margin-top:10px">ตัวอย่าง URL: https://...larksuite.com/base/xxxx?table=tblxxxx</div>
      <div class="hint">คอลัมน์ที่ควรมี: ชื่อสินค้า ไทย, จำนวนที่นับ, รูปถ่าย, รหัสสินค้าเดิม, หมวดสินค้า, หน่วยนับ, ขนาดสินค้า, บริษัทจำหน่าย</div>
    </div>`;
}

function larkStockStopLoading() {
  if (larkStockSyncTimer) clearInterval(larkStockSyncTimer);
  larkStockSyncTimer = null;
}

function larkStockLoading(sourceLabel) {
  larkStockStopLoading();
  const steps = [
    "กำลังเชื่อมต่อ Lark Base...",
    "กำลังอ่านรายการสต็อก...",
    "กำลังดึงไฟล์รูปถ่ายจาก Lark...",
    "กำลังบันทึกรูปขึ้นคลาวด์...",
    "กำลังอัปเดตสต็อกในเว็บ..."
  ];
  openModal(`
    <div class="lark-sync-loading modal-lock-backdrop">
      <div class="lark-sync-spinner" aria-hidden="true"></div>
      <h3>กำลังซิงก์สต็อกจาก Lark</h3>
      <div class="modal-sub">${esc(sourceLabel || "Base ที่เลือก")}</div>
      <div class="lark-sync-progress" aria-label="ความคืบหน้าการซิงก์">
        <div class="lark-sync-progress-top">
          <span id="larkSyncProgressText">เริ่มซิงก์</span>
          <b id="larkSyncProgressPct">5%</b>
        </div>
        <div class="lark-sync-progress-track"><div id="larkSyncProgressBar" style="width:5%"></div></div>
      </div>
      <div class="lark-sync-step" id="larkSyncStep">${steps[0]}</div>
      <div class="lark-sync-note">ถ้ามีรูปเยอะอาจใช้เวลาประมาณ 1-2 นาที กรุณาอย่าเพิ่งปิดหน้านี้</div>
    </div>`);
  let idx = 0;
  larkStockSyncTimer = setInterval(() => {
    idx = Math.min(idx + 1, steps.length - 1);
    const el = document.getElementById("larkSyncStep");
    if (el) el.textContent = steps[idx];
  }, 2500);
}

function larkStockSetProgress(done, total, text) {
  const d = Math.max(Number(done) || 0, 0);
  const t = Math.max(Number(total) || 0, 0);
  const pct = t ? Math.min(100, Math.max(1, Math.round((d / t) * 100))) : Math.min(95, Math.max(5, Math.round(d) || 5));
  const bar = document.getElementById("larkSyncProgressBar");
  const pctEl = document.getElementById("larkSyncProgressPct");
  const txtEl = document.getElementById("larkSyncProgressText");
  if (bar) bar.style.width = pct + "%";
  if (pctEl) pctEl.textContent = pct + "%";
  if (txtEl) txtEl.textContent = text || (t ? `รูป ${fmtNum(d)}/${fmtNum(t)}` : "กำลังเตรียมข้อมูล");
}

function larkStockSetStep(text) {
  if (larkStockSyncTimer) {
    clearInterval(larkStockSyncTimer);
    larkStockSyncTimer = null;
  }
  const el = document.getElementById("larkSyncStep");
  if (el) el.textContent = text;
}

function larkStockKeyOf(x) {
  return (x.name || x.productName || "").trim().toLowerCase() + "|" +
    (x.size || "") + "|" + ((x.unit || "").trim() || "ชิ้น") + "|" + (x.supplier || x.company || "");
}

function larkJsArg(v) {
  return JSON.stringify(String(v == null ? "" : v)).replace(/</g, "\\u003c");
}
function larkJsAttr(code) {
  return esc(String(code || ""));
}

function larkStockPhotosOf(x) {
  return (Array.isArray(x && x.photos) ? x.photos : (x && x.photo ? [x.photo] : []))
    .map(p => String(p || "").trim()).filter(Boolean);
}

function larkStockFindExisting(p) {
  const key = larkStockKeyOf(p);
  return (S.stock || []).find(x => larkStockKeyOf(x) === key) || null;
}

function larkStockSamePhotos(a, b) {
  const aa = larkStockPhotosOf(a);
  const bb = larkStockPhotosOf(b);
  return aa.length === bb.length && aa.every((p, i) => p === bb[i]);
}

function larkStockRememberProducts(map, products) {
  (products || []).forEach(p => {
    const key = larkStockKeyOf(p);
    if (!key || key === "|||") return;
    const old = map.get(key);
    const photos = [...(old ? larkStockPhotosOf(old) : []), ...larkStockPhotosOf(p)]
      .filter((v, i, arr) => v && arr.indexOf(v) === i);
    map.set(key, Object.assign({}, old || {}, p, {
      photo: photos[0] || "",
      photos,
      appendPhotos: false
    }));
  });
}

function larkStockSplitPhotoConflicts(products) {
  const clean = [], conflicts = [];
  (products || []).forEach(p => {
    const old = larkStockFindExisting(p);
    const webPhotos = larkStockPhotosOf(old);
    const larkPhotos = larkStockPhotosOf(p);
    if (old && webPhotos.length && larkPhotos.length && !larkStockSamePhotos(old, p)) {
      conflicts.push({
        key: larkStockKeyOf(p), id: old.id, code: p.code || old.code || "",
        name: p.name || old.name, generic: p.generic || old.generic || "",
        category: p.category || old.category || "", size: p.size || old.size || "",
        unit: p.unit || old.unit || "", supplier: p.supplier || old.supplier || "",
        webPhotos, larkPhotos
      });
      clean.push(Object.assign({}, p, { photo: "", photos: [] }));
      return;
    }
    clean.push(p);
  });
  return { clean, conflicts };
}

function larkStockApplyPhotoChoice(conflicts, decisions) {
  let changed = 0;
  (conflicts || []).forEach(c => {
    const useLark = decisions && decisions[c.key] === "lark";
    if (!useLark) return;
    const item = (S.stock || []).find(x => x.id === c.id) || null;
    if (!item) return;
    item.photos = [...c.larkPhotos];
    item.photo = item.photos[0] || "";
    changed++;
  });
  return changed;
}

function larkStockConflictSearchText(c) {
  return [c.name, c.code, c.generic, c.category, c.size, c.unit, c.supplier].join(" ").toLowerCase();
}

function larkStockVisibleConflictCount(pending) {
  const conflicts = pending.conflicts || [];
  const query = String(pending.query || "").trim().toLowerCase();
  const filter = pending.filter || "all";
  return conflicts.filter(c => {
    const picked = (pending.decisions && pending.decisions[c.key]) || "web";
    if (filter !== "all" && picked !== filter) return false;
    return !query || larkStockConflictSearchText(c).includes(query);
  }).length;
}

function larkStockSummaryCardsHtml(summary) {
  const s = summary || {};
  const card = (label, value, sub, cls) => `
    <div class="lark-sync-result ${cls || ""}">
      <b>${esc(value)}</b>
      <span>${esc(label)}</span>
      ${sub ? `<small>${esc(sub)}</small>` : ""}
    </div>`;
  const conflictSub = s.conflicts
    ? (s.photoPolicy && s.photoPolicy !== "ถามก่อนทับรูป" ? "จัดการตามกติกาแล้ว" : "ต้องเลือกรูปก่อนจบ")
    : "ไม่มีรายการต้องเลือก";
  return `
    <div class="lark-sync-results">
      ${card("รายการทั้งหมด", fmtNum(s.total || 0), "อ่านจาก Lark", "green")}
      ${card("เพิ่มใหม่", fmtNum(s.added || 0), s.addedItems?.length ? "ยังไม่เคยมีในเว็บ · ดูรายชื่อด้านล่าง" : "ยังไม่เคยมีในเว็บ", "")}
      ${card("อัปเดต", fmtNum(s.updated || 0), "ข้อมูลเดิมที่เปลี่ยน", "blue")}
      ${card("ไม่เปลี่ยน", fmtNum(s.skipped || 0), "ข้อมูลตรงกันอยู่แล้ว", "")}
      ${card("รูปที่ดึงได้", `${fmtNum(s.photosDone || 0)}/${fmtNum(s.photosTotal || 0)}`, s.photoDeferred ? `ยังเหลือ ${fmtNum(s.photoDeferred)} รูป` : "ครบตามรอบนี้", "amber")}
      ${card("รูปไม่ตรง", fmtNum(s.conflicts || 0), conflictSub, s.conflicts ? "red" : "")}
      ${s.photoPolicy ? card("กติกาทับรูป", s.photoPolicy, "ตั้งจากหน้าซิงก์ Lark", "blue") : ""}
    </div>`;
}

function larkStockAddedItemsHtml(summary) {
  const items = Array.isArray(summary && summary.addedItems) ? summary.addedItems : [];
  if (!items.length) return "";
  return `<details class="lark-sync-added" ${items.length <= 5 ? "open" : ""}>
    <summary>เพิ่มใหม่ ${fmtNum(items.length)} รายการ</summary>
    <ul>${items.map(item => {
      const detail = [item.code ? `รหัส ${item.code}` : "", item.category, item.size, item.unit].filter(Boolean).join(" · ");
      return `<li><strong>${esc(item.name)}</strong>${detail ? `<small>${esc(detail)}</small>` : ""}</li>`;
    }).join("")}</ul>
  </details>`;
}

function larkStockSummaryModalHtml(summary) {
  return `
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic("check")} ซิงก์ Lark เสร็จแล้ว</h3>
    <div class="modal-sub">สรุปผลรอบล่าสุด เพื่อให้เห็นชัดว่าเพิ่ม อัปเดต หรือข้ามอะไรไปบ้าง</div>
    ${larkStockSummaryCardsHtml(summary)}
    ${larkStockAddedItemsHtml(summary)}
    ${summary && summary.photoDeferred ? `
      <div class="lark-sync-summary-note">${ic("info")} ยังมีรูปที่รอดึงต่อ เพราะจำกัดจำนวนต่อรอบเพื่อไม่ให้โหลดค้าง กดซิงก์ Lark อีกครั้งเพื่อเก็บรูปต่อ</div>` : ""}
    <div class="modal-actions">
      <button class="btn btn-ghost" onclick="App.closeModal()">ปิด</button>
      <button class="btn btn-primary" onclick="App.closeModal();App.nav('stock')">${ic("box")} ไปหน้าสต็อก</button>
    </div>`;
}

function larkStockConflictModalHtml() {
  const pending = App._larkStockPhotoPending || {};
  const conflicts = pending.conflicts || [];
  const filter = pending.filter || "all";
  const visibleCount = larkStockVisibleConflictCount(pending);
  const chip = (key, label) => `<button type="button" data-lpc-filter="${key}" class="chip ${filter === key ? "chip-active" : ""}" onclick="App.larkStockPhotoFilter('${key}')">${label}</button>`;
  const rows = conflicts.map((c, i) => {
    const picked = (pending.decisions && pending.decisions[c.key]) || "web";
    const thumbs = arr => arr.slice(0, 4).map(p => `<img src="${esc(stockPhotoSrc({ photo: p }))}" alt="" loading="lazy" onerror="this.remove()">`).join("") || `<span class="muted">ไม่มีรูป</span>`;
    return `
      <div class="lark-photo-conflict" data-lpc-key="${esc(c.key)}" data-choice="${esc(picked)}" data-search="${esc(larkStockConflictSearchText(c))}">
        <div class="lpc-head">
          <div>
            <div class="bold">${esc(c.name)}</div>
            <div class="muted">${c.code ? "รหัส " + esc(c.code) + " · " : ""}${c.category ? esc(c.category) + " · " : ""}${c.size ? esc(c.size) + " · " : ""}${esc(c.unit || "")}${c.supplier ? " · " + esc(c.supplier) : ""}</div>
          </div>
          <span class="badge badge-amber">รูปไม่ตรง</span>
        </div>
        <div class="lpc-choices">
          <label class="lpc-choice ${picked === "web" ? "selected" : ""}" data-lpc-choice="web">
            <input type="radio" name="lpc_${i}" ${picked === "web" ? "checked" : ""} onchange="${larkJsAttr(`App.larkStockPhotoPick(${larkJsArg(c.key)},"web")`)}">
            <span>ใช้รูปเว็บ</span>
            <div class="lpc-thumbs">${thumbs(c.webPhotos)}</div>
          </label>
          <label class="lpc-choice ${picked === "lark" ? "selected" : ""}" data-lpc-choice="lark">
            <input type="radio" name="lpc_${i}" ${picked === "lark" ? "checked" : ""} onchange="${larkJsAttr(`App.larkStockPhotoPick(${larkJsArg(c.key)},"lark")`)}">
            <span>ใช้รูป Lark</span>
            <div class="lpc-thumbs">${thumbs(c.larkPhotos)}</div>
          </label>
        </div>
      </div>`;
  }).join("");
  return `
    <button class="modal-x" onclick="App.larkStockPhotoCancel()">✕</button>
    <h3>${ic("image")} เจอรูปที่ไม่ตรงกัน</h3>
    <div class="modal-sub">ข้อมูลและจำนวนซิงก์เสร็จแล้ว เลือกรูปที่จะเก็บไว้สำหรับ ${fmtNum(conflicts.length)} รายการ</div>
    ${pending.summary ? larkStockSummaryCardsHtml(pending.summary) : ""}
    ${pending.summary ? larkStockAddedItemsHtml(pending.summary) : ""}
    <div class="lpc-tools">
      <div class="stock-search lpc-search">
        ${ic("search")}
        <input id="lpc_search_input" type="text" value="${esc(pending.query || "")}" placeholder="ค้นหาชื่อสินค้า รหัส หมวด บริษัท..." oninput="App.larkStockPhotoSearch(this.value)">
        <button id="lpc_search_clear" class="stock-search-clear" onclick="App.larkStockPhotoSearch('')" ${pending.query ? "" : "hidden"}>✕</button>
      </div>
      <div class="lpc-filter-row">
        <div class="stock-tabs">
          ${chip("all", "ทั้งหมด")}
          ${chip("web", "เลือกเว็บ")}
          ${chip("lark", "เลือก Lark")}
        </div>
        <span id="lpc_visible_count" class="muted">พบ ${fmtNum(visibleCount)}/${fmtNum(conflicts.length)} รายการ</span>
      </div>
    </div>
    <div class="modal-actions lpc-top-actions">
      <button class="btn btn-outline" onclick="App.larkStockPhotoAll('web')">${ic("check")} ใช้รูปเว็บทั้งหมด</button>
      <button class="btn btn-outline" onclick="App.larkStockPhotoAll('lark')">${ic("check")} ใช้รูป Lark ทั้งหมด</button>
    </div>
    <div class="lpc-list">${rows}<div id="lpc_empty" class="empty" style="padding:18px 8px" ${visibleCount ? "hidden" : ""}><div class="e-title">ไม่พบรายการที่ค้นหา</div><div class="muted">ลองลบคำค้นหรือเปลี่ยนตัวกรอง</div></div></div>
    <div class="modal-actions">
      <button class="btn btn-ghost" onclick="App.larkStockPhotoCancel()">${ic("image")} ใช้รูปเว็บไว้ก่อน</button>
      <button class="btn btn-primary" onclick="App.larkStockPhotoApply()">${ic("save")} บันทึกตามที่เลือก</button>
    </div>`;
}

function larkStockError(message) {
  larkStockStopLoading();
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic("alert")} ซิงก์ Lark ไม่สำเร็จ</h3>
    <div class="modal-sub">${esc(message || "เกิดข้อผิดพลาดระหว่างซิงก์")}</div>
    <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:10px;font-size:.8rem;color:#9a3412;line-height:1.6">
      เช็กว่า Base ถูกแชร์ให้ App/Bot ของระบบแล้ว และลิงก์ที่วางเป็นลิงก์ของตารางสต็อกที่ใช้เทมเพลตเดียวกัน
    </div>
    <div class="modal-actions">
      <button class="btn btn-ghost" onclick="App.closeModal()">ปิด</button>
      <button class="btn btn-primary" onclick="App.larkStockSync()">${ic("refresh")} ลองใหม่</button>
    </div>`);
}

/* แปลงข้อมูลทั้งหมดในแอปเป็น record สำหรับ Lark Base (1 record ต่อ 1 รายการ) */
function larkSerializeState() {
  const out = [];
  const push = (type, list) => (list || []).forEach(x => {
    out.push({ type, id: x.id, json: JSON.stringify(x), updated_at: Number(x.updatedAt) || Number(x.createdAt) || Date.now() });
  }).join("");
  push("plots", S.plots);
  push("cycles", S.cycles);
  push("tasks", S.tasks);
  push("stock", S.stock);
  push("stockWithdrawals", S.stockWithdrawals);
  push("sales", S.sales);
  push("equipment", S.equipment);
  /* ข้อมูลระบบที่ไม่ใช่รายการ (คำที่แก้ หมวดต้นทุน เมนู ลำดับหน้าแรก โหมด) */
  const misc = {};
  ["texts", "customCostCats", "customMenus", "homeOrder", "role", "version", "stockReplacedV1", "saleSequence"].forEach(k => {
    if (S[k] !== undefined) misc[k] = S[k];
  });
  out.push({ type: "state", id: "state", json: JSON.stringify(misc), updated_at: Date.now() });
  return out;
}

/* ใช้ข้อมูลจาก Base แทนที่ข้อมูลปัจจุบัน (pull) — เก็บ adminPass/notifDismissed ที่เป็นของเครื่องไว้ */
function larkApplyPull(records) {
  const byType = {};
  (records || []).forEach(r => { (byType[r.type] = byType[r.type] || []).push(r); });
  const parse = r => { try { return JSON.parse(r.json); } catch (e) { return null; } };
  ["plots", "cycles", "tasks", "stock", "stockWithdrawals", "sales", "equipment"].forEach(t => {
    S[t] = (byType[t] || []).map(parse).filter(Boolean);
  });
  const st = (byType.state || []).find(r => r.id === "state");
  if (st) {
    const m = parse(st);
    if (m && typeof m === "object") Object.assign(S, m);
  }
  saveState(S);
}

/* ---- UI (ปุ่มในหน้าตั้งค่า) ---- */
App.larkTest = async function () {
  toast("กำลังทดสอบการเชื่อมต่อกับ Lark Base...");
  try {
    const d = await larkCall("status");
    toast(`เชื่อมต่อสำเร็จ — มี ${d.records} record ในตารางแล้ว`);
  } catch (e) { toast("เชื่อมต่อไม่ได้: " + e.message); }
};

App.larkPush = async function () {
  const recs = larkSerializeState();
  App.confirm("อัปโหลดข้อมูลไป Lark Base?",
    `อัปโหลด ${recs.length} รายการ (แปลง/รอบ/งาน/สต็อก/ใบเสร็จ) — ข้อมูลใน Base จะถูกอัปเดตให้ตรงกับเครื่องนี้`,
    async () => {
      toast("กำลังอัปโหลด...");
      try {
        const d = await larkCall("push", { records: recs });
        toast(`อัปโหลดสำเร็จ: เพิ่ม ${d.created} · แก้ไข ${d.updated} · ข้าม ${d.skipped} · ลบ ${d.deleted}`);
      } catch (e) { toast("อัปโหลดไม่สำเร็จ: " + e.message); }
    });
};

App.larkPull = async function () {
  App.confirm("ดาวน์โหลดข้อมูลจาก Lark Base?",
    "ข้อมูลปัจจุบันในเครื่องนี้จะถูกแทนที่ด้วยข้อมูลใน Base ทั้งหมด — ต้องการดำเนินการต่อหรือไม่?",
    async () => {
      toast("กำลังดาวน์โหลด...");
      try {
        const d = await larkCall("pull");
        larkApplyPull(d.records || []);
        location.reload();
      } catch (e) { toast("ดาวน์โหลดไม่สำเร็จ: " + e.message); }
    });
};

App.larkStockSync = function () {
  if (typeof Auth === "undefined" || !Auth.session) {
    toast("กรุณาล็อกอินก่อนซิงก์สต็อกจาก Lark");
    return;
  }
  const cfg = larkStockSource();
  const photoPolicy = larkStockPhotoPolicy();
  const counted = (S.stockCounts || []).some(record => record.mode === 'apply');
  const issued = (S.stockWithdrawals || []).length > 0;
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic("refresh")} ซิงก์สต็อกจาก Lark</h3>
    <div class="modal-sub">ใช้สำหรับดึงข้อมูลเข้าสต็อกของบัญชีนี้เท่านั้น ถ้าจะให้บัญชีอื่นดู ให้ใช้ปุ่ม แชร์สต็อก ในหน้าสต็อกแทนการส่ง Lark Base</div>
    ${counted ? `<label class="field"><input id="lark_preserve_counted_qty" type="checkbox" checked> รักษายอดที่ปรับจากการตรวจนับในเว็บไว้
      <span class="hint">รายการที่เคยปรับยอดจากผลนับจะยังรับรูป/รายละเอียดจาก Lark แต่ไม่ทับจำนวนคงเหลือ สินค้าใหม่ยังรับจำนวนจาก Lark</span></label>` : ''}
    ${issued ? '<p class="hint">สินค้าที่มีใบเบิกในเว็บจะรักษาจำนวนคงเหลือในเว็บไว้เสมอ เพื่อไม่ให้การซิงก์ Lark นำขวดที่เบิกแล้วกลับเข้าสต็อก</p>' : ''}
    ${larkStockGuideHtml()}
    <div class="field">
      <label>Lark Base URL</label>
      <input id="lark_stock_url" value="${esc(cfg.raw || "")}" placeholder="https://...larksuite.com/base/...?...table=...">
      <div class="hint">ต้องแชร์ Base นี้ให้ Lark App/Bot ของระบบอ่านได้ก่อน ถ้าแอดมินผูกแหล่งของบัญชีนี้ไว้แล้วสามารถเว้นว่างและกดซิงก์ได้</div>
    </div>
    <div class="field">
      <label>ถ้ารูปจาก Lark ไม่ตรงกับรูปในเว็บ</label>
      <select id="lark_photo_policy">
        <option value="ask" ${photoPolicy === "ask" ? "selected" : ""}>ถามก่อนทับรูป</option>
        <option value="web" ${photoPolicy === "web" ? "selected" : ""}>ใช้รูปเว็บเสมอ</option>
        <option value="lark" ${photoPolicy === "lark" ? "selected" : ""}>ใช้รูป Lark เสมอ</option>
      </select>
      <div class="hint">แนะนำให้ใช้ “ถามก่อนทับรูป” ถ้ามีคนแก้รูปสินค้าในเว็บบ่อย</div>
    </div>
    <div class="modal-actions">
      <button class="btn btn-ghost" onclick="App.closeModal()">ยกเลิก</button>
      <button class="btn btn-primary" onclick="App.larkStockRun()">${ic("refresh")} ซิงก์ตอนนี้</button>
    </div>`);
};

App.larkStockGuide = function () {
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic("info")} วิธีดึงสต็อกจาก Lark</h3>
    <div class="modal-sub">ใช้วิธีนี้แทน Excel เมื่ออยากดึงรูปถ่ายสินค้าเข้ามาด้วย</div>
    ${larkStockGuideHtml()}
    <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:10px;font-size:.8rem;color:#9a3412;line-height:1.6">
      ถ้ากดแล้วขึ้นว่าไม่มีสิทธิ์หรือไม่พบ Base ให้กลับไปที่ Lark แล้วแชร์ Base ให้ App/Bot ของระบบก่อน จากนั้นคัดลอกลิงก์ใหม่อีกครั้ง
    </div>
    <div class="modal-actions">
      <button class="btn btn-ghost" onclick="App.closeModal()">ปิด</button>
      <button class="btn btn-primary" onclick="App.larkStockSync()">${ic("refresh")} ไปหน้าซิงก์</button>
    </div>`);
};

App.larkStockClearSource = function () {
  localStorage.removeItem(LARK_STOCK_SOURCE_KEY);
  const el = document.getElementById("lark_stock_url");
  if (el) el.value = "";
  App.larkStockRun();
};

App.larkStockRun = async function () {
  if (typeof Auth === "undefined" || !Auth.session) {
    toast("กรุณาล็อกอินก่อนซิงก์สต็อกจาก Lark");
    return;
  }
  const input = document.getElementById("lark_stock_url");
  const cfg = larkStockParseSource(input ? input.value : "");
  const policyEl = document.getElementById("lark_photo_policy");
  const photoPolicy = ["ask", "web", "lark"].includes(policyEl && policyEl.value) ? policyEl.value : larkStockPhotoPolicy();
  const preserveCountedQty = !!document.getElementById('lark_preserve_counted_qty')?.checked;
  if (cfg.raw && !cfg.app_token) {
    toast("อ่านลิงก์ Base ไม่ได้ — ลองคัดลอก URL จากหน้า Lark Base อีกครั้ง");
    return;
  }
  if (cfg.raw) localStorage.setItem(LARK_STOCK_SOURCE_KEY, JSON.stringify(cfg));
  else localStorage.removeItem(LARK_STOCK_SOURCE_KEY);
  localStorage.setItem(LARK_PHOTO_POLICY_KEY, photoPolicy);
  larkStockLoading(cfg.raw ? "Base ที่เลือกจาก URL" : "แหล่งที่ผูกกับบัญชีนี้");
  larkStockSetProgress(5, 100, "กำลังเชื่อมต่อ");
  toast("กำลังซิงก์สต็อกจาก Lark...");
  try {
    const PHOTO_LIMIT = 18;
    const MAX_BATCHES = 12;
    let offset = 0, batch = 0, last = null;
    const synced = new Map();
    do {
      batch++;
      larkStockSetStep(batch === 1 ? "กำลังอ่านรายการและดึงรูปชุดแรก..." : `กำลังดึงรูปชุดที่ ${batch}...`);
      if (!last) larkStockSetProgress(12, 100, "กำลังอ่านรายการ");
      last = await larkCall("stock_lark_sync", {
        token: Auth.session.token,
        app_token: cfg.app_token || "",
        table_id: cfg.table_id || "",
        photo_limit: PHOTO_LIMIT,
        photo_offset: offset
      }, { timeoutMs: 55000 });
      larkStockRememberProducts(synced, last.products || []);
      offset = Number(last.photo_next_offset) || 0;
      const totalPhotos = Number(last.photo_refs) || 0;
      const donePhotos = offset || totalPhotos;
      larkStockSetProgress(donePhotos, totalPhotos, totalPhotos ? `รูป ${fmtNum(donePhotos)}/${fmtNum(totalPhotos)}` : "ไม่มีรูปที่ต้องดึง");
      if (offset) larkStockSetStep(`ดึงรูปแล้ว ${fmtNum(donePhotos)}/${fmtNum(totalPhotos || donePhotos)} รูป กำลังไปต่อ...`);
    } while (offset && batch < MAX_BATCHES);
    larkStockSetProgress(100, 100, "บันทึกข้อมูลเสร็จแล้ว");
    const syncedProducts = [...synced.values()];
    const split = larkStockSplitPhotoConflicts(syncedProducts);
    let mergeProducts = photoPolicy === "lark" ? syncedProducts : split.clean;
    if (preserveCountedQty) {
      mergeProducts = StockCountCore.protectImportedQty(S, mergeProducts, stockImportPlan(S, mergeProducts));
    }
    mergeProducts = protectIssuedStockImport(S, mergeProducts, stockImportPlan(S, mergeProducts));
    const addedItems = stockImportPlan(S, mergeProducts).rows
      .filter(row => row.action === "add")
      .map(row => ({ name: row.item.name, code: row.item.code, category: row.item.category, size: row.item.size, unit: row.item.unit }));
    const totalResult = mergeStockProducts(S, mergeProducts);
    saveState(S);
    if (typeof Auth !== "undefined" && Auth.session) Auth.saveNow();
    larkStockStopLoading();
    render();
    const more = offset && last ? ` · ยังเหลือรูปประมาณ ${fmtNum(last.photo_deferred || 0)} รูป กดซิงก์อีกครั้งเพื่อเก็บต่อ` : "";
    const donePhotos = Math.min(Number(offset || (last && last.photo_refs) || 0), Number((last && last.photo_refs) || 0));
    const summary = {
      total: syncedProducts.length,
      added: totalResult.added,
      addedItems,
      updated: totalResult.updated,
      skipped: totalResult.skipped || 0,
      photosDone: donePhotos,
      photosTotal: Number(last && last.photo_refs) || 0,
      photoDeferred: Number(last && last.photo_deferred) || 0,
      conflicts: split.conflicts.length,
      photoPolicy: larkStockPhotoPolicyLabel(photoPolicy)
    };
    const baseToast = `ซิงก์ Lark สำเร็จ: ${syncedProducts.length} รายการ · รูป ${fmtNum(donePhotos)}/${fmtNum(last.photo_refs)} · เพิ่ม ${totalResult.added} · อัปเดต ${totalResult.updated}${totalResult.skipped ? ` · ไม่เปลี่ยน ${totalResult.skipped}` : ""}${more}`;
    if (photoPolicy === "ask" && split.conflicts.length) {
      App._larkStockPhotoPending = {
        conflicts: split.conflicts,
        decisions: Object.fromEntries(split.conflicts.map(c => [c.key, "web"])),
        query: "",
        filter: "all",
        summary,
        toast: baseToast
      };
      openModal(larkStockConflictModalHtml());
      toast(`เจอรูปไม่ตรงกัน ${split.conflicts.length} รายการ เลือกรูปก่อนจบซิงก์`);
    } else {
      openModal(larkStockSummaryModalHtml(summary));
      toast(baseToast);
    }
  } catch (e) {
    larkStockError(e.message);
    toast("ซิงก์ Lark ไม่สำเร็จ: " + e.message);
  }
};

function larkStockPhotoRow(key) {
  const target = String(key || "");
  return [...document.querySelectorAll(".lark-photo-conflict")].find(row => row.dataset.lpcKey === target) || null;
}

function larkStockPhotoSetRowChoice(row, choice) {
  if (!row) return;
  const v = choice === "lark" ? "lark" : "web";
  row.dataset.choice = v;
  row.querySelectorAll(".lpc-choice").forEach(label => {
    const selected = label.dataset.lpcChoice === v;
    label.classList.toggle("selected", selected);
    const input = label.querySelector('input[type="radio"]');
    if (input) input.checked = selected;
  });
}

function larkStockPhotoRefreshList() {
  const pending = App._larkStockPhotoPending;
  if (!pending) return;
  const query = String(pending.query || "").trim().toLowerCase();
  const filter = pending.filter || "all";
  let visible = 0;
  document.querySelectorAll(".lark-photo-conflict").forEach(row => {
    const choice = row.dataset.choice || "web";
    const matchesFilter = filter === "all" || choice === filter;
    const matchesSearch = !query || String(row.dataset.search || "").includes(query);
    const show = matchesFilter && matchesSearch;
    row.hidden = !show;
    if (show) visible++;
  });
  document.querySelectorAll("[data-lpc-filter]").forEach(btn => {
    btn.classList.toggle("chip-active", btn.dataset.lpcFilter === filter);
  });
  const count = document.getElementById("lpc_visible_count");
  if (count) count.textContent = `พบ ${fmtNum(visible)}/${fmtNum((pending.conflicts || []).length)} รายการ`;
  const empty = document.getElementById("lpc_empty");
  if (empty) empty.hidden = visible > 0;
  const clear = document.getElementById("lpc_search_clear");
  if (clear) clear.hidden = !query;
}

App.larkStockPhotoPick = function (key, choice) {
  const pending = App._larkStockPhotoPending;
  if (!pending) return;
  pending.decisions = pending.decisions || {};
  const v = choice === "lark" ? "lark" : "web";
  pending.decisions[String(key || "")] = v;
  larkStockPhotoSetRowChoice(larkStockPhotoRow(key), v);
  larkStockPhotoRefreshList();
};

App.larkStockPhotoAll = function (choice) {
  const pending = App._larkStockPhotoPending;
  if (!pending) return;
  const v = choice === "lark" ? "lark" : "web";
  pending.decisions = Object.fromEntries((pending.conflicts || []).map(c => [c.key, v]));
  document.querySelectorAll(".lark-photo-conflict").forEach(row => larkStockPhotoSetRowChoice(row, v));
  larkStockPhotoRefreshList();
};

App.larkStockPhotoSearch = function (q) {
  const pending = App._larkStockPhotoPending;
  if (!pending) return;
  pending.query = String(q || "");
  const input = document.getElementById("lpc_search_input");
  if (input && input.value !== pending.query) {
    input.value = pending.query;
  }
  larkStockPhotoRefreshList();
};

App.larkStockPhotoFilter = function (filter) {
  const pending = App._larkStockPhotoPending;
  if (!pending) return;
  pending.filter = ["all", "web", "lark"].includes(filter) ? filter : "all";
  larkStockPhotoRefreshList();
};

App.larkStockPhotoCancel = function () {
  const pending = App._larkStockPhotoPending;
  App._larkStockPhotoPending = null;
  closeModal();
  render();
  toast((pending && pending.toast ? pending.toast + " · ใช้รูปเว็บเดิม" : "ใช้รูปเว็บเดิมแล้ว"));
};

App.larkStockPhotoApply = function () {
  const pending = App._larkStockPhotoPending;
  if (!pending) return;
  const changed = larkStockApplyPhotoChoice(pending.conflicts || [], pending.decisions || {});
  saveState(S);
  if (typeof Auth !== "undefined" && Auth.session) Auth.saveNow();
  App._larkStockPhotoPending = null;
  closeModal();
  render();
  toast((pending.toast || "ซิงก์ Lark สำเร็จ") + (changed ? ` · ใช้รูป Lark ${changed} รายการ` : " · ใช้รูปเว็บเดิม"));
};
