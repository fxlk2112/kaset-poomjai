/* ---------------- การขายสินค้า + ใบเสร็จรับเงิน ---------------- */
let saleItems = [];      // รายการขายชั่วคราว: {stockId, name, unit, qty, price}
let saleQueries = {};    // คำค้นหาสต็อกต่อแถว
let saleEditingId = "";
let saleSlipDraft = null;
function saleSlipSession() { return typeof Auth === 'undefined' ? null : Auth.session; }
function saleSlipCurrent(draft) {
  return !!draft && draft === saleSlipDraft && draft.session === saleSlipSession() && draft.form && draft.form.isConnected && draft.form === document.getElementById('saleForm');
}
function saleSlipsOf(sale) {
  try { return cleanSalePaymentSlips(sale?.paymentSlips); } catch (_) { return []; }
}
function saleSlipCards(slips, saleId, editable) {
  return slips.map((slip,i)=>`<div class="sale-slip-card"><button type="button" class="sale-slip-open" onclick="App.saleViewSlip('${saleId}',${i})" aria-label="ดูสลิป ${i+1}">${slip.src ? `<img src="${esc(slip.src)}" alt="สลิป ${i+1}">` : `<span class="sale-slip-icon">${ic('image')}</span>`}<span><b>สลิป ${i+1}</b><small>${esc(slip.name)}</small><small>กดดูรูปใหญ่</small></span></button>${editable ? `<button type="button" class="btn btn-icon btn-ghost" aria-label="นำสลิป ${i+1} ออก" onclick="App.saleRemoveSlip(${i})">${ic('trash')}</button>` : ''}</div>`).join('');
}
function saleSlipFormHtml() {
  return `<section class="sale-slips" aria-labelledby="saleSlipTitle"><div class="sale-slip-heading"><div><h4 id="saleSlipTitle">สลิปชำระเงิน <span class="muted">(ไม่บังคับ)</span></h4><p>แนบได้ 3 รูป · JPG, PNG หรือ WebP ไม่เกิน 5 MB ต่อรูป</p></div><label class="btn btn-outline sale-slip-picker">${ic('plus')} แนบสลิป<input id="saleSlipInput" type="file" accept="image/jpeg,image/png,image/webp" multiple aria-label="แนบสลิปชำระเงิน" onchange="App.saleAddSlips(this.files);this.value=''"></label></div><div id="saleSlipList" class="sale-slip-list"></div><p id="saleSlipStatus" role="status" aria-live="polite">ยังไม่ได้แนบสลิป</p></section>`;
}
function saleSlipRefresh(message) {
  const d=saleSlipDraft;if(!saleSlipCurrent(d))return;
  document.getElementById('saleSlipList').innerHTML=saleSlipCards(d.slips,'',true);
  document.getElementById('saleSlipStatus').textContent=message || (d.slips.length ? `แนบแล้ว ${d.slips.length} รูป · จะบันทึกพร้อมรายการขาย` : 'ยังไม่ได้แนบสลิป');
  document.getElementById('saleSlipInput').disabled=d.busy || d.slips.length>=3;
  document.getElementById('saleSubmit').disabled=d.busy;
  document.querySelectorAll('#saleSlipList button').forEach(b=>b.disabled=d.busy);
}
App.saleAddSlips = async function(files) {
  const d=saleSlipDraft, selected=Array.from(files || []);if(!saleSlipCurrent(d) || d.busy || !selected.length)return;
  if(d.slips.length+selected.length>3){saleSlipRefresh('แนบได้ไม่เกิน 3 รูปต่อรายการขาย');return;}
  if(selected.some(f=>!['image/jpeg','image/png','image/webp'].includes(f.type) || !f.size || f.size>5*1024*1024)){saleSlipRefresh('ใช้รูป JPG, PNG หรือ WebP ขนาดไม่เกิน 5 MB ต่อรูป');return;}
  d.busy=true;saleSlipRefresh('กำลังเตรียมสลิป…');
  try {
    const added=[];
    for(const file of selected){
      let src=await downscaleImage(file,1600,0.88);
      if(!saleSlipCurrent(d))return;
      let key;
      if(d.session && !d.session.localPreview && navigator.onLine!==false){
        const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
        try{
          const response=await fetch(AUTH_API,{method:'POST',headers:{'Content-Type':'application/json'},signal:controller.signal,body:JSON.stringify({action:'sale_slip_put',token:d.session.token,data:src.split(',')[1],contentType:'image/jpeg'})});
          const result=await response.json();if(result.ok)key=result.data?.key;
        }catch(_){}finally{clearTimeout(timer);}
        if(!saleSlipCurrent(d))return;
      }
      if(!key){
        if(src.length>180000)src=await downscaleImage(file,1280,0.72);
        if(src.length>180000)throw new Error('รูปนี้ใหญ่เกินสำหรับบันทึกในเครื่อง กรุณาครอบรูปเฉพาะสลิปแล้วลองใหม่');
      }
      if(!saleSlipCurrent(d))return;
      added.push(...cleanSalePaymentSlips([{id:uid(),name:file.name,...(key?{key}:{src})}]));
    }
    d.slips.push(...added);d.form.closest('.modal').dataset.dirty='true';
    d.message=added.some(s=>s.src) ? 'เตรียมสลิปแล้ว · เก็บพร้อมรายการขายในเครื่อง และรอซิงก์เมื่อพร้อม' : 'เตรียมสลิปแล้ว · กดบันทึกรายการขายเพื่อแนบ';
  }catch(error){d.message=error.message || 'อ่านรูปไม่ได้ กรุณาลองรูปอื่น';}
  finally{d.busy=false;if(saleSlipCurrent(d))saleSlipRefresh(d.message);}
};
App.saleRemoveSlip = function(index) {
  const d=saleSlipDraft;if(!saleSlipCurrent(d) || d.busy)return;
  d.slips.splice(index,1);d.form.closest('.modal').dataset.dirty='true';saleSlipRefresh();
};
App.saleViewSlip = async function(id,index) {
  if(typeof Auth!=='undefined' && Auth.shareMode)return;
  const d=saleSlipDraft, sale=id ? (S.sales || []).find(s=>s.id===id) : null;
  if(!id && !saleSlipCurrent(d))return;
  const slip=(id?saleSlipsOf(sale):d.slips)[index];if(!slip)return;
  const session=saleSlipSession(),modal=document.querySelector('#modalRoot .modal');
  try{
    let src=slip.src;
    if(slip.key){
      if(!session || session.localPreview)throw new Error('เข้าสู่ระบบออนไลน์เพื่อเปิดสลิปนี้');
      toast('กำลังเปิดสลิป…');
      const r=await authCall('sale_slip_get',{token:session.token,key:slip.key});
      if(!r.ok)throw new Error(r.error || 'เปิดสลิปไม่ได้');src=r.data?.src;
    }
    if(session!==saleSlipSession() || modal!==document.querySelector('#modalRoot .modal') || (!id && !saleSlipCurrent(d)))return;
    if(!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(src || ''))throw new Error('รูปสลิปไม่ถูกต้อง');
    showTaskLightbox([src],0,()=> '');
    const img=document.querySelector('#taskLightbox img');if(img)img.alt='สลิปชำระเงิน '+(index+1);
  }catch(error){if(session===saleSlipSession())toast(error.message);}
};
function saleSlipDetailHtml(sale) {
  if(typeof Auth!=='undefined' && Auth.shareMode)return '';
  const slips=saleSlipsOf(sale);
  return `<section class="sale-slips"><h4>สลิปชำระเงิน${slips.length?' · '+slips.length+' รูป':''}</h4>${slips.length?`<div class="sale-slip-list">${saleSlipCards(slips,sale.id,false)}</div>`:'<p class="muted">ยังไม่ได้แนบสลิป</p>'}</section>`;
}
const SALE_TEMPLATE_FIELDS = [
  { key: 'layout', label: 'รูปแบบกระดาษ', max: 16, options: [['modern', 'แบบเรียบง่าย'], ['fus', 'แบบตาราง FUS (19 แถว)']] },
  { key: 'brand', label: 'ชื่อร้าน / ฟาร์ม', max: 100 },
  { key: 'address', label: 'ที่อยู่ / เบอร์ติดต่อ', max: 300, optional: true, multiline: true },
  { key: 'title', label: 'ชื่อเอกสาร', max: 60 },
  { key: 'customer', label: 'หัวข้อชื่อลูกค้า', max: 30 },
  { key: 'date', label: 'หัวข้อวันที่', max: 30 },
  { key: 'receiver', label: 'ช่องลงชื่อฝั่งซ้าย', max: 50 },
  { key: 'sender', label: 'ช่องลงชื่อฝั่งขวา', max: 50 },
  { key: 'footer', label: 'ข้อความท้ายกระดาษ', max: 300, optional: true, multiline: true },
  ...['ลำดับ', 'รหัส', 'รายการ', 'จำนวน', 'หน่วย/ชิ้น', 'ราคาต่อหน่วย', 'ราคารวม'].map((label, i) => ({ key: 'col' + i, label, max: 30, column: true }))
];
function saleTemplateDefaults() {
  return { layout: 'modern', brand: T('brandName'), address: '', title: 'ใบส่งสินค้า', customer: 'ชื่อ', date: 'วันที่', receiver: 'ผู้รับของ', sender: 'ผู้ส่งของ', footer: T('brandSub'), col0: 'ลำดับ', col1: 'รหัส', col2: 'รายการ', col3: 'จำนวน', col4: 'หน่วย/ชิ้น', col5: 'ราคาต่อหน่วย', col6: 'ราคารวม' };
}
function saleTemplate(raw = S.saleTemplate) {
  const defaults = saleTemplateDefaults();
  return Object.fromEntries(SALE_TEMPLATE_FIELDS.map(f => {
    const value = raw && typeof raw[f.key] === 'string' ? raw[f.key].trim().slice(0, f.max) : defaults[f.key];
    if (f.options) return [f.key, f.options.some(([key]) => key === value) ? value : defaults[f.key]];
    return [f.key, value || (f.optional ? '' : defaults[f.key])];
  }));
}
function saleTemplateFormValue() {
  return Object.fromEntries(SALE_TEMPLATE_FIELDS.map(f => [f.key, document.getElementById('saleTpl_' + f.key).value.trim()]));
}
function saleTemplatePreviewSale(id) {
  return (S.sales || []).find(s => s.id === id) || { no: 'ตัวอย่าง', date: todayISO(), customer: 'ลูกค้าตัวอย่าง', items: [{ name: 'สินค้าตัวอย่าง', code: '001', qty: 1, unit: 'ขวด', price: 380, total: 380 }], discount: 0, payMethod: 'cash' };
}
App.saleTemplatePreview = function (id) {
  const el = document.getElementById('saleTemplatePreview');
  if (el) el.innerHTML = saleReceiptHtml(saleTemplatePreviewSale(id), saleTemplate(saleTemplateFormValue()));
};
App.saleTemplateBack = function (id) {
  if (id) App.viewSale(id); else App.saleHistory();
};
App.editSaleTemplate = function (id = '') {
  const tpl = saleTemplate();
  const field = f => `<div class="field"><label for="saleTpl_${f.key}">${esc(f.label)}</label>${f.options
    ? `<select id="saleTpl_${f.key}">${f.options.map(([value, label]) => `<option value="${value}" ${tpl[f.key] === value ? 'selected' : ''}>${label}</option>`).join('')}</select>` : f.multiline
    ? `<textarea id="saleTpl_${f.key}" rows="2" maxlength="${f.max}">${esc(tpl[f.key])}</textarea>`
    : `<input id="saleTpl_${f.key}" value="${esc(tpl[f.key])}" maxlength="${f.max}" ${f.optional ? '' : 'required'}>`}</div>`;
  openModal(`<button class="modal-x" onclick="App.saleTemplateBack('${id}')" aria-label="กลับ">✕</button>
    <h3>${ic('pencil')} ปรับแบบเอกสาร</h3>
    <div class="modal-sub">ค่าเริ่มต้นของบัญชี · ใบใหม่และการพิมพ์ซ้ำ</div>
    <form id="saleTemplateForm" onsubmit="return App.saveSaleTemplate(event, '${id}')" oninput="App.saleTemplatePreview('${id}')">
      <div class="sale-template-toolbar"><button type="button" class="btn btn-outline btn-sm" onclick="App.useFusSaleTemplate('${id}')">${ic('copy')} ใช้แบบต้นฉบับ FUS</button></div>
      <div class="form-row-2">${SALE_TEMPLATE_FIELDS.filter(f => !f.column).map(field).join('')}</div>
      <details class="sale-template-columns"><summary>หัวตารางสินค้า</summary><div class="form-row-2">${SALE_TEMPLATE_FIELDS.filter(f => f.column).map(field).join('')}</div></details>
      <details open class="sale-template-preview"><summary>ตัวอย่างก่อนบันทึก</summary><div id="saleTemplatePreview" class="receipt-scroll" tabindex="0" role="region" aria-label="ตัวอย่างเอกสาร">${saleReceiptHtml(saleTemplatePreviewSale(id), tpl)}</div></details>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="App.resetSaleTemplate('${id}')">${ic('refresh')} คืนแบบเริ่มต้น</button>
        <button type="button" class="btn btn-ghost" onclick="App.saleTemplateBack('${id}')">ยกเลิก</button>
        <button type="submit" class="btn btn-primary">${ic('save')} บันทึกเป็นแบบประจำ</button>
      </div>
    </form>`);
};
App.useFusSaleTemplate = function (id) {
  const preset = { layout: 'fus', brand: 'FUS', title: 'รายการเบิก/ขายสินค้า', receiver: 'ผู้รับของ', sender: 'ผู้ส่งของ', footer: '' };
  Object.entries(preset).forEach(([key, value]) => { document.getElementById('saleTpl_' + key).value = value; });
  App.saleTemplatePreview(id);
};
App.resetSaleTemplate = function (id) {
  const defaults = saleTemplateDefaults();
  SALE_TEMPLATE_FIELDS.forEach(f => { document.getElementById('saleTpl_' + f.key).value = defaults[f.key]; });
  App.saleTemplatePreview(id);
};
App.saveSaleTemplate = function (e, id) {
  e.preventDefault();
  const raw = saleTemplateFormValue();
  const invalid = SALE_TEMPLATE_FIELDS.find(f => (!f.optional && !raw[f.key]) || raw[f.key].length > f.max);
  if (invalid) { toast('ตรวจสอบช่อง ' + invalid.label); document.getElementById('saleTpl_' + invalid.key).focus(); return false; }
  const previous = S.saleTemplate;
  S.saleTemplate = saleTemplate(raw);
  saveState(S);
  if (storageSaveFailed) { S.saleTemplate = previous; return false; }
  App.saleTemplateBack(id);
  toast('บันทึกแบบประจำแล้ว');
  return false;
};
/* ขายจากสต็อกหลัก (หน่วยเต็ม) เท่านั้น — ไม่นับของที่เปิดใช้แล้ว */
function saleAvail(x) { return stockSealedAvailable(S, x.id); }
function salePriceFromMode(st, mode) {
  if (!st) return 0;
  if (mode === "member") return Number(st.memberPrice) || 0;
  if (mode === "sale") return Number(st.salePrice) || 0;
  return 0;
}
function salePriceModeOf(st, price) {
  const v = Number(price) || 0;
  if (st && Number(st.memberPrice) > 0 && v === Number(st.memberPrice)) return "member";
  if (st && Number(st.salePrice) > 0 && v === Number(st.salePrice)) return "sale";
  return "custom";
}
function saleItemsHtml(i) {
  const it = saleItems[i];
  if (!it) return "";
  const q = (saleQueries[i] || "").trim().toLowerCase();
  const list = S.stock.filter(x => {
    const avail = saleAvail(x);
    if (avail <= 0) return false;
    return !q || x.name.toLowerCase().includes(q) || (x.code || "").toLowerCase().includes(q) || x.unit.toLowerCase().includes(q) || (x.category || "").toLowerCase().includes(q);
  });
  if (!list.length) return `<div class="muted" style="font-size:.72rem;padding:6px 2px">${q ? "ไม่พบรายการที่ค้นหา" : "ยังไม่มีของในสต็อกหลัก — ไปรับของเข้าก่อน"}</div>`;
  let shown = q ? list.slice(0, 20) : list.slice(0, 5);
  if (it.stockId && !shown.some(x => x.id === it.stockId)) {
    const picked = list.find(x => x.id === it.stockId) || stockById(S, it.stockId);
    if (picked && saleAvail(picked) > 0) shown = [picked, ...shown].slice(0, q ? 20 : 5);
  }
  const more = list.length - shown.length;
  return shown.map(x => {
    const sel = it.stockId === x.id;
    const sub = `ขายได้ ${fmtNum(saleAvail(x))} ${esc(x.unit)}`;
    const sp = Number(x.salePrice) || 0;
    const mp = Number(x.memberPrice) || 0;
    const priceTxt = [sp ? `ทั่วไป ${fmtMoney(sp)}` : "", mp ? `ประจำ ${fmtMoney(mp)}` : ""].filter(Boolean).join(" · ");
    return `<button type="button" class="stock-pick-item ${sel ? "selected" : ""}" onclick="App.salePick(${i}, '${x.id}')" ${sel ? `title="กดอีกครั้งเพื่อเอารายการนี้ออก"` : ""}>
      <span class="sp-name">${esc(x.name)}</span>${sel ? `<span class="sp-x">✕</span>` : `<span class="sp-sub">${sub}${priceTxt ? ` · ${esc(priceTxt)}` : ""}</span>`}
    </button>`;
  }).join("") + (more > 0 ? `<div class="sale-more-hint">${q ? `แสดง 20 รายการแรก · เหลือ ${fmtNum(more)} รายการ` : `พิมพ์ค้นหาเพื่อดูอีก ${fmtNum(more)} รายการ`}</div>` : "");
}
App.saleQuery = function (i, v) {
  saleQueries[i] = v;
  const el = document.getElementById("salePickList_" + i);
  if (el) el.innerHTML = saleItemsHtml(i);
};
App.salePick = function (i, id) {
  const it = saleItems[i];
  if (!it) return;
  /* กดรายการที่เลือกอยู่ซ้ำ -> ยกเลิกการเลือก (เอารายการนี้ออก ไม่ต้องลบทั้งแถว) */
  if (it.stockId === id) {
    it.stockId = ""; it.name = ""; it.unit = ""; it.price = 0;
    App.saleRender();
    return;
  }
  const x = stockById(S, id);
  if (!x) return;
  it.stockId = id;
  it.name = x.name;
  it.unit = x.unit;
  it.priceMode = Number(x.salePrice) > 0 ? "sale" : (Number(x.memberPrice) > 0 ? "member" : "custom");
  it.price = salePriceFromMode(x, it.priceMode);
  it.qty = it.qty || 1;
  App.saleRender();
};
App.saleSet = function (i, field, v) {
  const it = saleItems[i];
  if (!it) return;
  it[field] = v;
  if (field === "price") it.priceMode = "custom";
  if (field === "qty") App.saleCheckLimit(i);
  App.saleSum();
};
App.saleAdd = function () {
  saleItems.push({ stockId: "", name: "", unit: "", qty: 1, price: 0 });
  App.saleRender();
};
App.saleRemove = function (i) {
  saleItems.splice(i, 1);
  App.saleRender();
};
function saleLineTotal(it) {
  return Math.round((Number(it.qty) || 0) * (Number(it.price) || 0));
}
function saleLimitInfo(it) {
  if (!it || !it.stockId) return null;
  const st = stockById(S, it.stockId);
  if (!st) return null;
  const editing = saleEditingId ? (S.sales || []).find(x => x.id === saleEditingId) : null;
  const oldQty = editing ? (editing.items || []).find(o => o.stockId === it.stockId) : null;
  const max = saleAvail(st) + (oldQty ? (Number(oldQty.qty) || 0) : 0);
  const qty = Number(it.qty) || 0;
  const unit = st.unit || it.unit || "";
  let msg = `ขายได้ไม่เกิน ${fmtNum(max)} ${unit}`;
  let over = false;
  if (max <= 0) {
    msg = `"${st.name}" หมดแล้ว — ไม่มี ${unit} เหลือในสต็อกหลัก`;
    over = true;
  } else if (qty > max) {
    msg = `จำนวนเกิน — ขายได้ไม่เกิน ${fmtNum(max)} ${unit}`;
    over = true;
  }
  return { st, max, qty, unit, msg, over };
}
function saleLimitHtml(i, it) {
  const info = saleLimitInfo(it);
  if (!info) return "";
  return `<div class="stock-limit ${info.over ? "is-error" : ""}" id="saleLimit_${i}">${ic(info.over ? "alert" : "info")} ${esc(info.msg)}</div>`;
}
App.saleCheckLimit = function (i) {
  const it = saleItems[i];
  const info = saleLimitInfo(it);
  const input = document.getElementById("saleQty_" + i);
  const limit = document.getElementById("saleLimit_" + i);
  const field = input ? input.closest(".field") : null;
  const msg = info && info.over ? info.msg : "";
  if (limit && info) {
    limit.innerHTML = `${ic(info.over ? "alert" : "info")} ${esc(info.msg)}`;
    limit.classList.toggle("is-error", info.over);
  }
  if (input) {
    input.max = info ? String(info.max) : "";
    input.setCustomValidity(msg);
    if (!msg) clearModalFieldError(input);
  }
  if (field) field.classList.toggle("field-invalid", !!msg);
  return !msg;
};
App.saleSum = function () {
  saleItems.forEach((it, i) => {
    const line = document.getElementById('saleLineTotal_' + i);
    if (line) line.textContent = fmtMoney(saleLineTotal(it)) + ' บาท';
  });
  const el = document.getElementById("saleTotal");
  if (!el) return;
  const sum = saleItems.reduce((a, it) => a + saleLineTotal(it), 0);
  el.textContent = fmtMoney(sum) + " บาท";
  /* ยอดหลังหักส่วนลด */
  const disc = Number((document.getElementById("sale_discount") || {}).value) || 0;
  const gt = document.getElementById("saleGrandTotal");
  if (gt) gt.value = fmtMoney(Math.max(0, sum - disc)) + " บาท";
};
App.saleRender = function () {
  const list = document.getElementById("saleItemsList");
  if (!list) return;
  list.innerHTML = saleItems.map((it, i) => {
    const st = it.stockId ? stockById(S, it.stockId) : null;
    const max = st ? saleLimitInfo(it).max : 0;
    const priceMode = it.priceMode || salePriceModeOf(st, it.price);
    return `
    <div class="usage-row">
      <div class="usage-row-head">
        <strong>รายการที่ ${i + 1}</strong>
        <button type="button" class="btn btn-sm btn-danger-soft" onclick="App.saleRemove(${i})">${ic("trash")} ลบ</button>
      </div>
      <div class="field"><label>เลือกสินค้า</label>
        <div class="stock-picker">
          <input class="sp-search" type="text" placeholder="ค้นหาปุ๋ย/ยา/เมล็ด..." value="${esc(saleQueries[i] || "")}" oninput="App.saleQuery(${i}, this.value)">
          <div class="stock-pick-list" id="salePickList_${i}">${saleItemsHtml(i)}</div>
        </div>
      </div>
      ${it.stockId ? `
      <div class="form-row-2">
        <div class="field"><label>จำนวน * (หน่วยเต็ม)</label><input id="saleQty_${i}" type="number" min="1" max="${max}" step="1" value="${it.qty}" oninput="App.saleSet(${i}, 'qty', this.value)">
          ${saleLimitHtml(i, it)}
          <div class="hint">ขายเป็นหน่วยเต็มเท่านั้น</div></div>
        <div class="field"><label>ราคา/หน่วย (บาท)</label>
          ${st ? `<select class="sale-pricemode" onchange="App.salePriceMode(${i}, this.value)">
            ${st.salePrice ? `<option value="sale" ${priceMode === "sale" ? "selected" : ""}>ราคาทั่วไป (${fmtMoney(st.salePrice)} บาท)</option>` : ""}
            ${st.memberPrice ? `<option value="member" ${priceMode === "member" ? "selected" : ""}>ลูกค้าประจำ (${fmtMoney(st.memberPrice)} บาท)</option>` : ""}
            <option value="custom" ${priceMode === "custom" ? "selected" : ""}>พิมพ์เอง</option>
          </select>` : ""}
          <input type="number" aria-label="ราคาต่อหน่วย รายการที่ ${i + 1}" min="0" step="0.5" value="${it.price || ""}" ${st && priceMode !== "custom" ? "readonly" : ""} oninput="App.saleSet(${i}, 'price', this.value)">
        </div>
      </div>
      <div class="row row-between muted" style="font-size:.78rem;padding:2px 2px 0"><span>รวมรายการนี้</span><b id="saleLineTotal_${i}" aria-live="polite">${fmtMoney(saleLineTotal(it))} บาท</b></div>` : ""}
    </div>`;
  }).join("");
  labelFormFields(list);
  App.saleSum();
  saleItems.forEach((_, i) => App.saleCheckLimit(i));
};
App.salePriceMode = function (i, mode) {
  const it = saleItems[i];
  if (!it || !it.stockId) return;
  const st = stockById(S, it.stockId);
  if (!st) return;
  it.priceMode = mode;
  if (mode !== "custom") it.price = salePriceFromMode(st, mode);
  App.saleRender();
};
/* เปิดฟอร์มขายสินค้า — ใส่ saleId เพื่อแก้ไขใบเสร็จเดิม */
App.modalSale = function (saleId) {
  const editing = saleId ? (S.sales || []).find(x => x.id === saleId) : null;
  if (saleId && (!editing || editing.status === "void")) { toast("ใบเสร็จนี้ไม่มีอยู่หรือยกเลิกแล้ว"); return; }
  saleEditingId = editing ? editing.id : "";
  saleItems = editing
    ? editing.items.map(it => ({ stockId: it.stockId, name: it.name, unit: it.unit, qty: it.qty, price: it.price, priceMode: it.priceMode || salePriceModeOf(stockById(S, it.stockId), it.price) }))
    : [{ stockId: "", name: "", unit: "", qty: 1, price: 0 }];
  saleQueries = {};
  saleSlipDraft = {slips:saleSlipsOf(editing),session:saleSlipSession(),form:null,busy:false};
  const today = todayISO();
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic("dollar")} ${editing ? `แก้ไขใบเสร็จ #${editing.no}` : "ขายสินค้า / ออกใบเสร็จ"}</h3>
    <div class="modal-sub">${editing ? "แก้ไขรายการ — ระบบคืนสต็อกของเดิม แล้วตัดใหม่ตามที่แก้" : "เลือกสินค้า (หลายรายการได้) ระบบตัดสต็อกและออกใบเสร็จรับเงินให้อัตโนมัติ"}</div>
    <form id="saleForm" onsubmit="return App.submitSale(event, '${editing ? editing.id : ""}')">
      <div class="form-row-2">
        <div class="field"><label>ชื่อลูกค้า</label><input id="sale_customer" list="saleCustomerList" placeholder="พิมพ์หรือเลือกลูกค้าเดิม..." autocomplete="off" value="${editing ? esc(editing.customer || "") : ""}">
          <datalist id="saleCustomerList">${customerList(S).map(c => `<option value="${esc(c.name)}">`).join("")}</datalist>
          ${customerList(S).length ? `<div class="hint" style="display:flex;gap:5px;flex-wrap:wrap;align-items:center">ลูกค้าเดิม: ${customerList(S).slice(0, 4).map(c => `<button type="button" class="chip" onclick="App.salePickCustomer('${esc(c.name)}')">${esc(c.name)}</button>`).join("")}</div>` : `<div class="hint">ลูกค้าที่เคยซื้อจะโผล่ที่นี่ ไม่ต้องพิมพ์ซ้ำ</div>`}
        </div>
        <div class="field"><label>วันที่</label><input id="sale_date" type="date" value="${editing ? editing.date : today}"></div>
      </div>
      <div id="saleItemsList"></div>
      <button type="button" class="btn btn-ghost btn-block" onclick="App.saleAdd()">${ic("plus")} เพิ่มรายการสินค้า</button>
      <div class="row row-between" style="background:var(--green-soft);border-radius:10px;padding:10px 12px;margin-top:10px">
        <span class="bold">รวมเป็นเงิน</span><span class="bold" style="font-size:1.1rem" id="saleTotal">0 บาท</span>
      </div>
      <div class="form-row-2">
        <div class="field" style="margin-top:8px"><label>ส่วนลด (บาท)</label><input id="sale_discount" type="number" min="0" step="1" value="${editing ? (editing.discount || "") : ""}" oninput="App.saleSum()" placeholder="0"></div>
        <div class="field" style="margin-top:8px"><label>ยอดหลังหักส่วนลด</label><input id="saleGrandTotal" type="text" readonly value="0 บาท" style="font-weight:800;color:var(--green-deep)"></div>
      </div>
      <div class="field"><label>หมายเหตุ</label><input id="sale_note" placeholder="เช่น ส่งของให้ลูกค้า / วางบิล" autocomplete="off" value="${editing ? esc(editing.note || "") : ""}"></div>
      <div class="field"><label>ชำระโดย</label>
        <div class="row" style="gap:14px">
          <label class="row" style="gap:5px;cursor:pointer"><input type="radio" name="sale_pay" value="cash" ${!editing || editing.payMethod !== "transfer" ? "checked" : ""} onchange="App.salePayToggle()"> เงินสด</label>
          <label class="row" style="gap:5px;cursor:pointer"><input type="radio" name="sale_pay" value="transfer" ${editing && editing.payMethod === "transfer" ? "checked" : ""} onchange="App.salePayToggle()"> โอนเงิน</label>
        </div>
      </div>
      <div class="field" id="saleAcctBox" ${editing && editing.payMethod === "transfer" ? "" : "hidden"}><label>เลขบัญชีร้าน (ให้ลูกค้าโอนมา)</label><input id="sale_acct" placeholder="เช่น 123-4-56789-0 (สาขา...)" autocomplete="off" value="${editing ? esc(editing.account || "") : ""}"></div>
      ${saleSlipFormHtml()}
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="App.closeModal()">ยกเลิก</button>
        <button id="saleSubmit" type="submit" class="btn btn-primary">${ic("check")} ${editing ? "บันทึกการแก้ไข" : "บันทึก + ออกใบเสร็จ"}</button>
      </div>
    </form>`);
  saleSlipDraft.form=document.getElementById('saleForm');
  saleSlipRefresh();
  App.saleRender();
};
/* กดลูกค้าเดิม -> ใส่ชื่อให้อัตโนมัติ */
App.salePickCustomer = function (name) {
  const el = document.getElementById("sale_customer");
  if (el) el.value = name;
};
/* แสดง/ซ่อนช่องเลขบัญชีตามวิธีชำระ */
App.salePayToggle = function () {
  const sel = document.querySelector("input[name='sale_pay']:checked");
  const box = document.getElementById("saleAcctBox");
  if (box) box.hidden = !(sel && sel.value === "transfer");
};
/* บันทึกการขาย → ตัดสต็อก → เปิดใบเสร็จ (หรือแก้ไขใบเดิม: คืนสต็อกเดิมแล้วตัดใหม่) */
App.submitSale = function (e, saleId) {
  e.preventDefault();
  if(!saleSlipCurrent(saleSlipDraft)){toast('กรุณาเปิดฟอร์มขายใหม่');return false;}
  if(saleSlipDraft.busy){toast('รอเตรียมสลิปให้เสร็จก่อน');return false;}
  const items = saleItems.filter(it => it.stockId && (Number(it.qty) || 0) > 0);
  if (!items.length) { toast("เลือกสินค้าและระบุจำนวนก่อน"); return false; }
  /* เช็คจำนวนเต็ม */
  for (const it of items) {
    if (!Number.isInteger(Number(it.qty))) { toast(`จำนวนต้องเป็นหน่วยเต็ม: ${it.name}`); return false; }
  }
  /* กรณีแก้ไข: เช็คของพอโดยนับของเดิมที่จะคืนกลับเข้ามาด้วย */
  const editing = saleId ? (S.sales || []).find(x => x.id === saleId) : null;
  for (const it of items) {
    const x = stockById(S, it.stockId);
    if (!x) continue;
    const oldQty = editing ? (editing.items || []).find(o => o.stockId === it.stockId) : null;
    const avail = saleAvail(x) + (oldQty ? (Number(oldQty.qty) || 0) : 0);
    if ((Number(it.qty) || 0) > avail) {
      const idx = saleItems.findIndex(row => row === it || row.stockId === it.stockId);
      const input = document.getElementById("saleQty_" + idx);
      const msg = `จำนวนเกิน — ขายได้ไม่เกิน ${fmtNum(avail)} ${x.unit}`;
      if (input) {
        input.setCustomValidity(msg);
        setModalFieldError(input, msg);
        (input.closest(".field") || input).scrollIntoView({ behavior:(typeof AppAppearance !== 'undefined' ? AppAppearance.scrollBehavior() : 'auto'), block: "center", inline: "nearest" });
        setTimeout(() => { try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); } }, 220);
      } else {
        toast(`ของไม่พอ: ${x.name} (ขายได้ ${fmtNum(avail)} ${x.unit})`);
      }
      return false;
    }
  }
  const data = {
    date: document.getElementById("sale_date").value || todayISO(),
    customer: document.getElementById("sale_customer").value,
    items,
    discount: document.getElementById("sale_discount").value,
    note: document.getElementById("sale_note").value,
    payMethod: (document.querySelector("input[name='sale_pay']:checked") || {}).value,
    account: document.getElementById("sale_acct").value,
    paymentSlips: saleSlipDraft.slips
  };
  let sale;
  const staged=JSON.parse(JSON.stringify(S));
  try {
    if(saleId && !editing)throw new Error('ไม่พบรายการขายเดิม กรุณาเปิดฟอร์มใหม่');
    sale = editing ? updateSale(staged, editing.id, data) : addSale(staged, data);
    if(data.paymentSlips.some(s=>s.src) && JSON.stringify(staged).length>900000)throw new Error('ข้อมูลรวมใหญ่เกินสำหรับซิงก์ กรุณาลองแนบสลิปขณะออนไลน์หรือลดขนาดรูป');
  }
  catch (err) { toast(err.message); return false; }
  try{saveState(staged);}catch(error){toast('บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง');return false;}
  if(storageSaveFailed){toast('บันทึกไม่สำเร็จ พื้นที่ในเครื่องไม่พอ · สลิปยังอยู่ในฟอร์ม');return false;}
  S.stock=staged.stock;S.sales=staged.sales;S.saleSequence=staged.saleSequence;
  saleSlipDraft=null;
  closeModal();
  render();
  toast(editing ? "บันทึกการแก้ไขใบเสร็จแล้ว · ปรับสต็อกแล้ว" : "บันทึกการขายแล้ว");
  App.viewSale(sale.id);
  return false;
};
function saleShareText(sale) {
  const tpl = saleTemplate();
  const total = saleTotal(sale);
  const disc = Number(sale.discount) || 0;
  const grand = saleGrandTotal(sale);
  const payTxt = sale.payMethod === "transfer" ? `โอนเงิน${sale.account ? ` (${sale.account})` : ""}` : "เงินสด";
  const lines = [
    `${tpl.brand} - ${tpl.title} #${sale.no}`,
    tpl.address,
    sale.status === "void" ? "ยกเลิกแล้ว - ไม่ใช่ยอดขายที่ใช้งาน" : "",
    `${tpl.date} ${dateLabel(sale.date)}${sale.customer ? ` | ${tpl.customer} ${sale.customer}` : ""}`,
    "",
    ...(sale.items || []).map((it, i) => `${i + 1}. ${it.name}${it.code ? ` (${it.code})` : ""} ${fmtNum(it.qty)} ${it.unit || ""} x ${fmtMoney(it.price)} = ${fmtMoney(it.total)} บาท`),
    "",
    `รวม ${fmtMoney(total)} บาท`,
    disc > 0 ? `ส่วนลด ${fmtMoney(disc)} บาท` : "",
    `ยอดสุทธิ ${fmtMoney(grand)} บาท`,
    `ชำระโดย ${payTxt}`,
    sale.note ? `หมายเหตุ: ${sale.note}` : "",
    tpl.footer
  ];
  return lines.filter((line, idx, arr) => line || (arr[idx - 1] && arr[idx + 1])).join("\n");
}
App.copySaleSummary = async function (id) {
  const sale = (S.sales || []).find(x => x.id === id);
  if (!sale) return;
  const text = saleShareText(sale);
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      toast("คัดลอกสรุปใบส่งสินค้าแล้ว");
      return;
    }
  } catch (e) {}
  window.prompt("คัดลอกข้อความนี้ส่งลูกค้า", text);
};
App.shareSaleSummary = async function (id) {
  const sale = (S.sales || []).find(x => x.id === id);
  if (!sale) return;
  const text = saleShareText(sale);
  const title = `${saleTemplate().title} #${sale.no}`;
  try {
    if (navigator.share) {
      await navigator.share({ title, text });
      toast("เปิดหน้าต่างแชร์แล้ว");
      return;
    }
  } catch (e) {
    if (e && e.name === "AbortError") return;
  }
  const url = "https://line.me/R/msg/text/?" + encodeURIComponent(text);
  window.open(url, "_blank", "noopener");
  toast("เปิด LINE สำหรับส่งใบสินค้าแล้ว");
};
/* ใบส่งสินค้า (A4) — รูปแบบตามไฟล์ตัวอย่าง */
// Scoped styles travel with the receipt so preview and the print window match.
const SALE_FUS_STYLES = `
  .receipt.receipt-fus { padding:0; border:1px solid #111; border-radius:0; background:#fff; color:#111; font-family:Tahoma,sans-serif; font-size:12px; overflow-wrap:anywhere; }
  .receipt-fus .fus-brand { font:700 58px/1.1 'Times New Roman',serif; text-align:center; padding:10px 8px 0; }
  .receipt-fus .fus-title { text-align:center; font-size:16px; font-weight:700; padding:6px; }
  .receipt-fus .fus-address { white-space:pre-line; text-align:center; padding:4px 8px; }
  .receipt-fus .fus-customer { padding:8px; }
  .receipt-fus .fus-date { text-align:center; padding:10px 8px; }
  .receipt-fus .fus-number { font-size:11px; text-align:right; padding:3px 8px; }
  .receipt-fus .fus-items { width:100%; table-layout:fixed; border-collapse:collapse; }
  .receipt-fus .fus-items th, .receipt-fus .fus-items td { border:1px solid #111; padding:3px 4px; font-size:11px; line-height:1.3; height:23px; box-sizing:border-box; }
  .receipt-fus .fus-items th { background:#f1f1f1; text-align:center; }
  .receipt-fus .fus-products td:first-child, .receipt-fus .fus-products td:nth-child(2), .receipt-fus .fus-products td:nth-child(4), .receipt-fus .fus-products td:nth-child(5) { text-align:center; }
  .receipt-fus .fus-products td:nth-child(6), .receipt-fus .fus-products td:nth-child(7) { text-align:right; }
  .receipt-fus .fus-bottom { break-inside:avoid; }
  .receipt-fus .fus-total-title { text-align:center; font-family:'Times New Roman',serif; font-weight:700; padding:12px 4px; }
  .receipt-fus .fus-notes { min-height:50px; padding:4px 8px; white-space:pre-line; }
  .receipt-fus .fus-notes strong { display:block; text-align:center; color:#ba2525; }
  .receipt-fus .fus-items .fus-sign { padding:6px 4px; text-align:center; }
  .receipt-fus .fus-sign-line { margin:28px 0 8px; border-bottom:1px dotted #555; height:1px; }
  .receipt-fus .fus-bottom th, .receipt-fus .fus-bottom td { background:#fff; padding:4px; font-size:10px; }
  .receipt-fus .fus-bottom th { text-align:left; }
  .receipt-fus .fus-amount { text-align:right; }
  .receipt-fus .fus-items .fus-baht { font-size:10px; padding:8px 4px; vertical-align:top; }
  .receipt-fus .fus-foot { padding:6px 8px; border-top:1px solid #111; font-size:10px; white-space:pre-line; }
  .receipt-fus .fus-items thead { display:table-header-group; }
  .receipt-fus .fus-items tr { break-inside:avoid; }
  @media print { .receipt.receipt-fus { min-width:0; } }
`;
function saleFusReceiptHtml(sale, tpl) {
  const items = sale.items || [];
  const rows = Array.from({ length: Math.max(19, items.length) }, (_, i) => {
    const it = items[i];
    const cells = it ? [i + 1, it.code || '', it.name, fmtNum(it.qty), it.unit, fmtMoney(it.price), fmtMoney(it.total)] : [i + 1, '', '', '', '', '-', '-'];
    return `<tr>${cells.map(value => `<td>${esc(String(value ?? ''))}</td>`).join('')}</tr>`;
  }).join('');
  const grand = saleGrandTotal(sale);
  const amounts = [['รวมเป็นเงิน', saleTotal(sale)], ['ส่วนลด', Number(sale.discount) || 0], ['ยอดหลังหักส่วนลด', grand], ['จำนวนเงินทั้งสิ้น', grand]];
  return `<div class="receipt receipt-fus" id="receiptArea"><style>${SALE_FUS_STYLES}</style>
    ${sale.status === 'void' ? '<h2 class="receipt-void">ยกเลิกแล้ว</h2>' : ''}
    <div class="fus-brand">${esc(tpl.brand)}</div>
    <div class="fus-title">${esc(tpl.title)}</div>
    ${tpl.address ? `<div class="fus-address">${esc(tpl.address)}</div>` : ''}
    <div class="fus-customer"><b>${esc(tpl.customer)}:</b> ${esc(sale.customer || '—')}</div>
    <div class="fus-date">${esc(tpl.date)}: ${dateLabel(sale.date)}</div>
    <div class="fus-number">เลขที่ ${esc(String(sale.no))}</div>
    <table class="fus-items"><colgroup>${[7, 15, 34, 10, 8, 13, 13].map(n => `<col style="width:${n}%">`).join('')}</colgroup>
      <thead><tr>${Array.from({ length: 7 }, (_, i) => `<th>${esc(tpl['col' + i])}</th>`).join('')}</tr></thead><tbody class="fus-products">${rows}</tbody>
      <tbody class="fus-bottom">${amounts.map(([label, value], i) => `<tr>${i === 0 ? '<td colspan="4" rowspan="2"><div class="fus-total-title">Total</div></td>' : i === 2 ? `<td colspan="4" rowspan="2"><div class="fus-notes"><strong>หมายเหตุ</strong>${esc(sale.note || '')}</div></td>` : ''}<th colspan="2">${label}</th><td class="fus-amount">${fmtMoney(value)}</td></tr>`).join('')}
        <tr>${[tpl.receiver, tpl.sender].map(label => `<td colspan="2" class="fus-sign"><b>${esc(label)}</b><div class="fus-sign-line"></div><div>....../......../..........</div></td>`).join('')}<td colspan="3" class="fus-baht">${esc(thaiBahtText(grand))}</td></tr>
      </tbody>
    </table>
    <div class="fus-foot">ชำระโดย ${sale.payMethod === 'transfer' ? `โอนเงิน${sale.account ? ' เข้าบัญชี ' + esc(sale.account) : ''}` : 'เงินสด'}${tpl.footer ? '\n' + esc(tpl.footer) : ''}</div>
  </div>`;
}
function saleReceiptHtml(sale, tpl = saleTemplate()) {
  if (tpl.layout === 'fus') return saleFusReceiptHtml(sale, tpl);
  const rows = sale.items.map((it, i) => `
    <tr>
      <td style="text-align:center">${i + 1}</td>
      <td style="text-align:center">${esc(it.code || "")}</td>
      <td>${esc(it.name)}</td>
      <td style="text-align:center">${fmtNum(it.qty)}</td>
      <td style="text-align:center">${esc(it.unit)}</td>
      <td style="text-align:right">${fmtMoney(it.price)}</td>
      <td style="text-align:right">${fmtMoney(it.total)}</td>
    </tr>`).join("");
  const total = saleTotal(sale);
  const disc = Number(sale.discount) || 0;
  const grand = saleGrandTotal(sale);
  const payTxt = sale.payMethod === "transfer" ? `โอนเงิน${sale.account ? ` เข้าบัญชี ${esc(sale.account)}` : ""}` : "เงินสด";
  let grandTxt = "";
  try { grandTxt = thaiBahtText(grand); } catch (e) { grandTxt = ""; }
  return `<div class="receipt" id="receiptArea">
      ${sale.status === "void" ? `<h2 class="receipt-void">ยกเลิกแล้ว</h2>` : ""}
      <div class="receipt-head">
        <div class="receipt-brand">${esc(tpl.brand)}</div>
        ${tpl.address ? `<div class="receipt-address">${esc(tpl.address)}</div>` : ''}
        <div class="receipt-no">${esc(tpl.title)} เลขที่ ${esc(String(sale.no))}</div>
      </div>
      <div class="receipt-meta">
        <div class="receipt-cust"><span>${esc(tpl.customer)}</span><b>${sale.customer ? esc(sale.customer) : "—"}</b></div>
        <div class="receipt-date"><span>${esc(tpl.date)}</span><b>${dateLabel(sale.date)}</b></div>
      </div>
      <div class="receipt-items">
      <table class="receipt-table">
        <thead><tr>${[48, 80, 0, 52, 70, 86, 90].map((width, i) => `<th${width ? ` style="width:${width}px"` : ''}>${esc(tpl['col' + i])}</th>`).join('')}</tr></thead>
        <tbody>${rows || '<tr><td colspan="7" style="text-align:center">ไม่มีรายการสินค้า</td></tr>'}</tbody>
      </table>
      </div>
      <div class="receipt-closing">
      <div class="receipt-total">
        <div class="row row-between"><span>รวมเป็นเงิน</span><b>${fmtMoney(total)} บาท</b></div>
        ${disc > 0 ? `<div class="row row-between"><span>ส่วนลด</span><b>${fmtMoney(disc)} บาท</b></div>` : ""}
        <div class="row row-between"><span>ยอดหลังหักส่วนลด</span><b>${fmtMoney(grand)} บาท</b></div>
        <div class="row row-between receipt-grand"><span>จำนวนเงินทั้งสิ้น</span><b>${fmtMoney(grand)} บาท</b></div>
        ${grandTxt ? `<div class="receipt-baht">(${esc(grandTxt)})</div>` : ""}
      </div>
      ${sale.note ? `<div class="receipt-note"><span>หมายเหตุ</span> ${esc(sale.note)}</div>` : ""}
      <div class="receipt-sign">
        <div><div class="receipt-sign-label">${esc(tpl.receiver)}</div><div class="receipt-sign-line">(......................................)</div><div class="receipt-sign-date">....../......../..........</div></div>
        <div><div class="receipt-sign-label">${esc(tpl.sender)}</div><div class="receipt-sign-line">(......................................)</div><div class="receipt-sign-date">....../......../..........</div></div>
      </div>
      <div class="receipt-foot">ชำระโดย ${payTxt}${tpl.footer ? `<div class="receipt-footer-text">${esc(tpl.footer)}</div>` : ''}</div>
      </div>
    </div>`;
}
App.viewSale = function (id) {
  const sale = (S.sales || []).find(x => x.id === id);
  if (!sale) return;
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic('box')} ${esc(saleTemplate().title)} เลขที่ ${esc(String(sale.no))}</h3>
    <div class="sale-template-toolbar"><button class="btn btn-outline btn-sm" onclick="App.editSaleTemplate('${sale.id}')">${ic('pencil')} ปรับแบบเอกสาร</button></div>
    <div class="receipt-scroll" tabindex="0" role="region" aria-label="ใบสินค้า">${saleReceiptHtml(sale)}</div>
    ${saleSlipDetailHtml(sale)}
    <div class="modal-actions">
      <button class="btn btn-ghost" onclick="App.closeModal()">ปิด</button>
      <button class="btn btn-primary" onclick="App.shareSaleSummary('${sale.id}')">${ic("share")} แชร์</button>
      <button class="btn btn-outline" onclick="App.copySaleSummary('${sale.id}')">${ic("copy")} คัดลอกส่งลูกค้า</button>
      ${sale.status !== "void" ? `<button class="btn btn-outline" onclick="App.modalSale('${sale.id}')">${ic("pencil")} แก้ไข</button>
      <button class="btn btn-danger-soft" onclick="App.voidSale('${sale.id}')">${ic("trash")} ยกเลิกใบ</button>` : ""}
      <button class="btn btn-outline" onclick="App.printSale()">${ic("save")} พิมพ์ A4</button>
    </div>`);
};
/* พิมพ์ใบเสร็จ — พิมพ์เฉพาะส่วน .receipt */
/* แปลงจำนวนเงินเป็นตัวอักษรไทย เช่น 1,250 -> หนึ่งพันสองร้อยห้าสิบบาทถ้วน */
function thaiBahtText(n) {
  n = Math.round(Number(n) || 0);
  if (n <= 0) return "ศูนย์บาทถ้วน";
  const numThai = ["", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];
  const digits = String(n).split("").map(Number);
  const len = digits.length;
  let out = "";
  const groups = [
    { val: 1000000, name: "ล้าน" },
    { val: 100000, name: "แสน" },
    { val: 10000, name: "หมื่น" },
    { val: 1000, name: "พัน" },
    { val: 100, name: "ร้อย" },
    { val: 10, name: "สิบ" },
    { val: 1, name: "" }
  ];
  let prev = 0;
  for (const g of groups) {
    const d = Math.floor(n / g.val) % 10;
    if (d === 0) { prev = d; continue; }
    if (g.val === 1) {
      if (d === 1 && prev !== 0 && prev !== 1) out += "เอ็ด";
      else if (d === 1 && prev === 0) out += "หนึ่ง";
      else if (d === 2 && prev === 0) out += "สอง";
      else out += numThai[d];
    } else if (g.val === 10) {
      out += (d === 1 ? "" : (d === 2 ? "ยี่" : numThai[d])) + "สิบ";
    } else if (g.val === 1000000 && d === 1 && prev === 0) {
      out += "หนึ่งล้าน";
    } else {
      out += (d === 1 ? "หนึ่ง" : numThai[d]) + g.name;
    }
    prev = d;
  }
  return out + "บาทถ้วน";
}
App.printSale = function () {
  const area = document.getElementById("receiptArea");
  if (!area) return;
  const html = area.outerHTML;
  const w = window.open("", "_blank", "width=800,height=1100");
  if (!w) { toast("เบราว์เซอร์บล็อกหน้าต่างพิมพ์ — อนุญาตป๊อปอัปแล้วลองใหม่"); return; }
  w.document.write(`<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8"><title>${esc(saleTemplate().title)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    body { font-family: Sarabun, Tahoma, sans-serif; color: #111; margin: 0; font-size: 13px; }
    .receipt { padding: 0; }
    .receipt { overflow-wrap: anywhere; }
    .receipt-address, .receipt-footer-text { white-space: pre-line; margin-top: 6px; }
    .receipt-address { font-size: .85rem; }
    .receipt-sign > div { max-width: 45%; }
    .receipt-meta { flex-wrap: wrap; gap: 8px; }
    .receipt-meta > div { max-width: 60%; }
    .receipt-table { table-layout: fixed; }
    .receipt-head { text-align: center; border-bottom: 2px solid #111; padding-bottom: 8px; margin-bottom: 10px; }
    .receipt-brand { font-size: 1.4rem; font-weight: 800; color: #111; }
    .receipt-no { font-size: .95rem; font-weight: 700; margin-top: 4px; }
    .receipt-meta { display: flex; justify-content: space-between; font-size: .9rem; margin: 8px 0 6px; }
    .receipt-meta span { color: #666; margin-right: 8px; }
    .receipt-table { width: 100%; border-collapse: collapse; font-size: .85rem; }
    .receipt-table th { border: 1px solid #111; background: #f1f5f4; text-align: center; padding: 5px 4px; font-size: .8rem; }
    .receipt-table td { border: 1px solid #999; padding: 5px 4px; }
    .receipt-items { min-height: 40mm; }
    .receipt-closing { break-inside: avoid; }
    .receipt-table thead { display: table-header-group; }
    .receipt-table tr { break-inside: avoid; }
    .receipt-total { margin-top: 16px; font-size: .9rem; width: 45%; margin-left: auto; }
    .receipt-total .row { display: flex; justify-content: space-between; padding: 3px 6px; }
    .receipt-total .receipt-grand { border-top: 2px solid #111; font-weight: 800; font-size: 1rem; margin-top: 4px; }
    .receipt-baht { font-size: .8rem; padding: 2px 6px; }
    .receipt-note { margin-top: 8px; font-size: .82rem; }
    .receipt-note span { color: #666; }
    .receipt-sign { display: flex; justify-content: space-between; margin-top: 36px; text-align: center; }
    .receipt-sign-label { font-size: .85rem; font-weight: 700; }
    .receipt-sign-line { margin-top: 34px; font-size: .85rem; }
    .receipt-sign-date { font-size: .78rem; color: #444; margin-top: 4px; }
    .receipt-foot { margin-top: 14px; font-size: .75rem; color: #555; text-align: center; }
  </style></head><body>${html}</body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => { w.print(); }, 250);
};
/* ยกเลิกใบเสร็จ: เก็บประวัติพร้อมสถานะ */
App.voidSale = function (id) {
  App.confirm("ยกเลิกใบเสร็จนี้?", "คืนสต็อกและตัดออกจากยอดขาย โดยเก็บใบเดิมไว้ในประวัติ", () => {
    if (!voidSale(S, id)) { toast("ใบเสร็จนี้ยกเลิกไปแล้ว"); return; }
    saveState(S);
    closeModal();
    render();
    toast("ยกเลิกใบเสร็จแล้ว · คืนสต็อกแล้ว");
  });
};
/* ประวัติการขาย — รายการใบเสร็จทั้งหมด */
App.saleHistory = function () {
  const sales = [...(S.sales || [])].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic("box")} ประวัติการขาย (${sales.length})</h3>
    <div class="sale-template-toolbar"><button class="btn btn-outline btn-sm" onclick="App.editSaleTemplate()">${ic('pencil')} ปรับแบบเอกสาร</button></div>
    <div class="modal-sub">${sales.length ? "กดใบเสร็จเพื่อดู/พิมพ์ซ้ำ" : "ยังไม่มีการขาย — กด ขายสินค้า เพื่อออกใบเสร็จใบแรก"}</div>
    ${sales.length === 0 ? `<div class="empty"><div class="e-ico">${ic("dollar")}</div><div class="e-title">ยังไม่มีใบเสร็จ</div></div>` : ""}
    ${sales.map(s => `
      <button type="button" class="row-line sale-history-row" onclick="App.viewSale('${s.id}')">
        <span class="task-ico" style="background:var(--green-soft);color:var(--green-dark)">${ic("dollar")}</span>
        <div class="grow">
          <div class="bold" style="font-size:.85rem">ใบเสร็จ #${s.no} ${s.customer ? `— ${esc(s.customer)}` : ""} ${s.status === "void" ? `<span class="badge">ยกเลิกแล้ว</span>` : ""}</div>
          <div class="muted" style="font-size:.7rem">${dateLabel(s.date)} · ${s.items.length} รายการ · ${s.payMethod === "transfer" ? "โอนเงิน" : "เงินสด"}</div>
        </div>
        <b class="${s.status === "void" ? "muted" : "price-trend-up"}" style="font-size:.9rem">${fmtMoney(saleGrandTotal(s))}</b>
      </button>`).join("")}
    <div class="modal-actions">
      <button class="btn btn-ghost" onclick="App.closeModal()">ปิด</button>
      <button class="btn btn-primary" onclick="App.modalSale()">${ic("dollar")} ขายสินค้า</button>
    </div>`);
};
/* ประวัติลูกค้า — รายชื่อลูกค้าทั้งหมด + ยอดซื้อรวม */
App.customerHistory = function () {
  const customers = customerList(S);
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <h3>${ic("user")} ประวัติลูกค้า (${customers.length})</h3>
    <div class="modal-sub">${customers.length ? "กดลูกค้าเพื่อดูว่าซื้ออะไรไปบ้าง" : "ยังไม่มีลูกค้า — กด ขายสินค้า แล้วใส่ชื่อลูกค้า จะบันทึกประวัติให้อัตโนมัติ"}</div>
    ${customers.length === 0 ? `<div class="empty"><div class="e-ico">${ic("user")}</div><div class="e-title">ยังไม่มีข้อมูลลูกค้า</div></div>` : ""}
    ${customers.map(c => `
      <div class="row-line" onclick="App.customerDetail('${esc(c.name)}')" role="button" style="cursor:pointer">
        <span class="task-ico" style="background:var(--green-soft);color:var(--green-dark)">${ic("user")}</span>
        <div class="grow">
          <div class="bold" style="font-size:.88rem">${esc(c.name)}</div>
          <div class="muted" style="font-size:.7rem">${c.count} ครั้ง · ซื้อล่าสุด ${dateLabel(c.lastDate)}</div>
        </div>
        <div style="text-align:right">
          <div class="bold price-trend-up" style="font-size:.9rem">${fmtMoney(c.total)} บาท</div>
          <div class="muted" style="font-size:.66rem">ยอดรวม</div>
        </div>
      </div>`).join("")}
    <div class="modal-actions">
      <button class="btn btn-ghost" onclick="App.closeModal()">ปิด</button>
      <button class="btn btn-primary" onclick="App.modalSale()">${ic("dollar")} ขายสินค้า</button>
    </div>`);
};
/* ประวัติการซื้อของลูกค้ารายคน — ดูทุกใบเสร็จ + รายการสินค้าที่ซื้อ */
App.customerDetail = function (name) {
  const sales = activeSales(S)
    .filter(s => String(s.customer || "").trim() === name)
    .sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.createdAt || 0) - (a.createdAt || 0));
  const total = sales.reduce((a, s) => a + saleGrandTotal(s), 0);
  const items = {}; // สรุปรวมสินค้าที่เคยซื้อ: name -> {qty, unit, total}
  sales.forEach(s => (s.items || []).forEach(it => {
    if (!items[it.name]) items[it.name] = { qty: 0, unit: it.unit, total: 0 };
    items[it.name].qty += it.qty;
    items[it.name].total += it.total;
  }));
  const topItems = Object.entries(items).sort((a, b) => b[1].total - a[1].total);
  openModal(`
    <button class="modal-x" onclick="App.closeModal()">✕</button>
    <div class="row" style="gap:10px;align-items:center">
      <span class="plot-emoji" style="background:var(--green-soft);color:var(--green-dark)">${ic("user")}</span>
      <div class="grow">
        <h3 style="margin:0">${esc(name)}</h3>
        <div class="modal-sub" style="margin-bottom:0">${sales.length} ครั้ง · ยอดซื้อรวม ${fmtMoney(total)} บาท</div>
      </div>
      <button class="btn btn-sm btn-primary" onclick="App.modalSale()">${ic("dollar")} ขายอีก</button>
    </div>
    <div class="section-title" style="margin:14px 2px 6px;font-size:.9rem">${ic("box")} สินค้าที่เคยซื้อ (รวมทุกครั้ง)</div>
    <div class="card" style="padding:6px 14px">
      ${topItems.length === 0 ? `<div class="muted" style="padding:8px;text-align:center;font-size:.8rem">ยังไม่มีรายการสินค้า</div>` : ""}
      ${topItems.map(([n, it]) => `
        <div class="row-line">
          <div class="grow">
            <div class="bold" style="font-size:.84rem">${esc(n)}</div>
            <div class="muted" style="font-size:.68rem">ซื้อรวม ${fmtNum(it.qty)} ${esc(it.unit)}</div>
          </div>
          <b>${fmtMoney(it.total)} บาท</b>
        </div>`).join("")}
    </div>
    <div class="section-title" style="margin:14px 2px 6px;font-size:.9rem">${ic("calendar")} ประวัติใบเสร็จ</div>
    ${sales.map(s => `
      <div class="row-line" onclick="App.viewSale('${s.id}')" role="button" style="cursor:pointer">
        <div class="grow">
          <div class="bold" style="font-size:.84rem">${dateLabel(s.date)} · ใบเสร็จ #${s.no}</div>
          <div class="muted" style="font-size:.68rem">${s.items.length} รายการ · ${s.payMethod === "transfer" ? "โอนเงิน" : "เงินสด"}${s.note ? ` · ${esc(s.note)}` : ""}</div>
        </div>
        <b>${fmtMoney(saleGrandTotal(s))} บาท</b>
      </div>`).join("")}
    <div class="modal-actions">
      <button class="btn btn-ghost" onclick="App.customerHistory()">${ic("chevron")} กลับรายชื่อลูกค้า</button>
      <button class="btn btn-ghost" onclick="App.closeModal()">ปิด</button>
    </div>`);
};
