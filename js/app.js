/* ============================================================
   FARMULTIMATE SOLUTIONS v54 — app logic
   dashboard, plots, stock, equipment, cycles,
   activity planner, IoT, analytics, FAB drawer, interactive tour
   ============================================================ */
"use strict";

/* ---------------- state & bootstrap ----------------
   (S ประกาศใน data.js — ให้ระบบบัญชี (auth.js) สลับ slot ข้อมูลรายบัญชีได้ก่อน render) */
const APP_BUILD_VERSION = "20261118projects1";
window.APP_BUILD_VERSION = APP_BUILD_VERSION;
function ensureFreshAppBuild() {
  try {
    const key = "farmult-app-build-v1";
    if (localStorage.getItem(key) === APP_BUILD_VERSION) return;
    localStorage.setItem(key, APP_BUILD_VERSION);
    const u = new URL(location.href);
    u.searchParams.set("build", APP_BUILD_VERSION);
    history.replaceState(null, "", u.toString());
  } catch (e) {}
}
ensureFreshAppBuild();
let route = { view: "home", tab: "plots", year: Number(todayISO().slice(0, 4)) };
/* จำหน้าล่าสุดไว้ (sessionStorage — รีเฟรชแล้วอยู่หน้าเดิม ไม่กลับหน้าแรก, เปิดแท็บใหม่เริ่มหน้าแรกปกติ) */
const ROUTE_STORE = "kaset-route-v1";
function saveRoute() {
  try {
    const o = { view: route.view, tab: route.tab, year: route.year };
    if (route.analyticsTab) o.analyticsTab = route.analyticsTab;
    if (route.plotId) o.plotId = route.plotId;
    if (route.projectId) o.projectId = route.projectId;
    if (route.cycleId) o.cycleId = route.cycleId;
    if (route.trialId) o.trialId = route.trialId;
    if (route.trialMetricId) o.trialMetricId = route.trialMetricId;
    if (route.trialTreatmentId) o.trialTreatmentId = route.trialTreatmentId;
    if (route.trialSection) o.trialSection = route.trialSection;
    if (route.trialDate) o.trialDate = route.trialDate;
    if (route.trialRangeStart) o.trialRangeStart = route.trialRangeStart;
    if (route.trialRangeEnd) o.trialRangeEnd = route.trialRangeEnd;
    if (route.trialSnapshotDate) o.trialSnapshotDate = route.trialSnapshotDate;
    if (route.trialBaselineDate) o.trialBaselineDate = route.trialBaselineDate;
    if (route.trialHistoryMetric) o.trialHistoryMetric = route.trialHistoryMetric;
    if (route.trialHiddenTreatments) o.trialHiddenTreatments = route.trialHiddenTreatments;
    if (route.trialPhotosOnly) o.trialPhotosOnly = true;
    sessionStorage.setItem(ROUTE_STORE, JSON.stringify(o));
  } catch (e) {}
}
let plotTaskCycle = "";   // กรองงาน/กิจกรรมของแปลงตามรอบการปลูก ("" = ทั้งหมด, "__none__" = ไม่มีรอบ)
let cycTaskFilter = { sort: "new", type: "", status: "", costOnly: false }; // ตัวกรอง/เรียง "งาน/กิจกรรมของรอบนี้" ในหน้ารายละเอียดรอบ
let plotDetailTab = "overview"; // แยกหน้ารายละเอียดแปลงให้ไม่ยาวเกินบนมือถือ
let cycleDetailTab = "overview"; // แยกหน้ารายละเอียดรอบปลูกให้อ่านง่ายขึ้น
let plotFilter = { q: "", status: "all" }; // ตัวกรองหน้าแปลง: q=ค้นหา, status=all|growing|idle|inactive
let plannerFilter = "pending"; // Pending work is ordered by due date; history is newest first.
let plannerCalendarOpen = false;
let collapsedCycles = {}; // หน้ารอบการปลูก: แปลงที่กดย่อไว้ (plotId -> true) กันหน้ายาวเกิน
let cycleFilter = { q: "", status: "all" }; // ตัวกรองหน้ารอบการปลูก: q=ค้นหา (ชื่อแปลง/พืช), status=all|active|idle
let trialObsPhotos = [];
let trialPhotoUploading = false;
let trialWizardIndex = 0;
let trialChartObserver = null;
let cal = { y: new Date().getFullYear(), m: new Date().getMonth(), sel: todayISO() };

/* ---------------- โหมดแก้ไขเว็บ: คำที่แก้ไขได้ ----------------
   ผู้ดูแลแก้ผ่านหน้าตั้งค่า (ล็อกด้วยรหัสผ่าน) ค่าที่แก้เก็บใน S.texts
   ใช้ T(key) เพื่ออ่านค่า: ค่าที่แก้แล้ว (ถ้ามี) ชนะค่าเริ่มต้น */
const EDITABLE_TEXTS = [
  { key: "brandName", label: "ชื่อแบรนด์ (หัวเว็บ)", def: "FARMULTIMATE SOLUTIONS" },
  { key: "brandSub", label: "คำใต้แบรนด์", def: "ระบบจัดการฟาร์มอัจฉริยะ" },
  { key: "heroGreet", label: "คำทักทายหน้าแรก", def: "สวัสดีครับ" },
  { key: "titleTasks", label: "หัวข้อ: งานที่ต้องทำเร็วๆ นี้", def: "งานที่ต้องทำเร็วๆ นี้" },
  { key: "titleProfit", label: "หัวข้อ: รายรับและต้นทุนรายแปลง", def: "รายรับและต้นทุนรายแปลง" },
  { key: "titleCal", label: "หัวข้อ: งานวันนี้", def: "งานวันนี้" },
  { key: "titleActivity", label: "หัวข้อ: กิจกรรมล่าสุด", def: "กิจกรรมล่าสุด" },
  { key: "titleCycles", label: "หัวข้อ: รอบปลูกที่กำลังดำเนินการ", def: "รอบปลูกที่กำลังดำเนินการ" },
  { key: "titleKpi", label: "หัวข้อ: ตัวเลขสำคัญ", def: "ตัวเลขสำคัญ" },
  /* หน้าอื่นๆ */
  { key: "plotsTitle", label: "หน้าแปลง: รายการแปลง", def: "รายการแปลง" },
  { key: "cyclesTitle", label: "หน้าแปลง: รอบการปลูก", def: "รอบการปลูก" },
  { key: "stockTitle", label: "หน้าสต็อก: รายการวัสดุ", def: "รายการวัสดุ" },
  { key: "plannerTitle", label: "หน้าปฏิทิน: งานวันที่", def: "งานวันที่" },
  { key: "analyticsTitle", label: "หน้าวิเคราะห์: ภาพรวมปี", def: "ภาพรวมปี" },
  { key: "equipmentTitle", label: "หน้าอุปกรณ์: อุปกรณ์/เครื่องจักร", def: "อุปกรณ์ / เครื่องจักร" },
  { key: "iotTitle", label: "หน้าระบบน้ำ: ระบบน้ำรายแปลง", def: "ระบบน้ำรายแปลง" },
  { key: "moreTitle", label: "หน้าเพิ่มเติม: เมนูเพิ่มเติม", def: "เมนูเพิ่มเติม" },
  { key: "settingsTitle", label: "หน้าตั้งค่า: ตั้งค่าระบบ", def: "ตั้งค่าระบบ" },
];
function T(key) {
  const o = S.texts && S.texts[key];
  return (o && String(o).trim()) || (EDITABLE_TEXTS.find(e => e.key === key) || {}).def || "";
}

/* แปะปุ่ม ✏️ เล็กๆ ข้างหัวข้อทุกหน้าที่ผู้ดูแลปลดล็อกไว้
   element ที่มี data-tkey จะได้ปุ่มแก้ไขคำนั้นๆ — กดแล้วเปิด modal แก้ไขทันที */
function attachPens() {
  if (!adminUnlocked()) return;
  document.querySelectorAll("[data-tkey]").forEach(el => {
    if (el.querySelector(".ed-pen")) return;
    const pen = document.createElement("button");
    pen.className = "ed-pen";
    pen.type = "button";
    pen.title = "แก้ไขข้อความนี้";
    pen.innerHTML = ic("pencil");
    pen.addEventListener("click", e => {
      e.stopPropagation();
      App.editText(el.dataset.tkey);
    });
    el.appendChild(pen);
  });
}
/* แก้ไขคำเดียวจากปุ่ม ✏️ — เปิด modal ใส่ข้อความใหม่ */
App.editText = function (key) {
  const meta = EDITABLE_TEXTS.find(e => e.key === key);
  if (!meta) return;
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic("pencil")} แก้ไข: ${esc(meta.label)}</h3>
    <div class="modal-sub">เปลี่ยนคำนี้ได้เฉพาะเครื่องนี้ (LocalStorage) — ปล่อยว่างเพื่อคืนค่าเริ่มต้น</div>
    <div class="field"><label>ข้อความ</label><input id="et_val" value="${esc(T(key))}"></div>
    <div class="modal-actions">
      <button class="btn btn-ghost" onclick="App.closeModal()">ยกเลิก</button>
      <button class="btn btn-primary" onclick="App.saveEditText('${key}')">${ic("save")} บันทึก</button>
    </div>`);
  const inp = document.getElementById("et_val");
  if (inp) { inp.focus(); inp.select(); }
};
App.saveEditText = function (key) {
  const v = (document.getElementById("et_val").value || "").trim();
  const meta = EDITABLE_TEXTS.find(e => e.key === key);
  if (!meta) return;
  S.texts = S.texts || {};
  if (v && v !== meta.def) S.texts[key] = v; else delete S.texts[key];
  saveState(S);
  closeModal();
  render();
  toast("บันทึกแล้ว");
};

/* ---------------- icons (SVG line icons, professional) ----------------
   ใช้แทนอีโมจิ — สีเดียว (currentColor) ปรับขนาดด้วย class .ic */
const ICONS = {
  home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  map: '<polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/>',
  box: '<line x1="16.5" y1="9.4" x2="7.5" y2="4.21"/><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  chart: '<line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/>',
  menu: '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  truck: '<rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  dollar: '<line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
  refresh: '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
  droplet: '<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>',
  spray: '<rect x="7" y="9" width="10" height="13" rx="2"/><path d="M10 9V6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v3"/><line x1="12" y1="5" x2="12" y2="3"/><line x1="15" y1="5" x2="18" y2="5"/>',
  calculator: '<rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="8" y1="11" x2="8.01" y2="11"/><line x1="12" y1="11" x2="12.01" y2="11"/><line x1="16" y1="11" x2="16.01" y2="11"/><line x1="8" y1="15" x2="8.01" y2="15"/><line x1="12" y1="15" x2="12.01" y2="15"/><line x1="16" y1="15" x2="16.01" y2="15"/><line x1="8" y1="19" x2="8.01" y2="19"/><line x1="12" y1="19" x2="12.01" y2="19"/><line x1="16" y1="19" x2="16.01" y2="19"/>',
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  pencil: '<path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  unlock: '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  down: '<line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  qr: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h2v2h-2z"/><path d="M19 14h2v2h-2z"/><path d="M14 19h2v2h-2z"/><path d="M18 18h3v3h-3z"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
  printer: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
  alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  minus: '<line x1="5" y1="12" x2="19" y2="12"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  wifi: '<path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
  alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  chevron: '<polyline points="9 18 15 12 9 6"/>',
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
};
/* สร้าง SVG icon */
function ic(name, cls) {
  const body = ICONS[name] || ICONS.info;
  return `<svg class="ic ${cls || ""}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

/* ---------------- small helpers ---------------- */
function esc(str) {
  return String(str == null ? "" : str).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}
function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.hidden = true; }, 2400);
}
function thaiDateStr(d) {
  const by = d.getFullYear() + 543;
  return d.getDate() + " " + THAI_MONTHS[d.getMonth()] + " " + by;
}
/* ไอคอนพืช — ใช้ใบไม้ SVG เดียวกัน (มืออาชีพ) */
function cropEmoji(crop) {
  return ic("leaf");
}
function statusTag(status, task=null) {
  if(task){const color=status==='done'?'green':['failed','overdue'].includes(status)?'red':'amber';return `<span class="badge badge-${color}">${esc(taskStatusText(task))}</span>`;}
  if (status === "done") return `<span class="badge badge-green">เสร็จ</span>`;
  if (status === "failed") return `<span class="badge badge-red">ไม่สำเร็จ</span>`;
  if (status === "overdue") return `<span class="badge badge-red">เลยกำหนด</span>`;
  return `<span class="badge badge-amber">แผน</span>`;
}
function typeTag(t) {
  return `<span class="task-tag" style="background:var(--green-light);color:var(--green)">${ic(TYPE_ICONS[t.type] || "info")} ${TYPE_LABELS[t.type] || t.type}</span>`;
}
/* แปลงวันที่ ISO เป็นไทยสั้น: 2026-08-13 -> 13 ส.ค. 2569 */
function dateLabel(iso) {
  if (!iso) return "";
  const parts = iso.split("-").map(Number);
  if (parts.length !== 3) return iso;
  return `${parts[2]} ${THAI_MONTHS_SHORT[parts[1] - 1]} ${parts[0] + 543}`;
}
/* แถวงานแบบเดียวกับเว็บอ้างอิง (Farm Command): จุดสถานะกลม + ชื่องาน + meta เรียบง่าย
   กดทั้งแถว = ดูรายละเอียด / จุดสถานะ = ติ๊กเสร็จ */
function materialRateFromArea(it, area) {
  const rai = Number(area);
  let qty = Number(it.usageUnit ? it.usageQty : it.qty);
  let unit = it.usageUnit || it.unit;
  if (!(rai > 0) || !Number.isFinite(rai) || !(qty > 0) || !Number.isFinite(qty)) return null;
  if (!sizeFamily(unit)) {
    const size = parseStockSize(it.packageSize);
    if (size && sizeFamily(size.unit)) { qty *= size.amount; unit = size.unit; }
    else return null;
  }
  const family = sizeFamily(unit);
  if (family === "volume") { qty *= unitToBase(unit); unit = "ซีซี"; }
  else if (family === "mass") { qty = qty * unitToBase(unit) / 1000; unit = "กก"; }
  const value = qty / rai;
  if (!Number.isFinite(value)) return null;
  const label = value > 0 && value < 0.0001 ? "น้อยกว่า 0.0001" : value.toLocaleString("th-TH", { maximumFractionDigits: value < 0.01 ? 4 : 2 });
  return { value, qty, unit, areaRai: rai, text: `${label} ${unitLabel(unit)}/ไร่` };
}
function taskMaterialQuantity(it) {
  const stock = it.stockId ? stockById(S, it.stockId) : null;
  const unit = it.usageUnit || it.unit || stock?.unit;
  // Old records may lack a package snapshot; keep the current-stock fallback explicit.
  const currentPackage = !sizeFamily(unit) && !it.packageSize && !!stock?.size;
  const input = { ...it, unit, packageSize: it.packageSize || stock?.size };
  const amount = materialRateFromArea(input, 1);
  return { input, amount, currentPackage };
}
function taskMaterialCalculatedRate(t, it) {
  const saved = Object.hasOwn(t, "materialAreaRai");
  const reportedArea = Number(t.applicationWork?.areaRai) || 0;
  const area = saved ? t.materialAreaRai : reportedArea || (t.plotId ? plotById(S, t.plotId)?.sizeRai : null);
  const quantity = taskMaterialQuantity(it);
  const result = materialRateFromArea(quantity.input, area);
  const currentArea = !saved && !reportedArea;
  return result ? { ...result, currentArea, currentPackage: quantity.currentPackage, estimated: currentArea || quantity.currentPackage } : null;
}
function taskMaterialItems(t) {
  const items = (t.costItems || []).filter(taskItemIsMaterial);
  if (!items.length && !(t.costItems || []).length && t.stockId && !(t.reportedMaterials || []).length) items.push({ stockId: t.stockId, qty: t.qty, unit: t.unit });
  const reports = t.reportedMaterials || [], used = new Set();
  const merged = items.map(it => {
    const index = reports.findIndex((m, i) => !used.has(i) && (it.stockId ? m.stockId === it.stockId : !m.stockId && m.name === it.name));
    if (index >= 0) used.add(index);
    const report = index >= 0 ? reports[index] : {};
    return { ...report, ...it, rate: it.rate || report.rate || "" };
  });
  reports.forEach((m, i) => { if (!used.has(i)) merged.push(m); });
  return merged.filter(it => it.name || it.stockId);
}
function taskMaterialsHtml(t, compact = false) {
  const items = taskMaterialItems(t);
  if (!items.length) return "";
  const qtyLabel = taskHasActuals(t) ? "ใช้จริง" : t.status === "planned" ? "ปริมาณที่วางไว้" : "ปริมาณที่ระบุ";
  return `<div class="task-materials${compact ? " task-materials-compact" : ""}">${(compact ? items.slice(0, 2) : items).map(it => {
    const stock = it.stockId ? stockById(S, it.stockId) : null;
    const name = it.name || stock?.name || "รายการสต็อกเดิม";
    const qty = it.usageUnit ? it.usageQty : it.qty;
    const unit = it.usageUnit || it.unit || stock?.unit || "";
    const quantity = taskMaterialQuantity(it);
    const amount = quantity.amount ? `${quantity.currentPackage ? "ประมาณ " : ""}${fmtNum(quantity.amount.qty)} ${unitLabel(quantity.amount.unit)}` : qty !== undefined && qty !== null && qty !== "" ? `${fmtNum(qty)} ${unitLabel(unit)}` : "ไม่ได้ระบุ";
    const stockLabel = !it.stockId ? "นอกสต็อก" : ({package:"ตัดขวด/ถุง",open:"ใช้ของเปิด",record:"ไม่ตัดสต็อก",content:"ตัดตามปริมาณ"})[it.stockMode] || "จากสต็อก";
    const calculated = taskMaterialCalculatedRate(t, it);
    if (compact) {
      const rate = calculated ? `${calculated.estimated ? "ประมาณ " : ""}${calculated.text}` : it.rate ? `ระบุ ${it.rate}` : "";
      return `<span class="task-material-brief"><strong title="${esc(name)}">${esc(name)}</strong><span>${esc(amount)}</span>${rate ? `<span class="task-material-brief-rate">${esc(rate)}</span>` : ""}</span>`;
    }
    const autoRate = calculated ? `<span><span class="task-material-label">เฉลี่ยต่อไร่${calculated.estimated ? " (ประมาณ)" : ""}</span> <b>${esc(calculated.text)}</b></span><span class="task-material-label">${calculated.currentArea ? "จากขนาดแปลงปัจจุบัน" : "พื้นที่ที่บันทึก"} ${fmtNum(calculated.areaRai)} ไร่</span>` : "";
    const packageNote = quantity.amount && !sizeFamily(unit) ? `<span class="task-material-label">${esc(fmtNum(qty))} ${esc(unitLabel(unit))} · ขนาดบรรจุ${quantity.currentPackage ? "ปัจจุบัน" : "ที่บันทึก"} ${esc(quantity.input.packageSize)}</span>` : "";
    return `<div class="task-material"><strong class="task-material-name">${esc(name)}</strong><div class="task-material-facts"><span><span class="task-material-label">${qtyLabel}</span> <b>${esc(amount)}</b></span>${autoRate}${packageNote}${it.rate ? `<span><span class="task-material-label">อัตราที่ระบุ</span> <b>${esc(it.rate)}</b></span>` : !calculated ? `<span class="task-material-label">ยังคำนวณต่อไร่ไม่ได้ · ตรวจปริมาณ ขนาดบรรจุ และพื้นที่</span>` : ""}<span class="task-material-label">${stockLabel}</span></div></div>`;
  }).join("")}${compact && items.length > 2 ? `<span class="task-material-more">อีก ${items.length - 2} รายการ · ดูรายละเอียด</span>` : ""}</div>`;
}
function taskRowHtml(t, opts) {
  opts = opts || {};
  const done = taskHasActuals(t);
  const st = taskStatusOf(t);
  const taskLabel=t.title+(opts.showPlot?' · '+(plotById(S,t.plotId)?.name || 'งานส่วนกลาง'):'');
  const meta = [];
  /* แสดงวันที่เสมอ (เป็นไทย พร้อมไอคอนปฏิทิน) — รู้ทันทีว่างานนี้วันไหน */
  if (opts.showDate || opts.alwaysDate) {
    meta.push(`<span class="td-date">${ic("calendar")} ${dateLabel(["done", "failed"].includes(t.status) ? taskDoneDate(t) : t.date)}</span>`);
  }
  /* แสดงที่บันทึกของงาน — งานที่ไม่ผูกแปลงต้องบอกชัดว่าเป็นงานส่วนกลาง */
  if (opts.showPlot) {
    if (t.plotId) {
      const p = plotById(S, t.plotId);
      if (p) meta.push(`<span class="task-plot">${cropEmoji(p.crop)} ${esc(p.name)}</span>`);
    } else {
      meta.push(`<span class="task-farm">${ic("briefcase")} งานส่วนกลาง</span>`);
    }
  }
  if (t.repeat?.active) meta.push(`<span class="task-repeat-tag">${ic("refresh")} ${esc(taskRepeatLabel(t.repeat))}</span>`);
  /* วัสดุที่ใช้: แสดงชื่อ+จำนวน+หน่วย (เช่น "ใช้ ปุ๋ยเคมี 46-0-0 14 ถุง") — รู้ทันทีว่างานนี้ใช้อะไรไปเท่าไร
     (เดิมขึ้นแค่ "จำนวน 14" ไม่รู้ว่า 14 อะไร) */
  if (t.stockId && t.qty && !taskMaterialItems(t).length) {
    const st = stockById(S, t.stockId);
    const unit = t.unit || (st && st.unit) || "";
    const extra = (t.costItems || []).filter(i => i.stockId && i.stockId !== t.stockId).length;
    const qtyTxt = fmtNum(t.qty) + (unit ? " " + unit : "");
    const onlyRecorded = (t.costItems || []).some(i => i.stockId && i.stockMode === "record");
    const useLabel = onlyRecorded ? "ยังไม่ตัด" : hasTaskStockUse(t) ? "ตัดแล้ว" : (t.status === "failed" ? "ยกเลิกจอง" : "จอง");
    meta.push(`<span class="task-use">${useLabel} ${st ? esc(st.name) + " " : ""}${qtyTxt}${extra ? ` <span class="task-use-more">+${extra} รายการ</span>` : ""}</span>`);
  } else if (t.qty && !taskMaterialItems(t).length) {
    /* งานเก็บเกี่ยว (ข้อมูลเก่า): ปริมาณเป็น กก. */
    meta.push(t.type === "harvest" ? `เก็บได้ ${fmtNum(t.qty)} กก.` : "จำนวน " + fmtNum(t.qty));
  }
  if (t.harvestQty) meta.push(`เก็บได้ ${fmtNum(t.harvestQty)} กก.`);
  /* เงิน: รายได้ = เขียว, ต้นทุน = แดง — แยกเห็นชัดว่าเข้า/ออก (ต้นทุนนับจาก costItems หลายรายการด้วย) */
  if (t.revenue) meta.push(`<span class="task-money in">${ic("dollar")} ${done ? "รายได้" : "คาดการณ์รายได้"} ${fmtMoney(t.revenue)} บาท</span>`);
  const itemsCost = (t.costItems && t.costItems.length) ? t.costItems.reduce((a, ci) => a + (ci.totalCost || (Number(ci.qty || 0) * Number(ci.unitCost || 0)) || 0), 0) : 0;
  const costShow = itemsCost > 0 ? itemsCost : Number(t.cost || 0);
  if (costShow > 0) meta.push(`<span class="task-money out">${ic("dollar")} ${done ? "ต้นทุน" : "งบประมาณ"} ${fmtMoney(costShow)} บาท</span>`);
  const photoCount = taskAllPhotos(t).length;
  if (photoCount) meta.push(`<span class="task-photo-pill">${ic("camera")} รูป ${fmtNum(photoCount)}</span>`);
  if (opts.showNote && t.note) meta.push(esc(t.note));
  if (t.type === 'inspect' && t.status === 'done' && t.inspection) meta.push(esc(inspectionAgeLabel(t.inspection)));
  /* งานที่ยังไม่ผูกกับรอบการปลูก (เมื่อส่ง opts.cycleOptions มา — ใช้ในหน้าแปลง) */
  const noCycle = opts.cycleOptions && (!t.cycleId || !opts.cycleOptions.some(c => c.id === t.cycleId));
  if (noCycle) meta.push(`<span class="task-nocycle">ไม่มีรอบ</span>`);
  const assignSel = noCycle ? `
        <select class="task-cycle-assign" onclick="event.stopPropagation()" onchange="App.assignTaskCycle('${t.id}', this.value)" aria-label="ผูกเข้ารอบการปลูก">
          <option value="">ผูกเข้ารอบการปลูก…</option>
          ${opts.cycleOptions.map(c => `<option value="${c.id}">${esc(c.plant)}</option>`).join("")}
        </select>` : "";
  return `
    <div class="task-row task-row-actionable task-row-circles ${done ? "done" : ""} ${st === "failed" ? "failed" : ""}">
      ${taskCompletionCircleHtml({...t,title:taskLabel},{locked:projectById(t.projectId)?.status==='done'})}
      <button class="task-open grow" aria-label="${esc('ดูรายละเอียด: '+taskLabel)}" onclick="${esc('App.viewTask('+JSON.stringify(t.id)+')')}">
        <div class="task-title">${esc(t.title)}</div>
        ${meta.length ? `<div class="muted task-meta">${meta.join(" · ")}</div>` : ""}
        ${taskMaterialsHtml(t, true)}
      </button>
      ${assignSel}
      <div class="task-row-actions">
        ${st !== "done" && st !== "failed" ? `
          <button class="btn btn-sm btn-ghost task-reschedule" onclick="App.rescheduleTask('${t.id}')" title="เลื่อนวัน" aria-label="เลื่อนวัน: ${esc(t.title)}">${ic("calendar")} <span>เลื่อน</span></button>` : `
          ${statusTag(st,t)}
          <button class="btn btn-sm btn-ghost icon-action" onclick="App.editTask('${t.id}')" title="แก้ไขกิจกรรม" aria-label="แก้ไข: ${esc(t.title)}">${ic("pencil")}</button>`}
      </div>
    </div>`;
}
function taskRepeatLabel(rule) {
  if (!rule?.active) return "";
  const n = Number(rule.every) || 1;
  return `ซ้ำทุก ${n} ${rule.unit === "week" ? "สัปดาห์" : rule.unit === "month" ? "เดือน" : "วัน"}`;
}
function cycleDurationLabel(c) {
  if (c.status === "active") return `อายุ ${ageDays(c.startDate)} วัน`;
  return c.endDate ? `ปิด ${dateLabel(c.endDate)} · ${Math.max(0, daysBetween(c.startDate, c.endDate))} วัน` : "ปิดรอบแล้ว";
}

App.rescheduleTask = function (id) {
  const task = S.tasks.find(t => t.id === id);
  if (!task || task.status === "done" || task.status === "failed") return;
  openModal(`<button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>เลื่อนวันทำงาน</h3><p class="modal-sub">${esc(task.title)}</p>
    <form onsubmit="return App.saveTaskDate(event, '${id}')">
      <div class="field"><label for="rescheduleDate">วันที่ใหม่</label><input id="rescheduleDate" type="date" required value="${task.date < todayISO() ? todayISO() : task.date}"></div>
      <p class="hint">กำหนดเดิม: ${esc(task.date || 'ยังไม่กำหนดวัน')} · เก็บไว้ในประวัติการปรับแผน</p>
      <div class="field"><label for="rescheduleReason">เหตุผลและผลกระทบ</label><textarea id="rescheduleReason" rows="3" required placeholder="เช่น ฝนตก เลื่อนเก็บข้อมูล 1 วัน"></textarea></div>
      <div class="modal-actions"><button type="button" class="btn btn-ghost" onclick="App.closeModal()">ยกเลิก</button><button class="btn btn-primary" type="submit">บันทึกวันที่</button></div>
    </form>`);
};
App.saveTaskDate = function (event, id) {
  event.preventDefault();
  const task = S.tasks.find(t => t.id === id);
  const date = document.getElementById("rescheduleDate").value;
  const reason=document.getElementById('rescheduleReason')?.value.trim();
  if (!task || !trialValidDate(date) || !reason || task.status === "done" || task.status === "failed") return false;
  const result=projectTransaction(()=>{
  const event={id:uid(),taskId:id,type:'reschedule',oldDate:task.date || '',newDate:date,reason,at:Date.now(),by:projectActor()};
  task.scheduleHistory=[...(task.scheduleHistory || []),event];
  const project=projectById(task.projectId);
  if(project){project.events=project.events || [];project.events.push(event);}
  task.date = date;
  task.manualDate = true;
  task.updatedAt = Date.now();
  delete S.notifDismissed[id];
  });
  if(!result.ok)return false;
  closeModal();
  rerender();
  toast("เลื่อนวันทำงานแล้ว");
  return false;
};

/* ปฏิทินงาน — ใช้ร่วมกันทั้งหน้าแรกและหน้าปฏิทิน */
function calendarCellsHtml(compact) {
  const { y, m, sel } = cal;
  const firstDow = new Date(y, m, 1).getDay();
  const dim = new Date(y, m + 1, 0).getDate();
  const today = todayISO();
  let cells = "";
  for (let i = 0; i < 42; i++) {
    const dayNum = i - firstDow + 1;
    const inMonth = dayNum >= 1 && dayNum <= dim;
    const dateStr = inMonth ? `${y}-${String(m + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}` : null;
    const dayTasks = dateStr ? tasksOn(S, dateStr).filter(t => compact || plannerMatches(t)) : [];
    const ds = dayTasks.length ? dayStatus({tasks:dayTasks}, dateStr) : null;
    /* จุดบอกสถานะ: เสร็จ=เขียว แผน=เหลือง เลยกำหนด=แดง ไม่สำเร็จ=เทา */
    const dotCls = ds === "done" ? "dot-green" : ds === "failed" ? "dot-gray" : ds === "overdue" ? "dot-red" : ds ? "dot-amber" : "";
    const dots = ds ? `<span class="dots"><i class="${dotCls}"></i></span>` : "";
    /* ชื่อเสียงานในช่องวัน: ปฏิทินใหญ่แสดง 2 รายการ (เห็นงานได้เลย) / ปฏิทินกะทัดรัดหน้าแรกแสดงแค่จุด */
    const maxTips = compact ? 0 : 2;
    const tips = dayTasks.slice(0, maxTips).map(t => {
      const st = taskStatusOf(t);
      return `<span class="cal-tip t-${st}">${esc(t.title)}</span>`;
    }).join("");
    const more = (!compact && dayTasks.length > maxTips) ? `<span class="cal-more">+${dayTasks.length - maxTips}</span>` : "";
    const cls = [
      inMonth ? "" : "other",
      dateStr === today ? "today" : "",
      dateStr === sel ? "selected" : ""
    ].join(" ");
    cells += inMonth ? `<button class="cal-day ${cls}" aria-label="${dateLabel(dateStr)}${dayTasks.length ? ' · ' + dayTasks.length + ' งาน' : ''}" aria-pressed="${dateStr === sel}" ${dateStr === today ? 'aria-current="date"' : ''} onclick="App.pickDay('${dateStr}')">${dayNum}${dots}${tips}${more}</button>` : '<span class="cal-day other" aria-hidden="true"></span>';
  }
  return cells;
}
function calCardHtml(compact) {
  const { y, m } = cal;
  const overdueCount = S.tasks.filter(t => (compact || plannerMatches(t)) && taskStatusOf(t) === "overdue").length;
  return `
    <div class="card cal-card${compact ? " cal-sm" : ""}">
      <div class="cal-head">
        <button class="cal-nav" aria-label="เดือนก่อนหน้า" title="เดือนก่อนหน้า" onclick="App.calMove(-1)">‹</button>
        <div class="cal-title">${THAI_MONTHS[m]} ${y + 543}</div>
        <button class="cal-nav" aria-label="เดือนถัดไป" title="เดือนถัดไป" onclick="App.calMove(1)">›</button>
      </div>
      <div class="cal-grid">
        ${THAI_DAYS.map(d => `<div class="cal-dow">${d}</div>`).join("")}
        ${calendarCellsHtml(compact)}
      </div>
      <div class="legend">
        <span><i class="dot-green"></i> เสร็จ</span>
        <span><i class="dot-amber"></i> แผน</span>
        <span><i class="dot-red"></i> เลยกำหนด</span>
        ${overdueCount ? `<span class="bold" style="color:var(--red)">${ic("alert")} ${overdueCount} งานเลยกำหนด</span>` : ""}
        <button class="cal-today" onclick="App.calToday()">${ic("calendar")} วันนี้</button>
      </div>
    </div>`;
}

/* ---------------- router & nav ---------------- */
const NAV_ALL = [
  { key: "home", label: "หน้าแรก", ico: "home" },
  { key: "farm", label: "ฟาร์ม", ico: "briefcase" },
  { key: "plots", label: "แปลง", ico: "map" },
  { key: "stock", label: "สต็อก", ico: "box" },
  { key: "planner", label: "กิจกรรม", ico: "calendar" },
  { key: "more", label: "เพิ่มเติม", ico: "menu" },
];
function visibleNav() {
  return NAV_ALL;
}

/* ใช้กัน animation กระพริบซ้ำ — animation จะเล่นเฉพาะตอนเปลี่ยนหน้า
   (กด nav) แต่จะถูกปิดตอน re-render ในหน้าเดิม เช่น กดวันที่/เปลี่ยนเดือน */
let lastView = null;
function render() {
  /* โหมดแชร์: เปิดลิงก์ ?share=... — แสดงแปลงแบบดูอย่างเดียว (ไม่ต้องล็อกอิน) */
  if (typeof Auth !== "undefined" && Auth.shareMode) { App.renderShareView(); return; }
  /* Direct-open: หน้าแดชบอร์ดและข้อมูล local แสดงได้โดยไม่ต้องมีเซสชันคลาวด์ */
  const fd = document.getElementById("fabDock");
  /* รองรับทางลัด/หน้าที่เคยบันทึกไว้ก่อนย้ายวิเคราะห์เข้าเมนูฟาร์ม */
  if (route.view === "analytics") {
    route.analyticsTab = route.tab === "shop" ? "shop" : "farm";
    route.view = "farm";
    route.tab = "analytics";
  }
  // keep route valid for the current nav (sub-views group under their parent nav item)
  const keys = visibleNav().map(n => n.key);
  const VIEW_GROUP = {
    team: "more",
    sales: "stock",
    analytics: "farm",
    equipment: "more",
    iot: "more",
    settings: "more",
    prices: "more",
    weather: route.weatherFrom === "more" ? "more" : "plots",
    ledgerPreview: "farm",
    batchWork: "planner",
    projects: "more",
    projectDetail: "more",
    projectDataRepair: "more",
    projectDraft: "more",
    plotDetail: "plots",
    cycleDetail: "plots"
  };
  const navKey = VIEW_GROUP[route.view] || route.view;
  if (fd) {
    const inTrialWorkspace = route.view === "plots" && route.tab === "trials";
    const fabActions = navKey === "stock" ? ["stock", "sale"]
      : navKey === "planner" ? ["task"]
      : navKey === "plots" ? ["task", "plot"]
      : navKey === "home" ? ["task", "plot"]
      : [];
    fd.style.display = navKey === "more" || navKey === "farm" || inTrialWorkspace ? "none" : "";
    fd.querySelectorAll(".fab-item").forEach(button => {
      button.hidden = !fabActions.includes(button.dataset.action);
    });
    fd.classList.remove("open");
    document.getElementById("fabBtn")?.setAttribute("aria-expanded", "false");
  }
  if (!keys.includes(navKey)) {
    route.view = keys.includes("home") ? "home" : keys[0];
  }
  document.body.classList.toggle("view-iot-digital-twin", route.view === "iot");
  document.body.classList.toggle(
    "view-iot-farm-map",
    route.view === "iot" && typeof FarmMapDashboard !== "undefined" && FarmMapDashboard.isMapSurface()
  );

  // bottom nav
  const nav = document.getElementById("bottomNav");
  nav.innerHTML = visibleNav().map(n =>
    `<button class="nav-item ${navKey === n.key ? "active" : ""}" ${navKey === n.key ? 'aria-current="page"' : ""} onclick="App.nav('${n.key}')">
       <span class="nav-ico">${ic(n.ico)}</span><span>${n.label}</span>
     </button>`
  ).join("");

  // view
  const v = document.getElementById("view");
  const views = {
    team: typeof renderConceptTeam === 'function' ? renderConceptTeam : renderMore,
    sales: typeof renderConceptSales === 'function' ? renderConceptSales : renderStock,
    home: renderHome, plots: renderPlots, stock: renderStock,
    planner: renderPlanner, batchWork: () => typeof renderBatchWork === 'function' ? renderBatchWork() : '', analytics: renderAnalytics, more: renderMore,
    projects: renderProjects, projectDetail: renderProjects, projectDraft: renderProjects,
    projectDataRepair: () => typeof renderProjectDataRepair === 'function' ? renderProjectDataRepair() : '',
    farm: renderFarmOverview, equipment: renderEquipment, iot: renderIoT, settings: renderSettings,
    plotDetail: renderPlotDetail, cycleDetail: renderCycleDetail,
    prices: renderPrices, weather: renderWeather,
    ledgerPreview: () => LedgerPreview.render(S)
  };
  const viewChanged = lastView !== route.view;
  lastView = route.view;
  saveRoute();
  /* ปิดแอนิเมชันตอน re-render ในหน้าเดิม (กันกระพริบ) */
  v.classList.toggle("no-anim", !viewChanged);
  v.innerHTML = Auth.syncStatusHtml() + (views[route.view] || renderHome)();
  v.dataset.view = route.view;
  if (route.view === 'ledgerPreview') LedgerPreview.apply();
  // Only show the team-review prompt when there is actually something waiting.
  if (route.view === "home" && typeof Team !== "undefined" && typeof Team.renderHomeInbox === "function") Team.renderHomeInbox();
  v.querySelectorAll('.tabs button, .quick-filter, .planner-filter, .chip').forEach(btn => {
    btn.setAttribute('aria-pressed', String(btn.classList.contains('active')));
  });
  /* หลังวาดหน้า — ดึงสภาพอากาศของแปลง (หน้าแปลง + หน้าสภาพอากาศ) */
  if (route.view === "weather" || route.view === "plotDetail") renderPlotWeather();
  /* หน้าระบบน้ำ Phase 1: อ่าน telemetry จริงเท่านั้น; ไม่มีคำสั่งเอาต์พุต */
  if (route.view === "iot") {
    if (typeof SensorTelemetry !== "undefined") {
      SensorTelemetry.mountChart();
      SensorTelemetry.refresh(false);
    }
    if (!SENSOR_PHASE1_READ_ONLY && typeof App.waterPullStatus === "function") App.waterPullStatus();
  }
  /* หน้าราคาตลาด: ฝังวิดเจ็ตราคารายวัน */
  if (route.view === "prices" && typeof App.mountRakaWidget === "function") App.mountRakaWidget();
  if (route.view === "settings") wireSettingsAccordion();
  /* หน้าราคาตลาด: reset _priceLoading เมื่อเปลี่ยนออกจากหน้า prices เพื่อให้โหลดใหม่ได้ครั้งถัดไป */
  /* เลื่อนกลับหัวหน้าเฉพาะตอนเปลี่ยนหน้า (เช่น กดเมนู) — ถ้าแค่ re-render ในหน้าเดิม (กดวันปฏิทิน/กรอง/ติ๊กงาน)
     ต้องไม่กระโดดขึ้นบน กันบัคหน้าเด้ง */
  if (viewChanged) {
    v.scrollTop = 0;
    window.scrollTo(0, 0);
  }

  // แบรนด์ที่ผู้ดูแลแก้ (หัวเว็บ + title แท็บ)
  const bn = document.getElementById("brandNameTxt");
  if (bn) bn.textContent = T("brandName");
  const bs = document.getElementById("brandSubTxt");
  if (bs) bs.textContent = T("brandSub");
  document.title = T("brandName") + " — ระบบจัดการฟาร์มอัจฉริยะ";

  // ปุ่ม ✏️ แก้ไข (ผู้ดูแล) ที่หัวเว็บ — แสดงเฉพาะตอนปลดล็อก
  const eb = document.getElementById("editBtn");
  if (eb) eb.style.display = adminUnlocked() ? "" : "none";

  drawCharts();

  attachPens();

  updateNotifBadge();
  maybeWarnStorage();
  window.PlotTabs?.mount(v);
  window.AppMotion?.mount(v, [route.view,route.plotId,route.cycleId,route.projectId,route.tab].join(':'));
}

App.nav = function (key) {
  if (key === "iot" && typeof FarmMapDashboard !== "undefined") FarmMapDashboard.reset();
  if (key !== 'ledgerPreview' && new URLSearchParams(location.search).has('ledgerPreview')) {
    const url = new URL(location.href);
    url.searchParams.delete('ledgerPreview');
    history.replaceState(null, '', url);
  }
  if (key === "analytics") {
    route.view = "farm";
    route.tab = "analytics";
  } else {
    route.view = key;
    if (key === "farm") route.tab = "overview";
  }
  if (key !== "weather") route.weatherFrom = "";
  render();
  /* ปิดแผงแจ้งเตือนเมื่อเปลี่ยนหน้า */
  const np = document.getElementById("notifPanel");
  if (np) np.hidden = true;
};
App.backToMore = function () {
  route.view = "more";
  route.weatherFrom = "";
  render();
};
function moreBackHeader(title, sub, actionHtml, tkey) {
  return `
    <div class="subpage-head">
      <button class="subpage-back" onclick="App.backToMore()" aria-label="กลับไปเมนูเพิ่มเติม">${ic("chevron")} <span>กลับ</span></button>
      <div class="subpage-title">
        <b ${tkey ? `data-tkey="${esc(tkey)}"` : ""}>${esc(title)}</b>
        ${sub ? `<span>${esc(sub)}</span>` : ""}
      </div>
      ${actionHtml ? `<div class="subpage-action">${actionHtml}</div>` : ""}
    </div>`;
}
App.farmMapSelect = function (id) {
  if (typeof FarmMapDashboard === "undefined") return;
  FarmMapDashboard.select(id);
  render();
};
App.farmMapBack = function () {
  if (typeof FarmMapDashboard === "undefined") return;
  FarmMapDashboard.reset();
  render();
};
App.farmMapKey = function (event, id) {
  if (!event || (event.key !== "Enter" && event.key !== " ")) return;
  event.preventDefault();
  App.farmMapSelect(id);
};
/* re-render แบบไม่กระโดดกลับหัวหน้า (ใช้กับปุ่มในหน้า เช่น ติ๊กงาน / กดวันที่ปฏิทิน) */
function rerender() {
  const sy = window.scrollY;
  render();
  requestAnimationFrame(() => window.scrollTo(0, sy));
}
/* เตือนเมื่อพื้นที่เก็บข้อมูลใกล้เต็ม (โชว์ครั้งเดียวต่อเซสชัน) */
let warnedStorageFull = false;
function maybeWarnStorage() {
  if (warnedStorageFull) return;
  const { pct } = storageHealthInfo();
  if (pct >= 80) {
    warnedStorageFull = true;
    setTimeout(function () {
      try { toast("⚠️ พื้นที่เก็บข้อมูลใกล้เต็ม (" + pct + "%) — ไปที่ ตั้งค่า เพื่อสำรอง/จัดการพื้นที่"); } catch (e) {}
    }, 1200);
  }
}
function wireSettingsAccordion() {
  const groups = Array.from(document.querySelectorAll("details.settings-group"));
  groups.forEach(g => {
    if (g.dataset.wired) return;
    g.dataset.wired = "1";
    g.addEventListener("toggle", () => {
      if (!g.open) return;
      groups.forEach(other => { if (other !== g) other.open = false; });
    });
  });
}

/* ---------------- Dashboard ---------------- */
/* ลำดับ section หน้าแรก — งานวันนี้ล็อกไว้ด้านบน ส่วนที่เหลือผู้ดูแลเลื่อนได้ที่หน้าตั้งค่า */
function homeOrder() {
  const o = S.homeOrder && S.homeOrder.length === 4 ? S.homeOrder : ["cal", "tasks", "profit", "activity"];
  return o.filter(k => ["cal", "tasks", "profit", "activity"].includes(k));
}
/* สร้าง grid-template-areas สำหรับจอคอมตามลำดับที่ผู้ใช้เลือก
   slot 0 = คอลัมน์ซ้ายยาว 2 แถว, 1 = ขวาบน, 2 = ขวาล่าง, 3 = เต็มความกว้างล่าง
   ใช้ single quote ('...') เพื่อไม่ให้ชนกับเครื่องหมาย " ใน attribute style= */
function hasRecordedFinance(tasks) {
  return tasks.some(t => taskHasActuals(t) && (['expense', 'harvest'].includes(t.type) || t.costItems?.length || Number(t.cost) || Number(t.revenue)));
}
function renderHome() {
  const ytd = ytdFinance(S);
  const curBE = Number(todayISO().slice(0, 4)) + 543; // ปี พ.ศ. ปัจจุบัน (แสดงกำไรของปีนี้)
  const area = activeAreaRai(S);
  const cycles = activeCycles(S);
  const today = todayISO();
  const tomorrow = addDaysISO(today, 1);
  const tToday = S.tasks.filter(t => (["done", "failed"].includes(t.status) ? taskDoneDate(t) : t.date) === today)
    .sort((a, b) => Number(["done", "failed"].includes(a.status)) - Number(["done", "failed"].includes(b.status)));
  const tTomorrow = tasksOn(S, tomorrow).filter(t => !["done", "failed"].includes(t.status));
  const soon = [...S.tasks]
    .filter(t => taskStatusOf(t) === "planned" && t.date > tomorrow)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3);
  const doneToday = tToday.filter(t => t.status === "done").length;
  const overdue = S.tasks.filter(t => taskStatusOf(t) === "overdue").sort((a, b) => a.date.localeCompare(b.date));
  const plannedToday = tToday.filter(t => !["done", "failed"].includes(t.status));
  const pendingTasks = S.tasks.filter(t => !["done", "failed"].includes(t.status));
  /* กิจกรรมล่าสุด: โชว์ประวัติงานที่ปิดงานแล้ว/ไม่สำเร็จ เพื่อไม่ซ้ำกับงานถัดไป */
  const tsOf = t => t.updatedAt || t.createdAt || new Date(t.date + "T12:00:00").getTime() || 0;
  const recent = [...S.tasks]
    .filter(t => t.status === "done" || t.status === "failed")
    .sort((a, b) => tsOf(b) - tsOf(a))
    .slice(0, 4);
  const kpiProfit = ytd.net >= 0;
  const kpiClass = kpiProfit ? "pos" : "neg";
  /* กำไรตามแปลง: ใช้ปีปัจจุบัน (สอดคล้องกับ KPI กำไรสุทธิ) — ไม่ใช้ทุกปีปนกัน */
  const curYr = todayISO().slice(0, 4);
  const plotProfits = S.plots.filter(p => p.status === "active").map(p => ({
    p,
    hasFinance: hasRecordedFinance(S.tasks.filter(t => t.plotId === p.id && taskRecordDate(t).startsWith(curYr))),
    fin: taskFinance(S, t => t.plotId === p.id && taskRecordDate(t).startsWith(curYr))
  }));
  /* รายได้ขายยา/สินค้า — แยกจากกำไร/ขาดทุนของแปลง ไม่ปนกัน (โชว์แค่ตัวเลขสรุป ไม่ขึ้นรายการใบเสร็จให้ยาว) */
  const salesBox = (S.sales || []).length ? (() => {
    const day = salesToday(S), mo = salesMonth(S), yr = salesRevenue(S), cnt = salesYearCount(S);
    return `
    <button class="home-shop-strip" onclick="App.goShopAnalytics()">
      <span class="home-shop-ico">${ic("briefcase")}</span>
      <span class="grow">
        <b>รายได้ขายสินค้า</b>
        <small>วันนี้ ${fmtMoney(day)} · เดือนนี้ ${fmtMoney(mo)} บาท</small>
      </span>
      <span class="home-shop-total">${fmtMoney(yr)} <small>บาท · ${cnt} ใบ</small></span>
    </button>`;
  })() : "";

  const setupSteps = [
    { done: (S.plots || []).length > 0, label: "เพิ่มแปลง", action: "App.modalPlot()" },
    { done: (S.cycles || []).length > 0, label: "เริ่มรอบปลูก", action: "App.modalCycle()" },
    { done: S.tasks.some(t => ["done", "failed"].includes(t.status)), label: "บันทึกงานแรก", action: `App.modalTask('${today}', {status:'done'})` },
  ];
  const welcome = setupSteps.some(x => !x.done) ? `
    <div class="welcome-strip setup-strip">
      <div class="setup-head">
        <span class="plot-emoji sm">${ic("compass")}</span>
        <div class="grow">
          <div class="bold">เริ่มต้นใช้งาน</div>
          <div class="muted">พร้อมแล้ว ${setupSteps.filter(step => step.done).length} / 3 ขั้นตอน</div>
        </div>
        <button class="btn btn-primary btn-sm" onclick="App.startTour()">${ic("compass")} แนะนำ</button>
      </div>
      <div class="setup-steps">
        ${setupSteps.map((step, i) => `
          <button class="setup-step ${step.done ? "done" : ""}" ${!step.done && setupSteps.slice(0, i).some(previous => !previous.done) ? 'disabled' : ''} onclick="${step.action}">
            <span>${step.done ? ic("check") : i + 1}</span>
            <b>${step.label}</b>
          </button>`).join("")}
      </div>
    </div>` : "";

  const nextRecommendedTask = !welcome && cycles.length && !pendingTasks.length ? (() => {
    const cycle = cycles[0];
    const plot = plotById(S, cycle.plotId);
    return `
      <section class="home-next-step" aria-label="งานถัดไปที่แนะนำ">
        <div><span class="home-next-eyebrow">ฟาร์มพร้อมเริ่มติดตาม</span><b>วางแผนงานแรกของ${plot ? ` ${esc(plot.name)}` : "รอบนี้"}</b><small>ตั้งงานรดน้ำหรือตรวจแปลง เพื่อให้ระบบช่วยเตือนวันทำงาน</small></div>
        <button class="btn btn-outline btn-sm" onclick="App.modalTask('${today}', {plotId:'${cycle.plotId}', cycleId:'${cycle.id}'})">${ic("calendar")} วางแผนงาน</button>
      </section>`;
  })() : "";

  if (!S.plots.length) return `<div class="home-heading"><h1 class="hero-greet">จัดการฟาร์ม</h1><div class="hero-sub">ยังไม่มีแปลง</div></div>${welcome}`;

  const todayPanel = `
    <section class="sec-cal">
      <div class="row row-between section-title" data-tkey="titleCal">
        <span>${T("titleCal")}</span>
        <button class="btn btn-ghost btn-sm" onclick="App.nav('planner')">${ic("calendar")} ปฏิทินเต็ม</button>
      </div>
      <div class="card today-card ${overdue.length ? "has-overdue" : ""}">
        <div class="today-head">
          <div>
            <div class="today-date">${thaiDateStr(new Date(today + "T12:00:00"))}</div>
            <div class="muted">${overdue.length ? `มีงานเลยกำหนด ${overdue.length} งาน` : "ตารางงานประจำวัน"}</div>
          </div>
        </div>
        <div class="today-stats">
          <div><b>${tToday.length}</b><span>งานวันนี้</span></div>
          <div><b>${doneToday}</b><span>เสร็จแล้ว</span></div>
          <button class="today-overdue" onclick="App.openPlannerFilter('overdue')"><b>${overdue.length}</b><span>เลยกำหนด</span></button>
        </div>
        ${overdue.length ? `<div class="task-group overdue-priority"><h3>งานเลยกำหนด</h3>${overdue.slice(0, 3).map(t => taskRowHtml(t, { showDate: true, showPlot: true })).join("")}${overdue.length > 3 ? `<button class="btn btn-ghost btn-block" onclick="App.openPlannerFilter('overdue')">ดูงานค้างทั้งหมด ${overdue.length} งาน</button>` : ""}</div>` : ""}
        ${tToday.length === 0 && !overdue.length ? `
          <div class="empty compact-empty">
            <div class="e-ico">${ic("check")}</div>
            <div class="e-title">วันนี้ยังไม่มีงาน</div>
            <div class="muted">พร้อมวางแผนงานถัดไป</div>
          </div>` : ""}
        ${tToday.slice(0, 4).map(t => taskRowHtml(t, { showPlot: true })).join("")}
        ${tToday.length > 4 ? `<button class="btn btn-ghost btn-block mt-8" onclick="App.nav('planner')">ดูอีก ${tToday.length - 4} งานในปฏิทิน</button>` : ""}
      </div>
    </section>`;
  const nextTasksCount = tTomorrow.length + soon.length;
  const priorityTaskMode = overdue.length ? "overdue" : (plannedToday.length ? "today" : "");
  const homeActions = priorityTaskMode ? `
    <button class="btn btn-primary" onclick="App.openPlannerFilter('${priorityTaskMode}')">${ic("check")} อัปเดตงานที่วางไว้</button>
    <button class="btn btn-outline" onclick="App.modalTask('${today}')">${ic("plus")} เพิ่มกิจกรรมใหม่</button>` : `
    <button class="btn btn-primary" onclick="App.modalTask('${today}', {status:'done'})">${ic("check")} บันทึกงานที่ทำแล้ว</button>
    <button class="btn btn-outline" onclick="App.modalTask('${today}')">${ic("calendar")} วางแผนงาน</button>`;

  return `
    <div class="home-heading">
      <div class="hero-row">
        <div>
          <div class="hero-greet" data-tkey="heroGreet">${T("heroGreet")}</div>
          <div class="hero-sub">${thaiDateStr(new Date())}</div>
        </div>
        <span class="badge ${overdue.length ? "badge-red" : "badge-green"}">${overdue.length ? `ค้าง ${overdue.length} งาน` : tToday.length ? `${doneToday}/${tToday.length} งานวันนี้เสร็จแล้ว` : 'วันนี้ยังไม่มีงาน'}</span>
      </div>
      <div class="home-actions">${homeActions}</div>
    </div>

    <button class="home-water-entry" onclick="App.nav('iot')" aria-label="เปิดหน้าการจัดการน้ำ">
      <span class="home-water-entry-icon">${ic("droplet")}</span>
      <span class="home-water-entry-copy">
        <strong>การจัดการน้ำ</strong>
        <small>ดูระดับน้ำ สัญญาณเซนเซอร์ และประวัติข้อมูล</small>
      </span>
      <span class="home-water-entry-status"><b>LIVE</b><i aria-hidden="true">›</i></span>
    </button>

    ${welcome}
    ${nextRecommendedTask}
    ${todayPanel}
    <div id="teamHomeInbox" class="team-home-slot" aria-live="polite"></div>

    <div class="home-summary-head" data-tkey="titleKpi">${T("titleKpi")}</div>
    <div class="home-summary-strip" id="kpiRow">
      <button class="home-summary-item ${kpiClass}" onclick="App.nav('analytics')">
        <span>${ic("chart")}</span><b>${hasRecordedFinance(S.tasks.filter(t => taskRecordDate(t).startsWith(curYr))) ? `${fmtMoney(ytd.net)} <em class="home-money-unit">บาท</em>` : 'ยังไม่มีรายการ'}</b><small>ส่วนต่างรายรับ-ต้นทุนที่บันทึก พ.ศ. ${curBE}</small>
      </button>
      <button class="home-summary-item" onclick="App.nav('plots')">
        <span>${ic("pin")}</span><b>${fmtNum(area)} ไร่</b><small>${S.plots.filter(p => p.status === "active").length} แปลงที่ใช้งาน</small>
      </button>
      <button class="home-summary-item" onclick="App.goCycles()">
        <span>${ic("leaf")}</span><b>${cycles.length}</b><small>รอบปลูก</small>
      </button>
    </div>

    ${salesBox}

    <div class="home-flow" style="--flow-areas:'tasks profit' 'tasks activity'">
      ${homeOrder().filter(k => k !== "cal").map(k => {
        if (k === "tasks") return `
      <section class="sec-tasks">
        <div class="row row-between section-title" data-tkey="titleTasks">
          <span>งานถัดไป ${nextTasksCount ? `<span class="badge badge-amber">${nextTasksCount} รายการ</span>` : ""}</span>
        </div>
        <div class="card">
          ${nextTasksCount === 0 ? `
            <div class="empty">
              <div class="e-ico">${ic("check")}</div>
              <div class="e-title">ไม่มีงานที่ต้องทำเร็วๆ นี้</div>
              <div class="muted">งานวันนี้แสดงอยู่ด้านบนแล้ว เพิ่มงานใหม่ได้ทันที</div>
            </div>` : ""}
          ${tTomorrow.length ? `<div class="task-group"><h3>พรุ่งนี้</h3>${tTomorrow.map(t => taskRowHtml(t, { showDate: t.date !== tomorrow, showPlot: true })).join("")}</div>` : ""}
          ${soon.length ? `<div class="task-group"><h3>กำหนดถัดไป</h3>${soon.map(t => taskRowHtml(t, { showDate: true, showPlot: true })).join("")}</div>` : ""}
        </div>
      </section>`;
        if (k === "profit") return `
      <section class="sec-profit">
        <div class="section-title" data-tkey="titleProfit">${T("titleProfit")}</div>
        <div class="card" style="padding:6px 14px">
          ${plotProfits.length === 0 ? `<div class="muted" style="text-align:center;padding:8px">ยังไม่มีแปลง Active</div>` : ""}
          ${plotProfits.map(({ p, fin, hasFinance }) => `
            <button class="row plot-profit" onclick="App.openPlot('${p.id}')">
              <span class="plot-emoji sm">${cropEmoji(p.crop)}</span>
              <div class="grow" style="text-align:left">
                <div class="bold" style="font-size:.88rem">${esc(p.name)}</div>
                <div class="muted" style="font-size:.68rem">${hasFinance ? `รายได้ ${fmtMoney(fin.revenue)} บาท · ต้นทุน ${fmtMoney(fin.cost)} บาท${p.sizeRai > 0 ? ` · <b>${fmtMoney(Math.round(fin.cost / p.sizeRai))} บ./ไร่</b>` : ""}` : 'ยังไม่มีรายการรายรับ/ต้นทุนในปีนี้'}</div>
              </div>
              <div class="bold ${hasFinance ? (fin.net >= 0 ? "price-trend-up" : "price-trend-down") : 'muted'}" style="font-size:.95rem">${hasFinance ? `${fmtMoney(fin.net)} บาท` : '—'}</div>
            </button>`).join("")}
        </div>
      </section>`;
        if (k === "activity") return `
      <section class="sec-activity">
        <div class="row row-between section-title" data-tkey="titleActivity">
          <span>${T("titleActivity")}</span>
          <button class="btn btn-sm btn-ghost" onclick="App.nav('planner')">${ic("calendar")} ดูเพิ่มเติม</button>
        </div>
        <div class="card">
          ${recent.length === 0 ? `<div class="empty compact-empty"><div class="e-ico">${ic("check")}</div><div class="e-title">ยังไม่มีประวัติงานที่ทำเสร็จ</div><div class="muted">งานที่ยังต้องทำดูที่งานถัดไปด้านบน</div></div>` : ""}
          ${recent.map(t => taskRowHtml(t, { showDate: true, showPlot: true })).join("")}
        </div>
      </section>`;
        return "";
      }).join("")}
    </div>

    <div class="section-title" data-tkey="titleCycles">${T("titleCycles")}</div>
    <div class="card">
      ${cycles.length === 0 ? `<div class="empty"><div class="e-ico">${ic("leaf")}</div><div class="e-title">ยังไม่มีรอบปลูก</div><div class="muted">กดเริ่มปลูกที่หน้าแปลง</div></div>` : ""}
      ${cycles.map(c => {
        const p = plotById(S, c.plotId);
        const fin = cycleFinance(S, c.id);
        const hasFinance = hasRecordedFinance(S.tasks.filter(t => t.cycleId === c.id));
        return `
        <div class="row-line" onclick="App.openCycle('${c.id}')" role="button" tabindex="0" style="cursor:pointer" title="กดดูงาน/กิจกรรมของรอบนี้">
          <span class="plot-emoji sm">${cropEmoji(c.plant)}</span>
          <div class="grow">
            <div class="bold" style="font-size:.88rem">${esc(c.plant)}</div>
            <div class="muted">${p ? esc(p.name) : "—"} · อายุ ${ageDays(c.startDate)} วัน</div>
          </div>
          <div style="text-align:right">
            <div class="bold ${hasFinance ? (fin.net >= 0 ? "price-trend-up" : "price-trend-down") : 'muted'}" style="font-size:.82rem">${hasFinance ? `${fmtMoney(fin.net)} บาท` : '—'}</div>
            <div class="muted" style="font-size:.66rem">${hasFinance ? 'ส่วนต่างปัจจุบัน' : 'ยังไม่มีรายรับ/ต้นทุน'}</div>
          </div>
          <span class="muted" style="font-size:1.05rem;margin-left:8px">›</span>
        </div>`;
      }).join("")}
      <button class="btn btn-ghost btn-block mt-12" onclick="App.goCycles()">${ic("plus")} เริ่มปลูกพืชใหม่</button>
    </div>`;
}

/* ---------------- Plots & cycles ---------------- */
function renderPlots() {
  const plotRowsAll = S.plots.map(p => {
    const activeCycles = S.cycles.filter(x => x.plotId === p.id && x.status === 'active').sort((a,b) => b.startDate.localeCompare(a.startDate));
    const activeCycle = activeCycles[0];
    const status = p.status !== "active" ? "inactive" : (activeCycle ? "growing" : "idle");
    const searchText = [p.name, p.crop, ...activeCycles.map(c => c.plant), p.lat, p.lng].filter(Boolean).join(" ").toLowerCase();
    return { p, activeCycle, activeCycles, status, searchText };
  });
  const plotQ = plotFilter.q.trim().toLowerCase();
  const plotRows = plotRowsAll.filter(row => {
    if (plotFilter.status !== "all" && row.status !== plotFilter.status) return false;
    if (plotQ && !row.searchText.includes(plotQ)) return false;
    return true;
  });
  const counts = {
    all: plotRowsAll.length,
    growing: plotRowsAll.filter(x => x.status === "growing").length,
    idle: plotRowsAll.filter(x => x.status === "idle").length,
    inactive: plotRowsAll.filter(x => x.status === "inactive").length
  };
  const activeCount = plotRowsAll.filter(x => x.p.status === "active").length;
  const plotFilterActive = plotFilter.status !== "all" || !!plotQ;
  const cycles = [...S.cycles].sort((a, b) => b.startDate.localeCompare(a.startDate));

  const plotsTab = `
    <div class="row row-between">
      <div class="bold" style="font-size:1.02rem" data-tkey="plotsTitle">${T("plotsTitle")} ${activeCount}/${S.plots.length}</div>
      <div class="row plots-heading-actions">
        ${counts.idle ? `<button class="btn btn-outline btn-sm" onclick="App.modalCycle()">${ic("leaf")} เริ่มปลูก</button>` : ""}
        <button class="btn btn-primary btn-sm" onclick="App.modalPlot()">＋ แปลงใหม่</button>
      </div>
    </div>
    <div class="plot-filter-panel">
      <div class="stock-search plot-search">
        ${ic("search")}
        <input id="plotSearchInput" type="search" enterkeyhint="search" aria-label="ค้นหาแปลง" value="${esc(plotFilter.q)}" placeholder="ค้นหาชื่อแปลง พืช หรือพิกัด..." oninput="App.plotFilterQ(this.value)">
        <button type="button" class="stock-search-clear" aria-label="ล้างคำค้นแปลง" onclick="App.plotFilterQ('')" style="${plotFilter.q ? "" : "display:none"}">${ic('x')}</button>
      </div>
      <div class="quick-filter-row" aria-label="กรองแปลง">
        <button class="quick-filter ${plotFilter.status === "all" ? "active" : ""}" onclick="App.plotFilterStatus('all')">ทั้งหมด <span>${counts.all}</span></button>
        <button class="quick-filter ${plotFilter.status === "growing" ? "active" : ""}" onclick="App.plotFilterStatus('growing')">กำลังปลูก <span>${counts.growing}</span></button>
        <button class="quick-filter ${plotFilter.status === "idle" ? "active" : ""}" onclick="App.plotFilterStatus('idle')">พักแปลง <span>${counts.idle}</span></button>
        <button class="quick-filter ${plotFilter.status === "inactive" ? "active" : ""}" onclick="App.plotFilterStatus('inactive')">ปิดใช้ <span>${counts.inactive}</span></button>
      </div>
      <div class="stock-filter-status ${plotFilterActive ? "" : "is-clear"}">
        <span>${plotFilterActive ? `แสดง ${fmtNum(plotRows.length)} จาก ${fmtNum(plotRowsAll.length)} แปลง` : plotRows.some(p=>!plotHasCoordinates(p)) ? `${ic("pin")} เพิ่มพิกัดให้แปลงที่ยังไม่มี เพื่อดูสภาพอากาศ` : 'เลือกแปลงเพื่อดูรอบปลูกและประวัติงาน'}</span>
        ${plotFilterActive ? `<button class="btn btn-sm btn-ghost" onclick="App.plotFilterClear()">${ic("refresh")} ล้างตัวกรอง</button>` : ""}
      </div>
    </div>
    ${plotRowsAll.length === 0 ? `
    <div class="card"><div class="empty"><div class="e-ico">${ic("map")}</div><div class="e-title">ยังไม่มีแปลง</div><div class="muted">กด "＋ แปลงใหม่" เพื่อเริ่มต้น</div></div></div>` : ""}
    ${plotRowsAll.length && plotRows.length === 0 ? `
    <div class="card"><div class="empty"><div class="e-ico">${ic("search")}</div><div class="e-title">ไม่พบแปลงที่ตรงกับตัวกรอง</div><div class="muted">ลองเปลี่ยนคำค้นหรือสถานะ</div><button class="btn btn-ghost btn-block mt-8" onclick="App.plotFilterClear()">${ic("refresh")} ล้างตัวกรอง</button></div></div>` : ""}
    <div class="card-grid">
    ${plotRows.map(({ p, activeCycle: c, activeCycles, status }) => {
      const statusBadge = status === "growing" ? `<span class="badge badge-green">กำลังปลูก</span>` : (status === "idle" ? `<span class="badge badge-amber">พักแปลง</span>` : `<span class="badge badge-gray">ปิดใช้</span>`);
      return `
      <div class="card plot-card">
        <button class="plot-top card-open" onclick="App.openPlot('${p.id}')">
          <div class="plot-emoji">${cropEmoji(p.crop)}</div>
          <div class="grow">
            <div class="plot-name">${esc(p.name)} ${statusBadge}</div>
            <div class="muted" style="font-size:.82rem">${activeCycles.length ? activeCycles.map(cycle => `${esc(cycle.plant)} · รอบ ${cycle.round || '—'} · อายุ ${ageDays(cycle.startDate)} วัน`).join('<br>') : "ยังไม่มีรอบปลูกที่เปิดอยู่"}</div>
          </div>
          <span class="muted" style="font-size:1.1rem">›</span>
        </button>
        <div class="meta-grid">
          <div class="meta-box"><div class="lb">ขนาดพื้นที่</div><div class="vl">${fmtNum(p.sizeRai)} ไร่</div></div>
          <div class="meta-box"><div class="lb">พิกัด GPS</div><div class="vl" style="font-size:.85rem">${plotCoordinatesHtml(p)}</div></div>
        </div>
        <div class="actions-row">
          <button class="btn btn-sm btn-ghost" onclick="App.openPlot('${p.id}')">${ic("eye")} ดูรายละเอียด</button>
          <button class="btn btn-sm btn-outline" onclick="App.modalPlot('${p.id}')">${ic("pencil")} แก้ไข</button>
          ${c ? "" : `<button class="btn btn-sm btn-primary" onclick="App.modalCycle('${p.id}')">${ic("leaf")} เริ่มปลูก</button>`}
        </div>
      </div>`;
    }).join("")}
    </div>`;

  /* หน้ารอบการปลูก: แบ่งตามแปลง — แต่ละแปลงเป็นกลุ่ม (หัวแปลง + รอบทั้งหมดของแปลงนั้น)
     กดหัวแปลงเพื่อย่อ/ขยาย (กันหน้ายาวเกิน) */
  const cycleCardHtml = c => {
    const p = plotById(S, c.plotId);
    const fin = cycleFinance(S, c.id);
    const n = S.tasks.filter(t => t.cycleId === c.id).length;
    return `
      <article class="card cycle-card">
        <div class="row">
          <div class="plot-emoji">${cropEmoji(c.plant)}</div>
          <div class="grow">
            <button class="plot-name card-open" onclick="App.openCycle('${c.id}')">${esc(c.plant)} <span class="badge badge-blue">รอบ ${c.round || "—"}</span></button>
            <div class="muted">เริ่ม ${dateLabel(c.startDate)} · ${cycleDurationLabel(c)}</div>
          </div>
          ${c.status === "active" ? `<span class="badge badge-green">กำลังปลูก</span>` : `<span class="badge badge-gray">ปิดรอบ</span>`}
        </div>
        <div class="meta-grid">
          <div class="meta-box"><div class="lb">ต้นทุนรวม</div><div class="vl">${fmtMoney(fin.cost)} บาท</div></div>
          <div class="meta-box"><div class="lb">รายรับรวม</div><div class="vl">${fmtMoney(fin.revenue)} บาท</div></div>
          <div class="meta-box"><div class="lb">${c.status === "active" ? "ส่วนต่างปัจจุบัน" : "กำไร/ขาดทุน"}</div><div class="vl ${fin.net >= 0 ? "price-trend-up" : "price-trend-down"}">${fmtMoney(fin.net)} บาท</div></div>
          <div class="meta-box"><div class="lb">สถานะ</div><div class="vl" style="font-size:.78rem">${c.status !== "active" ? "ปิดรอบแล้ว" : (fin.revenue > 0 ? "มีรายรับแล้ว" : "รอผลผลิต")}</div></div>
        </div>
        <div class="actions-row" style="margin-top:10px">
          <button class="btn btn-sm btn-outline" onclick="event.stopPropagation();App.openShareLink('${c.plotId}', '${c.id}')">${ic("user")} แชร์พืชนี้</button>
          <button class="btn btn-sm btn-ghost" onclick="event.stopPropagation();App.modalCycle('${c.plotId}', '${c.id}')">${ic("pencil")} แก้ไขรอบ</button>
          ${c.status === "active" ? `<button class="btn btn-sm btn-ghost" onclick="event.stopPropagation();App.completeCycle('${c.id}')">${ic("check")} ปิดรอบการปลูก</button>` : `<button class="btn btn-sm btn-outline" onclick="event.stopPropagation();App.reopenCycle('${c.id}')">${ic("refresh")} เปิดรอบอีกครั้ง</button>`}
        </div>
        <button class="cycle-open-hint card-open" onclick="App.openCycle('${c.id}')">${ic("chevron")} ดู ${n} กิจกรรมของรอบนี้</button>
      </article>`;
  };
  /* กลุ่มแปลง: เรียงตามชื่อแปลง (พจนานุกรมไทย) แล้วกรองตามคำค้น/สถานะ */
  const allGroups = [...S.plots]
    .map(p => ({ p, cs: cycles.filter(c => c.plotId === p.id) }))
    .sort((a, b) => a.p.name.localeCompare(b.p.name, "th"));
  const cycleQ = cycleFilter.q.trim().toLowerCase();
  const plotGroups = allGroups.filter(g => {
    if (cycleQ && !g.p.name.toLowerCase().includes(cycleQ) && !g.cs.some(c => (c.plant || "").toLowerCase().includes(cycleQ))) return false;
    const hasActive = g.cs.some(c => c.status === "active");
    if (cycleFilter.status === "active" && !hasActive) return false;
    if (cycleFilter.status === "idle" && hasActive) return false;
    return true;
  });
  const cntActive = allGroups.filter(g => g.cs.some(c => c.status === "active")).length;
  const cyclesTab = `
    <div class="row row-between">
      <div class="grow"><div class="bold" style="font-size:1.02rem" data-tkey="cyclesTitle">${T("cyclesTitle")}</div><div class="muted">กำลังปลูก ${cycles.filter(c => c.status === "active").length} รอบ · ทั้งหมด ${cycles.length} รอบ</div></div>
      <button class="btn btn-primary btn-sm" onclick="App.modalCycle()">${ic("plus")} เริ่มปลูก</button>
    </div>
    <div class="card cycle-filter">
      <div class="search-control">${ic('search')}<input id="cycleFilterQ" type="search" enterkeyhint="search" aria-label="ค้นหารอบปลูก" placeholder="ค้นหาชื่อแปลงหรือพืชที่ปลูก..." value="${esc(cycleFilter.q)}" oninput="App.cycleFilterQ(this.value)"><button type="button" class="search-clear" aria-label="ล้างคำค้นรอบปลูก" onclick="App.clearSearch(this)">${ic('x')}</button></div>
      <div class="stock-tabs">
        <button class="chip ${cycleFilter.status === "all" ? "chip-active" : ""}" onclick="App.cycleFilterStatus('all')">ทุกแปลง <span class="badge">${allGroups.length} แปลง</span></button>
        <button class="chip ${cycleFilter.status === "active" ? "chip-active" : ""}" onclick="App.cycleFilterStatus('active')">กำลังปลูก <span class="badge">${cntActive} แปลง</span></button>
        <button class="chip ${cycleFilter.status === "idle" ? "chip-active" : ""}" onclick="App.cycleFilterStatus('idle')">พักแปลง <span class="badge">${allGroups.length - cntActive} แปลง</span></button>
        ${cycleQ ? `<button class="btn btn-sm btn-ghost" style="margin-left:auto" onclick="App.cycleFilterClear()">${ic("refresh")} ล้างตัวกรอง</button>` : ""}
      </div>
    </div>
    ${plotGroups.length === 0 ? `<div class="empty"><div class="e-ico">${ic("search")}</div><div class="e-title">ไม่พบแปลงที่ตรงกับตัวกรอง</div><div class="muted">ลองเปลี่ยนคำค้นหรือสถานะ</div><button class="btn btn-ghost btn-block mt-8" onclick="App.cycleFilterClear()">${ic("refresh")} ล้างตัวกรอง</button></div>` : ""}
    ${plotGroups.map(({ p, cs }) => {
      const isCollapsed = collapsedCycles[p.id] === undefined ? cs.length === 0 : collapsedCycles[p.id];
      const act = cs.filter(c => c.status === "active").length;
      return `
      <div class="card plot-cycle-group">
        <div class="plot-cycle-head" onclick="App.togglePlotCycles('${p.id}')" role="button" tabindex="0" aria-expanded="${!isCollapsed}">
          <div class="plot-emoji">${cropEmoji(p.crop)}</div>
          <div class="grow">
            <div class="plot-name">${esc(p.name)} ${p.status !== "active" ? `<span class="badge badge-gray">ปิดใช้</span>` : act ? `<span class="badge badge-green">กำลังปลูก</span>` : `<span class="badge badge-gray">พักแปลง</span>`}</div>
            <div class="muted">${cs.length} รอบทั้งหมด · ${act} รอบกำลังปลูก</div>
          </div>
          <span class="plot-cycle-chevron">${isCollapsed ? "▸" : "▾"}</span>
        </div>
        ${isCollapsed ? "" : `
        <div class="plot-cycle-body">
          ${cs.length === 0 ? `<div class="muted" style="text-align:center;padding:12px">ยังไม่มีรอบการปลูก — <button class="btn btn-sm btn-primary" onclick="App.modalCycle('${p.id}')">${ic("plus")} เริ่มปลูก</button></div>`
            : `<div class="cycle-grid">${cs.map(cycleCardHtml).join("")}</div>`}
        </div>`}
      </div>`;
    }).join("")}
    </div>`;

  const trialsTab = renderTrialsTab();
  const tab = ["plots", "cycles", "trials"].includes(route.tab) ? route.tab : "plots";
  return `
    <div class="tabs cn-plot-tabs ${tab === 'trials' && trialById(S, route.trialId) ? 'trial-parent-tabs' : ''}">
      <button class="${tab === "plots" ? "active" : ""}" onclick="App.plotsTab('plots')">${ic("map")} แปลง</button>
      <button class="${tab === "cycles" ? "active" : ""}" onclick="App.plotsTab('cycles')">${ic("leaf")} รอบปลูก</button>
      <button class="${tab === "trials" ? "active" : ""}" onclick="App.plotsTab('trials')">${ic("search")} ทดลอง</button>
    </div>
    ${tab === "cycles" ? cyclesTab : (tab === "trials" ? trialsTab : plotsTab)}`;
}
App.plotsTab = function (tab) {
  route.tab = tab;
  if (tab !== "trials") {
    route.trialId = "";
    route.trialMetricId = "";
    route.trialTreatmentId = "";
  }
  render();
};
App.goCycles = function () { route.view = "plots"; route.tab = "cycles"; render(); };
App.goPlots = function () { route.view = "plots"; route.tab = "plots"; render(); };
App.plotFilterStatus = function (status) {
  plotFilter.status = status || "all";
  rerender();
};
App.plotFilterQ = function (v) {
  plotFilter.q = v || "";
  const pos = (document.getElementById("plotSearchInput") || {}).selectionStart;
  rerender();
  const el = document.getElementById("plotSearchInput");
  if (el) {
    el.focus();
    try { el.setSelectionRange(pos || el.value.length, pos || el.value.length); } catch (e) {}
  }
};
// Reuse each field's existing input handler so clearing follows its normal filter path.
App.clearSearch = function (button) {
  const input=button.parentElement.querySelector('input');
  if(!input)return;
  const id=input.id;
  input.value='';
  input.dispatchEvent(new Event('input',{bubbles:true}));
  const next=id?document.getElementById(id):input;
  if(next?.isConnected)next.focus();
};
App.plotFilterClear = function () {
  plotFilter = { q: "", status: "all" };
  rerender();
};
/* ย่อ/ขยายกลุ่มแปลงในหน้ารอบการปลูก — กดหัวแปลงสลับได้ */
App.togglePlotCycles = function (plotId) {
  collapsedCycles[plotId] = !collapsedCycles[plotId];
  rerender();
};
/* ตัวกรองหน้ารอบการปลูก: ค้นหาชื่อแปลง/พืช — re-render แล้วคืนโฟกัสกลับช่องค้นหา (กันพิมพ์ต่อไม่ได้) */
App.cycleFilterQ = function (v) {
  cycleFilter.q = v;
  const pos = (document.getElementById("cycleFilterQ") || {}).selectionStart;
  rerender();
  const el = document.getElementById("cycleFilterQ");
  if (el) {
    el.focus();
    if (pos != null) { try { el.setSelectionRange(pos, pos); } catch (e) {} }
  }
};
App.cycleFilterStatus = function (st) { cycleFilter.status = st; rerender(); };
App.cycleFilterClear = function () { cycleFilter = { q: "", status: "all" }; rerender(); };

/* ---------------- Field trials / experimental plots ---------------- */
function trialById(s, id) { return (s.trials || []).find(t => t.id === id); }
function trialTreatment(tr, id) { return (tr.treatments || []).find(t => t.id === id); }
function trialUnit(tr, id) { return (tr.units || []).find(u => u.id === id); }
function trialSampling(tr) { return tr?.collectionMode === 'sampling'; }
function trialSampleCount(tr) { return Math.max(1, Math.min(100, Number(tr?.sampleCount) || 3)); }
function trialUnitDescription(tr, u) {
  if (!u) return '';
  return trialSampling(tr) ? [u.physicalPlot, u.sectionName].filter(Boolean).join(' · ') || u.label || 'พื้นที่ไม่ระบุชื่อ' : u.label || `ซ้ำ ${u.block} · แปลง ${u.order}`;
}
function trialSamplingNotice(tr) {
  return trialSampling(tr) ? '<p class="trial-evidence-note">จุดสุ่มเป็นตัวอย่างภายในพื้นที่ ไม่ใช่ซ้ำอิสระ ค่าเฉลี่ยใช้เฉพาะจุดที่มีข้อมูล ความต่างระหว่างสูตรอาจมาจากความต่างของพื้นที่ด้วย</p>' : '';
}
function trialSampleSummary(obs) {
  if (!Array.isArray(obs?.samples)) return '';
  return obs.samples.map((value,i)=>`จุด ${i+1}: ${value === null ? 'ยังไม่วัด' : esc(value)}`).join(' · ');
}
function trialMetricKind(metric = {}) {
  if (['number','count','positive'].includes(metric.valueKind)) return metric.valueKind;
  return /จำนวน|นับ|แมลง|count|insect/i.test(metric.name || '') || /^(ตัว|ต้น|ใบ|ผล)(\/|$)/.test(metric.unit || '') ? 'count' : 'number';
}
function trialValidateValue(value, metric = {}, average = false) {
  if (!Number.isFinite(value)) throw new Error('ค่าวัดต้องเป็นตัวเลข');
  const kind = trialMetricKind(metric);
  if (kind !== 'number' && value < 0) throw new Error((metric.name || 'ค่าวัด') + ' ต้องไม่น้อยกว่า 0');
  if (kind === 'count' && !average && !Number.isInteger(value)) throw new Error((metric.name || 'จำนวนที่นับ') + ' ต้องเป็นจำนวนเต็ม');
  return value;
}
function trialObservationValid(tr, obs) {
  try {
    if(obs.value==null || String(obs.value).trim()==='')return false;
    const metric=trialMetricById(tr,trialObsMetricId(tr,obs));
    trialValidateValue(Number(obs.value),metric,trialSampling(tr));
    if(Array.isArray(obs.samples))trialSampleValues(obs.samples,metric);
    return true;
  } catch(error) { return false; }
}
function validateTrialImport(payload) {
  for(const tr of payload.trials || []) {
    for(const obs of tr.observations || []) {
      if(obs.value!=null && String(obs.value).trim()!=='' && !trialObservationValid(tr,obs)) throw new Error('ค่าวัดไม่ถูกต้อง: '+(tr.name || 'งานทดลอง')+' · '+(obs.date || '')+' โปรดแก้ค่าหรือชนิดตัวชี้วัดก่อนนำเข้า');
    }
  }
}
function trialSampleValues(values, metric = {}) {
  if (!Array.isArray(values) || !values.length || values.length > 100) throw new Error('จำนวนจุดสุ่มต้องอยู่ระหว่าง 1–100');
  return values.map(raw=>{
    if (raw === null || raw === undefined || String(raw).trim() === '') return null;
    const value=Number(raw);
    if (!Number.isFinite(value)) throw new Error('ค่าวัดแต่ละจุดต้องเป็นตัวเลข');
    return trialValidateValue(value, metric);
  });
}
function trialSampleFields(tr, obs, unitId = '') {
  const values=obs?.samples || [];
  const metric=trialMetricById(tr,obs ? trialObsMetricId(tr,obs) : trialActiveMetricId(tr)), kind=trialMetricKind(metric);
  const u=(tr.units || []).find(u=>u.id===(unitId || obs?.unitId));
  const t=(tr.treatments || []).find(t=>t.id===u?.treatmentId);
  const context=[t?.code, u ? trialUnitDescription(tr,u) : 'ค่าวัด'].filter(Boolean).join(' · ');
  return '<fieldset class="trial-sample-fields" data-sample-unit="'+esc(unitId)+'"><legend>จุดสุ่มเก็บข้อมูล</legend><div class="trial-sample-grid">'+
    Array.from({length:Math.max(trialSampleCount(tr),values.length)},(_,i)=>'<label class="field">จุด '+(i+1)+'<input data-sample-value aria-label="'+esc(context)+' จุด '+(i+1)+'" type="number" step="'+(kind==='count'?'1':'any')+'" '+(kind!=='number'?'min="0"':'')+' inputmode="decimal" placeholder="ยังไม่วัด" value="'+esc(values[i] ?? '')+'"></label>').join('')+'</div></fieldset>';
}
function trialSamplingPlacementRows(treatments, units, defaultPlot) {
  return treatments.map(t=>{
    const u=(units || []).find(u=>u.treatmentId===t.id) || {};
    return '<section class="trial-sampling-placement" data-sampling-treatment="'+esc(t.id)+'"><h4>'+esc(t.code)+' · '+esc(t.name)+'</h4><div class="form-row-2"><label class="field">แปลงจริง<input data-sampling-plot value="'+esc(u.physicalPlot || defaultPlot)+'" placeholder="ชื่อแปลง"></label><label class="field">ส่วนของแปลง<input data-sampling-section value="'+esc(u.sectionName || '')+'" placeholder="เช่น ครึ่งซ้าย / ครึ่งขวา / ทั้งแปลง"></label></div></section>';
  }).join('');
}
function trialSamplingUnitsFromForm(treatments, previous = []) {
  const groups=[];
  return treatments.map(t=>{
    const row=Array.from(document.querySelectorAll('[data-sampling-treatment]')).find(row=>row.dataset.samplingTreatment===t.id);
    const physicalPlot=row?.querySelector('[data-sampling-plot]')?.value.trim() || '';
    const sectionName=row?.querySelector('[data-sampling-section]')?.value.trim() || '';
    if (!physicalPlot || !sectionName) throw new Error('ระบุแปลงจริงและส่วนของแปลงให้ครบทุกทรีตเมนต์');
    if (!groups.includes(physicalPlot)) groups.push(physicalPlot);
    const prev=previous.find(u=>u.treatmentId===t.id);
    return {...prev,id:prev?.id || uid(),treatmentId:t.id,physicalPlot,sectionName,label:physicalPlot+' · '+sectionName,block:groups.indexOf(physicalPlot)+1,order:treatments.indexOf(t)+1,areaRai:prev?.areaRai || 0,note:prev?.note || ''};
  });
}
function trialSamplingSetupHtml(tr) {
  return '<div class="field"><label for="tr_collection">วิธีเก็บข้อมูล *</label><select id="tr_collection" onchange="App.updateTrialUnitCount()">'+(!tr ? '<option value="" selected>เลือกวิธีเก็บข้อมูล</option>' : '')+'<option value="replicated" '+(tr && !trialSampling(tr)?'selected':'')+'>ทำซ้ำสูตรเดิมในแปลงย่อย / บล็อก</option><option value="sampling" '+(trialSampling(tr)?'selected':'')+'>แบ่งพื้นที่ แล้วสุ่มเก็บจุด (ไม่ทำซ้ำ)</option></select></div><div id="trialSamplingSetup" data-trial-id="'+esc(tr?.id || '')+'" hidden><div class="field"><label for="tr_sample_count">จำนวนจุดสุ่มต่อพื้นที่ / ครั้ง</label><input id="tr_sample_count" type="number" min="1" max="100" step="1" value="'+trialSampleCount(tr)+'" oninput="App.updateTrialUnitCount()"></div><div id="trialSamplingPlacements">'+trialSamplingPlacementRows(tr?.treatments || [],tr?.units || [],'')+'</div></div>';
}
function trialReplications(tr) { return Number(tr?.replications || tr?.reps) || new Set((tr?.units || []).map(u => u.block)).size || 1; }
const TRIAL_COLORS = ["#16a34a", "#2563eb", "#f59e0b", "#8b5cf6", "#e11d48", "#06b6d4", "#84cc16", "#f97316"];
const DEFAULT_TRIAL_METRICS = [
  { name: "ผลผลิต", unit: "กก." },
  { name: "ความสูง", unit: "ซม." },
  { name: "คะแนนโรค", unit: "0-5" }
];
const TRIAL_TYPES = {
  screening: { label: "คัดสูตรเบื้องต้น", hint: "คัดสูตรเบื้องต้น ใช้ดูแนวโน้มก่อนทดลองเต็ม" },
  rcbd: { label: "บล็อกสุ่ม (RCBD)", hint: "มีซ้ำ/บล็อก ใช้วิเคราะห์เชิงสถิติได้มากขึ้น" },
  demo: { label: "แปลงสาธิต", hint: "เก็บภาพและผลหน้างานเพื่อสื่อสารกับลูกค้า" }
};
function trialType(tr) { return TRIAL_TYPES[tr.trialType] ? tr.trialType : "screening"; }
function trialTypeLabel(tr) { return trialSampling(tr) ? 'สุ่มเก็บจุดในพื้นที่ (ไม่ทำซ้ำ)' : TRIAL_TYPES[trialType(tr)].label; }
function trialEvidenceModeText(tr) {
  if (trialType(tr) === "screening") return "Screening Trial: ใช้คัดสูตรและดูแนวโน้ม ยังไม่ควรสรุปเป็นผลวิจัยเต็ม";
  if (trialType(tr) === "demo") return "Demo / แปลงโชว์: เน้นภาพและผลหน้างาน ไม่ใช่งานวิเคราะห์สถิติเต็ม";
  return "RCBD: ทรีตเมนต์ × ซ้ำ/บล็อก · วิเคราะห์เบื้องต้นจากข้อมูลในเว็บ";
}
function parseTrialRate(rate) {
  const s = String(rate || "").trim();
  const m = s.match(/^([\d.,]+)\s*([^/]+)?(?:\/\s*ไร่)?/i);
  if (!m) return null;
  const amount = Number(m[1].replace(/,/g, ""));
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return { amount, unit: (m[2] || "หน่วย").trim() };
}
function trialRateText(rate) {
  const r = parseTrialRate(rate);
  return r ? `${fmtNum(r.amount)} ${esc(r.unit)}/ไร่` : esc(rate || "-");
}
function trialUnitArea(u) { return Number(u && u.areaRai) || 0; }
function trialTreatmentArea(tr, treatmentId) {
  return (tr.units || []).filter(u => u.treatmentId === treatmentId).reduce((a, u) => a + trialUnitArea(u), 0);
}
function trialChemicalTotal(rate, area) {
  const r = parseTrialRate(rate);
  if (!r || !(area > 0)) return "";
  return `${fmtNum(Math.round(r.amount * area * 100) / 100)} ${esc(r.unit)}`;
}
function trialTreatmentRecipe(t) {
  const parts = trialIngredients(t).map(item => `${esc(item.name || "รายการไม่ระบุชื่อ")} ${trialRateText(item.rate)}`);
  return parts.length ? parts.join(" + ") : esc(t.desc || "");
}
function trialIngredients(t) {
  const rows = Array.isArray(t.ingredients) ? t.ingredients : [
    { name: t.activeName, rate: t.activeRate },
    { name: t.mixName, rate: t.mixRate }
  ];
  return rows.filter(Boolean).map(item => ({ name: String(item.name || "").trim(), rate: String(item.rate || "").trim() })).filter(item => item.name || item.rate);
}
function trialIngredientRowHtml(item = {}) {
  return `<div class="trial-ingredient-row" data-trt-ingredient>
    <label class="field">ยา / ผลิตภัณฑ์<input data-ingredient-name value="${esc(item.name || '')}"></label>
    <label class="field">อัตราใช้ / ไร่<input data-ingredient-rate value="${esc(item.rate || '')}" placeholder="ปริมาณและหน่วย"></label>
    <button type="button" class="btn btn-icon btn-danger-soft" title="ลบรายการ" aria-label="ลบรายการยา / ผลิตภัณฑ์" onclick="App.removeTrialIngredient(this)">${ic('trash')}</button>
  </div>`;
}
App.addTrialIngredient = function (btn) {
  const list = btn.closest('[data-trt-row]').querySelector('[data-trt-ingredients]');
  list.insertAdjacentHTML('beforeend', trialIngredientRowHtml());
  btn.closest('.modal')?.dispatchEvent(new Event('change', {bubbles: true}));
  list.lastElementChild.querySelector('[data-ingredient-name]').focus();
};
App.removeTrialIngredient = function (btn) {
  const row = btn.closest('[data-trt-ingredient]');
  const editor = row.closest('[data-trt-row]');
  const next = row.nextElementSibling || row.previousElementSibling;
  btn.closest('.modal')?.dispatchEvent(new Event('change', {bubbles: true}));
  row.remove();
  (next?.querySelector('[data-ingredient-name]') || editor.querySelector('[data-add-ingredient]')).focus();
};
function trialTaskForTreatment(tr, treatmentId) {
  return (S.tasks || [])
    .filter(t => t.trialId === tr.id && t.trialTreatmentId === treatmentId)
    .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0))[0] || null;
}
function trialTasksForTreatment(tr, treatmentId) {
  return (S.tasks || []).filter(t => t.trialId === tr.id && t.trialTreatmentId === treatmentId);
}
function trialMetrics(tr) {
  const rows = Array.isArray(tr.metrics) && tr.metrics.length
    ? tr.metrics
    : [{ id: "legacy_metric", name: tr.metric || "ผลผลิต", unit: tr.metricUnit || "กก." }];
  return rows.map((m, i) => ({
    ...m,
    id: m.id || ("metric_" + i),
    name: (m.name || (i === 0 ? tr.metric : "") || "ตัวชี้วัด").trim(),
    unit: (m.unit || (i === 0 ? tr.metricUnit : "") || "หน่วย").trim()
  }));
}
function trialMetricById(tr, metricId) {
  const rows = trialMetrics(tr);
  return rows.find(m => m.id === metricId) || rows[0] || { id: "metric_0", name: "ผลผลิต", unit: "กก." };
}
function trialActiveMetricId(tr) {
  const rows = trialMetrics(tr);
  return rows.some(m => m.id === route.trialMetricId) ? route.trialMetricId : (rows[0] || {}).id || "";
}
function trialMetric(tr, metricId) { return trialMetricById(tr, metricId || trialActiveMetricId(tr)).name; }
function trialUnitLabel(tr, metricId) { return trialMetricById(tr, metricId || trialActiveMetricId(tr)).unit; }
function trialObsMetricId(tr, obs) {
  if (obs && obs.metricId && trialMetrics(tr).some(m => m.id === obs.metricId)) return obs.metricId;
  const byName = trialMetrics(tr).find(m => m.name === (obs && obs.metric));
  return byName ? byName.id : trialMetrics(tr)[0].id;
}
function trialLayoutMode(tr) { return (tr.layoutMode || (tr.design === "MANUAL" ? "manual" : "random")) === "manual" ? "manual" : "random"; }
function trialPlotName(tr) {
  if (trialSampling(tr) && tr.units?.length) return [...new Set(tr.units.map(u=>u.physicalPlot).filter(Boolean))].join(' / ') || tr.plotName || 'แปลงนอกระบบ';
  const p = plotById(S, tr.plotId);
  return p ? p.name : ((tr.plotName || "").trim() || "แปลงนอกระบบ");
}
function trialTreatmentColor(tr, treatmentId) {
  const idx = Math.max(0, (tr.treatments || []).findIndex(t => t.id === treatmentId));
  return TRIAL_COLORS[idx % TRIAL_COLORS.length];
}
function trialEffectiveStatus(tr) {
  if ((tr.status || "active") === "done") return "done";
  return "active";
}
function trialTreatmentsFromText(text, old) {
  const oldByCode = Object.fromEntries((old || []).map(t => [String(t.code || "").trim().toUpperCase(), t]));
  return String(text || "").split(/\n+/).map((line, i) => {
    const raw = line.trim();
    if (!raw) return null;
    const m = raw.match(/^(T\d+)\s*[:=\-\u2013]\s*(.+)$/i);
    const code = (m ? m[1] : ("T" + (i + 1))).toUpperCase();
    const rest = (m ? m[2] : raw).trim();
    const parts = rest.split(/\s*[|]\s*/);
    const prev = oldByCode[code];
    return { id: prev ? prev.id : uid(), code, name: parts[0] || code, desc: parts[1] || "" };
  }).filter(Boolean);
}
function trialTreatmentsText(tr) {
  return (tr && tr.treatments || []).map(t => `${t.code}: ${t.name}${t.desc ? " | " + t.desc : ""}`).join("\n")
    || "T1: สูตรเดิม\nT2: สูตรใหม่\nT3: สูตรใหม่ + เสริม";
}
function trialMetricRowsHtml(metrics, startIndex) {
  const rows = (metrics && metrics.length ? metrics : DEFAULT_TRIAL_METRICS.map(x => ({ id: uid(), ...x }))).slice();
  const offset = Number(startIndex) || 0;
  return rows.map((m, i) => `
    <div class="trial-metric-row" data-trm-row data-trm-id="${esc(m.id || '')}">
      <div class="field trm-name" style="margin:0"><label>สิ่งที่วัด *</label><input data-trm-name value="${esc(m.name || "")}" placeholder="${esc(DEFAULT_TRIAL_METRICS[(offset + i) % DEFAULT_TRIAL_METRICS.length].name)}"></div>
      <div class="field trm-unit" style="margin:0"><label>หน่วย *</label><input data-trm-unit value="${esc(m.unit || "")}" placeholder="${esc(DEFAULT_TRIAL_METRICS[(offset + i) % DEFAULT_TRIAL_METRICS.length].unit)}"></div>
      <details class="trm-kind trial-disclosure"><summary>เงื่อนไขตัวเลข</summary><label class="field">ชนิดค่า<select data-trm-kind><option value="auto" ${!m.valueKind || m.valueKind==='auto'?'selected':''}>ตามชื่อสิ่งที่วัด</option><option value="count" ${m.valueKind==='count'?'selected':''}>จำนวนนับ (0, 1, 2...)</option><option value="positive" ${m.valueKind==='positive'?'selected':''}>ค่าวัดตั้งแต่ 0</option><option value="number" ${m.valueKind==='number'?'selected':''}>ตัวเลขทั่วไป (ติดลบได้)</option></select></label></details>
      <button type="button" class="btn btn-sm btn-danger-soft trial-metric-remove" onclick="App.removeTrialMetricRow(this)" title="ลบตัวชี้วัด">${ic("trash")}</button>
    </div>`).join("");
}
function trialMetricsFromForm(old) {
  return Array.from(document.querySelectorAll("[data-trm-row]")).map((row, i) => {
    const name = (row.querySelector("[data-trm-name]")?.value || "").trim();
    const unit = (row.querySelector("[data-trm-unit]")?.value || "").trim() || "หน่วย";
    if (!name) return null;
    const prev = (old || []).find(m => m.id === row.dataset.trmId);
    const valueKind = row.querySelector('[data-trm-kind]')?.value || prev?.valueKind || 'auto';
    return { ...prev, id: prev ? prev.id : (row.dataset.trmId || uid()), name, unit, valueKind };
  }).filter(Boolean);
}
function trialTreatmentRowsHtml(treatments, startIndex) {
  const rows = treatments?.length ? treatments : trialTreatmentsFromText(trialTreatmentsText());
  const offset = Number(startIndex) || 0;
  return rows.map((t,i) => '<div class="trial-treatment-row trial-treatment-editor" data-trt-row data-trt-id="'+esc(t.id || '')+'"><div class="trial-treatment-basic"><div class="field"><label>รหัส</label><input data-trt-code value="'+esc(t.code || 'T'+(offset+i+1))+'"></div><div class="field"><label>ชื่อสูตร / วิธี *</label><input data-trt-name value="'+esc(t.name || '')+'"></div><button type="button" class="btn btn-icon btn-danger-soft" title="ลบสูตร / วิธี" aria-label="ลบสูตร '+esc(t.code || '')+'" onclick="App.removeTrialTreatmentRow(this)">'+ic("trash")+'</button></div>' +
    '<details class="trial-disclosure"><summary>รายการที่ใช้ในสูตร</summary><div data-trt-ingredients>'+trialIngredients(t).map(trialIngredientRowHtml).join('')+'</div><button type="button" class="btn btn-sm btn-outline trial-ingredient-add" data-add-ingredient onclick="App.addTrialIngredient(this)">'+ic('plus')+' เพิ่มรายการ</button><div class="field"><label>ช่วงเวลาใช้</label><input data-trt-timing value="'+esc(t.timing || '')+'"></div><div class="field"><label>หมายเหตุสูตร</label><input data-trt-desc value="'+esc(t.desc || '')+'"></div></details></div>').join('');
}
function trialTreatmentsFromForm(old) {
  return Array.from(document.querySelectorAll("[data-trt-row]")).map((row, i) => {
    const code = (row.querySelector("[data-trt-code]")?.value || ("T" + (i + 1))).trim().toUpperCase();
    const name = (row.querySelector("[data-trt-name]")?.value || "").trim();
    const desc = (row.querySelector("[data-trt-desc]")?.value || "").trim();
    const ingredients = Array.from(row.querySelectorAll('[data-trt-ingredient]')).map(item => ({
      name: item.querySelector('[data-ingredient-name]').value.trim(),
      rate: item.querySelector('[data-ingredient-rate]').value.trim()
    })).filter(item => item.name || item.rate);
    const timing = (row.querySelector("[data-trt-timing]")?.value || "").trim();
    if (!name) return null;
    const prev = (old || []).find(t => t.id === row.dataset.trtId);
    return { ...prev, id: prev ? prev.id : (row.dataset.trtId || uid()), code: code || ("T" + (i + 1)), name, desc, ingredients, activeName: "", activeRate: "", mixName: "", mixRate: "", timing, photos: prev ? (prev.photos || []) : [] };
  }).filter(Boolean);
}
function shuffleCopy(arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
function makeTrialUnits(treatments, reps) {
  return makeTrialUnitsForMode(treatments, reps, "random");
}
function makeTrialUnitsForMode(treatments, reps, mode) {
  const units = [];
  for (let block = 1; block <= reps; block++) {
    const row = mode === "manual" ? treatments.slice() : shuffleCopy(treatments);
    row.forEach((t, order) => {
      units.push({ id: uid(), block, order: order + 1, treatmentId: t.id, label: "", areaRai: 0, note: "" });
    });
  }
  return units;
}
function trialObsForMetric(tr, metric) {
  const m = metric || trialActiveMetricId(tr);
  return (tr.observations || []).filter(o => {
    const hasValue = o.value !== null && o.value !== undefined && String(o.value).trim() !== '' && Number.isFinite(Number(o.value));
    return (o.metricId ? o.metricId === m : trialObsMetricId(tr, o) === m) && hasValue && trialObservationValid(tr,o);
  });
}
function trialLatestValues(tr, metric) {
  const latest = {};
  trialObsForMetric(tr, metric).forEach(o => {
    const u = trialUnit(tr, o.unitId);
    if (!u) return;
    const prev = latest[u.id];
    if (!prev || String(o.date || "") > String(prev.date || "") || (o.date === prev.date && (o.updatedAt || o.createdAt || 0) >= (prev.updatedAt || prev.createdAt || 0))) latest[u.id] = o;
  });
  return Object.values(latest).map(o => {
    const u = trialUnit(tr, o.unitId);
    return { obs: o, unit: u, treatmentId: u.treatmentId, value: Number(o.value) || 0 };
  });
}
function mean(vals) {
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
}
function sd(vals) {
  if (vals.length < 2) return 0;
  const m = mean(vals);
  return Math.sqrt(vals.reduce((a, v) => a + Math.pow(v - m, 2), 0) / (vals.length - 1));
}
function trialAnalysis(tr) {
  const vals = trialLatestValues(tr, trialActiveMetricId(tr));
  const rows = (tr.treatments || []).map(t => {
    const v = vals.filter(x => x.treatmentId === t.id).map(x => x.value);
    const avg = mean(v);
    return { treatment: t, values: v, n: v.length, mean: avg, sd: sd(v), cv: avg ? sd(v) / avg * 100 : 0 };
  });
  const used = rows.filter(r => r.n > 0);
  const allVals = used.flatMap(r => r.values);
  const grand = mean(allVals);
  const ssBetween = used.reduce((a, r) => a + r.n * Math.pow(r.mean - grand, 2), 0);
  const ssWithin = used.reduce((a, r) => a + r.values.reduce((b, v) => b + Math.pow(v - r.mean, 2), 0), 0);
  const dfBetween = Math.max(0, used.length - 1);
  const dfWithin = Math.max(0, allVals.length - used.length);
  const msBetween = dfBetween ? ssBetween / dfBetween : 0;
  const msWithin = dfWithin ? ssWithin / dfWithin : 0;
  const f = msWithin ? msBetween / msWithin : 0;
  const cv = grand && msWithin ? Math.sqrt(msWithin) / grand * 100 : 0;
  const best = used.slice().sort((a, b) => b.mean - a.mean)[0] || null;
  const complete = trialType(tr) === "rcbd"
    ? used.length >= 2 && used.every(r => r.n >= 2)
    : used.length >= Math.min(1, (tr.treatments || []).length) && used.length === (tr.treatments || []).length;
  return { rows, used, allVals, grand, dfBetween, dfWithin, msBetween, msWithin, f, cv, best, complete };
}
function trialMissingUnits(tr) {
  const measured = new Set(trialLatestValues(tr, trialActiveMetricId(tr)).map(x => x.unit.id));
  return (tr.units || []).filter(u => !measured.has(u.id)).map(u => {
    const t = trialTreatment(tr, u.treatmentId) || {};
    return `บล็อก ${u.block} ${t.code || ""}`.trim();
  });
}
function trialMeasureProgress(tr) {
  const total = (tr.units || []).length;
  const done = new Set(trialLatestValues(tr, trialActiveMetricId(tr)).map(x => x.unit.id)).size;
  return { total, done, pct: total ? Math.round(done / total * 100) : 0 };
}
function trialCleanText(value) {
  return String(value || "").trim();
}
function trialHeroMetaHtml(tr, photoCount) {
  const period = trialCleanText(tr.startDate) || trialCleanText(tr.endDate)
    ? `${tr.startDate || "ยังไม่ระบุ"} → ${tr.endDate || "ยังไม่ระบุ"}`
    : "ยังไม่ระบุ";
  const rows = [
    ["พืช/หัวข้อ", trialCleanText(tr.crop)],
    ["ตัวชี้วัด", `${trialMetric(tr)} · ${fmtNum(trialMetrics(tr).length)} ค่า`],
    ["ช่วงทดลอง", period],
    ["ข้อมูล", `${fmtNum((tr.observations || []).length)} ค่า · ${fmtNum(photoCount)} รูป`]
  ];
  if (trialCleanText(tr.sprayMethod)) rows.splice(3, 0, ["วิธีพ่น/ใส่", trialCleanText(tr.sprayMethod)]);
  return `<div class="meta-grid trial-hero-meta mt-8">
    ${rows.filter(([, value]) => trialCleanText(value)).map(([label, value]) => `
      <div class="meta-box ${label === "ช่วงทดลอง" ? "trial-meta-period" : ""}"><div class="lb">${esc(label)}</div><div class="vl">${esc(value)}</div></div>`).join("")}
  </div>`;
}
function trialPlanKvHtml(label, value, always) {
  const v = trialCleanText(value);
  if (!v && !always) return "";
  return `<div class="trial-plan-kv"><span>${esc(label)}</span><b>${esc(v || "ยังไม่ระบุ")}</b></div>`;
}
function trialQuickNavHtml() {
  const items = [
    ["plan", "แผน"],
    ["areas", "แปลง"],
    ["layout", "ผัง"],
    ["analysis", "วิเคราะห์"],
    ["timeline", "ไทม์ไลน์"],
    ["photos", "รูป"]
  ];
  return `<div class="trial-jumpbar">${items.map(([id, label]) =>
    `<button type="button" onclick="App.scrollTrialSection('${id}')">${esc(label)}</button>`).join("")}</div>`;
}
function trialMeanChartItems(tr) {
  if (route.trialSection === 'compare') {
    const values = trialComparableDayValues(tr, trialActiveMetricId(tr), trialSnapshotDate(tr));
    return trialVisibleTreatments(tr).map(t => {
      const vals = (tr.units || []).filter(u => u.treatmentId === t.id && values.has(u.id)).map(u => Number(values.get(u.id).value));
      return vals.length ? { label: esc(t.code), value: Math.round(mean(vals) * 100) / 100, color: trialTreatmentColor(tr, t.id) } : null;
    }).filter(Boolean);
  }
  const a = trialAnalysis(tr);
  return a.rows.filter(r => r.n).map(r => ({
    label: r.treatment.code,
    value: Math.round(r.mean * 100) / 100,
    color: trialTreatmentColor(tr, r.treatment.id)
  }));
}
function trialTrendChartItems(tr) {
  const treatmentId = trialActiveTreatmentId(tr);
  const byDate = {};
  trialObsForMetric(tr).forEach(o => {
    if (treatmentId) {
      const u = trialUnit(tr, o.unitId);
      if (!u || u.treatmentId !== treatmentId) return;
    }
    const d = o.date || todayISO();
    if (!byDate[d]) byDate[d] = [];
    byDate[d].push(Number(o.value) || 0);
  });
  return Object.keys(byDate).sort().slice(-12).map(d => ({
    label: d.slice(5).replace("-", "/"),
    value: Math.round(mean(byDate[d]) * 100) / 100
  }));
}
function trialActiveTreatmentId(tr) {
  return (tr.treatments || []).some(t => t.id === route.trialTreatmentId) ? route.trialTreatmentId : "";
}
function trialStatusBadge(tr) {
  const st = trialEffectiveStatus(tr);
  if (st === "done") return `<span class="badge badge-gray">สรุปผลแล้ว</span>`;
  if (st === "ready") return `<span class="badge badge-blue">เก็บข้อมูลครบ</span>`;
  return `<span class="badge badge-green">กำลังทดลอง</span>`;
}
function trialEvidenceText(tr, a) {
  if (!a.allVals.length) return "ยังไม่มีค่าวัด จึงยังวิเคราะห์ไม่ได้";
  if (trialType(tr) === "screening") {
    if (a.best) return `${a.best.treatment.code} ค่าเฉลี่ยสูงสุดตอนนี้ (${fmtNum(a.best.mean)} ${trialUnitLabel(tr)}) · ใช้เป็นแนวโน้มคัดสูตร ยังไม่ใช่ผลวิจัยเต็ม`;
    return "ข้อมูลเริ่มพออ่านแนวโน้ม Screening ได้ แต่ยังควรเก็บรูปและค่าวัดซ้ำก่อนเลือกสูตร";
  }
  if (trialType(tr) === "demo") return "โหมด Demo เน้นภาพและผลหน้างาน ใช้สื่อสาร/เปรียบเทียบเบื้องต้น มากกว่าสรุปเชิงสถิติ";
  if (!a.complete) return `ข้อมูลยังไม่ครบทุกทรีตเมนต์/ซ้ำ ใช้เป็นแนวโน้มก่อน ยังไม่ควรฟันธงผลทดลอง`;
  if (a.best) return `${a.best.treatment.code} ค่าเฉลี่ยสูงสุด (${fmtNum(a.best.mean)} ${trialUnitLabel(tr)}) · ANOVA เบื้องต้น F=${fmtNum(a.f.toFixed(2))}, CV=${fmtNum(a.cv.toFixed(1))}%`;
  return "ข้อมูลพร้อมเปรียบเทียบ แต่ยังไม่พบความต่างเด่นชัดจากค่าเฉลี่ย";
}
function trialPhotosHtml(photos) {
  const list = (photos || []).filter(Boolean);
  if (!list.length) return "";
  return `<div class="task-photo-strip trial-obs-strip">${list.map(p => `<button class="task-photo-thumb readonly" onclick="App.viewTrialObsPhoto(${esc(JSON.stringify(p))})" title="ดูรูปใหญ่"><img src="${esc(taskPhotoUrl(p))}" alt="รูปค่าวัด" loading="lazy" onerror="this.closest('.task-photo-thumb').remove()"></button>`).join("")}</div>`;
}
function trialMetricFilterHtml(tr) {
  const active = trialActiveMetricId(tr);
  return `<div class="trial-filter-card">
    <div class="trial-filter-head"><b>${ic("chart")} ตัวชี้วัด</b><span>เลือกค่าที่ต้องการดูกราฟและ timeline</span></div>
    <div class="trial-chip-row">
      ${trialMetrics(tr).map(m => `<button class="quick-filter ${active === m.id ? "active" : ""}" onclick="App.setTrialMetric('${m.id}')">${esc(m.name)} <small>${esc(m.unit)}</small></button>`).join("")}
    </div>
  </div>`;
}
function trialTreatmentFilterHtml(tr) {
  const active = trialActiveTreatmentId(tr);
  return `<div class="trial-filter-card">
    <div class="trial-filter-head"><b>${ic("leaf")} ทรีตเมนต์</b><span>เลือกดูรูปและค่าวัดต่อเนื่องของสูตรเดียว</span></div>
    <div class="trial-chip-row">
      <button class="quick-filter ${active ? "" : "active"}" onclick="App.setTrialTreatmentFilter('')">ทั้งหมด</button>
      ${(tr.treatments || []).map(t => `<button class="quick-filter ${active === t.id ? "active" : ""}" onclick="App.setTrialTreatmentFilter('${t.id}')"><i class="trial-dot" style="background:${trialTreatmentColor(tr, t.id)}"></i>${esc(t.code)} <small>${esc(t.name)}</small></button>`).join("")}
    </div>
  </div>`;
}
function trialTreatmentPhotosHtml(tr) {
  return `<div class="card trial-treatment-photo-card">
    <div class="row row-between">
      <div><div class="muted">รูปประจำสูตร / วิธี</div></div>
    </div>
    <div class="trial-treatment-photo-grid">
      ${(tr.treatments || []).map(t => {
        const photos = (t.photos || []).filter(Boolean);
        return `<div class="trial-treatment-photo-box" style="--tr-color:${trialTreatmentColor(tr, t.id)}">
          <div class="trial-treatment-photo-title"><span><i></i><b>${esc(t.code)}</b> ${esc(t.name)}</span><button class="btn btn-sm btn-outline" aria-label="เพิ่มรูป ${esc(t.code)}" title="เพิ่มรูป ${esc(t.code)}" onclick="App.pickTrialTreatmentPhotos('${tr.id}', '${t.id}')">${ic("camera")}</button></div>
          ${photos.length ? `<div class="task-photo-strip trial-obs-strip">${photos.slice(0, 5).map((p, i) => `
            <div class="task-photo-thumb">
              <img src="${esc(taskPhotoUrl(p))}" alt="รูปสรุปทรีตเมนต์" loading="lazy" onclick="App.viewTrialTreatmentPhoto('${tr.id}', '${t.id}', ${i})" onerror="this.closest('.task-photo-thumb').remove()">
              <button type="button" class="task-photo-remove" aria-label="ลบรูปนี้" onclick="event.stopPropagation();App.removeTrialTreatmentPhoto('${tr.id}', '${t.id}', ${i})">✕</button>
            </div>`).join("")}</div>` : `<div class="task-photo-empty trial-photo-empty-small">${ic("camera")} ยังไม่มีรูปสรุป</div>`}
        </div>`;
      }).join("")}
    </div>
  </div>`;
}
function trialPlanHtml(tr) {
  const timedTreatments = (tr.treatments || []).filter(t => trialCleanText(t.timing));
  return `<div class="trial-plan-grid">
    <div class="card trial-plan-card">
      <div class="trial-plan-head">${ic("info")} ข้อมูลงานทดลอง</div>
      ${trialPlanKvHtml("ชนิดงาน", trialTypeLabel(tr), true)}
      ${trialPlanKvHtml("รูปแบบผัง", trialSampling(tr) ? 'แบ่งพื้นที่ตามแปลงจริง' : trialLayoutMode(tr) === "manual" ? "จัดผังเอง" : "สุ่มอัตโนมัติ", true)}
      ${trialSampling(tr) ? trialPlanKvHtml('จุดสุ่มต่อพื้นที่ / ครั้ง',String(trialSampleCount(tr)),true) : ''}
      ${trialPlanKvHtml("เป้าหมาย", tr.objective)}
      ${trialPlanKvHtml("วิธีพ่น/ใส่", tr.sprayMethod)}
      ${trialPlanKvHtml("น้ำ/พาหะ", tr.waterRate)}
      ${trialPlanKvHtml("ผสมต่อครั้ง", tr.mixVolume)}
    </div>
    ${timedTreatments.length ? `<div class="card trial-plan-card">
      <div class="trial-plan-head">${ic("clock")} ช่วงเวลาพ่นโดยประมาณ</div>
      ${timedTreatments.length ? timedTreatments.map(t => `
        <div class="trial-timing-row" style="--tr-color:${trialTreatmentColor(tr, t.id)}">
          <b>${esc(t.code)}</b><span>${esc(t.timing)}</span>
        </div>`).join("") : `<div class="muted">ยังไม่ได้ใส่ช่วงพ่นของแต่ละสูตร</div>`}
    </div>` : ""}
  </div>
  <div class="card trial-program-card">
    <div class="row row-between">
      <div><div class="bold">สูตร / วิธีที่เปรียบเทียบ</div></div>
      <span class="badge badge-blue">${fmtNum((tr.treatments || []).length)} สูตร</span>
    </div>
    <div class="trial-program-grid">
      ${(tr.treatments || []).map(t => {
        const linkedTask = trialTaskForTreatment(tr, t.id);
        const recipe = trialTreatmentRecipe(t);
        return `<div class="trial-program-item ${linkedTask ? "has-linked-task" : ""}" style="--tr-color:${trialTreatmentColor(tr, t.id)}">
        <div class="trial-program-title">
          <div class="trial-program-code">${esc(t.code)}</div>
          <b>${esc(t.name)}</b>
        </div>
        ${recipe ? `<span>${recipe}</span>` : ""}
        ${t.desc ? `<small>${esc(t.desc)}</small>` : ""}
        <div class="trial-program-actions">
          <div class="trial-program-main">
            ${linkedTask
              ? `<button class="btn btn-sm btn-primary" onclick="App.viewTask('${linkedTask.id}')">${ic("eye")} เปิดกิจกรรม</button><small class="trial-linked-task">สร้างไว้แล้ว · ${esc(dateLabel(linkedTask.date))}</small>`
              : ""}
          </div>
          <button class="btn btn-sm btn-danger-soft btn-icon trial-program-delete" onclick="App.deleteTrialTreatment('${tr.id}', '${t.id}')" title="ลบสูตรนี้" aria-label="ลบสูตร ${esc(t.code)}">${ic("trash")}</button>
        </div>
      </div>`;
      }).join("")}
    </div>
  </div>`;
}
function trialMixTableHtml(tr) {
  return `<div class="card trial-mix-card">
    <div class="row row-between">
      <div><div class="bold">ตารางสูตรผสมต่อพื้นที่</div><div class="muted">${esc(tr.mixVolume || "คำนวณจากพื้นที่แปลงย่อย × อัตราต่อไร่")}</div></div>
      <button class="btn btn-sm btn-outline" onclick="App.modalTrialAreas('${tr.id}')">${ic("pencil")} แก้พื้นที่</button>
    </div>
    <div class="trial-mix-table">
      <div class="trial-mix-head"><span>สูตร</span><span>พื้นที่</span><span>ยา / ผลิตภัณฑ์</span><span>ปริมาณรวม</span></div>
      ${(tr.treatments || []).map(t => {
        const area = trialTreatmentArea(tr, t.id);
        const items = trialIngredients(t);
        return (items.length ? items : [{}]).map(item => `<div class="trial-mix-row" style="--tr-color:${trialTreatmentColor(tr, t.id)}">
          <span><b>${esc(t.code)}</b> ${esc(t.name)}</span>
          <span>${area ? fmtNum(area) + " ไร่" : "ยังไม่ใส่"}</span>
          <span>${esc(item.name || "—")}</span>
          <span>${trialChemicalTotal(item.rate, area) || "—"}<small class="trial-ingredient-rate">${item.rate ? trialRateText(item.rate) : ""}</small></span>
        </div>`).join('');
      }).join("")}
    </div>
    <div class="muted mt-8" style="font-size:.72rem">${ic("info")} ถ้าใส่พื้นที่แปลงย่อย ระบบจะคูณอัตรา/ไร่ให้เป็นปริมาณสารที่ต้องใช้ต่อสูตร</div>
  </div>`;
}
function trialAreaHtml(tr) {
  const total = (tr.units || []).reduce((a, u) => a + trialUnitArea(u), 0);
  return `<div class="card trial-area-card">
    <div class="row row-between">
      <div><div class="bold">แปลงทดสอบและพื้นที่</div><div class="muted">พื้นที่รวม ${fmtNum(Math.round(total * 1000) / 1000)} ไร่ · กำหนดชื่อแปลงย่อยได้ตามหน้างาน</div></div>
      <button class="btn btn-sm btn-outline" onclick="App.modalTrialAreas('${tr.id}')">${ic("pencil")} แก้พื้นที่</button>
    </div>
    <div class="trial-area-grid">
      ${(tr.units || []).slice().sort((a, b) => a.block - b.block || a.order - b.order).map(u => {
        const t = trialTreatment(tr, u.treatmentId) || {};
        return `<div class="trial-area-item" style="--tr-color:${trialTreatmentColor(tr, u.treatmentId)}">
          <b>${esc(u.label || `บล็อก ${u.block} · ลำดับ ${u.order}`)}</b>
          <span>${esc(t.code || "?")} ${esc(t.name || "")}</span>
          <small>${trialUnitArea(u) ? fmtNum(trialUnitArea(u)) + " ไร่" : "ยังไม่ใส่พื้นที่"}${u.note ? " · " + esc(u.note) : ""}</small>
        </div>`;
      }).join("")}
    </div>
  </div>`;
}
function trialTimelineHtml(tr, history = false) {
  const metricId = history ? route.trialHistoryMetric || 'all' : trialActiveMetricId(tr);
  const treatmentId = trialActiveTreatmentId(tr);
  const rows = (metricId === 'all' ? (tr.observations || []) : trialObsForMetric(tr, metricId))
    .map(o => {
      const u = trialUnit(tr, o.unitId);
      const t = u ? trialTreatment(tr, u.treatmentId) : null;
      return { obs: o, unit: u, treatment: t };
    })
    .filter(x => (!history || (trialDateInRange(x.obs.date) && (!route.trialPhotosOnly || (x.obs.photos || []).some(Boolean)))) && (!treatmentId || x.unit?.treatmentId === treatmentId))
    .sort((a, b) => String(b.obs.date || "").localeCompare(String(a.obs.date || "")) || (a.unit?.block || 0) - (b.unit?.block || 0));
  const days = new Map();
  rows.forEach(x => { const day=x.obs.date || ''; if(!days.has(day)) days.set(day,[]); days.get(day).push(x); });
  return `<div class="trial-timeline trial-history-days">
    ${rows.length ? [...days].map(([date,items]) => `<details class="trial-history-day"><summary><strong>${esc(date ? dateLabel(date) : 'ไม่ระบุวันที่')}</strong><span>${items.length} ค่าวัด · ${new Set(items.map(x=>x.obs.unitId)).size} แปลง</span></summary><div class="trial-day-entries">${items.map(x => `<div class="trial-time-row" style="--tr-color:${trialTreatmentColor(tr, x.unit?.treatmentId)}">
      <div class="grow">
        <div class="bold"><span class="trial-code-pill">${esc(x.treatment ? x.treatment.code : "?")}</span> ${esc(x.treatment ? x.treatment.name : "ไม่พบทรีตเมนต์")}</div>
        <div class="muted">${x.unit ? esc(trialUnitDescription(tr,x.unit)) : 'ไม่พบแปลงย่อยเดิม'} · ${esc(x.obs.metric || trialMetric(tr, trialObsMetricId(tr,x.obs)))}: <b>${esc(x.obs.value ?? '—')} ${esc(x.obs.unit || trialUnitLabel(tr, trialObsMetricId(tr,x.obs)))}</b></div>
        ${x.obs.samples ? '<div class="trial-sample-summary">'+trialSampleSummary(x.obs)+'</div>' : ''}
        ${x.obs.note ? `<div class="td-note-body mt-4">${esc(x.obs.note)}</div>` : ""}
        ${trialPhotosHtml(x.obs.photos)}
      </div>
      <button class="btn btn-sm btn-outline" ${x.unit ? '' : 'disabled'} aria-label="แก้ไขค่าวัด ${esc(x.treatment?.code || '')} ${esc(x.obs.date)} ${esc(trialUnitDescription(tr,x.unit))}" title="แก้ไขค่าวัด" onclick="App.modalTrialObs('${tr.id}', '${x.unit?.id || ''}', '${x.obs.id}')">${ic("pencil")}</button>
      <button class="btn btn-sm btn-danger-soft" aria-label="ลบค่าวัด ${esc(x.treatment?.code || '')} ${esc(x.obs.date)} ${esc(trialUnitDescription(tr,x.unit))}" title="ลบค่าวัด" onclick="App.deleteTrialObs('${tr.id}', '${x.obs.id}')">${ic("trash")}</button>
    </div>`).join("")}</div></details>`).join('') : `<div class="empty compact-empty"><div class="e-ico">${ic("search")}</div><div class="e-title">ยังไม่มีข้อมูลตามตัวกรองนี้</div><div class="muted">เลือกสูตร / สิ่งที่วัดอื่น หรือบันทึกค่าวัดเพิ่ม</div></div>`}
  </div>`;
}
function trialAnalysisHtml(tr) {
  const a = trialAnalysis(tr);
  const selectedTreatmentId = trialActiveTreatmentId(tr);
  const selectedTreatment = selectedTreatmentId ? trialTreatment(tr, selectedTreatmentId) : null;
  const metric = trialMetric(tr);
  const unit = trialUnitLabel(tr);
  const missing = trialMissingUnits(tr);
  return `
    <div class="trial-analysis-grid">
      <div class="card">
        <div class="row row-between">
          <div><div class="bold">ค่าเฉลี่ยตามทรีตเมนต์</div><div class="muted">${esc(metric)} (${esc(unit)}) · ใช้ค่าล่าสุดของแต่ละซ้ำ</div></div>
          <span class="badge badge-blue">${fmtNum(a.allVals.length)} ค่า</span>
        </div>
        ${a.allVals.length ? `<div class="chart-wrap trial-chart" id="trialMeanChart_${tr.id}" data-trial-mean="${tr.id}"></div>` : `<div class="empty compact-empty"><div class="e-ico">${ic("chart")}</div><div class="e-title">ยังไม่มีค่าวัด</div><div class="muted">กดแปลงย่อยเพื่อบันทึกข้อมูล</div></div>`}
      </div>
      <div class="card">
        <div class="row row-between">
          <div><div class="bold">แนวโน้มรายวันที่วัด</div><div class="muted">${selectedTreatment ? `เฉพาะ ${esc(selectedTreatment.code)} ${esc(selectedTreatment.name)}` : "ค่าเฉลี่ยรวมทุกทรีตเมนต์"} ตามวันที่บันทึก</div></div>
        </div>
        ${trialTrendChartItems(tr).length ? `<div class="chart-wrap trial-chart" id="trialTrendChart_${tr.id}" data-trial-trend="${tr.id}"></div>` : `<div class="muted" style="padding:20px 4px;text-align:center">รอข้อมูลมากกว่า 1 วันที่วัด</div>`}
      </div>
    </div>
    <div class="card">
      <div class="row row-between">
        <div><div class="bold">สรุปเชิงวิชาการ</div><div class="muted">${esc(trialEvidenceModeText(tr))}</div></div>
        <span class="badge ${a.complete ? "badge-green" : "badge-amber"}">${a.complete ? "ข้อมูลเริ่มพร้อม" : "หลักฐานยังจำกัด"}</span>
      </div>
      ${missing.length ? `<div class="trial-missing">${ic("alert")} ยังขาดค่าวัด ${fmtNum(missing.length)} แปลงย่อย: ${esc(missing.slice(0, 8).join(", "))}${missing.length > 8 ? "..." : ""}</div>` : ""}
      <div class="trial-finding">${esc(trialEvidenceText(tr, a))}</div>
      <div class="trial-stat-table">
        <div class="trial-stat-head"><span>ทรีตเมนต์</span><span>n</span><span>เฉลี่ย</span><span>SD</span><span>CV%</span></div>
        ${a.rows.map(r => `<div class="trial-stat-row">
          <span><b>${esc(r.treatment.code)}</b> ${esc(r.treatment.name)}</span>
          <span>${fmtNum(r.n)}</span>
          <span>${r.n ? fmtNum(r.mean.toFixed(2)) : "—"}</span>
          <span>${r.n > 1 ? fmtNum(r.sd.toFixed(2)) : "—"}</span>
          <span>${r.n > 1 && r.mean ? fmtNum(r.cv.toFixed(1)) : "—"}</span>
        </div>`).join("")}
      </div>
      <div class="muted mt-8" style="font-size:.72rem">${ic("info")} ${trialType(tr) === "rcbd" ? "ค่า ANOVA นี้เป็นตัวช่วยอ่านแนวโน้ม ยังไม่คำนวณ p-value/post-hoc เต็มแบบโปรแกรมสถิติ" : "โหมดนี้ใช้ดูแนวโน้มและคัดสูตรก่อน หากต้องใช้ทำรายงานวิจัยควรวางซ้ำ/สุ่มแบบ RCBD และเก็บข้อมูลครบ"} </div>
    </div>`;
}
function trialLayoutHtml(tr) {
  if(trialSampling(tr)) {
    const plots=[...new Set((tr.units || []).map(u=>u.physicalPlot || 'ไม่ระบุแปลง'))];
    return '<div class="trial-sampling-layout">'+plots.map(plot=>'<section class="trial-sampling-plot"><h3>'+esc(plot)+'</h3><div class="trial-sampling-sections">'+(tr.units || []).filter(u=>(u.physicalPlot || 'ไม่ระบุแปลง')===plot).map(u=>{
      const t=trialTreatment(tr,u.treatmentId) || {};
      return '<button class="trial-unit" style="--tr-color:'+trialTreatmentColor(tr,u.treatmentId)+'" onclick="App.modalTrialObs(\''+tr.id+'\',\''+u.id+'\')"><small>'+esc(u.sectionName || u.label)+'</small><b>'+esc(t.code)+' · '+esc(t.name)+'</b><span>'+trialSampleCount(tr)+' จุดสุ่มต่อครั้ง</span></button>';
    }).join('')+'</div></section>').join('')+'</div>';
  }
  const blocks = [...new Set((tr.units || []).map(u => u.block))].sort((a, b) => a - b);
  return `
    <div class="trial-legend">
      ${(tr.treatments || []).map(t => `<span><i style="background:${trialTreatmentColor(tr, t.id)}"></i><b>${esc(t.code)}</b> ${esc(t.name)}</span>`).join("")}
    </div>
    <div class="trial-layout ${trialLayoutMode(tr) === "manual" ? "trial-layout-manual" : ""}">
      ${blocks.map(b => {
        const units = (tr.units || []).filter(u => u.block === b).sort((a, b) => a.order - b.order);
        return `<div class="trial-block">
          <div class="trial-block-head">ซ้ำ/บล็อก ${fmtNum(b)}</div>
          <div class="trial-unit-grid">
            ${units.map(u => {
              const t = trialTreatment(tr, u.treatmentId) || {};
              return `<button class="trial-unit" style="--tr-color:${trialTreatmentColor(tr, u.treatmentId)}" onclick="App.modalTrialObs('${tr.id}', '${u.id}')">
                <b>${esc(t.code || "?")}</b>
                <span>${esc(t.name || "")}</span>
                <small>ตำแหน่ง ${esc(u.order)}${u.areaRai ? ' · '+fmtNum(u.areaRai)+' ไร่' : ''}</small>
              </button>`;
            }).join("")}
          </div>
        </div>`;
      }).join("")}
    </div>`;
}
let trialListFilter = { status: "active", q: "" };
function trialMeasurementDate(tr) {
  if (route.trialSection !== "compare") return route.trialDate || todayISO();
  const dates = [...new Set(trialObsForMetric(tr).map(o => o.date).filter(Boolean))].sort().reverse();
  return route.trialDate || dates[0] || todayISO();
}
function trialDayValues(tr, metricId, date) {
  const latest = new Map();
  trialObsForMetric(tr, metricId).filter(o => o.date === date).forEach(o => {
    if (!trialUnit(tr, o.unitId)) return;
    const prev = latest.get(o.unitId);
    if (!prev || (o.updatedAt || o.createdAt || 0) >= (prev.updatedAt || prev.createdAt || 0)) latest.set(o.unitId, o);
  });
  return latest;
}
function trialCoverage(tr) {
  if(trialSampling(tr)) {
    const total=(tr.units || []).length*trialSampleCount(tr)*trialMetrics(tr).length;
    const done=trialMetrics(tr).reduce((n,m)=>n+trialLatestValues(tr,m.id).reduce((sum,x)=>sum+(x.obs.samples || []).filter(value=>value!==null).length,0),0);
    return {total,done};
  }
  const total = (tr.units || []).length * trialMetrics(tr).length;
  const done = trialMetrics(tr).reduce((n, m) => n + trialLatestValues(tr, m.id).length, 0);
  return { total, done };
}
function trialComparableDayValues(tr, metricId, date) {
  const unit = trialUnitLabel(tr,metricId);
  return new Map([...trialDayValues(tr,metricId,date)].filter(([,obs]) => (!obs.unit || obs.unit === unit) && trialObservationValid(tr,obs)));
}
function trialWorkspaceFilters(tr, date) {
  if (route.trialSection === 'record') return '<div class="trial-entry-selection"><div class="field"><label for="trial_work_date">วันที่วัด</label><input id="trial_work_date" type="date" max="'+todayISO()+'" value="'+esc(date)+'" onchange="App.setTrialDate(this.value)"></div><fieldset class="trial-metric-picker"><legend>สิ่งที่วัดในวันที่เลือก</legend>'+trialMetrics(tr).map(m=>{
    const values=trialComparableDayValues(tr,m.id,date), sampling=trialSampling(tr);
    const done=sampling ? [...values.values()].reduce((sum,obs)=>sum+(obs.samples || []).filter(v=>v!==null).length,0) : values.size;
    const total=(tr.units || []).length*(sampling ? trialSampleCount(tr) : 1);
    return '<button type="button" class="trial-metric-choice" aria-pressed="'+(m.id===trialActiveMetricId(tr))+'" onclick="App.setTrialMetric(\''+m.id+'\')"><b>'+esc(m.name)+'</b><span>'+esc(m.unit)+' · '+done+'/'+total+(sampling ? ' จุดสุ่ม' : ' แปลง')+'</span></button>';
  }).join('')+'</fieldset></div>';
  return '<div class="trial-filter-bar"><div class="trial-work-filters"><div class="field"><label for="trial_work_metric">สิ่งที่วัด</label><select id="trial_work_metric" onchange="App.setTrialMetric(this.value)">' +
    trialMetrics(tr).map(m => '<option value="' + m.id + '" ' + (m.id === trialActiveMetricId(tr) ? 'selected' : '') + '>' + esc(m.name) + ' (' + esc(m.unit) + ')</option>').join('') +
    '</select></div>' + (route.trialSection === 'compare' ? '</div>' + trialRangeControls() : '<div class="field"><label for="trial_work_date">วันที่บันทึก</label><input id="trial_work_date" type="date" max="' + todayISO() + '" value="' + esc(date) + '" onchange="App.setTrialDate(this.value)"></div></div>') + '</div>';
}
function trialUnitGroups(tr, units) {
  const groups = new Map();
  for (const unit of units) {
    const name = trialSampling(tr) ? (unit.physicalPlot || 'แปลง ' + unit.block) : 'ซ้ำ ' + unit.block;
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(unit);
  }
  return [...groups].map(([name, units]) => ({name, units}));
}
function trialRecordPanel(tr, date) {
  const values = trialDayValues(tr, trialActiveMetricId(tr), date);
  const validValues = trialComparableDayValues(tr, trialActiveMetricId(tr), date);
  const units = (tr.units || []).slice().sort((a,b) => a.block-b.block || a.order-b.order);
  const missing=u=>!validValues.has(u.id) || (trialSampling(tr) && (validValues.get(u.id).samples || []).filter(v=>v!==null).length < trialSampleCount(tr));
  const left = units.filter(missing).length;
  const shown = route.trialMissingOnly ? units.filter(missing) : units;
  const sampled=trialSampling(tr) ? units.reduce((n,u)=>n+(validValues.get(u.id)?.samples || []).filter(v=>v!==null).length,0) : 0;
  return '<section class="trial-work-section trial-record-sheet"><div class="trial-section-head"><div><h2>' + esc(trialMetric(tr)) + ' <small>(' + esc(trialUnitLabel(tr)) + ')</small></h2><p>' + esc(dateLabel(date)) + ' · วัดแล้ว ' + (trialSampling(tr) ? sampled+'/'+(units.length*trialSampleCount(tr))+' จุดสุ่ม' : validValues.size + '/' + units.length + ' แปลง')+'</p></div>' +
    '<button class="btn btn-primary" onclick="App.modalTrialBatch(\'' + tr.id + '\')">' + ic("pencil") + ' กรอกค่าวัด</button></div>' +
    trialIssuesHtml(tr,[...values.values()].filter(obs=>!validValues.has(obs.unitId)).map(obs=>({obs,reason:trialObservationIssue(tr,obs,trialMetricById(tr,trialActiveMetricId(tr)))})))+
    '<div class="trial-record-tools"><label class="trial-check"><input type="checkbox" ' + (route.trialMissingOnly ? 'checked' : '') + ' onchange="App.trialMissingOnly(this.checked)"> เฉพาะแปลงที่ยังต้องกรอกหรือแก้ (' + left + ')</label></div>' +
    trialUnitGroups(tr, shown).map(group => '<section class="trial-record-group"><h3>' + esc(group.name) + '<small>' + group.units.length + ' แปลงย่อย</small></h3><div class="trial-record-rows">' + group.units.map(u => {
      const t = trialTreatment(tr, u.treatmentId) || {};
      const obs = values.get(u.id);
      return '<article class="trial-record-line" style="--tr-color:' + trialTreatmentColor(tr, u.treatmentId) + '"><div class="trial-record-identity"><b><span class="trial-record-code">' + esc(t.code || '?') + '</span> ' + esc(t.name || '') + '</b><small>' + esc(trialUnitDescription(tr,u)) + '</small></div><div class="trial-record-value"><strong>' + (obs ? (trialSampling(tr) ? '<small>เฉลี่ย </small>' : '')+fmtNum(obs.value) + ' <small>' + esc(obs.unit || trialUnitLabel(tr)) + '</small>' : '<small class="muted">ยังไม่วัด</small>') + '</strong>'+(trialSampling(tr) ? '<small>'+(obs?.samples || []).filter(v=>v!==null).length+'/'+trialSampleCount(tr)+' จุดสุ่ม</small>' : '')+'</div><button class="btn btn-icon btn-ghost" title="'+(obs ? 'แก้ไขค่าวัด / แนบรูป' : 'บันทึกค่าวัด / แนบรูป')+'" aria-label="' + (obs ? 'แก้ไข' : 'บันทึก') + ' ' + esc(t.code) + ' '+esc(trialUnitDescription(tr,u))+'" onclick="App.modalTrialObs(\'' + tr.id + '\',\'' + u.id + '\',\'' + (obs ? obs.id : '') + '\')">' + ic(obs ? 'pencil' : 'plus') + '</button></article>';
    }).join('') + '</div></section>').join('') + (!shown.length ? '<div class="trial-empty-state">' + ic("check") + '<b>ไม่มีแปลงที่รอบันทึกในตัวกรองนี้</b></div>' : '') +
    '</section><button class="btn btn-ghost" onclick="App.setTrialSection(\'history\')">'+ic('clock')+' ดูประวัติค่าวัด</button>';
}
function trialValidDate(date) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date || '') && Number.isFinite(Date.parse(date+'T12:00:00Z')) &&
    new Date(date+'T12:00:00Z').toISOString().slice(0,10) === date;
}
function trialDateInRange(date) {
  return (!route.trialRangeStart || date >= route.trialRangeStart) && (!route.trialRangeEnd || date <= route.trialRangeEnd);
}
function trialVisibleTreatments(tr) {
  const all = tr.treatments || [];
  const visible = all.filter(t => !(route.trialHiddenTreatments || []).includes(t.id));
  return visible.length ? visible : all;
}
function trialObservationIssue(tr, obs, metric) {
  if (!trialValidDate(obs.date)) return 'วันที่วัดไม่ถูกต้อง';
  if (obs.date > todayISO()) return 'วันที่วัดอยู่ในอนาคต';
  const unit=trialUnit(tr,obs.unitId);
  if (!unit) return 'ไม่พบแปลงย่อยเดิม กรุณาเลือกแปลงที่วัดจริง';
  if (!trialTreatment(tr,unit.treatmentId)) return 'ไม่พบสูตรของแปลงย่อยนี้';
  if (obs.unit && obs.unit !== metric.unit) return 'หน่วยเดิม '+obs.unit+' ไม่ตรงกับ '+metric.unit;
  if (obs.value == null || String(obs.value).trim()==='') return 'ยังไม่มีค่าวัด';
  try {
    trialValidateValue(Number(obs.value),metric,trialSampling(tr));
    if(Array.isArray(obs.samples))trialSampleValues(obs.samples,metric);
  } catch(error) { return error.message; }
  return '';
}
function trialIssuesHtml(tr, issues) {
  if (!issues.length) return '';
  return '<details class="trial-disclosure trial-data-issues"><summary>ค่าวัดที่ยังใช้เปรียบเทียบไม่ได้ '+issues.length+' รายการ</summary><ul>'+issues.map(({obs,reason})=>{
    const unit=trialUnit(tr,obs.unitId), treatment=unit && trialTreatment(tr,unit.treatmentId);
    const action='App.modalTrialObs('+[tr.id,obs.unitId,obs.id].map(id=>JSON.stringify(String(id || ''))).join(',')+')';
    return '<li><div><b>'+esc(trialValidDate(obs.date)?dateLabel(obs.date):obs.date || 'ไม่ระบุวันที่')+' · '+esc(treatment?.name || 'ไม่พบสูตรเดิม')+'</b><span>'+esc(reason)+'</span></div><button class="btn btn-outline btn-sm" onclick="'+esc(action)+'">'+ic('pencil')+' ตรวจแก้</button></li>';
  }).join('')+'</ul></details>';
}
function trialComparisonData(tr, metricId = trialActiveMetricId(tr)) {
  const metric = trialMetricById(tr, metricId);
  const byDay = new Map();
  const issues=[];
  let excluded = 0, duplicates = 0;
  // Resolve a unit/day once, then validate its latest value. Repeated dates are not independent replications.
  for (const obs of tr.observations || []) {
    if (obs.metricId ? obs.metricId !== metricId : trialObsMetricId(tr,obs) !== metricId) continue;
    if (!trialDateInRange(obs.date)) continue;
    if (!trialValidDate(obs.date) || obs.date > todayISO() || !trialUnit(tr,obs.unitId) ||
        !trialTreatment(tr,trialUnit(tr,obs.unitId).treatmentId)) { excluded++; issues.push({obs,reason:trialObservationIssue(tr,obs,metric)}); continue; }
    if (!byDay.has(obs.date)) byDay.set(obs.date,new Map());
    const day = byDay.get(obs.date), prev = day.get(obs.unitId);
    if (prev) duplicates++;
    if (!prev || (obs.updatedAt || obs.createdAt || 0) >= (prev.updatedAt || prev.createdAt || 0)) day.set(obs.unitId,obs);
  }
  const dates = [...byDay.keys()].sort();
  for (const values of byDay.values()) {
    for (const [id,obs] of values) {
      if ((obs.unit && obs.unit !== metric.unit) || obs.value === null || obs.value === undefined ||
          String(obs.value).trim() === '' || !Number.isFinite(Number(obs.value)) || !trialObservationValid(tr,obs)) { values.delete(id); excluded++; issues.push({obs,reason:trialObservationIssue(tr,obs,metric)}); }
    }
  }
  const series = trialVisibleTreatments(tr).map(t => {
    const units = (tr.units || []).filter(u => u.treatmentId === t.id);
    return { treatment:t, label:t.code, color:trialTreatmentColor(tr,t.id), expected:units.length, expectedSamples:trialSampling(tr) ? units.length*trialSampleCount(tr) : null,
      points:dates.map(date => {
        const values = units.filter(u => byDay.get(date).has(u.id)).map(u => Number(byDay.get(date).get(u.id).value));
        const sampledCount=trialSampling(tr) ? units.reduce((n,u)=>n+(byDay.get(date).get(u.id)?.samples || []).filter(v=>v!==null).length,0) : null;
        return { date, n:values.length, sampledCount, value:values.length ? mean(values) : null,
          sd:values.length > 1 ? sd(values) : null, values };
      }) };
  });
  return { metric, dates, series, byDay, excluded, duplicates, issues,
    count:series.reduce((sum,s)=>sum+s.points.reduce((n,p)=>n+p.n,0),0) };
}
function trialSnapshotDate(tr, data = trialComparisonData(tr)) {
  return data.dates.includes(route.trialSnapshotDate) ? route.trialSnapshotDate :
    data.dates.includes(route.trialDate) ? route.trialDate : data.dates[data.dates.length-1] || '';
}
function trialChartOptions(data) {
  return {unit:data.metric.unit,recordDateTicks:true,
    minValue:data.series.some(s=>s.points.some(p=>p.value!==null && p.value<0)) ? undefined : 0,
    dateLabel:d=>d.slice(8)+'/'+d.slice(5,7)+'/'+String(Number(d.slice(0,4))+543).slice(-2)};
}
function trialPairedChange(tr, treatmentId, first, last, data) {
  const a = data.byDay.get(first) || new Map(), b = data.byDay.get(last) || new Map();
  const units = (tr.units || []).filter(u => u.treatmentId === treatmentId && a.has(u.id) && b.has(u.id));
  const before = units.map(u => Number(a.get(u.id).value)), after = units.map(u => Number(b.get(u.id).value));
  return { n:units.length, before:mean(before), after:mean(after), change:mean(after)-mean(before) };
}
function trialRangeControls() {
  return '<form class="trial-range-form" onsubmit="return App.applyTrialRange(event)"><div class="field"><label for="trial_range_start">ตั้งแต่วันที่</label><input id="trial_range_start" name="start" type="date" max="'+todayISO()+'" value="'+esc(route.trialRangeStart || '')+'"></div><div class="field"><label for="trial_range_end">ถึงวันที่</label><input id="trial_range_end" name="end" type="date" max="'+todayISO()+'" value="'+esc(route.trialRangeEnd || '')+'"></div><button class="btn btn-outline" type="submit">ดูช่วงนี้</button><button type="button" class="btn btn-ghost" onclick="App.clearTrialRange()">ตลอดการทดลอง</button></form>';
}
function trialComparisonTable(data) {
  return '<div class="trial-comparison-table-wrap trial-matrix-scroll" tabindex="0" role="region" aria-label="ตารางเปรียบเทียบทุกวันที่วัด"><table class="trial-comparison-table trial-matrix"><caption>ค่าเฉลี่ย ('+esc(data.metric.unit)+') · n = จำนวนแปลงที่วัด / แปลงทั้งหมด</caption><thead><tr><th scope="col">วันที่วัด</th>'+data.series.map(s=>'<th scope="col"><span class="trial-dot" style="background:'+s.color+'"></span>'+esc(s.label)+'<small>'+esc(s.treatment.name)+'</small></th>').join('')+'</tr></thead><tbody>'+
    data.dates.map((d,i)=>'<tr><th scope="row">'+esc(dateLabel(d))+'</th>'+data.series.map(s=>{
      const p=s.points[i];
      return '<td>'+(p.n ? '<b>'+fmtNum(p.value.toFixed(2))+'</b>' : '<span class="muted">ยังไม่วัด</span>')+'<small>n='+p.n+'/'+s.expected+'</small>'+(s.expectedSamples ? '<small>จุดสุ่ม '+p.sampledCount+'/'+s.expectedSamples+'</small>' : '')+'</td>';
    }).join('')+'</tr>').join('')+'</tbody></table></div>';
}
function trialComparePanel(tr) {
  const data=trialComparisonData(tr), date=trialSnapshotDate(tr,data);
  const rows=data.series.map(s=>({...s,point:s.points.find(p=>p.date===date)}));
  const first=data.dates.includes(route.trialBaselineDate) ? route.trialBaselineDate : data.dates[0];
  const missing=rows.reduce((n,s)=>n+s.expected-(s.point?.n || 0),0);
  const options=selected=>data.dates.map(d=>'<option value="'+d+'" '+(selected===d ? 'selected' : '')+'>'+esc(dateLabel(d))+'</option>').join('');
  return '<section class="trial-work-section trial-results"><div class="trial-section-head"><div><h2>ผลตลอดการทดลอง</h2><p>'+esc(trialMetric(tr))+' ('+esc(trialUnitLabel(tr))+') · '+(data.dates.length ? esc(dateLabel(data.dates[0]))+' ถึง '+esc(dateLabel(data.dates[data.dates.length-1])) : 'ยังไม่มีวันที่วัด')+'</p></div><div class="trial-export-actions"><button class="btn btn-outline" onclick="App.exportTrialSummaryCsv(\''+tr.id+'\')" '+(!data.dates.length ? 'disabled' : '')+'>'+ic('download')+' สรุป CSV</button><button class="btn btn-ghost" onclick="App.exportTrialCsv(\''+tr.id+'\')">'+ic('download')+' ข้อมูลดิบทั้งหมด</button></div></div>'+
    trialSamplingNotice(tr)+
    '<div class="trial-results-meta"><div><b>'+data.dates.length+'</b><span>วันที่เก็บข้อมูล</span></div><div><b>'+data.count+'</b><span>ค่าวัดที่ใช้เปรียบเทียบ</span></div><div><b>'+data.series.length+'</b><span>สูตรที่แสดง</span></div></div>'+
    '<fieldset class="trial-series-picker"><legend>สูตร / วิธีที่เปรียบเทียบ</legend>'+(tr.treatments || []).map(t=>'<label><input type="checkbox" '+(data.series.some(s=>s.treatment.id===t.id) ? 'checked' : '')+' onchange="App.toggleTrialSeries(\''+t.id+'\',this.checked)"><span class="trial-dot" style="background:'+trialTreatmentColor(tr,t.id)+'"></span><b>'+esc(t.code)+'</b> '+esc(t.name)+'</label>').join('')+'</fieldset>'+
    trialIssuesHtml(tr,data.issues)+
    (data.duplicates ? '<p class="trial-evidence-note">พบข้อมูลซ้ำแปลง/วัน '+data.duplicates+' รายการ ใช้รายการที่แก้ไขล่าสุดในการคำนวณ โดยเก็บข้อมูลเดิมทั้งหมดไว้</p>' : '')+
    (data.count ? '<figure class="trial-trend-figure"><figcaption>แนวโน้มแต่ละสูตร <span>'+esc(data.metric.unit)+'</span></figcaption><div class="trial-series-chart" data-trial-series="'+tr.id+'"></div></figure><p class="trial-evidence-note">แต่ละจุดเป็นค่าเฉลี่ยของแปลงที่วัดในวันนั้น ช่องว่างคือไม่มีค่าวัด ไม่ใช่ศูนย์</p>' :
      '<div class="trial-empty-state">'+ic('chart')+'<b>ยังไม่มีค่าวัดที่เปรียบเทียบได้ในช่วงนี้</b><button class="btn btn-outline" onclick="App.clearTrialRange()">ดูตลอดการทดลอง</button><button class="btn btn-primary" onclick="App.setTrialSection(\'record\')">บันทึกผล</button></div>')+
    '</section>'+
    (data.dates.length ? '<section class="trial-work-section"><div class="trial-section-head"><h2>เปรียบเทียบทุกวันที่วัด</h2><span class="muted">'+data.dates.length+' วัน</span></div>'+trialComparisonTable(data)+'</section>'+
    '<details class="trial-disclosure trial-statistics-disclosure" '+(route.trialStatisticsOpen ? 'open' : '')+' ontoggle="App.setTrialStatisticsOpen(this.open)"><summary>สถิติรายวันและการเปลี่ยนแปลง</summary><section class="trial-work-section"><div class="trial-snapshot-controls"><div class="field"><label for="trial_snapshot_date">วันที่ดูรายละเอียด</label><select id="trial_snapshot_date" onchange="App.setTrialSnapshotDate(this.value)">'+options(date)+'</select></div><div class="field"><label for="trial_baseline_date">เทียบการเปลี่ยนแปลงจาก</label><select id="trial_baseline_date" onchange="App.setTrialBaselineDate(this.value)">'+options(first)+'</select></div></div>'+
    '<div class="trial-detail-split"><div class="trial-comparison-table-wrap" tabindex="0" role="region" aria-label="สถิติค่าวัด"><table class="trial-comparison-table trial-statistics"><caption>'+esc(dateLabel(date))+' · '+esc(data.metric.unit)+'</caption><thead><tr><th scope="col">สูตร / วิธี</th><th scope="col">วัดแล้ว</th><th scope="col">เฉลี่ย</th><th scope="col">SD</th><th scope="col">ต่ำสุด–สูงสุด</th></tr></thead><tbody>'+rows.map(s=>{
      const p=s.point;
      return '<tr><th scope="row"><span class="trial-dot" style="background:'+s.color+'"></span>'+esc(s.label)+'<small>'+esc(s.treatment.name)+'</small></th><td>'+p.n+'/'+s.expected+'</td><td>'+(p.n ? fmtNum(p.value.toFixed(2)) : '—')+'</td><td>'+(p.sd !== null ? fmtNum(p.sd.toFixed(2)) : '—')+'</td><td>'+(p.n ? fmtNum(Math.min(...p.values))+'–'+fmtNum(Math.max(...p.values)) : '—')+'</td></tr>';
    }).join('')+'</tbody></table></div><div class="trial-snapshot-chart" data-trial-snapshot="'+tr.id+'"></div></div>'+
    (missing ? '<p class="trial-data-warning">ยังขาดค่าวัด '+missing+' แปลงในวันที่ดูรายละเอียด</p>' : '')+
    (first && first < date ? '<div class="trial-comparison-table-wrap" tabindex="0" role="region" aria-label="การเปลี่ยนแปลงแปลงเดิม"><table class="trial-comparison-table trial-statistics"><caption>การเปลี่ยนแปลง '+esc(dateLabel(first))+' → '+esc(dateLabel(date))+' · ใช้เฉพาะแปลงเดิมที่มีค่าวัดทั้งสองวัน</caption><thead><tr><th scope="col">สูตร / วิธี</th><th scope="col">แปลงที่จับคู่</th><th scope="col">ก่อน</th><th scope="col">หลัง</th><th scope="col">เปลี่ยนแปลง</th></tr></thead><tbody>'+data.series.map(s=>{
      const p=trialPairedChange(tr,s.treatment.id,first,date,data);
      return '<tr><th scope="row">'+esc(s.label)+'</th><td>'+p.n+'</td><td>'+(p.n ? fmtNum(p.before.toFixed(2)) : '—')+'</td><td>'+(p.n ? fmtNum(p.after.toFixed(2)) : '—')+'</td><td>'+(p.n ? (p.change>0 ? '+' : '')+fmtNum(p.change.toFixed(2)) : '—')+'</td></tr>';
    }).join('')+'</tbody></table></div>' : '<p class="trial-evidence-note">เลือกวันเริ่มเปรียบเทียบก่อนวันที่ดูรายละเอียดเพื่อดูการเปลี่ยนแปลง</p>')+
    '<p class="trial-evidence-note">SD แสดงการกระจายระหว่างแปลงในวันเดียวกัน ค่าสูงหรือต่ำไม่ใช่ข้อสรุปว่าสูตรใดดีกว่า ข้อมูลนี้ยังไม่ทดสอบนัยสำคัญทางสถิติ</p></section></details>' : '')+
    '<section class="trial-work-section"><div class="trial-section-head"><h2>รูปประจำสูตร / วิธี</h2><button class="btn btn-ghost" onclick="App.setTrialSection(\'history\')">'+ic('camera')+' ประวัติและรูปค่าวัด</button></div>'+trialTreatmentPhotosHtml(tr)+'</section>';
}
function trialHistoryPanel(tr) {
  const filtered=route.trialRangeStart || route.trialRangeEnd || route.trialTreatmentId || route.trialPhotosOnly;
  return '<section class="trial-work-section"><div class="trial-section-head"><h2>ประวัติตามวันที่วัด</h2><button class="btn btn-outline" onclick="App.exportTrialCsv(\''+tr.id+'\')">'+ic('download')+' ข้อมูลดิบทั้งหมด</button></div><div class="field"><label for="trial_history_metric">สิ่งที่วัด</label><select id="trial_history_metric" onchange="App.setTrialHistoryMetric(this.value)"><option value="all">ทุกค่าวัด</option>'+trialMetrics(tr).map(m=>'<option value="'+esc(m.id)+'" '+(route.trialHistoryMetric===m.id ? 'selected' : '')+'>'+esc(m.name)+' ('+esc(m.unit)+')</option>').join('')+'</select></div><details class="trial-disclosure" '+(filtered ? 'open' : '')+'><summary>กรองวันที่ / สูตร / รูป'+(filtered ? ' · มีตัวกรอง' : '')+'</summary>'+trialRangeControls()+trialTreatmentFilterHtml(tr)+'<label class="trial-check"><input type="checkbox" '+(route.trialPhotosOnly ? 'checked' : '')+' onchange="App.setTrialPhotosOnly(this.checked)"> เฉพาะรายการที่มีรูป</label></details>'+trialTimelineHtml(tr,true)+'</section>';
}
App.applyTrialRange = function(e) {
  e.preventDefault();
  const start=e.target.elements.start.value, end=e.target.elements.end.value;
  if ((start && (!trialValidDate(start) || start>todayISO())) || (end && (!trialValidDate(end) || end>todayISO())) || (start && end && start>end)) { toast('ตรวจช่วงวันที่: วันเริ่มต้องไม่เกินวันสิ้นสุดและวันนี้'); return false; }
  route.trialRangeStart=start; route.trialRangeEnd=end; route.trialSnapshotDate=''; route.trialBaselineDate='';
  render(); return false;
};
App.clearTrialRange = function() { route.trialRangeStart='';route.trialRangeEnd='';route.trialSnapshotDate='';route.trialBaselineDate='';render(); };
App.toggleTrialSeries = function(id,on) {
  const tr=trialById(S,route.trialId); if(!tr || !trialTreatment(tr,id)) return;
  if (!on && trialVisibleTreatments(tr).length<=1) { toast('เลือกอย่างน้อย 1 สูตร'); render(); return; }
  route.trialHiddenTreatments=on ? (route.trialHiddenTreatments || []).filter(x=>x!==id) : [...(route.trialHiddenTreatments || []),id];
  render();
};
App.setTrialSnapshotDate = function(date) { route.trialSnapshotDate=date;render(); };
App.setTrialStatisticsOpen = function(on) { route.trialStatisticsOpen=!!on; if(on) drawCharts(); };
App.setTrialBaselineDate = function(date) { route.trialBaselineDate=date;render(); };
App.setTrialHistoryMetric = function(id) { route.trialHistoryMetric=id;render(); };
App.setTrialPhotosOnly = function(on) { route.trialPhotosOnly=!!on;render(); };
function trialSummaryCsv(tr) {
  const data=trialComparisonData(tr);
  const rows=[['งานทดลอง','ตัวชี้วัด','หน่วย','วันที่','สูตร','ชื่อสูตร','แปลงที่วัด','แปลงทั้งหมด','เฉลี่ย','SD','ต่ำสุด','สูงสุด']];
  if(trialSampling(tr)) rows[0].push('จุดสุ่มที่วัด','จุดสุ่มตามแผน','วิธีเก็บข้อมูล');
  data.series.forEach(s=>s.points.forEach(p=>rows.push([tr.name,data.metric.name,data.metric.unit,p.date,s.label,s.treatment.name,p.n,s.expected,p.value ?? '',p.sd ?? '',p.n ? Math.min(...p.values) : '',p.n ? Math.max(...p.values) : '',...(trialSampling(tr) ? [p.sampledCount,s.expectedSamples,'สุ่มภายในพื้นที่ ไม่ใช่ซ้ำอิสระ'] : [])])));
  return '\uFEFF'+rows.map(row=>row.map(value=>'"'+String(value ?? '').replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')+'"').join(',')).join('\r\n');
}
App.exportTrialSummaryCsv = function(id) {
  const tr=trialById(S,id);if(!tr)return;
  const url=URL.createObjectURL(new Blob([trialSummaryCsv(tr)],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='trial-summary-'+id+'-'+todayISO()+'.csv';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function trialPlanPanel(tr) {
  const status = tr.status === 'done';
  const hasMix = (tr.treatments || []).some(t => trialIngredients(t).some(item => item.rate));
  return '<section class="trial-work-section"><div class="trial-section-head"><h2>แผนทดลอง</h2><button class="btn btn-outline" onclick="App.modalTrial(\'\',\'' + tr.id + '\')">' + ic("pencil") + ' แก้ไขแผน</button></div>' +
    trialPlanHtml(tr) + '</section><section class="trial-work-section"><div class="trial-section-head"><div><h2>ผังและพื้นที่</h2><p>' + (tr.units || []).length + ' แปลงย่อย · ' + (trialSampling(tr) ? 'แบ่งพื้นที่ตามแปลงจริง' : trialLayoutMode(tr) === 'manual' ? 'จัดผังเอง' : 'สุ่มในแต่ละซ้ำ') + '</p></div><div class="row"><button class="btn btn-outline" onclick="App.modalTrialLayout(\'' + tr.id + '\')">' + ic("map") + ' จัดผัง</button><button class="btn btn-ghost" onclick="App.modalTrialAreas(\'' + tr.id + '\')">' + ic("pencil") + ' พื้นที่</button></div></div>' +
    trialLayoutHtml(tr) + '</section>' +
    (hasMix ? '<details class="trial-disclosure"><summary>ปริมาณสารตามพื้นที่</summary>' + trialMixTableHtml(tr) + '</details>' : '') +
    (tr.note ? '<section class="trial-work-section"><h2>หมายเหตุ</h2><p class="td-note-body">' + esc(tr.note) + '</p></section>' : '') +
    '<details class="trial-disclosure trial-management"><summary>' + ic("settings") + ' จัดการงานทดลอง</summary><div class="trial-management-actions">' +
    '<button class="btn btn-outline" onclick="App.setTrialStatus(\'' + tr.id + '\',\'' + (status ? 'active' : 'done') + '\')">' + ic(status ? 'refresh' : 'check') + (status ? ' เปิดทดลองต่อ' : ' ปิดงานทดลอง') + '</button>' +
    (trialSampling(tr) ? '' : '<button class="btn btn-ghost" ' + ((tr.observations || []).length ? 'disabled title="มีค่าวัดแล้ว จึงไม่สามารถสุ่มผังใหม่"' : '') + ' onclick="App.randomizeTrial(\'' + tr.id + '\')">' + ic("refresh") + ' สุ่มผังใหม่</button>') +
    '<button class="btn btn-danger-soft" onclick="App.deleteTrial(\'' + tr.id + '\')">' + ic("trash") + ' ลบงานทดลอง</button></div></details>';
}
function trialJourneyHtml(tr) {
  const progress = trialCoverage(tr);
  const measured = progress.done > 0;
  const complete = progress.total > 0 && progress.done >= progress.total;
  const steps = [
    {label:"ตั้งแผนทดลอง", detail:`${(tr.treatments || []).length} สูตร / วิธี`, complete:true},
    {label:"จัดแปลงย่อย", detail:`${(tr.units || []).length} แปลงย่อย`, complete:(tr.units || []).length > 0},
    {label:"เก็บค่าวัด", detail:`${progress.done}/${progress.total} ช่องที่มีค่าล่าสุด`, complete},
    {label:"สรุปและปิดงาน", detail:tr.status === "done" ? "ปิดงานทดลองแล้ว" : measured ? "ดูผลที่บันทึกไว้ได้" : "รอข้อมูลค่าวัด", complete:tr.status === "done"}
  ];
  return `<section class="card work-journey trial-journey" aria-label="ขั้นตอนงานทดลอง"><div class="work-journey-head"><div><h2>เส้นทางงานทดลอง</h2><p>ความครบของค่าวัดดูจากค่าล่าสุดของแต่ละจุด ซึ่งอาจบันทึกคนละวัน</p></div></div>
    <ol class="work-journey-steps">${steps.map((step,i) => `<li class="${step.complete ? "complete" : "waiting"}"><span class="work-journey-mark">${step.complete ? ic("check") : i+1}</span><span><b>${step.label}</b><small>${esc(step.detail)}</small></span></li>`).join("")}</ol>
    ${tr.status !== "done" ? `<button class="work-journey-next" onclick="App.setTrialSection('${measured ? "compare" : "record"}')"><span><b>${measured ? "ดูผลที่บันทึก" : "เริ่มกรอกค่าวัด"}</b><small>${measured ? "ตรวจแนวโน้มและความครบของข้อมูล" : "บันทึกหลายแปลงได้ในครั้งเดียว"}</small></span>${ic("chevron")}</button>` : ""}</section>`;
}
function renderTrialDetail(tr) {
  const section = ['record','compare','history','plan'].includes(route.trialSection) ? route.trialSection : 'record';
  const date = trialMeasurementDate(tr);
  return '<div class="trial-workspace"><button class="btn btn-ghost trial-back" onclick="App.closeTrial()">' + ic("chevron") + ' งานทดลองทั้งหมด</button>' +
    '<header class="trial-work-header"><div><div class="trial-work-eyebrow">' + esc(trialPlotName(tr)) + (tr.crop ? ' · ' + esc(tr.crop) : '') + '</div><h1>' + esc(tr.name) + '</h1><p>' + (tr.treatments || []).length + ' สูตร / วิธี · ' + (tr.units || []).length + ' แปลงย่อย' + (tr.startDate ? ' · เริ่ม ' + esc(dateLabel(tr.startDate)) : '') + '</p></div>' + trialStatusBadge(tr) + '</header>' + trialJourneyHtml(tr) +
    '<div class="trial-work-tabs" role="tablist" aria-label="งานทดลอง">' +
    [['compare','ผลการทดลอง','chart'],['record','กรอกค่าวัด','pencil'],['history','ประวัติ','clock'],['plan','ตั้งค่าการทดลอง','map']].map(([key,label,icon]) => '<button id="trialTab_' + key + '" role="tab" aria-selected="' + (section===key) + '" aria-controls="trialWorkPanel" tabindex="' + (section===key ? '0' : '-1') + '" onkeydown="App.trialTabKey(event,\'' + key + '\')" onclick="App.setTrialSection(\'' + key + '\')">' + ic(icon) + ' ' + label + '</button>').join('') +
    '</div><div id="trialWorkPanel" role="tabpanel" aria-labelledby="trialTab_' + section + '">' +
    (['compare','record'].includes(section) ? trialWorkspaceFilters(tr,date) : '') +
    (section === 'compare' ? trialComparePanel(tr) : section === 'plan' ? trialPlanPanel(tr) + '<details class="trial-disclosure"><summary>รายละเอียดแปลงย่อยและพื้นที่</summary>' + trialAreaHtml(tr) + '</details>' : section === 'history' ? trialHistoryPanel(tr) : trialRecordPanel(tr,date)) + '</div></div>';
}
function renderTrialsTab() {
  const selected = trialById(S, route.trialId);
  if (selected) return renderTrialDetail(selected);
  const all = (S.trials || []).slice().sort((a,b) => String(b.startDate || '').localeCompare(String(a.startDate || '')));
  const q = trialListFilter.q.trim().toLowerCase();
  const trials = all.filter(tr => (trialListFilter.status === 'all' || (tr.status === 'done' ? 'done' : 'active') === trialListFilter.status) && (!q || [tr.name,trialPlotName(tr),tr.crop].join(' ').toLowerCase().includes(q)));
  return '<div class="trial-workspace"><div class="trial-section-head"><div><h1>งานทดลอง</h1><p>' + all.filter(tr=>tr.status !== 'done').length + ' งานกำลังดำเนินการ</p></div><button class="btn btn-primary" onclick="App.modalTrial()">' + ic("plus") + ' สร้างงานทดลอง</button></div>' +
    (all.length ? '<div class="trial-list-tools"><div class="trial-list-status">' + [['active','กำลังทดลอง'],['done','ปิดแล้ว'],['all','ทั้งหมด']].map(([k,label]) => '<button class="quick-filter ' + (trialListFilter.status===k ? 'active' : '') + '" onclick="App.filterTrials(\'' + k + '\')">' + label + '</button>').join('') + '</div><input id="trialSearch" type="search" aria-label="ค้นหางานทดลอง" placeholder="ค้นหางานทดลองหรือแปลง" value="' + esc(trialListFilter.q) + '" oninput="App.searchTrials(this.value)"></div>' : '') +
    '<div class="trial-list-grid">' + trials.map(tr => {
      const progress=trialCoverage(tr);
      const last=(tr.observations || []).map(o=>o.date).filter(Boolean).sort().pop();
      return '<article class="card trial-list-card"><button class="card-open" onclick="App.openTrial(\'' + tr.id + '\')"><div class="trial-list-card-head">' + trialStatusBadge(tr) + '<span>' + esc(trialPlotName(tr)) + '</span></div><h2>' + esc(tr.name) + '</h2><p>' + (tr.treatments || []).length + ' สูตร / วิธี · ' + (tr.units || []).length + ' แปลงย่อย</p><div class="trial-list-progress"><span>ช่องที่มีค่าวัดล่าสุด</span><b>' + progress.done + '/' + progress.total + '</b></div><progress value="' + progress.done + '" max="' + (progress.total || 1) + '" aria-label="ช่องที่มีค่าวัดล่าสุด"></progress><p>รวม '+trialMetrics(tr).length+' ตัวชี้วัด · ใช้ค่าล่าสุดรายจุด อาจคนละวัน</p><p>' + (last ? 'บันทึกล่าสุด ' + esc(dateLabel(last)) : 'ยังไม่มีค่าวัด') + '</p></button><div class="trial-list-card-actions"><button class="btn btn-ghost" onclick="App.openTrial(\'' + tr.id + '\',\'compare\')">' + ic("chart") + ' ดูผล</button><button class="btn btn-primary" onclick="App.openTrial(\'' + tr.id + '\',\'record\')">' + ic("pencil") + ' บันทึกผล</button></div></article>';
    }).join('') + '</div>' + (!trials.length ? '<div class="trial-empty-state">' + ic("search") + '<b>' + (all.length ? 'ไม่พบงานทดลองในตัวกรองนี้' : 'ยังไม่มีงานทดลอง') + '</b>' + (all.length ? '<button class="btn btn-ghost" onclick="App.clearTrialFilters()">ล้างตัวกรอง</button>' : '') + '</div>' : '') + '</div>';
}
App.setTrialSection = function(section) {
  if (!['record','compare','history','plan'].includes(section)) return;
  route.trialSection = section;
  route.trialMissingOnly = false;
  render();
  document.getElementById('trialTab_' + section)?.focus({preventScroll:true});
};
App.trialTabKey = function(e,section) {
  if(e.ctrlKey || e.metaKey || e.altKey) return;
  const keys=['compare','record','history','plan'];
  let i=keys.indexOf(section);
  if(e.key==='ArrowRight') i=(i+1)%keys.length;
  else if(e.key==='ArrowLeft') i=(i+keys.length-1)%keys.length;
  else if(e.key==='Home') i=0;
  else if(e.key==='End') i=keys.length-1;
  else return;
  e.preventDefault(); App.setTrialSection(keys[i]);
};
App.setTrialDate = function(date) {
  if (!trialValidDate(date) || date > todayISO()) { toast('เลือกวันที่ไม่เกินวันนี้'); render(); return; }
  route.trialDate=date; render();
};
App.trialMissingOnly = function(on) { route.trialMissingOnly=!!on; render(); };
App.filterTrials = function(status) { trialListFilter.status=status; render(); };
App.clearTrialFilters = function() { trialListFilter={status:'all',q:''}; render(); };
App.searchTrials = function(q) {
  trialListFilter.q=q;
  const pos=document.getElementById('trialSearch')?.selectionStart;
  render();
  const el=document.getElementById('trialSearch');
  el?.focus();
  if(pos != null) { try { el.setSelectionRange(pos,pos); } catch (_) {} }
};
function trialBatchChanges(tr, metricId, date, entries) {
  const metric=trialMetrics(tr).find(m=>m.id===metricId);
  if(!metric) throw new Error('ไม่พบตัวชี้วัด');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > todayISO() || !Number.isFinite(Date.parse(date+'T12:00:00Z')) || new Date(date+'T12:00:00Z').toISOString().slice(0,10) !== date) throw new Error('วันที่วัดไม่ถูกต้อง');
  const existing=trialDayValues(tr,metricId,date);
  const seen=new Set();
  const changes=[];
  for(const entry of entries) {
    const samples=trialSampling(tr) ? trialSampleValues(entry.samples,metric) : null;
    if(samples && samples.length !== trialSampleCount(tr)) throw new Error('จำนวนช่องจุดสุ่มไม่ตรงกับแผนทดลอง');
    const measured=samples?.filter(value=>value !== null);
    const raw=samples ? (measured.length ? String(mean(measured)) : '') : String(entry.value ?? '').trim();
    if(!raw) continue;
    if(!trialUnit(tr,entry.unitId) || seen.has(entry.unitId)) throw new Error('แปลงย่อยไม่ถูกต้องหรือซ้ำ');
    seen.add(entry.unitId);
    const value=Number(raw);
    trialValidateValue(value,metric,!!samples);
    const prev=existing.get(entry.unitId);
    // Updating a day's value keeps its photos, notes and identity.
    if(prev && prev.unit && prev.unit !== metric.unit) throw new Error(trialUnitDescription(tr,trialUnit(tr,entry.unitId))+': หน่วยของค่าวัดเดิมไม่ตรงกับตัวชี้วัด กรุณาตรวจรายการเดิมก่อน');
    if(prev && Number(prev.value)===value && (!samples || JSON.stringify(prev.samples)===JSON.stringify(samples))) continue;
    changes.push({...prev,...(samples ? {samples} : {}),id:prev?.id || uid(),date,unitId:entry.unitId,metricId,metric:metric.name,value,unit:metric.unit,photos:prev?.photos || [],note:prev?.note || '',createdAt:prev?.createdAt || Date.now(),updatedAt:Date.now()});
  }
  return changes;
}
function applyTrialBatch(tr,changes) {
  const observations=(tr.observations || []).slice();
  for(const change of changes) {
    const i=observations.findIndex(o=>o.id===change.id);
    if(i<0) observations.push(change); else observations[i]=change;
  }
  tr.observations=observations; tr.updatedAt=Date.now();
}
App.modalTrialBatch = function(id) {
  const tr=trialById(S,id); if(!tr) return;
  const date=trialMeasurementDate(tr), metricId=trialActiveMetricId(tr);
  const values=trialDayValues(tr,metricId,date);
  const metric=trialMetricById(tr,metricId), kind=trialMetricKind(metric);
  openModal('<button class="modal-x" onclick="App.closeModal()">✕</button><h3>กรอก'+esc(metric.name)+' ('+esc(metric.unit)+')</h3><p class="modal-sub">' + esc(tr.name) + '</p><div class="trial-batch-context"><b>'+esc(dateLabel(date))+'</b><output id="trialBatchProgress" aria-live="polite"></output></div><form class="trial-batch-form" oninput="App.updateTrialBatchProgress(this)" onsubmit="return App.saveTrialBatch(event,\'' + tr.id + '\',\'' + metricId + '\',\'' + date + '\')"><div class="trial-batch-list">' +
    trialUnitGroups(tr, (tr.units || []).slice().sort((a,b)=>a.block-b.block || a.order-b.order)).map(group=>'<section class="trial-batch-group"><h4>'+esc(group.name)+'</h4>'+group.units.map(u=>{
      const t=trialTreatment(tr,u.treatmentId)||{}, obs=values.get(u.id);
      if(trialSampling(tr)) return '<details class="trial-batch-fold" '+(u.id===tr.units[0]?.id?'open':'')+'><summary>'+esc(t.code)+' · '+esc(t.name)+'<small>'+esc(trialUnitDescription(tr,u))+'</small><span data-sample-progress></span></summary><section class="trial-sampling-batch">'+trialSampleFields(tr,obs,u.id)+'<button type="button" class="btn btn-outline" onclick="App.nextTrialArea(this)">พื้นที่ถัดไป '+ic('chevron')+'</button></section></details>';
      return '<div class="trial-batch-row" style="--tr-color:'+trialTreatmentColor(tr,u.treatmentId)+'"><label for="trialBatch_'+u.id+'"><b>'+esc(t.code)+' '+esc(t.name)+'</b><span>'+esc(trialUnitDescription(tr,u))+'</span></label><input id="trialBatch_'+u.id+'" data-trial-batch="'+u.id+'" type="number" step="'+(kind==='count'?'1':'any')+'" '+(kind!=='number'?'min="0"':'')+' inputmode="decimal" placeholder="ยังไม่วัด" value="'+(obs ? esc(obs.value) : '')+'"><span>'+esc(metric.unit)+'</span></div>';
    }).join('')+'</section>').join('') + '</div><p class="trial-evidence-note">'+(trialSampling(tr) ? 'ช่องว่างคือจุดที่ยังไม่วัด หากเว้นว่างทั้งพื้นที่จะไม่เปลี่ยนข้อมูลเดิม' : 'ช่องว่างจะไม่บันทึกหรือเปลี่ยนค่าเดิม')+'</p><p id="trialBatchError" class="trial-data-warning" role="alert" hidden></p><div class="modal-actions"><button type="button" class="btn btn-ghost" onclick="App.closeModal()">ยกเลิก</button><button type="submit" class="btn btn-primary">'+ic("save")+' บันทึกค่าวัด</button></div></form>');
  App.updateTrialBatchProgress(document.querySelector('.trial-batch-form'));
};
App.updateTrialBatchProgress = function(form) {
  if(!form) return;
  const inputs=[...form.querySelectorAll('[data-trial-batch], [data-sample-value]')];
  const filled=inputs.filter(input=>input.value.trim()!=='' && input.validity.valid).length;
  const progress=document.getElementById('trialBatchProgress');
  if(progress) progress.textContent='มีค่า '+filled+'/'+inputs.length+' ช่อง';
  for(const area of form.querySelectorAll('.trial-batch-fold')) {
    const points=[...area.querySelectorAll('[data-sample-value]')];
    area.querySelector('[data-sample-progress]').textContent=points.filter(input=>input.value.trim()!=='' && input.validity.valid).length+'/'+points.length+' จุด';
  }
  const error=document.getElementById('trialBatchError');
  if(error) error.hidden=true;
};
App.nextTrialArea = function(btn) {
  const areas=[...document.querySelectorAll('.trial-batch-fold')];
  const index=areas.indexOf(btn.closest('.trial-batch-fold'));
  if(index===areas.length-1) { btn.closest('.modal').querySelector('button[type="submit"]').focus(); return; }
  areas.forEach((el,i)=>{el.open=i===index+1;});
  areas[index+1].scrollIntoView({block:'start',behavior:(typeof AppAppearance !== 'undefined' ? AppAppearance.scrollBehavior() : 'auto')});areas[index+1].querySelector('summary').focus({preventScroll:true});
};
App.saveTrialBatch = function(e,id,metricId,date) {
  e.preventDefault();
  const tr=trialById(S,id); if(!tr) return false;
  try {
    const entries=trialSampling(tr) ? Array.from(e.target.querySelectorAll('[data-sample-unit]')).map(el=>({unitId:el.dataset.sampleUnit,samples:Array.from(el.querySelectorAll('[data-sample-value]')).map(input=>input.value)})) : Array.from(e.target.querySelectorAll('[data-trial-batch]')).map(el=>({unitId:el.dataset.trialBatch,value:el.value}));
    const changes=trialBatchChanges(tr,metricId,date,entries);
    if(!changes.length) { toast('ยังไม่มีค่าวัดใหม่หรือค่าที่เปลี่ยน'); return false; }
    applyTrialBatch(tr,changes); saveState(S); closeModal(); render(); toast('บันทึกค่าวัดแล้ว '+changes.length+' แปลง');
  } catch(err) { const error=document.getElementById('trialBatchError'); if(error) { error.textContent=err.message; error.hidden=false; } toast(err.message); }
  return false;
};
function trialCsv(tr) {
  const rows=[['งานทดลอง','วันที่','สูตร','ชื่อสูตร','แปลงย่อย',trialSampling(tr) ? 'แปลงจริง' : 'ซ้ำ','ตัวชี้วัด','ค่า','หน่วย','หมายเหตุ','จุดสุ่ม']];
  (tr.observations || []).slice().sort((a,b)=>String(a.date).localeCompare(String(b.date))).forEach(o=>{
    const u=trialUnit(tr,o.unitId), t=u && trialTreatment(tr,u.treatmentId);
    const base=[tr.name,o.date,t?.code || '',t?.name || '',u?.label || (u ? 'แปลง '+u.order : ''),trialSampling(tr) ? u?.physicalPlot || '' : u?.block || '',o.metric || trialMetric(tr,trialObsMetricId(tr,o))];
    if(Array.isArray(o.samples)) o.samples.forEach((value,i)=>rows.push([...base,value ?? '',o.unit || '',o.note || '',i+1]));
    else rows.push([...base,o.value,o.unit || '',o.note || '','']);
  });
  return '\uFEFF'+rows.map(row=>row.map(value=>'"'+String(value ?? '').replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')+'"').join(',')).join('\r\n');
}
App.exportTrialCsv = function(id) {
  const tr=trialById(S,id); if(!tr) return;
  const url=URL.createObjectURL(new Blob([trialCsv(tr)],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a'); a.href=url; a.download='trial-'+id+'-'+todayISO()+'.csv'; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
function renderTrialPhotoPreview() {
  const el = document.getElementById("trialObsPhotos");
  if (!el) return;
  if (!trialObsPhotos.length) {
    el.innerHTML = `<div class="task-photo-empty">${ic("camera")} ยังไม่มีรูปค่าวัด</div>`;
    return;
  }
  el.innerHTML = `<div class="task-photo-strip">${trialObsPhotos.map((p, i) => `
    <div class="task-photo-thumb">
      <img src="${esc(taskPhotoUrl(p))}" alt="รูปค่าวัด" loading="lazy" onclick="App.viewTrialTempPhoto(${i})" onerror="this.closest('.task-photo-thumb').remove()">
      <button type="button" class="task-photo-remove" aria-label="ลบรูปนี้" onclick="event.stopPropagation();App.trialRemovePhoto(${i})">✕</button>
    </div>`).join("")}</div>`;
}
App.openTrial = function (id, section) {
  route.view = "plots";
  route.tab = "trials";
  route.trialId = id;
  route.trialSection = section || ((trialById(S,id)?.observations || []).length ? 'compare' : 'record');
  route.trialDate = '';
  route.trialRangeStart = ''; route.trialRangeEnd = '';
  route.trialHiddenTreatments = []; route.trialHistoryMetric = 'all'; route.trialPhotosOnly = false;
  route.trialSnapshotDate = ''; route.trialBaselineDate = '';
  route.trialStatisticsOpen = false;
  route.trialMissingOnly = false;
  route.trialMetricId = '';
  route.trialTreatmentId = '';
  render();
  window.scrollTo(0, 0);
};
App.closeTrial = function () {
  route.trialId = "";
  route.trialMetricId = "";
  route.trialTreatmentId = "";
  route.view = "plots";
  route.tab = "trials";
  render();
  window.scrollTo(0, 0);
};
App.scrollTrialSection = function (id) {
  const el = document.getElementById(`trialSec_${id}`);
  if (el) el.scrollIntoView({ behavior:(typeof AppAppearance !== 'undefined' ? AppAppearance.scrollBehavior() : 'auto'), block: "start" });
};
App.setTrialMetric = function (metricId) {
  route.trialMetricId = metricId || "";
  if (route.trialSection !== 'record') route.trialDate = '';
  route.trialSnapshotDate = ''; route.trialBaselineDate = '';
  render();
};
App.setTrialTreatmentFilter = function (treatmentId) {
  route.trialTreatmentId = treatmentId || "";
  render();
};
App.trialPlotSelectChanged = function () {
  const sel = document.getElementById("tr_plot");
  const nameInput = document.getElementById("tr_plot_name");
  const cropInput = document.getElementById("tr_crop");
  const p = sel && sel.value ? plotById(S, sel.value) : null;
  if (nameInput && p) nameInput.value = "";
  if (nameInput) nameInput.closest('.field').hidden = !!p;
  if (cropInput && p && !cropInput.value.trim()) cropInput.value = plotCropName(S, p) || "";
};
App.addTrialTreatmentRow = function () {
  const list = document.getElementById("trialTreatmentList");
  if (!list) return;
  const n = list.querySelectorAll("[data-trt-row]").length + 1;
  list.insertAdjacentHTML("beforeend", trialTreatmentRowsHtml([{ id: uid(), code: "T" + n, name: "", desc: "" }], n - 1));
  labelFormFields(list);
  const input = list.querySelector("[data-trt-row]:last-child [data-trt-name]");
  if (input) input.focus();
};
App.removeTrialTreatmentRow = function (btn) {
  const list = document.getElementById("trialTreatmentList");
  const row = btn && btn.closest("[data-trt-row]");
  if (!list || !row) return;
  if (list.querySelectorAll("[data-trt-row]").length <= 2) {
    toast("ต้องมีอย่างน้อย 2 ทรีตเมนต์");
    return;
  }
  row.remove();
};
App.addTrialMetricRow = function () {
  const list = document.getElementById("trialMetricList");
  if (!list) return;
  const n = list.querySelectorAll("[data-trm-row]").length;
  list.insertAdjacentHTML("beforeend", trialMetricRowsHtml([{ id: uid(), name: "", unit: "" }], n));
  labelFormFields(list);
  const input = list.querySelector("[data-trm-row]:last-child [data-trm-name]");
  if (input) input.focus();
};
App.removeTrialMetricRow = function (btn) {
  const list = document.getElementById("trialMetricList");
  const row = btn && btn.closest("[data-trm-row]");
  if (!list || !row) return;
  if (list.querySelectorAll("[data-trm-row]").length <= 1) {
    toast("ต้องมีอย่างน้อย 1 ตัวชี้วัด");
    return;
  }
  row.remove();
};
App.trialObsMetricChanged = function (trialId) {
  const tr = trialById(S, trialId);
  const sel = document.getElementById("tro_metric_id");
  const unitInput = document.getElementById("tro_unitlabel");
  if (!tr || !sel || !unitInput) return;
  const m = trialMetricById(tr, sel.value);
  unitInput.value = m.unit || "หน่วย";
  const kind=trialMetricKind(m);
  for(const input of document.querySelectorAll('#tro_value, #modalRoot [data-sample-value]')) {
    input.step=kind==='count' ? '1' : 'any';
    if(kind==='number') input.removeAttribute('min'); else input.min='0';
  }
  const label=document.querySelector('label[for="tro_value"]');
  if(label) label.textContent=m.name+' ('+m.unit+') *';
};
function trialLayoutEditorHtml(tr) {
  const blocks = [...new Set((tr.units || []).map(u => u.block))].sort((a,b)=>a-b);
  return blocks.map(block => {
    const units = (tr.units || []).filter(u=>u.block===block).slice().sort((a,b)=>a.order-b.order);
    return `<section class="trial-layout-block" aria-labelledby="layoutBlock_${esc(block)}">
      <header class="trial-layout-block-head"><h4 id="layoutBlock_${esc(block)}">บล็อก ${esc(block)}</h4><span>ซ้ำที่ ${esc(block)} · ${units.length} แปลงย่อย</span></header>
      <div class="trial-layout-positions">${units.map(u=>`<div class="trial-layout-position" data-tu="${esc(u.id)}" style="--tr-color:${trialTreatmentColor(tr,u.treatmentId)}">
        <label for="layoutTreatment_${esc(u.id)}"><span>ตำแหน่ง</span><b>${esc(u.order)}</b></label>
        <div class="trial-layout-select"><i class="trial-dot" aria-hidden="true"></i><select id="layoutTreatment_${esc(u.id)}" data-tu-treatment aria-label="ทรีตเมนต์ บล็อก ${esc(block)} ตำแหน่ง ${esc(u.order)}" onchange="App.previewTrialLayoutTreatment(this,'${tr.id}')">
          ${(tr.treatments || []).map(t=>`<option value="${esc(t.id)}" ${u.treatmentId===t.id ? 'selected' : ''}>${esc(t.code)} · ${esc(t.name)}</option>`).join('')}
        </select></div>
      </div>`).join('')}</div>
    </section>`;
  }).join('');
}
App.previewTrialLayoutTreatment = function(select,id) {
  const tr=trialById(S,id);
  if(tr) select.closest('[data-tu]')?.style.setProperty('--tr-color',trialTreatmentColor(tr,select.value));
};
const TRIAL_METRIC_PRESETS = [
  {name:'ความสูง',unit:'ซม.',valueKind:'positive'},
  {name:'จำนวนใบ',unit:'ใบ',valueKind:'count'},
  {name:'จำนวนแมลง',unit:'ตัว',valueKind:'count'},
  {name:'ผลผลิต',unit:'กก.',valueKind:'positive'}
];
App.addTrialMetricPreset = function(index) {
  const preset=TRIAL_METRIC_PRESETS[index], list=document.getElementById('trialMetricList');
  if(!preset || !list) return;
  const rows=[...list.querySelectorAll('[data-trm-row]')];
  const existing=rows.find(row=>row.querySelector('[data-trm-name]').value.trim()===preset.name);
  if(existing) { existing.querySelector('[data-trm-name]').focus(); return; }
  const empty=rows.find(row=>!row.querySelector('[data-trm-name]').value.trim() && !row.querySelector('[data-trm-unit]').value.trim());
  if(empty) {
    empty.querySelector('[data-trm-name]').value=preset.name;
    empty.querySelector('[data-trm-unit]').value=preset.unit;
    empty.querySelector('[data-trm-kind]').value=preset.valueKind;
  } else list.insertAdjacentHTML('beforeend',trialMetricRowsHtml([{id:uid(),...preset}],rows.length));
  labelFormFields(list);
};
App.modalTrialLayout = function (id) {
  const tr = trialById(S, id);
  if (!tr) return;
  if(trialSampling(tr)) { App.modalTrial('',id); trialWizardSetStep(2); return; }
  const blocks = new Set((tr.units || []).map(u=>u.block)).size;
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic("map")} จัดผังทรีตเมนต์เอง</h3>
    <div class="modal-sub">${esc(tr.name)}</div>
    <div class="trial-layout-summary"><b>${blocks} บล็อก</b><span>${(tr.treatments || []).length} ทรีตเมนต์</span><span>${(tr.units || []).length} แปลงย่อย</span></div>
    ${(tr.observations || []).length ? `<div class="trial-missing">${ic("alert")} งานนี้มีค่าวัดแล้ว ถ้าเปลี่ยนทรีตเมนต์ของแปลงย่อย ผลวิเคราะห์จะอัปเดตตามผังใหม่ทันที</div>` : ""}
    <form class="trial-layout-form" onsubmit="return App.saveTrialLayout(event, '${tr.id}')">
      <div class="trial-layout-editor" role="region" aria-label="ผังแยกตามบล็อก" tabindex="0">${trialLayoutEditorHtml(tr)}</div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="App.closeModal()">ยกเลิก</button>
        <button type="submit" class="btn btn-primary">${ic("save")} บันทึกผัง</button>
      </div>
    </form>`);
};
App.saveTrialLayout = function (e, id) {
  e.preventDefault();
  const tr = trialById(S, id);
  if (!tr) return false;
  document.querySelectorAll("[data-tu]").forEach(row => {
    const u = trialUnit(tr, row.dataset.tu);
    const treatmentId = row.querySelector("[data-tu-treatment]")?.value || "";
    if (u && treatmentId) u.treatmentId = treatmentId;
  });
  tr.layoutMode = "manual";
  tr.design = "MANUAL";
  tr.updatedAt = Date.now();
  saveState(S);
  closeModal();
  rerender();
  toast("บันทึกผังแปลงทดลองแล้ว");
  return false;
};
App.modalTrialAreas = function (id) {
  const tr = trialById(S, id);
  if (!tr) return;
  const units = (tr.units || []).slice().sort((a, b) => a.block - b.block || a.order - b.order);
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic("map")} แปลงทดสอบและพื้นที่</h3>
    <div class="modal-sub">ตั้งชื่อพื้นที่จริง เช่น แปลงทดสอบ 1 / คันนาซ้าย และใส่พื้นที่ไร่เพื่อคำนวณสูตรผสม</div>
    <form onsubmit="return App.saveTrialAreas(event, '${tr.id}')">
      <div class="trial-area-editor">
        ${units.map(u => {
          const t = trialTreatment(tr, u.treatmentId) || {};
          return `<div class="trial-area-edit-row" data-ta="${u.id}" style="--tr-color:${trialTreatmentColor(tr, u.treatmentId)}">
            <div class="trial-area-edit-title"><b>${esc(t.code || "?")} ${esc(t.name || "")}</b><span>${esc(trialUnitDescription(tr,u))}</span></div>
            <div class="form-row-2">
              <div class="field" style="margin:0"><label>ชื่อแปลงย่อย</label><input data-ta-label value="${esc(u.label || "")}" placeholder="เช่น แปลงทดสอบ 1"></div>
              <div class="field" style="margin:0"><label>พื้นที่ (ไร่)</label><input data-ta-area type="number" min="0" step="0.001" value="${esc(u.areaRai || "")}" placeholder="เช่น 1.6"></div>
            </div>
            <div class="field" style="margin:0"><label>หมายเหตุ</label><input data-ta-note value="${esc(u.note || "")}" placeholder="เช่น เปรียบเทียบ Bis 100 vs 200 cc/ไร่"></div>
          </div>`;
        }).join("")}
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="App.closeModal()">ยกเลิก</button>
        <button type="submit" class="btn btn-primary">${ic("save")} บันทึกพื้นที่</button>
      </div>
    </form>`);
};
App.saveTrialAreas = function (e, id) {
  e.preventDefault();
  const tr = trialById(S, id);
  if (!tr) return false;
  document.querySelectorAll("[data-ta]").forEach(row => {
    const u = trialUnit(tr, row.dataset.ta);
    if (!u) return;
    u.label = (row.querySelector("[data-ta-label]")?.value || "").trim();
    u.areaRai = Number(row.querySelector("[data-ta-area]")?.value) || 0;
    u.note = (row.querySelector("[data-ta-note]")?.value || "").trim();
  });
  tr.updatedAt = Date.now();
  saveState(S);
  closeModal();
  rerender();
  toast("บันทึกพื้นที่แปลงทดสอบแล้ว");
  return false;
};
function trialWizardPanels() {
  return Array.from(document.querySelectorAll(".trial-wizard-step"));
}
function trialWizardSetStep(index) {
  const panels = trialWizardPanels();
  if (!panels.length) return;
  const max = panels.length - 1;
  trialWizardIndex = Math.max(0, Math.min(Number(index) || 0, max));
  panels.forEach((p, i) => p.classList.toggle("active", i === trialWizardIndex));
  document.querySelectorAll("[data-trial-step]").forEach((btn, i) => {
    btn.classList.toggle("active", i === trialWizardIndex);
    btn.classList.toggle("done", i < trialWizardIndex);
    btn.setAttribute('aria-current', i === trialWizardIndex ? 'step' : 'false');
  });
  const back = document.getElementById("trialWizardBack");
  const next = document.getElementById("trialWizardNext");
  const submit = document.getElementById("trialWizardSubmit");
  const count = document.getElementById("trialWizardCount");
  if (back) back.disabled = trialWizardIndex === 0;
  if (next) next.hidden = trialWizardIndex === max;
  if (submit) submit.hidden = trialWizardIndex !== max;
  if (count) count.textContent = `${trialWizardIndex + 1}/${panels.length}`;
  App.updateTrialUnitCount();
}
function trialWizardFocus(input, message, step) {
  trialWizardSetStep(step);
  setTimeout(() => {
    if (input) {
      setModalFieldError(input, message);
      (input.closest(".field") || input).scrollIntoView({ behavior:(typeof AppAppearance !== 'undefined' ? AppAppearance.scrollBehavior() : 'auto'), block: "center", inline: "nearest" });
      try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
    }
    toast(message);
  }, 40);
}
function trialWizardValidateStep(step) {
  if (step === 0) {
    const name = document.getElementById("tr_name");
    const plot = document.getElementById("tr_plot");
    const plotName = document.getElementById("tr_plot_name");
    if (!String(name?.value || "").trim()) {
      trialWizardFocus(name, "กรอกชื่องานทดลองก่อน", 0);
      return false;
    }
    clearModalFieldError(name);
    if (!String(plot?.value || "").trim() && !String(plotName?.value || "").trim()) {
      trialWizardFocus(plotName, "เลือกแปลงในระบบ หรือพิมพ์ชื่อแปลงนอกระบบ", 0);
      return false;
    }
    clearModalFieldError(plotName);
  }
  if (step === 1) {
    const rows = document.querySelectorAll("[data-trt-row]");
    const filled = Array.from(rows).filter(row => String(row.querySelector("[data-trt-name]")?.value || "").trim()).length;
    if (filled < 2) {
      const input = Array.from(rows).find(row => !String(row.querySelector("[data-trt-name]")?.value || "").trim())?.querySelector("[data-trt-name]") || rows[0]?.querySelector("[data-trt-name]");
      trialWizardFocus(input, "ต้องมีอย่างน้อย 2 ทรีตเมนต์", 1);
      return false;
    }
  }
  if (step === 2) {
    const collection=document.getElementById('tr_collection');
    if(collection && !['replicated','sampling'].includes(collection.value)) { trialWizardFocus(collection,'เลือกวิธีเก็บข้อมูลก่อน',2); return false; }
    const rows = document.querySelectorAll("[data-trm-row]");
    for(const row of rows) {
      const name=row.querySelector('[data-trm-name]'), unit=row.querySelector('[data-trm-unit]');
      if(name?.value.trim() && !unit?.value.trim()) { trialWizardFocus(unit,'ระบุหน่วยของ '+name.value.trim(),2); return false; }
      if(unit?.value.trim() && !name?.value.trim()) { trialWizardFocus(name,'ระบุชื่อสิ่งที่วัด',2); return false; }
    }
    const filled = Array.from(rows).filter(row => String(row.querySelector("[data-trm-name]")?.value || "").trim()).length;
    if (filled < 1) {
      const input = rows[0]?.querySelector("[data-trm-name]");
      trialWizardFocus(input, "ต้องมีอย่างน้อย 1 ตัวชี้วัด", 2);
      return false;
    }
    const rep = document.getElementById(document.getElementById('tr_collection')?.value === 'sampling' ? 'tr_sample_count' : 'tr_rep');
    if ((Number(rep?.value) || 0) < 1) {
      trialWizardFocus(rep, "จำนวนจุดหรือจำนวนซ้ำต้องมากกว่า 0", 2);
      return false;
    }
  }
  return true;
}
App.trialWizardStep = function (index) {
  for(let i=0; i<index; i++) { if(!trialWizardValidateStep(i)) return; }
  trialWizardSetStep(index);
};
App.trialWizardNext = function () {
  if (!trialWizardValidateStep(trialWizardIndex)) return;
  trialWizardSetStep(trialWizardIndex + 1);
};
App.trialWizardPrev = function () {
  trialWizardSetStep(trialWizardIndex - 1);
};
App.modalTrial = function (plotId, id) {
  const tr = id ? trialById(S, id) : null;
  const defaultPlot = tr ? tr.plotId : (plotId || S.plots[0]?.id || '');
  const p = plotById(S,defaultPlot);
  trialWizardIndex = 0;
  openModal('<button class="modal-x" onclick="App.closeModal()">✕</button><h3>' + (tr ? 'แก้ไขงานทดลอง' : 'สร้างงานทดลอง') + '</h3>' +
    '<form class="trial-setup-form" novalidate onsubmit="return App.saveTrial(event,\'' + (tr?.id || '') + '\')"><div class="trial-wizard"><div class="trial-wizard-steps">' +
    ['ข้อมูลงาน','สูตร / วิธี','การวัดผล'].map((label,i)=>'<button type="button" data-trial-step onclick="App.trialWizardStep('+i+')"><b>'+(i+1)+'</b><span>'+label+'</span></button>').join('') +
    '</div><div class="trial-wizard-count" id="trialWizardCount">1/3</div></div>' +
    '<div class="trial-wizard-step active" data-trial-panel="0">' +
    '<div class="field"><label>ชื่องานทดลอง *</label><input id="tr_name" value="'+esc(tr?.name || '')+'" placeholder="เช่น เปรียบเทียบปุ๋ยในข้าวโพด"></div>' +
    '<div class="field"><label>แปลง *</label><select id="tr_plot" onchange="App.trialPlotSelectChanged()"><option value="">แปลงนอกระบบ</option>' +
    (S.plots || []).map(x=>'<option value="'+x.id+'" '+(defaultPlot===x.id ? 'selected' : '')+'>'+esc(x.name)+'</option>').join('')+'</select></div>' +
    '<div class="field" '+(defaultPlot ? 'hidden' : '')+'><label>ชื่อแปลงนอกระบบ *</label><input id="tr_plot_name" value="'+esc(tr?.plotName || '')+'"></div>' +
    '<div class="form-row-2"><div class="field"><label>วันที่เริ่ม *</label><input id="tr_start" type="date" value="'+esc(tr?.startDate || todayISO())+'"></div><div class="field"><label>พืช / เรื่องทดลอง</label><input id="tr_crop" value="'+esc(tr?.crop || (p ? plotCropName(S,p) : '') || '')+'"></div></div>' +
    '<div class="field"><label>เป้าหมาย</label><input id="tr_objective" value="'+esc(tr?.objective || '')+'" placeholder="เช่น ลดต้นทุนโดยผลผลิตไม่ลดลง"></div>' +
    '<details class="trial-disclosure"><summary>รายละเอียดเพิ่มเติม</summary><div class="field"><label>รูปแบบการทดลอง</label><select id="tr_type">'+Object.keys(TRIAL_TYPES).map(k=>'<option value="'+k+'" '+((tr ? trialType(tr) : 'screening')===k ? 'selected' : '')+'>'+esc(TRIAL_TYPES[k].label)+'</option>').join('')+'</select></div>' +
    '<div class="field"><label>วันที่คาดว่าจะจบ</label><input id="tr_end" type="date" value="'+esc(tr?.endDate || '')+'"></div></details></div>' +
    '<div class="trial-wizard-step" data-trial-panel="1"><div class="trial-treatment-list" id="trialTreatmentList">'+trialTreatmentRowsHtml(tr?.treatments || [{id:uid(),code:'T1',name:'สูตรเดิม'},{id:uid(),code:'T2',name:'สูตรทดลอง'}])+'</div>' +
    '<button type="button" class="btn btn-outline" onclick="App.addTrialTreatmentRow()">'+ic("plus")+' เพิ่มสูตร / วิธี</button>' +
    '<details class="trial-disclosure"><summary>การพ่น / ใส่สาร</summary><div class="field"><label>รูปแบบพ่น / ใส่</label><input id="tr_spray_method" value="'+esc(tr?.sprayMethod || '')+'"></div><div class="form-row-2"><div class="field"><label>น้ำหรือปริมาณพาหะ</label><input id="tr_water_rate" value="'+esc(tr?.waterRate || '')+'"></div><div class="field"><label>ปริมาตรผสมต่อครั้ง</label><input id="tr_mix_volume" value="'+esc(tr?.mixVolume || '')+'"></div></div></details></div>' +
    '<div class="trial-wizard-step" data-trial-panel="2"><h4 class="trial-setup-heading">พื้นที่และจุดเก็บข้อมูล</h4>'+trialSamplingSetupHtml(tr)+'<div id="trialReplicationSetup" class="form-row-2"><div class="field"><label>จำนวนซ้ำต่อสูตร *</label><input id="tr_rep" type="number" min="1" max="100" step="1" value="'+esc(trialReplications(tr))+'" oninput="App.updateTrialUnitCount()"></div><div class="field"><label>การจัดผัง</label><select id="tr_layout_mode"><option value="random" '+(!tr || trialLayoutMode(tr)==='random' ? 'selected' : '')+'>สุ่มในแต่ละซ้ำ</option><option value="manual" '+(tr && trialLayoutMode(tr)==='manual' ? 'selected' : '')+'>จัดผังเอง</option></select></div></div><output id="trialUnitCount" class="trial-unit-count"></output>' +
    '<h4 class="trial-setup-heading">ต้องการวัดอะไรบ้าง</h4><div class="trial-metric-presets">'+TRIAL_METRIC_PRESETS.map((m,i)=>'<button type="button" class="btn btn-sm btn-outline" onclick="App.addTrialMetricPreset('+i+')">'+ic('plus')+' '+esc(m.name)+'</button>').join('')+'</div><div class="trial-metric-list" id="trialMetricList">'+trialMetricRowsHtml(tr ? trialMetrics(tr) : [{id:uid(),name:'',unit:''}])+'</div><button type="button" class="btn btn-outline" onclick="App.addTrialMetricRow()">'+ic("plus")+' เพิ่มสิ่งที่วัดอื่น</button>' +
    '<details class="trial-disclosure"><summary>หมายเหตุและสถานะ</summary><div class="field"><label>หมายเหตุ</label><textarea id="tr_note" rows="3">'+esc(tr?.note || '')+'</textarea></div><div class="field"><label>สถานะ</label><select id="tr_status"><option value="active" '+(tr?.status!=='done' ? 'selected' : '')+'>กำลังทดลอง</option><option value="done" '+(tr?.status==='done' ? 'selected' : '')+'>ปิดแล้ว</option></select></div></details></div>' +
    '<div class="modal-actions"><button type="button" class="btn btn-ghost" id="trialWizardBack" aria-label="ย้อนกลับ" title="ย้อนกลับ" onclick="App.trialWizardPrev()">'+ic("chevron")+'</button><button type="button" class="btn btn-outline" onclick="App.closeModal()">ยกเลิก</button><button type="button" class="btn btn-primary" id="trialWizardNext" onclick="App.trialWizardNext()">ถัดไป</button><button type="submit" class="btn btn-primary" id="trialWizardSubmit" hidden>'+ic("save")+' '+(tr ? 'บันทึกแผน' : 'สร้างงานทดลอง')+'</button></div></form>');
  trialWizardSetStep(0);
};
App.updateTrialUnitCount = function() {
  const count=document.getElementById('trialUnitCount');
  const treatments=trialTreatmentsFromForm([]), n=treatments.length;
  const reps=Number(document.getElementById('tr_rep')?.value) || 0;
  const mode=document.getElementById('tr_collection')?.value;
  const sampling=mode === 'sampling';
  const panel=document.getElementById('trialSamplingSetup');
  if(panel) panel.hidden=!sampling;
  const replicationPanel=document.getElementById('trialReplicationSetup');
  if(replicationPanel) replicationPanel.hidden=sampling || !mode;
  if(!mode) { if(count) count.textContent=''; return; }
  if(sampling && panel) {
    const list=document.getElementById('trialSamplingPlacements');
    const signature=JSON.stringify(treatments.map(t=>[t.id,t.code,t.name]));
    if(list.dataset.signature!==signature) {
      const prev=Array.from(list.querySelectorAll('[data-sampling-treatment]')).map(row=>({treatmentId:row.dataset.samplingTreatment,physicalPlot:row.querySelector('[data-sampling-plot]').value,sectionName:row.querySelector('[data-sampling-section]').value}));
      const defaultPlot=plotById(S,document.getElementById('tr_plot')?.value)?.name || document.getElementById('tr_plot_name')?.value || '';
      list.innerHTML=trialSamplingPlacementRows(treatments,prev,defaultPlot);
      list.dataset.signature=signature;
    }
    if(count) count.textContent=n+' พื้นที่ทรีตเมนต์ × '+(Number(document.getElementById('tr_sample_count')?.value)||0)+' จุดสุ่มต่อครั้ง (ไม่ใช่จำนวนซ้ำ)';
    return;
  }
  if(count) count.textContent=n+' สูตร / วิธี × '+reps+' ซ้ำ = '+(n*reps)+' แปลงย่อย';
};
App.saveTrial = function (e, id) {
  e.preventDefault();
  for(let i=0; i<3; i++) { if(!trialWizardValidateStep(i)) return false; }
  const tr = id ? trialById(S, id) : null;
  const nameInput = document.getElementById("tr_name");
  const name = (nameInput?.value || "").trim();
  if (!name) {
    trialWizardFocus(nameInput, "กรอกชื่องานทดลองก่อน", 0);
    return false;
  }
  const treatments = trialTreatmentsFromForm(tr && tr.treatments);
  const metrics = trialMetricsFromForm(tr && tr.metrics);
  const sampling = document.getElementById('tr_collection')?.value === 'sampling';
  const sampleCount = sampling ? Number(document.getElementById('tr_sample_count')?.value) : null;
  if(sampling && (!Number.isInteger(sampleCount) || sampleCount < 1 || sampleCount > 100)) { trialWizardFocus(document.getElementById('tr_sample_count'),'จำนวนจุดสุ่มต้องเป็นจำนวนเต็ม 1–100',2); return false; }
  const reps = sampling ? 1 : Number(document.getElementById("tr_rep").value);
  if (!Number.isInteger(reps) || reps < 1 || reps > 100) { trialWizardFocus(document.getElementById('tr_rep'),'จำนวนซ้ำต้องเป็นจำนวนเต็ม 1–100',2); return false; }
  if(new Set(treatments.map(t=>t.code)).size !== treatments.length) { toast('รหัสสูตรต้องไม่ซ้ำกัน'); trialWizardSetStep(1); return false; }
  if(new Set(metrics.map(m=>m.name)).size !== metrics.length) { toast('ชื่อตัวชี้วัดต้องไม่ซ้ำกัน'); trialWizardSetStep(2); return false; }
  const startDate=document.getElementById('tr_start').value;
  const endDate=document.getElementById('tr_end').value;
  if(!startDate || (endDate && endDate < startDate)) { trialWizardFocus(document.getElementById('tr_start'),'ตรวจวันที่เริ่มและวันที่คาดว่าจะจบ',0); return false; }
  if (treatments.length < 2) {
    const rows = document.querySelectorAll("[data-trt-row]");
    const input = Array.from(rows).find(row => !String(row.querySelector("[data-trt-name]")?.value || "").trim())?.querySelector("[data-trt-name]") || rows[0]?.querySelector("[data-trt-name]");
    trialWizardFocus(input, "ต้องมีอย่างน้อย 2 ทรีตเมนต์", 1);
    return false;
  }
  if (!metrics.length) {
    const input = document.querySelector("[data-trm-name]");
    trialWizardFocus(input, "ต้องมีอย่างน้อย 1 ตัวชี้วัด", 2);
    return false;
  }
  const plotId = document.getElementById("tr_plot").value;
  const plotName = document.getElementById("tr_plot_name").value.trim();
  const layoutMode = sampling || document.getElementById("tr_layout_mode").value === "manual" ? "manual" : "random";
  let samplingUnits;
  if(sampling) {
    try { samplingUnits=trialSamplingUnitsFromForm(treatments,trialSampling(tr) ? tr.units : []); }
    catch(error) { toast(error.message); trialWizardSetStep(2); return false; }
  }
  if (!plotId && !plotName) {
    const input = document.getElementById("tr_plot_name");
    trialWizardFocus(input, "เลือกแปลงในระบบ หรือพิมพ์ชื่อแปลงนอกระบบ", 0);
    return false;
  }
  const codeSig = treatments.map(t => t.id).join("|");
  const oldSig = tr ? (tr.treatments || []).map(t => t.id).join("|") : "";
  const structureChanged = !tr || sampling !== trialSampling(tr) || reps !== trialReplications(tr) || codeSig !== oldSig || layoutMode !== trialLayoutMode(tr) || (sampling && sampleCount !== trialSampleCount(tr));
  if (tr && (tr.observations || []).some(o => !metrics.some(m => m.id === trialObsMetricId(tr,o)))) {
    toast('ตัวชี้วัดที่มีค่าวัดแล้วไม่สามารถลบได้'); trialWizardSetStep(2); return false;
  }
  if (tr && metrics.some(m => (tr.observations || []).some(o => trialObsMetricId(tr,o) === m.id) && m.unit !== trialMetricById(tr,m.id).unit)) {
    toast('ตัวชี้วัดที่มีข้อมูลแล้วเปลี่ยนหน่วยไม่ได้ กรุณาเพิ่มตัวชี้วัดใหม่'); trialWizardSetStep(2); return false;
  }
  if (tr && (tr.observations || []).length && structureChanged) {
    toast("มีค่าวัดแล้ว ยังไม่ให้เปลี่ยนวิธีเก็บข้อมูล/จำนวนจุด/จำนวนซ้ำ/ทรีตเมนต์/รูปแบบผัง กรุณาสร้างงานทดลองใหม่");
    return false;
  }
  const data = {
    name,
    objective: document.getElementById("tr_objective").value.trim(),
    trialType: sampling ? 'screening' : document.getElementById("tr_type").value || "screening",
    collectionMode: sampling ? 'sampling' : 'replicated',
    sampleCount,
    plotId,
    plotName: plotId ? "" : plotName,
    crop: document.getElementById("tr_crop").value.trim(),
    sprayMethod: document.getElementById("tr_spray_method").value.trim(),
    waterRate: document.getElementById("tr_water_rate").value.trim(),
    mixVolume: document.getElementById("tr_mix_volume").value.trim(),
    design: sampling ? 'SAMPLING' : layoutMode === "manual" ? "MANUAL" : "RCBD",
    layoutMode,
    startDate: document.getElementById("tr_start").value || todayISO(),
    endDate: document.getElementById("tr_end").value || "",
    metric: metrics[0].name,
    metricUnit: metrics[0].unit || "หน่วย",
    metrics,
    replications: reps,
    treatments,
    note: document.getElementById("tr_note").value.trim(),
    status: document.getElementById("tr_status").value || "active"
  };
  if (tr) {
    Object.assign(tr, data);
    if (sampling) tr.units = samplingUnits;
    else if (structureChanged) tr.units = makeTrialUnitsForMode(treatments, reps, layoutMode);
    tr.updatedAt = Date.now();
  } else {
    const fresh = { id: uid(), ...data, units: sampling ? samplingUnits : makeTrialUnitsForMode(treatments, reps, layoutMode), observations: [], createdAt: Date.now(), updatedAt: Date.now() };
    S.trials.push(fresh);
    const projectId = e.target?.dataset?.projectId;
    const project = projectId && typeof projectById === 'function' ? projectById(projectId) : null;
    if (project) project.trialIds = [...new Set([...(project.trialIds || []), fresh.id])];
    route.trialId = fresh.id;
    route.trialSection = 'record';
    route.trialDate = '';
    route.trialMetricId = '';
    route.trialTreatmentId = '';
  }
  saveState(S);
  closeModal();
  route.view = "plots";
  route.tab = "trials";
  render();
  toast(tr ? "บันทึกงานทดลองแล้ว" : "สร้างงานทดลองแล้ว");
  return false;
};
App.createTaskFromTrialTreatment = function (trialId, treatmentId) {
  const tr = trialById(S, trialId);
  const t = tr ? trialTreatment(tr, treatmentId) : null;
  if (!tr || !t) return;
  const existing = trialTaskForTreatment(tr, t.id);
  if (existing) {
    App.viewTask(existing.id);
    toast(`สูตร ${t.code} มีกิจกรรมอยู่แล้ว`);
    return existing;
  }
  const area = trialTreatmentArea(tr, t.id);
  const cycle = tr.plotId ? (S.cycles || []).find(c => c.plotId === tr.plotId && c.status === "active") : null;
  const ingredients = trialIngredients(t);
  const typeText = `${tr.sprayMethod || ""} ${t.name || ""} ${ingredients.map(item => item.name).join(' ')}`;
  const taskType = /ปุ๋ย|หว่าน|ใส่/.test(typeText) && !/ฉีด|พ่น|ยา|สารกำจัด/.test(typeText) ? "fertilize" : "spray";
  const lines = [
    `จากงานทดลอง: ${tr.name}`,
    `แปลงทดลอง: ${trialPlotName(tr)}`,
    `ทรีตเมนต์: ${t.code} ${t.name}`,
    area ? `พื้นที่รวมสูตรนี้: ${fmtNum(Math.round(area * 1000) / 1000)} ไร่` : "พื้นที่รวมสูตรนี้: ยังไม่ได้ใส่พื้นที่",
    tr.sprayMethod ? `วิธีพ่น/ใส่: ${tr.sprayMethod}` : "",
    tr.waterRate ? `น้ำ/พาหะ: ${tr.waterRate}` : "",
    tr.mixVolume ? `ผสมต่อครั้ง: ${tr.mixVolume}` : "",
    ...ingredients.map(item => {
      const total = trialChemicalTotal(item.rate, area);
      return `ยา / ผลิตภัณฑ์: ${item.name || "-"} ${item.rate}${total ? ` = ${total}` : ""}`;
    }),
    t.timing ? `ช่วงพ่น: ${t.timing}` : "",
    t.desc ? `หมายเหตุสูตร: ${t.desc}` : ""
  ].filter(Boolean);
  const task = addTask(S, {
    title: `${TYPE_LABELS[taskType]}สูตรทดลอง ${t.code} ${t.name}`.trim(),
    type: taskType,
    date: tr.startDate || todayISO(),
    status: "planned",
    plotId: tr.plotId || null,
    cycleId: cycle ? cycle.id : null,
    costItems: [],
    costCat: null,
    stockId: null,
    qty: 0,
    unit: "",
    cost: 0,
    revenue: 0,
    harvestQty: 0,
    harvestUnitPrice: 0,
    finishCycle: false,
    note: lines.join("\n"),
    photos: [],
    donePhotos: [],
    doneNote: "",
    trialId: tr.id,
    trialTreatmentId: t.id
  });
  saveState(S);
  render();
  toast(`สร้างกิจกรรมจากสูตร ${t.code} แล้ว`);
  return task;
};
App.randomizeTrial = function (id) {
  const tr = trialById(S, id);
  if (!tr) return;
  if(trialSampling(tr)) { toast('โหมดนี้ใช้พื้นที่จริง ไม่สุ่มสลับทรีตเมนต์'); return; }
  if ((tr.observations || []).length) {
    toast("มีค่าวัดแล้ว — ไม่สุ่มผังใหม่ เพื่อกันข้อมูลแปลงย่อยสลับ");
    return;
  }
  tr.units = makeTrialUnits(tr.treatments || [], Number(tr.replications) || 3);
  tr.layoutMode = "random";
  tr.design = "RCBD";
  tr.updatedAt = Date.now();
  saveState(S);
  rerender();
  toast("สุ่มผังแปลงทดลองใหม่แล้ว");
};
App.setTrialStatus = function (id, status) {
  const tr = trialById(S, id);
  if (!tr) return;
  tr.status = status === "done" ? "done" : "active";
  tr.updatedAt = Date.now();
  saveState(S);
  rerender();
  toast(tr.status === "done" ? "ปิดงานทดลองเป็นสรุปผลแล้ว" : "เปิดงานทดลองต่อแล้ว");
};
App.deleteTrial = function (id) {
  const tr = trialById(S, id);
  if (!tr) return;
  App.confirm("ลบแปลงทดลองนี้?", "ค่าวัด รูป และผลวิเคราะห์ของงานทดลองนี้จะถูกลบด้วย", () => {
    S.trials = (S.trials || []).filter(x => x.id !== id);
    route.trialId = "";
    saveState(S);
    render();
    toast("ลบแปลงทดลองแล้ว");
  });
};
App.deleteTrialTreatment = function (trialId, treatmentId) {
  const tr = trialById(S, trialId);
  const t = tr ? trialTreatment(tr, treatmentId) : null;
  if (!tr || !t) return;
  if ((tr.treatments || []).length <= 2) {
    toast("ต้องมีอย่างน้อย 2 ทรีตเมนต์");
    return;
  }
  const units = (tr.units || []).filter(u => u.treatmentId === t.id);
  const unitIds = new Set(units.map(u => u.id));
  const obsCount = (tr.observations || []).filter(o => unitIds.has(o.unitId)).length;
  const photoCount = (t.photos || []).filter(Boolean).length;
  const taskCount = trialTasksForTreatment(tr, t.id).length;
  const details = [
    `จะลบ ${t.code} ${t.name}`,
    `${fmtNum(units.length)} แปลงย่อย`,
    obsCount ? `${fmtNum(obsCount)} ค่าวัด` : "",
    photoCount ? `${fmtNum(photoCount)} รูปสรุป` : "",
    taskCount ? `${fmtNum(taskCount)} กิจกรรมจะถูกถอดการผูกกับงานทดลอง แต่ไม่ลบงาน/สต็อก` : ""
  ].filter(Boolean).join(" · ");
  confirmChoice("ลบทรีตเมนต์นี้?", details, [
    { label: "ลบสูตรนี้", cls: "btn-danger-soft", value: "delete" },
    { label: "ยกเลิก", cls: "btn-ghost", value: "cancel" }
  ], v => {
    if (v !== "delete") return;
    tr.treatments = (tr.treatments || []).filter(x => x.id !== t.id);
    tr.units = (tr.units || []).filter(u => u.treatmentId !== t.id);
    tr.observations = (tr.observations || []).filter(o => !unitIds.has(o.unitId));
    const byBlock = {};
    tr.units.forEach(u => {
      const key = String(u.block || 1);
      byBlock[key] = byBlock[key] || [];
      byBlock[key].push(u);
    });
    Object.values(byBlock).forEach(rows => rows
      .sort((a, b) => (a.order || 0) - (b.order || 0))
      .forEach((u, i) => { u.order = i + 1; }));
    trialTasksForTreatment(tr, t.id).forEach(task => {
      task.trialId = null;
      task.trialTreatmentId = null;
      task.updatedAt = Date.now();
    });
    if (route.trialTreatmentId === t.id) route.trialTreatmentId = "";
    tr.updatedAt = Date.now();
    saveState(S);
    rerender();
    toast(`ลบทรีตเมนต์ ${t.code} แล้ว`);
  });
};
App.modalTrialObs = function (trialId, unitId, obsId) {
  const tr = trialById(S, trialId);
  if (!tr) return;
  const obs = obsId ? (tr.observations || []).find(o => o.id === obsId) : null;
  trialObsPhotos = obs ? (obs.photos || []).slice() : [];
  const units = (tr.units || []).slice().sort((a, b) => a.block - b.block || a.order - b.order);
  const selectedMetricId = obs ? trialObsMetricId(tr, obs) : trialActiveMetricId(tr);
  const metric=trialMetricById(tr,selectedMetricId), kind=trialMetricKind(metric);
  const selectedUnit=trialUnit(tr,obs?.unitId || unitId);
  const issue=obs ? trialObservationIssue(tr,obs,metric) : '';
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic(obs ? "pencil" : "plus")} ${obs ? "แก้ไขค่าวัด" : "บันทึกค่าวัดแปลงทดลอง"}</h3>
    <div class="modal-sub">${esc(tr.name)} · ${esc(trialMetric(tr,selectedMetricId))}</div>
    <form onsubmit="return App.saveTrialObs(event, '${tr.id}', '${obs ? obs.id : ""}')">
      ${typeof projectObservationContextHtml === 'function' ? projectObservationContextHtml(tr,obs) : ''}
      ${issue ? `<p class="trial-data-warning" role="status">${esc(issue)} · ตรวจค่าจริงก่อนบันทึก หน่วยที่บันทึกใหม่จะเป็น ${esc(metric.unit)}</p>` : ''}
      <details class="trial-disclosure" ${issue || !selectedUnit ? 'open' : ''}><summary id="tro_context">วันที่และแปลงที่วัด · ${esc(dateLabel(obs?.date || trialMeasurementDate(tr)))} · ${esc(selectedUnit ? trialUnitDescription(tr,selectedUnit) : 'เลือกแปลงย่อย')}</summary>
      <div class="form-row-2">
        <div class="field"><label>วันที่วัด *</label><input id="tro_date" type="date" required max="${todayISO()}" value="${esc(obs ? obs.date || todayISO() : trialMeasurementDate(tr))}"></div>
        <div class="field"><label>แปลงย่อย *</label><select id="tro_unit" required>
          ${!selectedUnit ? '<option value="" selected>เลือกแปลงที่วัดจริง</option>' : ''}
          ${units.map(u => {
            const t = trialTreatment(tr, u.treatmentId) || {};
            const selectedUnit = obs ? obs.unitId : unitId;
            return `<option value="${u.id}" ${selectedUnit === u.id ? "selected" : ""}>${esc(trialUnitDescription(tr,u))} · ${esc(t.code || "")} ${esc(t.name || "")}</option>`;
          }).join("")}
        </select></div>
      </div>
      </details>
      <div class="form-row-2">
        <div class="field"><label>สิ่งที่วัด *</label><select id="tro_metric_id" required onchange="App.trialObsMetricChanged('${tr.id}')">
          ${trialMetrics(tr).map(m => `<option value="${m.id}" ${selectedMetricId === m.id ? "selected" : ""}>${esc(m.name)} (${esc(m.unit)})</option>`).join("")}
        </select></div>
        ${trialSampling(tr) ? '' : `<div class="field"><label for="tro_value">${esc(metric.name)} (${esc(metric.unit)}) *</label><input id="tro_value" type="number" step="${kind==='count'?'1':'any'}" ${kind!=='number'?'min="0"':''} inputmode="decimal" required value="${obs && obs.value !== undefined ? esc(obs.value) : ""}" placeholder="${kind==='count'?'เช่น 0, 1, 2':'เช่น 0, 12.5'}"></div>`}
      </div>
      ${trialSampling(tr) ? trialSampleFields(tr,obs,obs?.unitId || unitId)+trialSamplingNotice(tr) : ''}
      <input id="tro_unitlabel" type="hidden" value="${esc(trialUnitLabel(tr, selectedMetricId))}">
      <details class="trial-disclosure" ${obs?.note || trialObsPhotos.length ? 'open' : ''}><summary>หมายเหตุและรูป (ไม่บังคับ)</summary><div class="field"><label>หมายเหตุ</label><textarea id="tro_note" rows="3" placeholder="เช่น โรคใบจุดเล็กน้อย / วัดจาก 10 ต้นสุ่ม">${esc(obs ? obs.note || "" : "")}</textarea></div>
      <div class="task-photo-panel">
        <div class="task-photo-head">
          <div><b>รูปค่าวัด</b><span>แนบรูปทรงพุ่ม โรค แมลง หรือผลผลิตของแปลงย่อย</span></div>
          <button type="button" class="btn btn-sm btn-outline" onclick="App.trialPickPhotos()">${ic("camera")} เพิ่มรูป</button>
        </div>
        <div id="trialObsPhotos">${trialObsPhotos.length ? "" : `<div class="task-photo-empty">${ic("camera")} ยังไม่มีรูปค่าวัด</div>`}</div>
      </div>
      </details><div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="App.closeModal()">ยกเลิก</button>
        <button type="submit" class="btn btn-primary">${ic("save")} ${obs ? "บันทึกการแก้ไข" : "บันทึกค่าวัด"}</button>
      </div>
    </form>`);
  const updateContext=()=>{
    const unit=trialUnit(tr,document.getElementById('tro_unit').value), date=document.getElementById('tro_date').value;
    document.getElementById('tro_context').textContent='วันที่และแปลงที่วัด · '+(trialValidDate(date)?dateLabel(date):'เลือกวันที่')+' · '+(unit?trialUnitDescription(tr,unit):'เลือกแปลงย่อย');
  };
  document.getElementById('tro_date')?.addEventListener('change',updateContext);
  document.getElementById('tro_unit')?.addEventListener('change',updateContext);
  renderTrialPhotoPreview();
};
App.saveTrialObs = function (e, trialId, obsId) {
  e.preventDefault();
  if (trialPhotoUploading) { toast("รอเพิ่มรูปให้เสร็จก่อน"); return false; }
  const tr = trialById(S, trialId);
  if (!tr) return false;
  const unitId = document.getElementById("tro_unit").value;
  const metricId = document.getElementById("tro_metric_id").value || trialActiveMetricId(tr);
  const metric = trialMetricById(tr, metricId);
  let samples=null;
  if(trialSampling(tr)) {
    try { samples=trialSampleValues(Array.from(document.querySelectorAll('[data-sample-value]')).map(input=>input.value),metric); }
    catch(error) { toast(error.message); return false; }
  }
  const measured=samples?.filter(value=>value !== null);
  const rawValue = samples ? (measured.length ? String(mean(measured)) : '') : document.getElementById("tro_value").value;
  const value = Number(rawValue);
  if(samples && !measured.length) { toast('กรอกค่าวัดอย่างน้อย 1 จุด'); return false; }
  if (!unitId || rawValue === "" || !Number.isFinite(value)) return false;
  const date = document.getElementById('tro_date').value;
  try { trialBatchChanges({...tr,observations:(tr.observations || []).filter(o=>o.id!==obsId)},metricId,date,[{unitId,value:rawValue,...(samples ? {samples} : {})}]); } catch(err) { toast(err.message); return false; }
  const duplicate = trialDayValues(tr,metricId,date).get(unitId);
  if(duplicate && duplicate.id !== obsId) { toast('มีค่าวัดของแปลงนี้ในวันเดียวกันแล้ว กรุณาแก้ไขรายการเดิม'); return false; }
  tr.observations = tr.observations || [];
  const old = obsId ? tr.observations.find(o => o.id === obsId) : null;
  let projectFields = {};
  try { if (typeof projectObservationFields === 'function') projectFields = projectObservationFields(tr,old); }
  catch (error) { toast(error.message); return false; }
  const data = {
    id: old ? old.id : uid(),
    ...projectFields,
    revisions: old ? [...(old.revisions || []), {date:old.date,metric:old.metric,value:old.value,unit:old.unit,note:old.note,photos:(old.photos || []).slice(),editedAt:Date.now()}] : [],
    unitId,
    date,
    metricId,
    metric: metric.name || trialMetric(tr, metricId),
    value,
    ...(samples ? {samples} : {}),
    unit: document.getElementById("tro_unitlabel").value.trim() || metric.unit || trialUnitLabel(tr, metricId),
    note: document.getElementById("tro_note").value.trim(),
    photos: trialObsPhotos.slice(),
    createdAt: old ? old.createdAt || Date.now() : Date.now(),
    updatedAt: Date.now()
  };
  const priorObservations=tr.observations.map(o=>JSON.parse(JSON.stringify(o))),priorUpdatedAt=tr.updatedAt;
  if (old) Object.assign(old, data);
  else tr.observations.push(data);
  tr.updatedAt = Date.now();
  saveState(S);
  if (typeof storageSaveFailed!=='undefined' && storageSaveFailed) { tr.observations=priorObservations;tr.updatedAt=priorUpdatedAt;toast('ยังไม่บันทึกค่าวัด พื้นที่เก็บข้อมูลอาจเต็ม กรุณาลองใหม่');return false; }
  closeModal();
  if (projectFields.projectTaskId && route.projectId) { route.view='projectDetail'; render(); toast('บันทึกผลทดลองแล้ว'); return false; }
  route.view = "plots";
  route.tab = "trials";
  route.trialId = tr.id;
  route.trialDate = date;
  render();
  toast(old ? "แก้ไขค่าวัดแล้ว · อัปเดตกราฟวิเคราะห์" : "บันทึกค่าวัดแล้ว · อัปเดตกราฟวิเคราะห์");
  return false;
};
App.deleteTrialObs = function (trialId, obsId) {
  const tr = trialById(S, trialId);
  if (!tr) return;
  App.confirm('ลบค่าวัดนี้?', 'ค่าวัดและรูปที่แนบกับรายการนี้จะถูกลบ', () => {
  tr.observations = (tr.observations || []).filter(o => o.id !== obsId);
  tr.updatedAt = Date.now();
  saveState(S);
  rerender();
  toast("ลบค่าวัดแล้ว");
  });
};
App.trialPickPhotos = function () {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.multiple = true;
  input.style.display = "none";
  input.onchange = async () => {
    const files = input.files ? [...input.files] : [];
    input.remove();
    if (!files.length) return;
    trialPhotoUploading = true;
    toast("กำลังเพิ่มรูปค่าวัด...");
    try {
      for (const f of files) trialObsPhotos.push(await readTaskPhotoFile(f));
      renderTrialPhotoPreview();
      toast(files.length > 1 ? `เพิ่มรูป ${files.length} รูปแล้ว` : "เพิ่มรูปแล้ว");
    } catch (e) {
      toast("อ่านรูปไม่สำเร็จ — ลองไฟล์ JPG/PNG");
    }
    trialPhotoUploading = false;
  };
  document.body.appendChild(input);
  input.click();
};
App.trialRemovePhoto = function (idx) {
  trialObsPhotos.splice(idx, 1);
  renderTrialPhotoPreview();
  toast("ลบรูปแล้ว");
};
App.viewTrialTempPhoto = function (idx) {
  showTaskLightbox(trialObsPhotos, idx, next => `App.viewTrialTempPhoto(${next})`);
};
App.viewTrialObsPhoto = function (photo) {
  showTaskLightbox([photo], 0, () => "");
};
App.pickTrialTreatmentPhotos = function (trialId, treatmentId) {
  const tr = trialById(S, trialId);
  const t = tr ? trialTreatment(tr, treatmentId) : null;
  if (!t) return;
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.multiple = true;
  input.style.display = "none";
  input.onchange = async () => {
    const files = input.files ? [...input.files] : [];
    input.remove();
    if (!files.length) return;
    toast("กำลังเพิ่มรูปสรุปทรีตเมนต์...");
    try {
      t.photos = t.photos || [];
      for (const f of files) t.photos.push(await readTaskPhotoFile(f));
      tr.updatedAt = Date.now();
      saveState(S);
      rerender();
      toast(files.length > 1 ? `เพิ่มรูปสรุป ${files.length} รูปแล้ว` : "เพิ่มรูปสรุปแล้ว");
    } catch (e) {
      toast("อ่านรูปไม่สำเร็จ — ลองไฟล์ JPG/PNG");
    }
  };
  document.body.appendChild(input);
  input.click();
};
App.removeTrialTreatmentPhoto = function (trialId, treatmentId, idx) {
  const tr = trialById(S, trialId);
  const t = tr ? trialTreatment(tr, treatmentId) : null;
  if (!t) return;
  t.photos = t.photos || [];
  t.photos.splice(idx, 1);
  tr.updatedAt = Date.now();
  saveState(S);
  rerender();
  toast("ลบรูปสรุปแล้ว");
};
App.viewTrialTreatmentPhoto = function (trialId, treatmentId, idx) {
  const tr = trialById(S, trialId);
  const t = tr ? trialTreatment(tr, treatmentId) : null;
  if (!t) return;
  showTaskLightbox(t.photos || [], idx || 0, next => `App.viewTrialTreatmentPhoto('${trialId}', '${treatmentId}', ${next})`);
};

/* ---- ลิงก์แผนที่ Google จากพิกัด GPS (กดแล้วเปิดแผนที่ตำแหน่งแปลงได้เลย) ---- */
function plotHasCoordinates(p) {
  return !!p && [p.lat,p.lng].every(v=>v!=null && String(v).trim()!=='' && Number.isFinite(Number(v))) && Math.abs(Number(p.lat))<=90 && Math.abs(Number(p.lng))<=180;
}
function plotCoordinatesHtml(p) {
  return plotHasCoordinates(p) ? `<a class="gps-link" href="${mapLink(p.lat,p.lng)}" target="_blank" rel="noopener" title="${Number(p.lat).toFixed(5)}, ${Number(p.lng).toFixed(5)}">${ic('map')} เปิดแผนที่</a>` : '<span class="muted">ยังไม่ระบุตำแหน่ง</span>';
}
function mapLink(lat, lng) {
  return "https://www.google.com/maps?q=" + encodeURIComponent(String(lat)) + "," + encodeURIComponent(String(lng));
}

/* ---- สภาพอากาศรายแปลง (Open-Meteo — ฟรี ไม่ต้องใช้คีย์ ไม่ต้องสมัคร) ---- */
/* แคช 30 นาที เก็บใน localStorage — รีเฟรชหน้าแล้วตัวเลขคงที่ ไม่เปลี่ยนทุกครั้ง */
const WEATHER_TTL = 30 * 60 * 1000;
const WEATHER_STORE = "kaset-weather-cache-v5";
function weatherCacheLoad() {
  try { const raw = localStorage.getItem(WEATHER_STORE); if (raw) return JSON.parse(raw) || {}; } catch (e) {}
  return {};
}
function weatherCacheSave() {
  try { localStorage.setItem(WEATHER_STORE, JSON.stringify(WEATHER_CACHE)); } catch (e) {}
}
let WEATHER_CACHE = weatherCacheLoad();
const WEATHER_REQUESTS = new Map();
function weatherJson(url) {
  if (WEATHER_REQUESTS.has(url)) return WEATHER_REQUESTS.get(url);
  const controller = new AbortController();
  let timer;
  // Bound both the connection and response body, even if abort is ignored.
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => { reject(new Error('weather timeout')); controller.abort(); }, 15000);
  });
  const request = Promise.race([
    Promise.resolve().then(() => fetch(url, {signal: controller.signal})).then(r => {
      if (!r.ok) throw new Error('weather status ' + r.status);
      return r.json();
    }), timeout
  ]).finally(() => { clearTimeout(timer); WEATHER_REQUESTS.delete(url); });
  WEATHER_REQUESTS.set(url, request);
  return request;
}
function weatherErrorHtml(message) {
  return `<div class="weather-note" role="status">${ic('alert')} ${esc(message)}</div><button type="button" class="btn btn-outline btn-sm" onclick="App.retryWeather()">${ic('refresh')} ลองใหม่</button>`;
}
App.retryWeather = function () { renderPlotWeather(); };
/* การ์ดสภาพอากาศของแปลง — แสดง loading ก่อน แล้ว renderPlotWeather() ไปดึงข้อมูลจริงมาเติม */
/* การ์ดรูปแปลง — ถ่าย/เลือกรูป เก็บบน R2 (เก็บแค่ URL ในข้อมูล ไม่กินพื้นที่เครื่อง) */
function plotPhotoCard(p) {
  const url = p.photoUrl || "";
  return `
    <div class="section-title">รูปแปลง</div>
    <div class="card">
      ${url ? `<img src="${esc(url)}" alt="รูปแปลง" style="width:100%;border-radius:12px;display:block" loading="lazy" onclick="App.plotPhoto('${p.id}')" title="กดเพื่อเปลี่ยนรูป">`
        : `<div class="muted" style="text-align:center;padding:6px 0;font-size:.78rem">ยังไม่มีรูปแปลง</div>`}
      <div class="row" style="gap:8px;margin-top:8px">
        <button class="btn btn-sm btn-outline" style="flex:1" onclick="App.plotPhoto('${p.id}')">📷 ${url ? "เปลี่ยนรูป" : "เพิ่มรูปแปลง"}</button>
        ${url ? `<button class="btn btn-sm btn-danger-soft" onclick="App.plotPhotoRemove('${p.id}')">${ic("trash")} ลบรูป</button>` : ""}
      </div>
    </div>`;
}
App.plotPhoto = function (id) {
  const p = plotById(S, id); if (!p) return;
  const input = document.createElement("input");
  input.type = "file"; input.accept = "image/*";
  input.onchange = async () => {
    const f = input.files && input.files[0];
    if (!f) return;
    toast("กำลังอัปโหลดรูป...");
    const url = await App.uploadPhotoR2(f, 1280);
    if (!url) { toast("อัปโหลดไม่สำเร็จ — ต้องล็อกอินและมีอินเทอร์เน็ต"); return; }
    p.photoUrl = url;
    saveState(S); render();
    toast("เพิ่มรูปแปลงแล้ว (เก็บบนคลาวด์)");
  };
  input.click();
};
App.plotPhotoRemove = function (id) {
  const p = plotById(S, id); if (!p || !p.photoUrl) return;
  const url = p.photoUrl;
  p.photoUrl = "";
  saveState(S); render();
  toast("ลบรูปแปลงแล้ว");
  if (url.startsWith("http") && typeof Auth !== "undefined" && Auth.session) authCall("photo_del", { token: Auth.session.token, url }).catch(() => {});
};

/* การ์ดสภาพอากาศในหน้าแปลง — โชว์อากาศปัจจุบัน + 7 วันทันที (#weatherCard)
   พร้อมแถบเสริม "เทียบ 5 สถานี" กดเข้าหน้าเปรียบเทียบเต็มได้ */
function plotWeatherCard(p) {
  const hasCoords = plotHasCoordinates(p);
  return `
    <div class="section-title">สภาพอากาศแปลงนี้ <span class="muted" style="font-size:.72rem;font-weight:600">จากพิกัด GPS</span></div>
    <div class="card weather-card" id="weatherCard">
      ${hasCoords ? `<div class="weather-loading">${ic("pin")} กำลังดึงสภาพอากาศของ ${esc(p.name)}...</div>`
        : `<div class="weather-note">${ic("pin")} ยังไม่มีพิกัด GPS ของแปลงนี้ — กด "แก้ไขแปลง" แล้วปักหมุด เพื่อดูสภาพอากาศ</div>`}
    </div>
    ${hasCoords ? `<button class="btn btn-sm btn-outline btn-block mt-8" onclick="App.openWeather('${p.id}')" style="font-size:.82rem">เทียบพยากรณ์ 5 แหล่ง ${ic('chevron')}</button>` : ""}`;
}

/* ---------------- หน้าสภาพอากาศ (แยกจากหน้าแปลง) ---------------- */
/* เข้าจาก: การ์ดทางเข้าในหน้าแปลง / เมนู "เพิ่มเติม" — แสดงเทียบ 5 สถานี + รายละเอียด 7 วัน + คำเตือน */
function renderWeather() {
  const plots = S.plots.filter(plotHasCoordinates);
  let p = plotById(S, route.plotId);
  if (!plotHasCoordinates(p)) p = plots[0] || null;
  if (p) route.plotId = p.id;
  const fromMore = route.weatherFrom === "more";
  const backHtml = fromMore
    ? moreBackHeader("สภาพอากาศ", "เทียบพยากรณ์และแผนที่จากแปลง", "")
    : `<div class="row" style="margin-bottom:10px">
      <button class="btn btn-sm btn-ghost" onclick="${route.plotId ? `App.openPlot('${route.plotId}')` : "App.nav('plots')"}">← กลับ</button>
    </div>
    <div class="section-title">${ic("droplet")} สภาพอากาศ · พยากรณ์ 5 แหล่ง</div>`;
  return `
    ${backHtml}
    ${plots.length === 0 ? `
      <div class="card"><div class="empty"><div class="e-ico">${ic("pin")}</div><div class="e-title">ยังไม่มีแปลงที่ปักพิกัด GPS</div>
      <div class="muted">เพิ่มหรือแก้ไขแปลง แล้วปักหมุดพิกัด เพื่อดึงพยากรณ์อากาศรายแปลง</div>
      <button class="btn btn-primary btn-block mt-8" onclick="App.nav('plots')">${ic("map")} ไปหน้าแปลง</button></div></div>` : `
      <div class="row" style="gap:6px;overflow-x:auto;padding-bottom:4px;margin-bottom:10px">
        ${plots.map(pl => `<button class="btn btn-sm ${pl.id === route.plotId ? "btn-primary" : "btn-outline"}" style="white-space:nowrap" onclick="App.wxPickPlot('${pl.id}')">${cropEmoji(pl.crop)} ${esc(pl.name)}</button>`).join("")}
      </div>
      <div class="card weather-card" id="weatherCard"><div class="weather-loading">${ic("pin")} กำลังดึงรายละเอียด 7 วัน...</div></div>
      <div class="card weather-card rain-radar-card" id="rainRadarCard"><div class="weather-loading">📡 กำลังโหลดเรดาร์ฝนใกล้แปลง...</div></div>
      <div class="card weather-card" id="weatherCompare"><div class="weather-loading">กำลังดึงพยากรณ์จาก 5 แหล่ง...</div></div>`}`;
}
App.wxPickPlot = function (id) { route.plotId = id; render(); };
App.openWeather = function (plotId, from) {
  route.view = "weather";
  route.weatherFrom = from === "more" ? "more" : "";
  if (plotId) route.plotId = plotId;
  render();
};

/* ---- เทียบหลายสถานีพยากรณ์ (ฟรีทั้งหมด ไม่ใช้คีย์ · ทดสอบ CORS แล้ว) ----
   1) Open-Meteo best_match (ผสมโมเดลดีที่สุด — มี % ความน่าจะเป็นฝน)
   2) ECMWF IFS ยุโรป (แม่นสุดในโลก)  3) GFS อเมริกา  4) ICON เยอรมนี — ผ่าน Open-Meteo models=
   5) MET Norway (Yr.no นอร์เวย์) — อิสระจาก Open-Meteo จริง (hourly → รวมเป็นรายวันเอง) */
const WX_SOURCES = [
  { key: "best", name: "Open-Meteo ผสม", flag: "🌍",
    url: (la, ln) => "https://api.open-meteo.com/v1/forecast?latitude=" + la + "&longitude=" + ln + "&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max&forecast_days=3&timezone=auto" },
  { key: "ecmwf", name: "ECMWF ยุโรป", flag: "🇪🇺",
    url: (la, ln) => "https://api.open-meteo.com/v1/forecast?latitude=" + la + "&longitude=" + ln + "&models=ecmwf_ifs025&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&forecast_days=3&timezone=auto" },
  { key: "gfs", name: "GFS อเมริกา", flag: "🇺🇸",
    url: (la, ln) => "https://api.open-meteo.com/v1/forecast?latitude=" + la + "&longitude=" + ln + "&models=gfs_seamless&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max&forecast_days=3&timezone=auto" },
  { key: "icon", name: "ICON เยอรมนี", flag: "🇩🇪",
    url: (la, ln) => "https://api.open-meteo.com/v1/forecast?latitude=" + la + "&longitude=" + ln + "&models=icon_seamless&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&forecast_days=3&timezone=auto" },
  { key: "metno", name: "MET Norway", flag: "🇳🇴", custom: true }
];
/* Open-Meteo daily JSON -> [{date, tmax, tmin, mm, prob}] (prob อาจเป็น null ถ้าโมเดลไม่ให้) */
function parseOmDaily(om) {
  const d = om && om.daily; if (!d || !d.time) return [];
  const probs = d.precipitation_probability_max || [];
  return d.time.slice(0, 3).map((date, i) => ({
    date,
    tmax: d.temperature_2m_max[i], tmin: d.temperature_2m_min[i],
    mm: Number(d.precipitation_sum[i] || 0),
    prob: probs[i] == null ? null : Number(probs[i])
  }));
}
/* MET Norway compact (hourly, UTC) -> รวมเป็นรายวันตามเวลาไทย (UTC+7 ไม่มี DST) */
function parseMetNo(mj) {
  const ts = mj && mj.properties && mj.properties.timeseries; if (!ts) return [];
  const byDay = {};
  ts.forEach(e => {
    const day = new Date(new Date(e.time).getTime() + 7 * 3600e3).toISOString().slice(0, 10);
    const det = (e.data && e.data.instant && e.data.instant.details) || {};
    const pr = (e.data.next_1_hours && e.data.next_1_hours.details && e.data.next_1_hours.details.precipitation_amount) ||
               (e.data.next_6_hours && e.data.next_6_hours.details && e.data.next_6_hours.details.precipitation_amount) || 0;
    const d = byDay[day] || (byDay[day] = { date: day, tmax: -99, tmin: 99, mm: 0, prob: null });
    if (det.air_temperature != null) { d.tmax = Math.max(d.tmax, det.air_temperature); d.tmin = Math.min(d.tmin, det.air_temperature); }
    d.mm += Number(pr || 0);
  });
  return Object.values(byDay).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3)
    .map(d => ({ ...d, mm: Math.round(d.mm * 10) / 10, tmax: Math.round(d.tmax), tmin: Math.round(d.tmin) }));
}
/* ดึงข้อมูลสถานีเดียว (แคช 30 นาทีต่อสถานี) -> [{date,tmax,tmin,mm,prob}] */
function wxSourceDays(p, src) {
  const key = p.id + "|" + p.lat + "," + p.lng + "|" + src.key;
  const hit = WEATHER_CACHE[key];
  if (hit && Date.now() - hit.t < WEATHER_TTL) return Promise.resolve(hit.days);
  const req = src.custom
    ? weatherJson("https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=" + p.lat + "&lon=" + p.lng).then(parseMetNo)
    : weatherJson(src.url(p.lat, p.lng)).then(parseOmDaily);
  return req.then(days => { if (days && days.length) { WEATHER_CACHE[key] = { t: Date.now(), days }; weatherCacheSave(); } return days; });
}
/* การ์ดเทียบ 5 สถานี: ตาราง 3 วันข้างหน้า + แถวฉันทามติ (เฉลี่ยทุกสถานี + กี่สถานีชี้ฝนตก) */
function renderWeatherCompare(p) {
  const el = document.getElementById("weatherCompare");
  if (!el || !plotHasCoordinates(p)) return;
  Promise.allSettled(WX_SOURCES.map(s => wxSourceDays(p, s).then(days => ({ s, days })))).then(rs => {
    const ok = rs.filter(r => r.status === "fulfilled" && r.value.days && r.value.days.length).map(r => r.value);
    if (!ok.length) { el.innerHTML = weatherErrorHtml('โหลดพยากรณ์ไม่สำเร็จ ต้นทางอาจตอบช้าหรือเชื่อมต่อไม่ได้'); return; }
    const fmt1 = n => (n == null ? "—" : (Math.round(Number(n) * 10) / 10).toFixed(1).replace(/\.0$/, ""));
    const cell = (d) => d ? `<div class="wx-mm ${d.mm >= 1 ? "wx-wet" : ""}">💧 ${fmt1(d.mm)} มม.</div>`
      + (d.prob != null ? `<div class="wx-prob">โอกาส ${d.prob}%</div>` : "")
      + `<div class="wx-t">${d.tmax != null ? fmt1(d.tmax) + "°" : "—"}</div>` : `<div class="wx-t">—</div>`;
    const dates = ok[0].days.map(d => d.date);
    const heads = dates.map((dt, i) => i === 0 ? "วันนี้" : i === 1 ? "พรุ่งนี้" : dayNameISO(dt));
    const rows = ok.map(({ s, days }) => `
      <tr>
        <td class="wx-src">${s.flag} ${esc(s.name)}</td>
        ${dates.map((_, i) => `<td>${cell(days[i])}</td>`).join("")}
      </tr>`).join("");
    /* ฉันทามติรายวัน: เฉลี่ย มม. + กี่สถานีชี้ว่าฝนตก (มม. >= 1) */
    const cons = dates.map((dt, i) => {
      const vals = ok.map(o => o.days[i]).filter(Boolean);
      const avgMm = vals.length ? vals.reduce((a, d) => a + d.mm, 0) / vals.length : null;
      const probs = vals.map(d => d.prob).filter(v => v != null);
      const avgProb = probs.length ? Math.round(probs.reduce((a, b) => a + b, 0) / probs.length) : null;
      const wetN = vals.filter(d => d.mm >= 1).length;
      const verdict = wetN >= Math.ceil(ok.length * 0.8) ? `<span class="badge badge-blue">คาดฝน ${wetN}/${ok.length} แหล่ง</span>`
        : wetN === 0 ? `<span class="badge badge-green">คาดฝนน้อย ${ok.length}/${ok.length} แหล่ง</span>`
        : `<span class="badge badge-gray">คาดฝน ${wetN}/${ok.length} แหล่ง</span>`;
      return `<td><div class="wx-mm ${avgMm >= 1 ? "wx-wet" : ""}">💧 ${fmt1(avgMm)} มม.</div>${avgProb != null ? `<div class="wx-prob">โอกาส ${avgProb}%</div>` : ""}<div class="wx-verdict">${verdict}</div></td>`;
    }).join("");
    const failNote = ok.length < WX_SOURCES.length ? `<div class="weather-updated" style="margin-top:6px">${WX_SOURCES.length - ok.length} แหล่งดึงไม่สำเร็จชั่วคราว</div>` : "";
    el.innerHTML = `
      <div class="weather-top">
        <div>
          <div class="weather-loc">เทียบพยากรณ์ ${ok.length} แหล่ง · ${esc(p.name)}</div>
          <div class="weather-updated">ฝนสะสมที่คาด (มม.) · โอกาสฝน (%) · อุณหภูมิสูงสุด — อัปเดตทุก 30 นาที</div>
        </div>
      </div>
      <div class="wx-table-wrap"><table class="wx-table">
        <thead><tr><th></th>${heads.map(h => `<th>${h}</th>`).join("")}</tr></thead>
        <tbody>${rows}
          <tr class="wx-consensus"><td class="wx-src">🤝 ฉันทามติ</td>${cons}</tr>
        </tbody>
      </table></div>${failNote}`;
  });
}
var rainRadarMap = null;
var rainRadarLayer = null;
var rainRadarMarker = null;
var rainRadarFrames = [];
var rainRadarFrameIndex = -1;
var RAIN_VIEWER_CACHE = null;
function clearRainRadar() {
  if (rainRadarMap) {
    try { rainRadarMap.remove(); } catch (e) {}
  }
  rainRadarMap = null;
  rainRadarLayer = null;
  rainRadarMarker = null;
  rainRadarFrames = [];
  rainRadarFrameIndex = -1;
}
function rainViewerData() {
  if (RAIN_VIEWER_CACHE && Date.now() - RAIN_VIEWER_CACHE.t < 5 * 60 * 1000) return Promise.resolve(RAIN_VIEWER_CACHE.data);
  return weatherJson("https://api.rainviewer.com/public/weather-maps.json")
    .then(data => {
      RAIN_VIEWER_CACHE = { t: Date.now(), data };
      return data;
    });
}
function rainRadarFrameLabel(frame) {
  if (!frame || !frame.time) return "—";
  try {
    return new Date(frame.time * 1000).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });
  } catch (e) {
    return "—";
  }
}
function rainRadarShowFrame(idx) {
  if (!rainRadarMap || !rainRadarFrames.length) return;
  rainRadarFrameIndex = Math.max(0, Math.min(idx, rainRadarFrames.length - 1));
  const frame = rainRadarFrames[rainRadarFrameIndex];
  const meta = document.getElementById("rainRadarTime");
  if (meta) meta.textContent = `${rainRadarFrameIndex + 1}/${rainRadarFrames.length} · ${rainRadarFrameLabel(frame)}`;
  if (rainRadarLayer) {
    try { rainRadarMap.removeLayer(rainRadarLayer); } catch (e) {}
    rainRadarLayer = null;
  }
  const host = (RAIN_VIEWER_CACHE && RAIN_VIEWER_CACHE.data && RAIN_VIEWER_CACHE.data.host) || "";
  if (!host || !frame.path) return;
  rainRadarLayer = L.tileLayer(host + frame.path + "/256/{z}/{x}/{y}/2/1_1.png", {
    tileSize: 256,
    opacity: 0.68,
    maxNativeZoom: 7,
    maxZoom: 18,
    attribution: 'Weather radar by <a href="https://www.rainviewer.com/" target="_blank" rel="noopener">RainViewer</a>'
  }).addTo(rainRadarMap);
}
App.rainRadarFrame = function (step) {
  rainRadarShowFrame(rainRadarFrameIndex + step);
};
App.rainRadarLatest = function () {
  rainRadarShowFrame(rainRadarFrames.length - 1);
};
function renderRainRadar(p) {
  const card = document.getElementById("rainRadarCard");
  if (!card) return;
  clearRainRadar();
  if (!plotHasCoordinates(p)) {
    card.innerHTML = `<div class="weather-note">${ic("pin")} ยังไม่มีพิกัด GPS ของแปลงนี้ จึงเปิดเรดาร์ฝนไม่ได้</div>`;
    return;
  }
  if (typeof L === "undefined") {
    card.innerHTML = `<div class="weather-note">${ic("alert")} โหลดแผนที่ไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง</div>`;
    return;
  }
  card.innerHTML = `
    <div class="weather-top">
      <div>
        <div class="weather-loc">📡 เรดาร์ฝนใกล้แปลง ${esc(p.name)}</div>
        <div class="weather-updated">RainViewer · ภาพย้อนหลังราว 2 ชั่วโมง · ใช้ดูแนวฝนประกอบการตัดสินใจ</div>
      </div>
      <span class="rain-radar-time" id="rainRadarTime">กำลังโหลด...</span>
    </div>
    <div class="rain-radar-map" id="rainRadarMap"></div>
    <div class="rain-radar-controls">
      <button type="button" class="btn btn-sm btn-outline" onclick="App.rainRadarFrame(-1)">ย้อน</button>
      <button type="button" class="btn btn-sm btn-primary" onclick="App.rainRadarLatest()">ล่าสุด</button>
      <button type="button" class="btn btn-sm btn-outline" onclick="App.rainRadarFrame(1)">ถัดไป</button>
    </div>
    <div class="rain-radar-source">Weather radar by RainViewer · ข้อมูลเรดาร์อาจขาดหายบางพื้นที่ตามสถานีต้นทาง</div>`;
  rainRadarMap = L.map("rainRadarMap", {
    scrollWheelZoom: false,
    zoomControl: true,
    attributionControl: true
  }).setView([Number(p.lat), Number(p.lng)], 8);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
  }).addTo(rainRadarMap);
  rainRadarMarker = L.marker([Number(p.lat), Number(p.lng)]).addTo(rainRadarMap).bindPopup(esc(p.name || "แปลง"));
  const map = rainRadarMap;
  setTimeout(() => { if (rainRadarMap) rainRadarMap.invalidateSize(); }, 250);
  rainViewerData()
    .then(data => {
      if (!card.isConnected || rainRadarMap !== map) return;
      const radar = (data && data.radar) || {};
      rainRadarFrames = [...(radar.past || []), ...(radar.nowcast || [])].filter(f => f && f.path);
      if (!rainRadarFrames.length) throw new Error("no frames");
      RAIN_VIEWER_CACHE = { t: Date.now(), data };
      rainRadarShowFrame(rainRadarFrames.length - 1);
    })
    .catch(() => {
      if (!card.isConnected || rainRadarMap !== map) return;
      const meta = document.getElementById("rainRadarTime");
      if (meta) meta.textContent = "โหลดไม่ได้";
      const src = card.querySelector(".rain-radar-source");
      if (src) src.innerHTML = weatherErrorHtml('ดึงเรดาร์ฝนไม่ได้ชั่วคราว');
    });
}
/* รหัสสภาพอากาศ WMO ของ Open-Meteo -> [คำอธิบายไทย, อีโมจิ] */
const OM_CODES = {
  0: ["ท้องฟ้าแจ่มใส", "☀️"], 1: ["ฟ้าใสบางส่วน", "🌤️"], 2: ["มีเมฆบางส่วน", "⛅"], 3: ["มีเมฆมาก", "☁️"],
  45: ["มีหมอก", "🌫️"], 48: ["หมอก/น้ำค้างแข็ง", "🌫️"],
  51: ["ฝนปรอยเล็กน้อย", "🌦️"], 53: ["ฝนปรอยปานกลาง", "🌦️"], 55: ["ฝนปรอยหนาแน่น", "🌧️"], 56: ["ฝนเยือกแข็งปรอย", "🌧️"], 57: ["ฝนเยือกแข็งปรอยหนา", "🌧️"],
  61: ["ฝนเล็กน้อย", "🌧️"], 63: ["ฝนปานกลาง", "🌧️"], 65: ["ฝนหนัก", "🌧️"], 66: ["ฝนเยือกแข็ง", "🌧️"], 67: ["ฝนเยือกแข็งหนัก", "🌧️"],
  71: ["หิมะเล็กน้อย", "❄️"], 73: ["หิมะปานกลาง", "❄️"], 75: ["หิมะหนัก", "❄️"], 77: ["เกล็ดหิมะ", "🌨️"],
  80: ["ฝนโปรยเล็กน้อย", "🌦️"], 81: ["ฝนโปรยปานกลาง", "🌧️"], 82: ["ฝนโปรยหนัก", "⛈️"], 85: ["หิมะโปรยเล็กน้อย", "🌨️"], 86: ["หิมะโปรยหนัก", "❄️"],
  95: ["พายุฟ้าคะนอง", "⛈️"], 96: ["พายุฟ้าคะนอง + ลูกเห็บ", "⛈️"], 99: ["พายุรุนแรง + ลูกเห็บ", "⛈️"]
};
function omCodeInfo(code) { const w = OM_CODES[code]; return w ? w : ["อากาศแปรปรวน", "🌡️"]; }
function weatherValue(n, suffix) {
  if (n == null || n === "" || Number.isNaN(Number(n))) return "—";
  return fmtNum(Math.round(Number(n) * 10) / 10) + (suffix || "");
}
function currentTimeHHMM() {
  const d = new Date();
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}
function taskDoneDate(t) {
  if(t?.status==='done' && (t.source==='project-history' || taskDataPending(t)))return taskRecordDate(t);
  return String((t && (t.doneDate || (t.weatherSnapshot && t.weatherSnapshot.targetDate) || t.date)) || todayISO()).slice(0, 10);
}
function taskDoneTime(t) {
  const raw = String((t && (t.doneTime || (t.weatherSnapshot && t.weatherSnapshot.targetTime))) || "").slice(0, 5);
  return /^\d{2}:\d{2}$/.test(raw) ? raw : currentTimeHHMM();
}
function weatherTargetIso(date, time) {
  const d = String(date || todayISO()).slice(0, 10);
  const t = /^\d{2}:\d{2}$/.test(String(time || "")) ? String(time).slice(0, 5) : "12:00";
  return d + "T" + t + ":00";
}
function nearestWeatherHour(times, targetIso) {
  if (!Array.isArray(times) || !times.length) return -1;
  const target = new Date(targetIso).getTime();
  let best = -1, bestDiff = Infinity;
  times.forEach((time, i) => {
    const ms = new Date(time).getTime();
    const diff = Math.abs(ms - target);
    if (Number.isFinite(diff) && diff < bestDiff) {
      best = i;
      bestDiff = diff;
    }
  });
  return best;
}
function taskWeatherRecommended(t) {
  if (!t) return false;
  if (["spray", "fertilize", "water", "inspect", "harvest"].includes(t.type)) return true;
  return /(ฉีด|พ่น|ยา|ปุ๋ย|รดน้ำ|น้ำ|ตรวจ|เก็บเกี่ยว|วัชพืช)/.test(String(t.title || "") + " " + String(t.note || ""));
}
function taskWeatherPlot(t) {
  const p = t && t.plotId ? plotById(S, t.plotId) : null;
  return plotHasCoordinates(p) ? p : null;
}
async function fetchTaskWeatherSnapshot(p, target) {
  target = target || {};
  const targetDate = String(target.date || todayISO()).slice(0, 10);
  const targetTime = /^\d{2}:\d{2}$/.test(String(target.time || "")) ? String(target.time).slice(0, 5) : currentTimeHHMM();
  const targetIso = weatherTargetIso(targetDate, targetTime);
  const isPastDate = targetDate < todayISO();
  const lat = encodeURIComponent(p.lat);
  const lng = encodeURIComponent(p.lng);
  const hourlyVars = "temperature_2m,relative_humidity_2m,precipitation,rain,weather_code,wind_speed_10m,wind_direction_10m";
  const forecastVars = hourlyVars + ",precipitation_probability";
  const forecastUrl = "https://api.open-meteo.com/v1/forecast?latitude=" + lat +
    "&longitude=" + lng +
    "&current=temperature_2m,relative_humidity_2m,precipitation,rain,weather_code,wind_speed_10m,wind_direction_10m" +
    "&hourly=" + forecastVars +
    "&past_days=7&forecast_days=7&timezone=auto&wind_speed_unit=ms";
  const archiveUrl = "https://archive-api.open-meteo.com/v1/archive?latitude=" + lat +
    "&longitude=" + lng +
    "&start_date=" + encodeURIComponent(targetDate) +
    "&end_date=" + encodeURIComponent(targetDate) +
    "&hourly=" + hourlyVars +
    "&timezone=auto&wind_speed_unit=ms";
  let source = isPastDate ? "Open-Meteo Historical" : "Open-Meteo Forecast";
  let om;
  try {
    om = await fetch(isPastDate ? archiveUrl : forecastUrl).then(r => { if (!r.ok) throw new Error("weather " + r.status); return r.json(); });
  } catch (e) {
    if (!isPastDate) throw e;
    source = "Open-Meteo Forecast";
    om = await fetch(forecastUrl).then(r => { if (!r.ok) throw new Error("weather " + r.status); return r.json(); });
  }
  const c = (om && om.current) || {};
  const h = (om && om.hourly) || {};
  const targetMs = new Date(targetIso).getTime();
  const bestIdx = nearestWeatherHour(h.time || [], targetIso);
  const idx = bestIdx >= 0 ? bestIdx : 0;
  const matchedMs = h.time && h.time[idx] ? new Date(h.time[idx]).getTime() : NaN;
  if (!Number.isFinite(matchedMs) || Math.abs(matchedMs - targetMs) > 90 * 60 * 1000) {
    throw new Error("weather target hour not covered");
  }
  const codeAtTarget = Number((h.weather_code && h.weather_code[idx]) ?? c.weather_code);
  const info = omCodeInfo(codeAtTarget);
  const hourly = (h.time || [])
    .map((time, i) => {
      const code = Number(h.weather_code && h.weather_code[i]);
      const hi = omCodeInfo(code);
      return {
        time,
        hour: String(time || "").slice(11, 16),
        temperature: Number(h.temperature_2m && h.temperature_2m[i]),
        humidity: Number(h.relative_humidity_2m && h.relative_humidity_2m[i]),
        precipitation: Number(h.precipitation && h.precipitation[i]),
        rainProb: h.precipitation_probability && h.precipitation_probability[i] != null ? Number(h.precipitation_probability[i]) : null,
        windSpeed: Number(h.wind_speed_10m && h.wind_speed_10m[i]),
        windDirection: Number(h.wind_direction_10m && h.wind_direction_10m[i]),
        weatherCode: code,
        condition: hi[0],
        icon: hi[1]
      };
    })
    .filter(x => !x.time || new Date(x.time).getTime() >= targetMs)
    .slice(0, 24);
  return {
    source,
    capturedAt: new Date().toISOString(),
    targetDate,
    targetTime,
    targetIso,
    time: (h.time && h.time[idx]) || c.time || "",
    plotId: p.id,
    plotName: p.name || "",
    condition: info[0],
    icon: info[1],
    weatherCode: codeAtTarget,
    temperature: Number((h.temperature_2m && h.temperature_2m[idx]) ?? c.temperature_2m),
    humidity: Number((h.relative_humidity_2m && h.relative_humidity_2m[idx]) ?? c.relative_humidity_2m),
    precipitation: Number((h.precipitation && h.precipitation[idx]) ?? c.precipitation),
    rain: Number((h.rain && h.rain[idx]) ?? c.rain ?? 0),
    rainProb: h.precipitation_probability && h.precipitation_probability[idx] != null ? Number(h.precipitation_probability[idx]) : null,
    windSpeed: Number((h.wind_speed_10m && h.wind_speed_10m[idx]) ?? c.wind_speed_10m),
    windUnit: "m/s",
    windDirection: Number((h.wind_direction_10m && h.wind_direction_10m[idx]) ?? c.wind_direction_10m),
    hourly
  };
}
function weatherSnapshotHtml(wx, compact) {
  if (!wx || typeof wx !== "object") return "";
  if (wx.error) return `<div class="task-weather-ref">${ic("alert")} เคยพยายามดึงสภาพอากาศแล้ว แต่ดึงไม่สำเร็จ</div>`;
  const actualLabel = wx.targetDate ? `${dateLabel(wx.targetDate)} ${wx.targetTime || String(wx.time || "").slice(11, 16)}` : "";
  const captured = wx.time || (wx.capturedAt ? new Date(wx.capturedAt).toLocaleString("th-TH") : "");
  const chips = [
    `${weatherValue(wx.temperature, "°C")}`,
    `ชื้น ${weatherValue(wx.humidity, "%")}`,
    `ฝน ${weatherValue((Number(wx.rain) || Number(wx.precipitation) || 0), " มม.")}`,
    wx.rainProb != null ? `โอกาสฝน ${weatherValue(wx.rainProb, "%")}` : "",
    `ลม ${weatherValue(wx.windSpeed, " " + (wx.windUnit || "km/h"))}`
  ].filter(Boolean);
  return `
    <div class="task-weather-ref ${compact ? "compact" : ""}">
      <div class="task-weather-title">${wx.icon || "🌡️"} ${esc(wx.condition || "สภาพอากาศตอนทำงาน")}</div>
      <div class="task-weather-grid">${chips.map(x => `<span>${esc(x)}</span>`).join("")}</div>
      ${!compact && Array.isArray(wx.hourly) && wx.hourly.length ? `
      <div class="task-hourly-title">พยากรณ์รายชั่วโมงหลังบันทึก</div>
      <div class="task-hourly-strip">
        ${wx.hourly.slice(0, 12).map(h => `<div class="task-hourly-cell">
          <b>${esc(h.hour || String(h.time || "").slice(11, 16))}</b>
          <span>${h.icon || "🌡️"} ${weatherValue(h.temperature, "°")}</span>
          <small>${h.rainProb != null ? `โอกาสฝน ${fmtNum(h.rainProb)}%` : `ฝนคาด ${weatherValue(h.precipitation, " มม.")}`}</small>
          <small>ลม ${weatherValue(h.windSpeed, " " + (wx.windUnit || "km/h"))}</small>
        </div>`).join("")}
      </div>` : ""}
      <div class="task-weather-source">อ้างอิง ${esc(wx.source || "Open-Meteo")}${wx.plotName ? ` · ${esc(wx.plotName)}` : ""}${actualLabel ? ` · เวลาทำจริง ${esc(actualLabel)}` : (captured ? ` · ${esc(captured)}` : "")}${wx.capturedAt ? ` · บันทึก ${esc(new Date(wx.capturedAt).toLocaleString("th-TH"))}` : ""}</div>
    </div>`;
}
/* วันภาษาไทยสั้นจาก ISO date */
function dayNameISO(iso) { try { return "วัน" + THAI_DAYS[new Date(iso + "T12:00:00").getDay()]; } catch (e) { return ""; } }
/* คำเตือนสภาพอากาศเชิงปฏิบัติการ — แปลงพยากรณ์เป็นคำแนะนำทำงานจริง:
   ฝนใน 2 วัน -> เลื่อนพ่นยา/ใส่ปุ๋ย · ลมแรง -> งดฉีด (หยดลอย) · ฝนหนัก -> ระบายน้ำ
   และเทียบกับงานที่วางไว้ของแปลงนี้ (ฉีดยา/ใส่ปุ๋ย/เก็บเกี่ยว) ว่าชนกับฝนไหม */
function weatherAdvisoryHtml(p, c, d) {
  const out = [];
  const probs = d.precipitation_probability_max || [], sums = d.precipitation_sum || [];
  const push = (cls, icon, msg) => out.push(`<div class="adv-banner adv-${cls}"><span>${icon}</span><span>${msg}</span></div>`);
  /* 1) ฝนโปรย 60%+ ใน 2 วันข้างหน้า -> เลื่อนพ่นยา/ใส่ปุ๋ย */
  const rainDays = [];
  for (let i = 1; i <= 2 && i < (d.time || []).length; i++) {
    const pr = probs[i] == null ? 0 : Number(probs[i]);
    if (pr >= 60) rainDays.push({ i, pr, name: i === 1 ? "พรุ่งนี้" : dayNameISO(d.time[i]) });
  }
  if (rainDays.length) {
    const best = Math.max(...rainDays.map(r => r.pr));
    push("warn", ic("alert"), `ใน 2 วันข้างหน้า โอกาสฝนสูงสุด ${best}% · ${rainDays.map(r=>r.name+' '+r.pr+'%').join(' · ')} — ตรวจสภาพอากาศที่แปลงและข้อกำหนดบนฉลากก่อนวางแผนใช้วัสดุ`);
  }
  /* 2) ลมแรงตอนนี้ -> งดฉีดพ่น (หยดลอยเสี่ยง) */
  const wind = Number(c.wind_speed_10m);
  if (wind >= 10) {
    push("danger", "💨", `ลมแรง ${fmtNum(wind)} m/s — <b>งดฉีดพ่นตอนนี้</b> หยดลอยเสี่ยงฟุ้งกระเด็นถึงคน/แปลงข้างเคียง รอลมสงบก่อน`);
  } else if (wind >= 6) {
    push("info", "💨", `ลม ${fmtNum(wind)} m/s — ตรวจลมที่แปลงและข้อกำหนดบนฉลากก่อนฉีดพ่น พยากรณ์เพียงอย่างเดียวไม่ยืนยันว่าฉีดพ่นได้อย่างปลอดภัย`);
  }
  /* 3) ฝนหนัก >= 30 มม. ใน 2 วัน -> เตรียมระบายน้ำ */
  for (let i = 1; i <= 2 && i < (d.time || []).length; i++) {
    const mm = Number(sums[i] || 0);
    if (mm >= 30) { push("warn", "🌧️", `${dayNameISO(d.time[i])} ฝนหนัก ~${fmtNum(mm)} มม. — เตรียม<b>ระบายน้ำแปลง</b> กันขังเน่า และเก็บอุปกรณ์/ถุงปุ๋ยให้พ้นฝน`); break; }
  }
  /* 4) เทียบกับงานที่วางไว้ของแปลงนี้ (3 วันข้างหน้า) */
  const upcoming = S.tasks.filter(t => t.plotId === p.id && t.status === "planned" && t.date &&
    t.date >= todayISO() && t.date <= addDaysISO(todayISO(), 2));
  upcoming.forEach(t => {
    const idx = (d.time || []).indexOf(t.date);
    if (idx < 0 || idx > 2) return;
    const pr = probs[idx] == null ? 0 : Number(probs[idx]);
    const name = esc((t.title || TYPE_LABELS[t.type] || "งาน").slice(0, 40));
    if ((t.type === "spray" || t.type === "fertilize") && pr >= 50) {
      push("warn", ic("spray"), `งาน"${name}" (${dayNameISO(t.date)}) มีโอกาสฝน ${pr}% — พิจารณา<b>เลื่อนวัน</b>หรือทำให้เสร็จก่อนฝนตก`);
    } else if (t.type === "harvest" && (pr >= 50 || Number(sums[idx] || 0) >= 10)) {
      push("danger", ic("box"), `กำหนด<b>เก็บเกี่ยว</b>วัน${dayNameISO(t.date)} แต่มีโอกาสฝน ${pr}% (~${fmtNum(sums[idx] || 0)} มม.) — ถ้าผลผลิตพร้อม<b>รีบเก็บก่อนฝน</b> คุณภาพดีกว่า`);
    }
  });
  return out.join("");
}

/* Open-Meteo forecast, cached for 30 minutes per plot coordinate. */
function renderPlotWeather() {
  const el = document.getElementById("weatherCard");
  if (!el) return;
  const p = plotById(S, route.plotId);
  if (!p) { el.innerHTML = weatherErrorHtml('ไม่พบแปลง กรุณาเลือกแปลงอีกครั้ง'); return; }
  // Optional radar/map failures must not block the main forecast.
  for (const [load, id] of [[renderRainRadar, 'rainRadarCard'], [renderWeatherCompare, 'weatherCompare']]) {
    try { load(p); } catch (error) {
      const card = document.getElementById(id);
      if (card) card.innerHTML = weatherErrorHtml('โหลดส่วนนี้ไม่สำเร็จ กรุณาลองใหม่');
    }
  }
  if (!plotHasCoordinates(p)) { el.innerHTML = `<div class="weather-note">${ic('pin')} ยังไม่มีพิกัด GPS ของแปลงนี้</div>`; return; }
  const ckey = p.id + "|" + p.lat + "," + p.lng;
  const hit = WEATHER_CACHE[ckey];
  if (hit && Date.now() - hit.t < WEATHER_TTL) { el.innerHTML = hit.html; fillWeatherAddress(p); return; }
  el.innerHTML = `<div class="weather-loading">${ic("pin")} กำลังดึงสภาพอากาศของ ${esc(p.name)}...</div>`;
  /* Open-Meteo — ฟรี ไม่ต้องใช้คีย์ · best_match = ผสมโมเดลที่ดีที่สุด (มี % ความน่าจะเป็นฝน) 7 วัน */
  const url = "https://api.open-meteo.com/v1/forecast?latitude=" + p.lat + "&longitude=" + p.lng +
    "&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m" +
    "&hourly=temperature_2m,relative_humidity_2m,precipitation,precipitation_probability,weather_code,wind_speed_10m" +
    "&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,weather_code" +
    "&forecast_days=7&timezone=auto&wind_speed_unit=ms";
  return weatherJson(url)
    .then(om => {
      if (!om || !om.current || !om.daily) throw new Error("empty");
      const c = om.current;
      const d = om.daily;
      const h = om.hourly || {};
      const [cond, emoji] = omCodeInfo(c.weather_code);
      /* แสดงทศนิยม 1 ตำแหน่ง (ไม่ปัดเลขทิ้ง — เช่น 31.4°C) */
      const fmt1 = n => (n == null ? "—" : (Math.round(Number(n) * 10) / 10).toFixed(1).replace(/\.0$/, ""));
      const nowMs = c.time ? new Date(c.time).getTime() : Date.now();
      const hours = (h.time || [])
        .map((time, i) => {
          const [hc, he] = omCodeInfo(h.weather_code && h.weather_code[i]);
          return {
            time,
            hour: String(time || "").slice(11, 16),
            temp: h.temperature_2m && h.temperature_2m[i],
            hum: h.relative_humidity_2m && h.relative_humidity_2m[i],
            rain: h.precipitation && h.precipitation[i],
            prob: h.precipitation_probability && h.precipitation_probability[i] != null ? Number(h.precipitation_probability[i]) : null,
            wind: h.wind_speed_10m && h.wind_speed_10m[i],
            cond: hc,
            emoji: he
          };
        })
        .filter(x => !x.time || new Date(x.time).getTime() >= nowMs)
        .slice(0, 12);
      const hourlyHtml = hours.length ? `
      <div class="weather-hourly-title">รายชั่วโมงถัดไป <span>เปอร์เซ็นต์คือโอกาสฝนตามโมเดล ไม่ใช่ฝนตกจริง</span></div>
      <div class="weather-hourly-strip">
        ${hours.map(x => `<div class="weather-hourly-cell">
          <b>${esc(x.hour)}</b>
          <span>${x.emoji} ${fmt1(x.temp)}°</span>
          <small>${x.prob != null ? `โอกาสฝน ${fmtNum(x.prob)}%` : `ฝนคาด ${fmt1(x.rain)} มม.`}</small>
          <small>ลม ${fmt1(x.wind)} m/s</small>
        </div>`).join("")}
      </div>` : "";
      const days = (d.time || []).slice(0, 7).map((day, i) => {
        const [dc, de] = omCodeInfo(d.weather_code[i]);
        const probs = d.precipitation_probability_max || [];
        const pr = probs[i] == null ? null : Number(probs[i]);
        return `<div class="wday">
      <div class="wday-name">${THAI_DAYS[new Date(day + "T12:00:00").getDay()]}</div>
      <div class="wday-emoji">${de}</div>
      <div class="wday-temp">${fmt1(d.temperature_2m_max[i])}°/${fmt1(d.temperature_2m_min[i])}°</div>
      <div class="wday-rain">${pr != null ? "โอกาส " + pr + "%" : "ฝนรวม " + fmt1(d.precipitation_sum[i]) + " มม."}</div>
    </div>`;
      }).join("");
      const timeStr = c.time ? String(c.time).slice(11, 16) : "";
      const html = `
      <div class="weather-top">
        <div>
          <div class="weather-loc">${ic("pin")} ${esc(p.name)}<span class="weather-addr"></span></div>
          <div class="weather-updated">🌍 Open-Meteo · พยากรณ์ตามโมเดล — ข้อมูลล่าสุด ${timeStr} · อัปเดตอัตโนมัติทุก 30 นาที</div>
        </div>
        <a class="weather-map" href="${mapLink(p.lat, p.lng)}" target="_blank" rel="noopener">${ic("map")} แผนที่</a>
      </div>
      <div class="weather-now">
        <span class="weather-emoji">${emoji}</span>
        <div>
          <div class="weather-temp">${fmt1(c.temperature_2m)}°C</div>
          <div class="weather-cond">${cond}</div>
        </div>
      </div>
      <div class="weather-chips">
        <span>💧 ความชื้น ${fmt1(c.relative_humidity_2m)}%</span>
        <span>🌧️ ฝนล่าสุด ${fmt1(c.precipitation)} มม.</span>
        <span>💨 ลม ${fmt1(c.wind_speed_10m)} m/s</span>
      </div>
      ${hourlyHtml}
      ${weatherAdvisoryHtml(p, c, d)}
      <div class="weather-days">${days}</div>`;
      WEATHER_CACHE[ckey] = { t: Date.now(), html };
      weatherCacheSave();
      el.innerHTML = html;
      fillWeatherAddress(p);
    })
    .catch(error => {
      el.innerHTML = weatherErrorHtml(error.message === 'weather timeout' ? 'รอข้อมูลเกิน 15 วินาที ต้นทางตอบช้าหรือเชื่อมต่อไม่ได้' : 'โหลดสภาพอากาศไม่สำเร็จ กรุณาตรวจการเชื่อมต่อแล้วลองใหม่');
    });
}
/* ---- ที่อยู่/อำเภอจากพิกัด (Nominatim/OpenStreetMap — ฟรี ไม่ต้องใช้คีย์) ---- */
const GEO_CACHE = {};
function reverseGeocode(p) {
  const gkey = p.lat + "," + p.lng;
  const hit = GEO_CACHE[gkey];
  if (hit && Date.now() - hit.t < 86400000) return Promise.resolve(hit.name);
  return weatherJson("https://nominatim.openstreetmap.org/reverse?lat=" + p.lat + "&lon=" + p.lng + "&format=json&accept-language=th")
    .then(j => {
      const a = j.address || {};
      const parts = [a.county, a.province, a.city].filter(Boolean);
      const name = parts.length ? parts.join(", ") : "";
      GEO_CACHE[gkey] = { t: Date.now(), name };
      return name;
    })
    .catch(() => "");
}
/* เติมชื่อที่อยู่ (อำเภอ/จังหวัด) ลงการ์ด — โหลดทีหลัง ไม่บล็อกข้อมูลอากาศ */
function fillWeatherAddress(p) {
  const s = document.querySelector("#weatherCard .weather-addr");
  if (!s) return;
  reverseGeocode(p).then(name => { if (s && name) s.textContent = " · 📍 " + name; });
}
/* รีเฟรชสภาพอากาศอัตโนมัติทุก 10 นาที (จริงๆ อัปเดตทุก 30 นาทีตาม TTL แคช) —
   ขณะอยู่หน้ารายละเอียดแปลง ไม่ต้องกดรีเฟรชเอง และเลขไม่เปลี่ยนทุกครั้งที่รีเฟรช */
setInterval(() => {
  if ((route.view === "weather" || route.view === "plotDetail") && document.getElementById("weatherCard")) renderPlotWeather();
}, 600000);

/* ---------------- Plot detail ---------------- */
function renderPlotDetail() {
  const p = plotById(S, route.plotId);
  if (!p) { route.view = "plots"; return renderPlots(); }
  const fin = plotFinance(S, p.id);
  const cycles = S.cycles.filter(c => c.plotId === p.id).sort((a, b) => b.startDate.localeCompare(a.startDate));
  const tasks = S.tasks.filter(t => t.plotId === p.id).sort((a, b) => b.date.localeCompare(a.date));
  const activeCycle = cycles.find(c => c.status === "active");
  /* กรองงาน/กิจกรรมตามรอบการปลูก (ดูเฉพาะรอบที่เลือก) — งานที่ cycleId ไม่อยู่ในรอบของแปลงนี้ ถือว่า "ไม่มีรอบ" ด้วย */
  const noCycleTasks = tasks.filter(t => !t.cycleId || !cycles.some(c => c.id === t.cycleId));
  const shownTasks = plotTaskCycle === "__none__" ? noCycleTasks
    : (plotTaskCycle ? tasks.filter(t => t.cycleId === plotTaskCycle) : tasks);
  const tab = ["overview", "cycles", "tasks", "materials", "setup"].includes(plotDetailTab) ? plotDetailTab : "overview";
  const tabBtn = (key, icon, label, count) => `
    <button type="button" class="detail-tab ${tab === key ? "active" : ""}" data-plot-tab="${key}" aria-pressed="${tab === key}" onclick="App.plotDetailTab('${key}')">
      ${ic(icon)} <span>${label}</span>${count != null ? `<b>${fmtNum(count)}</b>` : ""}
    </button>`;
  const cyclesHtml = `
    <div class="section-title">รอบการปลูก (${cycles.length})</div>
    ${cycles.length === 0 ? `<div class="card"><div class="empty"><div class="e-ico">${ic("leaf")}</div><div class="e-title">ยังไม่มีรอบการปลูก</div><div class="muted">กดเริ่มปลูกได้เลย</div></div></div>` : ""}
    <div class="card-grid">
    ${cycles.map(c => {
      const cf = cycleFinance(S, c.id);
      const n = tasks.filter(t => t.cycleId === c.id).length;
      return `
      <article class="card cycle-card">
        <div class="row">
          <div class="plot-emoji">${cropEmoji(c.plant)}</div>
          <div class="grow">
            <button class="plot-name card-open" onclick="App.openCycle('${c.id}')">${esc(c.plant)} <span class="badge badge-blue">รอบ ${c.round || "—"}</span></button>
            <div class="muted">เริ่ม ${dateLabel(c.startDate)} · ${cycleDurationLabel(c)}</div>
          </div>
          ${c.status === "active" ? `<span class="badge badge-green">กำลังปลูก</span>` : `<span class="badge badge-gray">ปิดรอบ</span>`}
        </div>
        <div class="meta-grid">
          <div class="meta-box"><div class="lb">รายรับ</div><div class="vl">${fmtMoney(cf.revenue)} บาท</div></div>
          <div class="meta-box"><div class="lb">ต้นทุน</div><div class="vl">${fmtMoney(cf.cost)} บาท</div></div>
          <div class="meta-box"><div class="lb">${c.status === "active" ? "ส่วนต่างปัจจุบัน" : "กำไร/ขาดทุน"}</div><div class="vl ${cf.net >= 0 ? "price-trend-up" : "price-trend-down"}">${fmtMoney(cf.net)} บาท</div></div>
          <div class="meta-box"><div class="lb">สถานะ</div><div class="vl" style="font-size:.78rem">${cycleHasHarvest(S,c.id) ? "มีผลผลิตแล้ว" : "ยังไม่มีบันทึกผลผลิต"}</div></div>
        </div>
        <div class="actions-row" style="margin-top:10px">
          <button class="btn btn-sm btn-ghost" onclick="event.stopPropagation();App.modalCycle('${c.plotId}', '${c.id}')">${ic("pencil")} แก้ไขรอบ</button>
          ${c.status === "active" ? `<button class="btn btn-sm btn-ghost" onclick="event.stopPropagation();App.completeCycle('${c.id}')">${ic("check")} ปิดรอบการปลูก</button>` : `<button class="btn btn-sm btn-outline" onclick="event.stopPropagation();App.reopenCycle('${c.id}')">${ic("refresh")} เปิดรอบอีกครั้ง</button>`}
        </div>
        <button class="cycle-open-hint card-open" onclick="App.openCycle('${c.id}')">${ic("chevron")} ดู ${n} กิจกรรมของรอบนี้</button>
      </article>`;
    }).join("")}
    </div>`;
  const tasksHtml = `
    <div class="section-title">งาน/กิจกรรมของแปลงนี้ (${shownTasks.length})</div>
    <div class="stock-cat-wrap">
      <select class="stock-cat-select" onchange="App.plotTaskFilter(this.value)" aria-label="กรองรอบการปลูก">
        <option value="" ${plotTaskCycle === "" ? "selected" : ""}>ทุกๆ รอบ (${tasks.length})</option>
        ${cycles.map(c => `<option value="${c.id}" ${plotTaskCycle === c.id ? "selected" : ""}>${esc(c.plant)} · รอบ ${esc(c.round || '—')} (${tasks.filter(t => t.cycleId === c.id).length})</option>`).join("")}
        ${noCycleTasks.length ? `<option value="__none__" ${plotTaskCycle === "__none__" ? "selected" : ""}>ไม่มีรอบ (${noCycleTasks.length})</option>` : ""}
      </select>
    </div>
    ${typeof notebookHistoryHtml === 'function' ? notebookHistoryHtml(shownTasks,'plot:'+p.id+':'+plotTaskCycle,{showCycle:true}) : '<p role="status">กำลังโหลดประวัติงาน...</p>'}`;
  const overviewHtml = `
    <section class="plot-current-cycles"><h2>รอบที่กำลังปลูก</h2>${cycles.filter(c=>c.status==='active').map(c=>`<button class="btn btn-outline" onclick="App.openCycle('${c.id}')">${esc(c.plant)} · รอบ ${c.round || '-'} · อายุ ${ageDays(c.startDate)} วัน</button>`).join('') || '<p class="muted">ยังไม่มีรอบที่กำลังปลูก</p>'}</section>
    <section class="plot-recent-work"><h2>งานที่ต้องทำ</h2>${tasks.filter(t=>!['done','failed'].includes(t.status)).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,3).map(t=>taskRowHtml(t,{showDate:true,showNote:false})).join('') || '<p class="muted">ไม่มีงานที่รอทำ</p>'}<button class="btn btn-ghost btn-sm" onclick="App.plotDetailTab('tasks')">${ic('calendar')} ดูกิจกรรมทั้งหมด</button></section>
    <section class="plot-recent-work"><h2>ผลตรวจล่าสุด</h2>${tasks.filter(t=>t.type==='inspect' && t.status==='done').slice(0,1).map(t=>taskRowHtml(t,{showDate:true,showNote:false})).join('') || '<p class="muted">ยังไม่มีผลตรวจที่บันทึก</p>'}</section>
    <div class="section-title">รายรับและต้นทุนของแปลงนี้</div>
    <div class="card" style="background:linear-gradient(135deg,var(--green-dark),var(--green-deep));color:#fff;border:none">
      <div class="row row-between">
        <div>
          <div style="font-size:.75rem;opacity:.85">ส่วนต่างรายรับ − ต้นทุน · ทุกรอบ</div>
          <div class="bold" style="font-size:1.5rem">${fmtMoney(fin.net)} บาท</div>
          <div style="font-size:.7rem;opacity:.85">รายได้ ${fmtMoney(fin.revenue)} · ต้นทุน ${fmtMoney(fin.cost)}</div>
          ${p.sizeRai > 0 ? `<div style="font-size:.7rem;opacity:.85;margin-top:4px">ต่อไร่: ต้นทุน <b>${fmtMoney(Math.round(fin.cost / p.sizeRai))}</b> · ส่วนต่าง <b>${fmtMoney(Math.round(fin.net / p.sizeRai))}</b> บ./ไร่</div>` : ""}
        </div>
        <span class="kpi-icon" style="font-size:2rem">${ic(fin.net >= 0 ? "chart" : "alert")}</span>
      </div>
    </div>
    <details class="plot-weather-details"><summary>${ic('cloud')} สภาพอากาศและพยากรณ์</summary>${plotWeatherCard(p)}</details>`;
  const setupHtml = `<div class="actions-row"><button class="btn btn-outline" onclick="App.modalPlot('${p.id}')">${ic('pencil')} แก้ไขแปลง</button><button class="btn btn-outline" onclick="App.modalShare('${p.id}')">${ic('user')} แชร์</button><button class="btn btn-outline" onclick="App.modalTrial('${p.id}')">${ic('search')} สร้างแปลงทดลอง</button></div>${plotPhotoCard(p)}${plotWaterZonesCard(p)}${plotWaterCard(p)}`;
  const materialsHtml = tab === 'materials' ? (typeof materialHistoryHtml === 'function' ? materialHistoryHtml(p.id) : '<p role="status">กำลังโหลดประวัติยาและปุ๋ย...</p>') : '';
  const content = tab === 'materials' ? materialsHtml : tab === "cycles" ? cyclesHtml : (tab === "tasks" ? tasksHtml : tab === 'setup' ? setupHtml : overviewHtml);
  return `
    <div class="row" style="margin-bottom:10px">
      <button class="btn btn-sm btn-ghost" onclick="App.goPlots()">← กลับไปแปลงทั้งหมด</button>
    </div>
    <div class="card plot-detail-header">
      <div class="plot-top">
        <div class="plot-emoji">${cropEmoji(p.crop)}</div>
        <div class="grow">
          <div class="plot-name">${esc(p.name)} ${p.status === "active" ? `<span class="badge badge-green">เปิดใช้งาน</span>` : `<span class="badge badge-gray">ว่าง</span>`}</div>
        </div>
      </div>
      <p class="plot-header-context">${fmtNum(p.sizeRai)} ไร่ · ${activeCycle ? esc(activeCycle.plant) + ' · รอบ ' + esc(activeCycle.round || '—') + (cycles.filter(c=>c.status==='active').length > 1 ? ' · กำลังปลูก ' + cycles.filter(c=>c.status==='active').length + ' รอบ' : '') : 'ยังไม่มีรอบที่กำลังปลูก'}</p>
      <div class="meta-grid" id="plotHeaderMeta">
        <div class="meta-box"><div class="lb">ขนาดพื้นที่</div><div class="vl">${fmtNum(p.sizeRai)} ไร่</div></div>
        <div class="meta-box"><div class="lb">พิกัด GPS</div><div class="vl" style="font-size:.85rem">${plotCoordinatesHtml(p)}</div></div>
        <div class="meta-box"><div class="lb">รอบที่กำลังปลูก</div><div class="vl" style="font-size:.78rem">${cycles.filter(c=>c.status==='active').length} รอบ</div></div>
        <div class="meta-box"><div class="lb">จำนวนรอบ</div><div class="vl">${cycles.length} รอบ</div></div>
      </div>
      <div class="actions-row">
        ${activeCycle ? "" : `<button class="btn btn-sm btn-primary" onclick="App.modalCycle('${p.id}')">${ic("leaf")} เริ่มปลูก</button>`}
        <button class="btn btn-sm btn-primary" onclick="App.modalTask(todayISO(), { plotId: '${p.id}' })">${ic("plus")} เพิ่มกิจกรรม</button>
        <div class="plot-header-tools" id="plotHeaderTools"><button class="btn btn-sm btn-outline" onclick="App.modalTask(todayISO(), { plotId: '${p.id}', type: 'inspect', status: 'done' })">${ic('search')} ตรวจแปลง</button>
        <button class="btn btn-sm btn-ghost" onclick="Inspection.history('${p.id}')">${ic('chart')} ผลตรวจย้อนหลัง</button></div>
      </div>
      <button type="button" class="btn btn-ghost plot-header-toggle" aria-expanded="false" aria-controls="plotHeaderMeta plotHeaderTools" onclick="App.togglePlotHeader(this)">ข้อมูลแปลงและเครื่องมือ</button>
    </div>
    <div class="plot-tabs-scroll"><div class="detail-tabs plot-detail-tabs" role="group" aria-label="มุมมองข้อมูลแปลง" data-plot-id="${esc(p.id)}">
      ${tabBtn("overview", "chart", "ภาพรวม", null)}
      ${tabBtn("cycles", "leaf", "รอบปลูก", cycles.length)}
      ${tabBtn("tasks", "calendar", "กิจกรรม", tasks.length)}
      ${tabBtn("materials", "leaf", "ยาและปุ๋ย", null)}
      ${tabBtn("setup", "gear", "ข้อมูลและระบบน้ำ", null)}
    </div></div>
    ${content}
    <details class="danger-zone plot-danger-zone">
      <summary>${ic("trash")} จัดการแปลงนี้</summary>
      <div class="muted">ลบเฉพาะเมื่อไม่ต้องใช้แปลงนี้แล้ว รอบปลูกของแปลงนี้จะถูกลบด้วย</div>
      <button class="btn btn-danger-soft btn-block mt-8" onclick="App.deletePlot('${p.id}')">${ic("trash")} ลบแปลงนี้</button>
    </details>`;
}
App.openPlot = function (id) {
  route.view = "plotDetail";
  route.plotId = id;
  plotTaskCycle = "";
  plotDetailTab = "overview";
  render();
};
App.plotDetailTab = function (tab) {
  window.PlotTabs?.capture(document.getElementById('view'),tab);
  plotDetailTab = ["overview", "cycles", "tasks", "materials", "setup"].includes(tab) ? tab : "overview";
  rerender();
};
App.plotTaskFilter = function (v) { plotTaskCycle = v; rerender(); };
/* ผูกงานที่ยังไม่มีรอบเข้ากับรอบการปลูก (จากหน้าแปลง — งานที่ไม่มีรอบมี dropdown ให้เลือก) */
App.assignTaskCycle = function (id, cycleId) {
  const t = S.tasks.find(x => x.id === id);
  if (!t) return;
  const c = cycleById(S, cycleId);
  if (!c) { toast("เลือกรอบการปลูกก่อน"); return; }
  t.cycleId = c.id;
  t.plotId = c.plotId;
  saveState(S);
  rerender();
  toast(`ผูกงานเข้ารอบ "${c.plant}" แล้ว`);
};

/* ---------------- Cycle detail (งาน/กิจกรรมของแต่ละรอบการปลูก) ---------------- */
let cycleCal = { y: 0, m: 0, sel: null }; // ปฏิทินรายรอบ (เดือนเริ่มจากเดือนปลูกรอบนี้)
/* ปฏิทินกิจกรรมของรอบนี้ — เห็นวันไหนมีงาน (เขียว=เสร็จ เหลือง=แผน แดง=เลยกำหนด) กดวันที่ดูงานวันนั้น */
function cycleCalCardHtml(c) {
  const { y, m, sel } = cycleCal;
  const firstDow = new Date(y, m, 1).getDay();
  const dim = new Date(y, m + 1, 0).getDate();
  const today = todayISO();
  const cycleTasks = S.tasks.filter(t => t.cycleId === c.id);
  let cells = "";
  for (let i = 0; i < 42; i++) {
    const dayNum = i - firstDow + 1;
    const inMonth = dayNum >= 1 && dayNum <= dim;
    const dateStr = inMonth ? `${y}-${String(m + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}` : null;
    const dayTasks = dateStr ? cycleTasks.filter(t => t.date === dateStr) : [];
    let dotCls = "";
    if (dayTasks.length) {
      dotCls = dayTasks.some(t => taskStatusOf(t) === "overdue") ? "dot-red"
        : dayTasks.some(t => taskStatusOf(t) === "failed") ? "dot-gray"
        : dayTasks.some(t => taskStatusOf(t) === "planned") ? "dot-amber" : "dot-green";
    }
    const dots = dotCls ? `<span class="dots"><i class="${dotCls}"></i></span>` : "";
    const cls = [inMonth ? "" : "other", dateStr === today ? "today" : "", dateStr === sel ? "selected" : ""].join(" ");
    cells += inMonth ? `<button class="cal-day ${cls}" aria-label="${dateLabel(dateStr)}${dayTasks.length ? ' · ' + dayTasks.length + ' งาน' : ''}" aria-pressed="${dateStr === sel}" onclick="App.cycleCalPick('${dateStr}')">${dayNum}${dots}</button>` : '<span class="cal-day other" aria-hidden="true"></span>';
  }
  const selTasks = sel ? cycleTasks.filter(t => t.date === sel) : [];
  return `
    <div class="card cal-card cal-sm">
      <div class="cal-head">
        <button class="cal-nav" aria-label="เดือนก่อนหน้า" onclick="App.cycleCalMove(-1)">‹</button>
        <div class="cal-title">${THAI_MONTHS[m]} ${y + 543}</div>
        <button class="cal-nav" aria-label="เดือนถัดไป" onclick="App.cycleCalMove(1)">›</button>
      </div>
      <div class="cal-grid">
        ${THAI_DAYS.map(d => `<div class="cal-dow">${d}</div>`).join("")}
        ${cells}
      </div>
      <div class="legend">
        <span><i class="dot-green"></i> เสร็จ</span>
        <span><i class="dot-amber"></i> แผน</span>
        <span><i class="dot-red"></i> เลยกำหนด</span>
        <button class="cal-today" onclick="App.cycleCalToday()">${ic("calendar")} วันนี้</button>
      </div>
      ${sel ? `
      <div class="cycle-cal-day">
        <div class="row row-between" style="margin-bottom:6px">
          <div class="bold" style="font-size:.8rem">งานวันที่ ${dateLabel(sel)}</div>
          ${c.status === "active" ? `<button class="btn btn-sm btn-primary" onclick="App.modalTask('${sel}', { cycleId: '${c.id}' })">${ic("plus")} เพิ่มกิจกรรม</button>` : ""}
        </div>
        ${selTasks.length === 0 ? `<div class="muted" style="font-size:.75rem">ไม่มีงานของรอบนี้ในวันนี้ — กด + เพิ่มกิจกรรม ได้เลย</div>` : ""}
        ${selTasks.map(t => taskRowHtml(t, { showDate: false, showNote: true, showDelete: true })).join("")}
      </div>` : ""}
    </div>`;
}
App.cycleCalPick = function (d) { cycleCal.sel = d || null; rerender(); };
App.cycleCalMove = function (dir) {
  cycleCal.m += dir;
  if (cycleCal.m < 0) { cycleCal.m = 11; cycleCal.y--; }
  if (cycleCal.m > 11) { cycleCal.m = 0; cycleCal.y++; }
  cycleCal.sel = null;
  rerender();
};
/* กระโดดกลับมาที่วันนี้ (ปฏิทินรายรอบ) */
App.cycleCalToday = function () {
  const now = new Date();
  cycleCal = { y: now.getFullYear(), m: now.getMonth(), sel: todayISO() };
  rerender();
};
function cycleJourneyHtml(c, tasks) {
  const actual = tasks.filter(taskHasActuals);
  const pending = tasks.filter(t => t.status === "planned").sort((a,b) => String(a.date || '').localeCompare(String(b.date || '')));
  const care = actual.filter(t => t.type !== "harvest");
  const harvest = actual.filter(t => t.type === "harvest");
  const carePlans = pending.filter(t => t.type !== "harvest");
  const executionSummary = rows => [
    [rows.filter(t => t.status === 'done').length, 'ทำสำเร็จ'],
    [rows.filter(t => t.status === 'failed' && t.execution === 'partial').length, 'ทำบางส่วน'],
    [rows.filter(t => t.status === 'failed' && t.execution === 'full').length, 'ทำแล้วแต่ผลไม่เป็นไปตามเป้า']
  ].filter(([count]) => count).map(([count,label]) => `${label} ${fmtNum(count)} งาน`).join(' · ');
  const allSuccessful = rows => rows.length > 0 && rows.every(t => t.status === 'done');
  const steps = [
    { label: "เริ่มรอบปลูก", detail: dateLabel(c.startDate), complete: true },
    { label: "ดูแลแปลง", detail: care.length ? executionSummary(care) : carePlans.length ? `${fmtNum(carePlans.length)} งานที่วางแผน` : "ยังไม่มีบันทึกงานดูแล", complete: allSuccessful(care), started: care.length > 0 },
    { label: "เก็บเกี่ยว", detail: harvest.length ? executionSummary(harvest) : "ยังไม่มีบันทึกเก็บเกี่ยว", complete: allSuccessful(harvest), started: harvest.length > 0 },
    { label: "ปิดรอบ", detail: c.status === "done" ? (c.endDate ? dateLabel(c.endDate) : "ปิดรอบแล้ว") : "ยังเปิดรอบอยู่", complete: c.status === "done" }
  ];
  const next = pending[0];
  return `<section class="card work-journey" aria-label="ขั้นตอนรอบปลูก"><div class="work-journey-head"><div><h2>เส้นทางรอบปลูก</h2><p>อ้างอิงจากกิจกรรมที่บันทึกจริง · ${executionSummary(actual) || 'ยังไม่มีงานที่ลงมือทำ'} · รอทำ ${fmtNum(pending.length)} งาน</p></div></div>
    <ol class="work-journey-steps">${steps.map((step,i) => `<li class="${step.complete ? "complete" : "waiting"}"><span class="work-journey-mark">${step.complete ? ic("check") : step.started ? ic("clock") : i+1}</span><span><b>${step.label}</b><small>${esc(step.detail)}</small></span></li>`).join("")}</ol>
    ${next ? `<button class="work-journey-next" onclick="App.viewTask('${next.id}')"><span><b>งานถัดไป · ${esc(next.title)}</b><small>${esc(dateLabel(next.date))}</small></span>${ic("chevron")}</button>` : c.status === "active" ? `<button class="work-journey-next" onclick="App.modalTask(todayISO(), {cycleId:'${c.id}'})"><span><b>เพิ่มงานในรอบนี้</b><small>วางแผนหรือบันทึกงานที่ทำแล้ว</small></span>${ic("plus")}</button>` : ""}</section>`;
}
function renderCycleDetail() {
  const c = cycleById(S, route.cycleId);
  if (!c) { route.view = "plots"; return renderPlots(); }
  if (typeof renderCycleNotebook === 'function') return renderCycleNotebook(c);
  const p = plotById(S, c.plotId);
  const cf = cycleFinance(S, c.id);
  /* ต้นทุนรวมของงานเดียว (costItems หลายรายการ หรือ cost เดี่ยว) — ใช้เรียง/กรอง */
  const costOf = t => {
    if (t.costItems && t.costItems.length) return t.costItems.reduce((a, ci) => a + (ci.totalCost || (Number(ci.qty || 0) * Number(ci.unitCost || 0)) || 0), 0);
    return Number(t.cost || 0);
  };
  /* กรอง + เรียงตามตัวเลือกของผู้ใช้ (เก่า→ใหม่ ให้เห็นงานแรกของรอบได้ไม่ต้องเลื่อนล่างสุด) */
  const allTasks = S.tasks.filter(t => t.cycleId === c.id);
  const f = cycTaskFilter;
  let tasks = allTasks.slice();
  if (f.type) tasks = tasks.filter(t => t.type === f.type);
  if (f.status === "done") tasks = tasks.filter(t => t.status === "done");
  else if (f.status === "failed") tasks = tasks.filter(t => t.status === "failed");
  else if (f.status === "planned") tasks = tasks.filter(t => t.status !== "done" && t.status !== "failed");
  if (f.costOnly) tasks = tasks.filter(t => costOf(t) > 0);
  if (f.sort === "old") tasks.sort((a, b) => a.date.localeCompare(b.date));
  else if (f.sort === "cost") tasks.sort((a, b) => costOf(b) - costOf(a));
  else tasks.sort((a, b) => b.date.localeCompare(a.date));
  /* สรุปต้นทุนแยกรายหมวดของรอบนี้ (เฉพาะงานที่เสร็จ) */
  const cmap = costCatMap(S);
  const costByCat = {};
  let totalCost = 0;
  tasks.forEach(t => {
    if (!taskHasActuals(t)) return;
    if (t.costItems && t.costItems.length) {
      t.costItems.forEach(ci => {
        const amt = ci.totalCost || (Number(ci.qty || 0) * Number(ci.unitCost || 0)) || 0;
        if (amt > 0) { const k = ci.category || "other"; costByCat[k] = (costByCat[k] || 0) + amt; totalCost += amt; }
      });
    } else if (t.cost > 0) {
      const k = t.costCat || "other";
      costByCat[k] = (costByCat[k] || 0) + t.cost;
      totalCost += t.cost;
    }
  });
  const catRows = Object.keys(costByCat).sort((a, b) => costByCat[b] - costByCat[a]).map(k => {
    const cat = cmap[k];
    const color = (cat && cat.color) || "#64748b";
    return `<div class="cc-box"><div class="cc-label"><i style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${color};flex-shrink:0"></i>${esc(cat ? cat.label : "อื่นๆ")}</div><div class="cc-val">${fmtMoney(costByCat[k])} บาท</div></div>`;
  }).join("");
  const tab = ["overview", "calendar", "costs", "tasks", "materials"].includes(cycleDetailTab) ? cycleDetailTab : "overview";
  const tabBtn = (key, icon, label, count) => `
    <button class="detail-tab ${tab === key ? "active" : ""}" onclick="App.cycleDetailTab('${key}')">
      ${ic(icon)} <span>${label}</span>${count != null ? `<b>${fmtNum(count)}</b>` : ""}
    </button>`;
  const overviewHtml = `
    <div class="section-title">ภาพรวมรอบนี้</div>
    ${cycleJourneyHtml(c, allTasks)}
    <div class="card cycle-overview-card">
      <div class="meta-grid">
        <div class="meta-box"><div class="lb">แปลง</div><div class="vl" style="font-size:.78rem">${p ? esc(p.name) : "แปลงถูกลบ"}</div></div>
        <div class="meta-box"><div class="lb">วันที่เริ่ม</div><div class="vl">${dateLabel(c.startDate)}</div></div>
        <div class="meta-box"><div class="lb">จำนวนกิจกรรม</div><div class="vl">${fmtNum(allTasks.length)} รายการ</div></div>
        <div class="meta-box"><div class="lb">ต้นทุนที่บันทึก</div><div class="vl">${fmtMoney(totalCost)} บาท</div></div>
      </div>
      <div class="hint" style="margin-top:10px">ใช้แท็บด้านบนเพื่อดูปฏิทิน ต้นทุน หรือรายการกิจกรรมของรอบนี้โดยไม่ต้องเลื่อนยาว</div>
    </div>`;
  const calendarHtml = `
    <div class="section-title">ปฏิทินกิจกรรมของรอบนี้</div>
    ${cycleCalCardHtml(c)}`;
  const costsHtml = `
    <div class="section-title">สรุปต้นทุนรายหมวด ${totalCost > 0 ? `<span class="muted" style="font-size:.75rem;font-weight:600">รวม ${fmtMoney(totalCost)} บาท</span>` : ""}</div>
    <div class="card">
      ${catRows ? `<div class="cc-grid">${catRows}</div>` : `<div class="muted" style="text-align:center;padding:8px">ยังไม่มีต้นทุนในรอบนี้</div>`}
    </div>`;
  const tasksHtml = `
    <div class="section-title">งาน/กิจกรรมของรอบนี้ <span class="muted" style="font-size:.75rem;font-weight:600">${tasks.length === allTasks.length ? allTasks.length : "แสดง " + tasks.length + " จาก " + allTasks.length}</span></div>
    ${allTasks.length === 0 ? `
    <div class="card"><div class="muted" style="text-align:center;padding:8px">ยังไม่มีบันทึกงานในรอบนี้ — กด + เพิ่มกิจกรรม ได้เลย</div></div>` : `
    <div class="card cycf-bar">
      <select class="cycf" onchange="App.cycTaskFilter('sort', this.value)" title="เรียงลำดับ">
        <option value="new" ${f.sort === "new" ? "selected" : ""}>ใหม่ → เก่า</option>
        <option value="old" ${f.sort === "old" ? "selected" : ""}>เก่า → ใหม่</option>
        <option value="cost" ${f.sort === "cost" ? "selected" : ""}>ต้นทุนสูง → ต่ำ</option>
      </select>
      <select class="cycf" onchange="App.cycTaskFilter('type', this.value)" title="กรองประเภท">
        <option value="">ทุกประเภท</option>
        ${[...new Set(allTasks.map(t => t.type))].map(tp => `<option value="${tp}" ${f.type === tp ? "selected" : ""}>${TYPE_LABELS[tp] || tp}</option>`).join("")}
      </select>
      <select class="cycf" onchange="App.cycTaskFilter('status', this.value)" title="กรองสถานะ">
        <option value="" ${!f.status ? "selected" : ""}>ทุกสถานะ</option>
        <option value="planned" ${f.status === "planned" ? "selected" : ""}>ยังไม่เสร็จ</option>
        <option value="failed" ${f.status === "failed" ? "selected" : ""}>ไม่สำเร็จ</option>
        <option value="done" ${f.status === "done" ? "selected" : ""}>เสร็จแล้ว</option>
      </select>
      <label class="cycf-cost"><input type="checkbox" ${f.costOnly ? "checked" : ""} onchange="App.cycTaskFilter('costOnly', this.checked)"> มีค่าใช้จ่าย</label>
      ${(f.sort !== "new" || f.type || f.status || f.costOnly) ? `<button class="btn btn-sm btn-ghost" onclick="App.cycTaskFilter('reset')" title="ล้างตัวกรอง">✕ ล้าง</button>` : ""}
    </div>
    <div class="card">
      ${tasks.length === 0 ? `<div class="muted" style="text-align:center;padding:8px">ไม่มีงานตรงกับตัวกรอง — ลองล้างตัวกรอง</div>` : ""}
      ${tasks.map(t => taskRowHtml(t, { showDate: true, showNote: true, showDelete: true })).join("")}
    </div>`}`;
  const content = tab === "materials" && typeof cycleNotebookHtml === 'function' ? cycleNotebookHtml(c) : tab === "calendar" ? calendarHtml : (tab === "costs" ? costsHtml : (tab === "tasks" ? tasksHtml : overviewHtml));
  return `
    <div class="row" style="margin-bottom:10px">
      <button class="btn btn-sm btn-ghost" onclick="App.openPlot('${c.plotId}')">← กลับไป ${p ? esc(p.name) : "แปลง"}</button>
    </div>
    <div class="card">
      <div class="plot-top">
        <div class="plot-emoji">${cropEmoji(c.plant)}</div>
        <div class="grow">
          <div class="plot-name">${esc(c.plant)} <span class="badge badge-blue">รอบ ${c.round || "—"}</span> ${c.status === "active" ? `<span class="badge badge-green">กำลังปลูก</span>` : `<span class="badge badge-gray">ปิดรอบ</span>`}</div>
          <div class="muted">${p ? esc(p.name) : "แปลงถูกลบ"} · เริ่ม ${dateLabel(c.startDate)} · ${cycleDurationLabel(c)}</div>
        </div>
      </div>
      <div class="meta-grid">
        <div class="meta-box"><div class="lb">รายรับ</div><div class="vl">${fmtMoney(cf.revenue)} บาท</div></div>
        <div class="meta-box"><div class="lb">ต้นทุน</div><div class="vl">${fmtMoney(cf.cost)} บาท</div></div>
        <div class="meta-box"><div class="lb">${c.status === "active" ? "ส่วนต่างปัจจุบัน" : "กำไร/ขาดทุน"}</div><div class="vl ${cf.net >= 0 ? "price-trend-up" : "price-trend-down"}">${fmtMoney(cf.net)} บาท</div></div>
        <div class="meta-box"><div class="lb">สถานะ</div><div class="vl" style="font-size:.78rem">${cycleHasHarvest(S,c.id) ? "มีผลผลิตแล้ว" : "ยังไม่มีบันทึกผลผลิต"}</div></div>
      </div>
      <div class="actions-row">
        ${c.status === "active" ? `<button class="btn btn-sm btn-primary" onclick="App.modalTask(todayISO(), { cycleId: '${c.id}' })">${ic("plus")} เพิ่มกิจกรรม</button>` : ""}
        <button class="btn btn-sm btn-outline" onclick="App.openShareLink('${c.plotId}', '${c.id}')">${ic("qr")} QR Passport</button>
        <button class="btn btn-sm btn-ghost" onclick="App.modalCycle('${c.plotId}', '${c.id}')">${ic("pencil")} แก้ไขรอบ</button>
        ${c.status === "active" ? `<button class="btn btn-sm btn-ghost" onclick="App.completeCycle('${c.id}')">${ic("check")} ปิดรอบการปลูก</button>` : `<button class="btn btn-sm btn-outline" onclick="App.reopenCycle('${c.id}')">${ic("refresh")} เปิดรอบการปลูกอีกครั้ง</button>`}
        <button class="btn btn-sm btn-danger-soft" onclick="App.deleteCycle('${c.id}')">${ic("trash")} ลบรอบปลูก</button>
      </div>
    </div>
    <div class="detail-tabs detail-tabs-4">
      ${tabBtn("overview", "chart", "ภาพรวม", null)}
      ${tabBtn("calendar", "calendar", "ปฏิทิน", null)}
      ${tabBtn("materials", "leaf", "ยาและปุ๋ย", null)}
      ${tabBtn("costs", "dollar", "ต้นทุน", Object.keys(costByCat).length)}
      ${tabBtn("tasks", "check", "กิจกรรม", allTasks.length)}
    </div>
    ${content}`;
}
/* ตั้งค่าตัวกรอง/เรียง "งาน/กิจกรรมของรอบนี้" — re-render หน้าเดิม (ไม่เลื่อนขึ้นหัว) */
App.cycTaskFilter = function (key, val) {
  if (key === "reset") cycTaskFilter = { sort: "new", type: "", status: "", costOnly: false };
  else cycTaskFilter[key] = val;
  rerender();
};
App.openCycle = function (id) {
  route.view = "cycleDetail"; route.cycleId = id;
  cycleDetailTab = "overview";
  /* ปฏิทินรายรอบเริ่มที่เดือนเริ่มปลูกรอบนี้ */
  const c = cycleById(S, id);
  if (c && c.startDate) {
    const d = new Date(c.startDate + "T00:00:00");
    cycleCal = { y: d.getFullYear(), m: d.getMonth(), sel: null };
  }
  render();
};
App.cycleDetailTab = function (tab) {
  cycleDetailTab = ["overview", "calendar", "costs", "tasks", "materials", "yield", "projects", "report"].includes(tab) ? tab : "overview";
  rerender();
};
App.completeCycle = function (id) {
  App.confirm("ปิดรอบการปลูก?", "รอบนี้จะถูกปิดและไม่สามารถเพิ่มกิจกรรมได้ — ถ้าปิดผิดสามารถกดเปิดรอบอีกครั้งได้ภายหลัง", () => {
    const c = cycleById(S, id);
    if (c) { c.status = "done"; c.endDate = todayISO(); delete c.closedByTaskId; }
    saveState(S);
    rerender();
    toast("ปิดรอบการปลูกเรียบร้อย");
  });
};
/* เปิดรอบการปลูกที่ปิดไปแล้วกลับมาเป็นกำลังปลูกอีกครั้ง (กันกดปิดผิดแล้วแก้อะไรไม่ได้) */
App.reopenCycle = function (id) {
  const c = cycleById(S, id);
  if (!c) return;
  c.status = "active";
  delete c.endDate;
  delete c.closedByTaskId;
  saveState(S);
  rerender();
  toast(`เปิดรอบ "${c.plant}" กลับมาแล้ว`);
};

/* ลบรอบที่เริ่มผิดได้ง่าย โดยไม่ยอมทำลายประวัติที่บันทึกจริงแล้ว */
App.deleteCycle = function (id) {
  const c = cycleById(S, id);
  if (!c) return;
  const linked = (S.tasks || []).filter(t => t.cycleId === id);
  const recorded = linked.filter(t => t.status === "done" || t.status === "failed");
  if (recorded.length) {
    App.confirm("ลบรอบนี้ไม่ได้", `รอบนี้มีงานที่บันทึกแล้ว ${recorded.length} รายการ จึงเก็บไว้เพื่อไม่ให้ประวัติ ต้นทุน และผลตรวจหาย หากไม่ใช้งานแล้วให้กด “ปิดรอบการปลูก”`, () => {});
    return;
  }
  App.confirm("ลบรอบปลูกนี้?", `แปลง “${plotById(S, c.plotId)?.name || "นี้"}” จะยังอยู่ งานที่วางแผนไว้ ${linked.length} รายการจะถูกลบไปพร้อมรอบนี้`, () => {
    S.cycles = (S.cycles || []).filter(x => x.id !== id);
    S.tasks = (S.tasks || []).filter(t => t.cycleId !== id);
    saveState(S);
    App.openPlot(c.plotId);
    toast("ลบรอบปลูกแล้ว");
  });
};

App.deletePlot = function (id) {
  App.confirm("ลบแปลงนี้?", "รอบการปลูก งานทดลอง และระบบน้ำของแปลงนี้จะถูกลบด้วย ต้องการดำเนินการต่อหรือไม่?", () => {
    S.plots = S.plots.filter(p => p.id !== id);
    S.cycles = S.cycles.filter(c => c.plotId !== id);
    S.trials = (S.trials || []).filter(tr => tr.plotId !== id);
    saveState(S);
    render();
    toast("ลบแปลงแล้ว");
  });
};
App.toggleTask = function (id) {
  const t = S.tasks.find(x => x.id === id);
  if (!t) return;
  if (t.status !== "done") {
    App.modalTaskComplete(id);
    return;
  }
  toggleTaskDone(S, id);
  if (t.status === "planned" && t.repeat?.seriesId) {
    const next = S.tasks.find(x => x.repeat?.generatedFrom === id && x.status === "planned" && !x.updatedAt);
    if (next) S.tasks = S.tasks.filter(x => x !== next);
  }
  saveState(S);
  rerender();
  toast(`ยกเลิก: ${t.title}`);
  /* ถ้ากำลังเปิดหน้าต่างรายละเอียดงานนี้อยู่ → อัปเดต modal ทันที (ไม่ต้องปิด-เปิดใหม่) */
  const root = document.getElementById("modalRoot");
  if (!root.firstElementChild) App._modalReturnFocus = document.activeElement;
  if (root && root.innerHTML.trim() !== "" && root.querySelector(".td-list")) {
    App.viewTask(id);
  }
  /* อัปเดตแผงแจ้งเตือนถ้ากำลังเปิดอยู่ */
  const np = document.getElementById("notifPanel");
  if (np && !np.hidden) renderNotifPanel();
};
App.resetTaskPlanned = function (id) {
  const t = S.tasks.find(x => x.id === id);
  if (!t) return;
  t.status = "planned";
  if (Array.isArray(t.wateringSessions)) {
    t.wateringSessions = t.wateringSessions.map(w => ({ ...w, status: "planned" }));
  }
  t.updatedAt = Date.now();
  if (S.notifDismissed) delete S.notifDismissed[id];
  if (t.repeat?.seriesId) S.tasks = S.tasks.filter(x => !(x.repeat?.generatedFrom === id && x.status === "planned" && !x.updatedAt));
  saveState(S);
  closeModal();
  rerender();
  toast(`กลับเป็นแผนแล้ว: ${t.title}`);
  const np = document.getElementById("notifPanel");
  if (np && !np.hidden) renderNotifPanel();
};
App.modalTaskComplete = function (id, returnToDetail, resultIntent) {
  const t = S.tasks.find(x => x.id === id);
  if (!t) return;
  if (!['done','failed'].includes(t.status) && resultIntent !== 'failed' && taskNeedsMaterialReview(t)) {
    App.reviewTaskCompletion(id,returnToDetail);
    return;
  }
  if (t.type === 'inspect' && resultIntent !== 'failed' && t.status !== 'failed' && typeof Inspection !== 'undefined') {
    taskEditReturnToDetail = !!returnToDetail;
    App.modalTask(todayISO(), {taskId:id, inspectionCompletion:true});
    return;
  }
  taskCompleteReturnToDetail = !!returnToDetail;
  taskDonePhotos = taskDonePhotosOf(t).slice();
  const p = t.plotId ? plotById(S, t.plotId) : null;
  const weatherPlot = taskWeatherPlot(t);
  const recommendWeather = taskWeatherRecommended(t);
  const recommendPhoto = taskPhotoRecommended(t);
  const alreadyDone = t.status === "done";
  const alreadyFailed = t.status === "failed";
  const failIntent = resultIntent === "failed" && !alreadyDone;
  const failedResult = failIntent || alreadyFailed;
  const doneDate = (alreadyDone || alreadyFailed) ? taskDoneDate(t) : todayISO();
  const doneTime = (alreadyDone || alreadyFailed) ? taskDoneTime(t) : currentTimeHHMM();
  taskDoneWaterSessions = doneWaterSessionsForTask(t);
  if (failIntent && t.type === "water" && taskDoneWaterSessions.length) {
    taskDoneWaterSessions = taskDoneWaterSessions.map(w => ({ ...w, status: "failed" }));
  }
  const evidenceHtml = `
    <div class="task-photo-panel">
      <div class="task-photo-head">
        <div><b>${failedResult ? "รูปประกอบ (ไม่บังคับ)" : "รูปหลังทำ"}</b>${failedResult ? "" : "<span>ถ่ายหลักฐานหลังตรวจแปลง ฉีดยา ใส่ปุ๋ย หรือเก็บเกี่ยว</span>"}</div>
        <button type="button" class="btn btn-sm btn-outline" onclick="App.taskPickPhotos('done')">${ic("camera")} เพิ่มรูป</button>
      </div>
      <div id="taskDonePhotoPreview">${taskPhotoPreviewHtml(taskDonePhotos, "done")}</div>
    </div>
    ${recommendPhoto && !failedResult ? `<div class="task-photo-reminder">${ic("camera")} งาน${esc(TYPE_LABELS[t.type] || "นี้")}แนะนำให้แนบรูปหลังทำไว้เป็นหลักฐาน</div>` : ""}
    <div class="field">
      <label for="tdone_note">${failedResult ? "หมายเหตุ (ไม่บังคับ)" : "หมายเหตุหลังทำ"}</label>
      <textarea id="tdone_note" rows="3" placeholder="${failedResult ? "เช่น ฝนตก หรือยังไม่ได้ทำ" : "เช่น พบเพลี้ยเล็กน้อย ฉีดตามอัตราแล้ว / ดินยังชื้นดี"}">${esc(t.doneNote || "")}</textarea>
    </div>`;
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic(failedResult ? "alert" : "check")} ${alreadyDone ? "แก้ผลหลังทำ" : (alreadyFailed ? "แก้ผลงานไม่สำเร็จ" : (failIntent ? "บันทึกงานไม่สำเร็จ" : "บันทึกผลการทำงาน"))}</h3>
    <div class="modal-sub">${esc(t.title)}${p ? ` · ${esc(p.name)}` : ""}${alreadyDone ? " · งานนี้ทำเสร็จแล้ว" : (alreadyFailed ? " · งานนี้บันทึกว่าไม่สำเร็จ" : "")}</div>
    ${failedResult ? "" : evidenceHtml}
    <div id="taskWaterResultMount">${taskDoneWaterSessionsHtml()}</div>
    <div class="form-row-2">
      <div class="field"><label for="tdone_date">${failedResult ? "วันที่บันทึกผล" : "วันที่ทำจริง"} *</label><input id="tdone_date" type="date" value="${esc(doneDate)}" max="${todayISO()}" required></div>
      <div class="field"><label for="tdone_time">${failedResult ? "เวลาที่บันทึกผล" : "เวลาที่ทำจริง"}</label><input id="tdone_time" type="time" value="${esc(doneTime)}"></div>
    </div>
    ${failedResult ? `<div class="field"><label for="tdone_execution">ได้ลงมือทำและใช้ทรัพยากรแล้วหรือยัง?</label><select id="tdone_execution"><option value="none" ${taskHasActuals(t)?'disabled':'selected'}>ยังไม่ได้ทำ / ไม่มีค่าใช้จ่ายจริง</option><option value="partial" ${t.execution==='partial'?'selected':''}>ทำบางส่วน · บันทึกเฉพาะที่ใช้จริง</option><option value="full" ${taskHasActuals(t)&&t.execution!=='partial'?'selected':''}>ทำแล้ว แต่ผลไม่เป็นไปตามเป้า</option></select><small>งานที่ใช้วัสดุไปแล้วจะคงต้นทุนและยอดใช้จริง ต้องตรวจปริมาณก่อนบันทึก</small></div><details class="task-result-optional" ${taskDonePhotos.length || t.doneNote ? "open" : ""}><summary>รูปและหมายเหตุ (ไม่บังคับ)</summary>${evidenceHtml}</details>` : ""}
    ${recommendWeather && !failedResult ? `
    <div class="task-weather-panel">
      <label class="option-box inline-option"><input type="checkbox" id="tdone_weather" ${weatherPlot ? "checked" : ""} ${weatherPlot ? "" : "disabled"}><span>${ic("droplet")} บันทึกสภาพอากาศตอนทำงาน</span></label>
      <div class="hint">${weatherPlot ? `ดึงจากพิกัดแปลง ${esc(weatherPlot.name)} ตามวันที่/เวลาที่ทำจริงด้านบน ถ้ากรอกย้อนหลัง ระบบจะใช้อากาศย้อนหลังรายชั่วโมง` : "งานนี้ยังไม่มีพิกัดแปลง จึงยังดึงสภาพอากาศอัตโนมัติไม่ได้"}</div>
      ${t.weatherSnapshot ? weatherSnapshotHtml(t.weatherSnapshot, true) : ""}
    </div>` : ""}
    <div class="modal-actions">
      <button type="button" class="btn btn-ghost" onclick="App.closeModal()">ยกเลิก</button>
      ${failedResult ? `<button type="button" class="btn btn-danger-soft" onclick="App.failTask('${id}')">${ic("save")} บันทึกไม่สำเร็จ</button>` : `
      <button type="button" class="btn btn-danger-soft" onclick="App.modalTaskComplete('${id}', true, 'failed')">${ic("alert")} งานไม่สำเร็จ</button>
      <button type="button" class="btn btn-outline" onclick="App.finishTask('${id}', true)">${alreadyDone ? "บันทึกโดยไม่แนบรูป" : "ทำเสร็จโดยไม่แนบรูป"}</button>
      <button type="button" class="btn btn-primary" onclick="App.finishTask('${id}', false)">${ic("check")} ${alreadyDone ? "บันทึกผลหลังทำ" : "บันทึกผล"}</button>`}
    </div>`);
};
App.finishTask = async function (id, allowNoPhoto) {
  if (taskPhotoUploading.done) { toast("รอเพิ่มรูปให้เสร็จก่อน"); return; }
  if (taskFinishSaving) { toast("กำลังบันทึกผลอยู่..."); return; }
  const t = S.tasks.find(x => x.id === id);
  if (!t) return;
  if (taskPhotoRecommended(t) && !allowNoPhoto && !taskDonePhotos.length) {
    const panel = document.querySelector(".task-photo-panel");
    if (panel) panel.scrollIntoView({ behavior:(typeof AppAppearance !== 'undefined' ? AppAppearance.scrollBehavior() : 'auto'), block: "center", inline: "nearest" });
    toast(`งาน${TYPE_LABELS[t.type] || "นี้"}แนะนำให้แนบรูปหลังทำ หรือกดทำเสร็จโดยไม่แนบรูป`);
    return;
  }
  const doneDateInput = document.getElementById("tdone_date");
  const doneTimeInput = document.getElementById("tdone_time");
  const doneDate = (doneDateInput?.value || "").slice(0, 10);
  const doneTime = (doneTimeInput?.value || currentTimeHHMM()).slice(0, 5);
  if (!doneDate || doneDate > todayISO() || !doneDateInput.checkValidity()) {
    if (doneDateInput) setModalFieldError(doneDateInput, "กรุณาเลือกวันที่ทำจริง ไม่เกินวันนี้");
    return;
  }
  taskFinishSaving = true;
  try {
    if (!hasTaskStockUse(t)) applyStockUse(S, t);
  } catch (e) {
    taskFinishSaving = false;
    toast(e.message);
    return;
  }
  t.planTracked = taskWasPlanned(t);
  t.status = "done";
  if (t.type === "water" && taskDoneWaterSessions.length) {
    t.wateringSessions = normalizeTaskWaterSessions(taskDoneWaterSessions.map(w => ({ ...w, status: w.status || "done" })));
  }
  t.donePhotos = taskDonePhotos.slice();
  t.doneNote = (document.getElementById("tdone_note")?.value || "").trim();
  t.doneDate = doneDate;
  t.doneTime = doneTime;
  closeCycleForTask(S, t);
  const weatherCheck = document.getElementById("tdone_weather");
  const weatherPlot = taskWeatherPlot(t);
  if (weatherCheck && weatherCheck.checked && weatherPlot) {
    toast(`กำลังดึงสภาพอากาศ ${dateLabel(doneDate)} ${doneTime}...`);
    try {
      t.weatherSnapshot = await fetchTaskWeatherSnapshot(weatherPlot, { date: doneDate, time: doneTime });
    } catch (e) {
      console.warn("weather snapshot failed", e);
      toast("บันทึกงานได้ แต่อากาศดึงไม่สำเร็จ");
    }
  }
  t.updatedAt = Date.now();
  if (S.notifDismissed) delete S.notifDismissed[id];
  if (t.repeat?.active) scheduleNextRepeatingTask(S, t, doneDate);
  saveState(S);
  if (typeof FarmOverview !== 'undefined') FarmOverview.recordSaved([id]);
  closeModal();
  rerender();
  if (taskCompleteReturnToDetail) App.viewTask(id);
  taskCompleteReturnToDetail = false;
  const n = taskAllPhotos(t).length;
  toast(n ? `บันทึกแล้ว · รูปรวม ${fmtNum(n)} รูป` : `บันทึกแล้ว: ${t.title}`);
  const np = document.getElementById("notifPanel");
  if (np && !np.hidden) renderNotifPanel();
  taskFinishSaving = false;
};
App.failTask = async function (id) {
  if (taskPhotoUploading.done) { toast("รอเพิ่มรูปให้เสร็จก่อน"); return; }
  if (taskFinishSaving) { toast("กำลังบันทึกผลอยู่..."); return; }
  const t = S.tasks.find(x => x.id === id);
  if (!t) return;
  const doneDateInput = document.getElementById("tdone_date");
  const doneTimeInput = document.getElementById("tdone_time");
  const doneDate = (doneDateInput?.value || "").slice(0, 10);
  const doneTime = (doneTimeInput?.value || currentTimeHHMM()).slice(0, 5);
  if (!doneDate || doneDate > todayISO() || !doneDateInput.checkValidity()) {
    if (doneDateInput) setModalFieldError(doneDateInput, "กรุณาเลือกวันที่บันทึกผล ไม่เกินวันนี้");
    return;
  }
  const execution = document.getElementById('tdone_execution')?.value || (taskHasActuals(t)?t.execution || 'full':'none');
  if (execution !== 'none') {
    App.modalTask(doneDate, {taskId:id, failureRecord:{execution,doneDate,doneTime,doneNote:(document.getElementById('tdone_note')?.value || '').trim(),donePhotos:taskDonePhotos.slice()}});
    return;
  }
  try { updateTask(S,id,{status:'failed',execution:'none'}); }
  catch(e) { toast(e.message); return; }
  taskFinishSaving = true;
  closeCycleForTask(S, t);
  if (t.type === "water") {
    const rows = taskDoneWaterSessions.length ? taskDoneWaterSessions : doneWaterSessionsForTask(t);
    const allDefaultDone = rows.length && rows.every(w => w.status === "done");
    t.wateringSessions = normalizeTaskWaterSessions(rows.map(w => ({
      ...w,
      status: allDefaultDone ? "failed" : (w.status || "failed")
    })));
  }
  t.donePhotos = taskDonePhotos.slice();
  t.doneNote = (document.getElementById("tdone_note")?.value || "").trim();
  t.doneDate = doneDate;
  t.doneTime = doneTime;
  t.updatedAt = Date.now();
  if (S.notifDismissed) delete S.notifDismissed[id];
  if (t.repeat?.active) scheduleNextRepeatingTask(S, t, doneDate);
  saveState(S);
  if (typeof FarmOverview !== 'undefined') FarmOverview.recordSaved([id]);
  closeModal();
  rerender();
  if (taskCompleteReturnToDetail) App.viewTask(id);
  taskCompleteReturnToDetail = false;
  toast(`บันทึกว่าไม่สำเร็จ: ${t.title}`);
  const np = document.getElementById("notifPanel");
  if (np && !np.hidden) renderNotifPanel();
  taskFinishSaving = false;
};
App.modalTaskWeatherBackfill = function (id) {
  const t = S.tasks.find(x => x.id === id);
  if (!t) return;
  const p = taskWeatherPlot(t);
  if (!p) { toast("กิจกรรมนี้ยังไม่มีพิกัดแปลง จึงดึงอากาศไม่ได้"); return; }
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic("droplet")} บันทึกอากาศย้อนหลัง</h3>
    <div class="modal-sub">${esc(t.title)} · ดึงตามเวลาที่ทำจริง ไม่ใช่เวลาที่กดบันทึก</div>
    <div class="form-row-2">
      <div class="field"><label>วันที่ทำจริง *</label><input id="twx_date" type="date" value="${esc(taskDoneDate(t))}" required></div>
      <div class="field"><label>เวลาที่ทำจริง</label><input id="twx_time" type="time" value="${esc(taskDoneTime(t))}"></div>
    </div>
    <div class="hint">ถ้าเป็นย้อนหลังใกล้ๆ ระบบใช้ข้อมูลรายชั่วโมงย้อนหลัง ถ้าเก่ากว่านั้นจะลองใช้ข้อมูล Historical ของ Open-Meteo</div>
    ${t.weatherSnapshot ? weatherSnapshotHtml(t.weatherSnapshot, true) : ""}
    <div class="modal-actions">
      <button type="button" class="btn btn-ghost" onclick="App.closeModal()">ยกเลิก</button>
      <button type="button" class="btn btn-primary" onclick="App.saveTaskWeatherBackfill('${id}')">${ic("save")} บันทึกอากาศ</button>
    </div>`);
};
App.saveTaskWeatherBackfill = async function (id) {
  if (taskFinishSaving) { toast("กำลังดึงสภาพอากาศอยู่..."); return; }
  const t = S.tasks.find(x => x.id === id);
  const p = t ? taskWeatherPlot(t) : null;
  if (!t || !p) return;
  const dateInput = document.getElementById("twx_date");
  const timeInput = document.getElementById("twx_time");
  const doneDate = (dateInput?.value || "").slice(0, 10);
  const doneTime = (timeInput?.value || currentTimeHHMM()).slice(0, 5);
  if (!doneDate) {
    if (dateInput) setModalFieldError(dateInput, "กรุณาเลือกวันที่ทำจริง");
    return;
  }
  taskFinishSaving = true;
  toast(`กำลังดึงสภาพอากาศ ${dateLabel(doneDate)} ${doneTime}...`);
  try {
    t.doneDate = doneDate;
    t.doneTime = doneTime;
    t.weatherSnapshot = await fetchTaskWeatherSnapshot(p, { date: doneDate, time: doneTime });
    t.updatedAt = Date.now();
    saveState(S);
    closeModal();
    rerender();
    App.viewTask(id);
    toast("บันทึกสภาพอากาศย้อนหลังแล้ว");
  } catch (e) {
    console.warn("weather backfill failed", e);
    toast("ดึงอากาศย้อนหลังไม่สำเร็จ — ลองเลือกเวลาใกล้เคียงหรือเช็กอินเทอร์เน็ต");
  } finally {
    taskFinishSaving = false;
  }
};

/* ---------------- Planner / calendar ---------------- */
const plannerSearch = {query:'',plot:'',cycle:'',type:'',scope:''};
function plannerMatches(t) {
  const q=plannerSearch.query.trim().toLocaleLowerCase();
  return (!q || [t.title,t.note,t.doneNote].some(v=>String(v || '').toLocaleLowerCase().includes(q))) &&
    (!plannerSearch.plot || t.plotId===plannerSearch.plot) && (!plannerSearch.cycle || t.cycleId===plannerSearch.cycle) &&
    (!plannerSearch.type || t.type===plannerSearch.type) &&
    (!plannerSearch.scope || (plannerSearch.scope === 'farm' ? !t.plotId : !!t.plotId));
}
App.setPlannerSearch = function(key,value) {
  plannerSearch[key]=value;
  plannerFilter='all';
  if(key==='plot')plannerSearch.cycle='';
  if(key==='scope' && value==='farm') { plannerSearch.plot=''; plannerSearch.cycle=''; }
  rerender();
};
let plannerQueryTimer;
App.plannerQueryInput = function(input,event) {
  plannerSearch.query=input.value;
  plannerFilter='all';
  clearTimeout(plannerQueryTimer);
  if(event?.isComposing)return;
  plannerQueryTimer=setTimeout(()=>{
    if(route.view!=='planner'||!input.isConnected)return;
    const focused=document.activeElement===input,start=input.selectionStart,end=input.selectionEnd;
    rerender();
    if(focused){const next=document.getElementById('plannerQuery');next?.focus({preventScroll:true});next?.setSelectionRange(start,end);}
  },180);
};
App.clearPlannerSearch = function() {
  Object.keys(plannerSearch).forEach(key=>{plannerSearch[key]='';});
  plannerFilter='all';
  rerender();
};
function renderPlanner() {
  const { sel } = cal;
  const selTasks = sel ? tasksOn(S, sel).filter(plannerMatches).sort((a, b) => (a.status === "done" ? 1 : 0) - (b.status === "done" ? 1 : 0)) : [];
  const today = todayISO();
  const weekEnd = addDaysISO(today, 6);
  const pending = t => t.status !== "done" && t.status !== "failed";
  const matching = S.tasks.filter(plannerMatches);
  const counts = {
    pending: matching.filter(pending).length,
    history: matching.filter(t => !pending(t)).length,
    today: matching.filter(t => t.date === today && pending(t)).length,
    week: matching.filter(t => t.date >= today && t.date <= weekEnd && pending(t)).length,
    overdue: matching.filter(t => taskStatusOf(t) === "overdue").length,
    failed: matching.filter(t => t.status === "failed").length,
    done: matching.filter(t => t.status === "done").length
  };
  const modes = {
    pending: { label: 'งานที่ต้องทำ', hint: 'เรียงงานค้างก่อน ตามด้วยงานวันนี้และงานถัดไป', ico: 'calendar' },
    history: { label: 'ประวัติ', hint: 'งานที่ทำแล้วและไม่สำเร็จ · ล่าสุดก่อน', ico: 'check' },
    all: {label:'ทั้งหมด',hint:'ทุกวันและทุกสถานะ',ico:'menu'},
    today: { label: "วันนี้", hint: "งานที่ต้องจัดการในวันนี้", ico: "calendar" },
    week: { label: "สัปดาห์นี้", hint: "งานที่ยังไม่เสร็จใน 7 วันข้างหน้า", ico: "leaf" },
    overdue: { label: "เลยกำหนด", hint: "งานค้างที่ควรเคลียร์ก่อน", ico: "alert" },
    failed: { label: "ไม่สำเร็จ", hint: "งานที่บันทึกว่าไม่ได้ทำหรือทำไม่ครบ", ico: "alert" },
    done: { label: "เสร็จแล้ว", hint: "ประวัติงานที่ปิดงานแล้ว", ico: "check" }
  };
  const mode = modes[plannerFilter] ? plannerFilter : "pending";
  const plannerItems = S.tasks.filter(t => {
    if (!plannerMatches(t)) return false;
    if (mode === 'all') return true;
    if (mode === 'pending') return pending(t);
    if (mode === 'history') return !pending(t);
    if (mode === "today") return t.date === today && pending(t);
    if (mode === "week") return t.date >= today && t.date <= weekEnd && pending(t);
    if (mode === "overdue") return taskStatusOf(t) === "overdue";
    if (mode === "failed") return t.status === "failed";
    if (mode === "done") return t.status === "done";
    return false;
  }).sort((a, b) => {
    if (['done', 'history', 'all'].includes(mode)) return taskRecordDate(b).localeCompare(taskRecordDate(a)) || (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0);
    if (mode === "overdue") return a.date.localeCompare(b.date);
    if (mode === "failed") return b.date.localeCompare(a.date);
    return a.date.localeCompare(b.date);
  });
  const plannerPage = typeof FarmList === 'undefined' ? null : FarmList.window('planner',plannerItems,{mode:'more',signature:JSON.stringify([mode,plannerSearch])});
  const filterBtn = (key, count) => `
    <button class="planner-filter ${mode === key || (key === 'pending' && ['today','week','overdue'].includes(mode)) || (key === 'history' && ['done','failed'].includes(mode)) ? "active" : ""}" onclick="App.plannerFilter('${key}')">
      ${ic(modes[key].ico)} <span>${modes[key].label}</span><b>${fmtNum(count)}</b>
    </button>`;

  return `
    <div class="row row-between section-title">
      <span>กิจกรรม</span>
      <button class="btn btn-primary btn-sm" onclick="App.modalTask('${today}')">${ic("plus")} เพิ่มกิจกรรม</button>
    </div>
    <div class="planner-search-fields">
      <div class="field"><label for="plannerQuery">ค้นหากิจกรรม</label><div class="search-control">${ic('search')}<input id="plannerQuery" type="search" enterkeyhint="search" value="${esc(plannerSearch.query)}" placeholder="ชื่องานหรือบันทึก" oninput="App.plannerQueryInput(this,event)" oncompositionend="App.plannerQueryInput(this,event)"><button type="button" class="search-clear" aria-label="ล้างคำค้นกิจกรรม" onclick="App.clearSearch(this)">${ic('x')}</button></div></div>
      <label class="field">บันทึกให้กับ<select onchange="App.setPlannerSearch('scope',this.value)"><option value="">ทั้งหมด</option><option value="farm" ${plannerSearch.scope==='farm'?'selected':''}>งานส่วนกลาง</option><option value="plot" ${plannerSearch.scope==='plot'?'selected':''}>รายแปลง</option></select></label>
      <label class="field">แปลง<select onchange="App.setPlannerSearch('plot',this.value)"><option value="">ทุกแปลง</option>${S.plots.map(p=>`<option value="${p.id}" ${plannerSearch.plot===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label>
      <label class="field">รอบปลูก<select onchange="App.setPlannerSearch('cycle',this.value)"><option value="">ทุกรอบ</option>${S.cycles.filter(c=>!plannerSearch.plot || c.plotId===plannerSearch.plot).map(c=>`<option value="${c.id}" ${plannerSearch.cycle===c.id?'selected':''}>${esc(plotById(S,c.plotId)?.name || '')} · ${esc(c.plant)} · รอบ ${c.round || '-'}</option>`).join('')}</select></label>
      <label class="field">ประเภท<select onchange="App.setPlannerSearch('type',this.value)"><option value="">ทุกประเภท</option>${Object.entries(TYPE_LABELS).map(([k,v])=>`<option value="${k}" ${plannerSearch.type===k?'selected':''}>${esc(v)}</option>`).join('')}</select></label>
    </div>
    ${Object.values(plannerSearch).some(Boolean)?`<button class="btn btn-sm btn-ghost" onclick="App.clearPlannerSearch()">${ic('refresh')} ล้างตัวกรอง</button>`:''}
    <div class="tabs planner-view-tabs" role="group" aria-label="มุมมองกิจกรรม">
      <button class="${!plannerCalendarOpen ? 'active' : ''}" onclick="App.plannerView(false)">${ic('menu')} รายการงาน</button>
      <button class="${plannerCalendarOpen ? 'active' : ''}" onclick="App.plannerView(true)">${ic('calendar')} ปฏิทิน</button>
    </div>
    <div ${plannerCalendarOpen ? 'hidden' : ''}>
    <div class="planner-filters">
      ${filterBtn('pending',counts.pending)}
      ${filterBtn('history',counts.history)}
      ${filterBtn('all',S.tasks.filter(plannerMatches).length)}
    </div>
    ${mode !== 'all' ? `<label class="planner-period">${['history','done','failed'].includes(mode) ? 'ผลการทำงาน' : 'ช่วงเวลางาน'}<select aria-label="กรองรายการงาน" onchange="App.plannerFilter(this.value)">${(['history','done','failed'].includes(mode) ? [['history','ทั้งหมด'],['done','ทำแล้ว'],['failed','ไม่สำเร็จ']] : [['pending','งานที่ต้องทำทั้งหมด'],['overdue','เลยกำหนด'],['today','วันนี้'],['week','7 วันข้างหน้า']]).map(([key,label])=>`<option value="${key}" ${mode===key?'selected':''}>${label}</option>`).join('')}</select></label>` : ''}
    <div class="card planner-list-card">
      <div class="planner-list-head">
        <div>
          <div class="bold">${modes[mode].label}</div>
          <div class="muted">${modes[mode].hint}</div>
        </div>
        <span class="badge ${mode === "overdue" || mode === "failed" ? "badge-red" : "badge-green"}">${fmtNum(plannerItems.length)} งาน</span>
      </div>
      ${plannerItems.length === 0 ? `<div class="empty compact-empty"><div class="e-ico">${ic(mode === "done" ? "check" : "calendar")}</div><div class="e-title">${mode === "overdue" ? "ไม่มีงานเลยกำหนด" : (mode === "failed" ? "ยังไม่มีงานไม่สำเร็จ" : (mode === "done" ? "ยังไม่มีงานที่เสร็จแล้ว" : "ไม่มีงานในช่วงนี้"))}</div><div class="muted">กดเพิ่มกิจกรรมเมื่อต้องวางแผนงานใหม่</div></div>` : ""}
      ${(plannerPage ? plannerPage.items : plannerItems).map(t => taskRowHtml(t, { showDate: true, showNote: true, showDelete: true, showPlot: true })).join("")}
      ${plannerPage ? FarmList.html(plannerPage) : ''}
    </div>
    </div>
    <details class="planner-calendar-panel" ${plannerCalendarOpen ? "open" : "hidden"} ontoggle="App.plannerCalendarToggle(this)">
      <summary>${ic("calendar")} ปฏิทินเต็ม <span>${sel ? dateLabel(sel)+' · '+selTasks.length+' งานตามตัวกรอง' : "เลือกวันที่เพื่อดูงาน"}</span></summary>
      ${calCardHtml()}
      <div class="card">
        <div class="row row-between" style="margin-bottom:8px">
          <div class="bold">${sel ? `${T("plannerTitle")} ${dateLabel(sel)}` : "กดวันที่เพื่อดูงาน"}</div>
          ${sel ? `<button class="btn btn-primary btn-sm" onclick="App.modalTask('${sel}')">${ic("plus")} เพิ่มกิจกรรม</button>` : ""}
        </div>
        ${!sel ? `<div class="muted" style="text-align:center;padding:10px">เลือกวันที่ในปฏิทินด้านบน</div>` : ""}
        ${selTasks.length === 0 && sel ? `<div class="empty compact-empty"><div class="e-ico">${ic("calendar")}</div><div class="e-title">ไม่มีงานในวันนี้</div><div class="muted">กด + เพิ่มกิจกรรม เพื่อวางแผน</div></div>` : ""}
        ${selTasks.map(t => taskRowHtml(t, { showDate: true, showNote: true, showDelete: true, showPlot: true })).join("")}
      </div>
    </details>
    `;
}
App.plannerCalendarToggle = function (panel) {
  if (panel.isConnected && plannerCalendarOpen !== panel.open) { plannerCalendarOpen = panel.open; rerender(); }
};
App.plannerView = function (calendar) {
  plannerCalendarOpen = calendar;
  if (calendar && !cal.sel) cal.sel = new Date().getFullYear() === cal.y && new Date().getMonth() === cal.m ? todayISO() : `${cal.y}-${String(cal.m + 1).padStart(2, '0')}-01`;
  rerender();
};
App.plannerFilter = function (key) {
  plannerFilter = key || "today";
  rerender();
};
App.pickDay = function (d) {
  if (d) cal.sel = d;
  if (route.view === "planner") plannerCalendarOpen = true;
  rerender();
};
App.calMove = function (dir) {
  if (route.view === "planner") plannerCalendarOpen = true;
  cal.m = cal.m + dir;
  if (cal.m < 0) { cal.m = 11; cal.y--; }
  if (cal.m > 11) { cal.m = 0; cal.y++; }
  cal.sel = null;
  rerender();
};
/* กระโดดกลับมาที่วันนี้ (ปฏิทินหลัก: หน้าแรก + หน้าปฏิทินงาน) */
App.calToday = function () {
  if (route.view === "planner") plannerCalendarOpen = true;
  const now = new Date();
  cal = { y: now.getFullYear(), m: now.getMonth(), sel: todayISO() };
  rerender();
};
/* อธิบายผลต่างการใช้สต็อก (ใช้ในป๊อปอัปยืนยันตอนแก้ไข) */
function describeStockDiff(oldT, newData) {
  const oldUse = (oldT.costItems || []).filter(i => i.stockId);
  const newUse = (newData.costItems || []).filter(i => i.stockId);
  const parts = [];
  oldUse.forEach(o => {
    const item = stockById(S, o.stockId);
    const name = item ? item.name : o.name;
    const n = newUse.find(x => x.stockId === o.stockId);
    if (!n) parts.push(`${name}: ลดจาก ${fmtNum(o.qty)} → 0`);
    else if (Number(n.qty) !== Number(o.qty)) parts.push(`${name}: ${fmtNum(o.qty)} → ${fmtNum(n.qty)}`);
  });
  newUse.forEach(n => {
    if (!oldUse.find(x => x.stockId === n.stockId)) {
      const item = stockById(S, n.stockId);
      parts.push(`${item ? item.name : n.name}: เพิ่ม ${fmtNum(n.qty)}`);
    }
  });
  return parts.join(", ") || "ปรับรายการ";
}
App.deleteTask = function (id) {
  const t = S.tasks.find(x => x.id === id);
  const usedStock = hasTaskStockUse(t);
  const doDelete = (restock) => {
    if (restock && t) restockTask(S, t);
    const stoppedRepeat = t?.status === "planned" && t.repeat?.active;
    if (stoppedRepeat) stopRepeatingTaskSeries(S, t.repeat.seriesId);
    S.tasks = S.tasks.filter(x => x.id !== id);
    saveState(S);
    rerender();
    toast(stoppedRepeat ? "ลบงานแล้ว · หยุดงานซ้ำชุดนี้" : restock ? "ลบงานแล้ว · คืนสต็อกที่ยังไม่ได้ใช้" : "ลบงานแล้ว");
  };
  if (usedStock) {
    confirmChoice("ได้ใช้ของจากสต็อกแล้วหรือยัง?",
      "งานนี้เบิกของจากสต็อกมาแล้ว — ถ้ายังไม่ได้ใช้จริง ระบบจะคืนของเข้าสต็อกให้",
      [
        { label: "ยังไม่ได้ใช้ — คืนสต็อก", cls: "btn-primary", value: "restock" },
        { label: "ใช้แล้ว (ไม่คืน)", cls: "btn-ghost", value: "keep" },
        { label: "ยกเลิก", cls: "btn-danger-soft", value: "cancel" }
      ],
      v => { if (v !== "cancel") doDelete(v === "restock"); });
  } else {
    App.confirm("ลบงานนี้?", t?.status === "planned" && t.repeat?.active ? "งานนี้เป็นงานซ้ำ การลบจะหยุดสร้างงานครั้งถัดไปในชุดนี้ด้วย" : "ต้องการลบงานนี้หรือไม่?", () => doDelete(false));
  }
};

/* ---------------- Analytics ---------------- */
function renderAnalytics(embedded) {
  const tab = route.analyticsTab === "shop" ? "shop" : "farm";
  const yr = String(route.year || Number(todayISO().slice(0, 4)));
  const beYr = Number(yr) + 543; // ปี พ.ศ. ที่แสดง
  const years = analyticsYears(S);
  /* ---- แท็บฟาร์ม (แปลง) — ตัวเลขจากงานในแปลงเท่านั้น ---- */
  const ytd = ytdFinance(S, yr);
  const cycleGroups = cycleStageFinance(S, yr);
  const marginLabel = ytd.revenue > 0 ? `Margin ${ytd.margin.toFixed(1)}%` : "ยังคำนวณอัตรากำไรไม่ได้";
  const months = monthlySeries(S, yr);
  const crops = cropMargins(S, yr);
  const costs = costBreakdown(S, yr);
  const totalCost = costs.reduce((a, c) => a + c.value, 0);
  const costRev = costs.map(c => ({ ...c, pct: totalCost ? (c.value / totalCost * 100).toFixed(0) : 0 }));
  const plotRows = plotYearProfits(S, yr);
  const chemRows = plotChemUse(S, yr);
  const overdueTasks = S.tasks.filter(t => taskStatusOf(t) === "overdue").sort((a, b) => a.date.localeCompare(b.date));
  const weekEnd = addDaysISO(todayISO(), 6);
  const weekTasks = S.tasks.filter(t => !["done", "failed"].includes(t.status) && t.date >= todayISO() && t.date <= weekEnd);
  const outStock = (S.stock || []).filter(x => (Number(x.qty) || 0) + (Number(x.openQty) || 0) <= 0);
  const lowStock = (S.stock || [])
    .map(x => ({ ...x, avail: (Number(x.qty) || 0) + (Number(x.openQty) || 0) }))
    .filter(x => x.avail > 0 && x.avail <= 5)
    .sort((a, b) => a.avail - b.avail);
  const bestPlot = plotRows[0] || null;
  const weakPlot = [...plotRows].reverse().find(p => p.net < 0) || null;
  const bestCrop = [...crops].filter(c => c.revenue > 0).sort((a, b) => b.margin - a.margin)[0] || null;
  const insightItems = [
    overdueTasks.length ? { icon: "alert", tone: "red", title: `${fmtNum(overdueTasks.length)} งานเลยกำหนด`, sub: "งานที่ยังรอทำ", action: "App.openPlannerFilter('overdue')" } : { icon: "check", tone: "green", title: "ไม่มีงานเลยกำหนด", sub: "ตารางงานสะอาดดี", action: "App.nav('planner')" },
    outStock.length ? { icon: "box", tone: "red", title: `${fmtNum(outStock.length)} รายการสต็อกหมด`, sub: outStock.slice(0, 2).map(x => x.name).join(" · "), action: "App.nav('stock')" } : { icon: "box", tone: "green", title: "ไม่มีสต็อกหมด", sub: lowStock.length ? `${fmtNum(lowStock.length)} รายการใกล้หมด` : "จำนวนคงเหลือยังดูดี", action: "App.nav('stock')" },
    weakPlot ? { icon: "chart", tone: "amber", title: `ต้นทุนยังเกินรายรับ: ${weakPlot.name}`, sub: `ส่วนต่าง ${fmtMoney(weakPlot.net)} บาท ในพ.ศ. ${beYr}`, action: `App.openPlot('${weakPlot.plotId}')` } : { icon: "chart", tone: "green", title: bestPlot ? `แปลงเด่น: ${bestPlot.name}` : "ยังไม่มีข้อมูลรายรับและต้นทุน", sub: bestPlot ? `ส่วนต่าง ${fmtMoney(bestPlot.net)} บาท` : "ยังไม่มีรายการในปีนี้", action: bestPlot ? `App.openPlot('${bestPlot.plotId}')` : "App.nav('planner')" },
    bestCrop ? { icon: "leaf", tone: "blue", title: `พืชมาร์จินดี: ${bestCrop.crop}`, sub: `Margin ${fmtNum(bestCrop.margin)}%`, action: "App.analyticsTab('farm')" } : { icon: "leaf", tone: "blue", title: "รอข้อมูลพืช", sub: "เมื่อมีรายได้และต้นทุนจะจัดอันดับให้", action: "App.nav('plots')" }
  ];
  const analyticsBrief = `
    <div class="analytics-brief">
      <button class="analytics-brief-card" onclick="App.nav('planner')">
        <b>${fmtNum(weekTasks.length)}</b><span>งาน 7 วันข้างหน้า</span><small>${overdueTasks.length ? `${fmtNum(overdueTasks.length)} งานค้างปัจจุบัน` : "ไม่มีงานค้าง"}</small>
      </button>
      <button class="analytics-brief-card" onclick="App.nav('stock')">
        <b>${fmtNum(outStock.length)}</b><span>สต็อกหมดปัจจุบัน</span><small>${lowStock.length ? `${fmtNum(lowStock.length)} ใกล้หมด` : "คงเหลือปกติ"}</small>
      </button>
      <button class="analytics-brief-card" onclick="App.analyticsTab('farm')">
        <b>${fmtMoney(ytd.net)}</b><span>ส่วนต่างรายรับ-ต้นทุน</span><small>${marginLabel}</small>
      </button>
      <button class="analytics-brief-card" onclick="App.analyticsTab('shop')">
        <b>${salesProfitYTD(S, yr) === null ? "ไม่ครบ" : fmtMoney(salesProfitYTD(S, yr))}</b><span>กำไรร้าน</span><small>${salesProfitYTD(S, yr) === null ? "ใบเก่าไม่มีต้นทุน ณ วันขาย" : `${salesYearCount(S, yr)} ใบเสร็จ`}</small>
      </button>
    </div>
    <div class="analytics-insights">
      ${insightItems.map(it => `
        <button class="analytics-insight ${it.tone}" onclick="${it.action}">
          <span class="action-ico">${ic(it.icon)}</span>
          <span><b>${esc(it.title)}</b><small>${esc(it.sub || "")}</small></span>
          <span class="more-chevron">${ic("chevron")}</span>
        </button>`).join("")}
    </div>`;
  const farmHtml = `
    <div class="kpi-row">
      <div class="kpi green"><div class="kpi-icon">${ic("dollar")}</div><div class="kpi-label">รายได้</div><div class="kpi-value">${fmtMoney(ytd.revenue)}</div><div class="kpi-sub">บาท</div></div>
      <div class="kpi amber"><div class="kpi-icon">${ic("box")}</div><div class="kpi-label">ต้นทุน</div><div class="kpi-value">${fmtMoney(ytd.cost)}</div><div class="kpi-sub">บาท</div></div>
      <div class="kpi blue ${ytd.net >= 0 ? "pos" : "neg"}"><div class="kpi-icon">${ic("chart")}</div><div class="kpi-label">ส่วนต่างรายรับ-ต้นทุน</div><div class="kpi-value">${fmtMoney(ytd.net)}</div><div class="kpi-sub">${marginLabel}</div></div>
    </div>

    <details class="cycle-stage-finance">
      <summary>ต้นทุนและรายรับตามสถานะรอบปลูก</summary>
      ${cycleGroups.map(group => `<div class="cycle-stage-row"><div><b>${group.label}</b><small>${group.key === "unassigned" ? "รายการที่ไม่ผูกรอบ" : `${group.count} รอบที่มีรายการปีนี้`}${group.key === "active" ? " · ผลยังไม่สิ้นสุด" : ""}</small></div><div><span>ต้นทุน</span><b>${fmtMoney(group.cost)} บาท</b></div><div><span>รายรับ</span><b>${fmtMoney(group.revenue)} บาท</b></div><div><span>${group.key === "closed" ? "กำไร/ขาดทุน" : "ส่วนต่างปัจจุบัน"}</span><b class="${group.net < 0 ? "price-trend-down" : "price-trend-up"}">${fmtMoney(group.net)} บาท</b></div></div>`).join("")}
    </details>

    <div class="section-title">ส่วนต่างรายรับ-ต้นทุนรายเดือน</div>
    <div class="card">
      <div class="chart-wrap" id="chartYear"></div>
      <details><summary>ตัวเลขรายเดือน (บาท)</summary><div class="inspection-table-scroll"><table class="audit-data-table"><thead><tr><th scope="col">เดือน</th><th scope="col">รายรับ</th><th scope="col">ต้นทุน</th><th scope="col">ส่วนต่าง</th></tr></thead><tbody>${months.map(m=>`<tr><th scope="row">${esc(m.label)}</th><td>${fmtMoney(m.revenue)}</td><td>${fmtMoney(m.cost)}</td><td>${fmtMoney(m.value)}</td></tr>`).join('')}</tbody></table></div></details>
      <div class="muted mt-8" style="font-size:.72rem">รวมรายรับและค่าใช้จ่ายจริง ทั้งงานที่สำเร็จและงานที่ทำบางส่วนหรือไม่สำเร็จ</div>
    </div>

    <div class="section-title">ส่วนต่างรายรับ-ต้นทุนรายแปลง (พ.ศ. ${beYr})</div>
    <div class="card">
      <div class="chart-wrap" id="chartPlot" ${plotRows.length < 2 ? 'hidden' : ''}></div>
      <div class="legend-list">
        ${plotRows.map(p => {
          const isProfit = p.net >= 0;
          return `<div class="li"><span class="sw" style="background:${isProfit ? "var(--green)" : "var(--red)"}"></span><span>${ic('map')} ${esc(p.name)}</span><span class="val">${fmtMoney(p.net)} บาท</span></div>`;
        }).join("")}
      </div>
      <div class="muted mt-8" style="font-size:.72rem">${ic("info")} รายได้ − ต้นทุนที่ใช้จริงในพ.ศ. ${beYr} · รอบที่กำลังปลูกยังไม่ใช่ผลกำไรสุดท้าย</div>
    </div>

    <div class="section-title">วิเคราะห์กำไรตามพืช (Margin %)</div>
    <div class="card">
      <div class="chart-wrap" id="chartCrop" ${crops.filter(c=>c.revenue>0).length < 2 ? 'hidden' : ''}></div>
      <div class="legend-list">
        ${crops.map(c => {
          const margin = c.revenue > 0 ? ((c.revenue - c.cost) / c.revenue * 100).toFixed(0) + "%" : "ยังคำนวณไม่ได้";
          const note = c.revenue === 0 ? " (ยังไม่มีรายได้)" : "";
          return `<div class="li"><span class="sw" style="background:var(--green)"></span><span>${cropEmoji(c.crop)} ${esc(c.crop)}${note}</span><span class="val">${margin}</span></div>`;
        }).join("")}
      </div>
    </div>

    <div class="section-title">ต้นทุนแยกตามประเภท</div>
    <div class="card">
      <div class="chart-wrap chart-donut" id="chartCost" ${costRev.length < 2 ? 'hidden' : ''}></div>
      <div class="legend-list">
        ${costRev.map(c => `<div class="li"><span class="sw" style="background:${c.color}"></span><span>${esc(c.label)}</span><span class="val">${fmtMoney(c.value)} บาท (${c.pct}%)</span></div>`).join("")}
      </div>
    </div>

    <div class="section-title">ต้นทุนยา/สารเคมีรายแปลง (พ.ศ. ${beYr})</div>
    <div class="card">
      ${chemRows.length === 0
        ? `<div class="empty"><div class="e-ico">${ic("spray")}</div><div class="e-title">ยังไม่มีรายการใช้ยา/สารเคมีในพ.ศ. ${beYr}</div><div class="muted">เมื่อบันทึกงานที่มีหมวด "ค่าสารเคมีทางการเกษตร" จะแสดงที่นี่</div></div>`
        : `<div class="chart-wrap" id="chartChem" ${chemRows.length < 2 ? 'hidden' : ''}></div>
      <div class="legend-list">
        ${chemRows.map(c => `
          <div class="li"><span class="sw" style="background:#f59e0b"></span><span>${cropEmoji(c.crop)} ${esc(c.name)}${c.items.length ? ` <span class="muted">· ${esc(c.items.map(it => `${it.name} ${it.qty==null?'ยังไม่ทราบปริมาณ':fmtNum(it.qty)+' '+it.unit}${it.missingCount&&it.qty!=null?' · รวมเฉพาะที่ทราบ ขาดอีก '+it.missingCount+' รายการ':''}`).join(" · "))}</span>` : ""}</span><span class="val">${fmtMoney(c.cost)} บาท</span></div>`).join("")}
      </div>
      <div class="muted mt-8" style="font-size:.72rem">${ic("info")} เรียงตามต้นทุนสูงสุด ไม่ใช่ปริมาณยาที่ใช้ · แสดงรายการยาสูงสุด 3 รายการต่อแปลง</div>`}
    </div>`;
  /* ---- แท็บร้านค้า — ยอดขายยา/สินค้า + มูลค่าสต็อก (แยกจากกำไรแปลง) ---- */
  const saleYr = salesRevenue(S, yr);
  const saleCnt = salesYearCount(S, yr);
  const cogs = salesCostYTD(S, yr);
  const saleProfit = salesProfitYTD(S, yr);
  const sv = stockValue(S);
  const stockCoverage = stockPriceCoverage(S.stock);
  const topItems = topSaleItems(S, yr, 5);
  const topCusts = topCustomers(S, yr, 5);
  const topStock = [...S.stock]
    .map(x => ({ name: x.name, unit: x.unit, val: ((Number(x.qty) || 0) + (Number(x.openQty) || 0)) * (Number(x.avgCost) || 0) }))
    .filter(x => x.val > 0).sort((a, b) => b.val - a.val).slice(0, 5);
  const emptySale = saleCnt === 0;
  const shopHtml = `
    <div class="kpi-row">
      <div class="kpi blue"><div class="kpi-icon">${ic("dollar")}</div><div class="kpi-label">ยอดขาย (พ.ศ. ${beYr})</div><div class="kpi-value">${fmtMoney(saleYr)}</div><div class="kpi-sub">${saleCnt} ใบเสร็จ</div></div>
      <div class="kpi amber"><div class="kpi-icon">${ic("box")}</div><div class="kpi-label">ต้นทุนขาย</div><div class="kpi-value">${cogs === null ? "ไม่ครบ" : fmtMoney(cogs)}</div><div class="kpi-sub">${cogs === null ? "ใบเก่าไม่มีต้นทุน ณ วันขาย" : "บาท (COGS)"}</div></div>
      <div class="kpi green ${saleProfit !== null && saleProfit >= 0 ? "pos" : "neg"}"><div class="kpi-icon">${ic("chart")}</div><div class="kpi-label">กำไรร้าน</div><div class="kpi-value">${saleProfit === null ? "ไม่ครบ" : fmtMoney(saleProfit)}</div><div class="kpi-sub">${saleProfit === null ? "ยังสรุปกำไรทั้งหมดไม่ได้" : saleYr > 0 ? `Margin ${(saleProfit / saleYr * 100).toFixed(1)}%` : "ยังไม่มีขาย"}</div></div>
    </div>

    <div class="section-title">ยอดขายรายเดือน (พ.ศ. ${beYr})</div>
    <div class="card">
      ${emptySale ? `<div class="empty"><div class="e-ico">${ic("dollar")}</div><div class="e-title">ยังไม่มีรายการขาย</div><div class="muted">กดปุ่มลัด "ขายสินค้า" เพื่อออกใบเสร็จใบแรก</div></div>` : `<div class="chart-wrap" id="chartSale"></div>`}
      <div class="muted mt-8" style="font-size:.72rem">ยอดขายสุทธิ (หลังหักส่วนลด) เดือนต่อเดือน</div>
    </div>

    <div class="section-title">สินค้าขายดี · ยอดก่อนส่วนลด (พ.ศ. ${beYr})</div>
    <div class="card">
      ${topItems.length === 0 ? `<div class="muted" style="text-align:center;padding:8px">ยังไม่มีข้อมูลการขาย</div>` : topItems.map((x, i) => `
        <div class="row-line">
          <span class="rank-badge">${i + 1}</span>
          <span class="grow">${esc(x.name)}</span>
          <span class="muted" style="font-size:.72rem">${fmtNum(x.qty)} หน่วย</span>
          <b style="margin-left:10px">${fmtMoney(x.revenue)} บาท</b>
        </div>`).join("")}
    </div>

    <div class="section-title">ลูกค้าที่ซื้อเยอะที่สุด (พ.ศ. ${beYr})</div>
    <div class="card">
      ${topCusts.length === 0 ? `<div class="muted" style="text-align:center;padding:8px">ยังไม่มีข้อมูลการขาย</div>` : topCusts.map((c, i) => `
        <div class="row-line">
          <span class="rank-badge">${i + 1}</span>
          <span class="grow">${esc(c.name)}</span>
          <span class="muted" style="font-size:.72rem">${c.count} ครั้ง</span>
          <b style="margin-left:10px">${fmtMoney(c.total)} บาท</b>
        </div>`).join("")}
    </div>

    <div class="section-title">มูลค่าสต็อกคงเหลือ <span class="badge badge-blue">สินทรัพย์</span></div>
    <div class="card">
      <div class="meta-grid">
        <div class="meta-box"><div class="lb">${stockCoverage.missing ? 'มูลค่าที่คำนวณได้' : 'มูลค่ารวม'}</div><div class="vl">${stockCoverage.missing && !stockCoverage.priced ? 'ยังคำนวณไม่ได้' : fmtMoney(sv.total)+' บาท'}</div></div>
        <div class="meta-box"><div class="lb">สต็อกหลัก</div><div class="vl">${fmtMoney(sv.main)} บาท</div></div>
        <div class="meta-box"><div class="lb">ของเหลือเปิดใช้</div><div class="vl">${fmtMoney(sv.open)} บาท</div></div>
        <div class="meta-box"><div class="lb">รายการสินค้า</div><div class="vl">${S.stock.length} รายการ</div></div>
      </div>
      ${stockCoverage.missing ? `<p class="cost-price-warning" role="status">ยอดยังไม่ครบ · สินค้าที่มีของ ${stockCoverage.missing} รายการยังไม่ระบุต้นทุน <button class="btn btn-ghost btn-sm" onclick="App.nav('stock')">${ic('box')} ตรวจต้นทุนในคลัง</button></p>` : ''}
      ${topStock.length ? `
      <div class="divider"></div>
      <div class="bold" style="font-size:.84rem;margin-bottom:4px">สินค้าที่มีมูลค่าคงคลังสูงสุด</div>
      ${topStock.map(x => `
        <div class="row-line">
          <span class="grow">${esc(x.name)}</span>
          <b>${fmtMoney(x.val)} บาท</b>
        </div>`).join("")}` : ""}
      <div class="muted mt-8" style="font-size:.72rem">${ic("info")} มูลค่าคงคลังคำนวณจากต้นทุนถัวเฉลี่ย × จำนวนคงเหลือ (หลัก + ของที่เปิดใช้แล้ว)</div>
    </div>`;

  /* แถวเลือกปี: ◀ ปี พ.ศ. ▶ + ปุ่มปีทั้งหมดที่มีข้อมูล */
  const yearNav = `
    <div class="year-nav">
      <button class="year-nav-btn" onclick="App.analyticsYear(${Number(yr) - 1})" aria-label="ปีก่อนหน้า">◀</button>
      <span class="year-nav-label">พ.ศ. ${beYr}</span>
      <button class="year-nav-btn" onclick="App.analyticsYear(${Number(yr) + 1})" aria-label="ปีถัดไป">▶</button>
    </div>
    <div class="year-chips" ${years.length <= 1 ? 'hidden' : ''}>
      ${years.map(y => `<button class="year-chip ${y === Number(yr) ? "active" : ""}" onclick="App.analyticsYear(${y})">${y + 543}</button>`).join("")}
    </div>`;
  return `
    ${embedded ? yearNav : `<div class="analytics-heading"><h1>วิเคราะห์</h1>${yearNav}</div>`}
    ${tab === 'farm' ? `<div class="ledger-entry"><div><b>อยากดูรายการทีละแถว?</b><span>เปิดสมุดฟาร์มแบบตารางจากกิจกรรมที่บันทึกแล้ว</span></div><button class="btn btn-outline" onclick="App.openLedgerPreview()">ดูแบบตาราง</button></div>` : ''}
    <div class="tabs">
      <button class="${tab === "farm" ? "active" : ""}" onclick="App.analyticsTab('farm')">${ic("leaf")} ทุกแปลงและงานส่วนกลาง</button>
      <button class="${tab === "shop" ? "active" : ""}" onclick="App.analyticsTab('shop')">${ic("dollar")} ร้านค้า</button>
    </div>
    ${tab === "shop" ? shopHtml : farmHtml}
    <details class="analytics-context"><summary>สถานะงานปัจจุบันและข้อสังเกต</summary>${analyticsBrief}</details>`;
}
App.analyticsTab = function (tab) { route.analyticsTab = tab; route.view = "farm"; route.tab = "analytics"; render(); };
App.openLedgerPreview = function () {
  const url = new URL(location.href);
  url.searchParams.set('ledgerPreview', '1');
  history.replaceState(null, '', url);
  route.view = 'ledgerPreview';
  render();
};
App.goShopAnalytics = function () { route.analyticsTab = "shop"; route.view = "farm"; route.tab = "analytics"; render(); };
/* สลับปีที่วิเคราะห์ — เก็บใน route.year (CE) แสดงเป็น พ.ศ. */
App.analyticsYear = function (ceYr) {
  route.year = Number(ceYr) || Number(todayISO().slice(0, 4));
  render();
};
/* แท็บร้านค้ายังไม่มีกราฟ — ข้ามการวาดกราฟฟาร์ม (chartYear/chartCrop/chartCost ไม่มีใน DOM) */

/* ---------------- Farm-wide work ---------------- */
/* งานกลุ่มนี้ไม่ผูกกับแปลงหรือรอบปลูก จึงมีหน้าของตัวเอง
   เพื่อไม่ให้ปะปนกับประวัติการเพาะปลูกของแต่ละแปลง */
function renderFarmOverview() {
  const section = route.tab === "analytics" ? "analytics" : "overview";
  const farmTabs = `<div class="tabs farm-main-tabs" role="tablist" aria-label="ข้อมูลฟาร์ม">
    <button role="tab" aria-selected="${section === "overview"}" class="${section === "overview" ? "active" : ""}" onclick="App.farmTab('overview')">${ic("briefcase")} ภาพรวมฟาร์ม</button>
    <button role="tab" aria-selected="${section === "analytics"}" class="${section === "analytics" ? "active" : ""}" onclick="App.farmTab('analytics')">${ic("chart")} วิเคราะห์</button>
  </div>`;
  const head = `<div class="analytics-heading farm-heading"><h1>ฟาร์ม</h1><button class="btn btn-primary btn-sm" onclick="App.modalTask('${todayISO()}', {scope:'farm'})">${ic("plus")} บันทึกงานส่วนกลาง</button></div>${farmTabs}`;
  if (section === "analytics") return `${head}${renderAnalytics(true)}`;
  const yr = String(route.year || Number(todayISO().slice(0, 4)));
  const beYr = Number(yr) + 543;
  const farmTasks = (S.tasks || []).filter(t => !t.plotId);
  if (!farmTasks.length) return `${head}<div class="empty farm-empty"><div class="e-ico">${ic('briefcase')}</div><div class="e-title">ยังไม่มีข้อมูลงานส่วนกลาง</div><p class="muted">งานที่ไม่ผูกแปลง เช่น ซ่อมรั้ว หรือค่าแรงส่วนกลาง</p></div>`;
  const completed = farmTasks.filter(t => t.status === "done" && taskRecordDate(t).startsWith(yr));
  const failed = farmTasks.filter(t => t.status === "failed" && taskRecordDate(t).startsWith(yr));
  const planned = farmTasks.filter(t => !["done", "failed"].includes(t.status));
  const overdue = planned.filter(t => taskStatusOf(t) === "overdue");
  const finance = taskFinance(S, t => !t.plotId && taskRecordDate(t).startsWith(yr));
  const recent = [...farmTasks]
    .filter(t => ["done", "failed"].includes(t.status))
    .sort((a, b) => taskRecordDate(b).localeCompare(taskRecordDate(a)))
    .slice(0, 12);
  const byType = Object.entries(TYPE_LABELS).map(([type, label]) => {
    const rows = completed.filter(t => t.type === type);
    const cost = rows.reduce((sum, t) => sum + (Number(t.cost) || 0), 0);
    return { label, count: rows.length, cost };
  }).filter(row => row.count);
  const years = analyticsYears(S);
  const yearNav = `
    <div class="year-nav">
      <button class="year-nav-btn" onclick="App.farmYear(${Number(yr) - 1})" aria-label="ปีก่อนหน้า">◀</button>
      <span class="year-nav-label">พ.ศ. ${beYr}</span>
      <button class="year-nav-btn" onclick="App.farmYear(${Number(yr) + 1})" aria-label="ปีถัดไป">▶</button>
    </div>
    <div class="year-chips" ${years.length <= 1 ? "hidden" : ""}>
      ${years.map(year => `<button class="year-chip ${year === Number(yr) ? "active" : ""}" onclick="App.farmYear(${year})">${year + 543}</button>`).join("")}
    </div>`;
  const plannedRows = [...planned].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8);
  return `
    ${head}
    <div class="farm-overview-intro"><span>${ic("briefcase")}</span><p>หน้านี้แสดงเฉพาะรายการที่เลือก <b>บันทึกให้กับ: งานส่วนกลาง</b> งานของแต่ละแปลงดูได้ในหน้าแปลง หรือดูยอดรวมทุกแปลงในหน้าวิเคราะห์</p></div>
    ${yearNav}
    <div class="kpi-row">
      <div class="kpi amber"><div class="kpi-icon">${ic("dollar")}</div><div class="kpi-label">ต้นทุนส่วนกลาง</div><div class="kpi-value">${fmtMoney(finance.cost)}</div><div class="kpi-sub">บาท · พ.ศ. ${beYr}</div></div>
      <div class="kpi green"><div class="kpi-icon">${ic("chart")}</div><div class="kpi-label">รายรับส่วนกลาง</div><div class="kpi-value">${fmtMoney(finance.revenue)}</div><div class="kpi-sub">บาท · พ.ศ. ${beYr}</div></div>
      <div class="kpi blue ${finance.net >= 0 ? "pos" : "neg"}"><div class="kpi-icon">${ic("briefcase")}</div><div class="kpi-label">ส่วนต่าง</div><div class="kpi-value">${fmtMoney(finance.net)}</div><div class="kpi-sub">รายรับ − ต้นทุน</div></div>
    </div>
    <div class="farm-status-grid">
      <div><b>${fmtNum(planned.length)}</b><span>งานที่รอทำ</span></div><div class="${overdue.length ? "warn" : ""}"><b>${fmtNum(overdue.length)}</b><span>งานเลยกำหนด</span></div><div><b>${fmtNum(completed.length)}</b><span>ทำแล้วในปีนี้</span></div><div class="${failed.length ? "warn" : ""}"><b>${fmtNum(failed.length)}</b><span>ไม่สำเร็จในปีนี้</span></div>
    </div>
    ${farmTasks.length === 0 ? `<div class="empty farm-empty"><div class="e-ico">${ic("briefcase")}</div><div class="e-title">ยังไม่มีข้อมูลงานส่วนกลาง</div><div class="muted">ใช้กับงานกลาง เช่น ซ่อมรั้ว จ่ายค่าแรง หรือประชุมทีม ที่ไม่ใช่งานของแปลงใดแปลงหนึ่ง</div><button class="btn btn-primary mt-12" onclick="App.modalTask('${todayISO()}', {scope:'farm'})">${ic("plus")} บันทึกงานส่วนกลาง</button></div>` : `
      <div class="section-title">งานส่วนกลางที่รอทำ <span class="badge ${overdue.length ? "badge-red" : "badge-green"}">${fmtNum(planned.length)} งาน</span></div>
      <div class="card planner-list-card">${plannedRows.length ? plannedRows.map(t => taskRowHtml(t, { showDate: true, showNote: true, showDelete: true, showPlot: true })).join("") : `<div class="empty compact-empty"><div class="e-ico">${ic("check")}</div><div class="e-title">ไม่มีงานส่วนกลางที่รอทำ</div><div class="muted">เพิ่มงานใหม่เมื่อมีเรื่องที่ต้องติดตาม</div></div>`}${planned.length > plannedRows.length ? `<button class="btn btn-ghost btn-block mt-8" onclick="App.openFarmActivities()">${ic("calendar")} ดูงานทั้งหมด ${fmtNum(planned.length)} งาน</button>` : ""}</div>
      <div class="section-title">สรุปงานที่ทำแล้วตามประเภท</div>
      <div class="card">${byType.length ? byType.map(row => `<div class="row-line"><span class="grow">${esc(row.label)}</span><span class="muted">${fmtNum(row.count)} งาน</span>${row.cost ? `<b>${fmtMoney(row.cost)} บาท</b>` : ""}</div>`).join("") : `<div class="muted" style="text-align:center;padding:8px">ยังไม่มีงานที่ทำแล้วในพ.ศ. ${beYr}</div>`}</div>
      <div class="section-title">ประวัติงานส่วนกลาง</div>
      <div class="card planner-list-card">${recent.length ? recent.map(t => taskRowHtml(t, { showDate: true, showNote: true, showDelete: true, showPlot: true })).join("") : `<div class="muted" style="text-align:center;padding:8px">ยังไม่มีประวัติงานส่วนกลาง</div>`}</div>`}
  `;
}
App.farmTab = function (tab) { route.view = "farm"; route.tab = tab === "analytics" ? "analytics" : "overview"; render(); };
App.farmYear = function (year) { route.year = Number(year) || Number(todayISO().slice(0, 4)); render(); };
App.openFarmActivities = function () { plannerSearch.scope = "farm"; plannerFilter = "all"; route.view = "planner"; render(); };

/* ---------------- Equipment ---------------- */
function renderEquipment() {
  const years = d => Math.max(0, daysBetween(d, todayISO()) / 365.25);
  return `
    ${moreBackHeader(`${T("equipmentTitle")} (${S.equipment.length})`, "ค่าเสื่อม ซ่อมบำรุง และมูลค่าเครื่องจักร", `<button class="btn btn-primary btn-sm" onclick="App.modalEquipment()">＋ เพิ่มอุปกรณ์</button>`, "equipmentTitle")}
    ${S.equipment.length ? "" : `<div class="empty"><div class="e-ico">${ic("truck")}</div><div class="e-title">ยังไม่มีอุปกรณ์</div><button class="btn btn-outline" onclick="App.modalEquipment()">${ic("plus")} เพิ่มอุปกรณ์ชิ้นแรก</button></div>`}
    <div class="card-grid">
    ${S.equipment.map(e => {
      const yrs = years(e.purchaseDate);
      const dep = e.lifespan > 0 ? e.cost / e.lifespan : 0;
      const value = Math.max(0, e.cost - dep * yrs);
      return `
      <div class="card">
        <div class="row">
          <div class="plot-emoji">${ic("truck")}</div>
          <div class="grow">
            <div class="plot-name">${esc(e.name)} <span class="badge badge-blue">${esc(e.type)}</span></div>
            <div class="muted">ซื้อ ${dateLabel(e.purchaseDate)} · ใช้งาน ${yrs.toFixed(1)} ปี</div>
          </div>
        </div>
        <div class="meta-grid">
          <div class="meta-box"><div class="lb">ราคาซื้อ</div><div class="vl">${fmtMoney(e.cost)} บาท</div></div>
          <div class="meta-box"><div class="lb">ค่าเสื่อม/ปี</div><div class="vl">${fmtMoney(dep)} บาท</div></div>
          <div class="meta-box"><div class="lb">มูลค่าตามบัญชี</div><div class="vl">${fmtMoney(Math.round(value * 100) / 100)} บาท</div></div>
          <div class="meta-box"><div class="lb">ค่าซ่อมสะสม</div><div class="vl">${fmtMoney((e.maintenance || []).reduce((n, m) => n + Number(m.cost || 0), 0))} บาท</div></div>
        </div>
        <div class="actions-row">
          <button class="btn btn-sm btn-outline" onclick="App.equipmentMaintenance('${e.id}')">${ic("wrench")} ซ่อมบำรุง (${(e.maintenance || []).length})</button>
          <button class="btn btn-sm btn-ghost" onclick="App.modalEquipment('${e.id}')">${ic("pencil")} แก้ไขข้อมูล</button>
          <button class="btn btn-sm btn-danger-soft icon-action" onclick="App.deleteEquipment('${e.id}')" title="ลบอุปกรณ์" aria-label="ลบ ${esc(e.name)}">${ic("trash")}</button>
        </div>
      </div>`;
    }).join("")}
    </div>`;
}
App.deleteEquipment = function (id) {
  App.confirm("ลบอุปกรณ์นี้?", "", () => {
    S.equipment = S.equipment.filter(e => e.id !== id);
    saveState(S);
    render();
    toast("ลบอุปกรณ์แล้ว");
  });
};

/* ---------------- IoT ---------------- */
/* การ์ดระบบน้ำของแปลง (ในหน้ารายละเอียดแปลง) */
function plotWaterCard(p) {
  const systems = (S.water.systems || []).filter(x => x.plotId === p.id);
  if (systems.length === 0) {
    return `
    <div class="card" style="border-style:dashed">
      <div class="row">
        <div class="plot-emoji chip-water">${ic("droplet")}</div>
        <div class="grow">
          <div class="bold" style="font-size:.86rem">ระบบน้ำของแปลงนี้</div>
          <div class="muted" style="font-size:.72rem">ยังไม่มีระบบน้ำ — เพิ่มเพื่อตั้งตารางให้น้ำอัตโนมัติ</div>
        </div>
        <button class="btn btn-sm btn-outline" onclick="App.modalWaterSystem()">${ic("plus")} เพิ่ม</button>
      </div>
    </div>`;
  }
  const today = todayISO();
  const rows = systems.map(sys => {
    const next = waterNextDate(sys);
    const due = next && next <= today;
    return `
    <div class="row" style="margin-top:6px">
      <div class="plot-emoji chip-water">${ic("droplet")}</div>
      <div class="grow">
        <div class="bold" style="font-size:.86rem">${esc(sys.name)}</div>
        <div class="muted" style="font-size:.72rem">
          ${sys.auto && sys.auto.enabled ? `อัตโนมัติ ทุก ${sys.auto.everyDays} วัน · ${esc(sys.auto.time)} · ${sys.auto.minutes} นาที · ` : "ให้น้ำด้วยมือ · "}
          ล่าสุด ${sys.lastWatered ? dateLabel(sys.lastWatered) : "ยังไม่เคย"}
        </div>
      </div>
      ${due ? `<span class="badge badge-amber">ถึงรอบ</span>` : next ? `<span class="badge badge-green">${dateLabel(next)}</span>` : ""}
      <button class="btn btn-sm btn-outline" onclick="App.modalWaterNow('${sys.id}')">${ic("save")} บันทึกการให้น้ำ</button>
    </div>`;
  }).join("");
  return `
  <div class="card">
    <div class="row row-between" style="margin-bottom:4px">
      <div class="bold" style="font-size:.86rem">${ic("droplet")} ระบบน้ำของแปลงนี้</div>
      <button class="btn btn-sm btn-ghost" onclick="App.nav('iot')">เปิดหน้ารวม</button>
    </div>
    ${rows}
    <button class="btn btn-sm btn-ghost btn-block mt-8" onclick="App.modalWaterSystem()">${ic("plus")} เพิ่มระบบน้ำอีกสำหรับแปลงนี้</button>
  </div>`;
}

/* ---------------- ระบบน้ำรายแปลง (หน้ารวม) ---------------- */
function waterNextDate(sys) {
  if (!sys.auto || !sys.auto.enabled || !sys.lastWatered) return null;
  return addDaysISO(sys.lastWatered, Number(sys.auto.everyDays) || 1);
}
function renderIoT() {
  /* Phase 1 dashboard is telemetry-only. Legacy planning/editing markup below is
     intentionally kept in source for later migration, but is not rendered here. */
  return typeof FarmMapDashboard !== "undefined"
    ? FarmMapDashboard.cardHtml()
    : typeof SensorTelemetry !== "undefined"
    ? SensorTelemetry.cardHtml()
    : `<section class="sensor-digital-twin"><div class="digital-alert" role="alert">โมดูลข้อมูลเซนเซอร์ยังไม่พร้อม</div></section>`;

  /* c8 ignore start -- legacy water-planning UI, unreachable during SAFE_OFF */
  const W = S.water;
  const plotName = id => { const p = plotById(S, id); return p ? p.name : "(แปลงถูกลบ)"; };
  const today = todayISO();

  /* การ์ดระบบน้ำต่อแปลง */
  const sysCards = W.systems.map(sys => {
    const next = waterNextDate(sys);
    const due = next && next <= today;
    const src = W.sources.find(x => x.id === sys.sourceId);
    return `
    <div class="card">
      <div class="row">
        <div class="plot-emoji chip-water">${ic("droplet")}</div>
        <div class="grow">
          <div class="plot-name">${esc(plotName(sys.plotId))}</div>
          <div class="muted" style="font-size:.74rem">${esc(sys.name)}${sys.pumpName ? " · ปั๊ม: " + esc(sys.pumpName) : ""}${sys.valveCount ? " · " + sys.valveCount + " วาล์ว" : ""}${src ? " · " + esc(src.name) : ""}</div>
        </div>
        <span class="badge badge-gray">ควบคุมถูกปิด</span>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">
        ${sys.auto && sys.auto.enabled ? `<span class="badge badge-blue">${ic("clock")} อัตโนมัติ ทุก ${sys.auto.everyDays} วัน · ${sys.auto.time} · ${sys.auto.minutes} นาที</span>` : `<span class="badge badge-gray">ให้น้ำด้วยมือ</span>`}
        ${due ? `<span class="badge badge-amber">${ic("droplet")} ถึงรอบให้น้ำแล้ว</span>` : next ? `<span class="badge badge-green">ครั้งถัดไป ${dateLabel(next)}</span>` : ""}
      </div>
      <div class="muted" style="margin-top:8px">${App._waterPending?.has(sys.id) ? "กำลังส่งคำสั่ง..." : `คำสั่งล่าสุด: ${sys.state === "on" ? "เปิด" : "ปิด"}`} · ไม่ใช่สถานะยืนยันจากอุปกรณ์</div>
      <div class="muted" data-wnote="${esc(sys.id)}" style="font-size:.7rem;color:var(--amber-text);margin-top:4px;min-height:0"></div>
      <div class="row row-between mt-8">
        <div class="muted" style="font-size:.72rem">ให้น้ำล่าสุด: ${sys.lastWatered ? dateLabel(sys.lastWatered) : "ยังไม่เคย"}</div>
        <div style="display:flex;gap:6px">
          <button class="btn btn-sm btn-outline" onclick="App.modalWaterNow('${sys.id}')">${ic("save")} บันทึกการให้น้ำ</button>
          <button class="btn btn-sm btn-outline" onclick="App.modalWaterSystem('${sys.id}')">${ic("pencil")} ตั้งค่า</button>
          <button class="btn btn-sm btn-danger-soft icon-action" onclick="App.delWaterSystem('${sys.id}')" aria-label="ลบระบบน้ำ ${esc(sys.name)}" title="ลบระบบน้ำ">${ic("trash")}</button>
        </div>
      </div>
    </div>`;
  }).join("");

  /* แหล่งน้ำ */
  const srcCards = W.sources.map(src => `
    <div class="card">
      <div class="row">
        <div class="plot-emoji chip-water">${ic("droplet")}</div>
        <div class="grow">
          <div class="plot-name">${esc(src.name)}</div>
          <div class="muted" style="font-size:.74rem">${esc(src.type || "—")}${src.capacityM3 ? " · ความจุ " + fmtNum(src.capacityM3) + " ลบ.ม." : ""}</div>
        </div>
        <div style="display:flex;gap:6px">
          <button class="btn btn-sm btn-outline icon-action" onclick="App.modalWaterSource('${src.id}')" aria-label="แก้ไข ${esc(src.name)}" title="แก้ไขแหล่งน้ำ">${ic("pencil")}</button>
          <button class="btn btn-sm btn-danger-soft icon-action" onclick="App.delWaterSource('${src.id}')" aria-label="ลบ ${esc(src.name)}" title="ลบแหล่งน้ำ">${ic("trash")}</button>
        </div>
      </div>
      <div class="mt-8">
        <div class="row row-between"><span class="muted" style="font-size:.72rem">ระดับน้ำคงเหลือ</span><span class="bold" style="font-size:.8rem">${Number(src.levelPct) || 0}%</span></div>
        <div class="hp-bar"><i style="width:${Math.min(100, Number(src.levelPct) || 0)}%;background:linear-gradient(90deg,#38bdf8,#2563eb)"></i></div>
      </div>
    </div>`).join("");

  /* บันทึกการให้น้ำ */
  const sysName = id => { const s = W.systems.find(x => x.id === id); return s ? plotName(s.plotId) : "—"; };
  const logs = [...W.logs].sort((a, b) => (b.date + (b.time || "")).localeCompare(a.date + (a.time || ""))).slice(0, 12);
  const logRows = logs.map(l => `
    <div class="row-line">
      <span class="task-ico water">${ic("droplet")}</span>
      <div class="grow">
        <div class="bold" style="font-size:.84rem">${esc(sysName(l.systemId))}</div>
        <div class="muted" style="font-size:.7rem">${dateLabel(l.date)} ${l.time || ""} · ${l.minutes || 0} นาที${l.m3 ? " · " + l.m3 + " ลบ.ม." : ""}${l.note ? " · " + esc(l.note) : ""}</div>
      </div>
      <button class="btn btn-sm btn-danger-soft icon-action" onclick="App.delWaterLog('${l.id}')" aria-label="ลบบันทึกให้น้ำ ${dateLabel(l.date)}" title="ลบบันทึกให้น้ำ">${ic("trash")}</button>
    </div>`).join("");

  return `
    ${moreBackHeader(T("iotTitle"), "วาล์ว ตารางให้น้ำ และอุปกรณ์ IoT", `<button class="btn btn-outline btn-sm" onclick="App.modalWaterSystem()">${ic("plus")} เพิ่มระบบน้ำ</button>`, "iotTitle")}
    <div class="card" style="background:linear-gradient(135deg,#1d4ed8,#172554);color:#fff;border:none">
      <div class="row">
        <span style="font-size:2rem;color:#fff">${ic("droplet")}</span>
        <div class="grow">
          <div class="bold" style="font-size:1rem">ระบบน้ำและเซนเซอร์ภาคสนาม</div>
          <div style="font-size:.76rem;opacity:.85">Phase 1 อ่านข้อมูลจริงจาก Pi 5 · บันทึกงานให้น้ำ · เอาต์พุตทุกช่องยัง SAFE_OFF</div>
        </div>
      </div>
    </div>

    ${typeof SensorTelemetry !== "undefined" ? SensorTelemetry.cardHtml() : ""}

    <div class="row row-between iot-section-head">
      <div class="bold" style="font-size:1.02rem" data-tkey="iotTitle">${T("iotTitle")} (${W.systems.length})</div>
      <button class="btn btn-primary btn-sm" onclick="App.modalWaterSystem()">${ic("plus")} เพิ่มระบบน้ำให้แปลง</button>
    </div>
    ${W.systems.length === 0 ? `<div class="card"><div class="empty"><div class="e-ico">${ic("droplet")}</div><div class="e-title">ยังไม่มีระบบน้ำ</div><div class="muted">เลือกแปลง ตั้งปั๊ม และกำหนดตารางให้น้ำได้จากปุ่มด้านบน</div></div></div>` : ""}
    <div class="card-grid">${sysCards}</div>

    <div class="row row-between iot-section-head">
      <div class="bold" style="font-size:1.02rem">แหล่งน้ำ (${W.sources.length})</div>
      <button class="btn btn-outline btn-sm" onclick="App.modalWaterSource()">${ic("plus")} เพิ่มแหล่งน้ำ</button>
    </div>
    ${W.sources.length === 0 ? `<div class="card"><div class="muted" style="text-align:center;padding:8px;font-size:.8rem">ยังไม่มีแหล่งน้ำ — เพิ่มบ่อ/บาดาล/ประปา เพื่อบันทึกระดับน้ำ</div></div>` : `<div class="card-grid">${srcCards}</div>`}

    <div class="section-title">${ic("clock")} บันทึกการให้น้ำล่าสุด</div>
    <div class="card">
      ${logs.length === 0 ? `<div class="muted" style="text-align:center;padding:8px;font-size:.8rem">ยังไม่มีประวัติการให้น้ำ</div>` : logRows}
    </div>

    <div class="section-title">${ic("lock")} ขอบเขตความปลอดภัย Phase 1</div>
    <div class="card sensor-control-lock">
      <div class="bold">เอาต์พุตถูกปิดทั้งหน้าเว็บและ Worker</div>
      <div class="muted mt-8" style="font-size:.76rem">ระบบนี้รับและแสดงข้อมูลจาก Pi 5 เท่านั้น ไม่ออก Device Key สำหรับ ESP32 และไม่ส่งคำสั่งเปิดปั๊มหรือวาล์ว การควบคุมจริงจะทำภายใต้ Pi 5 single-writer หลังผ่าน commissioning แยกต่างหาก</div>
    </div>`;
}

App.refreshMainWaterSensor = function () {
  if (typeof SensorTelemetry !== "undefined") SensorTelemetry.refresh(true);
};
App.setSensorHistoryHours = function (hours) {
  if (typeof SensorTelemetry !== "undefined") SensorTelemetry.setHours(hours);
};

/* ดึงสถานะ/โน้ตล่าสุดจากเซิร์ฟเวอร์ (เช่น "ข้ามรอบเพราะฝน") มาแสดงในการ์ด */
App.waterPullStatus = async function () {
  if (!(typeof Auth !== "undefined" && Auth.session)) return;
  try {
    const r = await authCall("water_status", { token: Auth.session.token });
    if (!r.ok || !r.data.states) return;
    r.data.states.forEach(st => {
      const el = document.querySelector('[data-wnote="' + st.system_id + '"]');
      if (el && st.note) el.textContent = "☁️ " + st.note;
    });
  } catch (e) { /* ออฟไลน์ */ }
};

/* สลับสวิตช์วาล์ว — สั่งเซิร์ฟเวอร์จริง (อุปกรณ์ ESP32 ดึงคำสั่งนี้ไปทำงาน) + จำลองในเว็บ */
App.toggleWater = async function (id) {
  if (SENSOR_PHASE1_READ_ONLY) { toast("Phase 1 อ่านข้อมูลเท่านั้น — เอาต์พุตยัง SAFE_OFF"); return; }
  const sys = (S.water.systems || []).find(x => x.id === id);
  if (!sys) return;
  if (!navigator.onLine || typeof Auth === "undefined" || !Auth.session) { toast("ต้องเชื่อมต่ออินเทอร์เน็ตและเข้าสู่ระบบก่อนสั่งน้ำ"); return; }
  App._waterPending = App._waterPending || new Set();
  if (App._waterPending.has(id)) return;
  const token = Auth.session.token;
  const next = sys.state === "on" ? "off" : "on";
  App._waterPending.add(id); render();
  try {
    const r = await authCall("water_set", {token, systemId:id, cmd:next, minutes:sys.auto?.enabled ? sys.auto.minutes : 30});
    if (Auth.session?.token !== token || !S.water.systems.includes(sys)) return;
    if (!r.ok) throw new Error(r.error || "เซิร์ฟเวอร์ไม่รับคำสั่ง");
    sys.state = next;
    saveState(S);
    toast("เซิร์ฟเวอร์รับคำสั่งแล้ว · รออุปกรณ์ดำเนินการ");
  } catch (e) {
    toast("ส่งคำสั่งไม่สำเร็จ: " + e.message);
  } finally {
    App._waterPending.delete(id); render();
  }
};

/* ซิงก์ระบบน้ำทั้งหมดขึ้นเซิร์ฟเวอร์ (ตารางอัตโนมัติทำงานฝั่งเซิร์ฟเวอร์) */
App.waterSyncNow = async function () {
  if (SENSOR_PHASE1_READ_ONLY) { toast("Phase 1 ไม่ส่งตารางควบคุมขึ้นเซิร์ฟเวอร์"); return; }
  if (typeof Auth === "undefined" || !Auth.session) return;
  toast("กำลังซิงก์ระบบน้ำขึ้นเซิร์ฟเวอร์...");
  const r = await Auth.waterSync();
  toast(r && r.ok ? "ซิงก์เซิร์ฟเวอร์แล้ว ✓ — ตารางอัตโนมัติทำงานแม้ปิดแอป" : "ซิงก์ไม่สำเร็จ: " + ((r && r.error) || ""));
};

App.waterAddDevice = async function () {
  if (SENSOR_PHASE1_READ_ONLY) { toast("Phase 1 ปิดการออก Device Key สำหรับควบคุม"); return; }
  if (!(typeof Auth !== "undefined" && Auth.session)) { toast("ต้องล็อกอินก่อน"); return; }
  const r = await authCall("water_register", { token: Auth.session.token, name: "ESP32-" + new Date().toISOString().slice(5, 10) });
  if (!r.ok) { toast(r.error || "ทำรายการไม่สำเร็จ"); return; }
  App.waterShowKey(r.data.device_key);
};
App.waterShowKey = function (key) {
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic("wifi")} Device Key สำหรับ ESP32</h3>
    <div class="modal-sub">คัดลอก Key นี้ไปใส่ในไฟล์ firmware (บรรทัด DEVICE_KEY) — ใครมี Key นี้สั่งวาล์วคุณได้ อย่าเปิดเผย</div>
    <div class="card soft-bg" style="font-family:monospace;font-size:.85rem;word-break:break-all;user-select:all">${esc(key)}</div>
    <div class="field"><label>URL API ที่อุปกรณ์ใช้ (POST)</label><input readonly value="${esc(FarmUltimateRuntime.apiUrl)}" onclick="this.select()"></div>
    <div class="modal-actions">
      <button class="btn btn-primary" onclick="App.copyText('${esc(key)}')">${ic("save")} คัดลอก Key</button>
      <button class="btn btn-ghost" onclick="App.closeModal()">ปิด</button>
    </div>`);
};
App.waterListDevices = async function () {
  if (SENSOR_PHASE1_READ_ONLY) { toast("Phase 1 ปิดระบบอุปกรณ์ควบคุม"); return; }
  if (!(typeof Auth !== "undefined" && Auth.session)) { toast("ต้องล็อกอินก่อน"); return; }
  const r = await authCall("water_keys", { token: Auth.session.token });
  if (!r.ok) { toast(r.error || "โหลดไม่สำเร็จ"); return; }
  const ds = r.data.devices || [];
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic("wifi")} Device Key ทั้งหมด (${ds.length})</h3>
    ${ds.length === 0 ? `<div class="muted" style="text-align:center;padding:10px">ยังไม่มีอุปกรณ์ — กด "เพิ่มอุปกรณ์" ที่หน้าระบบน้ำ</div>` : ds.map(d => `
      <div class="ed-row">
        <span class="grow" style="font-family:monospace;font-size:.75rem;word-break:break-all">${esc(d.device_key)}</span>
        <button class="btn btn-sm btn-outline" onclick="App.copyText('${esc(d.device_key)}')">${ic("save")}</button>
      </div>`).join("")}
    <div class="modal-actions"><button class="btn btn-ghost" onclick="App.closeModal()">ปิด</button></div>`);
};
App.copyText = function (t) {
  try { navigator.clipboard.writeText(t); toast("คัดลอกแล้ว"); }
  catch (e) { toast("คัดลอกไม่ได้ — เลือกข้อความแล้วก๊อปเอง"); }
};

/* ฟอร์ม: เพิ่ม/แก้ไขระบบน้ำของแปลง */
App.modalWaterSystem = function (id) {
  const W = S.water;
  const sys = id ? W.systems.find(x => x.id === id) : null;
  if (S.plots.length === 0) { toast("ยังไม่มีแปลง — ไปหน้าแปลงเพื่อเพิ่มแปลงก่อน"); return; }
  const opt = (arr, sel) => arr.map(x => `<option value="${esc(x.id)}" ${x.id === sel ? "selected" : ""}>${esc(x.name || x.label)}</option>`).join("");
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic("droplet")} ${sys ? "แก้ไขระบบน้ำ" : "เพิ่มระบบน้ำ"}</h3>
    <div class="field"><label>แปลง *</label><select id="ws_plot">${opt(S.plots, sys ? sys.plotId : (S.plots[0] || {}).id)}</select></div>
    <div class="field"><label>ชื่อระบบ</label><input id="ws_name" placeholder="เช่น ระบบสปริงเกลอร์ / ระบบน้ำหยด" value="${esc(sys ? sys.name : "")}"></div>
    <div class="field"><label>แหล่งน้ำ</label><select id="ws_source"><option value="">— ไม่ระบุ —</option>${opt(W.sources, sys ? sys.sourceId : "")}</select></div>
    <div class="field"><label>ชื่อปั๊มน้ำ</label><input id="ws_pump" placeholder="เช่น ปั๊ม 1.5 HP" value="${esc(sys ? sys.pumpName || "" : "")}"></div>
    <div class="field"><label>จำนวนวาล์ว/โซน</label><input id="ws_valves" type="number" min="0" value="${sys ? sys.valveCount || 0 : 1}"></div>
    <div class="field"><label><input type="checkbox" id="ws_auto" ${sys && sys.auto && sys.auto.enabled ? "checked" : ""} style="width:auto;margin-right:6px">เปิดตารางให้น้ำอัตโนมัติ</label></div>
    <div class="water-schedule-row">
      <div class="field grow"><label>ทุกกี่วัน</label><input id="ws_days" type="number" min="1" value="${sys && sys.auto ? sys.auto.everyDays : 2}"></div>
      <div class="field grow"><label>เวลา</label><input id="ws_time" type="time" value="${sys && sys.auto ? sys.auto.time : "06:00"}"></div>
      <div class="field grow"><label>นาน (นาที)</label><input id="ws_min" type="number" min="1" value="${sys && sys.auto ? sys.auto.minutes : 30}"></div>
    </div>
    <div class="modal-actions">
      <button class="btn btn-ghost" onclick="App.closeModal()">ยกเลิก</button>
      <button class="btn btn-primary" onclick="App.saveWaterSystem('${id || ""}')">${ic("save")} บันทึก</button>
    </div>`);
};
App.saveWaterSystem = function (id) {
  const g = x => (document.getElementById(x) || {}).value || "";
  const plotId = g("ws_plot");
  if (!plotId) { toast("เลือกแปลงก่อน"); return; }
  const sys = id ? (S.water.systems.find(x => x.id === id) || {}) : { id: uid(), state: "off", lastWatered: null, createdAt: Date.now() };
  sys.plotId = plotId;
  sys.name = g("ws_name").trim() || ("ระบบน้ำ" + (S.plots.find(p => p.id === plotId) ? " " + S.plots.find(p => p.id === plotId).name : ""));
  sys.sourceId = g("ws_source") || "";
  sys.pumpName = g("ws_pump").trim();
  sys.valveCount = Number(g("ws_valves")) || 0;
  sys.auto = {
    enabled: document.getElementById("ws_auto").checked,
    everyDays: Number(g("ws_days")) || 2,
    time: g("ws_time") || "06:00",
    minutes: Number(g("ws_min")) || 30
  };
  if (!id) S.water.systems.push(sys);
  saveState(S);
  if (typeof Auth !== "undefined" && Auth.waterSync) Auth.waterSync(); /* ส่งตารางขึ้นเซิร์ฟเวอร์ */
  closeModal();
  render();
  toast(id ? "บันทึกระบบน้ำแล้ว" : "เพิ่มระบบน้ำแล้ว");
};
App.delWaterSystem = function (id) {
  App.confirm("ลบระบบน้ำนี้?", "บันทึกการให้น้ำของระบบนี้จะถูกลบด้วย", () => {
    S.water.systems = S.water.systems.filter(x => x.id !== id);
    S.water.logs = S.water.logs.filter(l => l.systemId !== id);
    saveState(S);
    if (typeof Auth !== "undefined" && Auth.waterSync) Auth.waterSync();
    render(); toast("ลบแล้ว");
  });
};

/* ฟอร์ม: แหล่งน้ำ */
App.modalWaterSource = function (id) {
  const src = id ? S.water.sources.find(x => x.id === id) : null;
  const types = ["บ่อพักน้ำ", "น้ำบาดาล", "ประปา", "คลอง/แม่น้ำ", "ฝน"];
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic("droplet")} ${src ? "แก้ไขแหล่งน้ำ" : "เพิ่มแหล่งน้ำ"}</h3>
    <div class="field"><label>ชื่อ *</label><input id="wsrc_name" placeholder="เช่น บ่อพักน้ำใหญ่" value="${esc(src ? src.name : "")}"></div>
    <div class="field"><label>ประเภท</label><select id="wsrc_type">${types.map(t => `<option ${src && src.type === t ? "selected" : ""}>${t}</option>`).join("")}</select></div>
    <div class="water-duo-row">
      <div class="field grow"><label>ความจุ (ลบ.ม.)</label><input id="wsrc_cap" type="number" min="0" value="${src ? src.capacityM3 || "" : ""}"></div>
      <div class="field grow"><label>ระดับน้ำ (%)</label><input id="wsrc_lvl" type="number" min="0" max="100" value="${src ? src.levelPct || "" : ""}"></div>
    </div>
    <div class="modal-actions">
      <button class="btn btn-ghost" onclick="App.closeModal()">ยกเลิก</button>
      <button class="btn btn-primary" onclick="App.saveWaterSource('${id || ""}')">${ic("save")} บันทึก</button>
    </div>`);
};
App.saveWaterSource = function (id) {
  const name = (document.getElementById("wsrc_name").value || "").trim();
  if (!name) { toast("กรอกชื่อแหล่งน้ำ"); return; }
  const src = id ? (S.water.sources.find(x => x.id === id) || {}) : { id: uid() };
  src.name = name;
  src.type = document.getElementById("wsrc_type").value;
  src.capacityM3 = Number(document.getElementById("wsrc_cap").value) || 0;
  src.levelPct = Math.max(0, Math.min(100, Number(document.getElementById("wsrc_lvl").value) || 0));
  if (!id) S.water.sources.push(src);
  saveState(S);
  closeModal();
  render();
  toast("บันทึกแหล่งน้ำแล้ว");
};
App.delWaterSource = function (id) {
  App.confirm("ลบแหล่งน้ำนี้?", "ระบบน้ำที่ผูกกับแหล่งนี้จะไม่ระบุแหล่งน้ำ (ข้อมูลอื่นไม่หาย)", () => {
    S.water.sources = S.water.sources.filter(x => x.id !== id);
    S.water.systems.forEach(sys => { if (sys.sourceId === id) sys.sourceId = ""; });
    saveState(S); render(); toast("ลบแล้ว");
  });
};

/* บันทึกให้น้ำตอนนี้ */
App.modalWaterNow = function (sysId) {
  const sys = S.water.systems.find(x => x.id === sysId);
  if (!sys) return;
  const defMin = sys.auto && sys.auto.enabled ? sys.auto.minutes : 30;
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic("droplet")} บันทึกให้น้ำ</h3>
    <div class="modal-sub">แปลง: ${esc((plotById(S, sys.plotId) || {}).name || "-")}</div>
    <div class="form-row-2"><label class="field">วันที่ให้น้ำ<input id="wn_date" type="date" max="${todayISO()}" value="${todayISO()}" required></label><label class="field">เวลาเริ่ม<input id="wn_time" type="time" value="${currentTimeHHMM()}" required></label></div>
    <div class="water-duo-row">
      <div class="field grow"><label>นาน (นาที)</label><input id="wn_min" type="number" min="1" value="${defMin}"></div>
      <div class="field grow"><label>ปริมาณ (ลบ.ม.) — ไม่บังคับ</label><input id="wn_m3" type="number" min="0" step="0.1"></div>
    </div>
    <div class="field"><label>โน้ต</label><input id="wn_note" placeholder="เช่น ให้น้ำเช้า / ฝนตกเล็กน้อย"></div>
    <div class="modal-actions">
      <button class="btn btn-ghost" onclick="App.closeModal()">ยกเลิก</button>
      <button class="btn btn-primary" onclick="App.saveWaterNow('${sysId}')">${ic("save")} บันทึกการให้น้ำ</button>
    </div>`);
};
App.saveWaterNow = function (sysId) {
  const sys = S.water.systems.find(x => x.id === sysId);
  if (!sys) return;
  const minutes = Number((document.getElementById("wn_min") || {}).value) || 0;
  const m3 = Number((document.getElementById("wn_m3") || {}).value) || 0;
  const note = ((document.getElementById("wn_note") || {}).value || "").trim();
  const date=document.getElementById('wn_date').value, time=document.getElementById('wn_time').value;
  if(!trialValidDate(date) || date>todayISO() || !/^\d{2}:\d{2}$/.test(time) || !Number.isFinite(minutes) || minutes<=0 || !Number.isFinite(m3) || m3<0) { toast('ตรวจวันที่ เวลา ระยะเวลา และปริมาณน้ำ');return; }
  S.water.logs.push({ id: uid(), systemId: sysId, date, time, minutes, m3, note });
  sys.lastWatered = [sys.lastWatered || '',date].sort().pop();
  saveState(S);
  closeModal();
  render();
  toast("บันทึกการให้น้ำแล้ว 💧");
};
App.delWaterLog = function (id) {
  S.water.logs = S.water.logs.filter(l => l.id !== id);
  saveState(S); render(); toast("ลบบันทึกแล้ว");
};

/* ---------------- ราคาตลาดวันนี้ (ข้อมูลจริงจาก สศก. + ตลาดไท) ---------------- */
/* ===== ข้อมูล flat สำหรับราคาตลาด (ใช้ร่วมกันทุก view) ===== */
function priceFlatRows(cached) {
  const rows = [];
  (Array.isArray(cached?.products) ? cached.products : []).filter(Boolean).forEach(p => {
    (Array.isArray(p.markets) ? p.markets : []).filter(Boolean).forEach(m => {
      rows.push({ product: p.product, category: p.category, market: m.market, province: m.province || "", price: Number(m.price) || 0, unit: p.unit, min: p.min, max: p.max, date: p.date, change: Number(m.change) || 0, status: m.status || "stable" });
    });
  });
  return rows;
}
function priceFilterRows(rows, searchKey, catFilter) {
  return rows.filter(r => {
    if (searchKey && !(r.product.toLowerCase().includes(searchKey.toLowerCase()) || r.market.toLowerCase().includes(searchKey.toLowerCase()))) return false;
    if (catFilter && r.category !== catFilter) return false;
    return true;
  });
}

/* ===== card grid ราคา (อัปเดตเฉพาะจุด = focus ไม่หลุด) แบบ kasetpoomjai ===== */
function priceTableHtml() {
  const cached = App._marketPrices;
  if (!cached) return "";
  const searchKey = App._priceSearch || "";
  const catFilter = App._priceCat || "";
  const rows = priceFilterRows(priceFlatRows(cached), searchKey, catFilter);
  if (!priceFlatRows(cached).length) return '<div class="empty"><div class="e-title">ยังไม่มีข้อมูลราคาจากแหล่งข้อมูล</div><p class="muted">ลองรีเฟรชภายหลัง หรือดูราคาจากแหล่งข้อมูลด้านล่าง</p></div>';
  if (!rows.length) return `<div class="card" style="text-align:center;padding:32px 20px"><div class="muted" style="font-size:.88rem">${ic("search")} ไม่พบสินค้าที่ตรงกับเงื่อนไข<br><span style="font-size:.76rem">กรุณาลองเปลี่ยนตลาดหรือคำค้นหาของคุณ</span></div></div>`;

  /* จัดกลุ่มตามสินค้า เพื่อรวมหลายตลาดในการ์ดเดียว */
  const grouped = {};
  rows.forEach(r => {
    if (!grouped[r.product]) grouped[r.product] = { product: r.product, category: r.category, unit: r.unit, markets: [] };
    grouped[r.product].markets.push(r);
  });
  const items = Object.values(grouped).sort((a, b) => a.product.localeCompare(b.product, "th"));

  const cards = items.map(g => {
    const marketRows = g.markets.map(m => {
      const priceStr = m.min === m.max ? fmtNum(m.min) : `${fmtNum(m.min)}-${fmtNum(m.max)}`;
      const changeBadge = m.status === "up"
        ? `<span style="color:var(--green);font-weight:700;font-size:.82rem;white-space:nowrap">▲ ${m.change > 0 ? fmtNum(m.change) : ""}</span>`
        : m.status === "down"
        ? `<span style="color:var(--red);font-weight:700;font-size:.82rem;white-space:nowrap">▼ ${m.change > 0 ? fmtNum(m.change) : ""}</span>`
        : `<span style="color:var(--muted);font-size:.76rem;white-space:nowrap">—</span>`;
      return `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 0;${g.markets.length > 1 ? "border-top:1px solid var(--line);" : ""}">
          <div style="min-width:0">
            <div style="font-size:.75rem;color:var(--muted);font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(m.market)}</div>
            <div style="font-size:.72rem;color:var(--muted2,var(--muted));margin-top:1px">${dateLabel(m.date)}</div>
          </div>
          <div style="display:flex;align-items:center;gap:10px;flex-shrink:0">
            <div style="text-align:right">
              <span style="font-weight:800;font-size:1rem;color:var(--text)">${priceStr}</span>
              <span style="font-size:.72rem;color:var(--muted);margin-left:2px">/${esc(g.unit)}</span>
            </div>
            <div style="min-width:32px;text-align:right">${changeBadge}</div>
          </div>
        </div>`;
    }).join("");

    /* สีขอบซ้ายตามสถานะสินค้าโดยรวม (ถ้ามีตลาดใดขึ้น = ขึ้น / ลงทั้งหมด = ลง / อื่นๆ = ปกติ) */
    const hasUp = g.markets.some(m => m.status === "up");
    const hasDown = g.markets.some(m => m.status === "down");
    const borderColor = hasUp ? "var(--green)" : hasDown ? "var(--red)" : "var(--line)";

    const productEsc = esc(g.product).replace(/'/g, "\\'");
    return `
      <div class="card" style="padding:12px 14px;border-left:3px solid ${borderColor};cursor:pointer"
           onclick="App.showPriceHistory('${productEsc}','${esc(g.unit)}')"
           role="button" title="ดูประวัติราคา ${esc(g.product)}">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin-bottom:${g.markets.length > 1 ? "2px" : "0"}">
          <div>
            <div style="font-weight:700;font-size:.92rem;line-height:1.3">${esc(g.product)}</div>
            <div style="font-size:.7rem;color:var(--muted);margin-top:2px">${esc(g.category)}</div>
          </div>
          <span style="font-size:.68rem;color:var(--muted);opacity:.6;flex-shrink:0;margin-top:2px">${ic("chart")}</span>
        </div>
        ${marketRows}
      </div>`;
  }).join("");

  return `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:10px">${cards}</div>`;
}

/* ===== modal ประวัติราคา + กราฟ ===== */
const PRICE_HISTORY_MODES = {
  day30: { label: "30 วัน", sub: "รายวัน 30 วัน", req: { period: "day", days: 30 } },
  day90: { label: "90 วัน", sub: "รายวัน 90 วัน", req: { period: "day", days: 90 } },
  month: { label: "รายเดือน", sub: "เฉลี่ยรายเดือน 12 เดือน", req: { period: "month", months: 12 } },
  year: { label: "รายปี", sub: "เฉลี่ยรายปี 5 ปี", req: { period: "year", years: 5 } }
};
function priceHistoryMode() {
  return PRICE_HISTORY_MODES[App._phMode] ? App._phMode : "day30";
}
function priceHistoryLabel(bucket, mode) {
  if (mode === "year") return bucket;
  if (mode === "month") {
    const m = Number(String(bucket).slice(5, 7));
    return (THAI_MONTHS_SHORT[m - 1] || String(bucket).slice(5, 7)) + " " + String(bucket).slice(2, 4);
  }
  return String(bucket).slice(5);
}
function currentPricePoints(product, mode) {
  const cached = App._marketPrices;
  const prod = cached && (cached.products || []).find(p => p.product === product);
  if (!prod) return {};
  const bucket = mode === "year" ? String(prod.date || cached.date || todayISO()).slice(0, 4)
    : mode === "month" ? String(prod.date || cached.date || todayISO()).slice(0, 7)
    : String(prod.date || cached.date || todayISO()).slice(0, 10);
  const out = {};
  (prod.markets || []).forEach(m => {
    out[m.market] = {
      date: bucket,
      price: Number(m.price) || ((Number(prod.min) + Number(prod.max)) / 2),
      min: Number(prod.min) || 0,
      max: Number(prod.max) || 0,
      status: m.status || "stable",
      samples: 0,
      current: true
    };
  });
  return out;
}
function mergedPriceHistory(product, mode, history, markets) {
  const cur = currentPricePoints(product, mode);
  const byMarket = {};
  (markets || []).forEach(m => { byMarket[m] = (history && history[m] ? history[m] : []).slice(); });
  Object.keys(cur).forEach(m => {
    if (!byMarket[m]) byMarket[m] = [];
    if (!byMarket[m].some(p => p.date === cur[m].date)) byMarket[m].push(cur[m]);
  });
  Object.keys(byMarket).forEach(m => byMarket[m].sort((a, b) => String(a.date).localeCompare(String(b.date))));
  return { history: byMarket, markets: Object.keys(byMarket) };
}
function priceHistoryModeButtons(product, unit) {
  const mode = priceHistoryMode();
  const pArg = String(product || "").replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  const uArg = String(unit || "").replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  return `<div style="display:flex;gap:6px;margin-bottom:14px;flex-wrap:wrap">
    ${Object.keys(PRICE_HISTORY_MODES).map(k => `
      <button class="chip ${mode === k ? "chip-active" : ""}"
              onclick="App._phMode='${k}';App.showPriceHistory('${pArg}','${uArg}')">
        ${PRICE_HISTORY_MODES[k].label}
      </button>`).join("")}
  </div>`;
}
App.showPriceHistory = async function (product, unit) {
  const mode = priceHistoryMode();
  const meta = PRICE_HISTORY_MODES[mode];
  /* เปิด modal ทันทีด้วย loading state */
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic("chart")} ${esc(product)}</h3>
    <div class="muted" style="font-size:.78rem;margin-bottom:14px">ประวัติราคา · ${meta.sub}</div>
    <div id="phModalBody" style="text-align:center;padding:32px 0">
      <div class="muted">${ic("refresh")} กำลังโหลดข้อมูล...</div>
    </div>`);

  try {
    const r = await authCall("market_price_history", Object.assign({ product }, meta.req));
    const el = document.getElementById("phModalBody");
    if (!el) return;

    if (!r.ok) {
      /* Worker เก่าหรือ network error — fallback ราคาปัจจุบันจาก cache */
      App._showPriceFromCache(el, product, unit);
      return;
    }

    const priceData = r.data || {};
    const merged = mergedPriceHistory(product, mode, priceData.history || {}, priceData.markets || []);
    const history = merged.history;
    const markets = merged.markets;

    /* ยังไม่มีประวัติ (เพิ่งเริ่มบันทึก) — แสดงราคาปัจจุบันจาก cache แทน */
    const hasHistory = markets && markets.length && Object.values(history).some(arr => arr.length);
    if (!hasHistory) {
      /* สร้าง mock จากข้อมูล snapshot ปัจจุบัน */
      const cached = App._marketPrices;
      const prod = cached && (cached.products || []).find(p => p.product === product);
      if (prod) {
        const priceStr = prod.min === prod.max ? fmtNum(prod.min) : `${fmtNum(prod.min)}–${fmtNum(prod.max)}`;
        el.innerHTML = `
          <div style="padding:12px 0 4px">
            ${prod.markets.map(m => `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)">
                <span style="font-size:.82rem;color:var(--muted)">${esc(m.market)}</span>
                <span style="font-weight:700;font-size:1rem;color:var(--text)">${fmtNum(m.price)} <span style="font-size:.72rem;font-weight:400">/${esc(prod.unit)}</span></span>
              </div>`).join("")}
          </div>
          <div class="muted" style="font-size:.74rem;text-align:center;margin-top:16px;padding:10px;background:var(--bg);border-radius:8px">
            ${ic("chart")} ระบบเริ่มเก็บประวัติราคาแล้ว<br>กราฟจะแสดงหลังจากมีข้อมูลสะสม 2 วันขึ้นไป
          </div>`;
      } else {
        el.innerHTML = `<div class="muted" style="padding:24px 0">ยังไม่มีประวัติราคา — ระบบจะเริ่มบันทึกตั้งแต่วันนี้</div>`;
      }
      return;
    }

    /* มีประวัติ — วาดกราฟแยกตามตลาด */
    const MARKET_COLORS = ["#16a34a","#2563eb","#f97316","#8b5cf6","#e11d48"];
    const chartSections = markets.map((mkt, mi) => {
      const pts = (history[mkt] || []);
      if (!pts.length) return "";
      const last = pts[pts.length - 1];
      const first = pts[0];
      const diff = last.price - first.price;
      const diffSign = diff > 0 ? `<span style="color:var(--green)">▲ ${fmtNum(diff)}</span>`
                     : diff < 0 ? `<span style="color:var(--red)">▼ ${fmtNum(Math.abs(diff))}</span>`
                     : `<span style="color:var(--muted)">—</span>`;
      /* label ย่อ — แสดงทุก N วัน เพื่อไม่ให้แน่น */
      const step = pts.length > 14 ? Math.ceil(pts.length / 7) : 1;
      const chartItems = pts.map((pt, i) => ({
        label: i % step === 0 ? priceHistoryLabel(pt.date, mode) : "",
        value: pt.price
      }));
      const color = MARKET_COLORS[mi % MARKET_COLORS.length];
      const sampleText = pts.length === 1
        ? `<div class="muted" style="font-size:.7rem;margin-top:6px">มีข้อมูล 1 จุด ระบบจะต่อกราฟเมื่อ cron บันทึกราคาเพิ่ม</div>`
        : "";
      return `
        <div style="margin-bottom:18px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
            <div style="display:flex;align-items:center;gap:6px">
              <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${color}"></span>
              <span style="font-size:.8rem;font-weight:600">${esc(mkt)}</span>
            </div>
            <div style="font-size:.78rem">
              <span style="font-weight:700;color:var(--text)">${fmtNum(last.price)}</span>
              <span style="font-size:.68rem;color:var(--muted)"> /${esc(unit)}</span>
              <span style="margin-left:6px;font-size:.74rem">${diffSign}</span>
            </div>
          </div>
          <div id="ph_chart_${mi}" style="width:100%;overflow:hidden"></div>
          ${sampleText}
        </div>`;
    }).join("");

    el.innerHTML = priceHistoryModeButtons(product, unit) + chartSections;

    /* วาดกราฟทุกตลาด */
    markets.forEach((mkt, mi) => {
      const pts = (history[mkt] || []);
      if (!pts.length) return;
      const step = pts.length > 14 ? Math.ceil(pts.length / 7) : 1;
      const chartItems = pts.map((pt, i) => ({ label: i % step === 0 ? priceHistoryLabel(pt.date, mode) : "", value: pt.price }));
      const color = MARKET_COLORS[mi % MARKET_COLORS.length];
      const container = document.getElementById("ph_chart_" + mi);
      if (!container) return;
      Charts.line(container, chartItems, { color });
      /* แก้สีเส้น + จุด + area ให้ตรงกับตลาด */
      const svg = container.querySelector("svg");
      if (svg) {
        svg.querySelectorAll("polyline").forEach(el => el.setAttribute("stroke", color));
        svg.querySelectorAll("circle").forEach(el => el.setAttribute("fill", color));
        svg.querySelectorAll("polygon").forEach(el => { el.setAttribute("fill", color); el.setAttribute("opacity","0.1"); });
      }
    });

  } catch (e) {
    const el = document.getElementById("phModalBody");
    if (el) App._showPriceFromCache(el, product, unit);
  }
};
App._phMode = "day30";

/* helper: แสดงราคาปัจจุบันจาก cache เมื่อ worker ยังไม่มี price_history */
App._showPriceFromCache = function (el, product, unit) {
  if (!el) return;
  const cached = App._marketPrices;
  const prod = cached && (cached.products || []).find(p => p.product === product);
  if (!prod) {
    el.innerHTML = `<div class="muted" style="padding:24px 0">ไม่พบข้อมูลราคาในขณะนี้</div>`;
    return;
  }
  const mode = priceHistoryMode();
  const points = currentPricePoints(product, mode);
  const markets = (prod.markets || []).map(m => m.market).filter(m => points[m]);
  const MARKET_COLORS = ["#16a34a","#2563eb","#f97316","#8b5cf6","#e11d48"];
  el.innerHTML = `
    ${priceHistoryModeButtons(product, unit)}
    <div style="padding:4px 0 12px">
      ${prod.markets.map(m => {
        const badge = m.status === "up"
          ? `<span style="color:var(--green);font-weight:700">▲</span>`
          : m.status === "down"
          ? `<span style="color:var(--red);font-weight:700">▼</span>`
          : `<span style="color:var(--muted)">—</span>`;
        return `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--line)">
            <span style="font-size:.84rem;color:var(--muted)">${esc(m.market)}</span>
            <div style="display:flex;align-items:center;gap:8px">
              <span style="font-weight:800;font-size:1.05rem;color:var(--text)">${fmtNum(m.price)}</span>
              <span style="font-size:.72rem;color:var(--muted)">/${esc(prod.unit)}</span>
              ${badge}
            </div>
          </div>`;
      }).join("")}
    </div>
    ${markets.map((mkt, mi) => {
      const pt = points[mkt];
      const color = MARKET_COLORS[mi % MARKET_COLORS.length];
      return `
      <div style="margin-bottom:18px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
          <div style="display:flex;align-items:center;gap:6px">
            <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${color}"></span>
            <span style="font-size:.8rem;font-weight:600">${esc(mkt)}</span>
          </div>
          <div style="font-size:.78rem">
            <span style="font-weight:700;color:var(--text)">${fmtNum(pt.price)}</span>
            <span style="font-size:.68rem;color:var(--muted)"> /${esc(prod.unit)}</span>
          </div>
        </div>
        <div id="ph_cache_chart_${mi}" style="width:100%;overflow:hidden"></div>
        <div class="muted" style="font-size:.7rem;margin-top:6px">เริ่มกราฟจากราคาปัจจุบัน ระบบจะต่อเส้นเมื่อมีประวัติสะสมเพิ่ม</div>
      </div>`;
    }).join("")}`;
  markets.forEach((mkt, mi) => {
    const pt = points[mkt];
    const color = MARKET_COLORS[mi % MARKET_COLORS.length];
    const container = document.getElementById("ph_cache_chart_" + mi);
    if (!container || !pt) return;
    Charts.line(container, [{ label: priceHistoryLabel(pt.date, mode), value: pt.price }], { color });
    const svg = container.querySelector("svg");
    if (svg) {
      svg.querySelectorAll("polyline").forEach(el => el.setAttribute("stroke", color));
      svg.querySelectorAll("circle").forEach(el => el.setAttribute("fill", color));
      svg.querySelectorAll("polygon").forEach(el => { el.setAttribute("fill", color); el.setAttribute("opacity","0.1"); });
    }
  });
};

/* ===== summary banner แบบ kasetpoomjai (ราคาขึ้น / ลง / คงที่ ใน 1 แถวเดียว) ===== */
function priceSummaryHtml(cached) {
  const rows = priceFlatRows(cached);
  const upCount = rows.filter(r => r.status === "up").length;
  const downCount = rows.filter(r => r.status === "down").length;
  const stableCount = rows.filter(r => r.status === "stable").length;
  /* นับเฉพาะสินค้า (unique product) ไม่นับซ้ำหลายตลาด */
  const products = new Set(rows.map(r => r.product));
  return `
  <div style="display:flex;gap:0;border-radius:var(--radius);overflow:hidden;margin-bottom:14px;box-shadow:0 1px 4px rgba(0,0,0,.08)">
    <div style="flex:1;background:var(--green);color:#fff;padding:14px 10px;text-align:center">
      <div style="font-size:1.5rem;font-weight:800;line-height:1">${upCount}</div>
      <div style="font-size:.7rem;opacity:.92;margin-top:3px;white-space:nowrap">รายการ ราคาขึ้น</div>
    </div>
    <div style="flex:1;background:var(--red,#e11d48);color:#fff;padding:14px 10px;text-align:center">
      <div style="font-size:1.5rem;font-weight:800;line-height:1">${downCount}</div>
      <div style="font-size:.7rem;opacity:.92;margin-top:3px;white-space:nowrap">รายการ ราคาลง</div>
    </div>
    <div style="flex:1;background:var(--card);color:var(--text);padding:14px 10px;text-align:center;border:1px solid var(--line)">
      <div style="font-size:1.5rem;font-weight:800;line-height:1;color:var(--muted)">${stableCount}</div>
      <div style="font-size:.7rem;color:var(--muted);margin-top:3px;white-space:nowrap">รายการ ราคาคงที่</div>
    </div>
    <div style="flex:1;background:var(--card);color:var(--text);padding:14px 10px;text-align:center;border:1px solid var(--line);border-left:none">
      <div style="font-size:1.5rem;font-weight:800;line-height:1">${products.size}</div>
      <div style="font-size:.7rem;color:var(--muted);margin-top:3px;white-space:nowrap">สินค้าทั้งหมด</div>
    </div>
  </div>`;
}

/* ===== แท็บกรองหมวด ===== */
function priceCatTabsHtml(cached) {
  const rows = priceFlatRows(cached);
  const catCounts = {};
  rows.forEach(r => { const c = r.category || "อื่นๆ"; catCounts[c] = (catCounts[c] || 0) + 1; });
  const cats = Object.entries(catCounts).sort((a, b) => b[1] - a[1]);
  if (cats.length <= 1) return "";
  const cur = App._priceCat || "";
  return `<div style="display:flex;gap:6px;overflow-x:auto;padding:2px 0 10px;-webkit-overflow-scrolling:touch">
    <button class="chip ${!cur ? "chip-active" : ""}" onclick="App.priceCatFilter('')" style="white-space:nowrap;flex-shrink:0">ทั้งหมด <span class="badge">${rows.length}</span></button>
    ${cats.map(([cat, n]) => `<button class="chip ${cur === cat ? "chip-active" : ""}" onclick="App.priceCatFilter('${esc(cat).replace(/'/g, "\\'")}');" style="white-space:nowrap;flex-shrink:0">${esc(cat)} <span class="badge">${n}</span></button>`).join("")}
  </div>`;
}

/* ===== ช่องค้นหา ===== */
function priceSearchHtml(searchKey) {
  return `<div class="card" style="padding:10px 14px;margin-bottom:14px;border-radius:var(--radius)">
    <div class="row" style="align-items:center;gap:10px">
      <span style="opacity:.4">${ic("search")}</span>
      <input type="text" class="input" placeholder="ค้นหาสินค้าหรือตลาด..." value="${esc(searchKey)}" oninput="App.priceSearch(this.value)" style="border:none;background:transparent;font-size:.86rem;flex:1;padding:0">
      ${searchKey ? `<button class="btn btn-ghost btn-sm" onclick="App.priceSearch('')" style="padding:2px 8px;font-size:.72rem;border-radius:8px">✕ ล้าง</button>` : ""}
    </div>
  </div>`;
}

/* ===== อัปเดตเฉพาะตาราง (ไม่ rebuild ทั้งหน้า = focus ช่องค้นหาไม่หลุด) ===== */
App.priceSearch = function (v) {
  App._priceSearch = v;
  const wrap = document.getElementById("priceTableWrap");
  if (wrap) wrap.innerHTML = priceTableHtml();
};
App.priceCatFilter = function (cat) {
  App._priceCat = cat;
  render();
};

function marketPriceFreshness(cached) {
  const raw = cached && cached.date;
  const date = raw && Number.isFinite(new Date(raw).getTime()) ? new Date(raw).toISOString().slice(0,10) : '';
  const age = date ? daysBetween(date, todayISO()) : null;
  return {date, age, label: age === null ? 'ไม่ทราบวันที่ข้อมูล' : age < 0 ? 'วันที่ข้อมูลอยู่ในอนาคต' : age === 0 ? 'ข้อมูลวันนี้' : 'ข้อมูลเก่า ' + fmtNum(age) + ' วัน'};
}
function renderPrices() {
  const cached = App._marketPrices;
  const searchKey = App._priceSearch || "";
  const head = moreBackHeader("ราคาตลาด", "ข้อมูลล่าสุดที่ได้รับและราคาย้อนหลัง · ตรวจวันที่ข้อมูลก่อนใช้อ้างอิง", `<button class="btn btn-outline btn-sm" onclick="App.loadMarketPrices()">${ic("refresh")} รีเฟรช</button>`) + (App._priceError ? '<p class="price-load-error" role="status">'+esc(App._priceError)+'</p>' : '');

  /* โหลดอัตโนมัติครั้งแรกที่เปิดหน้า (ไม่ต้องกดปุ่ม) */
  if (!cached && (App._priceLoading || !App._priceAttempted)) {
    if (!App._priceLoading) App.loadMarketPrices();
    return `
      ${head}
      <div class="card" style="background:linear-gradient(135deg,var(--green-dark),var(--green-deep));color:#fff;border:none;padding:28px 20px;text-align:center">
        <div style="font-size:2.2rem;margin-bottom:10px">${ic("dollar")}</div>
        <div class="bold" style="font-size:1.15rem;margin-bottom:6px">ราคาสินค้าเกษตร</div>
        <div style="font-size:.78rem;opacity:.85;line-height:1.6">ติดตามและวิเคราะห์ราคาสินค้าเกษตรล่าสุด<br>จากตลาดกลางชั้นนำทั่วประเทศ</div>
      </div>
      <div class="card" style="text-align:center;padding:40px 20px;margin-top:12px">
        <div style="font-size:2rem;margin-bottom:12px;opacity:.35">${ic("refresh")}</div>
        <div class="bold" style="margin-bottom:6px">กำลังดึงข้อมูลราคา...</div>
        <div class="muted" style="font-size:.78rem">ข้อมูลราคา ณ ตลาดศรีเมือง + ตลาดสี่มุมเมือง</div>
      </div>`;
  }

  if (!cached) {
    return `
      ${head}
      <div class="card" style="background:linear-gradient(135deg,var(--green-dark),var(--green-deep));color:#fff;border:none;padding:28px 20px;text-align:center">
        <div style="font-size:2.2rem;margin-bottom:10px">${ic("dollar")}</div>
        <div class="bold" style="font-size:1.15rem;margin-bottom:6px">ราคาสินค้าเกษตร</div>
        <div style="font-size:.78rem;opacity:.85;line-height:1.6">ติดตามและวิเคราะห์ราคาสินค้าเกษตรล่าสุด<br>จากตลาดกลางชั้นนำทั่วประเทศ</div>
      </div>
      <div class="card" style="text-align:center;padding:36px 20px;margin-top:12px">
        <div class="muted" style="margin-bottom:14px;font-size:.84rem">เชื่อมต่อไม่สำเร็จ หรือยังไม่ได้โหลดข้อมูล</div>
        <button class="btn btn-primary" onclick="App.loadMarketPrices()">${ic("refresh")} ลองใหม่</button>
      </div>`;
  }
  const freshness = marketPriceFreshness(cached);
  const priceAgeDays = freshness.age;
  const priceTitle = priceAgeDays === 0 ? 'ราคาสินค้าเกษตรวันนี้' : 'ราคาสินค้าเกษตร';
  const priceFreshLabel = freshness.label;

  return `
    ${head}
    <!-- Hero banner + summary -->
    <div class="card" style="background:linear-gradient(135deg,var(--green-dark),var(--green-deep));color:#fff;border:none;padding:18px 16px 14px;margin-bottom:12px">
      <div class="row row-between" style="align-items:flex-start;margin-bottom:10px">
        <div>
          <div class="bold" style="font-size:1.08rem;margin-bottom:3px">${priceTitle}</div>
          <div style="font-size:.73rem;opacity:.85">ตลาดศรีเมือง + ตลาดสี่มุมเมือง${freshness.date ? ' · อัปเดต ' + dateLabel(freshness.date) : ''}</div>
        </div>
        <button class="btn btn-sm" aria-label="รีเฟรชราคา" title="รีเฟรชราคา" style="background:rgba(255,255,255,.22);color:#fff;border:none;flex-shrink:0;margin-left:10px" onclick="App.loadMarketPrices()">${ic("refresh")}</button>
      </div>
      <div class="price-freshness ${priceAgeDays > 2 ? "is-stale" : ""}">
        ${ic(priceAgeDays === 0 ? "check" : "alert")} ${priceFreshLabel}
      </div>
      <!-- summary bar ขึ้น/ลง/คงที่ -->
      ${(() => {
        const rows = priceFlatRows(cached);
        const up = rows.filter(r => r.status === "up").length;
        const down = rows.filter(r => r.status === "down").length;
        const stable = rows.filter(r => r.status === "stable").length;
        return `<div style="display:flex;gap:8px">
          <div style="flex:1;background:rgba(255,255,255,.18);border-radius:8px;padding:8px 6px;text-align:center">
            <div style="font-size:1.15rem;font-weight:800;line-height:1">${up}</div>
            <div style="font-size:.65rem;opacity:.9;margin-top:2px">ราคาขึ้น</div>
          </div>
          <div style="flex:1;background:rgba(255,255,255,.18);border-radius:8px;padding:8px 6px;text-align:center">
            <div style="font-size:1.15rem;font-weight:800;line-height:1">${down}</div>
            <div style="font-size:.65rem;opacity:.9;margin-top:2px">ราคาลง</div>
          </div>
          <div style="flex:1;background:rgba(255,255,255,.18);border-radius:8px;padding:8px 6px;text-align:center">
            <div style="font-size:1.15rem;font-weight:800;line-height:1">${stable}</div>
            <div style="font-size:.65rem;opacity:.9;margin-top:2px">ราคาคงที่</div>
          </div>
          <div style="flex:1;background:rgba(255,255,255,.18);border-radius:8px;padding:8px 6px;text-align:center">
            <div style="font-size:1.15rem;font-weight:800;line-height:1">${new Set(rows.map(r => r.product)).size}</div>
            <div style="font-size:.65rem;opacity:.9;margin-top:2px">สินค้า</div>
          </div>
        </div>`;
      })()}
    </div>

    <!-- ค้นหา + กรองหมวด -->
    ${priceSearchHtml(searchKey)}
    ${priceCatTabsHtml(cached)}

    <!-- card grid สินค้า -->
    <div id="priceTableWrap">${priceTableHtml()}</div>

    <div class="section-title" style="margin-top:20px">${ic("dollar")} แหล่งราคาทางการ</div>
    <div class="card">
      <div class="row-line" onclick="window.open('https://www.kasetpoomjai.com/ราคาตลาด/','_blank')" role="button">
        <span class="task-ico" style="background:var(--green-light);color:var(--green-deep)">${ic("leaf")}</span>
        <div class="grow"><div class="bold" style="font-size:.84rem">เกษตรภูมิใจ — ราคาตลาดผักผลไม้</div><div class="muted" style="font-size:.7rem">ตลาดศรีเมือง + ตลาดสี่มุมเมือง รายวัน</div></div>
        <span class="task-arrow">${ic("chevron")}</span>
      </div>
      <div class="row-line" onclick="window.open('https://talaadthai.com/products','_blank')" role="button">
        <span class="task-ico" style="background:var(--green-light);color:var(--green-deep)">${ic("dollar")}</span>
        <div class="grow"><div class="bold" style="font-size:.84rem">ตลาดไท — ราคาผักผลไม้ขายส่งรายวัน</div><div class="muted" style="font-size:.7rem">ราคาผักสดขายส่ง ณ ตลาดไท</div></div>
        <span class="task-arrow">${ic("chevron")}</span>
      </div>
      <div class="row-line" onclick="window.open('https://pricelist.dit.go.th/main.php','_blank')" role="button">
        <span class="task-ico" style="background:var(--blue-light);color:var(--blue)">${ic("dollar")}</span>
        <div class="grow"><div class="bold" style="font-size:.84rem">กรมการค้าภายใน — ราคาขายปลีก/ขายส่ง</div><div class="muted" style="font-size:.7rem">ราคาสินค้าเกษตรทางการรายวัน</div></div>
        <span class="task-arrow">${ic("chevron")}</span>
      </div>
    </div>`;
}
/* โหลดราคาจาก Worker (proxy กัน CORS) — เรียกอัตโนมัติตอนเปิดหน้า */
App.loadMarketPrices = async function () {
  if (App._priceLoading && App._priceAttempted) return;
  App._priceAttempted = true;
  App._priceLoading = true;
  App._priceError = '';
  try {
    const r = await authCall("market_prices", {});
    if (!r.ok || !r.data || !Array.isArray(r.data.products)) throw new Error('ข้อมูลราคาไม่พร้อมใช้งาน');
    App._marketPrices = r.data;
    App._priceLoading = false;
    render();
  } catch (e) { App._priceError = 'โหลดราคาล่าสุดไม่สำเร็จ' + (App._marketPrices ? ' · ยังคงแสดงข้อมูลครั้งก่อน' : ' · กรุณาลองใหม่'); App._priceLoading = false; render(); }
};
/* ฝังวิดเจ็ต rakakaset (script แบบ dynamic — innerHTML ไม่รัน script เอง) */
App.mountRakaWidget = function () {
  const el = document.getElementById("rakaWidget");
  if (!el || el.dataset.mounted) return;
  el.dataset.mounted = "1";
  el.innerHTML = "";
  const s = document.createElement("script");
  s.src = "https://rakakaset.com/widgets/table.js";
  el.appendChild(s);
};

/* ---------------- โหมดแชร์: หน้าดูแปลงแบบ read-only + คอมเมนต์ ---------------- */
function qrImageUrl(link, size) {
  const s = Number(size) || 220;
  return "https://api.qrserver.com/v1/create-qr-code/?size=" + s + "x" + s + "&margin=12&data=" + encodeURIComponent(link);
}
function passportMetrics(d) {
  const tasks = d.tasks || [];
  const done = tasks.filter(t => t.status === "done");
  const dates = tasks.map(t => t.date).filter(Boolean).sort();
  const inputs = {};
  let harvestKg = 0, inputCost = 0;
  tasks.forEach(t => {
    if (t.status !== "done") return;
    if (t.harvestQty) harvestKg += Number(t.harvestQty) || 0;
    else if (t.type === "harvest" && t.qty) harvestKg += Number(t.qty) || 0;
    (t.costItems || []).forEach(it => {
      const name = String(it.name || "").trim();
      if (!name) return;
      const unit = String(it.unit || "").trim();
      const key = name + "|" + unit;
      if (!inputs[key]) inputs[key] = { name, unit, qty: 0, cost: 0, category: it.category || "" };
      inputs[key].qty += Number(it.qty) || 0;
      inputs[key].cost += Number(it.totalCost) || 0;
      inputCost += Number(it.totalCost) || 0;
    });
  });
  const typeCounts = {};
  done.forEach(t => {
    const k = t.type || "work";
    typeCounts[k] = (typeCounts[k] || 0) + 1;
  });
  const typeRows = Object.entries(typeCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([type, count]) => ({ type, count, label: TYPE_LABELS[type] || type || "กิจกรรม" }));
  const inputRows = Object.values(inputs).sort((a, b) => b.cost - a.cost).slice(0, 8);
  return {
    totalTasks: tasks.length,
    doneTasks: done.length,
    plannedTasks: tasks.length - done.length,
    harvestKg,
    inputCost,
    firstDate: dates[0] || "",
    lastDate: dates[dates.length - 1] || "",
    typeRows,
    inputRows
  };
}
function passportMiniStats(d, m) {
  const f = d.finance || { revenue: 0, cost: 0, net: 0 };
  const shareCycle = d.cycle || null;
  const age = shareCycle && shareCycle.startDate ? ageDays(shareCycle.startDate) : 0;
  const perRaiCost = d.plot && d.plot.sizeRai > 0 ? Math.round(f.cost / d.plot.sizeRai) : 0;
  const perKgCost = m.harvestKg > 0 ? Math.round(f.cost / m.harvestKg) : 0;
  return [
    { label: "อายุรอบปลูก", value: shareCycle ? age + " วัน" : (d.cycles || []).length + " รอบ" },
    { label: "กิจกรรมเสร็จ", value: m.doneTasks + "/" + m.totalTasks },
    { label: "เก็บเกี่ยวรวม", value: m.harvestKg ? fmtNum(m.harvestKg) + " กก." : "รอบันทึก" },
    { label: "ต้นทุน/ไร่", value: perRaiCost ? fmtMoney(perRaiCost) + " บ." : "—" },
    { label: "ต้นทุน/กก.", value: perKgCost ? fmtMoney(perKgCost) + " บ." : "—" },
    { label: "กำไรสุทธิ", value: fmtMoney(f.net) + " บ.", cls: f.net >= 0 ? "price-trend-up" : "price-trend-down" }
  ];
}
function shareTaskHtml(t) {
  const meta = [];
  meta.push(TYPE_LABELS[t.type] || t.type || "กิจกรรม");
  if (t.date) meta.push(dateLabel(t.date));
  if (t.harvestQty) meta.push("เก็บเกี่ยว " + fmtNum(t.harvestQty) + " กก.");
  else if (t.qty) meta.push("จำนวน " + fmtNum(t.qty) + (t.unit ? " " + t.unit : ""));
  if (t.revenue) meta.push("รายรับ " + fmtMoney(t.revenue) + " บาท");
  if (t.cost) meta.push("ต้นทุน " + fmtMoney(t.cost) + " บาท");
  const costs = (t.costItems || []).filter(it => it.name || it.qty || it.totalCost);
  const costsHtml = costs.length ? `
    <div class="td-cost-list" style="margin-top:7px">
      ${costs.map(it => {
        const m = [];
        if (it.qty) m.push(fmtNum(it.qty) + (it.unit ? " " + it.unit : ""));
        return `<div class="td-cost-row"><span>${esc(it.name || "ค่าใช้จ่าย")} ${m.length ? `<span class="muted" style="font-size:.68rem">${esc(m.join(" · "))}</span>` : ""}</span><b>${fmtMoney(it.totalCost)} บาท</b></div>`;
      }).join("")}
    </div>` : "";
  const planPhotos = taskPhotos(t);
  const donePhotos = taskDonePhotosOf(t);
  const photosHtml = (planPhotos.length || donePhotos.length) ? `
    <div class="share-photo-groups">
      ${planPhotos.length ? `<div class="share-photo-label">ก่อนทำ</div><div class="task-photo-strip share">
        ${planPhotos.slice(0, 6).map(p => `<span class="task-photo-thumb readonly"><img src="${esc(taskPhotoUrl(p))}" alt="รูปก่อนทำ" loading="lazy" onerror="this.closest('.task-photo-thumb').remove()"></span>`).join("")}
      </div>` : ""}
      ${donePhotos.length ? `<div class="share-photo-label">หลังทำ</div><div class="task-photo-strip share">
        ${donePhotos.slice(0, 6).map(p => `<span class="task-photo-thumb readonly"><img src="${esc(taskPhotoUrl(p))}" alt="รูปหลังทำ" loading="lazy" onerror="this.closest('.task-photo-thumb').remove()"></span>`).join("")}
      </div>` : ""}
    </div>` : "";
  return `
    <div class="row-line" style="align-items:flex-start">
      <span class="task-ico">${ic(TYPE_ICONS[t.type] || "check")}</span>
      <div class="grow">
        <div class="bold" style="font-size:.84rem">${esc(t.title)}</div>
        <div class="muted" style="font-size:.7rem">${meta.map(esc).join(" · ")}</div>
        ${t.note ? `<div class="td-note-body" style="margin-top:6px;font-size:.74rem">${esc(t.note)}</div>` : ""}
        ${t.doneNote ? `<div class="td-note-body" style="margin-top:6px;font-size:.74rem">${esc(t.doneNote)}</div>` : ""}
        ${photosHtml}
        ${costsHtml}
      </div>
      ${statusTag(taskStatusOf(t),t)}
    </div>`;
}
App.renderShareView = function () {
  const v = document.getElementById("view");
  const nav = document.getElementById("bottomNav");
  const fd = document.getElementById("fabDock");
  if (nav) nav.innerHTML = "";
  if (fd) fd.style.display = "none";
  ["notifBtn", "profileBtn", "tourBtn", "editBtn"].forEach(id => { const b = document.getElementById(id); if (b) b.style.display = "none"; });
  if (v.dataset.shareLoaded) return;
  v.dataset.shareLoaded = "1";
  v.innerHTML = `<div class="card"><div class="muted" style="text-align:center;padding:20px">${ic("droplet")} กำลังโหลดแปลงที่แชร์...</div></div>`;
  App.loadShareView();
};
App.loadShareView = async function () {
  const v = document.getElementById("view");
  const r = await authCall("share_get", { shareToken: Auth.shareMode });
  if (!r.ok) {
    v.innerHTML = `<div class="card"><div class="empty"><div class="e-title">${ic("alert")} ลิงก์ไม่ถูกต้อง</div><div class="muted">${esc(r.error || "")}</div></div></div>`;
    return;
  }
  const d = r.data;
  let body = "";
  if (d.plot) {
    const f = d.finance || { revenue: 0, cost: 0, net: 0 };
    const perRai = d.plot.sizeRai > 0 ? Math.round(f.cost / d.plot.sizeRai) : 0;
    const shareCycle = d.cycle || null;
    const pm = passportMetrics(d);
    const stats = passportMiniStats(d, pm);
    const pageLink = location.href;
    const qr = qrImageUrl(pageLink, 180);
    body = `
      <div class="passport-hero">
        <div class="passport-hero-main">
          <div class="passport-eyebrow">${ic("qr")} Product Passport</div>
          <h1>${shareCycle ? esc(shareCycle.plant) : esc(d.plot.name)}</h1>
          <div class="passport-sub">${shareCycle ? `แปลง ${esc(d.plot.name)} · รอบ ${shareCycle.round || "—"} · เริ่ม ${dateLabel(shareCycle.startDate || "")}` : "พาสปอร์ตภาพรวมทั้งแปลง — รวมทุกรอบปลูก"}</div>
          <div class="passport-badges">
            ${shareCycle ? (shareCycle.status === "active" ? '<span class="badge badge-green">กำลังปลูก</span>' : '<span class="badge badge-gray">ปิดรอบแล้ว</span>') : (d.plot.status === "active" ? '<span class="badge badge-green">เปิดใช้งาน</span>' : '<span class="badge badge-gray">ว่าง</span>')}
            <span class="badge badge-blue">บันทึกจากเจ้าของฟาร์ม</span>
            <span class="badge badge-amber">ดูอย่างเดียว</span>
          </div>
        </div>
        <div class="passport-qr">
          <img src="${esc(qr)}" alt="QR Product Passport">
          <div>สแกนเพื่อเปิดหน้านี้</div>
        </div>
      </div>
      <div class="passport-actions no-print">
        <button class="btn btn-primary" onclick="window.print()">${ic("printer")} พิมพ์/บันทึก PDF</button>
        <button class="btn btn-outline" onclick="App.copyText(String(location.href))">${ic("save")} คัดลอกลิงก์</button>
      </div>
      <div class="passport-stats">
        ${stats.map(x => `<div class="passport-stat"><div class="lb">${esc(x.label)}</div><div class="vl ${x.cls || ""}">${esc(x.value)}</div></div>`).join("")}
      </div>
      <div class="section-title">สรุปผลผลิตและต้นทุน</div>
      <div class="card">
        <div class="row row-between"><span class="muted">ขนาดพื้นที่</span><span class="bold">${fmtNum(d.plot.sizeRai)} ไร่</span></div>
        <div class="row row-between mt-4"><span class="muted">รายได้รวม</span><span class="bold price-trend-up">${fmtMoney(f.revenue)} บาท</span></div>
        <div class="row row-between mt-4"><span class="muted">ต้นทุนรวม</span><span class="bold price-trend-down">${fmtMoney(f.cost)} บาท</span></div>
        <div class="divider"></div>
        <div class="row row-between"><span class="bold">กำไรสุทธิ</span><span class="bold ${f.net >= 0 ? "price-trend-up" : "price-trend-down"}">${fmtMoney(f.net)} บาท</span></div>
        <div class="muted mt-8" style="font-size:.72rem">ช่วงบันทึก ${pm.firstDate ? dateLabel(pm.firstDate) : "—"} ถึง ${pm.lastDate ? dateLabel(pm.lastDate) : "—"}${perRai ? ` · ต้นทุน ${fmtMoney(perRai)} บ./ไร่` : ""}</div>
      </div>
      <div class="section-title">บันทึกการปฏิบัติงาน</div>
      <div class="card">
        ${pm.typeRows.length ? pm.typeRows.map(x => `
          <div class="row-line"><span class="task-ico">${ic(TYPE_ICONS[x.type] || "check")}</span><div class="grow"><div class="bold" style="font-size:.84rem">${esc(x.label)}</div><div class="muted" style="font-size:.7rem">กิจกรรมที่ทำเสร็จแล้ว</div></div><span class="badge badge-green">${x.count} ครั้ง</span></div>
        `).join("") : '<div class="muted" style="text-align:center;padding:8px;font-size:.8rem">ยังไม่มีงานที่ติ๊กเสร็จ</div>'}
      </div>
      <div class="section-title">วัสดุ/ปัจจัยผลิตที่บันทึกไว้</div>
      <div class="card">
        ${pm.inputRows.length ? pm.inputRows.map(x => `
          <div class="row-line"><span class="task-ico">${ic(x.category === "chemical" ? "spray" : x.category === "fertilizer" ? "leaf" : "box")}</span><div class="grow"><div class="bold" style="font-size:.84rem">${esc(x.name)}</div><div class="muted" style="font-size:.7rem">${x.qty ? fmtNum(x.qty) + (x.unit ? " " + esc(x.unit) : "") : "มีบันทึกต้นทุน"}</div></div><span class="bold" style="font-size:.8rem">${fmtMoney(x.cost)} บ.</span></div>
        `).join("") : '<div class="muted" style="text-align:center;padding:8px;font-size:.8rem">ยังไม่มีรายการวัสดุในรอบนี้</div>'}
      </div>
      <div class="section-title">ข้อมูลรอบปลูก</div>
      <div class="card">
        ${d.cycles.length === 0 ? '<div class="muted" style="text-align:center;padding:8px;font-size:.8rem">ยังไม่มีรอบปลูก</div>' : d.cycles.map(c => `
        <div class="row-line"><span class="task-ico">${ic("leaf")}</span><div class="grow"><div class="bold" style="font-size:.84rem">${esc(c.plant)}</div><div class="muted" style="font-size:.7rem">เริ่ม ${dateLabel(c.startDate || "")} · รอบ ${c.round || "-"}</div></div>${c.status === "active" ? '<span class="badge badge-green">กำลังปลูก</span>' : '<span class="badge badge-gray">ปิดแล้ว</span>'}</div>`).join("")}
      </div>
      <div class="section-title">${shareCycle ? "ไทม์ไลน์กิจกรรมของพืชนี้" : "กิจกรรมล่าสุด"}</div>
      <div class="card">
        ${d.tasks.length === 0 ? '<div class="muted" style="text-align:center;padding:8px;font-size:.8rem">ยังไม่มีบันทึก</div>' : d.tasks.map(t => `
        ${shareTaskHtml(t)}`).join("")}
      </div>
      <div class="card passport-note">
        <div class="bold">${ic("info")} หมายเหตุความน่าเชื่อถือ</div>
        <div class="muted mt-4" style="font-size:.74rem">ข้อมูลนี้มาจากบันทึกของเจ้าของฟาร์มในระบบ FARMULTIMATE SOLUTIONS เพื่อใช้ประกอบการตรวจสอบย้อนกลับ ไม่ใช่ใบรับรองมาตรฐานจากหน่วยงานรัฐโดยตรง</div>
      </div>`;
  } else {
    body = `
      <div class="section-title">ฟาร์มของเจ้าของแปลง</div>
      <div class="card">
        ${(d.farm || []).map(pl => `<div class="row-line"><span class="task-ico">${ic("map")}</span><div class="grow"><div class="bold" style="font-size:.84rem">${esc(pl.name)}</div><div class="muted" style="font-size:.7rem">${fmtNum(pl.sizeRai)} ไร่</div></div>${pl.status === "active" ? '<span class="badge badge-green">เปิดใช้งาน</span>' : ""}</div>`).join("") || '<div class="muted" style="text-align:center;padding:8px">ยังไม่มีแปลง</div>'}
      </div>`;
  }
  const comments = (d.comments || []).map(cm => `
    <div class="row-line"><span class="task-ico">${ic("user")}</span><div class="grow"><div class="bold" style="font-size:.8rem">${esc(cm.name)}</div><div class="muted" style="font-size:.74rem">${esc(cm.text)}</div></div><span class="muted" style="font-size:.66rem">${new Date(Number(cm.created_at)).toLocaleDateString("th-TH")}</span></div>`).join("");
  v.innerHTML = `
    <div class="hero no-print" style="margin-bottom:12px"><div class="hero-row"><div><div class="hero-greet">FARMULTIMATE SOLUTIONS</div><div class="hero-sub">Product Passport / หน้าแชร์สำหรับผู้เยี่ยมชม</div></div></div></div>
    ${body}
    <div class="section-title no-print">คอมเมนต์ (${(d.comments || []).length})</div>
    <div class="card no-print">
      <div class="field"><label>ชื่อ</label><input id="sc_name" placeholder="ชื่อของคุณ (ไม่บังคับ)"></div>
      <div class="field"><label>คอมเมนต์</label><textarea id="sc_text" rows="2" placeholder="แสดงความคิดเห็น/ถาม-ตอบเจ้าของแปลง"></textarea></div>
      <button class="btn btn-primary btn-block" onclick="App.shareCommentSubmit()">${ic("check")} ส่งคอมเมนต์</button>
      <div id="sc_list" class="mt-12">${comments || '<div class="muted" style="text-align:center;font-size:.76rem">ยังไม่มีคอมเมนต์</div>'}</div>
    </div>
    <div class="muted" style="font-size:.68rem;text-align:center;padding:10px">FARMULTIMATE SOLUTIONS — ระบบจัดการฟาร์มอัจฉริยะ</div>`;
};
App.shareCommentSubmit = async function () {
  const name = (document.getElementById("sc_name") || {}).value || "";
  const text = (document.getElementById("sc_text") || {}).value || "";
  if (!text.trim()) { toast("พิมพ์คอมเมนต์ก่อนส่ง"); return; }
  const r = await authCall("share_comment", { shareToken: Auth.shareMode, name, text });
  if (!r.ok) { toast(r.error || "ส่งไม่สำเร็จ"); return; }
  toast("ส่งคอมเมนต์แล้ว ✓");
  const v = document.getElementById("view");
  if (v) v.dataset.shareLoaded = "";
  App.renderShareView();
};

/* ฝั่งเจ้าของ: สร้าง/ดูลิงก์แชร์ของแปลง */
App.modalShare = async function (plotId) {
  if (!(typeof Auth !== "undefined" && Auth.session)) return;
  const p = plotById(S, plotId);
  if (!p) return;
  const cycles = S.cycles.filter(c => c.plotId === plotId).sort((a, b) => b.startDate.localeCompare(a.startDate));
  const lst = await authCall("share_list", { token: Auth.session.token });
  const shares = lst.ok ? (lst.data.shares || []) : [];
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic("user")} เลือกลิงก์แชร์</h3>
    <div class="modal-sub">แนะนำให้แชร์ตามพืช/รอบปลูก เพื่อให้ผู้รับเห็นเฉพาะรายละเอียดและกิจกรรมของพืชนั้น ไม่รวมทุกพืชเข้าด้วยกัน</div>
    <div class="card" style="box-shadow:none;margin-bottom:10px">
      <div class="row-line">
        <span class="task-ico">${ic("map")}</span>
        <div class="grow"><div class="bold" style="font-size:.84rem">ทั้งแปลง: ${esc(p.name)}</div><div class="muted" style="font-size:.72rem">รวมทุกรอบปลูกและทุกกิจกรรมของแปลงนี้</div></div>
        <button class="btn btn-sm btn-outline" onclick="App.openShareLink('${plotId}', '')">${ic("user")} แชร์</button>
      </div>
      ${cycles.length ? cycles.map(c => {
        const f = shares.find(x => x.plot_id === plotId && x.cycle_id === c.id && x.active);
        return `<div class="row-line">
          <span class="task-ico">${ic("leaf")}</span>
          <div class="grow"><div class="bold" style="font-size:.84rem">${esc(c.plant)} <span class="badge badge-blue">รอบ ${c.round || "—"}</span></div><div class="muted" style="font-size:.72rem">เริ่ม ${esc(c.startDate)} · ${S.tasks.filter(t => t.cycleId === c.id).length} กิจกรรม${f ? ` · คอมเมนต์ ${f.comments || 0}` : ""}</div></div>
          <button class="btn btn-sm btn-primary" onclick="App.openShareLink('${plotId}', '${c.id}')">${ic("qr")} QR Passport</button>
        </div>`;
      }).join("") : `<div class="muted" style="text-align:center;padding:10px">ยังไม่มีรอบปลูกให้แชร์แบบแยกพืช</div>`}
    </div>
    <div class="modal-actions"><button class="btn btn-ghost" onclick="App.closeModal()">ปิด</button></div>`);
};
App.openShareLink = async function (plotId, cycleId) {
  if (!(typeof Auth !== "undefined" && Auth.session)) return;
  toast("กำลังเตรียมลิงก์แชร์...");
  let token = null, comments = 0;
  const lst = await authCall("share_list", { token: Auth.session.token });
  if (lst.ok) { const f = (lst.data.shares || []).find(x => x.plot_id === plotId && (x.cycle_id || "") === (cycleId || "") && x.active); if (f) { token = f.token; comments = f.comments; } }
  if (!token) {
    const cr = await authCall("share_create", { token: Auth.session.token, plotId, cycleId });
    if (!cr.ok) { toast(cr.error || "สร้างลิงก์ไม่สำเร็จ"); return; }
    token = cr.data.token;
  }
  const c = cycleId ? cycleById(S, cycleId) : null;
  const link = location.origin + "/?share=" + token;
  const qr = qrImageUrl(link, 220);
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic("qr")} ${c ? "QR Product Passport" : "ลิงก์แชร์แปลง"}</h3>
    <div class="modal-sub">${c ? `สแกนแล้วเห็นเฉพาะ <b>${esc(c.plant)}</b> รอบ ${c.round || "—"} พร้อมกิจกรรม ผลผลิต ต้นทุน และวัสดุที่ใช้` : "ลิงก์นี้เห็นทั้งแปลง รวมทุกรอบปลูก"} · ดูได้อย่างเดียวและคอมเมนต์ได้ · คอมเมนต์ปัจจุบัน ${comments} รายการ</div>
    <div class="passport-share-box">
      <img src="${esc(qr)}" alt="QR Product Passport">
      <div>
        <div class="bold">${c ? esc(c.plant) : "แชร์แปลง"}</div>
        <div class="muted" style="font-size:.74rem">${c ? "ใช้พิมพ์ติดผลผลิต/กล่อง/เอกสารส่งของได้" : "ใช้ส่งให้ผู้เยี่ยมชมดูข้อมูลแปลง"}</div>
      </div>
    </div>
    <div class="field"><label>ลิงก์แชร์</label><input readonly value="${esc(link)}" onclick="this.select()" class="soft-bg" style="font-size:.78rem"></div>
    <div class="modal-actions share-actions">
      <button class="btn btn-primary" onclick="App.copyText('${esc(link)}')">${ic("save")} คัดลอกลิงก์</button>
      <button class="btn btn-outline" onclick="window.open('${esc(link)}','_blank')">${ic("eye")} เปิดดู</button>
      <button class="btn btn-danger-soft" onclick="App.shareRevoke('${esc(token)}')">${ic("trash")} ยกเลิกลิงก์</button>
      <button class="btn btn-ghost" onclick="App.closeModal()">ปิด</button>
    </div>`);
};
App.shareRevoke = function (token) {
  App.confirm("ยกเลิกลิงก์แชร์นี้?", "ใครก็ตามที่มีลิงก์เดิมจะเข้าดูไม่ได้อีก (คอมเมนต์เดิมยังเก็บไว้)", () => {
    authCall("share_revoke", { token: Auth.session.token, shareToken: token }).then(r => {
      toast(r.ok ? "ยกเลิกลิงก์แล้ว" : "ยกเลิกไม่สำเร็จ");
      closeModal();
    });
  });
};

/* ---------------- Settings ---------------- */
const ADMIN_LS = "fus_admin_unlocked";
function adminUnlocked() { return sessionStorage.getItem(ADMIN_LS) === "1"; }
/* ---------------- พื้นที่เก็บข้อมูล (หน้าตั้งค่า) ---------------- */
function fmtBytes(b) { return b < 1024 ? b + " B" : b < 1048576 ? (b / 1024).toFixed(1) + " KB" : (b / 1048576).toFixed(2) + " MB"; }
/* แยกขนาดข้อมูลตามหมวด — เห็นว่าอะไรกินพื้นที่ */
function storageBreakdown() {
  const sz = v => { try { return JSON.stringify(v).length; } catch (e) { return 0; } };
  const rows = [
    { label: "🌱 แปลง", key: "plots" },
    { label: "🌿 รอบปลูก", key: "cycles" },
    { label: "📋 งาน/กิจกรรม", key: "tasks" },
    { label: "🔎 แปลงทดลอง", key: "trials" },
    { label: "🧪 สต็อกยา/ปุ๋ย", key: "stock" },
    { label: "🧾 การขาย", key: "sales" },
    { label: "🚜 อุปกรณ์", key: "equipment" }
  ].map(r => ({ label: r.label, count: (S[r.key] || []).length, bytes: sz(S[r.key] || []) }));
  const knownSum = rows.reduce((a, r) => a + r.bytes, 0);
  rows.push({ label: "📦 อื่นๆ (ตั้งค่า/แบรนด์ ฯลฯ)", count: null, bytes: Math.max(0, sz(S) - knownSum) });
  let wx = 0; try { wx = (localStorage.getItem("kaset-weather-cache-v2") || "").length; } catch (e) {}
  if (wx) rows.push({ label: "🌦️ แคชพยากรณ์อากาศ", count: null, bytes: wx });
  return rows.sort((a, b) => b.bytes - a.bytes);
}
function clearDataOptions() {
  const linkedCycleIds = new Set((S.cycles || []).map(c => c.id));
  const customCount = Object.keys(S.texts || {}).length + (S.customMenus || []).length + (S.customCostCats || []).length;
  return [
    {
      key: "plots", icon: "leaf", label: "ข้อมูลแปลง",
      count: (S.plots || []).length,
      note: "ลบแปลงทั้งหมด พร้อมรอบปลูก งานทดลอง งาน และระบบน้ำที่ผูกกับแปลง",
      clear: () => { S.plots = []; S.cycles = []; S.tasks = []; S.trials = []; S.water = { sources: [], systems: [], logs: [] }; S.valves = []; }
    },
    {
      key: "cycles", icon: "leaf", label: "รอบปลูก",
      count: (S.cycles || []).length,
      note: "ลบรอบปลูกทั้งหมด และลบงานที่อยู่ในรอบปลูกเหล่านั้น",
      clear: () => { S.cycles = []; S.tasks = (S.tasks || []).filter(t => !linkedCycleIds.has(t.cycleId)); }
    },
    {
      key: "tasks", icon: "menu", label: "งาน/กิจกรรม",
      count: (S.tasks || []).length,
      note: "ลบงาน แผนงาน กิจกรรม และประวัติต้นทุนจากงานทั้งหมด",
      clear: () => { S.tasks = []; }
    },
    {
      key: "trials", icon: "search", label: "แปลงทดลอง",
      count: (S.trials || []).length,
      note: "ลบงานทดลอง ทรีตเมนต์ ผังสุ่ม ค่าวัด และรูปหลักฐานของแปลงทดลองทั้งหมด",
      clear: () => { S.trials = []; route.trialId = ""; }
    },
    {
      key: "stock", icon: "box", label: "สต็อกยา/ปุ๋ย",
      count: (S.stock || []).length,
      note: "ลบรายการสต็อกทั้งหมด แต่เก็บงานและประวัติขายไว้ โดยตัดการผูก stock id ออก",
      clear: () => {
        S.stock = [];
        (S.tasks || []).forEach(t => {
          t.stockId = null; t.stockLog = [];
          (t.costItems || []).forEach(ci => { ci.stockId = ""; });
        });
        (S.sales || []).forEach(s => (s.items || []).forEach(it => { it.stockId = ""; }));
      }
    },
    {
      key: "sales", icon: "dollar", label: "การขาย/ใบเสร็จ",
      count: (S.sales || []).length,
      note: "ลบประวัติการขาย ใบเสร็จ และข้อมูลลูกค้าจากการขายทั้งหมด",
      clear: () => { S.sales = []; }
    },
    {
      key: "equipment", icon: "truck", label: "อุปกรณ์",
      count: (S.equipment || []).length,
      note: "ลบรายการเครื่องจักร อุปกรณ์ และข้อมูลค่าเสื่อมทั้งหมด",
      clear: () => { S.equipment = []; }
    },
    {
      key: "water", icon: "droplet", label: "ระบบน้ำ",
      count: ((S.water && S.water.systems) || []).length + ((S.water && S.water.sources) || []).length + ((S.water && S.water.logs) || []).length + (S.valves || []).length,
      note: "ลบแหล่งน้ำ ระบบน้ำ บันทึกการให้น้ำ และวาล์วทั้งหมด",
      clear: () => { S.water = { sources: [], systems: [], logs: [] }; S.valves = []; }
    },
    {
      key: "workers", icon: "user", label: "ข้อมูลแรงงาน",
      count: Number((S.workers || {}).total) || Number((S.workers || {}).working) || 0,
      note: "ล้างตัวเลขแรงงานที่กำลังทำงาน พัก ลา และจำนวนรวม",
      clear: () => { S.workers = { working: 0, resting: 0, leave: 0, total: 0 }; }
    },
    {
      key: "custom", icon: "wrench", label: "การตั้งค่าที่ปรับเอง",
      count: customCount,
      note: "ล้างคำที่แก้เอง เมนูที่เพิ่มเอง หมวดต้นทุนที่เพิ่มเอง ลำดับหน้าแรก และสถานะทัวร์",
      clear: () => {
        S.texts = {}; S.customMenus = []; S.customCostCats = [];
        S.homeOrder = ["cal", "tasks", "profit", "activity"];
        S.role = "general"; S.tourDone = false;
      }
    }
  ];
}
function clearDataToolsHtml() {
  return clearDataOptions().map(o => `
    <div class="ed-row">
      <span class="mc-ico" style="width:auto">${ic(o.icon)}</span>
      <div class="grow">
        <div class="bold" style="font-size:.86rem">${esc(o.label)} <span class="badge badge-gray">${fmtNum(o.count)} รายการ</span></div>
        <div class="muted" style="font-size:.7rem;line-height:1.45">${esc(o.note)}</div>
      </div>
      <button class="btn btn-sm btn-danger-soft" onclick="App.clearDataSection('${o.key}')">${ic("trash")} ลบ</button>
    </div>`).join("");
}
App.clearDataSection = function (key) {
  const opt = clearDataOptions().find(o => o.key === key);
  if (!opt) return;
  App.confirm("ลบ" + opt.label + "?", opt.note + " — ถ้าล็อกอินอยู่ ระบบจะซิงก์การลบนี้ขึ้นคลาวด์ด้วย ต้องการดำเนินการต่อหรือไม่?", async () => {
    opt.clear();
    ensureDefaults(S);
    saveState(S);
    if (typeof Auth !== "undefined" && Auth.session) await Auth.saveNow();
    render();
    toast("ลบ" + opt.label + "แล้ว");
  });
};
/* ดูข้อมูลดิบรายหมวดเป็น JSON (แสดง 8,000 ตัวอักษรแรก — ก๊อปได้ทั้งก้อน) */
App._rawKey = "plots";
App.viewRawData = function (key) {
  if (key) App._rawKey = key;
  const opts = [["plots", "🌱 แปลง"], ["cycles", "🌿 รอบปลูก"], ["tasks", "📋 งาน/กิจกรรม"], ["trials", "🔎 แปลงทดลอง"], ["stock", "🧪 สต็อกยา/ปุ๋ย"], ["sales", "🧾 การขาย"], ["equipment", "🚜 อุปกรณ์"]];
  const json = JSON.stringify(S[App._rawKey] || [], null, 2);
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>ดูข้อมูลดิบ (JSON)</h3>
    <div class="modal-sub">ข้อมูลจริงที่เก็บอยู่ในเครื่องนี้ — ก๊อปไปเปิดดู/เก็บไว้ได้</div>
    <select class="cycf" style="width:100%" onchange="App.viewRawData(this.value)">
      ${opts.map(o => `<option value="${o[0]}" ${o[0] === App._rawKey ? "selected" : ""}>${o[1]} (${(S[o[0]] || []).length} รายการ)</option>`).join("")}
    </select>
    <pre class="raw-json" id="rawJson">${esc(json.length > 8000 ? json.slice(0, 8000) + "\n… (เหลืออีก " + fmtBytes(json.length - 8000) + " — กดก๊อปเพื่อดูทั้งก้อน)" : json)}</pre>
    <div class="modal-actions">
      <button class="btn btn-ghost" onclick="App.copyRawJson()">${ic("download")} ก๊อปทั้งหมด</button>
      <button class="btn btn-primary" onclick="App.closeModal()">ปิด</button>
    </div>`);
};
App.copyRawJson = function () {
  const txt = JSON.stringify(S[App._rawKey] || [], null, 2);
  (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(
    () => toast("ก๊อปข้อมูลแล้ว (" + fmtBytes(txt.length) + ")"),
    () => toast("ก๊อปไม่ได้ — เบราว์เซอร์ไม่อนุญาต")
  );
};
/* ตรวจขนาดข้อมูลก้อนล่าสุดบนคลาวด์ (D1) ของบัญชีนี้ */
App.checkCloudSize = async function () {
  if (typeof authCall === "undefined" || !Auth.session) { toast("ยังไม่ล็อกอิน — ยังไม่มีข้อมูลบนคลาวด์"); return; }
  toast("กำลังตรวจข้อมูลบนคลาวด์...");
  try {
    const r = await authCall("load", { token: Auth.session.token });
    if (!r || !r.ok) { toast("ตรวจไม่สำเร็จ: " + ((r && r.error) || "เชื่อมต่อไม่ได้")); return; }
    const dataStr = (r.data && r.data.data) ? String(r.data.data) : "";
    const ts = r.data && r.data.updated_at ? new Date(Number(r.data.updated_at) || Date.now()) : null;
    openModal(`
      <button class="modal-x" onclick="App.closeModal()">✕</button>
      <h3>ข้อมูลบนคลาวด์</h3>
      <div class="modal-sub">บัญชี ${esc(typeof maskEmailForDisplay === "function" ? maskEmailForDisplay(Auth.session.email) : Auth.session.email)}</div>
      <div class="card" style="margin-top:8px">
        <div class="row row-between"><span class="muted">ขนาดข้อมูลล่าสุด</span><span class="bold">${fmtBytes(dataStr.length)}</span></div>
        <div class="row row-between mt-8"><span class="muted">อัปเดตเมื่อ</span><span class="small bold">${ts ? ts.toLocaleString("th-TH") : "—"}</span></div>
        <div class="muted mt-8" style="font-size:.72rem">เก็บบน Cloudflare D1 (ฐานข้อมูล farmultimate-db) — ซิงก์อัตโนมัติทุกครั้งที่แก้ข้อมูลเมื่อล็อกอินอยู่</div>
      </div>`);
  } catch (e) { toast("เชื่อมต่อคลาวด์ไม่ได้ (ออฟไลน์?)"); }
};
App.clearAppCache = async function () {
  toast("กำลังล้างแคชเว็บ...");
  try {
    if (window.caches) {
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
    }
    if (navigator.serviceWorker) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.unregister()));
    }
  } catch (e) {}
  try { sessionStorage.removeItem(ROUTE_STORE); } catch (e) {}
  setTimeout(() => location.replace(location.pathname + "?r=" + Date.now()), 250);
};

/* ---------------- รูปภาพบนคลาวด์ (R2) ---------------- */
/* ย่อ + อัปโหลดรูปขึ้น R2 ผ่าน worker — สำเร็จคืน URL (ข้อมูลเก็บแค่ URL ไม่กิน localStorage)
   ล้มเหลว (ออฟไลน์/ยังไม่ล็อกอิน/R2 ยังไม่พร้อม) คืน null ให้ผู้เรียก fallback เก็บ base64 เดิม */
App.uploadPhotoR2 = async function (file, maxSide) {
  try {
    if (typeof Auth === "undefined" || !Auth.session || navigator.onLine === false) return null;
    const dataUrl = await downscaleImage(file, maxSide || 960, 0.8);
    const r = await authCall("photo_put", { token: Auth.session.token, data: dataUrl.split(",")[1], contentType: "image/jpeg" });
    if (!r || !r.ok || !r.data || !r.data.url) return null;
    return r.data.url;
  } catch (e) { return null; }
};

function syncTimestampLabel(value) {
  const ts=Number(value);
  if(!Number.isFinite(ts)||ts<Date.UTC(2000,0,1)||ts>Date.now()+300000)return 'ยังไม่มีข้อมูลเวลา';
  return new Date(ts).toLocaleString('th-TH',{timeZone:'Asia/Bangkok',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
}
function renderSettings() {
  const unlocked = adminUnlocked();
  let editorHtml = "";
  if (!unlocked) {
    if (!S.adminPass) {
      /* ยังไม่เคยตั้งรหัส — ตั้งครั้งแรก */
      editorHtml = `
      <div class="section-title">${ic("wrench")} โหมดแก้ไขเว็บ <span class="badge badge-blue">ผู้ดูแล</span></div>
      <div class="card">
        <div class="muted" style="font-size:.78rem;margin-bottom:10px">ตั้งรหัสผ่านครั้งแรก เพื่อเปิดสิทธิ์แก้ไขคำในเว็บ เลื่อนตำแหน่ง UI และเพิ่มเมนูเอง</div>
        <div class="field"><label>รหัสผ่านใหม่ *</label><input id="admP1" type="password" placeholder="อย่างน้อย 4 ตัวอักษร"></div>
        <div class="field"><label>ยืนยันรหัสผ่าน *</label><input id="admP2" type="password" placeholder="พิมพ์อีกครั้ง"></div>
        <button class="btn btn-primary btn-block" onclick="App.setAdminPass()">${ic("lock")} ตั้งรหัสผ่าน</button>
      </div>`;
    } else {
      /* มีรหัสแล้ว — ต้องปลดล็อก */
      editorHtml = `
      <div class="section-title">${ic("wrench")} โหมดแก้ไขเว็บ <span class="badge badge-blue">ผู้ดูแล</span></div>
      <div class="card">
        <div class="muted" style="font-size:.78rem;margin-bottom:10px">ใส่รหัสผ่านเพื่อปลดล็อกสิทธิ์แก้ไขเว็บ (คำในเว็บ / เรียงตำแหน่ง UI / เพิ่มเมนู)</div>
        <div class="field"><label>รหัสผ่าน</label><input id="admP1" type="password" placeholder="••••••"></div>
        <button class="btn btn-primary btn-block" onclick="App.unlockAdmin()">${ic("unlock")} ปลดล็อก</button>
      </div>`;
    }
  } else {
    /* ปลดล็อกแล้ว — แสดงเครื่องมือแก้ไข */
    editorHtml = adminToolsHtml();
  }
  return `
    ${moreBackHeader(T("settingsTitle"), "บัญชี สำรองข้อมูล เครื่องมือเสริม และล้างข้อมูล", "", "settingsTitle")}
    <details class="settings-group" name="settingsGroups" open>
      <summary class="settings-group-head">
        <b>${ic("gear")} บัญชีและข้อมูลระบบ</b>
        <span>สถานะบัญชี เวอร์ชัน และข้อมูลหลักของเว็บ</span>
      </summary>
    <div class="card">
      <div class="row">
        <div class="plot-emoji">${ic("leaf")}</div>
        <div class="grow">
          <div class="plot-name">${T("brandName")}</div>
          <div class="muted">${T("brandSub")} · ออกแบบเป็นเว็บคอมพิวเตอร์ ใช้งานง่ายทั้งจอใหญ่และจอเล็ก</div>
        </div>
      </div>
      <div class="divider"></div>
      <div class="row row-between"><span class="muted">ข้อมูล</span><span class="small bold">บนเครื่องและคลาวด์ที่ซิงก์แล้ว</span></div>
      <div class="row row-between mt-8"><span class="muted">เวอร์ชันแอป</span><span class="small bold">${APP_BUILD_VERSION}</span></div>
    </div>
    ${typeof Auth !== "undefined" ? Auth.cardHtml() : ""}
    </details>
    <details class="settings-group" name="settingsGroups">
      <summary class="settings-group-head">
        <b>${ic("save")} สำรองและพื้นที่เก็บข้อมูล</b>
        <span>นำเข้า ส่งออก และตรวจขนาดข้อมูลก่อนพื้นที่เต็ม</span>
      </summary>
    <div class="section-title">${ic("save")} สำรองและกู้คืนข้อมูล</div>
    <div class="card">
      <div class="muted" style="font-size:.76rem;margin-bottom:10px">ไฟล์สำรอง .json รวมงาน สต็อก แปลง และค่าใช้จ่ายจากข้อมูลบนเครื่องนี้</div>
      <button class="btn btn-primary btn-block" onclick="App.exportData()">${ic("download")} ดาวน์โหลดข้อมูล (.json)</button>
      <button class="btn btn-ghost btn-block mt-8" onclick="App.importData()">${ic("upload")} กู้คืนจากไฟล์ (แทนข้อมูลปัจจุบัน)</button>
      <button class="btn btn-ghost btn-block mt-8" onclick="App.importMerge()">${ic("box")} ผสานแปลง รอบปลูก และกิจกรรม (เพิ่มเข้าของเดิม)</button>
    </div>
    <div class="section-title">${ic("alert")} พื้นที่เก็บข้อมูล <span class="muted" style="font-size:.72rem;font-weight:600">ในเครื่อง + คลาวด์</span></div>
    <div class="card">
      ${(() => { const st = storageHealthInfo(); const bd = storageBreakdown(); const maxB = Math.max(...bd.map(r => r.bytes), 1); const photoN = S.stock.filter(s => s.photo).length; return `
      <div class="row row-between"><span class="muted">ใช้ไปในเครื่อง</span><span class="bold">${(st.used / 1048576).toFixed(2)} MB / ~5 MB (${st.pct}%)</span></div>
      <div class="storage-bar"><div class="storage-bar-fill ${st.pct >= 80 ? "warn" : ""}" style="width:${st.pct}%"></div></div>
      <div class="divider"></div>
      ${bd.map(r => `
      <div class="row row-between" style="padding:3px 0">
        <span class="muted" style="font-size:.78rem">${r.label}${r.count != null ? ` <b style="color:inherit">(${fmtNum(r.count)})</b>` : ""}</span>
        <span class="small bold" style="white-space:nowrap">${fmtBytes(r.bytes)}</span>
      </div>
      <div class="storage-bar" style="height:4px"><div class="storage-bar-fill" style="width:${Math.round(r.bytes / maxB * 100)}%"></div></div>`).join("")}
      <div class="muted mt-8">สินค้าที่มีรูป ${photoN} รายการ · รูปที่เป็นลิงก์ต้องเชื่อมต่ออินเทอร์เน็ตเพื่อเปิดดู</div>
      ${st.pct >= 80 ? `<div class="muted" style="color:var(--red);font-size:.76rem;margin-top:6px">${ic("alert")} พื้นที่ใกล้เต็ม — สำรองข้อมูลไว้ และลบสต็อก/งานเก่าที่ไม่ใช้</div>` : ""}
      ${storageSaveFailed ? `<div class="muted" style="color:var(--red);font-size:.76rem;margin-top:6px">${ic("alert")} บันทึกล่าสุดไม่สำเร็จ (พื้นที่เต็ม) — สำรองข้อมูลด่วน</div>` : ""}
      <div class="divider"></div>
      <details class="optional-fields"><summary>ข้อมูลขั้นสูง</summary>
        <button class="btn btn-sm btn-outline mt-8" onclick="App.viewRawData()">${ic("eye")} ดูข้อมูลดิบ (JSON)</button>
      </details>`; })()}
    </div>
    <div class="card mt-8">
      <div class="row row-between"><span class="muted">หน้าเว็บค้าง/ยังเป็นเวอร์ชันเก่า</span><span class="small bold">ไม่ลบข้อมูลฟาร์ม</span></div>
      <div class="muted mt-8">ดาวน์โหลดไฟล์หน้าเว็บใหม่ โดยเก็บข้อมูลฟาร์มเดิมไว้</div>
      <button class="btn btn-ghost btn-block mt-8" onclick="App.clearAppCache()">${ic("refresh")} ล้างแคชเว็บแล้วโหลดใหม่</button>
    </div>
    <div class="card mt-8">
      <div class="row row-between"><span class="muted">ข้อมูลในบัญชีบนคลาวด์</span><span class="small bold">${typeof Auth !== "undefined" && Auth.session ? esc(typeof maskEmailForDisplay === "function" ? maskEmailForDisplay(Auth.session.email) : Auth.session.email) : "ยังไม่ล็อกอิน"}</span></div>
      <div class="row row-between mt-8"><span class="muted">ซิงก์ล่าสุด</span><span class="small bold">${syncTimestampLabel(typeof cloudTs === 'function' ? cloudTs() : null)}</span></div>
      <button class="btn btn-ghost btn-block mt-8" onclick="App.checkCloudSize()">${ic("refresh")} ตรวจขนาดข้อมูลบนคลาวด์</button>
    </div>
    </details>
    <details class="settings-group" name="settingsGroups">
      <summary class="settings-group-head">
        <b>${ic("wrench")} เครื่องมือเสริม</b>
        <span>Lark หมวดต้นทุน และแหล่งข้อมูลภายนอก</span>
      </summary>
    ${adminUnlocked() ? `
    <div class="section-title">${ic("upload")} ซิงก์กับ Lark Base (ผู้ดูแลระบบ) <span class="badge badge-gray">ระดับแอดมิน</span></div>
    <div class="card">
      <div class="muted" style="font-size:.76rem;margin-bottom:10px">สำรอง/กู้คืนข้อมูลทั้งหมดไปยัง <b>Lark Base</b> ผ่าน Cloudflare Worker — App Secret เก็บไว้ฝั่ง Worker ไม่หลุดไปหน้าเว็บ</div>
      <button class="btn btn-primary btn-block" onclick="App.larkTest()">${ic("wifi")} ทดสอบการเชื่อมต่อ</button>
      <button class="btn btn-outline btn-block mt-8" onclick="App.larkPush()">${ic("upload")} อัปโหลดข้อมูลไป Lark Base</button>
      <button class="btn btn-ghost btn-block mt-8" onclick="App.larkPull()">${ic("download")} ดาวน์โหลดข้อมูลจาก Lark Base</button>
    </div>` : ""}
    <div class="section-title">${ic("dollar")} หมวดต้นทุน</div>
    <div class="card">
      <div class="muted" style="font-size:.76rem;margin-bottom:10px">หมวดที่ใช้ใน dropdown "หมวดหมู่" ของฟอร์มงานและกราฟต้นทุน — เพิ่มหมวดเองได้ตามธุรกิจของคุณ</div>
      ${allCostCats(S).map(c => `
      <div class="ed-row">
        <span class="cc-dot" style="background:${esc(c.color)}"></span>
        <span class="grow">${esc(c.label)}</span>
        ${c.custom ? `<button class="btn btn-sm btn-danger-soft" onclick="App.deleteCostCat('${c.key}')" title="ลบหมวดนี้">${ic("trash")}</button>` : ""}
      </div>`).join("")}
      <button class="btn btn-primary btn-block mt-8" onclick="App.modalCostCat()">${ic("plus")} เพิ่มหมวดต้นทุน</button>
    </div>
    <div class="section-title">${ic("droplet")} สภาพอากาศรายแปลง (Open-Meteo)</div>
    <div class="card">
      <div class="muted" style="font-size:.76rem;margin-bottom:10px">สภาพอากาศของแต่ละแปลงดึงจาก <b>Open-Meteo</b> (แบบจำลอง ECMWF IFS ของยุโรป — แบบจำลองที่แม่นที่สุดในโลก) ตามพิกัด GPS ที่ปักหมุด — <b>ฟรี ไม่ต้องใช้คีย์ ไม่ต้องสมัคร</b></div>
      <div class="muted" style="font-size:.72rem">🌍 แหล่งข้อมูล: open-meteo.com · อัปเดตข้อมูลทุก ~15 นาที · แสดงผลแคช 30 นาที (เลขนิ่ง ไม่กระโดดเมื่อรีเฟรช)</div>
    </div>
    </details>
    <details class="settings-group" name="settingsGroups">
      <summary class="settings-group-head">
        <b>${ic("pencil")} ปรับแต่งเว็บ</b>
        <span>แก้คำ เมนู หน้าแรก และเปิดทัวร์ใช้งานอีกครั้ง</span>
      </summary>
    ${editorHtml}
    <button class="btn btn-ghost btn-block" onclick="App.startTour()">${ic("compass")} แนะนำระบบ (Tour) อีกครั้ง</button>
    </details>
    <details class="settings-group danger" name="settingsGroups">
      <summary class="settings-group-head">
        <b>${ic("trash")} ล้างข้อมูล</b>
        <span>ลบเฉพาะหมวด หรือรีเซ็ตทุกอย่างเมื่อจำเป็น</span>
      </summary>
    <div class="section-title">${ic("trash")} ล้างข้อมูลบางส่วน</div>
    <div class="card">
      <div class="muted" style="font-size:.76rem;margin-bottom:8px">เลือกลบเฉพาะหมวดที่ไม่ต้องการแล้วได้ โดยไม่กระทบข้อมูลหมวดอื่นที่ไม่เกี่ยวข้อง</div>
      ${clearDataToolsHtml()}
    </div>
    <button class="btn btn-danger-soft btn-block mt-8" onclick="App.resetData()">${ic("refresh")} รีเซ็ตข้อมูลทั้งหมด</button>
    </details>
    <div class="muted mt-8" style="font-size:.7rem;text-align:center">สภาพอากาศรายแปลงจาก Open-Meteo · เซนเซอร์ระดับน้ำจริงทำงานแบบ read-only ผ่าน Pi 5 · เอาต์พุตยัง SAFE_OFF</div>`;
}
/* เครื่องมือแก้ไข (ใช้ทั้งในหน้าตั้งค่า และ modal จากปุ่ม ✏️ แก้ไขหัวเว็บ) */
function adminToolsHtml() {
  const order = homeOrder();
  const HOME_LABELS = { cal: "งานวันนี้ (ล็อกไว้ด้านบน)", tasks: "งานที่ต้องทำเร็วๆ นี้", profit: "กำไร/ขาดทุนรายแปลง", activity: "กิจกรรมล่าสุด" };
  return `
      <div class="row row-between section-title">
        <span>${ic("wrench")} โหมดแก้ไขเว็บ <span class="badge badge-green">ปลดล็อกแล้ว</span></span>
        <button class="btn btn-sm btn-ghost" onclick="App.lockAdmin()">${ic("lock")} ล็อก</button>
      </div>

      <div class="section-title">${ic("pencil")} แก้ไขคำในเว็บ</div>
      <div class="card">
        <div class="muted" style="font-size:.72rem;margin-bottom:8px">หรือกดปุ่ม ${ic("pencil")} เล็กๆ ข้างหัวข้อในทุกหน้า เพื่อแก้ไขตรงจุดนั้นได้เลย</div>
        ${EDITABLE_TEXTS.map(e => `
        <div class="field"><label>${esc(e.label)}</label><input id="ed_${e.key}" value="${esc(T(e.key))}"></div>`).join("")}
        <button class="btn btn-primary btn-block" onclick="App.saveTexts()">${ic("save")} บันทึกคำทั้งหมด</button>
      </div>

      <div class="section-title">เรียงลำดับหน้าแรก</div>
      <div class="card">
        <div class="muted" style="font-size:.72rem;margin-bottom:6px">งานวันนี้อยู่ด้านบนเสมอ เลื่อนขึ้น/ลงได้เฉพาะ section ถัดไป</div>
        ${order.map((k, i) => `
        <div class="ed-row">
          <span class="grow">${HOME_LABELS[k] || k}</span>
          <button class="btn btn-sm btn-ghost" onclick="App.homeMove(${i}, -1)" ${i === 0 || k === "cal" || order[i - 1] === "cal" ? "disabled" : ""}>↑</button>
          <button class="btn btn-sm btn-ghost" onclick="App.homeMove(${i}, 1)" ${i === order.length - 1 || k === "cal" ? "disabled" : ""}>↓</button>
        </div>`).join("")}
        <button class="btn btn-ghost btn-block mt-8" onclick="App.homeReset()">${ic("refresh")} คืนค่าเริ่มต้น</button>
      </div>

      <div class="section-title">${ic("plus")} เมนูที่เพิ่มเอง (หน้าเพิ่มเติม)</div>
      <div class="card">
        ${(S.customMenus || []).length === 0 ? `<div class="muted" style="font-size:.76rem;text-align:center;padding:6px">ยังไม่มีเมนูที่เพิ่มเอง</div>` : ""}
        ${(S.customMenus || []).map((m, i) => `
        <div class="ed-row">
          <span class="mc-ico" style="width:auto">${m.ico && ICONS[m.ico] ? ic(m.ico) : esc(m.ico || "")}</span>
          <div class="grow">
            <div class="bold" style="font-size:.85rem">${esc(m.name)}</div>
            <div class="muted" style="font-size:.68rem">${esc(m.desc || "")}</div>
          </div>
          <button class="btn btn-sm btn-ghost" onclick="App.modalMenu(${i})">${ic("pencil")}</button>
          <button class="btn btn-sm btn-danger-soft" onclick="App.deleteMenu(${i})">${ic("trash")}</button>
        </div>`).join("")}
        <button class="btn btn-primary btn-block mt-8" onclick="App.modalMenu(-1)">${ic("plus")} เพิ่มเมนู</button>
      </div>`;
}
/* เปิดเครื่องมือแก้ไขเป็น modal — ใช้ได้จากทุกหน้า (ปุ่ม ✏️ แก้ไขที่หัวเว็บ) */
App.openEditor = function () {
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    ${adminToolsHtml()}`);
};
App.setAdminPass = function () {
  const p1 = (document.getElementById("admP1").value || "").trim();
  const p2 = (document.getElementById("admP2").value || "").trim();
  if (p1.length < 4) { toast("รหัสผ่านต้องอย่างน้อย 4 ตัวอักษร"); return; }
  if (p1 !== p2) { toast("รหัสผ่านไม่ตรงกัน"); return; }
  S.adminPass = p1;
  saveState(S);
  sessionStorage.setItem(ADMIN_LS, "1");
  render();
  toast("ตั้งรหัสผ่านแล้ว");
};
App.unlockAdmin = function () {
  const p = (document.getElementById("admP1").value || "").trim();
  if (p === S.adminPass) {
    sessionStorage.setItem(ADMIN_LS, "1");
    render();
    toast("ปลดล็อกโหมดแก้ไขเว็บ");
  } else {
    toast("รหัสผ่านไม่ถูกต้อง");
  }
};
App.lockAdmin = function () {
  sessionStorage.removeItem(ADMIN_LS);
  render();
  toast("ล็อกแล้ว");
};
App.saveTexts = function () {
  const t = {};
  EDITABLE_TEXTS.forEach(e => {
    const el = document.getElementById("ed_" + e.key);
    const v = (el ? el.value : "").trim();
    if (v && v !== e.def) t[e.key] = v;
  });
  S.texts = t;
  saveState(S);
  render();
  toast("บันทึกคำแล้ว");
};
App.homeMove = function (i, dir) {
  const o = homeOrder();
  const j = i + dir;
  if (j < 0 || j >= o.length) return;
  const tmp = o[i]; o[i] = o[j]; o[j] = tmp;
  S.homeOrder = o;
  saveState(S);
  render();
};
App.homeReset = function () {
  S.homeOrder = ["cal", "tasks", "profit", "activity"];
  saveState(S);
  render();
  toast("คืนลำดับเริ่มต้นแล้ว");
};
App.modalMenu = function (i) {
  const m = i >= 0 ? S.customMenus[i] : null;
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${m ? "แก้ไขเมนู" : "เพิ่มเมนู"}</h3>
    <div class="modal-sub">เมนูจะแสดงในหน้าเพิ่มเติม — ใส่ชื่อ ไอคอน และปลายทาง (URL หรือชื่อหน้าในระบบ เช่น home / farm / plots / stock / planner)</div>
    <div class="field"><label>ชื่อเมนู *</label><input id="m_name" value="${m ? esc(m.name) : ""}" placeholder="เช่น ติดต่อเรา"></div>
    <div class="field"><label>ไอคอน (ชื่อไอคอน เช่น leaf, truck, gear)</label><input id="m_ico" value="${m ? esc(m.ico || "") : ""}" placeholder="เช่น leaf, truck, gear"></div>
    <div class="field"><label>คำอธิบาย</label><input id="m_desc" value="${m ? esc(m.desc || "") : ""}" placeholder="เช่น โทรหาเจ้าของฟาร์ม"></div>
    <div class="field"><label>ปลายทาง *</label><input id="m_target" value="${m ? esc(m.target || "") : ""}" placeholder="https://... หรือ home, plots, stock..."></div>
    <div class="modal-actions">
      <button class="btn btn-ghost" onclick="App.closeModal()">ยกเลิก</button>
      <button class="btn btn-primary" onclick="App.saveMenu(${i})">${m ? "บันทึก" : "เพิ่ม"}</button>
    </div>`);
};
App.saveMenu = function (i) {
  const name = (document.getElementById("m_name").value || "").trim();
  const target = (document.getElementById("m_target").value || "").trim();
  if (!name || !target) { toast("กรอกชื่อและปลายทางก่อน"); return; }
  const data = {
    name,
    ico: (document.getElementById("m_ico").value || "link").trim(),
    desc: (document.getElementById("m_desc").value || "").trim(),
    target
  };
  if (i >= 0) S.customMenus[i] = data; else S.customMenus.push(data);
  saveState(S);
  closeModal();
  render();
  toast("บันทึกเมนูแล้ว");
};
App.deleteMenu = function (i) {
  App.confirm("ลบเมนูนี้?", "", () => {
    S.customMenus.splice(i, 1);
    saveState(S);
    render();
    toast("ลบเมนูแล้ว");
  });
};
/* เปิดเมนูที่ผู้ดูแลเพิ่ม — ถ้าเป็น URL เปิดแท็บใหม่, ถ้าเป็นหน้าในระบบไปที่หน้านั้น */
App.goTarget = function (target) {
  if (!target) return;
  if (/^https?:\/\//i.test(target)) { window.open(target, "_blank"); return; }
  App.nav(target);
};

/* ---------------- หมวดต้นทุนที่เพิ่มเอง (หน้า ตั้งค่า) ---------------- */
let ccColor = "#16a34a";
const COST_COLOR_CHOICES = ["#16a34a", "#2563eb", "#0ea5e9", "#059669", "#f97316", "#f59e0b", "#8b5cf6", "#64748b", "#06b6d4", "#e11d48", "#7c3aed", "#334155"];
App.modalCostCat = function () {
  ccColor = "#16a34a";
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic("plus")} เพิ่มหมวดต้นทุน</h3>
    <div class="modal-sub">หมวดจะแสดงใน dropdown "หมวดหมู่" ของฟอร์มงาน และกราฟต้นทุนในหน้าวิเคราะห์</div>
    <div class="field"><label>ชื่อหมวด *</label><input id="cc_name" placeholder="เช่น ค่าขนส่งผลผลิต" maxlength="40"></div>
    <div class="field"><label>สี</label>
      <div class="cc-colors">
        ${COST_COLOR_CHOICES.map(c => `<button type="button" class="cc-swatch ${c === ccColor ? "sel" : ""}" data-c="${c}" style="background:${c}" onclick="App.costCatColor('${c}')" aria-label="เลือกสี ${c}"></button>`).join("")}
      </div>
    </div>
    <div class="modal-actions">
      <button class="btn btn-ghost" onclick="App.closeModal()">ยกเลิก</button>
      <button class="btn btn-primary" onclick="App.saveCostCat()">${ic("save")} เพิ่มหมวด</button>
    </div>`);
  const inp = document.getElementById("cc_name");
  if (inp) inp.focus();
};
App.costCatColor = function (c) {
  ccColor = c;
  document.querySelectorAll(".cc-swatch").forEach(el => el.classList.toggle("sel", el.dataset.c === c));
};
App.saveCostCat = function () {
  const name = (document.getElementById("cc_name").value || "").trim();
  if (!name) { toast("กรอกชื่อหมวดก่อน"); return; }
  if (allCostCats(S).some(c => c.label === name)) { toast("มีหมวดนี้อยู่แล้ว"); return; }
  S.customCostCats = S.customCostCats || [];
  S.customCostCats.push({ key: "cc" + Date.now().toString(36), label: name, color: ccColor });
  saveState(S);
  closeModal();
  render();
  toast("เพิ่มหมวดต้นทุนแล้ว");
};
App.deleteCostCat = function (key) {
  const cat = (S.customCostCats || []).find(c => c.key === key);
  if (!cat) return;
  App.confirm(`ลบหมวด "${cat.label}"?`, "งานที่ใช้หมวดนี้จะถูกเปลี่ยนเป็น 'ค่าใช้จ่ายอื่นๆ' ต้องการดำเนินการต่อหรือไม่?", () => {
    S.customCostCats = (S.customCostCats || []).filter(c => c.key !== key);
    /* ย้ายงานที่ผูกหมวดที่ลบไปเป็น "อื่นๆ" */
    S.tasks.forEach(t => {
      if (t.costCat === key) t.costCat = "other";
      (t.costItems || []).forEach(ci => { if (ci.category === key) ci.category = "other"; });
    });
    saveState(S);
    render();
    toast("ลบหมวดต้นทุนแล้ว");
  });
};

/* ---------------- Export / Import ข้อมูล ---------------- */
App.exportData = function () {
  const payload = {
    app: "farmultimate-solutions",
    type: "backup",
    version: S.version,
    exportedAt: new Date().toISOString(),
    data: JSON.parse(JSON.stringify(S)) // คัดลอกลึก — ข้อมูลทั้งหมด (แปลง/สต็อก/งาน/ค่าใช้จ่าย/รอบ/อุปกรณ์)
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "farmultimate-backup-" + todayISO() + ".json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  toast(`ดาวน์โหลดข้อมูลแล้ว (${S.plots.length} แปลง / ${S.stock.length} รายการสต็อก / ${S.tasks.length} งาน)`);
};
App.importData = function () {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".json,application/json";
  input.style.display = "none";
  document.body.appendChild(input);
  input.addEventListener("change", () => {
    const file = input.files && input.files[0];
    input.remove();
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      let obj;
      try {
        obj = JSON.parse(reader.result);
      } catch (e) {
        toast("ไฟล์ไม่ใช่ JSON ที่ถูกต้อง");
        return;
      }
      const payload = obj && obj.type === "backup" && obj.data ? obj.data : obj;
      if (!payload || !Array.isArray(payload.tasks) || !Array.isArray(payload.plots) || !Array.isArray(payload.stock)) {
        toast("ไฟล์นี้ไม่ใช่ข้อมูลสำรองของระบบ");
        return;
      }
      try { validateTrialImport(payload); } catch(error) { toast(error.message); return; }
      App.confirm("นำเข้าข้อมูล?", "ข้อมูลปัจจุบันจะถูกแทนที่ด้วยข้อมูลจากไฟล์นี้ทั้งหมด ต้องการดำเนินการต่อหรือไม่?", () => {
        payload.version = S.version; // ใช้เวอร์ชันระบบปัจจุบันเสมอ
        ensureTaskIds(payload);
        ensureDefaults(payload);
        saveState(payload);
        location.reload();
      });
    };
    reader.readAsText(file);
  });
  input.click();
};

/* ผสานข้อมูลจากไฟล์ .json (เช่นที่แปลงจาก Excel) — "เพิ่มเข้า" ข้อมูลเดิม ไม่ทับของที่มีอยู่
   - แปลง: ถ้ามีแปลงชื่อเดียวกันอยู่แล้ว -> ผูกงาน/รอบเข้าแปลงเดิม (ไม่สร้างซ้ำ)
   - รอบ/งาน: ข้ามรายการที่ id ซ้ำกับที่มีอยู่, เลขรอบ (round) คำนวณใหม่ให้อัตโนมัติ */
App.importMerge = function () {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".json,application/json";
  input.style.display = "none";
  document.body.appendChild(input);
  input.addEventListener("change", () => {
    const file = input.files && input.files[0];
    input.remove();
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      let obj;
      try { obj = JSON.parse(reader.result); } catch (e) { toast("ไฟล์ไม่ใช่ JSON ที่ถูกต้อง"); return; }
      const payload = obj && obj.type === "backup" && obj.data ? obj.data : obj;
      const nP = (payload.plots || []).length, nC = (payload.cycles || []).length, nT = (payload.tasks || []).length;
      if (!nP && !nC && !nT) { toast("ไฟล์นี้ไม่มีแปลง/รอบ/งานให้ผสาน"); return; }
      App.confirm("ผสานข้อมูล?",
        `จะเพิ่มเข้าข้อมูลเดิม (ไม่ลบของที่มี): ${nP} แปลง · ${nC} รอบปลูก · ${nT} งาน` +
        (obj.label ? `\n(${obj.label})` : "") + "\nต้องการดำเนินการต่อหรือไม่?", () => {
        /* แปลง: map ตามชื่อ (ตัดช่องว่าง) — มีอยู่แล้วใช้ของเดิม ไม่มีค่อยสร้างใหม่ */
        const norm = s => String(s || "").replace(/\s+/g, "").toLowerCase();
        const byName = {};
        S.plots.forEach(p => { byName[norm(p.name)] = p; });
        const idRemap = {};
        let addedPlots = 0;
        (payload.plots || []).forEach(np => {
          if (!np || !np.id) return;
          let ex = byName[norm(np.name)];
          if (!ex) {
            ex = Object.assign({}, np);
            if (S.plots.some(p => p.id === ex.id)) ex.id = uid();
            S.plots.push(ex); byName[norm(ex.name)] = ex; addedPlots++;
          }
          idRemap[np.id] = ex.id;
        });
        let addedCycles = 0;
        (payload.cycles || []).forEach(c => {
          if (!c || !c.id || S.cycles.some(x => x.id === c.id)) return;
          const nc = Object.assign({}, c, { plotId: idRemap[c.plotId] || c.plotId });
          /* เลขรอบ: ต่อท้ายรอบที่มีของแปลงนั้น (กันเลขซ้ำ) */
          const rounds = S.cycles.filter(x => x.plotId === nc.plotId).map(x => Number(x.round) || 0);
          nc.round = Math.max(0, ...rounds) + 1;
          S.cycles.push(nc); addedCycles++;
        });
        let addedTasks = 0;
        (payload.tasks || []).forEach(t => {
          if (!t || !t.id || S.tasks.some(x => x.id === t.id)) return;
          S.tasks.push(Object.assign({}, t, { plotId: idRemap[t.plotId] || t.plotId }));
          addedTasks++;
        });
        ensureTaskIds(S);
        saveState(S);
        toast(`ผสานแล้ว: +${addedPlots} แปลง · +${addedCycles} รอบ · +${addedTasks} งาน`);
        setTimeout(() => location.reload(), 800);
      });
    };
    reader.readAsText(file);
  });
  input.click();
};

App.resetData = function () {
  App.confirm("รีเซ็ตข้อมูลทั้งหมด?", "ข้อมูลที่บันทึกไว้ทั้งหมดจะถูกล้างให้ว่างเปล่า และถ้าล็อกอินอยู่จะซิงก์การลบนี้ขึ้นคลาวด์ด้วย ต้องการดำเนินการต่อหรือไม่?", async () => {
    const fresh = typeof blankState === "function" ? blankState() : seed();
    resetSTo(fresh);
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    saveState(S);
    if (typeof Auth !== "undefined" && Auth.session) await Auth.saveNow();
    location.reload();
  });
};

/* ---------------- More ---------------- */
function renderMore() {
  const moreList = html => `<div class="action-list more-list">${html}</div>`;
  const item = (ico, name, desc, action) => `
    <button class="action-item more-item" onclick="${action}">
      <span class="action-ico">${ico}</span>
      <span><b>${esc(name)}</b><small>${esc(desc)}</small></span>
      <span class="more-chevron">${ic("chevron")}</span>
    </button>`;
  const customMenus = (S.customMenus || []).map(m =>
    item(m.ico && ICONS[m.ico] ? ic(m.ico) : esc(m.ico || ""), m.name || "เมนู", m.desc || "เมนูที่ผู้ดูแลเพิ่มไว้", `App.goTarget('${esc(m.target || "")}')`)
  ).join("");
  return `
    <div class="section-title" data-tkey="moreTitle">${T("moreTitle")}</div>
    <section class="more-section">
      <div class="more-section-head">
        <div><b>เครื่องมือฟาร์ม</b><span>ข้อมูลเสริมที่ไม่ได้อยู่ในแถบล่าง</span></div>
      </div>
      ${moreList(`
      ${item(ic("truck"), "อุปกรณ์", "ค่าเสื่อม ซ่อมบำรุง และมูลค่าเครื่องจักร", "App.nav('equipment')")}
      ${item(ic("dollar"), "ราคาตลาด", "ราคาผักผลไม้รายวันและกราฟย้อนหลัง", "App.nav('prices')")}
      ${item(ic("droplet"), "สภาพอากาศ", "เทียบพยากรณ์และแผนที่จากแปลง", "App.openWeather('', 'more')")}
      ${item(ic("droplet"), "ระบบน้ำ", "วาล์ว ตารางให้น้ำ และอุปกรณ์ IoT", "App.nav('iot')")}`)}
    </section>
    <section class="more-section">
      <div class="more-section-head">
        <div><b>ระบบและข้อมูล</b><span>ตั้งค่า สำรองข้อมูล และทัวร์ใช้งาน</span></div>
      </div>
      ${moreList(`
      ${item(ic("user"), "ทีมบันทึกข้อมูล", "เชิญผู้บันทึกและตรวจรับข้อมูล", "Team.open()")}
      ${item(ic("gear"), "ตั้งค่า", "บัญชี สำรองข้อมูล เครื่องมือเสริม และล้างข้อมูล", "App.nav('settings')")}
      ${item(ic("info"), "คู่มือใช้งาน", "เริ่มต้นใช้งาน จดกิจกรรม คุมสต็อก และทำงานเป็นทีม", "window.location.assign('/guide.html')")}
      ${item(ic("compass"), "แนะนำระบบ", "เปิดทัวร์ใช้งานเร็วอีกครั้ง", "App.startTour()")}`)}
    </section>
    ${customMenus ? `
    <section class="more-section">
      <div class="more-section-head">
        <div><b>เมนูที่เพิ่มเอง</b><span>ลิงก์หรือหน้าที่ผู้ดูแลเพิ่มไว้</span></div>
      </div>
      ${moreList(customMenus)}
    </section>` : ""}`;
}

/* ---------------- Modals ---------------- */
/* ล็อกการเลื่อนพื้นหลังตอนเปิด modal — กัน iOS/มือถือเลื่อนหน้าหลัง modal ตาม */
function lockBodyScroll() {
  const y = window.scrollY || document.documentElement.scrollTop || 0;
  document.body.dataset.scrollLockY = String(y);
  document.documentElement.classList.add("modal-open");
  document.documentElement.style.overflow = "hidden";
  document.body.style.overflow = "hidden";
  document.body.style.position = "fixed";
  document.body.style.top = `-${y}px`;
  document.body.style.left = "0";
  document.body.style.right = "0";
  document.body.style.width = "100%";
}
function unlockBodyScroll() {
  const y = Number(document.body.dataset.scrollLockY || 0);
  delete document.body.dataset.scrollLockY;
  document.documentElement.classList.remove("modal-open");
  document.documentElement.style.overflow = "";
  document.body.style.overflow = "";
  document.body.style.position = "";
  document.body.style.top = "";
  document.body.style.left = "";
  document.body.style.right = "";
  document.body.style.width = "";
  if (y) window.scrollTo(0, y);
}
function modalFieldLabel(el) {
  const field = el.closest(".field");
  const raw = field && field.querySelector("label") ? field.querySelector("label").textContent : "";
  return String(raw || el.getAttribute("aria-label") || el.placeholder || "ช่องนี้").replace(/\s*\*\s*/g, "").trim();
}
function modalValidationMessage(el) {
  const label = modalFieldLabel(el);
  const v = el.validity || {};
  if (v.valueMissing) return `${el.tagName === "SELECT" || el.type === "date" ? "กรุณาเลือก" : "กรุณากรอก"}${label}`;
  if (v.typeMismatch) return `รูปแบบ${label}ไม่ถูกต้อง`;
  if (v.rangeUnderflow) return `${label}ต้องไม่ต่ำกว่า ${el.getAttribute("min")}`;
  if (v.rangeOverflow) return `${label}ต้องไม่เกิน ${el.getAttribute("max")}`;
  if (v.stepMismatch || v.badInput) return `กรุณากรอก${label}ให้ถูกต้อง`;
  return el.validationMessage || `กรุณาตรวจสอบ${label}`;
}
function setModalFieldError(el, message) {
  const field = el.closest(".field") || el.parentElement;
  if (!field) return;
  field.classList.add("field-invalid");
  el.setAttribute("aria-invalid", "true");
  let err = field.querySelector(".field-error");
  if (!err) {
    err = document.createElement("div");
    err.className = "field-error";
    field.appendChild(err);
  }
  if (!err.id) err.id = (el.id || ("field_" + uid())) + "_error";
  err.textContent = message;
  const describedBy = (el.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
  if (!describedBy.includes(err.id)) el.setAttribute("aria-describedby", describedBy.concat(err.id).join(" "));
}
function clearModalFieldError(el) {
  const field = el.closest(".field") || el.parentElement;
  if (!field) return;
  if (!el.validity || !el.validity.valid) return;
  field.classList.remove("field-invalid");
  el.removeAttribute("aria-invalid");
  const err = field.querySelector(".field-error");
  if (err) err.remove();
}
function focusModalInvalidField(form) {
  const first = form.querySelector("input:invalid, select:invalid, textarea:invalid");
  if (!first) return;
  for (let parent=first.parentElement; parent && parent!==form; parent=parent.parentElement) {
    if(parent.tagName==='DETAILS')parent.open=true;
  }
  setModalFieldError(first, modalValidationMessage(first));
  const target = first.closest(".field") || first;
  target.scrollIntoView({ behavior:(typeof AppAppearance !== 'undefined' ? AppAppearance.scrollBehavior() : 'auto'), block: "center", inline: "nearest" });
  setTimeout(() => {
    try { first.focus({ preventScroll: true }); } catch (e) { first.focus(); }
  }, 220);
}
function installModalValidation(form) {
  form.addEventListener("invalid", e => {
    e.preventDefault();
    setModalFieldError(e.target, modalValidationMessage(e.target));
    clearTimeout(form._modalInvalidTimer);
    form._modalInvalidTimer = setTimeout(() => focusModalInvalidField(form), 0);
  }, true);
  form.addEventListener("input", e => clearModalFieldError(e.target), true);
  form.addEventListener("change", e => clearModalFieldError(e.target), true);
}
function modalShouldLockBackdrop(modalEl) {
  if (!modalEl) return false;
  return !!modalEl.querySelector([
    ".modal-lock-backdrop",
    "form",
    "input",
    "select",
    "textarea",
    "[contenteditable='true']",
    ".water-zone-editor-list",
    ".stock-import-preview",
    ".lark-photo-conflict"
  ].join(","));
}
function labelFormFields(root) {
  root.querySelectorAll('.field').forEach(field => {
    const label = field.querySelector('label');
    const input = field.querySelector('input:not([type="hidden"]), select, textarea');
    if (!label || !input || label.contains(input)) return;
    if (!input.id) input.id = 'field_' + uid();
    label.htmlFor = input.id;
  });
}
function openModal(html) {
  /* ปิดแผงแจ้งเตือนเมื่อเปิด modal (กดแถวงานในแผง → ดูรายละเอียด) */
  const np = document.getElementById("notifPanel");
  if (np) np.hidden = true;
  const root = document.getElementById("modalRoot");
  if (!root.firstElementChild) App._modalReturnFocus = document.activeElement;
  root.innerHTML = `<div class="modal-backdrop"><div class="modal"><div class="modal-scroll">${html}</div></div></div>`;
  const modalEl = root.querySelector(".modal");
  const actionBars = modalEl ? Array.from(modalEl.querySelectorAll(".modal-actions")) : [];
  const actions = actionBars[actionBars.length - 1];
  if (modalEl && actions) {
    const form = actions.closest("form");
    if (form) {
      if (!form.id) form.id = "modalForm_" + uid();
      actions.querySelectorAll('button[type="submit"], input[type="submit"]').forEach(btn => {
        if (!btn.getAttribute("form")) btn.setAttribute("form", form.id);
      });
    }
    modalEl.classList.add("modal-has-actions");
    modalEl.appendChild(actions);
  }
  if (modalEl) {
    modalEl.addEventListener('input', () => { modalEl.dataset.dirty = 'true'; });
    modalEl.addEventListener('change', () => { modalEl.dataset.dirty = 'true'; });
    // Pickers and add/remove buttons can change fields without firing input events.
    modalEl.addEventListener('click', () => {
      const fields = () => JSON.stringify([...modalEl.querySelectorAll('input, select, textarea')].map(el => [el.id, el.name, el.value, el.checked]));
      const before = fields();
      queueMicrotask(() => { if (modalEl.isConnected && before !== fields()) modalEl.dataset.dirty = 'true'; });
    }, true);
    modalEl.setAttribute("role", "dialog");
    modalEl.setAttribute("aria-modal", "true");
    const heading = modalEl.querySelector("h3");
    if (heading) { heading.id = "activeModalTitle"; modalEl.setAttribute("aria-labelledby", heading.id); }
    labelFormFields(modalEl);
    modalEl.querySelectorAll('input[type="date"]').forEach(input=>{
      const dateText=document.createElement('small');dateText.className='muted date-local-label';
      input.after(dateText);
      const update=()=>{dateText.textContent=trialValidDate(input.value) ? dateLabel(input.value) : '';};
      input.addEventListener('input',update);input.addEventListener('change',update);update();
    });
    modalEl.addEventListener("keydown", event => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); App.closeModal(); return; }
      if (event.key !== "Tab") return;
      const controls = [...modalEl.querySelectorAll('button, input, select, textarea, a[href], [tabindex="0"]')].filter(el => !el.disabled && el.getClientRects().length);
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    modalEl.querySelectorAll(".modal-x").forEach(btn => {
      if (!btn.getAttribute("aria-label")) btn.setAttribute("aria-label", "ปิดหน้าต่าง");
      if (!btn.getAttribute("title")) btn.setAttribute("title", "ปิดหน้าต่าง");
    });
    modalEl.querySelectorAll("form").forEach(installModalValidation);
    if (modalShouldLockBackdrop(modalEl)) modalEl.classList.add("modal-backdrop-locked");
  }
  const bd = root.querySelector(".modal-backdrop");
  bd.addEventListener("click", e => {
    if (e.target !== bd) return;
    const modal = root.querySelector(".modal");
    if (modal && modal.classList.contains("modal-backdrop-locked")) {
      return;
    }
    App.closeModal();
  });
  lockBodyScroll();
  /* ซ่อนปุ่มลัด (FAB) ระหว่างเปิด modal — กันกด/เลื่อนตรงมุมขวาล่างไปโดนพื้นหลัง */
  const fd = document.getElementById("fabDock");
  if (fd) fd.style.visibility = "hidden";
  const firstControl = modalEl && modalEl.querySelector(".modal-x, input, button");
  if (firstControl) firstControl.focus({ preventScroll: true });
}
function closeModal() {
  document.getElementById("modalRoot").innerHTML = "";
  /* ล้างแผนที่ปักหมุด (Leaflet) ตอนปิด modal — กันค้าง/รั่ว */
  if (pickMap) { pickMap.remove(); pickMap = null; pickMarker = null; }
  unlockBodyScroll();
  const fd = document.getElementById("fabDock");
  if (fd) fd.style.visibility = "";
  if (App._modalReturnFocus && App._modalReturnFocus.isConnected) App._modalReturnFocus.focus({ preventScroll: true });
  if (typeof Auth !== "undefined") {
    Auth.formEditing = false;
    if (Auth.syncState === "incoming") setTimeout(() => Auth.saveNow(), 0);
  }
}
function confirmModal(title, text, onOk) {
  openModal(`
    <h3>${esc(title)}</h3>
    <div class="modal-sub">${esc(text || "")}</div>
    <div class="modal-actions">
      <button class="btn btn-ghost" onclick="App.closeModal()">ยกเลิก</button>
      <button class="btn btn-primary" id="confirmOk">ยืนยัน</button>
    </div>`);
  document.getElementById("confirmOk").addEventListener("click", () => { closeModal(); onOk(); });
}
/* ป๊อปอัปเลือกได้หลายปุ่ม — ใช้ตอนถาม "ใช้ของจากสต็อกแล้วหรือยัง?" */
function confirmChoice(title, text, buttons, onPick) {
  /* buttons: [{ label, cls, value }] */
  openModal(`
    <h3>${esc(title)}</h3>
    <div class="modal-sub">${esc(text || "")}</div>
    <div class="modal-actions">
      ${buttons.map(b => `<button class="btn ${b.cls || "btn-ghost"}" data-cv="${esc(b.value)}">${b.label}</button>`).join("")}
    </div>`);
  document.querySelectorAll("[data-cv]").forEach(btn => {
    btn.addEventListener("click", () => {
      const v = btn.getAttribute("data-cv");
      closeModal();
      onPick(v);
    });
  });
}
function modalHasUnsavedChanges() {
  return document.querySelector('#modalRoot .modal')?.dataset?.dirty === 'true';
}
App.closeModal = function () {
  if (!modalHasUnsavedChanges()) { closeModal(); return; }
  const modal = document.querySelector('#modalRoot .modal');
  if (modal.querySelector('.modal-discard')) return;
  App._draftReturnFocus = document.activeElement;
  [...modal.children].forEach(el => { el.inert = true; });
  const prompt = document.createElement('div');
  prompt.className = 'modal-discard';
  prompt.setAttribute('role', 'alertdialog');
  prompt.setAttribute('aria-modal', 'true');
  prompt.setAttribute('aria-labelledby', 'discardTitle');
  prompt.setAttribute('aria-describedby', 'discardDescription');
  prompt.innerHTML = '<div><h3 id="discardTitle">ยังไม่ได้บันทึกการเปลี่ยนแปลง</h3><p id="discardDescription">กลับไปกรอกต่อ หรือทิ้งข้อมูลที่ยังไม่ได้บันทึก?</p><div class="discard-actions"><button type="button" class="btn btn-primary" onclick="App.keepEditing()">กลับไปกรอกต่อ</button><button type="button" class="btn btn-danger-soft" onclick="App.discardModal()">ทิ้งการเปลี่ยนแปลง</button></div></div>';
  prompt.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Escape') { event.preventDefault(); App.keepEditing(); }
    if (event.key === 'Tab') {
      const buttons = [...prompt.querySelectorAll('button')];
      event.preventDefault();
      buttons[document.activeElement === buttons[0] ? 1 : 0].focus();
    }
  });
  modal.appendChild(prompt);
  prompt.querySelector('button').focus();
};
App.keepEditing = function () {
  const modal = document.querySelector('#modalRoot .modal');
  if (!modal) return;
  modal.querySelector('.modal-discard')?.remove();
  [...modal.children].forEach(el => { el.inert = false; });
  if (App._draftReturnFocus?.isConnected) App._draftReturnFocus.focus();
};
App.discardModal = closeModal;
window.addEventListener('beforeunload', event => {
  if (modalHasUnsavedChanges()) { event.preventDefault(); event.returnValue = ''; }
});
App.confirm = confirmModal;
App.confirmChoice = confirmChoice;

/* ---- plot form ---- */
App.modalPlot = function (id) {
  const p = id ? plotById(S, id) : null;
  const lat = p?.lat ?? '';
  const lng = p?.lng ?? '';
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${p ? "อัปเกรด / แก้ไขแปลง" : "เพิ่มแปลงใหม่"}</h3>
    <div class="modal-sub">${p ? "ปรับปรุงข้อมูลแปลงและตำแหน่งสำหรับดูสภาพอากาศ" : "เริ่มจากชื่อและขนาดแปลงก่อน แล้วค่อยเพิ่มตำแหน่งได้เมื่อพร้อม"}</div>
    <form onsubmit="return App.submitPlot(event, '${id || ""}')">
      <div class="field"><label>ชื่อแปลง *</label><input id="f_name" value="${p ? esc(p.name) : ""}" placeholder="เช่น แปลง A" required></div>
      <div class="field"><label>ขนาดพื้นที่ (ไร่) *</label><input id="f_size" type="number" min="0.0001" step="any" value="${p ? p.sizeRai : ""}" placeholder="เช่น 0.25" required></div>
      <div class="field">
        <label>สถานะ</label>
        <select id="f_status">
          <option value="active" ${p && p.status !== "active" ? "" : "selected"}>Active (ใช้งาน)</option>
          <option value="inactive" ${p && p.status !== "active" ? "selected" : ""}>ว่าง / ไม่ใช้งาน</option>
        </select>
      </div>
      <details class="plot-location-details" id="plotLocationDetails" ${p && lat !== '' && lng !== '' ? "open" : ""}>
        <summary>${ic("pin")} เพิ่มตำแหน่งเพื่อดูสภาพอากาศ <small>ไม่บังคับ</small></summary>
        <div class="field">
          <label>พิกัด GPS (ปักหมุด)</label>
          <div class="row" style="gap:8px">
            <input id="f_lat" type="text" inputmode="decimal" value="${lat}" style="flex:1" placeholder="ละติจูด">
            <input id="f_lng" type="text" inputmode="decimal" value="${lng}" style="flex:1" placeholder="ลองจิจูด">
          </div>
          <div class="hint">ตำแหน่งนี้ใช้ดึงสภาพอากาศรายแปลง ควรปักหมุดให้ใกล้แปลงที่สุด</div>
          <button type="button" class="btn btn-sm btn-ghost mt-8" onclick="App.useGps()">${ic("pin")} ใช้ตำแหน่งจริงของฉัน</button>
        </div>
        <div class="pick-hint">${ic("pin")} หรือ<b>แตะ/ลากหมุดบนแผนที่</b>เพื่อปักหมุดตำแหน่งแปลง</div>
        <div class="plot-pick-map" id="pickMap"></div>
        <div class="gps-box" id="gpsPreview"></div>
      </details>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="App.closeModal()">ยกเลิก</button>
        <button type="submit" class="btn btn-primary">${p ? "บันทึกการแก้ไข" : "สร้างแปลง"}</button>
      </div>
    </form>`);
  const update = () => {
    const la = parseFloat(document.getElementById("f_lat").value);
    const ln = parseFloat(document.getElementById("f_lng").value);
    if (!Number.isFinite(la) || !Number.isFinite(ln)) {
      document.getElementById('gpsPreview').textContent = 'ยังไม่ระบุตำแหน่ง · บันทึกแปลงโดยไม่ใส่ GPS ได้';
      if (pickMap && pickMarker) { pickMap.removeLayer(pickMarker); pickMarker = null; }
      return;
    }
    document.getElementById("gpsPreview").innerHTML =
      `<div class="gps-coords">${ic("pin")} ${la.toFixed(6)}, ${ln.toFixed(6)}</div>
       <a class="btn btn-sm btn-outline mt-8" href="${mapLink(la, ln)}" target="_blank" rel="noopener">${ic("map")} เปิดแผนที่ Google Maps</a>`;
  };
  ["f_lat", "f_lng"].forEach(n => {
    const el = document.getElementById(n);
    el.addEventListener("input", update);
  });
  update();
  const locationDetails = document.getElementById("plotLocationDetails");
  locationDetails?.addEventListener("toggle", () => {
    if (locationDetails.open) setTimeout(initPickMap, 0);
  });
  if (locationDetails?.open) initPickMap();
};
/* ---- แผนที่ปักหมุด (Leaflet + OpenStreetMap — ฟรี ไม่ต้องใช้คีย์) ---- */
let pickMap = null, pickMarker = null;
/* สร้าง/ย้ายแผนที่ไปยังพิกัดปัจจุบันในฟอร์ม */
function initPickMap() {
  const el = document.getElementById("pickMap");
  if (!el || typeof L === "undefined") return;
  const lat = parseFloat(document.getElementById("f_lat").value);
  const lng = parseFloat(document.getElementById("f_lng").value);
  const located = Number.isFinite(lat) && Number.isFinite(lng);
  const la = located ? lat : 14.9823;
  const ln = located ? lng : 100.4582;
  // A modal creates a new map element each time. Tear down the old map instance
  // before mounting on the new element so reopening the optional location panel works.
  if (pickMap && pickMap.getContainer?.() !== el) {
    pickMap.remove();
    pickMap = null;
    pickMarker = null;
  }
  if (!pickMap) {
    pickMap = L.map(el, { scrollWheelZoom: false }).setView([la, ln], 16);
    /* โหมดมืด = ใช้ tile สีเข้ม (CARTO) — กันแผนที่ขาวโพลนตอนกลางคืน */
    const darkMap = document.documentElement.getAttribute("data-theme") === "dark";
    if (darkMap) {
      L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", { maxZoom: 19, attribution: "© OpenStreetMap © CARTO" }).addTo(pickMap);
    } else {
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(pickMap);
    }
    pickMap.on("click", e => { setPickCoords(e.latlng.lat, e.latlng.lng); });
  } else {
    pickMap.setView([la, ln], 16);
  }
  if (pickMarker) { pickMap.removeLayer(pickMarker); pickMarker = null; }
  if (located) setPickCoords(lat, lng, false);
  /* รอ modal แสดงเสร็จก่อนวัดขนาด (กันแผนที่เบี้ยว/จอว่าง) */
  setTimeout(() => { if (pickMap) pickMap.invalidateSize(); }, 350);
}
/* เขียนพิกัดจากหมุดลงช่องกรอก + อัปเดตพรีวิว */
function setPickCoords(lat, lng, changed = true) {
  if (pickMap && !pickMarker) {
    pickMarker = L.marker([lat, lng], { draggable: true }).addTo(pickMap);
    pickMarker.on('dragend', () => { const p = pickMarker.getLatLng(); setPickCoords(p.lat,p.lng); });
  } else if (pickMarker) pickMarker.setLatLng([lat,lng]);
  const fl = document.getElementById("f_lat");
  const fn = document.getElementById("f_lng");
  if (fl) fl.value = Number(lat).toFixed(6);
  if (fn) fn.value = Number(lng).toFixed(6);
  if (changed && fl) fl.dispatchEvent(new Event('input', {bubbles:true}));
}
App.useGps = function () {
  if (!navigator.geolocation) { toast("เบราว์เซอร์นี้ไม่รองรับ GPS"); return; }
  toast("กำลังระบุตำแหน่ง...");
  navigator.geolocation.getCurrentPosition(
    pos => {
      setPickCoords(pos.coords.latitude, pos.coords.longitude);
      const locationDetails = document.getElementById("plotLocationDetails");
      if (locationDetails) locationDetails.open = true;
      setTimeout(initPickMap, 0);
      if (pickMap) pickMap.setView([pos.coords.latitude, pos.coords.longitude], 16);
      toast("ปักหมุดตำแหน่งปัจจุบันแล้ว");
    },
    () => toast("ไม่สามารถระบุตำแหน่งได้ (อนุญาตการเข้าถึงตำแหน่งก่อน)"),
    { timeout: 8000 }
  );
};
App.submitPlot = function (e, id) {
  e.preventDefault();
  const name = document.getElementById("f_name").value.trim();
  /* พืชที่ปลูกย้ายไปอยู่ที่รอบการปลูกแล้ว — แปลงไม่เก็บพืชอีกต่อไป (แก้ไข: คงค่าเดิมไว้ไม่ให้ข้อมูลเก่าหาย) */
  const crop = id ? (plotById(S, id).crop || "") : "";
  const size = parseFloat(document.getElementById("f_size").value);
  const status = document.getElementById("f_status").value;
  const rawLat = document.getElementById('f_lat').value.trim();
  const rawLng = document.getElementById('f_lng').value.trim();
  const lat = rawLat === '' ? null : Number(rawLat);
  const lng = rawLng === '' ? null : Number(rawLng);
  if (!name || !Number.isFinite(size) || size <= 0) return false;
  if ((lat === null) !== (lng === null) || (lat !== null && (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat)>90 || Math.abs(lng)>180))) {
    setModalFieldError(document.getElementById('f_lat'), 'ระบุพิกัดให้ครบและถูกต้อง หรือเว้นว่างทั้งสองช่อง'); return false;
  }
  if (id) {
    const p = plotById(S, id);
    Object.assign(p, { name, crop, sizeRai: size, status, lat, lng });
    toast("อัปเกรดแปลงเรียบร้อย");
  } else {
    S.plots.push({ id: uid(), name, crop, sizeRai: size, status, lat, lng });
    toast("สร้างแปลงใหม่แล้ว");
  }
  saveState(S);
  closeModal();
  render();
  return false;
};

let plotWaterZoneDraft = [];
let plotWaterZonePlotId = "";
function waterZoneDraftHtml() {
  const totalArea = plotWaterZoneDraft.reduce((sum, z) => sum + (Number(z.areaRai) || 0), 0);
  const totalMinutes = plotWaterZoneDraft.reduce((sum, z) => sum + (Number(z.defaultMinutes) || 0), 0);
  return `
    <div class="water-zone-summary">
      <span>${fmtNum(plotWaterZoneDraft.length)} โซน</span>
      <span>${fmtNum(totalArea)} ไร่</span>
      <span>${fmtNum(totalMinutes)} นาที/รอบ</span>
    </div>
    <div class="water-zone-editor-list">
      ${plotWaterZoneDraft.length ? plotWaterZoneDraft.map((z, i) => `
        <div class="water-zone-editor-row" data-wz="${i}">
          <div class="water-zone-editor-head">
            <b>โซน ${i + 1}</b>
            <button type="button" class="btn btn-sm btn-danger-soft" onclick="App.waterZoneRemove(${i})">${ic("trash")} ลบ</button>
          </div>
          <div class="form-row-2">
            <div class="field"><label>ชื่อโซน *</label><input value="${esc(z.name || "")}" placeholder="เช่น หน้าแปลง / กลางแปลง" oninput="App.waterZoneSet(${i}, 'name', this.value)"></div>
            <div class="field"><label>พื้นที่โซน (ไร่)</label><input type="number" min="0" step="0.01" inputmode="decimal" value="${z.areaRai || ""}" placeholder="เช่น 2" oninput="App.waterZoneSet(${i}, 'areaRai', this.value)"></div>
          </div>
          <div class="form-row-2">
            <div class="field"><label>นาทีมาตรฐาน</label><input type="number" min="0" step="1" inputmode="numeric" value="${z.defaultMinutes || ""}" placeholder="เช่น 30" oninput="App.waterZoneSet(${i}, 'defaultMinutes', this.value)"></div>
            <div class="field"><label>วิธีรดน้ำ</label><select onchange="App.waterZoneSet(${i}, 'method', this.value)">
              ${WATER_METHODS.map(m => `<option value="${esc(m)}" ${z.method === m ? "selected" : ""}>${esc(m)}</option>`).join("")}
            </select></div>
          </div>
          <div class="field"><label>หมายเหตุ</label><input value="${esc(z.note || "")}" placeholder="เช่น ปั๊มเปิดได้ทีละ 2 ไร่ / วาล์วกลางแปลง" oninput="App.waterZoneSet(${i}, 'note', this.value)"></div>
        </div>`).join("") : `<div class="water-zone-empty">กดเพิ่มโซน เช่น หน้าแปลง กลางแปลง ท้ายแปลง แล้วกำหนดนาทีที่ใช้ประจำ</div>`}
    </div>`;
}
App.modalPlotWaterZones = function (plotId) {
  const p = plotById(S, plotId);
  if (!p) return;
  plotWaterZonePlotId = plotId;
  plotWaterZoneDraft = plotWaterZones(p).map(z => ({ ...z }));
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>โซนน้ำของ ${esc(p.name)}</h3>
    <div class="modal-sub">ตั้งโซนที่ต้องรดประจำไว้ครั้งเดียว แล้วใช้ปุ่มลัดตอนบันทึกกิจกรรมรดน้ำ</div>
    <div id="waterZoneDraftMount">${waterZoneDraftHtml()}</div>
    <button type="button" class="btn btn-sm btn-ghost btn-block mt-8" onclick="App.waterZoneAdd()">${ic("plus")} เพิ่มโซน</button>
    <div class="modal-actions">
      <button type="button" class="btn btn-ghost" onclick="App.closeModal()">ยกเลิก</button>
      <button type="button" class="btn btn-primary" onclick="App.savePlotWaterZones()">บันทึกโซนน้ำ</button>
    </div>`);
};
App.waterZoneSet = function (i, key, value) {
  if (!plotWaterZoneDraft[i]) return;
  plotWaterZoneDraft[i][key] = ["areaRai", "defaultMinutes"].includes(key) ? (Number(value) || 0) : String(value || "");
  const mount = document.getElementById("waterZoneDraftMount");
  const summary = mount ? mount.querySelector(".water-zone-summary") : null;
  if (summary) {
    const totalArea = plotWaterZoneDraft.reduce((sum, z) => sum + (Number(z.areaRai) || 0), 0);
    const totalMinutes = plotWaterZoneDraft.reduce((sum, z) => sum + (Number(z.defaultMinutes) || 0), 0);
    summary.innerHTML = `<span>${fmtNum(plotWaterZoneDraft.length)} โซน</span><span>${fmtNum(totalArea)} ไร่</span><span>${fmtNum(totalMinutes)} นาที/รอบ</span>`;
  }
};
App.waterZoneAdd = function () {
  plotWaterZoneDraft.push({ id: uid(), name: "โซน " + (plotWaterZoneDraft.length + 1), areaRai: "", defaultMinutes: 30, method: "ระบบน้ำ", note: "" });
  const mount = document.getElementById("waterZoneDraftMount");
  if (mount) mount.innerHTML = waterZoneDraftHtml();
};
App.waterZoneRemove = function (i) {
  plotWaterZoneDraft.splice(i, 1);
  const mount = document.getElementById("waterZoneDraftMount");
  if (mount) mount.innerHTML = waterZoneDraftHtml();
};
App.savePlotWaterZones = function () {
  const p = plotById(S, plotWaterZonePlotId);
  if (!p) return;
  p.waterZones = plotWaterZoneDraft
    .map((z, i) => ({
      id: z.id || uid(),
      name: String(z.name || "").trim() || "โซน " + (i + 1),
      areaRai: Number(z.areaRai) || 0,
      defaultMinutes: Number(z.defaultMinutes) || 0,
      method: String(z.method || "ระบบน้ำ").trim() || "ระบบน้ำ",
      note: String(z.note || "").trim()
    }))
    .filter(z => z.name || z.areaRai > 0 || z.defaultMinutes > 0 || z.note);
  saveState(S);
  closeModal();
  render();
  toast("บันทึกโซนน้ำของแปลงแล้ว");
};

/* ---- cycle form ---- */
/* แผนงานอัตโนมัติ: โชว์สูตรให้ตรวจ/แก้ก่อนยืนยัน (ติ๊กเลือกงาน + แก้วัน/ข้อความได้) */
App._ppKey = null;
App._cycleRoundAuto = true;
App.pickPlaybook = function (key) {
  const inp = document.getElementById("f_plant");
  if (inp) inp.value = key;
  App._ppKey = null; /* บังคับวาดใหม่ */
  App.planPreviewRefresh();
  inp?.dispatchEvent(new Event('change',{bubbles:true}));
  const preview=document.getElementById('planPreview');
  if(preview?.parentElement?.tagName==='DETAILS')preview.parentElement.open=true;
};
App.equipmentMaintenance = function (id, editId) {
  const e = S.equipment.find(x => x.id === id);
  if (!e) return;
  const m = (e.maintenance || []).find(x => x.id === editId) || {};
  openModal(`<button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic("wrench")} ซ่อมบำรุง</h3><div class="modal-sub">${esc(e.name)}</div>
    <form onsubmit="return App.saveEquipmentMaintenance(event,'${id}','${editId || ""}')">
      <div class="form-row-2"><div class="field"><label>วันที่ซ่อม *</label><input id="em_date" type="date" value="${m.date || todayISO()}" max="${todayISO()}" required></div>
      <div class="field"><label>ค่าใช้จ่าย (บาท) *</label><input id="em_cost" type="number" min="0" step="0.01" value="${m.cost ?? ""}" required></div></div>
      <div class="field"><label>รายละเอียด *</label><textarea id="em_note" rows="3" required>${esc(m.note || "")}</textarea></div>
      <div class="modal-actions"><button type="button" class="btn btn-ghost" onclick="App.closeModal()">ปิด</button><button type="submit" class="btn btn-primary">${ic("save")} ${editId ? "บันทึกการแก้ไข" : "บันทึกซ่อมบำรุง"}</button></div>
    </form>
    <h4>ประวัติซ่อมบำรุง</h4>
    ${(e.maintenance || []).slice().sort((a,b) => b.date.localeCompare(a.date)).map(x => `<div class="row-line"><div class="grow"><b>${esc(x.note)}</b><div class="muted">${dateLabel(x.date)} · ${fmtMoney(x.cost)} บาท</div></div>
      <button class="btn icon-action" title="แก้ไขรายการซ่อม" aria-label="แก้ไข ${esc(x.note)}" onclick="App.equipmentMaintenance('${id}','${x.id}')">${ic("pencil")}</button>
      <button class="btn icon-action btn-danger-soft" title="ลบรายการซ่อม" aria-label="ลบ ${esc(x.note)}" onclick="App.deleteEquipmentMaintenance('${id}','${x.id}')">${ic("trash")}</button></div>`).join("") || '<div class="empty compact-empty">ยังไม่มีประวัติซ่อมบำรุง</div>'}`);
};
App.saveEquipmentMaintenance = function (event, id, editId) {
  event.preventDefault();
  const e = S.equipment.find(x => x.id === id);
  if (!e) return false;
  const date = document.getElementById("em_date").value;
  const cost = Number(document.getElementById("em_cost").value);
  const note = document.getElementById("em_note").value.trim();
  if (!date || date > todayISO() || !Number.isFinite(cost) || cost < 0 || !note) { toast("ตรวจวันที่ ค่าใช้จ่าย และรายละเอียดให้ครบ"); return false; }
  e.maintenance = e.maintenance || [];
  const m = e.maintenance.find(x => x.id === editId);
  const data = {date, cost, note, updatedAt: Date.now()};
  if (m) Object.assign(m, data); else e.maintenance.push({id:uid(), ...data});
  saveState(S); render(); App.equipmentMaintenance(id); toast("บันทึกซ่อมบำรุงแล้ว");
  return false;
};
App.deleteEquipmentMaintenance = function (id, entryId) {
  App.confirm("ลบรายการซ่อมบำรุง?", "", () => {
    const e = S.equipment.find(x => x.id === id);
    if (!e) return;
    e.maintenance = (e.maintenance || []).filter(x => x.id !== entryId);
    saveState(S); render(); App.equipmentMaintenance(id);
  });
};
App.openPlannerFilter = function (key) {
  plannerFilter = key || "today";
  plannerCalendarOpen = false;
  App.nav("planner");
};
App.planPreviewDatesRefresh = function () {
  const start = (document.getElementById("f_start") || {}).value || "";
  const validStart = /^\d{4}-\d{2}-\d{2}$/.test(start);
  document.querySelectorAll("#planPreview [data-pp-row]").forEach(row => {
    const day = Math.max(0, Number((row.querySelector(".pp-day") || {}).value) || 0);
    const dateEl = row.querySelector(".pp-date");
    if (!dateEl) return;
    if (!validStart) {
      dateEl.textContent = "เลือกวันเริ่ม";
      dateEl.title = "";
      return;
    }
    const iso = addDaysISO(start, day);
    dateEl.textContent = dateLabel(iso);
    dateEl.title = iso;
  });
};
App.planPreviewRefresh = function () {
  const box = document.getElementById("planPreview");
  if (!box) return;
  const plant = (document.getElementById("f_plant") || {}).value || "";
  const pb = playbookFor(plant);
  /* ถ้าสูตรเดิม (คีย์ไม่เปลี่ยน) ไม่วาดใหม่ — คงการแก้ไขของผู้ใช้ไว้ */
  if (pb && pb.key === App._ppKey && box.querySelector("[data-pp-row]")) {
    App.planPreviewDatesRefresh();
    return;
  }
  App._ppKey = pb ? pb.key : null;
  if (!pb) {
    box.innerHTML = plant ? `ยังไม่มีสูตรสำเร็จรูปสำหรับ "<b>${esc(plant)}</b>" — จะไม่สร้างงานอัตโนมัติ (กดปุ่มพืชด้านบนเพื่อดูสูตรที่มี)` : `พิมพ์ชื่อพืชข้างบน หรือกดปุ่มพืชด้านบน เพื่อดูแผนงานทั้งฤดู (ติ๊กเลือก/แก้วัน/แก้ข้อความได้ก่อนกดเริ่มปลูก)`;
    return;
  }
  const rows = pb.steps.map((st, i) => `
    <div class="plan-preview-row" data-pp-row="${i}">
      <input type="checkbox" class="pp-chk" checked style="width:auto" title="สร้างงานนี้">
      <input type="number" class="pp-day" value="${st.day}" min="0" style="width:64px;padding:4px 6px" title="วันที่หลังปลูก" oninput="App.planPreviewDatesRefresh()">
      <span class="pp-date"></span>
      <input class="pp-title grow" value="${esc((st.warn ? "⚠️ " : "") + st.title)}" style="flex:1;padding:4px 8px">
    </div>
    <div class="muted" style="font-size:.68rem;margin:-2px 0 4px 30px;line-height:1.4">${esc(st.note || "")}</div>`).join("");
  box.innerHTML = `
    <div class="muted" style="font-size:.74rem;margin-bottom:6px">📋 สูตร <b>${esc(pb.key)}</b> — ${pb.steps.length} งาน · ติ๊ก = สร้าง · แก้วันที่/ข้อความได้ · อิงคำแนะนำกรมวิชาการเกษตร (ปรับตามพื้นที่จริงได้)</div>
    ${rows}`;
  App.planPreviewDatesRefresh();
};

App.cyclePlotChange = function () {
  const plotSel = document.getElementById("f_plot");
  const roundInput = document.getElementById("f_round");
  if (!plotSel || !roundInput || App._cycleRoundAuto === false) return;
  roundInput.value = nextCycleRound(S, plotSel.value);
};
function cycleDateDeltaDays(oldStart, newStart) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(oldStart || "") || !/^\d{4}-\d{2}-\d{2}$/.test(newStart || "")) return 0;
  const oldTime = new Date(oldStart + "T00:00:00").getTime();
  const newTime = new Date(newStart + "T00:00:00").getTime();
  if (!Number.isFinite(oldTime) || !Number.isFinite(newTime)) return 0;
  return Math.round((newTime - oldTime) / 86400000);
}
function playbookDayFromNote(note) {
  const m = String(note || "").match(/วันที่\s*(\d+)\s*หลังปลูก/);
  return m ? Math.max(0, Number(m[1]) || 0) : null;
}
function isPendingAutoCycleTask(t, cycleId) {
  return t && t.cycleId === cycleId
    && t.status !== "done" && t.status !== "failed"
    && /แผนอัตโนมัติ|สูตร/.test(String(t.note || ""));
}
function syncCycleAutoTasks(cycleId, plotId, oldStart, newStart) {
  const delta = cycleDateDeltaDays(oldStart, newStart);
  let touched = 0;
  let shifted = 0;
  (S.tasks || []).forEach(t => {
    if (!isPendingAutoCycleTask(t, cycleId)) return;
    let changed = false;
    if (plotId && t.plotId !== plotId) {
      t.plotId = plotId;
      changed = true;
    }
    if (delta && /^\d{4}-\d{2}-\d{2}$/.test(t.date || "")) {
      const relDay = t.manualDate ? null : playbookDayFromNote(t.note);
      t.date = relDay == null ? addDaysISO(t.date, delta) : addDaysISO(newStart, relDay);
      shifted++;
      changed = true;
    }
    if (changed) {
      t.updatedAt = Date.now();
      touched++;
    }
  });
  return { touched, shifted };
}
function playbookTaskType(type) {
  if (TYPE_LABELS[type]) return type;
  if (type === "plant") return "work";
  if (type === "pesticide") return "spray";
  return "work";
}
App.modalCycle = function (plotId, cycleId) {
  const c = cycleId ? cycleById(S, cycleId) : null;
  const selectedPlotId = c ? c.plotId : (plotId || ((S.plots || [])[0] || {}).id || "");
  /* เพิ่มรอบอัตโนมัติ: รอบแรก = รอบ 1, รอบที่ 2 = รอบ 2 ... (นับจากรอบทั้งหมดของแปลงนั้น) */
  const newRound = c ? c.round : nextCycleRound(S, selectedPlotId);
  App._cycleRoundAuto = !c;
  App._ppKey = null;
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${c ? "แก้ไขรอบการปลูก" : "เริ่มรอบการปลูกใหม่"}</h3>
    <div class="modal-sub">${c ? "แก้ไขชื่อพืช และวันเริ่มปลูก — อายุและรอบจะคำนวณใหม่ตามวันที่ที่แก้" : `รอบการปลูกจะเพิ่มเป็น <b>รอบที่ ${newRound}</b> ของแปลงนี้ อัตโนมัติ`}</div>
    <form onsubmit="return App.submitCycle(event, '${c ? c.id : ""}')">
      <div class="field"><label>แปลง *</label><select id="f_plot" required onchange="App.cyclePlotChange()">
        ${S.plots.map(p => `<option value="${p.id}" ${selectedPlotId === p.id ? "selected" : ""}>${esc(p.name)} — ${fmtNum(p.sizeRai)} ไร่</option>`).join("")}
      </select></div>
      ${c ? "" : `<div class="field"><label>เลขรอบ (อัตโนมัติ)</label><input id="f_round" type="number" min="1" value="${newRound}" oninput="App._cycleRoundAuto=false"><div class="hint">เพิ่มรอบใหม่ระบบจะนับให้อัตโนมัติ (รอบ 1, รอบ 2...) — เปลี่ยนแปลงแล้วเลขรอบจะตามอัตโนมัติจนกว่าจะแก้เลขเอง</div></div>`}
      <div class="field"><label>วันที่เริ่ม *</label><input id="f_start" type="date" value="${c ? c.startDate : todayISO()}" required oninput="App.planPreviewDatesRefresh()" onchange="App.planPreviewDatesRefresh()"></div>
      <div class="field"><label>ชื่อพืช / รอบ *</label><input id="f_plant" value="${c ? esc(c.plant) : ""}" placeholder="เช่น ข้าวโพดหวาน / ข้าวนาปี" required oninput="App.planPreviewRefresh()" onchange="App.planPreviewRefresh()"></div>
      ${c ? "" : `
      <div class="field">
        <label>สูตรแผนดูแลอัตโนมัติ — กดพืชเพื่อดูแผน ตรวจ/แก้ได้ก่อนยืนยัน</label>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">
          ${Object.keys(CROP_PLAYBOOKS).map(k => `<button type="button" class="btn btn-sm btn-outline" onclick="App.pickPlaybook('${k}')">${k}</button>`).join("")}
        </div>
        <details class="optional-fields"><summary>งานตามแผนดูแล</summary><div id="planPreview" class="muted">ยังไม่ได้เลือกชุดงาน</div></details>
      </div>`}
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="App.closeModal()">ยกเลิก</button>
        <button type="submit" class="btn btn-primary">${c ? "บันทึกการแก้ไข" : "เริ่มปลูก"}</button>
      </div>
    </form>`);
  App.cyclePlotChange();
  App.planPreviewDatesRefresh();
};
App.submitCycle = function (e, cycleId) {
  e.preventDefault();
  const plotId = document.getElementById("f_plot").value;
  const plant = document.getElementById("f_plant").value.trim();
  const start = document.getElementById("f_start").value;
  if (!plant) return false;
  if (cycleId) {
    const c = cycleById(S, cycleId);
    const oldStart = c ? c.startDate : "";
    let synced = { touched: 0, shifted: 0 };
    if (c) {
      c.plotId = plotId;
      c.plant = plant;
      c.startDate = start;
      synced = syncCycleAutoTasks(c.id, plotId, oldStart, start);
    }
    saveState(S);
    closeModal();
    render();
    toast("บันทึกการแก้ไขรอบแล้ว" + (synced.touched ? ` · ปรับงานอัตโนมัติ ${synced.touched} งาน` : ""));
  } else {
    /* เลขรอบอัตโนมัติ: ใช้ค่าจากฟอร์ม (ระบบเติมให้แล้ว) — กันเลขซ้ำ/กระโดดด้วยการนับจริง */
    const roundInput = document.getElementById("f_round");
    const round = roundInput ? (Math.max(1, Math.round(Number(roundInput.value) || 0)) || nextCycleRound(S, plotId)) : nextCycleRound(S, plotId);
    const c = { id: uid(), plotId, plant, startDate: start, status: "active", round };
    S.cycles.push(c);
    /* สร้างงานจากแผนที่ผู้ใช้ตรวจ/แก้ไว้ในฟอร์ม (ติ๊กเฉพาะขั้นที่เลือก + วัน/ข้อความที่แก้) */
    let made = 0;
    document.querySelectorAll("#planPreview [data-pp-row]").forEach(row => {
      if (!row.querySelector(".pp-chk").checked) return;
      const day = Math.max(0, Number(row.querySelector(".pp-day").value) || 0);
      const title = row.querySelector(".pp-title").value.trim();
      if (!title) return;
      const st = (playbookFor(plant) || { steps: [] }).steps[Number(row.dataset.ppRow) || 0] || {};
      const note = "แผนอัตโนมัติ (วันที่ " + day + " หลังปลูก)" + (st.note ? " — " + st.note : "");
      S.tasks.push({
        id: uid(), title, date: addDaysISO(start, day), type: playbookTaskType(st.type),
        plotId, cycleId: c.id, status: "planned",
        note, createdAt: Date.now()
      });
      made++;
    });
    saveState(S);
    closeModal();
    render();
    toast(`เริ่มรอบปลูกแล้ว — รอบที่ ${round}` + (made ? ` · สร้างงานตามแผน ${made} งาน 📋` : ""));
  }
  return false;
};

/* ---- stock forms ---- */
/* รายชื่อบริษัท/ผู้จำหน่ายที่เคยใช้ — จากสต็อกปัจจุบัน + รายการตั้งต้นถ้ามี
   ใช้เป็นตัวเลือกค้นหา (datalist) ในฟอร์มเพิ่ม/แก้ไข */
function stockSuppliers() {
  const set = new Set();
  (S.stock || []).forEach(x => { const v = String(x.supplier || "").trim(); if (v) set.add(v); });
  (typeof STOCK_MASTER_PRESETS !== "undefined" ? STOCK_MASTER_PRESETS : []).forEach(p => { const v = String(p.supplier || "").trim(); if (v) set.add(v); });
  return [...set].sort((a, b) => a.localeCompare(b, "th"));
}
App.modalStock = function (id) {
  const x = id ? stockById(S, id) : null;
  const size=parseStockSize(x?.size);
  const sizeUnit=sizeFamily(size?.unit)==='volume' ? (unitToBase(size.unit)===1000?'ลิตร':'ซีซี') : sizeFamily(size?.unit)==='mass' ? (unitToBase(size.unit)===1000?'กก':'กรัม') : size?.unit || '';
  const sizeUnits=[...new Set(['ซีซี','ลิตร','กรัม','กก','เมตร','ชิ้น','ต้น','เมล็ด',...(sizeUnit ? [sizeUnit] : [])])];
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${x ? "แก้ไขรายการวัสดุ" : "เพิ่มรายการวัสดุ"}</h3>
    <div class="modal-sub">${x ? "ปรับข้อมูลรายการวัสดุ" : "เช่น ปุ๋ย ยา เมล็ดพันธุ์ พร้อมหน่วยนับ"}</div>
    <form onsubmit="return App.submitStock(event, '${x ? x.id : ""}')">
      <div class="field"><label>ชื่อสินค้า *</label><input id="s_name" value="${x ? esc(x.name) : ""}" placeholder="เช่น ปุ๋ยเคมี สูตร 46-0-0" required></div>
      <div class="field"><label>หมวดสินค้า</label>
        <select id="s_category">
          <option value="">-- ไม่มีหมวด --</option>
          ${STOCK_CATS.map(c => `<option value="${esc(c)}" ${x && x.category === c ? "selected" : ""}>${esc(c)}</option>`).join("")}
        </select>
      </div>
      <div class="field"><label>หน่วยนับ *</label><input id="s_unit" list="stockUnitList" value="${x ? esc(x.unit) : ""}" placeholder="เลือกจากรายการหรือพิมพ์เอง เช่น ถุง / ขวด / ลิตร" required>
        <datalist id="stockUnitList">${STOCK_UNITS.map(u => `<option value="${esc(u)}">`).join("")}</datalist>
      </div>
      <div class="field"><label>จำนวนเริ่มต้น</label><input id="s_qty" type="number" min="0" step="1" value="${x ? x.qty : 0}">
        <div class="hint">สต็อกหลักเก็บเป็นจำนวนเต็ม (ถุง/ขวดเต็ม) กิจกรรมใหม่จะตัดตามวิธีที่เลือกในแต่ละรายการ</div></div>
      <fieldset class="stock-package-fields"><legend>ขนาดบรรจุต่อ 1 หน่วยนับ (ไม่บังคับ)</legend>
        <input id="s_size" type="hidden" value="${esc(x?.size || '')}">
        <div class="form-row-2"><div class="field"><label for="s_pack_amount">ปริมาณบรรจุ</label><input id="s_pack_amount" type="number" min="0.000001" step="any" inputmode="decimal" value="${size?.amount || ''}" placeholder="เช่น 500" oninput="App.stockSizeChanged()"></div>
        <div class="field"><label for="s_pack_unit">หน่วยบรรจุ</label><select id="s_pack_unit" onchange="App.stockSizeChanged()"><option value="">เลือกหน่วย</option>${sizeUnits.map(u=>`<option value="${esc(u)}" ${u===sizeUnit?'selected':''}>${esc(unitLabel(u))}</option>`).join('')}</select></div></div>
        <p id="s_pack_summary" class="hint" aria-live="polite">${x?.size ? 'ขนาดเดิม: '+esc(x.size) : 'ระบุขนาดเพื่อกรอกการใช้เป็นซีซีหรือกก. และคิดต้นทุนตามปริมาณ'}</p>
      </fieldset>
      <div class="field"><label>ราคาต้นทุนต่อหน่วย (บาท)</label><input id="s_price" type="number" min="0" step="0.5" value="${x ? x.avgCost : 0}"></div>
      <details class="optional-fields" ${x ? "open" : ""}>
        <summary>${ic("menu")} รายละเอียดเสริม</summary>
        <div class="field"><label>ชื่อสามัญ (สารออกฤทธิ์ / สูตร)</label><input id="s_generic" value="${x ? esc(x.generic || "") : ""}" placeholder="เช่น ไกลโฟเซต หรือ 46-0-0"></div>
        <div class="form-row-2">
          <div class="field"><label>รหัสสินค้าเดิม</label><input id="s_code" value="${x ? esc(x.code || "") : ""}" placeholder="เช่น 00-0000-269"></div>
        </div>
        <div class="field"><label>บริษัท / ผู้จำหน่าย</label><input id="s_supplier" list="stockSupplierList" value="${x ? esc(x.supplier || "") : ""}" placeholder="เช่น ซินเจนทา / บาก้า">
          <datalist id="stockSupplierList">${stockSuppliers().map(s => `<option value="${esc(s)}">`).join("")}</datalist>
        </div>
        <div class="form-row-2">
          <div class="field"><label>ราคาทั่วไปต่อหน่วย (บาท)</label><input id="s_saleprice" type="number" min="0" step="0.5" value="${x ? (x.salePrice || "") : ""}" placeholder="เว้นว่างไว้ได้"></div>
          <div class="field"><label>ราคาลูกค้าประจำ (บาท)</label><input id="s_memberprice" type="number" min="0" step="0.5" value="${x ? (x.memberPrice || "") : ""}" placeholder="เว้นว่างไว้ได้"></div>
        </div>
      </details>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="App.closeModal()">ยกเลิก</button>
        <button type="submit" class="btn btn-primary">${x ? "บันทึกการแก้ไข" : "เพิ่มรายการ"}</button>
      </div>
    </form>`);
};
App.stockSizeChanged = function () {
  const amount=document.getElementById('s_pack_amount'), unit=document.getElementById('s_pack_unit');
  const raw=amount.value.trim(), selected=unit.value;
  amount.setCustomValidity(raw && (!Number.isFinite(Number(raw)) || Number(raw)<=0) ? 'ปริมาณบรรจุต้องมากกว่า 0' : !raw && selected ? 'กรอกปริมาณบรรจุ หรือยกเลิกหน่วยบรรจุ' : '');
  unit.setCustomValidity(raw && !selected ? 'เลือกหน่วยบรรจุ' : '');
  if(!amount.validity.valid || !unit.validity.valid)return;
  document.getElementById('s_size').value=raw ? Number(raw)+' '+selected : '';
  document.getElementById('s_pack_summary').textContent=raw ? '1 '+(document.getElementById('s_unit').value || 'หน่วยนับ')+' = '+Number(raw)+' '+unitLabel(selected) : 'ยังไม่ระบุขนาดบรรจุ';
};
App.submitStock = function (e, editId) {
  e.preventDefault();
  const name = document.getElementById("s_name").value.trim();
  const unit = document.getElementById("s_unit").value.trim();
  if (!name || !unit) return false;
  const data = {
    name, unit,
    code: (document.getElementById("s_code").value || "").trim(),
    generic: (document.getElementById("s_generic").value || "").trim(),
    category: document.getElementById("s_category").value,
    size: (document.getElementById("s_size").value || "").trim(),
    supplier: (document.getElementById("s_supplier").value || "").trim(),
    qty: Number(document.getElementById("s_qty").value) || 0,
    avgCost: Number(document.getElementById("s_price").value) || 0,
    salePrice: Number(document.getElementById("s_saleprice").value) || 0,
    memberPrice: Number(document.getElementById("s_memberprice").value) || 0
  };
  if (editId) {
    const x = stockById(S, editId);
    if (x) Object.assign(x, data);
  } else {
    S.stock.push({ id: uid(), ...data, openQty: 0 });
  }
  saveState(S);
  closeModal();
  render();
  toast(editId ? "บันทึกการแก้ไขแล้ว" : "เพิ่มรายการวัสดุแล้ว");
  return false;
};
App.modalReceive = function (id) {
  const item = stockById(S, id);
  if (!item) return;
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>รับของเข้า — ${esc(item.name)}</h3>
    <div class="modal-sub">บันทึกต้นทุนการซื้อ ระบบคำนวณต้นทุนถัวเฉลี่ย (Weighted Average) ให้อัตโนมัติ</div>
    <form onsubmit="return App.submitReceive(event, '${id}')">
      <div class="field"><label>จำนวนที่รับเข้า * (${esc(item.unit)})</label><input id="r_qty" type="number" min="1" step="1" required>
        <div class="hint">รับเข้าเป็นหน่วยเต็มเท่านั้น เช่น ถุงหรือขวด เพื่อให้ตรวจนับสต็อกหลักได้ตรง</div></div>
      <div class="field"><label>ราคาต่อหน่วย (บาท) *</label><input id="r_price" type="number" min="0" step="0.5" required></div>
      <div class="field" style="background:var(--green-soft);border-radius:10px;padding:10px">
        <div class="row row-between"><span class="muted">ต้นทุนถัวเฉลี่ยเดิม</span><span class="bold">${fmtMoney(item.avgCost)} บาท/${esc(item.unit)}</span></div>
        <div class="row row-between mt-4"><span class="muted">ในสต็อกหลัก</span><span class="bold">${fmtNum(item.qty)} ${esc(item.unit)}</span></div>
        ${(Number(item.openQty) || 0) > 0 ? `<div class="row row-between mt-4"><span class="muted">ยอดเปิดใช้ที่บันทึกไว้ (เลือกใช้เอง)</span><span class="bold">${fmtNum(item.openQty)} ${esc(item.unit)}</span></div>` : ""}
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="App.closeModal()">ยกเลิก</button>
        <button type="submit" class="btn btn-primary">บันทึกการรับเข้า</button>
      </div>
    </form>`);
};
App.submitReceive = function (e, id) {
  e.preventDefault();
  const qty = Number(document.getElementById("r_qty").value);
  const price = Number(document.getElementById("r_price").value);
  receiveStock(S, id, qty, price);
  const item = stockById(S, id);
  saveState(S);
  closeModal();
  render();
  toast(`รับของเข้าแล้ว · ต้นทุนถัวเฉลี่ยใหม่ ${fmtMoney(item.avgCost)} บาท/${item.unit}`);
  return false;
};
App.modalDeduct = function (id) {
  const item = stockById(S, id);
  if (!item) return;
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>ปรับลดสต็อก — ${esc(item.name)}</h3>
    <p>ปรับจำนวนคงเหลือเท่านั้น ไม่บันทึกเป็นต้นทุนแปลง</p>
    <button type="button" class="btn btn-outline" onclick="App.useStockInPlot('${id}')">${ic('leaf')} ใช้ในแปลง / บันทึกต้นทุน</button>
    <div class="modal-sub">พร้อมตัด ${fmtNum(stockSealedAvailable(S, id))} ${esc(item.unit)} · จองไว้ ${fmtNum(stockReserved(S, id))} ${esc(item.unit)}</div>
    <form onsubmit="return App.submitDeduct(event, '${id}')">
      <label class="field">เหตุผล *<input id="d_reason" required placeholder="เช่น ชำรุด สูญหาย หรือตรวจนับใหม่"></label>
      <div class="field"><label>จำนวนที่ตัด * (${esc(item.unit)})</label><input id="d_qty" type="number" min="1" step="1" max="${stockSealedAvailable(S, id)}" required oninput="App.stockDeductLimit(this, '${id}')">
        <div class="stock-limit" id="dLimit">${ic("info")} ตัดได้ไม่เกิน ${fmtNum(stockSealedAvailable(S, id))} ${esc(item.unit)}</div>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="App.closeModal()">ยกเลิก</button>
        <button type="submit" class="btn btn-primary">บันทึกปรับลด</button>
      </div>
    </form>`);
};
App.stockDeductLimit = function (input, id) {
  const item = stockById(S, id);
  if (!input || !item) return true;
  const max = stockSealedAvailable(S, id);
  const qty = Number(input.value) || 0;
  const over = qty > max;
  const msg = over ? `จำนวนเกิน — ตัดได้ไม่เกิน ${fmtNum(max)} ${item.unit}` : `ตัดได้ไม่เกิน ${fmtNum(max)} ${item.unit}`;
  const limit = document.getElementById("dLimit");
  if (limit) {
    limit.innerHTML = `${ic(over ? "alert" : "info")} ${esc(msg)}`;
    limit.classList.toggle("is-error", over);
  }
  input.setCustomValidity(over ? msg : "");
  input.closest(".field").classList.toggle("field-invalid", over);
  if (!over) clearModalFieldError(input);
  return !over;
};
App.submitDeduct = function (e, id) {
  e.preventDefault();
  const input = document.getElementById("d_qty");
  if (!App.stockDeductLimit(input, id)) {
    setModalFieldError(input, input.validationMessage);
    (input.closest(".field") || input).scrollIntoView({ behavior:(typeof AppAppearance !== 'undefined' ? AppAppearance.scrollBehavior() : 'auto'), block: "center", inline: "nearest" });
    setTimeout(() => { try { input.focus({ preventScroll: true }); } catch (err) { input.focus(); } }, 220);
    return false;
  }
  const qty = Number(input.value);
  const reason = document.getElementById('d_reason').value.trim();
  if (!reason) { setModalFieldError(document.getElementById('d_reason'), 'ระบุเหตุผลปรับยอด'); return false; }
  try { deductStock(S, id, qty); } catch (err) { setModalFieldError(input, err.message); return false; }
  const item = stockById(S,id);
  (item.adjustments || (item.adjustments=[])).push({id:uid(),date:todayISO(),qty:-qty,reason,createdAt:Date.now()});
  saveState(S);
  closeModal();
  render();
  toast("บันทึกปรับลดสต็อกแล้ว");
  return false;
};

/* ---- equipment form ---- */
App.modalEquipment = function (id) {
  const equipment = id ? S.equipment.find(item => item.id === id) : null;
  if (id && !equipment) return;
  const types = [...new Set(['เครื่องจักร', 'อุปกรณ์', 'ยานพาหนะ', 'ปั๊มน้ำ', 'เครื่องพ่น', 'อื่นๆ', equipment?.type].filter(Boolean))];
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${equipment ? 'แก้ไขข้อมูลอุปกรณ์' : 'เพิ่มอุปกรณ์ / เครื่องจักร'}</h3>
    <div class="modal-sub">ติดตามค่าเสื่อมราคาและประวัติซ่อมบำรุง</div>
    <form onsubmit="return App.submitEquipment(event, '${equipment ? equipment.id : ''}')">
      <div class="field"><label>ชื่ออุปกรณ์ *</label><input id="e_name" placeholder="เช่น รถไถนา" value="${esc(equipment?.name || '')}" required></div>
      <div class="field"><label>ประเภท</label><select id="e_type">
        ${types.map(type => `<option ${type === equipment?.type ? 'selected' : ''}>${esc(type)}</option>`).join('')}
      </select></div>
      <div class="field"><label>วันที่ซื้อ *</label><input id="e_date" type="date" value="${esc(equipment?.purchaseDate || '')}" max="${todayISO()}" required></div>
      <div class="field"><label>ราคาซื้อ (บาท) *</label><input id="e_cost" type="number" min="0" step="0.01" value="${equipment ? equipment.cost : ''}" required></div>
      <div class="field"><label>อายุการใช้งาน (ปี) *</label><input id="e_life" type="number" min="1" value="${equipment?.lifespan || 10}" required></div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="App.closeModal()">ยกเลิก</button>
        <button type="submit" class="btn btn-primary">${ic('save')} ${equipment ? 'บันทึกการแก้ไข' : 'ลงทะเบียนอุปกรณ์'}</button>
      </div>
    </form>`);
};
App.submitEquipment = function (e, id) {
  e.preventDefault();
  const name = document.getElementById("e_name").value.trim();
  if (!name) return false;
  const equipment = id ? S.equipment.find(item => item.id === id) : null;
  if (id && !equipment) { toast('ไม่พบอุปกรณ์นี้'); return false; }
  const fields = {
    name,
    type: document.getElementById("e_type").value,
    purchaseDate: document.getElementById("e_date").value,
    cost: document.getElementById("e_cost").value.trim() === '' ? NaN : Number(document.getElementById("e_cost").value),
    lifespan: Number(document.getElementById("e_life").value)
  };
  if (!trialValidDate(fields.purchaseDate) || fields.purchaseDate > todayISO() || !Number.isFinite(fields.cost) || fields.cost < 0 || !Number.isInteger(fields.lifespan) || fields.lifespan < 1) {
    toast('กรุณาตรวจวันที่ซื้อ ราคา และอายุการใช้งาน'); return false;
  }
  if (equipment) Object.assign(equipment, fields);
  else S.equipment.push({id: uid(), ...fields, maintenance: []});
  saveState(S);
  closeModal();
  render();
  toast(equipment ? 'แก้ไขข้อมูลอุปกรณ์แล้ว' : 'ลงทะเบียนอุปกรณ์แล้ว');
  return false;
};

/* ---- task form (used by FAB + planner) ---- */
let taskFormPhotos = [];
let taskDonePhotos = [];
let taskCompleteReturnToDetail = false;
let taskEditReturnToDetail = false;
let taskFinishSaving = false;
const taskPhotoUploading = { form: false, done: false };
function taskPhotos(t) {
  if (!t) return [];
  if (Array.isArray(t.photos)) return t.photos.map(p => String(p || "").trim()).filter(Boolean);
  return t.photo ? [String(t.photo).trim()].filter(Boolean) : [];
}
function taskDonePhotosOf(t) {
  return t && Array.isArray(t.donePhotos) ? t.donePhotos.map(p => String(p || "").trim()).filter(Boolean) : [];
}
function taskAllPhotos(t) {
  return [...taskPhotos(t), ...taskDonePhotosOf(t)];
}
function taskPhotoRecommended(t) {
  return !!t && ["inspect", "spray", "fertilize"].includes(t.type);
}
function taskPhotoUrl(photo) {
  return stockPhotoSrc({ photo });
}
function taskPhotoPreviewHtml(photos, mode) {
  const label = mode === "done" ? "รูปหลังทำ" : "รูปกิจกรรม";
  if (!photos.length) return `<div class="task-photo-empty">${ic("camera")} ยังไม่มี${label}</div>`;
  return `<div class="task-photo-strip">${photos.map((p, i) => `
    <div class="task-photo-thumb">
      <img src="${esc(taskPhotoUrl(p))}" alt="${label}" loading="lazy" onclick="App.viewTaskTempPhoto('${mode}', ${i})" onerror="this.closest('.task-photo-thumb').remove()">
      <button type="button" class="task-photo-remove" aria-label="ลบรูปนี้" onclick="event.stopPropagation();App.taskRemovePhoto('${mode}', ${i})">✕</button>
    </div>`).join("")}</div>`;
}
function renderTaskPhotoPreview(mode) {
  const el = document.getElementById(mode === "done" ? "taskDonePhotoPreview" : "taskPhotoPreview");
  if (el) el.innerHTML = taskPhotoPreviewHtml(mode === "done" ? taskDonePhotos : taskFormPhotos, mode);
}
async function readTaskPhotoFile(file) {
  const url = await App.uploadPhotoR2(file, 1280);
  if (url) return url;
  return downscaleImage(file, 760, 0.72);
}
App.taskPickPhotos = function (mode) {
  const key = mode === "done" ? "done" : "form";
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.multiple = true;
  input.style.display = "none";
  input.onchange = async () => {
    const files = input.files ? [...input.files] : [];
    input.remove();
    if (!files.length) return;
    const arr = key === "done" ? taskDonePhotos : taskFormPhotos;
    taskPhotoUploading[key] = true;
    toast("กำลังเพิ่มรูป...");
    try {
      for (const f of files) arr.push(await readTaskPhotoFile(f));
      renderTaskPhotoPreview(key);
      toast(files.length > 1 ? `เพิ่มรูป ${files.length} รูปแล้ว` : "เพิ่มรูปแล้ว");
    } catch (e) {
      toast("อ่านรูปไม่สำเร็จ — ลองไฟล์ JPG/PNG");
    }
    taskPhotoUploading[key] = false;
  };
  document.body.appendChild(input);
  input.click();
};
App.taskRemovePhoto = function (mode, idx) {
  const arr = mode === "done" ? taskDonePhotos : taskFormPhotos;
  arr.splice(idx, 1);
  renderTaskPhotoPreview(mode === "done" ? "done" : "form");
  toast("ลบรูปแล้ว");
};
let taskLightboxEl = null;
function showTaskLightbox(photos, idx, renderAction) {
  const list = (photos || []).filter(Boolean);
  if (!list.length) return;
  if (typeof EvidenceViewer !== 'undefined') return EvidenceViewer.open(list.map(taskPhotoUrl), idx);
  const n = list.length;
  const cur = ((idx % n) + n) % n;
  if (!taskLightboxEl) {
    taskLightboxEl = document.createElement("div");
    taskLightboxEl.id = "taskLightbox";
    document.body.appendChild(taskLightboxEl);
  }
  taskLightboxEl.innerHTML = `
    <div class="lightbox-backdrop" onclick="App.closeTaskLightbox()">
      <button class="lightbox-x" aria-label="ปิดรูปใหญ่" title="ปิดรูปใหญ่" onclick="App.closeTaskLightbox()">✕</button>
      ${n > 1 ? `<button class="lightbox-nav prev" onclick="event.stopPropagation();${renderAction(cur - 1)}">‹</button>
      <button class="lightbox-nav next" onclick="event.stopPropagation();${renderAction(cur + 1)}">›</button>` : ""}
      <img src="${esc(taskPhotoUrl(list[cur]))}" alt="" onclick="event.stopPropagation()">
      ${n > 1 ? `<div class="lightbox-count">${cur + 1} / ${n}</div>` : ""}
    </div>`;
}
App.closeTaskLightbox = function () {
  if (typeof EvidenceViewer !== 'undefined') EvidenceViewer.close();
  if (taskLightboxEl) taskLightboxEl.innerHTML = "";
};
App.viewTaskTempPhoto = function (mode, idx) {
  const key = mode === "done" ? "done" : "form";
  showTaskLightbox(key === "done" ? taskDonePhotos : taskFormPhotos, idx, next => `App.viewTaskTempPhoto('${key}', ${next})`);
};
App.viewTaskPhoto = function (id, group, idx) {
  const t = S.tasks.find(x => x.id === id);
  if (typeof idx === "undefined") {
    idx = group;
    group = "plan";
  }
  const photos = group === "done" ? taskDonePhotosOf(t) : taskPhotos(t);
  showTaskLightbox(photos, idx, next => `App.viewTaskPhoto('${id}', '${group}', ${next})`);
};
function taskWateringDetailHtml(t) {
  const rows = normalizeTaskWaterSessions(t && t.wateringSessions);
  if (!rows.length) return "";
  const total = rows.reduce((a, w) => a + (Number(w.minutes) || 0), 0);
  const area = rows.reduce((a, w) => a + (Number(w.areaRai) || 0), 0);
  const groups = [];
  Object.keys(WATER_PERIOD_LABELS).forEach(k => {
    const list = rows.filter(w => (w.period || "custom") === k);
    if (list.length) groups.push([k, list]);
  });
  const seen = new Set(Object.keys(WATER_PERIOD_LABELS));
  rows.filter(w => w.period && !seen.has(w.period)).forEach(w => {
    seen.add(w.period);
    groups.push([w.period, rows.filter(x => x.period === w.period)]);
  });
  return `
    <div class="td-note task-water-detail">
      <div class="td-note-title">${ic("droplet")} รอบรดน้ำ (${fmtNum(rows.length)} รอบ · รวม ${fmtNum(total)} นาที${area ? " · " + fmtNum(area) + " ไร่" : ""})</div>
      <div class="task-water-detail-list">
        ${groups.map(([period, list]) => `
          <div class="task-water-period-group">
            <div class="task-water-period-title">${esc(WATER_PERIOD_LABELS[period] || period || "รอบรดน้ำ")}</div>
            ${list.map(w => {
              const meta = [];
              if (w.start) meta.push(w.start);
              if (w.minutes) meta.push(`${fmtNum(w.minutes)} นาที`);
              if (w.areaRai) meta.push(`${fmtNum(w.areaRai)} ไร่`);
              if (w.method) meta.push(w.method);
              return `<div class="task-water-detail-row">
                <span><b>${esc(w.zone || "ไม่ระบุโซน")}</b>${meta.length ? `<small>${esc(meta.join(" · "))}</small>` : ""}</span>
                <em>${esc(WATER_STATUS_LABELS[w.status] || w.status || "วางแผนไว้")}</em>
              </div>`;
            }).join("")}
          </div>`).join("")}
      </div>
    </div>`;
}
function doneWaterSessionsForTask(t) {
  if (!t || t.type !== "water") return [];
  const base = normalizeTaskWaterSessions(t.wateringSessions && t.wateringSessions.length ? t.wateringSessions : defaultWaterSessionsForPlot(t.plotId || ""));
  const fallbackStatus = t.status === "failed" ? "failed" : "done";
  return base.map(w => ({
    ...w,
    status: (t.status === "done" || t.status === "failed") ? (w.status || fallbackStatus) : fallbackStatus
  }));
}
function taskDoneWaterSessionsHtml() {
  if (!taskDoneWaterSessions.length) return "";
  return `
    <div class="task-water-result-panel">
      <div class="task-water-result-head">
        <div>
          <b>${ic("droplet")} ผลรอบรดน้ำ</b>
          <span>เลือกว่ารอบไหนทำแล้ว หรือไม่ได้ทำจริง</span>
        </div>
        <div class="task-water-result-actions">
          <button type="button" class="btn btn-sm btn-ghost" onclick="App.taskDoneWaterAll('done')">ทำแล้วทั้งหมด</button>
          <button type="button" class="btn btn-sm btn-danger-soft" onclick="App.taskDoneWaterAll('failed')">ไม่ได้ทำทั้งหมด</button>
        </div>
      </div>
      <div class="task-water-result-list">
        ${taskDoneWaterSessions.map((w, i) => {
          const meta = [];
          if (w.start) meta.push(w.start);
          if (w.minutes) meta.push(`${fmtNum(w.minutes)} นาที`);
          if (w.areaRai) meta.push(`${fmtNum(w.areaRai)} ไร่`);
          if (w.method) meta.push(w.method);
          return `<div class="task-water-result-row">
            <div>
              <b>${esc(w.zone || WATER_PERIOD_LABELS[w.period] || "รอบ " + (i + 1))}</b>
              <span>${esc([WATER_PERIOD_LABELS[w.period] || w.period, ...meta].filter(Boolean).join(" · "))}</span>
            </div>
            <select onchange="App.taskDoneWaterSet(${i}, this.value)" aria-label="ผลรอบรดน้ำ">
              <option value="done" ${w.status === "done" ? "selected" : ""}>ทำแล้ว</option>
              <option value="failed" ${w.status === "failed" ? "selected" : ""}>ไม่ได้ทำ</option>
              <option value="planned" ${w.status === "planned" ? "selected" : ""}>ยังวางแผนไว้</option>
            </select>
          </div>`;
        }).join("")}
      </div>
    </div>`;
}
App.taskDoneWaterSet = function (i, status) {
  if (!taskDoneWaterSessions[i]) return;
  taskDoneWaterSessions[i].status = ["done", "failed", "planned"].includes(status) ? status : "done";
};
App.taskDoneWaterAll = function (status) {
  taskDoneWaterSessions = taskDoneWaterSessions.map(w => ({ ...w, status: status === "failed" ? "failed" : "done" }));
  const box = document.getElementById("taskWaterResultMount");
  if (box) box.innerHTML = taskDoneWaterSessionsHtml();
};

function normalizePlotWaterZones(p) {
  if (!p) return [];
  if (!Array.isArray(p.waterZones)) p.waterZones = [];
  p.waterZones = p.waterZones.map((z, i) => ({
    id: String(z.id || "").trim() || uid(),
    name: String(z.name || "").trim() || "โซน " + (i + 1),
    areaRai: Number(z.areaRai) || 0,
    defaultMinutes: Number(z.defaultMinutes) || 0,
    method: String(z.method || "ระบบน้ำ").trim() || "ระบบน้ำ",
    note: String(z.note || "").trim()
  })).filter(z => z.name || z.areaRai > 0 || z.defaultMinutes > 0 || z.note);
  return p.waterZones;
}
function plotWaterZones(plotOrId) {
  const p = typeof plotOrId === "string" ? plotById(S, plotOrId) : plotOrId;
  return normalizePlotWaterZones(p);
}
function plotWaterZonesCard(p) {
  const zones = plotWaterZones(p);
  const totalArea = zones.reduce((sum, z) => sum + (Number(z.areaRai) || 0), 0);
  const totalMinutes = zones.reduce((sum, z) => sum + (Number(z.defaultMinutes) || 0), 0);
  const zoneHtml = zones.length ? `
    <div class="water-zone-grid">
      ${zones.map(z => `
        <div class="water-zone-pill">
          <b>${esc(z.name)}</b>
          <span>${z.areaRai ? fmtNum(z.areaRai) + " ไร่" : "ไม่ระบุพื้นที่"} · ${z.defaultMinutes ? fmtNum(z.defaultMinutes) + " นาที" : "ยังไม่ตั้งนาที"}</span>
          <small>${esc([z.method, z.note].filter(Boolean).join(" · ") || "ระบบน้ำ")}</small>
        </div>`).join("")}
    </div>` : `
    <div class="water-zone-empty">ยังไม่มีโซนน้ำประจำแปลง ตั้งไว้ครั้งเดียวแล้วตอนเพิ่มกิจกรรมรดน้ำจะกดเติมรอบได้เร็วขึ้น</div>`;
  return `
  <div class="card water-zone-card">
    <div class="row row-between water-zone-card-head">
      <div>
        <div class="bold">${ic("droplet")} โซนน้ำประจำแปลง</div>
        <div class="muted">${zones.length ? `${fmtNum(zones.length)} โซน · รวม ${fmtNum(totalArea)} ไร่ · ${fmtNum(totalMinutes)} นาที/รอบ` : "ช่วยลดการพิมพ์ซ้ำเวลารดน้ำหลายจุด"}</div>
      </div>
      <button class="btn btn-sm btn-outline" onclick="App.modalPlotWaterZones('${p.id}')">${ic("pencil")} จัดการ</button>
    </div>
    ${zoneHtml}
  </div>`;
}
/* Read-only activity summary: use saved totals, never recompute or post a ledger entry. */
function taskDetailOverviewHtml(t, p, c, project) {
  const actual = taskHasActuals(t), recorded = ['done', 'failed'].includes(t.status);
  const hasValue = value => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value));
  const pendingAmount = (t.costItems || []).some(it => it.amountPending && !materialIsSupported(it));
  const supportedCount = (t.costItems || []).filter(materialIsSupported).length;
  const day = recorded ? taskDoneDate(t) : t.date;
  const time = recorded ? t.doneTime || t.weatherSnapshot?.targetTime || '' : taskPlannedTime(t);
  const moneyLabel = actual ? (pendingAmount ? 'ต้นทุนที่ทราบ' : 'ต้นทุนที่บันทึก') : recorded ? 'งบเดิม · ไม่รวมต้นทุนจริง' : 'งบประมาณตามแผน';
  const moneyText = pendingAmount && !(Number(t.cost) > 0) ? 'รอระบุยอด' : hasValue(t.cost) ? fmtMoney(t.cost) + ' <em>บาท</em>' : 'ยังไม่ระบุ';
  const showRevenue = Number(t.revenue) > 0 || t.incomeMode === 'harvest' || t.incomeMode === 'general';
  const cycleLabel = c ? [c.plant, c.round ? 'รอบ ' + c.round : ''].filter(Boolean).join(' · ') : 'ไม่ผูกรอบปลูก';
  const stage = project && projectStageById(project, t.projectStageId);
  return `<div class="td-context"><span class="td-context-icon">${ic(p ? 'map' : 'briefcase')}</span><div><strong>${esc(p?.name || 'งานส่วนกลาง')}</strong><p>${esc(p ? cycleLabel : 'งานที่ไม่ผูกกับแปลง')}</p></div></div>
    ${project ? `<button class="td-project-link" onclick="App.closeModal();App.projectOpen('${project.id}')"><span>${ic('briefcase')}</span><span><small>โครงการ${stage ? ' · ' + esc(stage.name) : ''}</small><strong>${esc(project.name)}</strong></span>${ic('chevron')}</button>` : ''}
    <div class="td-highlights">
      <section class="td-highlight"><span>${ic('calendar')} ${recorded ? (actual ? 'วันที่ทำจริง' : 'วันที่บันทึกผล') : 'กำหนดทำงาน'}</span><strong>${esc(day ? dateLabel(day) : recorded ? 'ยังไม่ระบุวัน' : 'ยังไม่กำหนดวัน')}</strong>${time ? `<small>เวลา ${esc(time)}</small>` : ''}</section>
      <section class="td-highlight td-highlight-cost"><span>${ic('dollar')} ${moneyLabel}</span><strong>${moneyText}</strong><small>${pendingAmount ? 'ยังมียอดรอระบุ' : actual ? 'รวมค่าใช้จ่ายที่บันทึกในงานนี้' : 'ยังไม่ใช่ต้นทุนจริง'}</small>${supportedCount ? `<small>วัสดุสนับสนุน ${supportedCount} รายการ · จ่าย 0 บาท</small>` : ''}</section>
      ${showRevenue ? `<section class="td-highlight td-highlight-revenue"><span>รายรับ${actual ? 'ที่บันทึก' : 'ตามแผน'}</span><strong>${hasValue(t.revenue) ? fmtMoney(t.revenue) + ' <em>บาท</em>' : 'ยังไม่ระบุ'}</strong></section>` : ''}
    </div>
    ${recorded && t.date ? `<p class="td-plan-date">${ic('calendar')} ตามแผน ${esc(dateLabel(t.date))}${taskPlannedTime(t) ? ' · ' + esc(taskPlannedTime(t)) : ''}</p>` : ''}
    ${taskDataPending(t) ? `<div class="td-data-notice">${ic('alert')} <span><strong>ข้อมูลยังไม่ครบ</strong><span>${esc(taskDataIssues(t).join(' · '))}</span></span></div>` : ''}`;
}
/* ดูรายละเอียดงาน — กดที่แถวงานเพื่อดูว่าต้องทำอะไร + จัดการได้ */
App.viewTask = function (id) {
  const t = S.tasks.find(x => x.id === id);
  if (!t) return;
  const p = t.plotId ? plotById(S, t.plotId) : null;
  const c = t.cycleId ? cycleById(S, t.cycleId) : null;
  const project = t.projectId ? projectById(t.projectId) : null;
  /* รายการค่าใช้จ่ายย่อย (ถ้ามีหลายรายการในงานเดียว) */
  const costItems = (t.costItems && t.costItems.length ? t.costItems : [])
    .filter(it => it.name || it.stockId || it.qty > 0 || it.totalCost > 0);
  const costListHtml = costItems.length ? `
    <details class="td-cost-breakdown"><summary>${ic("dollar")} ${taskHasActuals(t) ? "รายละเอียดต้นทุน" : "รายละเอียดงบประมาณ"} <span>${costItems.length} รายการ</span></summary>
    <div class="td-cost-list">
      ${costItems.map(it => {
        const si = it.stockId ? stockById(S, it.stockId) : null;
        const name = it.name || (si ? si.name : "");
        const meta = [];
        if (si) meta.push("จากสต็อก");
        if (materialIsSupported(it)) meta.push("ได้รับสนับสนุน · จ่ายจริง 0 บาท"+(it.sponsor?" · "+it.sponsor:""));
        if (!taskItemIsMaterial(it)) {
          if (it.usageUnit && it.usageQty != null && it.usageQty !== '') meta.push(fmtNum(it.usageQty) + ' ' + it.usageUnit);
          else if (it.qty != null && it.qty !== '') meta.push(fmtNum(it.qty) + (it.unit ? ' ' + it.unit : ''));
        }
        const cat = costCatMap(S)[it.category];
        if (cat) meta.push(cat.label);
        const amount = materialIsSupported(it) ? '0 บาท' : it.amountPending || it.totalCost == null || it.totalCost === '' ? 'ยังไม่ระบุ' : fmtMoney(it.totalCost) + ' บาท';
        return `<div class="td-cost-row"><span><strong>${esc(name)}</strong>${meta.length ? `<small>${esc(meta.join(" · "))}</small>` : ""}</span><b>${amount}</b></div>`;
      }).join("")}
    </div></details>` : "";
  const planPhotos = taskPhotos(t);
  const donePhotos = taskDonePhotosOf(t);
  const planPhotoHtml = planPhotos.length ? `
    <div class="td-photo-section">
      <div class="td-note-title">${ic("camera")} รูปก่อนทำ / รูปประกอบ (${fmtNum(planPhotos.length)})</div>
      <div class="task-photo-strip detail">
        ${planPhotos.map((p, i) => `<button class="task-photo-thumb readonly" onclick="App.viewTaskPhoto('${t.id}', 'plan', ${i})" title="ดูรูปใหญ่"><img src="${esc(taskPhotoUrl(p))}" alt="รูปก่อนทำ" loading="lazy" onerror="this.closest('.task-photo-thumb').remove()"></button>`).join("")}
      </div>
    </div>` : "";
  const donePhotoHtml = donePhotos.length ? `
    <div class="td-photo-section td-photo-done">
      <div class="td-note-title">${ic("check")} รูปหลังทำ (${fmtNum(donePhotos.length)})</div>
      <div class="task-photo-strip detail">
        ${donePhotos.map((p, i) => `<button class="task-photo-thumb readonly" onclick="App.viewTaskPhoto('${t.id}', 'done', ${i})" title="ดูรูปใหญ่"><img src="${esc(taskPhotoUrl(p))}" alt="รูปหลังทำ" loading="lazy" onerror="this.closest('.task-photo-thumb').remove()"></button>`).join("")}
      </div>
    </div>` : "";
  const doneNoteHtml = t.doneNote ? `
    <div class="td-note td-done-note">
      <div class="td-note-title">${ic("check")} บันทึกหลังทำ</div>
      <div class="td-note-body">${esc(t.doneNote)}</div>
    </div>` : "";
  const waterDetailHtml = taskWateringDetailHtml(t);
  const weatherDetailHtml = t.weatherSnapshot ? `
    <div class="td-note task-weather-detail">
      <div class="td-note-title">${ic("droplet")} สภาพอากาศตอนทำงาน</div>
      ${weatherSnapshotHtml(t.weatherSnapshot)}
    </div>` : "";
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <div class="task-detail-view td-list">
    <h3>${esc(t.title)}</h3>
    <div class="modal-sub">${typeTag(t)} ${statusTag(taskStatusOf(t),t)}</div>
    ${taskDetailOverviewHtml(t, p, c, project)}
    ${t.repeat?.active ? `<div class="task-repeat-detail">${ic("refresh")} <span>${esc(taskRepeatLabel(t.repeat))}<small>งานครั้งถัดไปสร้างเมื่อบันทึกผล และไม่ใช้วัสดุจากครั้งก่อนอัตโนมัติ</small></span><button class="btn btn-sm btn-ghost" onclick="App.stopTaskRepeat('${t.id}')">หยุดซ้ำ</button></div>` : ""}
    ${taskMaterialItems(t).length ? `<section class="task-material-detail"><h4>วัสดุ${taskHasActuals(t) ? "ที่ใช้" : "ที่ระบุ"}<span>${taskMaterialItems(t).length} รายการ</span></h4>${taskMaterialsHtml(t)}</section>` : ""}
    ${costListHtml}
    ${t.applicationWork?`<div class="td-cost-title">ปริมาณงานจากผู้บันทึก</div><p>${esc(ApplicationRate.workText(t.applicationWork))}</p>`:''}
    ${waterDetailHtml}
    ${typeof Inspection !== 'undefined' ? inspectionDetailHtml(t) : ''}
    ${planPhotoHtml}
    ${t.note ? `<div class="td-note"><div class="td-note-title">${ic("info")} แผนงาน / รายละเอียด</div><div class="td-note-body">${esc(t.note)}</div></div>` : ''}
    ${donePhotoHtml}
    ${doneNoteHtml}
    ${weatherDetailHtml}
    <details class="td-other-actions"><summary>การจัดการเพิ่มเติม</summary><div>
      <button class="btn btn-sm btn-ghost" onclick="App.gotoCalendar('${taskRecordDate(t)}')">${ic("calendar")} ดูในปฏิทิน</button>
      ${t.type === 'inspect' && t.plotId ? `<button class="btn btn-sm btn-outline" onclick="Inspection.history('${t.plotId}', '${t.cycleId || '__none__'}')">${ic('chart')} ผลตรวจย้อนหลัง</button>` : ''}
      ${t.status === "done" || t.status === "failed"
        ? `${taskWeatherPlot(t) ? `<button class="btn btn-sm btn-outline" onclick="App.modalTaskWeatherBackfill('${t.id}')">${ic("droplet")} บันทึกอากาศย้อนหลัง</button>` : ""}
           <button class="btn btn-sm btn-outline" onclick="App.resetTaskPlanned('${t.id}')">${ic("refresh")} กลับเป็นแผน</button>`
        : `<button class="btn btn-sm btn-danger-soft" onclick="App.modalTaskComplete('${t.id}', true, 'failed')">${ic("alert")} งานไม่สำเร็จ</button>`}
      <button class="btn btn-sm btn-danger-soft" onclick="App.deleteTask('${t.id}')">${ic("trash")} ลบงาน</button>
    </div></details></div>
    <div class="modal-actions task-detail-actions">
      <button class="btn btn-sm ${t.type==='inspect'&&['done','failed'].includes(t.status)?'btn-primary':'btn-outline'}" onclick="App.editTask('${t.id}')">${ic("pencil")} ${t.type==='inspect'?'แก้ไขผลตรวจ':'แก้ไขงาน'}</button>
      ${t.type==='inspect'&&['done','failed'].includes(t.status) ? '' : `<button class="btn btn-sm btn-primary" onclick="App.modalTaskComplete('${t.id}', true)">${ic(taskHasActuals(t) ? 'camera' : 'check')} ${t.status==='done' ? 'แก้ผลหลังทำ' : t.status==='failed' ? 'แก้ผลไม่สำเร็จ' : taskNeedsMaterialReview(t) ? 'ตรวจและบันทึกผล' : 'ทำเสร็จ'}</button>`}
    </div>`);
};
App.stopTaskRepeat = function (id) {
  const t = S.tasks.find(x => x.id === id);
  if (!t?.repeat?.seriesId) return;
  App.confirm("หยุดงานประจำ?", "ระบบจะไม่สร้างงานครั้งใหม่หลังจากนี้ งานที่วางแผนไว้แล้วจะยังอยู่และแก้ไขหรือลบได้", () => {
    stopRepeatingTaskSeries(S, t.repeat.seriesId);
    saveState(S);
    closeModal();
    rerender();
    toast("หยุดสร้างงานครั้งถัดไปแล้ว");
  });
};
/* กระโดดไปที่ปฏิทิน (หน้า Planner) แล้วเลือกวันที่ของงานนั้นทันที */
App.gotoCalendar = function (iso) {
  if (!iso) return;
  const parts = iso.split("-").map(Number);
  if (parts.length === 3) {
    cal.y = parts[0];
    cal.m = parts[1] - 1;
    cal.sel = iso;
  }
  closeModal();
  route.view = "planner";
  plannerCalendarOpen = true;
  render();
};
/* แก้ไขงาน — โหลดค่าปัจจุบันใส่ฟอร์ม */
App.editTask = function (id) {
  const t = S.tasks.find(x => x.id === id);
  const root = document.getElementById("modalRoot");
  taskEditReturnToDetail = !!(root && root.innerHTML.trim() !== "" && root.querySelector(".td-list"));
  if (t) App.modalTask(t.date, { taskId: t.id });
};
/* ===== รายการค่าใช้จ่าย/ตัดสต็อก (หลายรายการต่องาน — แบบเว็บอ้างอิง) ===== */
let taskCostItems = [];   // state ชั่วคราวระหว่างเปิด modal
let taskStockQueries = {}; // คำค้นหาสต็อก ต่อรายการ (index -> string) เพื่อไม่ให้ rebuild ขณะพิมพ์
let taskEditingId = "";   // งานที่กำลังแก้ไขอยู่ ใช้บวกยอดเดิมกลับเฉพาะตอนตรวจจำนวน
let taskWaterSessions = []; // รอบรดน้ำหลายช่วงต่อกิจกรรมเดียว
let taskDoneWaterSessions = []; // ผลรอบรดน้ำใน modal ทำเสร็จ/ไม่สำเร็จ
function taskOriginalStockQty(stockId) {
  if (!taskEditingId || !stockId) return 0;
  const t = S.tasks.find(x => x.id === taskEditingId);
  if (!hasTaskStockUse(t)) return 0;
  const rows = t.stockLog?.length ? t.stockLog : (t.costItems && t.costItems.length)
    ? t.costItems
    : (t.stockId ? [{ stockId: t.stockId, qty: t.qty }] : []);
  return rndQty(rows
    .filter(x => x.stockId === stockId)
    .reduce((sum, x) => sum + (x.stockMode === "package" ? (Number(x.mainWithdrawn) || 0) : x.stockMode === "open" ? (Number(x.openUsed) || 0) : (Number(x.qty) || 0)), 0));
}
function costStockMode(it) {
  return ["package", "open", "record", "tracked", "content"].includes(it?.stockMode) ? it.stockMode : "package";
}
function costChargeQty(it) {
  const qty = Math.max(0, Number(it?.qty) || 0);
  /* รายการที่พิมพ์เองไม่ได้หักสต็อก จึงคิดต้นทุนตามจำนวนจริง ไม่ปัดเป็นขวด/ถุง */
  return !it?.stockId || it?.usageUnit ? qty : (costStockMode(it) === "package" ? Math.ceil(qty) : qty);
}
function costTotal(it) {
  if(materialIsSupported(it))return 0;
  if (it.areaAllocation && it.areaAllocation.key === taskAllocationCostKey(it)) return it.areaAllocation.cost;
  const external = externalMaterialCost(it);
  if (external !== null) return external;
  const scale = it?.usageUnit || (!it.stockId && it.externalPriceMode) ? 100 : 1;
  return Math.round(costChargeQty(it) * (Number(it?.unitCost) || 0) * scale) / scale;
}
function costPriceMissing(it) {
  if (!it?.stockId) return false;
  if (it.priceMode === 'custom') return it.unitCost == null || String(it.unitCost).trim() === '' || !Number.isFinite(Number(it.unitCost)) || Number(it.unitCost) < 0;
  return !(Number(it.unitCost) > 0);
}
function costUsageFactor(it, st) {
  if (!it.usageUnit || it.usageUnit === st?.unit) return 1;
  const size = parseStockSize(it.packageSize || st?.size);
  return size && sizeFamily(size.unit) && sizeFamily(size.unit) === sizeFamily(it.usageUnit)
    ? size.amount * unitToBase(size.unit) / unitToBase(it.usageUnit) : null;
}
function costUsageOptions(it, st) {
  const units = calcRateUnits({ ...st, size: it.packageSize || st.size });
  const stockUnit = costUnitKey(st.unit), usageUnit = costUnitKey(it.usageUnit);
  if (!units.some(u => u.value === stockUnit)) units.push({ label: unitLabel(stockUnit), value: stockUnit });
  if (usageUnit && !units.some(u => u.value === usageUnit)) units.push({ label: unitLabel(usageUnit), value: usageUnit });
  return units;
}
function costAutoRateHtml(it) {
  const area = document.getElementById("t_material_area")?.value;
  const result = materialRateFromArea(it, area);
  return result ? `${fmtNum(result.qty)} ${unitLabel(result.unit)} ÷ ${fmtNum(result.areaRai)} ไร่ = ${result.text}`
    : Number(area) > 0 ? "ยังไม่มีปริมาณในหน่วยซีซีหรือกิโลกรัม" : "ยังไม่ระบุพื้นที่สำหรับคำนวณต่อไร่";
}
App.costRateRefresh = function () {
  const multi = typeof TaskWizard !== 'undefined' && TaskWizard.active() && TaskWizard.usesPlots();
  const label = document.getElementById('t_status')?.value === 'planned' ? 'ปริมาณตามแผน' : 'ปริมาณที่ใช้จริง';
  document.querySelectorAll('.ci-quantity-label').forEach(el => { el.textContent = label + (multi ? ' (รวมทุกแปลง)' : ''); });
  taskCostItems.forEach((it, i) => {
    const out = document.getElementById("ciAutoRate_" + i);
    if (out) out.textContent = costAutoRateHtml(it);
  });
  const fields = document.getElementById("materialAreaFields");
  if (fields) {
    fields.hidden = !taskCostItems.some(it => it.stockId || ["chemical", "fertilizer", "seed", "materials"].includes(it.category));
    const input = document.getElementById("t_material_area");
    if (input) input.disabled = fields.hidden;
  }
};
App.costAreaSetPlot = function (keepValue = false) {
  const input = document.getElementById("t_material_area");
  if (!input) return;
  const plotId = document.getElementById("t_scope_plot")?.checked ? document.getElementById("t_plot")?.value : "";
  if (!keepValue) input.value = (plotId ? plotById(S, plotId)?.sizeRai : "") || "";
  input.dataset.ready = "yes";
  input.dataset.plotId = plotId || "";
  App.costRateRefresh();
};
App.costUseMeasured = function (i) {
  const it = taskCostItems[i], st = it?.stockId ? stockById(S, it.stockId) : null;
  const size = parseStockSize(st?.size);
  if (!size || !sizeFamily(size.unit)) return;
  it.packageSize = st.size;
  it.usageUnit = defaultCalcUnit(st);
  it.usageQty = Number(((Number(it.qty) || 0) * costUsageFactor(it, st)).toFixed(8));
  it.totalCost = costTotal(it);
  App.costRender();
};
function costEditableAvail(stockId, rowIndex) {
  const st = stockById(S, stockId);
  if (!st) return 0;
  const mode = costStockMode(taskCostItems[rowIndex]);
  if (mode === "record") return Infinity;
  const actual = stockAvailableForMode(S, stockId, mode, taskEditingId);
  const original = taskOriginalStockQty(stockId);
  const usedByOtherRows = taskCostItems.reduce((sum, row, idx) => {
    if (idx === rowIndex || !row || row.stockId !== stockId) return sum;
    return sum + (costStockMode(row) === "package" ? Math.ceil(Number(row.qty) || 0) : (Number(row.qty) || 0));
  }, 0);
  return rndQty(Math.max(0, actual + original - usedByOtherRows));
}
/* รายการสต็อกใน picker (กรองตามคำค้น) */
function stockPickItemsHtml(i) {
  const it = taskCostItems[i];
  if (!it) return "";
  const q = (taskStockQueries[i] || "").trim().toLowerCase();
  /* เอาเฉพาะรายการที่มีของ (ยาหมดไม่โชว์ในตัวเลือกตัดสต็อก) */
  const list = S.stock.filter(x => {
    const avail = stockAvailable(S, x.id, taskEditingId) + taskOriginalStockQty(x.id);
    if (avail <= 0 && it.stockId !== x.id && costStockMode(it) !== "record") return false;
    return !q || x.name.toLowerCase().includes(q) || (x.code || "").toLowerCase().includes(q) || x.unit.toLowerCase().includes(q) || (x.category || "").toLowerCase().includes(q);
  });
  if (!list.length) return `<div class="muted" style="font-size:.72rem;padding:6px 2px">${q ? "ไม่พบรายการที่ค้นหา" : "ยังไม่มีของในสต็อก — ไปรับของเข้าก่อน"}</div>`;
  return list.map(x => {
    const open = rndQty(x.openQty);
    const avail = costEditableAvail(x.id, i);
    const out = stockAvailable(S, x.id, taskEditingId) + taskOriginalStockQty(x.id) <= 0;
    const sel = it.stockId === x.id;
    const original = taskOriginalStockQty(x.id);
    const sub = original > 0
      ? `แก้ได้ ${fmtNum(avail)} ${esc(x.unit)} (รวมของเดิม ${fmtNum(original)})`
      : `ยังไม่เปิด ${fmtNum(x.qty)} ${esc(x.unit)}${open > 0 ? ` · เปิดแล้ว ${esc(costOpenedAmount(x, open))}` : ""}`;
    return `<button type="button" class="stock-pick-item ${sel ? "selected" : ""} ${out ? "out" : ""}" onclick="App.costSet(${i}, 'stockId', '${x.id}')" ${sel ? `title="กดอีกครั้งเพื่อเอารายการนี้ออก"` : ""}>
      <span class="sp-name">${esc(x.name)}<small>${esc(x.size || 'ยังไม่ระบุขนาด')}${x.code ? ` · ${esc(x.code)}` : ''}</small></span>${sel ? `<span class="sp-x">✕</span>` : (out ? `<span class="sp-out">ยาหมด</span>` : `<span class="sp-sub">${sub}</span>`)}
    </button>`;
  }).join("");
}
function costAvailInfo(it, rowIndex) {
  if (!it || !it.stockId) return null;
  const st = stockById(S, it.stockId);
  if (!st) return null;
  const avail = costEditableAvail(it.stockId, rowIndex);
  const original = taskOriginalStockQty(it.stockId);
  const need = Number(it.qty) || 0;
  const mode = costStockMode(it);
  const unit = st.unit || it.unit || "";
  if (mode === "record") return { st, avail, need, unit, msg: "บันทึกรายการและต้นทุนไว้ก่อน โดยยังไม่จองหรือตัดสต็อก", over: false };
  const neededStock = mode === "package" ? Math.ceil(need) : need;
  const planned = document.getElementById('t_status')?.value === 'planned';
  let msg = original > 0
    ? `แก้ได้ไม่เกิน ${fmtNum(avail)} ${unit} (รวมของเดิมในกิจกรรมนี้ ${fmtNum(original)} ${unit})`
    : mode === "package" ? `${planned ? 'จอง' : 'จะตัด'} ${fmtNum(neededStock)} ${unit} จากสต็อกหลัก${planned ? ' · ยังไม่ตัดของ' : ''}` : mode === "open" ? `ใช้ยอดที่เปิดแล้วได้ไม่เกิน ${costOpenedAmount(st, avail)}` : `ใช้ได้ไม่เกิน ${costOpenedAmount(st, avail)}`;
  let over = false;
  if (avail <= 0) {
    msg = `"${st.name}" หมดแล้ว — ไม่มี ${unit} เหลือในสต็อก`;
    over = true;
  } else if (neededStock - avail > 1e-9) {
    msg = `จำนวนเกิน — ใช้ได้ไม่เกิน ${fmtNum(avail)} ${unit}`;
    over = true;
  }
  return { st, avail, need, unit, msg, over };
}
function costLimitHtml(i, it) {
  const info = costAvailInfo(it, i);
  if (!info) return "";
  return `<div class="stock-limit ${info.over ? "is-error" : ""}" id="ciLimit_${i}">${ic(info.over ? "alert" : "info")} ${esc(info.msg)}</div>`;
}
function costCategoryUsesStock(category) {
  const key = String(category || "other");
  if (["chemical", "fertilizer", "seed", "materials"].includes(key)) return true;
  const cat = costCatMap(S)[key];
  const label = cat ? cat.label : "";
  return /(ยา|ปุ๋ย|เคมี|สาร|เมล็ด|พันธุ์|วัสดุ|อุปกรณ์)/.test(label);
}
function costStockPickerHtml(i, it) {
  const show = !!(it && (it.stockId || it.showStockPicker));
  if (!show) return "";
  const selected = it.stockId ? stockById(S, it.stockId) : null;
  if (selected && !it.showStockPicker) return `<div class="cost-selected-stock"><strong>${esc(selected.name)}</strong><span>${esc(selected.size || "ยังไม่ระบุขนาดบรรจุ")}${selected.code ? ` · ${esc(selected.code)}` : ""}</span><button type="button" class="btn btn-sm btn-outline" onclick="App.costShowStock(${i})">${ic("pencil")} เปลี่ยนสินค้า</button></div>`;
  return `<div class="stock-picker">
    <input class="sp-search" type="text" placeholder="ค้นหาปุ๋ย/ยา/เมล็ด..." value="${esc(taskStockQueries[i] || "")}" oninput="App.costStockQuery(${i}, this.value)">
    <div class="stock-pick-list" id="stockPickList_${i}">${stockPickItemsHtml(i)}</div>
  </div>
  <div class="hint">เลือกสินค้าเพื่อดูขนาดบรรจุ ราคา และวิธีตัดสต็อก</div>`;
}
function costSourceHtml(i, it) {
  const usingStock = !!it.stockId || !!it.showStockPicker;
  return `<div class="cost-source" role="group" aria-label="แหล่งรายการ">
    <button type="button" class="${usingStock ? "" : "active"}" onclick="App.costUseExternal(${i})">${ic("pencil")} พิมพ์เอง · ไม่ตัดสต็อก</button>
    <button type="button" class="${usingStock ? "active" : ""}" onclick="App.costShowStock(${i})">${ic("box")} เลือกจากสต็อก</button>
  </div>`;
}
function costExternalUnitHtml(i, it) {
  if (!costCategoryUsesStock(it.category)) return `<input class="ci-unit" value="${esc(it.unit || '')}" placeholder="หน่วยที่ใช้" oninput="App.costSet(${i}, 'unit', this.value)">`;
  const current = it.unit || '';
  const choices = ['', 'ซีซี', 'ลิตร', 'กรัม', 'กก', 'ต้น', 'เมล็ด', 'ชิ้น', 'เมตร'];
  if (current && !choices.includes(current)) choices.push(current);
  return `<select class="ci-unit" onchange="App.costSet(${i}, 'unit', this.value)">${choices.map(u=>`<option value="${esc(u)}" ${u===current?'selected':''}>${esc(u ? unitLabel(u) : 'เลือกหน่วย')}</option>`).join('')}</select>`;
}
App.costShowStock = function (i) {
  if (!taskCostItems[i]) return;
  taskCostItems[i].source = "stock";
  taskCostItems[i].showStockPicker = true;
  App.costRender();
};
App.costUseExternal = function (i) {
  const it = taskCostItems[i];
  if (!it) return;
  /* เก็บชื่อ จำนวน หน่วย และราคาที่พิมพ์ไว้ เพื่อเปลี่ยนจากสต็อกเป็นรายการนอกสต็อกได้ทันที */
  if (it.stockId) it.externalPriceMode = "unit";
  it.stockId = "";
  it.source = "external";
  it.showStockPicker = false;
  delete it.priceMode;
  if (it.usageUnit) {
    const factor = costUsageFactor(it, { unit: it.unit });
    if (factor) {
      it.externalPriceMode = "package";
      it.externalPackQty = factor;
      it.externalPackUnit = it.usageUnit;
      it.externalPackPrice = Number(it.unitCost) || 0;
    }
    it.qty = it.usageQty;
    it.unit = it.usageUnit;
    if (factor) it.unitCost = Number(it.unitCost) / factor;
    delete it.usageQty; delete it.usageUnit; delete it.packageSize;
  }
  it.calcUnit = ""; it.calcArea = ""; it.calcRate = "";
  it.totalCost = costTotal(it);
  App.costRender();
};
/* พิมพ์ค้นหาสต็อก -> อัปเดตเฉพาะ list ของรายการนั้น (ไม่ rebuild = พิมพ์ต่อเนื่องได้) */
App.costStockQuery = function (i, v) {
  taskStockQueries[i] = v;
  const el = document.getElementById("stockPickList_" + i);
  if (el) el.innerHTML = stockPickItemsHtml(i);
};
/* เปิด/ปิดกล่องบันทึกค่าใช้จ่าย / ตัดสต็อก */
App.taskToggleCost = function () {
  const on = document.getElementById("t_usecost").checked;
  const box = document.getElementById("costBox");
  if (box) box.style.display = on ? "" : "none";
  if (on) App.costRender();
};
/* เปิด/ปิดกล่องบันทึกการเก็บเกี่ยว */
App.taskToggleHarvest = function () {
  const on = document.getElementById("t_useharvest").checked;
  if (on && document.getElementById('t_useincome')) {
    document.getElementById('t_useincome').checked=false;
    document.getElementById('incomeBox').hidden=true;
  }
  const box = document.getElementById("harvestBox");
  if (box) box.style.display = on ? "" : "none";
  if (on) App.taskCalcHarvest();
};
App.taskToggleIncome = function () {
  const on=document.getElementById('t_useincome').checked;
  document.getElementById('incomeBox').hidden=!on;
  if(on){document.getElementById('t_useharvest').checked=false;App.taskToggleHarvest();}
  if(typeof ConceptWorkflows!=='undefined')ConceptWorkflows.formSummary();
};
/* render รายการค่าใช้จ่ายทั้งหมดลงกล่อง */
App.costRender = function () {
  const list = document.getElementById("costItemsList");
  if (!list) return;
  list.innerHTML = taskCostItems.map((it, i) => {
    const st = it.stockId ? stockById(S, it.stockId) : null;
    /* โหมดราคาต่อหน่วย: ต้นทุน / ราคาขาย / พิมพ์เอง — ตอนแก้ไขงาน เดาโหมดจากราคาที่บันทึกไว้ */
    let priceMode = it.priceMode;
    if (!priceMode && st) {
      const v = Number(it.unitCost) || 0;
      priceMode = v === (Number(st.avgCost) || 0) ? "cost" : ((st.memberPrice && v === (Number(st.memberPrice) || 0)) ? "member" : ((st.salePrice && v === (Number(st.salePrice) || 0)) ? "sale" : "custom"));
    }
    if (!priceMode) priceMode = "custom";
    return `
    <div class="usage-row" data-ci="${i}">
      <div class="usage-row-head">
        <strong>รายการที่ ${i + 1}</strong>
        <button type="button" class="btn btn-sm btn-danger-soft" onclick="App.costRemove(${i})">${ic("trash")} ลบ</button>
      </div>
      <div class="cost-source-fields">
        <div class="field cost-category"><label>ประเภทค่าใช้จ่าย</label><select aria-label="ประเภทค่าใช้จ่ายรายการที่ ${i+1}" onchange="App.costSet(${i}, 'category', this.value)">
          ${allCostCats(S).map(c => `<option value="${c.key}" ${(it.category || "other") === c.key ? "selected" : ""}>${c.label}</option>`).join("")}
        </select></div>
        <div class="field"><label>แหล่งรายการ</label>${costSourceHtml(i, it)}${costStockPickerHtml(i, it)}</div>
      </div>
      ${it.stockId ? `<details ${!sizeFamily(parseStockSize(st?.size)?.unit) ? "open" : ""}><summary>คำนวณจากอัตราต่อไร่ / ขนาดบรรจุ</summary>${calcBoxHtml(i, it)}</details>` : ""}
      ${it.stockId ? costStockActionHtml(i, it, st) : ""}
      ${!it.stockId ? `<div class="cost-external-note">${ic("info")} ${it.showStockPicker ? "ยังไม่ได้เลือกสินค้า" : "รายการนอกสต็อก · บันทึกค่าใช้จ่ายเท่านั้น"}</div>` : ""}
      <div class="field"><label>ชื่อรายการ / รายละเอียด</label>
        <input class="ci-name" value="${esc(it.name || "")}" placeholder="เช่น แมนโคเซบ, ปุ๋ยสูตร 15-15-15" oninput="App.costSet(${i}, 'name', this.value)">
      </div>
      ${st && !it.usageUnit && sizeFamily(parseStockSize(st.size)?.unit) ? `<button type="button" class="btn btn-sm btn-outline" onclick="App.costUseMeasured(${i})">${ic("pencil")} กรอกเป็น ${esc(defaultCalcUnit(st))} · คิดเงินตามที่ใช้</button>` : ""}
      <div class="form-row-2">
        <div class="field"><label class="ci-quantity-label">${document.getElementById('t_status')?.value === 'planned' ? 'ปริมาณตามแผน' : 'ปริมาณที่ใช้จริง'}</label><input class="ci-qty" type="number" min="0" step="any" value="${it.usageUnit ? (it.usageQty ?? "") : (it.qty || "")}" oninput="App.costSet(${i}, '${it.usageUnit ? "usageQty" : "qty"}', this.value)">
          ${costLimitHtml(i, it)}
        </div>
        <div class="field"><label>หน่วย</label>${st && it.usageUnit ? `<select class="ci-unit" onchange="App.costSet(${i}, 'usageUnit', this.value)">${costUsageOptions(it, st).map(u => `<option value="${esc(u.value)}" ${costUnitKey(it.usageUnit) === u.value ? "selected" : ""}>${esc(u.label)}</option>`).join("")}</select>` : costExternalUnitHtml(i, it)}</div>
      </div>
      ${st && it.usageUnit ? `<div class="hint">ขนาด ${esc(it.packageSize)} / ${esc(st.unit)} · คิดเงินตามปริมาณที่ระบุ</div>` : ""}
      ${st || ["chemical", "fertilizer", "seed", "materials"].includes(it.category) ? `<div class="field"><label>เฉลี่ยต่อไร่ (คำนวณอัตโนมัติ)</label><output class="cost-auto-rate" id="ciAutoRate_${i}" aria-live="polite">${esc(costAutoRateHtml(it))}</output></div><details><summary>อัตราที่ระบุเอง (ถ้ามี)</summary><div class="field"><label>อัตราที่ระบุ</label><input class="ci-usage-rate" value="${esc(it.rate || "")}" maxlength="240" placeholder="เช่น 20 ซีซี/น้ำ 20 ลิตร" oninput="App.costSet(${i}, 'rate', this.value)"></div></details>` : ""}
      ${!st && !it.showStockPicker ? `<label class="ph-check"><input type="checkbox" ${materialIsSupported(it)?"checked":""} onchange="App.costSupported(${i},this.checked)"> ได้รับสนับสนุน · เราไม่เสียค่าใช้จ่าย</label>` : ""}
      ${materialIsSupported(it)?`<div class="field"><label>ผู้สนับสนุน / ที่มา (ไม่บังคับ)</label><input value="${esc(it.sponsor || '')}" maxlength="150" oninput="App.costSet(${i}, 'sponsor', this.value)"></div>`:""}
      <div class="form-row-2" ${materialIsSupported(it)?'hidden':''}>
        ${!st ? `<div class="field"><label>วิธีคิดค่าใช้จ่าย</label><select class="ci-external-mode" onchange="App.costSet(${i}, 'externalPriceMode', this.value)">
          <option value="package" ${it.externalPriceMode === "package" ? "selected" : ""}>คำนวณจากราคาขวด/ถุง</option>
          <option value="total" ${it.externalPriceMode === "total" ? "selected" : ""}>ระบุค่าใช้จ่ายรวมเอง</option>
          <option value="unit" ${!it.externalPriceMode || it.externalPriceMode === "unit" ? "selected" : ""}>ราคาต่อหน่วยที่ใช้</option>
        </select></div>` : ""}
        ${!st && it.externalPriceMode === "package" ? `<div class="field"><label>ปริมาณบรรจุต่อขวด/ถุง</label><input class="ci-pack-qty" type="number" min="0.000001" step="any" value="${esc(it.externalPackQty ?? "")}" oninput="App.costSet(${i}, 'externalPackQty', this.value)"></div><div class="field"><label>หน่วยขนาดบรรจุ</label><select class="ci-pack-unit-select" onchange="App.costSet(${i}, 'externalPackUnit', this.value)">${costExternalPackUnits(it)}</select></div><div class="field"><label>ราคาต่อขวด/ถุง (บาท)</label><input class="ci-pack-price" type="number" min="0" step="0.01" value="${esc(it.externalPackPrice ?? "")}" oninput="App.costSet(${i}, 'externalPackPrice', this.value)"></div>` : !st && it.externalPriceMode === "total" ? `<div class="field"><label>ค่าใช้จ่ายรวมของรายการนี้ (บาท)</label><input class="ci-external-total" type="number" min="0" step="0.01" value="${esc(it.externalTotal ?? "")}" oninput="App.costSet(${i}, 'externalTotal', this.value)"></div>` : `<div class="field"><label>${st ? `ราคาต่อ ${esc(st.unit)} (บาท)` : `ราคาต่อ <span class="ci-price-unit">${esc(it.unit || "หน่วยที่ใช้")}</span> (บาท)`}</label>
          ${st ? `
          <select class="ci-pricemode" onchange="App.costPriceMode(${i}, this.value)" title="เลือกใช้ราคาไหนคำนวณต้นทุน">
            <option value="cost" ${priceMode === "cost" ? "selected" : ""}>${Number(st.avgCost) > 0 ? `ต้นทุน (${fmtMoney(st.avgCost)} บาท)` : 'ยังไม่ระบุต้นทุน'}</option>
            ${priceMode === "sale" ? `<option value="sale" selected>ราคาขายเดิมที่บันทึก (${fmtMoney(it.unitCost)} บาท)</option>` : ""}
            ${priceMode === "member" ? `<option value="member" selected>ราคาลูกค้าเดิมที่บันทึก (${fmtMoney(it.unitCost)} บาท)</option>` : ""}
            <option value="custom" ${priceMode === "custom" ? "selected" : ""}>พิมพ์เอง…</option>
          </select>` : ""}
          <input class="ci-price" aria-label="ราคาต่อหน่วย (บาท)" type="number" min="0" step="any" value="${it.unitCost ?? ""}" ${(st && priceMode !== "custom") ? "readonly" : ""} oninput="App.costSet(${i}, 'unitCost', this.value)">
        </div>`}
        <div class="field"><label>ค่าใช้จ่ายที่คำนวณได้ (บาท)</label><input class="ci-total cost-calculated-total" aria-label="ค่าใช้จ่ายที่คำนวณได้ (บาท)" type="text" readonly value="${it.totalCost ?? 0}"></div>
      </div>
      ${st ? `<p class="cost-price-warning" role="status" ${costPriceMissing(it) ? '' : 'hidden'}>ยังไม่ระบุต้นทุน · เลือกพิมพ์เองและระบุราคา หากไม่มีค่าใช้จ่ายให้ระบุ 0 โดยตั้งใจ</p>` : ''}
      ${!st ? `<output class="cost-auto-rate ci-cost-equation" aria-live="polite">${esc(costExternalEquation(it))}</output>` : ""}
    </div>`;
  }).join("");
  labelFormFields(list);
  App.costSum();
  App.costRateRefresh();
  taskCostItems.forEach((it, i) => {
    checkStockWarn(i, it, document.querySelector(`[data-ci="${i}"]`));
    /* รีเฟรชผลลัพธ์คำนวณ (เช่น หลังกรอกขนาดสินค้าแล้ว rebuild) */
    if (!it.usageUnit && it.stockId && ((Number(it.calcArea) || 0) > 0 || (Number(it.calcRate) || 0) > 0)) {
      App.costCalcInput(i, "unit", it.calcUnit);
    }
  });
};
/* ---- คำนวณการใช้ตามพื้นที่ (เช่น ฉีดยา 4 ไร่ × 100 ซีซี/ไร่ = 0.4 ขวด) ---- */
function calcRateUnits(st) {
  const sz = st ? parseStockSize(st.size) : null;
  const fam = sz ? sizeFamily(sz.unit) : null;
  if (fam === "volume") return [{ label: "ซีซี (มล.)", value: "ซีซี" }, { label: "ลิตร", value: "ลิตร" }];
  if (fam === "mass") return [{ label: "กรัม", value: "กรัม" }, { label: "กก.", value: "กก" }];
  return [{ label: (st && st.unit) || "หน่วย", value: (st && st.unit) || "" }];
}
function defaultCalcUnit(st) {
  const fam = st ? sizeFamily(parseStockSize(st.size) && parseStockSize(st.size).unit) : null;
  if (fam === "volume") return "ซีซี";
  if (fam === "mass") return "กก";
  return st ? st.unit : "";
}
function costUnitKey(u) {
  return sizeFamily(u) === "volume" && unitToBase(u) === 1 ? "ซีซี" : u;
}
function unitLabel(u) {
  const key = costUnitKey(u);
  return ({ "ซีซี": "ซีซี (มล.)", "ลิตร": "ลิตร", "กรัม": "กรัม", "กก": "กก." })[key] || u;
}
function stockUnitNeedsSize(st) {
  if (!st) return false;
  const unit = String(st.unit || "").trim().replace(/\.+$/, "");
  return !!unit && !sizeFamily(unit);
}
/* คำนวณจำนวนที่ใช้ (หน่วยสต็อก) จากพื้นที่+อัตรา — คืน null ถ้ายังกรอกไม่ครบหรือหน่วยไม่ตรง */
function computeStockUsage(i) {
  const it = taskCostItems[i];
  if (!it || !it.stockId) return null;
  const st = stockById(S, it.stockId);
  if (!st) return null;
  const area = Number(it.calcArea) || 0;
  const rate = Number(it.calcRate) || 0;
  if (area <= 0 || rate <= 0) return null;
  const rateUnit = it.calcUnit || defaultCalcUnit(st);
  const rateLabel = unitLabel(rateUnit);
  const sz = parseStockSize(it.packageSize || st.size);
  if (sz) {
    const fam = sizeFamily(sz.unit);
    if (!fam || fam !== sizeFamily(rateUnit)) return null; // ขนาดเป็น กก. แต่เลือก ซีซี -> คำนวณไม่ได้
    const totalBase = area * rate * unitToBase(rateUnit);
    const totalInSizeUnit = totalBase / unitToBase(sz.unit);
    const qty = totalInSizeUnit / sz.amount;
    return {
      qty, unit: st.unit,
      totalTxt: `${fmtNum(area)} ไร่ × ${fmtNum(rate)} ${rateLabel}/ไร่ = ${fmtNum(totalInSizeUnit)} ${sz.unit}`,
      summary: `${st.name}: ${fmtNum(area)} ไร่ × ${fmtNum(rate)} ${rateLabel}/ไร่ = ${fmtNum(qty)} ${st.unit}`
    };
  }
  if (stockUnitNeedsSize(st)) return null;
  // ไม่มีขนาดสินค้า -> อัตราเป็นหน่วยสต็อกตรงๆ (เช่น 0.25 ขวด/ไร่)
  const qty = area * rate;
  return {
    qty, unit: st.unit,
    totalTxt: `${fmtNum(area)} ไร่ × ${fmtNum(rate)} ${rateLabel}/ไร่`,
    summary: `${st.name}: ${fmtNum(area)} ไร่ × ${fmtNum(rate)} ${rateLabel}/ไร่ = ${fmtNum(qty)} ${st.unit}`
  };
}
/* กล่องคำนวณ (แสดงเมื่อเลือกรายการสต็อกแล้ว) */
function calcBoxHtml(i, it) {
  const st = stockById(S, it.stockId);
  if (!st) return "";
  const multi = typeof TaskWizard !== 'undefined' && TaskWizard.active() && TaskWizard.usesPlots();
  if (multi) it.calcArea = document.getElementById('t_material_area')?.value || '';
  const sz = parseStockSize(st.size);
  const known = !!sz && !!sizeFamily(sz.unit); // รู้ขนาดแล้ว (เช่น 1,000 ซีซี/ขวด)
  const units = calcRateUnits(st);
  const cur = costUnitKey(it.calcUnit || defaultCalcUnit(st));
  return `
    <div class="calc-box" id="calcBox_${i}">
      <div class="calc-title">${ic("calculator")} คำนวณการใช้ตามพื้นที่</div>
      ${known
        ? `<div class="hint" style="margin-bottom:6px">ขนาด ${esc(st.size)} / 1 ${esc(st.unit)} — แก้ได้ที่หน้า สต็อก</div>`
        : `
      <div class="row" style="gap:6px;margin-bottom:8px">
        <div class="grow field" style="margin:0"><label>ขนาดต่อ 1 ${esc(st.unit)}</label><input class="ci-szamt" type="number" min="0" step="0.1" value="${it.calcSizeAmt || ""}" placeholder="เช่น 1000" oninput="App.costCalcSize(${i}, this.value)"></div>
        <div class="field" style="margin:0"><label>หน่วย</label><select class="ci-szunit" onchange="App.costCalcSize(${i}, null, this.value)">
          ${[["ซีซี (มล.)", "ซีซี"], ["ลิตร", "ลิตร"], ["กรัม", "กรัม"], ["กก.", "กก"]].map(u => `<option value="${u[1]}" ${costUnitKey(it.calcSizeUnit || "ซีซี") === u[1] ? "selected" : ""}>${u[0]}</option>`).join("")}
        </select></div>
      </div>
      <button type="button" class="btn btn-sm btn-outline calc-size-save" onclick="App.costSaveCalcSize(${i})">${ic("save")} บันทึกขนาดนี้</button>
      <div class="hint" style="margin-top:6px;margin-bottom:8px">กรอกให้ครบก่อน เช่น 1 ลิตร หรือ 100 ซีซี แล้วค่อยกดบันทึกขนาดนี้</div>`}
      <div class="form-row-2">
        <div class="field"><label>พื้นที่ (ไร่)</label><input class="ci-area" type="number" min="0" step="any" ${multi?'readonly':''} value="${it.calcArea || ""}" placeholder="เช่น 4" oninput="App.costCalcInput(${i}, 'area', this.value)"></div>
        <div class="field"><label>ใช้ต่อไร่</label>
          <div class="row" style="gap:6px">
            <input class="ci-rate" type="number" min="0" step="0.1" value="${it.calcRate || ""}" placeholder="เช่น 100" style="flex:1" oninput="App.costCalcInput(${i}, 'rate', this.value)">
            <select class="ci-ratunit" style="width:auto;flex-shrink:0" onchange="App.costCalcInput(${i}, 'unit', this.value)">
              ${units.map(u => `<option value="${esc(u.value)}" ${cur === u.value ? "selected" : ""}>${esc(u.label)}</option>`).join("")}
            </select>
          </div>
        </div>
      </div>
      <div class="calc-result" id="calcResult_${i}"><div class="hint">${known ? "กรอกพื้นที่และอัตราใช้เพื่อคำนวณจำนวนที่ใช้ — จำนวนจะถูกกรอกและตัดสต็อกอัตโนมัติ" : "กรอกขนาดสินค้าให้ครบ แล้วกดบันทึกขนาดนี้ก่อนคำนวณจำนวนใช้"}</div></div>
    </div>`;
}
App.costCalcInput = function (i, field, value) {
  const it = taskCostItems[i];
  if (!it) return;
  if (field === "area") it.calcArea = value;
  else if (field === "rate") it.calcRate = value;
  else it.calcUnit = value;
  if (typeof TaskWizard !== 'undefined' && TaskWizard.active() && TaskWizard.usesPlots()) it.calcArea = document.getElementById('t_material_area')?.value || '';
  const r = computeStockUsage(i);
  const res = document.getElementById("calcResult_" + i);
  if (res) {
    res.innerHTML = r && r.qty > 0
      ? `<b>${esc(r.totalTxt)} = <span class="calc-amt">${fmtNum(r.qty)} ${esc(r.unit)}</span></b><div class="hint">${esc(r.summary)}</div>`
      : `<div class="hint">${it.stockId && stockUnitNeedsSize(stockById(S, it.stockId)) ? "กรอกขนาดสินค้าให้ครบ แล้วกดบันทึกขนาดนี้ก่อนคำนวณจำนวนใช้" : "กรอกพื้นที่และอัตราใช้เพื่อคำนวณจำนวนที่ใช้ — จำนวนจะถูกกรอกและตัดสต็อกอัตโนมัติ"}</div>`;
  }
  if (r && r.qty > 0) {
    const areaInput = document.getElementById("t_material_area");
    if (areaInput && !areaInput.readOnly) areaInput.value = it.calcArea;
    it.rate = `${fmtNum(it.calcRate)} ${unitLabel(it.calcUnit || defaultCalcUnit(stockById(S, it.stockId)))}/ไร่`;
    const rateInput = document.querySelector(`[data-ci="${i}"] .ci-usage-rate`);
    if (rateInput) rateInput.value = it.rate;
    it.qty = r.qty;
    it.unit = r.unit;
    if (it.usageUnit) it.usageQty = Number((r.qty * costUsageFactor(it, stockById(S, it.stockId))).toFixed(8));
    App.costSet(i, "qty", r.qty);
  }
};
/* กรอกขนาดสินค้าที่กล่องคำนวณ (กรณีสินค้ายังไม่ตั้งขนาด) — เก็บชั่วคราวก่อน รอให้ผู้ใช้กดบันทึก */
App.costCalcSize = function (i, amt, unit) {
  const it = taskCostItems[i];
  if (!it || !it.stockId) return;
  if (amt !== null && amt !== undefined) it.calcSizeAmt = amt;
  if (unit) it.calcSizeUnit = unit;
  const res = document.getElementById("calcResult_" + i);
  if (res) {
    res.innerHTML = `<div class="hint">กรอกขนาดสินค้าให้ครบ แล้วกดบันทึกขนาดนี้ก่อนคำนวณจำนวนใช้</div>`;
  }
};
App.costSaveCalcSize = function (i) {
  const it = taskCostItems[i];
  if (!it || !it.stockId) return;
  const st = stockById(S, it.stockId);
  if (!st) return;
  const val = Number(it.calcSizeAmt) || 0;
  const sizeUnit = it.calcSizeUnit || "ซีซี"; // ค่าเริ่มต้น ซีซี
  const input = document.querySelector(`[data-ci="${i}"] .ci-szamt`);
  if (val <= 0) {
    if (input) {
      setModalFieldError(input, `กรุณากรอกขนาดต่อ 1 ${st.unit}`);
      input.focus();
    }
    return;
  }
  st.size = fmtNum(val) + " " + costUnitKey(sizeUnit);
  saveState(S);
  it.calcSizeAmt = "";
  it.calcSizeUnit = "";
  it.calcUnit = defaultCalcUnit(st);
  it.packageSize = st.size;
  it.usageUnit = defaultCalcUnit(st);
  it.usageQty = Number(((Number(it.qty) || 0) * costUsageFactor(it, st)).toFixed(8));
  App.costRender();
  toast(`บันทึกขนาด "${st.size}" ให้ ${st.name} แล้ว — ครั้งหน้าคำนวณได้เลย`);
};
/* เพิ่มรายการว่าง */
function costExternalPackUnits(it) {
  const units = ["", "ซีซี", "ลิตร", "กรัม", "กก"];
  if (it.externalPackUnit && !units.includes(it.externalPackUnit)) units.push(it.externalPackUnit);
  return units.map(u => `<option value="${esc(u)}" ${(it.externalPackUnit || "") === u ? "selected" : ""}>${esc(u ? unitLabel(u) : `ตามหน่วยที่ใช้${it.unit ? " (" + it.unit + ")" : ""}`)}</option>`).join("");
}
function costExternalPackageError(it) {
  if (!Number.isFinite(Number(it.qty)) || !(Number(it.qty) > 0)) return [".ci-qty", "ระบุปริมาณที่ใช้มากกว่า 0"];
  if (!String(it.unit || "").trim()) return [".ci-unit", "ระบุหน่วยที่ใช้ เช่น ซีซี หรือ กรัม"];
  if (!Number.isFinite(Number(it.externalPackQty)) || !(Number(it.externalPackQty) > 0)) return [".ci-pack-qty", "ระบุปริมาณบรรจุมากกว่า 0"];
  if (externalPackageSizeInUsageUnit(it) === null) return [".ci-pack-unit-select", "หน่วยที่ใช้กับขนาดบรรจุต้องเป็นชนิดเดียวกัน เช่น ซีซีกับลิตร หรือกรัมกับกิโลกรัม"];
  if (it.externalPackPrice === "" || it.externalPackPrice == null || !Number.isFinite(Number(it.externalPackPrice)) || Number(it.externalPackPrice) < 0) return [".ci-pack-price", "ระบุราคาต่อขวด/ถุง (ใส่ 0 ได้)"];
  return null;
}
function costExternalEquation(it) {
  if(materialIsSupported(it))return "ได้รับสนับสนุน · จ่ายจริง 0 บาท · ไม่ตัดสต็อก";
  if (it.externalPriceMode === "package") {
    const error = costExternalPackageError(it);
    if (error) return error[1];
    const size = externalPackageSizeInUsageUnit(it);
    const conversion = size !== Number(it.externalPackQty) ? `${fmtNum(it.externalPackQty)} ${unitLabel(it.externalPackUnit)} = ${fmtNum(size)} ${unitLabel(it.unit)} · ` : "";
    return `${conversion}${fmtNum(it.qty)} ${unitLabel(it.unit)} ÷ ${fmtNum(size)} ${unitLabel(it.unit)} × ${fmtMoney(it.externalPackPrice)} บาท = ${fmtMoney(costTotal(it))} บาท`;
  }
  if (it.externalPriceMode === "total") return `ค่าใช้จ่ายรวม ${fmtMoney(costTotal(it))} บาท · ไม่ตัดสต็อก`;
  return `${fmtNum(it.qty || 0)} ${it.unit || "หน่วย"} × ${Number(it.unitCost) || 0} บาท/${it.unit || "หน่วย"} = ${fmtMoney(costTotal(it))} บาท`;
}
App.costSupported = function(i,on){
  const it=taskCostItems[i];if(!it || it.stockId)return;
  if(on){delete it.areaAllocation;Object.assign(it,materialSupportFields({...it,funding:"supported"}));}
  else{delete it.funding;delete it.sponsor;it.externalTotal="";it.unitCost="";it.totalCost=0;}
  App.costRender();if(typeof TaskWizard!=="undefined")TaskWizard.persist();
};
App.costAdd = function (category) {
  const type=document.getElementById('t_type')?.value;
  category=allCostCats(S).some(c=>c.key===category)?category:({spray:'chemical',fertilize:'fertilizer'}[type] || 'materials');
  taskCostItems.push({ category, externalPriceMode: "total", source: "external", stockId: "", stockMode: "package", name: category==='labor'?'ค่าแรง':'', qty: "", unit: "", unitCost: "", totalCost: 0 });
  App.costRender();
};
App.costRemove = function (i) {
  taskCostItems.splice(i, 1);
  App.costRender();
};
/* อัปเดตค่าในรายการ — อัปเดตเฉพาะ state + ยอดรวม (ไม่ rebuild DOM = พิมพ์ต่อเนื่องได้) */
App.costSet = function (i, field, value) {
  const it = taskCostItems[i];
  if (!it) return;
  /* บล็อกการเลือกของที่หมดสต็อก (qty + openQty = 0) ก่อนตั้งค่า */
  if (field === "stockId" && value && costStockMode(it) !== "record") {
    const chk = stockById(S, value);
    if (chk && stockAvailable(S, value, taskEditingId) + taskOriginalStockQty(value) <= 0) {
      toast(`"${chk.name}" หมดแล้ว — ไม่มีเหลือในสต็อก (ถ้าซื้อนอกสต็อกใช้ช่อง "ชื่อรายการ" แทนได้)`);
      return;
    }
  }
  /* กดรายการที่เลือกอยู่ซ้ำ -> ยกเลิกการเลือก (เอารายการนี้ออก ไม่ต้องลบทั้งแถว) */
  if (field === "stockId" && value === it.stockId) value = "";
  if(field === "stockId" && value){delete it.funding;delete it.sponsor;}
  it[field] = value;
  if (field === "externalPriceMode") {
    if (value === "total" && it.externalTotal == null) it.externalTotal = it.totalCost || "";
    it.totalCost = costTotal(it);
    it.unitCost = Number(it.qty) > 0 ? it.totalCost / Number(it.qty) : 0;
    App.costRender();
    return;
  }
  if (field === "category") {
    if (!it.stockId) it.showStockPicker = false;
    App.costRender();
    return;
  }
  /* เลือก/ยกเลิกรายการสต็อก -> ตั้งค่าเริ่มต้น + rebuild แถว (แสดง/ซ่อนกล่องคำนวณ ปัก highlight) */
  if (field === "stockId") {
    it.showStockPicker = !value;
    delete it.externalPriceMode; delete it.externalPackQty; delete it.externalPackUnit; delete it.externalPackPrice; delete it.externalTotal;
    it.rate = "";
    it.name = ""; it.unit = ""; it.qty = "";
    delete it.usageQty; delete it.usageUnit; delete it.packageSize;
    it.calcSizeAmt = ""; it.calcSizeUnit = "";
    if (value) {
      const item = stockById(S, value);
      if (item) {
        it.source = "stock";
        it.priceMode = "cost"; // เริ่มที่ต้นทุน — เปลี่ยนเป็นราคาขาย/พิมพ์เองได้
        it.unitCost = (Number(item.avgCost) || 0).toFixed(2);
        it.unit = item.unit;
        it.name = item.name;
        const size = parseStockSize(item.size);
        if (size && sizeFamily(size.unit)) {
          it.packageSize = item.size;
          it.usageUnit = defaultCalcUnit(item);
          it.usageQty = "";
        }
        it.calcUnit = defaultCalcUnit(item);
        if (typeof TaskWizard !== 'undefined' && TaskWizard.active() && TaskWizard.usesPlots()) it.stockMode = "content";
        else if (!it.stockMode || it.stockMode === "tracked") it.stockMode = "package";
      }
      it.calcArea = ""; it.calcRate = ""; // เริ่มคำนวณใหม่เมื่อเปลี่ยนรายการ
    } else {
      delete it.priceMode;
      it.stockId = "";
      it.unitCost = ""; it.calcUnit = ""; it.calcArea = ""; it.calcRate = "";
      if (!costCategoryUsesStock(it.category)) it.showStockPicker = false;
    }
    it.totalCost = costTotal(it);
    App.costRender();
    return;
  }
  if (field === "stockMode") {
    it.stockMode = value;
    it.totalCost = costTotal(it);
    App.costRender();
    return;
  }
  if (field === "usageQty" || field === "usageUnit") {
    const factor = costUsageFactor(it, stockById(S, it.stockId));
    if (field === "usageUnit" && factor) it.usageQty = Number(((Number(it.qty) || 0) * factor).toFixed(8));
    it.qty = factor ? Math.max(0, Number(it.usageQty) || 0) / factor : 0;
    it.calcArea = ""; it.calcRate = "";
  }
  const row = document.querySelector(`[data-ci="${i}"]`);
  it.totalCost = costTotal(it);
  if (!it.stockId && ["package", "total"].includes(it.externalPriceMode)) it.unitCost = Number(it.qty) > 0 ? it.totalCost / Number(it.qty) : 0;
  if (row) {
    const equation = row.querySelector(".ci-cost-equation");
    if (equation) equation.textContent = costExternalEquation(it);
    row.querySelectorAll(".ci-pack-unit, .ci-price-unit").forEach(el => { el.textContent = it.unit || "หน่วยที่ใช้"; });
    const packUnits = row.querySelector(".ci-pack-unit-select");
    if (packUnits && field === "unit") packUnits.innerHTML = costExternalPackUnits(it);
    if (!it.stockId && it.externalPriceMode === "package") {
      const input = row.querySelector(".ci-pack-unit-select");
      if (input) input.setCustomValidity(Number(it.externalPackQty) > 0 && String(it.unit || "").trim() && externalPackageSizeInUsageUnit(it) === null ? "หน่วยที่ใช้กับขนาดบรรจุไม่ตรงชนิดกัน" : "");
    }
    const qtyInput = row.querySelector(".ci-qty");
    if (qtyInput && document.activeElement !== qtyInput) qtyInput.value = it.usageUnit ? (it.usageQty ?? "") : (it.qty || "");
    if (field === "usageQty" || field === "usageUnit") {
      row.querySelectorAll(".ci-area, .ci-rate").forEach(input => { input.value = ""; });
      const result = document.getElementById("calcResult_" + i);
      if (result) result.textContent = "";
    }
    row.querySelector(".ci-total").value = it.totalCost ?? 0;
    const action = row.querySelector(".stock-action");
    const st = it.stockId ? stockById(S, it.stockId) : null;
    if (action && st) action.outerHTML = costStockActionHtml(i, it, st);
  }
  App.costSum();
  checkStockWarn(i, it, row);
  App.costRateRefresh();
};
/* เลือกใช้ราคาต่อหน่วยของวัสดุจากสต็อก: ต้นทุน / ราคาทั่วไป / ลูกค้าประจำ / พิมพ์เอง */
App.costPriceMode = function (i, mode) {
  const it = taskCostItems[i];
  if (!it || !it.stockId) return;
  const st = stockById(S, it.stockId);
  if (!st) return;
  it.priceMode = mode;
  const input = document.querySelector(`[data-ci="${i}"] .ci-price`);
  if (mode === "cost") it.unitCost = (Number(st.avgCost) || 0).toFixed(2);
  else if (mode === "sale") it.unitCost = (Number(st.salePrice) || 0).toFixed(2);
  else if (mode === "member") it.unitCost = (Number(st.memberPrice) || 0).toFixed(2);
  else if (mode === "custom" && !(Number(it.unitCost) > 0)) it.unitCost = '';
  if (input) {
    input.value = it.unitCost;
    input.readOnly = mode !== "custom";
    if (mode === "custom") input.focus();
  }
  const row = document.querySelector(`[data-ci="${i}"]`);
  it.totalCost = costTotal(it);
  if (row) row.querySelector(".ci-total").value = it.totalCost ?? 0;
  App.costSum();
  checkStockWarn(i, it, row);
};
/* เตือนเมื่อกรอกจำนวนเกินของในสต็อก (หรือเลือกของที่หมดแล้ว) */
function checkStockWarn(i, it, row) {
  const priceWarning = row?.querySelector('.cost-price-warning');
  if (priceWarning) priceWarning.hidden = !costPriceMissing(it);
  const priceInput = row?.querySelector('.ci-price');
  if (!costPriceMissing(it)) {
    if (priceInput) clearModalFieldError(priceInput);
    const modeInput = row?.querySelector('.ci-pricemode');
    if (modeInput) clearModalFieldError(modeInput);
  }
  const warn = document.getElementById("ciWarn_" + i);
  const limit = document.getElementById("ciLimit_" + i);
  const qtyInput = row ? row.querySelector(".ci-qty") : null;
  const field = qtyInput ? qtyInput.closest(".field") : null;
  const info = costAvailInfo(it, i);
  const msg = info && info.over ? info.msg : "";
  if (limit && info) {
    limit.innerHTML = `${ic(info.over ? "alert" : "info")} ${esc(info.msg)}`;
    limit.classList.toggle("is-error", info.over);
  }
  if (warn) warn.hidden = true;
  if (qtyInput) {
    const factor = it.usageUnit ? costUsageFactor(it, info?.st) : 1;
    qtyInput.max = info && factor && Number.isFinite(info.avail) ? String(info.avail * factor) : "";
    qtyInput.setCustomValidity(msg);
    if (!msg) clearModalFieldError(qtyInput);
  }
  if (field) field.classList.toggle("field-invalid", !!msg);
  return msg;
}
/* อัปเดตยอดรวมต้นทุนทั้งหมด */
App.costSum = function () {
  const total = taskCostItems.reduce((a, it) => a + (Number(it.totalCost) || 0), 0);
  const sum = document.getElementById("costSum");
  const missing = taskCostItems.filter(it => costPriceMissing(it)).length;
  if (sum) sum.textContent = missing ? `${fmtMoney(total)} บาท · ยังขาดราคา ${missing} รายการ` : fmtMoney(total) + " บาท";
};
/* คำนวณรายรับรวมสดๆ (ปริมาณ x ราคา) */
App.taskCalcHarvest = function () {
  const qty = Number(document.getElementById("t_hqty").value) || 0;
  const price = Number(document.getElementById("t_hprice").value) || 0;
  const sum = document.getElementById("harvestSum");
  if (sum) sum.textContent = fmtMoney(Math.round(qty * price)) + " บาท";
};
const WATER_PERIOD_LABELS = {
  morning: "เช้า",
  noon: "กลางวัน",
  evening: "เย็น",
  custom: "กำหนดเอง"
};
const WATER_STATUS_LABELS = {
  planned: "วางแผนไว้",
  done: "ทำแล้ว",
  failed: "ไม่ได้ทำ"
};
const WATER_METHODS = ["ระบบน้ำ", "สปริงเกอร์", "น้ำหยด", "สายยาง", "ร่องน้ำ", "อื่นๆ"];
function defaultWaterSessions() {
  return [
    { period: "morning", start: "06:00", minutes: "", method: "ระบบน้ำ", zone: "", status: "planned" },
    { period: "evening", start: "17:00", minutes: "", method: "ระบบน้ำ", zone: "", status: "planned" }
  ];
}
function addMinutesHHMM(time, minutes) {
  if (!time) return "";
  const m = String(time).match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return time;
  const total = (Number(m[1]) * 60 + Number(m[2]) + Number(minutes || 0)) % 1440;
  const safe = total < 0 ? total + 1440 : total;
  return String(Math.floor(safe / 60)).padStart(2, "0") + ":" + String(safe % 60).padStart(2, "0");
}
function waterZoneMinutes(z) {
  return Number(z && z.defaultMinutes) || 30;
}
function waterZoneRowsForPeriod(plotId, period) {
  const zones = plotWaterZones(plotId);
  const base = ({ morning: "06:00", noon: "12:00", evening: "17:00" })[period] || "";
  let offset = 0;
  return zones.map(z => {
    const minutes = waterZoneMinutes(z);
    const row = {
      zoneId: z.id,
      period,
      start: base ? addMinutesHHMM(base, offset) : "",
      minutes,
      areaRai: Number(z.areaRai) || 0,
      method: z.method || "ระบบน้ำ",
      zone: z.name,
      status: "planned"
    };
    offset += minutes;
    return row;
  });
}
function waterSessionsLookUntouched(rows) {
  const list = Array.isArray(rows) ? rows : [];
  if (!list.length) return true;
  return list.every(w => !w.zoneId && !w.zone && !(Number(w.minutes) || 0));
}
function defaultWaterSessionsForPlot(plotId) {
  return plotWaterZones(plotId).length ? waterZoneRowsForPeriod(plotId, "morning") : defaultWaterSessions();
}
function normalizeTaskWaterSessions(rows) {
  return (Array.isArray(rows) ? rows : [])
    .map(w => ({
      zoneId: String(w.zoneId || "").trim(),
      period: String(w.period || "").trim(),
      start: String(w.start || "").trim(),
      minutes: Number(w.minutes) || 0,
      method: String(w.method || "").trim(),
      areaRai: Number(w.areaRai) || 0,
      zone: String(w.zone || "").trim(),
      status: String(w.status || "planned").trim()
    }))
    .filter(w => w.period || w.start || w.minutes > 0 || w.method || w.zone || w.zoneId);
}
function collectTaskWaterSessions() {
  return normalizeTaskWaterSessions(taskWaterSessions);
}
function waterSessionTotalText(rows) {
  const list = normalizeTaskWaterSessions(rows);
  const total = list.reduce((a, w) => a + (Number(w.minutes) || 0), 0);
  const area = list.reduce((a, w) => a + (Number(w.areaRai) || 0), 0);
  return list.length ? `${fmtNum(list.length)} รอบ · รวม ${fmtNum(total)} นาที${area ? " · " + fmtNum(area) + " ไร่" : ""}` : "ยังไม่มีรอบรดน้ำ";
}
function waterZoneQuickHtml() {
  const plotId = (document.getElementById("t_plot") || {}).value || "";
  if (!plotId) return `<div class="water-zone-quick muted">เลือกแปลงก่อน ถ้ามีโซนน้ำ ระบบจะแสดงปุ่มเติมรอบให้</div>`;
  const p = plotById(S, plotId);
  const zones = plotWaterZones(plotId);
  if (!zones.length) {
    return `<div class="water-zone-quick">
      <span>แปลงนี้ยังไม่มีโซนน้ำประจำ</span>
      <button type="button" class="btn btn-sm btn-outline" onclick="App.modalPlotWaterZones('${plotId}')">${ic("plus")} ตั้งโซน</button>
    </div>`;
  }
  const totalArea = zones.reduce((sum, z) => sum + (Number(z.areaRai) || 0), 0);
  return `<div class="water-zone-quick">
    <div>
      <b>${esc(p ? p.name : "แปลงนี้")}</b>
      <span>${fmtNum(zones.length)} โซน${totalArea ? " · " + fmtNum(totalArea) + " ไร่" : ""}</span>
    </div>
    <div class="water-zone-quick-actions">
      <button type="button" class="btn btn-sm btn-ghost" onclick="App.waterFillZones('morning')">เติมเช้า</button>
      <button type="button" class="btn btn-sm btn-ghost" onclick="App.waterFillZones('evening')">เติมเย็น</button>
      <button type="button" class="btn btn-sm btn-primary" onclick="App.waterFillZones('both')">เช้า+เย็น</button>
    </div>
  </div>`;
}
function waterSessionsHtml() {
  const rows = taskWaterSessions.length ? taskWaterSessions : [];
  return `
    ${waterZoneQuickHtml()}
    <div class="water-session-list" id="waterSessionsList">
      ${rows.map((w, i) => `
      <div class="water-session-row" data-wi="${i}">
        <div class="water-session-head">
          <strong>รอบที่ ${i + 1}</strong>
          <button type="button" class="btn btn-sm btn-danger-soft" onclick="App.waterSessionRemove(${i})">${ic("trash")} ลบ</button>
        </div>
        <div class="form-row-2">
          <div class="field"><label>ช่วง</label><select onchange="App.waterSessionSet(${i}, 'period', this.value)">
            ${Object.keys(WATER_PERIOD_LABELS).map(k => `<option value="${k}" ${w.period === k ? "selected" : ""}>${WATER_PERIOD_LABELS[k]}</option>`).join("")}
          </select></div>
          <div class="field"><label>เวลาเริ่ม</label><input type="time" value="${esc(w.start || "")}" oninput="App.waterSessionSet(${i}, 'start', this.value)"></div>
        </div>
        <div class="form-row-2">
          <div class="field"><label>กี่นาที</label><input type="number" min="0" step="1" inputmode="numeric" value="${w.minutes || ""}" placeholder="เช่น 30" oninput="App.waterSessionSet(${i}, 'minutes', this.value)"></div>
          <div class="field"><label>วิธีรดน้ำ</label><select onchange="App.waterSessionSet(${i}, 'method', this.value)">
            ${WATER_METHODS.map(m => `<option value="${esc(m)}" ${w.method === m ? "selected" : ""}>${esc(m)}</option>`).join("")}
          </select></div>
        </div>
        <div class="form-row-2">
          <div class="field"><label>โซน / หมายเหตุ</label><input value="${esc(w.zone || "")}" placeholder="เช่น โซน A / ท้ายแปลง" oninput="App.waterSessionSet(${i}, 'zone', this.value)"></div>
          <div class="field"><label>สถานะรอบนี้</label><select onchange="App.waterSessionSet(${i}, 'status', this.value)">
            ${Object.keys(WATER_STATUS_LABELS).map(k => `<option value="${k}" ${w.status === k ? "selected" : ""}>${WATER_STATUS_LABELS[k]}</option>`).join("")}
          </select></div>
        </div>
        ${w.areaRai ? `<div class="water-zone-row-meta">${ic("map")} พื้นที่โซน ${fmtNum(w.areaRai)} ไร่</div>` : ""}
      </div>`).join("")}
    </div>
    <div class="water-session-footer">
      <button type="button" class="btn btn-sm btn-ghost" onclick="App.waterSessionAdd()">${ic("plus")} เพิ่มรอบรดน้ำ</button>
      <div class="usage-total water-session-total">สรุป <strong id="waterSessionTotal">${waterSessionTotalText(rows)}</strong></div>
    </div>`;
}
App.waterSessionSet = function (i, key, value) {
  if (!taskWaterSessions[i]) return;
  taskWaterSessions[i][key] = ["minutes", "areaRai"].includes(key) ? value : String(value || "");
  const total = document.getElementById("waterSessionTotal");
  if (total) total.textContent = waterSessionTotalText(taskWaterSessions);
};
App.waterSessionAdd = function () {
  taskWaterSessions.push({ period: "custom", start: "", minutes: "", method: "ระบบน้ำ", zone: "", status: "planned" });
  App.waterSessionsRender();
};
App.waterSessionRemove = function (i) {
  taskWaterSessions.splice(i, 1);
  App.waterSessionsRender();
};
App.waterSessionsRender = function () {
  const box = document.getElementById("waterSessionsMount");
  if (box) { box.innerHTML = waterSessionsHtml(); labelFormFields(box); }
};
App.waterFillZones = function (mode) {
  const plotId = (document.getElementById("t_plot") || {}).value || "";
  const zones = plotWaterZones(plotId);
  if (!zones.length) { toast("ยังไม่มีโซนน้ำของแปลงนี้"); return; }
  const rows = mode === "both"
    ? [...waterZoneRowsForPeriod(plotId, "morning"), ...waterZoneRowsForPeriod(plotId, "evening")]
    : waterZoneRowsForPeriod(plotId, mode || "morning");
  if (mode === "both" || waterSessionsLookUntouched(taskWaterSessions)) {
    taskWaterSessions = rows;
  } else {
    taskWaterSessions.push(...rows);
  }
  App.waterSessionsRender();
  toast("เติมรอบรดน้ำจากโซนแล้ว");
};
function taskMustBelongToPlot(type) {
  return ["inspect", "water", "spray", "fertilize", "harvest", "expense"].includes(type);
}
function costOpenedAmount(st, qty) {
  const size = parseStockSize(st.size);
  if (size && sizeFamily(size.unit)) {
    const unit = sizeFamily(size.unit) === "volume" ? "ซีซี" : "กก";
    return `${fmtNum(qty * size.amount * unitToBase(size.unit) / unitToBase(unit))} ${unitLabel(unit)}`;
  }
  return `${fmtNum(qty)} ${st.unit}`;
}
function costStockActionHtml(i, it, st) {
  const mode = costStockMode(it), openQty = rndQty(st.openQty);
  const originalOpen = taskEditingId ? (S.tasks.find(t => t.id === taskEditingId)?.stockLog || [])
    .filter(log => log.stockId === st.id && log.stockMode === "open").reduce((n, log) => n + (Number(log.openUsed) || 0), 0) : 0;
  const availableOpen = stockAvailableForMode(S, st.id, "open", taskEditingId) + originalOpen;
  const legacy = mode === "tracked";
  const hint = legacy ? "รายการเดิมใช้กติกาเดิมอยู่ เลือกวิธีใหม่เมื่อพร้อมปรับการตัดสต็อก"
    : mode === "package" ? `เบิกเต็ม ${fmtNum(Math.ceil(Number(it.qty) || 0))} ${esc(st.unit)} เมื่อบันทึกทำแล้ว ไม่เก็บยอดที่เหลือ และไม่ใช้ยอดเปิดเดิม`
    : mode === "content" ? "ใช้ยอดเปิดที่มีอยู่ก่อน ถ้าไม่พอจึงเปิดขวด/ถุงใหม่ ส่วนที่เหลือเก็บเป็นยอดเปิดใช้ สต็อกหลักลดเป็นจำนวนเต็ม"
    : mode === "open" ? `ใช้ได้ ${esc(costOpenedAmount(st, availableOpen))} จากยอดเปิดเท่านั้น ไม่เปิดขวด/ถุงใหม่`
    : "เก็บรายการและต้นทุนไว้ก่อน โดยยังไม่จองหรือตัดสต็อก";
  return `<div class="stock-action">
    <span class="stock-action-label">วิธีตัดสต็อก</span>
    <div class="stock-action-balances">สต็อกหลัก <b>${fmtNum(st.qty)} ${esc(st.unit)}</b> · เปิดแล้ว <b>${esc(costOpenedAmount(st, openQty))}</b></div>
    <div class="stock-action-options" role="group" aria-label="วิธีตัดสต็อก">
      <button type="button" aria-pressed="${mode === "package"}" class="${mode === "package" ? "active" : ""}" onclick="App.costSet(${i}, 'stockMode', 'package')">เบิกเต็มขวด/ถุง</button>
      <button type="button" aria-pressed="${mode === "content"}" class="${mode === "content" ? "active" : ""}" onclick="App.costSet(${i}, 'stockMode', 'content')">ใช้บางส่วน · เก็บที่เหลือ</button>
      <button type="button" aria-pressed="${mode === "open"}" class="${mode === "open" ? "active" : ""}" onclick="App.costSet(${i}, 'stockMode', 'open')" ${availableOpen <= 0 ? 'disabled title="ยังไม่มียอดเปิดที่พร้อมใช้"' : ""}>ใช้เฉพาะของเปิด</button>
      <button type="button" aria-pressed="${mode === "record"}" class="${mode === "record" ? "active" : ""}" onclick="App.costSet(${i}, 'stockMode', 'record')">ไม่ตัดสต็อก</button>
    </div>
    ${availableOpen <= 0 ? `<div class="hint">${openQty > 0 ? "ยอดเปิดถูกจองไว้แล้ว" : "ยังไม่มียอดเปิด"} · ใช้บางส่วนจากขวดใหม่ได้ในตัวเลือก “ใช้บางส่วน · เก็บที่เหลือ”</div>` : ""}
    <div class="hint">${legacy ? "รายการเดิม: " : ""}${hint}</div>
  </div>`;
}
App.taskScopeChange = function () {
  const plotScope = document.getElementById("t_scope_plot")?.checked !== false;
  const fields = document.getElementById("taskPlotCycleFields");
  const hint = document.getElementById("taskScopeHint");
  const plot = document.getElementById("t_plot");
  const cycle = document.getElementById("t_cycle");
  const summary = document.getElementById("taskScopeSummary");
  const summaryDetail = document.getElementById("taskScopeSummaryDetail");
  if (fields) fields.hidden = !plotScope;
  if (plot) plot.disabled = !plotScope;
  if (cycle) cycle.disabled = !plotScope || !plot.value;
  if (hint) hint.textContent = plotScope
    ? "เลือกแปลงเพื่อให้ประวัติงานและรายงานอยู่ถูกที่"
    : "งานนี้จะอยู่ในหน้ากิจกรรมและภาพรวมฟาร์ม ไม่แสดงในประวัติแปลงหรือรอบปลูก";
  if (summary) summary.textContent = plotScope ? "แปลงและรอบปลูก" : "งานส่วนกลาง";
  if (summaryDetail) summaryDetail.textContent = plotScope
    ? "ประวัติและรายงานจะอยู่กับแปลงที่เลือก"
    : "เหมาะกับงานทั่วไปที่ไม่ผูกแปลง";
  const areaInput = document.getElementById("t_material_area");
  if (areaInput?.dataset.ready && areaInput.dataset.plotId !== (plotScope ? plot?.value || "" : "")) App.costAreaSetPlot();
  if (typeof Inspection !== "undefined") Inspection.contextRefresh();
  App.taskProjectRefresh();
};
App.taskScopeToggle = function () {
  const choices = document.getElementById("taskScopeChoices");
  if (!choices || choices.hidden) {
    if (choices) choices.hidden = false;
    return;
  }
  choices.hidden = true;
};
App.taskScopeAvailability = function () {
  const type = document.getElementById("t_type")?.value || "work";
  const plot = document.getElementById("t_plot");
  const plotRadio = document.getElementById("t_scope_plot");
  const farmRadio = document.getElementById("t_scope_farm");
  const farmChoice = document.getElementById("taskFarmScopeOption");
  const choices = document.getElementById("taskScopeChoices");
  const changeButton = document.getElementById("taskScopeChangeButton");
  // Legacy field records stay editable, but new crop-related work must be attributed.
  const mustUsePlot = taskMustBelongToPlot(type) && !(taskEditingId && !plot?.value);
  if (farmChoice) farmChoice.hidden = mustUsePlot;
  if (farmRadio) farmRadio.disabled = mustUsePlot;
  if (choices && mustUsePlot) choices.hidden = true;
  if (changeButton) changeButton.hidden = mustUsePlot;
  if (mustUsePlot && plotRadio) plotRadio.checked = true;
  App.taskScopeChange();
};
App.taskTypeChange = function () {
  const sel = document.getElementById("t_type");
  const box = document.getElementById("waterBox");
  if (!sel || !box) return;
  const taskTitle = document.getElementById('t_title');
  if (taskTitle?.dataset.autoTitle === 'true') taskTitle.value = TYPE_LABELS[sel.value] || 'กิจกรรม';
  const typeChanged = App._taskFormType !== sel.value;
  if (App._taskFormType !== sel.value) {
    App._taskCostDrafts[App._taskFormType] = { items: taskCostItems, enabled: document.getElementById("t_usecost").checked };
    const draft = App._taskCostDrafts[sel.value];
    taskCostItems = draft ? draft.items : [{ category: defaultCostCat(sel.value), externalPriceMode: "total", stockId: "", stockMode: "package", name: "", qty: "", unit: "", unitCost: "", totalCost: 0 }];
    document.getElementById("t_usecost").checked = draft ? draft.enabled : ["spray", "fertilize", "expense"].includes(sel.value);
    document.getElementById("t_useharvest").checked = sel.value === "harvest";
    App._taskFormType = sel.value;
    App.taskToggleCost();
    App.taskToggleHarvest();
  }
  const harvestOption = document.getElementById("taskHarvestOption");
  if (harvestOption) harvestOption.hidden = sel.value !== "harvest" && !document.getElementById("t_useharvest").checked;
  App.taskScopeAvailability();
  const isWater = sel.value === "water";
  const plotId = (document.getElementById("t_plot") || {}).value || "";
  if (isWater && waterSessionsLookUntouched(taskWaterSessions)) taskWaterSessions = defaultWaterSessionsForPlot(plotId);
  box.style.display = isWater ? "" : "none";
  if (isWater) App.waterSessionsRender();
  if (typeof Inspection !== 'undefined') {
    if (typeChanged && sel.value === 'inspect' && document.getElementById('t_plot')?.value) {
      const previousCycle = document.getElementById('t_cycle').value;
      App.taskPlotChange();
      const cycles = document.getElementById('t_cycle');
      if ([...cycles.options].some(o=>o.value===previousCycle)) cycles.value=previousCycle;
    }
    Inspection.contextRefresh();
    const inspect = sel.value === 'inspect';
    const title = document.getElementById('t_title');
    if (inspect && title && !title.value.trim()) { title.value = 'ตรวจแปลง'; clearModalFieldError(title); }
    if (title) title.placeholder = inspect ? 'ตรวจแปลง' : 'ชื่องานที่ทำ';
    const note = document.getElementById('t_note');
    if (note) note.placeholder = inspect ? 'สิ่งที่พบเพิ่มเติม หรือสิ่งที่ต้องติดตาม' : 'รายละเอียดงานเพิ่มเติม';
  }
  // The compact form changes type through its native select, not the wizard buttons.
  if (typeof TaskWizard !== 'undefined' && TaskWizard.active()) TaskWizard.renderPlots();
};

App.useStockInPlot = function (id) {
  const item=stockById(S,id); if(!item)return;
  const category=/เมล็ด/.test(item.category || '')?'seed':/ปุ๋ย/.test(item.category || '')?'fertilizer':/ยา|สาร|อาหารเสริม/.test(item.category || '')?'chemical':'materials';
  const type=category==='fertilizer'?'fertilize':category==='chemical'?'spray':'expense';
  App.modalTask(todayISO(), {type,status:'done'});
  taskCostItems=[{category,stockId:id,stockMode:"package",name:item.name,qty:'',unit:item.unit,unitCost:item.avgCost,totalCost:0}];
  document.getElementById('t_title').value='ใช้ '+item.name;
  document.getElementById('t_usecost').checked=true;
  App.taskToggleCost();
};
App.taskModeChange = function (status) {
  document.getElementById("t_status").value = status;
  const execution = document.getElementById('t_execution');
  if(execution)execution.closest('.field').hidden=status!=='failed';
  document.querySelectorAll("[data-task-mode]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.taskMode === status));
  });
  const label = document.querySelector('label[for="t_date"]');
  if (label) label.textContent = status === "planned" ? "กำหนดทำงาน *" : "วันที่ทำจริง *";
  const dateInput = document.getElementById('t_date');
  if (dateInput) dateInput.max = status === 'planned' ? '' : todayISO();
  const plannedTime = document.getElementById('t_time');
  if (plannedTime) { plannedTime.disabled = status !== 'planned'; plannedTime.closest('.field').hidden = status !== 'planned'; }
  const submit = document.getElementById("taskSubmitButton");
  if (submit && !taskEditingId) submit.textContent = status === "planned" ? "บันทึกแผนงาน" : "บันทึกงานที่ทำแล้ว";
  if (typeof Inspection !== 'undefined') Inspection.contextRefresh();
  App.costRateRefresh();
  taskCostItems.forEach((it,i)=>checkStockWarn(i,it,document.querySelector(`[data-ci="${i}"]`)));
};
App.taskRepeatToggle = function () {
  const enabled = !!document.getElementById("t_repeat")?.checked;
  const fields = document.getElementById("taskRepeatFields");
  if (fields) fields.hidden = !enabled;
  ["t_repeat_every", "t_repeat_unit"].forEach(id => {
    const input = document.getElementById(id);
    if (input) input.disabled = !enabled;
  });
};
App.reviewTaskCompletion = function (id, returnToDetail=false) {
  const task=S.tasks.find(t=>t.id===id);
  if(!task || ['done','failed'].includes(task.status) || projectById(task.projectId)?.status==='done')return;
  taskEditReturnToDetail=!!returnToDetail;
  App.modalTask(todayISO(),{taskId:id,completionReview:true});
};
App.modalTask = function (date, preset) {
  preset = preset || {};
  App._failureRecord = preset.failureRecord || null;
  const editing = preset.taskId ? S.tasks.find(x => x.id === preset.taskId) : null;
  const completionReview=!!(preset.completionReview && editing && !['done','failed'].includes(editing.status));
  taskEditingId = editing ? editing.id : "";
  if (!editing) taskEditReturnToDetail = false;
  const type = editing ? editing.type : (preset.type || "work");
  const title = editing ? editing.title : (preset.title || TYPE_LABELS[type] || "กิจกรรม");
  const d = preset.failureRecord?.doneDate || (completionReview || preset.inspectionCompletion && editing?.status === 'planned' ? todayISO() : editing ? taskRecordDate(editing) : (date || todayISO()));
  const status = preset.failureRecord ? 'failed' : completionReview || preset.inspectionCompletion ? 'done' : editing ? (["done", "failed"].includes(editing.status) ? editing.status : "planned") : (preset.status === "done" ? "done" : "planned");
  const hasCost = completionReview || (editing ? (editing.cost > 0 || !!editing.stockId || (editing.costItems || []).length > 0) : ["spray", "fertilize", "expense"].includes(type));
  const hasHarvest = editing ? taskIncomeMode(editing)==='harvest' : type === "harvest";
  const hasGeneralIncome = editing && taskIncomeMode(editing)==='general';
  const activeCycles = !editing && !preset.plotId && !preset.cycleId && !taskMustBelongToPlot(type)
    ? (S.cycles || []).filter(c => c.status === "active" && S.plots.some(p => p.id === c.plotId && p.status !== "inactive")) : [];
  const suggestedCycleId = activeCycles.length === 1 ? activeCycles[0].id : "";
  const suggestedCycle = suggestedCycleId ? cycleById(S, suggestedCycleId) : null;
  const forceFarmScope = preset.scope === "farm";
  const plotScope = editing ? (editing.plotId ? "plot" : "farm") : (taskMustBelongToPlot(type) || (!forceFarmScope && (preset.scope === "plot" || preset.plotId || suggestedCycleId)) ? "plot" : "farm");
  App._taskFormType = type;
  App._taskCostDrafts = {};
  const stockItem = editing && editing.stockId ? stockById(S, editing.stockId) : null;
  const unitPrice = editing ? (stockItem ? stockItem.avgCost.toFixed(2) : (editing.qty ? (editing.cost / editing.qty).toFixed(2) : "")) : "";
  taskFormPhotos = taskPhotos(editing).slice();
  taskWaterSessions = editing ? normalizeTaskWaterSessions(editing.wateringSessions) : (type === "water" ? defaultWaterSessionsForPlot(preset.plotId || "") : []);
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3 id="taskFormHeading" data-default-title="${completionReview ? 'ตรวจปริมาณและต้นทุน' : editing ? 'แก้ไขกิจกรรม' : esc(preset.title || 'เพิ่มกิจกรรมใหม่')}">${completionReview ? 'ตรวจปริมาณและต้นทุน' : editing ? "แก้ไขกิจกรรม" : (preset.title ? esc(preset.title) : "เพิ่มกิจกรรมใหม่")}</h3>
    <div class="modal-sub">${editing ? esc(title) : (suggestedCycle ? `บันทึกเข้ารอบ ${esc(suggestedCycle.plant)} · ${esc(plotById(S, suggestedCycle.plotId)?.name || "แปลง")}` : "กิจกรรมในฟาร์ม")}</div>
    ${completionReview?'<p class="task-completion-review-note">ตรวจวันที่ ปริมาณที่ใช้จริง และต้นทุนก่อนยืนยัน งานจะเปลี่ยนเป็นทำแล้วเมื่อบันทึก</p>':''}
    <form class="task-form" ${completionReview?'data-completion-review="true"':''} onsubmit="return App.submitTask(event, '${editing ? editing.id : ""}')">
      <section data-task-step="0">
      ${!editing ? `<div class="task-mode" role="group" aria-label="รูปแบบการบันทึก">
        <button type="button" data-task-mode="planned" aria-pressed="${status === "planned"}" onclick="App.taskModeChange('planned')">${ic("calendar")} วางแผนงาน</button>
        <button type="button" data-task-mode="done" aria-pressed="${status === "done"}" onclick="App.taskModeChange('done')">${ic("check")} ทำแล้ว</button>
      </div>` : ""}
      <div class="field"><label for="t_type">ประเภทกิจกรรม</label><select id="t_type" onchange="App.taskTypeChange()">
        ${Object.keys(TYPE_LABELS).map(k => `<option value="${k}" ${k === type ? "selected" : ""}>${TYPE_LABELS[k]}</option>`).join("")}
      </select></div>
      <div class="form-row-2">
        <div class="field"><label for="t_date">${status === "planned" ? "กำหนดทำงาน" : "วันที่ทำจริง"} *</label><input id="t_date" type="date" value="${d}" ${status === 'planned' ? '' : 'max="' + todayISO() + '"'} required onchange="Inspection.contextRefresh()" oninput="Inspection.contextRefresh()"></div>
        <div class="field" ${!editing || completionReview ? "hidden" : ""}><label for="t_status">สถานะ</label><select id="t_status" onchange="App.taskModeChange(this.value)">
          <option value="planned" ${status === "planned" ? "selected" : ""}>วางแผนไว้</option>
          <option value="done" ${status === "done" ? "selected" : ""}>เสร็จสิ้น</option>
          <option value="failed" ${status === "failed" ? "selected" : ""}>ไม่สำเร็จ</option>
        </select></div>
      </div>
      <div class="field" ${status !== 'planned' ? 'hidden' : ''}><label for="t_time">เวลาที่วางแผน (ไม่บังคับ)</label><input id="t_time" type="time" step="60" value="${esc(taskPlannedTime(editing))}" ${status !== 'planned' ? 'disabled' : ''} aria-describedby="t_time_hint"><small id="t_time_hint" class="hint">เว้นว่างได้ หากยังไม่ได้กำหนดเวลา</small></div>
      <div class="field" ${status!=='failed'?'hidden':''}><label for="t_execution">การทำงานจริง</label><select id="t_execution"><option value="none" ${taskHasActuals(editing)?'disabled':''}>ยังไม่ได้ทำ / ไม่มีค่าใช้จ่ายจริง</option><option value="partial" ${(preset.failureRecord?.execution || editing?.execution)==='partial'?'selected':''}>ทำบางส่วน · ใช้ปริมาณและต้นทุนจริงด้านล่าง</option><option value="full" ${(preset.failureRecord?.execution || editing?.execution)==='full' || (!preset.failureRecord && editing?.status==='done')?'selected':''}>ทำแล้ว แต่ผลไม่เป็นไปตามเป้า</option></select><small>คงต้นทุนและวัสดุที่ใช้จริง แม้งานไม่สำเร็จ</small></div>
      <div class="field"><label for="t_title">ชื่องาน *</label><input id="t_title" data-auto-title="${!editing && !preset.title}" value="${esc(title)}" placeholder="เช่น ใส่ปุ๋ยครั้งที่ 2" oninput="this.dataset.autoTitle='false'" required></div>
      <fieldset class="task-scope">
        <legend>บันทึกให้กับ</legend>
        <div class="task-scope-current"><span class="task-scope-current-icon">${ic("pin")}</span><span><b id="taskScopeSummary">${plotScope === "plot" ? "แปลงและรอบปลูก" : "งานส่วนกลาง"}</b><small id="taskScopeSummaryDetail">${plotScope === "plot" ? "ประวัติและรายงานจะอยู่กับแปลงที่เลือก" : "เหมาะกับงานทั่วไปที่ไม่ผูกแปลง"}</small></span></div>
        <button type="button" class="btn btn-sm btn-ghost task-scope-change" id="taskScopeChangeButton" onclick="App.taskScopeToggle()">${ic("pencil")} เปลี่ยนการบันทึก</button>
        <div class="task-scope-options" id="taskScopeChoices" hidden>
          <label class="task-scope-choice"><input type="radio" name="t_scope" id="t_scope_plot" value="plot" ${plotScope === "plot" ? "checked" : ""} onchange="App.taskScopeChange()"><span><b>แปลงและรอบปลูก</b><small>งานจะอยู่ในประวัติและรายงานของแปลง</small></span></label>
          <label class="task-scope-choice" id="taskFarmScopeOption"><input type="radio" name="t_scope" id="t_scope_farm" value="farm" ${plotScope === "farm" ? "checked" : ""} onchange="App.taskScopeChange()"><span><b>งานส่วนกลาง</b><small>สำหรับงานทั่วไปที่ไม่ผูกแปลง</small></span></label>
        </div>
        <div class="hint" id="taskScopeHint"></div>
      </fieldset>
      <div class="form-row-2" id="taskPlotCycleFields">
        <div class="field"><label>แปลง</label><select id="t_plot" onchange="App.taskPlotChange()"></select></div>
        <div class="field"><label>พืช / รอบ</label><select id="t_cycle" disabled onchange="Inspection.contextRefresh();App.taskProjectRefresh()"></select></div>
      </div>
      <section class="task-project-setup" id="taskProjectSetup" aria-labelledby="taskProjectHeading">
        <h4 id="taskProjectHeading">${ic("briefcase")} โครงการที่เกี่ยวข้อง <small>(ไม่บังคับ)</small></h4>
        <p class="hint" id="taskProjectHint" role="status"></p>
        <div class="field"><label for="t_project">รวมงานนี้ในโครงการ</label><select id="t_project" onchange="App.taskProjectChange()"><option value="">ไม่อยู่ในโครงการ</option>${S.projects.filter(p => p.status !== "done" || p.id === editing?.projectId).map(p => `<option value="${p.id}" ${p.id === (editing?.projectId || preset.projectId) ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></div>
        <div class="field" id="taskProjectStageWrap" hidden><label for="t_project_stage">ช่วงงาน</label><select id="t_project_stage" disabled></select></div>
        <button type="button" class="btn btn-ghost btn-sm" id="taskProjectShowAll" aria-controls="t_project" aria-expanded="false" onclick="App.taskProjectShowAll()">เลือกโครงการอื่น</button>
      </section>
      ${editing && editing.status !== "planned" ? (editing.repeat?.active ? `<p class="task-repeat-edit-note">${ic("refresh")} ${esc(taskRepeatLabel(editing.repeat))} · เปลี่ยนรอบซ้ำที่งานครั้งถัดไป</p>` : "") : `<details class="task-repeat-setup" ${editing?.repeat?.active ? "open" : ""}>
        <summary>${ic("refresh")} ตั้งงานซ้ำ (ไม่บังคับ)</summary>
        <label class="task-repeat-check"><input id="t_repeat" type="checkbox" onchange="App.taskRepeatToggle()" ${editing?.repeat?.active ? "checked" : ""}> สร้างแผนครั้งถัดไปเมื่อบันทึกผลครั้งนี้</label>
        <div id="taskRepeatFields" class="task-repeat-fields" ${editing?.repeat?.active ? "" : "hidden"}>
          <div class="field"><label for="t_repeat_every">ทำซ้ำทุก</label><input id="t_repeat_every" type="number" min="1" max="90" step="1" value="${editing?.repeat?.every || 7}" ${editing?.repeat?.active ? "" : "disabled"}></div>
          <div class="field"><label for="t_repeat_unit">หน่วยเวลา</label><select id="t_repeat_unit" ${editing?.repeat?.active ? "" : "disabled"}><option value="day" ${editing?.repeat?.unit === "day" || !editing?.repeat ? "selected" : ""}>วัน</option><option value="week" ${editing?.repeat?.unit === "week" ? "selected" : ""}>สัปดาห์</option><option value="month" ${editing?.repeat?.unit === "month" ? "selected" : ""}>เดือน</option></select></div>
        </div>
        <p class="hint">ครั้งถัดไปเป็นแผนงานใหม่ ข้ามวันที่ที่ผ่านไปแล้ว และให้กรอกปริมาณวัสดุกับค่าใช้จ่ายจริงอีกครั้ง</p>
      </details>`}
      </section><section data-task-step="1">
      ${Inspection.begin(editing)}

      <div id="waterBox" class="nested-fields water-box" style="display:${type === "water" ? "" : "none"}">
        <div class="water-box-title">${ic("droplet")} รอบรดน้ำ</div>
        <div class="hint">เหมาะกับงานที่ต้องรดหลายช่วง เช่น เช้า/เย็น และย้อนดูได้ว่ารดกี่นาทีต่อรอบ</div>
        <div id="waterSessionsMount">${waterSessionsHtml()}</div>
      </div>

      <label class="option-box"><input type="checkbox" id="t_usecost" onchange="App.taskToggleCost()" ${hasCost ? "checked" : ""}><span>${ic("dollar")} ค่าใช้จ่ายและวัสดุ</span></label>
      <div id="costBox" class="nested-fields" style="display:${hasCost ? "" : "none"}">
        <div class="field" id="materialAreaFields"><label for="t_material_area">พื้นที่ใช้ยา/ปุ๋ย (ไร่)</label><input id="t_material_area" type="number" min="0.0001" step="any" value="${editing ? esc(editing.materialAreaRai ?? editing.applicationWork?.areaRai ?? "") : ""}" placeholder="พื้นที่ที่ทำจริง" oninput="App.costRateRefresh()"></div>
        <div id="costItemsList"></div>
        <div class="task-expense-add"><button type="button" class="btn btn-sm btn-outline" onclick="App.costAdd()">${ic("plus")} เพิ่มวัสดุ</button><button type="button" class="btn btn-sm btn-outline" onclick="App.costAdd('labor')">+ ค่าแรง</button><button type="button" class="btn btn-sm btn-ghost" onclick="App.costAdd('other')">+ ค่าใช้จ่ายอื่น</button></div>
        <div class="usage-total">รวมต้นทุน <strong id="costSum">0 บาท</strong></div>
      </div>

      <label class="option-box"><input type="checkbox" id="t_useincome" onchange="App.taskToggleIncome()" ${hasGeneralIncome?'checked':''}><span>รายรับทั่วไป เช่น ค่าเช่า / ค่าบริการ</span></label>
      <div id="incomeBox" class="nested-fields" ${hasGeneralIncome?'':'hidden'}><div class="field"><label for="t_income">รายรับทั่วไป (บาท)</label><input id="t_income" type="number" min="0" step="0.01" value="${hasGeneralIncome?esc(editing.revenue):''}" oninput="if(typeof ConceptWorkflows!=='undefined')ConceptWorkflows.formSummary()"></div><small>ยอดนี้ไม่ใช่ผลผลิตและไม่ปิดรอบปลูก</small></div>
      <label class="option-box" id="taskHarvestOption" ${type !== "harvest" && !hasHarvest ? "hidden" : ""}><input type="checkbox" id="t_useharvest" onchange="App.taskToggleHarvest()" ${hasHarvest ? "checked" : ""}><span>${ic("box")} บันทึกการเก็บเกี่ยว</span></label>
      <div id="harvestBox" class="nested-fields" style="display:${hasHarvest ? "" : "none"}">
        <div class="form-row-2">
          <div class="field"><label>ปริมาณ (กก.)</label><input id="t_hqty" type="number" min="0" step="0.01" value="${editing && editing.harvestQty ? editing.harvestQty : ""}" oninput="App.taskCalcHarvest()"></div>
          <div class="field"><label>ราคาต่อหน่วย</label><input id="t_hprice" type="number" min="0" step="0.01" value="${editing && editing.harvestUnitPrice ? editing.harvestUnitPrice : ""}" oninput="App.taskCalcHarvest()"></div>
        </div>
        <div class="usage-total">รายรับรวม <strong id="harvestSum">${fmtMoney(editing ? editing.revenue || 0 : 0)} บาท</strong></div>
        <label class="option-box inline-option"><input type="checkbox" id="t_finishcycle" ${editing && editing.finishCycle ? "checked" : ""}><span>ติ๊กจบการปลูกรอบนี้ (เก็บเกี่ยวหมดแล้ว)</span></label>
      </div>

      <details class="task-data-review" ${taskDataPending(editing)?'open':''}><summary>ความครบถ้วนของข้อมูล</summary><label class="option-box"><input id="t_data_pending" type="checkbox" ${taskDataPending(editing)?'checked':''}>ข้อมูลยังไม่ครบ / รอตรวจ</label><div class="field"><label for="t_data_note">ข้อมูลที่ต้องเติมหรือตรวจสอบ</label><textarea id="t_data_note" rows="2">${esc(editing?.dataNote || taskDataIssues(editing).join(' · '))}</textarea></div><small>แยกจากสถานะงานที่ทำแล้ว ไม่ถือเป็นงานค้าง</small></details>
      <details class="task-extras" ${editing?.note || taskFormPhotos.length ? 'open' : ''}><summary>${ic('camera')} หมายเหตุและรูปภาพ (ไม่บังคับ)</summary>
      <div class="field"><label for="t_note">สิ่งที่ต้องทำ / รายละเอียดเพิ่มเติม</label>
        <textarea id="t_note" rows="3" placeholder="เช่น ใช้ปุ๋ยสูตร 46-0-0 อัตรา 20 กก./ไร่ รดน้ำตามหลังทันที">${editing ? esc(editing.note || "") : ""}</textarea>
      </div>
      <div class="task-photo-panel">
        <div class="task-photo-head">
          <div><b>รูปกิจกรรม</b><span>ใส่รูปประกอบแผนงานหรือรูปหน้างานไว้ดูย้อนหลัง</span></div>
          <button type="button" class="btn btn-sm btn-outline" onclick="App.taskPickPhotos('form')">${ic("camera")} เพิ่มรูป</button>
        </div>
        <div id="taskPhotoPreview">${taskPhotoPreviewHtml(taskFormPhotos, "form")}</div>
      </div>
      </details>
      </section>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="App.closeModal()">ยกเลิก</button>
        <button type="submit" class="btn btn-primary" id="taskSubmitButton">${completionReview ? "ยืนยันและทำเสร็จ" : editing ? "บันทึกการแก้ไข" : (status === "planned" ? "บันทึกแผนงาน" : "บันทึกงานที่ทำแล้ว")}</button>
      </div>
    </form>`);
  // ตั้งค่ารายการค่าใช้จ่ายเริ่มต้น (จากงานเดิม หรือ 1 รายการว่าง)
  if (editing && editing.costItems && editing.costItems.length) {
    taskCostItems = editing.costItems.map(x => ({ ...x, stockMode: x.stockMode || "tracked" }));
  } else if (editing && (editing.cost > 0 || editing.stockId)) {
    taskCostItems = [{
      category: editing.costCat || defaultCostCat(editing.type),
      stockId: editing.stockId || "",
      stockMode: "tracked",
      name: editing.stockName || "",
      qty: editing.qty || "",
      unit: editing.unit || "",
      unitCost: editing.qty ? (editing.cost / editing.qty).toFixed(2) : editing.cost || "",
      totalCost: editing.cost || 0
    }];
  } else {
    taskCostItems = [{ category: defaultCostCat(type), externalPriceMode: "total", stockId: "", stockMode: "package", name: "", qty: "", unit: "", unitCost: "", totalCost: 0 }];
  }
  App.costRender();
  App.waterSessionsRender();
  App.taskTypeChange();
  /* เติม dropdown แปลง + พืช/รอบ (เลือกแปลงก่อน แล้วเลือกพืชของแปลงนั้น)
     รองรับทางลัด: ปุ่มเพิ่มกิจกรรมของแปลง/รอบ จะเลือกแปลงและรอบให้อัตโนมัติ */
  const initTaskPlotCycle = () => {
    const plotSel = document.getElementById("t_plot");
    const cycSel = document.getElementById("t_cycle");
    if (!plotSel || !cycSel) return;
    let selCycleId = editing ? editing.cycleId : (preset.cycleId || suggestedCycleId || "");
    let selPlotId = "";
    if (selCycleId) {
      const cc = cycleById(S, selCycleId);
      if (cc) selPlotId = cc.plotId;
    }
    /* งานที่แก้ไข: ถ้ารอบไม่มี/ถูกลบ (เช่น งานที่ผูก "ยังไม่ปลูกอะไร") ให้ใช้แปลงเดิมของงาน — กันต้องเลือกแปลงใหม่ */
    if (!selPlotId && editing && editing.plotId) {
      selPlotId = editing.plotId;
    }
    if (!selPlotId && preset.plotId) {
      selPlotId = preset.plotId;
      const active = S.cycles.filter(c => c.plotId === preset.plotId && c.status === "active");
      if (selCycleId !== '__none__') selCycleId = active.length === 1 ? active[0].id : (active.length ? "" : "__none__");
    }
    const plots = S.plots.slice();
    if (selPlotId && !plots.some(p => p.id === selPlotId)) {
      const cc = cycleById(S, selCycleId);
      plots.unshift({ id: cc ? cc.plotId : selPlotId, name: "(แปลงถูกลบ)" });
    }
    plotSel.innerHTML = '<option value="">-- เลือกแปลง --</option>' +
      plots.map(p => `<option value="${p.id}" ${p.id === selPlotId ? "selected" : ""}>${esc(p.name)}</option>`).join("");
    /* รอบของแปลงที่เลือก: รอบที่กำลังดำเนินการ + รอบเดิมของงานที่กำลังแก้ไข (กันรอบปิดแล้วหาย)
       + ตัวเลือก "ยังไม่ปลูกอะไร" สำหรับแปลงที่ยังไม่ได้ปลูก — ต้นทุนจะเข้ารวมที่แปลง */
    const cycles = S.cycles.filter(c => c.plotId === selPlotId && (type === 'inspect' || c.status === "active" || c.id === selCycleId));
    cycSel.innerHTML = '<option value="">-- เลือกพืช / รอบ --</option>' +
      cycles.map(c => `<option value="${c.id}" ${c.id === selCycleId ? "selected" : ""}>${esc(c.plant)} · รอบ ${c.round || '-'} · ${esc(c.startDate)}</option>`).join("") +
      `<option value="__none__" ${selCycleId === "__none__" ? "selected" : ""}>ยังไม่ปลูกอะไร (ต้นทุนเข้ารวมแปลงนี้)</option>`;
    cycSel.disabled = !selPlotId;
    if (!editing && type === "water" && plotWaterZones(selPlotId).length && waterSessionsLookUntouched(taskWaterSessions)) {
      taskWaterSessions = defaultWaterSessionsForPlot(selPlotId);
      App.waterSessionsRender();
    } else if (type === "water") {
      App.waterSessionsRender();
    }
  };
  initTaskPlotCycle();
  App.taskProjectChange(editing?.projectStageId || preset.projectStageId || "");
  App.taskProjectRefresh(true);
  App.taskScopeAvailability();
  App.costAreaSetPlot(!!editing && (Object.hasOwn(editing, "materialAreaRai") || Number(editing.applicationWork?.areaRai) > 0));
  Inspection.contextRefresh();
  Inspection.pointsRender();
  if (type === 'inspect') Inspection.compact();
};
/* เมื่อเปลี่ยนแปลง -> โหลดเฉพาะพืช/รอบของแปลงนั้น (ทีละ 1: แปลงก่อน แล้วค่อยเลือกรอบ) */
App.taskPlotChange = function () {
  const plotSel = document.getElementById("t_plot");
  const cycSel = document.getElementById("t_cycle");
  if (!plotSel || !cycSel) return;
  const pid = plotSel.value;
  App.costAreaSetPlot();
  if (!pid) {
    cycSel.innerHTML = '<option value="">-- เลือกแปลงก่อน --</option>';
    cycSel.disabled = true;
    if ((document.getElementById("t_type") || {}).value === "water") App.waterSessionsRender();
    if (typeof Inspection !== 'undefined') Inspection.contextRefresh();
    App.taskProjectRefresh();
    return;
  }
  const inspect = document.getElementById('t_type')?.value === 'inspect';
  const cycles = S.cycles.filter(c => c.plotId === pid && (inspect || c.status === "active"));
  cycSel.innerHTML = '<option value="">-- เลือกพืช / รอบ --</option>' +
    cycles.map(c => `<option value="${c.id}">${esc(c.plant)} · รอบ ${c.round || '-'} · ${esc(c.startDate)}</option>`).join("") +
    '<option value="__none__">ยังไม่ปลูกอะไร (ต้นทุนเข้ารวมแปลงนี้)</option>';
  cycSel.disabled = false;
  const active = cycles.filter(c=>c.status === 'active');
  if (active.length === 1) cycSel.value = active[0].id;
  else if (cycles.length === 1) cycSel.value = cycles[0].id;
  else if (!cycles.length) cycSel.value = "__none__";
  if ((document.getElementById("t_type") || {}).value === "water") {
    if (!taskEditingId && waterSessionsLookUntouched(taskWaterSessions)) taskWaterSessions = defaultWaterSessionsForPlot(pid);
    App.waterSessionsRender();
  }
  if (typeof Inspection !== 'undefined') Inspection.contextRefresh();
  App.taskProjectRefresh();
};
App.submitTask = function (e, editId, validateOnly) {
  e.preventDefault();
  const completionReview=!!document.querySelector('.task-form[data-completion-review="true"]');
  if(completionReview && S.tasks.find(t=>t.id===editId)?.status==='done'){toast('งานนี้บันทึกเสร็จแล้ว');return false;}
  const recordStatus = document.getElementById('t_status')?.value;
  const recordDateInput = document.getElementById('t_date');
  if (['done','failed'].includes(recordStatus) && recordDateInput?.value > todayISO()) {
    setModalFieldError(recordDateInput, 'วันที่ทำจริงต้องไม่เป็นวันในอนาคต หากเป็นงานที่จะทำให้เลือกวางแผนงาน');
    return false;
  }
  if (taskPhotoUploading.form) { toast("รอเพิ่มรูปให้เสร็จก่อน"); return false; }
  const title = document.getElementById("t_title").value.trim();
  if (!title) return false;
  const useCost = document.getElementById("t_usecost").checked;
  if(taskHasActuals({status:recordStatus,execution:document.getElementById('t_execution')?.value})){
    const message=taskMaterialReviewError(document.getElementById('t_type').value,useCost,taskCostItems);
    if(message){toast(message);document.querySelector('#costItemsList .ci-qty')?.focus();return false;}
  }

  const areaInput = document.getElementById("t_material_area");
  if (useCost && areaInput && !areaInput.disabled && areaInput.value !== "" && (!Number.isFinite(Number(areaInput.value)) || Number(areaInput.value) <= 0)) {
    setModalFieldError(areaInput, "พื้นที่ที่ทำจริงต้องมากกว่า 0 ไร่");
    return false;
  }
  const useHarvest = document.getElementById("t_useharvest").checked;
  const hqty = Number(document.getElementById("t_hqty").value) || 0;
  const hprice = Number(document.getElementById("t_hprice").value) || 0;
  if (useCost) {
    for (let i = 0; i < taskCostItems.length; i++) {
      const raw = taskCostItems[i];
      if (raw?.showStockPicker && !raw.stockId && raw.source === 'stock') {
        toast(`รายการที่ ${i + 1}: เลือกสินค้า หรือเปลี่ยนเป็นพิมพ์เอง`);
        document.querySelector(`[data-ci="${i}"] .sp-search`)?.focus();
        return false;
      }
      if (costPriceMissing(raw)) {
        const input = document.querySelector(`[data-ci="${i}"] .ci-pricemode`);
        setModalFieldError(input, 'ยังไม่ระบุต้นทุน เลือกพิมพ์เองเพื่อใส่ราคา หรือระบุ 0 หากไม่มีค่าใช้จ่าย');
        input?.focus();
        return false;
      }
      if (raw && !raw.stockId && raw.externalPriceMode === "package" && (raw.name || raw.qty || raw.externalPackQty || raw.externalPackPrice)) {
        const error = costExternalPackageError(raw);
        if (error) {
          const input = document.querySelector(`[data-ci="${i}"] ${error[0]}`);
          if (input) { setModalFieldError(input, error[1]); input.focus(); }
          toast(`รายการที่ ${i + 1}: ${error[1]}`);
          return false;
        }
      }
      if (raw && !raw.stockId && raw.externalPriceMode === "total" && (raw.name || raw.qty || raw.externalTotal)) {
        if (raw.externalTotal === "" || raw.externalTotal == null || !Number.isFinite(Number(raw.externalTotal)) || Number(raw.externalTotal) < 0) {
          toast(`รายการที่ ${i + 1}: ระบุค่าใช้จ่ายรวม (ใส่ 0 ได้)`);
          return false;
        }
      }
      if (!raw || !raw.stockId || !(Number(raw.qty) || 0)) continue;
      const row = document.querySelector(`[data-ci="${i}"]`);
      const msg = checkStockWarn(i, raw, row);
      if (msg) {
        const input = row ? row.querySelector(".ci-qty") : null;
        if (input) {
          setModalFieldError(input, msg);
          (input.closest(".field") || input).scrollIntoView({ behavior:(typeof AppAppearance !== 'undefined' ? AppAppearance.scrollBehavior() : 'auto'), block: "center", inline: "nearest" });
          setTimeout(() => { try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); } }, 220);
        }
        return false;
      }
    }
  }
  /* รวบรวมรายการค่าใช้จ่าย: เฉพาะรายการที่มีข้อมูล (ชื่อ/จำนวน/สต็อก/ราคา) */
  const costItems = (useCost ? taskCostItems : [])
    .map(it => ({
      category: it.category || "other",
      stockId: it.stockId || null,
      source: it.stockId ? "stock" : "external",
      name: (it.name || "").trim(),
      qty: Number(it.qty) || 0,
      unit: (it.unit || "").trim(),
      unitCost: Number(it.unitCost) || 0,
      ...(it.stockId && ['cost','custom','sale','member'].includes(it.priceMode) ? { priceMode: it.priceMode } : {}),
      ...(!it.stockId && it.externalPriceMode ? { externalPriceMode: it.externalPriceMode, externalPackQty: it.externalPackQty, externalPackUnit: it.externalPackUnit || it.unit, externalPackPrice: it.externalPackPrice, externalTotal: it.externalTotal } : {}),
      stockMode: costStockMode(it),
      rate: String(it.rate || "").trim().slice(0, 240),
      ...(it.usageUnit ? { usageQty: Number(it.usageQty) || 0, usageUnit: it.usageUnit, packageSize: it.packageSize } : {}),
      ...(it.areaAllocation ? {areaAllocation: it.areaAllocation} : {}),
      totalCost: costTotal(it),
      ...materialSupportFields(it)
    }))
    .filter(it => it.name || it.stockId || it.qty > 0 || it.unitCost > 0 || it.totalCost > 0);
  /* ตรวจจำนวนกับสต็อกก่อนบันทึก — ตอนแก้ไขต้องบวกยอดเดิมของงานนี้กลับแบบชั่วคราว */
  const stockNeeds = {};
  costItems.forEach(it => {
    if (!it.stockId || !it.qty || it.stockMode === "record") return;
    const key = it.stockId + "::" + it.stockMode;
    stockNeeds[key] = (stockNeeds[key] || 0) + (it.stockMode === "package" ? Math.ceil(Number(it.qty) || 0) : (Number(it.qty) || 0));
  });
  for (const key of Object.keys(stockNeeds)) {
    const [stockId, mode] = key.split("::");
    const st = stockById(S, stockId);
    if (!st) continue;
    /* ปัดเป็น 4 ตำแหน่งกันเลขทศนิยมลอย — กรอก 40.02 พอดีกับของเหลือ จะได้ไม่โดนบล็อก */
    const avail = rndQty(stockAvailableForMode(S, stockId, mode, taskEditingId) + taskOriginalStockQty(stockId));
    if (rndQty(stockNeeds[key]) - avail > 1e-9) {
      toast(`"${st.name}" ${mode === "open" ? "ใช้ยอดเปิดได้" : "ตัดจากสต็อกหลักได้"}ไม่เกิน ${fmtNum(avail)} ${st.unit} — กรอกจำนวนใหม่`);
      return false;
    }
  }
  const totalCost = costItems.reduce((a, it) => a + it.totalCost, 0);
  const tType = document.getElementById("t_type").value;
  const scope = document.getElementById("t_scope_plot")?.checked ? "plot" : "farm";
  const tPlot = scope === "plot" ? (document.getElementById("t_plot").value || null) : null;
  const tCycleRaw = scope === "plot" ? (document.getElementById("t_cycle").value || "") : "";
  /* "ยังไม่ปลูกอะไร" = ไม่ผูกกับรอบ แต่ยังเข้ารวมต้นทุนของแปลงที่เลือก */
  const tCycle = tCycleRaw === "__none__" ? null : (tCycleRaw || null);
  const existing = editId ? S.tasks.find(x => x.id === editId) : null;
  const generalInput=document.getElementById('t_useincome'),amountInput=document.getElementById('t_income');
  const useGeneral=generalInput ? generalInput.checked : (!useHarvest && taskIncomeMode(existing)==='general');
  let tRevenue;
  try { tRevenue=taskRevenueInput({useHarvest,qty:document.getElementById('t_hqty').value,price:document.getElementById('t_hprice').value,useGeneral,amount:amountInput?amountInput.value:existing?.revenue,existing}); }
  catch(error){toast(error.message);return false;}
  const repeatInput = document.getElementById("t_repeat");
  const repeatEveryInput = document.getElementById("t_repeat_every");
  const repeatEvery = Number(repeatEveryInput?.value || 0);
  if (repeatInput?.checked && (!Number.isInteger(repeatEvery) || repeatEvery < 1 || repeatEvery > 90)) {
    setModalFieldError(repeatEveryInput, "ระบุจำนวนเต็ม 1–90");
    return false;
  }
  const repeatUnit = document.getElementById("t_repeat_unit")?.value;
  const sameRepeat = !!existing?.repeat && existing.repeat.every === repeatEvery && existing.repeat.unit === repeatUnit;
  const repeat = !repeatInput ? (existing?.repeat || null) : repeatInput.checked ? {
    seriesId: existing?.repeat?.seriesId || uid(), active: true,
    every: repeatEvery, unit: repeatUnit,
    anchorDate: sameRepeat ? (existing.repeat.anchorDate || existing.date) : document.getElementById("t_date").value,
    index: sameRepeat ? (Number(existing.repeat.index) || 0) : 0,
    ...(existing?.repeat?.generatedFrom ? {generatedFrom: existing.repeat.generatedFrom} : {})
  } : null;
  const projectId = document.getElementById("t_project")?.value || null;
  const projectStageId = projectId ? document.getElementById("t_project_stage")?.value || null : null;
  if (projectId && !projectStageById(projectById(projectId), projectStageId)) {
    setModalFieldError(document.getElementById("t_project_stage"), "เลือกช่วงงานของโครงการ");
    return false;
  }
  if (scope === "plot" && !tPlot) {
    setModalFieldError(document.getElementById("t_plot"), "เลือกแปลง หรือเลือกงานส่วนกลาง");
    return false;
  }
  if (taskMustBelongToPlot(tType) && !tPlot && !(editId && !existing?.plotId)) {
    setModalFieldError(document.getElementById("t_plot"), "กิจกรรมนี้ต้องเลือกแปลง");
    return false;
  }
  let inspection = existing?.inspection;
  if (tType === 'inspect') {
    if (!tPlot || !tCycleRaw) { toast('เลือกแปลงและรอบปลูก หรือเลือกยังไม่ปลูกอะไร'); return false; }
    try { inspection = Inspection.collect(tCycle, document.getElementById('t_date').value); }
    catch(error) { toast(error.message); return false; }
    if(document.getElementById('t_status').value==='done' && !inspectionHasResult(inspection) && !document.getElementById('t_note').value.trim() && !taskFormPhotos.length && !document.getElementById('inspectionEmptyAck')?.checked) {
      let warning=document.getElementById('inspectionEmptyWarning');
      if(!warning) {
        warning=document.createElement('div');warning.id='inspectionEmptyWarning';warning.className='inspection-empty-warning';
        warning.innerHTML='<p role="alert">ยังไม่มีผลตรวจที่บันทึกไว้</p><label><input id="inspectionEmptyAck" type="checkbox"> ยืนยันบันทึกว่างเป็นงานเสร็จ</label>';
        const step=document.querySelector('.task-wizard [data-task-step="1"]');
        if(step)step.append(warning);else document.getElementById('taskSubmitButton').closest('.modal-actions').before(warning);
      }
      warning.scrollIntoView({block:'center'});document.getElementById('inspectionEmptyAck').focus();return false;
    }
  }
  if (document.getElementById("t_status").value !== "planned" && document.getElementById("t_date").value > todayISO()) {
    setModalFieldError(document.getElementById("t_date"), "วันที่ทำจริงต้องไม่เกินวันนี้");
    return false;
  }
  if ((totalCost > 0 || tRevenue > 0) && tPlot && !tCycleRaw) {
    setModalFieldError(document.getElementById("t_cycle"), "เลือกรอบปลูก หรือเลือกต้นทุนรวมของแปลง");
    return false;
  }
  const plannedTimeInput = document.getElementById('t_time');
  const plannedTimeRaw = document.getElementById('t_status').value === 'planned' ? (plannedTimeInput?.value || '').trim() : taskPlannedTime(existing);
  if (plannedTimeRaw && !taskPlannedTime({time:plannedTimeRaw})) {
    setModalFieldError(plannedTimeInput, 'ระบุเวลาให้ถูกต้อง หรือเว้นว่าง');
    return false;
  }
  if (validateOnly) return true;
  const data = {
    title,
    ...(inspection ? {inspection} : {}),
    type: tType,
    date: existing && document.getElementById("t_status").value !== "planned" ? existing.date : document.getElementById("t_date").value,
    time: plannedTimeRaw,
    manualDate: existing ? !!existing.manualDate || (document.getElementById("t_status").value === "planned" && existing.date !== document.getElementById("t_date").value) : false,
    status: document.getElementById("t_status").value,
    repeat,
    projectId,
    projectStageId,
    scope,
    cycleId: tCycle,
    plotId: tPlot,
    materialAreaRai: useCost && areaInput && !areaInput.disabled ? (Number(areaInput.value) || null) : null,
    costItems: useCost ? costItems : [],
    costCat: useCost && costItems.length ? costItems[0].category : null,
    stockId: useCost && costItems.length ? (costItems.find(it => it.stockId) || costItems[0]).stockId : null,
    qty: useCost && costItems.length ? (costItems.find(it => it.stockId) || costItems[0]).qty : 0,
    unit: useCost && costItems.length ? (costItems.find(it => it.stockId) || costItems[0]).unit : "",
    cost: useCost ? totalCost : 0,
    revenue: tRevenue,
    incomeMode: useGeneral?'general':useHarvest?'harvest':'none',
    dataStatus: (document.getElementById('t_data_pending')?.checked ?? taskDataPending(existing))?'pending':'complete',
    dataNote: document.getElementById('t_data_note')?.value.trim() ?? existing?.dataNote ?? '',
    missingFields: (document.getElementById('t_data_pending')?.checked ?? taskDataPending(existing))?(existing?.missingFields || ['ข้อมูลรอตรวจ']):[],
    harvestQty: useHarvest ? hqty : 0,
    harvestUnitPrice: useHarvest ? hprice : 0,
    finishCycle: useHarvest && document.getElementById("t_finishcycle").checked,
    wateringSessions: tType === "water" ? collectTaskWaterSessions() : [],
    note: document.getElementById("t_note").value.trim(),
    photos: taskFormPhotos.slice(),
    donePhotos: existing ? taskDonePhotosOf(existing).slice() : [],
    doneNote: existing ? (existing.doneNote || "") : "",
    doneDate: document.getElementById("t_status").value !== "planned" ? document.getElementById("t_date").value : (existing?.doneDate || ""),
    doneTime: document.getElementById('peActualTime')?.value ?? (existing ? (existing.doneTime || "") : ""),
    weatherSnapshot: existing ? (existing.weatherSnapshot || null) : null
  };
  if (data.type === "water" && data.wateringSessions.length && (data.status === "done" || data.status === "failed")) {
    const nextStatus = data.status === "done" ? "done" : "failed";
    data.wateringSessions = data.wateringSessions.map(w => ({
      ...w,
      status: w.status === "planned" ? nextStatus : (w.status || nextStatus)
    }));
  }
  if ((data.status === "done" || data.status === "failed") && !data.doneDate) {
    data.doneDate = data.date || todayISO();
    data.doneTime = data.doneTime || currentTimeHHMM();
  }
  let savedTaskId = existing ? existing.id : "";
  let overviewSavedIds = existing ? [existing.id] : [];
  const shouldOpenDoneFlow = !completionReview && data.type !== 'inspect' && data.status === "done" && existing && existing.status !== "done";
  const doneFlowReturnToDetail = !!taskEditReturnToDetail;
  /* เขียนสรุปการคำนวณ (เช่น ฉีดยา 4 ไร่ × 100 ซีซี/ไร่ = 0.4 ขวด) ลงในบันทึกอัตโนมัติ */
  const calcLines = [];
  (useCost ? taskCostItems : []).forEach((it, idx) => {
    if (!(typeof TaskWizard !== 'undefined' && TaskWizard.active() && TaskWizard.usesPlots()) && it.stockId && (Number(it.calcArea) || 0) > 0 && (Number(it.calcRate) || 0) > 0) {
      const r = computeStockUsage(idx);
      if (r && r.summary && !calcLines.includes(r.summary)) calcLines.push(r.summary);
    }
  });
  if (calcLines.length) {
    const cur = data.note ? data.note.split("\n") : [];
    calcLines.forEach(l => { if (!cur.includes(l)) cur.push(l); });
    data.note = cur.join("\n");
  }
  if(data.status==='failed') {
    data.execution=document.getElementById('t_execution')?.value || (taskHasActuals(existing)?existing.execution || 'full':'none');
    if(App._failureRecord)Object.assign(data,{donePhotos:App._failureRecord.donePhotos,doneNote:App._failureRecord.doneNote,doneTime:App._failureRecord.doneTime});
    if(taskHasActuals(data)) {
      const form=document.querySelector('.task-form'),reviewKey=JSON.stringify([data,existing?.updatedAt]);
      if(form.dataset.failedReviewed!==reviewKey) {
        form.dataset.failedReviewed=reviewKey;
        let review=document.getElementById('taskFailedReview');
        if(!review){review=document.createElement('section');review.id='taskFailedReview';review.className='card';review.tabIndex=-1;document.getElementById('taskSubmitButton').closest('.modal-actions').before(review);}
        review.innerHTML=`<h4>ตรวจปริมาณและต้นทุนที่ใช้จริง</h4><p>${esc(data.execution==='partial'?'ทำบางส่วน':'ทำแล้ว แต่ผลไม่เป็นไปตามเป้า')}</p>${data.costItems.map(ci=>`<p>${esc(ci.name)} · ${esc(ci.usageQty ?? ci.qty)} ${esc(ci.usageUnit || ci.unit || '')} · ${fmtMoney(ci.totalCost)} บาท</p>`).join('')}<strong>ต้นทุนจริง ${fmtMoney(data.cost)} บาท</strong><p>บันทึกแทนรายการเดิม ไม่เพิ่มต้นทุนซ้ำ · สต็อกปรับตามปริมาณใช้จริงที่ตรวจแล้ว</p>`;
        document.getElementById('taskSubmitButton').textContent='ยืนยันปริมาณและต้นทุน';review.focus();return false;
      }
    }
  }
  if (typeof projectEntryPrepare === 'function') projectEntryPrepare(data, existing);
  /* บันทึกงาน (ใหม่ หรือแก้ไข) — คืนค่าและปิด modal */
  const commit = (restocked) => {
    // ถ้าติ๊ก "จบการปลูกรอบนี้" -> ปิดรอบทันที
    const saved = S.tasks.find(t => t.id === savedTaskId);
    if (saved) closeCycleForTask(S, saved);
    saveState(S);
    if (typeof projectEntrySaved === 'function' && !projectEntrySaved(savedTaskId)) return;
    if (!editId && typeof TaskWizard !== 'undefined') TaskWizard.completed();
    if (typeof FarmOverview !== 'undefined') FarmOverview.recordSaved(overviewSavedIds);
    if (saved && data.type === 'inspect') Inspection.weatherAfterSave(saved);
    closeModal();
    render();
    if (savedTaskId && shouldOpenDoneFlow) {
      setTimeout(() => App.modalTaskComplete(savedTaskId, doneFlowReturnToDetail), 0);
    } else if (data.type === 'inspect' && data.status === 'done') {
      App.viewTask(savedTaskId);
    } else if (editId && taskEditReturnToDetail) {
      App.viewTask(editId);
    }
    taskEditReturnToDetail = false;
    taskEditingId = "";
    if (restocked) toast("บันทึกแล้ว · คืนสต็อกส่วนที่ไม่ได้ใช้");
  };
  if (existing) {
    // กันไม่ให้ plotId เดิมหายเมื่อเลือกรอบใหม่ / ไม่เลือกรอบ
    if (data.cycleId) {
      const c = cycleById(S, data.cycleId);
      if (c) data.plotId = c.plotId;
    }
    const oldUsed = hasTaskStockUse(existing);
    const newUsed = data.costItems.some(it => it.stockId && it.qty > 0) || (data.stockId && data.qty > 0);
    /* กรณีแก้ไขงานที่เคยใช้สต็อก (หรือเพิ่มการใช้ใหม่) → ถามว่าของใช้จริงหรือยัง */
    const saveEdit = stockAction => {
      const oldSeries = existing.repeat?.seriesId;
      try { updateTask(S, existing.id, data, stockAction); }
      catch (e) { toast(e.message); return; }
      if (oldSeries && !data.repeat?.active) stopRepeatingTaskSeries(S, oldSeries);
      if (["done", "failed"].includes(existing.status) && existing.repeat?.active) scheduleNextRepeatingTask(S, existing, taskDoneDate(existing));
      delete S.notifDismissed[existing.id];
      toast(data.status === "planned" && existing.stockState === "reserved" ? "บันทึกแผนแล้ว · จองสต็อกไว้ ยังไม่ตัดของ" : "บันทึกการแก้ไขแล้ว");
      commit();
    };
    if (oldUsed) {
      const changed = JSON.stringify((existing.costItems || []).map(i => [i.stockId, i.qty]))
        !== JSON.stringify(data.costItems.map(i => [i.stockId, i.qty]));
      if (oldUsed && !newUsed) {
        // เคยใช้สต็อกแต่ตอนแก้ไขเอาออก → ถามว่าจะคืนไหม
        confirmChoice("ได้ใช้ของจากสต็อกแล้วหรือยัง?",
          `งานนี้เคยเบิกของจากสต็อก ${taskStockItems(existing).length} รายการ ตอนนี้คุณนำรายการสต็อกออก — ถ้ายังไม่ได้ใช้จริง ระบบจะคืนของเข้าสต็อก`,
          [
            { label: "ยังไม่ได้ใช้ — คืนสต็อก", cls: "btn-primary", value: "restock" },
            { label: "ใช้แล้ว", cls: "btn-ghost", value: "keep" },
            { label: "ยกเลิก", cls: "btn-danger-soft", value: "cancel" }
          ],
          v => {
            if (v === "cancel") return;
            saveEdit(v === "restock" ? "replace" : "keep");
          });
        return false;
      }
      if (changed && newUsed) {
        // เปลี่ยนจำนวน/รายการสต็อก → ถามว่าจะคืนแล้วตัดใหม่ หรือถือว่าใช้ไปแล้ว
        const diff = describeStockDiff(existing, data);
        confirmChoice("ใช้ของจากสต็อกแล้วหรือยัง?",
          `มีการแก้ไขการใช้สต็อก (${diff}) — ถ้ายังไม่ได้ใช้จริง จะคืนของเดิมและ${data.status === "done" ? "ตัดยอดใหม่" : "จองตามแผนใหม่"}`,
          [
            { label: "ยังไม่ได้ใช้ — ปรับยอดใหม่", cls: "btn-primary", value: "restock" },
            { label: "ใช้แล้ว (ไม่คืน)", cls: "btn-ghost", value: "keep" },
            { label: "ยกเลิก", cls: "btn-danger-soft", value: "cancel" }
          ],
          v => {
            if (v === "cancel") return;
            saveEdit(v === "restock" ? "replace" : "keep");
          });
        return false;
      }
    }
    saveEdit(oldUsed ? "keep" : "replace");
  } else {
    let created;
    let createdTasks;
    let createdCount = 1;
    try {
      if (typeof TaskWizard !== 'undefined' && TaskWizard.active() && TaskWizard.usesPlots()) {
        const batch = addTasksForPlots(S, data, TaskWizard.selections());
        createdTasks = batch; created = batch[0]; createdCount = batch.length;
      } else { created = addTask(S, data); createdTasks = [created]; }
      createdTasks.forEach(task => scheduleNextRepeatingTask(S, task, taskDoneDate(task)));
    } catch (e) { toast(e.message); return false; }
    savedTaskId = created ? created.id : "";
    overviewSavedIds = createdTasks.map(task => task.id);
    const msg = data.status === "planned" ? "บันทึกแผนแล้ว · ยังไม่ตัดสต็อก"
      : data.revenue > 0 ? `บันทึกกิจกรรมแล้ว · รายรับ ${fmtMoney(data.revenue)} บาท`
      : data.cost > 0 ? `บันทึกกิจกรรมแล้ว · ต้นทุน ${fmtMoney(data.cost)} บาท`
      : "บันทึกกิจกรรมแล้ว";
    toast(createdCount > 1 ? msg + ` · แยก ${createdCount} แปลง` : msg);
    commit();
  }
  return false;
};

/* ---- valve schedule modal ---- */
App.modalValve = function (id) {
  const v = S.valves.find(x => x.id === id);
  if (!v) return;
  const rows = v.schedule.map((s, i) => `
    <div class="row" style="gap:8px;margin-bottom:8px">
      <input type="time" value="${s.start}" class="vs-start" style="flex:1">
      <span class="muted">–</span>
      <input type="time" value="${s.end}" class="vs-end" style="flex:1">
      <button type="button" class="btn btn-sm btn-danger-soft" onclick="App.delSchedule('${id}', ${i})">✕</button>
    </div>`).join("");
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic("clock")} ตั้งเวลา — ${esc(v.name)}</h3>
    <div class="modal-sub">กำหนดช่วงเวลาที่วาล์วทำงานอัตโนมัติ (Schedule)</div>
    <div class="field" id="scheduleRows"><label>กำหนดการ</label>${rows || `<div class="muted">ยังไม่มีกำหนดการ</div>`}</div>
    <div class="row" style="gap:8px">
      <input type="time" id="ns_start" value="05:30" style="flex:1">
      <span class="muted">–</span>
      <input type="time" id="ns_end" value="07:30" style="flex:1">
      <button type="button" class="btn btn-sm btn-primary" onclick="App.addSchedule('${id}')">＋ เพิ่ม</button>
    </div>
    <div class="modal-actions">
      <button class="btn btn-ghost" onclick="App.closeModal()">ปิด</button>
      <button class="btn btn-primary" onclick="App.saveSchedules('${id}')">บันทึก</button>
    </div>`);
};
App.addSchedule = function (id) {
  const v = S.valves.find(x => x.id === id);
  if (!v) return;
  const s = document.getElementById("ns_start").value;
  const e = document.getElementById("ns_end").value;
  if (s && e) { v.schedule.push({ start: s, end: e }); saveState(S); }
  App.modalValve(id);
};
App.delSchedule = function (id, idx) {
  const v = S.valves.find(x => x.id === id);
  if (v) { v.schedule.splice(idx, 1); saveState(S); }
  App.modalValve(id);
};
App.saveSchedules = function (id) {
  const v = S.valves.find(x => x.id === id);
  if (!v) return;
  const starts = document.querySelectorAll(".vs-start");
  const ends = document.querySelectorAll(".vs-end");
  v.schedule = [];
  starts.forEach((el, i) => {
    if (el.value && ends[i] && ends[i].value) v.schedule.push({ start: el.value, end: ends[i].value });
  });
  saveState(S);
  closeModal();
  render();
  toast("บันทึกกำหนดการแล้ว");
};

/* ---------------- FAB drawer ---------------- */
const fabDock = document.getElementById("fabDock");
const fabBtn = document.getElementById("fabBtn");
function closeFAB() {
  fabDock.classList.remove("open");
  fabBtn.setAttribute("aria-expanded", "false");
}
fabBtn.addEventListener("click", () => {
  const open = fabDock.classList.toggle("open");
  fabBtn.setAttribute("aria-expanded", String(open));
});
App.quickAction = function (act) {
  closeFAB();
  if (act === "task") {
    App.modalTask(todayISO());
    return;
  }
  if (act === "lark") {
    route.view = "stock";
    render();
    requestAnimationFrame(() => App.larkStockSync());
    return;
  }
  if (act === "stock") {
    route.view = "stock";
    render();
    requestAnimationFrame(() => App.modalStock());
    return;
  }
  if (act === "sale") {
    App.modalSale();
    return;
  }
  if (act === "plot") {
    route.view = "plots";
    route.tab = "plots";
    render();
    requestAnimationFrame(() => App.modalPlot());
  }
};
fabDock.querySelectorAll(".fab-item").forEach(btn => {
  btn.addEventListener("click", () => {
    App.quickAction(btn.dataset.action);
  });
});

/* ---------------- Interactive tour ---------------- */
const TOUR_STEPS = [
  { sel: ".today-card", title: "1 · งานวันนี้", text: "ดูงานที่ต้องจัดการวันนี้ก่อน และกดเพิ่มงานใหม่จากตรงนี้ได้ทันที", pos: "below" },
  { sel: "#kpiRow", title: "2 · ตัวเลขสำคัญ", text: "กำไรสุทธิ พื้นที่ และรอบปลูก สรุปให้ดูเร็วบนหน้าแรก", pos: "below" },
  { sel: "#fabBtn", title: "3 · ปุ่มลัด", text: "ปุ่มกลมมุมขวาล่างจะแสดงคำสั่งที่เกี่ยวกับหน้าที่กำลังใช้อยู่", pos: "left" },
  { sel: "#bottomNav", title: "4 · เมนูหลัก", text: "หน้าแรก ฟาร์ม แปลง สต็อก กิจกรรม และเพิ่มเติม กดเพื่อสลับหน้าได้ทันที", pos: "below" },
  { sel: "#tourBtn", title: "5 · จบการแนะนำ", text: "พร้อมแล้ว กดปุ่มแนะนำระบบได้ทุกเมื่อเพื่อดูทัวร์อีกครั้ง", pos: "below" },
];
App.startTour = function () {
  closeFAB();
  S.tourDone = true;
  saveState(S);
  route.view = "home";
  render();
  let idx = 0;
  const ov = document.getElementById("tourOverlay");
  ov.hidden = false;
  ov.innerHTML = `<div class="tour-dim"></div><div class="tour-bubble"></div>`;
  const dim = ov.querySelector(".tour-dim");
  const bubble = ov.querySelector(".tour-bubble");
  /* กดปุ่มใน bubble ต้องไม่ทะลุไป trigger การกดผ่าน overlay */
  bubble.addEventListener("click", e => e.stopPropagation());
  function step(i) {
    const st = TOUR_STEPS[i];
    const el = document.querySelector(st.sel);
    if (!el) { App.tourGo(i + 1); return; }
    /* เลื่อน element ให้อยู่ในจอถ้าจำเป็น (element ที่ fixed เช่น bottomNav/FAB จะไม่เลื่อน) */
    if (st.scroll !== false && typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "nearest", behavior: "auto" });
    const r = el.getBoundingClientRect();
    dim.style.left = r.left + "px";
    dim.style.top = r.top + "px";
    dim.style.width = r.width + "px";
    dim.style.height = r.height + "px";
    dim.style.borderRadius = "12px";
    bubble.innerHTML = `
      <div class="tb-title">${st.title}</div>
      <div class="tb-text">${st.text}</div>
      <div class="tb-actions">
        <span class="tb-pos">${i + 1} / ${TOUR_STEPS.length}</span>
        ${i > 0 ? `<button class="btn btn-sm btn-ghost" onclick="App.tourGo(${i - 1})">← ก่อนหน้า</button>` : ""}
        <button class="btn btn-sm btn-primary" onclick="App.tourGo(${i + 1})">${i === TOUR_STEPS.length - 1 ? "เสร็จสิ้น ✓" : "ถัดไป →"}</button>
      </div>`;
    // place bubble — ให้อยู่ในจอเสมอ: ถ้าข้างล่างไม่พอให้พลิกไปข้างบน (เช่น #bottomNav อยู่ขอบล่าง)
    const vw = window.innerWidth, vh = window.innerHeight;
    const bh = bubble.offsetHeight, bw = bubble.offsetWidth;
    let left = Math.max(8, Math.min(r.left, vw - bw - 8));
    let top;
    const fitsBelow = r.bottom + bh + 16 <= vh;
    const fitsAbove = r.top - bh - 12 >= 8;
    if (st.pos === "above") top = fitsAbove ? r.top - bh - 12 : r.bottom + 12;
    else if (st.pos === "below") top = fitsBelow ? r.bottom + 12 : r.top - bh - 12;
    else top = r.top + Math.max(0, (r.height - bh) / 2); // left/right → จัดกลางแนวตั้ง
    top = Math.max(8, Math.min(top, vh - bh - 8));
    bubble.style.left = left + "px";
    bubble.style.top = top + "px";
    // กดที่ไหนก็ไปขั้นถัดไป (ขั้นสุดท้าย = จบทัวร์) — กัน bubble ติดค้าง
    ov.onclick = () => App.tourGo(idx + 1);
  }
  App.tourGo = function (i) {
    if (i >= TOUR_STEPS.length || i < 0) { App.tourEnd(); return; }
    idx = i;
    step(i);
  };
  step(0);
};
App.tourEnd = function () {
  const ov = document.getElementById("tourOverlay");
  ov.hidden = true;
  ov.innerHTML = "";
  toast("จบการแนะนำระบบ");
};

/* ---------------- charts wiring ---------------- */
function drawCharts() {
  if (trialChartObserver) { trialChartObserver.disconnect(); trialChartObserver=null; }
  if (route.view === "plots" && route.tab === "trials") {
    if (typeof ResizeObserver !== 'undefined') {
      trialChartObserver=new ResizeObserver(entries=>entries.forEach(({target:el})=>{
        const tr=trialById(S,el.dataset.trialSeries);
        if(tr && el.isConnected) { const data=trialComparisonData(tr); Charts.series(el,data.dates,data.series,trialChartOptions(data)); }
      }));
    }
    document.querySelectorAll('[data-trial-series]').forEach(el => {
      const tr=trialById(S,el.dataset.trialSeries);
      if(tr) { const data=trialComparisonData(tr); Charts.series(el,data.dates,data.series,trialChartOptions(data)); }
      trialChartObserver?.observe(el);
    });
    document.querySelectorAll('[data-trial-snapshot]').forEach(el => {
      const tr=trialById(S,el.dataset.trialSnapshot);
      if(tr) { const data=trialComparisonData(tr), date=trialSnapshotDate(tr,data);
        Charts.bars(el,data.series.map(s=>({label:esc(s.label),value:s.points.find(p=>p.date===date)?.value,color:s.color})).filter(p=>p.value !== null && p.value !== undefined));
      }
    });
    document.querySelectorAll("[data-trial-mean]").forEach(el => {
      const tr = trialById(S, el.dataset.trialMean);
      const items = tr ? trialMeanChartItems(tr) : [];
      if (items.length) Charts.bars(el, items);
    });
    document.querySelectorAll("[data-trial-trend]").forEach(el => {
      const tr = trialById(S, el.dataset.trialTrend);
      const items = tr ? trialTrendChartItems(tr) : [];
      if (items.length) Charts.line(el, items);
    });
  }
  if (route.view === "analytics" || (route.view === "farm" && route.tab === "analytics")) {
    const yr = String(route.year || Number(todayISO().slice(0, 4)));
    /* แท็บร้านค้า: กราฟยอดขายรายเดือน (chartYear/chartCrop/chartCost ไม่มีใน DOM) */
    if (route.analyticsTab === "shop") {
      const el = document.getElementById("chartSale");
      if (el) Charts.bars(el, salesMonthlySeries(S, yr), { color: "#2563eb" });
      return;
    }
    const months = monthlySeries(S, yr);
    Charts.bars(document.getElementById("chartYear"), months);
    /* กำไรรายแปลง: เขียว = กำไร แดง = ขาดทุน (ตามเครื่องหมายค่า) */
    const plotRows = plotYearProfits(S, yr);
    if (plotRows.length) {
      Charts.bars(document.getElementById("chartPlot"), plotRows.map(p => ({
        label: p.name,
        value: p.net
      })));
    }
    const cropBars = cropMargins(S, yr).filter(c => c.revenue > 0).map(c => ({
      label: c.crop.split(" ")[0],
      value: c.margin,
      color: "#16a34a"
    }));
    Charts.bars(document.getElementById("chartCrop"), cropBars);
    const costs = costBreakdown(S, yr);
    const totalCost = costs.reduce((a, c) => a + c.value, 0);
    Charts.donut(document.getElementById("chartCost"), costs, {
      centerLabel: fmtMoney(totalCost), centerSub: "ต้นทุนรวม (บาท)"
    });
    /* การใช้ยารายแปลง: แท่งสีเหลือง (หมวดสารเคมี) */
    const chemRows = plotChemUse(S, yr);
    if (chemRows.length) {
      Charts.bars(document.getElementById("chartChem"), chemRows.map(c => ({
        label: c.name,
        value: c.cost,
        color: "#f59e0b"
      })));
    }
  }
}

/* ---------------- init ---------------- */
/* ปุ่มแนะนำระบบ (ทัวร์) — เดิมลืมผูก event ทำให้กดไม่ได้ */
const tourBtn = document.getElementById("tourBtn");
if (tourBtn) tourBtn.addEventListener("click", () => App.startTour());
const editBtn = document.getElementById("editBtn");
if (editBtn) editBtn.addEventListener("click", () => App.openEditor());
/* ปุ่มกระดิ่งแจ้งเตือน */
const notifBtn = document.getElementById("notifBtn");
if (notifBtn) notifBtn.addEventListener("click", () => App.toggleNotif());
/* คืนค่าหน้าล่าสุดหลังรีเฟรช (จาก sessionStorage) — ถ้าไม่มี หรือหน้าไม่ถูกต้องกับโหมด ระบบจะคืนค่าให้เอง */
try {
  const saved = JSON.parse(sessionStorage.getItem(ROUTE_STORE) || "null");
  if (saved && saved.view) {
    route.view = saved.view;
    if (saved.tab) route.tab = saved.tab;
    if (saved.analyticsTab) route.analyticsTab = saved.analyticsTab;
    if (saved.plotId) route.plotId = saved.plotId;
    if (saved.projectId) route.projectId = saved.projectId;
    if (saved.cycleId) route.cycleId = saved.cycleId;
    if (saved.trialId) route.trialId = saved.trialId;
    if (saved.trialMetricId) route.trialMetricId = saved.trialMetricId;
    if (saved.trialTreatmentId) route.trialTreatmentId = saved.trialTreatmentId;
    if (['record','compare','history','plan'].includes(saved.trialSection)) route.trialSection = saved.trialSection;
    if (trialValidDate(saved.trialRangeStart) && saved.trialRangeStart <= todayISO()) route.trialRangeStart=saved.trialRangeStart;
    if (trialValidDate(saved.trialRangeEnd) && saved.trialRangeEnd <= todayISO()) route.trialRangeEnd=saved.trialRangeEnd;
    if (trialValidDate(saved.trialSnapshotDate)) route.trialSnapshotDate=saved.trialSnapshotDate;
    if (trialValidDate(saved.trialBaselineDate)) route.trialBaselineDate=saved.trialBaselineDate;
    if (typeof saved.trialHistoryMetric === 'string') route.trialHistoryMetric=saved.trialHistoryMetric;
    if (Array.isArray(saved.trialHiddenTreatments)) route.trialHiddenTreatments=saved.trialHiddenTreatments.filter(id=>typeof id==='string');
    route.trialPhotosOnly=saved.trialPhotosOnly===true;
    if (route.trialRangeStart && route.trialRangeEnd && route.trialRangeStart > route.trialRangeEnd) { route.trialRangeStart=''; route.trialRangeEnd=''; }
    if (/^\d{4}-\d{2}-\d{2}$/.test(saved.trialDate || '') && saved.trialDate <= todayISO()) route.trialDate = saved.trialDate;
    if (saved.year) route.year = saved.year;
  }
} catch (e) {}
try {
  const previewUrl = new URL(location.href);
  const previewHost = String(location.hostname || "").toLowerCase();
  const localSensorRoute = (previewHost === "localhost" || previewHost === "127.0.0.1") &&
    (previewUrl.searchParams.get("sensorPreview") === "1" ||
      (typeof FarmUltimateRuntime !== "undefined" && FarmUltimateRuntime.isRealSensorStaging));
  if (localSensorRoute) {
    route.view = "iot";
  }
} catch (e) {}

if (new URLSearchParams(location.search).get('ledgerPreview') === '1') route.view = 'ledgerPreview';
else if (route.view === 'ledgerPreview') route.view = 'home';
render();
